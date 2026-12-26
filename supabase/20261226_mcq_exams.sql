-- HLearn: secure timed multiple-choice exams.
-- Correct answers remain private; the browser can read only prompts and choices.

alter table public.exams
  add column if not exists question_type text not null default 'essay',
  add column if not exists duration_minutes integer not null default 90;

do $$
begin
  if not exists (select 1 from pg_constraint where conrelid='public.exams'::regclass and conname='exams_question_type_check') then
    alter table public.exams add constraint exams_question_type_check check (question_type in ('essay','mcq'));
  end if;
  if not exists (select 1 from pg_constraint where conrelid='public.exams'::regclass and conname='exams_duration_minutes_check') then
    alter table public.exams add constraint exams_duration_minutes_check check (duration_minutes between 1 and 480);
  end if;
end $$;

alter table public.exam_attempts
  add column if not exists started_at timestamptz,
  add column if not exists question_order jsonb not null default '[]'::jsonb,
  alter column submitted_at drop not null,
  alter column submitted_at drop default;

do $$
begin
  if not exists (select 1 from pg_constraint where conrelid='public.exam_attempts'::regclass and conname='exam_attempts_question_order_array_check') then
    alter table public.exam_attempts add constraint exam_attempts_question_order_array_check check (jsonb_typeof(question_order)='array');
  end if;
end $$;

create unique index if not exists exam_attempts_exam_student_unique
  on public.exam_attempts (exam_id,student_id);

create table if not exists public.exam_answer_keys (
  exam_id uuid not null references public.exams(id) on delete cascade,
  question_id text not null,
  correct_option smallint not null check (correct_option between 0 and 3),
  created_at timestamptz not null default now(),
  primary key (exam_id,question_id)
);
alter table public.exam_answer_keys enable row level security;
revoke all on table public.exam_answer_keys from anon,authenticated;

-- Keep essay submissions on their existing client path. MCQ attempts can only
-- be started, saved and submitted through the restricted functions below.
drop policy if exists htech_lms_attempts_insert on public.exam_attempts;
create policy htech_lms_attempts_insert on public.exam_attempts
  for insert to authenticated
  with check (
    student_id=auth.uid()
    and exists (
      select 1 from public.exams e
      where e.id=exam_attempts.exam_id
        and e.question_type<>'mcq'
        and public.htech_lms_exam_is_open(e.id)
        and public.htech_lms_is_enrolled(e.class_id)
    )
  );

drop policy if exists htech_lms_attempts_student_update on public.exam_attempts;
create policy htech_lms_attempts_student_update on public.exam_attempts
  for update to authenticated
  using (
    student_id=auth.uid() and score is null
    and public.htech_lms_exam_is_open(exam_id)
    and exists (
      select 1 from public.exams e
      where e.id=exam_attempts.exam_id and e.question_type<>'mcq'
    )
  )
  with check (
    student_id=auth.uid() and score is null
    and public.htech_lms_exam_is_open(exam_id)
    and exists (
      select 1 from public.exams e
      where e.id=exam_attempts.exam_id and e.question_type<>'mcq'
    )
  );

create or replace function public.htech_lms_create_mcq_exam(
  p_class_id uuid,p_title text,p_description text,p_questions jsonb,p_answer_key jsonb,
  p_opens_at timestamptz,p_closes_at timestamptz,p_duration_minutes integer,
  p_max_score numeric,p_is_published boolean
)
returns uuid language plpgsql security definer
set search_path=public,pg_temp
as $$
declare
  v_exam_id uuid;
  v_question_count integer;
  v_key_count integer;
