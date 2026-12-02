-- Earlier confirmations cannot be classified as seen or unseen. Do not invent
-- acknowledgements or block on history; only confirmations made after this
-- migration enter the recovery protocol.
alter table public.point_attempts
  add column acknowledged_at timestamptz,
  add column recovery_required boolean not null default false;

create or replace function public.coordinate_point_attempt(
  target_authorization_id bigint, target_course uuid, target_period uuid,
  operation text, attempt_id uuid default null, attempt_points integer default null,
  attempt_reason text default null
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  a public.point_attempts%rowtype;
  normalized_reason text := nullif(trim(attempt_reason), '');
begin
  if auth.uid() is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  -- Keep a concurrent role revocation from committing during this operation.
  perform 1 from public.profiles where id = auth.uid() and role = 'teacher' for share;
  if not found then raise exception 'invalid_context' using errcode = '42501'; end if;
  perform 1 from public.authorized_students s
    join public.courses c on c.id = s.course_id
    join public.academic_periods p on p.id = c.period_id
    where s.id = target_authorization_id and s.status = 'active'
      and c.public_id = target_course and p.public_id = target_period
      and c.teacher_id = auth.uid()
    for update of s for share of c, p;
  if not found then raise exception 'invalid_context' using errcode = '42501'; end if;

  if operation = 'discover' then
    select * into a from public.point_attempts
      where authorized_student_id = target_authorization_id and created_by = auth.uid()
        and (state = 'pending' or (state = 'confirmed' and recovery_required))
      order by case when state = 'confirmed' then 0 else 1 end, created_at, id limit 1;
    if not found then return null; end if;
  elsif operation = 'prepare' then
    if attempt_id is null or attempt_points is null or attempt_points = 0 then
      raise exception 'invalid_attempt' using errcode = '22023';
    end if;
    -- An unresolved confirmation is a barrier, even for identical new payloads.
    select * into a from public.point_attempts
      where authorized_student_id = target_authorization_id and created_by = auth.uid()
        and state = 'confirmed' and recovery_required
      order by created_at, id limit 1;
    if found then
      if a.id = attempt_id and (a.points is distinct from attempt_points or a.reason is distinct from normalized_reason) then
        raise exception 'attempt_conflict' using errcode = '23505';
      end if;
      perform 1 from public.point_transactions t where t.public_id = a.id
        and t.authorized_student_id = a.authorized_student_id and t.created_by = a.created_by
        and t.points = a.points and t.reason is not distinct from a.reason for share;
      if not found then raise exception 'inconsistent_confirmed_attempt' using errcode = '55000'; end if;
      return jsonb_build_object('id', a.id, 'points', a.points, 'reason', coalesce(a.reason, ''),
        'state', a.state, 'acknowledged', false, 'recovery_required', true);
    end if;
    select * into a from public.point_attempts where id = attempt_id;
    if found then
      if a.created_by <> auth.uid() or a.authorized_student_id <> target_authorization_id
         or a.points <> attempt_points or a.reason is distinct from normalized_reason then
        raise exception 'attempt_conflict' using errcode = '23505';
      end if;
    else
      select * into a from public.point_attempts
        where authorized_student_id = target_authorization_id and created_by = auth.uid() and state = 'pending';
      if not found then
        insert into public.point_attempts(id, authorized_student_id, created_by, points, reason, state)
        values(attempt_id, target_authorization_id, auth.uid(), attempt_points, normalized_reason, 'pending') returning * into a;
      end if;
    end if;
  elsif operation in ('confirm', 'abandon', 'acknowledge') then
    select * into a from public.point_attempts
      where id = attempt_id and authorized_student_id = target_authorization_id and created_by = auth.uid();
    if not found then
      if operation <> 'abandon' or attempt_id is null or attempt_points is null or attempt_points = 0 then
        raise exception 'attempt_not_found' using errcode = '22023';
      end if;
      -- Legacy receipts may predate this table. Preserve a committed movement,
      -- otherwise create a tombstone so this ID can never be prepared later.
      if exists (select 1 from public.point_transactions t where t.public_id = attempt_id) then
        if exists (select 1 from public.point_transactions t where t.public_id = attempt_id
          and t.authorized_student_id = target_authorization_id and t.created_by = auth.uid()
          and t.points = attempt_points and t.reason is not distinct from normalized_reason) then
          return jsonb_build_object('id', attempt_id, 'points', attempt_points,
            'reason', coalesce(normalized_reason, ''), 'state', 'confirmed');
        end if;
        raise exception 'attempt_conflict' using errcode = '23505';
      end if;
      insert into public.point_attempts(id, authorized_student_id, created_by, points, reason, state)
      values(attempt_id, target_authorization_id, auth.uid(), attempt_points, normalized_reason, 'abandoned') returning * into a;
    end if;
    if operation in ('confirm', 'acknowledge') and (a.points is distinct from attempt_points or a.reason is distinct from normalized_reason) then
      raise exception 'attempt_conflict' using errcode = '23505';
    end if;
    if a.state = 'confirmed' then
      perform 1 from public.point_transactions t where t.public_id = a.id
        and t.authorized_student_id = a.authorized_student_id and t.created_by = a.created_by
        and t.points = a.points and t.reason is not distinct from a.reason for share;
      if not found then raise exception 'inconsistent_confirmed_attempt' using errcode = '55000'; end if;
    end if;
    if operation = 'acknowledge' then
      if a.state <> 'confirmed' then
        raise exception 'attempt_not_confirmed' using errcode = '22023';
      end if;
      update public.point_attempts set acknowledged_at = coalesce(acknowledged_at, now()), recovery_required = false
        where id = a.id returning * into a;
    elsif operation = 'confirm' and a.state = 'pending' then
      if exists (select 1 from public.point_attempts other
        where other.authorized_student_id = target_authorization_id and other.created_by = auth.uid()
          and other.state = 'confirmed' and other.recovery_required) then
        raise exception 'confirmation_unacknowledged' using errcode = '55000';
      end if;
      insert into public.point_transactions(public_id, authorized_student_id, points, reason, created_by)
      values(a.id, a.authorized_student_id, a.points, a.reason, a.created_by);
      update public.point_attempts set state = 'confirmed', recovery_required = true where id = a.id returning * into a;
    elsif operation = 'abandon' and a.state = 'pending' then
      update public.point_attempts set state = 'abandoned' where id = a.id returning * into a;
    end if;
  else
    raise exception 'invalid_operation' using errcode = '22023';
  end if;
  if a.state = 'confirmed' then
    perform 1 from public.point_transactions t where t.public_id = a.id
      and t.authorized_student_id = a.authorized_student_id and t.created_by = a.created_by
      and t.points = a.points and t.reason is not distinct from a.reason for share;
    if not found then raise exception 'inconsistent_confirmed_attempt' using errcode = '55000'; end if;
  end if;
  return jsonb_build_object('id', a.id, 'points', a.points, 'reason', coalesce(a.reason, ''), 'state', a.state, 'acknowledged', a.acknowledged_at is not null, 'recovery_required', a.recovery_required);
end;
$$;
