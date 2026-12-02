\set ON_ERROR_STOP on
\set QUIET on
begin;
create temporary table qa_fixture_transaction () on commit drop;
\ir fixtures.sql
create table public.qa_eva07 as select :enrollment_s2_id::bigint enrollment, :group_a2_id::bigint target,
  :auth_s1_id::bigint authorization, :student_2::uuid student, :student_1::uuid other_student,
  :teacher_a::uuid teacher, :teacher_b::uuid other_teacher,
  (select public_id from public.courses where id=:course_a_id) course,
  (select public_id from public.academic_periods where id=:period_id) period;
grant usage on schema public, auth to authenticated;
grant execute on function public.configure_course_group_selection(bigint, date, time, date, time),
  public.select_course_group_versioned(bigint, bigint, bigint),
  public.recover_course_group_selection(bigint),
  public.coordinate_point_attempt(bigint, uuid, uuid, text, uuid, integer, text) to authenticated;
set local role authenticated;
select set_config('request.jwt.claim.sub', :teacher_a, true) \g /dev/null
select set_config('request.jwt.claims', '{"amr":[{"method":"oauth"}]}', true) \g /dev/null
select public.configure_course_group_selection(:course_a_id,
  (now() at time zone 'America/Lima')::date - 1, '00:00',
  (now() at time zone 'America/Lima')::date + 1, '23:59');
reset role;
commit;

create function public.qa_wait() returns void language plpgsql as $$
declare deadline timestamptz := clock_timestamp() + interval '10 seconds'; a int; b int;
begin
  loop
    select pid into a from pg_stat_activity where application_name='eva07_a' and datname=current_database();
    select pid into b from pg_stat_activity where application_name='eva07_b' and datname=current_database();
    exit when a = any(pg_blocking_pids(b));
    if clock_timestamp() > deadline then raise exception 'FAIL: B did not wait for A'; end if;
    perform pg_sleep(0.02);
  end loop;
end $$;
select extensions.dblink_connect('a','dbname=' || current_database() || ' application_name=eva07_a');
select extensions.dblink_connect('b','dbname=' || current_database() || ' application_name=eva07_b');
select extensions.dblink_exec(x, 'set role authenticated') from (values ('a'),('b')) v(x);
select extensions.dblink_exec(x, 'set statement_timeout = ''20s''') from (values ('a'),('b')) v(x);
select extensions.dblink_exec(x, $$set request.jwt.claims = '{"amr":[{"method":"oauth"}]}'$$) from (values ('a'),('b')) v(x);
select extensions.dblink_exec(x, format('set request.jwt.claim.sub = %L', student::text)) from public.qa_eva07 cross join (values ('a'),('b')) v(x);

-- Recovery commits first: an already-dispatched stale selection must fail.
select extensions.dblink_exec('a','begin');
select * from extensions.dblink('a', (select format('select public.recover_course_group_selection(%s)', enrollment) from public.qa_eva07)) as t(v text);
select extensions.dblink_send_query('b', (select format('select public.select_course_group_versioned(%s,%s,%s)', q.enrollment,q.target,cs.group_selection_revision) from public.qa_eva07 q join public.course_students cs on cs.id=q.enrollment));
select public.qa_wait();
select extensions.dblink_exec('a','commit');
do $$ begin
  begin
    perform * from extensions.dblink_get_result('b') as t(v text);
    raise exception 'FAIL: stale selection succeeded';
  exception when raise_exception then
    if sqlerrm not like '%group_selection_conflict%' then raise; end if;
  end;
  if exists(select 1 from public.course_students cs join public.qa_eva07 q on cs.id=q.enrollment where cs.group_id=q.target) then raise exception 'FAIL: stale selection changed group'; end if;
end $$;
select * from extensions.dblink_get_result('b') as t(v text);
\echo 'PASS EVA-07 group: recovery first fences blocked selection'

-- Selection commits first: recovery waits, then fences the now-current revision.
select extensions.dblink_exec('a','begin');
select * from extensions.dblink('a', (select format('select public.select_course_group_versioned(%s,%s,%s)', q.enrollment,q.target,cs.group_selection_revision) from public.qa_eva07 q join public.course_students cs on cs.id=q.enrollment)) as t(v text);
select extensions.dblink_send_query('b', (select format('select public.recover_course_group_selection(%s)', enrollment) from public.qa_eva07));
select public.qa_wait();
select extensions.dblink_exec('a','commit');
select * from extensions.dblink_get_result('b') as t(v text);
select * from extensions.dblink_get_result('b') as t(v text);
do $$ begin
 if not exists(select 1 from public.course_students cs join public.qa_eva07 q on cs.id=q.enrollment where cs.group_id=q.target and cs.group_selection_revision=3) then raise exception 'FAIL: selection/recovery final state'; end if;
end $$;
\echo 'PASS EVA-07 group: selection first persists before recovery'

