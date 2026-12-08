// اختبار متصفح لتطبيق العضو وشاشة الدخول الموحدة — قراءة فقط.
// يحتاج: عضو اختبار (رقم وظيفي 999901، آخر 4 أرقام من القومي 9999)، وموظف اختبار zz_ui_review مرتبط بملف عضو (لتبديل العرض).
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const OUT = process.argv[2] || '.', BASE = 'http://127.0.0.1:8787/';
const proxy = process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: '127.0.0.1,localhost' } : undefined;
const browser = await chromium.launch({ proxy });
let pass = 0, fail = 0; const ok = (c, m) => { if (c) { pass++; console.log('✓', m); } else { fail++; console.log('✗', m); } };
const errors = [];
const BAD = /undefined|NaN|ليس رقم|\[object Object\]/;
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'ar-EG' });
const p = await ctx.newPage(); p.on('pageerror', e => errors.push(e.message));
const shot = n => p.screenshot({ path: `${OUT}/member-${n}.png`, fullPage: true });

// الدخول الموحد
await p.goto(BASE); await p.waitForSelector('#lf');
ok(!(await p.$('[data-tab]')), 'login: no separate tabs');
ok((await p.textContent('#lfKind')).includes('عضو'), 'login: default member mode');
await p.fill('#lfId', 'admin');
ok((await p.textContent('#lfKind')).includes('الإدارة') && (await p.textContent('#lfSecLbl')).includes('كلمة المرور'), 'login: letters => staff mode');
await p.fill('#lfId', '٩٩٩٩٠١');
ok((await p.inputValue('#lfId')) === '999901', 'login: Arabic digits converted');
ok((await p.textContent('#lfKind')).includes('عضو'), 'login: digits => member mode');
await p.fill('#lfSec', '1234'); await p.click('#lfEye');
ok((await p.getAttribute('#lfSec', 'type')) === 'text', 'login: password toggle');
await p.click('#lf [type=submit]'); await p.waitForSelector('#lerr .alert', { timeout: 15000 });
ok((await p.textContent('#lerr')).length > 5, 'login: Arabic error on wrong secret');
await p.fill('#lfSec', '٩٩٩٩'); await p.click('#lf [type=submit]');
await p.waitForFunction(() => location.hash === '#/home' && document.querySelector('.m-hero'), null, { timeout: 20000 });
await p.waitForTimeout(2500);

// الرئيسية
let t = await p.textContent('.wrap');
ok(t.includes('الوصول السريع') && t.includes('متابعة طلباتي'), 'home: quick actions + tracking');
ok(!/الشكاوى والمقترحات|إفادة عضوية|كشف استفاداتي|بطاقة العضوية الرقمية/.test(t), 'home: no complaints / certificate / statement / card');
ok((await p.$$('.qa-home .qa')).length === 6 && (await p.textContent('.qa-home')).includes('حجز الكتب'), 'home: 6 quick actions incl. books');
const nav = await p.$$eval('.mnav a', a => a.map(x => x.textContent.trim()));
ok(nav.length === 5 && !nav.some(x => x.includes('الشكاوى')), `bottom nav: 5 items without complaints (${nav.join('، ')})`);
ok(!BAD.test(t), 'home: no undefined/NaN'); await shot('home');

for (const [h, n, re] of [['#/services', 'services', /الرعاية الاجتماعية/], ['#/medical', 'medical', /تغطية الأسرة/], ['#/more', 'more', /الشكاوى والمقترحات/],
  ['#/myrequests', 'myrequests', /طلباتي/], ['#/grants', 'grants', /تقديم طلب منحة/], ['#/card', 'card', /بطاقة/]]) {
  await p.goto(BASE + h); await p.waitForTimeout(2500); t = await p.textContent('.wrap');
  ok(re.test(t) && !BAD.test(t), `${n}: renders`); await shot(n);
}
await p.goto(BASE + '#/medical'); await p.waitForTimeout(1500);
ok((await p.$$('[data-med]')).length >= 4, 'medical: reayati sections from config');
await p.click('[data-med]'); await p.waitForTimeout(500);
ok(/رعايتي/.test(await p.textContent('#toast')), 'medical: not-yet-connected message');
await p.goto(BASE + '#/dash'); await p.waitForTimeout(2000);
ok((await p.evaluate(() => location.hash)) === '#/home', 'member cannot open admin dashboard');
await ctx.close();

// موظف مرتبط بملف عضو: تبديل العرض + «تذكرني» مُلغى
const c2 = await browser.newContext({ viewport: { width: 1024, height: 900 }, locale: 'ar-EG' });
const q = await c2.newPage(); q.on('pageerror', e => errors.push(e.message));
await q.goto(BASE); await q.fill('#lfId', 'zz_ui_review'); await q.fill('#lfSec', 'UiRev#2026');
await q.click('.lf-rem input');
await q.click('#lf [type=submit]'); await q.waitForSelector('a[href="#/finance"]', { state: 'attached', timeout: 20000 }); await q.waitForTimeout(2000);
ok(!(await q.evaluate(() => localStorage.getItem('erp_token'))) && !!(await q.evaluate(() => sessionStorage.getItem('erp_token'))), 'remember me off => session storage only');
ok(!!(await q.$('[data-act=viewSwitch]')), 'dual role: switch button shown');
await q.click('[data-act=viewSwitch]'); await q.waitForSelector('.m-hero', { timeout: 15000 });
ok((await q.evaluate(() => location.hash)) === '#/home', 'dual role: switched to member app');
await q.screenshot({ path: `${OUT}/member-dual-desktop.png`, fullPage: false });
await q.click('[data-act=viewSwitch]'); await q.waitForSelector('a[href="#/finance"]', { state: 'attached', timeout: 15000 });
ok((await q.evaluate(() => location.hash)) === '#/dash', 'dual role: back to admin');
await c2.close();
ok(errors.length === 0, 'no JS errors: ' + errors.join(' | '));
await browser.close(); console.log(`\n${pass} نجح · ${fail} فشل`); process.exit(fail ? 1 : 0);
