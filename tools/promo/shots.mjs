import { open, server, MOCK, U, CO, CONTACTS, chromium, BASE } from './lib.mjs';
import { trips } from './trips.mjs';
const NM = 'أحمد محمود';
const fix = o => JSON.parse(JSON.stringify(o, (k, v) => k === 'boardRoleToday' ? null : k === 'board' ? [] : v).replaceAll('عضو تجريبي للاختبار الآلي', NM).replaceAll('خبر تجريبي', 'فتح الحجز لرحلات العمرة').replaceAll('تفاصيل القرار', 'ثلاث رحلات بالتقسيط على 12 شهر'));
const offers = trips.map((t, i) => ({ id: U(601 + i), code: 'X' + i, title: t.title, category: 'عمرة', supplier: t.supplier, status: 'الطلب مقفول', pj_open: true, pj_ended_at: null, contact: '', order_open: null, order_close: null, items: [], myOrders: [], orderCount: 0, notes: JSON.stringify({ ...t.notes, email: '' }) }));
const srv = (a, p) => fix(a === 'BOARD_ME' ? { success: true, board: [], seat: null } : a === 'DEV_OFFERS' ? { success: true, items: offers } : a === 'DEV_PJ_MINE' ? { success: true, items: [] } : a === 'GRT_CO_INFO' ? { ...CO, items: [], contacts: [{ ...CONTACTS[0], name: 'مسئول المنطقة', mine: true, phone: '', email: '', place: 'الدقهلية الأولى' }] } : server(a, p));
const info = {};
const one = async (name, hash, wait, fn) => {
  const x = await open({ hash, wait, srv }); const { p } = x;
  await p.addStyleTag({ content: '.toast{display:none!important}' });
  const nav = await p.evaluate(() => { const n = [...document.querySelectorAll('nav')].find(n => getComputedStyle(n).position === 'fixed'); if (n) n.style.display = 'none'; const h = document.querySelector('header'); return { head: h && h.getBoundingClientRect().height }; });
  info[name] = { ...nav, steps: [] };
  const full = async k => { await p.evaluate(() => document.querySelectorAll('nav').forEach(n => { if (getComputedStyle(n).position === 'fixed') n.style.display = 'none'; })); await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(250); await p.screenshot({ path: `s_${name}_${k}.png`, fullPage: true }); };
  const box = async sel => { const b = await p.locator(sel).first().evaluate(e => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + scrollY + r.height / 2, r.width, r.height]; }); return b.map(Math.round); };
  await fn({ p, full, box, st: v => info[name].steps.push(v) }); info[name].errs = x.errs; await x.b.close();
};
await Promise.all([
  one('home', '#/home', '.wrap', async ({ full, box, st, p }) => { await p.waitForTimeout(800); await full(0); }),
  one('grants', '#/grants', '.sc-hero', async ({ full, box, st, p }) => { await full(0); const tab = p.locator('.sc-hero button', { hasText: 'وفاة' }).first(); st(await tab.evaluate(e => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2].map(Math.round); })); await tab.click(); await p.waitForTimeout(500); await full(1);
    st(await p.locator('text=تقديم طلب صرف للنقابة').first().evaluate(e => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + scrollY + r.height / 2].map(Math.round); })); st(await p.locator('text=المستندات المطلوبة').first().evaluate(e => Math.round(e.getBoundingClientRect().top + scrollY))); }),
  one('umrah', '#/umrah/' + U(601), '.pj-hotel', async ({ full, box, st, p }) => { await full(0); st(await box('.pj-hotel >> nth=1 >> [data-pj] >> nth=1')); await p.click('.pj-hotel >> nth=1 >> [data-pj] >> nth=1'); await full(1); st(await box('[data-step="1"]')); await p.click('[data-step="1"]'); await p.evaluate(() => document.activeElement.blur()); await full(2); st(await box('.pj-result')); }),
  one('medical', '#/medical', '.wrap', async ({ full, p }) => { await p.waitForTimeout(1200); await full(0); }),
]);
console.log(JSON.stringify(info));
// شاشة الدخول: فارغة ثم خانة بعد خانة
const b = await chromium.launch(), c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: 'ar-EG', serviceWorkers: 'block' }), p = await c.newPage();
await c.route(u => !u.href.startsWith(BASE) && /^https?:/.test(u.href), r => r.fulfill({ status: 200, contentType: 'application/json', body: '{"success":true,"items":[]}' }));
await p.goto(BASE); await p.waitForFunction(() => (document.getElementById('nkSplash') || { hidden: true }).hidden); await p.waitForTimeout(800);
const I = p.locator('form input:visible:not([type=checkbox])'); const inputs = await I.evaluateAll(e => e.map(i => { const r = i.getBoundingClientRect(); return [i.name, Math.round(r.left + r.width / 2), Math.round(r.top + scrollY + r.height / 2)]; }));
await p.screenshot({ path: 's_login_0.png' }); const V = ['999901', '1234', '01000000000'];
for (let i = 0; i < 3; i++) { await I.nth(i).fill(V[i]); await p.waitForTimeout(150); await p.screenshot({ path: `s_login_${i + 1}.png` }); }
const g = await p.locator('form [type=submit]').first().boundingBox(); console.log(JSON.stringify({ inputs, g })); await b.close();
