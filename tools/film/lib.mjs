// أساس مشترك لالتقاط شاشات الفيديو: يقرأ البيانات الوهمية من ci-member ويحاكي إجراءات GRT_CO_*
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const REPO = new URL('../../', import.meta.url).pathname;
export const { chromium } = createRequire(REPO)('playwright');
export const BASE = 'http://127.0.0.1:8787/';
export const OUT = './';
const src = readFileSync(REPO + 'test/ci-member.test.mjs', 'utf8');
const part = src.slice(src.indexOf('const D = '), src.indexOf('const unknown = '))
  .replace(/const catalog=[\s\S]*?published:true,rev:1\}\)\);/, 'const catalog=[];');
export const { MOCK, PERSON, FAMILY, ME, TOKEN, U } = new Function(part + '; return { MOCK, PERSON, FAMILY, ME, TOKEN, U };')();
export const T = {
  MARRIAGE: { code: 'MARRIAGE', title: 'منحة الشركة للزواج', amount: 5000, relations: ['العضو', 'ابن', 'ابنة'], active: true,
    rules: ['تُصرف عند زواج الموظف أو الموظفة أو أحد الأبناء.', 'تُصرف مرة واحدة فقط على المرتب.', 'في زواج أحد الأبناء: لو الزوج والزوجة موظفان بالشركة تُصرف لأحدهما فقط.'],
    docs: [{ n: 'صورة قسيمة الزواج' }, { n: 'صورة بطاقة الموظف' }, { n: 'صورة من شيت مرتب حديث' }, { n: 'صورة بطاقة الزوج أو الزوجة' }, { n: 'صورة بطاقات الأولاد أو شهادات ميلادهم', r: ['ابن', 'ابنة'], o: true }, { n: 'إيصال مرافق حديث (مياه أو كهرباء)' }] },
  DEATH: { code: 'DEATH', title: 'منحة الشركة للوفاة', amount: 7000, relations: ['أب', 'أم', 'زوج', 'زوجة', 'ابن', 'ابنة'], active: true,
    rules: ['تُصرف عند وفاة أحد الوالدين أو الزوج أو الزوجة أو أحد الأبناء.', 'تُصرف مرة واحدة فقط على المرتب عن كل حالة.', 'في وفاة أحد الأبناء: لو الزوج والزوجة موظفان بالشركة تُصرف لأحدهما فقط.', 'في وفاة أحد الوالدين: لو هناك شقيقان موظفان بالشركة تُصرف لأحدهما فقط.'],
    docs: [{ n: 'صورة شهادة الوفاة' }, { n: 'صورة بطاقة الموظف' }, { n: 'صورة من شيت مرتب حديث' }, { n: 'صورة شهادة ميلاد الموظف أو الموظفة', r: ['أم'] }, { n: 'صورة بطاقة الزوج أو الزوجة', r: ['زوج', 'زوجة', 'ابن', 'ابنة'], o: true }, { n: 'صورة بطاقات الأولاد أو شهادات ميلادهم', r: ['ابن', 'ابنة'], o: true }, { n: 'إيصال مرافق حديث (مياه أو كهرباء)' }] } };
export const CONTACTS = [
  { id: U(401), name: 'الأستاذ/ مسئول تجريبي', place: 'المنطقة الأولى', places: [], phone: '01000000001', email: 'first@example.com', active: true, sort: 1 },
  { id: U(402), name: 'الأستاذة/ مسئولة تجريبية', place: 'المنطقة الثانية', places: [], phone: '01000000002', whatsapp: '01000000002', email: 'second@example.com', active: true, sort: 2 }];
export const CO = { success: true, types: [T.MARRIAGE, T.DEATH], eligible: true, workplace: 'المنصورة', kin: {}, items: [], contacts: [] };
MOCK.GRT_TYPES = { success: true, eligibleToday: true, isBoardMember: false, items: [
  { code: 'MARRIAGE', name: 'منحة زواج', active: true, deadline_days: 180, relations: ['العضو', 'ابن', 'ابنة'], rates: [{ id: U(501), relation: null, amount: 300, valid_from: '2022-01-01' }] },
  { code: 'DEATH', name: 'منحة وفاة', active: true, deadline_days: 180, relations: ['العضو', 'أب', 'أم', 'ابن', 'ابنة', 'زوج', 'زوجة'], rates: [{ id: U(502), relation: null, amount: 300, valid_from: '2022-01-01' }, { id: U(503), relation: 'زوجة', amount: 500, valid_from: '2022-01-01' }] }] };
