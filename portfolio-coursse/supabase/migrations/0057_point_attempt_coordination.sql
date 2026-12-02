-- One durable, server-coordinated attempt per teacher and authorization.
create table public.point_attempts (
  id uuid primary key,
  authorized_student_id bigint not null references public.authorized_students(id) on delete restrict,
  created_by uuid not null references public.profiles(id) on delete restrict,
  points integer not null check (points <> 0),
  reason text,
  state text not null check (state in ('pending', 'confirmed', 'abandoned')),
  created_at timestamptz not null default now()
);
create unique index point_attempts_one_pending
  on public.point_attempts(created_by, authorized_student_id) where state = 'pending';
alter table public.point_attempts enable row level security;
revoke all on public.point_attempts from public, anon, authenticated;
revoke insert on public.point_transactions from public, anon, authenticated;
drop policy if exists "teachers create points" on public.point_transactions;

-- Locking the authorization serializes all transitions, including an abandonment
-- racing a delayed confirmation. Context and ownership are rechecked each time.
create function public.coordinate_point_attempt(
  target_authorization_id bigint, target_course uuid, target_period uuid,
  operation text, attempt_id uuid default null, attempt_points integer default null,
  attempt_reason text default null
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  a public.point_attempts%rowtype;
  normalized_reason text := nullif(trim(attempt_reason), '');
begin
  if auth.uid() is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  perform 1 from public.authorized_students s
    join public.courses c on c.id = s.course_id
    join public.academic_periods p on p.id = c.period_id
    where s.id = target_authorization_id and s.status = 'active'
      and c.public_id = target_course and p.public_id = target_period
      and public.is_teacher_of_course(c.id)
    for update of s for share of c, p;
  if not found then raise exception 'invalid_context' using errcode = '42501'; end if;

  if operation = 'discover' then
    select * into a from public.point_attempts
      where authorized_student_id = target_authorization_id and created_by = auth.uid() and state = 'pending';
    if not found then return null; end if;
  elsif operation = 'prepare' then
    if attempt_id is null or attempt_points is null or attempt_points = 0 then
      raise exception 'invalid_attempt' using errcode = '22023';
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
  elsif operation in ('confirm', 'abandon') then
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
    if operation = 'confirm' and (a.points is distinct from attempt_points or a.reason is distinct from normalized_reason) then
      raise exception 'attempt_conflict' using errcode = '23505';
    end if;
    if operation = 'confirm' and a.state = 'pending' then
      insert into public.point_transactions(public_id, authorized_student_id, points, reason, created_by)
      values(a.id, a.authorized_student_id, a.points, a.reason, a.created_by);
      update public.point_attempts set state = 'confirmed' where id = a.id returning * into a;
    elsif operation = 'abandon' and a.state = 'pending' then
      update public.point_attempts set state = 'abandoned' where id = a.id returning * into a;
    end if;
  else
    raise exception 'invalid_operation' using errcode = '22023';
  end if;
  return jsonb_build_object('id', a.id, 'points', a.points, 'reason', coalesce(a.reason, ''), 'state', a.state);
end;
$$;
revoke all on function public.coordinate_point_attempt(bigint, uuid, uuid, text, uuid, integer, text) from public, anon;
grant execute on function public.coordinate_point_attempt(bigint, uuid, uuid, text, uuid, integer, text) to authenticated;

-- Old clients may only replay an existing identical movement, never create one.
create or replace function public.register_point_transaction_in_context(
  target_authorization_id bigint, target_course uuid, target_period uuid,
  transaction_public_id uuid, transaction_points integer, transaction_reason text
) returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  return exists (
    select 1 from public.point_transactions t
    join public.authorized_students a on a.id = t.authorized_student_id
    join public.courses c on c.id = a.course_id
    join public.academic_periods p on p.id = c.period_id
    where t.public_id = transaction_public_id and t.authorized_student_id = target_authorization_id
      and t.points = transaction_points and t.reason is not distinct from nullif(trim(transaction_reason), '')
      and t.created_by = auth.uid() and a.status = 'active'
      and c.public_id = target_course and p.public_id = target_period
      and public.is_teacher_of_course(c.id)
  );
end;
$$;
