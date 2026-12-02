-- Existing rows cannot reliably be classified by their timestamps, including rows
-- written by 0062. Keep the historical date guard for all of them.
alter table public.group_grades
  add column recipient_basis text not null default 'historical'
  check (recipient_basis in ('historical', 'current'));

create or replace function academic_access.save_group_grade(
  target_course_id bigint,
  target_evaluation_id bigint,
  target_group_id bigint,
  new_grade numeric,
  expected_revision integer,
  correction_reason text default null,
  operation_id uuid default pg_catalog.gen_random_uuid()
)
returns table (grade numeric, revision integer)
language plpgsql security definer set search_path = ''
as $$
declare
  activity_at timestamptz;
  saved public.group_grades%rowtype;
  participant_ids bigint[];
  captured_at timestamptz;
  prior academic_access.group_grade_operations%rowtype;
  reason text := nullif(regexp_replace(correction_reason, '^[[:space:]]+|[[:space:]]+$', '', 'g'), '');
begin
  if not public.is_teacher_of_course(target_course_id) or auth.uid() is null then
    raise exception 'group_grade_access_denied' using errcode = '42501';
  end if;
  if current_setting('transaction_isolation') <> 'read committed' then
    raise exception 'group_grade_requires_read_committed' using errcode = '25001';
  end if;

  if operation_id is null then
    raise exception 'group_grade_operation_required' using errcode = '22023';
  end if;
  -- Serialize reuse of an operation ID even across different evaluations.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(operation_id::text, 0));

  -- Use the same evaluation lock as the GRP-06 date confirmation.
  select e.performed_at into activity_at from public.course_evaluations e
  where e.id = target_evaluation_id and e.course_id = target_course_id for update;
  if not found or not exists (
    select 1 from public.groups g where g.id = target_group_id and g.course_id = target_course_id for key share
  ) then
    raise exception 'group_grade_resource_not_found' using errcode = 'P0002';
  end if;

  if not public.is_teacher_of_course(target_course_id) or auth.uid() is null then
    raise exception 'group_grade_access_denied' using errcode = '42501';
  end if;

  if new_grade is null or not (new_grade between 0 and 20)
    or new_grade <> round(new_grade, 2) or expected_revision is null or expected_revision < 0 then
    raise exception 'group_grade_invalid_value' using errcode = '22023';
  end if;

  select o.* into prior from academic_access.group_grade_operations o
  where o.operation_id = save_group_grade.operation_id;
  if found then
    if (prior.actor_id, prior.course_id, prior.evaluation_id, prior.group_id, prior.grade, prior.expected_revision, prior.reason)
      is distinct from (auth.uid(), target_course_id, target_evaluation_id, target_group_id, new_grade, expected_revision, reason) then
      raise exception 'group_grade_operation_mismatch' using errcode = '22023';
    end if;
    return query select prior.grade, prior.result_revision;
    return;
  end if;

  select gg.* into saved from public.group_grades gg
  where gg.group_id = target_group_id and gg.evaluation_id = target_evaluation_id;

  if saved.grade is not null and saved.revision = 0 then
    raise exception 'group_grade_legacy_unverified' using errcode = '23514';
  end if;
  if saved.grade = new_grade then
    raise exception 'group_grade_conflict' using errcode = '40001';
  end if;
  if expected_revision <> coalesce(saved.revision, 0) then
    raise exception 'group_grade_conflict' using errcode = '40001';
  end if;

  if saved.grade is null then
    if reason is not null then
      raise exception 'group_grade_invalid_initial_reason' using errcode = '22023';
    end if;
    if activity_at is null then
      raise exception 'activity_time_required' using errcode = '22004';
    end if;
    lock table public.authorized_students, public.course_students in share mode;
    -- The wait above can outlive the original authorization check.
    if not public.is_teacher_of_course(target_course_id) then
      raise exception 'group_grade_access_denied' using errcode = '42501';
    end if;

    captured_at := pg_catalog.clock_timestamp();
    select array_agg(cs.id order by cs.id) into participant_ids
    from public.course_students cs
    join public.authorized_students a
      on a.id = cs.authorized_student_id and a.course_id = cs.course_id
    where cs.course_id = target_course_id and cs.group_id = target_group_id
      and cs.status = 'active' and a.status = 'active'
      and not exists (
        select 1 from academic_access.group_grade_participants p
        where p.evaluation_id = target_evaluation_id and p.enrollment_id = cs.id
      );
    if participant_ids is null then
      if exists (
        select 1 from public.course_students cs
        join public.authorized_students a on a.id = cs.authorized_student_id and a.course_id = cs.course_id
        where cs.course_id = target_course_id and cs.group_id = target_group_id
          and cs.status = 'active' and a.status = 'active'
      ) then
        raise exception 'group_grade_all_active_participants_already_attributed' using errcode = '23514';
      end if;
      raise exception 'group_grade_participants_empty' using errcode = '23514';
    end if;

    if saved.id is null then
      insert into public.group_grades (group_id, evaluation_id, grade, revision, participants_at, recipient_basis)
      values (target_group_id, target_evaluation_id, new_grade, 1, captured_at, 'current');
    else
      update public.group_grades gg set grade = new_grade, revision = 1, participants_at = captured_at,
        recipient_basis = 'current', updated_at = pg_catalog.clock_timestamp() where gg.id = saved.id;
    end if;

    insert into academic_access.group_grade_participants (group_id, evaluation_id, enrollment_id)
    select target_group_id, target_evaluation_id, p from unnest(participant_ids) as p;
    insert into academic_access.group_grade_operations values
      (operation_id, auth.uid(), target_course_id, target_evaluation_id, target_group_id, new_grade, expected_revision, reason, 1);
    return query select new_grade, 1;
    return;
  end if;

  if reason is null or char_length(reason) > 1000 then
    raise exception 'group_grade_reason_required' using errcode = '22023';
  end if;
  if not public.is_teacher_of_course(target_course_id) then
    raise exception 'group_grade_access_denied' using errcode = '42501';
  end if;
  insert into academic_access.group_grade_corrections
    (grade_id, revision, previous_grade, new_grade, actor_id, reason)
  values (saved.id, saved.revision + 1, saved.grade, new_grade, auth.uid(), reason);

  update public.group_grades gg set grade = new_grade, revision = saved.revision + 1,
    updated_at = pg_catalog.clock_timestamp() where gg.id = saved.id;
  insert into academic_access.group_grade_operations values
    (operation_id, auth.uid(), target_course_id, target_evaluation_id, target_group_id, new_grade, expected_revision, reason, saved.revision + 1);
  return query select new_grade, saved.revision + 1;
