-- Existing receipts predate recovery and cannot reliably be classified as seen.
create table academic_access.grade_attempts (
  id uuid primary key,
  actor_id uuid not null,
  course_id bigint not null references public.courses(id) on delete cascade,
  evaluation_id bigint not null references public.course_evaluations(id) on delete cascade,
  group_id bigint not null references public.groups(id) on delete cascade,
  grade numeric not null,
  expected_revision integer not null,
  reason text,
  state text not null check (state in ('pending', 'confirmed', 'abandoned')),
  result_revision integer,
  acknowledged_at timestamptz,
  created_at timestamptz not null default now()
);
alter table academic_access.grade_attempts enable row level security;
revoke all on academic_access.grade_attempts from public, anon, authenticated;
create unique index grade_attempts_unresolved_cell on academic_access.grade_attempts (group_id, evaluation_id)
  where state = 'pending';
create index grade_attempts_recovery_course on academic_access.grade_attempts (course_id, group_id, evaluation_id)
  where state = 'pending' or (state = 'confirmed' and acknowledged_at is null);
create index grade_attempts_group on academic_access.grade_attempts (group_id);
create index grade_attempts_evaluation on academic_access.grade_attempts (evaluation_id);

-- A resource cannot disappear while its receipt still needs a decision.
create function academic_access.guard_unresolved_grade_attempts() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (tg_table_name = 'courses' and exists (
      select 1 from academic_access.grade_attempts where course_id = old.id
        and (state = 'pending' or (state = 'confirmed' and acknowledged_at is null))))
    or (tg_table_name = 'groups' and exists (
      select 1 from academic_access.grade_attempts where group_id = old.id
        and (state = 'pending' or (state = 'confirmed' and acknowledged_at is null))))
    or (tg_table_name = 'course_evaluations' and exists (
      select 1 from academic_access.grade_attempts where evaluation_id = old.id
        and (state = 'pending' or (state = 'confirmed' and acknowledged_at is null)))) then
    raise exception 'grade_attempt_unresolved' using errcode = '23514';
  end if;
  return old;
end;
$$;
revoke all on function academic_access.guard_unresolved_grade_attempts() from public, anon, authenticated;
create trigger guard_course_grade_attempts before delete on public.courses
  for each row execute function academic_access.guard_unresolved_grade_attempts();
create trigger guard_group_grade_attempts before delete on public.groups
  for each row execute function academic_access.guard_unresolved_grade_attempts();
create trigger guard_evaluation_grade_attempts before delete on public.course_evaluations
  for each row execute function academic_access.guard_unresolved_grade_attempts();

-- Old clients must not bypass the coordinator, including delayed requests.
alter function public.save_group_grade(bigint,bigint,bigint,numeric,integer,text,uuid) set schema academic_access;
revoke all on function academic_access.save_group_grade(bigint,bigint,bigint,numeric,integer,text,uuid) from public, anon, authenticated;

