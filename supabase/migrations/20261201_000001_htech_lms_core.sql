-- HTech Learn | Supabase LMS schema
-- Version: 1.0 | 2026-12-01
-- Run once in Supabase SQL Editor after the existing profiles/auth setup.
-- This migration does NOT recreate or overwrite public.profiles.

begin;

create extension if not exists pgcrypto;

-- Role and access helpers. SECURITY DEFINER avoids recursive RLS checks.
create or replace function public.htech_lms_is_admin()
returns boolean
language sql stable security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid()
      and p.role::text = 'admin'
      and p.approval_status::text = 'approved'
  );
$$;

create or replace function public.htech_lms_is_staff()
returns boolean
language sql stable security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid()
      and p.role::text in ('admin','teacher')
      and p.approval_status::text = 'approved'
  );
$$;

-- Core academic catalog.
create table if not exists public.universities (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  code text,
  is_active boolean not null default true,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
create unique index if not exists universities_name_lower_uidx
  on public.universities (lower(name));

create table if not exists public.courses (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  code text,
  description text,
  credits smallint not null default 0 check (credits >= 0),
  is_active boolean not null default true,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
create unique index if not exists courses_code_uidx
  on public.courses (upper(code)) where code is not null and code <> '';

create table if not exists public.terms (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  start_date date,
  end_date date,
  is_active boolean not null default true,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  check (end_date is null or start_date is null or end_date >= start_date)
);
create unique index if not exists terms_name_lower_uidx
  on public.terms (lower(name));

create table if not exists public.classes (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses(id) on delete restrict,
  university_id uuid references public.universities(id) on delete set null,
  term_id uuid references public.terms(id) on delete set null,
  teacher_id uuid not null references public.profiles(id) on delete restrict,
  section text not null default '۱',
  capacity integer not null default 30 check (capacity > 0),
  status text not null default 'active'
    check (status in ('draft','active','completed','archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.class_enrollments (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'active'
    check (status in ('pending','active','suspended','completed')),
  enrolled_by uuid references public.profiles(id) on delete set null,
  enrolled_at timestamptz not null default now(),
  unique (class_id, student_id)
);

create table if not exists public.sessions (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes(id) on delete cascade,
  session_number integer not null check (session_number > 0),
  title text not null,
  description text,
  session_date date,
  status text not null default 'scheduled'
    check (status in ('scheduled','held','cancelled')),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (class_id, session_number)
);

create table if not exists public.materials (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes(id) on delete cascade,
  session_id uuid references public.sessions(id) on delete set null,
  title text not null,
  description text,
  material_type text not null default 'text'
    check (material_type in ('text','link','file','video')),
  content text,
  external_url text,
  storage_path text,
  is_published boolean not null default false,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

alter table public.materials drop constraint if exists materials_check;
alter table public.materials drop constraint if exists materials_content_check;
alter table public.materials add constraint materials_content_check check (
  (material_type = 'text' and nullif(trim(content), '') is not null)
  or (material_type in ('link','video') and nullif(trim(external_url), '') is not null)
  or (material_type = 'file' and nullif(trim(storage_path), '') is not null)
);

create table if not exists public.assignments (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes(id) on delete cascade,
  session_id uuid references public.sessions(id) on delete set null,
  title text not null,
  description text not null,
  due_at timestamptz,
  max_score numeric(7,2) not null default 10 check (max_score >= 0),
  is_published boolean not null default false,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.assignment_submissions (
  id uuid primary key default gen_random_uuid(),
  assignment_id uuid not null references public.assignments(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  answer_text text,
  storage_path text,
  status text not null default 'submitted'
    check (status in ('submitted','graded','returned')),
  score numeric(7,2) check (score is null or score >= 0),
  feedback text,
  submitted_at timestamptz not null default now(),
  graded_at timestamptz,
  graded_by uuid references public.profiles(id) on delete set null,
  unique (assignment_id, student_id)
);

create table if not exists public.exams (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes(id) on delete cascade,
  title text not null,
  description text,
  questions jsonb not null default '[]'::jsonb,
  opens_at timestamptz,
  closes_at timestamptz,
  max_score numeric(7,2) not null default 20 check (max_score >= 0),
  is_published boolean not null default false,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  check (jsonb_typeof(questions) = 'array'),
  check (closes_at is null or opens_at is null or closes_at > opens_at)
);

create table if not exists public.exam_attempts (
  id uuid primary key default gen_random_uuid(),
  exam_id uuid not null references public.exams(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  answers jsonb not null default '{}'::jsonb,
  score numeric(7,2) check (score is null or score >= 0),
  feedback text,
  submitted_at timestamptz not null default now(),
  graded_at timestamptz,
  graded_by uuid references public.profiles(id) on delete set null,
  unique (exam_id, student_id)
);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (length(trim(body)) > 0 and length(body) <= 10000),
  read_at timestamptz,
  created_at timestamptz not null default now(),
  check (sender_id <> recipient_id)
);

create table if not exists public.student_notes (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  body text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.student_bookmarks (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles(id) on delete cascade,
  material_id uuid not null references public.materials(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (student_id, material_id)
);

create table if not exists public.student_reminders (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  due_at timestamptz,
  is_done boolean not null default false,
  created_at timestamptz not null default now()
);

-- Helper functions for class-scoped permissions.
create or replace function public.htech_lms_can_manage_class(p_class_id uuid)
returns boolean
language sql stable security definer
set search_path = public
as $$
  select public.htech_lms_is_admin()
    or (
      public.htech_lms_is_staff()
      and exists (
        select 1 from public.classes c
        where c.id = p_class_id and c.teacher_id = auth.uid()
      )
    );
$$;

create or replace function public.htech_lms_is_enrolled(p_class_id uuid)
returns boolean
language sql stable security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles p
    join public.class_enrollments e on e.student_id = p.id
    where p.id = auth.uid()
      and p.role::text = 'student'
      and p.approval_status::text = 'approved'
      and e.class_id = p_class_id
      and e.status = 'active'
  );
$$;

create or replace function public.htech_lms_can_view_class(p_class_id uuid)
returns boolean
language sql stable security definer
set search_path = public
as $$
  select public.htech_lms_can_manage_class(p_class_id)
      or public.htech_lms_is_enrolled(p_class_id);
$$;

create or replace function public.htech_lms_exam_is_open(p_exam_id uuid)
returns boolean
language sql stable security definer
set search_path = public
as $$
  select exists (
    select 1 from public.exams e
    where e.id = p_exam_id
      and e.is_published = true
      and (e.opens_at is null or now() >= e.opens_at)
      and (e.closes_at is null or now() <= e.closes_at)
  );
$$;

create or replace function public.htech_lms_can_message(p_class_id uuid, p_recipient_id uuid)
returns boolean
language sql stable security definer
set search_path = public
as $$
  select exists (
    select 1 from public.classes c
    where c.id = p_class_id
      and (
        (public.htech_lms_can_manage_class(c.id)
          and exists (
            select 1 from public.class_enrollments e
            where e.class_id = c.id and e.student_id = p_recipient_id and e.status = 'active'
          ))
        or
        (c.teacher_id = p_recipient_id
          and public.htech_lms_is_enrolled(c.id))
        or
        (public.htech_lms_is_admin()
          and exists (
            select 1 from public.class_enrollments e
            where e.class_id = c.id and e.student_id = p_recipient_id and e.status = 'active'
          ))
      )
  );
$$;

-- Protect grading fields: students can submit/update their own answer, never their score.
create or replace function public.htech_lms_protect_assignment_grade()
returns trigger
language plpgsql security definer
set search_path = public
as $$
declare v_max numeric;
begin
  select a.max_score into v_max
  from public.assignments a where a.id = new.assignment_id;

  if new.score is not null and (new.score < 0 or new.score > coalesce(v_max, 0)) then
    raise exception 'نمره باید بین صفر و حداکثر نمره تکلیف باشد.';
  end if;

  if new.student_id = auth.uid() and not public.htech_lms_is_staff() then
    if tg_op = 'INSERT' and (
      new.score is not null or new.feedback is not null
      or new.graded_at is not null or new.graded_by is not null
      or new.status <> 'submitted'
    ) then
      raise exception 'دانشجو فقط مجاز به ارسال پاسخ است و نمی‌تواند نمره یا وضعیت ارزیابی را تعیین کند.';
    end if;
    if tg_op = 'UPDATE' and (
      new.score is distinct from old.score
      or new.feedback is distinct from old.feedback
      or new.graded_at is distinct from old.graded_at
      or new.graded_by is distinct from old.graded_by
      or new.status <> 'submitted'
    ) then
      raise exception 'دانشجو مجاز به تغییر نمره، بازخورد یا وضعیت ارزیابی نیست.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists htech_lms_assignment_grade_guard on public.assignment_submissions;
create trigger htech_lms_assignment_grade_guard
before insert or update on public.assignment_submissions
for each row execute function public.htech_lms_protect_assignment_grade();

create or replace function public.htech_lms_protect_exam_grade()
returns trigger
language plpgsql security definer
set search_path = public
as $$
declare v_max numeric;
begin
  select e.max_score into v_max from public.exams e where e.id = new.exam_id;
  if new.score is not null and (new.score < 0 or new.score > coalesce(v_max, 0)) then
    raise exception 'نمره باید بین صفر و حداکثر نمره آزمون باشد.';
  end if;
  if new.student_id = auth.uid() and not public.htech_lms_is_staff() then
    if tg_op = 'INSERT' and (
      new.score is not null or new.feedback is not null
      or new.graded_at is not null or new.graded_by is not null
    ) then
      raise exception 'دانشجو فقط مجاز به ارسال پاسخ آزمون است و نمی‌تواند نمره یا بازخورد تعیین کند.';
    end if;
    if tg_op = 'UPDATE' and (
      new.score is distinct from old.score
      or new.feedback is distinct from old.feedback
      or new.graded_at is distinct from old.graded_at
      or new.graded_by is distinct from old.graded_by
    ) then
      raise exception 'دانشجو مجاز به تغییر نمره یا بازخورد آزمون نیست.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists htech_lms_exam_grade_guard on public.exam_attempts;
create trigger htech_lms_exam_grade_guard
before insert or update on public.exam_attempts
for each row execute function public.htech_lms_protect_exam_grade();

-- Validate class/session consistency and student membership.
create or replace function public.htech_lms_validate_class_session()
returns trigger
language plpgsql security definer
set search_path = public
as $$
begin
  if new.session_id is not null and not exists (
    select 1 from public.sessions s
    where s.id = new.session_id and s.class_id = new.class_id
  ) then
    raise exception 'جلسه انتخاب‌شده متعلق به این کلاس نیست.';
  end if;
  return new;
end;
$$;

drop trigger if exists htech_lms_material_session_guard on public.materials;
create trigger htech_lms_material_session_guard
before insert or update on public.materials
for each row execute function public.htech_lms_validate_class_session();

drop trigger if exists htech_lms_assignment_session_guard on public.assignments;
create trigger htech_lms_assignment_session_guard
before insert or update on public.assignments
for each row execute function public.htech_lms_validate_class_session();

create or replace function public.htech_lms_validate_enrollment()
returns trigger
language plpgsql security definer
set search_path = public
as $$
declare
  v_role text;
  v_approval text;
  v_check_capacity boolean := false;
  v_capacity integer;
  v_active_count integer;
begin
  select role, approval_status into v_role, v_approval
  from public.profiles where id = new.student_id;
  if v_role is distinct from 'student' or v_approval is distinct from 'approved' then
    raise exception 'فقط حساب دانشجویی تأییدشده می‌تواند به کلاس اضافه شود.';
  end if;

  if new.status = 'active' then
    if tg_op = 'INSERT' then
      v_check_capacity := true;
    else
      v_check_capacity := old.status is distinct from 'active'
        or old.class_id is distinct from new.class_id;
    end if;
  end if;

  if v_check_capacity then
    select capacity into v_capacity
    from public.classes where id = new.class_id;
    select count(*) into v_active_count
    from public.class_enrollments
    where class_id = new.class_id and status = 'active' and id <> new.id;
    if v_active_count >= v_capacity then
      raise exception 'ظرفیت این کلاس تکمیل شده است.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists htech_lms_enrollment_guard on public.class_enrollments;
create trigger htech_lms_enrollment_guard
before insert or update on public.class_enrollments
for each row execute function public.htech_lms_validate_enrollment();

-- Updated-at helper.
create or replace function public.htech_lms_touch_updated_at()
returns trigger language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists htech_lms_notes_touch on public.student_notes;
create trigger htech_lms_notes_touch before update on public.student_notes
for each row execute function public.htech_lms_touch_updated_at();

-- Profile visibility: own profile, staff, and the teacher assigned to the student's class.
drop policy if exists htech_lms_profiles_select on public.profiles;
create policy htech_lms_profiles_select on public.profiles
for select to authenticated
using (
  id = auth.uid()
  or public.htech_lms_is_staff()
  or exists (
    select 1 from public.class_enrollments e
    join public.classes c on c.id = e.class_id
    where e.student_id = auth.uid()
      and e.status = 'active'
      and c.teacher_id = profiles.id
  )
);

-- RLS.
alter table public.universities enable row level security;
alter table public.courses enable row level security;
alter table public.terms enable row level security;
alter table public.classes enable row level security;
alter table public.class_enrollments enable row level security;
alter table public.sessions enable row level security;
alter table public.materials enable row level security;
alter table public.assignments enable row level security;
alter table public.assignment_submissions enable row level security;
alter table public.exams enable row level security;
alter table public.exam_attempts enable row level security;
alter table public.messages enable row level security;
alter table public.student_notes enable row level security;
alter table public.student_bookmarks enable row level security;
alter table public.student_reminders enable row level security;

-- Catalog access.
drop policy if exists htech_lms_universities_select on public.universities;
create policy htech_lms_universities_select on public.universities
for select to authenticated using (
  public.htech_lms_is_staff()
  or exists (
    select 1 from public.classes c
    where c.university_id = universities.id and public.htech_lms_is_enrolled(c.id)
  )
);
drop policy if exists htech_lms_universities_manage on public.universities;
create policy htech_lms_universities_manage on public.universities
for all to authenticated using (public.htech_lms_is_staff())
with check (public.htech_lms_is_staff());

drop policy if exists htech_lms_courses_select on public.courses;
create policy htech_lms_courses_select on public.courses
for select to authenticated using (
  public.htech_lms_is_staff()
  or exists (
    select 1 from public.classes c
    where c.course_id = courses.id and public.htech_lms_is_enrolled(c.id)
  )
);
drop policy if exists htech_lms_courses_manage on public.courses;
create policy htech_lms_courses_manage on public.courses
for all to authenticated using (public.htech_lms_is_staff())
with check (public.htech_lms_is_staff());

drop policy if exists htech_lms_terms_select on public.terms;
create policy htech_lms_terms_select on public.terms
for select to authenticated using (
  public.htech_lms_is_staff()
  or exists (
    select 1 from public.classes c
    where c.term_id = terms.id and public.htech_lms_is_enrolled(c.id)
  )
);
drop policy if exists htech_lms_terms_manage on public.terms;
create policy htech_lms_terms_manage on public.terms
for all to authenticated using (public.htech_lms_is_staff())
with check (public.htech_lms_is_staff());

-- Classes and enrolments.
drop policy if exists htech_lms_classes_select on public.classes;
create policy htech_lms_classes_select on public.classes
for select to authenticated using (public.htech_lms_can_view_class(id));
drop policy if exists htech_lms_classes_insert on public.classes;
create policy htech_lms_classes_insert on public.classes
for insert to authenticated with check (
  public.htech_lms_is_staff() and (teacher_id = auth.uid() or public.htech_lms_is_admin())
);
drop policy if exists htech_lms_classes_update on public.classes;
create policy htech_lms_classes_update on public.classes
for update to authenticated using (public.htech_lms_can_manage_class(id))
with check (public.htech_lms_can_manage_class(id));
drop policy if exists htech_lms_classes_delete on public.classes;
create policy htech_lms_classes_delete on public.classes
for delete to authenticated using (public.htech_lms_can_manage_class(id));

drop policy if exists htech_lms_enrollments_select on public.class_enrollments;
create policy htech_lms_enrollments_select on public.class_enrollments
for select to authenticated using (
  student_id = auth.uid() or public.htech_lms_can_manage_class(class_id)
);
drop policy if exists htech_lms_enrollments_insert on public.class_enrollments;
create policy htech_lms_enrollments_insert on public.class_enrollments
for insert to authenticated with check (public.htech_lms_can_manage_class(class_id));
drop policy if exists htech_lms_enrollments_update on public.class_enrollments;
create policy htech_lms_enrollments_update on public.class_enrollments
for update to authenticated using (public.htech_lms_can_manage_class(class_id))
with check (public.htech_lms_can_manage_class(class_id));
drop policy if exists htech_lms_enrollments_delete on public.class_enrollments;
create policy htech_lms_enrollments_delete on public.class_enrollments
for delete to authenticated using (public.htech_lms_can_manage_class(class_id));

-- Sessions.
drop policy if exists htech_lms_sessions_select on public.sessions;
create policy htech_lms_sessions_select on public.sessions
for select to authenticated using (public.htech_lms_can_view_class(class_id));
drop policy if exists htech_lms_sessions_manage on public.sessions;
create policy htech_lms_sessions_manage on public.sessions
for all to authenticated using (public.htech_lms_can_manage_class(class_id))
with check (public.htech_lms_can_manage_class(class_id));

-- Resources: students see only published items released for a held session.
drop policy if exists htech_lms_materials_select on public.materials;
create policy htech_lms_materials_select on public.materials
for select to authenticated using (
  public.htech_lms_can_manage_class(class_id)
  or (
    is_published = true
    and public.htech_lms_is_enrolled(class_id)
    and (
      session_id is null
      or exists (
        select 1 from public.sessions s
        where s.id = materials.session_id and s.status = 'held'
      )
    )
  )
);
drop policy if exists htech_lms_materials_manage on public.materials;
create policy htech_lms_materials_manage on public.materials
for all to authenticated using (public.htech_lms_can_manage_class(class_id))
with check (public.htech_lms_can_manage_class(class_id));

-- Assignments and submissions.
drop policy if exists htech_lms_assignments_select on public.assignments;
create policy htech_lms_assignments_select on public.assignments
for select to authenticated using (
  public.htech_lms_can_manage_class(class_id)
  or (is_published = true and public.htech_lms_is_enrolled(class_id))
);
drop policy if exists htech_lms_assignments_manage on public.assignments;
create policy htech_lms_assignments_manage on public.assignments
for all to authenticated using (public.htech_lms_can_manage_class(class_id))
with check (public.htech_lms_can_manage_class(class_id));

drop policy if exists htech_lms_submissions_select on public.assignment_submissions;
create policy htech_lms_submissions_select on public.assignment_submissions
for select to authenticated using (
  student_id = auth.uid()
  or exists (
    select 1 from public.assignments a
    where a.id = assignment_submissions.assignment_id
      and public.htech_lms_can_manage_class(a.class_id)
  )
);
drop policy if exists htech_lms_submissions_insert on public.assignment_submissions;
create policy htech_lms_submissions_insert on public.assignment_submissions
for insert to authenticated with check (
  student_id = auth.uid()
  and exists (
    select 1 from public.assignments a
    where a.id = assignment_id
      and a.is_published = true
      and public.htech_lms_is_enrolled(a.class_id)
  )
);
drop policy if exists htech_lms_submissions_student_update on public.assignment_submissions;
create policy htech_lms_submissions_student_update on public.assignment_submissions
for update to authenticated
using (student_id = auth.uid() and score is null)
with check (student_id = auth.uid() and score is null);
drop policy if exists htech_lms_submissions_teacher_update on public.assignment_submissions;
create policy htech_lms_submissions_teacher_update on public.assignment_submissions
for update to authenticated
using (
  exists (
    select 1 from public.assignments a
    where a.id = assignment_id and public.htech_lms_can_manage_class(a.class_id)
  )
)
with check (
  exists (
    select 1 from public.assignments a
    where a.id = assignment_id and public.htech_lms_can_manage_class(a.class_id)
  )
);

-- Exams and attempts. Questions contain prompts only; answer keys are never sent to students.
drop policy if exists htech_lms_exams_select on public.exams;
create policy htech_lms_exams_select on public.exams
for select to authenticated using (
  public.htech_lms_can_manage_class(class_id)
  or (is_published = true and public.htech_lms_is_enrolled(class_id))
);
drop policy if exists htech_lms_exams_manage on public.exams;
create policy htech_lms_exams_manage on public.exams
for all to authenticated using (public.htech_lms_can_manage_class(class_id))
with check (public.htech_lms_can_manage_class(class_id));

drop policy if exists htech_lms_attempts_select on public.exam_attempts;
create policy htech_lms_attempts_select on public.exam_attempts
for select to authenticated using (
  student_id = auth.uid()
  or exists (
    select 1 from public.exams e
    where e.id = exam_attempts.exam_id and public.htech_lms_can_manage_class(e.class_id)
  )
);
drop policy if exists htech_lms_attempts_insert on public.exam_attempts;
create policy htech_lms_attempts_insert on public.exam_attempts
for insert to authenticated with check (
  student_id = auth.uid()
  and exists (
    select 1 from public.exams e
    where e.id = exam_id and public.htech_lms_exam_is_open(e.id)
      and public.htech_lms_is_enrolled(e.class_id)
  )
);
drop policy if exists htech_lms_attempts_student_update on public.exam_attempts;
create policy htech_lms_attempts_student_update on public.exam_attempts
for update to authenticated
using (student_id = auth.uid() and score is null and public.htech_lms_exam_is_open(exam_id))
with check (student_id = auth.uid() and score is null and public.htech_lms_exam_is_open(exam_id));
drop policy if exists htech_lms_attempts_teacher_update on public.exam_attempts;
create policy htech_lms_attempts_teacher_update on public.exam_attempts
for update to authenticated
using (
  exists (
    select 1 from public.exams e
    where e.id = exam_id and public.htech_lms_can_manage_class(e.class_id)
  )
)
with check (
  exists (
    select 1 from public.exams e
    where e.id = exam_id and public.htech_lms_can_manage_class(e.class_id)
  )
);

-- One-to-one messages between the teacher and a student in a class.
drop policy if exists htech_lms_messages_select on public.messages;
create policy htech_lms_messages_select on public.messages
for select to authenticated using (
  sender_id = auth.uid() or recipient_id = auth.uid()
  or public.htech_lms_can_manage_class(class_id)
);
drop policy if exists htech_lms_messages_insert on public.messages;
create policy htech_lms_messages_insert on public.messages
for insert to authenticated with check (
  sender_id = auth.uid()
  and public.htech_lms_can_message(class_id, recipient_id)
);
drop policy if exists htech_lms_messages_update on public.messages;

-- Personal student tools.
drop policy if exists htech_lms_notes_all on public.student_notes;
create policy htech_lms_notes_all on public.student_notes
for all to authenticated using (student_id = auth.uid())
with check (student_id = auth.uid());

drop policy if exists htech_lms_bookmarks_all on public.student_bookmarks;
create policy htech_lms_bookmarks_all on public.student_bookmarks
for all to authenticated using (student_id = auth.uid())
with check (
  student_id = auth.uid()
  and exists (
    select 1 from public.materials m
    where m.id = material_id
      and m.is_published = true
      and public.htech_lms_is_enrolled(m.class_id)
  )
);

drop policy if exists htech_lms_reminders_all on public.student_reminders;
create policy htech_lms_reminders_all on public.student_reminders
for all to authenticated using (student_id = auth.uid())
with check (student_id = auth.uid());

-- Private course file bucket. Object path format: <class-uuid>/<filename>.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'htech-course-files',
  'htech-course-files',
  false,
  10485760,
  array[
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'application/vnd.ms-powerpoint',
    'application/vnd.ms-excel',
    'application/zip',
    'video/mp4',
    'image/jpeg',
    'image/png',
    'text/plain'
  ]
)
on conflict (id) do update set
  name = excluded.name,
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Students can read only released teaching files and their own submissions.
-- Teachers/admins can read files belonging to classes they manage.
drop policy if exists htech_lms_storage_select on storage.objects;
create policy htech_lms_storage_select on storage.objects
for select to authenticated using (
  bucket_id = 'htech-course-files'
  and (
    public.htech_lms_can_manage_class(((storage.foldername(name))[1])::uuid)
    or (
      (storage.foldername(name))[2] = 'materials'
      and exists (
        select 1 from public.materials m
        left join public.sessions s on s.id = m.session_id
        where m.class_id = ((storage.foldername(name))[1])::uuid
          and m.storage_path = storage.objects.name
          and m.material_type = 'file'
          and m.is_published = true
          and public.htech_lms_is_enrolled(m.class_id)
          and (m.session_id is null or s.status = 'held')
      )
    )
    or (
      (storage.foldername(name))[2] = 'submissions'
      and (storage.foldername(name))[3] = auth.uid()::text
      and public.htech_lms_is_enrolled(((storage.foldername(name))[1])::uuid)
    )
  )
);

drop policy if exists htech_lms_storage_insert on storage.objects;
create policy htech_lms_storage_insert on storage.objects
for insert to authenticated with check (
  bucket_id = 'htech-course-files'
  and (
    public.htech_lms_can_manage_class(((storage.foldername(name))[1])::uuid)
    or (
      public.htech_lms_is_enrolled(((storage.foldername(name))[1])::uuid)
      and (storage.foldername(name))[2] = 'submissions'
      and (storage.foldername(name))[3] = auth.uid()::text
    )
  )
);

drop policy if exists htech_lms_storage_update on storage.objects;
create policy htech_lms_storage_update on storage.objects
for update to authenticated using (
  bucket_id = 'htech-course-files'
  and public.htech_lms_can_manage_class(((storage.foldername(name))[1])::uuid)
)
with check (
  bucket_id = 'htech-course-files'
  and public.htech_lms_can_manage_class(((storage.foldername(name))[1])::uuid)
);

drop policy if exists htech_lms_storage_delete on storage.objects;
create policy htech_lms_storage_delete on storage.objects
for delete to authenticated using (
  bucket_id = 'htech-course-files'
  and public.htech_lms_can_manage_class(((storage.foldername(name))[1])::uuid)
);

-- Grants. RLS remains the final authority.
grant usage on schema public to authenticated;
grant select, insert, update, delete on
  public.universities, public.courses, public.terms, public.classes,
  public.class_enrollments, public.sessions, public.materials,
  public.assignments, public.assignment_submissions, public.exams,
  public.exam_attempts, public.messages, public.student_notes,
  public.student_bookmarks, public.student_reminders
to authenticated;

commit;

-- Expected result: Success. No rows returned.
-- After running, verify the new tables in Table Editor before testing the app.
