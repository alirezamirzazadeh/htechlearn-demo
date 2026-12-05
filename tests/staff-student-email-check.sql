-- Disposable test database only.
begin;

-- The base signup fixture allows student/admin only; exercise the LMS teacher role too.
alter table public.profiles drop constraint profiles_role_check;
alter table public.profiles add constraint profiles_role_check
  check (role in ('student','teacher','admin'));

insert into auth.users(id,email,raw_user_meta_data)
select ('20000000-0000-4000-8000-00000000000' || i)::uuid,
  'test' || i || '@example.test',
  jsonb_build_object('full_name','Test user ' || i,'student_code','EMAIL-TEST-' || i,'phone','09123456789')
from generate_series(1,8) i;

update public.profiles set role = case
  when student_code = 'EMAIL-TEST-1' then 'admin'
  when student_code in ('EMAIL-TEST-2','EMAIL-TEST-3','EMAIL-TEST-8') then 'teacher'
  else 'student' end,
  approval_status = case when student_code in ('EMAIL-TEST-4','EMAIL-TEST-8') then 'pending'
  when student_code = 'EMAIL-TEST-7' then 'rejected' else 'approved' end
where student_code like 'EMAIL-TEST-%';

insert into public.courses(id,title) values ('21000000-0000-4000-8000-000000000001','Email test class');
insert into public.classes(id,teacher_id,course_id)
select ('22000000-0000-4000-8000-00000000000' || i)::uuid,
  ('20000000-0000-4000-8000-00000000000' || i)::uuid,'21000000-0000-4000-8000-000000000001'
from generate_series(2,3) i;
insert into public.class_enrollments(class_id,student_id) values
('22000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000005'),
('22000000-0000-4000-8000-000000000003','20000000-0000-4000-8000-000000000006');

do $$
begin
  if has_function_privilege('anon','public.htech_staff_student_signup_emails(uuid[])','EXECUTE')
    or has_function_privilege('anon','htech_private.staff_student_signup_emails(uuid[])','EXECUTE') then
    raise exception 'Anonymous role received an email lookup grant';
  end if;
end $$;

set local role authenticated;
do $$
declare
  prefix text := '20000000-0000-4000-8000-00000000000';
  targets uuid[] := array(select (prefix || i)::uuid from generate_series(1,8) i);
  actual text[];
  expected text[];
  caller integer;
begin
  foreach caller in array array[1,2,3,5,8] loop
    perform set_config('request.jwt.claim.sub',prefix || caller,true);
    expected := case caller
      when 1 then array['test4@example.test','test5@example.test','test6@example.test']
      when 2 then array['test5@example.test']
      when 3 then array['test6@example.test']
      else array[]::text[] end;
    select coalesce(array_agg(signup_email order by signup_email),array[]::text[]) into actual
    from public.htech_staff_student_signup_emails(targets);
    if actual is distinct from expected then
      raise exception 'Wrong student email visibility for test caller %', caller;
    end if;
  end loop;

  perform set_config('request.jwt.claim.sub',prefix || 1,true);
  if exists (select from public.htech_staff_student_signup_emails(array_fill(targets[4], array[101]))) then
    raise exception 'Oversized lookup should return no rows';
  end if;
end $$;
reset role;
-- Corrected addresses come from Auth immediately, without copying or backfilling profiles.
update auth.users set email = 'corrected@example.test' where id = '20000000-0000-4000-8000-000000000004';
update public.profiles set approval_status = 'approved' where id = '20000000-0000-4000-8000-000000000004';
set local role authenticated;
do $$
begin
  if (select signup_email from public.htech_staff_student_signup_emails(
    array['20000000-0000-4000-8000-000000000004'::uuid])) is distinct from 'corrected@example.test' then
    raise exception 'Corrected email did not remain available after approval';
  end if;
end $$;
rollback;
