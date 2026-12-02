\set ON_ERROR_STOP on
begin;
create temporary table qa_fixture_transaction () on commit drop;
\ir fixtures.sql
select set_config('qa.course_public', (select public_id::text from public.courses where id = :course_a_id), true),
       set_config('qa.period_public', (select public_id::text from public.academic_periods where id = :period_id), true),
       set_config('qa.auth_s2_id', :'auth_s2_id', true) \g /dev/null
-- A committed movement created before attempt coordination existed.
insert into public.point_transactions(public_id, authorized_student_id, points, reason, created_by)
values ('a2000000-0000-4000-8000-000000000011', :auth_s1_id, 2, 'legacy', :teacher_a);
set local role authenticated;
select set_config('request.jwt.claims', '{"amr":[{"method":"oauth"}]}', true) \g /dev/null
select set_config('request.jwt.claim.sub', current_setting('qa.teacher_a'), true) \g /dev/null
-- Confirm a prepared attempt and prove the movement exists before rolling back.
select public.coordinate_point_attempt(current_setting('qa.auth_s1_id')::bigint,
  current_setting('qa.course_public')::uuid, current_setting('qa.period_public')::uuid,
  'prepare','a2000000-0000-4000-8000-000000000001',2,'test');
savepoint before_registration;
do $$
declare result jsonb;
begin
  result := public.coordinate_point_attempt(current_setting('qa.auth_s1_id')::bigint,
    current_setting('qa.course_public')::uuid, current_setting('qa.period_public')::uuid,
    'confirm','a2000000-0000-4000-8000-000000000001',2,'test');
  if result->>'state' <> 'confirmed'
    or not exists(select 1 from public.point_transactions where public_id = 'a2000000-0000-4000-8000-000000000001') then
    raise exception 'confirmation did not insert before rollback';
  end if;
end $$;
rollback to before_registration;
do $$
declare
  a bigint := current_setting('qa.auth_s1_id')::bigint;
  b bigint := current_setting('qa.auth_s2_id')::bigint;
  c uuid := current_setting('qa.course_public')::uuid;
  p uuid := current_setting('qa.period_public')::uuid;
  k uuid := 'a2000000-0000-4000-8000-000000000001';
begin
  if exists(select 1 from public.point_transactions where public_id=k) then raise exception 'rollback left a movement'; end if;
  if public.coordinate_point_attempt(a,c,p,'discover')->>'id' <> k::text then raise exception 'rollback lost pending attempt'; end if;
  perform public.coordinate_point_attempt(a,c,p,'prepare',k,2,' test ');
  perform public.coordinate_point_attempt(a,c,p,'confirm',k,2,'test');
  if not public.register_point_transaction_in_context(a,c,p,k,2,' test ')
     or not public.register_point_transaction_in_context(a,c,p,k,2,'test') then
    raise exception 'identical replay failed';
  end if;
  if public.register_point_transaction_in_context(a,c,p,k,3,'test')
     or public.register_point_transaction_in_context(a,c,p,k,2,'other')
     or public.register_point_transaction_in_context(b,c,p,k,2,'test')
     or public.register_point_transaction_in_context(a,gen_random_uuid(),p,k,2,'test')
     or public.register_point_transaction_in_context(a,c,gen_random_uuid(),k,2,'test') then
    raise exception 'mismatched replay accepted';
  end if;
  if (select count(*) from public.point_transactions where public_id = k) <> 1 then
    raise exception 'replay duplicated movement';
  end if;
  if not public.void_point_transaction_in_context((select id from public.point_transactions where public_id=k),c,p,'correction') then
    raise exception 'void failed';
  end if;
  if not public.register_point_transaction_in_context(a,c,p,k,2,'test') or
     not exists(select 1 from public.point_transactions where public_id=k and is_voided and void_reason='correction') then
    raise exception 'late replay did not preserve void';
  end if;
  perform public.coordinate_point_attempt(a,c,p,'acknowledge',k,2,'test');
end $$;
-- Competing preparations converge to the existing pending attempt, even with
-- different data. Abandonment is a barrier against delayed confirmation.
do $$
declare
  a bigint := current_setting('qa.auth_s1_id')::bigint;
  c uuid := current_setting('qa.course_public')::uuid;
  p uuid := current_setting('qa.period_public')::uuid;
  k uuid := 'a2000000-0000-4000-8000-000000000002';
  k2 uuid := 'a2000000-0000-4000-8000-000000000003';
  result jsonb;
