\set ON_ERROR_STOP on
begin;
create temporary table qa_fixture_transaction () on commit drop;
\ir fixtures.sql

-- 1. Open, close, and reopen selection window for course A without affecting course B.
set local role authenticated;
select set_config('request.jwt.claims', '{"amr":[{"method":"oauth"}]}', true) \g /dev/null
select set_config('request.jwt.claim.sub', :teacher_a, true) \g /dev/null

-- Close course A window
select public.configure_course_group_selection(
  :course_a_id,
  (now() at time zone 'America/Lima')::date - 5, '00:00',
  (now() at time zone 'America/Lima')::date - 2, '00:00'
);

select set_config('request.jwt.claim.sub', :student_2, true) \g /dev/null
do $$
begin
  perform public.select_course_group(current_setting('qa.enrollment_s2_id')::bigint, current_setting('qa.group_a2_id')::bigint);
  raise exception 'FAIL GRP-05: student selected group while window closed';
exception when others then
  if sqlerrm <> 'group_selection_closed' then raise; end if;
end $$;

-- Reopen course A window for all students in course A; course B remains unconfigured/closed.
select set_config('request.jwt.claim.sub', :teacher_a, true) \g /dev/null
select public.configure_course_group_selection(
  :course_a_id,
  (now() at time zone 'America/Lima')::date - 1, '00:00',
  (now() at time zone 'America/Lima')::date + 2, '23:59'
);

reset role;
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password,
  email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at
) values (
  '00000000-0000-0000-0000-000000000000', 'f8000000-0000-4000-8000-000000000009',
  'authenticated', 'authenticated', 'qa-student-b-only@example.test', '',
  now(), '{"provider":"google","providers":["google"]}', '{}', now(), now()
);
insert into auth.identities (provider_id, user_id, identity_data, provider)
values (
  'f8000000-0000-4000-8000-000000000009', 'f8000000-0000-4000-8000-000000000009',
  '{"email":"qa-student-b-only@example.test","email_verified":true}', 'google'
);
insert into public.authorized_students (course_id, email, full_name)
values (:course_b_id, 'qa-student-b-only@example.test', 'QA Student B')
returning id as auth_sb_id \gset
insert into public.course_students (course_id, student_id, authorized_student_id, status)
values (:course_b_id, 'f8000000-0000-4000-8000-000000000009', :auth_sb_id, 'active')
returning id as enrollment_sb_id \gset
select set_config('qa.enrollment_sb_id', :'enrollment_sb_id', true) \g /dev/null;

set local role authenticated;
select set_config('request.jwt.claim.sub', 'f8000000-0000-4000-8000-000000000009', true) \g /dev/null
do $$
begin
  perform public.select_course_group(current_setting('qa.enrollment_sb_id')::bigint, current_setting('qa.group_b1_id')::bigint);
  raise exception 'FAIL GRP-05: course B window was affected by reopening course A';
exception when others then
  if sqlerrm <> 'group_selection_closed' then raise; end if;
end $$;

-- 2. Capacity reduction preserves empty group that has grades.
reset role;
insert into public.groups (course_id, name, capacity, position)
values (:course_a_id, 'Grupo 3', 2, 3)
returning id as group_a3_id \gset
select set_config('qa.group_a3_id', :'group_a3_id', true) \g /dev/null;
insert into public.group_grades (group_id, evaluation_id, grade)
values (:group_a3_id, :eval_a_t2_id, 15);

set local role authenticated;
select set_config('request.jwt.claim.sub', :teacher_a, true) \g /dev/null
select * from public.synchronize_course_groups(:course_a_id, 2, 1) \g /dev/null;
reset role;
do $$
begin
  if not exists (select 1 from public.groups where id = current_setting('qa.group_a3_id')::bigint) then
    raise exception 'FAIL GRP-05: capacity/group count reduction deleted group with grades';
  end if;
end $$;

-- 3. Historical trajectory: S1 was in A1 for T1, moved to A2 for T2.
select max(valid_from) as move_at, max(valid_from) - interval '1 microsecond' as before_move
from academic_access.group_membership_history where enrollment_id = :enrollment_s1_id \gset
select set_config('qa.before_move', :'before_move', true), set_config('qa.move_at', :'move_at', true) \g /dev/null;

delete from public.group_grades where evaluation_id = :eval_a_t1_id;
set local role authenticated;
select set_config('request.jwt.claim.sub', :teacher_a, true) \g /dev/null
select public.set_activity_performed_at(:course_a_id, :eval_a_t1_id, :'before_move') \g /dev/null;
select public.set_activity_performed_at(:course_a_id, :eval_a_t2_id, :'move_at') \g /dev/null;
select * from public.save_group_grade(:course_a_id, :eval_a_t1_id, :group_a1_id, 14, 0) \g /dev/null;
select * from public.save_group_grade(:course_a_id, :eval_a_t2_id, :group_a2_id, 19, 0) \g /dev/null;

select set_config('request.jwt.claim.sub', :teacher_a, true) \g /dev/null
do $$
declare
  c_a bigint := current_setting('qa.course_a_id')::bigint;
  s1 bigint := current_setting('qa.auth_s1_id')::bigint;
  t1 bigint := current_setting('qa.eval_a_t1_id')::bigint;
  t2 bigint := current_setting('qa.eval_a_t2_id')::bigint;
  a1 bigint := current_setting('qa.group_a1_id')::bigint;
  a2 bigint := current_setting('qa.group_a2_id')::bigint;
begin
  if not exists (
    select 1 from public.list_course_export_grade_attributions(c_a) r
    where r.authorized_student_id = s1 and r.evaluation_id = t1 and r.group_id = a1 and r.grade = 14
  ) then
    raise exception 'FAIL GRP-05: S1 lost historical A1 grade for T1';
  end if;

  if not exists (
    select 1 from public.list_course_export_grade_attributions(c_a) r
    where r.authorized_student_id = s1 and r.evaluation_id = t2 and r.group_id = a2 and r.grade = 19
  ) then
    raise exception 'FAIL GRP-05: S1 missing A2 grade for T2';
  end if;
end $$;

reset role;
\echo 'PASS GRP-05: window open/close/reopen, course isolation, grade-bearing group preservation, and T1->A1 / T2->A2 history'
rollback;
