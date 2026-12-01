-- Supabase migration: student self-registration with administrator approval.
-- Apply before 20261201_000001_htech_lms_core.sql.
-- Safe to re-run for the supported existing schema.

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  phone text,
  student_code text,
  role text not null default 'student' check (role in ('student','admin')),
  approval_status text not null default 'pending'
    check (approval_status in ('pending','approved','rejected','suspended')),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references auth.users(id)
);

-- Bring an existing profiles table up to the minimum schema required by HTech Learn.
-- Existing values are preserved; missing fields receive safe defaults.
alter table public.profiles add column if not exists full_name text not null default '';
alter table public.profiles add column if not exists phone text;
alter table public.profiles add column if not exists student_code text;
alter table public.profiles add column if not exists role text not null default 'student';
alter table public.profiles add column if not exists approval_status text not null default 'pending';
alter table public.profiles add column if not exists created_at timestamptz not null default now();
alter table public.profiles add column if not exists reviewed_at timestamptz;
alter table public.profiles add column if not exists reviewed_by uuid references auth.users(id);

create unique index if not exists profiles_student_code_unique
  on public.profiles(student_code)
  where student_code is not null and student_code <> '';
create index if not exists profiles_approval_status_idx
  on public.profiles(approval_status, created_at desc);

alter table public.profiles enable row level security;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid())
      and p.role::text = 'admin' and p.approval_status::text = 'approved'
  );
$$;
revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to authenticated;

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, phone, student_code)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    nullif(new.raw_user_meta_data ->> 'phone', ''),
    nullif(new.raw_user_meta_data ->> 'student_code', '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
for each row execute procedure public.handle_new_user();

drop policy if exists "profiles_select_own_or_admin" on public.profiles;
create policy "profiles_select_own_or_admin" on public.profiles
for select to authenticated
using (id = (select auth.uid()) or (select public.is_admin()));

drop policy if exists "profiles_admin_update" on public.profiles;
create policy "profiles_admin_update" on public.profiles
for update to authenticated
using ((select public.is_admin()))
with check ((select public.is_admin()));

grant select, update on public.profiles to authenticated;
-- No client INSERT policy: the auth trigger creates profiles.
-- No student UPDATE policy: students cannot self-approve or change their role.

-- Bootstrap the instructor only after they have registered through the app form with full_name, student_code and phone metadata.
-- Replace the email and run manually. Verify exactly one row was updated.
-- update public.profiles p
-- set role = 'admin', approval_status = 'approved', reviewed_at = now()
-- from auth.users u
-- where p.id = u.id and lower(u.email) = lower('INSTRUCTOR_EMAIL@example.com');
