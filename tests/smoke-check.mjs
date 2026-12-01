import { readFileSync, existsSync } from 'node:fs';
import { Script, createContext } from 'node:vm';
import assert from 'node:assert/strict';
const root = new URL('../', import.meta.url);
const read = (p) => readFileSync(new URL(p, root), 'utf8');
const html = read('index.html');
const css = read('assets/css/app.css');
const app = read('assets/js/app.js');
const data = read('assets/js/demo-data.js');
assert.match(html, /assets\/css\/app\.css/);
assert.match(html, /assets\/js\/demo-data\.js/);
assert.match(html, /assets\/js\/app\.js/);
assert.ok(css.includes('body.dark'));
assert.ok(app.includes('function examsPage'));
assert.ok(app.includes('function messagesPage'));
assert.ok(app.includes('function notesPage'));
assert.ok(app.includes('function assistantPage'));
assert.ok(app.includes('function resourceFilesSection'));
assert.ok(app.includes('accounting-principles-chapter-01.pdf'));
assert.ok(app.includes('financial-literacy-charter.pdf'));
assert.ok(app.includes('accounting-course-outline.xlsx'));
assert.ok(data.includes('دانشگاه تهران'));
new Script(data, { filename: 'demo-data.js' });
new Script(app, { filename: 'app.js' });
for (const p of ['assets/img/favicon.svg','docs/GITHUB-PAGES-FA.md','docs/DEMO-GUIDE-FA.md','docs/REQUIREMENTS-MAP-FA.md','docs/LIMITATIONS-FA.md','docs/CLASS-MATERIALS-FA.md','assets/files/accounting-principles-chapter-01.pdf','assets/files/financial-literacy-charter.pdf','assets/files/accounting-course-outline.xlsx','.nojekyll']) assert.ok(existsSync(new URL(p, root)), `Missing ${p}`);

const sandbox = {
  localStorage: { getItem: () => null, setItem: () => {} },
  document: { addEventListener: () => {}, querySelector: () => ({ innerHTML: '' }), body: { classList: { toggle: () => {} } } },
  setTimeout, clearTimeout, console
};
const context = createContext(sandbox);
new Script(data, { filename: 'demo-data.js' }).runInContext(context);
new Script(app, { filename: 'app.js' }).runInContext(context);
const studentResources = new Script("role='student'; resourceFilesSection()").runInContext(context);
assert.equal((studentResources.match(/class="card resource-card"/g) || []).length, 3,
  'Student should see the three lesson-one attachments after the first session is held.');
assert.match(studentResources, /accounting-principles-chapter-01\.pdf/);
assert.match(studentResources, /financial-literacy-charter\.pdf/);
assert.match(studentResources, /accounting-course-outline\.xlsx/);

console.log('HTech Learn demo package checks passed.');
