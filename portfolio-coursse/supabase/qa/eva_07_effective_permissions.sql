\set ON_ERROR_STOP on
begin;
-- This suite must run against the isolated Supabase instance with its actual grants.
create temporary table qa_fixture_transaction () on commit drop;
\ir fixtures.sql
select set_config('qa.course_public', (select public_id::text from public.courses where id = :course_a_id), true),
       set_config('qa.period_public', (select public_id::text from public.academic_periods where id = :period_id), true),
       set_config('qa.student_1', :student_1, true) \g /dev/null
insert into public.point_attempts(id, authorized_student_id, created_by, points, reason, state)
values ('a7000000-0000-4000-8000-000000000091', :auth_s1_id, :teacher_a, 2, 'permissions', 'pending');
insert into public.point_transactions(public_id, authorized_student_id, created_by, points, reason)
values ('a7000000-0000-4000-8000-000000000092', :auth_s1_id, :teacher_a, 2, 'permissions');

set local role anon;
select set_config('request.jwt.claims', '{}', true), set_config('request.jwt.claim.sub', '', true) \g /dev/null
do $$
declare n bigint;
begin
  begin perform count(*) from public.point_attempts; raise exception 'anon read attempts';
  exception when insufficient_privilege then null; end;
  begin insert into public.point_attempts(id, authorized_student_id, created_by, points, state)
    values (gen_random_uuid(), current_setting('qa.auth_s1_id')::bigint, current_setting('qa.teacher_a')::uuid, 1, 'pending');
    raise exception 'anon inserted attempt'; exception when insufficient_privilege then null; end;
  begin update public.point_attempts set points = 99; raise exception 'anon updated attempts';
  exception when insufficient_privilege then null; end;
  begin delete from public.point_attempts; raise exception 'anon deleted attempts';
  exception when insufficient_privilege then null; end;
  select count(*) into n from public.point_transactions;
  if n <> 0 then raise exception 'anon read % point transactions', n; end if;
  begin insert into public.point_transactions(authorized_student_id, created_by, points)
    values (current_setting('qa.auth_s1_id')::bigint, current_setting('qa.teacher_a')::uuid, 1);
    raise exception 'anon inserted points'; exception when insufficient_privilege then null; end;
  update public.point_transactions set points = 99;
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'anon updated points'; end if;
  delete from public.point_transactions;
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'anon deleted points'; end if;
  begin perform public.coordinate_grade_attempt(current_setting('qa.course_a_id')::bigint,
    current_setting('qa.eval_a_t2_id')::bigint, current_setting('qa.group_a1_id')::bigint, 'discover');
    raise exception 'anon executed grade coordinator'; exception when insufficient_privilege then null; end;
  begin execute 'select count(*) from academic_access.grade_attempts';
    raise exception 'anon read grade attempts'; exception when insufficient_privilege then null; end;
  begin perform public.coordinate_point_attempt(current_setting('qa.auth_s1_id')::bigint,
    current_setting('qa.course_public')::uuid, current_setting('qa.period_public')::uuid, 'discover');
    raise exception 'anon executed coordinate RPC'; exception when insufficient_privilege then null; end;
  begin perform public.select_course_group(current_setting('qa.enrollment_s1_id')::bigint, current_setting('qa.group_a1_id')::bigint);
    raise exception 'anon executed legacy group RPC'; exception when insufficient_privilege then null; end;
  begin perform public.register_point_transaction_in_context(current_setting('qa.auth_s1_id')::bigint,
    current_setting('qa.course_public')::uuid, current_setting('qa.period_public')::uuid,
    'a7000000-0000-4000-8000-000000000092',2,'permissions');
    raise exception 'anon executed legacy point RPC'; exception when insufficient_privilege then null; end;
end $$;
\echo 'PASS anon: direct attempts and points denied; coordination denied'

set local role authenticated;
select set_config('request.jwt.claims', '{"amr":[{"method":"oauth"}]}', true),
       set_config('request.jwt.claim.sub', current_setting('qa.teacher_a'), true) \g /dev/null
do $$
declare n bigint; a bigint := current_setting('qa.auth_s1_id')::bigint;
  c uuid := current_setting('qa.course_public')::uuid; p uuid := current_setting('qa.period_public')::uuid;