begin
  if public.register_point_transaction_in_context(a,c,p,'a2000000-0000-4000-8000-000000000012',7,'legacy')
    or exists(select 1 from public.point_transactions where public_id='a2000000-0000-4000-8000-000000000012') then
    raise exception 'legacy RPC created a new movement';
  end if;
  -- A receipt from before 0057 can be abandoned without creating a movement;
  -- subsequent preparation and confirmation cannot revive it.
  result := public.coordinate_point_attempt(a,c,p,'abandon','a2000000-0000-4000-8000-000000000010',7,'legacy');
  if result->>'state' <> 'abandoned' then raise exception 'legacy abandon failed'; end if;
  if public.coordinate_point_attempt(a,c,p,'prepare','a2000000-0000-4000-8000-000000000010',7,'legacy')->>'state' <> 'abandoned'
    or public.coordinate_point_attempt(a,c,p,'confirm','a2000000-0000-4000-8000-000000000010',7,'legacy')->>'state' <> 'abandoned'
    or exists(select 1 from public.point_transactions where public_id='a2000000-0000-4000-8000-000000000010') then
    raise exception 'legacy abandon barrier failed';
  end if;
  if public.coordinate_point_attempt(a,c,p,'abandon','a2000000-0000-4000-8000-000000000011',2,'legacy')->>'state' <> 'confirmed' then
    raise exception 'committed legacy movement was abandoned';
  end if;

  begin
    perform public.coordinate_point_attempt(a,c,p,'abandon','a2000000-0000-4000-8000-000000000011',3,'legacy');
    raise exception 'conflicting legacy movement accepted';
  exception when unique_violation then null; end;
  result := public.coordinate_point_attempt(a,c,p,'prepare',k,5,'same');
  if result->>'id' <> k::text then raise exception 'prepare failed'; end if;
  result := public.coordinate_point_attempt(a,c,p,'prepare',k2,6,'different');
  if result->>'id' <> k::text or result->>'points' <> '5' then raise exception 'pending attempt not shared'; end if;
  if public.coordinate_point_attempt(a,c,p,'discover')->>'id' <> k::text then raise exception 'discovery failed'; end if;
  begin
    perform public.coordinate_point_attempt(a,c,p,'confirm',k,6,'different');
    raise exception 'mismatched confirmation accepted';
  exception when unique_violation then null; end;
  perform public.coordinate_point_attempt(a,c,p,'abandon',k);
  if public.coordinate_point_attempt(a,c,p,'confirm',k,5,'same')->>'state' <> 'abandoned' then raise exception 'abandon barrier failed'; end if;
  if exists(select 1 from public.point_transactions where public_id=k) then raise exception 'abandoned attempt committed'; end if;
  perform public.coordinate_point_attempt(a,c,p,'prepare',k2,5,'same');
  perform public.coordinate_point_attempt(a,c,p,'confirm',k2,5,'same');
  perform public.coordinate_point_attempt(a,c,p,'confirm',k2,5,'same');
  perform public.coordinate_point_attempt(a,c,p,'acknowledge',k2,5,'same');
  perform public.coordinate_point_attempt(a,c,p,'prepare',k,5,'same');
  if public.coordinate_point_attempt(a,c,p,'discover') is not null then raise exception 'abandoned id reopened'; end if;
  if (select count(*) from public.point_transactions where public_id=k2) <> 1 then raise exception 'confirmation duplicated'; end if;
  perform public.coordinate_point_attempt(a,c,p,'prepare','a2000000-0000-4000-8000-000000000004',5,'same');
  perform public.coordinate_point_attempt(a,c,p,'confirm','a2000000-0000-4000-8000-000000000004',5,'same');
  if (select count(*) from public.point_transactions where public_id in (k2, 'a2000000-0000-4000-8000-000000000004')) <> 2 then
    raise exception 'sequential legitimate movement blocked';
  end if;
  begin
    insert into public.point_transactions(authorized_student_id, points, created_by) values(a, 5, auth.uid());
    raise exception 'direct insert accepted';
  exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub', current_setting('qa.teacher_b'), true) \g /dev/null
do $$
begin
  begin
    perform public.coordinate_point_attempt(current_setting('qa.auth_s1_id')::bigint,
      current_setting('qa.course_public')::uuid, current_setting('qa.period_public')::uuid, 'discover');
    raise exception 'other teacher discovered attempt';
  exception when insufficient_privilege then null; end;
  if public.register_point_transaction_in_context(current_setting('qa.auth_s1_id')::bigint,
       current_setting('qa.course_public')::uuid, current_setting('qa.period_public')::uuid,
       'a2000000-0000-4000-8000-000000000001',2,'test') then
    raise exception 'other teacher replay accepted';
  end if;
end $$;
rollback;
