begin;

-- Create and date together so a failed date never leaves an unintended evaluation.
create function public.create_dated_evaluation(
  course_public_id uuid, evaluation_name text, activity_at timestamptz default null
) returns bigint
language plpgsql security definer set search_path = '' as $$
declare
  target_course bigint;
  evaluation_id bigint;
  occurrence timestamptz := coalesce(activity_at, pg_catalog.statement_timestamp());
begin
  select c.id into target_course from public.courses c
  where c.public_id = course_public_id;
  if target_course is null or not public.is_teacher_of_course(target_course) then
    raise exception 'activity_access_denied' using errcode = '42501';
  end if;
  if evaluation_name is null or pg_catalog.btrim(evaluation_name) = ''
     or not pg_catalog.isfinite(occurrence)
     or occurrence > pg_catalog.statement_timestamp() then
    raise exception 'invalid_activity_time_or_name' using errcode = '22023';
  end if;

  perform 1 from public.courses where id = target_course for update;
  insert into public.course_evaluations (course_id, name, position)
  select target_course, pg_catalog.btrim(evaluation_name), coalesce(max(e.position), 0) + 1
  from public.course_evaluations e where e.course_id = target_course
  returning id into evaluation_id;
  perform public.set_activity_performed_at(target_course, evaluation_id, occurrence);
  return evaluation_id;
end;
$$;
revoke all on function public.create_dated_evaluation(uuid, text, timestamptz) from public, anon;
grant execute on function public.create_dated_evaluation(uuid, text, timestamptz) to authenticated;

commit;