create function public.coordinate_grade_attempt(
  target_course_id bigint, target_evaluation_id bigint, target_group_id bigint,
  operation text, attempt_id uuid default null, attempt_grade numeric default null,
  attempt_revision integer default null, attempt_reason text default null
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  a academic_access.grade_attempts%rowtype;
  saved record;
  prior academic_access.group_grade_operations%rowtype;
  normalized_reason text := nullif(regexp_replace(attempt_reason, '^[[:space:]]+|[[:space:]]+$', '', 'g'), '');
begin
  if auth.uid() is null then raise exception 'group_grade_access_denied' using errcode = '42501'; end if;
  perform 1 from public.profiles where id = auth.uid() and role = 'teacher' for share;
  if not found then raise exception 'group_grade_access_denied' using errcode = '42501'; end if;
  perform 1 from public.courses where id = target_course_id and teacher_id = auth.uid() for share;
  if not found then raise exception 'group_grade_access_denied' using errcode = '42501'; end if;
  -- This is also the lock used by the underlying grade writer.
  perform 1 from public.course_evaluations where id = target_evaluation_id and course_id = target_course_id for update;
  if not found then raise exception 'group_grade_resource_not_found' using errcode = 'P0002'; end if;
  perform 1 from public.groups where id = target_group_id and course_id = target_course_id for key share;
  if not found then raise exception 'group_grade_resource_not_found' using errcode = 'P0002'; end if;
  if current_setting('transaction_isolation') <> 'read committed' then
    raise exception 'group_grade_requires_read_committed' using errcode = '25001';
  end if;
  if attempt_id is not null then
    perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(attempt_id::text, 0));
  end if;

  if operation = 'discover' then
    select * into a from academic_access.grade_attempts
      where group_id = target_group_id and evaluation_id = target_evaluation_id
        and (state = 'pending' or (state = 'confirmed' and acknowledged_at is null))
      order by case when state = 'confirmed' then 0 else 1 end, created_at, id limit 1;
    if not found then return null; end if;
  elsif operation = 'prepare' or operation = 'abandon' then
    if attempt_id is null or attempt_grade is null or not (attempt_grade between 0 and 20)
      or attempt_grade <> round(attempt_grade, 2) or attempt_revision is null or attempt_revision < 0
      or char_length(normalized_reason) > 1000 then
      raise exception 'group_grade_invalid_value' using errcode = '22023';
    end if;
    select * into a from academic_access.grade_attempts where id = attempt_id;
    if found then
      if (operation = 'prepare' and a.actor_id <> auth.uid()) or
        (a.course_id, a.evaluation_id, a.group_id, a.grade, a.expected_revision, a.reason)
        is distinct from (target_course_id, target_evaluation_id, target_group_id, attempt_grade, attempt_revision, normalized_reason) then
        raise exception 'group_grade_operation_mismatch' using errcode = '22023';
      end if;
    else
      -- Receipts created before 0060 may refer to a committed operation.
      select * into prior from academic_access.group_grade_operations where operation_id = attempt_id;
      if found and (prior.actor_id, prior.course_id, prior.evaluation_id, prior.group_id, prior.grade, prior.expected_revision, prior.reason)
        is distinct from (auth.uid(), target_course_id, target_evaluation_id, target_group_id, attempt_grade, attempt_revision, normalized_reason) then
        raise exception 'group_grade_operation_mismatch' using errcode = '22023';
      end if;
      if prior.operation_id is not null then
        -- A legacy confirmation must remain visible even alongside a newer pending draft.
        insert into academic_access.grade_attempts(id, actor_id, course_id, evaluation_id, group_id, grade, expected_revision, reason, state, result_revision)
        values(attempt_id, auth.uid(), target_course_id, target_evaluation_id, target_group_id, attempt_grade, attempt_revision, normalized_reason, 'confirmed', prior.result_revision) returning * into a;
      elsif operation = 'abandon' then
        -- Fence a delayed prepare even if another attempt currently occupies the cell.
        insert into academic_access.grade_attempts(id, actor_id, course_id, evaluation_id, group_id, grade, expected_revision, reason, state)
        values(attempt_id, auth.uid(), target_course_id, target_evaluation_id, target_group_id, attempt_grade, attempt_revision, normalized_reason, 'abandoned') returning * into a;
      else
        select * into a from academic_access.grade_attempts where group_id = target_group_id and evaluation_id = target_evaluation_id
          and (state = 'pending' or (state = 'confirmed' and acknowledged_at is null))
          order by case when state = 'confirmed' then 0 else 1 end, created_at, id limit 1;
      end if;
      if not found then
        insert into academic_access.grade_attempts(id, actor_id, course_id, evaluation_id, group_id, grade, expected_revision, reason, state, result_revision)
        values(attempt_id, auth.uid(), target_course_id, target_evaluation_id, target_group_id, attempt_grade, attempt_revision, normalized_reason,
          case when prior.operation_id is not null then 'confirmed' when operation = 'abandon' then 'abandoned' else 'pending' end,
          prior.result_revision) returning * into a;
      end if;
    end if;
    if operation = 'abandon' and a.id = attempt_id and a.state = 'pending' then
      update academic_access.grade_attempts set state = 'abandoned' where id = a.id returning * into a;
    end if;
  elsif operation in ('confirm', 'acknowledge') then
    select * into a from academic_access.grade_attempts where id = attempt_id and course_id = target_course_id
      and evaluation_id = target_evaluation_id and group_id = target_group_id;
    if not found then raise exception 'grade_attempt_not_found' using errcode = '22023'; end if;
    if (a.grade, a.expected_revision, a.reason) is distinct from (attempt_grade, attempt_revision, normalized_reason) then
      raise exception 'group_grade_operation_mismatch' using errcode = '22023';
    end if;
    if operation = 'confirm' and a.state = 'pending' then
      if a.actor_id <> auth.uid() then raise exception 'grade_attempt_foreign_actor' using errcode = '42501'; end if;
      if exists (select 1 from academic_access.grade_attempts other where other.group_id = target_group_id
        and other.evaluation_id = target_evaluation_id and other.id <> a.id
        and other.state = 'confirmed' and other.acknowledged_at is null) then
        raise exception 'grade_confirmation_unacknowledged' using errcode = '55000';
      end if;
      select * into saved from academic_access.save_group_grade(a.course_id, a.evaluation_id, a.group_id, a.grade, a.expected_revision, a.reason, a.id);
      update academic_access.grade_attempts set state = 'confirmed', result_revision = saved.revision where id = a.id returning * into a;

    elsif operation = 'acknowledge' then
      if a.state <> 'confirmed' then raise exception 'grade_attempt_not_confirmed' using errcode = '22023'; end if;
      update academic_access.grade_attempts set acknowledged_at = coalesce(acknowledged_at, now()) where id = a.id returning * into a;
    end if;
  else
    raise exception 'invalid_operation' using errcode = '22023';
  end if;
  return jsonb_build_object('id', a.id, 'grade', a.grade, 'expected_revision', a.expected_revision,
    'reason', coalesce(a.reason, ''), 'state', a.state, 'result_revision', a.result_revision,
    'acknowledged', a.acknowledged_at is not null, 'can_manage', true, 'can_confirm', a.actor_id = auth.uid());
