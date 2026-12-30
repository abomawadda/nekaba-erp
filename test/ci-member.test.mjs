// اختبار شاشات العضو آلياً في CI — بلا خادم حقيقي ولا بيانات شخصية:
// كل استدعاءات C.API (erp-api) تُعترض وتُرد ببيانات وهمية، وتُفتح أهم شاشات العضو بوضعين (فاتح/داكن) على مقاس موبايل.
// يفشل عند أي pageerror أو خطأ console، ويحفظ لقطات الشاشة في مجلد OUT (يُرفع artifact في GitHub Actions).
// التشغيل: cd web && python3 -m http.server 8787 &  ثم  node test/ci-member.test.mjs [مجلد_اللقطات]
import { createRequire } from 'node:module';
import { mkdirSync,readFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const BASE = process.env.BASE || 'http://127.0.0.1:8787/';
const OUT = process.argv[2] || 'ui-shots';
mkdirSync(OUT, { recursive: true });

// ───── بيانات وهمية (أرقام من النطاقات الآمنة في tools/ci_check.py) ─────
const D = (n = 0) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
const U = n => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const TOKEN = Buffer.from(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 86400 })).toString('base64url') + '.ci';
const PERSON = {
  id: U(1), full_name: 'عضو تجريبي للاختبار الآلي', job_id: '999901', national_id: '29900000001234', insurance_no: '123',
  phone: '01000000001', phone2: null, whatsapp: null, email: 'test@example.com', address: 'المنصورة', gender: 'ذكر',
  birth_date: '1990-01-01', birth_gov: 'الدقهلية', hire_date: '2012-03-01', retirement_date: '2050-01-01',
  job_title: 'مهندس', grade: 'الأولى', workplace: 'سنترال المنصورة', union_org: 'اللجنة النقابية', member_state: 'عامل',
  person_type: 'عضو', monthly_dues: 10, qualification: 'بكالوريوس', specialization: 'اتصالات', marital_status: 'متزوج',
  blood_type: null, special_needs: null, chronic: [], courses: [], languages: [], higher_quals: [], has_photo: false,
  photo_path: null, photo_status: null, photo_note: null, gov: null, district: null, faculty: null, university: null,
  grad_year: null, school_type: null, emergency: null, created_at: D(-900), updated_at: D(-10),
};
const FAMILY = [{ id: U(11), full_name: 'زوجة تجريبية', relation: 'زوجة', birth_date: '1992-05-05', national_id: null, gender: 'أنثى' },
  { id: U(12), full_name: 'ابن تجريبي', relation: 'ابن', birth_date: '2016-09-01', national_id: null, gender: 'ذكر' }];
const ME = {
  success: true, app: 'member', username: null, roles: ['MEMBER'], roleNames: [], mustChange: false,
  perms: { 'grants.request': null, 'profile.self.edit': null, 'profile.self.view': null, 'activities.book.self': null },
  profile: {
    person: PERSON, family: FAMILY, board: [{ role: 'عضو مجلس إدارة', term: 'دورة تجريبية', from_date: '2022-06-01', to_date: null, join_method: 'انتخاب' }], periods: [], requests: [], movements: [], fam_pending: [],
    pcomp: { pct: 80, missing: [{ field: 'blood_type', label: 'فصيلة الدم' }] }, completeness: { missing: ['فصيلة الدم'], percent: 80 },
    sec_upd: { edu: D(-30), job: D(-30), health: D(-30), contact: D(-30), personal: D(-30) }, eligibleToday: true, boardRoleToday: 'عضو مجلس إدارة',
  },
};
const ACT = { id: U(21), code: 'ACT-1', kind: 'رحلة يوم', books: false, title: 'رحلة تجريبية إلى الإسكندرية', status: 'مفتوح للحجز',
  location: 'الإسكندرية', capacity: 50, seatsLeft: 12, start_date: D(20), end_date: null, booking_close: D(10), decision: null,
  myBooks: null, myStatus: null, memberPrice: 150 };
const BOOKING = { id: U(31), booking_no: 'BK-0001', status: 'مؤكد', total: 300, paid: 300, subsidy: 100, refunded: 0, direct_paid: 0,
  person_id: U(1), activity_id: ACT.id, created_at: D(-3), hold_until: null, waitlistNo: null, waitlist_at: null, priority_at: null,
  booked_by: null, cancel_reason: null, cancelPolicy: null, refundPctNow: 100, eve_reminded_at: null, eligible: true, payments: [],
  person: { full_name: PERSON.full_name, job_id: PERSON.job_id, phone: PERSON.phone },
  activity: { id: ACT.id, title: ACT.title, status: ACT.status, start_date: ACT.start_date, whatsapp_link: null, meeting_points: [] },
  people: [{ seq: 1, full_name: PERSON.full_name, relation: 'العضو', category: 'عضو', price: 150, full_price: 250, takes_seat: true, seat_no: 7,
    age: null, notes: '', phone: null, attended: false, attended_at: null, attended_by: null, national_id: null, attend_method: null, family_member_id: null }] };
