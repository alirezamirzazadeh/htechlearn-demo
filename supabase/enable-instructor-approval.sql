-- HTech Learn: profile metadata, instructor approval and RLS
-- Run this in Supabase SQL Editor for project pgajxfhnlszhqbejpokt.
-- Before running the final UPDATE, replace amirzazadeh684@gmail.com with the
-- instructor's exact Supabase Auth email. Do not commit real credentials here.

create or replace function public.htech_is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and p.role = 'admin'
      and p.approval_status = 'approved'
  );
$$;

grant execute on function public.htech_is_admin() to authenticated;

-- Ensure new Supabase Auth users receive a pending student profile and that
-- signup metadata (name, student code, phone) is copied into the profile.
create or replace function public.htech_handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, phone, student_code, role, approval_status)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    nullif(new.raw_user_meta_data ->> 'phone', ''),
    nullif(new.raw_user_meta_data ->> 'student_code', ''),
    'student',
    'pending'
  )
  on conflict (id) do update set
    full_name = coalesce(nullif(excluded.full_name, ''), public.profiles.full_name),
    phone = coalesce(excluded.phone, public.profiles.phone),
    student_code = coalesce(excluded.student_code, public.profiles.student_code);
  return new;
end;
$$;

drop trigger if exists htech_on_auth_user_created on auth.users;
create trigger htech_on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.htech_handle_new_auth_user();

-- RLS: users can read their own profile; approved admin can review all profiles.
alter table public.profiles enable row level security;
grant select, update on public.profiles to authenticated;

drop policy if exists profiles_admin_select on public.profiles;
create policy profiles_admin_select
  on public.profiles for select to authenticated
  using (id = auth.uid() or public.htech_is_admin());

drop policy if exists profiles_admin_update on public.profiles;
create policy profiles_admin_update
  on public.profiles for update to authenticated
  using (public.htech_is_admin())
  with check (public.htech_is_admin());

-- Bootstrap the instructor/admin account AFTER replacing the placeholder.
-- This updates only the matching account that has already registered in Auth.
update public.profiles p
set role = 'admin',
    approval_status = 'approved',
    reviewed_at = now()
from auth.users u
where p.id = u.id
  and lower(u.email) = lower('amirzazadeh684@gmail.com');

-- Verify the bootstrap result. Expect exactly one row with role=admin and approved.
select u.email, p.full_name, p.role, p.approval_status
from public.profiles p
join auth.users u on u.id = p.id
where lower(u.email) = lower('amirzazadeh684@gmail.com');
