-- HTech Learn | Registration hardening
-- Apply after the student approval and LMS migrations.
-- Normalises Persian/Arabic digits and Iranian mobile formats before profile creation.

begin;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_full_name text;
  v_student_code text;
  v_phone text;
begin
  v_full_name := nullif(btrim(coalesce(new.raw_user_meta_data ->> 'full_name', '')), '');
  v_student_code := nullif(
    translate(
      btrim(coalesce(new.raw_user_meta_data ->> 'student_code', '')),
      '۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩',
      '01234567890123456789'
    ),
    ''
  );
  v_phone := translate(
    regexp_replace(
      coalesce(new.raw_user_meta_data ->> 'phone', ''),
      '[[:space:]().-]',
      '',
      'g'
    ),
    '۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩',
    '01234567890123456789'
  );

  if v_phone like '+98%' then
    v_phone := '0' || substr(v_phone, 4);
  elsif v_phone like '0098%' then
    v_phone := '0' || substr(v_phone, 5);
  elsif v_phone like '98%' and length(v_phone) = 12 then
    v_phone := '0' || substr(v_phone, 3);
  elsif v_phone ~ '^9[0-9]{9}$' then
    v_phone := '0' || v_phone;
  end if;

  if v_full_name is null or char_length(v_full_name) < 3 or char_length(v_full_name) > 120 then
    raise exception using errcode = '22023', message = 'INVALID_FULL_NAME';
  end if;

  if v_student_code is null or char_length(v_student_code) > 40 then
    raise exception using errcode = '22023', message = 'INVALID_STUDENT_CODE';
  end if;

  if v_phone !~ '^09[0-9]{9}$' then
    raise exception using errcode = '22023', message = 'INVALID_IRANIAN_MOBILE';
  end if;

  if exists (
    select 1 from public.profiles p
    where p.student_code = v_student_code
  ) then
    raise exception using errcode = '23505', message = 'STUDENT_CODE_ALREADY_EXISTS';
  end if;

  insert into public.profiles (id, full_name, phone, student_code)
  values (new.id, v_full_name, v_phone, v_student_code)
  on conflict (id) do nothing;

  return new;
exception
  when unique_violation then
    if v_student_code is not null and exists (
      select 1 from public.profiles p
      where p.student_code = v_student_code
    ) then
      raise exception using errcode = '23505', message = 'STUDENT_CODE_ALREADY_EXISTS';
    end if;
    raise;
end;
$$;



-- Admin-only preflight: verifies the database objects required before student onboarding.
create or replace function public.htech_lms_registration_health()
returns jsonb
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_missing_tables text[];
  v_missing_rls_tables text[];
  v_profiles_table boolean;
  v_profile_columns boolean;
  v_signup_trigger boolean;
  v_signup_function boolean;
  v_student_code_index boolean;
  v_profiles_rls boolean;
  v_profiles_policies boolean;
  v_admin_role_supported boolean;
  v_approved_status_supported boolean;
  v_private_bucket boolean;
  v_ready boolean;
