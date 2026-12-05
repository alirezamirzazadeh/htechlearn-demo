import { readFileSync, existsSync } from 'node:fs';
import { Script, createContext } from 'node:vm';
import assert from 'node:assert/strict';

const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const html = read('index.html');
const auth = read('assets/js/auth.js');
const lms = read('assets/js/lms.js');
const css = read('assets/css/lms.css');
const sql = read('supabase/migrations/20261201_000001_htech_lms_core.sql');
const authSql = read('supabase/migrations/20261130_000001_student_approval.sql');
const registrationSql = read('supabase/migrations/20261202_000001_registration_hardening.sql');

assert.match(html, /assets\/css\/lms\.css/);
assert.match(html, /assets\/js\/lms\.js/);
assert.match(html, /assets\/js\/auth\.js/);
assert.ok(html.indexOf('assets/js/lms.js') < html.indexOf('assets/js/auth.js'),
  'LMS module must load before the authentication gate.');
assert.ok(!html.includes('assets/js/demo-data.js'), 'Live page must not load demo seed data.');
assert.ok(!html.includes('assets/js/app.js'), 'Live page must not load the localStorage prototype.');
assert.doesNotMatch(html, /نسخه نمایشی تعاملی/);

assert.match(auth, /formElement\.reset\(\)/);
assert.doesNotMatch(auth, /event\.currentTarget\.reset\(\)/);
assert.match(auth, /window\.HTechLMS\.mount\(profile, client\)/);
assert.match(lms, /client\.from\('classes'\)/);
assert.match(lms, /client\.from\('assignment_submissions'\)/);
assert.match(lms, /createSignedUrl/);
assert.match(lms, /mark-held/);
assert.match(lms, /toggle-material/);
assert.match(lms, /examAttemptsCards/);
assert.match(lms, /htech-course-files/);
assert.match(css, /Vazirmatn/);
assert.match(css, /--lms-gold/);
assert.match(css, /--lms-navy:#14243a/);
assert.ok(css.includes('Vazirmatn[wght].woff2'));
assert.ok(existsSync(new URL('../assets/fonts/Vazirmatn[wght].woff2', import.meta.url)));
assert.match(lms, /lms-brand-logo/);
assert.match(auth, /auth-brand-logo/);
assert.doesNotMatch(lms, /HTech Learn ·/);

assert.match(authSql, /create table if not exists public\.profiles/);
assert.match(authSql, /create or replace function public\.handle_new_user/);
assert.match(authSql, /profiles_admin_update/);
assert.match(authSql, /add column if not exists approval_status/);
assert.match(authSql, /add column if not exists student_code/);
assert.match(registrationSql, /admin_role_supported/);
assert.match(registrationSql, /approved_status_supported/);
assert.match(registrationSql, /profiles_policies/);
assert.ok(existsSync(new URL('../tests/registration-integration-check.sql', import.meta.url)));
assert.match(registrationSql, /htech_lms_registration_health/);
assert.match(auth, /data\.profiles_policies/);
assert.match(auth, /data\.approved_status_supported/);
assert.match(auth, /data\.admin_role_supported/);
assert.match(auth, /normalizeDigits/);
assert.match(auth, /normalizeIranPhone/);
assert.match(auth, /client\.auth\.resend/);
assert.match(auth, /friendlyAuthError/);
assert.match(auth, /resend-confirmation/);
assert.match(registrationSql, /STUDENT_CODE_ALREADY_EXISTS/);
assert.match(registrationSql, /INVALID_IRANIAN_MOBILE/);
assert.match(registrationSql, /translate\(/);
assert.match(registrationSql, /htech_lms_registration_health/);
assert.ok(auth.includes("client.rpc('htech_lms_registration_health')"));
assert.ok(auth.includes('بررسی آمادگی سامانه'));
assert.match(sql, /create table if not exists public\.class_enrollments/);
assert.match(sql, /create table if not exists public\.materials/);
assert.match(sql, /create table if not exists public\.assignment_submissions/);
assert.match(sql, /alter table public\.classes enable row level security/);
assert.match(sql, /htech_lms_protect_assignment_grade/);
assert.match(sql, /htech_lms_storage_insert/);
assert.ok(sql.includes('m.storage_path = storage.objects.name'));
assert.ok(sql.includes('m.is_published = true'));
assert.ok(sql.includes('(storage.foldername(name))[3] = auth.uid()::text'));
assert.match(sql, /public = false/);
assert.match(sql, /htech_lms_exam_is_open/);
assert.match(sql, /materials_content_check/);
assert.match(sql, /htech_lms_validate_enrollment/);
assert.match(sql, /ظرفیت این کلاس تکمیل شده است/);
assert.match(sql, /closes_at is null or opens_at is null or closes_at > opens_at/);
const sqlLines = sql.split('\n');
let insideDollarBody = false;
for (const line of sqlLines) {
  if (line === 'as $$') {
    assert.equal(insideDollarBody, false, 'Unexpected nested SQL dollar body.');
    insideDollarBody = true;
  } else if (line === '$$;') {
    assert.equal(insideDollarBody, true, 'Unexpected SQL dollar-body terminator.');
    insideDollarBody = false;
  } else {
    assert.ok(line !== 'as $' && line !== '$;', 'Malformed SQL dollar-quote delimiter.');
  }
}
assert.equal(insideDollarBody, false, 'SQL dollar-quoted function body is not closed.');

for (const p of [
  'supabase/migrations/20261130_000001_student_approval.sql',
  'supabase/migrations/20261202_000001_registration_hardening.sql',
  'assets/img/favicon.svg',
  'assets/files/accounting-principles-chapter-01.pdf',
  'assets/files/financial-literacy-charter.pdf',
  'assets/files/accounting-course-outline.xlsx',
  'docs/HTECH-LEARN-USER-GUIDE-FA.md'
]) assert.ok(existsSync(new URL('../' + p, import.meta.url)), 'Missing ' + p);

const sandbox = { document:{getElementById:()=>({})}, window:{}, setTimeout, clearTimeout };
sandbox.window = sandbox;
const context = createContext(sandbox);
new Script(lms, {filename:'lms.js'}).runInContext(context);
assert.equal(typeof sandbox.HTechLMS.mount, 'function');


assert.match(html, /auth\.js\?v=20261205-signup-email-check/);
assert.match(auth, /name="email_repeat"/);
const signupCalls = [];
const feedback = {};
const authNodes = { app: {}, 'auth-feedback': feedback, 'auth-submit': {}, 'resend-confirmation': {} };
const authSandbox = createContext({
  document: { getElementById: id => authNodes[id], createElement: () => ({}), head: { appendChild() {} } },
  FormData: class { constructor(values) { this.values = values; } get(k) { return this.values[k]; } },
  signupSpy: async input => { signupCalls.push(input); return { data: { user: { identities: [{}] } } }; }
});
const initLine = '\n  init();\n';
assert.ok(auth.includes(initLine));
new Script(auth.replace(initLine, '\n  globalThis.testSignup = submitAuth;\n  mode = "signup";\n  client = { auth: { signUp: signupSpy } };\n'), { filename: 'auth.js' }).runInContext(authSandbox);
const submitSignup = (email, repeat) => authSandbox.testSignup({
  preventDefault() {},
  currentTarget: { email, email_repeat: repeat, full_name: 'دانشجوی آزمایشی',
    student_code: 'TEST-1', phone: '09123456789', password: 'LocalTest!123', reset() {} }
});
for (const typo of ['gmaile.com', 'gmail.con', 'gmial.com']) {
  await submitSignup('test@' + typo, 'test@' + typo);
  assert.match(feedback.innerHTML, /gmail\.com/);
}
await submitSignup('test@gmail.com', 'different@gmail.com');
assert.match(feedback.innerHTML, /یکسان نیستند/);
await submitSignup('test@university', 'test@university');
assert.match(feedback.innerHTML, /دامنهٔ صحیح/);
assert.equal(signupCalls.length, 0, 'Invalid signup inputs must never reach Supabase.');
await submitSignup('test@gmail.com', 'TEST@GMAIL.COM');
await submitSignup('test@students.example.edu', 'test@students.example.edu');
assert.deepEqual(signupCalls.map(x => x.email), ['test@gmail.com', 'test@students.example.edu']);

console.log('HTech Learn live LMS checks passed.');
