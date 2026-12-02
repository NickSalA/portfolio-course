\set ON_ERROR_STOP on
begin;
create temporary table qa_fixture_transaction () on commit drop;
\ir fixtures.sql

-- S1 has moved to A2; an unrelated authorization has no enrollment or history.
insert into public.authorized_students(course_id, email) values (:course_a_id, 'qa-unlinked-grade@example.test');
update public.course_evaluations set performed_at = now() - interval '1 day' where id = :eval_a_t2_id;
set local role authenticated;
select set_config('request.jwt.claims', '{"amr":[{"method":"oauth"}]}', true),
       set_config('request.jwt.claim.sub', :teacher_a, true) \g /dev/null
select * from pg_temp.qa_save_grade(:course_a_id, :eval_a_t2_id, :group_a1_id, 12, 0, null, '60000000-0000-4000-8000-000000000001');
reset role;
do $$
begin
  if (select array_agg(enrollment_id order by enrollment_id) from academic_access.group_grade_participants
      where evaluation_id = current_setting('qa.eval_a_t2_id')::bigint)
      is distinct from array[current_setting('qa.enrollment_s2_id')::bigint] then
    raise exception 'FAIL: initial recipients are not the current active roster';
  end if;
end $$;
-- Move S1 into A1 after saving; corrections and replay must not change recipients.
update public.course_students set group_id = :group_a1_id where id = :enrollment_s1_id;
set local role authenticated;
select * from pg_temp.qa_save_grade(:course_a_id, :eval_a_t2_id, :group_a1_id, 12, 0, null, '60000000-0000-4000-8000-000000000001');
select * from pg_temp.qa_save_grade(:course_a_id, :eval_a_t2_id, :group_a1_id, 13, 1, 'Correction', '60000000-0000-4000-8000-000000000002');
do $$
begin
  begin
    perform pg_temp.qa_save_grade(current_setting('qa.course_a_id')::bigint, current_setting('qa.eval_a_t2_id')::bigint,
      current_setting('qa.group_b1_id')::bigint, 12, 0);
    raise exception 'FAIL: foreign group accepted';
  exception when no_data_found then null; end;
end $$;
select set_config('request.jwt.claim.sub', :teacher_b, true) \g /dev/null
do $$
begin
  begin
    perform pg_temp.qa_save_grade(current_setting('qa.course_a_id')::bigint, current_setting('qa.eval_a_t2_id')::bigint,
      current_setting('qa.group_a1_id')::bigint, 14, 2, 'Unauthorized');
    raise exception 'FAIL: foreign teacher accepted';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
do $$
begin
  if (select array_agg(enrollment_id order by enrollment_id) from academic_access.group_grade_participants
      where evaluation_id = current_setting('qa.eval_a_t2_id')::bigint)
      is distinct from array[current_setting('qa.enrollment_s2_id')::bigint] then
    raise exception 'FAIL: frozen recipients changed';
  end if;
  if not exists (select 1 from academic_access.group_grade_corrections c
    join public.group_grades g on g.id = c.grade_id
    where g.evaluation_id = current_setting('qa.eval_a_t2_id')::bigint
      and c.previous_grade = 12 and c.new_grade = 13 and c.reason = 'Correction') then
    raise exception 'FAIL: correction audit missing';
  end if;
  if has_function_privilege('authenticated', 'academic_access.save_group_grade(bigint,bigint,bigint,numeric,integer,text,uuid)', 'EXECUTE') then
    raise exception 'FAIL: private writer exposed';
  end if;
end $$;
rollback;
\echo 'PASS: current grade recipients, frozen roster, correction audit and access'