const NTF = { success: true, unread: 1, tasks: [], items: [
  { id: 2, at: D(-1) + 'T09:00:00', kind: 'activity', title: 'تم تأكيد حجزك', body: 'حجز رحلة تجريبية مؤكد.', link: '#/mytrips', unread: true },
  { id: 1, at: D(-5) + 'T12:00:00', kind: 'news', title: 'خبر جديد', body: 'نص تجريبي.', link: '#/home', unread: false }] };
// عضو مجلس الإدارة (وحدة «مجلس الإدارة» — BOARD_ME)
const BOARD_ME = { success: true,
  seat: { role: 'عضو مجلس إدارة', from_date: '2022-06-01', join_method: 'انتخاب', cand: { votes: 300, rank: 3, position: 'عضو', result: 'فائز أصلي' } },
  term: { title: 'دورة تجريبية 2022 - 2027', start_date: '2022-06-01', end_date: D(380), election_date: '2022-05-30', target_seats: 11, days_left: 380 },
  board: [{ full_name: 'رئيس تجريبي', role: 'رئيس المجلس', from_date: '2022-06-01', join_method: 'انتخاب', me: false },
    { full_name: PERSON.full_name, role: 'عضو مجلس إدارة', from_date: '2022-06-01', join_method: 'انتخاب', me: true }],
  meetings: [{ id: U(41), no: 3, title: 'اجتماع قادم', kind: 'عادي', date: D(5), time: '10:00', venue: 'مقر اللجنة', status: 'مجدول', agenda: ['اعتماد المحضر', 'خطة الأنشطة'], present: 0, seats: 10, mine: null, decisions: 0, allowance: null },
    { id: U(42), no: 2, title: 'اجتماع منعقد', kind: 'عادي', date: D(-20), time: '10:00', venue: 'مقر اللجنة', status: 'منعقد', agenda: null, present: 9, seats: 10, mine: 'حاضر', decisions: 2, allowance: 75 },
    { id: U(43), no: 1, title: 'اجتماع سابق', kind: 'طارئ', date: D(-60), time: null, venue: null, status: 'منعقد', agenda: null, present: 8, seats: 10, mine: 'غائب بعذر', decisions: 1, allowance: null }],
  decisions: [{ id: U(51), no: '2/1', date: D(-20), meeting_no: 2, text: 'اعتماد خطة رحلة تجريبية', category: 'دعم نشاط', amount: 5000, for: 9, against: 0, abstain: 0, status: 'معتمد', exec_status: 'قيد التنفيذ', due_date: D(10), executed_at: null, assignee: PERSON.full_name, follow_up: 'جاري الحجز', mine: true },
    { id: U(52), no: '1/1', date: D(-60), meeting_no: 1, text: 'قرار إداري تجريبي', category: 'إداري', amount: null, for: 8, against: 0, abstain: 0, status: 'معتمد', exec_status: 'منفّذ', due_date: null, executed_at: D(-50), assignee: null, follow_up: null, mine: false }],
  duesByYear: [
    { year: null, sessions: 3, attendance: 225, transport: 150, hospitality: 65, total: 440 },
    { year: 2026, sessions: 2, attendance: 150, transport: 0, hospitality: 45, total: 195, details: [
      { type: 'attendance', date: '2026-02-01', description: 'اجتماع رقم ٣١', amount: 75 },
      { type: 'hospitality', date: '2026-02-01', description: 'ضيافة اجتماع المجلس', amount: 45, basis: 'تسوية فبراير' },
      { type: 'attendance', date: '2026-01-04', description: 'اجتماع رقم ٣٠', amount: 75 }] },
    { year: 2025, sessions: 1, attendance: 75, transport: 150, hospitality: 20, total: 245, details: [
      { type: 'attendance', date: '2025-12-07', description: 'اجتماع رقم ٢٩', amount: 75 },
      { type: 'transport', date: '2025-12-07', description: 'بدل انتقال', amount: 150, basis: 'تسوية ديسمبر' },
      { type: 'hospitality', date: '2025-12-07', description: 'ضيافة اجتماع المجلس', amount: 20 }] }
  ],
  allowances: [{ year: 2026, count: 1, total: 75 }, { year: 2025, count: 10, total: 750 }],
  candidates: [{ full_name: 'رئيس تجريبي', position: 'رئيس', votes: 400, rank: 1, result: 'فائز أصلي', me: false },
    { full_name: PERSON.full_name, position: 'عضو', votes: 300, rank: 3, result: 'فائز أصلي', me: true }] };
const L = (...v) => v.map(value => ({ value, parent: null }));
// اختبار بيانات النشرة التي يحمّلها الخادم عند التأسيس.
const catalog=readFileSync(new URL('../supabase/migrations/20261217_271_telecom_pj_notify.sql',import.meta.url),'utf8')
  .split('\n').filter(x=>x.startsWith("('")).map((line,i)=>({id:U(220+i),kind:line.split("'")[1],info:JSON.parse(line.split("'")[3]),published:true,rev:1}));
