\set ON_ERROR_STOP on
begin;
create temporary table qa_fixture_transaction () on commit drop;
\ir fixtures.sql
select set_config('qa.grade_activity_at', (max(valid_from) - interval '1 microsecond')::text, true)
from academic_access.group_membership_history where enrollment_id = :enrollment_s1_id \g /dev/null
insert into academic_access.group_grade_operations(operation_id, actor_id, course_id, evaluation_id, group_id, grade, expected_revision, reason, result_revision)
values ('a3000000-0000-4000-8000-000000000063', :teacher_a, :course_a_id, :eval_a_t1_id, :group_a2_id, 0, 0, null, 1);
set local role authenticated;
select set_config('request.jwt.claims', '{"amr":[{"method":"oauth"}]}', true),
       set_config('request.jwt.claim.sub', :teacher_a, true) \g /dev/null

do $$
declare
  c bigint := current_setting('qa.course_a_id')::bigint;
  e bigint := current_setting('qa.eval_a_t2_id')::bigint;
  g bigint := current_setting('qa.group_a1_id')::bigint;
  k uuid := 'a3000000-0000-4000-8000-000000000060';
  k2 uuid := 'a3000000-0000-4000-8000-000000000061';
  k3 uuid := 'a3000000-0000-4000-8000-000000000062';
  r jsonb;
begin
  if to_regprocedure('public.save_group_grade(bigint,bigint,bigint,numeric,integer,text,uuid)') is not null
    or has_function_privilege('authenticated', 'academic_access.save_group_grade(bigint,bigint,bigint,numeric,integer,text,uuid)', 'execute') then
    raise exception 'legacy grade writer remains executable';
  end if;
  if has_table_privilege('authenticated', 'public.group_grades', 'update') then raise exception 'direct grade updates allowed'; end if;
  if has_function_privilege('anon', 'public.discover_course_grade_attempts(bigint)', 'execute')
    or has_table_privilege('authenticated', 'academic_access.grade_attempts', 'select') then
    raise exception 'recovery permissions too broad';
  end if;
  -- A legacy receipt and a newer pending attempt can coexist without hiding either.
  perform public.coordinate_grade_attempt(c, current_setting('qa.eval_a_t1_id')::bigint, current_setting('qa.group_a2_id')::bigint,
    'prepare', 'a3000000-0000-4000-8000-000000000064', 5, 1, 'new');
  r := public.coordinate_grade_attempt(c, current_setting('qa.eval_a_t1_id')::bigint, current_setting('qa.group_a2_id')::bigint,
    'abandon', 'a3000000-0000-4000-8000-000000000063', 0, 0, null);
  if r->>'state' <> 'confirmed' or (r->>'result_revision')::int <> 1 then raise exception 'legacy receipt was not reconciled'; end if;
  if public.coordinate_grade_attempt(c, current_setting('qa.eval_a_t1_id')::bigint, current_setting('qa.group_a2_id')::bigint, 'discover')->>'id'
    <> 'a3000000-0000-4000-8000-000000000063' then raise exception 'legacy confirmation hidden'; end if;
  begin
    perform public.coordinate_grade_attempt(c, current_setting('qa.eval_a_t1_id')::bigint, current_setting('qa.group_a2_id')::bigint,
      'confirm', 'a3000000-0000-4000-8000-000000000064', 5, 1, 'new');
    raise exception 'pending confirmed before legacy acknowledgement';
  exception when object_not_in_prerequisite_state then
    if sqlerrm <> 'grade_confirmation_unacknowledged' then raise; end if;
  end;
  if jsonb_array_length(public.discover_course_grade_attempts(c)) <> 1 then raise exception 'batch discovery missing cell'; end if;
  r := public.coordinate_grade_attempt(c,e,g,'prepare',k,12,0,null);
  if r->>'state' <> 'pending' then raise exception 'missing pending attempt'; end if;
  if public.coordinate_grade_attempt(c,e,g,'discover')->>'id' <> k::text then raise exception 'pending not discoverable'; end if;
  begin
    delete from public.course_evaluations where id = e;
    raise exception 'evaluation with draft deleted';
  exception when check_violation then if sqlerrm <> 'grade_attempt_unresolved' then raise; end if; end;

  r := public.coordinate_grade_attempt(c,e,g,'prepare',k2,13,0,null);
  if r->>'id' <> k::text then raise exception 'pending barrier bypassed'; end if;
  r := public.coordinate_grade_attempt(c,e,g,'abandon',k3,14,0,null);
  if r->>'state' <> 'abandoned' then raise exception 'missing abandonment fence'; end if;
  r := public.coordinate_grade_attempt(c,e,g,'prepare',k3,14,0,null);
  if r->>'state' <> 'abandoned' then raise exception 'late preparation bypassed abandonment'; end if;
  begin
    perform public.coordinate_grade_attempt(c,e,g,'prepare',k,13,0,null);
    raise exception 'mismatched replay accepted';
  exception when invalid_parameter_value then null; end;
  perform public.coordinate_grade_attempt(c,e,g,'abandon',k,12,0,null);
  r := public.coordinate_grade_attempt(c,e,g,'confirm',k,12,0,null);
  if r->>'state' <> 'abandoned' then raise exception 'abandoned attempt committed'; end if;
  perform public.coordinate_grade_attempt(c,e,g,'prepare',k2,13,0,null);
  perform public.set_activity_performed_at(c, e, current_setting('qa.grade_activity_at')::timestamptz);
  perform public.coordinate_grade_attempt(c,e,g,'confirm',k2,13,0,null);
  r := public.coordinate_grade_attempt(c,e,g,'confirm',k2,13,0,null);
  if r->>'state' <> 'confirmed' or (r->>'result_revision')::int <> 1 then raise exception 'confirmation replay failed'; end if;
  if public.coordinate_grade_attempt(c,e,g,'discover')->>'id' <> k2::text then raise exception 'confirmation not discoverable'; end if;
  begin
    perform public.coordinate_grade_attempt(c,e,g,'acknowledge',k2,14,0,null);
    raise exception 'mismatched acknowledgement accepted';
  exception when invalid_parameter_value then null; end;
  r := public.coordinate_grade_attempt(c,e,g,'prepare',gen_random_uuid(),14,1,'correction');
  if r->>'id' <> k2::text then raise exception 'confirmation barrier bypassed'; end if;
  perform public.coordinate_grade_attempt(c,e,g,'acknowledge',k2,13,0,null);
  perform public.coordinate_grade_attempt(c,e,g,'acknowledge',k2,13,0,null);
  if public.coordinate_grade_attempt(c,e,g,'discover') is not null then raise exception 'acknowledged result still blocks'; end if;
  begin
    perform set_config('request.jwt.claim.sub', current_setting('qa.teacher_b'), true);
    perform public.coordinate_grade_attempt(c,e,g,'discover');
    raise exception 'foreign teacher allowed';
  exception when insufficient_privilege then null; end;
  begin
    perform set_config('request.jwt.claim.sub', current_setting('qa.teacher_b'), true);
    perform public.discover_course_grade_attempts(c);
    raise exception 'foreign teacher batch discovery allowed';
  exception when insufficient_privilege then null; end;
  perform public.coordinate_grade_attempt(c,e,g,'prepare','a3000000-0000-4000-8000-000000000065',14,1,'transfer');