export function makeReq(p, extra = {}) {
  const t = T[p.type];
  return { id: U(301), req_no: 'شركة-2026-00001', type_code: p.type, type_name: t.title, event_date: p.event_date, subject_name: p.subject_name || PERSON.full_name, subject_relation: p.relation, amount: t.amount,
    status: 'قيد التجهيز', partner_name: p.partner_name, co_job: p.co_job, co_name: p.co_name, created_at: new Date().toISOString(),
    docs: t.docs.filter(d => !d.r || d.r.includes(p.relation) || d.o).map(d => ({ name: d.n, opt: !!(d.r && !d.r.includes(p.relation)), ready: false })),
    person: { full_name: PERSON.full_name, job_id: PERSON.job_id, workplace: 'المنصورة', phone: PERSON.phone, gender: PERSON.gender, job_title: PERSON.job_title }, ...extra };
}
export function server(a, p) {
  if (a === 'GRT_CO_INFO') return CO;
  if (a === 'GRT_REQ_DOCS') {
    const child = /ابن/.test(p.relation), L = ['شيت مفردات مرتب حديث للعضو', 'صورة البطاقة الشخصية للعضو'];
    if (p.type === 'DEATH') { L.push('صورة شهادة الوفاة'); if (p.relation === 'أم') L.push('صورة شهادة ميلاد العضو'); if (/زوج/.test(p.relation)) L.push('صورة قسيمة الزواج'); }
    else { L.push('صورة قسيمة الزواج للحالة'); if (child) L.push('صورة بطاقة الابن أو الابنة المتزوجة'); }
    return { success: true, docs: L };
  }
  if (a === 'GRT_CO_APPLY') { const q = makeReq(p); CO.items = [q]; return { success: true, request: q }; }
  if (a === 'GRT_CO_DOCS') { const q = { ...CO.items[0] }; q.docs = q.docs.map((d, i) => ({ ...d, ready: p.ready.includes(i) })); q.status = q.docs.every(d => d.opt || d.ready) ? 'جاهز للتقديم' : 'قيد التجهيز'; CO.items = [q]; return { success: true, request: q }; }
  if (a === 'GRT_CO_STATUS') { const q = { ...CO.items[0], status: p.status }; if (p.status === 'مصروف') q.paid_on = p.date; else q.submitted_on = p.date; CO.items = [q]; return { success: true, request: q }; }
  return MOCK[a] || { success: true, items: [] };
}
export async function open({ theme = 'light', width = 390, kind = 'member', hash = '#/grants', srv = server, wait = '.sc-hero', scale = 2, h = 844 } = {}) {
  const errs = [], sent = [], b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width, height: h }, deviceScaleFactor: scale, locale: 'ar-EG', serviceWorkers: 'block' });
  await ctx.addInitScript(([t, tok, k]) => {
    if (sessionStorage.getItem('x')) return;
    sessionStorage.setItem('x', '1'); localStorage.setItem('nk-theme', t); localStorage.setItem('erp_token', tok); localStorage.setItem('erp_kind', k);
  }, [theme, TOKEN, kind]);
  await ctx.route(u => u.href.includes('/functions/v1/erp-api'), r => {
    const d = JSON.parse(r.request().postData() || '{}'); if (/^GRT_/.test(d.action)) sent.push([d.action, d.payload]);
    r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(srv(d.action, d.payload || {})) });
  });
  await ctx.route(u => !u.href.startsWith(BASE) && !u.href.includes('/functions/v1/erp-api') && /^https?:/.test(u.href),
    r => r.fulfill({ status: 200, contentType: /css/.test(r.request().url()) ? 'text/css' : 'text/plain', body: '' }));
  const p = await ctx.newPage();
  p.on('pageerror', e => errs.push('pageerror ' + e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); });
  await p.goto(BASE + hash); await p.waitForSelector(wait, { timeout: 20000 });
  await p.waitForFunction(() => (document.getElementById('nkSplash') || { hidden: true }).hidden); await p.waitForTimeout(500);
  const shot = async n => { await p.evaluate(() => { scrollTo(0, 0); document.querySelectorAll('nav').forEach(x => { if (getComputedStyle(x).position === 'fixed') x.style.visibility = 'hidden'; }); document.querySelectorAll('.toast').forEach(x => { x.style.visibility = 'hidden'; }); }); await p.waitForTimeout(250); await p.screenshot({ path: `${OUT}care-${theme}-${n}.png`, fullPage: true }); };
  const over = () => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  return { b, ctx, p, errs, sent, shot, over };
}