begin
  begin perform count(*) from public.point_attempts; raise exception 'authenticated read attempts';
  exception when insufficient_privilege then null; end;
  begin insert into public.point_attempts(id, authorized_student_id, created_by, points, state)
    values (gen_random_uuid(), a, auth.uid(), 1, 'pending');
    raise exception 'authenticated inserted attempt'; exception when insufficient_privilege then null; end;
  begin update public.point_attempts set points = 99; raise exception 'authenticated updated attempts';
  exception when insufficient_privilege then null; end;
  begin delete from public.point_attempts; raise exception 'authenticated deleted attempts';
  exception when insufficient_privilege then null; end;
  if (select count(*) from public.point_transactions where authorized_student_id = a) <> 3 then
    raise exception 'teacher cannot read own course points'; end if;
  begin insert into public.point_transactions(authorized_student_id, created_by, points) values (a, auth.uid(), 1);
    raise exception 'authenticated inserted points'; exception when insufficient_privilege then null; end;
  update public.point_transactions set points = 99 where authorized_student_id = a;
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'authenticated updated points'; end if;
  delete from public.point_transactions where authorized_student_id = a;
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'authenticated deleted points'; end if;
  if public.coordinate_point_attempt(a,c,p,'discover')->>'id' <> 'a7000000-0000-4000-8000-000000000091' then
    raise exception 'owner cannot discover attempt'; end if;
  if not public.register_point_transaction_in_context(a,c,p,'a7000000-0000-4000-8000-000000000092',2,' permissions ')
    or public.register_point_transaction_in_context(a,c,p,'a7000000-0000-4000-8000-000000000092',3,'permissions')
    or public.register_point_transaction_in_context(a,c,p,'a7000000-0000-4000-8000-000000000093',2,'permissions') then
    raise exception 'legacy point RPC replay/create contract violated'; end if;
end $$;
\echo 'PASS authenticated owner: direct permissions and legacy point replay'

select set_config('request.jwt.claim.sub', current_setting('qa.teacher_b'), true) \g /dev/null
do $$
declare op text; a bigint := current_setting('qa.auth_s1_id')::bigint;
  c uuid := current_setting('qa.course_public')::uuid; p uuid := current_setting('qa.period_public')::uuid;
begin
  if exists(select 1 from public.point_transactions where authorized_student_id = a) then
    raise exception 'foreign teacher read points'; end if;
  begin
    perform public.coordinate_grade_attempt(current_setting('qa.course_a_id')::bigint,
      current_setting('qa.eval_a_t2_id')::bigint, current_setting('qa.group_a1_id')::bigint, 'discover');
    raise exception 'foreign teacher discovered grade attempt';
  exception when insufficient_privilege then
    if sqlerrm <> 'group_grade_access_denied' then raise; end if;
  end;
  foreach op in array array['discover','prepare','confirm','abandon','acknowledge'] loop
    begin
      perform public.coordinate_point_attempt(a,c,p,op,'a7000000-0000-4000-8000-000000000091',2,'permissions');
      raise exception 'foreign teacher executed %', op;
    exception when insufficient_privilege then
      if sqlerrm <> 'invalid_context' then raise; end if;
    end;
  end loop;
  if public.register_point_transaction_in_context(a,c,p,'a7000000-0000-4000-8000-000000000092',2,'permissions') then
    raise exception 'foreign teacher replayed points'; end if;
end $$;
\echo 'PASS foreign teacher: points hidden, all coordination operations and legacy replay denied'

select set_config('request.jwt.claim.sub', current_setting('qa.student_1'), true) \g /dev/null
do $$
begin
  if (select count(*) from public.point_transactions where authorized_student_id = current_setting('qa.auth_s1_id')::bigint) <> 3 then
    raise exception 'student cannot read own points'; end if;
  begin perform public.select_course_group(current_setting('qa.enrollment_s1_id')::bigint, current_setting('qa.group_a1_id')::bigint);
    raise exception 'legacy group RPC executable'; exception when insufficient_privilege then null; end;
  begin perform public.coordinate_grade_attempt(current_setting('qa.course_a_id')::bigint,
    current_setting('qa.eval_a_t2_id')::bigint, current_setting('qa.group_a1_id')::bigint, 'discover');
    raise exception 'student discovered grade attempt'; exception when insufficient_privilege then null; end;
  begin execute 'select count(*) from academic_access.grade_attempts';
    raise exception 'student read grade attempts'; exception when insufficient_privilege then null; end;
end $$;
\echo 'PASS student: own points visible; legacy group RPC denied'
reset role;
do $$
begin
  if (select points from public.point_attempts where id='a7000000-0000-4000-8000-000000000091') <> 2
    or (select state from public.point_attempts where id='a7000000-0000-4000-8000-000000000091') <> 'pending'
    or (select count(*) from public.point_transactions where authorized_student_id=current_setting('qa.auth_s1_id')::bigint) <> 3
    or exists(select 1 from public.point_transactions where public_id='a7000000-0000-4000-8000-000000000093') then
    raise exception 'unauthorized operations changed persisted state'; end if;
end $$;
rollback;
\echo 'PASS final state unchanged; fixtures rolled back'