const MOCK = {
  DEV_NET_LIST:{success:true,catalog},
  DEV_PJ_MINE:{success:true,items:[]},
  DEV_OFFERS:{success:true,items:[
    {id:U(213),pj_open:false,pj_ended_at:'2026-12-30T10:00:00Z',category:'عمرة',status:'الطلب مقفول',title:'عمرة منتهية',supplier:'جهة اختبار',notes:JSON.stringify({pilgrimage:1,pct:25,months:12,prices:[['رباعي',40000]],days:15,depart:'2026-12-27',includes:'الطيران'})},
    {id:U(212),pj_open:true,category:'عمرة',status:'الطلب مقفول',title:'عمرة بفندقين',supplier:'جهة اختبار',notes:JSON.stringify({pilgrimage:1,pct:null,email:'trips@example.com',months:12,depart:'2099-01-28',depart_label:'20 شعبان 1448 هـ',days:'شهر كامل',includes:'الطيران',
      hotels:[{name:'فندق أ',access:'الوصول للحرم بالباص'},{name:'فندق ب',access:'900 متر مشي للحرم'}],prices:[['فندق أ — رباعي',45500,0,'رباعي'],['فندق أ — ثنائي',54900,0,'ثنائي'],['فندق ب — رباعي',50400,1,'رباعي']]})},
    {id:U(211),pj_open:true,category:'عمرة',status:'الطلب مقفول',title:'عمرة تجريبية',supplier:'جهة اختبار',notes:JSON.stringify({pilgrimage:1,pct:25,months:12,prices:[['رباعي',46950],['ثنائي',59250]],days:15,depart:'27 ديسمبر',includes:'الطيران'})}]},
  LOGIN_MEMBER: { success: true, token: TOKEN, kind: 'member' },
  GET_ME: ME,
  GET_LISTS: { success: true, lists: { relation: L('زوج', 'زوجة', 'ابن', 'ابنة'), marital_status: L('أعزب', 'متزوج'), blood_type: L('A+', 'O+'),
    grade: L('الأولى'), job_title: L('مهندس'), workplace: L('سنترال المنصورة'), qualification: L('بكالوريوس'), governorate: L('الدقهلية') } },
  BEN_MY: { success: true, benefits: { total: 450, byKind: { دعم: 450 }, byNature: { نقدي: 450 }, byYear: [{ year: 2026, total: 450 }],
    items: [{ ref: 'R-1', date: D(-60), kind: 'دعم', nature: 'نقدي', source: 'رحلة', category: 'نشاط', basis: 'عضو', notes: 'دعم رحلة', amount: 450, union_org: '', board_role: '' }] } },
  ACT_MY_BOOKINGS: { success: true, items: [BOOKING] },
  ACT_LIST: { success: true, items: [ACT, { ...ACT, id: U(22), title: 'إفطار رمضان التجريبي', kind: 'إفطار', status: 'انتهى', start_date: D(-40), booking_close: D(-45), seatsLeft: 0 }] },
  ACT_GET: { success: true, activity: { ...ACT, notes: null, description: 'وصف تجريبي للرحلة.', phases: [], program: [], invitees: [], supervisors: [], boardMembers: [],
    prices: [{ label: 'عضو', applies_to: 'عضو', max_age: null, price: 150, full_price: 250 }], cancel_policy: [{ refund_pct: 100, days_before: 7 }],
    eligible: true, myBooking: null, max_companions: 3, meeting_points: [], hold_hours: 48, support_amount: 100, no_fund: false, open_to_retired: false,
    booking_open: D(-5), books_term: '', created_at: D(-10), created_by: 'admin', decision_id: null, whatsapp_link: null, roll_closed_at: null, roll_closed_by: null } },
  GRT_MY: { success: true, items: [] },
  // الرعاية الاجتماعية: منحة الشركة (GRT_CO_*) ومنحة النقابة
  GRT_TYPES: { success: true, eligibleToday: true, isBoardMember: false, items: [
    { code: 'MARRIAGE', name: 'منحة زواج', active: true, deadline_days: 180, relations: ['العضو', 'ابن', 'ابنة'], rates: [{ relation: null, amount: 300 }] },
    { code: 'DEATH', name: 'منحة وفاة', active: true, deadline_days: 180, relations: ['العضو', 'أب', 'أم', 'زوج', 'زوجة', 'ابن', 'ابنة'], rates: [{ relation: null, amount: 300 }] }] },
  GRT_REQ_DOCS: { success: true, docs: ['شيت مفردات مرتب حديث للعضو', 'صورة البطاقة الشخصية للعضو'] },
  GRT_CO_INFO: { success: true, eligible: true, workplace: 'المنصورة', items: [], kin: { child: { name: 'زوجة تجريبية', job: '999902' } },
    contacts: [{ id: U(401), name: 'مسئول تجريبي', job: 'الرعاية الاجتماعية', place: 'منطقة تجريبية', places: ['المنصورة'], mine: true, phone: '0500000000', email: 'care@example.com', address: 'شارع تجريبي' }],
    types: [{ code: 'MARRIAGE', title: 'منحة الشركة للزواج', amount: 5000, relations: ['العضو', 'ابن', 'ابنة'], rules: ['تُصرف مرة واحدة فقط'], docs: [{ n: 'صورة قسيمة الزواج' }, { n: 'صورة من شيت مرتب حديث' }] },
      { code: 'DEATH', title: 'منحة الشركة للوفاة', amount: 7000, relations: ['أب', 'أم', 'زوج', 'زوجة', 'ابن', 'ابنة'], rules: ['تُصرف مرة واحدة فقط'], docs: [{ n: 'صورة شهادة الوفاة' }, { n: 'صورة شهادة ميلاد الموظف أو الموظفة', r: ['أم'] }] }] },
  GRT_CO_APPLY: { success: false, message: 'سبق تقديم طلب منحة الشركة لنفس الواقعة' },
  NEWS_LIST: { success: true, canManage: false, items: [
    { category: 'تهنئة', title: 'تهنئة تجريبية', active: true },
    { category: 'قرار', title: 'خبر تجريبي', body: 'تفاصيل القرار', published_at: D(), pinned: true, active: true }
  ] },
  PROMO_MY: { success: true, me: null, won: null, round: null },
  NTF_MINE: { success: true, items: [] },
  NTF_LIST: NTF,
  NTF_READ: { success: true },
  BOARD_ME,
  BOARD_DEC_EXEC: { success: true },
  BVOTE_HOME: { success: true, isVoter: true, canManage: false, role: 'عضو مجلس إدارة', pending: 1, meetings: [] },
  DVB_OFFERS: { success: true, items: [] }, DVB_MY: { success: true, items: [] },
  ACT_ATT_MINE: { success: true, items: [] },
  POLL_LIST: { success: true, items: [], eligible: null, canManage: false },
  RET_MINE: { success: true, state: 'بعيد', days: 8000, months: 270, window: false, docs: [], docs_done: [], benefits: [], farewell: null, ret_date: PERSON.retirement_date, canManage: false },
  SOC_HOME: { success: true, mgr: false, feed: [], mates: [], today: D(), pending: null, signers: { chair: '', treasurer: '' },
    me: { name: PERSON.full_name, wp: PERSON.workplace, job: PERSON.job_title, hire: PERSON.hire_date, bday: false, anniv: null, greets: 0, hidden: false } },
};
const unknown = new Set();

