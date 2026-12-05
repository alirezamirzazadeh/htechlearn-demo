-- Read the current signup/login address for existing approval and class records.
-- Do not expose auth.users or copy email into the broadly readable profiles table.
begin;

create schema if not exists htech_private;
revoke all on schema htech_private from public, anon;
grant usage on schema htech_private to authenticated;

create or replace function htech_private.staff_student_signup_emails(student_ids uuid[])
returns table (student_id uuid, signup_email text)
language plpgsql stable security definer set search_path = ''
as $$
declare
  caller_id uuid := auth.uid();
  caller_role text;
begin
  if caller_id is null or coalesce(cardinality(student_ids), 0) not between 1 and 100 then
    return;
  end if;

  select p.role::text into caller_role
    from public.profiles p
    where p.id = caller_id and p.approval_status::text = 'approved';

  if caller_role is null or caller_role not in ('admin', 'teacher') then
    return;
  end if;

  return query
    select u.id, u.email::text
    from auth.users u
    join public.profiles p on p.id = u.id
    where u.id = any(student_ids)
      and p.role::text = 'student'
      and p.approval_status::text in ('pending', 'approved')
      and nullif(u.email, '') is not null
      and (
        caller_role = 'admin'
        or exists (
          select 1
          from public.class_enrollments e
          join public.classes c on c.id = e.class_id
          where e.student_id = p.id and c.teacher_id = caller_id
        )
      );
end;
$$;

revoke all on function htech_private.staff_student_signup_emails(uuid[]) from public, anon, authenticated;
grant execute on function htech_private.staff_student_signup_emails(uuid[]) to authenticated;

create or replace function public.htech_staff_student_signup_emails(student_ids uuid[])
returns table (student_id uuid, signup_email text)
language sql stable security invoker set search_path = ''
as $$
  select * from htech_private.staff_student_signup_emails(student_ids);
$$;

revoke all on function public.htech_staff_student_signup_emails(uuid[]) from public, anon, authenticated;
grant execute on function public.htech_staff_student_signup_emails(uuid[]) to authenticated;
notify pgrst, 'reload schema';
commit;
