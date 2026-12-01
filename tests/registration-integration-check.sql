-- Integration checks for the student registration trigger and admin readiness RPC.
-- Runs only in the disposable CI PostgreSQL database.

begin;

insert into auth.users (id, raw_user_meta_data)
values
  ('10000000-0000-4000-8000-000000000001',
   '{"full_name":"مدیر آزمایشی","student_code":"CI-ADMIN","phone":"09123456789"}'::jsonb),
  ('10000000-0000-4000-8000-000000000002',
   '{"full_name":"دانشجوی آزمایشی","student_code":"۱۲۳۴۵۶","phone":"۰۹۱۲۳۴۵۶۷۸۹"}'::jsonb);

do $$
declare
  v_student public.profiles%rowtype;
begin
  select * into v_student
  from public.profiles
  where id = '10000000-0000-4000-8000-000000000002';

  if v_student.id is null then
    raise exception 'Signup trigger did not create a student profile.';
  end if;
  if v_student.student_code <> '123456' then
    raise exception 'Persian student code was not normalised: %', v_student.student_code;
  end if;
  if v_student.phone <> '09123456789' then
    raise exception 'Persian mobile number was not normalised: %', v_student.phone;
  end if;
  if v_student.role::text <> 'student' or v_student.approval_status::text <> 'pending' then
    raise exception 'New student profile did not start in the pending student state.';
  end if;
end;
$$;

do $$
begin
  begin
    insert into auth.users (id, raw_user_meta_data)
    values (
      '10000000-0000-4000-8000-000000000003',
      '{"full_name":"دانشجوی تکراری","student_code":"123456","phone":"09123456789"}'::jsonb
    );
    raise exception 'Duplicate student code was not rejected.';
  exception when unique_violation then
    null;
  end;
end;
$$;

do $$
begin
  begin
    insert into auth.users (id, raw_user_meta_data)
    values (
      '10000000-0000-4000-8000-000000000004',
      '{"full_name":"شماره نامعتبر","student_code":"CI-BAD-PHONE","phone":"123"}'::jsonb
    );
    raise exception 'Invalid Iranian mobile number was not rejected.';
  exception when sqlstate '22023' then
    null;
  end;
end;
$$;

update public.profiles
set role = 'admin', approval_status = 'approved'
where id = '10000000-0000-4000-8000-000000000001';

select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000001', true);
set role authenticated;

do $$
declare
  v_health jsonb;
begin
  v_health := public.htech_lms_registration_health();
  if v_health ->> 'ready' <> 'true' then
    raise exception 'HTech Learn readiness check failed: %', v_health;
  end if;
end;
$$;

reset role;
rollback;