// ───── التشغيل ─────
const b = await chromium.launch();
const errs = [];
let pass = 0;
const ok = (name, cond) => { console.log(cond ? '✓' : '✗', name); if (cond) pass++; else errs.push('فشل: ' + name); };

async function ctxFor(theme, loggedIn) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, locale: 'ar-EG', serviceWorkers: 'block',
    colorScheme: theme === 'dark' ? 'dark' : 'light' });
  await ctx.addInitScript(([t, tok, li]) => {
    try { if (!sessionStorage.getItem('ci_init')) { sessionStorage.setItem('ci_init', '1'); localStorage.clear();
      localStorage.setItem('nk-theme', t); if (li) { localStorage.setItem('erp_token', tok); localStorage.setItem('erp_kind', 'member'); } } } catch (_) {}
  }, [theme, TOKEN, loggedIn]);
  // الخادم الوهمي
  await ctx.route(u => u.href.includes('/functions/v1/erp-api'), async route => {
    let action = '?'; try { action = JSON.parse(route.request().postData() || '{}').action; } catch (_) {}
    if (!MOCK[action]) unknown.add(action);
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(MOCK[action] || { success: true, items: [] }) });
  });
  // لا شبكة خارجية في الاختبار (الخطوط وغيرها) — رد فارغ بدل الفشل حتى لا تظهر أخطاء تحميل لا علاقة لها بالكود
  await ctx.route(u => !u.href.startsWith(BASE) && !u.href.includes('/functions/v1/erp-api') && /^https?:/.test(u.href),
    route => route.fulfill({ status: 200, contentType: /css/.test(route.request().url()) ? 'text/css' : 'text/plain', body: '' }));
  const p = await ctx.newPage();
  const tag = () => `${theme} ${(p.url().split('#')[1] || '/')}`;
  p.on('pageerror', e => errs.push(`[${tag()}] pageerror: ${e.message}`));
  p.on('console', m => { if (m.type() === 'error') errs.push(`[${tag()}] console: ${m.text()}`); });
  return { ctx, p };
}
// جاهزة = لا مؤشر تحميل ولا شاشة البداية (splash.js) فوق الواجهة
const settle = p => p.waitForFunction(() => !document.querySelector('#app .spin') && (document.getElementById('nkSplash') || { hidden: true }).hidden, null, { timeout: 15000 }).then(() => p.waitForTimeout(400));
const shot = (p, theme, name) => p.screenshot({ path: `${OUT}/${theme}-${name}.png`, fullPage: true });
const noJunk = async (p, name) => { const t = await p.textContent('#app'); ok(`${name}: لا undefined/NaN/[object Object]`, !/undefined|NaN|\[object Object\]/.test(t)); };