end;
$$;
revoke all on function public.coordinate_grade_attempt(bigint,bigint,bigint,text,uuid,numeric,integer,text) from public, anon;
grant execute on function public.coordinate_grade_attempt(bigint,bigint,bigint,text,uuid,numeric,integer,text) to authenticated;

create function public.discover_course_grade_attempts(target_course_id bigint)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare result jsonb;
begin
  if auth.uid() is null then raise exception 'group_grade_access_denied' using errcode = '42501'; end if;
  perform 1 from public.profiles where id = auth.uid() and role = 'teacher' for share;
  if not found then raise exception 'group_grade_access_denied' using errcode = '42501'; end if;
  perform 1 from public.courses where id = target_course_id and teacher_id = auth.uid() for share;
  if not found then raise exception 'group_grade_access_denied' using errcode = '42501'; end if;
  select coalesce(jsonb_agg(jsonb_build_object(
    'group_id', a.group_id, 'evaluation_id', a.evaluation_id,
    'id', a.id, 'grade', a.grade, 'expected_revision', a.expected_revision,
    'reason', coalesce(a.reason, ''), 'state', a.state, 'result_revision', a.result_revision,
    'acknowledged', a.acknowledged_at is not null, 'can_manage', true, 'can_confirm', a.actor_id = auth.uid()
  )), '[]'::jsonb) into result from (
    select distinct on (group_id, evaluation_id) * from academic_access.grade_attempts
    where course_id = target_course_id and (state = 'pending' or (state = 'confirmed' and acknowledged_at is null))
    order by group_id, evaluation_id, case when state = 'confirmed' then 0 else 1 end, created_at, id
  ) a;
  return result;
end;
$$;
revoke all on function public.discover_course_grade_attempts(bigint) from public, anon;
grant execute on function public.discover_course_grade_attempts(bigint) to authenticated;
