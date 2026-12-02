\set ON_ERROR_STOP on
begin;
create temporary table qa_fixture_transaction () on commit drop;
\ir fixtures.sql

-- The activity predates both current memberships; an unrelated unknown must not block capture.
insert into public.authorized_students(course_id, email) values (:course_a_id, 'qa-unlinked-capture@example.test');
insert into public.groups(course_id, name, position, capacity)
values (:course_a_id, 'QA A3', 3, 2) returning id as group_a3_id \gset
update public.course_evaluations set performed_at = now() - interval '1 day' where id = :eval_a_t2_id;
select set_config('qa.capture_before', clock_timestamp()::text, true) \g /dev/null
set local role authenticated;
select set_config('request.jwt.claims', '{"amr":[{"method":"oauth"}]}', true),
       set_config('request.jwt.claim.sub', :teacher_a, true) \g /dev/null
select * from pg_temp.qa_save_grade(:course_a_id, :eval_a_t2_id, :group_a1_id, 12, 0, null, '61000000-0000-4000-8000-000000000001');
reset role;
select set_config('qa.capture_after', clock_timestamp()::text, true) \g /dev/null
do $$
begin
  if not exists (select 1 from public.group_grades g where g.evaluation_id = current_setting('qa.eval_a_t2_id')::bigint
    and g.group_id = current_setting('qa.group_a1_id')::bigint and g.recipient_basis = 'current'
    and g.participants_at between current_setting('qa.capture_before')::timestamptz and current_setting('qa.capture_after')::timestamptz
    and g.participants_at <> (select performed_at from public.course_evaluations where id = g.evaluation_id)) then
    raise exception 'FAIL: capture instant or basis incorrect';
  end if;
end $$;

-- S2 is already attributed to A1. After moving to A2, only S1 may receive A2.
update public.course_students set group_id = :group_a2_id where id = :enrollment_s2_id;
set local role authenticated;
select * from pg_temp.qa_save_grade(:course_a_id, :eval_a_t2_id, :group_a2_id, 15, 0, null, '61000000-0000-4000-8000-000000000002');
reset role;
do $$
begin
  if not exists (select 1 from academic_access.group_grade_participants where evaluation_id = current_setting('qa.eval_a_t2_id')::bigint
    and group_id = current_setting('qa.group_a1_id')::bigint and enrollment_id = current_setting('qa.enrollment_s2_id')::bigint)
  or not exists (select 1 from academic_access.group_grade_participants where evaluation_id = current_setting('qa.eval_a_t2_id')::bigint
    and group_id = current_setting('qa.group_a2_id')::bigint and enrollment_id = current_setting('qa.enrollment_s1_id')::bigint)
  or (select count(*) from academic_access.group_grade_participants where evaluation_id = current_setting('qa.eval_a_t2_id')::bigint) <> 2 then
    raise exception 'FAIL: existing attribution was moved or new recipient omitted';
  end if;
end $$;
update public.course_students set group_id = :group_a3_id where id = :enrollment_s2_id;
select set_config('qa.group_a3_id', :'group_a3_id', true) \g /dev/null
set local role authenticated;
do $$
begin
  begin
    perform pg_temp.qa_save_grade(current_setting('qa.course_a_id')::bigint, current_setting('qa.eval_a_t2_id')::bigint,
      current_setting('qa.group_a3_id')::bigint, 10, 0);
    raise exception 'FAIL: all-attributed group accepted';
  exception when check_violation then
    if sqlerrm <> 'group_grade_all_active_participants_already_attributed' then raise; end if;
  end;
end $$;
-- The current roster basis must not make an audited date correction depend on history.
do $$
declare r record;
begin
  select * into strict r from public.review_activity_date_correction(current_setting('qa.course_a_id')::bigint,
    current_setting('qa.eval_a_t2_id')::bigint, now() - interval '2 days', 'Correct date');
  perform public.confirm_activity_date_correction(current_setting('qa.course_a_id')::bigint,
    current_setting('qa.eval_a_t2_id')::bigint, r.review_id);
end $$;
reset role;
do $$
begin
  if (select count(*) from academic_access.group_grade_participants where evaluation_id = current_setting('qa.eval_a_t2_id')::bigint) <> 2 then
    raise exception 'FAIL: date correction changed frozen recipients';
  end if;
end $$;

-- Simulate an existing historical attribution in a mixed evaluation. It must
-- retain the old guard even alongside a current-roster grade.
update public.group_grades set recipient_basis = 'historical'
where evaluation_id = :eval_a_t2_id and group_id = :group_a1_id;
set local role authenticated;
do $$
declare r record;
begin
  select * into strict r from public.review_activity_date_correction(current_setting('qa.course_a_id')::bigint,
    current_setting('qa.eval_a_t2_id')::bigint, now() - interval '3 days', 'Another date');
  begin
    perform public.confirm_activity_date_correction(current_setting('qa.course_a_id')::bigint,
      current_setting('qa.eval_a_t2_id')::bigint, r.review_id);
    raise exception 'FAIL: historical guard bypassed in mixed evaluation';
  exception when check_violation then
    if sqlerrm <> 'activity_date_changes_graded_participants' then raise; end if;
  end;
end $$;
reset role;
rollback;
\echo 'PASS: capture timestamp, transfer attribution and mixed date guard'