for (const theme of ['light', 'dark']) try {
  // 1) الدخول (من الشاشة الفعلية: رقم وظيفي + آخر 4 من القومي + موبايل)
  {
    MOCK.SOC_HOME.me.bday = true;
    MOCK.SOC_HOME.me.anniv = theme === 'dark' ? 25 : null;
    const { ctx, p } = await ctxFor(theme, false);
    await p.goto(BASE); await p.waitForSelector('#lfId', { timeout: 20000 });
    ok(`[${theme}] الوضع مطبّق`, (await p.getAttribute('html', 'data-theme')) === theme);
    await settle(p); await shot(p, theme, '01-entry');
    await p.waitForSelector('#lf');
    await shot(p, theme, '02-login');
    await p.fill('#lfId', '999901'); await p.fill('#lfSec', '1234');
    if (await p.$('#lf [name=mobile]')) await p.fill('#lf [name=mobile]', '01000000001');
    await p.click('#lf [type=submit]');
    await p.waitForFunction(() => location.hash === '#/home' && document.querySelector('.hm-nm'), null, { timeout: 15000 }).catch(() => {});
    ok(`[${theme}] الدخول يفتح الرئيسية`, (await p.evaluate(() => location.hash)) === '#/home' && !!(await p.$('.hm-nm')));
    await settle(p);
    ok('الرئيسية دون مناسبات أو تبويبات قديمة', !await p.$('.oc-pin,.oc-mate,.bd-view,.hm-tabs-c,.hm-quick [href="#/summer"]'));
    await p.goto(BASE + '#/occasions');
    await p.waitForSelector('.bd-art img', { timeout: 10000 });
    ok(`[${theme}] بطاقة الميلاد جاهزة للحفظ`, await p.$eval('.bd-art img', img =>
      img.naturalWidth === 1080 && img.naturalHeight === 1350 && img.getBoundingClientRect().right <= innerWidth));
    if (theme === 'dark') {
      await p.click('[data-other]');
      await p.waitForSelector('.bd-art img[alt*="العطاء"]');
      await shot(p, theme, 'anniversary');
    }
    await p.click('.bd-view [data-close]');
    await p.click('[data-ocard=bday]');
    await p.waitForSelector('.bd-art img');
    await shot(p, theme, 'birthday');
    MOCK.SOC_HOME.me.bday = false;
    MOCK.SOC_HOME.me.anniv = null;
    await ctx.close();
  }
  // 2) الشاشات بعد الدخول
  const { ctx, p } = await ctxFor(theme, true);
  await p.goto(BASE + '#/home'); await p.waitForSelector('.hm-nm', { timeout: 20000 }); await settle(p);
  ok(`[${theme}] الرئيسية: اسم العضو ظاهر`, (await p.textContent('#app')).includes('عضو'));
  ok(`[${theme}] الرئيسية: اختصار مجلس الإدارة في «أدواتك» لعضو المجلس`, !!(await p.$('.hm-tools a[href="#/myboard"]')));
  await noJunk(p, `[${theme}] الرئيسية`); await shot(p, theme, '03-home');
  const quick = await p.textContent('.hm-quick');
  ok('خدمات العضو والدرجة الوظيفية', await p.locator('.hm-quick > *').count() === 8 &&
    ['الرعاية الطبية', 'الرعاية الاجتماعية', 'الإنترنت والموبايل'].every(label => quick.includes(label)) && (await p.innerText('.hm-job')).includes(PERSON.grade));
  ok('نوع النقابة وحالة الدعم من ملف العضو', (await p.innerText('.hm-union')).includes(PERSON.union_org) &&
    await p.innerText('.hm-tags .hm-number + b') === (ME.profile.eligibleToday ? 'مستحق للدعم' : 'غير مستحق للدعم'));
  ok('استبعاد التهاني من موجز الأخبار', await p.locator('[data-hnews]').count() === 1);
  await p.click('[data-hnews="0"]');
  ok('فتح الخبر دون مغادرة الرئيسية', (await p.innerText('.hn-detail')).includes('تفاصيل القرار') && p.url().endsWith('#/home'));
  await p.click('#modal [data-mclose]');
  await p.click('.hm-quick a[href="#/telecom"]');
  await p.waitForSelector('#netPlans button');
  ok("كل الباقات المنزلية",await p.locator("[data-net-plan]").count()===18);
  await p.fill("#netNeed","١٧٠");
  ok("الترقية أوفر من إضافة 20 جيجا",(await p.innerText("#netResult")).includes("193.70"));
  await p.fill("#netNeed","4000");
  ok("سعة غير متاحة",!await p.isVisible("[data-net-use]"));
  await p.click('[data-net-plan="0"]');
  ok("بطاقة الدعم",await p.isVisible("#netHero") && (await p.innerText("#netSummary")).includes("165.00"));
  ok('سعر أول خط', (await p.innerText('#netSummary')).includes('131.40'));
  await p.click('[data-net-rate="2"]');
  ok('سعر ثاني خط', (await p.innerText('#netSummary')).includes('231.40'));
  await p.click('[data-net-rate="0"]');
  ok('سعر الجمهور', (await p.innerText('#netSummary')).includes('296.40'));
  await p.click('[data-net-rate="1"]');
  await p.click('.net-pair summary');
  await p.selectOption('#netLine1','8');
  ok('دعم خطين مختلفين', (await p.innerText('#netPair')).includes('523.00'));
  await p.click('.net-pair summary');
  await p.click('#netData [data-index="1"]');
  await p.click('#netGames [data-index="3"]');
  ok("التوفير الشهري للإضافة المستقلة", (await p.innerText("#netSaving")).includes("6.10") && !await p.locator("#netTotal").count());
  await p.click('#netData [data-index="1"]');
  await p.click('#netGames [data-index="3"]');
  ok("إلغاء الإضافات",!await p.isVisible("#netAdvice"));
  await p.click('[data-speed="200"] summary');
  await p.click('[data-net-plan="17"]');
  ok('باقة ماكس', (await p.innerText('#netSummary')).includes('1991.50'));
  await p.click('[data-net-tab="mobile"]');
  ok('سعر جولد 600', (await p.innerText('#wgQuote')).includes('452'));
  await p.click('[data-wg-tier="2300"]');
  await p.click('[data-wg-plan="15"]');
  ok('سعر جولد 2300 والتوفير', (await p.innerText('#wgQuote')).includes('2246') && (await p.innerText('#wgQuote')).includes('1525'));
  await p.click('[data-wg-mode="public"]');
  ok('جولد 300 للجمهور دون كود الموظف', (await p.innerText('#wgQuote')).includes('300 جنيه') && !await p.isVisible('#wgSteps'));
  await p.click('[data-wg-tier="1200"]');
  await p.click('[data-wg-plan="14"]');
  ok('ترقية 400 جيجا ومزايا فئة 1200', (await p.innerText('#wgQuote')).includes('1385') && (await p.innerText('#wgQuote strong')).includes('1720') && (await p.innerText('#wgFacts')).includes('TOD HD'));
  await p.selectOption('#wgCompare','0');
  ok('مقارنة فئة 300 قبل الضريبة فقط', (await p.innerText('#wgDiff .net-delta')).includes('قبل الضريبة'));
  await p.selectOption('#wgCompare','5');
  ok('مقارنة الجمهور شامل الضريبة', (await p.innerText('#wgDiff .net-delta')).includes('شامل الضريبة'));
  await p.click('[data-wg-mode="staff"]');
  ok('استرجاع اختيار عرض الموظفين', (await p.innerText('#wgQuote')).includes('2246') && !await p.isVisible('[data-wg-tier="300"]'));
  await p.click("[data-net-tab=business]");
  ok("باقات أعمال Value",await p.locator(".wb-list:visible article").count()===5 && (await p.innerText(".wb-list:visible")).includes("571.17"));
  await p.click("[data-wb=Internet]");
  ok("إنترنت الأعمال",await p.locator(".wb-list:visible article").count()===4 && (await p.innerText(".wb-list:visible")).includes("421.27"));
  await p.click('[data-net-tab="home"]');
  ok('الحفاظ على اختيار الإنترنت المنزلي', (await p.innerText('#netSummary')).includes('1991.50'));
  await p.goto(BASE+'#/umrah');
  await p.waitForSelector('.pj-tile');
  ok('قائمة الرحلات: المفتوحة أولاً ثم المنتهية',(await p.$$eval('.pj-tile',e=>e.map(x=>x.classList.contains('ended')))).join()==='false,false,true');
  ok('حالة انتهى الحجز',(await p.innerText('.pj-tile.ended')).includes('انتهى الحجز'));
  await p.click('.pj-tile.ended'); await p.waitForSelector('.pj-ended');
  ok('لا حجز على رحلة منتهية',await p.locator('.pj-book').count()===0 && await p.locator('.pj-count').count()===0);
  await p.goto(BASE+'#/umrah/'+U(212)); await p.waitForSelector('.pj-hotel >> nth=1');
  await p.click('.pj-hotel >> nth=1 >> [data-pj]');
  const umr=await p.innerText('.pj-result');
  ok('اختيار الفندق الثاني بسعره',umr.includes('فندق ب — رباعي')&&umr.includes('50,400')&&umr.includes('4,200'));
  ok('المقدم غير المعلن لا يُفترض له رقم',umr.includes('تؤكده الجمعية')&&!(await p.innerText('.pj')).includes('null'));
  ok('بريد التواصل في صفحة الرحلة',(await p.getAttribute('.pj-mail','href')).startsWith('mailto:trips@example.com'));
  await p.goto(BASE+'#/umrah/'+U(211)); await p.waitForSelector('.pj-count input');
  await p.fill('.pj-count input','٢');
  ok('تقسيط العمرة لفردين',(await p.innerText('.pj-result')).includes('5,868.75'));
  await p.click('.pj-book');
  ok('مراجعة الحجز والمرافقين',await p.isVisible('#pjRequest textarea') && (await p.innerText('#pjRequest')).includes('23,475'));
  await p.click('#pjRequest [data-close]');
  await p.click('[data-pj="1"]');
  ok('تغيير فئة الإقامة',(await p.innerText('.pj-result')).includes('118,500'));
  await p.fill('.pj-count input','0');
  ok('رفض عدد المسافرين صفر',(await p.innerText('.pj-result')).includes('اكتب'));
  const screens = [
    ['04-profile', '#/profile', 'ملفي', PERSON.job_id],
    ['05-family', '#/family', 'أسرتي', 'زوجة تجريبية'],
    ['06-trips', '#/trips', 'الأنشطة', 'رحلة تجريبية'],
    ['07-trip', '#/trip/' + ACT.id, 'تفاصيل النشاط', 'رحلة تجريبية'],
    ['08-mytrips', '#/mytrips', 'حجوزاتي', 'BK-0001'],
    ['09-notifications', '#/notifications', 'الإشعارات', 'تم تأكيد حجزك'],
    ['10-wallet', '#/wallet', 'المحفظة', ''],
    ['11-board', '#/myboard', 'مجلس الإدارة: مقعدي', 'الاجتماع القادم'],
    ['12-board-meetings', '#/myboard/meetings', 'مجلس الإدارة: الاجتماعات', 'اجتماع منعقد'],
    ['13-board-decisions', '#/myboard/decisions', 'مجلس الإدارة: القرارات', 'تحديث التنفيذ'],
    ['14-board-money', '#/myboard/money', 'مجلس الإدارة: مستحقاتي', 'المستحقات حسب السنة'],
    ['15-board-elections', '#/myboard/elections', 'مجلس الإدارة: الانتخابات', 'نتيجة الانتخابات'],
    ['16-board-members', '#/myboard/board', 'مجلس الإدارة: التشكيل', 'رئيس تجريبي'],
    ['17-care', '#/grants', 'الرعاية الاجتماعية', 'تقديم طلب صرف للشركة'],
    ['18-care-company', '#/grants/company', 'الرعاية: طلب الشركة', 'إنشاء طلب الشركة'],
    ['19-care-union', '#/grants/union', 'الرعاية: طلب النقابة', 'تقديم الطلب للنقابة'],
  ];
  for (const [file, hash, name, expect] of screens) {
    await p.evaluate(h => { location.hash = h; }, hash); await p.waitForTimeout(300); await settle(p);
    const txt = await p.textContent('#app');
    ok(`[${theme}] ${name}: الشاشة مرسومة${expect ? ' وفيها «' + expect + '»' : ''}`, txt.trim().length > 20 && (!expect || txt.includes(expect)));
    await noJunk(p, `[${theme}] ${name}`); await shot(p, theme, file);
    if (hash === '#/myboard/money') {
      for (const [year, type, count] of [['', 'attendance', 3], ['2026', 'attendance', 2], ['2026', 'transport', 0], ['2025', 'transport', 1], ['', 'hospitality', 2]]) {
        await p.click(`[data-due="${type}"][data-year="${year}"]`);
        ok(`[${theme}] تفاصيل ${type} ${year}`, (await p.$$('.mb-due-item')).length === count && !!(await p.$('.mb-due-sheet')));
        await p.click('.mb-due-sheet [data-close]');
      }
    }
  }
  // الرعاية الاجتماعية: المبلغ والمستندات يتبعان الحالة المختارة، وطلب الابن يعرض الزوجة الموظفة ويلزم الإقرار
  await p.evaluate(() => { location.hash = '#/grants'; }); await p.waitForSelector('.sc-tot'); await settle(p);
  const total = async () => (await p.textContent('.sc-tot b')).trim().split(/\s/)[0];
  ok(`[${theme}] الرعاية: إجمالي الزواج ٥٣٠٠`, (await total()) === '٥٣٠٠');
  await p.click('[data-sckind=DEATH]'); await p.waitForSelector('[data-screl="أم"]'); await p.click('[data-screl="أم"]'); await p.waitForSelector('[data-screl="أم"][aria-pressed=true]');
  ok(`[${theme}] الرعاية: وفاة الأم ٧٣٠٠ وتلزم شهادة ميلاد الموظف`, (await total()) === '٧٣٠٠' && (await p.textContent('.sc-docs')).includes('ميلاد الموظف'));
  await p.click('[data-screl="أب"]'); await p.waitForSelector('[data-screl="أب"][aria-pressed=true]');
  ok(`[${theme}] الرعاية: وفاة الأب بلا شهادة ميلاد`, !(await p.textContent('.sc-docs')).includes('ميلاد الموظف'));
  await p.click('[data-sckind=MARRIAGE]'); await p.waitForSelector('[data-screl="ابن"]'); await p.click('[data-screl="ابن"]'); await p.waitForSelector('[data-screl="ابن"][aria-pressed=true]');
  await p.click('a[href="#/grants/company"]'); await p.waitForSelector('#scf');
  ok(`[${theme}] الرعاية: الزوجة الموظفة تظهر مع الإقرار`, (await p.textContent('.sc-co')).includes('999902') && await p.isVisible('[name=agree]'));
  await p.fill('#scf [name=event_date]', D(-3));
  const apply = p.waitForRequest(q => (q.postData() || '').includes('GRT_CO_APPLY'), { timeout: 5000 }).then(q => JSON.parse(q.postData()).payload).catch(() => null);
  await p.click('#scf [type=submit]'); const ap = await apply;
  ok(`[${theme}] الرعاية: الطلب يُرسل بفرد الأسرة، ورفض الخادم يظهر`, !!ap && ap.relation === 'ابن' && ap.family_member_id === FAMILY[1].id && ap.agree === false
    && await p.waitForSelector('#ferr .alert.bad', { timeout: 5000 }).then(() => true).catch(() => false));
  ok(`[${theme}] الرعاية: بلا خروج أفقي عن الشاشة`, await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  // تحديث تنفيذ قرار مكلّف به عضو المجلس: النافذة تفتح والحفظ يستدعي BOARD_DEC_EXEC
  await p.evaluate(() => { location.hash = '#/myboard/decisions'; }); await p.waitForTimeout(300); await settle(p);
  await p.click('[data-mbexec]'); await p.waitForSelector('#mbExF', { timeout: 5000 });
  const sent = p.waitForRequest(q => q.url().includes('/functions/v1/erp-api') && (q.postData() || '').includes('BOARD_DEC_EXEC'), { timeout: 5000 }).then(() => true).catch(() => false);
  await p.click('#mbExF .btn'); ok(`[${theme}] مجلس الإدارة: حفظ تحديث التنفيذ يستدعي الخادم`, await sent);
  await ctx.close();
} catch (e) { errs.push(`[${theme}] توقف الاختبار: ${e.message.split('\n')[0]}`); }
// أسماء متطابقة بمعرّفات مختلفة، والمناسبة تحمل رقمًا مختلفًا عن صاحبها.
for (const staff of [false, true]) try {
  const { ctx, p } = await ctxFor('light', true);
  p.setDefaultTimeout(6000);
  if (staff) {
    await ctx.addInitScript(() => localStorage.setItem('erp_kind', 'staff'));
    ME.perms['profile.view'] = null;
    ME.app = 'staff';
  }
  MOCK.SOC_HOME.mates = ['bday', 'anniv'].map((k,i) => ({ id: U(i+2), name: 'عضو اختباري', k, yrs: 10 }));
  MOCK.SOC_FEED = { success: true, items: [{ id: 45, k: 'death', name: 'صاحب المناسبة', person: U(4), rel: 'والد الزميل', date: D() }] };
  MOCK.SOC_WALL = { success: true, items: [{ ref: 'r:45:' + U(5), who: 'كاتب الرسالة', msg: 'اختبار', at: D() }] };
  MOCK.GET_PERSON = { success: true, profile: ME.profile };
  const ids = [];
  p.on('request', r => { if (r.postData()?.includes('GET_PERSON')) ids.push(JSON.parse(r.postData()).payload.id); });
  await p.goto(BASE + '#/occasions');
  await p.waitForSelector('.oc-evh');
  if (!staff) {
    await p.click('.oc-mate.bday b');
    ok('العضو العادي لا يفتح بيانات الزملاء', !await p.$('.pp-name,.pp-modal') && !ids.length);
  } else {
    for (const [sel, i] of [['.oc-mate.bday',2], ['.oc-mate.anniv',3], ['.oc-evh',4], ['.oc-msg',5]]) {
      if (i === 5) await p.click('[data-wall]');
      await p.click(sel + ' .pp-name');
      await p.waitForSelector('.pp-contact');
      ok('بطاقة العضو الصحيح ' + sel, ids.at(-1) === U(i) && await p.locator('.pp-contact').count() === 3);
      await p.click('.pp-modal [data-mclose]');
    }
    ok('العودة إلى الرسائل', await p.isVisible('.oc-wall') && new URL(p.url()).hash === '#/occasions');
  }
  await ctx.close();
} catch (e) { errs.push('المناسبات ' + e.message.split('\n')[0]); }
await b.close();
if (unknown.size) console.log('ℹ️ إجراءات بلا بيانات وهمية مخصّصة (رُدّ عليها بقائمة فارغة):', [...unknown].join(', '));
console.log(errs.length ? `\n✗ ${errs.length} خطأ:\n` + errs.join('\n') : `\n✓ ${pass} فحصاً بلا أخطاء — اللقطات في ${OUT}/`);
process.exit(errs.length ? 1 : 0);