begin
  if auth.uid() is null or not public.htech_lms_can_manage_class(p_class_id) then
    raise exception 'دسترسی ایجاد آزمون ندارید.';
  end if;
  if nullif(trim(p_title),'') is null then raise exception 'عنوان آزمون الزامی است.'; end if;
  if p_duration_minutes is null or p_duration_minutes not between 1 and 480 then
    raise exception 'مدت آزمون باید بین ۱ تا ۴۸۰ دقیقه باشد.';
  end if;
  if p_max_score is null or p_max_score<=0 then raise exception 'حداکثر نمره باید بیشتر از صفر باشد.'; end if;
  if p_opens_at is not null and p_closes_at is not null and p_closes_at<=p_opens_at then
    raise exception 'پایان بازه شروع باید بعد از زمان شروع باشد.';
  end if;
  if p_questions is null or jsonb_typeof(p_questions) is distinct from 'array' then
    raise exception 'ساختار سؤال‌ها معتبر نیست.';
  end if;
  if jsonb_array_length(p_questions)=0 then
    raise exception 'حداقل یک سؤال چهارگزینه‌ای لازم است.';
  end if;
  if p_answer_key is null or jsonb_typeof(p_answer_key) is distinct from 'array' then
    raise exception 'کلید پاسخ آزمون معتبر نیست.';
  end if;

  select count(*) into v_question_count from jsonb_array_elements(p_questions);
  select count(*) into v_key_count from jsonb_array_elements(p_answer_key);
  if v_question_count<>v_key_count then raise exception 'برای هر سؤال باید دقیقاً یک پاسخ درست ثبت شود.'; end if;

  if exists (
    select 1 from jsonb_array_elements(p_questions) q
    where jsonb_typeof(q.value) is distinct from 'object'
       or jsonb_typeof(q.value->'id') is distinct from 'string'
       or jsonb_typeof(q.value->'prompt') is distinct from 'string'
       or jsonb_typeof(q.value->'options') is distinct from 'array'
       or nullif(trim(q.value->>'id'),'') is null
       or nullif(trim(q.value->>'prompt'),'') is null
  ) then raise exception 'ساختار سؤال‌ها معتبر نیست.'; end if;

  if exists (
    select 1 from jsonb_array_elements(p_questions) q
    where jsonb_typeof(q.value->'options') is distinct from 'array'
  ) then raise exception 'گزینه‌های سؤال باید به صورت آرایه باشند.'; end if;
  if exists (
    select 1 from jsonb_array_elements(p_questions) q
    where jsonb_array_length(q.value->'options')<>4
       or exists (
         select 1 from jsonb_array_elements(q.value->'options') o
         where jsonb_typeof(o.value) is distinct from 'string'
            or nullif(trim(o.value #>> '{}'),'') is null
       )
  ) then raise exception 'هر سؤال باید چهار گزینه متنی داشته باشد.'; end if;

  if (select count(distinct value->>'id') from jsonb_array_elements(p_questions))<>v_question_count then
    raise exception 'شناسه سؤال‌ها باید یکتا باشد.';
  end if;
  if exists (
    select 1 from jsonb_array_elements(p_answer_key) k
    where jsonb_typeof(k.value) is distinct from 'object'
       or nullif(trim(k.value->>'question_id'),'') is null
       or coalesce(k.value->>'correct_option','') !~ '^[0-3]$'
       or not exists (
         select 1 from jsonb_array_elements(p_questions) q
         where q.value->>'id'=k.value->>'question_id'
       )
  ) then raise exception 'کلید پاسخ آزمون معتبر نیست.'; end if;
  if (select count(distinct value->>'question_id') from jsonb_array_elements(p_answer_key))<>v_key_count then
    raise exception 'شناسه‌های کلید پاسخ باید یکتا باشند.';
  end if;

  insert into public.exams (
    class_id,title,description,questions,opens_at,closes_at,max_score,
    is_published,created_by,question_type,duration_minutes
  ) values (
    p_class_id,trim(p_title),nullif(trim(coalesce(p_description,'')),''),
    p_questions,p_opens_at,p_closes_at,p_max_score,
    coalesce(p_is_published,false),auth.uid(),'mcq',p_duration_minutes
  ) returning id into v_exam_id;

  insert into public.exam_answer_keys (exam_id,question_id,correct_option)
  select v_exam_id,k.value->>'question_id',(k.value->>'correct_option')::smallint
  from jsonb_array_elements(p_answer_key) k;
  return v_exam_id;
end;
$$;

create or replace function public.htech_lms_start_mcq_exam(p_exam_id uuid)
returns public.exam_attempts language plpgsql security definer
set search_path=public,pg_temp
as $$
declare
  v_exam public.exams%rowtype;
  v_attempt public.exam_attempts%rowtype;
  v_order jsonb;
begin
  if auth.uid() is null then raise exception 'ابتدا وارد حساب دانشجویی شوید.'; end if;
  select * into v_exam from public.exams e where e.id=p_exam_id and e.question_type='mcq';
  if not found then raise exception 'آزمون چهارگزینه‌ای پیدا نشد.'; end if;
  if not public.htech_lms_is_enrolled(v_exam.class_id) then
    raise exception 'برای شرکت در این آزمون، عضویت فعال در کلاس لازم است.';
  end if;

  select * into v_attempt from public.exam_attempts a
  where a.exam_id=p_exam_id and a.student_id=auth.uid() for update;
  if found then return v_attempt; end if;
  if not public.htech_lms_exam_is_open(p_exam_id) then
    raise exception 'این آزمون در حال حاضر برای شروع باز نیست.';
  end if;

  select coalesce(jsonb_agg(q.question_id order by random()),'[]'::jsonb)
  into v_order from (
    select value->>'id' as question_id from jsonb_array_elements(v_exam.questions)
  ) q;

  insert into public.exam_attempts (
    exam_id,student_id,answers,score,started_at,question_order,submitted_at
  ) values (p_exam_id,auth.uid(),'{}'::jsonb,null,clock_timestamp(),v_order,null)
  on conflict (exam_id,student_id) do nothing returning * into v_attempt;

  if not found then
    select * into v_attempt from public.exam_attempts a
    where a.exam_id=p_exam_id and a.student_id=auth.uid() for update;
  end if;
  return v_attempt;
end;
$$;

create or replace function public.htech_lms_save_mcq_draft(p_exam_id uuid,p_answers jsonb)
returns void language plpgsql security definer
set search_path=public,pg_temp
as $$
declare
  v_attempt public.exam_attempts%rowtype;
  v_duration integer;
begin
  if auth.uid() is null or jsonb_typeof(p_answers) is distinct from 'object' then
    raise exception 'پاسخ‌های موقت معتبر نیستند.';
  end if;
  select a.* into v_attempt
  from public.exam_attempts a join public.exams e on e.id=a.exam_id
  where a.exam_id=p_exam_id and a.student_id=auth.uid() and e.question_type='mcq'
  for update of a;
  if not found then raise exception 'تلاش فعال آزمون پیدا نشد.'; end if;
  select e.duration_minutes into v_duration from public.exams e where e.id=p_exam_id;
  if v_attempt.submitted_at is not null then raise exception 'این آزمون قبلاً ثبت نهایی شده است.'; end if;
  if v_attempt.started_at is null or clock_timestamp()>v_attempt.started_at+make_interval(mins=>v_duration)+interval '1 minute' then
    raise exception 'زمان پاسخ‌گویی این آزمون پایان یافته است.';
  end if;
  if exists (
    select 1 from jsonb_each(p_answers) a
    where coalesce(a.value #>> '{}','') !~ '^[0-3]$'
       or not exists (select 1 from public.exam_answer_keys k
                      where k.exam_id=p_exam_id and k.question_id=a.key)
  ) then raise exception 'یکی از پاسخ‌ها معتبر نیست.'; end if;
  update public.exam_attempts set answers=p_answers where id=v_attempt.id;
end;
$$;

create or replace function public.htech_lms_submit_mcq_exam(p_exam_id uuid,p_answers jsonb)
returns numeric language plpgsql security definer
set search_path=public,pg_temp
as $$
declare
  v_attempt public.exam_attempts%rowtype;
  v_duration integer;
  v_max_score numeric;
  v_total integer;
  v_correct integer;
  v_score numeric;
begin
  if auth.uid() is null or jsonb_typeof(p_answers) is distinct from 'object' then
    raise exception 'پاسخ‌های آزمون معتبر نیستند.';
  end if;
  select a.* into v_attempt
  from public.exam_attempts a join public.exams e on e.id=a.exam_id
  where a.exam_id=p_exam_id and a.student_id=auth.uid() and e.question_type='mcq'
  for update of a;
  if not found then raise exception 'تلاش فعال آزمون پیدا نشد.'; end if;
  select e.duration_minutes,e.max_score into v_duration,v_max_score
  from public.exams e where e.id=p_exam_id;
  if v_attempt.submitted_at is not null then raise exception 'این آزمون قبلاً ثبت نهایی شده است.'; end if;
  if v_attempt.started_at is null then raise exception 'زمان شروع آزمون ثبت نشده است.'; end if;
  if clock_timestamp()>v_attempt.started_at+make_interval(mins=>v_duration)+interval '1 minute' then
    p_answers:=coalesce(v_attempt.answers,'{}'::jsonb);
  end if;
  if exists (
    select 1 from jsonb_each(p_answers) a
    where coalesce(a.value #>> '{}','') !~ '^[0-3]$'
       or not exists (select 1 from public.exam_answer_keys k
                      where k.exam_id=p_exam_id and k.question_id=a.key)
  ) then raise exception 'یکی از پاسخ‌ها معتبر نیست.'; end if;

  select count(*),
    count(*) filter (
      where p_answers ? k.question_id
        and (p_answers->>k.question_id)::smallint=k.correct_option
    )
  into v_total,v_correct
  from public.exam_answer_keys k where k.exam_id=p_exam_id;
  if coalesce(v_total,0)=0 then raise exception 'کلید پاسخ آزمون پیدا نشد.'; end if;

  v_score:=round((v_correct::numeric/v_total)*v_max_score,2);
  perform set_config('htech.lms_mcq_submission','on',true);
  update public.exam_attempts
  set answers=p_answers,score=v_score,feedback=null,
      graded_at=clock_timestamp(),graded_by=null,submitted_at=clock_timestamp()
  where id=v_attempt.id;
  return v_score;
end;
$$;

create or replace function public.htech_lms_protect_exam_grade()
returns trigger language plpgsql security definer
set search_path=public
as $$
declare
  v_max numeric;
  v_is_mcq boolean;
begin
  select e.max_score,e.question_type='mcq' into v_max,v_is_mcq
  from public.exams e where e.id=new.exam_id;
  if new.score is not null and (new.score<0 or new.score>coalesce(v_max,0)) then
    raise exception 'نمره باید بین صفر و حداکثر نمره آزمون باشد.';
  end if;
  if current_setting('htech.lms_mcq_submission',true)='on' and coalesce(v_is_mcq,false) then
    return new;
  end if;
  if new.student_id=auth.uid() and not public.htech_lms_is_staff() then
    if tg_op='INSERT' and (
      new.score is not null or new.feedback is not null or new.graded_at is not null or new.graded_by is not null
    ) then
      raise exception 'دانشجو فقط مجاز به ارسال پاسخ آزمون است و نمی‌تواند نمره یا بازخورد تعیین کند.';
    end if;
    if tg_op='UPDATE' and (
      new.score is distinct from old.score or new.feedback is distinct from old.feedback
      or new.graded_at is distinct from old.graded_at or new.graded_by is distinct from old.graded_by
    ) then raise exception 'دانشجو مجاز به تغییر نمره یا بازخورد آزمون نیست.'; end if;
  end if;
  return new;
end;
$$;

revoke all on function public.htech_lms_create_mcq_exam(uuid,text,text,jsonb,jsonb,timestamptz,timestamptz,integer,numeric,boolean) from public,anon;
revoke all on function public.htech_lms_start_mcq_exam(uuid) from public,anon;
revoke all on function public.htech_lms_save_mcq_draft(uuid,jsonb) from public,anon;
revoke all on function public.htech_lms_submit_mcq_exam(uuid,jsonb) from public,anon;
grant execute on function public.htech_lms_create_mcq_exam(uuid,text,text,jsonb,jsonb,timestamptz,timestamptz,integer,numeric,boolean) to authenticated;
grant execute on function public.htech_lms_start_mcq_exam(uuid) to authenticated;
grant execute on function public.htech_lms_save_mcq_draft(uuid,jsonb) to authenticated;
grant execute on function public.htech_lms_submit_mcq_exam(uuid,jsonb) to authenticated;
revoke all on function public.htech_lms_protect_exam_grade() from public,anon;
