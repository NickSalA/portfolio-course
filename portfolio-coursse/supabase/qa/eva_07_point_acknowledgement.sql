\set ON_ERROR_STOP on
begin;
create temporary table qa_fixture_transaction () on commit drop;
\ir fixtures.sql
select set_config('qa.course_public', (select public_id::text from public.courses where id = :course_a_id), true),
       set_config('qa.period_public', (select public_id::text from public.academic_periods where id = :period_id), true),
       set_config('qa.auth_s2_id', :'auth_s2_id', true) \g /dev/null
-- Simulate an existing 0057 confirmation: unknown receipt status, no barrier.
insert into public.point_attempts(id, authorized_student_id, created_by, points, reason, state)
values ('a2000000-0000-4000-8000-000000000060', :auth_s1_id, :teacher_a, 1, 'old', 'confirmed');
insert into public.point_transactions(public_id, authorized_student_id, created_by, points, reason)
values ('a2000000-0000-4000-8000-000000000060', :auth_s1_id, :teacher_a, 1, 'old');
set local role authenticated;
select set_config('request.jwt.claims', '{"amr":[{"method":"oauth"}]}', true) \g /dev/null
select set_config('request.jwt.claim.sub', current_setting('qa.teacher_a'), true) \g /dev/null

do $$
declare
  a bigint := current_setting('qa.auth_s1_id')::bigint;
  c uuid := current_setting('qa.course_public')::uuid;
  p uuid := current_setting('qa.period_public')::uuid;
  k uuid := 'a2000000-0000-4000-8000-000000000061';
  k2 uuid := 'a2000000-0000-4000-8000-000000000062';
  r jsonb;
begin
  if public.coordinate_point_attempt(a,c,p,'discover') is not null then raise exception 'historical confirmation blocks recovery'; end if;
  r := public.coordinate_point_attempt(a,c,p,'prepare','a2000000-0000-4000-8000-000000000060',1,'old');
  if (r->>'recovery_required')::boolean or (r->>'acknowledged')::boolean then raise exception 'historical state misrepresented'; end if;
  perform public.coordinate_point_attempt(a,c,p,'prepare',k,2,'Actividad');
  begin
    perform public.coordinate_point_attempt(a,c,p,'acknowledge',k,2,'Actividad');
    raise exception 'pending acknowledgement accepted';
  exception when invalid_parameter_value then null; end;
  perform public.coordinate_point_attempt(a,c,p,'confirm',k,2,'Actividad');
  -- A second device has no receipt: discovery returns the committed identity.
  r := public.coordinate_point_attempt(a,c,p,'discover');
  if r->>'id' <> k::text or r->>'state' <> 'confirmed' or (r->>'acknowledged')::boolean then
    raise exception 'unacknowledged confirmation not discovered: %', r;
  end if;
  r := public.coordinate_point_attempt(a,c,p,'prepare',k2,2,'Actividad');
  if r->>'id' <> k::text then raise exception 'new identical operation bypassed barrier'; end if;
  begin
    perform public.coordinate_point_attempt(a,c,p,'acknowledge',k,3,'Actividad');
    raise exception 'mismatched acknowledgement accepted';
  exception when unique_violation then null; end;
  r := public.coordinate_point_attempt(a,c,p,'acknowledge',k,2,'Actividad');
  if not (r->>'acknowledged')::boolean then raise exception 'acknowledgement missing'; end if;
  r := public.coordinate_point_attempt(a,c,p,'prepare',k,2,'Actividad');
  if not (r->>'acknowledged')::boolean or (r->>'recovery_required')::boolean then raise exception 'acknowledged replay misrepresented'; end if;
  -- Lost acknowledgement response is safely replayable without affecting k2.
  perform public.coordinate_point_attempt(a,c,p,'acknowledge',k,2,'Actividad');
  if public.coordinate_point_attempt(a,c,p,'discover') is not null then raise exception 'acknowledged attempt still discoverable'; end if;
  r := public.coordinate_point_attempt(a,c,p,'prepare',k2,2,'Actividad');
  if r->>'id' <> k2::text or r->>'state' <> 'pending' then raise exception 'new identical attempt blocked'; end if;
  perform public.coordinate_point_attempt(a,c,p,'confirm',k2,2,'Actividad');
  perform public.coordinate_point_attempt(a,c,p,'confirm',k2,2,'Actividad');
  if not public.void_point_transaction_in_context((select id from public.point_transactions where public_id=k2),c,p,'correction') then
    raise exception 'void failed';
  end if;
  if not exists(select 1 from public.point_transactions where public_id=k2 and is_voided) then
    raise exception 'voided result missing';
  end if;
  if (select count(*) from public.point_transactions where public_id in (k,k2)) <> 2 then raise exception 'incorrect movement count'; end if;
  perform public.coordinate_point_attempt(a,c,p,'acknowledge',k,2,'Actividad');
  if public.coordinate_point_attempt(a,c,p,'discover')->>'id' <> k2::text then raise exception 'stale ack hid new confirmation'; end if;
  begin
    perform public.coordinate_point_attempt(a,gen_random_uuid(),p,'acknowledge',k2,2,'Actividad');
    raise exception 'wrong context accepted';
  exception when insufficient_privilege then null; end;
  perform set_config('request.jwt.claim.sub', current_setting('qa.teacher_b'), true);
  begin
    perform public.coordinate_point_attempt(a,c,p,'discover');
    raise exception 'other teacher discovered attempt';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
-- A corrupted confirmation cannot be discovered or acknowledged as successful.
insert into public.point_attempts(id, authorized_student_id, created_by, points, state, recovery_required)
values ('a2000000-0000-4000-8000-000000000063', :auth_s2_id, :teacher_a, 4, 'confirmed', true);
set local role authenticated;
select set_config('request.jwt.claim.sub', current_setting('qa.teacher_a'), true) \g /dev/null
do $$ begin
  begin
    perform public.coordinate_point_attempt(current_setting('qa.auth_s2_id')::bigint,current_setting('qa.course_public')::uuid,current_setting('qa.period_public')::uuid,'discover');
    raise exception 'corrupt confirmed attempt discovered as valid';
  exception when object_not_in_prerequisite_state then null; end;
  begin
    perform public.coordinate_point_attempt(current_setting('qa.auth_s2_id')::bigint,current_setting('qa.course_public')::uuid,current_setting('qa.period_public')::uuid,'acknowledge','a2000000-0000-4000-8000-000000000063',4,null);
    raise exception 'corrupt confirmed attempt acknowledged';
  exception when object_not_in_prerequisite_state then null; end;
end $$;
reset role;
update public.profiles set role = 'student' where id = :teacher_a;
set local role authenticated;
do $$ begin
  begin
    perform public.coordinate_point_attempt(current_setting('qa.auth_s1_id')::bigint,current_setting('qa.course_public')::uuid,current_setting('qa.period_public')::uuid,'discover');
    raise exception 'revoked teacher still has access';
  exception when insufficient_privilege then null; end;
end $$;
rollback;
