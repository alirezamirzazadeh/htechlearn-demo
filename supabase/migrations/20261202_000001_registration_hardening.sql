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

commit;