end;
$$;
reset role;
do $$
begin
  begin
    delete from public.groups where id = current_setting('qa.group_a1_id')::bigint;
    raise exception 'group with draft deleted';
  exception when check_violation then if sqlerrm <> 'grade_attempt_unresolved' then raise; end if; end;
  begin
    delete from public.courses where id = current_setting('qa.course_a_id')::bigint;
    raise exception 'course with draft deleted';
  exception when check_violation then if sqlerrm <> 'grade_attempt_unresolved' then raise; end if; end;
end;
$$;
update public.courses set teacher_id = :teacher_b where id = :course_a_id;
set local role authenticated;
select set_config('request.jwt.claim.sub', :teacher_b, true) \g /dev/null
do $$
declare
  c bigint := current_setting('qa.course_a_id')::bigint;
  e bigint := current_setting('qa.eval_a_t2_id')::bigint;
  g bigint := current_setting('qa.group_a1_id')::bigint;
  k uuid := 'a3000000-0000-4000-8000-000000000065';
  r jsonb;
begin
  r := public.coordinate_grade_attempt(c,e,g,'discover');
  if (r->>'can_confirm')::boolean or not (r->>'can_manage')::boolean then raise exception 'transfer capabilities incorrect'; end if;
  begin
    perform public.coordinate_grade_attempt(c,e,g,'confirm',k,14,1,'transfer');
    raise exception 'new owner confirmed another actor draft';
  exception when insufficient_privilege then null; end;
  r := public.coordinate_grade_attempt(c,e,g,'abandon',k,14,1,'transfer');
  if r->>'state' <> 'abandoned' then raise exception 'new owner could not abandon draft'; end if;
  r := public.coordinate_grade_attempt(c, current_setting('qa.eval_a_t1_id')::bigint, current_setting('qa.group_a2_id')::bigint,
    'acknowledge', 'a3000000-0000-4000-8000-000000000063', 0, 0, null);
  if not (r->>'acknowledged')::boolean then raise exception 'new owner could not acknowledge confirmation'; end if;
  r := public.coordinate_grade_attempt(c, current_setting('qa.eval_a_t1_id')::bigint, current_setting('qa.group_a2_id')::bigint, 'discover');
  if r->>'id' <> 'a3000000-0000-4000-8000-000000000064' then raise exception 'pending attempt hidden after acknowledgement'; end if;
end;
$$;
rollback;