-- Other students cannot fence or select this enrollment.
select extensions.dblink_exec('b', format('set request.jwt.claim.sub = %L', other_student::text)) from public.qa_eva07;
do $$ declare q public.qa_eva07%rowtype; begin
 select * into strict q from public.qa_eva07;
 begin
  perform * from extensions.dblink('b',format('select public.recover_course_group_selection(%s)',q.enrollment)) as t(v text);
  raise exception 'FAIL: foreign recovery succeeded';
 exception when raise_exception then if sqlerrm not like '%enrollment_not_found%' then raise; end if; end;
 begin
  perform * from extensions.dblink('b',format('select public.select_course_group_versioned(%s,%s,2)',q.enrollment,q.target)) as t(v text);
  raise exception 'FAIL: foreign selection succeeded';
 exception when raise_exception then if sqlerrm not like '%enrollment_not_found%' then raise; end if; end;
end $$;
\echo 'PASS EVA-07 group: foreign enrollment denied'

select extensions.dblink_exec(x, format('set request.jwt.claim.sub = %L', teacher::text)) from public.qa_eva07 cross join (values ('a'),('b')) v(x);
-- Each iteration holds the winning transition open, then proves the other waits.
do $$
declare q public.qa_eva07%rowtype; k uuid; first_op text; second_op text; result jsonb; expected text; n int;
begin
 select * into strict q from public.qa_eva07;
 for n in 1..2 loop
  k := case n when 1 then 'a7000000-0000-4000-8000-000000000001'::uuid else 'a7000000-0000-4000-8000-000000000002'::uuid end;
  first_op := case n when 1 then 'abandon' else 'confirm' end;
  second_op := case n when 1 then 'confirm' else 'abandon' end;
  expected := case n when 1 then 'abandoned' else 'confirmed' end;
  perform * from extensions.dblink('a',format('select public.coordinate_point_attempt(%s,%L,%L,%L,%L,3,%L)',q.authorization,q.course,q.period,'prepare',k,'race')) as t(v jsonb);
  perform extensions.dblink_exec('a','begin');
  perform * from extensions.dblink('a',format('select public.coordinate_point_attempt(%s,%L,%L,%L,%L,3,%L)',q.authorization,q.course,q.period,first_op,k,'race')) as t(v jsonb);
  perform extensions.dblink_send_query('b',format('select public.coordinate_point_attempt(%s,%L,%L,%L,%L,3,%L)',q.authorization,q.course,q.period,second_op,k,'race'));
  perform public.qa_wait();
  perform extensions.dblink_exec('a','commit');
  select v into strict result from extensions.dblink_get_result('b') as t(v jsonb);
  perform * from extensions.dblink_get_result('b') as t(v jsonb);
  if result->>'state' <> expected or (select state from public.point_attempts where id=k) <> expected
    or (select count(*) from public.point_transactions where public_id=k) <> (case n when 1 then 0 else 1 end) then
    raise exception 'FAIL: % first: %, invalid durable state',first_op,result;
  end if;
  raise notice 'PASS EVA-07 points: % first, blocked % returns %, movements %',first_op,second_op,expected,case n when 1 then 0 else 1 end;
 end loop;
end $$;
-- A different teacher and wrong context cannot discover or transition attempts.
select extensions.dblink_exec('b', format('set request.jwt.claim.sub = %L', other_teacher::text)) from public.qa_eva07;
do $$ declare q public.qa_eva07%rowtype; op text; begin
 select * into strict q from public.qa_eva07;
 foreach op in array array['discover','confirm','abandon'] loop
  begin
   perform * from extensions.dblink('b',format('select public.coordinate_point_attempt(%s,%L,%L,%L,%L,3,%L)',q.authorization,q.course,q.period,op,'a7000000-0000-4000-8000-000000000002','race')) as t(v jsonb);
   raise exception 'FAIL: foreign teacher % succeeded',op;
  exception when insufficient_privilege then null; end;
 end loop;
end $$;
select extensions.dblink_exec('b', format('set request.jwt.claim.sub = %L', teacher::text)) from public.qa_eva07;
do $$ declare q public.qa_eva07%rowtype; begin
 select * into strict q from public.qa_eva07;
 begin
  perform * from extensions.dblink('b',format('select public.coordinate_point_attempt(%s,%L,%L,%L,%L,3,%L)',q.authorization,gen_random_uuid(),q.period,'confirm','a7000000-0000-4000-8000-000000000002','race')) as t(v jsonb);
  raise exception 'FAIL: wrong course accepted';
 exception when insufficient_privilege then null; end;
 if (select state from public.point_attempts where id='a7000000-0000-4000-8000-000000000002') <> 'confirmed'
   or (select count(*) from public.point_transactions where public_id='a7000000-0000-4000-8000-000000000002') <> 1 then
   raise exception 'FAIL: unauthorized transition modified state';
 end if;
end $$;
\echo 'PASS EVA-07 points: foreign teacher and wrong course denied without mutation'
select extensions.dblink_disconnect('a'), extensions.dblink_disconnect('b');