end;
$$;

revoke all on function academic_access.save_group_grade(bigint,bigint,bigint,numeric,integer,text,uuid) from public, anon, authenticated;

create or replace function academic_access.guard_evaluation_grade_history()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    if exists (select 1 from public.group_grades g where g.evaluation_id = old.id and g.grade is not null) then
      raise exception 'graded_activity_cannot_be_deleted' using errcode = '23514';
    end if;
    return old;
  end if;

  if old.performed_at is distinct from new.performed_at and exists (
    select 1 from public.group_grades g
    where g.evaluation_id = old.id and g.revision > 0 and g.recipient_basis = 'historical'
  ) and exists (
    with proposed as materialized (
      select x.enrollment_id, x.new_state, x.new_group_id
      from jsonb_to_recordset(academic_access.activity_date_impact(old.course_id, old.performed_at, new.performed_at))
        as x(enrollment_id bigint, new_state text, new_group_id bigint)
    ), graded_groups as (
      select g.group_id from public.group_grades g
      where g.evaluation_id = old.id and g.revision > 0 and g.recipient_basis = 'historical'
    ), frozen as (
      select p.group_id, p.enrollment_id from academic_access.group_grade_participants p
      join graded_groups g on g.group_id = p.group_id
      where p.evaluation_id = old.id
    ), proposed_members as (
      select x.new_group_id group_id, x.enrollment_id from proposed x
      join graded_groups g on g.group_id = x.new_group_id where x.new_state = 'grouped'
    )
    select null::bigint, enrollment_id from proposed where new_state = 'unknown'
    union all
    (select * from frozen except select * from proposed_members)
    union all
    (select * from proposed_members except select * from frozen)
  ) then
    raise exception 'activity_date_changes_graded_participants' using errcode = '23514';
  end if;
  return new;
end;
$$;
revoke all on function academic_access.guard_evaluation_grade_history() from public, anon, authenticated;
