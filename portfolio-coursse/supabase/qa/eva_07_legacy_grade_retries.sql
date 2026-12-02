\set ON_ERROR_STOP on
begin;
create temporary table qa_fixture_transaction () on commit drop;
\ir fixtures.sql

select set_config('qa.before_move', (max(valid_from) - interval '1 microsecond')::text, true)
from academic_access.group_membership_history where enrollment_id = :enrollment_s1_id \g /dev/null
set local role authenticated;
select set_config('request.jwt.claims', '{"amr":[{"method":"oauth"}]}', true),
       set_config('request.jwt.claim.sub', :teacher_a, true) \g /dev/null

select public.set_activity_performed_at(:course_a_id, :eval_a_t2_id, current_setting('qa.before_move')::timestamptz) \g /dev/null

do $$
declare
  course bigint := current_setting('qa.course_a_id')::bigint;
  evaluation bigint := current_setting('qa.eval_a_t2_id')::bigint;
  group_id bigint := current_setting('qa.group_a1_id')::bigint;
  result record;
begin
  -- The legacy endpoint must be absent and the underlying writer unavailable.
  if to_regprocedure('public.save_group_grade(bigint,bigint,bigint,numeric,integer,text,uuid)') is not null
    or has_function_privilege('authenticated', 'academic_access.save_group_grade(bigint,bigint,bigint,numeric,integer,text,uuid)', 'execute') then
    raise exception 'FAIL: legacy grade endpoint remains accessible';
  end if;
  -- Distinct coordinated attempts must not be treated as replays.
  select * into strict result from pg_temp.qa_save_grade(
    target_course_id => course, target_evaluation_id => evaluation,
    target_group_id => group_id, new_grade => 10, expected_revision => 0);
  if (result.grade, result.revision) is distinct from (10::numeric, 1) then
    raise exception 'FAIL: legacy initial save';
  end if;
  begin
    perform pg_temp.qa_save_grade(course, evaluation, group_id, 10, 0);
    raise exception 'FAIL: legacy initial retry was reported as replay';
  exception when serialization_failure then
    if sqlerrm <> 'group_grade_conflict' then raise; end if;
  end;
  select * into strict result from pg_temp.qa_save_grade(course, evaluation, group_id, 15, 1, 'Correction');
  if (result.grade, result.revision) is distinct from (15::numeric, 2) then
    raise exception 'FAIL: legacy correction';
  end if;
  begin
    perform pg_temp.qa_save_grade(course, evaluation, group_id, 15, 1, 'Correction');
    raise exception 'FAIL: legacy correction retry was reported as replay';
  exception when serialization_failure then
    if sqlerrm <> 'group_grade_conflict' then raise; end if;
  end;
  begin
    perform pg_temp.qa_save_grade(course, evaluation, group_id, 10, 0);
    raise exception 'FAIL: stale retry overwrote correction';
  exception when serialization_failure then
    if sqlerrm <> 'group_grade_conflict' then raise; end if;
  end;
  select * into strict result from pg_temp.qa_save_grade(course, evaluation, group_id, 17, 2, 'New correction', '00000000-0000-4000-8000-000000005801');
  select * into strict result from pg_temp.qa_save_grade(course, evaluation, group_id, 17, 2, 'New correction', '00000000-0000-4000-8000-000000005801');
  if (result.grade, result.revision) is distinct from (17::numeric, 3) then
    raise exception 'FAIL: keyed replay';
  end if;
end;
$$;
reset role;
do $$
declare saved public.group_grades%rowtype;
begin
  select * into strict saved from public.group_grades
  where group_id = current_setting('qa.group_a1_id')::bigint
    and evaluation_id = current_setting('qa.eval_a_t2_id')::bigint;
  if (saved.grade, saved.revision) is distinct from (17::numeric, 3)
    or (select count(*) from academic_access.group_grade_corrections where grade_id = saved.id) <> 2
    or (select count(*) from academic_access.group_grade_operations where group_id = saved.group_id and evaluation_id = saved.evaluation_id) <> 3
    or (select array_agg(enrollment_id order by enrollment_id) from academic_access.group_grade_participants where group_id = saved.group_id and evaluation_id = saved.evaluation_id)
          is distinct from array[current_setting('qa.enrollment_s2_id')::bigint] then
    raise exception 'FAIL: retries changed grade, audit, operations or participants';
  end if;
end;
$$;
rollback;
\echo 'PASS EVA-07 legacy grade retries'
