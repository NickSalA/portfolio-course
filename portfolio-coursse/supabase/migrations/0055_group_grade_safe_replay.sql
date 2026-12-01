create or replace function public.save_group_grade(
  target_course_id bigint,
  target_evaluation_id bigint,
  target_group_id bigint,
  new_grade numeric,
  expected_revision integer,
  correction_reason text default null
)
returns table (grade numeric, revision integer)
language plpgsql security definer set search_path = ''
as $$
declare
  activity_at timestamptz;
  saved public.group_grades%rowtype;
  participant_ids bigint[];
  has_unknown boolean;
  reason text := nullif(regexp_replace(correction_reason, '^[[:space:]]+|[[:space:]]+$', '', 'g'), '');
begin
  if not public.is_teacher_of_course(target_course_id) or auth.uid() is null then
    raise exception 'group_grade_access_denied' using errcode = '42501';
  end if;
  if current_setting('transaction_isolation') <> 'read committed' then
    raise exception 'group_grade_requires_read_committed' using errcode = '25001';
  end if;

  -- Use the same evaluation lock as the GRP-06 date confirmation.
  select e.performed_at into activity_at from public.course_evaluations e
  where e.id = target_evaluation_id and e.course_id = target_course_id for update;
  if not found or not exists (
    select 1 from public.groups g where g.id = target_group_id and g.course_id = target_course_id for key share
  ) then
    raise exception 'group_grade_resource_not_found' using errcode = 'P0002';
  end if;

  if new_grade is null or not (new_grade between 0 and 20)
    or new_grade <> round(new_grade, 2) or expected_revision is null or expected_revision < 0 then
    raise exception 'group_grade_invalid_value' using errcode = '22023';
  end if;

  select gg.* into saved from public.group_grades gg
  where gg.group_id = target_group_id and gg.evaluation_id = target_evaluation_id;

  if saved.grade is not null and saved.revision = 0 then
    raise exception 'group_grade_legacy_unverified' using errcode = '23514';
  end if;
  if saved.grade = new_grade then
    -- Only the immediately preceding write can confirm a lost response.
    if expected_revision <> saved.revision - 1 or not (
      (saved.revision = 1 and reason is null) or exists (
        select 1 from academic_access.group_grade_corrections c
        where c.grade_id = saved.id and c.revision = saved.revision
          and c.actor_id = auth.uid() and c.reason = reason and c.new_grade = saved.grade
      )
    ) then
      raise exception 'group_grade_conflict' using errcode = '40001';
    end if;
    return query select saved.grade, saved.revision;
    return;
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
    lock table public.authorized_students, public.course_students, academic_access.group_membership_history in share mode;
    -- The wait above can outlive the original authorization check.
    if not public.is_teacher_of_course(target_course_id) then
      raise exception 'group_grade_access_denied' using errcode = '42501';
    end if;

    select array_agg(p.enrollment_id) filter (where p.membership_state = 'grouped' and p.group_id = target_group_id),
           coalesce(bool_or(p.membership_state = 'unknown'), false)
      into participant_ids, has_unknown
    from public.resolve_activity_participants(target_course_id, target_evaluation_id) p;

    if has_unknown then
      raise exception 'group_grade_participants_unknown' using errcode = '23514';
    end if;
    if participant_ids is null then
      raise exception 'group_grade_participants_empty' using errcode = '23514';
    end if;

    if saved.id is null then
      insert into public.group_grades (group_id, evaluation_id, grade, revision, participants_at)
      values (target_group_id, target_evaluation_id, new_grade, 1, activity_at);
    else
      update public.group_grades gg set grade = new_grade, revision = 1, participants_at = activity_at,
        updated_at = pg_catalog.clock_timestamp() where gg.id = saved.id;
    end if;

    insert into academic_access.group_grade_participants (group_id, evaluation_id, enrollment_id)
    select target_group_id, target_evaluation_id, p from unnest(participant_ids) as p;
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
  return query select new_grade, saved.revision + 1;
end;
$$;
