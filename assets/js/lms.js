/* HTech Learn | authenticated LMS client
 * All learning records are read from Supabase. No demo/localStorage data is used here.
 */
(() => {
  'use strict';

  const BUCKET = 'htech-course-files';
  const root = document.getElementById('app');
  let client = null;
  let profile = null;
  let page = 'dashboard';
  let selectedClassId = '';
  let selectedStudentId = '';
  let openMaterialPanels = new Set();
  let busy = false;
  let examTimerHandle = null;
  let examDraftSaveHandle = null;
  let resultsReleaseTimer = null;
  let examReviews = new Map();
  let studentSignupEmails = new Map();
  let studentSignupEmailError = false;
  let videoData = null, videoError = '', videoRequest = 0, videoBusy = false;
  let data = {
    email: '', classes: [], courses: [], universities: [], terms: [],
    enrollments: [], profiles: [], sessions: [], materials: [],
    assignments: [], submissions: [], exams: [], attempts: [],
    messages: [], notes: [], bookmarks: [], reminders: []
  };

  const $ = (s, el) => (el || root).querySelector(s);
  const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({
    '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
  }[c]));
  const fa = v => Number(v || 0).toLocaleString('fa-IR');
  const date = v => v ? new Date(v).toLocaleDateString('fa-IR') : '—';
  const dateTime = v => v ? new Date(v).toLocaleString('fa-IR') : '—';
  const isStudent = () => profile && profile.role === 'student';
  const isStaff = () => profile && ['teacher','admin'].includes(profile.role);
  const byId = (list, id) => (list || []).find(x => x.id === id);
  const toast = msg => {
    const node = document.getElementById('toast');
    if (!node) return;
    node.textContent = msg;
    node.hidden = false;
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => { node.hidden = true; }, 3500);
  };
  const run = async q => {
    const r = await q;
    if (r.error) throw r.error;
    return r.data || [];
  };
  const statusTag = (label, type) => '<span class="lms-tag ' + (type || '') + '">' + esc(label) + '</span>';
  const actionBtn = (label, action, id, cls) =>
    '<button type="button" class="' + (cls || '') + '" data-action="' + esc(action) + '"' +
    (id ? ' data-id="' + esc(id) + '"' : '') + '>' + label + '</button>';
  const field = (label, name, type, extra) =>
    '<label>' + label + '<input name="' + name + '" type="' + (type || 'text') + '" ' + (extra || '') + '></label>';
  const textarea = (label, name, extra) =>
    '<label>' + label + '<textarea name="' + name + '" ' + (extra || '') + '></textarea></label>';
  const select = (label, name, options, extra) => {
    const attrs = extra || '';
    const explicit = attrs.match(/value="([^"]*)"/);
    const chosen = explicit ? explicit[1] : (attrs.includes('data-change=') ? selectedClassId : null);
    return '<label>' + label + '<select name="' + name + '" ' + attrs + '>' +
      options.map(o => '<option value="' + esc(o.value) + '"' +
        (chosen !== null && String(chosen) === String(o.value) ? ' selected' : '') + '>' +
        esc(o.label) + '</option>').join('') + '</select></label>';
  };
  const empty = text => '<div class="lms-empty">' + esc(text) + '</div>';
  const card = (title, subtitle, body, actions) =>
    '<article class="lms-card"><div class="lms-card-head"><div><h3>' + esc(title) +
    '</h3>' + (subtitle ? '<p>' + esc(subtitle) + '</p>' : '') +
    '</div>' + (actions || '') + '</div>' + (body || '') + '</article>';
  const formStart = (name, cls) =>
    '<form class="lms-form ' + (cls || '') + '" data-form="' + name + '">';
  const formEnd = label => '<button class="lms-btn primary" type="submit">' + label + '</button></form>';
  const classTitle = c => {
    const course = byId(data.courses, c.course_id);
    const uni = byId(data.universities, c.university_id);
    const term = byId(data.terms, c.term_id);
    return (course ? course.title : 'درس') + ' · کلاس ' + (c.section || '۱');
  };
  const classOptions = () => data.classes.map(c => ({value:c.id,label:classTitle(c)}));
  const normalizeDigits = value => String(value || '').replace(/[۰-۹٠-٩]/g,d =>
    String('۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩'.indexOf(d) % 10));
  function tehranDateTimeLocal(date) {
    const parts = new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Tehran',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(date);
    const values = Object.fromEntries(parts.map(p => [p.type,p.value]));
    return values.year + '-' + values.month + '-' + values.day;
  }
  function defaultResultsReleaseLocal() {
    const now = new Date();
    const parts = tehranDateTimeLocal(now).split('-').map(Number);
    const tomorrow = new Date(Date.UTC(parts[0],parts[1]-1,parts[2]+1));
    const y = tomorrow.getUTCFullYear();
    const m = String(tomorrow.getUTCMonth()+1).padStart(2,'0');
    const d = String(tomorrow.getUTCDate()).padStart(2,'0');
    return y + '-' + m + '-' + d + 'T12:00';
  }
  function tehranLocalToIso(value) {
    const match = String(value || '').match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/);
    if (!match) throw new Error('تاریخ و زمان را به‌درستی وارد کنید.');
    const parts = match.slice(1).map(Number);
    const naive = Date.UTC(parts[0],parts[1]-1,parts[2],parts[3],parts[4]);
    const shown = new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Tehran',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date(naive));
    const wall = Object.fromEntries(shown.map(p => [p.type,Number(p.value)]));
    const offset = Date.UTC(wall.year,wall.month-1,wall.day,wall.hour,wall.minute)-naive;
    return new Date(naive-offset).toISOString();
  }
  const tehranDateTime = value => value
    ? new Intl.DateTimeFormat('fa-IR',{timeZone:'Asia/Tehran',dateStyle:'medium',timeStyle:'short'}).format(new Date(value))
    : '—';
  function parseMcqQuestions(raw) {
    // Normalize bidi controls and common Persian/full-width pipe variants. In RTL text
    // browsers can display ASCII pipes in a confusing order, so accept one or two pipes.
    const normalized = String(raw || '')
      .replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g,'')
      .replace(/[｜∥¦]/g,'|');
    const lines = normalized.split(/\r?\n/).map(x => x.trim()).filter(Boolean);
    if (!lines.length) throw new Error('حداقل یک سؤال چهارگزینه‌ای وارد کنید.');
    const questions = [], answerKey = [];
    lines.forEach((line,index) => {
      const parts = line.split(/\s*\|{1,2}\s*/).map(x => x.trim());
      if (parts.length !== 6 || parts.some(x => !x)) {
        throw new Error('سؤال ' + fa(index+1) + ': ۶ بخش لازم است؛ صورت سؤال، ۴ گزینه و شماره پاسخ درست. بین بخش‌ها | یا || بگذارید.');
      }
      const correct = Number(normalizeDigits(parts[5]));
      if (!Number.isInteger(correct) || correct < 1 || correct > 4) {
        throw new Error('شماره پاسخ درست سؤال ' + fa(index+1) + ' باید بین ۱ تا ۴ باشد.');
      }
      const id = 'q' + (index+1);
      questions.push({id:id,prompt:parts[0],options:parts.slice(1,5)});
      answerKey.push({question_id:id,correct_option:correct-1});
    });
    return {questions,answerKey};
  }
  function orderedExamQuestions(exam, attempt) {
    const questions = exam.questions || [];
    const ids = Array.isArray(attempt && attempt.question_order) ? attempt.question_order.map(String) : [];
    if (!ids.length) return questions;
    const byQuestion = new Map(questions.map(q => [String(q.id),q]));
    const ordered = ids.map(id => byQuestion.get(id)).filter(Boolean);
    return ordered.length === questions.length ? ordered : questions;
  }
  function queueExamDraftSave(form) {
    if (!form || form.dataset.form !== 'submit-exam') return;
    const exam = byId(data.exams,form.elements.exam_id && form.elements.exam_id.value);
    const attempt = exam && data.attempts.find(a => a.exam_id === exam.id && a.student_id === profile.id);
    if (!exam || !attempt || exam.question_type !== 'mcq') return;
    clearTimeout(examDraftSaveHandle);
    examDraftSaveHandle = setTimeout(async () => {
      const formData = new FormData(form), answers = {};
      (exam.questions || []).forEach(q => {
        const value = formData.get('answer_' + q.id);
        if (value !== null) answers[q.id] = String(value);
      });
      try {
        const result = await client.rpc('htech_lms_save_mcq_draft',{
          p_exam_id:exam.id,p_answers:answers
        });
        if (result.error) throw result.error;
      } catch (error) {
        console.error('Exam draft could not be saved:',error);
      }
    },350);
  }
  function syncExamTimer() {
    clearInterval(examTimerHandle);
    examTimerHandle = null;
    const timer = root.querySelector('[data-exam-deadline]');
    if (!timer) return;
    const form = timer.parentElement && timer.parentElement.querySelector('form[data-form="submit-exam"]');
    const deadline = Date.parse(timer.dataset.examDeadline || '');
    if (!form || !Number.isFinite(deadline)) return;
    let submittedForTimeout = false;
    const update = () => {
      const remaining = Math.max(0,deadline-Date.now());
      const seconds = Math.floor(remaining/1000);
      const hh = Math.floor(seconds/3600);
      const mm = Math.floor((seconds%3600)/60);
      const ss = seconds%60;
      const two = n => Number(n).toLocaleString('fa-IR',{minimumIntegerDigits:2,useGrouping:false});
      timer.textContent = hh
        ? 'زمان باقی‌مانده: ' + two(hh) + ':' + two(mm) + ':' + two(ss)
        : 'زمان باقی‌مانده: ' + two(mm) + ':' + two(ss);
      if (remaining <= 0) {
        clearInterval(examTimerHandle);
        examTimerHandle = null;
        if (!submittedForTimeout) {
          submittedForTimeout = true;
          form.dataset.timedOutSubmit = 'true';
          toast('زمان آزمون تمام شد؛ پاسخ‌های ذخیره‌شده ارسال می‌شوند.');
          form.noValidate = true;
          form.requestSubmit();
        }
      }
    };
    update();
    if (Date.now() < deadline) examTimerHandle = setInterval(update,1000);
  }

  function activeExamQuestionIndex(form) {
    const pages = Array.from(form.querySelectorAll('[data-exam-question-index]'));
    const index = pages.findIndex(page => !page.hidden);
    return index < 0 ? 0 : index;
  }
  function updateExamQuestionNavigation(form, index) {
    const pages = Array.from(form.querySelectorAll('[data-exam-question-index]'));
    if (!pages.length) return;
    const current = Math.max(0,Math.min(pages.length-1,Number(index) || 0));
    pages.forEach((page,i) => { page.hidden = i !== current; });
    const label = form.querySelector('[data-exam-page-label]');
    if (label) label.textContent = 'سؤال ' + fa(current+1) + ' از ' + fa(pages.length);
    const prev = form.querySelector('[data-exam-step="-1"]');
    const next = form.querySelector('[data-exam-step="1"]');
    if (prev) prev.disabled = current===0;
    if (next) next.disabled = current===pages.length-1;
  }
  function showExamQuestion(form,index) {
    updateExamQuestionNavigation(form,index);
  }

  const sessionOptions = classId => data.sessions
    .filter(s => !classId || s.class_id === classId)
    .map(s => ({value:s.id,label:'جلسه ' + fa(s.session_number) + ' ـ ' + s.title}));
  const studentName = id => {
    const p = byId(data.profiles, id);
    return p ? (p.full_name || p.student_code || 'دانشجو') : 'دانشجو';
  };
  const nav = () => isStaff() ? [
    ['dashboard','▦','داشبورد'],['classes','▣','مدیریت کلاس‌ها'],['students','♙','دانشجویان'],
    ['sessions','◷','جلسات آموزشی'],['materials','▤','منابع آموزشی'],['videos','▷','مدیریت دوره‌های ویدئویی'],['assignments','✓','مدیریت تکالیف'],
    ['submissions','⇧','بررسی تکالیف ارسالی'],['exams','▧','مدیریت آزمون‌ها'],['exam-review','✓','بررسی پاسخ آزمون‌ها'],
    ['messages','✉','پیام به دانشجو'],['reports','▥','پیشرفت دانشجو']
  ] : [
    ['dashboard','▦','داشبورد'],['classes','▣','کلاس‌های من'],['materials','▤','منابع آموزشی'],['videos','▷','ویدئوهای آموزشی'],
    ['assignments','✓','تکالیف من'],['exams','▧','آزمون‌های من'],['messages','✉','پیام به استاد'],
    ['notes','▤','یادداشت‌ها'],['bookmarks','☆','نشان‌شده‌ها'],['stats','▥','پیشرفت من'],
    ['assistant','✦','دستیار یادگیری'],['profile','♙','پروفایل من']
  ];

  async function fetchStudentSignupEmails(db, profiles) {
    const ids = [...new Set(profiles.filter(p => p.role === 'student' &&
      ['pending','approved'].includes(p.approval_status)).map(p => p.id))];
    const emails = new Map();
    for (let offset = 0; offset < ids.length; offset += 100) {
      const rows = await run(db.rpc('htech_staff_student_signup_emails', {student_ids:ids.slice(offset, offset + 100)}));
      for (const item of rows) emails.set(item.student_id, item.signup_email);
    }
    return emails;
  }
  const signupEmailCell = id => {
    const email = studentSignupEmails.get(id);
    return email ? '<bdi dir="ltr">' + esc(email) + '</bdi>' : '—';
  };

  async function loadData() {
    const jobs = [
      client.from('classes').select('*').order('created_at',{ascending:false}),
      client.from('courses').select('*').order('title'),
      client.from('universities').select('*').order('name'),
      client.from('terms').select('*').order('created_at',{ascending:false}),
      client.from('class_enrollments').select('*').order('enrolled_at',{ascending:false}),
      client.from('sessions').select('*').order('session_number'),
      client.from('materials').select('*').order('created_at',{ascending:false}),
      client.from('assignments').select('*').order('created_at',{ascending:false}),
      client.from('assignment_submissions').select('*').order('submitted_at',{ascending:false}),
      client.from('exams').select('*').order('created_at',{ascending:false}),
      isStaff()
        ? client.from('exam_attempts').select('*').order('submitted_at',{ascending:false})
        : client.rpc('htech_lms_get_my_exam_attempts'),
      client.from('messages').select('*').order('created_at'),
      client.from('student_notes').select('*').order('updated_at',{ascending:false}),
      client.from('student_bookmarks').select('*').order('created_at',{ascending:false}),
      client.from('student_reminders').select('*').order('due_at')
    ];
    const results = await Promise.all(jobs.map(run));
    [
      data.classes,data.courses,data.universities,data.terms,data.enrollments,
      data.sessions,data.materials,data.assignments,data.submissions,data.exams,
      data.attempts,data.messages,data.notes,data.bookmarks,data.reminders
    ] = results;

    examReviews = new Map();
    if (isStudent()) {
      const now = Date.now();
      const readyAttempts = data.attempts.filter(a => {
        const exam = byId(data.exams,a.exam_id);
        return exam && exam.question_type === 'mcq' && a.submitted_at &&
          (!exam.results_release_at || now >= Date.parse(exam.results_release_at));
      });
      const reviews = await Promise.all(readyAttempts.map(async a => {
        const result = await client.rpc('htech_lms_get_mcq_review',{p_exam_id:a.exam_id});
        return {examId:a.exam_id,result};
      }));
      reviews.forEach(({examId,result}) => examReviews.set(examId,
        result.error ? {error:result.error.message} : result.data));
    }

    studentSignupEmails = new Map();
    studentSignupEmailError = false;
    if (isStaff()) {
      data.profiles = await run(
        client.from('profiles')
          .select('id,full_name,phone,student_code,role,approval_status')
          .eq('role','student').order('full_name')
      );
      try {
        studentSignupEmails = await fetchStudentSignupEmails(client, data.profiles);
      } catch {
        studentSignupEmailError = true;
      }
    } else {
      data.profiles = [];
      const enrolledIds = data.enrollments
        .filter(e => e.student_id === profile.id && e.status === 'active')
        .map(e => e.class_id);
      data.classes = data.classes.filter(c => enrolledIds.includes(c.id));
    }
    const auth = await client.auth.getUser();
    data.email = auth.data && auth.data.user ? auth.data.user.email : '';
    if (!selectedClassId || !data.classes.some(c => c.id === selectedClassId)) {
      selectedClassId = data.classes[0] ? data.classes[0].id : '';
    }
  }

  function shell() {
    const title = isStaff() ? 'پنل استاد' : 'پنل دانشجو';
    root.innerHTML =
      '<div class="lms-shell" dir="rtl">' +
        '<aside class="lms-sidebar" id="lms-sidebar">' +
          '<div class="lms-brand"><div class="lms-brand-logo-frame"><img class="lms-brand-logo" src="https://alirezamirzazadeh.ir/wp-content/uploads/2026/08/ChatGPT-Image-Aug-28-2026-02_13_56-AM.png" alt="لوگوی دکتر علیرضا میرزازاده"></div><small class="lms-brand-caption">سامانه آموزشی دکتر علیرضا میرزازاده</small></div>' +
          '<div class="lms-role">' + title + '</div><nav class="lms-nav">' +
          nav().map(n => '<button type="button" data-action="navigate" data-id="' + n[0] + '" class="' +
            (page === n[0] ? 'active' : '') + '"><span>' + n[1] + '</span>' + n[2] + '</button>').join('') +
          '</nav><div class="lms-sidebar-foot"><small>طراحی و توسعه: H Tech</small>' +
          actionBtn('خروج از حساب','logout','','') + '</div></aside>' +
        '<main class="lms-main"><header class="lms-topbar">' +
          '<button type="button" class="lms-menu-btn" data-action="menu">☰</button>' +
          '<div><b>' + esc(profile.full_name || (isStaff() ? 'دکتر علیرضا میرزازاده' : 'دانشجو')) + '</b>' +
          '<small>' + esc(data.email) + '</small></div>' +
          '<div class="lms-top-actions">' + statusTag(isStaff() ? 'مدرس' : 'دانشجو','blue') +
          actionBtn('به‌روزرسانی','refresh','','') + '</div></header>' +
          '<section class="lms-content">' + pageBody() + '</section>' +
          '<footer class="lms-footer">سامانه آموزشی دکتر علیرضا میرزازاده · اطلاعات آموزشی در پایگاه داده مرکزی ذخیره می‌شوند.</footer>' +
        '</main></div>';
    root.onclick = onClick;
    root.onsubmit = onSubmit;
    root.onchange = onChange;
    root.oninput = event => {
      const el = event.target;
      const normalize = value => String(value || '').toLowerCase().replace(/[۰-۹٠-٩]/g,d => '0123456789'[('۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩'.indexOf(d)) % 10]).replace(/ي/g,'ی').replace(/ك/g,'ک').trim();
      const query = normalize(el.value);
      if (el.matches('[data-student-search]')) root.querySelectorAll('[data-student-row]').forEach(row => { row.hidden = !normalize(row.textContent).includes(query); });
      if (el.matches('[data-enrollment-search]')) root.querySelectorAll('select[name="student_ids"] option').forEach(option => { option.hidden = !normalize(option.textContent).includes(query); });
    };
  }

  function stat(label, value, symbol) {
    return '<div class="lms-stat"><span>' + symbol + '</span><small>' + label +
      '</small><strong>' + esc(value) + '</strong></div>';
  }
  function heading(title, subtitle, extra) {
    return '<div class="lms-heading"><div><span class="lms-eyebrow">سامانه آموزشی</span><h1>' +
      title + '</h1><p>' + subtitle + '</p></div>' + (extra || '') + '</div>';
  }
  function dashboard() {
    if (isStaff()) {
      const activeStudents = new Set(data.enrollments.filter(e => e.status === 'active').map(e => e.student_id)).size;
      const pending = data.submissions.filter(s => s.status === 'submitted').length +
        data.attempts.filter(s => s.score == null).length;
      const held = data.sessions.filter(s => s.status === 'held').length;
      return heading('داشبورد استاد','نمای کلی کلاس‌ها، جلسات و فعالیت‌های دانشجویان.') +
        '<div class="lms-stats">' +
          stat('کلاس‌های فعال',fa(data.classes.filter(c => c.status === 'active').length),'▣') +
          stat('دانشجویان فعال',fa(activeStudents),'♙') +
          stat('جلسات برگزارشده',fa(held),'◷') +
          stat('پاسخ‌های در انتظار بررسی',fa(pending),'✓') +
        '</div><div class="lms-grid two">' +
          card('شروع سریع','کارهای اصلی مدرس',
            '<div class="lms-action-list">' +
              actionBtn('ایجاد کلاس جدید','navigate','classes','primary') +
              actionBtn('ثبت جلسه جدید','navigate','sessions','') +
              actionBtn('بارگذاری منبع آموزشی','navigate','materials','') +
              actionBtn('تعریف تکلیف','navigate','assignments','') +
            '</div>') +
          card('نیازمند بررسی','ارسال‌های ثبت‌شده',
            '<p class="lms-big-number">' + fa(pending) + '</p><p>پاسخ دانشجویان برای بررسی و نمره‌دهی.</p>' +
            actionBtn('رفتن به صفحه بررسی','navigate','submissions','primary')) +
        '</div><div class="lms-section">' + heading('کلاس‌های اخیر','برای مدیریت دانشجویان، جلسات و منابع وارد کلاس شوید.') +
          classesCards(data.classes.slice(0,4),true) + '</div>';
    }

    const pendingAssignments = data.assignments.filter(a =>
      !data.submissions.some(s => s.assignment_id === a.id && s.student_id === profile.id));
    const graded = data.submissions.filter(s => s.student_id === profile.id && s.score != null);
    const earned = graded.reduce((n,s) => n + Number(s.score || 0),0) +
      data.attempts.filter(a => a.student_id === profile.id && a.score != null).reduce((n,a) => n + Number(a.score || 0),0);
    const assessed = graded.reduce((n,s) => n + Number(byId(data.assignments,s.assignment_id)?.max_score || 0),0) +
      data.attempts.filter(a => a.student_id === profile.id && a.score != null)
        .reduce((n,a) => n + Number(byId(data.exams,a.exam_id)?.max_score || 0),0);
    const activeClassIds = new Set(data.classes.map(c => c.id));
    const dashboardNotices = data.messages
      .filter(m => m.recipient_id === profile.id && m.sender_id !== profile.id && activeClassIds.has(m.class_id))
      .sort((a,b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
      .slice(0,3);
    const noticeCard = dashboardNotices.length
      ? card('اعلان‌های استاد','پیام‌های مهم کلاس‌های شما',
          '<div class="lms-dashboard-notices">' + dashboardNotices.map(m =>
            '<article class="lms-dashboard-notice"><small>' + dateTime(m.created_at) + '</small><p class="lms-preserve">' + esc(m.body) + '</p></article>'
          ).join('') + '</div>')
      : '';
    return heading('فضای یادگیری شما','کلاس‌ها، منابع و تکالیف در یک محیط منظم و قابل دسترس.') +
      noticeCard +
      '<div class="lms-stats">' +
        stat('کلاس‌های فعال',fa(data.classes.length),'▣') +
        stat('منابع آزادشده',fa(data.materials.length),'▤') +
        stat('تکالیف باقی‌مانده',fa(pendingAssignments.length),'✓') +
        stat('امتیاز کسب‌شده',fa(earned),'★') +
      '</div><div class="lms-grid two">' +
        card('ادامه یادگیری','کلاس‌های شما',
          classesCards(data.classes.slice(0,3),false)) +
        card('وضعیت ارزیابی','فقط امتیازهای کسب‌شده نمایش داده می‌شوند.',
          '<p class="lms-big-number">' + fa(earned) + '</p><p>از ' + fa(assessed) +
          ' امتیازِ مواردی که بررسی و نمره‌دهی شده‌اند.</p><p class="lms-muted">برای تکلیف ارسال‌نشده یا پاسخ اشتباه، کسر امتیاز خودکار اعمال نمی‌شود.</p>') +
      '</div><div class="lms-section">' + heading('تکالیف نیازمند اقدام','تکالیف منتشرشده‌ای که هنوز پاسخی برای آن‌ها ثبت نکرده‌اید.') +
        assignmentCards(pendingAssignments.slice(0,4),false) + '</div>';
  }

  function classesCards(list, teacher) {
    if (!list.length) return empty('هنوز کلاسی برای نمایش ثبت نشده است.');
    return '<div class="lms-grid two">' + list.map(c => {
      const course = byId(data.courses,c.course_id);
      const uni = byId(data.universities,c.university_id);
      const term = byId(data.terms,c.term_id);
      const count = data.enrollments.filter(e => e.class_id === c.id && e.status === 'active').length;
      return '<article class="lms-card lms-class-card"><div class="lms-card-head"><div>' +
        statusTag(c.status === 'active' ? 'فعال' : c.status,'green') +
        '<h3>' + esc(course ? course.title : 'درس') + '</h3>' +
        '<p>' + esc(uni ? uni.name : '') + ' · ' + esc(term ? term.name : '') + '</p></div>' +
        '<span class="lms-class-symbol">▣</span></div><div class="lms-meta">' +
        '<span>کلاس ' + esc(c.section || '۱') + '</span>' +
        (teacher ? '<span>' + fa(count) + ' دانشجو</span>' : '') +
        '</div><div class="lms-card-actions">' +
        actionBtn(teacher ? 'مدیریت کلاس' : 'ورود به کلاس','open-class',c.id,'primary') +
        (teacher ? actionBtn('دانشجویان','class-students',c.id,'') : '') +
        '</div></article>';
    }).join('') + '</div>';
  }

  function classForm() {
    return card('ایجاد کلاس جدید','اطلاعات درس و نیمسال را وارد کنید؛ در صورت نبودن درس، دانشگاه یا نیمسال، ساخته می‌شوند.',
      formStart('create-class','lms-grid two') +
      field('نام درس','course_title','text','required placeholder="مثلاً اصول حسابداری ۱"') +
      field('کد درس','course_code','text','placeholder="مثلاً ACC101"') +
      field('دانشگاه / مؤسسه','university_name','text','placeholder="مثلاً دانشگاه تهران ـ پردیس کیش"') +
      field('نیمسال تحصیلی','term_name','text','required placeholder="مثلاً نیمسال اول ۱۴۰۵–۱۴۰۶"') +
      field('شماره کلاس / گروه','section','text','required value="۱"') +
      field('ظرفیت','capacity','number','required min="1" max="500" value="30"') +
      '<div class="lms-form-actions">' + formEnd('ایجاد کلاس') + '</div></form>');
  }

  function classesPage() {
    return heading('کلاس‌ها','ایجاد و مدیریت کلاس‌های آموزشی.') +
      (isStaff() ? classForm() : '') + classesCards(data.classes,isStaff());
  }

  function studentsPage() {
    const classId = selectedClassId || (data.classes[0] && data.classes[0].id) || '';
    const c = byId(data.classes,classId);
    const enrollments = data.enrollments.filter(e => e.class_id === classId);
    const rows = enrollments.map(e => {
      const p = byId(data.profiles,e.student_id);
      return '<tr><td>' + esc(p ? p.full_name : 'دانشجو') + '</td><td>' +
        esc(p ? p.student_code : '—') + '</td><td>' + signupEmailCell(e.student_id) + '</td><td>' + esc(p ? p.phone : '—') +
        '</td><td>' + statusTag(e.status,e.status === 'active' ? 'green' : 'amber') +
        '</td><td>' + actionBtn('تعلیق / فعال‌سازی','toggle-enrollment',e.id,'') + '</td></tr>';
    }).join('');
    const directory = data.profiles.filter(p => p.role === 'student');
    const eligible = directory.filter(p => p.approval_status === 'approved' && !enrollments.some(e => e.student_id === p.id));
    const directoryRows = directory.map(p => {
      const memberships = data.enrollments.filter(e => e.student_id === p.id).map(e => {
        const cls = byId(data.classes,e.class_id);
        return cls ? classTitle(cls) + (e.status === 'active' ? '' : ' (تعلیق)') : '';
      }).filter(Boolean);
      const status = {approved:'تأیید شده',pending:'در انتظار تأیید',rejected:'رد شده'}[p.approval_status] || p.approval_status;
      return '<tr data-student-row><td>' + esc(p.full_name) + '</td><td>' + esc(p.student_code || '—') +
        '</td><td>' + signupEmailCell(p.id) + '</td><td>' + statusTag(status,p.approval_status === 'approved' ? 'green' : 'amber') +
        '</td><td>' + esc(memberships.join('، ') || 'بدون کلاس') + '</td></tr>';
    }).join('');
    return heading('مدیریت دانشجویان','مشاهده تمام دانشجویان ثبت‌نام‌شده و تخصیص کلاس بدون نیاز به حفظ کد دانشجویی.') +
      (studentSignupEmailError ? empty('بارگذاری ایمیل‌های ثبت‌نام ناموفق بود. صفحه را دوباره بارگذاری کنید.') : '') +
      card('همه دانشجویان ثبت‌نام‌شده',fa(directory.length) + ' دانشجو · شامل حساب‌های تأیید شده و در انتظار تأیید',
        '<label>جست‌وجوی نام، کد دانشجویی یا ایمیل<input type="search" data-student-search placeholder="نام، کد دانشجویی یا ایمیل"></label>' +
        '<div class="lms-table-wrap"><table><thead><tr><th>نام</th><th>کد دانشجویی</th><th>ایمیل ثبت‌نام</th><th>وضعیت حساب</th><th>کلاس‌ها</th></tr></thead><tbody>' +
        directoryRows + '</tbody></table></div>' + (!directoryRows ? empty('دانشجویی ثبت نشده است.') : '')) +
      (data.classes.length ? select('انتخاب کلاس','class_id',classOptions(),'data-change="class" value="' + esc(classId) + '"') : '') +
      (c ? card('افزودن دانشجو به ' + classTitle(c),'فقط دانشجویان تأیید شده که هنوز عضو این کلاس نیستند.',
        eligible.length ? formStart('enroll-student') +
        '<label>جست‌وجوی دانشجو<input type="search" data-enrollment-search placeholder="نام یا کد دانشجویی"></label>' +
        '<label>انتخاب دانشجویان (امکان انتخاب چند نفر)<select name="student_ids" multiple required size="6">' +
        eligible.map(p => '<option value="' + esc(p.id) + '">' + esc(p.full_name + ' · ' + (p.student_code || '—')) + '</option>').join('') +
        '</select></label>' + formEnd('افزودن به کلاس') : empty('دانشجوی تأییدشده دیگری برای افزودن وجود ندارد.')) : empty('ابتدا یک کلاس ایجاد کنید.')) +
      card('دانشجویان کلاس انتخاب‌شده','مدیریت وضعیت عضویت در کلاس.',
        '<div class="lms-table-wrap"><table><thead><tr><th>نام</th><th>کد دانشجویی</th><th>ایمیل ثبت‌نام</th><th>تلفن</th><th>وضعیت</th><th>عملیات</th></tr></thead><tbody>' +
        rows + '</tbody></table></div>' + (!rows ? empty('هنوز دانشجویی به این کلاس اضافه نشده است.') : ''));
  }

  function sessionsPage() {
    const options = classOptions();
    const list = data.sessions.filter(s => !selectedClassId || s.class_id === selectedClassId);
    const rows = list.map(s => {
      const c = byId(data.classes,s.class_id);
      return '<tr><td>' + fa(s.session_number) + '</td><td>' + esc(s.title) +
        '</td><td>' + date(s.session_date) + '</td><td>' +
        statusTag(s.status === 'held' ? 'برگزار شده' : s.status === 'cancelled' ? 'لغو شده' : 'برنامه‌ریزی‌شده',
          s.status === 'held' ? 'green' : 'amber') + '</td><td>' +
        (s.status !== 'held' ? actionBtn('ثبت برگزاری','mark-held',s.id,'primary') : '—') + '</td></tr>';
    }).join('');
    return heading('جلسات آموزشی','هر جلسه را ثبت کنید و پس از برگزاری، دسترسی منابع همان جلسه را آزاد کنید.') +
      (options.length ? select('فیلتر کلاس','class_filter',[{value:'',label:'همه کلاس‌ها'}].concat(options),'data-change="session-class"') : '') +
      card('ثبت جلسه جدید','شماره جلسه در هر کلاس باید یکتا باشد.',
        formStart('create-session','lms-grid two') +
        select('کلاس','class_id',options,'required') +
        field('شماره جلسه','session_number','number','required min="1"') +
        field('عنوان جلسه','title','text','required') +
        field('تاریخ برگزاری','session_date','date','') +
        textarea('توضیحات','description','') +
        '<div class="lms-form-actions">' + formEnd('ثبت جلسه') + '</div></form>') +
      card('فهرست جلسات','وضعیت «برگزار شده» شرط آزادسازی منابع جلسه برای دانشجو است.',
        '<div class="lms-table-wrap"><table><thead><tr><th>جلسه</th><th>عنوان</th><th>تاریخ</th><th>وضعیت</th><th>عملیات</th></tr></thead><tbody>' +
        (rows || '<tr><td colspan="5">جلسه‌ای ثبت نشده است.</td></tr>') +
        '</tbody></table></div>');
  }

  function materialsPage() {
    if (isStaff()) {
      const options = classOptions();
      const sessionOpts = materialSessionOptions(options[0]?.value || '');
      const list = data.materials;
      return heading('بانک منابع آموزشی','منبع هر جلسه را ثبت کنید؛ فهرست پایین به ترتیب کلاس و جلسه مرتب شده است.') +
        card('افزودن منبع آموزشی','ابتدا کلاس و جلسه را مشخص کنید؛ برای منابع عمومی، گزینهٔ مستقل را انتخاب کنید. فایل‌ها با لینک خصوصی موقت ارائه می‌شوند.',
          formStart('create-material','lms-grid two') +
          select('کلاس','class_id',options,'required data-material-class') +
          select('جلسه مرتبط','session_id',sessionOpts,'required data-material-session') +
          field('عنوان منبع','title','text','required') +
          select('نوع منبع','material_type',[
            {value:'text',label:'متن آموزشی'},
            {value:'file',label:'فایل PDF / Word / Excel'},
            {value:'link',label:'لینک خارجی'},
            {value:'video',label:'ویدئوی آموزشی / SpotPlayer'}
          ]) +
          textarea('متن آموزشی','content','') +
          field('آدرس لینک یا SpotPlayer','external_url','url','placeholder="https://"') +
          '<label>انتخاب فایل (حداکثر ۵۰ مگابایت)<input type="file" name="file" accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.jpg,.jpeg,.png,.txt,.mp4"></label>' +
          '<label class="lms-check"><input type="checkbox" name="is_published" checked> انتشار برای دانشجو (در صورت اتصال به جلسه، پس از ثبت برگزاری آزاد می‌شود)</label>' +
          '<div class="lms-form-actions">' + formEnd('ذخیره منبع') + '</div></form>') +
        groupedMaterialLibrary(data.classes,list,true);
    }
    return studentMaterialsPage();
  }

  function materialPanel(key,kind,title,subtitle,count,body){
    const icon = kind==='course'
      ? '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5.5C9 3.5 5.5 3.5 3 5v14c3-1.5 6-1.5 9 .5 3-2 6-2 9-.5V5c-2.5-1.5-6-1.5-9 .5zM12 5.5v14"/></svg>'
      : '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6M9 12h6M9 16h4"/></svg>';
    return '<details class="material-panel material-'+kind+'" data-material-panel="'+esc(key)+'"'+(openMaterialPanels.has(key)?' open':'')+'>'+
      '<summary><span class="material-panel-icon">'+icon+'</span><span class="material-panel-title"><strong>'+esc(title)+'</strong><small>'+esc(subtitle)+'</small></span>'+
      '<span class="material-count">'+fa(count)+' منبع</span><span class="material-chevron" aria-hidden="true"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg></span></summary>'+
      '<div class="material-panel-body">'+body+'</div></details>';
  }

  // Every class has a visible heading; each session is its own initially closed disclosure.
  function materialSessionOptions(classId) {
    return [{value:'',label:'انتخاب جلسه یا منبع عمومی…'},
      {value:'__general__',label:'منبع عمومی درس (بدون جلسه)'}].concat(
      classId ? data.sessions.filter(s=>s.class_id===classId).slice()
        .sort((a,b)=>Number(a.session_number)-Number(b.session_number))
        .map(s=>({value:s.id,label:'جلسه '+fa(s.session_number)+' ـ '+s.title})) : []);
  }

  function groupedMaterialLibrary(classes,materials,teacher) {
    const ordered=classes.slice().sort((a,b)=> {
      if (selectedClassId && a.id!==b.id) {
        if (a.id===selectedClassId) return -1;
        if (b.id===selectedClassId) return 1;
      }
      return classTitle(a).localeCompare(classTitle(b),'fa');
    });
    const blocks=ordered.map(c=>{
      const sessions=data.sessions.filter(s=>s.class_id===c.id&&(teacher||s.status==='held'))
        .slice().sort((a,b)=>Number(a.session_number)-Number(b.session_number));
      const ids=new Set(sessions.map(s=>s.id));
      const list=materials.filter(m=>m.class_id===c.id&&(teacher||(m.is_published===true&&(!m.session_id||ids.has(m.session_id)))));
      const general=list.filter(m=>!m.session_id);
      const panels=sessions.map(s=>{
        const linked=list.filter(m=>m.session_id===s.id);
        const status=s.status==='held'?'برگزار شده':s.status==='cancelled'?'لغو شده':'برنامه‌ریزی‌شده';
        const subtitle=status+(s.session_date?' · '+date(s.session_date):'');
        return materialPanel('session:'+s.id,'session','جلسه '+fa(s.session_number)+(s.title?' — '+s.title:''),subtitle,linked.length,
          linked.length?materialsCards(linked,teacher):empty(teacher?'هنوز منبعی برای این جلسه ثبت نشده است.':'هنوز منبعی برای این جلسه منتشر نشده است.'));
      }).join('');
      const generalPanel=general.length?materialPanel('general:'+c.id,'session','منابع عمومی درس','منابع بدون جلسه مشخص',general.length,materialsCards(general,teacher)):'';
      // Do not guess links for old unassigned or inconsistent records. Staff can still see them.
      const unmatched=teacher?list.filter(m=>m.session_id&&!ids.has(m.session_id)):[];
      const unmatchedPanel=unmatched.length?materialPanel('unmatched:'+c.id,'session','منابع نیازمند بررسی','جلسهٔ مرتبط در فهرست این کلاس نیست.',unmatched.length,materialsCards(unmatched,true)):'';
      return '<section class="material-class-group" data-material-class-group="'+esc(c.id)+'">'+
        '<header class="material-class-header"><div><h3>'+esc(classTitle(c))+'</h3><p>'+
        fa(sessions.length)+' جلسه · '+fa(list.length)+' منبع آموزشی</p></div></header>'+
        '<div class="material-session-stack">'+(panels+generalPanel+unmatchedPanel||empty(teacher?'هنوز جلسه یا منبعی ثبت نشده است.':'هنوز منبعی برای شما آزاد نشده است.'))+'</div></section>';
    });
    // Preserve staff visibility for an inconsistent/deleted-class record rather than lose it.
    if(teacher){
      const ids=new Set(ordered.map(c=>c.id));
      const unmatched=materials.filter(m=>!ids.has(m.class_id));
      if(unmatched.length)blocks.push(materialPanel('unmatched:class','session','منابع نیازمند بررسی','کلاس مرتبط در فهرست موجود نیست.',unmatched.length,materialsCards(unmatched,true)));
    }
    return '<div class="material-library material-library-sessions">'+(blocks.join('')||empty(teacher?'هنوز منبعی ثبت نشده است.':'هنوز در کلاس فعالی عضو نیستید.'))+'</div>';
  }

  function studentMaterialsPage(){
    const activeIds=new Set(data.enrollments.filter(e=>e.student_id===profile.id&&e.status==='active').map(e=>e.class_id));
    const classes=data.classes.filter(c=>activeIds.has(c.id));
    const intro=heading('منابع آموزشی','برای مشاهدهٔ منابع هر جلسه، روی همان جلسه بزنید.');
    return intro+groupedMaterialLibrary(classes,data.materials,false);
  }

  function materialsCards(list, teacher) {
    if (!list.length) return empty(teacher ? 'هنوز منبعی ثبت نشده است.' : 'هنوز منبعی برای شما آزاد نشده است.');
    return '<div class="lms-grid two">' + list.map(m => {
      const s = byId(data.sessions,m.session_id);
      const type = {text:'متن',file:'فایل',link:'لینک',video:'ویدئو'}[m.material_type] || 'منبع';
      const content = m.material_type === 'text' ? '<div class="lms-material-text">' + esc(m.content || '') + '</div>' :
        (m.external_url ? '<p class="lms-muted">' + esc(m.external_url) + '</p>' : '');
      return card(m.title, type + (s ? ' · جلسه ' + fa(s.session_number) : ' · منبع عمومی'),
        content + '<div class="lms-card-actions">' +
        (m.material_type === 'text' ? '' : actionBtn(m.material_type === 'file' ? 'دریافت فایل' : 'باز کردن منبع','open-material',m.id,'primary')) +
        (teacher ?
          statusTag(m.is_published ? 'منتشر شده' : 'پیش‌نویس',m.is_published ? 'green' : 'amber') +
          actionBtn(m.is_published ? 'لغو انتشار' : 'انتشار','toggle-material',m.id,'primary') :
          actionBtn(data.bookmarks.some(b => b.material_id === m.id) ? 'حذف نشان' : 'نشان‌کردن','bookmark',m.id,'')) +
        '</div>');
    }).join('') + '</div>';
  }

  function assignmentCards(list, teacher) {
    if (!list.length) return empty(teacher ? 'هنوز تکلیفی تعریف نشده است.' : 'تکلیف منتشرشده‌ای برای شما وجود ندارد.');
    return '<div class="lms-grid two">' + list.map(a => {
      const c = byId(data.classes,a.class_id);
      const submission = data.submissions.find(s => s.assignment_id === a.id && s.student_id === profile.id);
      const body = '<p class="lms-preserve">' + esc(a.description) + '</p><div class="lms-meta">' +
        '<span>مهلت: ' + dateTime(a.due_at) + '</span><span>حداکثر: ' + fa(a.max_score) + ' امتیاز</span></div>' +
        (teacher ? '<div class="lms-card-actions">' +
          statusTag(a.is_published ? 'منتشر شده' : 'پیش‌نویس',a.is_published ? 'green' : 'amber') +
          actionBtn(a.is_published ? 'لغو انتشار' : 'انتشار','toggle-assignment',a.id,'primary') +
          '</div>' :
          '<div class="lms-submission-state">' +
          (submission ? statusTag(submission.score == null ? 'ارسال شده / در انتظار بررسی' : 'نمره ثبت شده',submission.score == null ? 'amber' : 'green') : statusTag('ارسال نشده','amber')) +
          (submission && submission.score != null ? '<p>نمره: ' + fa(submission.score) + ' از ' + fa(a.max_score) + '</p><p>' + esc(submission.feedback || '') + '</p>' : '') +
          '</div>' +
          (submission && submission.score != null ? '' :
            formStart('submit-assignment','lms-inline-form') +
            '<input type="hidden" name="assignment_id" value="' + esc(a.id) + '">' +
            textarea('پاسخ تشریحی','answer_text','required') +
            '<label>فایل پاسخ (اختیاری، حداکثر ۵۰ مگابایت)<input type="file" name="file" accept=".pdf,.doc,.docx,.xls,.xlsx,.jpg,.jpeg,.png,.zip"></label>' +
            formEnd(submission ? 'به‌روزرسانی پاسخ' : 'ارسال پاسخ')) ) +
          '</div>';
      return card(a.title, (c ? classTitle(c) + ' · ' : '') + 'مهلت ' + date(a.due_at), body);
    }).join('') + '</div>';
  }

  function assignmentsPage() {
    if (isStaff()) {
      return heading('تکالیف و تمرین‌ها','تکلیف را به کلاس متصل کنید، مهلت و امتیاز تعیین کنید و سپس منتشر کنید.') +
        card('تعریف تکلیف جدید','ارسال دیرهنگام به‌تنهایی باعث کسر امتیاز خودکار نمی‌شود.',
          formStart('create-assignment','lms-grid two') +
          select('کلاس','class_id',classOptions(),'required') +
          select('جلسه مرتبط','session_id',[{value:'',label:'بدون اتصال به جلسه'}].concat(sessionOptions())) +
          field('عنوان تکلیف','title','text','required') +
          field('مهلت تحویل','due_at','datetime-local','') +
          field('حداکثر امتیاز','max_score','number','required min="0" step="0.25" value="10"') +
          textarea('شرح و دستورالعمل','description','required') +
          '<label class="lms-check"><input type="checkbox" name="is_published"> انتشار فوری</label>' +
          '<div class="lms-form-actions">' + formEnd('ثبت تکلیف') + '</div></form>') +
        assignmentCards(data.assignments,true);
    }
    return heading('تکالیف من','پاسخ خود را ثبت کنید. استاد پس از بررسی، نمره و بازخورد را در همین صفحه نمایش می‌دهد.') +
      assignmentCards(data.assignments.filter(a => a.is_published),false);
  }

  function submissionsPage() {
    const rows = data.submissions.map(s => {
      const a = byId(data.assignments,s.assignment_id);
      const c = a ? byId(data.classes,a.class_id) : null;
      return '<article class="lms-card"><div class="lms-card-head"><div><h3>' +
        esc(a ? a.title : 'تکلیف') + '</h3><p>' + esc(studentName(s.student_id)) +
        ' · ' + dateTime(s.submitted_at) + '</p></div>' +
        statusTag(s.score == null ? 'در انتظار بررسی' : 'نمره‌گذاری شده',s.score == null ? 'amber' : 'green') +
        '</div><div class="lms-material-text">' + esc(s.answer_text || 'پاسخ متنی ندارد؛ فایل پیوست را بررسی کنید.') + '</div>' +
        (s.storage_path ? actionBtn('دریافت فایل پاسخ','open-submission',s.id,'') : '') +
        formStart('grade-submission','lms-grid two') +
        '<input type="hidden" name="submission_id" value="' + esc(s.id) + '">' +
        field('نمره از ' + fa(a ? a.max_score : 0),'score','number','required min="0" max="' + esc(a ? a.max_score : 0) + '" step="0.25" value="' + esc(s.score == null ? '' : s.score) + '"') +
        textarea('بازخورد استاد','feedback','') +
        '<div class="lms-form-actions">' + formEnd('ثبت ارزیابی') + '</div></form></article>';
    }).join('');
    return heading('ارسال‌ها و نمره‌دهی','پاسخ‌های دانشجویان را بررسی کنید و نمره/بازخورد ثبت کنید.') +
      (rows ? '<div class="lms-stack">' + rows + '</div>' : empty('هنوز پاسخی برای بررسی ارسال نشده است.'));
  }

  // Exam review is read-only. Staff details are fetched on expansion, rather than loading every student's answers.
  function mcqReviewHtml(exam, review, staff = false) {
    if (!review || !Array.isArray(review.items) || !review.items.length) {
      return '<div class="lms-note">جزئیات پاسخ‌ها فعلاً دریافت نشد. صفحه را دوباره بارگذاری کنید.</div>';
    }
    const items = review.items;
    const correctCount = items.filter(item => item.is_correct === true).length;
    const missingCount = items.filter(item => item.selected_option == null).length;
    const wrongCount = items.length - correctCount - missingCount;
    return '<div class="lms-result-counts">' +
      statusTag(fa(correctCount) + ' پاسخ درست','green') +
      statusTag(fa(wrongCount) + ' پاسخ نادرست','red') +
      statusTag(fa(missingCount) + ' بدون پاسخ','amber') + '</div>' +
      '<div class="lms-exam-review-list">' + items.map((item,index) => {
        const q = (exam.questions || []).find(question => String(question.id) === String(item.question_id));
        const options = Array.isArray(item.options) ? item.options : (q && Array.isArray(q.options) ? q.options : []);
        const selected = item.selected_option == null ? null : Number(item.selected_option);
        const correct = item.correct_option == null ? null : Number(item.correct_option);
        const missing = selected == null;
        const right = item.is_correct === true;
        const status = missing ? 'بدون پاسخ' : (right ? 'پاسخ درست' : 'پاسخ نادرست');
        return '<article class="lms-exam-review-item ' + (missing ? 'is-missing' : (right ? 'is-correct' : 'is-wrong')) + '">' +
          '<h4>سؤال ' + fa(index+1) + ': ' + esc(item.prompt || (q && q.prompt) || '') + '</h4>' +
          statusTag(status,missing ? 'amber' : (right ? 'green' : 'red')) +
          '<p>' + (staff ? 'پاسخ دانشجو: ' : 'پاسخ شما: ') + (missing ? 'بدون پاسخ' : esc(options[selected] ?? '—')) + '</p>' +
          (!right ? '<p>پاسخ صحیح: ' + esc(correct == null ? '—' : (options[correct] ?? '—')) + '</p>' : '') +
        '</article>';
      }).join('') + '</div>';
  }

  async function loadStaffExamReview(panel) {
    if (!panel.open || !isStaff() || panel.dataset.reviewState === 'loading' || panel.dataset.reviewState === 'done') return;
    const host = panel.querySelector('[data-staff-review-content]');
    const attempt = byId(data.attempts,panel.dataset.staffAttempt);
    const exam = attempt && byId(data.exams,attempt.exam_id);
    if (!host || !attempt || !attempt.submitted_at || !exam) return;
    panel.dataset.reviewState = 'loading';
    host.textContent = 'در حال دریافت جزئیات پاسخ‌ها…';
    try {
      const review = await run(client.rpc('htech_lms_staff_mcq_review',{p_attempt_id:attempt.id}));
      if (!panel.isConnected) return;
      if (!review || !Array.isArray(review.items) || !review.items.length) throw new Error('Review unavailable');
      host.innerHTML = mcqReviewHtml(exam,review,true);
      panel.dataset.reviewState = 'done';
    } catch (error) {
      if (!panel.isConnected) return;
      panel.dataset.reviewState = 'error';
      host.textContent = 'جزئیات دریافت نشد. این بخش را ببندید و دوباره باز کنید.';
    }
  }

  function examAttemptsCards(exam) {
    const attempts = data.attempts.filter(a => a.exam_id === exam.id);
    const submitted = attempts.filter(a => a.submitted_at);
    const pending = attempts.filter(a => !a.submitted_at);
    if (!attempts.length) return empty('هنوز پاسخی برای این آزمون ارسال نشده است.');
    const summary = '<div class="lms-result-counts">' + statusTag(fa(submitted.length) + ' ثبت نهایی','green') +
      (pending.length ? statusTag(fa(pending.length) + ' بدون ثبت نهایی','amber') : '') + '</div>';
    const rows = submitted.map(a => {
      const answers = a.answers || {};
      const isMcq = exam.question_type === 'mcq';
      const ordered = isMcq ? orderedExamQuestions(exam,a) : (exam.questions || []);
      const answered = ordered.filter(q => answers[q.id] != null && answers[q.id] !== '').length;
      const answerHtml = isMcq
        ? '<div data-staff-review-content class="lms-review-content" aria-live="polite">در حال دریافت جزئیات پاسخ‌ها…</div>'
        : ordered.map((q,i) => '<div class="lms-answer-block"><b>سؤال ' + fa(i+1) + ': ' + esc(q.prompt) +
          '</b><p class="lms-preserve">' + esc(answers[q.id] || 'پاسخی ثبت نشده است.') + '</p></div>').join('');
      const grading = isMcq
        ? (a.feedback ? '<p class="lms-note">' + esc(a.feedback) + '</p>' : '')
        : formStart('grade-exam','lms-grid two') +
          '<input type="hidden" name="attempt_id" value="' + esc(a.id) + '">' +
          field('نمره از ' + fa(exam.max_score),'score','number',
            'required min="0" max="' + esc(exam.max_score) + '" step="0.25" value="' + esc(a.score == null ? '' : a.score) + '"') +
          textarea('بازخورد استاد','feedback','') +
          '<div class="lms-form-actions">' + formEnd('ثبت ارزیابی آزمون') + '</div></form>';
      const score = a.score == null ? statusTag('در انتظار ارزیابی','amber') :
        statusTag(fa(a.score) + ' از ' + fa(exam.max_score),'green');
      return '<details class="lms-student-result"' + (isMcq ? ' data-staff-attempt="' + esc(a.id) + '"' : '') + '>' +
        '<summary><span class="lms-student-result-name"><strong>' + esc(studentName(a.student_id)) + '</strong><small>' +
        esc(tehranDateTime(a.submitted_at)) + ' · ' + fa(answered) + ' از ' + fa(ordered.length) + ' پاسخ</small></span>' +
        score + '<span class="lms-result-chevron" aria-hidden="true">⌄</span></summary>' +
        '<div class="lms-student-result-body">' + answerHtml + grading + '</div></details>';
    }).join('');
    const pendingHtml = pending.length ? '<details class="lms-student-result lms-pending-results"><summary><strong>تلاش‌های بدون ثبت نهایی</strong>' +
      statusTag(fa(pending.length),'amber') + '<span class="lms-result-chevron" aria-hidden="true">⌄</span></summary><div class="lms-student-result-body">' +
      pending.map(a => '<p>' + esc(studentName(a.student_id)) + ' · ' + fa(Object.keys(a.answers || {}).length) + ' پاسخ ذخیره‌شده</p>').join('') + '</div></details>' : '';
    return summary + '<div class="lms-result-stack">' + rows + pendingHtml + '</div>';
  }

  function examReviewPage() {
    const exams = data.exams.filter(e => data.attempts.some(a => a.exam_id === e.id));
    return heading('بررسی پاسخ آزمون‌ها','مشاهده پاسخ‌های دانشجویان و ثبت نمره و بازخورد.') +
      (exams.length ? '<div class="lms-stack">' + exams.map(e => card(e.title,classTitle(byId(data.classes,e.class_id) || {}),examAttemptsCards(e))).join('') + '</div>' : empty('هنوز پاسخی برای بررسی ارسال نشده است.'));
  }

  function examsPage() {
    if (isStaff()) {
      const list = data.exams.map(e => {
        const isMcq = e.question_type === 'mcq';
        return card(e.title, classTitle(byId(data.classes,e.class_id) || {}) +
          ' · شروع: ' + tehranDateTime(e.opens_at) + ' · پایان قطعی: ' + tehranDateTime(e.closes_at) + ' (به وقت تهران)',
          '<p>' + esc(e.description || '') + '</p><p>تعداد سؤال: ' + fa((e.questions || []).length) +
          ' · حداکثر نمره: ' + fa(e.max_score) +
          (isMcq ? ' · چهارگزینه‌ای · زمان: ' + fa(e.duration_minutes || 90) + ' دقیقه' : '') +
          '</p><div class="lms-card-actions">' +
          statusTag(e.is_published ? 'منتشر شده' : 'پیش‌نویس',e.is_published ? 'green' : 'amber') +
          actionBtn(e.is_published ? 'لغو انتشار' : 'انتشار','toggle-exam',e.id,'primary') +
          '</div><div class="lms-section"><h3>پاسخ‌های دانشجویان</h3>' +
          examAttemptsCards(e) + '</div>');
      }).join('');
      return heading('آزمون‌ها','آزمون چهارگزینه‌ای با زمان محدود؛ پاسخ‌نامه دانشجو فقط پس از زمان انتشار نتایج نمایش داده می‌شود.') +
        card('ایجاد آزمون چهارگزینه‌ای',
          'هر خط یک سؤال: صورت سؤال || گزینه ۱ || گزینه ۲ || گزینه ۳ || گزینه ۴ || شماره پاسخ درست',
          formStart('create-exam','lms-grid two') +
          select('کلاس','class_id',classOptions(),'required') +
          field('عنوان آزمون','title','text','required') +
          field('شروع آزمون (به وقت تهران)','opens_at','datetime-local','required') +
          field('پایان قطعی آزمون (به وقت تهران)','closes_at','datetime-local','required') +
          field('مدت آزمون (دقیقه)','duration_minutes','number','required min="1" max="480" value="90"') +
          field('حداکثر نمره','max_score','number','required min="0.25" step="0.25" value="20"') +
          field('زمان نمایش نمره و پاسخ‌نامه (به وقت تهران)','results_release_at','datetime-local','required value="' + esc(defaultResultsReleaseLocal()) + '"') +
          textarea('توضیح آزمون','description','') +
          textarea('سؤال‌ها و گزینه‌ها','questions','required rows="12" placeholder="صورت سؤال || گزینه ۱ || گزینه ۲ || گزینه ۳ || گزینه ۴ || شماره پاسخ درست (۱ تا ۴)"') +
          '<p class="lms-note">تا «پایان قطعی آزمون» پاسخ‌ها باید نهایی شوند. زمان‌سنج هر دانشجو زودتر از پایان قطعی یا پایان مدت اختصاصی او تمام شود، همان لحظه پاسخ‌های ذخیره‌شده را ثبت می‌کند. نمونه سؤال: «درآمد چه زمانی شناسایی می‌شود؟ || هنگام دریافت وجه || هنگام تحقق شرایط شناخت || پایان سال || هنگام صدور چک || ۲»</p>' +
          '<label class="lms-check"><input type="checkbox" name="is_published"> انتشار فوری</label>' +
          '<div class="lms-form-actions">' + formEnd('ثبت آزمون') + '</div></form>') +
        (list ? '<div class="lms-stack">' + list + '</div>' : empty('آزمونی ثبت نشده است.'));
    }
    const now = Date.now();
    const list = data.exams.filter(e => {
      if (!e.is_published) return false;
      const hasAttempt = data.attempts.some(a => a.exam_id === e.id && a.student_id === profile.id);
      const beforeOpen = e.opens_at && now < new Date(e.opens_at).getTime();
      const afterClose = e.closes_at && now > new Date(e.closes_at).getTime();
      return hasAttempt || (!beforeOpen && !afterClose);
    }).map(e => {
      const attempt = data.attempts.find(a => a.exam_id === e.id && a.student_id === profile.id);
      const qs = e.questions || [];
      const isMcq = e.question_type === 'mcq' && qs.every(q => Array.isArray(q.options) && q.options.length === 4);
      const answers = attempt && attempt.answers ? attempt.answers : {};
      const isOpen = (!e.opens_at || now >= new Date(e.opens_at).getTime()) &&
        (!e.closes_at || now < new Date(e.closes_at).getTime());
      let body = '';
      if (isMcq) {
        if (attempt && attempt.submitted_at) {
          const releaseAt = e.results_release_at ? Date.parse(e.results_release_at) : 0;
          if (releaseAt > now) {
            body = '<div class="lms-note lms-exam-result-wait" data-result-release="' + releaseAt + '">پاسخ شما ثبت شده است. نمره و بررسی درست/غلط پاسخ‌ها از ' + esc(tehranDateTime(e.results_release_at)) + ' به وقت تهران نمایش داده می‌شود.</div>';
          } else {
            const review = examReviews.get(e.id);
            const reviewHtml = mcqReviewHtml(e,review);
            body = '<p class="lms-exam-score">نمره: ' + fa(attempt.score) + ' از ' + fa(e.max_score) + '</p>' +
              statusTag('آزمون ثبت نهایی شد','green') + reviewHtml;
          }
        } else if (attempt && attempt.started_at) {
          const duration = Math.max(1,Number(e.duration_minutes || 90));
          const durationDeadline = new Date(attempt.started_at).getTime() + duration*60000;
          const examClose = e.closes_at ? new Date(e.closes_at).getTime() : Infinity;
          const deadline = new Date(Math.min(durationDeadline,examClose)).toISOString();
          const ordered = orderedExamQuestions(e,attempt);
          body = '<div class="lms-exam-timer" role="timer" aria-live="polite" data-exam-deadline="' + esc(deadline) + '"></div>' +
            formStart('submit-exam','lms-form') +
            '<input type="hidden" name="exam_id" value="' + esc(e.id) + '">' +
            ordered.map((q,i) =>
              '<fieldset class="lms-mcq-question" data-exam-question-index="' + i + '"' + (i===0?'':' hidden') + '><legend>سؤال ' + fa(i+1) + ': ' + esc(q.prompt) + '</legend>' +
              q.options.map((option,optionIndex) =>
                '<label class="lms-mcq-option"><input type="radio" name="answer_' + esc(q.id) +
                '" value="' + optionIndex + '"' +
                (String(answers[q.id]) === String(optionIndex) ? ' checked' : '') + '><span>' +
                esc(['الف','ب','ج','د'][optionIndex]) + ') ' + esc(option) + '</span></label>'
              ).join('') + '</fieldset>'
            ).join('') +
            '<div class="lms-exam-step-controls"><button type="button" class="lms-btn" data-action="exam-step" data-id="' + esc(e.id) + '" data-exam-step="-1" disabled>سؤال قبلی</button>' +
            '<span class="lms-exam-page-label" data-exam-page-label aria-live="polite">سؤال ۱ از ' + fa(ordered.length) + '</span>' +
            '<button type="button" class="lms-btn" data-action="exam-step" data-id="' + esc(e.id) + '" data-exam-step="1">سؤال بعدی</button></div>' +
            '<div class="lms-form-actions">' + formEnd('ثبت نهایی پاسخ‌ها') + '</div></form>';
        } else {
          body = isOpen
            ? '<p>مدت آزمون: ' + fa(e.duration_minutes || 90) + ' دقیقه</p>' +
              actionBtn('شروع آزمون','start-exam',e.id,'primary')
            : '<div class="lms-note">این آزمون در حال حاضر در بازه مجاز شروع نیست.</div>';
        }
      } else {
        const form = attempt && attempt.score != null
          ? '<p>نمره: ' + fa(attempt.score) + ' از ' + fa(e.max_score) + '</p><p>' + esc(attempt.feedback || '') + '</p>'
          : (!isOpen ? '<div class="lms-note">این آزمون در حال حاضر در بازه مجاز پاسخ‌گویی نیست.</div>' :
            formStart('submit-exam','lms-form') +
            '<input type="hidden" name="exam_id" value="' + esc(e.id) + '">' +
            qs.map((q,i) => '<label>سؤال ' + fa(i+1) + ': ' + esc(q.prompt) +
              '<textarea name="answer_' + i + '" required>' +
              esc(attempt && attempt.answers ? attempt.answers[q.id] || '' : '') +
              '</textarea></label>').join('') +
            formEnd(attempt ? 'به‌روزرسانی پاسخ‌ها' : 'ارسال پاسخ آزمون'));
        body = '<p>حداکثر نمره: ' + fa(e.max_score) + '</p>' +
          (attempt ? statusTag(attempt.score == null ? 'پاسخ ثبت شده / در انتظار نمره' : 'ارزیابی شده',
            attempt.score == null ? 'amber' : 'green') : statusTag('آماده شرکت','blue')) + form;
      }
      return card(e.title, isMcq
        ? 'مدت پاسخ‌گویی: ' + fa(e.duration_minutes || 90) + ' دقیقه · پایان قطعی: ' + tehranDateTime(e.closes_at) + ' به وقت تهران'
        : dateTime(e.opens_at) + ' تا ' + dateTime(e.closes_at),
        '<p>' + esc(e.description || '') + '</p>' + body);
    }).join('');
    return heading('آزمون‌های من','آزمون‌های منتشرشده کلاس شما در این بخش نمایش داده می‌شوند.') +
      (list ? '<div class="lms-stack">' + list + '</div>' : empty('آزمون فعالی برای شما وجود ندارد.'));
  }

  function messagesPage() {
    const classId = selectedClassId || (data.classes[0] && data.classes[0].id) || '';
    const currentClass = byId(data.classes,classId);
    const thread = data.messages.filter(m => !classId || m.class_id === classId);
    const messages = thread.map(m => '<div class="lms-message ' +
      (m.sender_id === profile.id ? 'mine' : 'theirs') + '"><p>' + esc(m.body) +
      '</p><small>' + (m.sender_id === profile.id ? 'ارسال‌شده' : 'دریافتی') +
      ' · ' + dateTime(m.created_at) + '</small></div>').join('');
    let recipientOptions = [];
    if (isStaff()) {
      const ids = data.enrollments.filter(e => e.class_id === classId && e.status === 'active').map(e => e.student_id);
      recipientOptions = data.profiles.filter(p => ids.includes(p.id)).map(p => ({value:p.id,label:(p.full_name || p.student_code || 'دانشجو') + ' · ' + (p.student_code || '')}));
    } else if (currentClass) {
      recipientOptions = [{value:currentClass.teacher_id,label:'استاد درس'}];
    }
    return heading(isStaff() ? 'ارتباط با دانشجویان' : 'پیام به استاد',
      'گفت‌وگوی مستقیم در محدوده کلاس؛ پیام‌ها در پایگاه داده ذخیره می‌شوند.') +
      (data.classes.length ? select('کلاس','class_filter',classOptions(),'data-change="message-class"') : '') +
      card('گفت‌وگو' + (currentClass ? ' · ' + classTitle(currentClass) : ''),
        'از ارسال اطلاعات حساس یا رمز عبور خودداری کنید.',
        '<div class="lms-chat">' + (messages || empty('هنوز پیامی ثبت نشده است.')) + '</div>' +
        formStart('send-message','lms-message-form') +
        select('گیرنده','recipient_id',recipientOptions,'required') +
        textarea('متن پیام','body','required maxlength="10000"') +
        formEnd('ارسال پیام'));
  }

  function notesPage() {
    const list = data.notes.filter(n => n.student_id === profile.id);
    return heading('یادداشت‌های شخصی','یادداشت‌های شما فقط در حساب خودتان قابل مشاهده است.') +
      card('یادداشت جدید','برای خلاصه‌نویسی نکات هر جلسه.',
        formStart('create-note') + field('عنوان','title','text','required') +
        textarea('متن یادداشت','body','required') + formEnd('ذخیره یادداشت')) +
      (list.length ? '<div class="lms-grid two">' + list.map(n => card(n.title,date(n.updated_at),
        '<div class="lms-material-text">' + esc(n.body) + '</div>' +
        actionBtn('حذف یادداشت','delete-note',n.id,'danger'))).join('') + '</div>' : empty('هنوز یادداشتی ثبت نکرده‌اید.'));
  }

  function bookmarksPage() {
    const list = data.bookmarks.map(b => byId(data.materials,b.material_id)).filter(Boolean);
    return heading('نشان‌شده‌ها','دسترسی سریع به منابعی که ذخیره کرده‌اید.') +
      materialsCards(list,false);
  }

  function statsPage() {
    const graded = data.submissions.filter(s => s.student_id === profile.id && s.score != null);
    const gradedExams = data.attempts.filter(a => a.student_id === profile.id && a.score != null);
    const earned = graded.reduce((n,s) => n + Number(s.score || 0),0) +
      gradedExams.reduce((n,a) => n + Number(a.score || 0),0);
    const possible = graded.reduce((n,s) => n + Number(byId(data.assignments,s.assignment_id)?.max_score || 0),0) +
      gradedExams.reduce((n,a) => n + Number(byId(data.exams,a.exam_id)?.max_score || 0),0);
    return heading('پیشرفت من','نمره فقط از مواردی محاسبه می‌شود که استاد بررسی کرده است؛ فرصت‌های از دست‌رفته امتیاز منفی ندارند.') +
      '<div class="lms-stats">' +
        stat('امتیاز کسب‌شده',fa(earned),'★') +
        stat('امتیاز موارد ارزیابی‌شده',fa(possible),'✓') +
        stat('تکالیف بررسی‌شده',fa(graded.length),'▤') +
        stat('آزمون‌های نمره‌گذاری‌شده',fa(gradedExams.length),'▧') +
      '</div>' + card('جزئیات ارزیابی','امتیازهای ثبت‌شده توسط استاد',
        '<div class="lms-table-wrap"><table><thead><tr><th>فعالیت</th><th>نوع</th><th>نمره</th><th>بازخورد</th></tr></thead><tbody>' +
        graded.map(s => '<tr><td>' + esc(byId(data.assignments,s.assignment_id)?.title || 'تکلیف') +
          '</td><td>تکلیف</td><td>' + fa(s.score) + '</td><td>' + esc(s.feedback || '—') + '</td></tr>').join('') +
        gradedExams.map(a => '<tr><td>' + esc(byId(data.exams,a.exam_id)?.title || 'آزمون') +
          '</td><td>آزمون</td><td>' + fa(a.score) + '</td><td>' + esc(a.feedback || '—') + '</td></tr>').join('') +
        '</tbody></table></div>');
  }

  function assistantPage() {
    return heading('دستیار یادگیری','این قابلیت پس از اتصال امن مدل هوش مصنوعی فعال می‌شود.') +
      card('یادگیری هوشمند','در حال حاضر هیچ مدل هوش مصنوعی به این سامانه متصل نیست.',
        '<p>برای جلوگیری از افشای کلید API، دستیار باید از طریق Backend یا Edge Function امن پیاده‌سازی شود. تا آن زمان، از منابع آزادشده و پیام به استاد استفاده کنید.</p>' +
        '<div class="lms-note">قابلیت‌های هدف: توضیح مفاهیم، ساخت تمرین از مباحث تدریس‌شده و پرسش‌وپاسخ آموزشی؛ بدون کسر امتیاز خودکار از دانشجو.</div>');
  }

  function profilePage() {
    return heading('پروفایل من','اطلاعات حساب احراز هویت‌شده شما.') +
      card(profile.full_name || 'کاربر',isStaff() ? 'حساب مدرس' : 'حساب دانشجو',
        '<div class="lms-profile-grid"><div><small>ایمیل</small><b>' + esc(data.email) +
        '</b></div><div><small>کد دانشجویی</small><b>' + esc(profile.student_code || '—') +
        '</b></div><div><small>شماره همراه</small><b>' + esc(profile.phone || '—') +
        '</b></div><div><small>وضعیت حساب</small><b>تأییدشده</b></div></div>');
  }

  async function videoCall(action,classId,extra={}) {
    const result = await client.functions.invoke('spotplayer-lms',{body:{action,class_id:classId,...extra}});
    if (result.error) {
      let message = result.error.message;
      try { const body = await result.error.context.json(); message = body.error || message; } catch {}
      throw new Error(message || 'ارتباط با سرویس ویدئو ناموفق بود.');
    }
    if (!result.data || !result.data.success) throw new Error(result.data?.error || 'پاسخ سرویس نامعتبر است.');
    return result.data;
  }

  async function loadVideo() {
    const seq=++videoRequest;
    const id=selectedClassId || data.classes[0]?.id || '';
    selectedClassId=id; videoData=null; videoError='';
    if(page==='videos')render();
    if(!id)return;
    try {
      const result=await videoCall('list',id);
      if(seq!==videoRequest || page!=='videos' || selectedClassId!==id)return;
      videoData=result;
    } catch(e) {
      if(seq!==videoRequest || page!=='videos' || selectedClassId!==id)return;
      videoError=e.message;
    }
    if(page==='videos')render();
  }
  const videoIcons = {
    lock:'<path d="M6 11V7a6 6 0 0 1 12 0v4"/><rect x="4" y="11" width="16" height="11" rx="3"/><path d="M12 15v3"/>',
    copy:'<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/>',
    check:'<path d="m5 12 4 4L19 6"/>',
    web:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c5 5 5 13 0 18M12 3c-5 5-5 13 0 18"/>',
    download:'<path d="M12 3v12m-5-5 5 5 5-5M4 17v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"/>',
    windows:'<path d="M3 4l8-1v8H3zm10-1 8-1v9h-8zM3 13h8v8l-8-1zm10 0h8v9l-8-1z"/>',
    mac:'<rect x="3" y="3" width="18" height="13" rx="2"/><path d="M8 21h8m-4-5v5"/>',
    android:'<path d="m6 8-2-3m14 3 2-3M4 16h16a1 1 0 0 0 1-1v-1a9 9 0 0 0-18 0v1a1 1 0 0 0 1 1Z"/><path d="M8 12h.01M16 12h.01"/>',
    linux:'<path d="M5 5h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Zm2 5 3 3-3 3m5 0h5"/>'
  };
  const videoIcon = name => '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+videoIcons[name]+'</svg>';
  function downloadDialog(){
    const options=[
      ['Windows','windows','نسخه دسکتاپ · EXE','https://app.spotplayer.ir/assets/bin/spotplayer/setup.exe'],
      ['macOS','mac','نسخه دسکتاپ · DMG','https://app.spotplayer.ir/assets/bin/spotplayer/setup.dmg'],
      ['Android','android','نسخه موبایل · APK','https://app.spotplayer.ir/assets/bin/spotplayer/setup.apk'],
      ['Linux','linux','به‌زودی · در این دوره غیرفعال','']
    ];
    return '<dialog class="video-download-dialog" data-video-download-dialog aria-labelledby="video-download-title" dir="rtl"><div class="video-dialog-head"><div><h3 id="video-download-title">دانلود برنامه SpotPlayer</h3><p>سیستم‌عامل دستگاه خود را انتخاب کنید.</p></div><button type="button" class="video-dialog-close" data-action="video-download-close" aria-label="بستن پنجره" autofocus>×</button></div><div class="video-platform-grid">'+options.map(([name,icon,sub,url])=>{
      const inner='<span class="video-platform-icon">'+videoIcon(icon)+'</span><span class="video-platform-copy"><strong dir="ltr">'+name+'</strong><small>'+sub+'</small></span><span class="video-platform-arrow">'+(url?videoIcon('download'):'—')+'</span>';
      return url?'<a class="video-platform" href="'+url+'" target="_blank" rel="noopener noreferrer">'+inner+'</a>':'<div class="video-platform unavailable" aria-disabled="true">'+inner+'</div>';
    }).join('')+'</div><p class="video-dialog-note">لینک‌های دریافت برنامه مستقیماً از وب‌سایت رسمی اسپات‌پلیر هستند.</p></dialog>';
  }
  function videoPage() {
    const title=isStaff()?'مدیریت دوره‌های ویدئویی':'ویدئوهای آموزشی';
    const head=heading(title,isStaff()?'اتصال کلاس به اسپات‌پلیر و مدیریت لایسنس اختصاصی دانشجویان.':'دریافت لایسنس اختصاصی و مشاهده محتوای آزادشده در اسپات‌پلیر.');
    if(!data.classes.length)return head+empty('کلاس فعالی وجود ندارد.');
    const id=selectedClassId || data.classes[0].id;
    let out=head+select('انتخاب کلاس','video_class',classOptions(),'data-change="video-class" value="'+esc(id)+'"');
    if(videoError)return out+card('خطا در دریافت اطلاعات','',empty(videoError)+actionBtn('تلاش دوباره','video-refresh','',''));
    if(!videoData)return out+empty('در حال دریافت اطلاعات دوره…');
    const cfg=videoData.config;
    const stateLabels={pending:'در حال صدور',issued:'صادر شده',updating:'در حال تغییر',needs_review:'نیازمند بررسی دستی'};
    if(isStaff()){
      if(profile.role==='admin'){
        out+=card('اتصال به اسپات‌پلیر','هر دوره به یک کلاس متصل می‌شود. دانشجو می‌تواند مستقیماً لایسنس خود را دریافت کند. صدور واقعی ممکن است هزینه داشته باشد.',
          formStart('video-config')+
          field('شناسه دوره SpotPlayer','spot_course_id','text','required pattern="[0-9a-f]{24}" value="'+esc(cfg?.spot_course_id||'')+'" '+(cfg?'readonly':''))+
          '<label class="lms-check"><input type="checkbox" name="auto_issue" '+(cfg?.auto_issue?'checked':'')+'> صدور خودکار لایسنس واقعی هنگام افزودن دانشجوی جدید به این کلاس</label>'+
          formEnd('ذخیره تنظیمات'));
      }else if(cfg)out+=card('دوره متصل','شناسه: '+cfg.spot_course_id, statusTag('درخواست مستقیم دانشجو فعال','green')+(cfg.auto_issue?statusTag('صدور هنگام تخصیص نیز فعال','blue'):''));
      if(!cfg)return out+empty('هنوز دوره‌ای به این کلاس متصل نشده است.');
      if(!cfg.device_policy||!Number.isInteger(cfg.offline_days))out+=card('تنظیمات دسترسی دستگاه‌ها','',empty('صدور واقعی تا تأیید ظرفیت دستگاه‌ها و مدت استفاده آفلاین موقتاً متوقف است.'));
      const students=videoData.students||[];
      const eligible=students.filter(e=>cfg.device_policy&&Number.isInteger(cfg.offline_days)&&e.status==='active'&&!e.license&&byId(data.profiles,e.student_id)?.approval_status==='approved');
      const restricted=students.filter(e=>e.status==='active'&&e.license?.state==='issued'&&!['0-','-1','-0'].includes(e.license.access_limit)&&byId(data.profiles,e.student_id)?.approval_status==='approved');
      const rows=students.map(e=>{
        const p=byId(data.profiles,e.student_id),l=e.license;
        let buttons='';
        if(!l&&cfg.device_policy&&Number.isInteger(cfg.offline_days)&&e.status==='active'&&p?.approval_status==='approved')buttons=actionBtn('صدور لایسنس','video-issue',e.student_id,'primary');
        if(l?.state==='issued'){
          if(e.status==='active')buttons+=actionBtn('تنظیم دسترسی','video-access',e.student_id,'');
          if(l.access_limit!=='0')buttons+=actionBtn('قطع دسترسی','video-revoke',e.student_id,'');
        }
        return '<tr><td>'+esc(studentName(e.student_id))+'</td><td>'+esc(p?.student_code||'—')+'</td><td>'+statusTag(e.status==='active'?'عضو فعال':'تعلیق','blue')+'</td><td>'+statusTag(l?stateLabels[l.state]||l.state:'صادر نشده',l?.state==='issued'?'green':'amber')+'</td><td>'+esc(l?.state==='issued'&&['0-','-1','-0'].includes(l.access_limit)?'کامل':l?.access_limit??'—')+'</td><td><div class="lms-card-actions">'+buttons+'</div></td></tr>';
      }).join('');
      return out+card('لایسنس‌های دانشجویان','لایسنس جدید با دسترسی کامل به ویدئوهای دوره صادر می‌شود. امکان قطع یا تنظیم دسترسی توسط مدرس محفوظ است.',
        (eligible.length?actionBtn('صدور برای '+fa(eligible.length)+' دانشجوی بدون لایسنس','video-batch','','primary'):'')+
        (restricted.length?actionBtn('دسترسی کامل برای '+fa(restricted.length)+' لایسنس قبلی','video-full-batch','','primary'):'')+
        '<div class="lms-table-wrap"><table><thead><tr><th>دانشجو</th><th>کد دانشجویی</th><th>عضویت</th><th>لایسنس</th><th>حد دسترسی</th><th>عملیات</th></tr></thead><tbody>'+rows+'</tbody></table></div>'+
        (!rows?empty('دانشجویی عضو کلاس نیست.'):'')+
        '<div class="lms-note">واترمارک از شماره همراه ثبت‌شده دانشجو دریافت می‌شود. در صورت نتیجه نامشخص، صدور مجدد خودکار انجام نمی‌شود. قطع دسترسی در اسپات‌پلیر ممکن است برای دستگاه‌های آفلاین با تأخیر اعمال شود.</div>');
    }
    if(!cfg)return out+empty('هنوز دوره ویدئویی برای این کلاس تعریف نشده است.');
    const l=videoData.license;
    if(!l&&!cfg.issuance_ready)return out+card('دریافت لایسنس اختصاصی','',empty('تنظیمات دستگاه و پخش آفلاین در حال آماده‌سازی است. پس از تأیید، دریافت لایسنس فعال می‌شود.'));
    if(!l)return out+card('دریافت لایسنس اختصاصی','برای این کلاس فقط یک بار لایسنس اختصاصی ایجاد می‌شود.', '<p>با انتخاب دکمه زیر لایسنس شما با دسترسی کامل به ویدئوهای دوره صادر می‌شود. نیازی به درخواست از استاد نیست.</p>'+actionBtn('دریافت لایسنس اختصاصی','video-self-issue','','primary'));
    if(l.state!=='issued')return out+empty(stateLabels[l.state]||'در انتظار آماده‌سازی لایسنس');
    if(!l.license_key)return out+card('لایسنس اختصاصی','لایسنس صادر شده است.',empty('هنوز محتوایی برای شما آزاد نشده است.'));
    return out+card('لایسنس اختصاصی شما','این لایسنس شخصی است؛ آن را با دیگران به اشتراک نگذارید.',
      '<div class="video-license-box"><span class="video-license-lock">'+videoIcon('lock')+'</span><div class="video-license-details"><strong>کلید لایسنس اختصاصی</strong><span class="video-license-mask" aria-label="کلید مخفی است" dir="ltr">•••• •••• •••• ••••</span></div><button type="button" class="video-button video-copy-button" data-action="video-copy">'+videoIcon('copy')+'<span>کپی لایسنس</span></button></div>'+
      '<div class="video-quick-actions"><a class="video-button video-web-button" href="https://app.spotplayer.ir/" target="_blank" rel="noopener noreferrer">'+videoIcon('web')+'<span>نسخه وب اسپات‌پلیر</span><span class="video-external" aria-hidden="true">↗</span></a><button type="button" class="video-button video-download-button" data-action="video-download-open" aria-haspopup="dialog">'+videoIcon('download')+'<span>دانلود برنامه SpotPlayer</span></button></div>'+downloadDialog()+
      '<p>همین لایسنس برای نسخه وب و دستگاه‌های مجاز قابل استفاده است. برای استفاده آفلاین، ابتدا در برنامه دستگاه فعال‌سازی و دانلود محتوای مجاز را انجام دهید.</p>'+(l.access_limit==='0'?'<div class="lms-note">لایسنس شما آماده است؛ هنوز محتوایی برای این لایسنس آزاد نشده است.</div>':''));
  }

  async function videoAction(action,id,button) {
    if(videoBusy)return;
    const classId=selectedClassId;
    if(action==='video-copy'){
      const key=videoData?.license?.license_key;
      if(!isStudent()||!key)return;
      try{
        if(!navigator.clipboard?.writeText)throw Error('Clipboard unavailable');
        await navigator.clipboard.writeText(key);
      }catch{
        const t=document.createElement('textarea');t.value=key;t.setAttribute('readonly','');t.setAttribute('aria-hidden','true');t.style.cssText='position:fixed;left:-9999px;top:0;opacity:0';document.body.appendChild(t);
        let copied=false;try{t.select();copied=document.execCommand('copy');}catch{}finally{t.remove();button.focus();}
        if(!copied){toast('کپی لایسنس انجام نشد؛ دسترسی کلیپ‌بورد مرورگر را بررسی کنید.');return;}
      }
      button.innerHTML=videoIcon('check')+'<span>کپی شد</span>';button.classList.add('is-copied');toast('لایسنس کپی شد.');
      clearTimeout(button._copyTimer);button._copyTimer=setTimeout(()=>{if(button.isConnected){button.innerHTML=videoIcon('copy')+'<span>کپی لایسنس</span>';button.classList.remove('is-copied');}},2200);
      return;
    }
    if(action==='video-download-open'){
      const dlg=$('[data-video-download-dialog]');if(!isStudent()||!dlg)return;
      if(!dlg.open){dlg.showModal();dlg.addEventListener('click',e=>{if(e.target!==dlg)return;const b=dlg.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)dlg.close();});}
      return;
    }
    if(action==='video-download-close'){
      $('[data-video-download-dialog]')?.close();
      return;
    }
    if(action==='video-refresh'){await loadVideo();return;}
    if(action==='video-self-issue'){
      if(!isStudent()||!videoData?.config||videoData.license)return;
      videoBusy=true;button.disabled=true;button.textContent='در حال صدور لایسنس…';
      try{await videoCall('self_issue',classId);toast('درخواست لایسنس ثبت شد.');}
      catch(e){toast(e.message);}
      finally{videoBusy=false;if(page==='videos'&&selectedClassId===classId)await loadVideo();}
      return;
    }
    if(!isStaff()||!videoData?.config)return;
    let list=[],limit='',accessBatch=false;
    if(action==='video-full-batch'){
      list=(videoData.students||[]).filter(e=>e.status==='active'&&e.license?.state==='issued'&&!['0-','-1','-0'].includes(e.license.access_limit)&&byId(data.profiles,e.student_id)?.approval_status==='approved').map(e=>e.student_id);
      if(!list.length||!confirm('دسترسی کامل برای '+fa(list.length)+' لایسنس قبلی فعال شود؟ این کار دسترسی‌های صفر و محدود این دانشجویان را نیز باز می‌کند. لایسنس جدید صادر نمی‌شود.'))return;
      accessBatch=true;limit='0-';
    }else if(action==='video-batch'){
      list=(videoData.students||[]).filter(e=>e.status==='active'&&!e.license&&byId(data.profiles,e.student_id)?.approval_status==='approved').map(e=>e.student_id);
      if(!list.length||!confirm('صدور '+list.length+' لایسنس واقعی ممکن است هزینه داشته باشد. ادامه می‌دهید؟'))return;
    }else if(action==='video-issue'){
      if(!confirm('صدور لایسنس واقعی برای '+studentName(id)+' ممکن است هزینه داشته باشد. ادامه می‌دهید؟'))return;
      list=[id];
    }else if(action==='video-access'||action==='video-revoke'){
      if(action==='video-revoke'){if(!confirm('دسترسی ویدئویی '+studentName(id)+' قطع شود؟'))return;limit='0';}
      else {
        const old=videoData.students.find(e=>e.student_id===id)?.license?.access_limit||'0';
        const value=prompt('حد دسترسی را وارد کنید: 0 بدون دسترسی، 0- تمام محتوا، یا مثلاً 1-3 برای ویدئوهای اول تا سوم.',old);
        if(value===null)return;
        limit=value.trim().replace(/[۰-۹٠-٩]/g,d=>'0123456789'['۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩'.indexOf(d)%10]);
        if(!/^(0|0-|-0|-1|[1-9][0-9]{0,3}|[1-9][0-9]{0,3}-[1-9][0-9]{0,3})$/.test(limit)){toast('حد دسترسی نامعتبر است.');return;}
      }
    }else return;
    videoBusy=true;button.disabled=true;
    try{
      if(list.length){
        let ok=0,failed=0;
        for(const student_id of list){try{await videoCall(accessBatch?'set_access':'issue',classId,accessBatch?{student_id,limit}:{student_id});ok++;}catch(e){failed++;if(list.length===1)throw e;}}
        toast((accessBatch?'نتیجه تغییر دسترسی: ':'نتیجه صدور: ')+fa(ok)+' درخواست موفق، '+fa(failed)+' نیازمند بررسی.');
      }else{await videoCall('set_access',classId,{student_id:id,limit});toast('حد دسترسی به‌روز شد.');}
    }catch(e){toast(e.message);}
    finally{videoBusy=false;if(page==='videos'&&selectedClassId===classId)await loadVideo();}
  }

  function pageBody() {
    if (page === 'dashboard') return dashboard();
    if (page === 'classes') return classesPage();
    if (page === 'students' && isStaff()) return studentsPage();
    if (page === 'sessions' && isStaff()) return sessionsPage();
    if (page === 'materials') return materialsPage();
    if (page === 'videos') return videoPage();
    if (page === 'assignments') return assignmentsPage();
    if (page === 'submissions' && isStaff()) return submissionsPage();
    if (page === 'exams') return examsPage();
    if (page === 'exam-review' && isStaff()) return examReviewPage();
    if (page === 'messages') return messagesPage();
    if (page === 'notes' && !isStaff()) return notesPage();
    if (page === 'bookmarks' && !isStaff()) return bookmarksPage();
    if (page === 'stats' && !isStaff()) return statsPage();
    if (page === 'assistant' && !isStaff()) return assistantPage();
    if (page === 'profile' && !isStaff()) return profilePage();
    if (page === 'reports' && isStaff()) return reportsPage();
    return dashboard();
  }

  function reportsPage() {
    const students = data.profiles;
    const rows = students.map(p => {
      const ss = data.submissions.filter(s => s.student_id === p.id && s.score != null);
      const aa = data.attempts.filter(a => a.student_id === p.id && a.score != null);
      const points = ss.reduce((n,s) => n + Number(s.score || 0),0) +
        aa.reduce((n,a) => n + Number(a.score || 0),0);
      return '<tr><td>' + esc(p.full_name || '—') + '</td><td>' +
        esc(p.student_code || '—') + '</td><td>' + fa(points) +
        '</td><td>' + fa(ss.length + aa.length) + '</td></tr>';
    }).join('');
    return heading('گزارش عملکرد','خلاصه امتیازهای ثبت‌شده برای دانشجویان.') +
      card('عملکرد دانشجویان','فقط ارزیابی‌های نهایی‌شده در محاسبه لحاظ می‌شوند.',
        '<div class="lms-table-wrap"><table><thead><tr><th>دانشجو</th><th>کد دانشجویی</th><th>امتیاز کسب‌شده</th><th>موارد ارزیابی‌شده</th></tr></thead><tbody>' +
        (rows || '<tr><td colspan="4">داده‌ای وجود ندارد.</td></tr>') +
        '</tbody></table></div>');
  }

  function render() {
    if(page==='materials'&&root.querySelector('.material-library-sessions')){
      openMaterialPanels=new Set(Array.from(root.querySelectorAll('details[data-material-panel][open]'),el=>el.dataset.materialPanel));
    }
    shell();
    const host = $('.lms-content');
    if (host) {
      host.innerHTML = pageBody();
      host.querySelectorAll('details[data-staff-attempt]').forEach(panel => panel.addEventListener('toggle',() => loadStaffExamReview(panel)));
      host.querySelectorAll('form[data-form="submit-exam"]').forEach(form => updateExamQuestionNavigation(form,activeExamQuestionIndex(form)));
    }
    syncExamTimer();
    syncResultsReleaseRefresh();
  }

  function syncResultsReleaseRefresh() {
    clearTimeout(resultsReleaseTimer);
    resultsReleaseTimer = null;
    if (!isStudent()) return;
    const now = Date.now();
    const nextRelease = data.attempts.reduce((next,attempt) => {
      const exam = byId(data.exams,attempt.exam_id);
      const release = exam && exam.results_release_at ? Date.parse(exam.results_release_at) : 0;
      return attempt.submitted_at && release > now && (!next || release < next) ? release : next;
    },0);
    if (nextRelease) {
      resultsReleaseTimer = setTimeout(async () => {
        try { await loadData(); render(); }
        catch (error) { toast('به‌روزرسانی نتیجه آزمون انجام نشد: ' + error.message); }
      },Math.min(Math.max(1000,nextRelease-Date.now()+500),2147483647));
    }
  }

  async function refresh() {
    try {
      await loadData();
      if(page==='videos') await loadVideo(); else render();
      toast('اطلاعات به‌روز شد.');
    } catch (e) {
      toast('به‌روزرسانی ناموفق بود: ' + e.message);
    }
  }

  async function createOrGet(table, column, value, extra) {
    const existing = await run(client.from(table).select('*').ilike(column,value).limit(1));
    if (existing.length) return existing[0];
    const inserted = await run(client.from(table).insert(Object.assign({[column]:value},extra || {})).select('*').single());
    return inserted[0] || inserted;
  }

  async function onSubmit(event) {
    const form = event.target.closest('form[data-form]');
    if (!form) return;
    event.preventDefault();
    if (form.dataset.form === 'submit-exam') {
      const exam = byId(data.exams,form.elements.exam_id && form.elements.exam_id.value);
      if (exam && exam.question_type === 'mcq' && form.dataset.timedOutSubmit !== 'true') {
        const unanswered = Array.from(form.querySelectorAll('[data-exam-question-index]'))
          .filter(question => !question.querySelector('input[type="radio"]:checked')).length;
        const warning = 'با ثبت نهایی، دیگر نمی‌توانید پاسخ‌ها را تغییر دهید. مطمئن هستید؟' +
          (unanswered ? '\n\n' + fa(unanswered) + ' سؤال هنوز بی‌پاسخ است و پاسخ خالی نمره نمی‌گیرد.' : '');
        if (!window.confirm(warning)) return;
      }
    }
    if (busy) return;
    busy = true;
    const button = form.querySelector('button[type="submit"]');
    if (button) { button.disabled = true; button.textContent = 'در حال ذخیره…'; }
    const f = new FormData(form);
    const v = name => String(f.get(name) || '').trim();
    try {
      switch (form.dataset.form) {
        case 'video-config': {
          const auto_issue=f.has('auto_issue');
          if(auto_issue&&!videoData?.config?.auto_issue&&!confirm('صدور خودکار لایسنس واقعی برای دانشجویان جدید فعال می‌شود و ممکن است هزینه داشته باشد. تأیید می‌کنید؟')){if(button){button.disabled=false;button.textContent='ذخیره تنظیمات';}return;}
          await videoCall('configure',selectedClassId,{spot_course_id:v('spot_course_id'),auto_issue});
          toast('تنظیمات دوره ذخیره شد.'); await loadVideo(); return;
        }
        case 'create-class': {
          const university = v('university_name') ? await createOrGet('universities','name',v('university_name'),{created_by:profile.id}) : null;
          const courseRows = await run(client.from('courses').select('*').ilike('code',v('course_code')).limit(1));
          const course = courseRows[0] || (await run(client.from('courses').insert({
            title:v('course_title'),code:v('course_code') || null,created_by:profile.id
          }).select('*')))[0];
          const term = await createOrGet('terms','name',v('term_name'),{created_by:profile.id});
          await run(client.from('classes').insert({
            course_id:course.id, university_id:university ? university.id : null,
            term_id:term.id, teacher_id:profile.id, section:v('section'),
            capacity:Number(v('capacity') || 30), status:'active'
          }));
          toast('کلاس ایجاد شد.');
          page='classes';
          break;
        }
        case 'enroll-student': {
          if (!isStaff()) throw new Error('دسترسی غیرمجاز.');
          const classId = selectedClassId || (data.classes[0] && data.classes[0].id);
          if (!classId) throw new Error('ابتدا کلاس را انتخاب کنید.');
          const ids = [...new Set(f.getAll('student_ids').map(String))];
          if (!ids.length) throw new Error('حداقل یک دانشجو انتخاب کنید.');
          const found = await run(client.from('profiles').select('id,role,approval_status').in('id',ids));
          if (found.length !== ids.length || found.some(p => p.role !== 'student' || p.approval_status !== 'approved')) throw new Error('فقط دانشجویان تأیید شده قابل افزودن هستند.');
          const existing = await run(client.from('class_enrollments').select('student_id').eq('class_id',classId).in('student_id',ids));
          const fresh = ids.filter(id => !existing.some(e => e.student_id === id));
          if (!fresh.length) throw new Error('دانشجویان انتخاب‌شده قبلاً عضو کلاس هستند.');
          await run(client.from('class_enrollments').insert(fresh.map(id => ({
            class_id:classId,student_id:id,status:'active',enrolled_by:profile.id
          }))));
          let videoFailed=0,videoIssued=0;
          for(const student_id of fresh){try{const result=await videoCall('auto',classId,{student_id});if(!result.skipped&&!result.existing)videoIssued++;}catch{videoFailed++;}}
          toast(fa(fresh.length)+' دانشجو به کلاس اضافه شد.'+(videoIssued?' لایسنس: '+fa(videoIssued):'')+(videoFailed?'؛ '+fa(videoFailed)+' درخواست ویدئو نیازمند بررسی است.':''));

          break;
        }
        case 'create-session': {
          await run(client.from('sessions').insert({
            class_id:v('class_id'),session_number:Number(v('session_number')),
            title:v('title'),session_date:v('session_date') || null,
            description:v('description') || null,status:'scheduled',created_by:profile.id
          }));
          toast('جلسه ثبت شد.');
          break;
        }
        case 'create-material': {
          const type = v('material_type');
          const classId = v('class_id');
          const selectedSession = v('session_id');
          if (!selectedSession) throw new Error('جلسه مرتبط یا گزینه منبع عمومی را انتخاب کنید.');
          const sessionId = selectedSession === '__general__' ? null : selectedSession;
          if (sessionId && !data.sessions.some(s=>s.id===sessionId&&s.class_id===classId)) throw new Error('جلسه انتخاب‌شده به این کلاس تعلق ندارد.');
          const file = form.elements.file && form.elements.file.files[0];
          if (type === 'text' && !v('content')) throw new Error('متن آموزشی را وارد کنید.');
          if ((type === 'link' || type === 'video') && !v('external_url')) throw new Error('آدرس منبع را وارد کنید.');
          let path = null;
          if (type === 'file') {
            if (!file) throw new Error('برای منبع از نوع فایل، یک فایل انتخاب کنید.');
            if (file.size > 50 * 1024 * 1024) throw new Error('حجم فایل نباید بیشتر از ۵۰ مگابایت باشد.');
            const safeName = String(file.name || 'file').normalize('NFKD').replace(/[^A-Za-z0-9._-]+/g,'_').replace(/^\.+/,'').slice(-100) || 'file';
            path = classId + '/materials/' + crypto.randomUUID() + '-' + safeName;
            const uploaded = await client.storage.from(BUCKET).upload(path,file,{upsert:false});
            if (uploaded.error) throw uploaded.error;
          }
          await run(client.from('materials').insert({
            class_id:classId,session_id:sessionId,title:v('title'),
            description:v('description') || null,material_type:type,
            content:type === 'text' ? v('content') : null,
            external_url:(type === 'link' || type === 'video') ? v('external_url') : null,
            storage_path:path,is_published:f.get('is_published') === 'on',created_by:profile.id
          }));
          toast('منبع آموزشی ذخیره شد.');
          break;
        }
        case 'create-assignment': {
          await run(client.from('assignments').insert({
            class_id:v('class_id'),session_id:v('session_id') || null,
            title:v('title'),description:v('description'),due_at:v('due_at') ? new Date(v('due_at')).toISOString() : null,
            max_score:Number(v('max_score')),is_published:f.get('is_published') === 'on',created_by:profile.id
          }));
          toast('تکلیف ثبت شد.');
          break;
        }
        case 'submit-assignment': {
          const assignment = byId(data.assignments,v('assignment_id'));
          if (!assignment) throw new Error('تکلیف پیدا نشد.');
          const existing = data.submissions.find(s => s.assignment_id === assignment.id && s.student_id === profile.id);
          if (existing && existing.score != null) throw new Error('این تکلیف نمره‌گذاری شده و امکان تغییر پاسخ بسته است.');
          const file = form.elements.file && form.elements.file.files[0];
          let path = existing ? existing.storage_path : null;
          if (file) {
            if (file.size > 50 * 1024 * 1024) throw new Error('حجم فایل نباید بیشتر از ۵۰ مگابایت باشد.');
            const safeName = String(file.name || 'file').normalize('NFKD').replace(/[^A-Za-z0-9._-]+/g,'_').replace(/^\.+/,'').slice(-100) || 'file';
            path = assignment.class_id + '/submissions/' + profile.id + '/' + crypto.randomUUID() + '-' + safeName;
            const uploaded = await client.storage.from(BUCKET).upload(path,file,{upsert:false});
            if (uploaded.error) throw uploaded.error;
          }
          const payload = {answer_text:v('answer_text'),storage_path:path,status:'submitted',submitted_at:new Date().toISOString()};
          const response = existing
            ? await client.from('assignment_submissions').update(payload).eq('id',existing.id)
            : await client.from('assignment_submissions').insert(Object.assign(payload,{assignment_id:assignment.id,student_id:profile.id}));
          if (response.error) throw response.error;
          toast('پاسخ تکلیف ثبت شد. دیرکرد باعث کسر امتیاز خودکار نمی‌شود.');
          break;
        }
        case 'grade-submission': {
          const submission = byId(data.submissions,v('submission_id'));
          const assignment = submission ? byId(data.assignments,submission.assignment_id) : null;
          const score = Number(v('score'));
          if (!assignment || score < 0 || score > Number(assignment.max_score)) throw new Error('نمره خارج از محدوده مجاز است.');
          await run(client.from('assignment_submissions').update({
            score:score,feedback:v('feedback') || null,status:'graded',
            graded_at:new Date().toISOString(),graded_by:profile.id
          }).eq('id',submission.id));
          toast('نمره و بازخورد ثبت شد.');
          break;
        }
        case 'create-exam': {
          const parsed = parseMcqQuestions(v('questions'));
          const duration = Number(v('duration_minutes'));
          const maxScore = Number(v('max_score'));
          const releaseAt = tehranLocalToIso(v('results_release_at'));
          const opensAt = tehranLocalToIso(v('opens_at'));
          const closesAt = tehranLocalToIso(v('closes_at'));
          if (!Number.isInteger(duration) || duration < 1 || duration > 480) throw new Error('مدت آزمون باید بین ۱ تا ۴۸۰ دقیقه باشد.');
          if (!Number.isFinite(maxScore) || maxScore <= 0) throw new Error('حداکثر نمره باید بیشتر از صفر باشد.');
          if (!opensAt || !closesAt) throw new Error('زمان شروع و پایان قطعی آزمون را وارد کنید.');
          if (Date.parse(closesAt) <= Date.parse(opensAt)) throw new Error('پایان قطعی آزمون باید بعد از زمان شروع باشد.');
          if (Date.parse(releaseAt) <= Date.now()) throw new Error('زمان نمایش نتایج باید در آینده باشد.');
          await run(client.rpc('htech_lms_create_mcq_exam_with_release',{
            p_class_id:v('class_id'),p_title:v('title'),p_description:v('description') || null,
            p_questions:parsed.questions,p_answer_key:parsed.answerKey,
            p_opens_at:opensAt,p_closes_at:closesAt,
            p_duration_minutes:duration,p_max_score:maxScore,
            p_is_published:f.get('is_published') === 'on',p_results_release_at:releaseAt
          }));
          toast('آزمون چهارگزینه‌ای ثبت شد.');
          break;
        }
        case 'submit-exam': {
          const exam = byId(data.exams,v('exam_id'));
          if (!exam) throw new Error('آزمون پیدا نشد.');
          if (exam.question_type === 'mcq') {
            const attempt = data.attempts.find(a => a.exam_id === exam.id && a.student_id === profile.id);
            if (!attempt || !attempt.started_at || attempt.submitted_at) throw new Error('وضعیت تلاش آزمون معتبر نیست.');
            const answers = {};
            (exam.questions || []).forEach(q => {
              const value = f.get('answer_' + q.id);
              if (value !== null) answers[q.id] = String(value);
            });
            await run(client.rpc('htech_lms_submit_mcq_exam',{
              p_exam_id:exam.id,p_answers:answers
            }));
            toast('پاسخ‌ها ثبت و آزمون نمره‌گذاری شد.');
          } else {
            const answers = {};
            (exam.questions || []).forEach((q,i) => { answers[q.id] = v('answer_' + i); });
            const existing = data.attempts.find(a => a.exam_id === exam.id && a.student_id === profile.id);
            if (existing && existing.score != null) throw new Error('این آزمون نمره‌گذاری شده است.');
            const payload = {answers:answers,submitted_at:new Date().toISOString()};
            const response = existing
              ? await client.from('exam_attempts').update(payload).eq('id',existing.id)
              : await client.from('exam_attempts').insert(Object.assign(payload,{exam_id:exam.id,student_id:profile.id}));
            if (response.error) throw response.error;
            toast('پاسخ آزمون ثبت شد.');
          }
          break;
        }
        case 'grade-exam': {
          const attempt = byId(data.attempts,v('attempt_id'));
          const exam = attempt ? byId(data.exams,attempt.exam_id) : null;
          const score = Number(v('score'));
          if (!exam || score < 0 || score > Number(exam.max_score)) throw new Error('نمره خارج از محدوده مجاز است.');
          await run(client.from('exam_attempts').update({
            score:score,feedback:v('feedback') || null,graded_at:new Date().toISOString(),graded_by:profile.id
          }).eq('id',attempt.id));
          toast('ارزیابی آزمون ثبت شد.');
          break;
        }
        case 'send-message': {
          const classId = v('class_id') || selectedClassId || (data.classes[0] && data.classes[0].id);
          const recipient = v('recipient_id');
          if (!classId || !recipient) throw new Error('کلاس و گیرنده را انتخاب کنید.');
          await run(client.from('messages').insert({
            class_id:classId,sender_id:profile.id,recipient_id:recipient,body:v('body')
          }));
          toast('پیام ارسال شد.');
          break;
        }
        case 'create-note': {
          await run(client.from('student_notes').insert({student_id:profile.id,title:v('title'),body:v('body')}));
          toast('یادداشت ذخیره شد.');
          break;
        }
      }
      await loadData();
      render();
    } catch (error) {
      toast(error.message || 'ذخیره اطلاعات ناموفق بود.');
      if (button) { button.disabled = false; button.textContent = 'تلاش دوباره'; }
    } finally {
      busy = false;
    }
  }

  function onChange(event) {
    const el = event.target;
    const examForm = el && el.closest ? el.closest('form[data-form="submit-exam"]') : null;
    if (examForm && el.type === 'radio') {
      updateExamQuestionNavigation(examForm,activeExamQuestionIndex(examForm));
      queueExamDraftSave(examForm);
    }
    if(el && el.matches && el.matches('[data-material-class]')){
      const chooser=el.closest('form[data-form="create-material"]')?.querySelector('[data-material-session]');
      if(chooser) {
        chooser.innerHTML=materialSessionOptions(el.value).map(o=>'<option value="'+esc(o.value)+'">'+esc(o.label)+'</option>').join('');
        chooser.value='';
      }
    }
    const kind = el && el.dataset ? el.dataset.change : '';
    if (!kind) return;
    if (kind === 'video-class') {selectedClassId=el.value;loadVideo();return;}
    if (kind === 'class' || kind === 'session-class' || kind === 'message-class') {
      selectedClassId = el.value;
      render();
    }
  }

  async function onClick(event) {
    const button = event.target.closest('[data-action]');
    if (!button) return;
    const action = button.dataset.action;
    const id = button.dataset.id;
    try {
      if (action === 'exam-question' || action === 'exam-step') {
        const form = button.closest('form[data-form="submit-exam"]');
        if (!form) return;
        const current = activeExamQuestionIndex(form);
        const target = action === 'exam-step' ? current + Number(button.dataset.examStep || 0) : Number(button.dataset.examIndex || 0);
        showExamQuestion(form,target);
      } else if (action === 'navigate') {
        page = id;
        selectedClassId = '';
        if(page==='videos')await loadVideo();else {videoData=null;videoRequest++;render();}
      } else if (action.startsWith('video-')) {
        await videoAction(action,id,button);
      } else if (action === 'menu') {
        $('#lms-sidebar').classList.toggle('open');
      } else if (action === 'refresh') {
        await refresh();
      } else if (action === 'logout') {
        await client.auth.signOut();
      } else if (action === 'open-class') {
        selectedClassId = id;
        page = isStaff() ? 'students' : 'materials';
        if(!isStaff())openMaterialPanels=new Set();
        render();
      } else if (action === 'class-students') {
        selectedClassId = id;
        page = 'students';
        render();
      } else if (action === 'mark-held') {
        await run(client.from('sessions').update({status:'held'}).eq('id',id));
        toast('جلسه برگزارشده ثبت شد؛ منابع آن برای دانشجویان واجد شرایط آزاد می‌شوند.');
        await loadData(); render();
      } else if (action === 'toggle-material') {
        const item = byId(data.materials,id);
        await run(client.from('materials').update({is_published:!item.is_published}).eq('id',id));
        await loadData(); render();
      } else if (action === 'toggle-assignment') {
        const item = byId(data.assignments,id);
        await run(client.from('assignments').update({is_published:!item.is_published}).eq('id',id));
        await loadData(); render();
      } else if (action === 'start-exam') {
        const exam = byId(data.exams,id);
        if (!exam || exam.question_type !== 'mcq' || !exam.is_published) throw new Error('این آزمون برای شروع در دسترس نیست.');
        await run(client.rpc('htech_lms_start_mcq_exam',{p_exam_id:exam.id}));
        await loadData(); render();
      } else if (action === 'toggle-exam') {
        const item = byId(data.exams,id);
        await run(client.from('exams').update({is_published:!item.is_published}).eq('id',id));
        await loadData(); render();
      } else if (action === 'toggle-enrollment') {
        const item = byId(data.enrollments,id);
        await run(client.from('class_enrollments').update({status:item.status === 'active' ? 'suspended' : 'active'}).eq('id',id));
        await loadData(); render();
      } else if (action === 'open-material') {
        const item = byId(data.materials,id);
        if (!item) return;
        let url = item.external_url;
        if (item.material_type === 'file' && item.storage_path) {
          const signed = await client.storage.from(BUCKET).createSignedUrl(item.storage_path,3600);
          if (signed.error) throw signed.error;
          url = signed.data.signedUrl;
        }
        if (url) window.open(url,'_blank','noopener');
      } else if (action === 'open-submission') {
        const item = byId(data.submissions,id);
        if (!item || !item.storage_path) return;
        const signed = await client.storage.from(BUCKET).createSignedUrl(item.storage_path,3600);
        if (signed.error) throw signed.error;
        window.open(signed.data.signedUrl,'_blank','noopener');
      } else if (action === 'delete-note') {
        await run(client.from('student_notes').delete().eq('id',id));
        await loadData(); render();
      } else if (action === 'bookmark') {
        const item = byId(data.materials,id);
        if (!item) return;
        const existing = data.bookmarks.find(b => b.material_id === item.id && b.student_id === profile.id);
        if (existing) await run(client.from('student_bookmarks').delete().eq('id',existing.id));
        else await run(client.from('student_bookmarks').insert({student_id:profile.id,material_id:item.id}));
        await loadData(); render();
      }
    } catch (error) {
      toast(error.message || 'عملیات انجام نشد.');
    }
  }

  async function mount(userProfile, supabaseClient) {
    profile = userProfile;
    openMaterialPanels=new Set();
    client = supabaseClient;
    page = 'dashboard';
    try {
      await loadData();
      render();
    } catch (error) {
      root.innerHTML = '<div class="lms-error" dir="rtl"><h2>اتصال بخش آموزشی کامل نشد</h2><p>' +
        esc(error.message) + '</p><p>ابتدا فایل SQL همراه نسخه را در Supabase اجرا کنید و سپس صفحه را به‌روزرسانی کنید.</p>' +
        '<button type="button" onclick="location.reload()">بارگذاری مجدد</button></div>';
    }
  }

  window.HTechLMS = { mount:mount, fetchStudentSignupEmails };
})();
