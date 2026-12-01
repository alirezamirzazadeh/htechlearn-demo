import { readFileSync, existsSync } from 'node:fs';
import { Script, createContext } from 'node:vm';
import assert from 'node:assert/strict';

const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const html = read('index.html');
const auth = read('assets/js/auth.js');
const lms = read('assets/js/lms.js');
const css = read('assets/css/lms.css');
const sql = read('supabase/migrations/20261201_000001_htech_lms_core.sql');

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

assert.match(sql, /create table if not exists public\.class_enrollments/);
assert.match(sql, /create table if not exists public\.materials/);
assert.match(sql, /create table if not exists public\.assignment_submissions/);
assert.match(sql, /alter table public\.classes enable row level security/);
assert.match(sql, /htech_lms_protect_assignment_grade/);
assert.match(sql, /htech_lms_storage_insert/);
assert.match(sql, /m\\.storage_path = storage\\.objects\\.name/);
assert.match(sql, /m\\.is_published = true/);
assert.match(sql, /storage\\.foldername\\(name\\)\\)\\[3\\] = auth\\.uid\\(\\)::text/);
assert.match(sql, /public = false/);
assert.match(sql, /htech_lms_exam_is_open/);
assert.match(sql, /materials_content_check/);
assert.match(sql, /htech_lms_validate_enrollment/);
assert.match(sql, /ظرفیت این کلاس تکمیل شده است/);
assert.match(sql, /closes_at is null or opens_at is null or closes_at > opens_at/);
const sqlLines = sql.split('\n');
assert.ok(!sqlLines.includes('as $'), 'SQL function bodies must use a valid dollar-quote delimiter.');
assert.ok(!sqlLines.includes('$;'), 'SQL function bodies must close with a valid dollar-quote delimiter.');
assert.equal(sqlLines.filter(line => line === 'as $$').length,
  sqlLines.filter(line => line === '$$;').length,
  'SQL dollar-quoted function bodies must be balanced.');

for (const p of [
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

console.log('HTech Learn live LMS checks passed.');