begin
  if not public.is_admin() then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;

  v_profiles_table := to_regclass('public.profiles') is not null;

  select count(*) = 9
  into v_profile_columns
  from information_schema.columns
  where table_schema = 'public'
    and table_name = 'profiles'
    and column_name in (
      'id','full_name','phone','student_code','role',
      'approval_status','created_at','reviewed_at','reviewed_by'
    );

  select exists (
    select 1
    from pg_trigger t
    join pg_class c on c.oid = t.tgrelid
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'auth'
      and c.relname = 'users'
      and t.tgname = 'on_auth_user_created'
      and not t.tgisinternal
  )
  into v_signup_trigger;

  v_signup_function := to_regprocedure('public.handle_new_user()') is not null;
  v_student_code_index := to_regclass('public.profiles_student_code_unique') is not null;

  select case
    when column_info.data_type = 'USER-DEFINED' then exists (
      select 1
      from pg_type typ
      join pg_namespace ns on ns.oid = typ.typnamespace
      join pg_enum en on en.enumtypid = typ.oid
      where ns.nspname = column_info.udt_schema
        and typ.typname = column_info.udt_name
        and en.enumlabel = 'admin'
    )
    else not exists (
      select 1
      from pg_constraint con
      join pg_attribute att
        on att.attrelid = con.conrelid and att.attnum = any(con.conkey)
      where con.conrelid = to_regclass('public.profiles')
        and con.contype = 'c'
        and att.attname = 'role'
        and pg_get_constraintdef(con.oid) ~* 'role.*(IN|ANY)'
        and pg_get_constraintdef(con.oid) not ilike '%admin%'
    )
  end
  into v_admin_role_supported
  from information_schema.columns column_info
  where column_info.table_schema = 'public'
    and column_info.table_name = 'profiles'
    and column_info.column_name = 'role';

  v_admin_role_supported := coalesce(v_admin_role_supported, false);

  select case
    when column_info.data_type = 'USER-DEFINED' then exists (
      select 1
      from pg_type typ
      join pg_namespace ns on ns.oid = typ.typnamespace
      join pg_enum en on en.enumtypid = typ.oid
      where ns.nspname = column_info.udt_schema
        and typ.typname = column_info.udt_name
        and en.enumlabel = 'approved'
    )
    else not exists (
      select 1
      from pg_constraint con
      join pg_attribute att
        on att.attrelid = con.conrelid and att.attnum = any(con.conkey)
      where con.conrelid = to_regclass('public.profiles')
        and con.contype = 'c'
        and att.attname = 'approval_status'
        and pg_get_constraintdef(con.oid) ~* 'approval_status.*(IN|ANY)'
        and pg_get_constraintdef(con.oid) not ilike '%approved%'
    )
  end
  into v_approved_status_supported
  from information_schema.columns column_info
  where column_info.table_schema = 'public'
    and column_info.table_name = 'profiles'
    and column_info.column_name = 'approval_status';

  v_approved_status_supported := coalesce(v_approved_status_supported, false);

  select coalesce((
    select relrowsecurity
    from pg_class
    where oid = to_regclass('public.profiles')
  ), false)
  into v_profiles_rls;

  select count(*) = 2
  into v_profiles_policies
  from pg_policies
  where schemaname = 'public'
    and tablename = 'profiles'
    and policyname in ('profiles_select_own_or_admin','profiles_admin_update');

  select coalesce(array_agg(required.table_name order by required.table_name), array[]::text[])
  into v_missing_tables
  from (values
    ('universities'),('courses'),('terms'),('classes'),('class_enrollments'),
    ('sessions'),('materials'),('assignments'),('assignment_submissions'),
    ('exams'),('exam_attempts'),('messages'),('student_notes'),
    ('student_bookmarks'),('student_reminders')
  ) as required(table_name)
  where to_regclass('public.' || quote_ident(required.table_name)) is null;

  select coalesce(array_agg(required.table_name order by required.table_name), array[]::text[])
  into v_missing_rls_tables
  from (values
    ('universities'),('courses'),('terms'),('classes'),('class_enrollments'),
    ('sessions'),('materials'),('assignments'),('assignment_submissions'),
    ('exams'),('exam_attempts'),('messages'),('student_notes'),
    ('student_bookmarks'),('student_reminders')
  ) as required(table_name)
  left join pg_class c on c.oid = to_regclass('public.' || quote_ident(required.table_name))
  where c.oid is null or not c.relrowsecurity;

  select exists (
    select 1 from storage.buckets
    where id = 'htech-course-files' and public = false
  )
  into v_private_bucket;

  v_ready := v_profiles_table
    and v_profile_columns
    and v_signup_trigger
    and v_signup_function
    and v_student_code_index
    and v_profiles_rls
    and v_profiles_policies
    and v_admin_role_supported
    and v_approved_status_supported
    and cardinality(v_missing_tables) = 0
    and cardinality(v_missing_rls_tables) = 0
    and v_private_bucket;

  return jsonb_build_object(
    'ready', v_ready,
    'profiles_table', v_profiles_table,
    'profile_columns', v_profile_columns,
    'signup_trigger', v_signup_trigger,
    'signup_function', v_signup_function,
    'student_code_unique_index', v_student_code_index,
    'profiles_rls', v_profiles_rls,
    'profiles_policies', v_profiles_policies,
    'admin_role_supported', v_admin_role_supported,
    'approved_status_supported', v_approved_status_supported,
    'missing_lms_tables', to_jsonb(v_missing_tables),
    'missing_lms_rls', to_jsonb(v_missing_rls_tables),
    'private_storage_bucket', v_private_bucket
  );
end;
$$;

revoke all on function public.htech_lms_registration_health() from public;
grant execute on function public.htech_lms_registration_health() to authenticated;


commit;
