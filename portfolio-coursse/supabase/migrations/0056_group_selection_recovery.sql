begin;

alter table public.course_students
  add column group_selection_revision bigint not null default 0;

create function academic_access.bump_group_selection_revision()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.group_id is distinct from old.group_id then
    new.group_selection_revision := old.group_selection_revision + 1;
  end if;
  return new;
end;
$$;

revoke all on function academic_access.bump_group_selection_revision() from public, anon, authenticated;
create trigger bump_group_selection_revision
before update of group_id on public.course_students
for each row execute function academic_access.bump_group_selection_revision();

-- Use the same lock order as select_course_group; the existing RPC remains the
-- authority for window, capacity, ownership and membership history.
create function public.select_course_group_versioned(
  enrollment_id bigint, selected_group_id bigint, expected_revision bigint
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  course_id bigint;
  revision bigint;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  select cs.course_id into course_id
  from public.course_students cs
  where cs.id = enrollment_id and cs.student_id = auth.uid()
    and academic_access.can_read_enrollment(cs.course_id, null, cs.id);
  if course_id is null then raise exception 'enrollment_not_found'; end if;

  perform 1 from public.courses c where c.id = course_id for share;
  perform pg_catalog.pg_advisory_xact_lock(selected_group_id);
  select cs.group_selection_revision into revision
  from public.course_students cs
  where cs.id = enrollment_id and cs.student_id = auth.uid()
    and academic_access.can_read_enrollment(cs.course_id, null, cs.id)
  for update;
  if not found then raise exception 'enrollment_not_found'; end if;
  if expected_revision is null or revision <> expected_revision then
    raise exception 'group_selection_conflict';
  end if;
  perform public.select_course_group(enrollment_id, selected_group_id);
end;
$$;

-- An increment is a fence: a concurrent earlier selection either finishes
-- before this row lock or fails its revision check after this transaction.
create function public.recover_course_group_selection(enrollment_id bigint)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  update public.course_students cs
  set group_selection_revision = cs.group_selection_revision + 1
  where cs.id = enrollment_id and cs.student_id = auth.uid()
    and academic_access.can_read_enrollment(cs.course_id, null, cs.id);
  if not found then raise exception 'enrollment_not_found'; end if;
end;
$$;

-- Old clients cannot provide a revision and therefore cannot be fenced safely.
revoke execute on function public.select_course_group(bigint, bigint) from authenticated;
revoke all on function public.select_course_group_versioned(bigint, bigint, bigint) from public, anon;
revoke all on function public.recover_course_group_selection(bigint) from public, anon;
grant execute on function public.select_course_group_versioned(bigint, bigint, bigint) to authenticated;
grant execute on function public.recover_course_group_selection(bigint) to authenticated;

commit;
