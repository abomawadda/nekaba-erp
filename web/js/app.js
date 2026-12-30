// نقابتي (منصة النقابة) — الواجهة (بلا إطار عمل). كل اتصال عبر call(action, payload).
// حزمتان (tools/build_app.py): حزمة العضو web/js/app.js (src/app) + حزمة الإدارة web/js/admin.js (src/admin) تُحمَّل عند الحاجة.
// الحزمتان سكربتان عاديان يتشاركان النطاق العام (لا غلاف IIFE)؛ حزمة العضو لا تستدعي أي اسم معرّف في حزمة الإدارة إلا عبر ADM (فحص CI).
'use strict';
const C = window.ERP_CONFIG;
const $ = (s, el = document) => el.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const S = { token: null, me: null, lists: {}, kind: null };
try { S.token = localStorage.getItem('erp_token') || sessionStorage.getItem('erp_token'); S.kind = localStorage.getItem('erp_kind') || sessionStorage.getItem('erp_kind'); S.viewAs = localStorage.getItem('erp_view') || ''; } catch (_) {}

// ───────── حزمة الإدارة (تحميل كسول) ─────────
// ADM.routes[key](h, app) ⇒ { title, body } لفروع المُوجّه الإدارية، وADM.bind.<fn>({...}) لربط عناصر الشاشات الإدارية.
// تُحمَّل مرة واحدة لمن له دور إداري (needsAdmin) أو عند فتح شاشة إدارية، ثم يحفظها الـ service worker.
const ADM = { routes: {}, bind: {}, ready: false };
const ADMIN_VER = '428f7f8a2843';   // بصمة web/js/admin.js — يملؤها build_app.py
// صلاحيات العضو العادي (MEMBER / NON_MEMBER / FORMER_MEMBER): من لا يملك غيرها لا يحتاج حزمة الإدارة
const MEMBER_PERMS = new Set(['profile.self.view', 'profile.self.edit', 'activities.book.self', 'grants.request']);
const needsAdmin = () => S.kind === 'staff' || !!(S.me && ((S.me.app && S.me.app !== 'member') || Object.keys(S.me.perms || {}).some(p => !MEMBER_PERMS.has(p))));
let admLoading = null;
function loadAdmin() {
  if (ADM.ready) return Promise.resolve(true);
  return admLoading || (admLoading = new Promise(res => {
    const sc = document.createElement('script'); sc.src = 'js/admin.js?v=' + ADMIN_VER;
    sc.onload = () => { if (!ADM.ready) admLoading = null; res(ADM.ready); };
    sc.onerror = () => { admLoading = null; sc.remove(); res(false); };
    document.head.appendChild(sc);
  }));
}

// ───────── الاتصال ─────────
// بوابة واحدة: فتح منظومة الكتب بجلسة يصدرها الخادم (BOOKS_SSO) دون دخول ثانٍ
document.addEventListener('click', async e => {
  const a = e.target.closest && e.target.closest('[data-books-sso]'); if (!a || !S.token) return;
  e.preventDefault();
  const w = window.open('about:blank', '_blank');
  const r = await call('BOOKS_SSO');
  const url = r && r.success ? C.BOOKS_URL + '/#sso=' + encodeURIComponent(JSON.stringify({ token: r.booksToken, user: r.user })) : C.BOOKS_URL;
  if (r && !r.success) toast(r.message, true);
  if (w) { try { w.opener = null; } catch (_) {} w.location.replace(url); } else location.href = url;
});

// الشعار الكامل (الختم + «نقابتي» + «بوابتك الرقمية للخدمات النقابية»): نسخة للنهاري وأخرى لليلي، والـ CSS يختار حسب data-theme
// onDark: سطح داكن دائماً (مثل واجهة الكمبيوتر البنفسجية) ⇒ النسخة الليلية في الوضعين
const brandLogo = (onDark = false) => `<span class="brand-logo${onDark ? ' on-dark' : ''}"><img class="br-l" loading="lazy" decoding="async" src="img/brand-light.webp" alt="نقابتي — بوابتك الرقمية للخدمات النقابية"><img class="br-d" loading="lazy" decoding="async" src="img/brand-dark.webp" alt="نقابتي — بوابتك الرقمية للخدمات النقابية"></span>`;
// سطر تشخيصي صغير بسبب آخر خروج غير يدوي (آخر 24 ساعة) — يساعد في معرفة سبب أي خروج متكرر
function lastLogoutNote() {
  let x = null; try { x = JSON.parse(localStorage.getItem('nk_lo') || 'null'); } catch (_) {}
  if (!x || x.why === 'manual' || Date.now() - x.at > 864e5) return '';
  const w = /^idle/.test(x.why) ? 'لعدم النشاط ساعة' : /^server:/.test(x.why) ? 'رفض الخادم الجلسة (' + x.why.slice(7) + ')' : /^token/.test(x.why) ? 'انتهاء صلاحية الجلسة' : x.why;
  const d = new Date(x.at), hm = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  return `<small class="lg-lo">ℹ️ آخر خروج تلقائي ${hm}: ${esc(w)}</small>`;
}
// توقيع شاشات الدخول: الاسم الكامل للنقابة + «تصميم وتطوير» بارز
const lgOrg = () => `<div class="lg-org"><i aria-hidden="true">🏛️</i><span>${esc(C.ORG_FULL || C.ORG_NAME)}</span></div>`;
const appFoot = () => `<footer class="app-foot">${esc(C.COPYRIGHT || '')}<span>·</span>الإصدار ${esc(C.APP_VERSION || '')}</footer>`;

// ── العمل دون إنترنت: آخر نسخة من بيانات «القراءة» تُحفظ على الجهاز وتُعرض عند الانقطاع.
// العمليات (حفظ/اعتماد/دفع…) لا تُنفَّذ دون اتصال إطلاقاً — كل منطق مالي يبقى على الخادم.
const OC_PFX = 'erp_oc:';
const OC_WRITE = /SAVE|UPDATE|DELETE|DEL_|_DEL|ADD|APPROVE|REJECT|CREATE|SET|SUBMIT|POST|PAY|LOGIN|LOGOUT|STATUS|REACT|SEND|CANCEL|ISSUE|VOID|CLOSE|OPEN|UPLOAD|IMPORT|RESET|CHANGE|REGISTER|BATCH|TOGGLE|MARK|ASSIGN|REQUEST|VERIFY|PIN|PASS|READ|SEEN|REMOVE|RESTORE|MOVE|EDIT|GRANT|REVOKE|ARCHIVE/;
// إجراءات لها نسخة محفوظة خاصة بها (الدليل الطبي) لا تُكرر هنا — تكرارها مع كل نسخة بيانات كان يملأ مساحة المتصفح
const OC_SKIP = /^(MED_|DEV_PJ_|DEV_NET_)/;
const OC_MAX = 1500000;   // سقف إجمالي ذاكرة العمل دون اتصال (حروف) حتى لا تزاحم الجلسة ووقت آخر نشاط
const ocKey = (a, p) => OC_PFX + a + ':' + JSON.stringify(p || {});
function ocClear() { try { Object.keys(localStorage).filter(k => k.startsWith(OC_PFX)).forEach(k => localStorage.removeItem(k)); } catch (_) {} }
function ocPut(k, r) {
  const v = JSON.stringify({ t: Date.now(), r }); if (v.length > 300000) return;
  try {
    // إزالة الأقدم حتى يبقى الإجمالي تحت السقف
    const ks = Object.keys(localStorage).filter(x => x.startsWith(OC_PFX) && x !== k).map(x => { const s = localStorage.getItem(x) || ''; return [x, s.length, +((s.match(/^\{"t":(\d+)/) || [])[1] || 0)]; }).sort((a, b) => a[2] - b[2]);
    let tot = ks.reduce((n, x) => n + x[1], 0) + v.length;
    while (tot > OC_MAX && ks.length) { const x = ks.shift(); localStorage.removeItem(x[0]); tot -= x[1]; }
    localStorage.setItem(k, v);
  } catch (_) { ocClear(); try { localStorage.setItem(k, v); } catch (__) {} }
}
// كتابة آمنة: عند امتلاء مساحة المتصفح تُفرَّغ ذاكرة العمل دون اتصال ثم تُعاد المحاولة (الجلسة أهم من النسخ المحفوظة)
function lsSet(k, v) {
  try { localStorage.setItem(k, v); return true; } catch (_) {}
  ocClear(); try { localStorage.removeItem('med:data'); } catch (_) {}
  try { localStorage.setItem(k, v); return true; } catch (_) { return false; }
}
async function call(action, payload = {}) {
  let r, net = true;
  if (S.token && !/^LOGIN_/.test(action) && tokenExp(S.token) && Date.now() > tokenExp(S.token)) { ocClear(); logout(true, '', 'token-local'); return { success: false, expired: true, message: 'انتهت الجلسة. سجّل الدخول مرة أخرى.' }; }
  const read = !OC_WRITE.test(action) && !OC_SKIP.test(action) && !!S.token;
  try {
    const res = await fetch(C.API, { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, payload, token: S.token }) });
    r = await res.json();
  } catch (_) { net = false; }
  if (!net) {
    if (read) { try { const c = JSON.parse(localStorage.getItem(ocKey(action, payload)) || 'null'); if (c && c.r) { netState(false); ocAge(c.t); return Object.assign({}, c.r, { offline: true, cachedAt: c.t }); } } catch (_) {} }
    netState(false);
    return { success: false, offline: true, message: read ? 'لا يوجد اتصال بالإنترنت، وهذه الصفحة لم تُفتح من قبل على هذا الجهاز.' : 'لا يوجد اتصال بالإنترنت — لا يمكن تنفيذ هذه العملية الآن. ستعمل فور عودة الاتصال.' };
  }
  netState(true);
  if (r && r.expired) { if (S.token) { ocClear(); logout(true, '', 'server:' + action); } }
  if (r && r.success && /^LOGIN_/.test(action)) ocClear();
  if (r && r.success && read) ocPut(ocKey(action, payload), r);
  if (r && r.success && !/^LOGIN_/.test(action)) {
    touchActivity();
    // رمز الجلسة المجدَّد فقط (موقّع وفيه حساب ومدة) — ردود أخرى تحمل حقل token بمعنى مختلف (رمز QR البطاقة في SYS_CARD) وكانت تستبدل الجلسة فيخرج المستخدم
    if (r.token && action !== 'SYS_CARD' && isSessionToken(r.token)) { let rem = true; try { rem = !!localStorage.getItem('erp_token'); } catch (_) {} saveSession(r.token, S.kind, rem); }
  }
  return r || { success: false, message: 'رد غير متوقع.' };
}
// شريط حالة الاتصال + تحديث تلقائي عند العودة
function ocAge(t) {
  const bar = document.getElementById('netBar'); if (!bar || !t) return;
  const m = Math.max(0, Math.round((Date.now() - t) / 60000));
  const pl = (n, one, two, few, many) => n === 1 ? one : n === 2 ? two : n <= 10 ? `${numAr(n)} ${few}` : `${numAr(n)} ${many}`;
  const ago = m < 1 ? 'الآن' : 'منذ ' + (m < 60 ? pl(m, 'دقيقة', 'دقيقتين', 'دقائق', 'دقيقة') : m < 1440 ? pl(Math.round(m / 60), 'ساعة', 'ساعتين', 'ساعات', 'ساعة') : pl(Math.round(m / 1440), 'يوم', 'يومين', 'أيام', 'يوماً'));
  bar.textContent = `📡 غير متصل — بيانات محفوظة ${ago}، والعمليات متوقفة حتى عودة الاتصال`;
}
let netOff = false;
function netState(on) {
  on = on && navigator.onLine !== false;
  if (on === !netOff) return; netOff = !on;
  let bar = document.getElementById('netBar');
  if (!bar) { bar = document.createElement('div'); bar.id = 'netBar'; bar.setAttribute('role', 'status'); document.body.appendChild(bar); }
  bar.textContent = netOff ? '📡 أنت غير متصل بالإنترنت — تعرض آخر بيانات محفوظة، والعمليات متوقفة حتى عودة الاتصال' : '✅ عاد الاتصال — جارٍ التحديث';
  bar.className = netOff ? 'off' : 'on';
  document.body.classList.toggle('is-offline', netOff);
  if (!netOff) setTimeout(() => { if (!netOff) bar.className = ''; }, 2500);
}
// النسخة المحلية على اللاب توب (tools/local/local-server.ps1): شريط ثابت بتاريخ آخر بيانات
function localBar() {
  if (C.LOCAL === undefined || document.getElementById('localBar')) return;
  const b = document.createElement('div'); b.id = 'localBar'; b.setAttribute('role', 'status');
  b.textContent = '💻 نسخة محلية للعرض والطباعة' + (C.LOCAL ? ' — بيانات ' + C.LOCAL : '') + ' · الحفظ على المنصة أونلاين فقط';
  document.body.appendChild(b); document.body.classList.add('is-local');
}
if (document.body) localBar(); else addEventListener('DOMContentLoaded', localBar);
window.addEventListener('offline', () => netState(false));
window.addEventListener('online', () => { netState(true); if (S.token) { if (!S.me) boot(); else render(); } });
window.toastTheme = n => toast('المظهر: ' + n);
function toast(msg, bad = false) {
  const t = $('#toast'); t.textContent = msg; t.className = 'toast' + (bad ? ' bad' : ''); t.hidden = false;
  clearTimeout(toast._t); toast._t = setTimeout(() => (t.hidden = true), 3200);
}
function saveSession(token, kind, remember = true) {
  S.token = token; S.kind = kind; touchActivity();
  try { const st = remember ? localStorage : sessionStorage, other = remember ? sessionStorage : localStorage;
    if (remember) { lsSet('erp_token', token); lsSet('erp_kind', kind); } else { st.setItem('erp_token', token); st.setItem('erp_kind', kind); }
    other.removeItem('erp_token'); other.removeItem('erp_kind'); } catch (_) {}
}
function logout(expired, msg, why) {
  const had = !!S.token || !!S.me;
  // سبب آخر خروج (للتشخيص — يظهر سطر صغير في شاشة الدخول)
  if (had) lsSet('nk_lo', JSON.stringify({ at: Date.now(), why: why || (expired ? 'expired' : 'manual'), h: String(location.hash || '').slice(0, 40) }));
  S.token = null; S.me = null; S.kind = null; S.viewAs = '';
  ocClear(); if (!expired && window.nkDraftsClear) nkDraftsClear();   // انتهاء الجلسة لا يمسح ما كتبه المستخدم
  try { ['erp_token', 'erp_kind', 'erp_view', 'med:me', 'med:cmp'].forEach(k => { localStorage.removeItem(k); sessionStorage.removeItem(k); }); } catch (_) {}   // med:me = الملف الطبي المحفوظ للعمل بلا إنترنت
  if (expired && had) { toast(msg || 'انتهت الجلسة. سجّل الدخول تاني — ما كتبته محفوظ.', true); try { if (!/^#\/login/.test(location.hash)) sessionStorage.setItem('nk_back', location.hash); } catch (_) {} }
  if (location.hash !== '#/login') location.hash = '#/login';
  render();
}

// ── خروج تلقائي لحسابات الإدارة بعد ساعة بلا نشاط (مشترك بين التبويبات عبر localStorage) ──
const IDLE_MS = 60 * 60 * 1000;
// آخر نشاط يُحفظ في الذاكرة أيضاً: لو تعذّرت الكتابة في المتصفح (مساحة ممتلئة) لا يُقرأ وقت قديم فيُخرج المستخدم كل دقيقة
let _lastAct = 0;
const touchActivity = () => { _lastAct = Date.now(); lsSet('erp_last_act', String(_lastAct)); };
const lastActivity = () => { let v = 0; try { v = +localStorage.getItem('erp_last_act') || 0; } catch (_) {} return Math.max(v, _lastAct) || Date.now(); };
let _actT = 0;
// انتهاء رمز الجلسة محلياً (exp داخل الرمز) — يُكتشف قبل أي ضغطة بدل ظهور «انتهت الجلسة» وسط التصفح
const tokenExp = t => { try { return JSON.parse(atob(String(t).split('.')[0].replace(/-/g, '+').replace(/_/g, '/'))).exp * 1000 || 0; } catch (_) { return 0; } };
// حساب إدارة أو مختص يتصفح «تطبيق العضو» لا يخرج بعد ساعة خمول؛ بل يُقفل فتح لوحة الإدارة حتى يسجّل الدخول من جديد
const asMemberView = () => S.viewAs === 'member' || !!(S.me && S.me.app === 'section');
const adminIdle = () => S.kind === 'staff' && Date.now() - lastActivity() > IDLE_MS;
const adminLocked = () => { try { return sessionStorage.getItem('nk_adm_lock') === '1' || localStorage.getItem('nk_adm_lock') === '1'; } catch (_) { return false; } };
const setAdminLock = v => { try { v ? localStorage.setItem('nk_adm_lock', '1') : (localStorage.removeItem('nk_adm_lock'), sessionStorage.removeItem('nk_adm_lock')); } catch (_) {} };
const sessionStale = () => !!S.token && ((adminIdle() && !asMemberView()) || (tokenExp(S.token) && Date.now() > tokenExp(S.token) - 30000));
function checkStale() {
  if (!S.token) return false;
  if (adminIdle() && asMemberView()) setAdminLock(true);
  if (!sessionStale()) return false;
  const idleMsg = adminIdle() && !asMemberView() ? 'تم تسجيل الخروج تلقائياً لعدم النشاط ساعة — ما كتبته محفوظ.' : '';
  touchActivity(); logout(true, idleMsg, idleMsg ? 'idle' : 'token-stale'); return true;
}
['pointerdown', 'keydown', 'touchstart'].forEach(ev => addEventListener(ev, () => { const n = Date.now(); if (n - _actT > 15000) { _actT = n; if (!checkStale()) touchActivity(); } }, { passive: true, capture: true }));
addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') checkStale(); });
addEventListener('pageshow', () => checkStale());
// مزامنة تجديد الرمز بين التبويبات المفتوحة حتى لا يحمل تبويب رمزاً قديماً
const isSessionToken = t => /^[\w-]+\.[\w-]+$/.test(String(t || '')) && !!tokenExp(t) && !!tokenUid(t);
// يُقبل الرمز الجديد فقط إن كان لنفس الحساب: فتح حسابين في تبويبين (مثلاً حساب الإدارة وحساب أمين الصندوق) كان يجعل كل تبويب يلتقط رمز الآخر فتسقط الجلسة
const tokenUid = t => { try { const s = JSON.parse(atob(String(t).split('.')[0].replace(/-/g, '+').replace(/_/g, '/'))).s || {}; return (s.uid || '') + '|' + (s.kind || '') + '|' + (s.asMember ? 1 : 0); } catch (_) { return ''; } };
addEventListener('storage', e => {
  if (e.key === 'erp_token' && e.newValue && S.token && e.newValue !== S.token && tokenUid(e.newValue) && tokenUid(e.newValue) === tokenUid(S.token)) S.token = e.newValue;
});
if (S.token && adminIdle()) {
  if (asMemberView()) setAdminLock(true);
  else { S.token = null; S.kind = null; try { ['erp_token', 'erp_kind'].forEach(k => { localStorage.removeItem(k); sessionStorage.removeItem(k); }); } catch (_) {} }
}
setInterval(() => {
  if (!S.token) return;
  if (adminIdle() && asMemberView()) setAdminLock(true);
  if (adminIdle() && !asMemberView()) { touchActivity(); logout(true, 'تم تسجيل الخروج تلقائياً لعدم النشاط ساعة — ما كتبته محفوظ.', 'idle-timer'); }
}, 60000);

// ── تحويل الأرقام العربية (٠-٩) والفارسية (۰-۹) إلى إنجليزية فور الكتابة في الحقول الرقمية ──
const toEnDigits = v => String(v).replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d));
addEventListener('input', e => {
  const t = e.target; if (!t || t.tagName !== 'INPUT') return;
  const numeric = t.dataset.digits !== undefined || /numeric|tel|decimal/.test(t.inputMode || '') || ['tel', 'number'].includes(t.type);
  if (!numeric) return;
  const v = toEnDigits(t.value); if (v === t.value) return;
  const pos = t.selectionStart; t.value = v; try { t.setSelectionRange(pos, pos); } catch (_) {}
}, true);

// ───────── مفردات ─────────
const RELATIONS = ['زوج', 'زوجة', 'ابن', 'ابنة', 'أب', 'أم', 'أخ', 'أخت', 'حفيد', 'حفيدة', 'أخرى'];
const MARITAL = ['أعزب', 'متزوج', 'مطلق', 'أرمل'];
const FIELD_LBL = { family: 'بيانات فرد من الأسرة', full_name: 'الاسم', national_id: 'الرقم القومي', job_id: 'الرقم الوظيفي', insurance_no: 'الرقم التأميني',
  hire_date: 'تاريخ التعيين', retirement_date: 'تاريخ المعاش', monthly_dues: 'الاستقطاع الشهري', person_type: 'نوع الشخص',
  job_title: 'الوظيفة', grade: 'الدرجة', workplace: 'جهة العمل', union_org: 'التنظيم النقابي', member_state: 'الحالة',
  phone: 'الموبايل', phone2: 'موبايل 2', email: 'البريد', address: 'العنوان', qualification: 'المؤهل',
  specialization: 'التخصص', marital_status: 'الحالة الاجتماعية', blood_type: 'فصيلة الدم', special_needs: 'احتياجات خاصة' };
const todayEg = () => { try { return new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo' }).format(new Date()); } catch (_) { return new Date().toISOString().slice(0, 10); } };
const fmtDate = v => {
  if (!v) return '';
  const s = String(v).trim();
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}:\d{2}(?::\d{2})?))?/);
  return m ? `${m[1]}/${m[2]}/${m[3]}${m[4] ? ' ' + m[4] : ''}` : s;
};
// عرض التاريخ بترتيب يوم / شهر / سنة من اليمين لليسار (اليوم أقصى اليمين) مع إبقاء النص المنسوخ dd/mm/yyyy
const ORG_HEAD = 'النقابة العامة للاتصالات', ORG_COMMITTEE = 'اللجنة النقابية باتصالات الدقهلية';
const dt = v => v ? `<span class="dt" dir="ltr">${esc(fmtDate(v))}</span>` : '';
// اختصار الغرض والبيان وإزالة التكرارات والأوصاف العامة:
// «منحة زواج — رعاية زواج — رعاية زواج ابنة» ← «رعاية زواج ابنة»
// «دعم نشاط — مركز ثان مسابقة رمضان 2024 — مصروف إداري — مركز ثان مسابقة رمضان 2024» ← «مركز ثان مسابقة رمضان 2024»
const PURPOSE_GENERIC = new Set(['منحة', 'منح', 'عهدة', 'عهده', 'صرف', 'مصروف', 'مصروفات', 'مصروف إداري', 'مصروفات إدارية', 'أخرى', 'اخرى', 'شيك', 'دعم', 'دعم نشاط', 'نشاط', 'رعاية', 'مساهمة']);
const _normAr = s => String(s || '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/\s+/g, ' ').trim();
const _dedupParts = raw => {
  const arr = String(raw || '').split(/\s+[—–\-·|]\s+|\s*[،؛]\s*/).map(x => x.replace(/\s+/g, ' ').trim()).filter(Boolean);
  const out = [];
  for (const x of arr) {
    const nx = _normAr(x);
    // مطابقة «منحة زواج» مع «رعاية زواج …» أو «منحة وفاة» مع «رعاية وفاة …»
    const k = nx.replace(/^(منحه|رعايه|مصروفات?|دعم)\s+/, '');
    const i = out.findIndex(u => {
      const nu = _normAr(u), ku = nu.replace(/^(منحه|رعايه|مصروفات?|دعم)\s+/, '');
      return nu === nx || nu.includes(nx) || nx.includes(nu) || (k.length >= 4 && ku.length >= 4 && (ku === k || ku.includes(k) || k.includes(ku)));
    });
    if (i === -1) out.push(x);
    else if (x.length > out[i].length || (/^رعاية/.test(x) && /^منحة/.test(out[i]) && x.length >= out[i].length)) out[i] = x;
  }
  const spec = out.filter(x => !PURPOSE_GENERIC.has(x) && !PURPOSE_GENERIC.has(_normAr(x)));
  return spec.length ? spec : out;
};
const ageOf = d => { if (!d) return ''; const b = new Date(d), n = new Date(); let a = n.getFullYear() - b.getFullYear();
  if (n < new Date(n.getFullYear(), b.getMonth(), b.getDate())) a--; return a >= 0 ? a + ' سنة' : ''; };
const listOpts = (key, fallback = []) => (S.lists[key] ? S.lists[key].map(x => x.value) : fallback);
const options = (arr, sel, blank = true) => (blank ? '<option value="">— اختر —</option>' : '') +
  arr.map(v => `<option ${v === sel ? 'selected' : ''}>${esc(v)}</option>`).join('');
const can = p => !!(S.me && S.me.perms && p in S.me.perms);
// المسئول المختص (دور «قسم» فقط مثل مسئول حجز الأجهزة): تطبيق العضو وحده + صفحات قسمه، بلا لوحة الإدارة ولا تبديل
const isOfficer = () => S.kind === 'staff' && !!(S.me && S.me.app === 'section' && S.me.profile && S.me.profile.person);
const isStaff = () => S.kind === 'staff' && S.viewAs !== 'member' && !isOfficer();
// المعاشات والمستقيلون: تطبيق محدود (استفاداتهم السابقة + الأنشطة والرحلات والعمرة والحج + الرعاية الطبية + الأخبار والمناسبات + المجلس)
const RET_STATES = ['معاش', 'استقالة'];
const myState = () => (((S.me && S.me.profile) || {}).person || {}).member_state || '';
const isRetMember = () => S.kind === 'member' && !isStaff() && !isOfficer() && RET_STATES.includes(myState());
const RET_ROUTES = ['#/home', '#/services', '#/more', '#/myrequests', '#/medical', '#/trips', '#/trip/', '#/mytrips', '#/summer', '#/season/', '#/umrah', '#/council', '#/occasions', '#/news', '#/notifications', '#/calendar',
  '#/card', '#/profile', '#/family', '#/history', '#/mybenefits', '#/wallet', '#/tickets', '#/help', '#/account', '#/myretire', '#/myboard', '#/boardreport', '#/boardvote', '#/login'];
const retAllowed = h => RET_ROUTES.some(x => h.startsWith(x));
const RET_SVC = ['medical', 'trips', 'mytrips', 'summer', 'umrah', 'council'];
const RET_EXTRA = [{ i: '🤝', b: 'استفاداتي السابقة', s: 'كل ما قدمته لك النقابة', href: '#/mybenefits' }, { i: '📰', b: 'الأخبار', s: 'آخر أخبار النقابة', href: '#/news' }, { i: '🎈', b: 'المناسبات والتهاني', s: 'أفراح الزملاء وأحزانهم', href: '#/occasions' }];
const RET_QUICK = [['heart', 'الرعاية الطبية', '#/medical', 'الدليل وبطاقتك الطبية'], ['bus', 'الأنشطة والرحلات', '#/trips', 'احجز لك ولأسرتك'], ['gift', 'استفاداتي السابقة', '#/mybenefits', 'كل ما قدمته لك النقابة'],
  ['news', 'الأخبار', '#/news', 'آخر أخبار النقابة'], ['cal', 'المناسبات', '#/occasions', 'أفراح الزملاء وأحزانهم'], ['hall', 'المجلس', '#/council', 'تعرّف على مجلس الإدارة']];
// تحويل المستخدم لبوابته الصحيحة بعد الدخول (معاش ⇒ بوابة المعاشات، عامل ⇒ بوابة الأعضاء)
function lgBounce(tab, msg, id) { logout(false, null, 'manual'); S.lgTab = tab; S.lgMode = 'login'; S.lgFlash = msg; S.lgPrefill = id || null; render(); }
const hasMemberProfile = () => !!(S.me && S.me.profile && S.me.profile.person);

// ───────── النوافذ المؤسسية والتقويم العربي المخصص (ERP Modal & Custom Calendar) ─────────
let dpState = null;
function closeDP() {
  const p = $('#dpPop'), b = $('#dpBack');
  if (p) p.remove();
  if (b) b.classList.remove('on');
  dpState = null;
}
function ensureDPBackdrop() {
  let b = $('#dpBack');
  if (!b) { b = document.createElement('div'); b.id = 'dpBack'; b.className = 'dp-backdrop'; b.onclick = closeDP; document.body.appendChild(b); }
  return b;
}
function openDP(el) {
  closeDP();
  const mode = el.dataset.dp || 'date', now = new Date();
  const raw = (el.value || '').trim();
  const m = raw.match(/^(\d{4})-(\d{2})(?:-(\d{2}))?$/);
  let yr = m ? +m[1] : now.getFullYear(), mo = m ? +m[2] - 1 : now.getMonth();
  if (mo < 0 || mo > 11) mo = now.getMonth();
  let minV = el.dataset.dpMin || '', maxV = el.dataset.dpMax || '';
  const lk = dpLinked(el);                              // منطقية التواريخ: النهاية لا تسبق البداية والعكس
  if (lk.after && lk.after > minV) minV = lk.after;
  if (lk.before && (!maxV || lk.before < maxV)) maxV = lk.before;
  const pop = document.createElement('div');
  pop.id = 'dpPop'; pop.className = 'dp-pop';
  document.body.appendChild(pop);
  ensureDPBackdrop().classList.add('on');
  dpState = { el, pop };

  const setVal = v => {
    el.value = v;
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
    closeDP();
  };
  const pad = n => String(n).padStart(2, '0');
  const todayIso = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  const AR_MO = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];

  const draw = () => {
    const yStart = Math.min(1950, yr - 5), yEnd = Math.max(now.getFullYear() + 10, yr + 5);
    const yOpts = []; for (let y = yEnd; y >= yStart; y--) yOpts.push(`<option value="${y}" ${y === yr ? 'selected' : ''}>${y}</option>`);
    if (mode === 'month') {
      const curYm = `${yr}-${pad(mo + 1)}`;
      pop.innerHTML = `<div class="dp-hd">
          <button type="button" class="dp-nav" data-dpn="-1" title="السنة السابقة">‹</button>
          <select class="dp-sel" data-dpy>${yOpts.join('')}</select>
          <button type="button" class="dp-nav" data-dpn="1" title="السنة التالية">›</button>
        </div>
        <div class="dp-bd"><div class="dp-months">${AR_MO.map((nm, i) => {
          const ym = `${yr}-${pad(i + 1)}`;
          return `<button type="button" class="dp-m ${raw === ym ? 'on' : ''}" data-dpval="${ym}">${pad(i + 1)} · ${nm}</button>`;
        }).join('')}</div></div>
        <div class="dp-ft">
          <button type="button" data-dpval="${now.getFullYear()}-${pad(now.getMonth() + 1)}">الشهر الحالي</button>
          <button type="button" data-dpval="${yr}-01">يناير ${yr}</button>
          ${!el.required ? '<button type="button" class="dp-clr" data-dpval="">مسح</button>' : ''}
        </div>`;
      pop.querySelectorAll('[data-dpn]').forEach(b => (b.onclick = () => { yr += +b.dataset.dpn; draw(); }));
      pop.querySelector('[data-dpy]').onchange = e => { yr = +e.target.value; draw(); };
      pop.querySelectorAll('[data-dpval]').forEach(b => (b.onclick = () => setVal(b.dataset.dpval)));
      return;
    }
    const first = new Date(yr, mo, 1), start = new Date(first);
    start.setDate(1 - ((first.getDay() + 1) % 7)); // يبدأ الأسبوع يوم السبت
    const cells = [];
    for (let i = 0; i < 42; i++) {
      const d = new Date(start); d.setDate(start.getDate() + i);
      const isoD = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
      const out = d.getMonth() !== mo;
      const dis = (minV && isoD < minV) || (maxV && isoD > maxV);
      cells.push(`<button type="button" class="dp-d ${out ? 'out' : ''} ${isoD === todayIso ? 'today' : ''} ${isoD === raw ? 'on' : ''}" ${dis ? 'disabled' : ''} data-dpval="${isoD}">${d.getDate()}</button>`);
    }
    pop.innerHTML = `<div class="dp-hd">
        <button type="button" class="dp-nav" data-dpm="-1" title="الشهر السابق">‹</button>
        <select class="dp-sel" data-dpmsel>${AR_MO.map((nm, i) => `<option value="${i}" ${i === mo ? 'selected' : ''}>${pad(i + 1)} — ${nm}</option>`).join('')}</select>
        <select class="dp-sel" data-dpy style="max-width:86px">${yOpts.join('')}</select>
        <button type="button" class="dp-nav" data-dpm="1" title="الشهر التالي">›</button>
      </div>
      <div class="dp-bd">
        <div class="dp-dow">${['سبت', 'أحد', 'اثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة'].map(w => `<span>${w}</span>`).join('')}</div>
        <div class="dp-days">${cells.join('')}</div>
      </div>
      <div class="dp-ft">
        <button type="button" data-dpval="${todayIso}">اليوم</button>
        <button type="button" data-dpval="${yr}-${pad(mo + 1)}-01">أول الشهر</button>
        <button type="button" data-dpval="${yr}-01-01">أول السنة</button>
        ${!el.required ? '<button type="button" class="dp-clr" data-dpval="">مسح</button>' : ''}
      </div>`;
    pop.querySelectorAll('[data-dpm]').forEach(b => (b.onclick = () => {
      mo += +b.dataset.dpm;
      if (mo < 0) { mo = 11; yr--; } else if (mo > 11) { mo = 0; yr++; }
      draw();
    }));
    pop.querySelector('[data-dpmsel]').onchange = e => { mo = +e.target.value; draw(); };
    pop.querySelector('[data-dpy]').onchange = e => { yr = +e.target.value; draw(); };
    pop.querySelectorAll('[data-dpval]').forEach(b => (b.onclick = () => setVal(b.dataset.dpval)));
  };
  draw();

  if (window.innerWidth > 520) {
    const r = el.getBoundingClientRect(), pw = 308, ph = pop.offsetHeight || 340;
    let left = Math.min(window.innerWidth - pw - 10, Math.max(10, r.right - pw));
    let top = r.bottom + 6;
    if (top + ph > window.innerHeight - 10 && r.top > ph + 10) top = r.top - ph - 6;
    else if (top + ph > window.innerHeight - 10) top = Math.max(10, window.innerHeight - ph - 10);
    pop.style.left = left + 'px';
    pop.style.top = top + 'px';
  }
}

document.addEventListener('mousedown', e => {
  if (!dpState) return;
  if (dpState.pop.contains(e.target) || dpState.el === e.target || e.target.closest('.dp-field')?.contains(dpState.el)) return;
  closeDP();
});
let dlgState = null;
function closeDlg(val) {
  closeDP();
  const d = $('#dlg');
  if (d) { d.hidden = true; d.innerHTML = ''; }
  if (dlgState) { const fn = dlgState; dlgState = null; fn(val); }
}
function uiDialog(o = {}) {
  closeDP();
  return new Promise(resolve => {
    if (dlgState) closeDlg(null);
    dlgState = resolve;
    const d = $('#dlg'), tone = o.tone || 'info';
    const ic = o.icon || ({ bad: '⚠️', warn: '⚡', ok: '✓', info: '🛡️' }[tone] || '🛡️');
    const btnCls = tone === 'bad' ? 'bad' : tone === 'warn' ? 'gold' : '';
    const isPrompt = o.mode === 'prompt', isAlert = o.mode === 'alert';
    const kind = o.kind || 'text';
    const inputHtml = !isPrompt ? '' : kind === 'textarea'
      ? `<label class="f" style="margin-top:8px">${o.label ? `<span>${esc(o.label)}</span>` : ''}<textarea class="input" id="dlgIn" rows="3" placeholder="${esc(o.placeholder || '')}">${esc(o.value || '')}</textarea></label>`
      : `<label class="f" style="margin-top:8px">${o.label ? `<span>${esc(o.label)}</span>` : ''}<input class="input" id="dlgIn" ${kind === 'date' ? 'type="date"' : kind === 'amount' ? 'inputmode="decimal" data-tafqeet="1"' : kind === 'numeric' ? 'inputmode="numeric" dir="ltr"' : 'type="text"'} value="${esc(o.value ?? '')}" placeholder="${esc(o.placeholder || '')}" autocomplete="off"></label>`;
    d.hidden = false;
    d.innerHTML = `<div class="dlg-box ${esc(tone)}" role="dialog" aria-modal="true">
      <div class="dlg-hd"><div class="dlg-ic">${ic}</div><h4>${esc(o.title || (isPrompt ? 'إدخال بيانات إجرائية' : isAlert ? 'تنبيه من المنظومة' : 'تأكيد الإجراء'))}</h4></div>
      <div class="dlg-bd">
        ${o.msg ? `<p>${esc(o.msg)}</p>` : ''}${o.html || ''}
        ${inputHtml}
        <div class="dlg-err" id="dlgErr" hidden></div>
      </div>
      <div class="dlg-ft">
        <button type="button" class="btn ${btnCls}" id="dlgOk">${esc(o.okText || (isAlert ? 'حسناً' : 'تأكيد المتابعة'))}</button>
        ${isAlert ? '' : `<button type="button" class="btn sec" id="dlgCancel">${esc(o.cancelText || 'إلغاء')}</button>`}
      </div></div>`;
    enhanceUI(d);
    const inp = d.querySelector('#dlgIn'), err = d.querySelector('#dlgErr');
    const submit = () => {
      if (!isPrompt) return closeDlg(true);
      const val = (inp ? inp.value : '').trim();
      if (o.required !== false && !val) {
        err.textContent = o.errMsg || 'يرجى استيفاء هذا الحقل للمتابعة.';
        err.hidden = false;
        inp && inp.focus();
        return;
      }
      closeDlg(val);
    };
    d.querySelector('#dlgOk').onclick = submit;
    const cancelBtn = d.querySelector('#dlgCancel');
    if (cancelBtn) cancelBtn.onclick = () => closeDlg(isPrompt ? null : false);
    d.onclick = ev => { if (ev.target === d) closeDlg(isAlert ? true : isPrompt ? null : false); };
    if (inp) {
      setTimeout(() => { inp.focus(); if (inp.select && kind !== 'date') inp.select(); }, 20);
      if (kind !== 'textarea') inp.addEventListener('keydown', ev => { if (ev.key === 'Enter') { ev.preventDefault(); submit(); } });
    } else {
      setTimeout(() => d.querySelector('#dlgOk')?.focus(), 20);
    }
  });
}
const uiConfirm = (msg, o = {}) => uiDialog({ mode: 'confirm', ...(typeof msg === 'object' ? msg : { msg, ...o }) });
const uiPrompt = (msg, o = {}) => uiDialog({ mode: 'prompt', ...(typeof msg === 'object' ? msg : { msg, ...o }) });

try {
  if (localStorage.getItem('nekaba_side_mini') === '1') document.body.classList.add('side-mini');
  S.navClosed = JSON.parse(localStorage.getItem('nekaba_nav_closed') || '{}') || {};
} catch (_) { S.navClosed = {}; }
function saveNavPrefs() {
  try {
    localStorage.setItem('nekaba_side_mini', document.body.classList.contains('side-mini') ? '1' : '0');
    localStorage.setItem('nekaba_nav_closed', JSON.stringify(S.navClosed || {}));
  } catch (_) {}
}

document.addEventListener('click', e => {
  const sgt = e.target.closest('[data-sgt]');
  if (sgt) {
    const g = sgt.dataset.sgt, box = sgt.closest('[data-sgbox]');
    if (box) {
      const shut = box.classList.toggle('shut');
      S.navClosed = S.navClosed || {};
      if (shut) S.navClosed[g] = true; else delete S.navClosed[g];
      saveNavPrefs();
    }
    return;
  }
  const actEl = e.target.closest('[data-act]');
  if (!actEl) return;
  const act = actEl.dataset.act;
  if (act === 'drawerToggle') document.body.classList.toggle('drawer-open');
  else if (act === 'drawerClose') document.body.classList.remove('drawer-open');
  else if (act === 'sideMini') {
    const mini = document.body.classList.toggle('side-mini');
    document.querySelectorAll('.side-pin').forEach(p => { p.textContent = mini ? '⇤' : '⇥'; p.title = mini ? 'توسيع الشريط الجانبي' : 'طي الشريط الجانبي'; });
    saveNavPrefs();
  } else if (act === 'navFoldAll') {
    S.navClosed = S.navClosed || {};
    document.querySelectorAll('[data-sgbox]').forEach(box => { box.classList.add('shut'); S.navClosed[box.dataset.sgbox] = true; });
    saveNavPrefs();
  } else if (act === 'navOpenAll') {
    S.navClosed = {};
    document.querySelectorAll('[data-sgbox]').forEach(box => box.classList.remove('shut'));
    saveNavPrefs();
  }
});

document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    if (dpState) closeDP();
    else if (dlgState) closeDlg(null);
    else if (!$('#modal').hidden) closeModal();
    else document.body.classList.remove('drawer-open');
  }
});

// أزواج التواريخ المرتبطة (بداية ⇐ نهاية) داخل النموذج نفسه
const DP_PAIRS = [['start_date', 'end_date'], ['from', 'to'], ['fromDate', 'toDate'], ['apply_open', 'apply_close'], ['order_open', 'order_close'],
  ['booking_open', 'booking_close'], ['election_date', 'start_date'], ['election_date', 'approval_date'], ['hire_date', 'retirement_date'], ['effectiveDate', 'expectedReturn'], ['bmfrom', 'bmto'], ['open_d', 'close_d']];
function dpLinked(el) {
  const scope = el.form || el.closest('.card, .modal, form, .row') || document, key = el.name || el.id, out = {};
  const get = k => { const o = scope.querySelector(`[name="${k}"], #${k}`); return o && o !== el ? (o.value || '').slice(0, 10) : ''; };
  DP_PAIRS.forEach(([a, b]) => {
    if (key === b) { const v = get(a); if (v && (!out.after || v > out.after)) out.after = v; }
    if (key === a) { const v = get(b); if (v && (!out.before || v < out.before)) out.before = v; }
  });
  return out;
}
// يمنع حفظ نموذج فيه نهاية تسبق بدايتها
document.addEventListener('submit', e => {
  const f = e.target; if (!(f instanceof HTMLFormElement)) return;
  for (const [a, b] of DP_PAIRS) {
    const A = f.elements[a], B = f.elements[b];
    if (A && B && A.value && B.value && B.value.slice(0, 10) < A.value.slice(0, 10)) {
      e.preventDefault(); e.stopImmediatePropagation();
      const la = (A.closest('label') || {}).innerText || a, lb = (B.closest('label') || {}).innerText || b;
      if (typeof toast === 'function') toast(`«${lb.trim()}» لا يسبق «${la.trim()}»`, true);
      B.focus(); return;
    }
  }
}, true);
// كل حقل تاريخ يُضاف لاحقاً بأي طريقة يأخذ تقويم المنظومة تلقائياً (لا تقويم المتصفح)
new MutationObserver(ms => {
  for (const m of ms) for (const n of m.addedNodes) {
    if (n.nodeType !== 1) continue;
    if (n.matches && n.matches('input[type="date"], input[type="month"]') ? true : n.querySelector && n.querySelector('input[type="date"], input[type="month"]')) {
      enhanceUI(n.matches('input') ? n.parentNode : n);
    }
  }
}).observe(document.documentElement, { childList: true, subtree: true });

// جداول السجلات (.bnk-stmt-tbl) تأخذ عناوين الأعمدة على خلاياها لتُعرض بطاقات على الموبايل (المصفوفات bm-t/pm تبقى بتمرير)
function cardifyTables(root) {
  (root.querySelectorAll ? root : document).querySelectorAll('table.bnk-stmt-tbl:not(.mc):not(.bm-t)').forEach(t => {
    const hr = t.tHead && t.tHead.rows[t.tHead.rows.length - 1]; if (!hr || t.tHead.rows.length > 1) return;
    const lbl = [...hr.cells].map(c => c.textContent.replace(/[▲▼↕]/g, '').trim());
    [...t.tBodies].concat(t.tFoot ? [t.tFoot] : []).forEach(b => [...b.rows].forEach(r => { let i = 0;
      [...r.cells].forEach(c => { if (!c.dataset.l) c.dataset.l = lbl[i] || ''; i += c.colSpan || 1; }); }));
    t.classList.add('mc');
  });
}
let _cfq = 0;
new MutationObserver(() => { if (!_cfq) _cfq = requestAnimationFrame(() => { _cfq = 0; cardifyTables(document); }); }).observe(document.documentElement, { childList: true, subtree: true });
// الموبايل: أي جدول بيانات (خارج المستندات المطبوعة) يتحوّل لكروت — كل خلية بعنوان عمودها، بلا تمرير أفقي
function mobileTables(root = document) {
  if (window.innerWidth > 640) return;
  const isZero = x => /^(0|٠|—|-|·|0[.,]00|٠[.,]٠٠|٠٫٠٠)?$/.test(x.replace(/\s|ج\.?م?|ج/g, ''));
  root.querySelectorAll('table:not(.mc-done)').forEach(t => {
    t.classList.add('mc-done');
    if (t.closest('.erp-doc, .no-mcards, #printArea') || t.classList.contains('no-mcards') || !t.tHead) return;
    // خريطة الرأس (تدعم rowspan/colspan): عنوان كل عمود = أسفل خلية فوقه، مسبوقاً باسم المجموعة إن وُجدت
    const grid = [];
    [...t.tHead.rows].forEach((r, ri) => { let ci = 0; [...r.cells].forEach(c => {
      while (grid[ri] && grid[ri][ci]) ci++;
      for (let a = 0; a < c.rowSpan; a++) for (let b = 0; b < c.colSpan; b++) { (grid[ri + a] = grid[ri + a] || [])[ci + b] = c; }
      ci += c.colSpan; }); });
    const cols = Math.max(0, ...grid.map(r => r.length)); if (cols < 3) return;
    const txt = c => c ? c.textContent.replace(/[▲▼]/g, '').replace(/\s+/g, ' ').trim() : '';
    const lbl = [...Array(cols)].map((_, k) => { const bot = grid[grid.length - 1][k];
      return txt(bot); });
    t.classList.add('mcards'); if (cols > 8) t.classList.add('mc-many');
    [...t.tBodies, ...(t.tFoot ? [t.tFoot] : [])].forEach(tb => [...tb.rows].forEach(r => {
      let k = 0, head = 0; [...r.cells].forEach(c => { if (c.colSpan > 1) { c.classList.add('mc-wide'); k += c.colSpan; return; }
        const l = lbl[k++] || ''; if (l && !/^(#|م|ت|مسلسل)$/.test(l)) c.dataset.l = l; else { c.classList.add('mc-idx'); return; }
        // أول خلية فيها اسم (نص طويل) = عنوان الكارت بلا تسمية
        if (!head && tb !== t.tFoot && /الاسم|العضو|البيان|الفئة|اسم|الوصف|البند/.test(l) && !c.querySelector('input,select')) { head = 1; c.classList.add('mc-head'); }
        const has = c.querySelector('input,select,textarea,button,img');
        if (!has && (!c.textContent.trim() || (cols > 8 && c.dataset.l && isZero(c.textContent)))) c.classList.add('mc-empty'); });
    }));
  });
}
function enhanceUI(root = document) {
  mobileTables(root);
  root.querySelectorAll('input[type="date"], input[type="month"]').forEach(el => {
    const mode = el.type;
    el.dataset.dp = mode;
    if (el.min) el.dataset.dpMin = el.min;
    if (el.max) el.dataset.dpMax = el.max;
    el.type = 'text';
    el.dir = 'ltr';
    el.autocomplete = 'off';
    if (!el.placeholder) el.placeholder = mode === 'month' ? 'YYYY-MM' : 'YYYY-MM-DD';
    const wrap = document.createElement('div');
    wrap.className = 'dp-field';
    if (el.style.flex) { wrap.style.flex = el.style.flex; el.style.flex = ''; }
    if (el.style.maxWidth) { wrap.style.maxWidth = el.style.maxWidth; el.style.maxWidth = ''; }
    if (el.style.minWidth) { wrap.style.minWidth = el.style.minWidth; el.style.minWidth = ''; }
    el.parentNode.insertBefore(wrap, el);
    wrap.appendChild(el);
    const btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'dp-btn'; btn.tabIndex = -1; btn.textContent = '📅'; btn.title = 'فتح التقويم';
    wrap.appendChild(btn);
    btn.onclick = ev => { ev.preventDefault(); ev.stopPropagation(); openDP(el); };
    el.addEventListener('click', () => openDP(el));
    el.addEventListener('blur', () => {
      const v = el.value.trim(); if (!v) return;
      if (mode === 'date' && typeof parseAnyDate === 'function') { const isoD = parseAnyDate(v); if (isoD) el.value = isoD; }
    });
  });
  root.querySelectorAll('input[name="amount"]:not([data-tfq]), input[data-tafqeet]:not([data-tfq])').forEach(el => {
    if (['hidden', 'checkbox', 'radio'].includes(el.type)) return;
    el.dataset.tfq = '1';
    const box = document.createElement('div');
    box.className = 'amt-words';
    el.insertAdjacentElement('afterend', box);
    const sync = () => {
      const n = +String(el.value || '').replace(/,/g, '');
      box.textContent = n > 0 && typeof tafqeet === 'function' ? '💰 ' + tafqeet(n) : '';
    };
    el.addEventListener('input', sync);
    sync();
  });
}

function openModal(html, onMount, cls = '') {
  closeDP();
  const m = $('#modal');
  m.ppRestore = null;
  m.className = ('modal ' + cls).trim();
  let title = 'نافذة إجرائية', rest = html;
  const hm = String(html).match(/<h3[^>]*>([\s\S]*?)<\/h3>/i);
  if (hm) { title = hm[1]; rest = String(html).replace(hm[0], ''); }
  m.innerHTML = `<div class="sheet">
    <div class="m-head"><h3>${title}</h3><button type="button" class="m-x" data-mclose title="إغلاق">✕</button></div>
    <div class="m-body">${rest}</div></div>`;
  m.hidden = false;
  m.onclick = e => { if (e.target === m) closeModal(); };
  m.querySelector('[data-mclose]').onclick = closeModal;
  m.querySelectorAll('[data-close]').forEach(b => { b.onclick = closeModal; });
  onMount && onMount(m);
  enhanceUI(m);
}
function closeModal() { closeDP(); const m = $('#modal'); m.hidden = true; m.className = 'modal'; m.innerHTML = ''; const restore = m.ppRestore; m.ppRestore = null; if (restore) restore(); }
const formData = el => Object.fromEntries([...el.querySelectorAll('[name]')].map(i =>
  [i.name, i.type === 'checkbox' ? i.checked : i.value.trim()]));
async function busy(btn, fn) { btn.disabled = true; try { return await fn(); } finally { btn.disabled = false; } }

// ───────── الدخول ─────────
// ── بوابة الدخول الموحدة (نفس نمط الكتب ورعايتي): اختيار الفئة ثم الدخول أو التسجيل ──
const APP_NAME = C.APP_NAME || 'نقابتي', APP_SLOGAN = C.APP_SLOGAN || 'نقابتك معاك… في كل خطوة';
const ENTRY = {
  emp: { ic: '👔', t: 'المصرية للاتصالات', s: 'أعضاء النقابة العامة والمستقلة', id: 'الرقم الوظيفي', ph: 'مثال 97117' },
  retiree: { ic: '🧓', t: 'المعاشات', s: 'المحالون للمعاش والمستقيلون', id: 'الرقم الوظيفي أو رقم العضوية', ph: '97117 أو G-2026-00001', reg: true, org: 'آخر جهة عمل / سنترال', orgReq: true },
  outsource: { ic: '🏢', t: 'التعهيد', s: 'العاملون بشركات التعهيد', id: 'رقم العضوية', ph: 'G-2026-00001', reg: true, org: 'الشركة', orgReq: true, orgList: ['Tedata', 'IBS', 'Proserve', 'عقود يومية'] },
  guest: { ic: '🤝', t: 'الزوار', s: 'غير الأعضاء — الفعاليات فقط', id: 'رقم العضوية', ph: 'G-2026-00001', reg: true, org: 'جهة العمل (اختياري)' },
};
const loginKind = id => /[^\d\s]/.test(toEnDigits(String(id || '').trim())) ? 'staff' : 'member';
// ── أيقونات الفئات: رسوم خطية حديثة (بدل الشخصيات الكرتونية) داخل دائرة متدرجة ──
const LG_SVG = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
// صور الفئات (صور النقابة المعتمدة في web/img/av — نفس صور الأعضاء والأسرة في كامل المنظومة)
const LG_PEOPLE = Object.fromEntries([['emp', 'man'], ['retiree', 'oldman'], ['outsource', 'boy'], ['guest', 'woman']].map(([k, f]) => [k, `<img src="img/av/${f}.webp" alt="" loading="lazy">`]));
// أيقونات الحقول والعناصر (SVG خفيفة بدل الرموز التعبيرية)
const LG_FI = {
  id: LG_SVG('<rect x="3" y="5" width="18" height="14" rx="2.5"/><circle cx="9" cy="11" r="2.2"/><path d="M5.8 16c.5-1.5 1.7-2.3 3.2-2.3s2.7.8 3.2 2.3M14.5 10h4M14.5 13.5h3"/>'),
  pin: LG_SVG('<rect x="4.5" y="10.5" width="15" height="10" rx="2.5"/><path d="M8 10.5V7.8a4 4 0 0 1 8 0v2.7"/><circle cx="12" cy="15.5" r="1.3"/>'),
  mob: LG_SVG('<rect x="7" y="2.8" width="10" height="18.4" rx="2.4"/><path d="M10.8 18h2.4"/>'),
  user: LG_SVG('<circle cx="12" cy="8" r="3.6"/><path d="M5 20.5c.7-3.8 3.5-6 7-6s6.3 2.2 7 6"/>'),
  eye: LG_SVG('<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>'),
  eyeOff: LG_SVG('<path d="M3 3l18 18"/><path d="M10.6 5.6A9.6 9.6 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a17 17 0 0 1-2.9 3.6M6.4 6.5A16.6 16.6 0 0 0 2.5 12s3.5 6.5 9.5 6.5c1.6 0 3-.4 4.3-1"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>'),
  shield: LG_SVG('<path d="M12 3l7 3v5c0 4.5-3 8.3-7 10-4-1.7-7-5.5-7-10V6z"/><path d="M9 12l2.2 2.2L15.5 10"/>'),
  key: LG_SVG('<circle cx="8" cy="15" r="4"/><path d="M11 12l8.5-8.5M16.5 6.5l2.5 2.5M14 9l2 2"/>'),
};
// إخفاء الأرقام السرية بـ CSS بدل type=password ⇒ يظهر لوحة أرقام فعلاً على iOS/أندرويد (type=password يتجاهل inputmode على iOS)
const PIN_TXT = (() => { try { return !!(window.CSS && CSS.supports && CSS.supports('-webkit-text-security', 'disc')); } catch (_) { return false; } })();
const NUM_ATTR = 'inputmode="numeric" pattern="[0-9]*" autocorrect="off" spellcheck="false"';
const pinAttr = () => `type="${PIN_TXT ? 'text' : 'password'}" class="input pin-mask" ${NUM_ATTR}`;
// رمز الخروج: زر تشغيل/إيقاف حديث بدل الباب
const uiPaths={
  call:'M7 3H4Q2 3 3 8Q6 19 17 21Q21 22 21 19V16L16 14L14 16Q10 14 8 10L10 8Z',
  case:'M4 7h16q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V9q0-2 2-2M8 7V5q0-2 2-2h4q2 0 2 2v2M2 12q10 5 20 0M12 13v3',
  wifi:'M2 8Q12 0 22 8M5 12Q12 6 19 12M8 16Q12 12 16 16M12 20v-.5',
  bus:'M4 17V6Q4 3 12 3T20 6V17Q20 19 18 19H6Q4 19 4 17M4 12H20M8 15.5h1m6 0h1M6 19v2m12-2v2M4 7h16',
  rise:'M3 18l6-6 4 4 8-10M14 6h7v7',
  news:'M5 18V3h16v15q0 3-3 3H5q-3 0-3-3V8h3M9 7h8M9 11h8M9 15h4',
  pin:'M12 22Q4 14 4 10a8 8 0 1 1 16 0q0 4-8 12M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  shield:'M12 2 3 6v5q0 7 9 11 9-4 9-11V6Z M8 12l3 3 5-6',menu:'M3 6h18M3 12h18M3 18h18',id:'M4 4h16q2 0 2 2v12q0 2-2 2H4q-2 0-2-2V6q0-2 2-2 M6 15q2-4 5 0 M10 10a1.5 1.5 0 1 1-3 0 1.5 1.5 0 1 1 3 0 M14 10h4m-4 4h4',lock:'M6 10h12q2 0 2 2v7q0 2-2 2H6q-2 0-2-2v-7q0-2 2-2M7 10V7a5 5 0 1 1 10 0v3M12 14v3',phone:'M7 2h10q2 0 2 2v16q0 2-2 2H7q-2 0-2-2V4q0-2 2-2M11 18h2',eye:'M2 12Q12-4 22 12 12 28 2 12 M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',left:'M15 6l-6 6 6 6',go:'M21 12H3m7-7-7 7 7 7',people:'M15 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M3 21v-2q0-5 8-5t8 5v2 M18 4q5 3 0 6m2 5q3 1 3 5',x:'M6 6l12 12M18 6 6 18',gift:'M3 8h18v5H3z M5 13v8h14v-8M12 8v13M12 8Q2 8 6 3q4-2 6 5 2-7 6-5 4 5-6 5',heart:'M12 21Q-4 9 5 4q4-2 7 2 3-4 7-2 9 5-7 17 M2 12h6l2-3 3 6 2-3h7',book:'M12 6Q8 3 2 4v15q5-1 10 2 5-3 10-2V4Q16 3 12 6v15',sun:'M3 16Q0 3 16 2q-2 7-13 14M3 16Q4 7 16 2q5 2 5 7-7-1-18 7M12 10l4 9M3 21h18',hall:'M2 9l10-6 10 6H2M5 12v6m5-6v6m4-6v6m5-6v6M2 21h20',cal:'M3 5h18v16H3zM7 3v4m10-4v4M3 10h18M7 14h2m3 0h2m3 0h1M7 17h2',info:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 11v6m0-10v.5'}
const uiIcon=k=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+uiPaths[k]+'"/></svg>';
const ICO_OUT = '<svg class="ico-out" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3.5v7.5"/><path d="M7.2 6.4a7.5 7.5 0 1 0 9.6 0"/></svg>';
const lgField = (ic, inner) => `<div class="lg-fi"><i class="lg-fi-ic">${LG_FI[ic]}</i>${inner}</div>`;
const LG_ICONS = {
  grant: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="8" width="18" height="13" rx="2"/><path d="M12 8v13M3 12h18M12 8S9.5 3 7 4.5 8.5 8 12 8zm0 0s2.5-5 5-3.5S15.5 8 12 8z"/></svg>',
  trip: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3 18c2.5 0 2.5-1.5 5-1.5s2.5 1.5 5 1.5 2.5-1.5 5-1.5 2 1 3 1.3"/><path d="M12 14V4l6 4-6 2"/><path d="M6 14h12"/></svg>',
  book: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3 5.5C5.5 4 9 4 12 6c3-2 6.5-2 9-.5V19c-2.5-1.5-6-1.5-9 .5-3-2-6.5-2-9-.5z"/><path d="M12 6v13.5"/></svg>',
  care: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20s-7.5-4.4-7.5-10A4.3 4.3 0 0 1 12 7.3 4.3 4.3 0 0 1 19.5 10c0 5.6-7.5 10-7.5 10z"/><path d="M12 10.5v5M9.5 13h5"/></svg>',
};
// ── «مرحباً بعودتك»: يُحفظ على هذا الجهاز فقط (عند «تذكرني») الرقم الوظيفي والموبايل والاسم الأول ⇒ الدخول التالي بآخر 4 أرقام فقط ──
const LG_KEY = 'erp_last_member_v2';
const lgSaved = () => { try { const v = JSON.parse(localStorage.getItem(LG_KEY) || 'null'); return v && v.id && v.mobile ? v : null; } catch (_) { return null; } };
const lgGreet = () => { const h = new Date().getHours(); return h < 12 ? ['صباح الخير', '☀️'] : h < 18 ? ['مساء الخير', '🌤️'] : ['مساء الخير', '🌙']; };
// خطوط الإشارة وشبكة الاتصالات في رأس بوابة الهاتف.
const gateSignal = `<svg class="gate-signal" viewBox="0 0 390 148" preserveAspectRatio="none" fill="none" aria-hidden="true">
  <defs>
    <linearGradient id="gate-thread"><stop stop-color="currentColor"/><stop offset=".3" stop-color="currentColor" stop-opacity="0"/><stop offset=".71" stop-color="currentColor" stop-opacity="0"/><stop offset=".86" stop-color="currentColor"/><stop offset="1" stop-color="currentColor" stop-opacity=".45"/></linearGradient>
    <linearGradient id="gate-metal" x2=".8" y2="1"><stop stop-color="#ffde8d"/><stop offset=".5" stop-color="#c59643"/><stop offset="1" stop-color="#76418f"/></linearGradient>
  </defs>
  <g stroke="url(#gate-thread)" opacity=".26" stroke-width=".55">
    ${Array.from({length:15},(_,n)=>`<path d="M-5 ${53+4*n} C60 ${77-3*n} 87 68 152 67 S231 ${102-3*n} 274 ${49+n} S345 ${36+6*n} 398 ${80-3*n}"/>`).join('')}
  </g>
  <g stroke="#d4ab61" opacity=".62" stroke-width=".75"><path d="M38 23v105M350 11v101M367 50v31M329 25v32" stroke-dasharray="1 2"/><path d="M21 46v32M38 23v43M350 11v53M367 50v21"/></g>
  <g fill="#d6a746"><circle cx="38" cy="23" r="2.5"/><circle cx="350" cy="11" r="2.5"/><circle cx="367" cy="50" r="2"/><circle cx="21" cy="46" r="1.5"/></g>
  <g class="gate-tower"><g stroke="currentColor" stroke-width="1.15"><path d="m23 91 11-33 19 17-30 16 26 14 4-30 20-10"/></g>
  ${[[23,91],[34,58],[53,75],[49,105]].map(([x,y])=>`<g transform="translate(${x} ${y})"><circle r="8" fill="url(#gate-metal)"/><circle cy="-2" r="2.5" fill="#492263"/><path d="M-5 5Q0-2 5 5Q0 10-5 5" fill="#492263"/></g>`).join('')}
  <g stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="2">
    <path d="M63 93h23M66 93l9-32 9 32M68 88l11-10-6-8m9 18L70 78l7-8M75 60v-5"/>
    <path d="M70 51q-5 5 0 10m10-10q5 5 0 10m-14-14q-9 9 0 18m18-18q9 9 0 18"/>
  </g><circle cx="75" cy="56" r="3" fill="#d6a746"/></g>
</svg>`;
function loginView() {
  if (S.lgTab === 'quick' && !lgSaved()) S.lgTab = 'emp';
  if (!S.lgTab && lgSaved()) S.lgTab = 'quick';
  const quick = S.lgTab === 'quick' && lgSaved();
  const t = !S.lgTab || ['pick','quick'].includes(S.lgTab) ? 'emp' : S.lgTab;
  const flash = S.lgFlash; S.lgFlash = '';
  const mode = S.lgMode || 'login', isAdm = t === 'adm';
  const employee = t === 'emp' || (t === 'retiree' && mode === 'login');
  const c = t !== 'retiree' ? ENTRY[t] : { ...ENTRY.retiree, id: employee ? ENTRY.emp.id : ENTRY.guest.id, ph: employee ? ENTRY.emp.ph : ENTRY.guest.ph };
  let body;
  const icon=uiIcon,mark=(k,c='')=>'<span class="mark '+c+'">'+icon(k)+'</span>',bt=(key,html,c='')=>'<button type="button" class="'+c+'" data-gate="'+key+'">'+html+'</button>',line=(key,ic,title,desc='',c='')=>bt(key,mark(ic,c)+'<span>'+title+'<small>'+desc+'</small></span>'+icon('left'),'line')
    if (c && c.reg && mode === 'register') body = `<div class="lg-note">بعد التسجيل، ادخل برقم العضوية وآخر ٤ أرقام من الرقم القومي.</div>
      <form id="rf" data-nodraft novalidate>
        <label class="f"><span>الاسم ثلاثياً على الأقل</span><input class="input" name="name" required autocomplete="name"></label>
        <label class="f"><span>الرقم القومي (14 رقماً)</span><input class="input" name="nationalId" inputmode="numeric" maxlength="14" required dir="ltr" data-digits></label>
        <label class="f"><span>رقم الموبايل</span><input class="input" name="mobile" inputmode="tel" maxlength="11" required dir="ltr" placeholder="01xxxxxxxxx" data-digits></label>
        <label class="f"><span>${esc(c.org)}</span>${c.orgList ? `<select class="input" name="org" required><option value="">اختر الشركة</option>${options(c.orgList, '')}</select>` : `<input class="input" name="org" ${c.orgReq ? 'required' : ''}>`}</label>
        <div id="lerr" aria-live="polite"></div><button class="primary" type="submit">إنشاء الحساب</button></form>`;
    else body = `<form id="lf" data-nodraft novalidate>
        <label class="f"><span>${isAdm ? 'اسم المستخدم' : esc(c.id)}</span>${lgField(isAdm ? 'user' : 'id', `<input class="input" name="id" id="lfId" autocomplete="username" autocapitalize="none" spellcheck="false" dir="ltr" placeholder="${isAdm ? 'username' : esc(c.ph)}" ${employee ? NUM_ATTR + ' maxlength="9" data-num enterkeyhint="next"' : 'enterkeyhint="next"'} required>`)}</label>
        <label class="f"><span>${isAdm ? 'كلمة المرور' : 'آخر ٤ أرقام من الرقم القومي'}</span>
          <div class="pw-wrap lg-fi"><i class="lg-fi-ic">${LG_FI.pin}</i><input name="secret" id="lfSec" ${isAdm ? 'class="input" type="password"' : pinAttr() + ' maxlength="4" data-num data-next="lfMob" enterkeyhint="next"'} dir="ltr" autocomplete="current-password" required placeholder="••••">
          <button type="button" class="pw-eye" id="lfEye" aria-pressed="false" aria-label="إظهار" title="إظهار / إخفاء">${LG_FI.eye}</button></div>${isAdm ? '<small class="lg-caps" id="lfCaps" hidden>⇪ زر الأحرف الكبيرة (Caps Lock) مفعّل</small>' : ''}</label>
        ${!employee ? '' : `<label class="f"><span>رقم الموبايل المسجّل</span>${lgField('mob', `<input class="input" name="mobile" id="lfMob" type="tel" ${NUM_ATTR} maxlength="11" data-num dir="ltr" placeholder="01xxxxxxxxx" autocomplete="tel" enterkeyhint="go">`)}</label>`}
        ${isAdm || t === 'emp' || t === 'retiree' ? `<label class="f" id="lfOtpBox" hidden><span>🔐 رمز التحقق (6 أرقام من تطبيق المصادقة)</span><input class="input" name="otp" id="lfOtp" ${NUM_ATTR} data-num autocomplete="one-time-code" maxlength="6" dir="ltr" placeholder="123456"></label>` : ''}
        <label class="lf-rem"><input type="checkbox" name="remember"> تذكّرني على هذا الجهاز</label>
        <small id="rememberNote" hidden>ستبقى الجلسة على هذا الجهاز.${employee ? ' سنحفظ الاسم المختصر والرقم الوظيفي والموبايل.' : ''}</small>
        <div id="lerr" aria-live="polite"></div><button class="primary" type="submit" id="lfBtn">تسجيل الدخول ${icon("go")}</button></form>
      ${t === 'emp' ? '<div class="lf-help"><button type="button" class="help" id="actvBtn">' + LG_FI.key + ' تعذّر الدخول؟ <strong>اطلب تفعيل حسابك</strong></button></div>' : ''}`;

  const other = line('retiree','id','المعاشات','المحالون للمعاش والمستقيلون','amber') +
    line('outsource','hall','التعهيد','العاملون بشركات التعهيد','blue') +
    line('guest','cal','الزوار','لغير الأعضاء فقط لحضور الفعاليات','teal');
  const choices = t === 'retiree' ? '<button type="button" data-lgm="login">الرقم الوظيفي</button><button type="button" data-lgm="number">رقم العضوية</button>' :
    '<button type="button" data-lgm="login">دخول</button>';
  const sub = t !== 'emp';
  const intro = isAdm ? 'للمشرفين المصرّح لهم فقط' : !sub ? 'موظف بالشركة؟ ادخل برقمك الوظيفي دون تسجيل جديد.' :
    t === 'guest' ? 'لغير أعضاء النقابة فقط لحضور الفعاليات' : c.s;
  return `<div class="ng"><div class="ng-bg" aria-hidden="true"><svg viewBox="0 0 400 300" preserveAspectRatio="none" fill="none"><path d="M-10 190C70 120 130 210 210 150S340 60 410 110" stroke="rgba(255,255,255,.22)" stroke-width="1.2"/><path d="M-10 215C80 150 150 240 230 175S350 90 410 140" stroke="rgba(255,255,255,.14)" stroke-width="1"/><path d="M-10 120C60 70 140 140 220 90S350 30 410 70L410 0L-10 0Z" fill="rgba(255,255,255,.05)"/></svg>${[[12,22],[28,8],[84,16],[92,40],[6,48],[70,6],[50,30]].map(([x,y])=>`<i style="left:${x}%;top:${y}%"></i>`).join('')}</div>
    <div class="ng-bar"><button type="button" class="ng-theme" data-ngtheme aria-label="تبديل الوضع الليلي والنهاري" title="الوضع الليلي / النهاري"><i class="t-moon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5z"/></svg></i><i class="t-sun"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/></svg></i></button>
    <button type="button" class="admin" data-lg="${isAdm?'pick':'adm'}" aria-label="${isAdm?'دخول الأعضاء':'دخول الإدارة'}" title="${isAdm?'دخول الأعضاء':'دخول الإدارة'}">${icon(isAdm?'people':'shield')}</button></div>
    <div class="ng-brand"><div class="ng-logo"><img alt="النقابة العامة للعاملين بالاتصالات" src="img/logo-union.png"></div><h1>نقابتي</h1><div class="ng-slogan">نقابتك… أقرب مما تتخيّل</div><div class="ng-slogan2">معاك… في كل خطوة</div><p class="ng-org">النقابة العامة بالمصرية للاتصالات بالدقهلية</p></div>
    <div class="ng-pane">
    <main class="ng-main"><article>${quick ? loginQuickView(quick) : `<div class="row intro"><span class="mark">${icon(isAdm?'shield':'id')}</span><div><h2>${isAdm ? 'دخول الإدارة' : sub ? c.t : 'بوابة الأعضاء'}</h2><p>${intro}</p></div>
    ${sub ? '<button type="button" class="return" data-lg="pick" aria-label="عودة لدخول الموظفين">'+icon('x')+'</button>':''}</div>
    ${sub && !isAdm ? '<div class="modes">'+choices+'<button type="button" data-lgm="register">تسجيل جديد</button></div>':''}
    ${flash ? '<div class="lg-flash" role="alert">' + icon('info') + '<span>' + esc(flash) + '</span></div>' : ''}${body}`}${lastLogoutNote()}</article>
    ${isAdm && !quick ? bt('other',mark('people','teal')+'<span><b>المعاشات والتعهيد والزوار</b></span>'+icon('left'),'other') : ''}
    </main>
    <footer class="gate-byline"><span class="ng-rights">جميع الحقوق محفوظة</span><span class="ng-by"><strong>${esc(C.AUTHOR)}</strong></span><span class="ng-ver">الإصدار <bdi dir="ltr">${esc(C.APP_VERSION)}</bdi></span></footer></div>
    <template id="gateOther"><div class="note">موظف بالمصرية للاتصالات؟ ادخل برقمك الوظيفي من الصفحة الرئيسية دون إنشاء حساب زائر.<br>${bt('emp','العودة لدخول الموظفين '+icon('go'))}</div>${other}</template>
  </div>`;
}
function gateAction(k) {
  const gate = $('.ng'); if (!gate) return;
  if (['emp','retiree','outsource','guest'].includes(k)) {
    closeModal();
    if (k === 'emp' && $('#lfMob') && (S.lgTab || 'emp') === 'emp') { $('#lfId').focus(); return; }
    lgPush(); S.lgTab = k; S.lgMode = 'login'; render(); return;
  }
  if (k !== 'other') return;
  openModal(`<h3>دخول الفئات الأخرى</h3><div class="nk-gate">${$('#gateOther').innerHTML}</div>`, () => {
    $('#modal').querySelectorAll('[data-gate]').forEach(b => b.onclick = () => gateAction(b.dataset.gate));
  }, 'gate-modal');
}
function gateError(el, msg) {
  if (el.getAttribute('aria-invalid')) { el.focus(); return; }
  const box = document.createElement('div');
  box.id = 'gateErr-' + el.name; box.className = 'error'; box.setAttribute('role','alert'); box.textContent = msg;
  el.setAttribute('aria-invalid','true'); el.setAttribute('aria-describedby',box.id);
  (el.closest('.f') || el).after(box);
  el.addEventListener('input', () => { box.remove(); el.removeAttribute('aria-invalid'); el.removeAttribute('aria-describedby'); }, {once:true});
  el.focus();
}
function loginQuickView(v) {
  const [gr, gi] = lgGreet(), nm = v.name || 'عضو النقابة';
  return `<div class="lg-me"><div class="lg-av"><img src="${esc(String(v.av || 'img/av/man.webp').replace(/\.svg$/, '.webp'))}" alt=""></div><small>${gr} ${gi}</small><h2>مرحباً بعودتك، ${esc(nm)}</h2>
      <p>الرقم الوظيفي <b dir="ltr">${esc(v.id)}</b> · الموبايل المنتهي بـ <b dir="ltr">${esc(String(v.mobile).slice(-3))}</b></p></div>
      <form id="lf" data-nodraft novalidate><input type="hidden" name="id" value="${esc(v.id)}"><input type="hidden" name="mobile" value="${esc(v.mobile)}">
        <label class="f lg-pin"><span>آخر 4 أرقام من رقمك القومي</span><input name="secret" id="lfSec" ${pinAttr()} maxlength="4" dir="ltr" autocomplete="current-password" placeholder="• • • •" enterkeyhint="go" required></label>
        <label class="f" id="lfOtpBox" hidden><span>رمز التحقق من تطبيق المصادقة</span><input class="input" id="lfOtp" name="otp" ${NUM_ATTR} maxlength="6" autocomplete="one-time-code"></label>
        <input type="checkbox" name="remember" checked hidden>
        <div id="lerr" aria-live="polite"></div><button class="primary" type="submit" id="lfBtn">تسجيل الدخول</button></form>
      <button type="button" class="help" data-lgforget>إزالة بياناتي والدخول بحساب آخر</button>`;
}
// فقاعة إرشاد تحت زر التبديل العلوي (تظهر حتى 3 مرات على الجهاز أو حتى «فهمت»)
function roleTip() {
  let n = 0; try { n = +localStorage.getItem('erp_roletip') || 0; } catch (_) {}
  const b = document.querySelector('.view-sw'); if (!b || n >= 3 || document.querySelector('.role-tip')) return;
  try { localStorage.setItem('erp_roletip', n + 1); } catch (_) {}
  const r = b.getBoundingClientRect(), off = isOfficer(), el = document.createElement('div');
  el.className = 'role-tip'; el.setAttribute('role', 'status');
  el.innerHTML = `<i class="rt-ar"></i><b>👋 أنت الآن في تطبيق العضو</b><span>${off ? `للوصول إلى ${esc(secTitle())} اضغط هذه الأيقونة بالأعلى، واضغطها مرة أخرى للعودة.` : 'للانتقال إلى لوحة الإدارة اضغط هذه الأيقونة بالأعلى في أي وقت.'}</span><button type="button">فهمت</button>`;
  const w = Math.min(280, innerWidth - 20), left = Math.max(10, Math.min(innerWidth - w - 10, r.left + r.width / 2 - w / 2));
  el.style.cssText = `top:${r.bottom + 10}px;left:${left}px;width:${w}px`; el.querySelector('.rt-ar').style.left = (r.left + r.width / 2 - left - 7) + 'px';
  document.body.appendChild(el); b.classList.add('vs-pulse');
  const close = () => { el.remove(); b.classList.remove('vs-pulse'); };
  el.querySelector('button').onclick = () => { try { localStorage.setItem('erp_roletip', 9); } catch (_) {} close(); };
  setTimeout(close, 12000); addEventListener('hashchange', close, { once: true });
}
function bindLogin() {
  const app = $('#app');
  const thb = app.querySelector('[data-ngtheme]'); if (thb) thb.onclick = () => { const dark = document.documentElement.getAttribute('data-theme') === 'dark'; try { localStorage.setItem('nk-theme', dark ? 'light' : 'dark'); } catch (_) {} if (window.nkTheme) nkTheme.apply(); };
  try { localStorage.removeItem('erp_last_member'); } catch (_) {}
  app.querySelectorAll('[data-gate]').forEach(b => b.onclick = () => gateAction(b.dataset.gate));
  const rem = app.querySelector('[name=remember]');
  if (rem && $('#rememberNote')) rem.onchange = () => { $('#rememberNote').hidden = !rem.checked; };
  app.querySelectorAll('[data-lgm]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.lgm === (S.lgMode || 'login'))));
  const fg = app.querySelector('[data-lgforget]'); if (fg) fg.onclick = () => { lgPush(); try { localStorage.removeItem(LG_KEY); } catch (_) {} S.lgTab = 'emp'; S.lgMode = 'login'; render(); };
  const q = S.lgTab === 'quick', qs = q && $('#lfSec'); if (qs) { qs.oninput = () => { qs.value = toEnDigits(qs.value).replace(/\D/g, '').slice(0, 4); if (qs.value.length === 4) $('#lf').requestSubmit(); }; }
  if (S.lgPrefill && $('#lfId')) { $('#lfId').value = S.lgPrefill; $('#lfId').dispatchEvent(new Event('input')); S.lgPrefill = null; }
  app.querySelectorAll('[data-lg]').forEach(b => b.onclick = () => { lgPush(); S.lgTab = b.dataset.lg === 'pick' ? 'emp' : b.dataset.lg; S.lgMode = 'login'; render(); });
  app.querySelectorAll('[data-lgm]').forEach(b => b.onclick = () => { lgPush(); S.lgMode = b.dataset.lgm; render(); });
  const t = S.lgTab === 'quick' ? 'emp' : S.lgTab === 'pick' ? 'emp' : S.lgTab || 'emp', sec = $('#lfSec'), idIn = $('#lfId');
  if ((idIn || qs) && matchMedia('(pointer:fine) and (min-width:900px)').matches) setTimeout(() => (idIn || qs).focus({preventScroll:true}), 50);
  const caps = $('#lfCaps'); if (caps && sec) ['keydown', 'keyup'].forEach(ev => sec.addEventListener(ev, e => { if (e.getModifierState) caps.hidden = !e.getModifierState('CapsLock'); }));
  const eye = $('#lfEye'); if (eye) eye.onclick = () => { const masked = sec.classList.contains('pin-mask') && PIN_TXT ? !sec.classList.contains('show') : sec.type === 'password';
    if (sec.classList.contains('pin-mask') && PIN_TXT) sec.classList.toggle('show', masked); else sec.type = masked ? 'text' : 'password'; eye.setAttribute('aria-pressed', String(masked)); eye.setAttribute('aria-label', masked ? 'إخفاء' : 'إظهار'); eye.innerHTML = masked ? LG_FI.eyeOff : LG_FI.eye; sec.focus(); };
  // خانات الأرقام: تحويل الأرقام العربية وحذف غير الأرقام + الانتقال التلقائي للخانة التالية عند اكتمال آخر 4
  app.querySelectorAll('#lf [data-num]').forEach(el => el.addEventListener('input', () => { const v = toEnDigits(el.value).replace(/\D/g, '').slice(0, +el.maxLength > 0 ? +el.maxLength : 20); if (v !== el.value) el.value = v;
    if (el.dataset.next && v.length === +el.maxLength) { const n = $('#' + el.dataset.next); if (n && !n.value) n.focus(); } }));
  const rf = $('#rf');
  if (rf) rf.onsubmit = async e => {
    e.preventDefault(); const d = formData(rf); d.nationalId = toEnDigits(d.nationalId); d.mobile = toEnDigits(d.mobile);
    if (!d.name || d.name.trim().split(/\s+/).length < 3) return gateError(rf.elements.name,'اكتب الاسم الثلاثي.');
    if (!/^\d{14}$/.test(d.nationalId)) return gateError(rf.elements.nationalId,'اكتب الرقم القومي المكوّن من ١٤ رقمًا.');
    if (!/^01\d{9}$/.test(d.mobile)) return gateError(rf.elements.mobile,'اكتب رقم الموبايل المكوّن من ١١ رقمًا.');
    if (rf.elements.org.required && !String(d.org || '').trim()) return gateError(rf.elements.org,'حدّد جهة العمل.');
    const r = await busy(rf.querySelector('[type=submit]'), () => call('GUEST_REGISTER', { ...d, category: t }));
    if (!r.success) { $('#lerr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
    S.lgMode = t === 'retiree' ? 'number' : 'login'; render();
    setTimeout(() => { const i = $('#lfId'); if (i) i.value = r.memberNo; }, 0);
    uiDialog({ mode: 'alert', title: r.exists ? 'لديك حساب بالفعل' : '✅ تم إنشاء حسابك', msg: `رقم عضويتك: ${r.memberNo}\nاحفظه — تدخل به مع آخر ٤ أرقام من الرقم القومي.` });
  };
  const ab = $('#actvBtn');
  if (ab) ab.onclick = () => openModal(`<h3>🔑 طلب تفعيل حساب عضو (تحديث الرقم القومي والموبايل)</h3>
    <p class="muted" style="font-size:13px">إذا لم يكن رقمك القومي مسجّلاً بقاعدة بيانات اللجنة بعد، أرسل بياناتك ليتم التحقق وتفعيل دخولك للبوابة:</p>
    <form id="actvf" data-nodraft>
      <label class="f"><span>الرقم الوظيفي</span><input class="input" name="job_id" inputmode="numeric" required placeholder="مثال 97117"></label>
      <small>تُستخدم هذه البيانات لمراجعة عضويتك والتواصل معك بشأن التفعيل.</small><label class="f"><span>الرقم القومي كاملاً (14 رقماً)</span><input class="input" name="national_id" inputmode="numeric" minlength="14" maxlength="14" required placeholder="14 رقماً"></label>
      <label class="f"><span>رقم الموبايل للتواصل</span><input class="input" name="phone" inputmode="tel" required placeholder="01xxxxxxxxx"></label>
      <div id="ferr"></div>
      <div class="acts"><button class="btn gold" type="submit">إرسال طلب التفعيل</button><button class="btn sec" type="button" data-close>إلغاء</button></div>
    </form>`, () => {
    $('#modal [data-close]').onclick = closeModal;
    $('#actvf').onsubmit = async e => {
      e.preventDefault();
      const r = await busy(e.target.querySelector('[type=submit]'), () => call('ACTV_REQUEST', formData(e.target)));
      if (!r.success) { $('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
      closeModal();
      toast(`تم استلام طلب التفعيل للأستاذ/ ${r.full_name} — سيتم التفعيل عقب المراجعة ✓`);
    };
  });
  const lf = $('#lf'); if (!lf) return;
  lf.onsubmit = async e => {
    e.preventDefault();
    const f = e.target, id = toEnDigits(f.id.value.trim()), secret = toEnDigits(f.secret.value.trim()), remember = f.remember.checked;
    const err = m => { $('#lerr').innerHTML = `<div class="alert bad">${esc(m)}</div>`; };
    if (!id) return gateError(f.elements.id, t === 'adm' ? 'اكتب اسم المستخدم.' : 'اكتب ' + (t === 'retiree' ? (f.mobile ? ENTRY.emp.id : ENTRY.guest.id) : ENTRY[t].id) + '.');
    if (!secret) return gateError(f.elements.secret, t === 'adm' ? 'اكتب كلمة المرور.' : 'اكتب آخر ٤ أرقام من الرقم القومي.');
    const mobile = f.mobile ? toEnDigits(f.mobile.value.trim()) : '';
    $('#lerr').innerHTML = '';
    // الإدارة باسم مستخدم · رقم وظيفي (أرقام) ⇒ عضو · رقم عضوية G- ⇒ حساب فعاليات
    const kind = t === 'adm' ? 'staff' : t === 'emp' || (t === 'retiree' && S.lgMode !== 'number') ? 'member' : 'guest';
    if (kind !== 'staff' && !/^\d{4}$/.test(secret)) return gateError(f.elements.secret,'اكتب آخر ٤ أرقام من الرقم القومي.');
    if (kind === 'member' && !/^01\d{9}$/.test(mobile)) return q ? err('احذف البيانات المحفوظة وأدخل رقم الموبايل مجددًا.') : gateError(f.elements.mobile,'اكتب رقم الموبايل المسجّل المكوّن من ١١ رقمًا.');
    const btn = $('#lfBtn'), caption = btn.innerHTML; btn.textContent = 'جاري الدخول…';
    const r = await busy(btn, () => call(kind === 'staff' ? 'LOGIN_ADMIN' : kind === 'member' ? 'LOGIN_MEMBER' : 'LOGIN_GUEST',
      kind === 'staff' ? { username: id, password: secret, otp: f.otp ? toEnDigits(f.otp.value.trim()) : '' } : kind === 'member' ? { jobId: id, secret, mobile, otp: f.otp ? toEnDigits(f.otp.value.trim()) : '' } : { memberNo: id.toUpperCase(), secret }));
    btn.innerHTML = caption;
    if (!r.success && r.need2fa) { const bx = $('#lfOtpBox'); if (bx) { bx.hidden = false; setTimeout(() => $('#lfOtp') && $('#lfOtp').focus(), 50); } return err(r.message); }
    if (!r.success) return err(r.message || 'تعذّر الدخول. حاول مرة أخرى.');
    if (r.newDevice) setTimeout(() => toast('⚠️ دخول من جهاز جديد — سُجّل في «حسابي ← الأمان». لو لم تكن أنت غيّر كلمة المرور فوراً.', true), 1500);
    S.need2faSetup = !!r.need2faSetup; S.mfaDeadline = r.mfaDeadline || ''; S.mfaBlocked = !!r.mfaBlocked;
    const sk = r.kind || kind;   // المسئول المُفعَّل على رقمه الوظيفي يدخل بجلسة إدارة
    saveSession(r.token, sk, remember);
    // عضو له دور آخر (دخل برقمه الوظيفي) ⇒ يبدأ بتطبيق العضو مع تنبيه أن التبديل من الأيقونة العليا
    const asMember = kind === 'member' && sk === 'staff';
    S.viewAs = asMember ? 'member' : ''; S.lgTab = ''; setAdminLock(false); touchActivity(); try { if (asMember) localStorage.setItem('erp_view', 'member'); else localStorage.removeItem('erp_view'); } catch (_) {}
    let back = ''; try { back = sessionStorage.getItem('nk_back') || ''; sessionStorage.removeItem('nk_back'); } catch (_) {}
    location.hash = back && !S.mfaBlocked ? back : S.mfaBlocked ? '#/account' : asMember ? '#/home' : sk === 'staff' ? '#/dash' : kind === 'guest' ? '#/events' : '#/home'; await boot();
    if (kind === 'member' && sk === 'member' && S.me) {
      const st = myState(), isR = RET_STATES.includes(st), viaRet = t === 'retiree' || (q && !!(lgSaved() || {}).ret);
      if (isR && !viaRet) return lgBounce('retiree', 'حسابك مسجّل «' + st + '». ادخل من بوابة المعاشات بنفس بياناتك.', id);
      if (!isR && viaRet) return lgBounce('emp', 'حسابك مسجّل كعضو عامل. ادخل من بوابة الأعضاء.', id);
    }
    if (asMember && !S.mfaBlocked) setTimeout(roleTip, 900);
    try { if (kind === 'member' && remember) { const pn = (S.me && S.me.profile && S.me.profile.person && S.me.profile.person.full_name) || ''; const pp = (S.me.profile || {}).person || {}; localStorage.setItem(LG_KEY, JSON.stringify({ ret: isRetMember(), id, mobile, name: pn.split(' ').slice(0, 2).join(' '), av: typeof avSrc === 'function' ? avSrc(pp.gender, pp.birth_date || (typeof birthFromNid === 'function' ? birthFromNid(pp.national_id) : null)) : '' })); } else if (kind === 'member') localStorage.removeItem(LG_KEY); } catch (_) {}
  };
}

// ───────── تطبيق الفعاليات لغير الموظفين (معاش غير مسجّل · تعهيد · زائر) — الفعاليات والكتب فقط ─────────
const GST_CAT = { retiree: 'معاش / استقالة', outsource: 'شركات التعهيد', guest: 'زائر' };
function guestView() {
  const g = S.gst || {}, ev = S.gstEv || [], st = { 'جديد': ['warn', '⏳ طلبك قيد المراجعة'], 'مقبول': ['warn', '✅ مقبول — بانتظار السداد'], 'مؤكد': ['ok', '🎫 حجز مؤكد'], 'مرفوض': ['bad', 'لم يُقبل الطلب'] };
  return `<div class="gst"><header class="gst-hd"><img src="img/logo-union.png" alt=""><div><b>${esc(APP_NAME)}</b><small>${esc(g.name || '')} · ${esc(g.member_no || '')}</small></div>
      <button class="btn sm sec lo-gst" data-gst="logout">${ICO_OUT} خروج</button></header>
    <main class="gst-main">
      <section class="card gst-hi"><h2>أهلاً ${esc((g.name || '').split(' ')[0])} 👋</h2><div class="chips"><span class="pill">${esc(GST_CAT[g.category] || '')}</span>${g.org ? `<span class="pill">${esc(g.org)}</span>` : ''}<span class="pill dt">${esc(g.member_no || '')}</span></div>
        <div class="muted" style="margin-top:6px">حسابك مخصّص للاشتراك في الفعاليات والمبادرات المتاحة لغير الموظفين.</div></section>
      <a class="card gst-books" href="${esc(C.BOOKS_URL)}" target="_blank" rel="noopener"><i>📚</i><span><b>مبادرة الكتب الخارجية بالتقسيط</b><small>ادخل أو سجّل بنفس فئتك على منظومة الكتب</small></span><em>↗</em></a>
      <h3 class="gst-h">🎟️ الفعاليات المتاحة للحجز</h3>
      ${ev.map(a => { const m = st[a.myStatus];
        return `<article class="card gst-ev"><div class="gst-ev-top"><b>${esc(a.title)}</b><span class="pill">${esc(a.kind || '')}</span></div>
          <div class="gst-meta"><span>📅 ${dt(a.start_date)}${a.end_date && a.end_date !== a.start_date ? ' ← ' + dt(a.end_date) : ''}</span>${a.location ? `<span>📍 ${esc(a.location)}</span>` : ''}<span>💺 متبقٍ ${numAr(a.seatsLeft)}</span>${a.price != null ? `<span>💵 ${money(a.price)}</span>` : ''}</div>
          ${a.description ? `<p class="muted gst-desc">${esc(a.description)}</p>` : ''}
          ${a.bookingNo ? `<div class="gst-pay"><span>رقم الحجز <b class="dt">${esc(a.bookingNo)}</b></span><span>الأفراد <b>${numAr(1 + (+a.companions || 0))}</b></span><span>المطلوب <b>${money(a.amount)}</b></span><span>المسدد <b>${money(a.paid)}</b></span>${+a.amount > +a.paid ? `<span>المتبقي <b class="gst-due">${money(a.amount - a.paid)}</b></span>` : ''}</div>` : ''}
          <div class="gst-act">${m ? `<span class="pill ${m[0]}">${m[1]}</span>${a.myStatus === 'جديد' ? `<button class="btn sm sec" data-gst="cancel" data-id="${a.id}">إلغاء الطلب</button>` : ''}`
            : `<button class="btn sm" data-gst="req" data-id="${a.id}" ${a.seatsLeft ? '' : 'disabled'}>${a.seatsLeft ? 'اطلب الاشتراك' : 'اكتمل العدد'}</button>`}</div></article>`; }).join('')
        || '<div class="card empty">لا توجد فعاليات مفتوحة للحجز الآن — تابعنا قريباً 🌟</div>'}
    </main></div>`;
}
async function renderGuest() {
  const app = $('#app'); app.innerHTML = '<div class="spin" style="margin-top:40vh"></div>';
  const [me, ev] = await Promise.all([call('GST_ME'), call('GST_EVENTS')]);
  if (!me.success) return toast(me.message, true);
  S.gst = me.guest; S.gstEv = ev.success ? ev.items : []; app.innerHTML = guestView();
  app.querySelectorAll('[data-gst]').forEach(b => b.onclick = async () => {
    const k = b.dataset.gst;
    if (k === 'logout') return logout();
    if (k === 'req') { const n = await uiDialog({ mode: 'prompt', kind: 'numeric', title: 'طلب الاشتراك', label: 'عدد المرافقين (0 إن لم يوجد)', value: '0' }); if (n == null) return;
      const r = await call('GST_REQUEST', { activityId: b.dataset.id, companions: toEnDigits(String(n)) || 0 }); if (!r.success) return toast(r.message, true); toast('تم إرسال طلبك ✓'); }
    if (k === 'cancel') { const r = await call('GST_CANCEL', { activityId: b.dataset.id }); if (!r.success) return toast(r.message, true); toast('أُلغي الطلب'); }
    renderGuest();
  });
}


// زر الرجوع في شاشة الدخول: من أي شاشة فرعية (الإدارة/فئة/تسجيل…) يرجع لاختيار طريقة الدخول،
// ومن شاشة الاختيار نفسها يخرج من التطبيق (يتخطى صفحات الجلسة السابقة بعد الخروج)
const lgIsRoot = () => (!S.lgTab || S.lgTab === 'pick' || S.lgTab === 'emp' || S.lgTab === 'quick') && (S.lgMode || 'login') === 'login';
function lgPush() { if (lgIsRoot()) try { history.pushState({ lgSub: 1 }, ''); } catch (_) {} }
// نميّز الرجوع الفعلي (traverse) عن تغيير العنوان برمجياً (location.hash يطلق popstate أيضاً)
let lgNavType = '';
try { if (window.navigation) window.navigation.addEventListener('navigate', e => { lgNavType = e.navigationType; }); } catch (_) {}
window.addEventListener('popstate', () => {
  const back = lgNavType === 'traverse'; lgNavType = '';
  if (S.token || !back) return;
  if (!lgIsRoot()) { S.lgTab = ''; S.lgMode = 'login'; render(); return; }
  // في شاشة الاختيار: نكمل الرجوع حتى الخروج من التطبيق (عدا الصفحات العامة: التحقق من البطاقة والانضمام)
  const h = location.hash || '';
  if (h.startsWith('#/verify/') || h.startsWith('#/join/')) return;
  try { history.back(); } catch (_) {}
});

// ───────── البحث الذكي والتقسيم لصفحات (15 ديسمبر) ─────────
// توحيد النص العربي للبحث: بلا تشكيل/تطويل، أ/إ/آ/ٱ=ا، ة=ه، ى/ئ=ي، ؤ=و، الأرقام العربية=لاتينية، «عبد الله»=«عبدالله»
const srchNorm = s => String(s ?? '').toLowerCase().replace(/[ً-ٰٟـ]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ة/g, 'ه')
  .replace(/[ىئ]/g, 'ي').replace(/ؤ/g, 'و').replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d))
  .replace(/(^|\s)(عبد|ابو)\s+/g, '$1$2').replace(/\s+/g, ' ').trim();
// مسافة التحرير (حرف زائد/ناقص/مختلف) مع حد أقصى للتوقف المبكر
function srchDist(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i]; let best = i;
    for (let j = 1; j <= b.length; j++) { cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); if (cur[j] < best) best = cur[j]; }
    if (best > max) return max + 1; prev = cur;
  }
  return prev[b.length];
}
// درجة المطابقة: 2 = كل كلمات البحث موجودة · 1 = موجودة مع تشابه حروف (خطأ إملائي) · 0 = لا تطابق
function srchScore(q, text) {
  const toks = srchNorm(q).split(' ').filter(Boolean); if (!toks.length) return 2;
  const t = srchNorm(text); if (toks.every(k => t.includes(k))) return 2;
  const words = t.split(' ');
  return toks.every(k => t.includes(k) || (k.length >= 4 && words.some(w => srchDist(k, w, k.length >= 7 ? 2 : 1) <= (k.length >= 7 ? 2 : 1)))) ? 1 : 0;
}
const srchHas = (q, text) => srchScore(q, text) > 0;
// تصفية مرتبة: المطابق تماماً أولاً ثم المتشابه
function srchFilter(rows, q, textOf) {
  if (!String(q || '').trim()) return rows;
  const a = [], b = []; rows.forEach(r => { const s = srchScore(q, textOf(r)); if (s === 2) a.push(r); else if (s === 1) b.push(r); });
  return a.concat(b);
}
// شريط الصفحات: الأول · السابق · صفحة س من ص · التالي · الأخير (50 سطراً للصفحة)
const PG_SIZE = 50;
function pagerHTML(key, total, page) {
  const pages = Math.max(1, Math.ceil(total / PG_SIZE)), p = Math.min(Math.max(0, page), pages - 1);
  if (total <= PG_SIZE) return `<div class="pgr" data-pgr="${key}"></div>`;
  const b = (to, t, dis, ttl) => `<button type="button" class="btn sm sec" data-pg="${key}:${to}" ${dis ? 'disabled' : ''} title="${ttl}">${t}</button>`;
  return `<div class="pgr" data-pgr="${key}">${b(0, '⏮ الأول', p === 0, 'الصفحة الأولى')}${b(p - 1, '‹ السابق', p === 0, 'الصفحة السابقة')}
    <span class="pgr-i">صفحة <b>${numAr(p + 1)}</b> من ${numAr(pages)} <small>(${numAr(p * PG_SIZE + 1)}–${numAr(Math.min(total, (p + 1) * PG_SIZE))} من ${numAr(total)})</small></span>
    ${b(p + 1, 'التالي ›', p >= pages - 1, 'الصفحة التالية')}${b(pages - 1, 'الأخير ⏭', p >= pages - 1, 'الصفحة الأخيرة')}</div>`;
}
const pgClamp = (page, total) => Math.min(Math.max(0, page || 0), Math.max(0, Math.ceil(total / PG_SIZE) - 1));
// ربط أزرار الصفحات داخل عنصر: onPage(رقم الصفحة)
function bindPager(root, key, onPage) {
  (root || document).querySelectorAll(`[data-pg^="${key}:"]`).forEach(b => b.onclick = () => { onPage(+b.dataset.pg.split(':').pop());
    const el = document.getElementById('g-' + key) || (root && root.nodeType === 1 ? root : null); if (el && el.scrollIntoView) el.scrollIntoView({ block: 'start', behavior: 'smooth' }); });
}
// ───────── الهيكل (ERP: قائمة جانبية قابلة للطي ومجموعات قابلة للطي + درج ذكي على التابلت والموبايل) ─────────
function navModel() {
  const gov = can('governance.view') || can('governance.manage');
  const fin = can('finance.view');
  const pay = fin || can('treasury.payment.request') || can('treasury.payment.approve') || can('treasury.cheque.issue');
  if (isStaff()) return [
    ['الرئيسية', [['#/dash', '📊', 'لوحة القيادة', true], ['#/inbox', '📥', 'صندوق الاعتمادات', true], ['#/calendar', '📅', 'التقويم', true], ['#/notifications', '🔔', 'الإشعارات', true]]],
    ['العضوية', [['#/admin', '👥', 'الأعضاء', can('profile.view')], ['#/memberlists', '📋', 'كشوف الأعضاء', can('profile.view')], ['#/garoster', '🏛️', 'كشف الجمعية العمومية', can('profile.view')], ['#/requests', '📝', 'طلبات التعديل', can('profile.change.approve')], ['#/retireadmin', '🎖️', 'خدمات المعاش والتكريم', can('retire.manage')], ['#/profadmin', '📊', 'جودة ملفات الأعضاء', can('profile.view')], ['#/joinlinks', '🆕', 'تسجيل الأعضاء الجدد', can('profile.edit')], ['#/activations', '🔑', 'طلبات تفعيل الأعضاء', can('profile.edit') || can('profile.change.approve')], ['#/lists', '🗂️', 'القوائم', can('lists.manage')]]],
    ['الحوكمة', [['#/boarddash', '📊', 'لوحة المجلس', gov], ['#/board', '🏛️', 'المجلس', gov], ['#/meetings', '🗓️', 'الاجتماعات', gov], ['#/decisions', '⚖️', 'القرارات', gov], ['#/boardvote', '🗳️', 'التصويت الإلكتروني', gov], ['#/elections', '🗳️', 'الانتخابات والدورات', gov && can('governance.manage')]]],
    ['المالية والخزينة', [['#/finance', '💰', 'المالية', fin], ['#/payreqs', '📝', 'طلبات الصرف والشيكات', pay], ['#/cheques', '🧾', 'الشيكات والعُهد', fin], ['#/settlements', '🧮', 'التسويات والعُهد المفتوحة', fin], ['#/bank', '🏦', 'مطابقة البنك', fin], ['#/chqbooks', '📗', 'دفاتر الشيكات', fin], ['#/bankaccts', '🏛️', 'حسابات النقابة البنكية', fin], ['#/receipts', '📥', 'المقبوضات', fin], ['#/entries', '📒', 'القيود', fin], ['#/trial', '⚖️', 'ميزان المراجعة', fin], ['#/statements', '📑', 'القوائم المالية', fin], ['#/budget', '🎯', 'الموازنة التقديرية', fin], ['#/dues', '🧮', 'حصة الاشتراكات', fin], ['#/policy', '📜', 'اللائحة المالية', fin], ['#/periods', '🔒', 'إقفال الفترات والسنوات', fin], ['#/journal', '✍️', 'عملية مالية / قيد', can('finance.journal')], ['#/parties', '🏢', 'الأطراف الخارجية', fin]]],
    ['الخدمات والمزايا', [['#/trips', '🚌', 'الأنشطة', can('activities.manage')], ['#/summer', '🏖️', 'المصايف', can('summer.manage')], ['#/grantsadmin', '🎁', 'المنح', canGrtAdmin()], ['#/dvbadmin', '📱', 'حجز الأجهزة', can('devices.manage')], ['#/netadmin','📶','إدارة الإنترنت والموبايل',can('telecom.manage')], ['#/devadmin', '🕋', 'عروض العمرة والحج', can('umrah.manage')], ['#/benefits', '🏅', 'المزايا', can('benefits.view')], ['#/benmatrix', '📊', 'كشف الدعم المجمع', can('benefits.view')], ['#/bendist', '🎁', 'توزيع مزايا الأنشطة السابقة', can('benefits.manage')], ['#/guests', '🎟️', 'حسابات وطلبات الفعاليات', can('activities.manage')], ['#/medical', '🩺', 'الدليل الطبي', true], ['#/promotions', '📈', 'الترقيات', can('promo.manage')], ['#/occasions', '🎈', 'المناسبات والتهاني', true]]],
    ['التقارير والاتصال', [['#/reports', '📈', 'التقارير', can('reports.view') || fin], ['#/annual', '📘', 'التقرير السنوي', (can('reports.view') || fin) && fin], ['#/tickets', '💬', 'شكاوى ومقترحات الأعضاء', can('profile.view') || can('profile.change.approve')], ['#/news', '📰', 'الأخبار', can('news.manage')], ['#/ntfadmin', '📣', 'إرسال الإشعارات', can('news.manage')], ['#/polls', '🗳️', 'استطلاعات الرأي', can('polls.manage')], ['#/boardreport', '📊', 'تقرير المجلس الشهري', can('reports.view') || fin || gov]]],
    ['النظام', [['#/users', '🔐', 'المستخدمون والصلاحيات', can('users.manage')], ['#/archive', '🗂️', 'المستندات', can('finance.view') || can('audit.view') || can('governance.view')], ['#/audit', '🛡️', 'سجل التدقيق', can('audit.view')], ['#/usage', '📊', 'تقرير الاستخدام', can('users.manage')], ['#/help', '❓', 'المساعدة', true], ['#/account', '⚙️', 'حسابي', true]]],
  ];
  const sec = sectionPages();
  return [
    ...(sec.length ? [[secTitle(), sec]] : []),
    ['الرئيسية', [['#/home', '🏠', 'الرئيسية', true], ['#/myrequests', '📋', 'طلباتي ومتابعتها', true], ['#/medical', '🩺', 'الرعاية الطبية', true], ['#/occasions', '🎈', 'المناسبات والتهاني', true], ['#/calendar', '📅', 'التقويم', true], ['#/notifications', '🔔', 'الإشعارات', true]]],
    ['خدماتي', [['#/telecom','📶','الإنترنت والموبايل',true], ['#/trips', '🚌', 'الرحلات والفعاليات', true], ['#/mytrips', '🎫', 'حجوزاتي', true], ['#/summer', '🏖️', 'المصايف', true], ['#/grants', '🎁', 'الرعاية الاجتماعية', true], ['#/devices', '📱', 'حجز الأجهزة', true], ['#/umrah', '🕋', 'العمرة والحج', true], ['#/council', '🏛️', 'المجلس', true], ['#/mypromo', '📈', 'الترقيات', true]]],
    ['ملفي', [['#/card', '💳', 'بطاقة العضوية', true], ['#/wallet', '👛', 'محفظة مزاياي', true], ['#/profile', '🪪', 'ملفي وأسرتي', true], ['#/family', '👨‍👩‍👧', 'أسرتي', true], ['#/history', '🕓', 'سجلي مع النقابة', true], ['#/mybenefits', '🤝', 'النقابة جنبك', true]]],
    ['مجلس الإدارة', [['#/myboard', '🏛️', 'مجلس الإدارة', isBoardToday()], ['#/council/inbox', '📥', 'رسائل الأعضاء', isBoardToday()], ['#/boardvote', '🗳️', 'التصويت الإلكتروني', isBoardToday()], ['#/boardreport', '📊', 'التقرير الشهري للمجلس', isBoardToday()]]],
    ['الإدارة', [['#/netadmin','📶','إدارة الإنترنت والموبايل',can('telecom.manage') && !isOfficer()], ['#/board', '🏛️', 'المجلس', gov && S.kind !== 'staff'], ['#/finance', '💰', 'المالية', fin && S.kind !== 'staff'], ['#/reports', '📈', 'التقارير', can('reports.view') && S.kind !== 'staff'], ['#/news', '📰', 'الأخبار', can('news.manage') && S.kind !== 'staff']]],
    ['الدعم والحساب', [['#/more', '☰', 'المزيد', true], ['#/polls', '🗳️', 'استطلاعات الرأي', true], ['#/tickets', '💬', 'الشكاوى والمقترحات', true], ['#/help', '❓', 'المساعدة', true], ['#/account', '⚙️', 'حسابي', true]]],
  ];
}
// صفحات قسم المسئول المختص داخل تطبيق العضو (حسب صلاحياته فقط؛ لا مالية ولا مجلس ولا تقارير عامة)
// «قسمي (مسئول حجز الأجهزة)»: اسم دور المسئول بجوار عنوان القسم
const secTitle = () => { const n = (S.me && S.me.roleNames) || []; return n.length ? `قسمي (${n.join('، ')})` : 'قسمي'; };
function sectionPages() {
  if (!isOfficer()) return [];
  const prof = can('profile.edit');
  return [['#/inbox', '📥', 'مهام قسمي', true],
    ['#/dvbadmin', '📱', 'إدارة حجز الأجهزة', can('devices.manage')], ['#/netadmin','📶','إدارة الإنترنت والموبايل',can('telecom.manage')], ['#/devadmin', '🕋', 'إدارة العمرة والحج', can('umrah.manage')],
    ['#/trips', '🚌', 'إدارة الرحلات والفعاليات', can('activities.manage')], ['#/summer', '🏖️', 'إدارة المصايف', can('summer.manage')],
    ['#/guests', '🎟️', 'حسابات وطلبات الفعاليات', can('activities.manage')], ['#/medical', '🩺', 'إدارة الرعاية الطبية', can('medical.manage')],
    ['#/admin', '👥', 'الأعضاء', prof], ['#/memberlists', '📋', 'كشوف الأعضاء', prof], ['#/requests', '📝', 'طلبات التعديل', can('profile.change.approve')],
    ['#/profadmin', '📊', 'جودة ملفات الأعضاء', prof], ['#/retireadmin', '🎖️', 'خدمات المعاش والتكريم', can('retire.manage')], ['#/joinlinks', '🆕', 'تسجيل الأعضاء الجدد', prof],
    ['#/activations', '🔑', 'طلبات تفعيل الأعضاء', prof || can('profile.change.approve')], ['#/promotions', '📈', 'الترقيات', can('promo.manage')]]
    .filter(n => n[3]).filter((n, i, a) => a.length > 1);   // «مهام قسمي» وحدها لا تكفي لإظهار القسم
}
// المسارات المسموحة للمسئول المختص: صفحات العضو + صفحات قسمه وتفاصيلها
function officerAllowed(h) {
  const member = ['#/telecom', '#/home', '#/services', '#/more', '#/myrequests', '#/medical', '#/occasions', '#/calendar', '#/notifications', '#/trips', '#/trip/', '#/mytrips', '#/checkin/',
    '#/summer', '#/season/', '#/grants', '#/devices', '#/umrah', '#/card', '#/profile', '#/family', '#/history', '#/mybenefits', '#/wallet', '#/tickets', '#/help', '#/account', '#/news', '#/polls', '#/boardreport', '#/myretire', '#/boardvote', '#/myboard', '#/council', '#/mypromo', '#/login'];
  const detail = [['#/actadmin/', can('activities.manage')], ['#/fair/act/', can('activities.manage')], ['#/fair/sum/', can('summer.manage')], ['#/sumadmin/', can('summer.manage')], ['#/person/', can('profile.edit')]];
  return member.some(x => h.startsWith(x)) || sectionPages().some(n => h.startsWith(n[0])) || detail.some(([x, ok]) => ok && h.startsWith(x));
}
const MEMBER_TABS = [['#/home', '🏠', 'الرئيسية'], ['#/services', '🧩', 'الخدمات', ['#/telecom', '#/grants', '#/trips', '#/trip/', '#/summer', '#/devices', '#/umrah', '#/mytrips', '#/council']],
  ['#/medical', '🩺', 'الرعاية الطبية'], ['#/myrequests', '📋', 'طلباتي'], ['#/more', '☰', 'المزيد', ['#/occasions', '#/myboard', '#/card', '#/wallet', '#/profile', '#/family', '#/history', '#/mybenefits', '#/tickets', '#/help', '#/account', '#/notifications', '#/calendar', '#/news', '#/polls', '#/myretire', '#/boardvote']]];
function shell(title, body) {
  const me = S.me, p = me && me.profile && me.profile.person;
  const name = p ? p.full_name : (me && me.username) || '';
  const h = location.hash;
  const groups = navModel().map(([g, items]) => [g, items.filter(n => n[3])]).filter(g => g[1].length);
  const all = groups.flatMap(g => g[1]);
  const cur = all.filter(n => h.startsWith(n[0])).sort((x, y) => y[0].length - x[0].length)[0];
  const grp = cur && groups.find(g => g[1].includes(cur));
  const closed = S.navClosed || {};
  const isMini = document.body.classList.contains('side-mini');
  const mob = all.filter(n => !['#/garoster', '#/notifications', '#/payreqs', '#/journal', '#/parties', '#/dues', '#/policy', '#/annual', '#/help', '#/archive', '#/calendar', '#/memberlists', '#/card', '#/bank', '#/bankaccts', '#/chqbooks', '#/settlements', '#/myrequests', '#/statements', '#/budget', '#/bendist', '#/users', '#/audit', '#/usage', '#/meetings', '#/decisions', '#/cheques', '#/receipts', '#/entries', '#/trial', '#/mytrips', '#/umrah', '#/mybenefits'].includes(n[0])
    && !(!isStaff() && ['#/devices', '#/summer', '#/grants', '#/trips'].includes(n[0])));
  return `<div class="erp">
    <div class="side-backdrop" data-act="drawerClose"></div>
    <aside class="side">
      <div class="brand">
        <img src="img/logo-union.png" alt="">
        <div><b>${esc(APP_NAME)}</b><small>${esc(C.ORG_NAME)}</small></div>
        <button type="button" class="side-pin" data-act="sideMini" title="${isMini ? 'توسيع الشريط الجانبي' : 'طي الشريط الجانبي'}">${isMini ? '⇤' : '⇥'}</button>
      </div>
      <div class="side-tools">
        <span style="opacity:.75">القوائم الرئيسية</span>
        <div class="row" style="gap:4px">
          <button type="button" data-act="navFoldAll" title="طي جميع القوائم الرئيسية">⊟ طي الكل</button>
          <button type="button" data-act="navOpenAll" title="فتح جميع القوائم الرئيسية">⊞ فتح الكل</button>
        </div>
      </div>
      ${groups.map(([g, items]) => {
        const shut = !!closed[g];
        return `<div class="sg ${shut ? 'shut' : ''}" data-sgbox="${esc(g)}">
          <button type="button" class="sgt" data-sgt="${esc(g)}"><span>${esc(g)}</span><small class="sg-cnt">${numAr(items.length)}</small><i class="sg-arr">▾</i></button>
          <div class="sg-items">${items.map(n => `<a href="${n[0]}" class="${n === cur ? 'on' : ''}" title="${esc(n[2])}"><i>${n[1]}</i><span class="slbl">${n[2]}</span></a>`).join('')}</div>
        </div>`;
      }).join('')}
      <div class="sfoot"><div class="who" title="${esc(name)}"><span class="av">${esc((name || '؟').trim()[0] || '؟')}</span><div><b>${esc(name)}</b><small>${isStaff() ? 'الإدارة' : 'عضو'}</small></div></div></div>
    </aside>
    <div class="main"><div class="top">
      <button type="button" class="menu-btn" data-act="drawerToggle" title="القائمة الكاملة">☰</button>
      <button type="button" class="rail-btn" data-act="sideMini" title="طي / توسيع الشريط الجانبي">☰</button>
      <img src="img/logo-union.png" alt=""><div class="t"><small class="crumb"${title === 'الرئيسية' ? ' hidden' : ''}><a href="${isStaff() ? '#/dash' : '#/home'}" style="color:inherit;text-decoration:none">الرئيسية</a>${grp && grp[0] !== 'الرئيسية' ? ' ‹ ' + esc(grp[0]) : ''}</small><b>${esc(title)}</b><small class="nm" title="${esc(name)}">${esc(String(name || '').trim())}</small></div>
      ${isStaff() && can('profile.view') ? `<form class="gs" id="gs"><input name="q" placeholder="🔎 بحث عن عضو: اسم، رقم وظيفي، موبايل…" value="${esc(S.q || '')}"></form>` : ''}
      <a href="#/notifications" class="bell" title="الإشعارات">🔔${S.ntfCount ? `<span class="badge">${S.ntfCount > 9 ? '9+' : S.ntfCount}</span>` : ''}</a>
      ${S.kind === 'staff' && hasMemberProfile() && !isOfficer() ? `<button type="button" class="view-sw" data-act="viewSwitch" title="تبديل العرض">${isStaff() ? '👤<span class="vs-t"> تطبيق العضو</span>' : '🏢<span class="vs-t"> لوحة الإدارة</span>'}</button>` : ''}
      ${(() => { const sp = sectionPages(); if (!sp.length) return ''; const inSec = sp.some(n => h.startsWith(n[0])); return `<button type="button" class="view-sw" data-act="secSwitch" title="${inSec ? 'العودة لتطبيق العضو' : esc(secTitle())}">${inSec ? '👤<span class="vs-t"> تطبيق العضو</span>' : '🛠️<span class="vs-t"> قسمي</span>'}</button>`; })()}
      <button type="button" class="theme-btn" data-theme-btn title="المظهر: ${window.nkTheme ? nkTheme.name() : ''} — اضغط للتغيير">${window.nkTheme ? nkTheme.icon() : '🌓'}</button>
      <button data-act="logout" class="lo-btn" title="تسجيل الخروج"><span class="lo-i">${ICO_OUT}</span><span class="lo-t">خروج</span></button></div>
    <div class="wrap">${body}${appFoot()}</div></div></div>
    ${isStaff() ? `<nav class="nav">${(mob.length > 5 ? mob.slice(0, 4) : mob).map(n => `<a href="${n[0]}" class="${h.startsWith(n[0]) ? 'on' : ''}"><i>${n[1]}</i>${n[2]}</a>`).join('')}${mob.length > 5 ? '<button type="button" data-act="drawerToggle"><i>☰</i>الأقسام</button>' : ''}</nav>`
      : `<nav class="nav mnav">${MEMBER_TABS.map(([href, ic, t, alt]) => `<a href="${href}" class="${[href, ...(alt || [])].some(x => h.startsWith(x)) ? 'on' : ''}"><i>${ic}</i><span>${t}</span></a>`).join('')}</nav>`}`;
}

// ───────── لوحة القيادة (الإدارة) ─────────
const numAr = v => Number(v || 0).toLocaleString('ar-EG', { useGrouping: false });   // بلا فواصل آلاف
const jobSortNum = j => { const d = String(j || '').replace(/\D/g, ''); return d ? parseInt(d, 10) : 999999999999; };
const boardRoleRank = (role, jobId, fullName) => {
  let r = String(role || '');
  if (!r && S.gov && S.gov.term && S.gov.term.seats) {
    const seats = S.gov.term.seats;
    const hit = seats.find(s => !s.to_date && ((jobId && String(s.job_id) === String(jobId)) || (fullName && s.full_name === fullName)))
             || seats.find(s => (jobId && String(s.job_id) === String(jobId)) || (fullName && s.full_name === fullName));
    if (hit) r = String(hit.role || '');
  }
  if (/رئيس/.test(r)) return 1;
  if (/الأمين العام|أمين عام/.test(r)) return 2;
  if (/أمين الصندوق/.test(r)) return 3;
  return 10;
};
const sortBoard = arr => [...(arr || [])].sort((a, b) =>
  (boardRoleRank(a.role, a.job_id, a.full_name) - boardRoleRank(b.role, b.job_id, b.full_name))
  || (jobSortNum(a.job_id) - jobSortNum(b.job_id))
  || String(a.full_name || '').localeCompare(String(b.full_name || ''), 'ar'));
const boardOnDate = (dateStr, seats) => {
  const all = seats || (S.gov && S.gov.term && S.gov.term.seats) || [];
  const d = String(dateStr || todayEg()).slice(0, 10);
  return sortBoard(all.filter(s =>
    (!s.from_date || String(s.from_date).slice(0, 10) <= d) &&
    (!s.to_date || String(s.to_date).slice(0, 10) >= d)
  ));
};

// ───────── مسارات الاعتماد ─────────
function stepper(it) {
  const st = it.stages || [], fin = +it.idx >= st.length - 1, i = fin ? st.length : +it.idx, closed = +it.idx < 0;   // المكتمل: كل المراحل ✓
  return `<div class="steps ${closed ? 'x' : ''}">${st.map((t, k) => `<div class="stp ${!closed && k < i ? 'done' : ''} ${!closed && k === i ? 'cur' : ''}"><span>${!closed && k < i ? '✓' : numAr(k + 1)}</span><small>${esc(t)}</small></div>`).join('')}</div>`;
}
// بطاقة طلب العضو في «طلباتي»: عنوان مقسوم، مرجع وتاريخ ومبلغ، مراحل، ومن ينتظر
function mReqCard(it) {
  const closed = +it.idx < 0, done = !closed && +it.idx >= (it.stages || []).length - 1;
  const t = String(it.title || '').replace(/^([a-z_0-9]+):/, (m, f) => (FIELD_LBL[f] || f) + ':'), [main, ...rest] = t.split(' — ');
  const tone = closed ? 'bad' : done ? 'ok' : 'warn';
  return `<div class="card mrq ${tone}"><div class="mrq-hd"><span class="mrq-ic">${it.icon || '•'}</span>
      <div class="mrq-t"><small>${esc(it.module)}</small><b>${esc(main)}</b>${rest.length ? `<span>${esc(rest.join(' — '))}</span>` : ''}</div>
      <span class="pill ${tone}">${esc(it.status)}</span></div>
    <div class="mrq-meta">${it.ref ? `<span>🔖 <bdi class="mono" dir="ltr">${esc(it.ref)}</bdi></span>` : ''}<span>📅 ${typeof dvbDate === 'function' ? dvbDate(it.at, true) : dt(String(it.at).slice(0, 10))}</span>
      ${it.amount != null && +it.amount ? `<span>💰 <b>${Number(it.amount).toLocaleString('ar-EG', { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: false })}</b></span>` : ''}</div>
    ${stepper(it)}
    <div class="mrq-ft">${!closed && !done && it.actor ? `<span class="mrq-wait">⏳ عند: <b>${esc(it.actor)}</b></span>` : done ? '<span class="mrq-done">✅ اكتمل الطلب</span>' : ''}
      ${it.note ? `<span class="muted">${esc(it.note)}</span>` : ''}<a class="btn sm sec" href="${esc(it.mylink)}" style="text-decoration:none;margin-inline-start:auto">التفاصيل ‹</a></div></div>`;
}
function wfCard(it, staff) {
  if (!staff) return mReqCard(it);
  const closed = +it.idx < 0, done = !closed && +it.idx >= (it.stages || []).length - 1;
  return `<div class="card wf"><div class="row"><span class="wfi">${it.icon || '•'}</span>
      <div style="flex:1;min-width:0"><b>${esc(String(it.title).replace(/^([a-z_0-9]+):/, (m, f) => (FIELD_LBL[f] || f) + ':'))}</b><div class="muted">${esc(it.module)}${it.ref ? ' · ' + esc(it.ref) : ''}${staff ? ' · ' + esc(it.person) : ''} · ${dt(String(it.at).slice(0, 10))}</div></div>
      ${it.amount != null && +it.amount ? `<b>${money(it.amount)}</b>` : ''}
      <span class="pill ${closed ? 'bad' : done ? 'ok' : 'warn'}">${esc(it.status)}</span></div>
    ${stepper(it)}
    <div class="row wfa">${!closed && !done && it.actor ? `<span class="muted">⏳ عند: <b style="display:inline">${esc(it.actor)}</b></span>` : ''}
      ${it.note ? `<span class="muted">· ${esc(it.note)}</span>` : ''}<span class="sp" style="flex:1"></span>
      ${staff ? `<a class="btn sm sec" href="#/person/${it.person_id}" style="text-decoration:none">ملف العضو</a><a class="btn sm" href="${esc(it.link)}" style="text-decoration:none">اتخاذ إجراء ←</a>`
              : `<a class="btn sm sec" href="${esc(it.mylink)}" style="text-decoration:none">فتح</a>`}</div></div>`;
}
function myReqView() {
  const items = S.myReq || [], open = items.filter(x => +x.idx >= 0 && +x.idx < x.stages.length - 1);
  const doneN = items.filter(x => +x.idx >= x.stages.length - 1).length;
  return `<div class="mrq-hero"><div><h2>📋 طلباتي ومتابعتها</h2><small>كل طلب قدّمته: وصل لفين ومستني مين</small></div>
    <div class="mrq-ks"><div><b>${numAr(open.length)}</b><small>قيد التنفيذ</small></div><div class="ok"><b>${numAr(doneN)}</b><small>مكتمل</small></div><div><b>${numAr(items.length)}</b><small>الإجمالي</small></div></div></div>
    ${open.length ? `<h3 class="sec-h">قيد التنفيذ (${numAr(open.length)})</h3>${open.map(x => wfCard(x, false)).join('')}` : ''}
    ${items.length > open.length ? `<h3 class="sec-h">المنتهية</h3>${items.filter(x => !open.includes(x)).map(x => wfCard(x, false)).join('')}` : ''}
    ${items.length ? '' : '<div class="card empty">لسه ما قدّمتش أي طلب</div>'}`;
}

// ───────── إدارة النظام: المستخدمون والصلاحيات، سجل التدقيق ─────────
// ───────── المرحلة د: المراجعة الدورية + تنبيهات الأمان + ملف المستخدم ─────────
// ───────── تحديد المختصين: صلاحيات على الرقم الوظيفي بدون حساب جديد ─────────
// صفتي في المنظومة — تظهر في «حسابي» لمن له دور إداري
function myRolesHTML() {
  const x = S.myRoles; if (!x || !(x.items || []).length) return '';
  const d = x.mfaDeadline ? Math.max(0, Math.ceil((new Date(x.mfaDeadline) - Date.now()) / 864e5)) : 0;
  return `<div class="card myr"><h2>🧑‍💼 صفتي في المنظومة</h2><div class="muted" style="font-size:12.5px;margin:-4px 0 8px">⏱️ جلسة المختص تنتهي بعد 12 ساعة بلا استخدام، فتدخل برقمك الوظيفي من جديد.</div><div class="myr-l">${x.items.map(r => `<div class="myr-it"><b>${esc(r.name)}${r.mfa ? ' 🔐' : ''}</b>${r.description ? `<small>${esc(r.description)}</small>` : ''}<small class="muted">${r.at ? 'منذ ' + dt(String(r.at).slice(0, 10)) : ''}${r.until ? ' · حتى ' + dt(String(r.until).slice(0, 10)) : ''}</small></div>`).join('')}</div>
    ${x.totp ? '<div class="alert ok">🔐 التحقق بخطوتين مفعّل — حسابك محمي.</div>'
      : `<div class="alert ${x.mfaOk ? 'warn' : 'bad'}">🔐 <b>مهم:</b> صفتك تتيح لك بيانات وإجراءات حساسة، لذا يجب تفعيل <b>التحقق بخطوتين</b> من قسم «الأمان» بالأسفل.${x.mfaNeeded ? (x.mfaOk ? ` بدونه تتوقف صلاحياتك بعد ${numAr(d)} يوم.` : ' صلاحياتك الحساسة <b>موقوفة</b> حتى التفعيل.') : ''}</div>`}</div>`;
}

// ───────── التقويم الموحّد ─────────
const MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
function calEvents() {
  const ev = [], add = (date, icon, title, kind, link) => { if (date) ev.push({ date: String(date).slice(0, 10), icon, title, kind, link }); };
  (S.acts || []).forEach(a => {
    const link = ((isStaff() || isOfficer()) && can('activities.manage') ? '#/actadmin/' : '#/trip/') + a.id;
    const st = new Date(a.start_date), en = new Date(a.end_date || a.start_date);
    for (let d = new Date(st), i = 0; d <= en && i < 31; d.setDate(d.getDate() + 1), i++) add(iso(d), '🚌', a.title, 'act', link);
    if (a.booking_close) add(a.booking_close, '⏰', 'آخر حجز: ' + a.title, 'dead', link);
  });
  (S.seasons || []).forEach(x => { const link = ((isStaff() || isOfficer()) && can('summer.manage') ? '#/sumadmin/' : '#/season/') + x.id;
    add(x.start, '🏖️', x.title, 'sum', link); if (x.apply_close) add(x.apply_close, '⏰', 'آخر تقديم: ' + x.title, 'dead', link); });
  (S.meetings || []).forEach(m => add(m.meeting_date, '🏛️', m.title, 'gov', '#/meeting/' + m.id));
  return ev;
}
function calendarView() {
  const now = new Date(), m = S.calM || new Date(now.getFullYear(), now.getMonth(), 1), ev = calEvents();
  const first = new Date(m.getFullYear(), m.getMonth(), 1), start = new Date(first); start.setDate(1 - ((first.getDay() + 1) % 7)); // الأسبوع يبدأ السبت
  const today = iso(now), days = [];
  for (let i = 0; i < 42; i++) { const d = new Date(start); d.setDate(start.getDate() + i); days.push(d); }
  const by = {}; ev.forEach(e => (by[e.date] = by[e.date] || []).push(e));
  const monthKey = `${m.getFullYear()}-${String(m.getMonth() + 1).padStart(2, '0')}`;
  const upcoming = ev.filter(e => e.date >= today).sort((a, b) => a.date.localeCompare(b.date)).filter((e, i, a) => a.findIndex(x => x.title === e.title && x.kind === e.kind) === i).slice(0, 8);
  return `<div class="card"><div class="row"><button class="btn sm sec" data-cal="-1">→ السابق</button><h2 style="flex:1;justify-content:center;margin:0">${MONTHS[m.getMonth()]} ${m.getFullYear()}</h2>
      <button class="btn sm sec" data-cal="0">اليوم</button><button class="btn sm sec" data-cal="1">التالي ←</button></div>
    <div class="legend"><span class="ev act">🚌 نشاط</span><span class="ev sum">🏖️ مصيف</span>${isStaff() ? '<span class="ev gov">🏛️ اجتماع</span>' : ''}<span class="ev dead">⏰ موعد نهائي</span></div>
    <div class="cal">${['السبت', 'الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة'].map(d => `<div class="cdh">${d}</div>`).join('')}
      ${days.map(d => { const k = iso(d), es = by[k] || [];
        return `<div class="cd ${k.slice(0, 7) !== monthKey ? 'out' : ''} ${k === today ? 'today' : ''}"><span class="dn">${d.getDate()}</span>
          ${es.slice(0, 3).map(e => `<a class="ev ${e.kind}" href="${e.link}" title="${esc(e.title)}">${e.icon} ${esc(e.title)}</a>`).join('')}${es.length > 3 ? `<small class="muted">+${es.length - 3}</small>` : ''}</div>`; }).join('')}</div></div>
    <div class="card"><h2>🗓️ القادم</h2>${upcoming.map(e => `<a class="kv" href="${e.link}" style="text-decoration:none;color:inherit"><span>${e.icon} ${esc(e.title)}</span><span>${dt(e.date)}</span></a>`).join('') || '<div class="empty">لا مواعيد قادمة</div>'}</div>`;
}

// ───────── كشوف الأعضاء ─────────

// ───────── بطاقة العضوية الرقمية ─────────
function memberCard(pr) {
  const p = pr.person, b = (pr.board || []).find(x => !x.to_date), elig = pr.eligibleToday, today = todayEg();
  return `<div class="mcard ${elig ? '' : 'ne'}"><div class="mch"><img src="img/logo-union.png" alt=""><div><b>${esc(C.ORG_NAME)}</b><small>بطاقة عضوية</small></div></div>
    <div class="mcb"><div class="mav">${photoImg(p)}</div><div style="min-width:0">
      <div class="mnm">${esc(p.full_name)}</div><div class="mjob">${esc(p.job_title || '')}${p.workplace ? ' — ' + esc(p.workplace) : ''}</div></div></div>
    <div class="mcg"><div><small>الرقم الوظيفي</small><b class="dt">${esc(p.job_id || '—')}</b></div><div><small>التنظيم</small><b>${esc(p.union_org || '—')}</b></div>
      <div><small>الحالة</small><b>${esc(p.member_state || '—')}</b></div><div><small>${b ? 'الصفة' : 'الدرجة'}</small><b>${esc(b ? b.role : (p.grade || '—'))}</b></div></div>
    <div class="mqr" id="mqr"></div>
    <div class="mcf"><span class="mst">${elig ? '✓ مستحق دعم النقابة' : 'غير مستحق الدعم حالياً'}</span><small>سارية في <span class="dt">${today}</span></small></div></div>`;
}
function cardView(pr, admin) {
  return `<div class="cardwrap">${memberCard(pr)}</div>
    <div class="card row noprint" style="justify-content:center"><button class="btn" data-act="cardPrint">🖨️ طباعة / حفظ PDF</button>${admin && can('profile.edit') ? '<button class="btn bad" data-act="cardReissue">↻ إعادة إصدار (يلغي القديمة)</button>' : ''}${admin ? '' : '<a class="btn sec" href="#/profile" style="text-decoration:none">ملفي</a>'}</div>
    <div class="muted noprint" style="text-align:center">رمز QR يفتح صفحة تحقق تؤكد صحة البطاقة وحالة العضو لحظة المسح. البطاقة تُظهر بياناتك وحالة استحقاقك كما في سجل النقابة اليوم. لو فيه خطأ قدّم «طلب تعديل» من ملفي.</div>`;
}

let qrLib;
function loadQR() { return qrLib || (qrLib = new Promise((ok, no) => { const sc = document.createElement('script');
  sc.src = 'js/qrcode.js'; sc.onload = () => ok(window.qrcode); sc.onerror = no; document.head.appendChild(sc); })); }
async function drawCardQR(personId, reissue) {
  const box = $('#mqr'); if (!box) return;
  const r = await call('SYS_CARD', { ...(personId ? { personId } : {}), ...(reissue ? { reissue: true } : {}) });
  if (!r.success) { box.innerHTML = ''; return toast(r.message, true); }
  try { const Q = await loadQR(); box.innerHTML = '';
    const q = Q(0, 'M'); q.addData(location.origin + '/#/verify/' + r.token); q.make(); box.innerHTML = q.createSvgTag({ cellSize: 3, margin: 0, scalable: true });
  } catch (_) { box.innerHTML = ''; }
}
// رمز QR للتحقق من العضوية داخل أي عنصر (يُستخدم في البطاقة الطبية)
async function cardQRInto(box) {
  if (!box) return; const r = await call('SYS_CARD', {}); if (!r.success) { box.innerHTML = ''; return; }
  try { const Q = await loadQR(); const q = Q(0, 'M'); q.addData(location.origin + '/#/verify/' + r.token); q.make(); box.innerHTML = q.createSvgTag({ cellSize: 3, margin: 0, scalable: true }); } catch (_) { box.innerHTML = ''; }
}
function verifyView(r) {
  const c = r && r.card;
  return `<div class="login"><div class="box" style="max-width:440px">
    <div class="hd"><img src="img/logo-union.png" alt=""><h1>التحقق من بطاقة العضوية</h1><div class="muted">${esc(C.ORG_NAME)}</div></div>
    ${!r ? '<div class="spin"></div>' : !c ? `<div class="alert bad" style="text-align:center;font-size:16px">✗ ${esc(r.message || 'البطاقة غير صحيحة')}</div>`
    : `<div class="alert ${c.eligible ? 'ok' : 'warn'}" style="text-align:center;font-size:16px"><b>✓ بطاقة صحيحة</b><br>${c.eligible ? 'العضو مستحق دعم النقابة اليوم' : 'العضو غير مستحق للدعم حالياً'}</div>
      ${kv('الاسم', c.full_name)}${kv('الرقم الوظيفي', c.job_id)}${kv('التنظيم', c.union_org)}${kv('الحالة', c.member_state)}${kv('جهة العمل', c.workplace)}
      ${c.board_role ? kv('الصفة', c.board_role) : ''}${kv('تاريخ الإصدار', String(c.issued_at).slice(0, 10))}${kv('وقت التحقق', String(c.checked_at).slice(0, 16).replace('T', ' '))}`}
    <a class="btn sec block" href="#/login" style="display:block;text-align:center;text-decoration:none;margin-top:14px">دخول المنصة</a></div></div>`;
}

// تنظيف البيان من التكرار والأوصاف العامة: «منحة زواج — رعاية زواج — رعاية زواج ابنة» ← «رعاية زواج ابنة»
function cleanDesc(text, drop = '') {
  const nd = _normAr(drop);
  const parts = _dedupParts(text).filter(p => {
    const np = _normAr(p);
    return !(nd && (np === nd || nd.includes(np)));
  });
  return parts.join(' — ');
}
// ───────── الأرشيف الإلكتروني (مرفقات أي سجل) ─────────
const DOC_TYPES = ['قرار', 'فاتورة', 'إيصال', 'محضر', 'مستند منحة', 'بطاقة/هوية', 'عقد', 'خطاب', 'أخرى'];
const docsBox = (type, id, title = '📎 المستندات المرفقة') => `<div class="card docbox" data-docbox="${type}:${esc(id)}"><h2>${title}</h2><div class="dbody"><div class="spin"></div></div></div>`;
const fileToB64 = blob => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1]); r.onerror = no; r.readAsDataURL(blob); });
async function shrinkImage(file) {
  const img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = URL.createObjectURL(file); });
  const k = Math.min(1, 1600 / Math.max(img.width, img.height)), c = document.createElement('canvas');
  c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(img.src);
  return new Promise(ok => c.toBlob(ok, 'image/jpeg', 0.82));
}
// تحويل رابط Google Drive إلى رابط معاينة داخل المنظومة
function driveEmbed(u) {
  const m = String(u || '').match(/\/d\/([\w-]{10,})/) || String(u || '').match(/[?&]id=([\w-]{10,})/);
  if (!m) return null;
  if (/docs\.google\.com\/(document|spreadsheets|presentation)/.test(u)) return u.replace(/\/(edit|view)[^/]*$/, '') + '/preview';
  if (/drive\.google\.com\/drive\/folders/.test(u)) return `https://drive.google.com/embeddedfolderview?id=${m[1]}#grid`;
  return `https://drive.google.com/file/d/${m[1]}/preview`;
}
const DOC_ICON = d => d.storage === 'drive' ? '🟢' : d.storage === 'local' ? '💽' : d.storage === 'link' ? '🔗' : d.mime === 'application/pdf' ? '📄' : '🖼️';
const DOC_STORE = { drive: 'Google Drive', local: 'على جهاز/هارد محلي', link: 'رابط خارجي', server: 'على الخادم' };
function openLinkDoc(d) {
  if (d.storage === 'local') return openModal(`<h3>💽 ${esc(d.title)}</h3><div class="muted" style="margin-bottom:8px">المستند محفوظ على جهاز أو هارد محلي — المتصفح لا يفتح ملفات الجهاز مباشرة لأسباب أمنية. انسخ المسار والصقه في مستكشف الملفات.</div>
    <div class="docpath" dir="ltr">${esc(d.link)}</div><div class="acts"><button class="btn" data-cp>📋 نسخ المسار</button><button class="btn sec" data-close>إغلاق</button></div>`,
    m => { m.querySelector('[data-cp]').onclick = () => { navigator.clipboard && navigator.clipboard.writeText(d.link); toast('اتنسخ المسار ✓'); }; m.querySelector('[data-close]').onclick = closeModal; });
  const emb = d.storage === 'drive' ? driveEmbed(d.link) : null;
  if (!emb) return window.open(d.link, '_blank', 'noopener');
  openModal(`<h3>🟢 ${esc(d.title)}</h3><iframe src="${esc(emb)}" class="docview" allow="autoplay" referrerpolicy="no-referrer"></iframe>
    <div class="muted" style="font-size:12px;margin-top:6px">لو ظهرت رسالة «تحتاج إذن» اجعل مشاركة الملف في Drive «أي شخص لديه الرابط» أو افتحه بحسابك.</div>
    <div class="acts"><a class="btn" href="${esc(d.link)}" target="_blank" rel="noopener" style="text-decoration:none;text-align:center">↗️ فتح في Google Drive</a><button class="btn sec" data-close>إغلاق</button></div>`,
    m => m.querySelector('[data-close]').onclick = closeModal);
}
async function openDoc(id) {
  const r = await call('DOC_GET', { id }); if (!r.success) return toast(r.message, true);
  if (r.storage && r.storage !== 'server') return openLinkDoc({ title: r.title, storage: r.storage, link: r.link });
  const bin = Uint8Array.from(atob(r.data), ch => ch.charCodeAt(0)), url = URL.createObjectURL(new Blob([bin], { type: r.mime }));
  openModal(`<h3>${esc(r.title)}</h3>${r.mime === 'application/pdf' ? `<iframe src="${url}" class="docview"></iframe>` : `<img src="${url}" class="docimg" alt="">`}
    <div class="acts"><a class="btn" href="${url}" download="${esc(r.title)}${r.mime === 'application/pdf' ? '.pdf' : '.jpg'}" style="text-decoration:none;text-align:center">⬇️ تنزيل</a><button class="btn sec" data-close>إغلاق</button></div>`,
    m => m.querySelector('[data-close]').onclick = () => { URL.revokeObjectURL(url); closeModal(); });
}
async function loadDocBoxes() {
  for (const box of document.querySelectorAll('[data-docbox]')) {
    const [type, id] = box.dataset.docbox.split(/:(.*)/s), body = box.querySelector('.dbody');
    const r = await call('DOC_LIST', { entityType: type, entityId: id });
    if (!r.success) { box.remove(); continue; }
    body.innerHTML = `${r.items.map(d => `<div class="docrow"><span class="dicon">${DOC_ICON(d)}</span>
        <div style="flex:1;min-width:0"><b>${esc(d.title)}</b><div class="muted" style="font-size:12px">${esc(d.doc_type)} · ${d.storage && d.storage !== 'server' ? esc(DOC_STORE[d.storage]) : Math.ceil(d.size / 1024) + ' ك.ب'} · ${esc(d.by || '')} · ${dt(String(d.at).slice(0, 10))}</div></div>
        <button class="btn sm sec" data-docopen="${d.id}">عرض</button>${r.canWrite ? `<button class="btn sm bad" data-docdel="${d.id}">حذف</button>` : ''}</div>`).join('') || '<div class="muted">لا مستندات مرفقة بعد.</div>'}
      ${r.canWrite ? `<div class="row docup"><select class="input" data-doctype style="flex:1;min-width:110px">${DOC_TYPES.map(t => `<option>${t}</option>`).join('')}</select>
        <input class="input" data-doctitle placeholder="وصف المستند (اختياري)" style="flex:2;min-width:140px">
        <label class="btn sm sec">📷 رفع صورة/PDF<input type="file" accept="image/*,application/pdf" data-docfile hidden></label></div>
        <div class="row doclink"><input class="input" data-doclink dir="ltr" placeholder="رابط Google Drive أو مسار الملف على الجهاز (مثل D:\\النقابة\\قرارات\\قرار12.pdf)" style="flex:3;min-width:200px">
        <button class="btn sm" type="button" data-docadd>🔗 إضافة الرابط</button></div>` : ''}`;
    body.querySelectorAll('[data-docopen]').forEach(b => b.onclick = () => { const d = r.items.find(x => x.id === b.dataset.docopen); d && d.storage && d.storage !== 'server' ? openLinkDoc(d) : openDoc(b.dataset.docopen); });
    const la = body.querySelector('[data-docadd]');
    if (la) la.onclick = async () => { const link = body.querySelector('[data-doclink]').value.trim(); if (!link) return toast('الصق رابط Drive أو مسار الملف', true);
      const x = await call('DOC_LINK', { entityType: type, entityId: id, link, docType: body.querySelector('[data-doctype]').value,
        title: body.querySelector('[data-doctitle]').value.trim() || (/^https?:/.test(link) ? 'مستند Google Drive' : link.split(/[\\/]/).pop()) });
      if (!x.success) return toast(x.message, true); toast('اتضاف الرابط ✓'); loadDocBoxes(); };
    body.querySelectorAll('[data-docdel]').forEach(b => b.onclick = async () => {
      const reason = await uiPrompt('أدخل سبب حذف المستند المرفق (يُسجَّل في سجل التدقيق):', { title: '🗑️ حذف مستند من الأرشيف', tone: 'bad', okText: 'تأكيد الحذف', placeholder: 'مثال: رُفع بالخطأ / مستند مكرر' });
      if (!reason) return;
      const x = await call('DOC_DELETE', { id: b.dataset.docdel, reason }); if (!x.success) return toast(x.message, true); toast('اتحذف ✓'); loadDocBoxes(); });
    const fi = body.querySelector('[data-docfile]');
    if (fi) fi.onchange = async () => { const f = fi.files[0]; if (!f) return;
      try {
        let blob = f, mime = f.type;
        if (mime.startsWith('image/')) { blob = await shrinkImage(f); mime = 'image/jpeg'; }
        else if (mime !== 'application/pdf') return toast('صورة أو PDF فقط', true);
        if (blob.size > 3145728) return toast('الملف أكبر من 3 ميجا', true);
        toast('جاري الرفع…');
        const x = await call('DOC_UPLOAD', { entityType: type, entityId: id, mime, data: await fileToB64(blob),
          docType: body.querySelector('[data-doctype]').value, title: body.querySelector('[data-doctitle]').value.trim() || f.name.replace(/\.[^.]+$/, '') });
        if (!x.success) return toast(x.message, true); toast('اترفع ✓'); loadDocBoxes();
      } catch (_) { toast('تعذّر قراءة الملف', true); } };
  }
}

// ───────── مركز المساعدة ─────────
const HELP = [
  // للعضو
  { who: 'm', i: '🏠', t: 'أول ما تدخل', l: '#/home', s: ['ادخل برقمك الوظيفي وآخر 4 أرقام من قوميك أو موبايلك المسجّل.', 'صفحة «أنشطتي» فيها ملخصك: استفاداتك، حجوزاتك، طلبات المنح، وأسرتك.', 'لو ملفك ناقص هتظهر لك نسبة الاكتمال — كمّله من «ملفي».'] },
  { who: 'm', i: '🪪', t: 'ملفي وتعديل بياناتي', l: '#/profile', s: ['البيانات الشخصية (موبايل، عنوان…) تعدّلها بنفسك من «تعديل».', 'البيانات الوظيفية والنقابية تتعدّل بـ«طلب تعديل» يراجعه مسئول البيانات.', 'تقدر تطبع طلب التعديل من نفس الصفحة وتتابعه من «طلباتي».'] },
  { who: 'm', i: '👨‍👩‍👧', t: 'أسرتي', l: '#/family', s: ['سجّل زوجتك وأولادك مرة واحدة — هيظهروا لك في الرحلات والمصايف والكتب.', 'تاريخ الميلاد والمرحلة الدراسية مهمين لأسعار الأطفال وكتب المدارس.'] },
  { who: 'm', i: '🎁', t: 'التقديم على منحة', l: '#/grants', s: ['اختار نوع المنحة (زواج، وفاة، مولود…) واكتب تاريخ الواقعة واسم المستفيد.', 'من «📎 المستندات» في الطلب ارفع صور المستندات من موبايلك (قسيمة، شهادة…).', 'تابع الطلب من «طلباتي»: هتشوف وصل لأنهي مرحلة ومستني مين.', 'تقدر تطبع الطلب من «🖨️ طباعة الطلب».'] },
  { who: 'm', i: '🚌', t: 'حجز رحلة أو فعالية', l: '#/trips', s: ['افتح النشاط، اختار مين جاي معاك من أسرتك، واحجز.', 'ادفع قبل انتهاء المهلة وإلا الحجز يسقط ويروح للمنتظرين.', 'بعد التأكيد اطبع «إيصال الحجز» من صفحة النشاط.', 'الإلغاء متاح من نفس الصفحة بنسبة الاسترداد الظاهرة.'] },
  { who: 'm', i: '💳', t: 'بطاقة العضوية', l: '#/card', s: ['بطاقتك الرقمية فيها رمز QR — أي حد يصوّره يتأكد إنها سليمة وإنك مستحق الدعم النهارده.', 'تقدر تطبعها أو تحفظها PDF بمقاس الكارت.'] },
  { who: 'm', i: '📋', t: 'طلباتي ومتابعتها', l: '#/myrequests', s: ['كل طلب قدّمته بخط مراحل: اللي خلص ✓ والمرحلة الحالية ومستني مين.'] },
  // للإدارة
  { who: 's', i: '📊', t: 'لوحة القيادة وصندوق الاعتمادات', l: '#/dash', s: ['لوحة القيادة: مؤشرات الأعضاء والبنك والعُهد والفائض والمزايا، ومهامك.', '«صندوق الاعتمادات» فيه كل طلب مستني إجراء من صلاحيتك أنت — افتحه واضغط «اتخاذ إجراء».', 'البحث عن أي عضو من الشريط العلوي على الكمبيوتر.'] },
  { who: 's', p: 'profile.view', i: '👥', t: 'الأعضاء والكشوف', l: '#/memberlists', s: ['«الأعضاء»: بحث بالاسم أو الرقم الوظيفي أو الموبايل ← ملف العضو 360 بتبويباته.', '«كشوف الأعضاء»: فلتر بالتنظيم والحالة والجهة والبيانات الناقصة ثم «⬇️ Excel».', 'زر «⚠️ معاش بلا تاريخ معاش» يطلّع الكشف اللي محتاج استكمال.'] },
  { who: 's', p: 'treasury.cheque.issue', i: '🧾', t: 'صرف شيك وسند الصرف', l: '#/finance', s: ['من «المالية» ← «+ صرف شيك»: المستفيد والمبلغ والغرض والقرار.', 'لو الغرض «عهدة» أو «دعم نشاط» هيظهر في «التسويات» لحد ما يتسوّى.', 'من شاشة الشيك: «🖨️ سند الصرف» للتوقيعات، و«📎 المستندات» لرفع القرار والفواتير.'] },
  { who: 's', p: 'treasury.cheque.issue', i: '📗', t: 'دفاتر الشيكات', l: '#/chqbooks', s: ['سجّل كل دفتر جديد بأول وآخر رقم — بعدها أي شيك برقم خارج الدفتر يترفض.', 'الورقة اللي اتقطعت أو اتلخبطت سجّلها «تالفة» بالسبب.', 'المنظومة بتنبهك للأرقام المتخطّاة وبتقولك الرقم التالي.'] },
  { who: 's', p: 'finance.view', i: '🏦', t: 'مطابقة كشف البنك', l: '#/bank', s: ['اكتب تاريخ الكشف ورصيده واضغط «احسب المطابقة».', 'علّم الشيكات اللي ظهرت في الكشف كـ«منصرفة» والإيداعات اللي ظهرت كـ«مودعة».', 'الباقي في جدول الشيكات = شيكات مع المستفيدين لسه ما صرفوهاش (المتقادم +6 شهور بالأحمر).', 'لو فيه فرق باقي غالباً مصاريف/فوائد بنكية — سجّلها من «المقبوضات».', 'لما الفرق يبقى صفر: «حفظ» ثم «اعتماد المطابقة».'] },
  { who: 's', p: 'treasury.cheque.issue', i: '✗', t: 'إلغاء شيك لم يُصرف', l: '#/cheques', s: ['افتح الشيك ← «✗ إلغاء الشيك» واكتب السبب.', 'بيتعمل قيد عكسي تلقائياً، ولو كان منحة بترجع «معتمد» لصرف شيك جديد.', 'الشيك المنصرف من البنك أو المسوّى مايتلغيش.'] },
  { who: 's', p: 'finance.view', i: '🧮', t: 'التسويات والعُهد المفتوحة', l: '#/settlements', s: ['كل عهدة/سلفة/رحلة/إفطار لسه ما اتسوّتش، بعمرها (المتأخر +30 و+90 يوم ملوّن).', 'افتح الشيك ← «تسوية العهدة»: تقدر تعلّم شيكات تانية لنفس صاحب العهدة (تسوية مجمّعة)، وتختار رصيد مرحّل سابق يُجلب آلياً، وتحفظ «مسودة» قبل الاعتماد.', 'عند خطأ في تسوية معتمدة: «↩️ استرجاع التسوية» بقيد عكسي وسبب، فترجع الشيكات «صادر» وتُلغى مزاياها.', 'اطبع «تقرير تسوية سلفة عهدة» (مفردة أو مجمّعة) أو «كشف العُهد المفتوحة» للمجلس.'] },
  { who: 's', p: 'treasury.receipt', i: '📥', t: 'المقبوضات وسند القبض', l: '#/receipts', s: ['«+ إيداع / تحصيل»: تحويل النقابة العامة، اشتراكات، رد عهدة، رسوم بنكية…', 'من الجدول «🖨️ سند قبض» لكل إيصال.'] },
  { who: 's', p: 'finance.view', i: '📑', t: 'القوائم المالية والموازنة', l: '#/statements', s: ['«القوائم المالية»: الإيرادات والمصروفات والمركز المالي لأي فترة، مع الطباعة الرسمية A4.', '«الموازنة»: اكتب المقدّر لكل بند واحفظ، وتابع الانحراف ونسبة التنفيذ.'] },
  { who: 's', p: 'grants.review', i: '🎁', t: 'مراجعة المنح', l: '#/grantsadmin', s: ['راجع المستندات (ومرفقاتها في «📎 المستندات») وعلّم المستلم.', 'المستوفى يعتمده المعتمِد، والمعتمد تصرفه الخزينة بشيك.'] },
  { who: 's', p: 'governance.view', i: '🏛️', t: 'المجلس والاجتماعات والقرارات', l: '#/meetings', s: ['سجّل الجلسة وجدول أعمالها، وحدد حضور الأعضاء بنقرة واحدة (أو «✓ الكل حاضر»).', 'المنظومة تحسب «💼 بدل الجلسة» للحاضرين تلقائياً، وتقدر تستورده داخل نافذة تسوية العهدة بضغطة زر فيمنع تكرار الصرف ويغذّي المزايا.', 'تُطبع المحاضر وكشوف الحضور وصرف البدلات بتوقيعات (أمين الصندوق · الأمين العام · رئيس اللجنة النقابية)، بينما سائر التقارير والسندات بتوقيعي (أمين الصندوق · رئيس اللجنة النقابية).', 'من «⚖️ القرارات»: تابع حالة التنفيذ والمسئول والموعد والمنصرف الفعلي مقابل السقف ومرفقات كل قرار.'] },
  { who: 's', p: 'users.manage', i: '🔐', t: 'المستخدمون والصلاحيات', l: '#/users', s: ['«+ مستخدم جديد»: اسم إنجليزي وكلمة مؤقتة (يغيّرها أول دخول) والأدوار.', 'شوف «مصفوفة الصلاحيات» لتعرف كل دور يقدر يعمل إيه وحدوده المالية.', 'لإيقاف موظف: افتح حسابه وشيل علامة «الحساب نشط».'] },
  { who: 's', p: 'audit.view', i: '🛡️', t: 'سجل التدقيق والأرشيف', l: '#/audit', s: ['كل تعديل في المنظومة متسجّل: مين وإمتى وإيه اللي اتغيّر (قبل/بعد).', '«الأرشيف الإلكتروني»: كل المستندات المرفوعة بالبحث والفلترة.'] },
];
function helpView() {
  const q = (S.helpQ || '').trim(), who = isStaff() ? 's' : 'm';
  const items = HELP.filter(h => (h.who === who || (who === 's' && h.who === 'm' && S.helpAll)) && (!h.p || can(h.p)))
    .filter(h => !q || (h.t + h.s.join(' ')).includes(q));
  return `<div class="card"><h2>❓ مركز المساعدة</h2>
      <div class="row" style="margin-top:10px"><input class="input" id="helpq" value="${esc(q)}" placeholder="🔎 ابحث: شيك، منحة، مطابقة، حجز…" style="flex:1">
      ${isStaff() ? `<label class="row" style="gap:6px"><input type="checkbox" id="helpall" ${S.helpAll ? 'checked' : ''}> عرض شرح العضو كمان</label>` : ''}</div></div>
    <div class="dgrid">${items.map(h => `<div class="card help"><h2><a href="${h.l}">${h.i} ${esc(h.t)}</a></h2><ol>${h.s.map(x => `<li>${esc(x)}</li>`).join('')}</ol></div>`).join('') || '<div class="card empty">مفيش نتائج</div>'}</div>
    <div class="card muted">محتاج مساعدة أكتر؟ كلّم مسئول المنظومة في النقابة.</div>`;
}

// ───────── استكمال البيانات بالجملة ─────────
const parseAnyDate = v => { v = String(v || '').trim().replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));
  let m = v.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/); if (m) return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
  m = v.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/); if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  if (/^\d{5}$/.test(v)) { const d = new Date(Date.UTC(1899, 11, 30) + +v * 864e5); return d.toISOString().slice(0, 10); } // رقم تسلسلي من Excel
  return null; };

// ───────── التقرير السنوي للجمعية العمومية ─────────

// ───────── ملخص العضو ─────────

// ───────── بوابة العضو المؤسسية (المرحلة 36) ─────────
// ───────── تطبيق العضو ─────────
const MEMBER_SERVICES = [
  { i: '📶', b: 'الإنترنت والموبايل', s: 'الإنترنت المنزلي وWE Gold وWE Business', href: '#/telecom', key: 'telecom' },
  { i: '🎁', b: 'الرعاية الاجتماعية', s: 'زواج ووفاة — من الشركة والنقابة', href: '#/grants', key: 'grants' },
  { i: '🩺', b: 'الرعاية الطبية', s: 'الدليل الطبي وبطاقتك الطبية والأقرب إليك', href: '#/medical', key: 'medical' },
  { i: '🚌', b: 'الأنشطة والرحلات', s: 'احجز لك ولأسرتك', href: '#/trips', key: 'trips' },
  { i: '🎫', b: 'حجوزاتي', s: 'متابعة الحجز والسداد', href: '#/mytrips', key: 'mytrips' },
  { i: '🏖️', b: 'المصايف', s: 'قدّم على المصيف وتابع الفوج', href: '#/summer', key: 'summer' },
  { i: '📱', b: 'حجز الأجهزة', s: 'موبايلات وأجهزة بالتقسيط', href: '#/devices', key: 'devices' },
  { i: '🏛️', b: 'مجلسك', s: 'تعرّف على مجلس الإدارة وراسله', href: '#/council', key: 'council' },
  { i: '🕋', b: 'العمرة والحج', s: 'البرامج والأسعار وحساب القسط', href: '#/umrah', key: 'umrah' },
  { i: '📚', b: 'حجز الكتب', s: 'الكتب الخارجية للأولاد بالتقسيط', href: C.BOOKS_URL, ext: true, sso: true, key: 'books' },
];
const svcTile = t => `<a class="qa" href="${esc(t.href)}" ${t.ext ? 'target="_blank" rel="noopener"' : ''}${t.sso ? ' data-books-sso' : ''}><span class="qa-ic">${t.i}</span><b>${esc(t.b)}</b>${t.s ? `<small>${esc(t.s)}</small>` : ''}</a>`;
function trackItem(x) {
  const st = x.stages || [], idx = Math.max(0, +x.idx || 0), pct = st.length > 1 ? Math.round((idx / (st.length - 1)) * 100) : 100;
  return `<a class="trk" href="${esc(x.mylink || '#/myrequests')}"><div class="trk-hd"><span class="trk-ic">${x.icon || '📄'}</span><div style="flex:1;min-width:0"><b>${esc(x.module || x.title || 'طلب')}</b>
      <small class="muted">${[x.ref, x.actor ? 'عند: ' + x.actor : ''].filter(Boolean).map(esc).join(' · ')}</small></div><span class="pill ${pct >= 100 ? 'ok' : 'warn'}">${esc(x.status || st[idx] || '')}</span></div>
    <div class="trk-bar"><i style="width:${pct}%"></i></div>
    <div class="trk-steps">${st.map((t, k) => `<span class="${k < idx ? 'done' : k === idx ? 'cur' : ''}">${esc(t)}</span>`).join('')}</div></a>`;
}
// ── الترقيات: المستوفون للمدة البينية (في الانتظار) + المعتمدون للدرجات (بعد الاعتماد) + تصدير PDF / PNG (مقسّمة لصفحات) / XLSX ──
// ── بطاقة تهنئة العضو عند اعتماد ترقيته (تظهر في الرئيسية + حفظها صورة للمشاركة) ──
function promoCongratsCard(p, pm) {
  const w = pm.won, name = nameTokens(p.full_name).join(' ');
  const meta = [w.eff ? `<span><i>سريان الدرجة</i><b>${dt(w.eff)}</b></span>` : '',
    w.dec_no ? `<span><i>الأمر الإداري</i><b>رقم ${esc(w.dec_no)}</b></span>` : '',
    w.dec_date ? `<span><i>تاريخ الأمر</i><b>${dt(w.dec_date)}</b></span>` : ''].join('');
  return `<div class="pcg" role="region" aria-label="تهنئة بالترقية">
    <div class="pcg-conf" aria-hidden="true">${Array.from({ length: 14 }, (_, i) => `<i style="--i:${i}"></i>`).join('')}</div>
    <div class="pcg-top"><img src="img/logo-union.png" alt=""><small>${esc(C.ORG_NAME)}</small></div>
    <div class="pcg-k">ألف مبروك</div>
    <h3 class="pcg-name${name.length > 24 ? ' long' : ''}">${esc(name)}</h3>
    <p class="pcg-msg">تتقدّم النقابة بخالص التهنئة بمناسبة صدور قرار ترقيتك إلى</p>
    <div class="pcg-grade"><span>الدرجة</span>${esc(w.to)}</div>
    ${meta ? `<div class="pcg-meta">${meta}</div>` : ''}
    <p class="pcg-wish">متمنّين لك دوام التوفيق والمزيد من النجاح</p>
    <div class="pcg-foot"><small>${esc((pm.round && pm.round.title) || 'حركة الترقيات')}</small>
      <button class="btn sm" data-act="promoCardSave">📥 حفظ البطاقة صورة</button></div>
  </div>`;
}
async function promoCardPNG() {
  const pm = S.promo || {}, w = pm.won; if (!w) return;
  const p = S.me.profile.person, name = nameTokens(p.full_name).join(' ');
  try { await Promise.all(['700 60px "Readex Pro"', '600 30px "IBM Plex Sans Arabic"'].map(f => document.fonts.load(f))); await document.fonts.ready; } catch (e) {}
  const W = 1080, H = 1350, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const c = cv.getContext('2d'); c.direction = 'rtl'; c.textAlign = 'center';
  const g = c.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#2e1650'); g.addColorStop(.55, '#46256b'); g.addColorStop(1, '#7c4bb6');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  const cols = ['#f9b224', '#ffd76a', '#ffffff', '#c9a7ff', '#ff8fb1'];
  for (let i = 0; i < 90; i++) { const x = (i * 137.5) % W, y = (i * 89.3) % (H * .42); c.save(); c.translate(x, y); c.rotate(i); c.globalAlpha = .55; c.fillStyle = cols[i % 5]; c.fillRect(-7, -3, 14, 6); c.restore(); }
  c.strokeStyle = '#f9b224'; c.lineWidth = 6; c.strokeRect(40, 40, W - 80, H - 80); c.lineWidth = 1.5; c.strokeRect(58, 58, W - 116, H - 116);
  const logo = await new Promise(r => { const im = new Image(); im.onload = () => r(im); im.onerror = () => r(null); im.src = 'img/logo-union.png'; });
  if (logo) { c.save(); c.beginPath(); c.arc(W / 2, 200, 82, 0, 7); c.fillStyle = '#fff'; c.fill(); c.clip(); c.drawImage(logo, W / 2 - 70, 130, 140, 140); c.restore(); }
  const T = (t, y, font, col) => { c.font = font; c.fillStyle = col; c.fillText(t, W / 2, y); };
  T(C.ORG_NAME, 330, '500 34px "IBM Plex Sans Arabic", Cairo', '#e9dcff');
  T('ألف مبروك', 470, '700 104px "Readex Pro", Cairo', '#f9b224');
  { let fs = 64; c.font = `700 ${fs}px "Readex Pro", Cairo`; while (fs > 34 && c.measureText(name).width > W - 200) { fs -= 2; c.font = `700 ${fs}px "Readex Pro", Cairo`; } T(name, 590, c.font, '#fff'); }   // الاسم كاملاً مع تصغير الخط ليتسع
  T('تتقدّم النقابة بخالص التهنئة بمناسبة صدور قرار ترقيتك إلى', 680, '500 34px "IBM Plex Sans Arabic", Cairo', '#e9dcff');
  c.fillStyle = 'rgba(249,178,36,.14)'; c.strokeStyle = '#f9b224'; c.lineWidth = 3;
  c.beginPath(); c.roundRect(170, 720, W - 340, 150, 36); c.fill(); c.stroke();
  T('الدرجة', 770, '500 30px "IBM Plex Sans Arabic", Cairo', '#ffd76a'); T(w.to, 840, '700 62px "Readex Pro", Cairo', '#fff');
  const meta = [w.eff && 'اعتباراً من ' + fmtDate(w.eff), w.dec_no && 'أمر إداري رقم ' + w.dec_no, w.dec_date && 'بتاريخ ' + fmtDate(w.dec_date)].filter(Boolean).join('  ·  ');
  if (meta) T(meta, 950, '500 32px "IBM Plex Sans Arabic", Cairo', '#fff');
  T('متمنّين لك دوام التوفيق والمزيد من النجاح', 1060, '600 38px "IBM Plex Sans Arabic", Cairo', '#ffd76a');
  T((pm.round && pm.round.title) || 'حركة الترقيات', 1200, '400 28px "IBM Plex Sans Arabic", Cairo', '#cdb8ee');
  cv.toBlob(async b => {
    const file = new File([b], 'promotion-congrats.png', { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file], title: 'ألف مبروك الترقية' }); return; } catch (e) { if (e.name === 'AbortError') return; } }
    const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }, 'image/png');
}
// اختصارات الرئيسية، مع إبقاء قائمة الخدمات الكاملة مستقلة.
const HOME_QUICK = [
  ['hall','المجلس','#/council','تعرّف على مجلس الإدارة وراسله'],
  ['gift','الرعاية الاجتماعية','#/grants','زواج ووفاة — من الشركة والنقابة'],
  ['heart','الرعاية الطبية','#/medical','الدليل وبطاقتك الطبية'],
  ['bus','الرحلات','#/trips','احجز لك ولأسرتك'],
  ['wifi','الإنترنت والموبايل','#/telecom','الإنترنت المنزلي وWE Gold وWE Business'],
  ['phone','حجز الأجهزة','#/devices','موبايلات وأجهزة بالتقسيط'],
  ['book','حجز الكتب','#','كتب الأولاد بالتقسيط'],
  ['rise','الترقيات','#/mypromo','درجتك وحركة الترقيات']
];
function hmQuickA([icon, label, href, hint]) {
  const text = `<i class="hq-${icon}">${uiIcon(icon)}</i><span>${label}<small>${hint}</small></span>`;
  return `<a href="${href}"${icon === 'book' ? ' data-books-sso' : ''}>${text}</a>`;
}
const hmN = v => Number(v || 0).toLocaleString('ar-EG', { useGrouping: false });
// قائمة «بياناتي» من الرئيسية: بطاقتي + أقسام ملفي + أسرتي
function hmMineSheet() {
  const c = (S.me.profile || {}).pcomp || {}, row = (h, i, t, sub) => `<a class="hm-mr" href="${h}" data-close><i>${i}</i><span><b>${t}</b>${sub ? `<small>${sub}</small>` : ''}</span><em>‹</em></a>`;
  openModal(`<h3>🪪 بياناتي</h3>
    <div class="hm-ml">${row('#/card', '💳', 'بطاقتي', 'بطاقة العضوية الرقمية برمز QR')}</div>
    <div class="hm-mh">بياناتي${c.pct != null ? ` <small>اكتمال الملف ${hmN(c.pct)}%</small>` : ''}</div>
    <div class="hm-ml">${row('#/profile/personal', '👤', 'البيانات الشخصية')}${row('#/profile/contact', '📞', 'التواصل والعنوان')}${row('#/profile/job', '💼', 'بيانات العمل')}${row('#/profile/edu', '🎓', 'المؤهلات والخبرات')}${row('#/profile/hq', '🏅', 'المؤهلات الأعلى')}${row('#/profile/health', '🩺', 'الصحة والطوارئ')}</div>
    <div class="hm-ml">${row('#/family', '👨‍👩‍👧', 'أسرتي', `${hmN(((S.me.profile || {}).family || []).length)} من أفراد الأسرة`)}</div>`, null, 'hm-sheet');
}
// عنصر «خلي بالك»: رابط، أو زر إجراء (تفعيل الإشعارات / التثبيت)
const hmWItem = w => { const in_ = `<i>${w[1]}</i><span><b>${esc(w[2])}</b>${w[3] ? `<small>${esc(w[3])}</small>` : ''}</span><em>‹</em>`;
  return w[5] ? `<button type="button" class="hm-w ${w[0]}" data-act="${w[5]}">${in_}</button>` : `<a class="hm-w ${w[0]}" href="${esc(w[4])}">${in_}</a>`; };
const hmGreet = () => { const h = new Date().getHours(); return h < 12 ? 'صباح الخير' : h < 17 ? 'نهارك سعيد' : 'مساء الخير'; };
function hmWaiting(pr) {
  const L = [], c = pr.pcomp || pr.completeness || {}, of = S.homeDvb || [], bv = S.homeBv, rt = S.homeRet, pm = S.promo || {};
  if (bv && +bv.pending > 0) L.push(['r', '🗳️', `تصويت المجلس: ${hmN(bv.pending)} بند مستني صوتك`, 'صوّت قبل ما التصويت يقفل', '#/boardvote']);
  of.forEach(f => (f.mine || []).forEach(m => { if (m.status === 'جاهز للاستلام') L.push(['b', '📦', 'جهازك جاهز للاستلام', dvbName(m.item), '#/mytrips']); }));
  const unread = +(S.ntf || {}).unread || 0; if (unread) L.push(['v', '🔔', `${hmN(unread)} ${unread === 1 ? 'إشعار جديد' : 'إشعارات جديدة'}`, 'اضغط للعرض', '#/notifications']);
  (S.homePolls || []).filter(p => p.isOpen && !(p.myVote || []).length).slice(0, 1).forEach(p => L.push(['g', '🗳️', 'استطلاع مفتوح', p.title, '#/polls']));
  of.filter(f => f.status === 'مفتوح للحجز').slice(0, 1).forEach(f => L.push(['y', '🛍️', 'حجز الأجهزة مفتوح', f.title, '#/devices']));
  if (rt && rt.window && rt.state !== 'معاش' && +rt.days > 0) L.push(['y', '🎖️', `خدمات المعاش — فاضل ${retLeft(rt.days)}`, `معاشك يوم ${retD(rt.ret_date)} · جهّز مستنداتك`, '#/myretire']);
  if (!pm.won && pm.me) L.push(['g', '📈', `مستوفٍ لدرجة «${pm.me.next}»`, 'في انتظار صدور قرار حركة الترقيات', '#/mypromo']);
  const pct = c.pct ?? c.percent;
  if (pct != null && pct < 100) L.push(['r', '🪪', `أكمل ملفك (${hmN(pct)}%)`, (c.missing || []).slice(0, 2).map(m => m.label || m).join('، '), '#/profile']);
  // تفعيل الإشعارات والتثبيت على الهاتف: يظهران في «خلي بالك» حتى يتمّا على هذا الجهاز
  const ps = S.pushSt;
  if (ps === 'off') L.push(['b', '🔔', 'فعّل الإشعارات على هاتفك', 'تذكير الرحلة وجاهزية الجهاز وردّ المنحة حتى والتطبيق مقفول', '', 'pushOn']);
  else if (ps === 'denied') L.push(['r', '🔕', 'الإشعارات مقفولة من المتصفح', 'اضغط لمعرفة طريقة تفعيلها', '', 'pushHelp']);
  else if (ps === 'ios') L.push(['b', '🔔', 'فعّل الإشعارات على الآيفون', 'ثبّت التطبيق على الشاشة الرئيسية أولاً ثم فعّلها', '', 'install']);
  if (!installed()) L.push(['g', '📲', 'ثبّت التطبيق على هاتفك', 'يفتح من أيقونة على الشاشة زي أي تطبيق', '', 'install']);
  return L;
}
// «أدواتك»: اختصارات الأدوار (عضو مجلس / مشرف رحلة / مسئول قسم) في شريط واحد بدل بطاقات متكدسة
function hmTools() {
  const T = [];
  if (isBoardToday()) T.push(['#/myboard', '🏛️', 'مجلس الإدارة', 'اجتماعاتك وقراراتك']);
  if (S.me.profile && S.me.profile.boardRoleToday) T.push(['#/boardreport', '📊', 'التقرير الشهري', 'للمجلس']);
  (S.homeSup || []).forEach(t => T.push([`#/checkin/${t.id}`, '📷', 'تفقد الحضور', `${t.title} · ${numAr(t.present)}/${numAr(t.people)}`]));
  const tasks = ((S.ntf || {}).tasks || []).reduce((a, t) => a + +t.count, 0);
  sectionPages().forEach(n => T.push([n[0], n[1], n[2], n[0] === '#/inbox' && tasks ? `${numAr(tasks)} مهمة تنتظرك` : 'إدارة القسم']));
  if (!T.length) return '';
  return `<div class="m-sec"><div class="m-sec-hd"><h3>أدواتك</h3>${sectionPages().length ? `<small class="muted">${esc(secTitle())}</small>` : ''}</div>
    <div class="hm-tools">${T.map(t => `<a href="${esc(t[0])}"><i>${t[1]}</i><span><b>${esc(t[2])}</b><small>${esc(t[3])}</small></span></a>`).join('')}</div></div>`;
}
function hmNewsDate(n) {
  const d = new Date(n.published_at);
  return !n.published_at || isNaN(d) ? '' : d.toLocaleDateString('ar-EG', {day:'numeric', month:'long', year:'numeric', timeZone:'Africa/Cairo'});
}
function hmNewsMeta(n) {
  return `<span class="hn-meta"><strong>${esc(n.category || 'خبر')}</strong>${n.pinned ? '<small>مثبّت</small>' : ''}<time>${hmNewsDate(n)}</time></span>`;
}
function hmNews() {
  const items = S.homeNews || [];
  const empty = S.homeNews == null ? 'تعذّر تحميل الأخبار الآن' : 'هنا هتلاقي آخر أخبار النقابة ومواعيد الفعاليات';
  return `<section class="m-sec hn"><div class="m-sec-hd"><h3>أخبار النقابة</h3><a href="#/news">كل الأخبار ‹</a></div>
    <div class="hn-list">${items.map((n,i) => `<button type="button" data-hnews="${i}" aria-haspopup="dialog">
      <span class="hn-copy">${hmNewsMeta(n)}<b>${esc(n.title)}</b>${!i && n.body ? `<span class="hn-body">${esc(n.body)}</span>` : ''}</span>
      <i>${uiIcon(!i ? 'news' : 'left')}</i></button>`).join('') ||
      `<a class="hn-empty" href="#/news">${uiIcon('news')}<span>${empty}</span></a>`}</div></section>`;
}
function hmBenefit(ms) {
  if (ms?.ben === 0) {
    const note = ms.first ? 'لسه ما شاركتش في فعالياتنا؟' : 'فيه دايمًا فرصة جديدة للاستفادة';
    return `<a class="hm-ben hm-invite" href="#/trips">${uiIcon('cal')}<span>${note}<small>تنورنا في الأنشطة القادمة 💛</small></span><em>شوف المتاح ‹</em></a>`;
  }
  const amount = ms?.ben == null ? '' : `<b><bdi>${ms.ben.toLocaleString('ar-EG',{maximumFractionDigits:2})}</bdi> <small>جنيه</small></b>`;
  return `<a class="hm-ben" href="#/wallet">${uiIcon('gift')}<span>شوف استفادتك من النقابة</span>${amount}<em>‹</em></a>`;
}
const hmDate = () => { try { return new Date().toLocaleDateString('ar-EG', { weekday: 'long', day: 'numeric', month: 'long' }); } catch (_) { return ''; } };
function homeView() {
  const pr = S.me.profile, p = pr.person;
  const open = (S.homeTrack || []).filter(x => !/^#\/(tickets|summer|occasions|wallet)\b/.test(x.mylink || "") && +x.idx >= 0 && +x.idx < (x.stages || []).length - 1);
  const pm = S.promo || {};
  const bd = (pr.board || []).find(x => !x.to_date), W = hmWaiting(pr).filter(w => !isRetMember() || !/^#\/(polls|devices|mypromo|telecom|grants)/.test(w[4] || ''));
  return `<div class="hm-hd hm2">
      <div class="hm-top"><a class="hm-av" href="#/profile" aria-label="ملفي">${photoImg(p)}</a>
        <div class="hm-hi"><small>${hmGreet()} 👋</small><span class="hm-date">${esc(hmDate())}</span></div>
        <div class="hm-side"><div class="hm-btns"><a class="hm-card" href="#/card" aria-label="بطاقتي"><i>💳</i><small>بطاقتي</small></a><button type="button" class="hm-card" data-act="hmMine" aria-label="بياناتي"><i>🪪</i><small>بياناتي</small></button></div>
          ${p.member_state ? `<span class="hm-st${/نشط|عامل/.test(p.member_state) ? ' ok' : ''}">● ${esc(p.member_state)}</span>` : ''}</div></div>
      <div class="hm-id"><b class="hm-nm${String(p.full_name || '').length > 30 ? ' long' : ''}">${esc(String(p.full_name || '').trim())}</b>
        <div class="hm-tags">
          <span class="hm-number">رقم <bdi>${esc(p.job_id || '—')}</bdi></span>
          ${typeof pr.eligibleToday === 'boolean'
            ? `<b class="${pr.eligibleToday ? 'eligible' : 'ineligible'}">${pr.eligibleToday ? 'مستحق للدعم' : 'غير مستحق للدعم'}</b>`
            : '<b>الاستحقاق غير متاح</b>'}
          ${bd ? `<span class="gold">⭐ ${esc(bd.role)}</span>` : ''}
        </div>
        <div class="hm-job">
          ${p.workplace ? `<span title="جهة العمل">${uiIcon('pin')}${esc(p.workplace)}</span>` : ''}
          ${p.grade ? `<span title="الدرجة الوظيفية">${uiIcon('case')}${esc(p.grade)}</span>` : ''}
          <span class="hm-union" title="نوع النقابة">${uiIcon('hall')}${esc(p.union_org || 'نوع النقابة غير مسجّل')}</span>
        </div>
        ${hmBenefit(S.mySum)}</div></div>
    ${pm.won ? promoCongratsCard(p, pm) : ''}
    <div class="m-sec"><div class="m-sec-hd"><h3>خلي بالك</h3>${W.length ? `<span class="hm-cnt">${hmN(W.length)}</span>` : ''}</div>
      ${W.length ? `<div class="hm-wait${S.hmAll ? '' : ' cap'}">${W.map(hmWItem).join('')}</div>${W.length > 2 ? `<button type="button" class="hm-more" data-act="hmAll" aria-expanded="${!!S.hmAll}">${S.hmAll ? 'عرض أقل' : `عرض باقي التنبيهات (${hmN(W.length - 2)})`}</button>` : ''}`
        : '<div class="hm-ok"><i>✓</i><span><b>لا توجد تنبيهات حالياً</b><small>أول ما يجد جديد هيظهر هنا</small></span></div>'}</div>
    ${hmTools()}
    <div class="m-sec"><div class="m-sec-hd"><h3>الخدمات</h3><a href="#/services">الكل ‹</a></div><div class="hm-quick">${(isRetMember() ? RET_QUICK : HOME_QUICK).map(hmQuickA).join('')}</div></div>
    <a class="pj-entry" href="#/umrah"><b>العمرة والحج</b><span>البرامج والأسعار وحساب القسط ‹</span></a>
    ${hmNews()}
    ${open.length ? `<div class="m-sec"><div class="m-sec-hd"><h3>طلباتك الجارية <span class="hm-cnt">${hmN(open.length)}</span></h3><a href="#/myrequests">الكل ‹</a></div>${open.slice(0, 2).map(trackItem).join('')}</div>` : ''}`;
}
// صفحة «الترقيات» للعضو: درجته الحالية + موقفه من الحركة المعلنة (لا يظهر إلا ما يخصه)
function myPromoView() {
  const pr = S.me.profile, p = pr.person, pm = S.promo || {};
  const gp = (pr.periods || []).find(x => x.field === 'grade' && !x.to_date);
  const st = pm.won ? promoCongratsCard(p, pm)
    : pm.me ? `<div class="promo-box">⏳ <div><b>أنت مستوفٍ للمدة البينية لدرجة «${esc(pm.me.next)}»</b><small>${esc(pm.round.title)} — في انتظار صدور قرار الحركة</small></div></div>`
    : `<div class="m-empty"><span>📈</span><b>لا توجد حركة ترقيات تخصك حالياً</b><small>أول ما تكون مستوفياً لدرجة جديدة أو يصدر قرار بترقيتك هيظهر هنا</small></div>`;
  return `<div class="m-sec"><div class="m-sec-hd"><h3>درجتي الحالية</h3></div>
      <div class="card"><div class="ma-kv"><span>الدرجة</span><b>${esc(p.grade || '—')}</b></div>${gp ? `<div class="ma-kv"><span>منذ</span><b>${dt(gp.from_date)}</b></div>` : ''}</div></div>
    <div class="m-sec"><div class="m-sec-hd"><h3>موقفي من الترقيات</h3></div>${st}</div>`;
}
function servicesView() {
  return `<div class="m-sec"><div class="m-sec-hd"><h3>الخدمات النقابية</h3></div><div class="qa-grid qa-full">${(isRetMember() ? [...MEMBER_SERVICES.filter(t => RET_SVC.includes(t.key)), ...RET_EXTRA] : MEMBER_SERVICES).map(svcTile).join('')}</div></div>`;
}
function moreView() {
  const row = (href, ic, t, sub, act) => act ? `<button type="button" class="m-row" data-act="${act}"><span>${ic}</span><div><b>${t}</b>${sub ? `<small>${sub}</small>` : ''}</div><i>‹</i></button>`
    : `<a class="m-row" href="${href}"><span>${ic}</span><div><b>${t}</b>${sub ? `<small>${sub}</small>` : ''}</div><i>‹</i></a>`;
  const sec = sectionPages();
  return `${sec.length ? `<div class="m-list"><div class="m-list-hd">🛠️ ${esc(secTitle())}</div>${sec.map(n => row(n[0], n[1], n[2])).join('')}</div>` : ''}<div class="m-list"><div class="m-list-hd">حسابي</div>
      ${row('#/wallet', '👛', 'محفظة مزاياي', 'كل ما قدمته لك النقابة على مر السنين')}${row('#/card', '💳', 'بطاقة العضوية الرقمية', 'اعرضها أو اطبعها برمز QR')}${row('#/profile', '🪪', 'ملفي الشخصي')}${row('#/family', '👨‍👩‍👧', 'أسرتي')}${row('#/mybenefits', '🤝', 'النقابة جنبك', 'كل ما قدمته لك النقابة')}</div>
    <div class="m-list"><div class="m-list-hd">المستندات</div>
      ${row('', '📜', 'إفادة عضوية نقابية', 'معاينة وطباعة بـ QR', 'prtMemberCert')}${row('', '🧾', 'كشف المزايا المعتمد', 'المنح والدعم والتوفير', 'prtMemberBen')}</div>
    <div class="m-list"><div class="m-list-hd">التواصل والدعم</div>
      ${isBoardToday() ? row('#/myboard', '🏛️', 'مجلس الإدارة', 'اجتماعاتك وقراراتك وحضورك ومستحقاتك') : ''}${row('#/occasions', '🎈', 'المناسبات والتهاني', 'أفراح الزملاء وأحزانهم')}${row('#/notifications', '🔔', 'الإشعارات')}${row('#/calendar', '📅', 'التقويم')}${isRetMember() ? '' : row('#/polls', '🗳️', 'استطلاعات الرأي', 'شارك برأيك في قرارات النقابة')}${isRetMember() || (S.homeRet && S.homeRet.window) ? row('#/myretire', '🎖️', 'خدمات المعاش', 'موعد معاشك والمستندات ومزاياك بعد المعاش') : ''}${S.me.profile && S.me.profile.boardRoleToday ? row('#/boardreport', '📊', 'تقرير المجلس الشهري', 'لأعضاء المجلس: الإيرادات والمصروفات والمزايا') + row('#/boardvote', '🗳️', 'التصويت الإلكتروني للمجلس', 'صوّت على بنود الجلسة ووقّع المحضر') : ''}${row('#/news', '📰', 'أخبار النقابة')}${row('#/tickets', '💬', 'الشكاوى والمقترحات', 'تواصل مع اللجنة النقابية')}${row('#/help', '❓', 'المساعدة')}</div>
    <div class="m-list">${isStandalone() ? '' : row('', '📲', 'تثبيت المنصة على الموبايل', installed() ? 'مثبّتة على هذا الجهاز ✓' : 'افتحها من أيقونة زي أي تطبيق', 'install')}${row('#/account', '⚙️', 'إعدادات الحساب')}${S.kind === 'staff' && !isOfficer() ? row('', '🏢', 'العودة للوحة الإدارة', '', 'viewSwitch') : ''}${row('', ICO_OUT, 'تسجيل الخروج', '', 'logout')}</div>`;
}
function memberCertHTML(pr) {
  const p = (pr && pr.person) || {};
  const today = todayEg();
  const elig = pr && pr.eligibleToday;
  return erpDoc({
    compact: true,
    kind: 'إفادة عضوية رسمية', code: 'CERT',
    refLbl: 'الرقم الوظيفي', refNo: p.job_id || '—', date: today,
    ctrl: [['التنظيم النقابي', p.union_org || '—'], ['حالة العضوية', p.member_state || '—']],
    title: 'إفادة قيد وعضوية نقابية رسمية',
    sub: 'صادرة آلياً من سجل العضوية المعتمد باللجنة النقابية',
    status: elig ? 'عضوية سارية — مستحق الدعم' : (p.member_state || 'مقيّد'),
    statusCls: elig ? 'ok' : 'warn',
    body: `<div class="ed-box gold" style="font-size:14px;line-height:2;padding:14px 16px">
        تشهد <b>${esc(C.ORG_NAME)}</b> بأن السيد/ <b>${esc(p.full_name || '—')}</b>، الحامل للرقم الوظيفي (<b>${esc(p.job_id || '—')}</b>)،
        ${p.national_id ? `والرقم القومي (<b>${esc(p.national_id)}</b>)،` : ''}
        مقيّد بسجلات اللجنة النقابية وفق البيانات الموضحة أدناه، وقد أُعطيت له هذه الإفادة بناءً على طلبه لتقديمها لمن يهمه الأمر دون أدنى مسئولية مالية على اللجنة.
      </div>`
      + edGrid([
        [6, 'الاسم الرباعي', `<b>${esc(p.full_name || '—')}</b>`],
        [3, 'الرقم الوظيفي', `<b>${esc(p.job_id || '—')}</b>`],
        [3, 'الرقم القومي', esc(p.national_id || '—')],
        [6, 'جهة العمل الحالية', esc(p.workplace || '—')],
        [3, 'الوظيفة / الدرجة', esc([p.job_title, p.grade].filter(Boolean).join(' — ') || '—')],
        [3, 'تاريخ التعيين', p.hire_date ? dt(p.hire_date) : '—'],
        [4, 'التنظيم النقابي', `<b>${esc(p.union_org || '—')}</b>`],
        [4, 'حالة القيد الحالية', `<b>${esc(p.member_state || '—')}</b>`],
        [4, 'الاستحقاق للدعم النقابي', elig ? '<b class="ed-in">مستحق للدعم والمنح ✓</b>' : 'غير مستحق حالياً'],
      ])
      + `<div class="ed-box">يُمكن التحقق من صحة وسريان هذه الإفادة عبر مسح رمز الاستجابة السريعة (QR) المطبوع بأعلى المستند أو مراجعة إدارة العضوية باللجنة.</div>`
  });
}

// ترتيب منطقي للاستفادات: التاريخ ثم رقم الشيك/المستند ثم الوصف بترتيب رقمي طبيعي («اجتماع 30» قبل «اجتماع 31»)
const _natColl = new Intl.Collator('ar', { numeric: true, sensitivity: 'base' });
function sortBenefits(items, dir) {
  const k = dir === 'asc' ? 1 : -1;
  const d = x => String(x.benefit_date || x.date || '');
  const chq = x => String(x.basis || '').replace(/[^0-9]/g, '');
  const txt = x => [x.category, x.description, x.notes].filter(Boolean).join(' ');
  return [...(items || [])].sort((a, b) =>
    k * (d(a).localeCompare(d(b)) || _natColl.compare(chq(a), chq(b))) || _natColl.compare(txt(a), txt(b)));   // داخل نفس التاريخ: ترتيب أبجدي ثابت (جلسات ثم ضيافة)
}

function memberBenefitsPrintHTML(pr, ben) {
  const p = (pr && pr.person) || {}, items = sortBenefits((ben && ben.items) || [], 'asc');
  const tot = +((ben && ben.total) || 0);
  const rows = items.map((x, i) => `<tr>
    <td class="c">${numAr(i + 1)}</td>
    <td class="c" style="white-space:nowrap">${dt(x.benefit_date || x.date)}</td>
    <td><b>${esc(x.category || x.kind || '—')}</b></td>
    <td class="tx">${esc((isStaff() ? cleanDesc([x.basis, x.description, x.notes].filter(Boolean).join(' — '), x.category) : memBenText(x)) || '—')}</td>
    <td class="n"><b>${money(x.amount)}</b></td>
  </tr>`).join('') || '<tr><td colspan="5" class="c">لا توجد استفادات مسجّلة حتى تاريخه</td></tr>';
  return erpDoc({
    kind: 'كشف استفادات عضو', code: 'BEN-MEM',
    refLbl: 'الرقم الوظيفي', refNo: p.job_id || '—',
    title: 'كشف بيان الاستفادات والمزايا النقابية للعضو',
    sub: `${esc(p.full_name || '—')} — ${esc(p.workplace || 'اللجنة النقابية')}`,
    status: `${numAr(items.length)} بند استفادة`, statusCls: 'ok',
    body: edMoney(tot, 'إجمالي ما استفاد به العضو من المنح والدعم والتوفير')
      + edGrid([
        [6, 'اسم العضو', `<b>${esc(p.full_name || '—')}</b>`],
        [3, 'الرقم الوظيفي', esc(p.job_id || '—')],
        [3, 'جهة العمل', esc(p.workplace || '—')],
      ])
      + `<div class="ed-sec">بيان الاستفادات المسجّلة بسجل المزايا (${numAr(items.length)} بند)</div>
        <table class="ed-tbl"><thead><tr><th class="c" style="width:32px">م</th><th class="c" style="width:82px">التاريخ</th><th style="width:140px">نوع الاستفادة</th><th>البيان والتفاصيل</th><th class="n" style="width:100px">القيمة</th></tr></thead>
        <tbody>${rows}</tbody>
        <tfoot><tr><th colspan="4">الإجمالي العام للاستفادات</th><th class="n">${money(tot)}</th></tr></tfoot></table>`
  });
}

function ticketsView() {
  const data = S.tickets || { staff: false, items: [] }, items = data.items || [], staff = !!data.staff;
  const stCls = s => s === 'تم الرد' ? 'replied' : s === 'مغلق' ? 'closed' : '';
  const stPillT = s => `<span class="pill ${s === 'تم الرد' ? 'ok' : s === 'مغلق' ? '' : 'warn'}">${esc(s)}</span>`;
  return `${!staff ? `<div class="card"><h2>💬 إرسال شكوى أو مقترح أو استفسار للجنة النقابية</h2>
      <form id="tktf">
        <div class="grid2">
          <label class="f"><span>التصنيف</span><select class="input" name="category">${options(['استفسار', 'شكوى', 'مقترح تطوير', 'طلب إفادة / مستند', 'مشكلة في البيانات'], 'استفسار', false)}</select></label>
          <label class="f"><span>عنوان الرسالة</span><input class="input" name="subject" required placeholder="ملخص قصير للموضوع…"></label>
        </div>
        <label class="f"><span>التفاصيل</span><textarea class="input" name="body" rows="3" required placeholder="اكتب التفاصيل كاملة ليتمكن مجلس الإدارة من خدمتك بسرعة…"></textarea></label>
        <div id="ferr"></div>
        <div class="acts"><button class="btn gold" type="submit">📨 إرسال للجنة النقابية</button></div>
      </form></div>` : `<div class="card row" style="align-items:center">
      <div><h2 style="margin:0">💬 صندوق شكاوى ومقترحات الأعضاء</h2><div class="muted">الرد على أي رسالة يُرسل إشعاراً فورياً في بوابة العضو.</div></div>
      <span class="sp"></span>
      <span class="pill ${data.openCount ? 'warn' : 'ok'}">${numAr(data.openCount || 0)} رسالة مفتوحة</span>
    </div>`}
    <div class="card"><h2>${staff ? `📋 جميع الرسائل الواردة (${numAr(items.length)})` : `📋 رسائلي السابقة ومتابعة الردود (${numAr(items.length)})`}</h2>
      ${items.map(t => `<div class="tkt-card ${stCls(t.status)}">
        <div class="row" style="align-items:center;gap:8px">
          <span class="pill">${esc(t.ticket_no)}</span>
          <span class="pill">${esc(t.category)}</span>
          <b>${esc(t.subject)}</b>
          <span class="sp"></span>
          ${stPillT(t.status)}
        </div>
        ${staff ? `<div class="muted" style="font-size:12.5px;margin-top:4px">👤 <b>${esc(t.full_name)}</b> (${esc(t.job_id || '—')})${t.workplace ? ' · ' + esc(t.workplace) : ''} · ${dt(t.created_at)}</div>`
                : `<div class="muted" style="font-size:12px;margin-top:4px">تاريخ الإرسال: ${dt(t.created_at)}</div>`}
        <div style="margin-top:6px;line-height:1.7">${esc(t.body)}</div>
        ${t.reply ? `<div class="tkt-reply"><b>✓ رد الإدارة (${esc(t.replied_by || 'اللجنة النقابية')} — ${dt(t.replied_at)}):</b><div style="margin-top:3px">${esc(t.reply)}</div></div>` : ''}
        ${staff && (can('profile.change.approve') || can('governance.manage') || can('users.manage')) ? `<div class="row" style="margin-top:8px"><button class="btn sm ${t.reply ? 'sec' : 'gold'}" data-tktrpl="${t.id}">${t.reply ? '✏️ تحديث الرد' : '↩️ الرد على العضو'}</button></div>` : ''}
      </div>`).join('') || '<div class="empty">لا توجد رسائل مسجّلة حتى الآن</div>'}
    </div>`;
}

// ───────── ملفي (تصميم الملف المتكامل — المرحلة 2) ─────────
// الأقسام القابلة للتعديل من العضو: كل حقل قائمة منسدلة من core.ref_lists إلا النصوص الضرورية
const MP_SECS = {
  personal: { i: '👤', t: 'البيانات الشخصية', f: [['marital_status', 'الحالة الاجتماعية', 'sel', 'marital_status']] },
  contact: { i: '📞', t: 'التواصل والعنوان', f: [['phone', 'الموبايل', 'tel'], ['phone2', 'موبايل إضافي', 'tel'], ['whatsapp', 'واتساب', 'tel'],
    ['email', 'البريد الإلكتروني', 'email'], ['gov', 'المحافظة', 'sel', 'governorate'], ['district', 'المركز / المدينة', 'dist'], ['address', 'العنوان التفصيلي', 'text']] },
  edu: { i: '🎓', t: 'المؤهلات والخبرات', f: [['qualification', 'المؤهل', 'sel', 'qualification'], ['specialization', 'التخصص', 'text'],
    ['school_type', 'نوع المدرسة', 'stype'], ['university', 'الجامعة / المعهد', 'uni'], ['faculty', 'الكلية / القسم', 'fac'], ['grad_year', 'سنة التخرج', 'year'], ['languages', 'اللغات', 'langs'], ['courses', 'الدورات التدريبية', 'courses']] },
  health: { i: '🩺', t: 'الصحة والطوارئ', f: [['blood_type', 'فصيلة الدم', 'sel', 'blood_type'], ['chronic', 'الأمراض المزمنة', 'multi', 'chronic'],
    ['special_needs', 'الاحتياجات الخاصة', 'sel', 'special_need'], ['emergency', 'جهة اتصال للطوارئ', 'emerg']] }
};
// ── الصورة الشخصية: المعتمدة من الخادم (PHOTO_GET) وإلا صورة افتراضية حسب النوع والسن ──
const avSrc = (gender, bd, rel) => { const a = exactAgeYears(bd), f = gender === 'أنثى' || ['ابنة', 'زوجة', 'أم', 'أخت', 'حفيدة'].includes(rel);
  const kid = a != null ? a < 16 : ['ابن', 'ابنة', 'حفيد', 'حفيدة'].includes(rel); return 'img/av/' + (kid ? (f ? 'girl' : 'boy') : a != null && a >= 55 ? (f ? 'oldwoman' : 'oldman') : (f ? 'woman' : 'man')) + '.webp'; };
S.photos = S.photos || {};
const photoImg = (p, cls = '') => { const bd = p.birth_date || birthFromNid(p.national_id), d = avSrc(p.gender, bd);
  return `<img class="ph ${cls}" alt="" src="${S.photos[p.id] || d}"${p.has_photo && !S.photos[p.id] ? ` data-photo="${p.id}"` : ''}>`; };
async function hydratePhotos() {
  const own = S.me && S.me.profile && S.me.profile.person && S.me.profile.person.id;
  const ims = [...document.querySelectorAll('img[data-photo]')], ids = [...new Set(ims.map(i => i.dataset.photo))];
  for (const id of ids) {
    if (!S.photos[id]) { const r = await call('PHOTO_GET', id === own ? {} : { personId: id }); if (r.success && r.url) S.photos[id] = r.url; }
    ims.filter(i => i.dataset.photo === id).forEach(i => { if (S.photos[id]) i.src = S.photos[id]; i.removeAttribute('data-photo'); });
  }
  // صور أفراد الأسرة المعتمدة
  const fims = [...document.querySelectorAll('img[data-fphoto]')], fids = [...new Set(fims.map(i => i.dataset.fphoto))];
  for (const id of fids) { const k = 'f:' + id;
    if (!S.photos[k]) { const r = await call('PHOTO_GET', { familyId: id }); if (r.success && r.url) S.photos[k] = r.url; }
    fims.filter(i => i.dataset.fphoto === id).forEach(i => { if (S.photos[k]) i.src = S.photos[k]; i.removeAttribute('data-fphoto'); });
  }
}
const mpAvatar = p => photoImg(p);
const exactAgeYears = d => { if (!d) return null; const b = new Date(d), n = new Date(); let a = n.getFullYear() - b.getFullYear();
  if (n.getMonth() < b.getMonth() || (n.getMonth() === b.getMonth() && n.getDate() < b.getDate())) a--; return a; };
const mpVal = (p, k) => { const v = p[k];
  if (k === 'languages') return (v || []).map(x => `${x.lang}${x.level ? ' (' + x.level + ')' : ''}`).join('، ');
  if (k === 'courses') return (v || []).map(x => `${x.name}${x.year ? ' — ' + x.year : ''}`).join('، ');
  if (k === 'chronic') return (v || []).join('، ');
  if (k === 'emergency') { const e = v || {}; return e.name ? `${e.name}${e.relation ? ' (' + e.relation + ')' : ''}${e.phone ? ' — ' + e.phone : ''}` : ''; }
  return v == null ? '' : String(v); };
const mpFilled = (p, k) => { const v = p[k]; return Array.isArray(v) ? v.length > 0 : k === 'emergency' ? !!(v && v.phone) : v != null && v !== ''; };
// نوع المدرسة للمؤهلات المدرسية فقط، والجامعة/الكلية للمؤهل فوق المتوسط فأعلى
const mpApplies = (p, k) => k === 'school_type' ? QUAL_SCHOOL.includes(p.qualification)
  : k === 'university' || k === 'faculty' ? QUAL_UNI.includes(p.qualification) || !!p.university : true;
// ── «آخر تحديث» لكل قسم (من سجل التدقيق على الخادم: profile.sec_upd) وتنبيه إن مر عليه أكثر من سنة ──
const MP_STALE_DAYS = 365;
const mpUpd = at => { if (!at) return '';
  const d = String(at).slice(0, 10), old = (Date.now() - new Date(at)) / 864e5 > MP_STALE_DAYS;
  return `<div class="mp-upd${old ? ' old' : ''}">${old ? '⚠️ آخر تحديث' : '🕓 آخر تحديث'} ${dt(d)}${old ? ' · مر عليها أكثر من سنة، راجعها' : ''}</div>`; };
// القيمة المكررة: الواتساب = الموبايل ⇒ علامة بدل تكرار الرقم
const mpRow = (p, k, l) => k === 'whatsapp' && p.whatsapp && p.whatsapp === p.phone ? [l, '<span class="mp-same">✓ نفس رقم الموبايل</span>', 1]
  : [l, mpVal(p, k), 0, /phone|whatsapp|email/.test(k)];
function mpCard(key, p, rows, editable = true, upd = null) {
  const S0 = MP_SECS[key] || {}, fs = (S0.f || []).filter(x => mpApplies(p, x[0])), done = fs.filter(x => mpFilled(p, x[0])).length;
  const pct = fs.length ? Math.round(100 * done / fs.length) : 100;
  return `<section class="card mp-sec" id="mp-${key}"><div class="mp-sh"><span class="mp-ic">${S0.i || ''}</span><h2>${esc(S0.t || '')}</h2>
    ${fs.length && pct < 100 ? `<span class="mp-pct">${hmN(pct)}%</span>` : ''}<span class="sp"></span>
    ${editable && fs.length ? `<button class="btn sm sec mp-edb" data-act="mpEdit" data-sec="${key}">✏️ تعديل</button>` : ''}</div>
    ${pfTiles(rows || fs.map(([k, l]) => mpRow(p, k, l)))}${mpUpd(upd)}</section>`;
}
// ── المؤهلات الأعلى (دبلوم دراسات عليا / ماجستير / دكتوراه) — منفصلة عن المؤهل الأساسي ──
const HQ_DEG = ['دبلوم دراسات عليا', 'ماجستير', 'دكتوراه'], HQ_GRADES = ['امتياز', 'امتياز مع مرتبة الشرف', 'جيد جداً', 'جيد', 'مقبول', 'مرتبة الشرف الأولى', 'مرتبة الشرف الثانية'];
const HQ_IC = { 'دكتوراه': '🎓', 'ماجستير': '📜', 'دبلوم دراسات عليا': '📘' };
function hqCard(p, editable = true, upd = null) {
  const L = p.higher_quals || [];
  return `<section class="card mp-sec hq" id="mp-hq"><div class="mp-sh"><span class="mp-ic">🏅</span><h2>المؤهلات الأعلى</h2><span class="sp"></span>
    ${editable ? '<button class="btn sm sec mp-edb" data-act="hqAdd" title="إضافة مؤهل أعلى">➕ إضافة</button>' : ''}</div>
    ${L.length ? `<div class="hq-list">${L.map(h => { const miss = !h.university;
      return `<div class="hq-it${miss ? ' miss' : ''}"><div class="hq-t"><b>${HQ_IC[h.degree] || ''} ${esc(h.degree)}${h.track ? ` <span class="pill">${esc(h.track)}</span>` : ''}</b>
        ${editable ? `<span class="sp"></span><button class="btn sm sec" data-hq="${h.id}">✏️</button><button class="btn sm sec" data-hqdel="${h.id}">🗑️</button>` : ''}</div>
        ${miss ? '<div class="alert warn" style="margin:6px 0 0">⚠️ نُقل من «المؤهل الأساسي» — أكمل الجامعة والتفاصيل.</div>' : ''}
        <div class="hq-d">${[h.university, h.faculty, h.specialization].filter(Boolean).map(esc).join(' · ')}</div>
        ${h.thesis ? `<div class="hq-d">📖 الرسالة: <b>${esc(h.thesis)}</b></div>` : ''}
        ${h.awarded_on || h.grade ? `<div class="hq-d muted">${h.awarded_on ? '📅 ' + dt(h.awarded_on) : ''}${h.awarded_on && h.grade ? ' · ' : ''}${h.grade ? 'التقدير: ' + esc(h.grade) : ''}</div>` : ''}</div>`; }).join('')}</div>`
      : `<div class="muted" style="font-size:13px">لا توجد مؤهلات أعلى. حاصل على دبلوم دراسات عليا أو ماجستير أو دكتوراه؟ أضفه هنا ولا تغيّر «المؤهل الأساسي».</div>`}${mpUpd(upd)}</section>`;
}
function hqForm(h) {
  h = h || {}; const deg = h.degree || '';
  return `<h3>🏅 ${h.id ? 'تعديل مؤهل أعلى' : 'إضافة مؤهل أعلى'}</h3><form id="hqf">
    <label class="f"><span>الدرجة</span><select class="input" name="degree" required><option value="">— اختر —</option>${HQ_DEG.map(x => `<option${x === deg ? ' selected' : ''}>${x}</option>`).join('')}</select></label>
    <div class="f" data-hq="pg"><span>النوع</span><div class="row" style="gap:14px">${['أكاديمي', 'مهني'].map(x => `<label class="row" style="gap:4px"><input type="radio" name="track" value="${x}"${h.track === x ? ' checked' : ''}> ${x}</label>`).join('')}</div></div>
    <label class="f"><span>الجامعة</span>${uniSelect(h.university || '')}</label>
    <label class="f"><span>الكلية</span><span id="hqFac">${facSelect(h.university || '', h.faculty || '')}</span></label>
    <label class="f"><span>التخصص</span><input class="input" name="specialization" value="${esc(h.specialization || '')}" maxlength="150"></label>
    <label class="f" data-hq="pg"><span>عنوان الرسالة</span><textarea class="input" name="thesis" rows="2" maxlength="500">${esc(h.thesis || '')}</textarea></label>
    <div class="grid2"><label class="f"><span>تاريخ الحصول عليه</span><input class="input" type="date" name="awarded_on" value="${esc(h.awarded_on || '')}" max="${new Date().toISOString().slice(0, 10)}"></label>
      <label class="f"><span>التقدير</span><select class="input" name="grade"><option value="">—</option>${[...new Set([h.grade, ...HQ_GRADES].filter(Boolean))].map(x => `<option${x === h.grade ? ' selected' : ''}>${esc(x)}</option>`).join('')}</select></label></div>
    <div id="ferr"></div><div class="acts"><button class="btn" type="submit">حفظ</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`;
}
function bindHqForm(h, personId) {
  const f = $('#hqf'), deg = f.querySelector('[name=degree]'), uni = f.querySelector('[name=university]');
  const sync = () => f.querySelectorAll('[data-hq=pg]').forEach(x => { x.hidden = !deg.value || deg.value === 'دبلوم دراسات عليا'; });
  deg.onchange = sync; sync();
  uni.onchange = () => { $('#hqFac').innerHTML = facSelect(uni.value, ''); };
  f.onsubmit = async e => { e.preventDefault(); const d = formData(f);
    const r = await call('HQ_SAVE', { ...d, id: h && h.id, personId: personId || undefined });
    if (!r.success) { $('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
    closeModal(); if (personId) S.person = r.profile; else S.me.profile = r.profile; toast('حُفظ المؤهل ✓'); render(); };
}
// ── بيانات الهوية الوظيفية الموحّدة (الرئيسية والملف): الوظيفة · الدرجة · جهة العمل بنفس الترتيب والأيقونات ──
const memberMeta = p => [['💼', 'الوظيفة', p.job_title, ' wide'], ['🎖️', 'الدرجة', p.grade, ''], ['🏢', 'جهة العمل', p.workplace, '']].filter(x => x[2])
  .map(([i, l, v, w]) => `<span class="mm-chip${w}" title="${l}: ${esc(v)}"><i>${i}</i><span><small>${l}</small><b>${esc(v)}</b></span></span>`).join('');
const NAME_PRE = /^(عبد|عبدال|ابو|أبو|أبي|ابي|أم|ام|بو)$/, NAME_SUF = /^(الدين|الله|الإسلام|الاسلام|الحق|العرب|النبي|الرسول|الدولة)$/;
const nameTokens = n => {
  const w = String(n || '').trim().split(/\s+/).filter(Boolean), out = [];
  for (let i = 0; i < w.length; i++) {
    let t = w[i];
    while (NAME_PRE.test(t.split(' ').pop()) && i + 1 < w.length) t += ' ' + w[++i];
    if (out.length && NAME_SUF.test(t) && !NAME_PRE.test(out[out.length - 1].split(' ')[0])) out[out.length - 1] += ' ' + t; else out.push(t);
  }
  return out;
};
const nameParts = n => { const w = nameTokens(n); return { first: w.slice(0, 3).join(' '), rest: w.slice(3).join(' ') }; };
// مدة بالسنين والشهور بين تاريخين (YYYY-MM-DD) — أرقام لاتينية
const ymSpan = (from, to) => { const a = String(from).slice(0, 10).split('-').map(Number), b = String(to).slice(0, 10).split('-').map(Number);
  if (a.length < 3 || b.length < 3 || a.some(isNaN) || b.some(isNaN)) return null;
  let y = b[0] - a[0], m = b[1] - a[1]; if (b[2] < a[2]) m--; if (m < 0) { y--; m += 12; } return y < 0 ? null : { y, m }; };
const ymTxt = o => { if (!o) return ''; const y = o.y, m = o.m;
  const ys = y === 2 ? 'سنتين' : y ? y + (y >= 3 && y <= 10 ? ' سنوات' : ' سنة') : '', ms = m === 2 ? 'شهرين' : m ? m + (m >= 3 && m <= 10 ? ' شهور' : ' شهر') : '';
  return [ys, ms].filter(Boolean).join(' و') || 'أقل من شهر'; };
// عداد الخدمة والمعاش: [القيمة، الوصف]
function mpService(p) {
  const today = todayEg(), r = legalRetireInfo(p), out = [], rd = r && r.date;
  if (p.hire_date && p.hire_date <= today) { const s = ymSpan(p.hire_date, rd && rd < today ? rd : today); if (s) out.push(['🕰️', ymTxt(s), 'مدة الخدمة']); }
  if (rd) out.push(rd > today ? ['⏳', ymTxt(ymSpan(today, rd)), `حتى المعاش (${rd.slice(0, 4)})`] : ['🌅', 'بلغ سن المعاش', fmtDate(rd)]);
  return out;
}
const MP_NAV = [['personal', '👤', 'شخصي'], ['contact', '📞', 'تواصل'], ['job', '💼', 'وظيفي'], ['edu', '🎓', 'مؤهلات'], ['hq', '🏅', 'أعلى'],
  ['health', '🩺', 'صحة'], ['fam', '👨‍👩‍👧', 'أسرتي'], ['docs', '📎', 'مستنداتي'], ['career', '🕓', 'مسيرتي']];
function myProfileView(pr) {
  const p = pr.person, c = pr.pcomp || { pct: 0, missing: [] }, bd = p.birth_date || birthFromNid(p.national_id), U = pr.sec_upd || {};
  const st = p.member_state || '', pct = Math.max(0, Math.min(100, c.pct || 0)), svc = mpService(p), upd = updActive();
  const secOf = f => Object.keys(MP_SECS).find(k => MP_SECS[k].f.some(x => x[0] === f)) || '';
  const nav = MP_NAV.filter(([k]) => !(upd && ['docs', 'career'].includes(k)));
  return `<div class="mp">
  <div class="mp-hero mp2">
    <div class="mp2-top">
      <button class="mp-av" data-act="mpPhoto" title="الصورة الشخصية">${mpAvatar(p)}<i class="mp-cam">📷</i>${p.photo_status === 'معلّقة' ? '<i class="mp-phst">⏳</i>' : ''}</button>
      <div class="mp-who">${(() => { const n = nameTokens(p.full_name).join(' '); return `<h1 class="mp-nmf${n.length > 28 ? ' long' : ''}"><span>${esc(n)}</span></h1>`; })()}
        <div class="mp-tags"><span class="mp-id">رقم ${esc(p.job_id || '—')}</span>${st ? `<span class="pill ${st === 'نشط' ? 'ok' : 'warn'}">${esc(st)}</span>` : ''}${p.union_org ? `<span class="pill">${esc(p.union_org)}</span>` : ''}${pct === 100 ? '<span class="pill ok mp-full">✓ ملف مكتمل</span>' : ''}</div></div>
    </div>
    <div class="mm-meta">${memberMeta(p)}</div>
    ${svc.length && !upd ? `<div class="mp2-svc">${svc.map(([i, v, l]) => `<div><i>${i}</i><span><b>${esc(v)}</b><small>${esc(l)}</small></span></div>`).join('')}</div>` : ''}
    ${pct < 100 ? `<div class="mp2-prog" title="اكتمال الملف"><div><span>اكتمال الملف</span><b>${hmN(pct)}%</b></div><i><s style="width:${pct}%"></s></i></div>` : ''}
    ${upd ? '' : `<div class="mp2-acts"><a class="mp2-btn" href="#/card"><i>💳</i>الكارنيه الرقمي</a><button class="mp2-btn" data-act="mpPdf"><i>📄</i>تحميل PDF</button><button class="mp2-btn" data-act="mpShare"><i>📤</i>مشاركة</button></div>`}
  </div>
  <nav class="mp-nav" aria-label="أقسام الملف">${nav.map(([k, i, t]) => `<button type="button" data-mpgo="mp-${k}"><i>${i}</i>${t}</button>`).join('')}</nav>
  ${c.missing && c.missing.length ? `<div class="card mp-miss"><b>أكمل ملفك:</b> ${c.missing.map(m => secOf(m.field) ? `<button class="chip" data-act="mpEdit" data-sec="${secOf(m.field)}">+ ${esc(m.label)}</button>` : `<span class="chip">${esc(m.label)}</span>`).join('')}</div>` : ''}
  <div class="mp-grid">
  ${mpCard('personal', p, [['الرقم القومي', p.national_id, 0, 1], ['تاريخ الميلاد', bd ? dt(bd) : '', 1], ['السن', toEnDigits(exactAgeAr(bd)), 0],
    ['النوع', p.gender], ['محافظة الميلاد', p.birth_gov], ['الحالة الاجتماعية', p.marital_status]], true, U.personal)}
  ${mpCard('contact', p, null, true, U.contact)}
  ${profileBody(pr, false, 'job').replace('<div class="card pf-inst">', '<div class="card pf-inst mp-sec" id="mp-job">')}
  ${mpCard('edu', p, null, true, U.edu)}
  ${hqCard(p, true, U.hq)}
  ${mpCard('health', p, null, true, U.health)}
  </div>
  <div class="mp-note muted">🔒 بياناتك الصحية لا يراها إلا المسؤول المختص. الاسم والرقم القومي وتاريخ الميلاد تُستنتج من الرقم القومي ولا تُعدَّل إلا بطلب.</div>
  ${familyView(pr, false, true)}
  ${upd ? `<div class="card upd-bn upd-end"><b>هل راجعت كل بياناتك وبيانات أسرتك؟</b><p class="muted" style="margin:6px 0 10px">كل تعديل تحفظه يُسجَّل فوراً. اضغط للتأكيد وإنهاء التحديث.</p><button class="btn" data-act="updOk">✅ بياناتي صحيحة ومحدّثة</button></div>` : `<div class="mp-sec" id="mp-docs">${docsBox('person', p.id, '📎 مستنداتي <small class="muted" style="font-weight:400">(صورة البطاقة، المؤهلات والشهادات، القرارات…)</small>')}</div>
  ${profileBody(pr, false, 'board')}<div class="mp-sec" id="mp-career">${profileBody(pr, false, 'career')}</div>
  <a class="card mp-hist-link" href="#/history"><span>🕓</span><div><b>سجلي مع النقابة</b><small>كل ما قدمته لك النقابة ومعاملاتك معها على خط زمني واحد</small></div><i>‹</i></a>`}
  </div>`;
}
// ── ملفي كمستند A4 (طباعة / حفظ PDF) — بلا البيانات الصحية ──
function myProfileDocHTML(pr) {
  const p = pr.person, bd = p.birth_date || birthFromNid(p.national_id), r = legalRetireInfo(p), v = x => x ? esc(x) : '—';
  const sec = (t, rows) => `<div class="ed-sec">${t}</div>` + edGrid(rows);
  const hq = (p.higher_quals || []).map(h => [12, h.degree, esc([h.university, h.faculty, h.specialization, h.awarded_on ? fmtDate(h.awarded_on) : '', h.grade].filter(Boolean).join(' · '))]);
  const fam = (pr.family || []);
  return erpDoc({ kind: 'بيان بيانات عضو', code: 'PRF', refLbl: 'الرقم الوظيفي', refNo: p.job_id || '—',
    title: 'بيان بيانات العضو', sub: 'صورة من ملف العضو المسجّل لدى اللجنة النقابية',
    status: p.member_state || '', statusCls: p.member_state === 'نشط' ? 'ok' : 'warn',
    body: sec('البيانات الشخصية', [[6, 'الاسم', `<b>${v(p.full_name)}</b>`], [3, 'الرقم القومي', `<span class="dt">${v(p.national_id)}</span>`], [3, 'تاريخ الميلاد', `<span class="dt">${bd ? fmtDate(bd) : '—'}</span>`],
        [3, 'النوع', v(p.gender)], [3, 'الحالة الاجتماعية', v(p.marital_status)], [3, 'محافظة الميلاد', v(p.birth_gov)], [3, 'السن', v(toEnDigits(exactAgeAr(bd)))]])
      + sec('التواصل والعنوان', [[4, 'الموبايل', `<span class="dt">${v(p.phone)}</span>`], [4, 'موبايل إضافي', `<span class="dt">${v(p.phone2)}</span>`], [4, 'البريد الإلكتروني', `<span class="dt">${v(p.email)}</span>`],
        [12, 'العنوان', v([p.address, p.district, p.gov].filter(Boolean).join(' — '))]])
      + sec('البيانات الوظيفية والنقابية', [[6, 'المسمى الوظيفي', v(p.job_title)], [6, 'جهة العمل', v(p.workplace)], [4, 'الدرجة الوظيفية', v(p.grade)], [4, 'التنظيم النقابي', v(p.union_org)],
        [4, 'الرقم التأميني', `<span class="dt">${v(p.insurance_no)}</span>`], [4, 'تاريخ التعيين', `<span class="dt">${p.hire_date ? fmtDate(p.hire_date) : '—'}</span>`],
        [4, 'تاريخ المعاش القانوني', `<span class="dt">${r ? fmtDate(r.date) : '—'}</span>`], [4, 'مدة الخدمة', v(p.hire_date ? ymTxt(ymSpan(p.hire_date, todayEg())) : '')]])
      + sec('المؤهلات', [[6, 'المؤهل', v(p.qualification)], [6, 'التخصص', v(p.specialization)], [6, 'الجامعة / المعهد', v(p.university)], [3, 'الكلية', v(p.faculty)], [3, 'سنة التخرج', v(p.grad_year && String(p.grad_year))],
        ...hq, [12, 'اللغات', v(mpVal(p, 'languages'))], [12, 'الدورات التدريبية', v(mpVal(p, 'courses'))]])
      + (fam.length ? `<div class="ed-sec">الأسرة (${fam.length})</div><table class="ed-tbl"><thead><tr><th class="c" style="width:32px">م</th><th>الاسم</th><th>الصلة</th><th class="c">تاريخ الميلاد</th></tr></thead><tbody>${fam.map((f, i) =>
        `<tr><td class="c">${i + 1}</td><td>${v(f.full_name)}</td><td>${v(f.relation)}</td><td class="c"><span class="dt">${f.birth_date ? fmtDate(f.birth_date) : '—'}</span></td></tr>`).join('')}</tbody></table>` : '') });
}
// نص مختصر للمشاركة (بلا رقم قومي ولا موبايل)
const myProfileShareText = p => [`${p.full_name}`, `رقم العضوية: ${p.job_id || '—'}`, p.job_title && `الوظيفة: ${p.job_title}`, p.grade && `الدرجة: ${p.grade}`,
  p.workplace && `جهة العمل: ${p.workplace}`, p.union_org && `التنظيم: ${p.union_org}`, `الحالة: ${p.member_state || '—'}`].filter(Boolean).join('\n');
const yearOpts = () => { const y = new Date().getFullYear(), a = []; for (let i = y; i >= 1960; i--) a.push(String(i)); return a; };
function mpField([k, l, t, list], p) {
  const v = p[k], sel = (opts, val, name = k) => `<select class="input" name="${name}"><option value="">— اختر —</option>${opts.map(o => `<option${o === val ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select>`;
  if (k === 'qualification') return `<label class="f"><span>${l} (الأساسي)</span>${sel(listOpts(list).filter(o => !HQ_DEG.includes(o)), v || '')}<small class="muted">حاصل على دبلوم دراسات عليا أو ماجستير أو دكتوراه؟ اترك المؤهل الأساسي كما هو وأضفه من «➕ إضافة مؤهلات أعلى».</small></label>`;
  if (t === 'sel') return `<label class="f"><span>${l}</span>${sel(listOpts(list), v || '')}</label>`;
  if (t === 'year') return `<label class="f"><span>${l}</span>${sel(yearOpts(), v ? String(v) : '')}</label>`;
  if (t === 'stype') { const o = listOpts('school_type'); if (v && !o.includes(v)) o.push(v); return `<label class="f" data-q="school"><span>${l}</span>${sel(o, v || '')}</label>`; }
  if (t === 'uni') return `<label class="f" data-q="uni"><span>${l}</span>${uniSelect(v)}</label>`;
  if (t === 'fac') return `<label class="f" data-q="uni"><span>${l}</span><span id="mpFac">${facSelect(p.university, v)}</span></label>`;
  if (t === 'dist') return `<label class="f"><span>${l}</span><span id="mpDist">${mpDistInput(p.gov, v)}</span></label>`;
  if (t === 'multi') return `<div class="f"><span>${l}</span><div class="mp-chk">${listOpts(list).map(o => `<label><input type="checkbox" name="${k}" value="${esc(o)}"${(v || []).includes(o) ? ' checked' : ''}> ${esc(o)}</label>`).join('')}</div></div>`;
  if (t === 'langs') return `<div class="f"><span>${l}</span><div class="mp-rows" data-rows="languages">${(v && v.length ? v : [{}]).map(x => mpLangRow(x)).join('')}</div><button type="button" class="btn sm sec" data-add="languages">+ لغة</button></div>`;
  if (t === 'courses') return `<div class="f"><span>${l}</span><div class="mp-rows" data-rows="courses">${(v && v.length ? v : [{}]).map(x => mpCourseRow(x)).join('')}</div><button type="button" class="btn sm sec" data-add="courses">+ دورة</button></div>`;
  if (t === 'emerg') { const e = v || {}; return `<div class="f"><span>${l}</span><div class="grid2">
      <label class="f"><span>الاسم</span><input class="input" name="em_name" value="${esc(e.name)}"></label>
      <label class="f"><span>صلة القرابة</span>${sel(listOpts('emergency_relation'), e.relation || '', 'em_relation')}</label></div>
      <label class="f"><span>موبايله</span><input class="input" name="em_phone" inputmode="tel" dir="ltr" value="${esc(e.phone)}" placeholder="01xxxxxxxxx"></label></div>`; }
  return `<label class="f"><span>${l}</span><input class="input" name="${k}" ${t === 'tel' ? 'inputmode="tel" dir="ltr" placeholder="01xxxxxxxxx"' : t === 'email' ? 'type="email" dir="ltr"' : ''} value="${esc(v)}"></label>`;
}
// الجامعات مجمّعة حسب النوع، والكليات حسب الجامعة المختارة
const uniSelect = (v, name = 'university') => { const L = S.lists.university || [], g = [...new Set(L.map(x => x.parent))];
  const known = L.some(x => x.value === v);
  return `<select class="input" name="${name}"><option value="">— اختر الجامعة / المعهد —</option>${v && !known ? `<option selected>${esc(v)}</option>` : ''}${g.map(c => `<optgroup label="${esc(c)}">${L.filter(x => x.parent === c).map(x => `<option${x.value === v ? ' selected' : ''}>${esc(x.value)}</option>`).join('')}</optgroup>`).join('')}</select>`; };
const facSelect = (uni, v, name = 'faculty') => { const o = (S.lists.faculty || []).filter(x => x.parent === uni).map(x => x.value);
  if (v && !o.includes(v)) o.unshift(v);
  return `<select class="input" name="${name}"${uni ? '' : ' disabled'}><option value="">${uni ? '— اختر الكلية / القسم —' : 'اختر الجامعة أولاً'}</option>${o.map(x => `<option${x === v ? ' selected' : ''}>${esc(x)}</option>`).join('')}</select>`; };
// المؤهل ⇒ ما يظهر: جامعة/كلية للمؤهل فوق المتوسط فأعلى، ونوع المدرسة للمؤهلات المدرسية
const QUAL_UNI = ['مؤهل فوق متوسط', 'عالي (بكالوريوس/ليسانس)', 'دبلوم دراسات عليا', 'ماجستير', 'دكتوراه'];
const QUAL_SCHOOL = ['إعدادية', 'مؤهل متوسط', 'دبلوم متوسط'];
const mpDistInput = (gov, v) => { const o = (S.lists.district || []).filter(x => x.parent === gov).map(x => x.value);
  return o.length ? `<select class="input" name="district"><option value="">— اختر —</option>${o.map(x => `<option${x === v ? ' selected' : ''}>${esc(x)}</option>`).join('')}</select>`
    : `<input class="input" name="district" value="${esc(v)}" placeholder="${gov ? 'اكتب المركز / المدينة' : 'اختر المحافظة أولاً'}"${gov ? '' : ' disabled'}>`; };
const mpLangRow = x => `<div class="mp-row"><select class="input" data-f="lang"><option value="">— اللغة —</option>${listOpts('language').map(o => `<option${o === x.lang ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select>
  <select class="input" data-f="level"><option value="">— المستوى —</option>${listOpts('language_level').map(o => `<option${o === x.level ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select><button type="button" class="btn sm bad" data-rm>✕</button></div>`;
const mpCourseRow = x => `<div class="mp-row"><input class="input" data-f="name" placeholder="اسم الدورة" value="${esc(x.name)}">
  <select class="input" data-f="year"><option value="">— السنة —</option>${yearOpts().map(o => `<option${o === String(x.year || '') ? ' selected' : ''}>${o}</option>`).join('')}</select><button type="button" class="btn sm bad" data-rm>✕</button></div>`;
function mpForm(key, p) {
  const S0 = MP_SECS[key];
  return `<h3>${S0.i} ${esc(S0.t)}</h3><form id="mpf">${S0.f.map(f => mpField(f, p)).join('')}<div id="ferr"></div>
    <div class="acts"><button class="btn" type="submit">حفظ</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`;
}
function bindMpForm(key, p, personId) {
  const f = $('#mpf'); $('#modal [data-close]').onclick = closeModal;
  const gov = f.querySelector('[name=gov]'); if (gov) gov.onchange = () => { $('#mpDist').innerHTML = mpDistInput(gov.value, ''); };
  const uni = f.querySelector('[name=university]'); if (uni) uni.onchange = () => { $('#mpFac').innerHTML = facSelect(uni.value, ''); };
  const q = f.querySelector('[name=qualification]');
  const qsync = () => { if (!q) return; const v = q.value;
    f.querySelectorAll('[data-q=uni]').forEach(x => { x.hidden = !(QUAL_UNI.includes(v) || (!v && uni && uni.value)); });
    f.querySelectorAll('[data-q=school]').forEach(x => { x.hidden = !QUAL_SCHOOL.includes(v); }); };
  if (q) { q.onchange = qsync; qsync(); }
  f.addEventListener('click', e => {
    if (e.target.dataset.rm != null) { const rows = e.target.closest('.mp-rows'); e.target.closest('.mp-row').remove(); if (!rows.children.length) rows.insertAdjacentHTML('beforeend', rows.dataset.rows === 'languages' ? mpLangRow({}) : mpCourseRow({})); }
    const a = e.target.dataset.add; if (a) f.querySelector(`[data-rows=${a}]`).insertAdjacentHTML('beforeend', a === 'languages' ? mpLangRow({}) : mpCourseRow({}));
  });
  f.onsubmit = async e => {
    e.preventDefault(); const err = m => { $('#ferr').innerHTML = `<div class="alert bad">${esc(m)}</div>`; };
    const fields = {};
    for (const [k, , t] of MP_SECS[key].f) {
      if (t === 'multi') { let v = [...f.querySelectorAll(`[name=${k}]:checked`)].map(x => x.value); if (v.includes('لا يوجد') && v.length > 1) v = v.filter(x => x !== 'لا يوجد'); fields[k] = v; }
      else if (t === 'langs' || t === 'courses') {
        const rows = [...f.querySelectorAll(`[data-rows=${k}] .mp-row`)].map(r => Object.fromEntries([...r.querySelectorAll('[data-f]')].map(x => [x.dataset.f, x.value.trim()])))
          .filter(r => t === 'langs' ? r.lang : r.name);
        if (t === 'langs' && rows.some(r => !r.level)) return err('اختر مستوى كل لغة.');
        fields[k] = rows;
      } else if (t === 'emerg') {
        const n = f.em_name.value.trim(), r = f.em_relation.value, ph = toEnDigits(f.em_phone.value.trim());
        if ((n || ph) && !(n && r && /^01\d{9}$/.test(ph))) return err('جهة الطوارئ: الاسم وصلة القرابة وموبايل صحيح (11 رقماً).');
        fields.emergency = n ? { name: n, relation: r, phone: ph } : {};
      } else {
        const el = f.querySelector(`[name=${k}]`); if (!el) continue; let v = el.closest('[data-q]')?.hidden ? '' : el.value.trim();
        if (t === 'tel') { v = toEnDigits(v); if (v && !/^01\d{9}$/.test(v)) return err(`${MP_SECS[key].f.find(x => x[0] === k)[1]}: 11 رقماً ويبدأ بـ 01`); }
        fields[k] = v;
      }
    }
    const r = await busy(f.querySelector('[type=submit]'), () => call('UPDATE_MY_PROFILE', personId ? { fields, personId } : { fields }));
    if (!r.success) return err(r.message);
    closeModal(); toast(updActive() ? '✓ تم حفظ التعديل في ملفك. أكمل المراجعة ثم اضغط «بياناتي صحيحة» في آخر الصفحة.' : 'اتحفظ ✓');
    if (personId) { if (r.profile) S.person = r.profile; S.memAll = null; S.former = null; S.gaData = null; render(); return; }
    const me = await call('GET_ME'); if (me.success) S.me = me; render();
  };
}

// ───────── ملفي ─────────
const kv = (k, v) => `<div class="kv"><span>${esc(k)}</span><span>${v == null || v === '' ? '<span class="muted">—</span>' : esc(v)}</span></div>`;
// متابعة طلبات تعديل البيانات الوظيفية (للعضو): كل الطلبات بحالتها وتاريخها وسبب الرفض
const CR_ST = { 'معلّق': ['warn', '⏳ قيد المراجعة'], 'معتمد': ['ok', '✓ اتقبل واتعدّل'], 'مرفوض': ['bad', '✕ اترفض'] };
function crTrack(reqs) {
  const L = (reqs || []).filter(r => (r.entity || 'person') !== 'family').slice(0, S.crAll ? 50 : 4), all = (reqs || []).filter(r => (r.entity || 'person') !== 'family').length;
  if (!L.length) return '';
  const pend = L.some(r => r.status === 'معلّق');
  return `<div class="cr-trk"><div class="cr-trk-h"><b>📨 طلبات التعديل</b><span class="sp"></span>${pend ? '<button class="btn sm sec" data-act="myCrPrint">🖨️ طباعة الطلب</button>' : ''}</div>
    ${L.map(r => { const [cls, lbl] = CR_ST[r.status] || ['', r.status]; return `<div class="cr-it ${cls}"><div class="cr-it-t"><b>${esc(FIELD_LBL[r.field] || r.field)}</b><span class="pill ${cls}">${lbl}</span></div>
      <div class="cr-it-v">${r.old_value ? `<s>${esc(r.old_value)}</s> ← ` : ''}<b>${esc(r.new_value || '')}</b></div>
      <div class="cr-it-m">📅 قُدّم ${dt(String(r.created_at).slice(0, 10))}${r.decided_at ? ` · ${r.status === 'مرفوض' ? 'اترفض' : 'اتقرر'} ${dt(String(r.decided_at).slice(0, 10))}` : ''}</div>
      ${r.decision_note ? `<div class="cr-it-n">💬 ${esc(r.decision_note)}</div>` : ''}</div>`; }).join('')}
    ${all > 4 ? `<button class="btn sm sec" data-act="crAll" style="width:100%">${S.crAll ? 'عرض أقل' : `كل الطلبات (${all})`}</button>` : ''}</div>`;
}
function profileBody(pr, admin, part) {
  const p = pr.person, c = pr.completeness, em = p.emergency || {};
  const reqPending = (pr.requests || []).filter(r => r.status === 'معلّق');
  const P = {}; P.head = `
  <div class="card"><h2>${esc(p.full_name)}<span class="sp"></span>
      <span class="pill ${pr.eligibleToday ? 'ok' : 'warn'}">${pr.eligibleToday ? 'مستحق الدعم' : 'غير مستحق الدعم'}</span></h2>
    <div class="muted">الرقم الوظيفي ${esc(p.job_id || '—')}</div>
    <div class="prog"><div style="width:${c.percent}%"></div></div>
    <div class="row"><b>الملف مكتمل ${c.percent}%</b></div>
    ${c.missing.length ? `<div class="chips" style="margin-top:6px">${c.missing.map(m => `<span class="chip">${esc(m)}</span>`).join('')}</div>` : ''}
  </div>`; P.job = `
  <div class="card pf-inst">
    <div class="pf-inst-hd">
      <h2>البيانات الوظيفية والنقابية</h2>
      <div class="pf-inst-acts">
        ${admin && can('profile.edit') ? '<button class="btn sm gold" data-act="editAdmin">تعديل البيانات</button>' : ''}
        ${admin ? (can('profile.movement') ? '<button class="btn sm sec" data-act="movement">+ حركة</button><button class="btn sm sec" data-act="stateEdit">تغيير الحالة</button>' : '')
                : '<button class="btn sm sec" data-act="request">طلب تعديل</button>'}
        ${admin && can('profile.edit') ? '<button class="btn sm bad" data-act="personDel" title="حذف العضو">حذف</button>' : ''}
      </div>
    </div>
    ${pfTiles([
      ['التنظيم النقابي', p.union_org ? `<span class="pill ${p.union_org === 'النقابة العامة' ? 'ok' : 'warn'}">${esc(p.union_org)}</span>` : '', 1],
      ['الحالة', p.member_state ? `<span class="pill ${p.member_state === 'نشط' ? 'ok' : 'warn'}">${esc(p.member_state)}</span>` : '', 1],
      ['المسمى الوظيفي', p.job_title],
      ['جهة العمل', p.workplace],
      ['الدرجة الوظيفية', p.grade],
      ...(admin ? [['الرقم القومي', p.national_id, 0, 1]] : []),
      ['الرقم التأميني', p.insurance_no, 0, 1],
      ['تاريخ التعيين', p.hire_date ? dt(p.hire_date) : '', 1],
      ...(() => { const r = updActive() ? null : legalRetireInfo(p); return r ? [['تاريخ المعاش القانوني', `${dt(r.date)}${r.age ? ` <small class="muted">(سن ${r.age} — قانون 148)</small>` : ''}`, 1]] : []; })(),
      ...(p.monthly_dues != null && !updActive() ? [['الاستقطاع الشهري', p.monthly_dues]] : [])
    ])}
    ${admin ? (reqPending.length ? `<div class="alert warn" style="margin-top:10px">طلبات تعديل تحت المراجعة: ${reqPending.map(r => esc(FIELD_LBL[r.field] || r.field) + ' ← ' + esc(r.new_value)).join(' · ')}</div>` : '')
      : crTrack(pr.requests)}
    ${admin ? '' : mpUpd((pr.sec_upd || {}).job)}
  </div>`; P.personal = `
  <div class="card pf-inst">
    <div class="pf-inst-hd">
      <h2>${admin ? "البيانات الشخصية والتواصل" : "بياناتي الشخصية"}</h2>
      <div class="pf-inst-acts">${(!admin || can('profile.edit')) ? '<button class="btn sm sec" data-act="editSelf">تعديل</button>' : ''}</div>
    </div>
    ${pfTiles([
      ['الموبايل', p.phone, 0, 1],
      ['موبايل إضافي', p.phone2, 0, 1],
      ['البريد الإلكتروني', p.email, 0, 1],
      ['العنوان', p.address],
      ['المؤهل الدراسي', p.qualification],
      ['التخصص', p.specialization],
      ['الحالة الاجتماعية', p.marital_status],
      ['النوع', p.gender],
      ['تاريخ الميلاد', (p.birth_date || birthFromNid(p.national_id)) ? dt(p.birth_date || birthFromNid(p.national_id)) : '', 1],
      ['السن الحالي', exactAgeAr(p.birth_date || birthFromNid(p.national_id)), 0],
      ['فصيلة الدم', p.blood_type],
      ...(em.name ? [['جهة اتصال للطوارئ', `${em.name}${em.relation ? ' (' + em.relation + ')' : ''}${em.phone ? ' — ' + em.phone : ''}`]] : [])
    ])}
  </div>`; P.board = `
  ${(pr.board || []).length ? `<div class="card"><h2>🏛️ ${admin ? 'عضوية المجلس' : 'عضويتي في المجلس'}</h2>
    <div class="tl">${pr.board.map(b => `<div class="it"><b>${esc(b.role)}</b>
      <div class="muted">${esc(b.term)} · من ${dt(b.from_date)}${b.to_date ? ' إلى ' + dt(b.to_date) : ' — حتى الآن'} · ${esc(b.join_method)}</div></div>`).join('')}</div></div>` : ''}`;
  P.career = `<div class="card"><h2>🕓 ${admin ? 'المسيرة الوظيفية' : 'مسيرتي'}</h2>${movementsHTML(pr, admin)}</div>`;
  return part ? P[part] : P.head + P.job + P.personal + P.board + P.career;
}
// بطاقات بيانات احترافية: [أيقونة، العنوان، القيمة، html؟، أرقام LTR؟، عرض كامل؟]
function pfTiles(items) {
  // القيمة الطويلة (أكثر من ~18 حرفاً) تأخذ عرض السطر كله في تخطيط الموبايل (العنوان فوق القيمة بعمودين)
  const wide = v => { const t = String(v || '').replace(/<[^>]+>/g, ''); return t.length > 18 || t.includes('@'); };
  return `<table class="pf-tbl"><tbody>${items.map(([l, v, html, ltr]) => `<tr${wide(v) ? ' class="w"' : ''}>
    <th>${esc(l)}</th>
    <td${ltr ? ' class="pf-ltr"' : ''}>${v ? (html ? v : esc(v)) : '<span class="pf-na">—</span>'}</td>
  </tr>`).join('')}</tbody></table>`;
}
const MV_ICON = { member_state: '🔖', union_org: '🏛️', workplace: '📍', job_title: '💼', grade: '🎖️' };
function movementsHTML(pr, admin = false) {
  const all = pr.movements || [];
  if (!all.length) return '<div class="empty">لا توجد حركات مسجّلة</div>';
  const hire = (pr.person || {}).hire_date, PH = '2000-01-01';
  const realDate = x => x.effective_date && x.effective_date !== PH ? x.effective_date : null;
  const ORDER = ['job_title', 'grade', 'workplace', 'union_org', 'member_state'];
  const fields = [...new Set(all.map(x => x.field))].sort((a, b) => (ORDER.indexOf(a) + 1 || 99) - (ORDER.indexOf(b) + 1 || 99));
  const days = d => d ? Math.max(0, Math.round((Date.now() - new Date(d)) / 864e5)) : null;
  return `<div class="cr2">${fields.map(f => {
    // ترتيب زمني تصاعدي ثم دمج القيم المتكررة المتتالية (بيانات الاستيراد كثيراً ما تكرر نفس القيمة)
    const seq = all.filter(x => x.field === f).sort((a, b) => String(a.effective_date).localeCompare(String(b.effective_date)) || String(a.created_at).localeCompare(String(b.created_at)));
    const steps = []; seq.forEach(x => { const last = steps[steps.length - 1];
      if (last && String(last.to_value).trim() === String(x.to_value).trim()) { if (!realDate(last) && realDate(x)) Object.assign(last, { effective_date: x.effective_date }); last.ids.push(x.id); return; }
      steps.push({ ...x, ids: [x.id] }); });
    const cur = steps[steps.length - 1], since = realDate(cur) || (steps.length === 1 ? hire : null), d = days(since);
    const prev = steps.slice(0, -1).reverse();
    const kind = x => /افتتاحي|استيراد/.test(x.kind || '') ? '' : x.kind;
    const del = x => admin && can('users.manage') ? x.ids.filter(Boolean).map(id => `<button type="button" class="cr2-del" data-mvdel="${esc(id)}" title="حذف هذه الحركة (المدير)">🗑️</button>`).join('') : '';
    return `<div class="cr2-f"><div class="cr2-hd"><span class="cr2-i">${MV_ICON[f] || '•'}</span><small>${esc(FIELD_LBL[f] || f)}</small>${kind(cur) ? `<span class="pill">${esc(kind(cur))}</span>` : ''}${del(cur)}</div>
      <div class="cr2-v">${esc(cur.to_value || '—')}</div>
      <div class="cr2-m">${since ? `<span>📅 منذ ${dt(since)}</span>` : ''}${d != null ? `<span>⏳ ${durTxt(d).replace('مدة ', '')}</span>` : ''}${cur.decision_ref ? `<span>📄 قرار ${esc(cur.decision_ref)}</span>` : ''}</div>
      ${prev.length ? `<details class="cr2-prev"><summary>السابق (${numAr(prev.length)})</summary>${prev.map(x => `<div class="cr2-p"><b>${esc(x.to_value || '—')}</b><small>${realDate(x) ? dt(x.effective_date) : 'قبل ذلك'}${kind(x) ? ' · ' + esc(kind(x)) : ''}${x.decision_ref ? ' · قرار ' + esc(x.decision_ref) : ''}</small>${del(x)}</div>`).join('')}</details>` : ''}</div>`;
  }).join('')}</div>`;
}
const durTxt = d => { const y = Math.floor(d / 365), mo = Math.floor((d % 365) / 30);
  return 'مدة ' + ([y ? y + ' سنة' : '', mo ? mo + ' شهر' : ''].filter(Boolean).join(' و') || d + ' يوم'); };

function selfForm(p) {
  const em = p.emergency || {};
  return `<h3>تعديل بياناتي الشخصية</h3><form id="sf">
    <div class="grid2">
      <label class="f"><span>الموبايل (واتساب)</span><input class="input" name="phone" inputmode="tel" value="${esc(p.phone)}" placeholder="01xxxxxxxxx"></label>
      <label class="f"><span>موبايل 2</span><input class="input" name="phone2" inputmode="tel" value="${esc(p.phone2)}"></label></div>
    <label class="f"><span>البريد الإلكتروني</span><input class="input" name="email" type="email" value="${esc(p.email)}"></label>
    <label class="f"><span>العنوان</span><input class="input" name="address" value="${esc(p.address)}"></label>
    <div class="grid2">
      <label class="f"><span>المؤهل</span><select class="input" name="qualification">${options(listOpts('qualification'), p.qualification)}</select></label>
      <label class="f"><span>الحالة الاجتماعية</span><select class="input" name="marital_status">${options(MARITAL, p.marital_status)}</select></label></div>
    <label class="f"><span>التخصص / طبيعة العمل</span><input class="input" name="specialization" value="${esc(p.specialization)}"></label>
    <div class="grid2">
      <label class="f"><span>فصيلة الدم</span><select class="input" name="blood_type">${options(['A+','A-','B+','B-','AB+','AB-','O+','O-'], p.blood_type)}</select></label>
      <label class="f"><span>احتياجات خاصة / أمراض مزمنة</span><input class="input" name="special_needs" value="${esc(p.special_needs)}" placeholder="اختياري — يفيد في الرحلات"></label></div>
    <b>للطوارئ</b>
    <div class="grid2">
      <label class="f"><span>الاسم</span><input class="input" name="em_name" value="${esc(em.name)}"></label>
      <label class="f"><span>صلته</span><input class="input" name="em_relation" value="${esc(em.relation)}"></label></div>
    <label class="f"><span>موبايله</span><input class="input" name="em_phone" inputmode="tel" value="${esc(em.phone)}"></label>
    <div id="ferr"></div>
    <div class="acts"><button class="btn" type="submit">حفظ</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`;
}
function bindSelfForm(personId) {
  $('#modal [data-close]').onclick = closeModal;
  $('#sf').onsubmit = async e => {
    e.preventDefault();
    const d = formData(e.target);
    const fields = { phone: d.phone, phone2: d.phone2, email: d.email, address: d.address, qualification: d.qualification,
      marital_status: d.marital_status, specialization: d.specialization, blood_type: d.blood_type, special_needs: d.special_needs,
      emergency: d.em_name || d.em_phone ? { name: d.em_name, relation: d.em_relation, phone: d.em_phone } : null };
    for (const k of ['phone', 'phone2']) if (fields[k] && !/^01\d{9}$/.test(fields[k])) {
      $('#ferr').innerHTML = `<div class="alert bad">${FIELD_LBL[k]} لازم 11 رقم ويبدأ بـ 01</div>`; return; }
    if (fields.emergency === null) delete fields.emergency;
    const r = await busy(e.target.querySelector('[type=submit]'), () => personId
      ? call('SAVE_PERSON', { id: personId, fields }) : call('UPDATE_MY_PROFILE', { fields }));
    if (!r.success) { $('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
    closeModal(); toast('اتحفظ ✓');
    if (personId) { S.person = r.profile; } else { S.me.profile = r.profile; }
    render();
  };
}

function requestForm(p) {
  const fields = ['workplace', 'job_title', 'grade', 'union_org', 'member_state', 'full_name', 'national_id', 'insurance_no', 'hire_date'];
  return `<h3>طلب تعديل بيان</h3><form id="rf">
    <label class="f"><span>البيان</span><select class="input" name="field" required>${fields.map(f => `<option value="${f}">${FIELD_LBL[f]}</option>`).join('')}</select></label>
    <label class="f"><span>القيمة الجديدة</span><input class="input" name="newValue" required></label>
    <label class="f"><span>السبب / المستند</span><input class="input" name="reason" placeholder="مثلاً: قرار نقل رقم ..."></label>
    <div id="ferr"></div>
    <div class="acts"><button class="btn" type="submit">إرسال الطلب</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`;
}

// ───────── سجلي مع النقابة (المرحلة 6) ─────────
const HIST_G = [['', 'الكل'], ['ben', '🤝 الدعم'], ['act', '🎫 الأنشطة'], ['grant', '🎁 المنح'], ['job', '🏢 الوظيفة'], ['board', '🏛️ المجلس'], ['req', '📝 الطلبات'], ['fam', '👨‍👩‍👧 الأسرة']];
function historyView() {
  const all = (S.hist || []).filter((x, i, a) => !(x.g === 'job' && /استيراد|افتتاحي/.test(x.t || '')) && a.findIndex(y => y.t === x.t && y.date === x.date && (y.s || '') === (x.s || '')) === i), g = S.histG || '';
  const it = g ? all.filter(x => x.g === g) : all, sum = it.reduce((a, x) => a + (+x.amount || 0), 0);
  const years = [...new Set(it.map(x => String(x.date).slice(0, 4)))];
  return `<div class="card"><h2>🕓 سجلي مع النقابة</h2>
    <div class="hist-f">${HIST_G.filter(([k]) => !k || all.some(x => x.g === k)).map(([k, l]) => `<button class="chip ${g === k ? 'on' : ''}" data-histg="${k}">${l}</button>`).join('')}</div>
    <div class="muted" style="margin:6px 0 10px">${numAr(it.length)} حدث${sum ? ` · إجمالي المبالغ ${money(sum)}` : ''}</div>
    ${it.length ? years.map(y => `<div class="hist-y">${y.replace(/\d/g, c => "٠١٢٣٤٥٦٧٨٩"[c])}</div><div class="hist">${it.filter(x => String(x.date).startsWith(y)).map(x => `<div class="hist-it">
      <i>${x.i}</i><div><b>${esc(x.t)}</b>${x.s ? `<small>${esc(x.s)}</small>` : ''}</div>
      <div class="hist-m">${x.amount ? `<b>${money(x.amount)}</b>` : ''}<small>${dt(x.date)}</small></div></div>`).join('')}</div>`).join('')
      : '<div class="empty">لا يوجد شيء مسجّل بعد</div>'}</div>`;
}

// ───────── الصورة الشخصية: رفع وقص مربع في المتصفح ⇒ JPEG صغير ⇒ اعتماد المسؤول ─────────
function photoModal(p, fm) {
  const st = fm ? fm.photo_status : p.photo_status;
  return `<h3>📷 ${fm ? 'صورة ' + esc(nameTokens(fm.full_name).join(' ')) : 'الصورة الشخصية'}</h3>
    ${st === 'معلّقة' ? '<div class="alert warn">⏳ صورتك الجديدة بانتظار اعتماد النقابة. لحد ما تتعتمد هتفضل الصورة الحالية.</div>' : ''}
    ${st === 'مرفوضة' ? `<div class="alert bad">الصورة الأخيرة اترفضت${p.photo_note ? ': ' + esc(p.photo_note) : ''}. ارفع صورة تانية.</div>` : ''}
    <div class="ph-crop" id="phc"><div class="ph-hint">${fm ? famImg(fm) : photoImg(p)}</div></div>
    <div id="phz" hidden><label class="f"><span>تكبير</span><input type="range" id="phzr" min="1" max="3" step="0.01" value="1"></label>
      <div class="muted" style="font-size:12px;margin-top:-6px">اسحب الصورة وكبّرها لحد ما الوجه والكتفين يملوا الدائرة.</div></div>
    <div class="muted" style="font-size:12.5px;margin:8px 0">صورة حديثة وواضحة للوجه، بخلفية فاتحة. ${fm ? 'هتظهر في «أسرتي» بعد اعتماد النقابة.' : 'هتظهر في ملفك وعلى بطاقة العضوية بعد اعتماد النقابة.'}</div>
    <input type="file" id="phf" accept="image/*" hidden>
    <div id="ferr"></div>
    <div class="acts"><button class="btn" type="button" id="phpick">📁 اختيار صورة</button><button class="btn" type="button" id="phsave" hidden>إرسال للاعتماد</button>
      ${(fm ? fm.photo_path : p.has_photo) || st === 'معلّقة' ? '<button class="btn bad" type="button" id="phdel">حذف الصورة</button>' : ''}<button class="btn sec" type="button" data-close>إغلاق</button></div>`;
}
function bindPhotoModal(p, fm) {
  const fx = fm ? { familyId: fm.id } : {}, key = fm ? 'f:' + fm.id : p.id;
  $('#modal [data-close]').onclick = closeModal; hydratePhotos();
  const box = $('#phc'), SZ = 280, OUT = 480; let img, z = 1, x = 0, y = 0, base = 1, cv;
  const draw = () => { const c = cv.getContext('2d'), k = base * z, w = img.width * k, h = img.height * k;
    x = Math.min(0, Math.max(SZ - w, x)); y = Math.min(0, Math.max(SZ - h, y)); c.fillStyle = '#fff'; c.fillRect(0, 0, SZ, SZ); c.drawImage(img, x, y, w, h); };
  $('#phpick').onclick = () => $('#phf').click();
  $('#phf').onchange = () => { const f = $('#phf').files[0]; if (!f) return;
    if (!/^image\//.test(f.type)) return $('#ferr').innerHTML = '<div class="alert bad">اختار ملف صورة.</div>';
    const u = URL.createObjectURL(f); img = new Image(); img.onload = () => {
      if (img.width < 200 || img.height < 200) { $('#ferr').innerHTML = '<div class="alert bad">الصورة صغيرة جداً — اختار صورة أوضح.</div>'; return; }
      $('#ferr').innerHTML = ''; base = SZ / Math.min(img.width, img.height); z = 1; $('#phzr').value = 1;
      x = (SZ - img.width * base) / 2; y = (SZ - img.height * base) * (img.height > img.width ? 0.22 : 0.5);   // الصورة الطولية: الوجه عادةً في الثلث العلوي
      box.innerHTML = `<canvas width="${SZ}" height="${SZ}"></canvas><div class="ph-ring"></div>`; cv = box.querySelector('canvas'); draw();
      $('#phz').hidden = false; $('#phsave').hidden = false;
      let drag = null; cv.onpointerdown = e => { drag = [e.clientX - x, e.clientY - y]; cv.setPointerCapture(e.pointerId); };
      cv.onpointermove = e => { if (drag) { x = e.clientX - drag[0]; y = e.clientY - drag[1]; draw(); } }; cv.onpointerup = () => drag = null;
    }; img.src = u; };
  $('#phzr').oninput = e => { const nz = +e.target.value, c = SZ / 2; x = c - (c - x) * nz / z; y = c - (c - y) * nz / z; z = nz; draw(); };
  $('#phsave').onclick = async () => {
    const o = document.createElement('canvas'); o.width = o.height = OUT; const c = o.getContext('2d'), k = OUT / SZ;
    c.fillStyle = '#fff'; c.fillRect(0, 0, OUT, OUT); c.drawImage(img, x * k, y * k, img.width * base * z * k, img.height * base * z * k);
    let q = 0.86, data; do { data = o.toDataURL('image/jpeg', q).split(',')[1]; q -= 0.1; } while (data.length * 0.75 > 380000 && q > 0.3);
    const r = await busy($('#phsave'), () => call('PHOTO_UPLOAD', { data, ...fx }));
    if (!r.success) { $('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
    S.me.profile = r.profile; closeModal(); toast('اتبعتت للنقابة للاعتماد ✓'); render(); };
  const del = $('#phdel'); if (del) del.onclick = async () => {
    if (!(await uiConfirm('هتتشال صورتك من الملف والبطاقة وترجع الصورة الافتراضية. متأكد؟', { title: 'حذف الصورة', tone: 'bad', okText: 'حذف' }))) return;
    const r = await busy(del, () => call('PHOTO_REMOVE', fx)); if (!r.success) return toast(r.message, true);
    delete S.photos[key]; S.me.profile = r.profile; closeModal(); toast('اتشالت'); render(); };
}

// ───────── الأسرة ─────────
// الصف المقترح من تاريخ الميلاد: السن في 1 أكتوبر من العام الدراسي الحالي (اقتراح فقط — العضو يختار)
function suggestGrade(bd) {
  if (!bd) return null;
  const b = new Date(bd), n = new Date(), y = n.getMonth() >= 8 ? n.getFullYear() : n.getFullYear() - 1, ref = new Date(y, 9, 1);
  let a = ref.getFullYear() - b.getFullYear(); if (ref < new Date(ref.getFullYear(), b.getMonth(), b.getDate())) a--;
  const T = { 4: ['رياض أطفال', 'كي جي 1'], 5: ['رياض أطفال', 'كي جي 2'], 6: ['ابتدائي', '1 ابتدائي'], 7: ['ابتدائي', '2 ابتدائي'], 8: ['ابتدائي', '3 ابتدائي'],
    9: ['ابتدائي', '4 ابتدائي'], 10: ['ابتدائي', '5 ابتدائي'], 11: ['ابتدائي', '6 ابتدائي'], 12: ['إعدادي', '1 إعدادي'], 13: ['إعدادي', '2 إعدادي'],
    14: ['إعدادي', '3 إعدادي'], 15: ['ثانوي', '1 ثانوي'], 16: ['ثانوي', '2 ثانوي'], 17: ['ثانوي', '3 ثانوي'], 18: ['جامعي', 'الفرقة الأولى'],
    19: ['جامعي', 'الفرقة الثانية'], 20: ['جامعي', 'الفرقة الثالثة'], 21: ['جامعي', 'الفرقة الرابعة'] };
  return a < 4 ? { stage: 'لم يلتحق', grade: '' } : T[a] ? { stage: T[a][0], grade: T[a][1] } : null;
}
const KIDS = ['ابن', 'ابنة', 'حفيد', 'حفيدة'];
// مسارات الأسرة: لكل مسار لون وأيقونة وزر إضافة بصلة القرابة جاهزة
const FAM_TRK = [
  { k: 'sp', t: 'الزوج / الزوجة', i: '💍', rel: ['زوج', 'زوجة'], add: g => g === 'أنثى' ? 'زوج' : 'زوجة' },
  { k: 'kid', t: 'الأبناء', i: '🧒', rel: ['ابن', 'ابنة'], add: () => 'ابن' },
  { k: 'par', t: 'الوالدان', i: '🏡', rel: ['أب', 'أم'], add: () => 'أب' },
  { k: 'oth', t: 'أقارب آخرون', i: '👪', rel: null, add: () => 'أخ' }];
// صورة فرد الأسرة: المعتمدة (PHOTO_GET familyId) وإلا الافتراضية حسب النوع والسن
const famImg = m => { const k = 'f:' + m.id, d = avSrc(m.gender, m.birth_date, m.relation);
  return `<img class="ph" alt="" src="${S.photos[k] || d}"${m.photo_path && !S.photos[k] ? ` data-fphoto="${m.id}"` : ''}>`; };
const famCnt = (n, one, two, many) => n === 1 ? one : n === 2 ? two : `${n} ${many}`;
const famKidsTxt = l => { const b = l.filter(m => ['ابن', 'حفيد'].includes(m.relation)).length, g = l.length - b;
  return [b && famCnt(b, 'ولد', 'ولدان', 'أولاد'), g && famCnt(g, 'بنت', 'بنتان', 'بنات')].filter(Boolean).join(' و'); };
// أيام حتى عيد الميلاد القادم (0 = اليوم)
const famBdayIn = bd => { if (!bd) return null; const b = new Date(bd), n = new Date(); n.setHours(0, 0, 0, 0);
  let x = new Date(n.getFullYear(), b.getMonth(), b.getDate()); if (x < n) x = new Date(n.getFullYear() + 1, b.getMonth(), b.getDate()); return Math.round((x - n) / 864e5); };
// مرحلة العام الدراسي القادم (للتنبيه بالانتقال: ابتدائي ← إعدادي …)
const famNextStage = bd => { if (!bd) return null; const d = new Date(bd); d.setFullYear(d.getFullYear() - 1); return suggestGrade(d.toISOString().slice(0, 10)); };
const STAGE_TXT = { 'ابتدائي': 'المرحلة الابتدائية', 'إعدادي': 'المرحلة الإعدادية', 'ثانوي': 'المرحلة الثانوية', 'جامعي': 'الجامعة' };
function familyView(pr, admin, embed) {
  const f = (pr.family || []).filter(m => m.active !== false), pend = pr.fam_pending || [], edit = !admin || can('profile.edit');
  const g = (pr.person || {}).gender, inTrk = (t, m) => t.rel ? t.rel.includes(m.relation) : !FAM_TRK.some(x => x.rel && x.rel.includes(m.relation));
  const card = m => {
    const kid = KIDS.includes(m.relation), sg = kid && m.birth_date ? suggestGrade(m.birth_date) : null;
    const off = sg && sg.grade && m.edu_grade && sg.grade !== m.edu_grade && sg.stage !== 'جامعي';
    const req = [['الرقم القومي', m.national_id], ['تاريخ الميلاد', m.birth_date], ...(kid ? [['المرحلة الدراسية', m.edu_stage], ['نوع المدرسة', m.school_type]] : []), ['الصورة', m.photo_path || m.photo_status === 'معلّقة']];
    const miss = req.filter(x => !x[1]).map(x => x[0]), pct = Math.round(100 * (req.length - miss.length) / req.length);
    const chip = (i, v, c = '') => v ? `<span class="fc ${c}">${i ? i + ' ' : ''}${v}</span>` : '';
    const nm = String(m.full_name || '').trim().split(/\s+/), age = exactAgeYears(m.birth_date);
    const edu = kid ? [m.edu_grade || m.edu_stage, m.school_type].filter(Boolean).map(esc).join(' · ') : '';
    const bd = famBdayIn(m.birth_date), nx = kid && sg ? famNextStage(m.birth_date) : null;
    const stageUp = nx && sg && nx.stage !== sg.stage && STAGE_TXT[nx.stage] && sg.stage !== 'لم يلتحق';
    const pendPh = m.photo_status === 'معلّقة', canPh = !admin;
    const notes = [
      bd != null && bd <= 7 ? `<a class="fmn bday" href="#/occasions">🎂 ${bd === 0 ? 'عيد ميلاده النهارده! 🎉' : bd === 1 ? 'عيد ميلاده بكرة' : `عيد ميلاده بعد ${bd} أيام`}</a>` : '',
      stageUp ? `<div class="fmn up">🎓 ينتقل إلى ${STAGE_TXT[nx.stage]} العام الدراسي القادم — حدّث بياناته الدراسية</div>` : '',
      off ? `<div class="fmn up">💡 حسب السن غالباً «${esc(sg.grade)}»</div>` : '',
      pend.includes(m.id) ? '<div class="fmn wait">⏳ طلب تعديل قيد المراجعة</div>' : ''].join('');
    return `<div class="fmc">
      <${canPh ? `button type="button" data-act="famPhoto" data-id="${m.id}" title="صورة ${esc(nm[0] || '')}"` : 'div'} class="fmc-av">${famImg(m)}${pendPh ? '<i class="fmc-pend" title="بانتظار الاعتماد">⏳</i>' : canPh ? '<i class="fmc-cam">📷</i>' : ''}</${canPh ? 'button' : 'div'}>
      <div class="fmc-b"><b class="fmc-n">${esc(nm.slice(0, 2).join(' '))}</b>${nm.length > 2 ? `<small class="fmc-n2">${esc(nm.slice(2).join(' '))}</small>` : ''}
        <div class="fmc-c">${chip('', esc(m.relation), 'rel')}${age != null ? chip('🎂', age + ' سنة') : ''}${edu ? chip('🎒', edu) : ''}${m.edu_track ? chip('📚', esc(m.edu_track)) : ''}
          ${m.university ? chip('🎓', esc(m.university + (m.faculty ? ' — ' + m.faculty : ''))) : ''}${m.special_needs ? chip('♿', 'ذوي الهمم') : ''}
          ${+m.acts_year ? chip('🚌', `شارك في ${famCnt(+m.acts_year, 'نشاط', 'نشاطين', 'أنشطة')} السنة دي`, 'act') : ''}</div>
        <div class="fmc-pct ${pct === 100 ? 'full' : pct >= 60 ? 'mid' : 'low'}" title="${miss.length ? 'ناقص: ' + esc(miss.join('، ')) : 'البيانات مكتملة'}"><s style="width:${pct}%"></s><span>${pct === 100 ? '✓ البيانات مكتملة' : `البيانات ${pct}% · ناقص: ${esc(miss.join('، '))}`}</span></div>
        ${notes}</div>
      ${edit ? `<button class="fmc-ed" data-act="editFam" data-id="${m.id}" title="تعديل" aria-label="تعديل"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/></svg></button>` : ''}</div>`;
  };
  const trk = t => { const l = f.filter(m => inTrk(t, m)); if (!l.length && (t.k === 'oth' || t.k === 'par')) return '';
    const sub = t.k === 'kid' && l.length ? famKidsTxt(l) : l.length > 1 ? String(l.length) : '';
    return `<div class="ftrk ftrk-${t.k}"><div class="ftrk-h"><i>${t.i}</i><b>${t.t}</b>${sub ? `<small>${sub}</small>` : ''}<span class="sp"></span>
      ${edit && !(t.k === 'sp' && l.length && g !== 'ذكر') ? `<button class="fadd" data-act="addFam" data-rel="${t.add(g)}">+ إضافة</button>` : ''}</div>
      ${l.length ? l.map(card).join('') : `<div class="ftrk-e">${t.k === 'sp' ? 'لم تُسجَّل بعد' : 'لا يوجد أبناء مسجّلون'}</div>`}</div>`; };
  // شريط الملخص: صور الأسرة متراكبة + عدد الأفراد وتوزيعهم
  const relCnt = {}; f.forEach(m => { relCnt[m.relation] = (relCnt[m.relation] || 0) + 1; });
  const sumTxt = Object.entries(relCnt).map(([r, n]) => n > 1 ? `${n} ${r === 'ابن' ? 'أولاد' : r === 'ابنة' ? 'بنات' : r}` : r === 'ابن' ? 'ولد' : r === 'ابنة' ? 'بنت' : r).join(' · ');
  const strip = f.length ? `<div class="fsum"><div class="fsum-av">${f.slice(0, 5).map(famImg).join('')}</div><div><b>${famCnt(f.length, 'فرد واحد', 'فردان', 'أفراد')}</b><small>${esc(sumTxt)}</small></div></div>` : '';
  return `<div class="card fam2 ${embed ? 'mp-sec' : ''}" ${embed ? 'id="mp-fam"' : ''}><h2>👨‍👩‍👧 ${admin ? 'الأسرة' : 'أسرتي'}<span class="sp"></span>
      ${edit ? '<button class="btn sm" data-act="addFam">+ إضافة فرد</button>' : ''}</h2>
    ${strip}
    ${!admin && !embed ? '<div class="muted fam-tip">اكتب الرقم القومي لكل فرد — هنستنتج منه تاريخ الميلاد والنوع، ونقترح الصف الدراسي للأبناء. اضغط صورة أي فرد لرفع صورته.</div>' : ''}
    ${FAM_TRK.map(trk).join('')}</div>`;
}
function famGradeOpts(stage, sel) {
  const l = (S.lists.edu_grade || []).filter(x => x.parent === stage).map(x => x.value);
  if (sel && !l.includes(sel)) l.unshift(sel);
  return options(l, sel);
}
const FAM_UNI_STAGES = ['جامعي', 'خريج'];
function famForm(m = {}, canDel = true, self = false) {
  const lock = self && m.id && m.national_id, kid = !m.relation || KIDS.includes(m.relation);
  const rel = listOpts('relation', RELATIONS); if (m.relation && !rel.includes(m.relation)) rel.push(m.relation);
  const st = listOpts('school_type'); if (m.school_type && !st.includes(m.school_type)) st.push(m.school_type);
  return `<h3>${m.id ? 'تعديل' : 'إضافة'} فرد من الأسرة</h3><form id="ff">
    ${lock ? '<div class="alert warn">🔒 تغيير الاسم أو الرقم القومي أو صلة القرابة يُرسَل كطلب تعديل للنقابة. باقي البيانات تتحفظ فوراً.</div>' : ''}
    <label class="f"><span>الرقم القومي</span><input class="input" name="national_id" inputmode="numeric" maxlength="14" dir="ltr" value="${esc(m.national_id)}" placeholder="14 رقم"></label>
    <div id="fnid" class="nid-box"></div>
    <label class="f"><span>الاسم رباعي</span><input class="input" name="full_name" value="${esc(m.full_name)}" required></label>
    <div class="grid2">
      <label class="f"><span>صلة القرابة</span><select class="input" name="relation" required>${options(rel, m.relation)}</select></label>
      <label class="f"><span>النوع</span><select class="input" name="gender">${options(['ذكر', 'أنثى'], m.gender)}</select></label></div>
    <label class="f"><span>تاريخ الميلاد</span><input class="input" type="date" name="birth_date" value="${esc(m.birth_date)}"></label>
    <div id="fedu" ${kid ? '' : 'hidden'}><b>🎒 الدراسة</b>
      <div class="grid2">
        <label class="f"><span>المرحلة</span><select class="input" name="edu_stage">${options(listOpts('edu_stage'), m.edu_stage)}</select></label>
        <label class="f"><span>الصف</span><select class="input" name="edu_grade">${famGradeOpts(m.edu_stage, m.edu_grade)}</select></label></div>
      <div id="fsug"></div>
      <div class="grid2" id="fsch">
        <label class="f"><span>نوع المدرسة</span><select class="input" name="school_type">${options(st, m.school_type)}</select></label>
        <label class="f" id="ftrk"><span>الشعبة</span><select class="input" name="edu_track">${options(listOpts('edu_track'), m.edu_track)}</select></label></div>
      <div id="funi">
        <label class="f"><span>الجامعة / المعهد</span>${uniSelect(m.university)}</label>
        <label class="f"><span>الكلية / القسم</span><span id="ffac">${facSelect(m.university, m.faculty)}</span></label></div></div>
    <label class="f row"><input type="checkbox" name="special_needs" ${m.special_needs ? 'checked' : ''}> من ذوي الهمم</label>
    ${lock ? '<label class="f"><span>سبب التعديل (لو غيّرت الاسم أو الرقم)</span><input class="input" name="reason" placeholder="مثال: تصحيح خطأ في الاسم"></label>' : ''}
    <div id="ferr"></div>
    <div class="acts"><button class="btn" type="submit">حفظ</button>
      ${m.id && canDel ? '<button class="btn bad" type="button" data-act="delFam">حذف</button>' : ''}
      <button class="btn sec" type="button" data-close>إلغاء</button></div></form>`;
}
function bindFamForm(m, personId) {
  $('#modal [data-close]').onclick = closeModal;
  const f = $('#ff'), el = n => f.elements[n];
  const after = r => { closeModal(); if (personId) S.person = r.profile; else S.me.profile = r.profile; render(); };
  const sync = () => {   // إظهار الدراسة للأبناء، والشعبة للثانوي، واقتراح الصف من السن
    const kid = KIDS.includes(el('relation').value) || !el('relation').value;
    $('#fedu').hidden = !kid;
    const stg = el('edu_stage').value, uniStage = FAM_UNI_STAGES.includes(stg), noSch = ['', 'لم يلتحق', 'لا ينطبق'].includes(stg);
    $('#funi').hidden = !uniStage; $('#fsch').hidden = uniStage || noSch;
    $('#ftrk').hidden = stg !== 'ثانوي';
    const sg = kid && suggestGrade(el('birth_date').value);
    $('#fsug').innerHTML = sg && (sg.stage !== el('edu_stage').value || (sg.grade && sg.grade !== el('edu_grade').value))
      ? `<button type="button" class="chip" id="fsugb">💡 المقترح حسب السن: ${esc(sg.grade || sg.stage)} — اضغط للاختيار</button>` : '';
    const b = $('#fsugb'); if (b) b.onclick = () => { el('edu_stage').value = sg.stage; el('edu_grade').innerHTML = famGradeOpts(sg.stage, sg.grade); el('edu_grade').value = sg.grade; sync(); };
  };
  const nid = () => {
    const v = el('national_id').value.replace(/[٠-٩]/g, c => '٠١٢٣٤٥٦٧٨٩'.indexOf(c)).replace(/\D/g, '');
    if (v !== el('national_id').value) el('national_id').value = v;
    const box = $('#fnid');
    if (!v) { box.innerHTML = ''; el('birth_date').readOnly = false; el('gender').disabled = false; return; }
    if (v.length < 14) { box.innerHTML = `<small class="muted">${numAr(v.length)} / ١٤</small>`; return; }
    const i = natidInfo(v);
    if (!i.valid) { box.innerHTML = `<small class="bad-t">⚠️ ${esc(i.error)}</small>`; return; }
    el('birth_date').value = i.birthDate; el('birth_date').readOnly = true; el('gender').value = i.gender; el('gender').disabled = true;
    box.innerHTML = `<small class="ok-t">✓ ${esc(i.gender)} · مواليد ${esc(i.birthDate)} (${numAr(i.age)} سنة) · ${esc(i.govName)}</small>`;
    sync();
  };
  el('national_id').oninput = nid; el('relation').onchange = sync; el('birth_date').onchange = sync;
  el('edu_stage').onchange = () => { el('edu_grade').innerHTML = famGradeOpts(el('edu_stage').value, ''); sync(); };
  el('edu_grade').onchange = sync;
  el('university').onchange = () => { $('#ffac').innerHTML = facSelect(el('university').value, ''); };
  nid(); sync();
  const del = $('#modal [data-act=delFam]');
  if (del) del.onclick = async () => {
    if (!(await uiConfirm(`هل تريد إزالة «${m.full_name}» من أفراد الأسرة الحاليين؟ ستظل البيانات التاريخية محفوظة في السجل.`, { title: '🗑️ حذف فرد من الأسرة', tone: 'bad', okText: 'حذف من الأسرة' }))) return;
    const r = await busy(del, () => call('REMOVE_MY_FAMILY_MEMBER', { id: m.id }));
    if (!r.success) return toast(r.message, true); toast('اتشال'); after(r);
  };
  f.onsubmit = async e => {
    e.preventDefault();
    el('gender').disabled = false; const d = formData(f); nid(); if (m.id) d.id = m.id;
    if (d.national_id && !natidInfo(d.national_id).valid) { $('#ferr').innerHTML = `<div class="alert bad">${esc(natidInfo(d.national_id).error)}</div>`; return; }
    d.faculty = el('faculty').value;   // قد يكون معطّلاً فلا يُلتقط
    if ($('#fedu').hidden) { d.edu_stage = d.edu_grade = d.school_type = d.edu_track = d.university = d.faculty = ''; }
    else {
      if (d.edu_stage !== 'ثانوي') d.edu_track = '';
      if ($('#funi').hidden) d.university = d.faculty = '';
      if ($('#fsch').hidden) d.school_type = d.edu_track = '';
    }
    const r = await busy(f.querySelector('[type=submit]'), () => personId
      ? call('SAVE_FAMILY_MEMBER', { personId, member: d }) : call('SAVE_MY_FAMILY_MEMBER', { member: d }));
    if (!r.success) { $('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
    toast(r.pending ? 'اتحفظ ✓ — وتغيير الاسم/الرقم القومي اتبعت للنقابة للمراجعة' : 'اتحفظ ✓'); after(r);
  };
}

// ───────── حسابي ─────────
function accountView() {
  return `${S.kind === 'staff' ? myRolesHTML() : ''}<div class="card"><h2>⚙️ حسابي</h2>
      ${isStaff() && S.me.username ? `${S.me.mustChange ? '<div class="alert warn">لازم تغيّر كلمة المرور المؤقتة دلوقتي.</div>' : ''}
      <form id="pw"><label class="f"><span>كلمة المرور الحالية</span><input class="input" type="password" name="oldPassword" required></label>
        <label class="f"><span>كلمة المرور الجديدة (8 أحرف على الأقل)</span><input class="input" type="password" name="newPassword" minlength="8" required></label>
        <div id="ferr"></div><button class="btn" type="submit">تغيير كلمة المرور</button></form>`
      : ''}
      ${isStaff() ? secView() : ''}
      <a class="btn sec block" href="#/help" style="margin-top:14px;display:block;text-align:center;text-decoration:none">❓ مركز المساعدة</a>
      <button class="btn bad block" style="margin-top:10px" data-act="logout">تسجيل الخروج</button></div>`;
}

// ───────── الأمان: التحقق بخطوتين (TOTP مجاني) · الجلسات · سجل الدخول ─────────
function secView() {
  const x = S.sec;
  if (!x) return '<div class="sec-box"><div class="spin"></div></div>';
  const dev = d => { const u = String(d || ''); return /iPhone|iPad/.test(u) ? '📱 iPhone' : /Android/.test(u) ? '📱 Android' : /Windows/.test(u) ? '💻 Windows' : /Mac OS/.test(u) ? '💻 Mac' : u ? '🖥️ جهاز' : '—'; };
  const row = l => `<tr class="${l.ok ? '' : 'bad-row'}"><td>${esc(String(l.at).slice(0, 16).replace('T', ' '))}</td>${l.account !== undefined ? `<td dir="ltr">${esc(l.account || '')}</td>` : ''}<td>${l.ok ? '✅' : '❌'} ${esc(l.note || '')}${l.new ? ' <span class="pill warn">جهاز جديد</span>' : ''}</td><td>${dev(l.device)}</td><td dir="ltr">${esc(l.ip || '')}</td></tr>`;
  return `<div class="sec-box">
    <h2>🛡️ الأمان</h2>
    <div class="sec-2fa ${x.totp ? 'on' : ''}"><div><b>🔐 التحقق بخطوتين</b><small>${x.totp ? 'مفعّل — يُطلب رمز من تطبيق المصادقة عند كل دخول.' : 'غير مفعّل' + (x.recommended ? ' — <b style="color:var(--bad)">مطلوب لحسابك لأنه يملك صلاحيات مالية/إدارية</b>' : '')}</small>
      <small class="muted">مجاني: Google Authenticator أو Microsoft Authenticator أو Aegis (بدون رسائل SMS).</small></div>
      ${x.totp ? '<button class="btn sm sec" data-sec="off">إيقاف</button>' : '<button class="btn sm gold" data-sec="setup">تفعيل الآن</button>'}</div>
    <div id="secSetup"></div>
    <div class="row" style="gap:6px;margin:10px 0"><button class="btn sm sec" data-sec="others">${ICO_OUT} خروج من كل الأجهزة الأخرى</button></div>
    <h3 class="sec-h">🕓 آخر عمليات دخولك</h3>
    <div class="gtw"><table class="bt sec-log"><thead><tr><th>الوقت</th><th>الحدث</th><th>الجهاز</th><th>IP</th></tr></thead><tbody>${(x.mine || []).map(row).join('') || '<tr><td colspan="4" class="muted">لا يوجد بعد</td></tr>'}</tbody></table></div>
    ${x.users2fa ? `<h3 class="sec-h">👥 التحقق بخطوتين لحسابات الإدارة</h3><div class="gtw"><table class="bt"><thead><tr><th>المستخدم</th><th>الحالة</th><th>آخر دخول</th><th></th></tr></thead><tbody>
      ${x.users2fa.map(u => `<tr><td><span dir="ltr">${esc(u.username || '')}</span>${u.name ? `<small class="muted" style="display:block">${esc(u.name)}</small>` : ''}</td><td>${u.totp ? '<span class="pill ok">مفعّل</span>' : '<span class="pill warn">غير مفعّل</span>'}</td><td>${u.last ? esc(String(u.last).slice(0, 16).replace('T', ' ')) : '—'}</td>
        <td>${u.totp ? `<button class="btn sm sec" data-secreset="${esc(u.username)}" data-uid="${esc(u.id)}" title="لمن فقد موبايله">إعادة ضبط</button>` : `<button class="btn sm${u.need ? ' gold' : ' sec'}" data-secqr="${esc(u.id)}" data-lbl="${esc(u.name || u.username || '')}" title="اعرض الرمز ليمسحه المستخدم من موبايله">🔗 ربط بـ QR</button>`}</td></tr>`).join('')}</tbody></table></div>` : ''}
    ${x.all ? `<details class="sec-all"><summary>📜 سجل دخول كل الحسابات (آخر 200)</summary><div class="gtw"><table class="bt sec-log"><thead><tr><th>الوقت</th><th>الحساب</th><th>الحدث</th><th>الجهاز</th><th>IP</th></tr></thead><tbody>${x.all.map(row).join('')}</tbody></table></div></details>` : ''}
  </div>`;
}
async function loadSec() {
  const r = await call('SEC_STATUS'); if (!r.success) return;
  S.sec = r; const box = document.querySelector('.sec-box'); if (box) { box.outerHTML = secView(); bindSec(); }
}
function bindSec() {
  const go = async (a, p = {}) => { const r = await call(a, p); if (!r.success) { toast(r.message, true); return null; } return r; };
  document.querySelectorAll('[data-sec=setup]').forEach(b => b.onclick = async () => {
    const r = await go('SEC_2FA_SETUP'); if (!r) return;
    const box = $('#secSetup');
    box.innerHTML = `<div class="sec-setup"><ol><li>ثبّت تطبيق مصادقة مجاني على موبايلك (Google Authenticator / Microsoft Authenticator / Aegis).</li>
      <li>امسح الرمز التالي من التطبيق، أو أدخل المفتاح يدوياً.</li><li>اكتب الرمز المكوّن من 6 أرقام الظاهر في التطبيق ثم «تأكيد».</li></ol>
      <div class="sec-qr" id="secQr"></div><div class="docpath" dir="ltr" style="text-align:center;letter-spacing:2px">${esc(r.secret.replace(/(.{4})/g, '$1 ').trim())}</div>
      <div class="row" style="gap:6px;margin-top:8px"><input class="input" id="secCode" inputmode="numeric" maxlength="6" dir="ltr" placeholder="123456" style="flex:1"><button class="btn" id="secOk">تأكيد وتفعيل</button></div></div>`;
    loadQR().then(Q => { try { const q = Q(0, 'M'); q.addData(r.uri); q.make(); $('#secQr').innerHTML = q.createSvgTag({ cellSize: 4, margin: 2, scalable: true }); } catch (_) {} }).catch(() => {});
    $('#secOk').onclick = async () => { const x = await go('SEC_2FA_ENABLE', { code: toEnDigits($('#secCode').value.trim()) }); if (!x) return;
      toast('✅ تفعّل التحقق بخطوتين — وأُغلقت جلساتك على الأجهزة الأخرى'); S.need2faSetup = false; S.mfaBlocked = false; loadSec(); };
  });
  document.querySelectorAll('[data-sec=off]').forEach(b => b.onclick = async () => {
    const code = await uiPrompt({ title: 'إيقاف التحقق بخطوتين', msg: 'غير مستحسن لحسابات المالية والإدارة. أدخل رمزاً حالياً من التطبيق للتأكيد.', label: 'رمز التحقق', tone: 'bad', okText: 'إيقاف' });
    if (!code) return; if (await go('SEC_2FA_DISABLE', { code: toEnDigits(code) })) { toast('أُوقف التحقق بخطوتين'); loadSec(); } });
  document.querySelectorAll('[data-sec=others]').forEach(b => b.onclick = async () => {
    if (!await uiConfirm({ title: 'خروج من كل الأجهزة الأخرى', msg: 'ستُغلق كل جلساتك المفتوحة على الأجهزة الأخرى، ويبقى هذا الجهاز متصلاً.', okText: 'تنفيذ' })) return;
    if (await go('SEC_LOGOUT_ALL')) { toast('✅ أُغلقت الجلسات الأخرى'); loadSec(); } });
  document.querySelectorAll('[data-secreset]').forEach(b => b.onclick = async () => {
    if (!await uiConfirm({ title: 'إعادة ضبط التحقق بخطوتين', msg: `سيُلغى التحقق بخطوتين للمستخدم ${b.dataset.secreset} وتُغلق جلساته، ويعيد تفعيله من حسابه. استخدمها فقط لمن فقد موبايله بعد التأكد من هويته.`, tone: 'warn', okText: 'إعادة الضبط' })) return;
    if (await go('SEC_2FA_RESET', b.dataset.uid ? { userId: b.dataset.uid } : { username: b.dataset.secreset })) { toast('تمت إعادة الضبط'); loadSec(); } });
  // ربط حضوري: المدير يعرض رمز QR على شاشته، والمستخدم يمسحه بتطبيق المصادقة ثم يملي الرمز المكوّن من 6 أرقام
  document.querySelectorAll('[data-secqr]').forEach(b => b.onclick = async () => {
    const r = await go('SEC_2FA_ADMIN_SETUP', { userId: b.dataset.secqr }); if (!r) return;
    openModal(`<h3>🔗 ربط التحقق بخطوتين — ${esc(b.dataset.lbl)}</h3>
      <ol class="muted" style="font-size:13px"><li>يثبّت المستخدم Google Authenticator أو Microsoft Authenticator على موبايله.</li><li>يمسح الرمز التالي من التطبيق.</li><li>يملي عليك الرمز المكوّن من 6 أرقام، فتكتبه هنا.</li></ol>
      <div class="sec-qr" id="admQr"></div><div class="docpath" dir="ltr" style="text-align:center;letter-spacing:2px">${esc(r.secret.replace(/(.{4})/g, '$1 ').trim())}</div>
      <div class="row" style="gap:6px;margin-top:8px"><input class="input" id="admCode" inputmode="numeric" maxlength="6" dir="ltr" placeholder="123456" style="flex:1"><button class="btn" id="admOk">تأكيد الربط</button></div>`, m => {
      loadQR().then(Q => { try { const q = Q(0, 'M'); q.addData(r.uri); q.make(); m.querySelector('#admQr').innerHTML = q.createSvgTag({ cellSize: 4, margin: 2, scalable: true }); } catch (_) {} }).catch(() => {});
      m.querySelector('#admOk').onclick = async e => {
        const x = await busy(e.target, () => go('SEC_2FA_ADMIN_ENABLE', { userId: b.dataset.secqr, code: toEnDigits(m.querySelector('#admCode').value.trim()) })); if (!x) return;
        closeModal(); toast('✅ تم ربط التحقق بخطوتين — سيُطلب الرمز من المستخدم عند دخوله القادم'); loadSec();
      };
    });
  });
}

// ───────── تسجيل الأعضاء الجدد برابط (migration 120) ─────────
// #/join/<token>: صفحة عامة بلا دخول يملأ منها المعيَّن الجديد بياناته فيُنشأ ملفه فوراً.
// #/joinlinks: الإدارة تُنشئ الروابط وتشاركها وتراجع المسجّلين.
const joinUrl = t => location.origin + location.pathname + '#/join/' + t;
const jOpts = (arr, sel, ph) => `<option value="">${ph || '— اختر —'}</option>` + (arr || []).map(v => `<option ${v === sel ? 'selected' : ''}>${esc(v)}</option>`).join('');
const jSec = (ic, t, inner) => `<fieldset class="jn-sec"><legend>${ic} ${t}</legend>${inner}</fieldset>`;

function joinView(info, done) {
  const shellJ = inner => `<div class="login jn"><div class="box jn-box"><div class="hd"><img src="img/logo-union.png" alt=""><h1>تسجيل عضو جديد</h1><div class="muted">${esc(C.ORG_NAME)}</div></div>${inner}</div></div>`;
  if (!info) return shellJ('<div class="spin"></div>');
  if (!info.success) return shellJ(`<div class="alert bad" style="text-align:center">✗ ${esc(info.message || 'الرابط غير صالح')}</div>`);
  if (done) return shellJ(`<div class="jn-ok"><div class="jn-ok-ic">🎉</div><h2>أهلاً بك يا ${esc(nameParts(done.name).first)}</h2>
      <p>تم تسجيلك عضواً بالنقابة${done.fam ? ` مع ${numAr(done.fam)} من أفراد أسرتك` : ''} برقم وظيفي <b dir="ltr">${esc(done.jobId)}</b>، وتم حفظ بياناتك لدى النقابة.</p>
      <p class="muted">يمكنك إغلاق هذه الصفحة.</p></div>`);
  const L = info.lists || {};
  const dl = (id, arr) => `<datalist id="${id}">${(arr || []).map(v => `<option value="${esc(v)}">`).join('')}</datalist>`;
  return shellJ(`<div class="alert" style="margin-bottom:12px">📝 ${esc(info.label)} — املأ بياناتك كما في بطاقة الرقم القومي. الحقول المعلَّمة بـ <b class="req">*</b> مطلوبة.</div>
  <form id="jnF" class="jn-form" autocomplete="off">
    ${jSec('🪪', 'البيانات الشخصية', `
      <label>الاسم رباعياً <b class="req">*</b><input name="full_name" required minlength="8" placeholder="كما في البطاقة"></label>
      <div class="grid2"><label>الرقم القومي <b class="req">*</b><input name="national_id" required inputmode="numeric" maxlength="14" dir="ltr" placeholder="14 رقماً"></label>
        <label>الحالة الاجتماعية<select name="marital_status">${jOpts(L.marital_status)}</select></label></div>
      <small class="muted" id="jnNid"></small>`)}
    ${jSec('💼', 'البيانات الوظيفية', `
      <div class="grid2"><label>الرقم الوظيفي <b class="req">*</b><input name="job_id" required inputmode="numeric" dir="ltr"></label>
        <label>تاريخ التعيين <b class="req">*</b><input name="hire_date" type="date" required></label></div>
      <label>الوظيفة <b class="req">*</b><input name="job_title" required list="jnJT" placeholder="اكتب جزءاً من المسمى واختر"></label>${dl('jnJT', L.job_title)}
      <div class="grid2"><label>الدرجة <b class="req">*</b><select name="grade" required>${jOpts(L.grade)}</select></label>
        <label>جهة العمل <b class="req">*</b><select name="workplace" required>${jOpts(L.workplace, info.workplace)}</select></label></div>`)}
    ${jSec('📞', 'التواصل والعنوان', `
      <div class="grid2"><label>الموبايل <b class="req">*</b><input name="phone" required inputmode="tel" maxlength="11" dir="ltr" placeholder="01xxxxxxxxx"></label>
        <label>واتساب<input name="whatsapp" inputmode="tel" maxlength="11" dir="ltr" placeholder="إن كان مختلفاً"></label></div>
      <label>البريد الإلكتروني<input name="email" type="email" dir="ltr"></label>
      <div class="grid2"><label>محافظة السكن<select name="gov" id="jnGov">${jOpts(L.governorate)}</select></label>
        <label>المركز / الحي<select name="district" id="jnDist"><option value="">—</option></select></label></div>
      <label>العنوان بالتفصيل<input name="address"></label>`)}
    ${jSec('🎓', 'المؤهل', `
      <div class="grid2"><label>المؤهل<select name="qualification">${jOpts(L.qualification)}</select></label>
        <label>سنة التخرج<input name="grad_year" inputmode="numeric" maxlength="4" dir="ltr"></label></div>
      <label>الجامعة / المعهد<input name="university" list="jnUni"></label>${dl('jnUni', L.university)}
      <label>التخصص<input name="specialization"></label>`)}
    ${jSec('🩸', 'الصحة والطوارئ', `
      <label>فصيلة الدم<select name="blood_type">${jOpts(L.blood_type)}</select></label>
      <div class="grid2"><label>اسم شخص للطوارئ<input data-em="name"></label>
        <label>صلته بك<select data-em="relation">${jOpts(L.emergency_relation)}</select></label></div>
      <label>موبايل الطوارئ<input data-em="phone" inputmode="tel" maxlength="11" dir="ltr"></label>`)}
    ${jSec('👨‍👩‍👧', 'الأسرة (اختياري)', `<p class="muted" style="margin:0">أضف الزوج/الزوجة والأبناء ومن تعولهم — يستفيدون من مزايا النقابة (منح، مصايف، رعاية). الرقم القومي يملأ الميلاد والنوع تلقائياً.</p>
      <div id="jnFam"></div><button type="button" class="btn sec" data-act="jnFamAdd">➕ إضافة فرد</button>`)}
    <label class="row jn-ack"><input type="checkbox" required> أقرّ بصحة البيانات، وأوافق على استخدامها في خدمات النقابة.</label>
    <button class="btn jn-go" type="submit">تسجيل وإنشاء ملفي ✓</button>
  </form>`);
}

const JN_KIDS = ['ابن', 'ابنة', 'حفيد', 'حفيدة'];
function jnFamRow(L) {
  return `<div class="jn-fam"><div class="jn-fam-hd"><b>فرد</b><button type="button" class="linkbtn" data-fdel aria-label="حذف">✕ حذف</button></div>
    <div class="grid2"><label>الاسم<input data-f="full_name" required></label>
      <label>صلة القرابة<select data-f="relation" required>${jOpts(L.relation)}</select></label></div>
    <div class="grid2"><label>الرقم القومي (إن وُجد)<input data-f="national_id" inputmode="numeric" maxlength="14" dir="ltr"></label>
      <label class="jn-bd">تاريخ الميلاد<input data-f="birth_date" type="date"></label></div>
    <div class="grid2 jn-kid" hidden><label>المرحلة الدراسية<select data-f="edu_stage">${jOpts(L.edu_stage, '', 'غير ملتحق / لا ينطبق')}</select></label>
      <label class="row jn-ack" style="align-self:end"><input type="checkbox" data-f="special_needs"> من ذوي الهمم</label></div></div>`;
}
function bindJoin(token, info) {
  const app = $('#app'), f = $('#jnF');
  app.querySelectorAll('[data-act=joinLogin]').forEach(a => a.onclick = () => { S.lgTab = 'emp'; S.lgPrefill = a.dataset.job; });
  if (!f) return;
  const dists = (info.lists || {}).district || [], g = $('#jnGov'), d = $('#jnDist');
  g.onchange = () => { const arr = dists.filter(x => x.p === g.value).map(x => x.v); d.innerHTML = `<option value="">${arr.length ? '— اختر —' : '—'}</option>` + arr.map(v => `<option>${esc(v)}</option>`).join(''); };
  const digits = s => s.replace(/[٠-٩]/g, c => '٠١٢٣٤٥٦٧٨٩'.indexOf(c)).replace(/\D/g, '');
  f.querySelectorAll('[inputmode=numeric],[inputmode=tel]').forEach(i => i.addEventListener('input', () => { const v = digits(i.value); if (v !== i.value) i.value = v; }));
  const fam = $('#jnFam'), L = info.lists || {};
  const famSync = row => { const rel = row.querySelector('[data-f=relation]').value, n = row.querySelector('[data-f=national_id]').value;
    row.querySelector('.jn-kid').hidden = !JN_KIDS.includes(rel); row.querySelector('.jn-bd').hidden = n.length === 14;
    row.querySelector('.jn-fam-hd b').textContent = rel || 'فرد'; };
  app.querySelector('[data-act=jnFamAdd]').onclick = () => {
    if (fam.children.length >= 15) return toast('أقصى عدد 15 فرداً', true);
    fam.insertAdjacentHTML('beforeend', jnFamRow(L)); const row = fam.lastElementChild;
    row.querySelector('[data-fdel]').onclick = () => row.remove();
    row.querySelectorAll('select,input').forEach(i => i.addEventListener(i.tagName === 'SELECT' ? 'change' : 'input', () => {
      if (i.inputMode === 'numeric') { const v = digits(i.value); if (v !== i.value) i.value = v; } famSync(row); }));
    row.querySelector('[data-f=full_name]').focus();
  };
  const nid = f.querySelector('[name=national_id]');
  nid.addEventListener('input', () => {   // مراجعة فورية: تاريخ الميلاد والنوع من القومي
    const v = nid.value, o = $('#jnNid');
    if (v.length < 14) { o.textContent = ''; return; }
    const y = (v[0] === '2' ? 1900 : 2000) + +v.slice(1, 3), m = v.slice(3, 5), dd = v.slice(5, 7);
    o.textContent = /^[23]\d{13}$/.test(v) ? `✓ تاريخ الميلاد ${dd}/${m}/${y} · ${+v[12] % 2 ? 'ذكر' : 'أنثى'}` : '✗ الرقم القومي يبدأ بـ 2 أو 3';
  });
  f.onsubmit = async e => {
    e.preventDefault();
    const fields = formData(f); delete fields[''];
    const em = {}; f.querySelectorAll('[data-em]').forEach(i => { if (i.value.trim()) em[i.dataset.em] = i.value.trim(); });
    if (em.name || em.phone) fields.emergency = em;
    const family = [...fam.children].map(row => { const o = {}; row.querySelectorAll('[data-f]').forEach(i => {
      const v = i.type === 'checkbox' ? i.checked : i.value.trim(); if (v !== '' && v !== false && !i.closest('[hidden]')) o[i.dataset.f] = v; }); return o; });
    const bad = family.findIndex(m => !m.full_name || !m.relation || (m.national_id && !/^[23]\d{13}$/.test(m.national_id)));
    if (bad >= 0) return toast(`أكمل بيانات الفرد رقم ${bad + 1} (الاسم وصلة القرابة، والقومي 14 رقماً إن كُتب)`, true);
    Object.keys(fields).forEach(k => { if (fields[k] === '' || typeof fields[k] === 'boolean') delete fields[k]; });
    if (!/^01\d{9}$/.test(fields.phone || '')) return toast('رقم الموبايل 11 رقماً يبدأ بـ 01', true);
    if (!/^[23]\d{13}$/.test(fields.national_id || '')) return toast('الرقم القومي 14 رقماً', true);
    if (!(info.lists.job_title || []).includes(fields.job_title)) return toast('اختر الوظيفة من القائمة المقترحة', true);
    const r = await busy(f.querySelector('.jn-go'), () => call('JOIN_SUBMIT', { token, fields, family }));
    if (!r.success) return toast(r.message, true);
    r.fam = family.length; app.innerHTML = joinView(info, r); bindJoin(token, info); scrollTo(0, 0);
  };
}

// ── رابط تحديث البيانات (migration 122): العضو المسجّل يتحقق برقمه الوظيفي + قومي كامل فيدخل ملفه ويراجعه ──
function updView(info) {
  return `<div class="login jn"><div class="box jn-box"><div class="upd-hero"><div class="sp-glow" aria-hidden="true"></div>
      <h1 class="sp-brand">${brandLogo()}</h1><p class="sp-slogan slogan">${esc(APP_SLOGAN)}</p>
      <div class="upd-ttl">📝 تحديث البيانات</div><small class="upd-org">${esc(C.ORG_FULL || C.ORG_NAME)}</small></div>
    <div class="alert" style="margin-bottom:12px">📝 ${esc(info.label)} — راجع ملفك كاملاً (البيانات الشخصية والوظيفية والأسرة): حدّث ما تغيّر، أضف الجديد، أو أكّد أنها صحيحة.</div>
    <form id="upF" class="jn-form" autocomplete="off">
      <label>الرقم الوظيفي <b class="req">*</b><input name="jobId" required inputmode="numeric" dir="ltr"></label>
      <label>الرقم القومي كاملاً <b class="req">*</b><input name="nationalId" required inputmode="numeric" maxlength="14" dir="ltr" placeholder="14 رقماً"></label>
      <button class="btn jn-go" type="submit">دخول ومراجعة ملفي ←</button>
    </form>
    <button class="btn sec" style="width:100%;margin-top:10px" data-act="updNew">🆕 لست مسجّلاً؟ سجّل كعضو جديد</button></div></div>`;
}
function bindUpd(token, info) {
  const app = $('#app'), f = $('#upF');
  const asNew = () => { app.innerHTML = joinView(info); bindJoin(token, info); scrollTo(0, 0); };
  app.querySelector('[data-act=updNew]').onclick = asNew;
  const digits = s => s.replace(/[٠-٩]/g, c => '٠١٢٣٤٥٦٧٨٩'.indexOf(c)).replace(/\D/g, '');
  f.querySelectorAll('input').forEach(i => i.addEventListener('input', () => { const v = digits(i.value); if (v !== i.value) i.value = v; }));
  f.onsubmit = async e => {
    e.preventDefault(); const d = formData(f);
    if (!/^[23]\d{13}$/.test(d.nationalId || '')) return toast('الرقم القومي 14 رقماً', true);
    const r = await busy(f.querySelector('.jn-go'), () => call('LOGIN_LINK', { token, jobId: d.jobId, nationalId: d.nationalId }));
    if (!r.success) { if (r.notFound && confirm(r.message + '\n\nفتح نموذج التسجيل الآن؟')) return asNew(); return toast(r.message, true); }
    saveSession(r.token, 'member', false); try { sessionStorage.setItem('erp_upd', '1'); } catch (_) {}
    location.hash = '#/profile'; boot();
  };
}
const updActive = () => { try { return sessionStorage.getItem('erp_upd') === '1'; } catch (_) { return false; } };
function updBanner() {
  if (!updActive()) return '';
  return `<div class="card upd-bn"><b>📝 تحديث بياناتك</b>
    <ol><li>راجع كل قسم واضغط «تعديل» لتصحيح ما تغيّر أو إضافة الناقص — أو اتركه كما هو.</li>
      <li>راجع «أسرتي» بالأسفل: أضف من لم يُسجَّل وصحّح البيانات.</li>
      <li>اضغط زر التأكيد في آخر الصفحة.</li></ol></div>`;
}
function bindUpdBanner() {
  const b = document.querySelector('[data-act=updOk]'); if (!b) return;
  b.onclick = async () => { const r = await busy(b, () => call('PROFILE_CONFIRM')); if (!r.success) return toast(r.message, true);
    try { sessionStorage.removeItem('erp_upd'); } catch (_) {} document.body.classList.remove('upd-mode');
    S.token = null; S.me = null; try { localStorage.removeItem('erp_token'); sessionStorage.removeItem('erp_token'); } catch (_) {}
    $('#app').innerHTML = `<div class="login jn"><div class="box jn-box" style="text-align:center"><div class="hd"><img src="img/logo-union.png" alt=""><h1>شكراً لك 🌹</h1></div>
      <p>تم حفظ بياناتك وتأكيدها لدى النقابة.</p><p class="muted">يمكنك إغلاق هذه الصفحة.</p></div></div>`; };
}

async function renderJoin(token) {
  const app = $('#app'); document.title = 'تسجيل عضو جديد';
  app.innerHTML = joinView(null);
  const info = await call('JOIN_INFO', { token });
  if (info.success && info.kind === 'update') { document.title = 'تحديث بيانات العضوية'; app.innerHTML = updView(info); return bindUpd(token, info); }
  app.innerHTML = joinView(info); if (info.success) bindJoin(token, info);
}

// ── الإدارة ──
function bindJc() {
  const L = $('.jc-list'); if (!L) return; let f = 'all', lim = 20;
  const apply = () => { const q = ($('#jcQ').value || '').trim(); let n = 0, shown = 0;
    L.querySelectorAll('.jc').forEach(d => { const m = (f === 'all' || d.dataset.k === f) && (!q || d.dataset.s.includes(q)); if (m) n++; const v = m && n <= lim; d.hidden = !v; if (v) shown++; });
    $('.jc-none').hidden = !!n; $('.jc-more').hidden = n <= lim; $('.jc-more').textContent = `عرض المزيد (${numAr(n - shown)} متبقٍ)`; };
  $('#jcQ').oninput = () => { lim = 20; apply(); };
  $('#jcF').onclick = e => { const b = e.target.closest('button'); if (!b) return; f = b.dataset.f; lim = 20; $('#jcF').querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); apply(); };
  $('.jc-more').onclick = () => { lim += 20; apply(); };
  $('[data-act=jcAll]').onclick = () => { const ds = [...L.querySelectorAll('.jc:not([hidden])')], o = !ds.every(d => d.open); ds.forEach(d => d.open = o); };
  apply();
}
function bindJoinAdmin() {
  const app = $('#app'), f = $('#jaF'); if (!f) return; bindJc();
  const reload = async () => { const r = await call('JOINADM_LIST'); if (r.success) { S.joinAdm = r; render(); } };
  f.onsubmit = async e => { e.preventDefault(); const r = await busy(f.querySelector('button'), () => call('JOINADM_CREATE', { ...formData(f), kind: f.querySelector('[name=kind]:checked').value }));
    if (!r.success) return toast(r.message, true);
    try { await navigator.clipboard.writeText(joinUrl(r.token)); toast('أُنشئ الرابط ونُسخ ✓'); } catch (_) { toast('أُنشئ الرابط ✓'); }
    reload(); };
  const on = (a, fn) => app.querySelectorAll(`[data-act=${a}]`).forEach(b => b.onclick = () => fn(b));
  on('jaCopy', async b => { try { await navigator.clipboard.writeText(joinUrl(b.dataset.t)); toast('نُسخ الرابط ✓'); } catch (_) { prompt('انسخ الرابط:', joinUrl(b.dataset.t)); } });
  on('jaWa', b => window.open('https://wa.me/?text=' + encodeURIComponent(b.dataset.k === 'update' ? `${C.ORG_NAME}\nزميلنا العزيز 🌹\nبرجاء مراجعة وتحديث بياناتك وبيانات أسرتك بالنقابة (${b.dataset.l}):\n${joinUrl(b.dataset.t)}\nالدخول بالرقم الوظيفي + الرقم القومي.` : `${C.ORG_NAME}\nأهلاً بك زميلنا الجديد 🌹\nسجّل بياناتك لإنشاء ملفك بالنقابة (${b.dataset.l}):\n${joinUrl(b.dataset.t)}`), '_blank'));
  on('jaStop', async b => { if (!confirm('إيقاف الرابط؟ لن يقبل تسجيلات جديدة.')) return; const r = await call('JOINADM_STOP', { token: b.dataset.t }); if (!r.success) return toast(r.message, true); reload(); });
  on('jaOk', async b => { const r = await call('JOINADM_REVIEW', { id: b.dataset.id }); if (!r.success) return toast(r.message, true); reload(); });
}
// ───────── الإدارة ─────────
const birthFromNid = nid => {
  const m = String(nid || '').trim().match(/^([23])(\d{2})(\d{2})(\d{2})\d{7}$/);
  if (!m) return '';
  const yr = (m[1] === '2' ? 1900 : 2000) + (+m[2]);
  return `${yr}-${m[3]}-${m[4]}`;
};
// سن وتاريخ المعاش القانوني وفقاً للمادة 41 من قانون التأمينات الاجتماعية والمعاشات رقم 148 لسنة 2019
const law148Retire = birth => {
  const m = String(birth || '').trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return null;
  const bd = `${m[1]}-${m[2]}-${m[3]}`;
  const age = bd < '1972-07-01' ? 60
    : bd < '1973-07-01' ? 61
    : bd < '1974-07-01' ? 62
    : bd < '1975-07-01' ? 63
    : bd < '1976-07-01' ? 64
    : 65;
  return { date: `${(+m[1]) + age}-${m[2]}-${m[3]}`, age };
};
const legalRetireInfo = x => {
  const bd = (x && x.birth_date) || birthFromNid(x && x.national_id);
  const r = law148Retire(bd);
  if (r) return r;
  return (x && x.retirement_date) ? { date: x.retirement_date, age: null } : null;
};
const exactAgeAr = birth => {
  const m = String(birth || '').trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return '';
  const [ty, tm, td] = todayEg().split('-').map(Number);
  let y = ty - (+m[1]), mo = tm - (+m[2]);
  if (td < (+m[3])) mo--;
  if (mo < 0) { y--; mo += 12; }
  if (y < 0) return '';
  return `${numAr(y)} سنة${mo ? ` و${numAr(mo)} شهر` : ''}`;
};
// ── ما عدّله العضو بنفسه (رابط التحديث أو تطبيقه) — مميَّز للإدارة عند المراجعة ──
// ───────── جودة ملفات الأعضاء (المرحلة 5) ─────────

// ───────── المجلس (الحوكمة) ─────────
// ───────── إدارة العملية الانتخابية ─────────

// ───────── المحرك المؤسسي الموحّد للمستندات والسندات والتقارير الرسمية (ERP Document Engine) ─────────
function tafqeetInt(n) {
  n = Math.floor(Math.abs(n));
  if (!n) return '';
  const ones = ['', 'واحد', 'اثنان', 'ثلاثة', 'أربعة', 'خمسة', 'ستة', 'سبعة', 'ثمانية', 'تسعة', 'عشرة',
    'أحد عشر', 'اثنا عشر', 'ثلاثة عشر', 'أربعة عشر', 'خمسة عشر', 'ستة عشر', 'سبعة عشر', 'ثمانية عشر', 'تسعة عشر'];
  const tens = ['', '', 'عشرون', 'ثلاثون', 'أربعون', 'خمسون', 'ستون', 'سبعون', 'ثمانون', 'تسعون'];
  const hunds = ['', 'مائة', 'مائتان', 'ثلاثمائة', 'أربعمائة', 'خمسمائة', 'ستمائة', 'سبعمائة', 'ثمانمائة', 'تسعمائة'];
  const sub1000 = x => {
    const p = [], h = Math.floor(x / 100), r = x % 100;
    if (h) p.push(hunds[h]);
    if (r > 0 && r < 20) p.push(ones[r]);
    else if (r >= 20) { const o = r % 10, t = Math.floor(r / 10); p.push(o ? ones[o] + ' و' + tens[t] : tens[t]); }
    return p.join(' و');
  };
  const parts = [], mil = Math.floor(n / 1e6), th = Math.floor((n % 1e6) / 1e3), rem = n % 1e3;
  if (mil === 1) parts.push('مليون');
  else if (mil === 2) parts.push('مليونان');
  else if (mil >= 3 && mil <= 10) parts.push(sub1000(mil) + ' ملايين');
  else if (mil > 10) parts.push(sub1000(mil) + ' مليوناً');
  if (th === 1) parts.push('ألف');
  else if (th === 2) parts.push('ألفان');
  else if (th >= 3 && th <= 10) parts.push(sub1000(th) + ' آلاف');
  else if (th > 10) parts.push(sub1000(th) + ' ألفاً');
  if (rem > 0) parts.push(sub1000(rem));
  return parts.join(' و');
}
function tafqeet(amount) {
  const v = Math.abs(+(amount || 0)), egp = Math.floor(v + 1e-6), pt = Math.round((v - egp) * 100);
  if (!egp && !pt) return 'صفر جنيه مصري لا غير';
  const unit = (n, pl, acc, sg) => { const r = n % 100; return r >= 3 && r <= 10 ? pl : r >= 11 ? acc : sg; };
  const parts = [];
  if (egp > 0) parts.push(tafqeetInt(egp) + ' ' + unit(egp, 'جنيهات مصرية', 'جنيهاً مصرياً', 'جنيه مصري'));
  if (pt > 0) parts.push(tafqeetInt(pt) + ' ' + unit(pt, 'قروش', 'قرشاً', 'قرش'));
  return 'فقط وقدره ' + parts.join(' و') + ' لا غير';
}
function getOfficialSigs(sigs) {
  if (sigs && (sigs.treasurer || sigs.secretary || sigs.chair)) return sigs;
  if (S.gov && S.gov.signatories) return S.gov.signatories;
  const seats = boardOnDate();
  const byRole = r => (seats.find(s => s.role === r) || {}).full_name || '';
  return { treasurer: byRole('أمين الصندوق'), secretary: byRole('الأمين العام'), chair: byRole('رئيس المجلس') };
}
function edSigs(customCols, refCode = '', sigsObj = null) {
  const s = getOfficialSigs(sigsObj);
  const cols = customCols || [
    ['أمين الصندوق', s.treasurer],
    ['رئيس اللجنة النقابية', s.chair],
  ];
  const stampTime = new Date().toISOString().slice(0, 16).replace('T', ' ');
  return `<div class="ed-foot">
    <div class="ed-sigs" style="grid-template-columns:repeat(${cols.length},1fr)">
      ${cols.map(([role, name]) => `<div class="ed-sig"><div class="ed-sig-hd">${esc(role)}</div>
        <div class="ed-sig-bd"><div class="ed-sig-nm" data-sigrole="${esc(role)}">${esc(name || '')}</div><div class="ed-sig-ln">التوقيع: ........................</div></div></div>`).join('')}
    </div>
    <div class="ed-sealrow">
      <span>مستند رسمي صادر آلياً من منظومة النقابة (ERP)${refCode ? ' · مرجع: <b>' + esc(refCode) + '</b>' : ''}</span>
      <span class="ed-seal">خاتم اللجنة النقابية المعتمد</span>
      <span>تاريخ الطباعة: ${stampTime}</span>
    </div></div>`;
}
const edMoney = (amt, lbl = 'المبلغ الإجمالي') => `<div class="ed-moneybox">
  <div class="ed-mnum"><small>${esc(plain(lbl))}</small><b>${money(amt)}</b></div>
  <div class="ed-mwords"><small>المبلغ بالحروف العربية (التفقيط المعتمد)</small><b>${esc(tafqeet(amt))}</b></div></div>`;
const edGrid = cells => `<div class="ed-grid">${cells.map(([sp, lbl, val]) =>
  `<div class="ed-f s${sp}"><span class="ed-fl">${esc(plain(lbl))}</span><div class="ed-fv">${val || '—'}</div></div>`).join('')}</div>`;

function erpDoc(o) {
  const refNo = String(o.refNo || '—'), docDate = o.date || todayEg();
  const qrPayload = o.qrData || `NEKABA-ERP|${o.code || 'DOC'}|${encodeURI(refNo).slice(0, 48)}|${docDate}`;
  const ctrlRows = [[o.refLbl || 'رقم المستند', refNo], ['التاريخ', docDate], ...(o.ctrl || [])];
  const sigCols = o.sigCols ? o.sigCols(getOfficialSigs(o.sigs)) : null;
  // نمطان: (أ) كلاسيكي بإطار مزدوج للمستندات الرسمية القصيرة · (ب) حديث مسطّح للكشوف والتقارير الطويلة
  const style = o.style || (((o.body || '').match(/<tr/g) || []).length > 14 ? 'mod' : 'cls');
  return `<div class="erp-doc ed-${style}${o.compact ? ' compact-a4' : ''}" data-doctitle="${esc(plain(o.title))}">
    <div class="ed-crown"></div>${style === 'cls' ? '<i class="ed-cn c1"></i><i class="ed-cn c2"></i><i class="ed-cn c3"></i><i class="ed-cn c4"></i>' : ''}
    <div class="ed-inner">
      <img class="ed-wm" src="img/logo-union.png" alt="">
      <div class="ed-body">
        <div class="ed-mast">
          <div class="ed-org">
            <div class="ed-sub">${ORG_HEAD}</div>
            <div class="ed-name">${ORG_COMMITTEE}</div>
            <div class="ed-org-qr">
              <div class="ed-qr" data-dqr="${esc(qrPayload)}"></div>
              <div class="ed-org-qr-t"><b>توثيق إلكتروني</b><span>امسح الرمز للتحقق</span></div>
            </div>
          </div>
          <div class="ed-crest">
            <div class="ed-crest-ring"><img src="img/logo-union.png" alt=""></div>
            <span class="ed-kind">${esc(plain(o.kind || 'مستند رسمي معتمد'))}</span>
          </div>
          <div class="ed-ctrl">
            <div class="ed-ctrl-rows">${ctrlRows.map(([k, v]) => { const pv = fmtDate(plain(v || '—')); const isCode = /^[\d/\-A-Z]+$/i.test(pv) && /\d/.test(pv); return `<div class="ed-ctrl-r"><span>${esc(plain(k))}</span><b${isCode ? ' class="dt" dir="ltr"' : ''}>${esc(pv)}</b></div>`; }).join('')}</div>
          </div>
        </div>
        <div class="ed-banner">
          <div><h1>${o.title}</h1>${o.sub ? `<small>${o.sub}</small>` : ''}</div>
          ${o.status ? `<span class="ed-st ${o.statusCls || ''}">${esc(plain(o.status))}</span>` : ''}
        </div>
        ${o.body || ''}
        ${edSigs(sigCols, refNo, o.sigs)}
      </div>
    </div></div>`;
}

// ───────── الأنشطة والرحلات ─────────
const BK_PILL = { 'شاركت ✓': 'ok', 'مؤكد': 'ok', 'بانتظار السداد': 'warn', 'قائمة انتظار': 'warn', 'ملغى': 'bad', 'منتهٍ': '' };
const bkPill = s => `<span class="pill ${BK_PILL[s] ?? ''}">${esc(s)}</span>`;
// للأعضاء: لا تظهر أرقام القرارات ولا ما يخص المجلس (تظهر للإدارة فقط)
const govVis = () => isStaff();
// مبلغ بلا كسور صفرية للعضو: ١٬٩٠٠ بدل ١٬٩٠٠٫٠٠
const moneyM = v => `<span class="dt">${(+v || 0).toLocaleString('ar-EG', { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: false })}</span>`;   // المبالغ: رقمان عشريان بلا فواصل آلاف
const actIsPast = a => a.books ? a.status === 'انتهى' : ['انتهى', 'مغلق'].includes(a.status) || (a.status !== 'الحجز مفتوح' && String(a.start_date || '') < new Date().toISOString().slice(0, 10));
// مبادرة الكتب (منصة الكتب): مراحل الترم وتقدّم العضو — قراءة فقط، والحجز من المنصة
const BK_PH_ST = { Open: 'الحجز مفتوح', Closed: 'الحجز مغلق', Ordered: 'تم الطلب من المورّد', Receiving: 'جاري الاستلام من المورّد', Delivering: 'جاري التسليم', Completed: 'اكتملت' };
const booksBtn = (lbl = '📚 احجز كتبك ‹', cls = 'gold') => `<a class="btn sm ${cls}" href="#" data-books-sso style="text-decoration:none">${lbl}</a>`;
const booksPhases = mb => `<div class="bk-phs">${(mb.phases || []).map((p, i) => `<div class="bk-ph"><i>${numAr(i + 1)}</i><div><b>${esc(p.name || 'المرحلة ' + numAr(i + 1))}</b>
    <small>${numAr(+p.books)} كتاب · استلمت ${numAr(+p.delivered)}${+p.carried ? ` · <em>${numAr(+p.carried)} مرحّل للمرحلة التالية</em>` : ''}</small><span class="bk-st">${esc(BK_PH_ST[p.status] || p.status || '')}</span></div></div>`).join('')}</div>`;
const booksSum = mb => `<div class="dt-sum"><div><small>الكتب</small><b>${numAr(+mb.books)}</b></div><div class="ok"><small>استلمت</small><b>${numAr(+mb.delivered)}</b></div>${+mb.remaining ? `<div class="bad"><small>متبقٍ</small><b>${numAr(+mb.remaining)}</b></div>` : ''}<div><small>قيمتها</small><b>${moneyM(mb.amount)}</b></div></div>`;
function booksTripView(a) {
  const mb = a.myBooks, open = a.status === 'الحجز مفتوح', st = a.booksStats;
  const close = a.booking_close ? Math.ceil((new Date(a.booking_close) - Date.now()) / 864e5) : null;
  return `<a href="#/trips" class="btn sm sec" style="display:inline-block;margin-bottom:10px;text-decoration:none">→ الأنشطة</a>
  <div class="dt-hero"><div class="dt-badge">${mb ? '✓ حجزت' : open ? '🟢 الحجز مفتوح' : esc(a.status)}</div><h1>${esc(a.title)}</h1>
    <div class="dt-chips"><span>📚 حجز كتب الترم الثاني</span>${open && close != null && close >= 0 ? `<span>⏳ ${close ? `باقي ${numAr(close)} يوم على غلق المرحلة` : 'آخر يوم في المرحلة'}</span>` : ''}</div></div>
  ${a.description ? `<details class="card dt-about"><summary>ℹ️ عن المبادرة</summary><p>${esc(a.description)}</p></details>` : ''}
  ${mb ? `<div class="card"><h2>📦 حجزي من الكتب</h2>${booksSum(mb)}${booksPhases(mb)}
      <div style="margin-top:12px">${booksBtn('📚 تفاصيل حجزي في منصة الكتب ‹', 'sec block')}</div></div>`
    : `<div class="card dt-none"><i>📚</i><b>${open ? 'لم تحجز كتبك بعد' : 'لم تحجز في هذه المبادرة'}</b><small>${open ? 'الحجز والسداد والاستلام من منصة الكتب — قد يكون على أكثر من مرحلة.' : 'تابع الإشعارات لفتح المرحلة التالية.'}</small>${open ? `<div style="margin-top:10px">${booksBtn()}</div>` : ''}</div>`}
  ${st ? `<div class="card"><h2>📊 المبادرة (للإدارة)</h2><div class="dt-sum"><div><small>أعضاء حجزوا</small><b>${numAr(+st.members)}</b></div><div><small>كتب</small><b>${numAr(+st.books)}</b></div><div class="ok"><small>سُلّمت</small><b>${numAr(+st.delivered)}</b></div></div>
      ${(st.phases || []).map(p => kvh(`${esc(p.name)} <small class="muted">(${esc(BK_PH_ST[p.status] || p.status)})</small>`, `${numAr(+p.members)} عضو · ${numAr(+p.books)} كتاب · سُلّم ${numAr(+p.delivered)}${+p.carried ? ' · مرحّل ' + numAr(+p.carried) : ''}`)).join('')}</div>` : ''}`;
}
function tripView() {
  const a = S.trip; if (!a) return '';
  if (a.books) return booksTripView(a);
  if (['انتهى', 'مغلق'].includes(a.status)) return doneTripView(a);
  const mb = a.myBooking, fam = (S.me.profile && S.me.profile.family) || [];
  const prices = (a.prices || []).map(p => kvh(`${esc(p.label)} <small class="muted">(${esc(p.applies_to)}${p.max_age != null ? ' حتى ' + p.max_age + ' سنة' : ''}${p.takes_seat ? '' : ' · بدون كرسي'})</small>`,
    p.applies_to !== 'المرافق' && a.eligible !== false && +p.member_price < +p.full_price ? `${moneyM(p.member_price)} <s class="was" title="السعر قبل دعم النقابة">${moneyM(p.full_price)}</s>` : moneyM(p.full_price))).join('');
  const pol = (mb ? mb.cancelPolicy : a.cancel_policy) || [];
  return `<a href="#/trips" class="btn sm sec" style="display:inline-block;margin-bottom:10px;text-decoration:none">→ الأنشطة</a>
  <div class="card"><h2>🚌 ${esc(a.title)}<span class="sp"></span><span class="pill">${esc(a.status)}</span></h2>
    ${kvh('الموعد', dt(a.start_date))}${a.location ? kvh('المكان', esc(a.location)) : ''}${kvh('المقاعد المتاحة', `${a.seatsLeft} من ${a.capacity}`)}
    ${a.decision && govVis() ? kvh('القرار', esc(a.decision.decision_no)) : ''}${a.description ? `<p>${esc(a.description)}</p>` : ''}
    ${a.open_to_retired ? '<div class="alert">👴 هذا النشاط مفتوح لأصحاب المعاش بسعر العضو.</div>' : ''}
    ${can('activities.manage') ? `<button class="btn sm ${a.open_to_retired ? 'gold' : 'sec'}" type="button" data-act="actRetired">${a.open_to_retired ? '✓ مفتوح لأصحاب المعاش — اضغط للإغلاق' : '👴 فتح النشاط لأصحاب المعاش'}</button>` : ''}
    ${a.eligible === false ? '<div class="alert warn">بتشارك بالسعر الكامل — الدعم لأعضاء النقابة العامة النشطين.</div>' : ''}</div>
  ${a.decision && govVis() ? `<div class="card dt-dec"><small>📜 سند النشاط — قرار مجلس الإدارة رقم ${esc(a.decision.decision_no)}</small>${a.decision.text ? `<div>${esc(a.decision.text)}</div>` : ''}</div>` : ''}
  ${(a.program || []).length ? `<div class="card"><h2>🗓️ البرنامج</h2><div class="tl">${a.program.map(x => `<div class="it"><b>${esc(x.time || '')}</b>${esc(x.text || x)}</div>`).join('')}</div></div>` : ''}
  <div class="card"><h2>💵 الأسعار للفرد</h2>${prices}<div class="muted" style="margin-top:6px">حد المرافقين: ${a.max_companions} · مهلة السداد بعد الحجز: ${a.hold_hours} ساعة</div></div>
  <div class="card"><h2>↩️ الإلغاء والاسترداد</h2>${pol.map(x => kvh(+x.days_before ? `قبل الموعد بـ ${x.days_before} أيام أو أكثر` : 'أقل من ذلك', x.refund_pct + '%')).join('')}
    <div class="muted">لو النشاط اتلغى من النقابة: استرداد كامل.</div></div>
  ${mb ? myBookingCard(mb, a) : a.status === 'الحجز مفتوح' && (can('activities.book.self') || (a.open_to_retired && S.me.profile && (S.me.profile.person || {}).member_state === 'معاش')) ? `<div class="card"><h2>🎫 احجز</h2><form id="bkf">
      <div class="muted">أنت محجوز تلقائياً. اختار مين جاي معاك:</div>
      ${fam.map(f => `<label class="f row"><input type="checkbox" name="fam" value="${f.id}"> ${esc(f.full_name)} <small class="muted">(${esc(f.relation)}${f.birth_date ? ' · ' + ageOf(f.birth_date) : ''})</small></label>`).join('')
        || '<div class="muted">سجّل أسرتك في «أسرتي» علشان تختارهم هنا.</div>'}
      <b style="display:block;margin-top:8px">مرافقين من خارج الأسرة</b><div id="comps"></div>
      ${a.max_companions ? '<button class="btn sm sec" type="button" data-act="compAdd">+ مرافق</button>' : ''}
      <div id="ferr"></div><button class="btn block" style="margin-top:12px" type="submit">تأكيد الحجز</button></form></div>` : ''}
  ${a.whatsapp_link && mb ? `<a class="card" style="display:block;text-decoration:none" href="${esc(a.whatsapp_link)}" target="_blank" rel="noopener">💬 جروب الرحلة على واتساب</a>` : ''}
  ${can('activities.manage') ? `<a class="btn" style="display:block;text-align:center;text-decoration:none" href="#/actadmin/${a.id}">⚙️ إدارة النشاط</a>` : ''}`;
}
// المدفوع = المحصّل بالصندوق + المحصّل مباشرة خارج الصندوق؛ والأسماء المؤقتة للبيانات التاريخية تُعرض كـ«غير مسجّل الاسم»
const bkPaidAll = b => (+b.paid || 0) + (+b.direct_paid || 0);
const bkRest = b => Math.max(0, (+b.total || 0) - bkPaidAll(b));
const bkPName = n => /^(فرد أسرة|مرافق) \d+$/.test(n || '') ? `<span class="muted">${esc(n.replace(/ \d+$/, ''))} — غير مسجّل الاسم</span>` : esc(n);
const bkPPrice = p => +p.price ? (+p.full_price > +p.price ? `<s class="was" title="السعر قبل دعم النقابة">${moneyM(p.full_price)}</s> ` : '') + moneyM(p.price) : '<em>معفى</em>';
// أفراد الحجز وماليّاته — مشتركة بين صفحة النشاط و«شاركت فيها» حتى تتطابق الأرقام والأسماء
function bkPaxSum(mb) {
  const ppl = mb.people || [], cnt = f => ppl.filter(f).length;
  const isMem = p => /^العضو/.test(p.relation || ''), isComp = p => p.relation === 'مرافق';
  return `<div class="dt-pax">${ppl.map(p => `<div class="dt-p ${isMem(p) ? 'm' : isComp(p) ? 'c' : 'f'}"><span class="dt-av">${isMem(p) ? '👤' : isComp(p) ? '🧳' : '👪'}</span>
        <div class="dt-pn"><b>${bkPName(p.full_name)}</b><small>${esc(p.relation || '')}${p.seat_no ? ' · كرسي ' + p.seat_no : ''}${p.notes ? ' · 🎫 ' + esc(p.notes) : ''}</small></div><span class="dt-pp">${bkPPrice(p)}</span></div>`).join('')}</div>
      ${ppl.length > 1 ? `<div class="dt-legend">${[['m', 'عضو', cnt(isMem)], ['f', 'أسرة', cnt(p => !isMem(p) && !isComp(p))], ['c', 'مرافق', cnt(isComp)]].filter(x => x[2]).map(x => `<span class="${x[0]}">${x[1]} ${numAr(x[2])}</span>`).join('')}</div>` : ''}
      <div class="dt-sum">${+mb.subsidy ? `<div class="was"><small>قبل الدعم</small><b>${moneyM(+mb.total + +mb.subsidy)}</b></div><div class="g"><small>دعم النقابة</small><b>${moneyM(mb.subsidy)}</b></div>` : ''}<div><small>المطلوب</small><b>${moneyM(mb.total)}</b></div>
        <div class="ok"><small>المدفوع</small><b>${moneyM(bkPaidAll(mb))}</b></div>${bkRest(mb) > 0.01 ? `<div class="bad"><small>المتبقي</small><b>${moneyM(bkRest(mb))}</b></div>` : ''}</div>
      ${+mb.direct_paid > 0 ? `<div class="muted" style="font-size:12px;margin-top:6px">منه ${moneyM(mb.direct_paid)} سُدّد مباشرة خارج صندوق النقابة.</div>` : ''}`;
}
function doneTripView(a) {
  const mb = a.myBooking, closed = a.status === 'مغلق', used = Math.max((+a.capacity || 0) - (+a.seatsLeft || 0), 0);
  const pd = d => esc(String(d || '').slice(0, 10).replace(/-/g, '/'));
  const sups = a.supervisors || [], staffView = isStaff() || can('activities.manage');
  const myCard = mb ? (() => {
    const ppl = mb.people || [];
    return `<div class="card dt-my"><div class="dt-my-h"><div><small>حجزي</small><b class="dt">${esc(mb.booking_no)}</b></div>${bkPill(mb.status)}</div>
      ${bkPaxSum(mb)}
      ${ppl.length > 1 ? `<button class="btn sec block" style="margin-top:12px" data-act="famLink" data-id="${mb.id}">👨‍👩‍👧 ربط أفراد أسرتي بالحجز${ppl.some(famPh) ? ` <small>(${numAr(ppl.filter(famPh).length)} غير مربوط)</small>` : ''}</button>` : ''}
      <button class="btn sec block" style="margin-top:8px" data-act="bkPrint">🖨️ طباعة إيصال الحجز</button></div>`;
  })() : `<div class="card dt-none"><i>📭</i><b>لم تشارك في هذا النشاط</b><small>${closed ? 'تم تنفيذ النشاط وإغلاق الحجز' : 'انتهى النشاط'} — تابع «الأنشطة المفتوحة للحجز» لتشارك في القادم.</small><a class="btn sm" href="#/trips" style="text-decoration:none;margin-top:10px">🚌 الأنشطة المتاحة</a></div>`;
  return `<a href="#/trips" class="btn sm sec" style="display:inline-block;margin-bottom:10px;text-decoration:none">→ الأنشطة</a>
  <div class="dt-hero"><div class="dt-badge">${mb && mb.status !== 'ملغى' ? '✓ شاركت فيه' : '✅ انتهى النشاط'}</div>
    <h1>${esc(a.title)}</h1>
    <div class="dt-chips"><span>📅 <bdi>${pd(a.start_date)}${a.end_date && a.end_date !== a.start_date ? ' — ' + pd(a.end_date) : ''}</bdi></span>${a.location ? `<span>📍 ${esc(a.location)}</span>` : ''}
      ${staffView ? `<span>👥 ${numAr(used)} فرد</span>${closed ? '<span>🔒 مغلق</span>' : ''}` : ''}${a.decision && govVis() ? `<span>📜 قرار ${esc(a.decision.decision_no)}</span>` : ''}</div></div>
  ${a.description ? `<details class="card dt-about"><summary>ℹ️ عن النشاط</summary><p>${esc(a.description)}</p></details>` : ''}
  ${myCard}
  ${fbMemberCard()}
  ${sups.length ? `<div class="card"><h2>🧑‍✈️ مشرفو الرحلة</h2><div class="dt-sups">${sups.map(x => `<span class="dt-sup">${esc(x.full_name)}</span>`).join('')}</div></div>` : ''}
  ${a.decision && a.decision.text && govVis() ? `<div class="card dt-dec"><small>📜 سند النشاط — قرار ${esc(a.decision.decision_no)}</small><div>${esc(a.decision.text)}</div></div>` : ''}
  ${can('activities.manage') ? `<a class="btn" style="display:block;text-align:center;text-decoration:none" href="#/actadmin/${a.id}">⚙️ إدارة النشاط</a>` : ''}`;
}
// تقييم النشاط بعد انتهائه (ACT_FEEDBACK) — للمشارك فقط خلال 30 يوماً
function fbMemberCard() {
  const f = S.tripFb; if (!f || (!f.canRate && !f.mine)) return '';
  const cur = S.fbPick || (f.mine && f.mine.rating) || 0;
  const stars = [1, 2, 3, 4, 5].map(n => `<button type="button" class="fb-star ${n <= cur ? 'on' : ''}" data-fbstar="${n}" aria-label="${n} من 5" ${f.canRate ? '' : 'disabled'}>★</button>`).join('');
  return `<div class="card fb-card"><h2>⭐ ${f.mine ? 'تقييمك للنشاط' : 'قيّم النشاط'}</h2>
    <div class="fb-stars" role="group" aria-label="التقييم">${stars}</div>
    ${f.canRate ? `<textarea id="fbComment" maxlength="500" rows="2" placeholder="رأيك أو اقتراحك (اختياري)">${esc((f.mine && f.mine.comment) || '')}</textarea>
      <button class="btn block" style="margin-top:8px" data-act="fbSave">${f.mine ? 'تحديث التقييم' : 'إرسال التقييم'}</button>
      <small class="muted">التقييم يظهر للإدارة بدون اسمك.</small>` : (f.mine && f.mine.comment ? `<p class="muted">${esc(f.mine.comment)}</p>` : '')}</div>`;
}
function myBookingCard(b, a) {
  return `<div class="card"><h2>🎫 حجزي <span class="dt">${esc(b.booking_no)}</span><span class="sp"></span>${bkPill(b.status)}</h2>
    ${b.status === 'قائمة انتظار' ? `<div class="alert warn">أنت رقم ${b.waitlistNo} في قائمة الانتظار — هيتأكد لك تلقائياً لو فضي مكان.</div>` : ''}
    ${b.status === 'بانتظار السداد' && b.hold_until ? `<div class="alert warn">ادفع قبل ${dt(String(b.hold_until).slice(0, 16).replace('T', ' '))} وإلا الحجز يسقط ويروح للمنتظرين.</div>` : ''}
    ${b.people.map(p => kvh(`${bkPName(p.full_name)} <small class="muted">(${esc(p.relation)}${p.seat_no ? ' · كرسي ' + p.seat_no : ''}${p.notes ? ' · 🎫 ' + esc(p.notes) : ''})</small>`, bkPPrice(p))).join('')}
    ${kvh('<b>الإجمالي</b>', `<b>${moneyM(b.total)}</b>`)}${+b.subsidy ? kvh('دعم النقابة', moneyM(b.subsidy)) : ''}${kvh('المدفوع', moneyM(bkPaidAll(b)) + (+b.direct_paid > 0 ? ' <small class="muted">(منه مباشر ' + moneyM(b.direct_paid) + ')</small>' : ''))}${bkRest(b) > 0.01 ? kvh('المتبقي', `<b class="bad-t">${moneyM(bkRest(b))}</b>`) : ''}
    ${['مؤكد', 'بانتظار السداد', 'قائمة انتظار'].includes(b.status) ? `<div class="muted" style="margin-top:6px">لو ألغيت دلوقتي: تسترد ${b.refundPctNow}% من المدفوع.</div>
      <button class="btn bad block" style="margin-top:8px" data-act="myCancel" data-id="${b.id}">إلغاء الحجز</button>` : ''}
    ${b.people.length > 1 && b.status !== 'ملغى' ? `<button class="btn sec block" style="margin-top:8px" data-act="famLink" data-id="${b.id}">👨‍👩‍👧 ربط أفراد أسرتي بالحجز</button>` : ''}
    <button class="btn sec block" style="margin-top:8px" data-act="bkPrint">🖨️ طباعة إيصال الحجز</button></div>`;
}
// مقعد «فرد أسرة N» لم يُربط بعد بفرد مسجّل في ملف العضو
const famPh = p => !p.family_member_id && /^فرد أسرة \d+$/.test(p.full_name || '');
// ───────── شاشة الأنشطة للعضو (#/trips): مفتوحة للحجز · شاركت فيها (تفاصيل بالضغط) · سابقة لم أشارك فيها (اسم وتاريخ فقط) ─────────
function memberActsView() {
  const today = new Date().toISOString().slice(0, 10), acts = S.acts || [];
  const bkOf = {}; (S.myBk || []).filter(b => b.status !== 'ملغى' && b.activity).forEach(b => { bkOf[b.activity.id] = b; });
  const cxl = a => a.status === 'ملغى';
  const mine = acts.filter(a => !cxl(a) && (bkOf[a.id] || a.myStatus));
  const open = acts.filter(a => a.status === 'الحجز مفتوح' && !actIsPast(a) && !cxl(a)).sort((a, b) => String(a.start_date).localeCompare(String(b.start_date)));
  const soon = acts.filter(a => !actIsPast(a) && !open.includes(a) && !mine.includes(a) && a.status !== 'مسودة');
  const missed = acts.filter(a => actIsPast(a) && !mine.includes(a) && a.status !== 'مسودة').sort((a, b) => String(b.start_date).localeCompare(String(a.start_date)));
  const mineSorted = [...mine].sort((a, b) => (actIsPast(a) - actIsPast(b)) || (actIsPast(a) ? String(b.start_date).localeCompare(String(a.start_date)) : String(a.start_date).localeCompare(String(b.start_date))));
  const n0 = v => Number(v || 0).toLocaleString('ar-EG', { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: false });
  const day = d => `<div class="ma-day"><b>${numAr(+String(d || '').slice(8, 10)) || '—'}</b><span>${ACT_MON_M[+String(d || '').slice(5, 7) - 1] || ''}</span><small dir="ltr">${String(d || '').slice(0, 4)}</small></div>`;
  const daysTo = d => Math.round((new Date(String(d).slice(0, 10)) - new Date(today)) / 864e5);
  const until = a => { const n = daysTo(a.start_date); return n > 1 ? `بعد ${numAr(n)} يوم` : n === 1 ? 'غداً' : n === 0 ? 'اليوم' : ''; };
  const left = a => { if (!a.booking_close) return ''; const ms = new Date(a.booking_close) - Date.now(); if (ms <= 0) return '';
    const d = Math.floor(ms / 864e5), h = Math.floor(ms / 36e5) % 24; return `<span class="ma-tag warn">⏳ ${d ? `باقي ${numAr(d)} يوم` : `باقي ${numAr(h || 1)} ساعة`} على غلق الحجز</span>`; };
  const booksOpen = a => { const mb = a.myBooks;
    return `<div class="ma-open" data-trip="${a.id}">${day(a.start_date)}
      <div class="ma-body"><div class="ma-kind">📚 مبادرة الكتب</div><h3>${esc(a.title)}</h3>
        <div class="ma-meta"><span>حجز كتب الترم الثاني لأبناء الأعضاء</span></div>
        <div class="ma-tags">${left(a)}</div>
        <div class="ma-cta">${mb ? `<span class="ma-booked">✓ حجزت ${numAr(+mb.books)} كتاب</span><span class="ma-go">التفاصيل ‹</span>` : booksBtn()}</div></div></div>`; };
  const openCard = a => { if (a.books) return booksOpen(a); const used = Math.max((+a.capacity || 0) - (+a.seatsLeft || 0), 0), pct = +a.capacity ? Math.min(100, Math.round(used / a.capacity * 100)) : 0, b = bkOf[a.id];
    return `<div class="ma-open" data-trip="${a.id}">${day(a.start_date)}
      <div class="ma-body"><div class="ma-kind">${esc(a.kind || 'نشاط')}</div><h3>${esc(a.title)}</h3>
        <div class="ma-meta">${a.location ? `<span>📍 ${esc(a.location)}</span>` : ''}${a.end_date && a.end_date !== a.start_date ? `<span>🗓️ حتى ${dt(a.end_date)}</span>` : ''}</div>
        <div class="ma-tags">${a.memberPrice != null ? `<span class="ma-tag ok">💳 للعضو من ${moneyM(a.memberPrice)}</span>` : ''}${+a.seatsLeft > 0 && +a.seatsLeft <= 5 ? `<span class="ma-tag hot">🔥 آخر ${numAr(a.seatsLeft)} مقاعد</span>` : ''}${left(a)}</div>
        ${+a.capacity ? `<div class="ma-seat"><i><em style="width:${pct}%"></em></i><small>${+a.seatsLeft ? `${numAr(a.seatsLeft)} مقعد متاح من ${numAr(a.capacity)}` : b || a.myStatus ? 'اكتمل العدد' : 'اكتمل العدد — سجّل في قائمة الانتظار'}</small></div>` : ''}
        <div class="ma-cta">${b || a.myStatus ? `<span class="ma-booked">✓ حجزت — ${esc((b && b.status) || a.myStatus)}</span><span class="ma-go">التفاصيل ‹</span>` : '<span class="btn sm gold">احجز الآن ‹</span>'}</div></div></div>`; };
  const booksMine = a => { const mb = a.myBooks || {}, past = actIsPast(a);
    return `<details class="ma-mine${past ? ' past' : ''}"><summary>${day(a.start_date)}
        <div class="ma-sum">${past ? '' : '<small>📚 حجز كتب جارٍ</small>'}<b>${esc(a.title)}</b><span>${numAr(+mb.books || 0)} كتاب · استلمت ${numAr(+mb.delivered || 0)}${+mb.remaining && !past ? ` <em class="ma-due">متبقٍ ${numAr(+mb.remaining)} كتاب</em>` : ''}</span></div><i class="ma-car">▾</i></summary>
      <div class="ma-det">${booksSum(mb)}${booksPhases(mb)}
        <div class="ma-acts"><a class="btn sm sec" href="#/trip/${a.id}" style="text-decoration:none">صفحة المبادرة ‹</a>${booksBtn('📚 منصة الكتب ‹', 'sec')}</div></div></details>`; };
  const mineItem = a => { if (a.books) return booksMine(a); const b = bkOf[a.id], past = actIsPast(a), rest = b ? bkRest(b) : 0;
    return `<details class="ma-mine${past ? ' past' : ''}"><summary>${day(a.start_date)}
        <div class="ma-sum">${past ? '' : `<small>● حجز قادم${until(a) ? ' · ' + until(a) : ''}</small>`}<b>${esc(a.title)}</b><span>${a.location ? `📍 ${esc(a.location)}` : ''}${!past && rest > 0.01 ? ` <em class="ma-due">متبقٍ ${n0(rest)}</em>` : ''}</span></div>
        ${past && ((b && b.status) || a.myStatus) !== 'ملغى' ? '' : bkPill((b && b.status) || a.myStatus)}<i class="ma-car">▾</i></summary>
      <div class="ma-det">${b && b.status === 'قائمة انتظار' ? `<div class="alert warn">أنت ${b.waitlistNo ? `رقم ${numAr(b.waitlistNo)} ` : ''}في قائمة الانتظار — هيتأكد حجزك تلقائياً لو فضي مكان.</div>` : ''}
        ${b && b.status === 'بانتظار السداد' && b.hold_until ? `<div class="alert warn">⏳ ادفع قبل ${dt(String(b.hold_until).slice(0, 16).replace('T', ' '))} وإلا يسقط الحجز.</div>` : ''}${b ? `
        <div class="ma-kv"><span>رقم الحجز</span><b class="dt" dir="rtl" style="unicode-bidi:plaintext">${esc(b.booking_no)}</b></div>
        <div class="ma-kv"><span>التاريخ</span><b>${dt(a.start_date)}${a.end_date && a.end_date !== a.start_date ? ' — ' + dt(a.end_date) : ''}</b></div>
        ${bkPaxSum(b)}`
        : `<div class="muted">التفاصيل في صفحة النشاط.</div>`}
        <div class="ma-acts"><a class="btn sm sec" href="#/trip/${a.id}" style="text-decoration:none">صفحة النشاط ‹</a>${!past ? `<button type="button" class="btn sm sec" data-act="maIcs" data-id="${a.id}">📅 أضف لتقويمي</button>` : ''}</div></div></details>`; };
  const byYear = {}; missed.forEach(a => { const y = String(a.start_date || '').slice(0, 4) || '—'; (byYear[y] = byYear[y] || []).push(a); });
  return `<div class="tkh ma-hero"><div class="tkh-bg"></div>
      <div class="tkh-top"><span class="tkh-ic">🚌</span><div><h2>الأنشطة والرحلات</h2><small>احجز لك ولأسرتك، وتابع ما شاركت فيه</small></div></div>
      <div class="tkh-ks"><div><b>${numAr(open.length)}</b><small>مفتوح للحجز</small></div><div><b>${numAr(mine.length)}</b><small>شاركت فيه</small></div><div><b>${numAr(missed.length)}</b><small>لم تشارك فيه</small></div></div>
      <a class="ma-hlink" href="#/mytrips">🎫 حجوزاتي والسداد ‹</a></div>
    <div class="act-sec"><h3>🟢 مفتوحة للحجز الآن <small>${numAr(open.length)}</small></h3>
      ${open.length ? `<div class="ma-grid">${open.map(openCard).join('')}</div>` : '<div class="tk-empty"><i>🧭</i><b>لا توجد أنشطة مفتوحة للحجز حالياً</b><small class="muted">هيوصلك إشعار أول ما يتفتح حجز جديد</small></div>'}
      ${soon.length ? `<div class="ma-soon"><b>قريباً</b>${soon.map(a => `<span data-trip="${a.id}">${esc(a.title)} <small>${dt(a.start_date)}</small>${cxl(a) ? ' <em class="ma-cx">ملغى</em>' : ''}</span>`).join('')}</div>` : ''}</div>
    <div class="act-sec"><h3>🎫 أنشطة شاركت فيها <small>${numAr(mine.length)}</small></h3>
      ${mineSorted.map(mineItem).join('') || '<div class="tk-empty"><i>🌱</i><b>لم تشترك في أي نشاط بعد</b><small class="muted">اختار من الأنشطة المفتوحة فوق</small></div>'}</div>
    ${missed.length ? `<div class="act-sec"><h3>🗓️ أنشطة سابقة لم تشارك فيها أو ملغاة <small>${numAr(missed.length)}</small></h3>
      <div class="ma-past${missed.length > 8 && !S.maPastAll ? ' clip' : ''}">${Object.keys(byYear).sort().reverse().map(y => `<div class="ma-yr"><em>${esc(y)}</em><ul>${byYear[y].map(a => `<li><span>${esc(a.title)}${cxl(a) ? ` <em class="ma-cx">ملغى${a.myStatus || (S.myBk || []).some(b => b.activity && b.activity.id === a.id) ? ' · كنت مسجّلاً' : ''}</em>` : ''}</span><time>${dt(a.start_date)}</time></li>`).join('')}</ul></div>`).join('')}</div>
      ${missed.length > 8 ? `<button type="button" class="ma-more" data-act="maPastAll">${S.maPastAll ? 'إخفاء ▴' : `عرض الكل (${numAr(missed.length)}) ▾`}</button>` : ''}</div>` : ''}`;
}
// ملف تقويم (.ics) لنشاط قادم: يُفتح في تقويم الموبايل مع تذكير قبلها بيوم
function actIcs(a) {
  const d = x => String(x || '').slice(0, 10).replace(/-/g, ''), end = new Date(String(a.end_date || a.start_date).slice(0, 10)); end.setDate(end.getDate() + 1);
  const t = s => String(s || '').replace(/[\\,;]/g, m => '\\' + m).replace(/\n/g, '\\n');
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//nekaba//ar', 'BEGIN:VEVENT', `UID:${a.id}@nekaba`, `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').slice(0, 15)}Z`,
    `DTSTART;VALUE=DATE:${d(a.start_date)}`, `DTEND;VALUE=DATE:${end.toISOString().slice(0, 10).replace(/-/g, '')}`, `SUMMARY:${t(a.title)}`, a.location ? `LOCATION:${t(a.location)}` : '',
    `DESCRIPTION:${t('نشاط النقابة — ' + (a.kind || ''))}`, 'BEGIN:VALARM', 'TRIGGER:-P1D', 'ACTION:DISPLAY', `DESCRIPTION:${t(a.title)}`, 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].filter(Boolean).join('\r\n');
}
const ACT_MON_M = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
function myTripsView() {
  const all = (S.myBk || []).filter(b => b.status !== 'ملغى' && b.activity);
  const past = all.filter(b => actIsPast(b.activity)), cur = all.filter(b => !past.includes(b));
  const sum = f => all.reduce((x, b) => x + f(b), 0), n0 = v => Number(v || 0).toLocaleString('ar-EG', { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: false });
  const tot = { n: all.length, ppl: sum(b => (b.people || []).length), sub: sum(b => +b.subsidy || 0), paid: sum(bkPaidAll), rest: sum(bkRest) };
  const isMem = p => /^العضو/.test(p.relation || ''), isComp = p => p.relation === 'مرافق';
  const card = b => {
    const a = b.activity, d = String(a.start_date || ''), ppl = b.people || [], isPast = past.includes(b);
    const need = +b.total || 0, pd = bkPaidAll(b), rest = bkRest(b), pct = need ? Math.min(100, Math.round(pd / need * 100)) : 100;
    const sup = ppl.some(p => /مشرف/.test(p.relation || ''));
    const grp = [['m', '👤', ppl.filter(isMem).length, 'عضو'], ['f', '👪', ppl.filter(p => !isMem(p) && !isComp(p)).length, 'أسرة'], ['c', '🧳', ppl.filter(isComp).length, 'مرافق']].filter(x => x[2]);
    return `<div class="tk${isPast ? ' past' : ''}" data-trip="${a.id}">
      <div class="tk-hd"><div class="tk-day"><b>${+d.slice(8, 10) || ''}</b><span dir="ltr">${d.slice(0, 4)}/${d.slice(5, 7)}</span></div>
        <div class="tk-ttl"><small>${isPast ? '✓ نشاط منتهٍ' : '● حجز قادم'}${sup ? ' · 🧑‍✈️ مشرف الرحلة' : ''}</small><h3>${esc(a.title)}</h3>${a.location ? `<span>📍 ${esc(a.location)}</span>` : ''}</div></div>
      <div class="tk-cut"><i></i><span></span><i></i></div>
      <div class="tk-bd">
        <div class="tk-ppl">${grp.map(([c, i, n, l]) => `<div class="tk-g ${c}"><em>${i}</em><b>${numAr(n)}</b><small>${l}</small></div>`).join('')}</div>
        <div class="tk-ring" style="--p:${pct}"><div><b>${numAr(pct)}٪</b><small>مسدّد</small></div></div>
      </div>
      <div class="tk-mn"><div><small>المطلوب</small><b>${n0(need)}</b></div>${+b.subsidy ? `<div class="g"><small>دعم النقابة</small><b>${n0(b.subsidy)}</b></div>` : ''}<div class="ok"><small>المدفوع</small><b>${n0(pd)}</b></div>${rest > 0.01 ? `<div class="bad"><small>المتبقي</small><b>${n0(rest)}</b></div>` : ''}</div>
      <div class="tk-ft"><span class="dt" dir="rtl" style="unicode-bidi:plaintext">${esc(b.booking_no)}</span>${bkPill(b.status)}<span class="tk-go">التفاصيل ‹</span></div></div>`;
  };
  return `<a href="#/trips" class="btn sm sec" style="display:inline-block;margin-bottom:10px;text-decoration:none">→ الأنشطة</a>
    <div class="tkh"><div class="tkh-bg"></div>
      <div class="tkh-top"><span class="tkh-ic">🎫</span><div><h2>حجوزاتي</h2><small>رحلاتك وأنشطتك ومتابعة السداد</small></div></div>
      <div class="tkh-big"><small>إجمالي ما قدّمته لك النقابة من دعم</small><b>${n0(tot.sub)}</b></div>
      <div class="tkh-ks"><div><b>${numAr(tot.n)}</b><small>حجز</small></div><div><b>${numAr(tot.ppl)}</b><small>فرد شارك</small></div>
        <div class="${tot.rest > 0.01 ? 'bad' : 'ok'}"><b>${tot.rest > 0.01 ? n0(tot.rest) : '✓'}</b><small>${tot.rest > 0.01 ? 'متبقٍ عليك' : 'لا مستحقات عليك'}</small></div></div></div>
    <div class="act-sec"><h3>🟢 حجوزات قادمة <small>${numAr(cur.length)}</small></h3>${cur.map(card).join('') || '<div class="tk-empty"><i>🧭</i><b>لا توجد حجوزات قادمة</b><a class="btn sm" href="#/trips">تصفّح الأنشطة المفتوحة</a></div>'}</div>
    ${dvbMyTripsHTML()}
    <div class="act-sec"><h3>✅ أنشطة شاركت فيها <small>${numAr(past.length)}</small></h3>${past.map(card).join('') || '<div class="tk-empty"><i>🌱</i><b>لم تشارك في أنشطة سابقة بعد</b></div>'}</div>`;
}

// ───────── المصايف ─────────
const SUM_ST = { 'مؤكد': 'ok', 'منتهٍ': 'ok', 'بانتظار السداد': 'warn', 'احتياطي': 'warn', 'مقدَّم': '', 'معتذر': 'bad', 'ملغى': 'bad', 'لم يُقبل': 'bad' };
const sumPill = st => `<span class="pill ${SUM_ST[st] || ''}">${esc(st)}</span>`;
const back = (h, t) => `<a href="${h}" class="btn sm sec" style="display:inline-block;margin-bottom:10px;text-decoration:none">→ ${t}</a>`;
function summerListView() {
  return `${can('summer.manage') ? '<div class="card row"><button class="btn" data-act="sumNew">+ موسم جديد</button></div>' : ''}
  <div class="card list">${(S.seasons || []).map(s => `<div class="li" data-season="${s.id}" style="cursor:pointer"><div class="nm"><b>🏖️ ${esc(s.title)}</b>
      <span class="muted">${s.start ? 'من ' + dt(s.start) + ' · ' : ''}التوزيع: ${esc(s.method)}${s.apply_close ? ' · آخر تقديم ' + dt(String(s.apply_close).slice(0, 10)) : ''}</span></div>
      <div style="text-align:left"><span class="pill">${esc(s.status)}</span>${s.myStatus ? '<br>' + sumPill(s.myStatus) : ''}</div></div>`).join('') || '<div class="empty">لا توجد مواسم حالياً</div>'}</div>`;
}
const unitLbl = u => u ? `${esc(u.resort)} — ${esc(u.unit_type)} ${esc(u.code)} (${u.beds} سراير)` : '';
function sumAppCard(ap, mine) {
  const pend = ap.status === 'بانتظار السداد';
  return `<div class="card"><h2>📝 طلب ${esc(ap.app_no)}<span class="sp"></span>${sumPill(ap.status)}</h2>
    ${ap.status === 'مقدَّم' ? '<div class="alert">طلبك اتسجل — النتيجة بعد غلق التقديم والتوزيع.</div>' : ''}
    ${ap.status === 'احتياطي' ? `<div class="alert warn">أنت رقم ${ap.reserve_rank} في الاحتياطي — لو حد اعتذر هتتصعّد تلقائياً.</div>` : ''}
    ${pend && ap.hold_until ? `<div class="alert warn">اتقبلت! ادفع قبل ${dt(String(ap.hold_until).slice(0, 16).replace('T', ' '))} وإلا يسقط ويروح للاحتياطي.</div>` : ''}
    ${ap.unit ? kvh('الوحدة', unitLbl(ap.unit)) : ''}${ap.batch ? kvh('الفوج', `${esc(ap.batch.name)} <small class="muted">${dt(ap.batch.start_date)} ← ${dt(ap.batch.end_date)}</small>`) : ''}
    ${kvh('الأفراد', ap.family_size + ' <small class="muted">' + (ap.people || []).map(p => esc(p.full_name)).join('، ') + '</small>')}
    ${+ap.total ? kvh('<b>المطلوب</b>', `<b>${money(ap.total)}</b>`) + (+ap.subsidy ? kvh('دعم النقابة', money(ap.subsidy)) : '') + kvh('المدفوع', money(ap.paid)) : ''}
    ${ap.unit && +ap.unit.deposit ? kvh('تأمين يُدفع عند الاستلام ويُرد', money(ap.unit.deposit)) : ''}
    ${(ap.swaps || []).map(w => `<div class="alert">${w.mine ? 'طلبت' : 'طلب منك'} ${esc(w.kind)}${w.other_app ? ' مع ' + esc(w.other_app) : ''} — ${esc(w.status)}
      ${!w.mine && w.status === 'مطلوب' && mine ? `<div class="row" style="margin-top:6px"><button class="btn sm" data-act="swAccept" data-id="${w.id}" data-v="1">موافق</button><button class="btn sm bad" data-act="swAccept" data-id="${w.id}" data-v="0">رفض</button></div>` : ''}</div>`).join('')}
    ${mine ? `<div class="row" style="margin-top:8px">
      ${ap.status === 'مقدَّم' ? `<button class="btn sm bad" data-act="sumWithdraw" data-id="${ap.id}">سحب الطلب</button>` : ''}
      ${['بانتظار السداد', 'مؤكد', 'احتياطي'].includes(ap.status) && !(ap.handovers || []).length ? `<button class="btn sm bad" data-act="sumApolMy" data-id="${ap.id}">اعتذار (تسترد ${ap.refundPctNow}%)</button>` : ''}
      ${['بانتظار السداد', 'مؤكد'].includes(ap.status) && !(ap.handovers || []).length ? `<button class="btn sm sec" data-act="sumSwapMy" data-id="${ap.id}">طلب تبديل</button>` : ''}</div>` : ''}
    <details style="margin-top:8px"><summary class="muted">سجل الحركات (${(ap.events || []).length})</summary>
      ${(ap.events || []).map(e => kvh(esc(e.kind), `<small class="muted">${dt(String(e.at).slice(0, 10))}</small>`)).join('')}</details></div>`;
}
function seasonView() {
  const s = S.season; if (!s) return '';
  const my = s.myApp, open = s.status === 'التقديم مفتوح';
  const units = s.resorts.flatMap(r => r.units.filter(u => u.active).map(u => ({ ...u, resort: r.name })));
  return back('#/summer', 'المصايف') + `<div class="card"><h2>🏖️ ${esc(s.title)}<span class="sp"></span><span class="pill">${esc(s.status)}</span></h2>
    ${kvh('طريقة التوزيع', esc(s.method) + (s.method === 'أولوية لمن لم يستفد' ? ` <small class="muted">(خلال ${s.lookback_years} سنة)</small>` : ''))}
    ${s.apply_close ? kvh('آخر موعد للتقديم', dt(String(s.apply_close).slice(0, 10))) : ''}
    ${s.decision && govVis() ? kvh('القرار', esc(s.decision.decision_no)) : ''}
    ${s.lottery_hash ? `<div class="alert" style="font-size:12px;word-break:break-all">🎲 القرعة: البذرة المعلنة «${esc(s.lottery_seed)}» — مفتاح كل طلب = sha256(البذرة|رقم الطلب) بالترتيب التصاعدي.<br>بصمة النتيجة: ${esc(s.lottery_hash)}</div>` : ''}
    ${can('summer.manage') ? `<a class="btn sm gold" href="#/sumadmin/${s.id}" style="display:inline-block;margin-top:8px;text-decoration:none">⚙️ إدارة الموسم</a>` : ''}</div>
  <div class="card"><h2>📅 الأفواج</h2>${s.batches.map(b => kvh(esc(b.name), `${dt(b.start_date)} ← ${dt(b.end_date)}`)).join('')}</div>
  <div class="card"><h2>🏠 الوحدات</h2>${units.map(u => kvh(`${esc(u.resort)} — ${esc(u.unit_type)} ${esc(u.code)} <small class="muted">${u.beds} سراير</small>`,
      `${money(s.eligible === false ? u.full_price : u.member_price)}${+u.deposit ? ' <small class="muted">+ تأمين ' + Number(u.deposit) + '</small>' : ''}`)).join('')}
    ${s.eligible === false ? '<div class="muted">السعر الكامل (غير مستحق للدعم في تاريخ الموسم).</div>' : '<div class="muted">الأسعار للفوج بعد دعم النقابة.</div>'}</div>
  ${my ? sumAppCard(my, true) : open && S.me.profile ? `<div class="card"><h2>📝 قدّم طلبك</h2><form id="saf">
      <b>رتّب تفضيلاتك (حتى ${s.max_prefs})</b>
      ${Array.from({ length: s.max_prefs }, (_, i) => `<div class="row" data-pref style="margin:4px 0"><span>${i + 1}.</span>
        <select class="input" style="flex:2" name="batch_id"><option value="">— الفوج —</option>${s.batches.map(b => `<option value="${b.id}">${esc(b.name)} (${dt(b.start_date)})</option>`).join('')}</select>
        <select class="input" style="flex:2" name="resort_id"><option value="">أي مصيف</option>${s.resorts.map(r => `<option value="${r.id}">${esc(r.name)}</option>`).join('')}</select>
        <select class="input" style="flex:1" name="unit_type"><option value="">أي نوع</option>${options([...new Set(units.map(u => u.unit_type))], '', false)}</select></div>`).join('')}
      <b style="display:block;margin-top:8px">مين معاك من أسرتك؟</b>
      ${(S.me.profile.family || []).filter(f => f.active !== false).map(f => `<label class="row"><input type="checkbox" name="fam" value="${f.id}"> ${esc(f.full_name)} <small class="muted">(${esc(f.relation)})</small></label>`).join('') || '<div class="muted">لا أفراد في ملفك — ضيفهم من «أسرتي».</div>'}
      <div class="muted" style="margin-top:6px">الوحدة لازم تسع كل الأفراد (أكبر وحدة ${Math.max(...units.map(u => u.beds), 0)} سراير).</div>
      <div id="ferr"></div><button class="btn block" type="submit" style="margin-top:8px">تقديم الطلب</button></form></div>`
    : `<div class="card empty">${open ? 'التقديم للأعضاء فقط' : 'التقديم غير متاح الآن'}</div>`}`;
}

// ───────── منح المناسبات ─────────
const GRT_ST = { 'مصروف': 'ok', 'معتمد': 'ok', 'مستوفى': '', 'مقدَّم': '', 'ناقص مستندات': 'warn', 'مرفوض': 'bad', 'ملغى': 'bad' };
const grtPill = st => `<span class="pill ${GRT_ST[st] || ''}">${esc(st)}</span>`;
const canGrtAdmin = () => can('grants.review') || can('grants.approve') || can('treasury.cheque.issue');
function grantCard(g, admin) {
  const docs = g.docs || [];
  return `<div class="card"><h2>🎁 ${esc(g.type_name)} <small class="muted">${esc(g.req_no)}</small><span class="sp"></span>${grtPill(g.status)}</h2>
    ${admin ? kvh('العضو', `${esc(g.person.full_name)} <small class="muted">${esc(g.person.job_id || '')}</small>`) : ''}
    ${kvh('المستفيد', `${esc(g.subject_name || '')} <small class="muted">(${esc(g.subject_relation || '')})</small>`)}
    ${kvh('تاريخ الواقعة', dt(g.event_date))}${kvh('المبلغ', g.amount ? money(g.amount) : `<span class="muted">${admin ? 'يحدده المجلس' : 'يُحدَّد عند الاعتماد'}</span>`)}
    ${docs.length ? `<div style="margin-top:6px"><b>المستندات</b> ${admin && ['مقدَّم', 'ناقص مستندات', 'مستوفى'].includes(g.status) && can('grants.review')
      ? `<form data-docs="${g.id}">${docs.map((d, i) => `<label class="row"><input type="checkbox" name="d${i}" ${d.received ? 'checked' : ''}> ${esc(d.name)}</label>`).join('')}
         <button class="btn sm" style="margin-top:4px">حفظ المراجعة</button></form>`
      : docs.map(d => `<div>${d.received ? '✅' : '⏳'} ${esc(d.name)}</div>`).join('')}</div>` : ''}
    ${g.status === 'ناقص مستندات' && !admin ? '<div class="alert warn">سلّم أصل المستندات الناقصة لمكتب النقابة.</div>' : ''}
    ${g.reject_reason ? `<div class="alert bad">سبب الرفض: ${esc(g.reject_reason)}</div>` : ''}
    ${g.cheque ? kvh('الشيك', `${esc(g.cheque.cheque_no || 'بدون رقم')} — ${dt(g.cheque.issue_date)}`) : ''}
    ${g.decision && (admin || govVis()) ? kvh('القرار', esc(g.decision.decision_no)) : ''}${g.exception_note ? kvh('استثناء', esc(g.exception_note)) : ''}
    <div class="row" style="margin-top:8px">
      ${!admin && ['مقدَّم', 'ناقص مستندات', 'مستوفى'].includes(g.status) ? `<button class="btn sm bad" data-act="grtCancel" data-id="${g.id}">إلغاء الطلب</button>` : ''}
      ${admin && g.status === 'مستوفى' && can('grants.approve') ? `<button class="btn sm" data-act="grtApprove" data-id="${g.id}" data-amt="${g.amount || ''}">اعتماد</button>` : ''}
      ${admin && !['مصروف', 'مرفوض', 'ملغى'].includes(g.status) && can('grants.approve') ? `<button class="btn sm bad" data-act="grtReject" data-id="${g.id}">رفض</button>` : ''}
      ${admin && g.status === 'معتمد' && can('treasury.cheque.issue') ? `<button class="btn sm gold" data-act="grtPay" data-id="${g.id}">صرف شيك</button>` : ''}
      <button class="btn sm sec" data-grtprint="${g.id}">🖨️ طباعة الطلب</button><button class="btn sm sec" data-grtdocs="${g.id}">📎 المستندات</button></div>
    <div data-grtdocbox="${g.id}"></div></div>`;
}
// المستندات المطلوبة ديناميكياً من الخادم (grants.required_docs) حسب النوع وصلة المستفيد ونوع العضو
const _grtDocsCache = {};
async function grtReqDocs(type, relation, personId) {
  const k = [type, relation, personId || ''].join('|');
  if (!_grtDocsCache[k]) { const r = await call('GRT_REQ_DOCS', { type, relation, person_id: personId || undefined }); _grtDocsCache[k] = r.success ? (r.docs || []) : []; }
  return _grtDocsCache[k];
}
const grtDocsGuideHTML = (docs, deadline) => docs.length ? `<div class="grt-guide"><b>📋 تعليمات المستندات المطلوبة</b>
  <ol>${docs.map(d => `<li>${esc(d)}</li>`).join('')}</ol>${deadline ? `<small>يُقدَّم الطلب خلال ${numAr(deadline)} يوماً من تاريخ الواقعة.</small>` : ''}</div>` : '';
function calcGrantRate(t, rel, isBoard) {
  if (!t) return null;
  const rs = t.rates || [];
  const pick = rKey => rs.find(x => (x.relation || '') === (rKey || ''));
  if (isBoard && pick('عضو مجلس إدارة')) return { amount: +pick('عضو مجلس إدارة').amount, label: 'فئة عضو مجلس الإدارة (أو بموجب موافقة)' };
  if (rel && pick(rel)) return { amount: +pick(rel).amount, label: `صلة القرابة: ${rel}` };
  if (pick('')) return { amount: +pick('').amount, label: 'الفئة الافتراضية باللائحة' };
  return t.amount ? { amount: +t.amount, label: 'اللائحة المعتمدة' } : null;
}
// نموذج طلب منحة النقابة (#/grants/union) — pre: { type, rel } الحالة المختارة في صفحة الرعاية الاجتماعية
function grantsView(pre = {}) {
  const types = (S.grtTypes || []).filter(t => t.active !== false), fam = (S.me.profile && S.me.profile.family) || [], rel = pre.rel || 'العضو';
  const pick = fam.find(f => f.relation === rel), other = rel !== 'العضو' && !pick;
  return `${S.grtElig === false ? '<div class="alert warn">المنح لأعضاء النقابة العامة النشطين.</div>' : ''}
  ${S.grtIsBoard ? '<div class="alert ok" style="margin-bottom:10px">🏛️ <b>عضو مجلس إدارة:</b> تُطبَّق عليك فئة أعضاء مجلس الإدارة تلقائياً.</div>' : ''}
  <div class="card"><h2>📝 طلب صرف منحة من النقابة</h2><form id="gaf">
    <div class="grid2">
      <label class="f"><span>نوع المنحة</span><select class="input" name="type">${types.map(t => `<option value="${t.code}" ${t.code === pre.type ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}</select></label>
      <label class="f"><span>تاريخ الواقعة</span><input class="input" type="date" name="event_date" required></label>
    </div>
    <label class="f"><span>المستفيد / صاحب الواقعة</span><select class="input" name="who"><option value="self" data-rel="العضو">أنا (العضو نفسه)</option>
      ${fam.map(f => `<option value="${f.id}" data-rel="${esc(f.relation)}" ${pick && f.id === pick.id ? 'selected' : ''}>${esc(f.full_name)} (${esc(f.relation)})</option>`).join('')}<option value="other" ${other ? 'selected' : ''}>شخص آخر من الأسرة (اكتب اسمه وصلته)</option></select></label>
    <div class="grid2" id="gother" hidden><input class="input" name="subject_name" placeholder="الاسم بالكامل"><select class="input" name="subject_relation">${options(['أب', 'أم', 'زوج', 'زوجة', 'ابن', 'ابنة'], other ? rel : '', false)}</select></div>
    <div id="grtAmtBox" style="margin:8px 0"></div>
    <div id="gdocs"></div>
    <label class="f" style="margin-top:6px"><span>ملاحظات</span><input class="input" name="notes" placeholder="أي تفاصيل إضافية (اختياري)"></label>
    <div id="ferr"></div><button class="btn gold block" type="submit">تقديم الطلب للنقابة</button></form></div>`;
}

// ───────── الأجهزة (خدمة إعلان وحجز فقط — التقسيط والسداد مع المورد) ─────────
const DEV_ST = { 'مسلّم': 'ok', 'مؤكد': 'ok', 'مطلوب': 'warn', 'مرفوض': 'bad', 'ملغى': 'bad' };
const devPill = st => `<span class="pill ${DEV_ST[st] || ''}">${esc(st)}</span>`;
function devOrderCard(o, admin) {
  return `<div class="kv" style="display:block"><div class="row"><b style="flex:1">${admin ? esc(o.person.full_name) + ' <small class="muted">' + esc(o.person.job_id || '') + (o.person.phone ? ' · ' + esc(o.person.phone) : '') + '</small>' : (['عمرة', 'حج'].includes(o.offer.category) ? '🕋 ' : '📱 ') + esc(o.item.name)}</b>${devPill(o.status)}</div>
    <div class="muted">${admin ? esc(o.item.name) + ' · ' : ''}${esc(o.order_no)} · ${esc(o.method)}${o.months ? ' ' + o.months + ' شهر' : ''}${+o.travelers > 1 ? ' · ' + o.travelers + ' أفراد' : ''} · ${money(o.offer_price)}${o.notes ? ' · ' + esc(o.notes) : ''}</div>
    ${o.reject_reason ? `<div class="alert bad">${esc(o.reject_reason)}</div>` : ''}
    <div class="row" style="margin-top:4px">
      ${!admin && ['مطلوب', 'مؤكد'].includes(o.status) ? `<button class="btn sm bad" data-act="devCancel" data-id="${o.id}">إلغاء الحجز</button>` : ''}
      ${admin && o.status === 'مطلوب' ? `<button class="btn sm" data-act="devDecide" data-s="مؤكد" data-id="${o.id}">تأكيد</button>` : ''}
      ${admin && o.status === 'مؤكد' ? `<button class="btn sm gold" data-act="devDecide" data-s="مسلّم" data-id="${o.id}">اتسلّم</button>` : ''}
      ${admin && ['مطلوب', 'مؤكد'].includes(o.status) ? `<button class="btn sm bad" data-act="devDecide" data-s="مرفوض" data-id="${o.id}">رفض</button>` : ''}</div></div>`;
}
function devicesView() {
  const trip = S.devPage === 'umrah', cats = trip ? ['عمرة', 'حج'] : ['أجهزة'];
  const offers = (S.devOffers || []).filter(f => !Pilgrimage.read(f) && cats.includes(f.category || 'أجهزة') && (f.status === 'الطلب مفتوح' || f.myOrders.length));
  return `
  ${trip?Pilgrimage.list():''}
  ${offers.map(f => `<div class="card"><h2>${f.category === 'عمرة' || f.category === 'حج' ? '🕋' : '🛒'} ${esc(f.title)}<span class="sp"></span><span class="pill">${esc(f.status)}</span></h2>
      <div class="muted">${esc(f.supplier)}${f.contact ? ' · ' + esc(f.contact) : ''}${f.order_close ? ' · آخر حجز ' + dt(f.order_close) : ''}</div>
      ${f.notes ? `<div style="margin-top:6px">${esc(f.notes)}</div>` : ''}
      ${f.items.map(i => `<div class="kv" style="display:block"><div class="row"><b style="flex:1">${esc(i.name)}</b><b>${money(i.offer_price)}</b></div>
        <div class="muted">${i.market_price ? 'سعر السوق ' + Number(i.market_price).toLocaleString('ar-EG', { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: false }) + ' · ' : ''}تقسيط حتى ${i.max_months} شهر${i.left !== null && i.left !== undefined ? ' · متبقي ' + i.left : ''}${i.notes ? ' · ' + esc(i.notes) : ''}</div>
        ${f.status === 'الطلب مفتوح' && !f.myOrders.some(o => o.item_id === i.id) && (i.left === null || i.left === undefined || i.left > 0) ? `<form class="row" data-devorder="${i.id}" style="margin-top:4px">
          ${trip ? '<input class="input" name="travelers" inputmode="numeric" value="1" style="width:56px" title="عدد المسافرين">' : ''}
          <select class="input" name="method" style="flex:1"><option>تقسيط</option><option>كاش</option></select>
          <select class="input" name="months" style="flex:1">${Array.from({ length: i.max_months }, (_, k) => i.max_months - k).map(m => `<option value="${m}">${m} شهر</option>`).join('')}</select>
          <button class="btn sm">احجز</button></form>` : ''}</div>`).join('')}
      ${f.myOrders.length ? '<b style="display:block;margin-top:8px">حجوزاتي</b>' + f.myOrders.map(o => devOrderCard(o, false)).join('') : ''}</div>`).join('') || (trip&&Pilgrimage.visible().length?'':'<div class="card empty">لا توجد عروض حالياً</div>')}`;
}

// ───────── حزمة التقارير حسب الجهة ─────────

// ───────── مركز التقارير والكشوف الرسمية المعتمدة ─────────

// ───────── سجل المزايا ─────────
const KIND_ICON = { 'منحة': '🎁', 'بدل': '💼', 'جائزة': '🏆', 'دعم': '🤝', 'إعفاء': '🎟️', 'خصم': '📚', 'ميزة عينية': '📦' };
// وصف الميزة كما يراه العضو: يُحذف أي مرجع مالي (شيك، قيد، سند، مصروف، خصم مسجّل، أكواد) ويبقى الوصف المفيد
const BEN_FIN_RE = /قرار|مجلس|شيك|قيد|سند|إيصال|مصروف|خصم المسجل|المسجل سابق|بيان دعم|مجمع|XLS|الخزينة|يدوي|\d{5,}/;
function memBenText(x) {
  const parts = cleanDesc([x.basis, x.notes].filter(Boolean).join(' — '), x.category).split(' — ').map(t => t.trim()).filter(t => t && !BEN_FIN_RE.test(t));
  return parts.join(' — ');
}
// طبيعة الميزة: نقدي (صُرف من الصندوق) · عيني (دفعت النقابة ثمنه) · خدمي (توفير بلا صرف)
const BEN_NAT = { 'نقدي': { ic: '💵', t: 'دعم نقدي', c: 'ok' }, 'عيني': { ic: '📦', t: 'دعم عيني', c: 'info' }, 'خدمي': { ic: '🛠️', t: 'خدمة وتوفير', c: 'warn' } };
const benNat = x => x.nature || 'نقدي';
// مخطط «على مدار السنوات/السنة»: أعمدة متدرجة بخطوط شبكة وخط متوسط، الأعلى بالذهبي، والقيمة فوق العمود
// في وضع «الكل» الضغط على سنة يفتح تفاصيلها، وفي وضع السنة الضغط على شهر يُظهر قيمته
function walChart(vals, years, y) {
  const n = vals.length, mx = Math.max(1, ...vals), act = vals.filter(v => v > 0), pk = vals.indexOf(Math.max(...vals));
  const avg = act.length ? act.reduce((t, v) => t + v, 0) / act.length : 0, few = n <= 7, sel = years ? -1 : S.walM;
  const lab = i => years ? numAr(years[i]) : numAr(i + 1), full = i => years ? 'سنة ' + numAr(years[i]) : 'شهر ' + numAr(i + 1) + '/' + numAr(y);
  const h = v => v ? Math.max(3, v / mx * 78) : 0;
  return `<div class="card wal-c"><div class="wal-chh"><h3>${years ? '📈 على مدار السنوات' : '📈 على مدار السنة'}</h3><small>${years ? 'اضغط سنة لعرض تفاصيلها' : 'اضغط شهراً لعرض قيمته'}</small></div>
  <div class="wal-ch" style="--n:${n}"><div class="wal-plot">${avg && act.length > 1 ? `<em class="wal-avg" style="bottom:${h(avg).toFixed(1)}%"><span>المتوسط</span></em>` : ''}
    ${vals.map((v, i) => `<button class="wal-col${i === pk && v ? ' pk' : ''}${i === sel ? ' on' : ''}${few ? ' lb' : ''}" data-act="walPt" data-i="${i}"${years ? ` data-y="${years[i]}"` : ''} title="${full(i)}: ${moneyM(v).replace(/<[^>]+>/g, '')}" style="--d:${i * 50}ms">${v ? `<span class="wal-v">${moneyM(v)}</span>` : ''}<i style="height:${h(v).toFixed(1)}%"></i></button>`).join('')}</div>
    <div class="wal-xs">${vals.map((v, i) => `<small class="${i === pk && v ? 'pk' : ''}">${lab(i)}</small>`).join('')}</div></div>
  ${act.length ? `<div class="wal-cst"><div class="g"><small>🏆 الأعلى</small><b>${moneyM(vals[pk])}</b><em>${full(pk)}</em></div><div><small>〰️ المتوسط</small><b>${moneyM(avg)}</b><em>لكل ${years ? 'سنة' : 'شهر'} نشط</em></div><div><small>📅 ${years ? 'سنوات' : 'أشهر'} نشطة</small><b>${numAr(act.length)}</b><em>من ${numAr(n)}</em></div></div>` : ''}</div>`;
}
// «محفظة مزاياي»: ما قدمته النقابة للعضو في سنة مختارة — إجمالي، مقارنة بالسنة السابقة، توزيع بالبند والشهر، وخط زمني
function walletView() {
  const b = S.wallet || {}, all = (b.items || []).filter(x => x.date), yrs = [...new Set(all.map(x => String(x.date).slice(0, 4)))].sort().reverse();
  // الافتراضي: كل المزايا في كل السنين، والسنوات بجوارها للتصفية
  const y = S.walY && yrs.includes(S.walY) ? S.walY : 'all', isAll = y === 'all';
  const inY = isAll ? all : all.filter(x => String(x.date).startsWith(y)), prevY = isAll ? [] : all.filter(x => String(x.date).startsWith(String(+y - 1)));
  const sum = l => l.reduce((t, x) => t + (+x.amount || 0), 0), tot = sum(inY), prev = sum(prevY), life = sum(all);
  const m0 = v => moneyM(v);
  const nat = {}; inY.forEach(x => { const n = benNat(x); nat[n] = (nat[n] || 0) + +x.amount; });
  const cats = Object.entries(inY.reduce((o, x) => (o[x.category] = (o[x.category] || 0) + +x.amount, o), {})).sort((a, c) => c[1] - a[1]);
  const mx = Math.max(1, ...cats.map(c => c[1]));
  const yAsc = yrs.slice().reverse();
  const mon = isAll ? yAsc.map(v => sum(all.filter(x => String(x.date).startsWith(v)))) : Array.from({ length: 12 }, (_, i) => sum(inY.filter(x => +String(x.date).slice(5, 7) === i + 1))), mmx = Math.max(1, ...mon);
  const yTxt = isAll ? 'كل السنوات' : numAr(y);
  const diff = prev ? Math.round((tot - prev) / prev * 100) : null;
  const ic = x => KIND_ICON[x.kind] || BEN_NAT[benNat(x)].ic;
  const list = inY.slice().sort((a, c) => String(c.date).localeCompare(String(a.date)));
  return `<div class="wal-hero"><div class="wal-top"><div><small>👛 محفظة مزاياي</small><h2>${isAll ? 'كل ما قدمته لك النقابة' : 'ما قدمته لك النقابة في ' + numAr(y)}</h2></div>
      ${yrs.length ? `<div class="wal-yrs"><button class="${isAll ? 'on' : ''}" data-act="walYear" data-y="all">الكل</button>${yrs.slice(0, 6).map(v => `<button class="${v === y ? 'on' : ''}" data-act="walYear" data-y="${v}">${numAr(v)}</button>`).join('')}</div>` : ''}</div>
    <div class="wal-big">${m0(tot)}</div>
    <div class="wal-ks"><div><b>${numAr(inY.length)}</b><small>ميزة</small></div><div><b>${numAr(cats.length)}</b><small>بند</small></div>
      ${isAll ? `<div><b>${numAr(yrs.length)}</b><small>${yrs.length === 1 ? 'سنة' : 'سنوات'}</small></div>` : `<div class="${diff == null ? '' : diff >= 0 ? 'up' : 'dn'}"><b>${diff == null ? '—' : (diff >= 0 ? '▲ ' : '▼ ') + numAr(Math.abs(diff)) + '٪'}</b><small>مقارنة بـ ${numAr(+y - 1)}</small></div>`}</div></div>
  ${inY.length ? `<div class="wal-nat">${['نقدي', 'عيني', 'خدمي'].filter(n => nat[n]).map(n => `<div class="${BEN_NAT[n].c}"><i>${BEN_NAT[n].ic}</i><div><small>${BEN_NAT[n].t}</small><b>${m0(nat[n])}</b></div></div>`).join('')}</div>
  <div class="card wal-c"><h3>📊 حسب البند</h3>${cats.map(([c, v]) => `<div class="wal-bar"><div><span>${esc(c)}</span><b>${m0(v)}</b></div><i><em style="width:${Math.max(4, Math.round(v / mx * 100))}%"></em></i></div>`).join('')}</div>
  ${walChart(mon, isAll ? yAsc : null, y)}
  <div class="card wal-c"><h3>🧾 سجل ${yTxt}</h3><div class="wal-tl">${list.map(x => `<div><span class="wal-ic">${ic(x)}</span><div class="wal-tt"><b>${esc(x.category)}</b><small>${typeof dvbDate === 'function' ? dvbDate(x.date, true) : dt(x.date)}${memBenText(x) ? ' · ' + esc(memBenText(x)) : ''}</small></div><b class="wal-am">${m0(x.amount)}</b></div>`).join('')}</div></div>`
    : `<div class="card tk-empty"><i>🌱</i><b>لا توجد مزايا مسجّلة ${isAll ? 'بعد' : 'في ' + numAr(y)}</b><small>أي منحة أو دعم أو نشاط تستفيد منه يظهر هنا تلقائياً</small></div>`}
  <div class="wal-foot"><span>💜 إجمالي ما قدمته لك النقابة منذ انضمامك: <b>${m0(life)}</b></span>
    <div class="row"><a class="btn sm sec" href="#/mybenefits" style="text-decoration:none">📋 السجل التفصيلي</a><button class="btn sm sec" data-act="prtMemberBen">🖨️ كشف المزايا</button></div></div>`;
}
function benefitsBody(b, title, admin) {
  if (!b) return '<div class="spin"></div>';
  S._benItems = sortBenefits(b.items, 'desc');
  const canEdit = !!(admin && can('benefits.manage'));
  const mem = !isStaff() || location.hash.startsWith('#/mybenefits');   // عرض العضو: بلا أرقام شيكات أو مصادر أو ارتباطات مالية
  const nat = {}; (b.items || []).forEach(x => { const n = benNat(x); nat[n] = (nat[n] || 0) + +x.amount; });
  const got = (nat['نقدي'] || 0) + (nat['عيني'] || 0), saved = nat['خدمي'] || 0;
  return `<div class="card"><h2>${title}</h2>${admin ? '<button class="btn sm" style="float:left" data-act="benAdd">+ ميزة مباشرة</button>' : ''}
      <div class="ben-sum">
        ${got || !saved ? `<div class="ben-sum-box"><span>🎁 ما حصلت عليه</span><b>${money(got)}</b>
          <div class="ben-sum-sub">${['نقدي', 'عيني'].filter(n => nat[n]).map(n => `<span>${BEN_NAT[n].ic} ${BEN_NAT[n].t}: ${money(nat[n])}</span>`).join('')}</div></div>` : ''}
        ${saved ? `<div class="ben-sum-box sv"><span>🛠️ ما وفّرته لك النقابة</span><b>${money(saved)}</b>
          <div class="ben-sum-sub"><span>خدمات مجمّعة دون صرف نقدي</span></div></div>` : ''}
      </div>
      ${(b.byYear || []).length > 1 ? `<div style="margin-top:10px">${b.byYear.map(y => kvh('سنة ' + y.year, money(y.total))).join('')}</div>` : ''}</div>
    <div class="card">
      <div class="row" style="justify-content:space-between;margin-bottom:4px">
        <h2 style="margin:0">📋 سجل المزايا التفصيلي (${numAr(S._benItems.length)})</h2>
      </div>
      <div class="ben-list">${S._benItems.map((x, idx) => `<div class="ben-card">
        <div class="ben-card-main">
          <div class="ben-ic">${KIND_ICON[x.kind] || '•'}</div>
          <div class="ben-info">
            <div class="ben-title">
              <b>${esc(x.category)}</b>
              <span class="pill ben-nat ${BEN_NAT[benNat(x)].c}">${BEN_NAT[benNat(x)].ic} ${BEN_NAT[benNat(x)].t}</span>
              ${mem ? '' : `<span class="pill">${esc(x.kind)}</span>
              <span class="pill" style="background:#f1f5f9;color:#475569">${esc(x.source === 'MyNekaba' ? 'سجل سابق' : x.source)}</span>`}
            </div>
            <div class="ben-meta">
              <span>📅 ${dt(x.date)}</span>
              ${mem ? (memBenText(x) ? `<span>📝 ${esc(memBenText(x))}</span>` : '') : x.basis && cleanDesc(x.basis, x.category) ? `<span>📄 ${esc(cleanDesc(x.basis, x.category))}</span>` : ''}
              ${x.board_role && !mem ? `<span>🏛️ بصفته ${esc(x.board_role)}</span>` : ''}
            </div>
            ${!mem && x.notes && cleanDesc(x.notes, x.category + ' — ' + (x.basis || '')) ? `<div class="ben-notes">${esc(cleanDesc(x.notes, x.category + ' — ' + (x.basis || '')))}</div>` : ''}
          </div>
        </div>
        <div class="ben-side">
          <div class="ben-amt">${money(x.amount)}</div>
          <div class="ben-acts">
            <button class="btn sm sec" data-act="benView" data-bidx="${idx}" title="عرض التفاصيل الكاملة">👁️ عرض</button>
            ${canEdit && x.source !== 'الكتب' ? `<button class="btn sm gold" data-act="benEdit" data-bidx="${idx}" title="تعديل المبلغ أو البيانات">✏️ تعديل</button>
            <button class="btn sm bad" data-act="benCancel" data-bidx="${idx}" title="حذف / إلغاء الميزة">🗑️ حذف</button>` : ''}
          </div>
        </div>
      </div>`).join('') || '<div class="empty">لا توجد مزايا مسجّلة</div>'}</div>
    </div>`;
}

// ───────── جدول البيانات (فرز · فلترة · تصدير Excel · طباعة) — جدول على الكمبيوتر وكروت على الموبايل ─────────
const G = {};
const plain = h => String(h ?? '').replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").trim();
function grid(id, cols, rows, o = {}) {
  const st = (S.grid = S.grid || {})[id] = (S.grid || {})[id] || { q: '', sort: null, dir: 1, page: 0 };
  G[id] = { cols, rows: rows || [], o };
  return `<div class="card grid" id="g-${id}">
    <div class="gbar">${o.title ? `<h2>${o.title}</h2>` : ''}<span class="sp"></span>
      <span class="gsrch"><input class="input gq" data-gq="${id}" type="search" value="${esc(st.q)}" placeholder="${esc(o.ph || '🔎 بحث ذكي: اسم، رقم، أي جزء…')}"><button type="button" class="btn sm" data-gqb="${id}" title="بحث">🔎 بحث</button></span>
      <span class="pill gcount" data-gc="${id}"></span>
      <button class="btn sm sec" data-gx="${id}" title="تصدير Excel">⬇️ Excel</button>
      <button class="btn sm sec gprint" data-gp="${id}" title="طباعة">🖨️</button></div>
    <div class="gtw"><table class="gt"><thead><tr>${cols.map((c, i) => `<th data-gs="${id}:${i}" class="${c.num ? 'n' : ''}">${esc(c.t)}${st.sort === i ? (st.dir > 0 ? ' ▲' : ' ▼') : ''}</th>`).join('')}</tr></thead>
    <tbody data-gb="${id}">${gridRows(id)}</tbody>${o.foot ? `<tfoot>${o.foot}</tfoot>` : ''}</table></div>${pagerHTML(id, gridView(id).length, st.page)}</div>`;
}
// خلية الاسم تفتح نافذة ملف العضو: بالمعرّف إن وُجد وإلا بالرقم الوظيفي
function gridPP(r) {
  if (!r || !ppCan()) return '';
  const id = r.person_id || r.personId || r.person?.id;
  const job = r.job_id || r.jobId || r.person?.job_id;
  const attr = id ? `data-pp="${esc(id)}"` : job ? `data-ppj="${esc(job)}"` : '';
  return attr ? ' ' + attr : '';
}
const isNameCol = c => /^(الاسم|اسم |المستفيد|صاحب العهدة|العضو$)/.test(c.t || '');
const cellRaw = (c, r) => c.raw ? c.raw(r) : plain(c.v(r));
function gridView(id) {
  const g = G[id], st = S.grid[id], q = st.q.trim();
  const src = q && g.o.searchRows ? g.o.searchRows : g.rows;
  let rows = src;
  if (st.sort != null) { const c = g.cols[st.sort];
    rows = rows.slice().sort((a, b) => { const x = cellRaw(c, a), y = cellRaw(c, b);
      return (c.num ? (+x || 0) - (+y || 0) : String(x).localeCompare(String(y), 'ar')) * st.dir; }); }
  // بحث ذكي (يتغاضى عن الهمزات والتاء المربوطة والياء والتشكيل، ويقبل خطأ حرف): المطابق تماماً أولاً ثم المتشابه
  return srchFilter(rows, q, r => gridText(g, r));
}
// نص البحث لكل صف (يُحسب مرة واحدة ويُحفظ)
const gridTxt = new WeakMap();
const gridText = (g, r) => { let t = r && typeof r === 'object' ? gridTxt.get(r) : null;
  if (t == null) { t = g.cols.map(c => cellRaw(c, r)).join(' '); if (r && typeof r === 'object') gridTxt.set(r, t); } return t; };
function gridRows(id) {
  const g = G[id], st = S.grid[id], all = gridView(id), searchingAll = !!(st && st.q.trim() && g.o.searchRows);
  st.page = pgClamp(st.page, all.length); const off = st.page * PG_SIZE, rows = all.slice(off, off + PG_SIZE);
  setTimeout(() => { const pg = document.querySelector(`[data-pgr="${id}"]`); if (pg) { pg.outerHTML = pagerHTML(id, all.length, st.page); bindGridPager(id); } });
  setTimeout(() => { const el = document.querySelector(`[data-gc="${id}"]`); if (el) el.textContent = searchingAll ? numAr(all.length) + ' نتيجة' : numAr(all.length) + (all.length !== g.rows.length ? ' من ' + numAr(g.rows.length) : '') + ' سجل'; });
  return rows.map((r, i) => `<tr ${g.o.attr ? g.o.attr(r) : ''}>${g.cols.map(c => `<td data-l="${esc(c.t)}" class="${c.num ? 'n' : isNameCol(c) ? 'nm' : ''}"${isNameCol(c) ? gridPP(r) : ''}>${c.v(r, off + i) ?? ''}</td>`).join('')}</tr>`).join('')
    || `<tr class="ge"><td colspan="${g.cols.length}"><div class="empty">${g.o.empty || 'لا بيانات'}</div></td></tr>`;
}
const gridPrintCols = id => G[id] ? G[id].cols.filter(c => !['سند', 'إجراء', 'إجراءات', '', 'م', 'المعاش القانوني', 'تاريخ المعاش'].includes(c.t)).length : 0;
function gridReportHTML(id) {
  const g = G[id]; if (!g) return '';
  const st = (S.grid && S.grid[id]) || { q: '' }, rows = gridView(id);
  const cols = g.cols.filter(c => !['سند', 'إجراء', 'إجراءات', '', 'م', 'المعاش القانوني', 'تاريخ المعاش'].includes(c.t));
  const cleanTitle = plain(g.o.title || 'كشف رسمي').replace(/^[\p{Extended_Pictographic}\s]+/u, '').trim() || 'كشف بيانات رسمي';
  const cleanCell = html => String(html ?? '').replace(/<button[\s\S]*?<\/button>/gi, '').replace(/<a [^>]*>([\s\S]*?)<\/a>/gi, '$1')
    .replace(/<span class="(?:pill|m-job-pill)[^"]*"[^>]*>([\s\S]*?)<\/span>/gi, '$1');
  const isMoneyCol = c => c.num && rows.some(r => String(c.v(r) || '').includes('class="dt"'));
  const hasMoney = cols.some(isMoneyCol);
  const activeRows = rows.filter(r => r.status !== 'ملغى' && r.status !== 'مسترجعة');
  const foot = hasMoney && rows.length ? `<tfoot><tr><th></th>${cols.map((c, idx) => idx === 0
    ? `<th>الإجمالي المعتمد${activeRows.length !== rows.length ? ' (بدون الملغى)' : ''}</th>`
    : isMoneyCol(c) ? `<th class="n">${money(activeRows.reduce((s, r) => s + (+cellRaw(c, r) || 0), 0))}</th>` : '<th></th>').join('')}</tr></tfoot>` : '';
  const bodyRows = rows.map((r, i) => `<tr><td class="c">${numAr(i + 1)}</td>${cols.map(c => `<td class="${c.num ? 'n' : isNameCol(c) ? 'nm' : ''}">${cleanCell(c.v(r))}</td>`).join('')}</tr>`).join('')
    || `<tr><td colspan="${cols.length + 1}" class="c">${esc(g.o.empty || 'لا توجد سجلات مطابقة')}</td></tr>`;
  return erpDoc({
    kind: 'كشف رسمي مستخرج', code: 'GRID',
    refLbl: 'كود الكشف', refNo: String(g.o.file || id).toUpperCase(),
    ctrl: [['عدد السجلات', `${numAr(rows.length)} سجل`]],
    title: cleanTitle,
    sub: st.q ? `فلتر البحث المطبّق: «${esc(st.q)}» — معروض ${numAr(rows.length)} من إجمالي ${numAr(g.rows.length)} سجل` : `بيان تفصيلي مستخرج من سجلات المنظومة (${numAr(rows.length)} سجل)`,
    status: `${numAr(rows.length)} سجل`, statusCls: 'ok',
    body: `<table class="ed-tbl ed-gtbl${cols.length > 7 ? ' ed-wide' : ''}"><thead><tr><th class="c" style="width:36px">م</th>${cols.map(c => `<th class="${c.num ? 'n' : ''}">${esc(c.t)}</th>`).join('')}</tr></thead><tbody>${bodyRows}</tbody>${foot}</table>`
  });
}
// ───────── تصدير Excel حقيقي (.xlsx) بدون مكتبات: ZIP غير مضغوط + SpreadsheetML ─────────
const _crcT = (() => { const t = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const _crc = b => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = _crcT[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
function _zip(files) {
  const enc = new TextEncoder(), parts = [], cd = []; let off = 0;
  const u16 = v => [v & 255, v >>> 8 & 255], u32 = v => [v & 255, v >>> 8 & 255, v >>> 16 & 255, v >>> 24 & 255];
  files.forEach(([name, text]) => {
    const n = enc.encode(name), d = enc.encode(text), crc = _crc(d);
    const lh = Uint8Array.from([0x50, 0x4B, 3, 4, 20, 0, 0, 8, 0, 0, 0, 0, 0x21, 0, ...u32(crc), ...u32(d.length), ...u32(d.length), ...u16(n.length), 0, 0]);
    parts.push(lh, n, d);
    cd.push(Uint8Array.from([0x50, 0x4B, 1, 2, 20, 0, 20, 0, 0, 8, 0, 0, 0, 0, 0x21, 0, ...u32(crc), ...u32(d.length), ...u32(d.length), ...u16(n.length), 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, ...u32(off)]), n);
    off += lh.length + n.length + d.length;
  });
  const cdLen = cd.reduce((a, x) => a + x.length, 0);
  parts.push(...cd, Uint8Array.from([0x50, 0x4B, 5, 6, 0, 0, 0, 0, ...u16(files.length), ...u16(files.length), ...u32(cdLen), ...u32(off), 0, 0]));
  return new Blob(parts, { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}
function xlsxDownload(fileBase, sheetName, header, rows, title) {
  const X = v => String(v ?? '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const col = i => { let s = '', n = i + 1; while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; };
  const cell = (v, i, r, st) => (typeof v === 'number' && isFinite(v))
    ? `<c r="${col(i)}${r}" s="${st || 3}"><v>${v}</v></c>`
    : `<c r="${col(i)}${r}" s="${st || 0}" t="inlineStr"><is><t xml:space="preserve">${X(v)}</t></is></c>`;
  let r = 1, body = '';
  if (title) { body += `<row r="${r}">${cell(title, 0, r, 4)}</row>`; r += 2; }
  const hr = r;
  body += `<row r="${r}">${header.map((h, i) => cell(h, i, r, 1)).join('')}</row>`; r++;
  rows.forEach(row => { body += `<row r="${r}">${row.map((v, i) => cell(v, i, r, 0)).join('')}</row>`; r++; });
  const widths = header.map((h, i) => Math.min(60, Math.max(10, String(h).length + 4, ...rows.slice(0, 200).map(x => String(x[i] ?? '').length + 2))));
  const sheet = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView rightToLeft="1" workbookViewId="0"><pane ySplit="${hr}" topLeftCell="A${hr + 1}" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols><sheetData>${body}</sheetData><autoFilter ref="A${hr}:${col(header.length - 1)}${r - 1}"/></worksheet>`;
  const styles = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="0.00"/></numFmts><fonts count="3"><font><sz val="11"/><name val="Arial"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Arial"/></font><font><b/><sz val="14"/><name val="Arial"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF1F3A5F"/></patternFill></fill></fills><borders count="2"><border/><border><left style="thin"><color rgb="FFBBBBBB"/></left><right style="thin"><color rgb="FFBBBBBB"/></right><top style="thin"><color rgb="FFBBBBBB"/></top><bottom style="thin"><color rgb="FFBBBBBB"/></bottom></border></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="5"><xf fontId="0" borderId="1" applyBorder="1"><alignment horizontal="right" vertical="center"/></xf><xf fontId="1" fillId="2" borderId="1" applyFont="1" applyFill="1" applyBorder="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf><xf fontId="0" borderId="1" applyBorder="1"/><xf numFmtId="164" fontId="0" borderId="1" applyNumberFormat="1" applyBorder="1"><alignment horizontal="right"/></xf><xf fontId="2" applyFont="1"/></cellXfs></styleSheet>`;
  const blob = _zip([
    ['[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>'],
    ['_rels/.rels', '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'],
    ['xl/workbook.xml', `<?xml version="1.0" encoding="UTF-8"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="${X(String(sheetName || 'تقرير').replace(/[\\/?*\[\]:]/g, ' ').slice(0, 31))}" sheetId="1" r:id="rId1"/></sheets></workbook>`],
    ['xl/_rels/workbook.xml.rels', '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>'],
    ['xl/styles.xml', styles], ['xl/worksheets/sheet1.xml', sheet]]);
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
  a.download = fileBase + '-' + todayEg() + '.xlsx'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
// ───────── كشف الدعم المجمع للعاملين (مصفوفة: عضو × بنود الدعم) ─────────
// ───────── كشف أعضاء الجمعية العمومية (نقابة عامة — نشط فقط) — بلا نصاب ولا حضور ─────────
// تغيير فلتر/تبويب خارج الجدول: كل الجداول تبدأ من الصفحة الأولى
const gridPage0 = () => Object.values(S.grid || {}).forEach(g => { g.page = 0; });
function gridRedraw(id) { const b = document.querySelector(`[data-gb="${id}"]`); if (b) { b.innerHTML = gridRows(id); bindPage(true); } }
function bindGridPager(id) { bindPager(document, id, p => { S.grid[id].page = p; gridRedraw(id); }); }
function bindGrids() {
  // البحث ديناميكي أثناء الكتابة (بعد توقف قصير) + زر «بحث» + Enter
  const go = id => { const i = document.querySelector(`[data-gq="${id}"]`); if (!i || !S.grid[id]) return; clearTimeout(i._t); S.grid[id].q = i.value; S.grid[id].page = 0; gridRedraw(id); };
  document.querySelectorAll('[data-gq]').forEach(i => { i.oninput = () => { clearTimeout(i._t); i._t = setTimeout(() => go(i.dataset.gq), 180); };
    i.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); go(i.dataset.gq); } }; });
  document.querySelectorAll('[data-gqb]').forEach(b => b.onclick = () => go(b.dataset.gqb));
  document.querySelectorAll('[data-pgr]').forEach(p => bindGridPager(p.dataset.pgr));
  document.querySelectorAll('[data-gs]').forEach(th => th.onclick = () => { const [id, i] = th.dataset.gs.split(':'), st = S.grid[id];
    if (st.sort === +i) st.dir = -st.dir; else { st.sort = +i; st.dir = 1; } st.page = 0; render(); });
  document.querySelectorAll('[data-gx]').forEach(b => b.onclick = () => { const id = b.dataset.gx, g = G[id];
    xlsxDownload(g.o.file || id, String(g.o.title || id).replace(/^[^\p{L}\p{N}]+/u, ''), ['م', ...g.cols.map(c => c.t)],
      gridView(id).map((r, i) => [i + 1, ...g.cols.map(c => { const v = cellRaw(c, r); return c.num ? (+v || 0) : v; })]), String(g.o.title || '').replace(/^[^\p{L}\p{N}]+/u, '')); });
  document.querySelectorAll('[data-gp]').forEach(b => b.onclick = () => printDoc(gridReportHTML(b.dataset.gp), { landscape: gridPrintCols(b.dataset.gp) > 7 }));
}

// ───────── توزيع مزايا نشاط سابق (migration 136) ─────────
// ───────── الرعاية الاجتماعية (#/grants): منحة الشركة ومنحة النقابة في الزواج والوفاة (migration 274) ─────────
// شرح تفاعلي حسب الحالة ← ثم «طلب النقابة» (GRT_APPLY كما هو) أو «طلب الشركة» (GRT_CO_*: تجهيز ومتابعة فقط، الصرف من الشركة على المرتب).
const Care = (() => {
  const P = {
    ring: 'M12 21a6.5 6.5 0 1 1 0-13 6.5 6.5 0 1 1 0 13M9 2.5h6l2 2.5-5 3-5-3Z', ribbon: 'M7.5 21 15 8.5Q17 3 12 3T9 8.5L16.5 21',
    firm: 'M5 21V4h9v17M14 9h5v12M3 21h18M8 8h.5m3 0h.5M8 12h.5m3 0h.5M8 16h.5m3 0h.5', union: 'M3 10 12 4l9 6M5 10v8m4-8v8m6-8v8m4-8v8M3 21h18',
    print: 'M7 8V3h10v5M5 8h14q2 0 2 2v6h-4v5H7v-5H3v-6q0-2 2-2M7 15h10', mail: 'M3 5h18v14H3zM3 7l9 6 9-6', chat: 'M4 20l1.5-4.5Q3 12 5 8t7-4 8 4 0 9-11.5 2Z',
    check: 'M4 12.5l5 5L20 6.5', doc: 'M6 3h8l4 4v14H6zM14 3v4h4M9 12h6m-6 4h6', send: 'M21 3 3 10l7 3 3 7ZM21 3 10 13', once: 'M12 3 4 6v5q0 7 8 10 8-3 8-10V6ZM10.5 9.5 12.5 8v7',
    clock: 'M12 21a9 9 0 1 1 0-18 9 9 0 1 1 0 18M12 7v5l3 2', pin: 'M12 21Q5 14 5 9.5a7 7 0 1 1 14 0Q19 14 12 21M12 12a2.5 2.5 0 1 1 0-5 2.5 2.5 0 1 1 0 5', call: 'M7 3H4Q2 3 3 8 6 19 17 21q4 1 4-2v-3l-5-2-2 2q-4-2-6-6l2-2Z', pay: 'M3 6h18v12H3zM12 15a3 3 0 1 1 0-6 3 3 0 1 1 0 6M6.5 9v.01M17.5 15v.01' };
  const svg = k => `<svg class="sc-i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${P[k]}"/></svg>`;
  const KIND = {
    MARRIAGE: { t: 'زواج', ic: 'ring', hi: 'ألف مبروك', q: 'مين صاحب المناسبة؟', date: 'تاريخ عقد الزواج', rel: { 'العضو': 'زواجي أنا', 'ابن': 'زواج ابني', 'ابنة': 'زواج ابنتي' } },
    DEATH: { t: 'وفاة', ic: 'ribbon', hi: 'البقاء لله', q: 'صلة المتوفى بك', date: 'تاريخ الوفاة', rel: { 'أب': 'والدي', 'أم': 'والدتي', 'زوج': 'زوجي', 'زوجة': 'زوجتي', 'ابن': 'ابني', 'ابنة': 'ابنتي' } } };
  const PILL = { 'قيد التجهيز': 'warn', 'جاهز للتقديم': 'info', 'مقدَّم للشركة': 'info', 'مصروف': 'ok', 'مرفوض': 'bad', 'ملغى': 'bad' };
  const LIVE = ['قيد التجهيز', 'جاهز للتقديم', 'مقدَّم للشركة'];
  const me = () => ((S.me || {}).profile || {}).person || {};
  const fem = () => me().gender === 'أنثى';
  const cur = () => (S.sc = S.sc || { kind: 'MARRIAGE', rel: 'العضو' });
  const info = () => S.coInfo || {};
  const coType = k => (info().types || []).find(t => t.code === k);
  const unType = k => (S.grtTypes || []).find(t => t.code === k && t.active !== false);
  const amt = v => Number(v || 0).toLocaleString('ar-EG', { useGrouping: false, maximumFractionDigits: 2 });
  const relsOf = k => Object.keys(KIND[k].rel).filter(r => (!coType(k) || coType(k).relations.includes(r)) && !(r === 'زوج' && me().gender === 'ذكر') && !(r === 'زوجة' && fem()));
  const wa = n => { const d = String(n || '').replace(/\D/g, ''); return d.startsWith('20') ? d : '2' + d; };
  const isChild = r => r === 'ابن' || r === 'ابنة', isParent = r => r === 'أب' || r === 'أم';
  // المنح الجارية أولاً، ثم «طلبات سابقة»
  const coItems = () => info().items || [], unItems = () => S.grtMy || [];
  const unLive = g => !['مصروف', 'مرفوض', 'ملغى'].includes(g.status);

  // ── المبالغ والمستندات حسب الحالة المختارة ──
  function union() {
    const { kind, rel } = cur(), t = unType(kind); if (!t || (t.relations && !t.relations.includes(rel))) return null;
    const r = calcGrantRate(t, rel, !!S.grtIsBoard); return { t, amount: r ? +r.amount : 0, ok: S.grtElig !== false };
  }
  const coDocs = (t, rel) => !t ? [] : (t.docs || []).map(d => { const need = !Array.isArray(d.r) || d.r.includes(rel); return { n: d.n, opt: !need, show: need || d.o }; })
    .filter(d => d.show).sort((a, b) => a.opt - b.opt);
  // قائمة واحدة للجهتين: المستند المطلوب من الشركة والنقابة معاً يظهر مرة واحدة بعلامتين
  const cat = n => /مرتب/.test(n) ? 'sheet' : /قسيمة/.test(n) ? 'marr' : /شهادة الوفاة/.test(n) ? 'death' : /ميلاد/.test(n) && /الموظف|العضو/.test(n) ? 'birth'
    : /بطاقة/.test(n) && /الموظف|للعضو/.test(n) ? 'id' : /الأولاد|الابن/.test(n) ? 'kids' : /الزوج/.test(n) ? 'spouse' : n;
  function docsList(un) {
    const { kind, rel } = cur(), rows = coDocs(coType(kind), rel).map(d => ({ n: d.n, opt: d.opt, co: true, c: cat(d.n) }));
    if (un && un.ok) (S.scDocs || []).forEach(n => { const c = cat(n), r = rows.find(x => x.c === c && !x.un); if (r) { r.un = true; if (c === 'kids') r.sub = n; } else rows.push({ n, un: true, c }); });
    return rows.sort((a, b) => (a.opt && !a.un) - (b.opt && !b.un));
  }

  // ── أجزاء الصفحة ──
  function picker() {
    const c = cur(), K = KIND[c.kind];
    return `<div class="sc-seg" role="group" aria-label="نوع الحالة">${Object.keys(KIND).map(k => `<button type="button" data-sckind="${k}" aria-pressed="${c.kind === k}">${svg(KIND[k].ic)}${KIND[k].t}</button>`).join('')}</div>
      <div class="sc-q">${K.q}</div><div class="sc-chips" role="group" aria-label="${K.q}">${relsOf(c.kind).map(r => `<button type="button" data-screl="${r}" aria-pressed="${c.rel === r}">${K.rel[r]}</button>`).join('')}</div>`;
  }
  function hero(un, co) {
    const c = cur(), K = KIND[c.kind], u = un && un.ok ? un.amount : 0, f = co && info().eligible !== false ? +co.amount : 0;
    return `<section class="sc-hero ${c.kind === 'DEATH' ? 'calm' : ''}"><div class="sc-hd"><i>${svg(K.ic)}</i><div><small>الشركة والنقابة معاك</small><h2>${K.hi}</h2></div></div>${picker()}
      <div class="sc-tot" aria-live="polite"><small>إجمالي ما يمكن صرفه عند استيفاء الشروط</small><b>${amt(f + u)} <em>جنيه</em></b>
        ${f && u ? `<div class="sc-bar" aria-hidden="true"><i style="flex:${f}"></i><i style="flex:${Math.max(u, (f + u) * .08)}"></i></div>` : ''}
        <div class="sc-leg">${f ? `<span class="f">الشركة ${amt(f)}</span>` : ''}${u ? `<span class="u">النقابة ${amt(u)}</span>` : ''}</div></div></section>`;
  }
  function two(un, co) {
    const li = (ic, t) => `<li>${svg(ic)}<span>${t}</span></li>`;
    return `<div class="sc-two"><article class="f"><header>${svg('firm')}<b>منحة الشركة</b></header>
        ${co ? `<strong>${amt(co.amount)} <em>جنيه</em></strong><ul>${li('pay', 'تُصرف على المرتب')}${li('once', 'مرة واحدة فقط')}${li('doc', `بطلب لقسم الرعاية الاجتماعية${myOffice() && myOffice().place ? ` — ${esc(myOffice().place)}` : ' بالسنترال'}`)}</ul>` : '<p class="muted">غير متاحة حالياً لهذه الحالة</p>'}</article>
      <article class="u"><header>${svg('union')}<b>منحة النقابة</b></header>
        ${un ? `<strong>${amt(un.amount)} <em>جنيه</em></strong><ul>${li('check', un.ok ? 'عضويتك بالنقابة سارية' : 'لأعضاء النقابة العامة المشتركين فقط')}${un.t.deadline_days ? li('clock', `خلال ${amt(un.t.deadline_days)} يوماً من الواقعة`) : ''}${li('send', 'الطلب والمتابعة من التطبيق')}</ul>` : '<p class="muted">لا تشمل هذه الحالة</p>'}</article></div>`;
  }
  function kinAlert() {
    const { rel } = cur(), k = info().kin || {}, x = isChild(rel) ? k.child : isParent(rel) ? k.parent : null; if (!x) return '';
    return `<div class="sc-note">${svg('once')}<div>حسب بيانات أسرتك، <b>${esc(x.name)}</b> من موظفي الشركة — منحة الشركة تُصرف لأحدكما فقط.</div></div>`;
  }
  const rulesCard = co => !co ? '' : `<details class="sc-acc" open><summary>${svg('once')}<b>شروط صرف منحة الشركة</b></summary>
    <ul class="sc-rules">${(co.rules || []).map(r => `<li>${svg('check')}<span>${esc(r)}</span></li>`).join('')}</ul>${kinAlert()}
    <ol class="sc-steps"><li>املأ الطلب هنا</li><li>اطبعه وجهّز المستندات</li><li>${myOffice() ? 'سلّمه لمسئول منطقتك' : 'سلّمه لقسم الرعاية بالسنترال'}</li><li>تُصرف على المرتب</li></ol></details>`;
  function docsCard(un) {
    const D = docsList(un), both = D.filter(d => d.co && d.un).length; if (!D.length) return '';
    return `<details class="sc-acc" open><summary>${svg('doc')}<b>المستندات المطلوبة</b><span class="sc-cnt">${amt(D.length)}</span></summary>
      ${both ? `<p class="sc-hint">${amt(both)} منها مطلوبة للجهتين — صوّرها نسختين مرة واحدة.</p>` : ''}
      <ul class="sc-docs">${D.map(d => `<li><span>${esc(d.n)}${d.sub ? `<small>للنقابة: ${esc(d.sub)}</small>` : ''}</span><i>${d.co ? `<em class="f">الشركة${d.opt ? ' · إن وُجد' : ''}</em>` : ''}${d.un ? '<em class="u">النقابة</em>' : ''}</i></li>`).join('')}</ul>
      <button type="button" class="btn sm sec" data-act="scShareDocs">${svg('send')} أرسل القائمة لنفسك</button></details>`;
  }
  const areas = c => c.places || [];
  // مكتب التسليم الفعلي: مسئول منطقة الموظف (لا سنترال عمله)
  const office = wp => [...(info().contacts || []), ...((S.coAdm || {}).contacts || [])].find(c => c.active !== false && areas(c).includes(wp));
  const myOffice = () => (info().contacts || []).find(c => c.mine);
  function contactCard(c, msg) {
    const tel = n => String(n || '').replace(/[^\d+]/g, ''), subj = encodeURIComponent('طلب صرف منحة الشركة — الرعاية الاجتماعية'), txt = msg ? encodeURIComponent(msg(c)) : '';
    return `<div class="sc-ct${c.mine ? ' mine' : ''}"><div class="sc-cth"><b>${esc(c.name)}</b>${c.job ? `<small>${esc(c.job)}</small>` : ''}<span class="pill${c.mine ? ' ok' : ''}">${c.mine ? 'مسئول سنترالك · ' : ''}${esc(c.place || (areas(c).length ? areas(c).join('، ') : c.mine ? info().workplace : 'كل السنترالات'))}</span></div>
      ${c.place && areas(c).length ? `<div class="sc-ctl">${svg('firm')}<span>${esc(areas(c).join('، '))}</span></div>` : ''}
      ${c.address ? `<a class="sc-ctl" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(c.address)}">${svg('pin')}<span>${esc(c.address)}</span></a>` : ''}
      ${c.hours ? `<div class="sc-ctl">${svg('clock')}<span>${esc(c.hours)}</span></div>` : ''}${c.email ? `<a class="sc-ctl" href="mailto:${esc(c.email)}?subject=${subj}${txt ? '&body=' + txt : ''}">${svg('mail')}<span dir="ltr">${esc(c.email)}</span></a>` : ''}
      ${c.notes ? `<p class="muted">${esc(c.notes)}</p>` : ''}
      ${c.phone || c.phone2 || c.whatsapp ? `<div class="sc-cta">${[c.phone, c.phone2].filter(Boolean).map(n => `<a class="btn sm sec" href="tel:${esc(tel(n))}">${svg('call')}<bdi dir="ltr">${esc(n)}</bdi></a>`).join('')}${c.whatsapp ? `<a class="btn sm sc-wa" target="_blank" rel="noopener" href="https://wa.me/${wa(c.whatsapp)}${txt ? '?text=' + txt : ''}">${svg('chat')}واتساب</a>` : ''}</div>` : ''}</div>`;
  }
  function contactsCard() {
    const L = info().contacts || [], near = L.some(c => c.mine) ? L.filter(c => c.mine || (!areas(c).length && !c.place)) : L.filter(c => !areas(c).length), far = L.filter(c => !near.includes(c)), top = near.length ? near : far.slice(0, 2), rest = L.filter(c => !top.includes(c));
    return `<details class="sc-acc wide" open><summary>${svg('call')}<b>المسئولون عن الصرف بالشركة</b></summary>
      ${L.length ? `<div class="sc-cts">${top.map(c => contactCard(c)).join('')}</div>${rest.length ? `<details class="sc-more"><summary>باقي المناطق (${amt(rest.length)})</summary><div class="sc-cts">${rest.map(c => contactCard(c)).join('')}</div></details>` : ''}`
        : `<p class="sc-hint">سلّم طلبك لقسم الرعاية الاجتماعية${info().workplace ? ` بسنترال ${esc(info().workplace)}` : ' بالسنترال التابع له'}. أسماء المسئولين وأرقامهم تظهر هنا فور تسجيلها.</p>`}</details>`;
  }
  function applyBtns(un, co) {
    const { kind, rel } = cur(), mineCo = coItems().find(x => LIVE.includes(x.status) && x.type_code === kind && x.subject_relation === rel), canCo = co && info().eligible !== false, canUn = un && un.ok;
    return `<div class="m-sec-hd sc-go"><h3>قدّم طلبك</h3></div><div class="sc-btns">
      <a class="u${canUn ? '' : ' off'}" ${canUn ? 'href="#/grants/union"' : 'aria-disabled="true"'}>${svg('union')}<span><b>تقديم طلب صرف للنقابة</b><small>${canUn ? `${amt(un.amount)} جنيه — تُراجعه النقابة وتصرفه` : un ? 'للمشتركين في النقابة العامة فقط' : 'لا تشمل هذه الحالة'}</small></span><em>‹</em></a>
      <a class="f${canCo ? '' : ' off'}" ${!canCo ? 'aria-disabled="true"' : mineCo && !isChild(rel) ? `href="#/grants" data-scgo="${esc(mineCo.id)}"` : 'href="#/grants/company"'}>${svg('firm')}<span><b>تقديم طلب صرف للشركة</b><small>${canCo ? (mineCo ? `لديك طلب رقم ${esc(mineCo.req_no)} — ${esc(mineCo.status)}` : `${amt(co.amount)} جنيه — نموذج جاهز للطباعة والمتابعة`) : co ? 'للموظفين بالخدمة فقط (تُصرف على المرتب)' : 'غير متاحة حالياً'}</small></span><em>‹</em></a></div>`;
  }

  // ── بطاقة طلب الشركة: خطوات + مستندات تُعلَّم بلمسة + إجراءات ──
  function reqCard(q, admin) {
    const K = KIND[q.type_code], step = { 'قيد التجهيز': 0, 'جاهز للتقديم': 1, 'مقدَّم للشركة': 2, 'مصروف': 3 }[q.status], D = q.docs || [], need = D.filter(d => !d.opt), ready = need.filter(d => d.ready).length;
    const prep = ['قيد التجهيز', 'جاهز للتقديم'].includes(q.status), b = (act, ic, t, cls = 'sec') => `<button type="button" class="btn sm ${cls}" data-scact="${act}" data-id="${q.id}">${svg(ic)}${t}</button>`;
    return `<article class="sc-req" data-screq="${q.id}"><header><i>${svg('firm')}</i><div><b>${esc(q.type_name)}</b><small>رقم ${esc(q.req_no)}</small></div><span class="pill ${PILL[q.status] || ''}">${esc(q.status)}</span></header>
      ${admin && q.person ? `<div class="sc-who"><b>${esc(q.person.full_name)}</b> <small>${esc([q.person.job_id, q.person.workplace, q.person.phone].filter(Boolean).join(' · '))}</small></div>` : ''}
      <div class="sc-meta"><span>${esc(q.subject_relation === 'العضو' ? 'صاحب الطلب' : q.subject_name)}${q.subject_relation === 'العضو' ? '' : ` (${esc(q.subject_relation)})`}</span><span>${dt(q.event_date)}</span><strong>${amt(q.amount)} جنيه</strong></div>
      ${step != null ? `<ol class="sc-line">${['تجهيز المستندات', 'جاهز', 'قُدّم للشركة', 'صُرف على المرتب'].map((t, i) => `<li class="${i < step || step === 3 ? 'ok' : i === step ? 'on' : ''}">${t}${i === 2 && q.submitted_on ? `<small>${dt(q.submitted_on)}</small>` : i === 3 && q.paid_on ? `<small>${dt(q.paid_on)}</small>` : ''}</li>`).join('')}</ol>` : ''}
      ${q.reason ? `<div class="alert ${q.status === 'مرفوض' ? 'bad' : 'warn'}">${q.status === 'مرفوض' ? 'سبب الرفض' : 'السبب'}: ${esc(q.reason)}</div>` : ''}
      ${q.co_job || q.co_name ? `<p class="sc-hint">الموظف الآخر: ${esc([q.co_name, q.co_job && 'رقم ' + q.co_job].filter(Boolean).join(' — '))} — تُصرف لأحدكما فقط.</p>` : ''}
      ${prep ? `<div class="sc-prog"><b>المستندات الجاهزة ${amt(ready)} من ${amt(need.length)}</b><i><s style="width:${need.length ? Math.round(ready * 100 / need.length) : 100}%"></s></i></div>
        <div class="sc-tick">${D.map((d, i) => `<label><input type="checkbox" data-sctick="${q.id}" value="${i}" ${d.ready ? 'checked' : ''}><span>${esc(d.name)}${d.opt ? ' <small>إن وُجد</small>' : ''}</span></label>`).join('')}</div>` : ''}
      ${prep && !admin && myOffice() && myOffice().address ? `<p class="sc-hint">مكان التسليم: <b>${esc(myOffice().address)}</b></p>` : ''}
      <div class="sc-acts">${LIVE.includes(q.status) ? b('print', 'print', 'طباعة الطلب') : ''}${LIVE.includes(q.status) && !admin && (info().contacts || []).length ? b('send', 'chat', 'مراسلة المسئول') : ''}
        ${prep ? b('submit', 'send', admin ? 'قُدّم للشركة' : 'قدّمته للشركة', '') : ''}${q.status === 'مقدَّم للشركة' ? b('paid', 'pay', 'اتصرف على المرتب', '') + b('reject', 'doc', 'اترفض') : ''}
        ${LIVE.includes(q.status) ? `<button type="button" class="linkbtn sc-x" data-scact="cancel" data-id="${q.id}">إلغاء الطلب</button>` : ''}</div></article>`;
  }

  function view() {
    const { kind } = cur(), co = coType(kind), un = union(), live = coItems().filter(x => LIVE.includes(x.status)), liveU = unItems().filter(unLive), old = coItems().filter(x => !LIVE.includes(x.status)), oldU = unItems().filter(g => !unLive(g));
    const other = (S.grtTypes || []).filter(t => t.active !== false && !KIND[t.code]);
    return `<div class="sc">${hero(un, co)}
      ${live.length || liveU.length ? `<div class="m-sec-hd"><h3>طلباتك الجارية</h3><span class="hm-cnt">${amt(live.length + liveU.length)}</span></div>${live.map(q => reqCard(q)).join('')}${liveU.map(g => grantCard(g, false)).join('')}` : ''}
      ${two(un, co)}${rulesCard(co)}${docsCard(un)}${contactsCard()}${applyBtns(un, co)}
      ${other.length && S.grtElig !== false ? `<div class="sc-other"><span>منح أخرى من النقابة:</span>${other.map(t => `<a href="#/grants/union/${esc(t.code)}">${esc(t.name)}</a>`).join('')}</div>` : ''}
      ${old.length || oldU.length ? `<details class="sc-more"><summary>طلبات سابقة (${amt(old.length + oldU.length)})</summary>${old.map(q => reqCard(q)).join('')}${oldU.map(g => grantCard(g, false)).join('')}</details>` : ''}</div>`;
  }

  // ── نموذج طلب الشركة ──
  function form() {
    const { kind, rel } = cur(), K = KIND[kind], co = coType(kind), F = S.scF || {}, kin = info().kin || {}, k = isChild(rel) ? kin.child : isParent(rel) ? kin.parent : null;
    const back = '<a href="#/grants" class="btn sm sec sc-back">→ الرعاية الاجتماعية</a>';
    if (info().eligible === false) return `<div class="sc">${back}<div class="card empty">منحة الشركة تُصرف على المرتب، فهي للموظفين بالخدمة فقط.</div></div>`;
    if (!co) return `<div class="sc">${back}<div class="card empty">منحة الشركة غير متاحة حالياً لهذه الحالة.</div></div>`;
    const fam = (((S.me || {}).profile || {}).family || []).filter(f => f.relation === rel), self = rel === 'العضو', two = isChild(rel) || isParent(rel), D = coDocs(co, rel);
    const qCo = isChild(rel) ? `هل ${fem() ? 'زوجك موظف' : 'زوجتك موظفة'} بالشركة؟` : 'هل لك أخ أو أخت موظف بالشركة؟';
    return `<div class="sc">${back}<section class="sc-hero ${kind === 'DEATH' ? 'calm' : ''}"><div class="sc-hd"><i>${svg('firm')}</i><div><small>طلب صرف للشركة</small><h2>${esc(co.title)}</h2></div><strong>${amt(co.amount)}<em> جنيه</em></strong></div>${picker()}</section>
      <form id="scf" class="card sc-form">
        ${self ? `<div class="sc-self">${svg('check')}<span>صاحب المناسبة: <b>${esc(me().full_name || '')}</b></span></div>`
          : `${fam.length ? `<label class="f"><span>${kind === 'DEATH' ? 'اسم المتوفى' : 'صاحب المناسبة'}</span><select class="input" name="fam">${fam.map(f => `<option value="${esc(f.id)}" ${F.fam === f.id ? 'selected' : ''}>${esc(f.full_name)}</option>`).join('')}<option value="" ${F.fam === '' ? 'selected' : ''}>اسم آخر غير مسجّل في أسرتي</option></select></label>` : ''}
            <label class="f" id="scNm" ${fam.length && F.fam !== '' ? 'hidden' : ''}><span>${kind === 'DEATH' ? 'اسم المتوفى' : 'صاحب المناسبة'} بالكامل (كما في المستند الرسمي)</span><input class="input" name="subject_name" value="${esc(F.subject_name || '')}" autocomplete="off"></label>`}
        ${kind === 'MARRIAGE' ? `<label class="f"><span>اسم الطرف الآخر في عقد الزواج (اختياري — يُكتب في الطلب)</span><input class="input" name="partner_name" value="${esc(F.partner_name || '')}" autocomplete="off"></label>` : ''}
        <label class="f"><span>${K.date}</span><input class="input" type="date" name="event_date" max="${todayEg()}" value="${esc(F.event_date || '')}" required></label>
        ${two ? `<fieldset class="sc-co"><legend>${qCo}</legend>
          ${k ? `<div class="sc-note">${svg('once')}<div>حسب بيانات أسرتك، <b>${esc(k.name)}</b> (رقم ${esc(k.job || '—')}) من موظفي الشركة. تُصرف المنحة لأحدكما فقط.</div></div>`
            : `<div class="sc-yn"><label><input type="radio" name="coq" value="0" ${F.co ? '' : 'checked'}><span>لا</span></label><label><input type="radio" name="coq" value="1" ${F.co ? 'checked' : ''}><span>نعم</span></label></div>`}
          <div id="scCo" ${k || F.co ? '' : 'hidden'}>${k ? '' : `<div class="grid2"><label class="f"><span>رقمه الوظيفي</span><input class="input" name="co_job" inputmode="numeric" dir="ltr" value="${esc(F.co_job || '')}"></label><label class="f"><span>اسمه (لو من محافظة أخرى)</span><input class="input" name="co_name" value="${esc(F.co_name || '')}"></label></div>`}
            <label class="sc-agree"><input type="checkbox" name="agree" ${F.agree ? 'checked' : ''}><span>أقر بأنه لم يتقدم ولن يتقدم لصرف نفس المنحة عن هذه الواقعة.</span></label></div></fieldset>` : ''}
        <details class="sc-more"><summary>هتحتاج ${amt(D.filter(d => !d.opt).length)} مستندات</summary><ul class="sc-docs">${D.map(d => `<li><span>${esc(d.n)}</span>${d.opt ? '<i><em>إن وُجد</em></i>' : ''}</li>`).join('')}</ul></details>
        <div id="ferr"></div><button class="btn block sc-submit" type="submit">إنشاء طلب الشركة</button>
        <p class="sc-hint">الطلب بيتجهّز للطباعة والتوقيع، والتسليم يدوياً ${myOffice() && myOffice().address ? `في: ${esc(myOffice().address)}` : 'لقسم الرعاية الاجتماعية بالسنترال'}.</p></form></div>`;
  }
  // طلب النقابة: نفس النموذج الحالي مع تعبئة الحالة المختارة
  function unionForm(code) {
    const { rel } = cur(), t = code && (S.grtTypes || []).find(x => x.code === code);
    return `<div class="sc"><a href="#/grants" class="btn sm sec sc-back">→ الرعاية الاجتماعية</a>${grantsView(t ? { type: t.code } : { type: cur().kind, rel })}</div>`;
  }

  // ── نموذج A4 للشركة (بلا ترويسة النقابة: مقدَّم من الموظف لجهة عمله) ──
  function printHTML(q) {
    const own = !q.person || q.person.job_id === me().job_id, p = { ...(q.person || {}), ...(own ? me() : {}) }, f = p.gender === 'أنثى', mar = q.type_code === 'MARRIAGE', self = q.subject_relation === 'العضو', wp = (q.person || {}).workplace || p.workplace, of = office(wp), area = of && of.place ? ` — ${esc(of.place)}` : '';
    const what = mar ? (self ? 'زواجي' : `زواج ${q.subject_relation === 'ابن' ? 'ابني' : 'ابنتي'}`) : `وفاة ${KIND.DEATH.rel[q.subject_relation] || esc(q.subject_relation)}`;
    const blank = '<span class="sc-dots"></span>', sig = (t, s) => `<div class="ed-sig"><div class="ed-sig-hd">${t}</div><div class="ed-sig-bd"><div class="ed-sig-nm">${s || ''}</div><div class="ed-sig-ln">التوقيع: ....................</div></div></div>`;
    return `<div class="erp-doc ed-mod compact-a4 sc-a4" data-doctitle="طلب صرف منحة ${mar ? 'زواج' : 'وفاة'} — ${esc(q.req_no)}"><div class="ed-inner"><div class="ed-body">
      <div class="sc-mast"><div><b>طلب صرف منحة ${mar ? 'زواج' : 'وفاة'} على المرتب</b><small>الشركة المصرية للاتصالات — قسم الرعاية الاجتماعية${area}</small></div><div><span>رقم المتابعة</span><b>${esc(q.req_no)}</b><span>${dt(String(q.created_at || '').slice(0, 10))}</span></div></div>
      <div class="ed-box"><b>السيد الأستاذ / مسئول الرعاية الاجتماعية${area}</b><div>تحية طيبة وبعد،،</div><div>مقدمه لسيادتكم ${f ? 'الموظفة' : 'الموظف'} / <b>${esc(p.full_name || '')}</b>، أرجو التفضل بالموافقة على صرف المنحة المقررة من الشركة بمناسبة <b>${what}</b>${self ? '' : ` / <b>${esc(q.subject_name)}</b>`}${mar && q.partner_name ? ` ${self ? 'من' : 'على'} / <b>${esc(q.partner_name)}</b>` : ''} بتاريخ ${dt(q.event_date)}، ومرفق طيه المستندات المبيّنة أدناه. وتفضلوا بقبول فائق الاحترام.</div></div>
      ${edMoney(q.amount, 'قيمة المنحة المقررة')}
      ${edGrid([[6, 'اسم الموظف', `<b>${esc(p.full_name || '')}</b>`], [3, 'الرقم الوظيفي', esc(p.job_id || '') || blank], [3, 'الرقم القومي', own && me().national_id ? `<span dir="ltr">${esc(me().national_id)}</span>` : blank],
        [4, 'الوظيفة', esc(p.job_title || '') || blank], [4, 'جهة العمل', esc(wp || '') || blank], [4, 'رقم الموبايل', p.phone ? `<span dir="ltr">${esc(p.phone)}</span>` : blank],
        [4, 'نوع المنحة', mar ? 'زواج' : 'وفاة'], [4, 'صلة صاحب الواقعة', self ? 'الموظف نفسه' : esc(q.subject_relation)], [4, 'تاريخ الواقعة', dt(q.event_date)]])}
      <div class="ed-sec">المستندات المرفقة</div>
      <table class="ed-tbl"><thead><tr><th class="c" style="width:36px">م</th><th>المستند</th><th class="c" style="width:90px">مرفق</th><th class="c" style="width:150px">مراجعة القسم</th></tr></thead><tbody>${(q.docs || []).map((d, i) => `<tr><td class="c">${numAr(i + 1)}</td><td class="tx"><b>${esc(d.name)}</b>${d.opt ? ' <small>(إن وُجد)</small>' : ''}</td><td class="c">${d.ready ? '☑' : '☐'}</td><td></td></tr>`).join('')}</tbody></table>
      <div class="ed-box gold"><b>إقرار:</b> أقر أنا ${f ? 'الموقّعة' : 'الموقّع'} أدناه بصحة البيانات والمستندات، وبأنه لم يسبق لي صرف هذه المنحة عن نفس الواقعة${isChild(q.subject_relation) || isParent(q.subject_relation)
        ? `، وبأن ${isChild(q.subject_relation) ? (f ? 'زوجي' : 'زوجتي') : 'أياً من أشقائي'}${q.co_name || q.co_job ? ` (${esc([q.co_name, q.co_job && 'رقم وظيفي ' + q.co_job].filter(Boolean).join(' — '))})` : ''} ${isChild(q.subject_relation) ? '— إن كان من العاملين بالشركة —' : 'العاملين بالشركة'} لم يتقدم ولن يتقدم لصرفها` : ''}، وأتحمل المسئولية عن ذلك.</div>
      <div class="ed-sigs" style="grid-template-columns:repeat(3,1fr)">${sig(f ? 'مقدمة الطلب' : 'مقدم الطلب', esc(p.full_name || ''))}${sig('استلام قسم الرعاية الاجتماعية')}${sig('الاعتماد')}</div>
      <div class="sc-stub"><b>إيصال استلام (يُسلَّم للموظف)</b><span>استلمنا طلب رقم ${esc(q.req_no)} من ${esc(p.full_name || '')} بتاريخ ${'....../....../............'}</span><span>اسم المستلم وتوقيعه: ..............................</span></div>
    </div></div></div>`;
  }

  // ── التحميل والمسارات ──
  async function load() {
    if (!S.coAt || Date.now() - S.coAt > 60000 || S.coFor !== (me().id || '')) {
      const [t, m, c] = await Promise.all([call('GRT_TYPES'), call('GRT_MY'), call('GRT_CO_INFO')]);
      S.grtTypes = t.success ? t.items : []; S.grtElig = t.eligibleToday; S.grtIsBoard = !!(t.success && t.isBoardMember); S.grtMy = m.success ? m.items : [];
      S.coInfo = c.success ? c : { types: [], contacts: [], items: [] }; S.coAt = t.success && c.success ? Date.now() : 0; S.coFor = me().id || '';
    }
    const c = cur(); if (!relsOf(c.kind).includes(c.rel)) c.rel = relsOf(c.kind)[0];
    S.scDocs = unType(c.kind) ? await grtReqDocs(c.kind, c.rel) : [];
  }
  async function route(h) { await load(); const [, , page, code] = h.split('/'); return page === 'company' ? form() : page === 'union' ? unionForm(code) : view(); }

  const byId = id => [...coItems(), ...((S.coAdm || {}).items || [])].find(x => x.id === id);
  const put = q => [info(), S.coAdm || {}].forEach(o => { if (o.items) o.items = o.items.map(x => x.id === q.id ? q : x); });
  const message = q => c => [`السلام عليكم ${/^(ال)?[أا]ستاذ|^(ال)?(مهندس|دكتور)|^\S{1,2}\s*\//.test(c.name) ? c.name : 'أ/ ' + c.name}`, `مقدّم الطلب: ${me().full_name || ''} — رقم وظيفي ${me().job_id || ''}`, `الموضوع: طلب صرف ${q.type_name} رقم ${q.req_no}`,
    `الحالة: ${q.subject_relation === 'العضو' ? 'زواج الموظف' : `${q.subject_name} (${q.subject_relation})`} بتاريخ ${fmtDate(q.event_date)}`, q.status === 'جاهز للتقديم' ? 'المستندات كاملة وجاهزة للتسليم.' : '', 'برجاء الإفادة بموعد ومكان التسليم، ولكم جزيل الشكر.'].filter(Boolean).join('\n');
  async function setStatus(b, q, status, extra, msg) {
    const r = await busy(b, () => call('GRT_CO_STATUS', { id: q.id, status, ...extra })); if (!r.success) { toast(r.message, true); return false; }
    put(r.request); toast(msg); softRender(); return true;
  }
  // تاريخ التقديم/الصرف في نافذة صغيرة (اليوم افتراضياً)
  function askDate(q, title, label, min, status, msg) {
    openModal(`<h3>${title}</h3><form id="scd"><label class="f"><span>${label}</span><input class="input" type="date" name="date" min="${esc(min)}" max="${todayEg()}" value="${todayEg()}" required></label>
      <div class="acts"><button class="btn" type="submit">حفظ</button><button class="btn sec" type="button" data-close>رجوع</button></div></form>`, m => {
      m.querySelector('#scd').onsubmit = async e => { e.preventDefault(); if (await setStatus(e.target.querySelector('[type=submit]'), q, status, { date: e.target.date.value }, msg)) closeModal(); }; });
  }
  async function act(b) {
    const q = byId(b.dataset.id), a = b.dataset.scact; if (!q) return;
    if (a === 'print') return printDoc(printHTML(q));
    if (a === 'send') return openModal(`<h3>مراسلة مسئول الصرف</h3><p class="sc-hint">الرسالة بتتكتب تلقائياً ببيانات طلبك — راجعها قبل الإرسال.</p><div class="sc-cts">${(info().contacts || []).map(c => contactCard(c, message(q))).join('')}</div>`);
    if (a === 'submit') {
      const left = (q.docs || []).filter(d => !d.opt && !d.ready).length;
      if (left && !await uiConfirm({ title: 'مستندات غير مكتملة', msg: `فيه ${amt(left)} مستندات لسه ما اتعلّمش عليها إنها جاهزة. تسجّل التقديم رغم كده؟`, tone: 'warn', okText: 'تسجيل التقديم' })) return;
      return askDate(q, 'تسجيل تقديم الطلب للشركة', 'تاريخ تسليم الطلب', q.event_date, 'مقدَّم للشركة', 'اتسجّل التقديم ✓');
    }
    if (a === 'paid') return askDate(q, 'تسجيل الصرف على المرتب', 'تاريخ الصرف', q.submitted_on || q.event_date, 'مصروف', 'اتسجّل الصرف ✓');
    if (a === 'reject') { const reason = await uiPrompt({ title: 'الطلب اترفض؟', msg: 'اكتب سبب الرفض كما ورد من الشركة:', label: 'سبب الرفض', required: true, tone: 'bad', okText: 'تسجيل الرفض' }); if (reason) setStatus(b, q, 'مرفوض', { reason }, 'اتسجّل'); return; }
    if (a === 'cancel' && await uiConfirm({ title: 'إلغاء طلب الشركة', msg: 'هيتلغي الطلب من المتابعة هنا. لو كنت سلّمته للشركة لازم تبلّغهم بنفسك.', tone: 'bad', okText: 'إلغاء الطلب' })) setStatus(b, q, 'ملغى', {}, 'اتلغى الطلب');
  }
  function bind(app) {
    const all = (s, f) => app.querySelectorAll(s).forEach(f), f = app.querySelector('#scf');
    const keep = () => { if (f) { const d = formData(f), r = f.querySelector('[name=coq]:checked'); S.scF = { ...d, co: !!r && r.value === '1' }; } };
    all('[data-sckind]', b => b.onclick = () => { keep(); const c = cur(); if (c.kind === b.dataset.sckind) return; S.sc = { kind: b.dataset.sckind, rel: relsOf(b.dataset.sckind)[0] }; if (S.scF) { S.scF.fam = undefined; S.scF.subject_name = ''; S.scF.agree = false; } softRender(); });
    all('[data-screl]', b => b.onclick = () => { keep(); if (cur().rel === b.dataset.screl) return; cur().rel = b.dataset.screl; if (S.scF) { S.scF.fam = undefined; S.scF.subject_name = ''; S.scF.agree = false; S.scF.co = false; } softRender(); });
    all('[data-scact]', b => b.onclick = () => act(b));
    // طلب جارٍ لنفس الحالة (تُصرف مرة واحدة): الزر يذهب للطلب نفسه بدل نموذج جديد
    all('[data-scgo]', a => a.onclick = e => { e.preventDefault(); const q = app.querySelector(`[data-screq="${a.dataset.scgo}"]`); if (q) q.scrollIntoView({ behavior: 'smooth', block: 'center' }); });
    all('[data-sctick]', c => c.onchange = async () => {
      const id = c.dataset.sctick, ready = [...app.querySelectorAll(`[data-sctick="${id}"]:checked`)].map(x => +x.value), r = await call('GRT_CO_DOCS', { id, ready });
      if (!r.success) { c.checked = !c.checked; return toast(r.message, true); } put(r.request); softRender(); });
    all('[data-act=scShareDocs]', b => b.onclick = async () => {
      const K = KIND[cur().kind], D = docsList(union()), text = [`مستندات منحة ال${K.t} — ${K.rel[cur().rel]}`, ...D.map((d, i) => `${amt(i + 1)}. ${d.n} (${[d.co && 'الشركة' + (d.opt ? ' إن وُجد' : ''), d.un && 'النقابة'].filter(Boolean).join(' + ')})`)].join('\n');
      try { if (navigator.share) await navigator.share({ text }); else { await navigator.clipboard.writeText(text); toast('اتنسخت القائمة ✓'); } } catch (e) { if (e.name !== 'AbortError') toast('تعذّرت المشاركة', true); } });
    if (!f) return;
    const sync = () => { if (f.fam) f.querySelector('#scNm').hidden = f.fam.value !== ''; const r = f.querySelector('[name=coq]:checked'), x = f.querySelector('#scCo'); if (r && x) x.hidden = r.value !== '1'; };
    f.onchange = () => { f.querySelector('#ferr').innerHTML = ''; sync(); }; sync();
    f.onsubmit = async e => { e.preventDefault(); keep();
      const { kind, rel } = cur(), d = S.scF, err = m => { f.querySelector('#ferr').innerHTML = `<div class="alert bad">${esc(m)}</div>`; };
      const p = { type: kind, relation: rel, event_date: d.event_date, partner_name: d.partner_name, co: d.co, agree: !!d.agree };
      if (rel !== 'العضو') { if (d.fam) p.family_member_id = d.fam; else { if (!d.subject_name) return err('اكتب الاسم بالكامل كما في المستند الرسمي.'); p.subject_name = d.subject_name; } }
      if (d.co) { if (!d.co_job && !d.co_name) return err('اكتب الرقم الوظيفي أو اسم الموظف الآخر.'); p.co_job = d.co_job; p.co_name = d.co_name; }
      const r = await busy(f.querySelector('[type=submit]'), () => call('GRT_CO_APPLY', p)); if (!r.success) return err(r.message);
      S.scF = null; S.coAt = 0; toast('اتعمل الطلب ✓ رقم ' + r.request.req_no); location.hash = '#/grants'; };
  }
  return { route, bind, reqCard, svg, KIND, amt, PILL };
})();
// أسعار نشرة الإنترنت المنزلي للموظفين، بالقروش شاملة الضريبة.
// [السعة، الجمهور، الخط الأول، الخط الثاني]. لا نشتق أسعار البيع من نسبة الخصم.
const Telecom = (() => {
  const tiers=[['سوبر',30],['ميجا',70],['ألترا',100],['ماكس',200]];
  let plans=[],data=[['بدون إضافة',0,0]],games=[['بدون إضافة',0]];
  const money = n => `<bdi dir="ltr">${(n/100).toFixed(2)}</bdi> <small>جنيه</small>`;
  const title = p => `${p.name} ${p.gb} جيجا`;
  const options = (values, index) => values.map((v,i)=>`<option value="${i}" ${i===index?'selected':''}>${v}</option>`).join('');
  const priceRow = (k,v) => `<div class="net-row"><span>${k}</span><b>${v}</b></div>`;
  const illustration = `<svg class="net-art" aria-hidden="true" viewBox="0 0 130 120" fill="none" stroke-linecap="round" stroke-linejoin="round">
    <circle cx="65" cy="65" r="52" fill="#ffffff0d" stroke="#ffffff22"/>
    <path d="M16 79V47L65 11l49 36v32" stroke="#e8d6ff" stroke-width="2"/>
    <path d="M42 49q23-20 46 0M50 57q15-13 30 0M58 65q7-6 14 0" stroke="#ffd16a" stroke-width="4"/>
    <circle cx="65" cy="72" r="2.5" fill="#ffd16a"/>
    <path d="M30 85V61m70 24V61" stroke="#f5edff" stroke-width="4"/>
    <rect x="20" y="83" width="90" height="20" rx="7" fill="#eee4ff"/>
    <path d="M30 94h23" stroke="#55298a" stroke-width="4"/><path d="M83 94h1m7 0h1m7 0h1" stroke="#148370" stroke-width="4"/>
  </svg>`;
  const rates=['الجمهور','الخط الأول','الخط الثاني'];
  function extras(id,items){
    if(items.length===1)return '<p>لا توجد إضافات منشورة حاليًا.</p>';
    return `<div class="net-extras" id="net${id}">${items.slice(1).map(([label,c],i)=>`<button type="button" data-net-extra="${id}" data-index="${i+1}" aria-pressed="false">
      <bdi>${label}</bdi><small>${money(c)}</small></button>`).join('')}</div>`;
  }
  // كل بديل يتضمن باقة أساسية وإضافة عامة واحدة على الأكثر. لا تدخل الألعاب في سعة التصفح.
  function cheapest(rate,need,min,max,withExtra){
    const choices=[];
    for(const p of plans){
      if(p.speed<min || p.speed>max)continue;
      for(const [index,[,price,gb]] of data.entries()){
        if((index&&!withExtra)||p.gb+gb<need)continue;
        choices.push({p,index,capacity:p.gb+gb,cost:p.prices[rate]+price});
      }
    }
    return choices.sort((a,b)=>a.cost-b.cost||a.index-b.index||b.capacity-a.capacity)[0];
  }
  // جدول WE Business المرفق. الأسعار بالقروش كما وردت دون استنتاج نسبة ضريبة.
  const business={Value:[],Internet:[]};
  function businessView(promos){
    const metric=(n,label)=>`<div><bdi>${n==null?'—':n.toLocaleString('en-US')}</bdi>${label}</div>`;
    return `<section id="netBusiness" hidden>${promos}
      <div class="net-benefit wb-intro">
        <div><h3 dir="ltr">WE Business</h3><small>بيانات أولية</small></div>
        <p>الأسعار بالجنيه. شروط الاشتراك ومدة الباقات لسه غير مؤكدة.</p>
      </div>
      <div class="net-switch wb-switch" role="group" aria-label="نوع باقة الأعمال">
        <button type="button" data-wb="Value" aria-pressed="true"><bdi>Value</bdi> · وحدات ونت</button>
        <button type="button" data-wb="Internet" aria-pressed="false"><bdi>Internet</bdi> · نت فقط</button>
      </div>
      ${Object.entries(business).map(([family,rows])=>`
        <div class="wb-list" data-wb-list="${family}" ${family==='Internet'?'hidden':''}>
          ${!rows.length?'لا توجد باقات منشورة حاليًا.':''}
          ${rows.map(([name,mb,discount,taxed,units,minutes])=>`
            <article>
              <div class="wb-name"><h3 dir="ltr">${family} ${name}</h3>
                <span>بعد الضرائب <strong>${money(taxed)}</strong></span>
              </div>
              <div class="wb-metrics">
                ${metric(mb,'ميجابايت موبايل')}
                ${units?metric(units,'وحدة')+metric(minutes,'دقيقة داخل الشركة'):''}
                ${!units?metric((discount/100).toFixed(2),'جنيه بعد الخصم'):''}
              </div>
              ${units?`<div class="wb-before">السعر بعد الخصم وقبل الضرائب <b>${money(discount)}</b></div>`:''}
            </article>`).join('')}
        </div>`).join('')}
      <p class="net-foot">الشرطة (—) تعني أن الجدول لم يذكر قيمة لهذا البند.</p>
    </section>`;
  }

  function view(catalog){
    const list=kind=>catalog.filter(r=>r.kind===kind).map(r=>r.info).sort((a,b)=>(a.tier-b.tier)||(a.gb-b.gb)||(a.price-b.price));
    const cents=n=>Math.round(n*100);
    const promos=section=>catalog.filter(r=>r.kind==='offer'&&r.info.section===section).map(({info:v})=>
      `<section class="net-panel net-promo"><small>عرض ${v.end?'حتى '+dt(v.end):'متاح'}</small><h3>${esc(v.name)}</h3>
        <p>${esc(v.details)}</p>${v.price?`<b>${money(cents(v.price))}</b>`:''}</section>`).join('');
    {
      plans=list('home').map(v=>({name:tiers.find(t=>t[1]===v.tier)[0],speed:v.tier,gb:v.gb,prices:[v.retail,v.first,v.second].map(cents)}));
      data=[data[0],...list('extra').map(v=>[v.gb+' جيجا',cents(v.price),v.gb])];
      games=[games[0],...list('game').map(v=>[esc(v.name),cents(v.price)])];
      for(const k of ['Value','Internet'])business[k]=list(k).map(v=>[v.tier,v.mb,cents(v.price),cents(v.taxed),v.units,v.minutes||null]);
      WeGold.configure(list('gold'));
    }
    return `<div class="net-unit">
      <div class="net-switch wb-nav" role="group" aria-label="نوع الخدمة">
        <button type="button" data-net-tab="home" aria-pressed="true">الإنترنت المنزلي</button>
        <button type="button" data-net-tab="mobile" aria-pressed="false"><bdi dir="ltr">WE Gold</bdi></button>
        <button type="button" data-net-tab="business" aria-pressed="false"><bdi dir="ltr">WE Business</bdi></button>
      </div>
      ${businessView(promos('business'))}
      ${WeGold.view(promos('mobile'))}
      <div id="netHome">${promos('home')}
        <section class="net-benefit">
          <div><small>ميزة لموظفي الشركة</small><h3>دعم الإنترنت على خطّين</h3></div>
          <div class="net-benefit-grid">
            <div><b>خصم 25٪</b>على كل خط قبل الضريبة</div>
            <div><b>100 جنيه إضافية</b>خصم على الخط الأول</div>
          </div>
          <div class="net-benefit-foot">الخط التاني مش لازم يكون باسمك.<button type="button" data-net-jump="Line0">احسب دعمك ↓</button></div>
        </section>
        <div class="net-switch net-group" aria-label="عرض الأسعار">
          ${['الخط الأول','الخط الثاني','الجمهور'].map((t,i)=>`<button type="button" data-net-rate="${[1,2,0][i]}" aria-pressed="${!i}">${t}</button>`).join('')}
        </div>
        <section class="net-hero" id="netHero" hidden><div id="netSummary" aria-live="polite"></div>${illustration}</section>
        <section class="net-catalog">
          <div class="net-tit"><h3>الباقات الأساسية</h3><span>${plans.length} باقة</span></div>
          <p>الأسعار بالجنيه شاملة الضريبة. اختار السعة من أي سرعة.</p>
          <div class="net-shortcuts">
            <button type="button" data-net-jump="Extras">الباقات الإضافية ↓</button>
            <button type="button" data-net-jump="Finder">رشّح لي باقة ↓</button>
            <button type="button" data-net-jump="Compare">قارن ↓</button>
            <button type="button" data-net-jump="Contact">الدعم ↓</button>
          </div>
          <div id="netPlans"></div>
        </section>
        <section class="net-panel" id="netExtras">
          <div class="net-tit"><h3>الباقات الإضافية</h3><button type="button" data-net-jump="Plans">الأساسية ↑</button></div>
          <p>الأسعار للإضافة وحدها. اضغط مرة تانية لإلغاء الاختيار.</p>
          <h4>إنترنت إضافي</h4>${extras('Data',data)}
          <aside id="netAdvice" class="net-tip" hidden>
            <b>بتشحن الإضافة دي كل شهر؟</b>
            <div id="netSaving" aria-live="polite"></div>
            <details><summary>عدّل باقة المقارنة</summary>
              <label>باقتك الحالية<select id="netMonthly">${options(plans.map(title),0)}</select></label>
              <label>نوع السعر<select id="netMonthlyRate">${options(rates,1)}</select></label>
            </details>
          </aside>
          <h4>باقات الألعاب</h4>${extras('Games',games)}
          <p id="netGameNote" aria-live="polite"></p>
        </section>
        <section class="net-panel net-guide">
          <h3>فهم الباقات والدعم</h3>
          <details><summary>أزوّد السرعة ولا السعة؟</summary>
            <p>لو الباقة بتخلص بدري، اختار جيجابايت أكتر. سوبر 300 فيها ضعف سعة سوبر 150 بنفس السرعة. لو أجهزة كتير بتشتغل مع بعض، ميجا 150 بترفع السرعة من 30 إلى 70 ميجابت في الثانية بنفس السعة. اتأكد إن خطك يدعم السرعة.</p>
          </details>
          <details class="net-help"><summary>إزاي بيتحسب دعم الشركة؟</summary><div id="netSupport"></div></details>
        <details class="net-pair"><summary>احسب دعم الخطين معًا</summary>
          <div class="net-panel"><p>اختار باقة لكل خط. الحساب للباقات الأساسية فقط، وخصم الـ 100 جنيه بيتحسب مرة واحدة للخط الأول.</p>
            ${['الخط الأول','الخط الثاني'].map((label,i)=>`<label>${label}<select id="netLine${i}">${options(plans.map(p=>title(p)+' · '+p.speed+' ميجا'),0)}</select></label>`).join('')}
            <div id="netPair" aria-live="polite"></div>
          </div>
        </details>
        </section>
        <div class="net-layout">
          <section id="netFinder" class="net-panel">
            <div class="net-tit"><h3>أنسب باقة ليك</h3><span class="net-for"></span></div>
            <p>حدّد احتياجك عشان نرتّب الاختيارات حسب أقل تكلفة.</p>
            <label>استهلاكك بالجيجا<input id="netNeed" type="text" inputmode="numeric" maxlength="6" value="200" autocomplete="off"></label>
            <div class="net-fields"><label>أقل سرعة محتاجها<select id="netMin">${options(tiers.map(t=>t[1]+' ميجا'),0)}</select></label>
            <label>أقصى سرعة للخط<select id="netMax">${options(tiers.map(t=>t[1]+' ميجا'),3)}</select></label></div>
            <label class="net-check"><input id="netInclude" type="checkbox" checked> احسب كمان باقة مع إضافة إنترنت واحدة</label>
            <div id="netResult" aria-live="polite"></div>
            <p>الترشيح حسب الأسعار المنشورة، من غير إضافات الألعاب. اتأكد من صلاحية الإضافة قبل الاختيار.</p>
          </section>
          <section class="net-panel">
            <div class="net-tit"><h3>قارن باقتين</h3><span class="net-for"></span></div>
            <p>الأسعار للباقات الأساسية بدون إضافات.</p>
            <label>الباقة المختارة<select id="netCurrent">${options(plans.map(title),0)}</select></label>
            <label>الباقة التانية<select id="netCompare"></select></label>
            <div id="netDiff" aria-live="polite"></div>
          </section>
        </div>
        <p class="net-foot">الاختيارات للحساب والمقارنة فقط، ومش بتفعّل أي اشتراك.</p>
        <section class="net-panel" id="netContact">
          <h3>خدمة العملاء</h3>
          <div class="net-calls">
            <a href="tel:142"><b>142</b>دعم الموظفين</a>
            <a href="tel:111"><b>111</b>خدمة عملاء <bdi>WE</bdi></a>
          </div>
          <div class="net-source"><a dir="ltr" href="mailto:employee.support@te.eg">employee.support@te.eg</a></div>
          <h4>تطبيق <bdi>My WE</bdi></h4>
          <p>تابع استهلاكك وجدّد باقتك من التطبيق أو الموقع.</p>
          <div class="net-stores">
            <a href="https://play.google.com/store/apps/details?id=com.ucare.we" target="_blank" rel="noopener">Google Play</a>
            <a href="https://apps.apple.com/eg/app/my-we/id1413151505" target="_blank" rel="noopener">App Store</a>
            <a href="https://my.te.eg/" target="_blank" rel="noopener">الموقع</a>
          </div>
        </section>
        <p class="net-foot">المصدر هو نشرة باقات الإنترنت المنزلي للموظفين من المركز الإعلامي للجنة النقابية بالدقهلية. الأسعار بالجنيه وشاملة ضريبة القيمة المضافة. راجع الدعم للتأكد من سريان العرض قبل الاشتراك.</p>
      </div>
    </div>`;
  }
  function bind(root){
    const el = id => root.querySelector('#net'+id);
    let plan=plans[0], rate=1, other=plans[8]||plans[1]||plans[0];
    function pair(){
      const a=plans[el('Line0').selectedIndex], b=plans[el('Line1').selectedIndex];
      const sum=a.prices[1]+b.prices[2], retail=a.prices[0]+b.prices[0];
      el('Pair').innerHTML=priceRow('الخط الأول',money(a.prices[1]))+priceRow('الخط الثاني',money(b.prices[2]))+
        priceRow('إجمالي سعر الجمهور',money(retail))+`<div class="net-total">${priceRow('هتدفع للخطين',money(sum))}${priceRow('إجمالي التوفير',money(retail-sum))}</div>`;
    }
    let extra=0, game=0, best;
    function finder(){
      const value=el('Need').value.trim().replace(/[٠-٩]/g,c=>String(c.charCodeAt(0)-1632));
      const need=Number(value), min=tiers[el('Min').selectedIndex][1],max=tiers[el('Max').selectedIndex][1];
      const result=el('Result');
      best=null;
      if(!/^\d+$/.test(value)||need<1){result.textContent='اكتب عدد جيجابايت أكبر من صفر.';return;}
      if(min>max){result.textContent='السرعة المطلوبة أعلى من قدرة الخط. غيّر حدود السرعة.';return;}
      best=cheapest(rate,need,min,max,el('Include').checked);
      if(!best){result.textContent='السعة المطلوبة أكبر من المتاح بالاختيارات دي. جرّب تغيير السعة أو السماح بإضافة.';return;}
      const {p,index,capacity,cost}=best;
      const base=cheapest(rate,need,min,max,false);
      const alt=index&&base ? `<div>أوفر بـ ${money(base.cost-cost)} من ${title(base.p)} بدون إضافات.</div>`:'';
      result.innerHTML=`<div class="net-delta"><b>الأوفر · ${title(p)}${index?' + '+data[index][0]:''}</b>
        <div>${capacity} جيجا بسرعة ${p.speed} ميجا · ${money(cost)}</div>${alt}
        <div>${capacity>need?'زيادة عن احتياجك بـ '+(capacity-need)+' جيجا':'بتغطي احتياجك بالضبط'}</div></div>
        <button type="button" data-net-use>اعرض الترشيح</button>`;
    }
    function advice(){
      el('Advice').hidden=!extra||!plan;
      if(extra&&plan){
        const current=plans[+el('Monthly').value], r=+el('MonthlyRate').value;
        const [,cost,gb]=data[extra], need=current.gb+gb;
        const upgrade=cheapest(r,need,current.speed,current.speed,false);
        const saving=upgrade && current.prices[r]+cost-upgrade.cost;
        let note='مفيش باقة أساسية بنفس السرعة تغطّي '+need+' جيجا.';
        if(upgrade) note=saving>0
          ? `جرّب <b>${title(upgrade.p)}</b> بنفس السرعة. هتوفّر <b>${money(saving)} شهريًا</b> لو بتشحن مرة واحدة كل شهر.`
          : 'مفيش ترقية أوفر بنفس السرعة تغطّي '+need+' جيجا. خليك على الإضافة لو محتاجها.';
        el('Saving').innerHTML=`<small>لو باقتك ${title(current)} · ${rates[r]}</small><div>${note}</div>`;
      }
      el('GameNote').textContent=game?'لو بتشحن للألعاب كل شهر، راجع استخدامك في My WE. إضافة الألعاب مش بديل مباشر لجيجات التصفح.':'باقات الألعاب منفصلة عن سعة التصفح.';
      root.querySelectorAll('[data-net-extra]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.index===(b.dataset.netExtra==='Data'?extra:game))));
    }
    function compare(){
      const delta=other.prices[rate]-plan.prices[rate];
      const cap=other.gb-plan.gb, speed=other.speed-plan.speed;
      const diff=(v,label,unit)=>!v?'نفس '+label:label+' '+(v>0?'أعلى':'أقل')+' بـ '+Math.abs(v)+' '+unit;
      el('Diff').innerHTML=`<table><thead><tr><th>الباقة</th><th>${plan.name} ${plan.gb}</th><th>${other.name} ${other.gb}</th></tr></thead>
        <tbody><tr><th>السعة (جيجا)</th><td>${plan.gb}</td><td>${other.gb}</td></tr>
        <tr><th>السرعة (ميجا)</th><td>${plan.speed}</td><td>${other.speed}</td></tr>
        <tr><th>جنيه لكل جيجا</th><td>${(plan.prices[rate]/100/plan.gb).toFixed(2)}</td><td>${(other.prices[rate]/100/other.gb).toFixed(2)}</td></tr>
        <tr><th>السعر (جنيه)</th><td>${(plan.prices[rate]/100).toFixed(2)}</td><td>${(other.prices[rate]/100).toFixed(2)}</td></tr></tbody></table>
        <div class="net-delta"><b>${title(other)} ${delta?(delta>0?'أغلى':'أوفر')+' بـ '+money(Math.abs(delta)):'بنفس السعر'}</b>
        <div>${diff(cap,'السعة','جيجا')}، ${diff(speed,'السرعة','ميجابت/ث')}.</div></div>`;
    }
    function draw(reveal=false){
      const [pub,first,second]=plan.prices;
      el('Summary').innerHTML=`<span>${rate?'دعم الشركة · '+(rate===1?'الخط الأول':'الخط الثاني'):'سعر الجمهور'} </span>
        <h2>${title(plan)} <small>· ${plan.speed} ميجا</small></h2>
        <strong>${money(plan.prices[rate])}</strong>
        <div>${rate?'وفّرت '+money(pub-plan.prices[rate])+' عن الجمهور':'شامل ضريبة القيمة المضافة'}</div>`;
      el('Monthly').value=plans.indexOf(plan);
      el('MonthlyRate').value=rate;
      el('Current').value=plans.indexOf(plan);
      root.querySelectorAll('.net-for').forEach(s=>s.textContent=rates[rate]);
      el('Support').innerHTML=`<p>الشركة بتدعم خطين للموظف. الخصم 25٪ لكل خط، ومعاه 100 جنيه إضافية للخط الأول فقط. مش شرط يكون الخط الثاني باسم الموظف.</p>
        <b>تفصيل ${title(plan)}</b>${priceRow('سعر الجمهور',money(pub))}${priceRow('فرق سعر الجمهور والخط الثاني',money(pub-second))}
        ${priceRow('سعر الخط الثاني',money(second))}${priceRow('سعر الخط الأول',money(first))}
        <p>الخصم الأساسي محسوب على السعر قبل الضريبة. القيم المعروضة حسب آخر تحديث للباقة.</p>`;
      const expanded=new Set([...el('Plans').querySelectorAll('details[open]')].map(d=>+d.dataset.speed));
      if(!el('Plans').children.length)expanded.add(plans[0]?.speed);
      if(reveal)expanded.add(plan.speed);
      el('Plans').innerHTML=tiers.filter(([,speed])=>plans.some(p=>p.speed===speed)).map(([name,speed])=>`<details class="net-tier" data-speed="${speed}" ${expanded.has(speed)?'open':''}>
        <summary><b>${uiIcon('wifi')} ${name}</b><span>${speed} ميجابت/ث</span></summary>
        <div class="net-head"><span>جيجا</span>${rates.map((t,i)=>`<span class="${rate===i?'net-active':''}">${t}</span>`).join('')}</div>
        ${plans.map((p,i)=>p.speed!==speed?'':`<button type="button" data-net-plan="${i}" aria-pressed="${p===plan}" aria-label="${title(p)}، ${rates[rate]} ${p.prices[rate]/100} جنيه">
          <span><i></i>${p.gb}</span>${p.prices.map((v,k)=>`<bdi class="${rate===k?'net-active':''}">${(v/100).toFixed(2)}</bdi>`).join('')}</button>`).join('')}
        </details>`).join('');
      el('Compare').innerHTML=plans.map((p,i)=>p===plan?'':`<option value="${i}" ${other===p?'selected':''}>${title(p)} · ${p.speed} ميجا</option>`).join('');
      if(plans.length>1)compare();else el('Compare').closest('section').hidden=true;
      advice();finder();
    }
    function choose(p){
      el('Hero').hidden=false;
      if(p===other) other=plan;
      plan=p;
    }
    WeGold.bind(root);
    const paths={home:'#/telecom',mobile:'#/telecom/gold',business:'#/telecom/business'};
    function tab(active){
      el('Home').hidden=active!=='home';
      el('Mobile').hidden=active!=='mobile';
      el('Business').hidden=active!=='business';
      root.querySelectorAll('[data-net-tab]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.netTab===active)));
    }
    tab(Object.keys(paths).find(k=>paths[k]===location.hash)||'home');
    root.querySelector('.net-unit').onclick=e=>{
      const b=e.target.closest('button');if(!b || b.closest('#netMobile'))return;
      const d=b.dataset;
      if(b.closest('.net-switch') && b.getAttribute('aria-pressed')==='true')return;
      if(b.closest('.net-switch')) b.parentElement.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));
      if(d.netExtra){
        const index=+d.index;
        if(d.netExtra==='Data')extra=extra===index?0:index;
        else game=game===index?0:index;
        advice();return;
      }
      if(d.netUse!=null && best){
        extra=best.index;choose(best.p);draw(true);
        jump(extra?'Extras':'Hero');return;
      }
      if(d.netJump){
        jump(d.netJump);return;
      }
      if(d.netTab){
        tab(d.netTab);
        history.replaceState(history.state,'',paths[d.netTab]);
        return;
      }
      if(d.wb){
        el('Business').querySelectorAll('[data-wb-list]').forEach(list=>list.hidden=list.dataset.wbList!==d.wb);
        return;
      }
      if(d.netRate!=null) rate=+d.netRate;
      if(d.netPlan!=null)choose(plans[+d.netPlan]);
      draw();
      if(d.netPlan!=null)jump('Hero');
    };
    if(!plans.length){
      el('Plans').textContent='لا توجد باقات أساسية منشورة.';
      root.querySelectorAll('.net-layout,.net-group,.net-guide,.net-shortcuts,#netExtras .net-tit button').forEach(x=>x.hidden=true);
      return;
    }
    el('Compare').onchange=e=>{other=plans[+e.target.value];compare();};
    el('Line0').onchange=el('Line1').onchange=pair;
    pair();
    function jump(id){
      const panel=el(id).closest(id==='Line0'?'details':'section');
      if(id==='Line0'){
        el(id).closest('details').open=true;
      }
      panel.tabIndex=-1;
      panel.focus({preventScroll:true});
      panel.scrollIntoView({block:'start'});
    }
    el('Current').onchange=e=>{choose(plans[+e.target.value]);draw(true);};
    el('Monthly').onchange=el('MonthlyRate').onchange=advice;
    el('Need').oninput=finder;
    el('Min').onchange=el('Max').onchange=el('Include').onchange=finder;
    draw();
  }
  return {view,bind};
})();

// ───────── حجز الأجهزة (تنظيم ودعم فقط — لا أثر مالي) ─────────
const dvbN = v => Number(v || 0).toLocaleString('ar-EG', { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: false });
// التواريخ موحّدة بصيغة 2026/12/12 (والوقت 04:46 م)
const ymd = d => { const p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}/${p(d.getMonth() + 1)}/${p(d.getDate())}`; };
const hm12 = d => { const h = d.getHours(), p = n => String(n).padStart(2, '0'); return `${p(h % 12 || 12)}:${p(d.getMinutes())} ${h < 12 ? 'ص' : 'م'}`; };
const dvbTs = v => { if (!v) return ''; const d = new Date(v); return isNaN(d) ? '' : `<span class="dt" dir="ltr">${ymd(d)} ${hm12(d)}</span>`; };

// صورة افتراضية حسب الماركة والنوع (رسم داخلي بألوان الماركة — بلا روابط خارجية ولا شعارات رسمية)
const DVB_BRANDS = {
  'tp-link': ['#0b8f86', '#4acbc0', 'tp-link', '700'], panasonic: ['#0041c0', '#5c8bf0', 'Panasonic', '700'], gigaset: ['#d1004d', '#ff5c91', 'gigaset', '700'],
  alcatel: ['#3d4fe0', '#8e9bff', 'alcatel', '700'], zte: ['#0068b7', '#47a3eb', 'ZTE', '800;letter-spacing:2px'], tenda: ['#e8590c', '#ffa26b', 'Tenda', '700'],
  mercusys: ['#5a2fd6', '#a48bff', 'MERCUSYS', '700;letter-spacing:1px'], 'd-link': ['#0d79b6', '#56b7ea', 'D-Link', '700'], philips: ['#0b5ed7', '#6ea8fe', 'PHILIPS', '700;letter-spacing:2px'],
  microsoft: ['#107c10', '#5fd35f', 'Xbox', '700'], nintendo: ['#e60012', '#ff6b74', 'Nintendo', '700'],
  samsung: ['#1428A0', '#4b6cf7', 'SAMSUNG', '800;letter-spacing:2px'], apple: ['#1d1d1f', '#8e8e93', 'Apple', '600;letter-spacing:.5px'],
  xiaomi: ['#FF6900', '#ffa45c', 'Xiaomi', '700'], redmi: ['#E31B23', '#ff7a7f', 'Redmi', '800'], oppo: ['#1BA784', '#7ee2c4', 'oppo', '700;letter-spacing:2px'],
  realme: ['#d9a900', '#FFC915', 'realme', '800'], vivo: ['#415FFF', '#93a6ff', 'vivo', '700;letter-spacing:1px'], honor: ['#0b1e3f', '#3d78d8', 'HONOR', '700;letter-spacing:3px'],
  huawei: ['#CF0A2C', '#ff6b81', 'HUAWEI', '700;letter-spacing:2px'], infinix: ['#111', '#56d364', 'Infinix', '800'], tecno: ['#0055FF', '#7aa7ff', 'TECNO', '800;letter-spacing:2px'],
  nokia: ['#124191', '#5d85d6', 'NOKIA', '800;letter-spacing:2px'], motorola: ['#001428', '#5C92FA', 'motorola', '600'], lenovo: ['#E2231A', '#ff8a85', 'Lenovo', '700'],
  hp: ['#0096D6', '#7dd3fc', 'hp', '800;font-style:italic'], dell: ['#007DB8', '#6cc4f0', 'DELL', '800;letter-spacing:3px'], asus: ['#00539B', '#5aa0e6', 'ASUS', '800;letter-spacing:2px'],
  acer: ['#4b8a00', '#83B81A', 'acer', '800'], msi: ['#c00', '#ff6b6b', 'MSI', '900'], anker: ['#00A7E1', '#7ddcff', 'ANKER', '800;letter-spacing:2px'],
  jbl: ['#FF3300', '#ff8a66', 'JBL', '900'], sony: ['#111', '#888', 'SONY', '700;letter-spacing:3px'], baseus: ['#222', '#f0b429', 'Baseus', '700'], oraimo: ['#1a8f3c', '#7bd88f', 'oraimo', '800'],
};
function dvbKind(i) {
  const t = [i.product, i.model, (i.specs || {})['النوع'], i.capacity].join(' ').toLowerCase();
  const has = (...w) => w.some(x => t.includes(x));
  const tk = { gaming: 'console', cordless: 'cordless', router: 'router', mifi: 'mifi', repeater: 'repeater', simrouter: 'simrouter' }[i.type_code];
  if (tk) return tk;
  if (i.type_code === 'laptop' || has('laptop', 'لابتوب', 'macbook', 'notebook', 'vivobook', 'ideapad', 'thinkpad', 'aspire', 'inspiron')) return 'laptop';
  if (has('tab', 'تابلت', 'ipad')) return 'tablet';
  if (has('watch', 'ساعة')) return 'watch';
  if (has('باور', 'power', 'mah')) return 'power';
  if (has('كابل', 'cable', 'وصلة', 'وصله')) return 'cable';
  if (has('buds', 'pods', 'ايربود', 'إيربود', 'earbud', 'tws')) return 'buds';
  if (has('شاحن', 'charger', 'adapter', 'رأس')) return 'charger';
  if (has('flip', 'speaker', 'سبيكر', 'مكبر', 'charge ', 'go ')) return 'speaker';
  if (has('سماعة', 'headphone', 'tune', 'headset', 'wh-', 'هيدفون')) return 'head';
  return i.type_code === 'acc' ? 'buds' : 'phone';
}
function dvbArt(i) {
  const k = String(i.brand || '').trim().toLowerCase().split(/\s+/)[0], b = DVB_BRANDS[k] || ['#4a1f80', '#9b5de5', i.brand || '', '700'];
  const [c1, c2, name, fw] = b, kind = dvbKind(i), u = Math.random().toString(36).slice(2, 7), g = 'g' + u, m = 'm' + u, sh = 's' + u;
  const defs = `<defs><linearGradient id="${g}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient>
    <linearGradient id="${m}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f4f4f6"/><stop offset="1" stop-color="#c9cad0"/></linearGradient>
    <radialGradient id="${sh}"><stop offset="0" stop-color="rgba(0,0,0,.28)"/><stop offset="1" stop-color="rgba(0,0,0,0)"/></radialGradient></defs>`;
  const lens = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#0d0d10" stroke="#3a3a40" stroke-width="1.2"/><circle cx="${x - r * .3}" cy="${y - r * .3}" r="${r * .28}" fill="rgba(140,170,255,.55)"/>`;
  const cam = k === 'apple' ? `<rect x="80" y="14" width="30" height="30" rx="8" fill="rgba(255,255,255,.22)"/>${lens(88, 22, 5.5)}${lens(88, 36, 5.5)}${lens(102, 29, 5.5)}`
    : k === 'samsung' ? `${lens(86, 20, 5.5)}${lens(86, 33, 5.5)}${lens(86, 46, 5.5)}<circle cx="97" cy="20" r="1.8" fill="#fff8d0"/>`
    : `<rect x="78" y="13" width="34" height="34" rx="17" fill="rgba(0,0,0,.25)"/>${lens(88, 24, 5)}${lens(102, 24, 5)}${lens(95, 37, 5)}`;
  const art = {
    phone: `<ellipse cx="80" cy="114" rx="52" ry="5" fill="url(#${sh})"/>
      <g transform="rotate(-8 95 60)"><rect x="74" y="6" width="50" height="104" rx="11" fill="url(#${g})" stroke="rgba(0,0,0,.25)"/>${cam}</g>
      <rect x="38" y="12" width="50" height="102" rx="11" fill="#111"/><rect x="40.5" y="14.5" width="45" height="97" rx="9" fill="url(#${g})" opacity=".92"/>
      <path d="M40.5 60c18-10 30 8 45-4v46a9 9 0 0 1-9 9H49.5a9 9 0 0 1-9-9z" fill="rgba(255,255,255,.16)"/><circle cx="63" cy="20" r="2.4" fill="#000"/>
      <text x="63" y="45" text-anchor="middle" font-size="11" font-weight="300" fill="#fff" font-family="system-ui">10:30</text>`,
    tablet: `<ellipse cx="80" cy="112" rx="60" ry="5" fill="url(#${sh})"/><rect x="22" y="14" width="116" height="90" rx="9" fill="#151517"/><rect x="26" y="18" width="108" height="82" rx="5" fill="url(#${g})"/><path d="M26 70c30-18 60 12 108-8v30a8 8 0 0 1-8 8H34a8 8 0 0 1-8-8z" fill="rgba(255,255,255,.15)"/>`,
    laptop: `<ellipse cx="80" cy="112" rx="70" ry="5" fill="url(#${sh})"/><rect x="26" y="14" width="108" height="72" rx="6" fill="#1b1b1e"/><rect x="29.5" y="17.5" width="101" height="65" rx="3" fill="url(#${g})"/>
      <path d="M29.5 60c30-16 60 10 101-6v25a3 3 0 0 1-3 3h-95a3 3 0 0 1-3-3z" fill="rgba(255,255,255,.15)"/><circle cx="80" cy="16" r="1" fill="#444"/>
      <path d="M12 88h136l-6 9a6 6 0 0 1-5 3H23a6 6 0 0 1-5-3z" fill="url(#${m})"/><rect x="68" y="88" width="24" height="3" rx="1.5" fill="#a7a8ae"/>`,
    buds: `<ellipse cx="80" cy="112" rx="46" ry="5" fill="url(#${sh})"/><rect x="44" y="52" width="72" height="56" rx="26" fill="url(#${m})" stroke="#b9bac0"/><path d="M44 74h72" stroke="#a9aab0" stroke-width="1.2"/>
      <circle cx="80" cy="90" r="2" fill="${c1}"/>
      <g><ellipse cx="58" cy="30" rx="13" ry="12" fill="#fafafa" stroke="#cfd0d5"/><rect x="52" y="34" width="9" height="26" rx="4.5" fill="#fafafa" stroke="#cfd0d5"/><ellipse cx="55" cy="28" rx="4" ry="3.5" fill="${c1}" opacity=".85"/></g>
      <g><ellipse cx="102" cy="30" rx="13" ry="12" fill="#fafafa" stroke="#cfd0d5"/><rect x="99" y="34" width="9" height="26" rx="4.5" fill="#fafafa" stroke="#cfd0d5"/><ellipse cx="105" cy="28" rx="4" ry="3.5" fill="${c1}" opacity=".85"/></g>`,
    console: `<ellipse cx="80" cy="114" rx="56" ry="5" fill="url(#${sh})"/><path d="M58 8q-14 0-14 14v80q0 8 8 8h18V8z" fill="#f4f4f6" stroke="#cfd0d6"/><path d="M102 8q14 0 14 14v80q0 8-8 8H90V8z" fill="#f4f4f6" stroke="#cfd0d6"/>
      <rect x="70" y="8" width="20" height="102" rx="3" fill="#18181c"/><rect x="72" y="14" width="16" height="3" rx="1.5" fill="url(#${g})"/>
      <g transform="translate(96 78)"><path d="M4 8q6-8 18-8h16q12 0 18 8l4 16q2 10-8 10q-6 0-10-8H18q-4 8-10 8q-10 0-8-10z" fill="#f4f4f6" stroke="#9a9aa2"/><path d="M22 6h16" stroke="url(#${g})" stroke-width="3" stroke-linecap="round"/><circle cx="14" cy="14" r="3" fill="#2a2a2e"/><circle cx="46" cy="14" r="3" fill="#2a2a2e"/></g>`,
    cordless: `<ellipse cx="80" cy="114" rx="54" ry="5" fill="url(#${sh})"/><path d="M30 110l8-30h84l8 30z" fill="#2a2a2e"/><rect x="40" y="80" width="80" height="10" rx="4" fill="url(#${g})"/>
      <g transform="rotate(-6 80 50)"><rect x="62" y="6" width="36" height="96" rx="12" fill="#25252a" stroke="#45454c"/><rect x="67" y="14" width="26" height="22" rx="3" fill="url(#${g})"/>
      ${[0, 1, 2, 3].map(r => [0, 1, 2].map(c => `<circle cx="${71 + c * 9}" cy="${48 + r * 9}" r="3" fill="#c9cad0"/>`).join('')).join('')}</g>`,
    router: `<ellipse cx="80" cy="114" rx="60" ry="5" fill="url(#${sh})"/>${[30, 58, 102, 130].map((x, n) => `<rect x="${x - 4}" y="${n % 3 ? 14 : 22}" width="8" height="${n % 3 ? 70 : 62}" rx="4" fill="#2a2a2e" transform="rotate(${(n - 1.5) * 6} ${x} 84)"/>`).join('')}
      <path d="M18 84h124l-8 22H26z" fill="url(#${g})"/><path d="M18 84h124l-4 6H22z" fill="rgba(255,255,255,.25)"/>${[0, 1, 2, 3, 4].map(n => `<circle cx="${52 + n * 14}" cy="97" r="2.2" fill="#7CFFB2"/>`).join('')}`,
    mifi: `<ellipse cx="80" cy="112" rx="46" ry="5" fill="url(#${sh})"/><g transform="rotate(-8 80 60)"><rect x="40" y="26" width="80" height="80" rx="18" fill="url(#${g})"/><rect x="54" y="40" width="52" height="30" rx="5" fill="#0d0d10"/>
      <path d="M62 62v-4M68 62v-8M74 62v-12" stroke="#7CFFB2" stroke-width="3" stroke-linecap="round"/><text x="96" y="60" fill="#fff" font-size="10" font-family="sans-serif" text-anchor="middle">4G</text><circle cx="80" cy="88" r="6" fill="rgba(255,255,255,.35)"/></g>
      <path d="M118 18a24 24 0 0 1 18 18M122 8a36 36 0 0 1 26 26" fill="none" stroke="url(#${g})" stroke-width="4" stroke-linecap="round"/>`,
    repeater: `<ellipse cx="80" cy="114" rx="44" ry="5" fill="url(#${sh})"/><rect x="40" y="12" width="8" height="56" rx="4" fill="#2a2a2e" transform="rotate(-10 44 68)"/><rect x="112" y="12" width="8" height="56" rx="4" fill="#2a2a2e" transform="rotate(10 116 68)"/>
      <rect x="44" y="44" width="72" height="66" rx="14" fill="#f4f4f6" stroke="#cfd0d6"/><rect x="52" y="52" width="56" height="50" rx="10" fill="url(#${g})"/><path d="M68 76a16 16 0 0 1 24 0M73 82a9 9 0 0 1 14 0" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"/><circle cx="80" cy="88" r="3" fill="#fff"/>`,
    simrouter: `<ellipse cx="80" cy="114" rx="44" ry="5" fill="url(#${sh})"/><rect x="50" y="6" width="60" height="104" rx="14" fill="#f4f4f6" stroke="#cfd0d6"/><rect x="56" y="12" width="48" height="92" rx="10" fill="url(#${g})"/>
      <path d="M68 50v-6M76 50v-12M84 50v-18M92 50v-24" stroke="#fff" stroke-width="4" stroke-linecap="round"/><text x="80" y="76" fill="#fff" font-size="13" font-weight="700" font-family="sans-serif" text-anchor="middle">4G/5G</text>
      <rect x="66" y="86" width="28" height="10" rx="2" fill="rgba(0,0,0,.3)"/><path d="M90 86l4 4v6" fill="#d8b04a"/>`,
    head: `<ellipse cx="80" cy="114" rx="50" ry="5" fill="url(#${sh})"/><path d="M38 72V60a42 42 0 0 1 84 0v12" fill="none" stroke="#2a2a2e" stroke-width="8" stroke-linecap="round"/>
      <path d="M38 64a42 40 0 0 1 84 0" fill="none" stroke="url(#${g})" stroke-width="3"/>
      <rect x="22" y="64" width="30" height="44" rx="14" fill="url(#${g})"/><rect x="28" y="70" width="18" height="32" rx="9" fill="rgba(0,0,0,.25)"/>
      <rect x="108" y="64" width="30" height="44" rx="14" fill="url(#${g})"/><rect x="114" y="70" width="18" height="32" rx="9" fill="rgba(0,0,0,.25)"/>`,
    power: `<ellipse cx="80" cy="112" rx="50" ry="5" fill="url(#${sh})"/><g transform="rotate(-10 80 60)"><rect x="44" y="14" width="72" height="94" rx="12" fill="url(#${g})"/>
      <rect x="44" y="14" width="72" height="94" rx="12" fill="url(#${m})" opacity=".18"/><rect x="70" y="10" width="20" height="6" rx="3" fill="#222"/><rect x="73" y="11.5" width="14" height="3" rx="1.5" fill="#666"/>
      ${[0, 1, 2, 3].map(n => `<circle cx="${68 + n * 8}" cy="96" r="2.2" fill="${n < 3 ? '#7CFFB2' : 'rgba(255,255,255,.35)'}"/>`).join('')}
      <text x="80" y="62" text-anchor="middle" font-size="13" font-weight="800" fill="rgba(255,255,255,.9)" font-family="system-ui">${esc(String(i.capacity || '').match(/\d+\s*mah/i) ? String(i.capacity).match(/\d+/)[0] : '⚡')}</text></g>`,
    charger: `<ellipse cx="80" cy="112" rx="40" ry="5" fill="url(#${sh})"/><rect x="66" y="6" width="6" height="22" rx="3" fill="#b8b9c0"/><rect x="88" y="6" width="6" height="22" rx="3" fill="#b8b9c0"/>
      <rect x="48" y="24" width="64" height="80" rx="14" fill="url(#${m})" stroke="#c4c5cb"/><rect x="50" y="26" width="60" height="10" rx="5" fill="rgba(255,255,255,.6)"/>
      <rect x="70" y="86" width="20" height="7" rx="3.5" fill="#2b2b30"/><rect x="73" y="88.5" width="14" height="2" rx="1" fill="#777"/><text x="80" y="66" text-anchor="middle" font-size="12" font-weight="800" fill="${c1}" font-family="system-ui">${esc((String(i.capacity || i.product || '').match(/\d+\s*w/i) || ['⚡'])[0].toUpperCase())}</text>`,
    cable: `<ellipse cx="80" cy="112" rx="56" ry="5" fill="url(#${sh})"/><path d="M42 86c-24-6-24-46 4-52 30-6 58 6 70 22s-6 40-34 34-40-26-14-36 46 2 50 18" fill="none" stroke="url(#${g})" stroke-width="5.5" stroke-linecap="round"/>
      <rect x="26" y="80" width="26" height="12" rx="5" fill="url(#${m})" stroke="#bbb" transform="rotate(20 39 86)"/><rect x="14" y="84" width="14" height="6" rx="3" fill="#9b9ca3" transform="rotate(20 39 86)"/>
      <rect x="114" y="68" width="26" height="12" rx="5" fill="url(#${m})" stroke="#bbb" transform="rotate(-30 127 74)"/><rect x="138" y="71" width="12" height="6" rx="3" fill="#9b9ca3" transform="rotate(-30 127 74)"/>`,
    speaker: `<ellipse cx="80" cy="112" rx="60" ry="5" fill="url(#${sh})"/><rect x="22" y="38" width="116" height="62" rx="31" fill="url(#${g})"/><rect x="34" y="44" width="92" height="50" rx="25" fill="rgba(0,0,0,.18)"/>
      ${Array.from({ length: 30 }, (_, n) => `<circle cx="${44 + (n % 10) * 8}" cy="${58 + Math.floor(n / 10) * 10}" r="1.3" fill="rgba(255,255,255,.35)"/>`).join('')}<circle cx="28" cy="69" r="10" fill="rgba(0,0,0,.3)"/><circle cx="132" cy="69" r="10" fill="rgba(0,0,0,.3)"/>`,
    watch: `<ellipse cx="80" cy="114" rx="34" ry="4" fill="url(#${sh})"/><rect x="62" y="4" width="36" height="112" rx="10" fill="url(#${g})"/><rect x="54" y="30" width="52" height="60" rx="14" fill="#141416" stroke="#555"/>
      <rect x="58" y="34" width="44" height="52" rx="11" fill="#000"/><text x="80" y="66" text-anchor="middle" font-size="14" font-weight="300" fill="#fff" font-family="system-ui">10:30</text><rect x="106" y="48" width="4" height="12" rx="2" fill="#777"/>`,
  }[kind];
  return `<div class="dvart" style="--c1:${c1};--c2:${c2}"><svg viewBox="0 0 160 120" aria-hidden="true">${defs}${art}</svg>${name ? `<b class="dvart-b" style="font-weight:${fw}">${esc(name)}</b>` : ''}</div>`;
}
// بديل الصورة عند فشل تحميلها (بلا معالج مضمّن، متوافق مع CSP)
document.addEventListener('error', e => { const t = e.target; if (t && t.tagName === 'IMG' && t.hasAttribute('data-imgfb')) { t.hidden = true; if (t.nextElementSibling) t.nextElementSibling.hidden = false; } }, true);
const dvbImg = i => /^https:\/\//i.test(i.image_url || '') ? `<img src="${esc(i.image_url)}" alt="" loading="lazy" data-imgfb><div class="dvfb" hidden>${dvbArt(i)}</div>` : dvbArt(i);
const DVB_STEPS = ['طلب', 'مؤكد', 'جاهز للاستلام', 'مستلم'];
const dvbName = i => [i.brand, i.product, i.model].filter(Boolean).map(esc).join(' ');
const dvbPlanTxt = p => !p ? '' : p.months <= 1 ? `نقداً — دفعة واحدة ${dvbN(p.down)}` : `${p.months} شهر · مقدم ${dvbN(p.down)} + ${p.months - 1} × ${dvbN(p.inst)}`;
const dvbHasInst = i => (i.plans || []).some(p => p.months > 1);

function dvbPriceBox(m) {
  const pv = m.price_prev; if (!pv || ['ملغى', 'مستلم'].includes(m.status)) return '';
  const pl = m.item.plan, row = (t, x) => `<div class="dvpc-r"><small>${t}</small><b>${dvbN(x.total)}</b><span>${dvbPlanTxt(x)}</span></div>`;
  const now = { total: m.item.total_price, months: pl.months, down: pl.down, inst: pl.inst };
  if (m.price_ack === 'pending') return `<div class="dvpc"><b>⚠️ تحديث في سعر الجهاز من الشركة</b><div class="dvpc-g">${row('السعر السابق', pv)}${row('السعر الجديد', now)}</div>
    <div class="mut">لن يُستكمل التأكيد أو التسليم قبل موافقتك. إن لم يناسبك السعر يمكنك الاعتذار دون أي التزام.</div>
    <div class="row"><button class="btn sm" data-act="dvbAck" data-ok="1" data-id="${m.id}">موافق على السعر الجديد</button><button class="btn sm sec" data-act="dvbAck" data-ok="0" data-id="${m.id}">أعتذر عن الطلب</button></div></div>`;
  if (Number(now.total) < Number(pv.total)) return `<div class="dvm-note">🎉 انخفض سعر جهازك من ${dvbN(pv.total)} إلى ${dvbN(now.total)}</div>`;
  return '';
}
// «حجوزاتي» في تطبيق العضو: الأجهزة المحجوزة (الجارية ثم المستلمة) — من DVB_MY
function dvbMyTripsHTML() {
  const l = (S.dvbMy || []).map(m => ({ ...m, ot: m.ot || m.offer_title })), act = l.filter(m => !['ملغى', 'مستلم'].includes(m.status)), got = l.filter(m => m.status === 'مستلم');
  if (!l.length) return '';
  return `<div class="act-sec"><h3>📱 الأجهزة المحجوزة <small>${numAr(act.length + got.length)}</small><a href="#/devices" class="btn sm sec" style="margin-inline-start:auto;text-decoration:none">عروض الأجهزة</a></h3>
    ${act.map(dvbMineCard).join('')}${got.length ? `<details class="dvx-got"${act.length ? '' : ' open'}><summary>✅ أجهزة استلمتها <i>${numAr(got.length)}</i></summary>${got.map(dvbMineCard).join('')}</details>` : ''}
    ${act.length || got.length ? '' : '<div class="tk-empty"><i>📱</i><b>لا توجد أجهزة محجوزة حالياً</b></div>'}</div>`;
}
// تاريخ موحّد: 2026/12/10 ومعه الوقت
const dvbDate = (v, short) => { if (!v) return ''; const d = new Date(v); if (isNaN(d)) return '';
  return `<span class="dvx-dt"><bdi dir="ltr">${ymd(d)}</bdi>${short ? '' : `<bdi class="dvx-tm" dir="ltr">${hm12(d)}</bdi>`}</span>`; };
const DVX_ST = { 'طلب': ['📝', 'طلبك مسجّل', 'في انتظار تأكيد الحجز بعد غلق العرض', 'v'], 'مؤكد': ['✅', 'تم تأكيد حجزك', 'الشركة تجهّز جهازك الآن', 'g'],
  'جاهز للاستلام': ['📦', 'جاهز للاستلام', 'توجّه للاستلام ومعك بطاقة الرقم القومي', 'b'], 'مستلم': ['🎉', 'تم الاستلام', 'مبروك الجهاز الجديد', 'g'],
  'انتظار': ['⏳', 'في قائمة الانتظار', 'نبلغك فوراً إذا أصبح جهاز متاحاً حسب ترتيبك', 'y'], 'ملغى': ['✖', 'ملغى', '', 'r'] };
function dvbMineCard(m) {
  const it = m.item || {}, pl = it.plan || {}, st = DVX_ST[m.status] || ['•', m.status, '', 'v'], k = DVB_STEPS.indexOf(m.status);
  const art = `<div class="dvx-im">${dvbImg({ ...it, image_url: it.image_url })}</div>`;
  const head = `<div class="dvx-hd">${art}<div class="dvx-ttl"><small>${esc(it.brand || '')}${m.ot ? ' · ' + esc(m.ot) : ''}</small><b>${esc(it.product || '')}</b>
      <div class="dvx-tags">${it.capacity ? `<span>${esc(it.capacity)}</span>` : ''}${m.req_no ? `<span class="mono" dir="ltr">${esc(m.req_no)}</span>` : ''}</div></div>
    ${m.status === 'ملغى' ? '' : `<div class="dvx-rk"><small>${m.status === 'انتظار' ? 'في الانتظار' : 'ترتيبك'}</small><b><bdi dir="ltr">#${numAr(m.status === 'انتظار' && m.wait_pos ? m.wait_pos : m.rank)}</bdi></b></div>`}</div>`;
  if (m.status === 'ملغى') return `<div class="dvx off">${head}<div class="dvx-st r"><i>${st[0]}</i><div><b>الطلب ملغى</b>${m.cancel_reason ? `<small>${esc(m.cancel_reason)}</small>` : ''}</div></div></div>`;
  const inst = +pl.months > 1, cells = [['💰', 'إجمالي السعر', `${dvbN(it.total_price)}`],
    inst ? ['🗓️', 'نظام السداد', `${numAr(pl.months)} شهر`] : ['💵', 'نظام السداد', 'نقداً'],
    ...(inst ? [['⬇️', 'المقدم', `${dvbN(pl.down)}`], ['🔁', 'القسط الشهري', `${dvbN(pl.inst)} <small>× ${numAr(pl.months - 1)}</small>`]] : [])];
  const dates = [m.requested_at, m.confirmed_at, m.ready_at, m.delivered_at], lbl = ['تم الطلب', 'تم التأكيد', 'جاهز للاستلام', 'استُلم'];
  const steps = m.status === 'انتظار' ? '' : `<div class="dvx-flow">${lbl.map((t, i) => `<div class="${i < k ? 'done' : i === k ? 'cur' : ''}"><i>${i <= k ? '✓' : numAr(i + 1)}</i><b>${t}</b>${i <= k && dates[i] ? `<small>${dvbDate(dates[i], true)}</small>` : ''}</div>`).join('')}</div>`;
  return `<div class="dvx ${st[3]}">${head}
    <div class="dvx-st ${st[3]}"><i>${st[0]}</i><div><b>${st[1]}</b><small>${st[2]}</small></div></div>
    ${steps}
    <div class="dvx-g">${cells.map(([ic, t, v]) => `<div><small>${ic} ${t}</small><b>${v}</b></div>`).join('')}</div>
    <div class="dvx-when"><span>🕒 تاريخ الحجز</span>${dvbDate(m.requested_at)}</div>
    ${m.status === 'مستلم' ? `<div class="dvx-when ok"><span>📦 تاريخ الاستلام</span>${dvbDate(m.delivered_at)}</div>${m.imei ? `<div class="dvx-when"><span>🔢 IMEI</span><bdi class="mono">${esc(m.imei)}</bdi></div>` : ''}` : ''}
    ${dvbPriceBox(m)}
    ${['طلب', 'مؤكد'].includes(m.status) ? `<div class="dvx-ac"><button class="btn sm sec" data-act="dvbCancel" data-id="${m.id}">إلغاء الطلب</button></div>` : ''}
    ${m.status === 'انتظار' ? `<div class="dvx-ac"><button class="btn sm sec" data-act="dvbCancel" data-id="${m.id}">انسحاب من القائمة</button></div>` : ''}</div>`;
}
const DVB_TERMS = [
  'هذه الخدمة مقدَّمة من النقابة <b>للتنظيم والتيسير فقط</b>، لتسهيل حصول الأعضاء على الأجهزة بمرونة.',
  'النقابة <b>ليست طرفاً</b> في البيع أو التسعير أو التسليم والتسلّم أو الضمان أو الصيانة.',
  'كل ما يتعلق بالجهاز (السعر، الأقساط، الاستقطاع، الاستلام، الضمان، الاستبدال) يُرجع فيه إلى <b>الشركة</b> مباشرة.',
  'الأسعار قابلة للتغيير من الشركة حتى الاستلام، وسيُطلب رأيك قبل أي زيادة.',
];
const dvbDisclaimer = () => `<div class="dvd"><div class="dvd-i">ℹ️</div><div><b>تنويه هام</b><div>خدمة حجز الأجهزة مقدَّمة من النقابة لتسهيل حصول الأعضاء على الأجهزة بكل مرونة فقط. النقابة لا علاقة لها بالتسليم والتسلّم أو التسعير أو الضمانات، وكل ما يتعلق بالجهاز يُرجع فيه إلى الشركة.</div></div></div>`;
const dvbAllItems = () => (S.dvbOffers || []).filter(f => f.status === 'مفتوح للحجز').flatMap(f => f.items.map(i => ({ ...i, offer: f })));
const dvbSold = i => !!(i.offer && i.offer.until_stock && !i.available);
const dvbLim = i => Math.max(0, Math.min((i.offer.myLimit || 2) - (i.offer.myCount || 0), i.offer.until_stock && i.left != null ? +i.left : 99));
const dvbMinInst = i => Math.min(...(i.plans || []).filter(p => p.months > 1).map(p => p.inst));
function dvbCard(i) {
  const mine = i.offer.mine.find(m => m.item_id === i.id && m.status !== 'ملغى'), pl = i.plans || [], lp = pl[pl.length - 1];
  return `<div class="dvc2" data-act="dvbView" data-id="${i.id}">
    <div class="dvc2-im">${dvbImg(i)}
      <em class="${mine ? 'mn' : dvbSold(i) ? 'so' : i.available ? 'ok' : 'wt'}">${!mine && dvbSold(i) ? '⛔ انتهى الحجز' : mine ? (mine.status === 'انتظار' ? '⏳ في الانتظار' : '✓ طلبك مسجّل') + ((n => n > 1 ? ' ×' + n : '')(i.offer.mine.filter(m => m.item_id === i.id && m.status !== 'ملغى').length)) : i.available ? 'متاح للحجز' : 'قائمة انتظار'}</em></div>
    <div class="dvc2-b"><small>${esc(i.brand || '')}</small><b>${esc(i.product)}</b>${i.capacity ? `<span class="dvc2-c">${esc(i.capacity)}</span>` : ''}
      <div class="dvc2-p"><strong>${dvbN(i.total_price)}</strong></div>
      ${dvbHasInst(i) ? `<div class="dvc2-q">أو <b>${dvbN(dvbMinInst(i))}</b> /شهر · حتى ${lp.months} شهر</div>` : '<div class="dvc2-q cash">💵 نقداً — بدون تقسيط</div>'}</div></div>`;
}
function dvbGridHTML() {
  const F = S.dvbF || {}, q = (F.q || '').trim().toLowerCase();
  let l = dvbAllItems().filter(i => (!F.type || i.type_code === F.type) && (!F.av || i.available)
    && (!q || [i.brand, i.product, i.model, i.capacity, ...Object.values(i.specs || {})].join(' ').toLowerCase().includes(q)));
  const so = F.sort || '';
  if (so === 'lo') l.sort((a, b) => a.total_price - b.total_price); else if (so === 'hi') l.sort((a, b) => b.total_price - a.total_price);
  else if (so === 'inst') l.sort((a, b) => (dvbHasInst(a) ? dvbMinInst(a) : a.total_price) - (dvbHasInst(b) ? dvbMinInst(b) : b.total_price));
  return l.length ? l.map(dvbCard).join('') : '<div class="dvempty">🔍 لا توجد أجهزة مطابقة — جرّب تصفية أخرى</div>';
}
function dvbMemberView() {
  const F = S.dvbF || {}, all = dvbAllItems(), open = (S.dvbOffers || []).filter(f => f.status === 'مفتوح للحجز');
  const types = (S.dvbTypes || []).filter(t => all.some(i => i.type_code === t.code));
  const mine = (S.dvbOffers || []).flatMap(f => f.mine.filter(m => m.status !== 'ملغى').map(m => ({ ...m, ot: f.title })));
  return `<div class="dvhero"><div class="dvhero-t"><small>متجر الأعضاء</small><h2>حجز الأجهزة</h2>
      <p>${open.length ? open.map(f => esc(f.title) + (f.until_stock && f.items.length && f.items.every(i => !i.available) ? ' · ⛔ انتهى الحجز بنفاد المخزون — تابعنا للعرض القادم' : (f.close_at ? ` · الحجز حتى ${dvbTs(f.close_at)}` : '') + (f.until_stock ? ' · 📦 حتى نفاد المخزون' : ''))).join('<br>') : 'لا يوجد عرض مفتوح حالياً'}</p></div><div class="dvhero-e">📱💻🎧</div></div>
  ${dvbDisclaimer()}
  ${mine.length ? `<div class="dvsec"><h3>🧾 طلباتي (${mine.length})</h3>${mine.map(dvbMineCard).join('')}</div>` : ''}
  ${all.length ? `<div class="dvbar2"><input class="input" id="dvbQ" placeholder="🔍 ابحث: موبايل، سامسونج، 256GB…" value="${esc(F.q || '')}">
    <div class="dvchips"><button class="${!F.type ? 'on' : ''}" data-dvf="type" data-v="">الكل <i>${all.length}</i></button>${types.map(t => `<button class="${F.type === t.code ? 'on' : ''}" data-dvf="type" data-v="${t.code}">${t.icon} ${esc(t.name.split(' ')[0])} <i>${all.filter(i => i.type_code === t.code).length}</i></button>`).join('')}</div>
    <div class="row"><select class="input" id="dvbSort"><option value="">الترتيب: الافتراضي</option><option value="lo" ${F.sort === 'lo' ? 'selected' : ''}>السعر: الأقل أولاً</option><option value="hi" ${F.sort === 'hi' ? 'selected' : ''}>السعر: الأعلى أولاً</option><option value="inst" ${F.sort === 'inst' ? 'selected' : ''}>أقل قسط شهري</option></select>
      <label class="chk" style="white-space:nowrap"><input type="checkbox" id="dvbAv" ${F.av ? 'checked' : ''}> المتاح فقط</label></div></div>
    <div class="dvgrid" id="dvbGrid">${dvbGridHTML()}</div>` : `<div class="dvempty">📦 لا توجد عروض أجهزة مفتوحة الآن — سنبلغك فور فتح الحجز</div>`}`;
}
function dvbBookingHTML(i) {
  const mineAll = i.offer.mine.filter(m => m.item_id === i.id && m.status !== 'ملغى'), mine = mineAll[0], specs = Object.entries(i.specs || {}).filter(([, v]) => v);
  return `<h3>${esc([i.brand, i.product].filter(Boolean).join(' '))}</h3><div class="dvbk">
    <div class="dvbk-im">${dvbImg(i)}</div>
    <div class="dvbk-h"><small>${esc(i.brand || '')}${i.model ? ' · ' + esc(i.model) : ''}</small><b>${esc(i.product)}</b>
      <div class="dvbk-p">${dvbN(i.total_price)}</div>
      ${dvbHasInst(i) ? `<div class="dvbk-inst">بالتقسيط: قسط <strong>${dvbN(dvbMinInst(i))}</strong> /شهر</div>` : ''}
      <span class="dva ${dvbSold(i) ? 'so' : i.available ? 'ok' : 'wt'}">${dvbSold(i) ? '⛔ انتهى الحجز — نفدت الكمية المتاحة' : i.available ? '● متاح للحجز' : '⏳ اكتمل العدد المتاح — سيُسجَّل طلبك في قائمة الانتظار بترتيبك'}</span></div>
    <table class="dvspec">${i.capacity ? `<tr><th>السعة</th><td>${esc(i.capacity)}</td></tr>` : ''}${specs.map(([k, v]) => `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`).join('')}</table>
    ${i.notes ? `<div class="dvm-note">${esc(i.notes)}</div>` : ''}
    ${mineAll.length ? `<div class="dvbk-t">🧾 حجوزاتي لهذا الجهاز (${mineAll.length})</div>${mineAll.map(dvbMineCard).join('')}` : ''}
    ${dvbSold(i) ? `<div class="dvso"><b>⛔ انتهى الحجز لهذا الجهاز</b><span>نفدت الكمية المتاحة في هذا العرض. يمكنك حجزه في المرة القادمة إذا عُرض من جديد.</span>
      <button type="button" class="btn sm ${i.notifyMe ? 'sec' : 'gold'}" data-act="dvbNtf" data-on="${i.notifyMe ? '' : 1}">${i.notifyMe ? '✓ سننبهك عند عرضه — إلغاء التنبيه' : '🔔 نبّهني عند عرضه من جديد'}</button></div>`
    : mine && !S.dvbMore ? (dvbLim(i) ? `<button class="btn sec dvbk-more" data-act="dvbMore" style="width:100%;margin-top:8px">➕ احجز جهازاً إضافياً من نفس النوع</button>
      <div class="mut" style="text-align:center;margin-top:4px">الجهاز الإضافي يأخذ ترتيبه حسب وقت حجزه الآن — بعد من حجزوا قبله</div>` : `<div class="mut" style="text-align:center;margin-top:8px">وصلت للحد الأقصى (${i.offer.myLimit || 2} جهاز) في هذا العرض</div>`)
    : !dvbLim(i) ? `<div class="alert bad" style="margin-top:8px">وصلت للحد الأقصى (${i.offer.myLimit || 2} جهاز) في هذا العرض</div>`
    : `<form id="dvbBk" data-again="${mine ? 1 : ''}">${mine ? `<div class="alert" style="margin:8px 0">⏱️ حجز إضافي: يُرتَّب حسب وقت تأكيده الآن، أي بعد حجوزات الأعضاء السابقة لهذا الجهاز.</div>` : ''}
      <div class="dvbk-t">العدد المطلوب</div>
      <div class="dvqty"><button type="button" data-q="-1">−</button><b id="dvbQty">1</b><button type="button" data-q="1">+</button></div>
        <div class="mut dvqty-h">الحد الأقصى ${numAr(Math.max(1, (i.offer.myLimit || 2) - (i.offer.myCount || 0)))} ${mine ? 'إضافية' : 'أجهزة'} لكل عضو في هذا العرض</div>
      <div class="dvbk-t">طريقة السداد <small class="mut">(محددة من الإدارة)</small></div>
      ${(p => `<input type="hidden" name="months" value="${p.months}"><div class="dvplan-ro">${p.months > 1 ? `<div><span>المقدم</span><b>${dvbN(p.down)}</b></div><div><span>الأقساط</span><b>${p.months - 1} × ${dvbN(p.inst)}</b></div><div><span>المدة</span><b>${p.months} شهر</b></div>` : `<div><span>💵 نقداً</span><b>${dvbN(p.down)}</b></div><div><span>بدون تقسيط</span><b>دفعة واحدة</b></div>`}</div>`)((i.plans || [])[0] || { months: 1, down: i.total_price })}
      <div class="dvterms"><b>📋 شروط الخدمة</b><ul>${DVB_TERMS.map(t => `<li>${t}</li>`).join('')}</ul>
        <label class="dvagree"><input type="checkbox" data-term="all"><span>قرأت الشروط وأوافق عليها</span></label></div>
      <div id="ferr"></div>
      <div class="dvbk-bar"><div class="dvbk-sum" id="dvbSum"></div><button class="btn gold dvbk-go" type="submit" disabled>${i.available ? 'تأكيد الحجز' : 'التسجيل في قائمة الانتظار'}</button>
        <small class="mut">الترتيب حسب وقت التأكيد بالثانية · يمكنك الإلغاء قبل الاستلام</small></div></form>`}</div>`;
}

// ─── لوحة المسئول والإدارة ───

function bindDvb(app, on) {
  // بعد إجراء على طلب: تحديث الصف محلياً فوراً بنفس الموضع، ثم مزامنة هادئة للأعداد والترتيب
  const refresh = async x => {
    const rq = x && x.request, l = S.dvbReqs || [], k = rq ? l.findIndex(z => z.id === rq.id) : -1;
    if (k >= 0 && location.hash.startsWith('#/dvbadmin')) { l[k] = { ...l[k], ...rq, person: rq.person || l[k].person }; S.dvbNoFetch = true;
      try { await softRender(); } finally { S.dvbNoFetch = false; } }
    return softRender(); };
  const reload = async () => { softRender(); };
  const run = async (b, action, extra, msg) => { const r = await busy(b, () => call(action, extra)); if (!r.success) { toast(r.message, true); return false; } toast(msg); refresh(r); return true; };
  const grid = () => { const g = $('#dvbGrid'); if (g) { g.innerHTML = dvbGridHTML(); cards(); } };
  S.dvbF = S.dvbF || {};
  const q = $('#dvbQ'); if (q) q.oninput = () => { S.dvbF.q = q.value; grid(); };
  const so = $('#dvbSort'); if (so) so.onchange = () => { S.dvbF.sort = so.value; grid(); };
  const av = $('#dvbAv'); if (av) av.onchange = () => { S.dvbF.av = av.checked; grid(); };
  app.querySelectorAll('[data-dvf]').forEach(b => b.onclick = () => { S.dvbF[b.dataset.dvf] = b.dataset.v;
    app.querySelectorAll('[data-dvf]').forEach(x => x.classList.toggle('on', x === b)); grid(); });
  const view = c => {
    const i = dvbAllItems().find(x => x.id === c.dataset.id); if (!i) return;
    openModal(dvbBookingHTML(i), m => { const nb = m.querySelector('[data-act=dvbNtf]');
      if (nb) nb.onclick = async () => { const on = !!nb.dataset.on, r = await busy(nb, () => call('DVB_NOTIFY_ME', { itemId: i.id, off: !on }));
        if (!r.success) return toast(r.message, true); i.notifyMe = on; (i.offer.items.find(x => x.id === i.id) || {}).notifyMe = on;
        toast(on ? 'تم — سيصلك إشعار عند عرض هذا الجهاز من جديد 🔔' : 'تم إلغاء التنبيه'); closeModal(); view(c); };
      const mb = m.querySelector('[data-act=dvbMore]'); if (mb) mb.onclick = () => { S.dvbMore = true; closeModal(); view(c); };
      const f = m.querySelector('#dvbBk'); if (!f) return;
      const qb = f.querySelector('#dvbQty'), mx = dvbLim(i);
      const sumBox = f.querySelector('#dvbSum'), sum = () => { const mo = +(f.querySelector('[name=months]') || {}).value || 1, p = (i.plans || []).find(x => +x.months === mo) || {}, n = +qb.textContent || 1;
        sumBox.innerHTML = mo > 1 ? `<b>${dvbN(p.down * n)}</b> مقدم <span>+ ${mo - 1} قسط × ${dvbN(p.inst * n)}</span>` : `<b>${dvbN(p.down * n)}</b> نقداً`; };
            f.querySelectorAll('[data-q]').forEach(b => b.onclick = () => { qb.textContent = Math.min(mx, Math.max(1, +qb.textContent + +b.dataset.q)); sum(); }); sum();
      const go = f.querySelector('.dvbk-go'), terms = [...f.querySelectorAll('[data-term]')];
      terms.forEach(t => t.onchange = () => { go.disabled = !terms.every(x => x.checked); });
      f.onsubmit = async ev => { ev.preventDefault(); if (!terms.every(x => x.checked)) return;
        const qty = +f.querySelector('#dvbQty').textContent || 1;
        const r = await busy(go, () => call('DVB_REQUEST', { itemId: i.id, months: f.querySelector('[name=months]').value, agree: true, qty, again: !!f.dataset.again }));
        if (!r.success) return m.querySelector('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`;
        const rs = r.requests && r.requests.length ? r.requests : [r.request], ranks = rs.map(x => '#' + x.rank).join('، ');
        S.dvbMore = false; closeModal(); toast(rs.some(x => x.status === 'انتظار') ? `تم تسجيل ${rs.length > 1 ? rs.length + ' أجهزة' : 'طلبك'} — ترتيبك ${ranks} (يشمل قائمة انتظار)` : `تم تأكيد حجز ${rs.length > 1 ? rs.length + ' أجهزة' : 'جهازك'} ✓ — ترتيبك ${ranks}`); softRender(); }; }, 'dvbm');};
  S.dvbMore = false;
  const cards = () => app.querySelectorAll('[data-act=dvbView]').forEach(c => c.onclick = () => view(c)); cards();
  on('dvbCancel', async b => { if (await uiConfirm({ title: 'إلغاء طلب الجهاز', msg: 'هل تريد إلغاء طلبك؟ سيُعطى مكانك لمن يليك في الترتيب.', tone: 'bad', okText: 'إلغاء الطلب' }))
    run(b, 'DVB_CANCEL_MY', { id: b.dataset.id }, 'تم الإلغاء'); });
  on('dvbAck', async b => { const ok = b.dataset.ok === '1';
    if (!ok && !await uiConfirm({ title: 'الاعتذار عن الطلب', msg: 'سيُلغى طلبك، وتحتفظ بأولويتك في العرض القادم.', tone: 'bad', okText: 'تأكيد الاعتذار' })) return;
    run(b, 'DVB_PRICE_ACK', { id: b.dataset.id, accept: ok }, ok ? 'تم تسجيل موافقتك ✓' : 'تم إلغاء الطلب'); });
  on('dvbProxy', async b => {
    const f = S.dvbOffer && (S.dvbAdm || []).find(o => o.id === S.dvbOffer.id);
    const offers = (S.dvbAdm || []).filter(o => ['مسودة', 'مفتوح للحجز'].includes(o.status));
    const items = (f && ['مسودة', 'مفتوح للحجز'].includes(f.status) ? [f] : offers).flatMap(o => o.items.filter(i => i.active).map(i => ({ ...i, ot: o.title })));
    if (!items.length) return toast('لا توجد أجهزة في عرض مسودة أو مفتوح', true);
    const pxItem = i => { const left = (+i.quantity || 0) - (+i.booked || 0), pl = (i.plansCalc || [])[0];
      return `<label class="dpx-dev"><input type="radio" name="itemId" value="${i.id}">
        <span class="dpx-img">${dvbImg(i)}</span>
        <span class="dpx-dt"><b>${esc(i.brand ? i.brand + ' ' : '')}${esc(i.product)}</b><small>${esc([i.model, i.capacity].filter(Boolean).join(' · '))}</small>
          <small class="mut">${esc(i.ot)}</small>
          <span class="dpx-tags"><span class="pill">${dvbN(i.total_price)}</span>${left > 0 ? `<span class="pill ok">متاح ${numAr(left)} من ${numAr(i.quantity)}</span>` : `<span class="pill warn">مكتمل — قائمة انتظار</span>`}${pl ? (mx => `<span class="pill">${mx <= 1 ? 'نقداً فقط' : 'تقسيط حتى ' + numAr(mx) + ' شهر'}</span>`)(Math.max(...(i.plansCalc || []).map(x => +x.months))) : ''}</span></span></label>`; };
    openModal(`<h3>📲 حجز جهاز لعضو</h3><form id="dvbPx" class="dpx">
      <div class="dpx-step"><i>١</i><b>العضو</b></div>
      <div id="dpxWho"><div class="dpx-q"><input class="input" id="dpxQ" placeholder="ابحث بالاسم أو الرقم الوظيفي أو الرقم القومي" autocomplete="off" value="${esc(b.dataset.job || '')}"><span>🔍</span></div><div id="dpxRes" class="dpx-res"></div></div>
      <div class="dpx-step"><i>٢</i><b>الجهاز</b><small class="mut">${numAr(items.length)} جهاز</small></div>
      ${items.length > 6 ? '<input class="input dpx-flt" id="dpxF" placeholder="تصفية الأجهزة…">' : ''}
      <div class="dpx-devs">${items.map(pxItem).join('')}</div>
      <div class="dpx-step"><i>٣</i><b>خطة التقسيط</b></div>
      <div id="dpxPlans" class="dpx-plans"><div class="mut">اختر الجهاز أولاً</div></div>
      <div class="dpx-step"><i>٤</i><b>العدد</b></div>
      <div class="dvqty"><button type="button" data-q="-1">−</button><b id="dpxQty">1</b><button type="button" data-q="1">+</button><span class="mut">كل جهاز طلب مستقل بترتيبه حسب وقت الحجز</span></div>
      <label class="f"><span>ملاحظة</span><input class="input" name="notes" placeholder="مثال: تم التواصل هاتفياً"></label>
      <div id="dpxSum" class="dpx-sum" hidden></div>
      <div id="ferr"></div><div class="acts"><button class="btn" type="submit">تسجيل الحجز</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`, m => {
      const fm = m.querySelector('form'), q = m.querySelector('#dpxQ'), res = m.querySelector('#dpxRes'), who = m.querySelector('#dpxWho');
      let person = null, tm = 0;
      const card = x => `<span class="av">${esc((x.full_name || '؟').trim()[0])}</span><span class="dpx-pi"><b>${esc(x.full_name)}</b><small>رقم ${esc(x.job_id || '—')}${x.workplace ? ' · ' + esc(x.workplace) : ''}</small>
        <span class="dpx-tags">${x.member_state ? `<span class="pill ${x.member_state === 'نشط' ? 'ok' : 'warn'}">${esc(x.member_state)}</span>` : ''}${x.union_org ? `<span class="pill">${esc(x.union_org)}</span>` : ''}${x.phone ? `<span class="pill" dir="ltr">${esc(x.phone)}</span>` : ''}</span></span>`;
      const sum = () => { const it = items.find(i => i.id === (fm.querySelector('[name=itemId]:checked') || {}).value), mo = (fm.querySelector('[name=months]:checked') || {}).value;
        const pl = it && (it.plansCalc || []).find(p => String(p.months) === mo), box = m.querySelector('#dpxSum');
        box.hidden = !(person && it && pl); if (box.hidden) return;
        box.innerHTML = `<b>ملخص الحجز</b><div>👤 ${esc(person.full_name)} <span class="mut">(${esc(person.job_id)})</span></div><div>📱 ${esc(it.product)} ${esc(it.capacity || '')}</div><div>💳 ${dvbPlanTxt(pl)}</div>${+fm.querySelector('#dpxQty').textContent > 1 ? `<div>🔢 العدد: <b>${fm.querySelector('#dpxQty').textContent}</b> أجهزة</div>` : ''}`; };
      const pick = x => { person = x; who.innerHTML = `<div class="dpx-sel">${card(x)}<button type="button" class="btn sm sec" id="dpxCh">تغيير</button></div>`;
        who.querySelector('#dpxCh').onclick = () => { person = null; who.innerHTML = `<div class="dpx-q"><input class="input" id="dpxQ" placeholder="ابحث بالاسم أو الرقم الوظيفي أو الرقم القومي" autocomplete="off"><span>🔍</span></div><div id="dpxRes" class="dpx-res"></div>`; wireQ(); sum(); };
        sum(); };
      const search = async (v, auto) => { const t = (v || '').trim(); const box = who.querySelector('#dpxRes'); if (!box) return;
        if (t.length < 2) { box.innerHTML = ''; return; }
        box.innerHTML = '<div class="mut dpx-ld">جاري البحث…</div>';
        const r = await call('DVB_PERSON_SEARCH', { q: t }); if (!who.querySelector('#dpxRes')) return;
        const L = r.success ? r.items || [] : [];
        if (auto && L.length === 1) return pick(L[0]);
        box.innerHTML = L.length ? L.map((x, k) => `<button type="button" class="dpx-it" data-k="${k}">${card(x)}</button>`).join('') : `<div class="mut dpx-ld">${r.success ? 'لا نتائج' : esc(r.message)}</div>`;
        box.querySelectorAll('[data-k]').forEach(bt => bt.onclick = () => pick(L[+bt.dataset.k])); };
      const wireQ = () => { const qi = who.querySelector('#dpxQ'); qi.oninput = () => { clearTimeout(tm); tm = setTimeout(() => search(qi.value), 280); };
        qi.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); clearTimeout(tm); search(qi.value); } }; qi.focus(); };
      wireQ(); if (q.value) search(q.value, true);
      fm.querySelectorAll('[data-q]').forEach(b => b.onclick = () => { const qb = fm.querySelector('#dpxQty'); qb.textContent = Math.min(10, Math.max(1, +qb.textContent + +b.dataset.q)); sum(); });
      fm.querySelectorAll('[name=itemId]').forEach(r => r.onchange = () => { const it = items.find(i => i.id === r.value);
        m.querySelector('#dpxPlans').innerHTML = (it.plansCalc || []).map((p, k) => `<label class="dpx-pl"><input type="radio" name="months" value="${p.months}"${k === 0 ? ' checked' : ''}><span><b>${p.months <= 1 ? 'نقداً' : numAr(p.months) + ' شهر'}</b><small>${p.months <= 1 ? 'دفعة واحدة ' + dvbN(p.down) : dvbPlanTxt(p).replace(/^\d+ شهر · /, '')}</small></span></label>`).join('');
        m.querySelectorAll('[name=months]').forEach(x => x.onchange = sum); sum(); });
      const flt = m.querySelector('#dpxF'); if (flt) flt.oninput = () => { const t = _normAr(flt.value); m.querySelectorAll(".dpx-dev").forEach(d => { d.hidden = t && !_normAr(d.textContent).includes(t); }); };
      fm.onsubmit = async e => { e.preventDefault(); const err = m.querySelector('#ferr');
        const itemId = (fm.querySelector('[name=itemId]:checked') || {}).value, months = (fm.querySelector('[name=months]:checked') || {}).value;
        if (!person) return err.innerHTML = '<div class="alert bad">اختر العضو من نتائج البحث.</div>';
        if (!itemId || !months) return err.innerHTML = '<div class="alert bad">اختر الجهاز وخطة التقسيط.</div>';
        const r = await busy(fm.querySelector('[type=submit]'), () => call('DVB_REQUEST', { personId: person.id, itemId, months, notes: fm.notes.value, qty: +fm.querySelector('#dpxQty').textContent || 1 }));
        if (!r.success) return err.innerHTML = `<div class="alert bad">${esc(r.message)}</div>`;
        const rs = r.requests && r.requests.length ? r.requests : [r.request];
        closeModal(); toast(`تم الحجز لـ ${person.full_name} — ${rs.length > 1 ? rs.length + ' أجهزة · ترتيب ' : 'ترتيبه '}${rs.map(x => '#' + x.rank).join('، ')}`); softRender(); }; }, 'lg'); });
   
  const setQty = async (b, id, qty) => { const r = await busy(b, () => call('DVB_SET_QTY', { id, qty })); if (!r.success) return toast(r.message, true); toast('تم تحديث الكمية ✓'); softRender(); };
  on('dvbQty', b => { const it = (S.dvbAdm || []).flatMap(o => o.items).find(x => x.id === b.dataset.id); if (it) setQty(b, it.id, it.quantity + Number(b.dataset.d)); });
   
  void reload;
  if (ADM.bind.bindDvb) ADM.bind.bindDvb({ app, on, refresh, run, setQty });   // ربط عناصر الشاشات الإدارية (حزمة الإدارة)
}
// WE Gold — أسعار النشرة المعدّلة بالجنيه. اسم الباقة ليس إجمالي الفاتورة.
const WeGold = (() => {
  const tiers=[600,890,1200,1500,2300];
  let staffPlans=[],publicPlans=[];
  const benefits = {
    300: {family:1,air:150,international:0,roaming:1,finance:5000},
    600: {family:2,air:150,international:25,roaming:1.5,finance:10000},
    890: {family:3,air:150,international:35,roaming:1.5,finance:15000,iphone:30000},
    1200:{family:4,air:250,international:45,roaming:2,finance:25000,iphone:40000},
    1500:{family:5,air:250,international:60,roaming:4,finance:25000,iphone:60000,flight:'4 دقائق مرتين'},
    2300:{family:6,air:650,international:75,roaming:6,finance:25000,iphone:80000,flight:'6 دقائق 3 مرات'}
  };
  const pounds = n => Number.isInteger(n)?String(n):n.toFixed(2);
  const grossText = p => p.gross==null?'غير متاح':p.gross;
  function breakdown(p){
    const {tier,fee,net,gross,employee}=p;
    const item=(name,v)=>`<div class="net-row"><span>${name}</span><b>${pounds(v)} جنيه</b></div>`;
    const base=item('اشتراك الفئة',tier)+(fee?item('ترقية الإنترنت المنزلي',fee):'')+item('الإجمالي قبل الضريبة',net);
    if(gross==null)return base+'<p>مفيش سعر مقابل في نشرة الموظفين للفئة دي، فالسعر الشامل للضريبة غير متاح.</p>';
    const half=net/2, calculated=employee+half;
    return base+item('سعر الجمهور شامل الضريبة',gross)+item('خصم 50٪ من السعر قبل الضريبة',half)+
      item('سعر الموظف شامل الضريبة',employee)+
      `<div class="net-delta">سعر الموظف + نصف السعر قبل الضريبة
      <bdi dir="ltr">${employee} + ${pounds(half)} = ${pounds(calculated)}</bdi></div>`+
      (calculated!==gross?`<p>الحساب يختلف عن النشرة بمقدار ${pounds(Math.abs(calculated-gross))} جنيه. اعتمدنا سعر النشرة في العرض والمقارنة.</p>`:'')+
      '<p>العميل بيتحمّل الضريبة كاملة. الخصم لا يشمل الباقات الإضافية.</p>';
  }
  function official(tier,voucher){
    const b=benefits[tier];
    const fact=(t,v)=>`<div><small>${t}</small><b>${v}</b></div>`;
    return `<div class="wg-facts">
      ${fact('خطوط العيلة',b.family)}${fact('دقائق دولية شهريًا',b.international||'—')}
      ${fact('تجوال أسبوعي',b.roaming+' جيجا')}${fact('بديل المنزلي',tier===300?'خصم 50٪ على WE Air 150':'WE Air '+b.air)}
      ${fact('المشاهدة',tier>=1200?'TOD HD':'TOD Mobile')}${fact('شامل من فيزيتا',tier>=890?'عائلي':'فردي')}
    </div>
    <details><summary>العيلة واستهلاك الدقائق والإنترنت</summary>
      <p>خطوط العيلة لمشاركة الدقائق ونت الموبايل داخل الباقة. عددها مختلف عن حدّ 5 خطوط المستفيدة من كود خصم الموظف.</p>
      <ul><li>10,000 دقيقة داخل المجموعة. الفرد الإضافي بـ10 جنيه شهريًا حسب الشروط. إدارة الحدود من My WE أو <bdi dir="ltr">*800#</bdi> أو 500.</li>
      <li>الرسالة بدقيقة. بعد نفاد نت الموبايل، كل ميجابايت بدقيقة، وبعد نفاد الاثنين يمكن استخدام 20 ميجابايت من المنزلي لكل ميجابايت موبايل. المتبقي من جيجابايت الموبايل يترحّل للشهر التالي.</li>
      <li>بعد الاستهلاك، الدقيقة أو الرسالة بـ14 قرش. للإنترنت باقات Nitro أو 5 جنيه لكل 200 ميجابايت.</li></ul>
    </details>
    <details><summary>الإنترنت المنزلي وWE Air والأرضي</summary>
      <p>أقل سعة معروضة في فئة ${tier} هو سوبر ${publicPlans.find(p=>p.tier===tier)?.home} جيجا. تختار المنزلي أو WE Air فقط. التحويل في الفرع بعد سداد المستحقات وأقساط الراوتر، وتُطبق رسوم الشريحة والتشغيل. سعة WE Air لا تُشارك مع العيلة.</p>
      <p>الخط الأرضي اختياري. ${tier>=1200?'الفئة تشمل WE Ardy 20، ويمكن الانتقال إلى WE Ardy 35 مقابل 15 جنيه إضافية شهريًا.':'باقات WE Ardy 20 و35 و65 متاحة برسوم إضافية.'}</p>
    </details>
    <details><summary>القسيمة السنوية وتقسيط الأجهزة</summary>
      <p>${voucher?`قيمة القسيمة السنوية ${voucher} جنيه. أول قسيمة بعد 12 شهر وسداد 12 فاتورة كاملة غير جزئية، وبدون فواتير مستحقة. صالحة سنة لمنتج واحد من الأجهزة أو الإكسسوارات في فروع بي تك، ولا تُستخدم للفاتورة أو التجديد أو شراء خط.`:'القسيمة السنوية تبدأ من فئة 600.'}</p>
      <p>حد تقسيط الموبايل ${b.finance} جنيه${b.iphone?'، ولـ iPhone 17 حتى '+b.iphone+' جنيه بمقدم 20٪':''}. التقسيط حتى 12 شهرًا بدون فوائد. للعملاء الجدد بالفئة دي يبدأ بعد ${tier>=890?6:12} شهور بشرط عدم وجود مستحقات، وتطبق شروط الأهلية.</p>
    </details>
    <details><summary>تفعيل TOD وشامل من فيزيتا</summary>
      <p>لـ TOD ابعت رقم 5 في رسالة إلى 111 وافتح رابط التسجيل برقم WE Gold. ${tier===300?'الهدية متاحة 3 مرات فقط لفئة 300.':'الاشتراك هدية شهرية.'}</p>
      <p>لتفعيل شامل لمدة سنة، ابعت رقم 1 إلى 111 وسجّل في تطبيق فيزيتا برقم WE Gold. للدعم 16676.</p>
    </details>
    <details><summary>السفر والتجوال والمكافآت</summary>
      <p>باقتان للتجوال سنويًا، كل واحدة ${b.roaming} جيجا لمدة أسبوع من التفعيل عبر My WE أو <bdi dir="ltr">*800#</bdi> أو 500. راجع الدول المشمولة قبل السفر. ${b.international?'الدقائق الدولية لا تُرحّل للشهر التالي.':''} ${b.flight?'خدمة WE Flight على الرحلات المدعومة تمنحك '+b.flight+' في السنة.':''}</p>
      <p>مقابل كل جنيه مسدد باستثناء الضرائب والأقساط، تحصل على ${tier>=1500?'نقطتين':'نقطة واحدة'} من WE Bonus. كل 100 نقطة تساوي 5 جنيه. يشمل النظام ${tier>=1200?60:20} دقيقة شهريًا لدليل 140.</p>
    </details>
    <details><summary>التعاقد والفاتورة وتغيير الفئة</summary>
      <p>الاشتراك أو التحويل من الفرع حسب مستندات القدرة على الدفع. سعر الخط 81.23 جنيه. الفاتورة تصدر يوم 1 أو 16 حسب الدورة، والنزول لفئة أقل بعد 6 شهور وقد يصل الانتظار إلى 12 شهرًا حسب الفئة أو الرقم المميز.</p>
    </details>`;
  }
  const label = p => `<bdi dir="ltr">WE Gold ${p.tier}</bdi>`;
  function configure(rows){
    publicPlans=rows.map(({tier,gb:home,mobile,minutes,voucher,net,retail,staff})=>
      ({tier,home,mobile,minutes,voucher,net,fee:net-tier,gross:retail||undefined,employee:staff||undefined}));
    staffPlans=publicPlans.filter(p=>p.employee).map(p=>({...p,before:p.gross,after:p.employee}));
  }
  function view(promos=''){
    if(!publicPlans.length)return `<div id="netMobile" hidden>${promos}<div class="card">لا توجد باقات منشورة حاليًا.</div></div>`;
    return `<div id="netMobile" class="wg" hidden>${promos}
      <div class="net-switch wg-mode" role="group" aria-label="نوع عرض جولد">
        <button type="button" data-wg-mode="staff" aria-pressed="true">عرض الموظفين</button>
        <button type="button" data-wg-mode="public" aria-pressed="false">باقات الجمهور</button>
      </div>
      <section class="wg-hero">
        <div class="wg-brand"><bdi dir="ltr">WE <b>GOLD</b></bdi><span id="wgBadge">خصم حتى 50٪ مدى الحياة</span></div>
        <div id="wgQuote" aria-live="polite"></div>
      </section>
      <div class="wg-intro wg-staff">لموظفي الشركة والعاملين بنظام التعهيد، حتى <b>5 خطوط</b> للأقارب والأصدقاء.</div>
      <div id="wgTaxNote" class="wg-intro wg-public"></div>
      <div class="net-links"><button type="button" data-wg-go="Compare">قارن الباقات ‹</button><button type="button" data-wg-go="Official">المزايا والتفعيل ‹</button><button class="wg-staff" type="button" data-wg-go="Steps">الاشتراك ‹</button></div>
      <div class="net-layout">
        <div>
          <section class="net-panel">
            <h3>اختار نظامك</h3>
            <div class="wg-levels" role="group" aria-label="فئة WE Gold"><button type="button" class="wg-public" data-wg-tier="300">300</button>${tiers.map(t=>`<button type="button" data-wg-tier="${t}">${t}</button>`).join('')}</div>
            <div id="wgPerks"></div>
            <h3>سعة الإنترنت المنزلي</h3>
            <div class="wg-grid wg-head wg-staff"><span>جيجا</span><span>الجمهور</span><span>الموظف</span></div>
            <div class="wg-grid wg-head wg-public"><span>جيجا</span><span>قبل الضريبة</span><span>شامل الضريبة</span></div>
            <div id="wgRows"></div>
            <p class="wg-staff">السعران بالجنيه وشاملان للضريبة حسب نشرة الموظفين.</p>
            <details><summary>إزاي اتحسب السعر والخصم؟</summary>
              <div id="wgSaving"></div>
            </details>
          </section>
          <section class="net-panel">
            <h3>قارن باختيارك الحالي</h3>
            <label>الباقة التانية<select id="wgCompare"></select></label>
            <div id="wgDiff" aria-live="polite"></div>
          </section>
        </div>
        <div class="wg-guide">
          <section class="net-panel wg-faq wg-official">
            <h3 id="wgOfficial">مزايا الفئة من WE</h3>
            <p class="wg-staff">دي مزايا النظام العام. اتأكد من انطباقها على عرض الموظفين عند التعاقد.</p>
            <div id="wgFacts"></div>
            <a href="https://te.eg/web/guest/personal/mobile/we-gold" target="_blank" rel="noopener noreferrer">التفاصيل والشروط على موقع WE</a>
          </section>
          <section class="net-panel wg-staff">
            <h3 id="wgSteps">طريقة الاشتراك</h3>
            <ol>
              <li>صاحب الخط يتعاقد أولًا على <bdi dir="ltr">WE Gold 600</bdi> حسب تعليمات العرض. لو اخترت فئة أعلى، اتأكد من خطوات التحويل قبل التعاقد.</li>
              <li>الموظف يطلب الكود من رقم الموبايل الخاص به اللي بيبدأ بـ <bdi>015</bdi> للحصول على كود خصم واحد لحد 5 خطوط.
                <code dir="ltr">*1555#</code></li>
              <li>بعد التعاقد، صاحب الخط يطلب الصيغة دي من رقم الموبايل المتعاقد عليه، ويستبدل «كود الخصم» بالأرقام اللي وصلته.
                <code dir="ltr">*0505*<bdi dir="rtl">كود الخصم</bdi>#</code></li>
              <li>حسب النشرة، الخصم بيتطبّق مباشرة على الباقة المختارة.</li>
            </ol>
            <p>ما تدخلش كودك هنا. التطبيق للمقارنة والشرح فقط.</p>
          </section>
          <section class="net-panel wg-faq wg-staff">
            <details><summary>شروط الخطوط والفاتورة</summary>
              <ul><li>مش لازم الخطوط تكون باسم الموظف. ممكن تمنح الخصم لأفراد العيلة أو الأصدقاء.</li>
              <li>لا يمكن الجمع مع دعم الشركة على نفس خط الموبايل أو الأرضي.</li>
              <li>الفاتورة مش بتتخصم من مرتب الموظف، سواء لخطه أو لخطوط المستفيدين.</li>
              <li>النظام دفع مؤجل، ومهلة السداد تصل إلى 20 يوم من تاريخ إصدار الفاتورة.</li></ul>
            </details>
            <p>نشرة الموظفين بتذكر قسيمة شهرية، بينما موقع WE بيحدّد قسيمة سنوية للنظام العام. اتأكد من دورية قسيمة عرض الموظفين قبل التعاقد.</p>
          </section>
          <p class="net-foot wg-staff">المصدر نشرة اللجنة النقابية وجدول أسعار WE Gold بعد التعديل. اتأكد من سريان العرض وشروطه مع الشركة قبل التعاقد.</p>
        </div>
      </div>
    </div>`;
  }
  function bind(root){
    const el = id=>root.querySelector('#wg'+id);
    if(!publicPlans.length)return;
    let plans=staffPlans.length?staffPlans:publicPlans, retail=!staffPlans.length;
    if(retail){
      root.querySelector('#netMobile').classList.add('wg-retail');
      root.querySelector('.wg-mode').hidden=true;
    }
    let plan=plans[0], other=plans[5]||plans[1]||plan;
    const saved = {staff:[plan,other], public:[publicPlans[0],publicPlans[5]||publicPlans[1]||publicPlans[0]]};
    function compare(){
      const inclusive=retail && plan.gross!=null && other.gross!=null;
      const key=retail?(inclusive?'gross':'net'):'after';
      const basis=retail?(inclusive?'شامل الضريبة':'قبل الضريبة'):'بعد خصم الموظف';
      const diff=other[key]-plan[key];
      const row=(name,k)=>`<tr><th>${name}</th><td>${k==='gross'?grossText(plan):plan[k]??benefits[plan.tier][k]}</td><td>${k==='gross'?grossText(other):other[k]??benefits[other.tier][k]}</td></tr>`;
      el('Diff').innerHTML=`<table><thead><tr><th>الفئة</th><th>${plan.tier}</th><th>${other.tier}</th></tr></thead><tbody>
        ${row('منزلي (جيجا)','home')}${row('موبايل (جيجا)','mobile')}${row('دقائق','minutes')}${row('قسيمة (جنيه)','voucher')}${row('خطوط العيلة','family')}${row('دولي (دقيقة)','international')}${row('تجوال (جيجا)','roaming')}${retail?row('قبل الضريبة','net')+row('شامل الضريبة','gross'):row('الجمهور','before')+row('الموظف','after')}</tbody></table>
        <div class="net-delta">الاختيار التاني <b>${diff?(diff>0?'أغلى':'أوفر')+' بـ '+Math.abs(diff)+' جنيه':'بنفس السعر'}</b> ${basis}.</div>`;
    }
    function draw(next){
      if(!next)return;
      root.querySelectorAll('[data-wg-tier]').forEach(b=>b.hidden=!plans.some(p=>p.tier===+b.dataset.wgTier));
      if(next===other)other=plan;
      plan=next;
      const {tier,home,mobile,minutes,voucher,before,after}=plan;
      const savings=retail?0:before-after;
      el('Official').textContent='مزايا WE Gold '+tier+' من الشركة';
      el('Facts').innerHTML=official(tier,voucher);
      const pub=retail?plan:publicPlans.find(p=>p.tier===tier && p.home===home);
      const inclusive=pub.gross!=null;
      el('Badge').textContent=retail?(inclusive?'الجمهور · شامل الضريبة':'الجمهور · قبل الضريبة'):'خصم حتى 50٪ مدى الحياة';
      el('TaxNote').textContent=inclusive?'السعر قبل الضريبة من WE، والشامل من نشرة الموظفين لنفس الفئة والسعة.':'أسعار فئة 300 قبل الضريبة فقط لعدم وجودها في نشرة الموظفين.';
      const price=retail?(pub.gross??pub.net):after;
      const detail=retail?(inclusive?`قبل الضريبة ${pub.net} جنيه`:`فرق الترقية ${pub.fee} جنيه`):`وفّرت ${savings} جنيه`;
      el('Quote').innerHTML=`<div>${label(plan)} · ${home} جيجا منزلي</div>
        <div class="wg-cost"><strong>${price} <small>${retail?'جنيه شهريًا':'جنيه'}</small></strong>${retail?'':`<del>${before} جنيه</del>`}<span>${detail}</span></div>`;
      root.querySelectorAll('[data-wg-tier]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.wgTier===tier)));
      el('Perks').innerHTML=[['phone',mobile,'جيجا موبايل'],['call',minutes,'دقيقة أو رسالة'],['gift',voucher||'—',retail?'قسيمة سنوية':'جنيه قسيمة']].map(([icon,n,t])=>`<div>${uiIcon(icon)}<b>${n}</b><small>${t}</small></div>`).join('');
      el('Rows').innerHTML=plans.map((p,i)=>{
        if(p.tier!==tier)return '';
        const prices=retail?`قبل الضريبة ${p.net} جنيه، شامل الضريبة ${grossText(p)}`:`الموظف ${p.after} جنيه بدل ${p.before}`;
        return `<button type="button" class="wg-grid" data-wg-plan="${i}" aria-pressed="${p===plan}" aria-label="${p.home} جيجا منزلي، ${prices}"><span><i></i>${p.home}</span><span>${retail?p.net:p.before}</span><b>${retail?grossText(p):p.after}</b></button>`;
      }).join('');
      el('Saving').innerHTML=breakdown(pub);
      el('Compare').innerHTML=plans.map((p,i)=>p===plan?'':`<option value="${i}" ${p===other?'selected':''}>فئة ${p.tier} · ${p.home} جيجا منزلي</option>`).join('');
      el('Compare').closest('section').hidden=plans.length<2;
      if(plans.length>1)compare();
    }
    root.querySelector('#netMobile').onclick=e=>{
      const b=e.target.closest('button');if(!b)return;
      if(b.dataset.wgMode){
        saved[retail?'public':'staff']=[plan,other];
        retail=b.dataset.wgMode==='public';
        plans=retail?publicPlans:staffPlans;
        [plan,other]=saved[b.dataset.wgMode];
        root.querySelector('#netMobile').classList.toggle('wg-retail',retail);
        root.querySelectorAll('[data-wg-mode]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));
        draw(plan);
      }else if(b.dataset.wgGo){
        const section=el(b.dataset.wgGo).closest('section');
        section.tabIndex=-1;
        section.focus({preventScroll:true});
        section.scrollIntoView({block:'start'});
      }else if(b.dataset.wgTier){
        const list=plans.filter(p=>p.tier===+b.dataset.wgTier);
        draw(list.find(p=>p.home>=plan.home)||list[list.length-1]);
      } else if(b.dataset.wgPlan!=null){
        draw(plans[+b.dataset.wgPlan]);
        el('Rows').querySelector('[aria-pressed=true]').focus({preventScroll:true});
      }
    };
    el('Compare').onchange=e=>{other=plans[+e.target.value];compare();};
    draw(plan);
  }
  return {view,bind,configure};
})();
// ───────── حجز الأجهزة: سيناريو التشغيل + التقارير الاحترافية + عرض الموبايل ─────────

// ── الإحصاءات المشتركة بين الشاشة والمطبوع ──

// ── نتائج التقرير: جدول على الكمبيوتر + بطاقات مدمجة على الموبايل ──

// ── التقارير الجاهزة (كلها A4 رسمية بنفس هوية المنظومة) ──

// تُحفظ تفاصيل البرنامج في الملاحظات وتُدار الطلبات والمدفوعات بشكل مستقل.
const Pilgrimage = (() => {
  function read(o){
    if(!o || !['عمرة','حج'].includes(o.category))return null;
    try{
      const a=JSON.parse(o.notes);
      return a?.pilgrimage===1 && Array.isArray(a.prices) && a.prices.length && typeof a.includes==="string" && Number.isInteger(a.months) && a.months>0 && (a.pct==null || Number.isFinite(a.pct)) ? a : null;
    }catch{return null;}
  }
  const cash=c=>`<bdi>${(c/100).toLocaleString('en-US',{maximumFractionDigits:2})}</bdi> جنيه`;
  // tbd: المقدم لم تحدده الجهة المنظمة بعد ⇒ القسط المعروض هو الحد الأقصى (كامل المبلغ على الشهور)
  function quote(price,n,pct,months){
    const tbd=pct==null, total=Math.round(price*100)*n, down=Math.round(total*(pct||0)/100);
    const balance=total-down, payment=tbd?Math.ceil(balance/months):Math.floor(balance/months);
    return {total,down,balance,payment,last:tbd?payment:balance-payment*(months-1),tbd};
  }
  const IC={
    bus:'<rect x="4" y="4" width="16" height="13" rx="3"/><path d="M4 11h16M8 17v3M16 17v3M8 14h.01M16 14h.01"/>',
    walk:'<circle cx="13" cy="4" r="1.7"/><path d="M12.5 8.2 10 13.5l3.6 2.4L15 21M10 13.5 8.6 17 6 20M12.5 8.2l2.8 3.3 2.7.6M12.5 8.2 9 9.6 8 12.2"/>',
    pin:'<path d="M12 21s7-6.2 7-11.5a7 7 0 0 0-14 0C5 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.4"/>',
    plane:'<path d="M21 15.5v-2l-7.5-4.7V4.2a1.5 1.5 0 0 0-3 0v4.6L3 13.5v2l7.5-2.3V18l-2 1.5V21l3.5-1 3.5 1v-1.5l-2-1.5v-4.8z"/>',
    hotel:'<path d="M5 21V4.5h14V21M3 21h18M10 21v-4h4v4M9 8.5h1.5M13.5 8.5H15M9 12.5h1.5M13.5 12.5H15"/>',
    pay:'<rect x="3" y="6" width="18" height="13" rx="2.5"/><path d="M3 10.5h18M7 15h4"/>',
    clock:'<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
    call:'<path d="M6.5 3.5h3l1.5 4-2 1.6a12 12 0 0 0 5.9 5.9l1.6-2 4 1.5v3a2 2 0 0 1-2.2 2A17 17 0 0 1 4.5 5.7a2 2 0 0 1 2-2.2z"/>',
    mail:'<rect x="3.5" y="5.5" width="17" height="13" rx="2.5"/><path d="m4.5 7.5 7.5 5.5 7.5-5.5"/>',
    share:'<path d="M12 15V4M8 7.5 12 3.5l4 4M5 12v6.5A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5V12"/>'};
  const svg=k=>`<svg class="pj-i" viewBox="0 0 24 24" aria-hidden="true">${IC[k]}</svg>`;
  const route=t=>/باص|حافل/.test(t)?'bus':/متر|مشي/.test(t)?'walk':'pin';
  // فنادق مكة بغرفها؛ prices تبقى قائمة واحدة لأن الخادم يطابق الحجز برقم الفئة: [الاسم الكامل، السعر، رقم الفندق، نوع الغرفة]
  function hotels(a){
    const rooms=a.prices.map((p,k)=>({k,name:p[3]||p[0],price:Number(p[1]),h:p[2]}));
    const list=(Array.isArray(a.hotels)?a.hotels:[]).map((h,i)=>({name:h.name,access:h.access||'',rooms:rooms.filter(x=>x.h===i)})).filter(h=>h.rooms.length);
    return list.reduce((n,h)=>n+h.rooms.length,0)===rooms.length?list:[{name:'',access:'',rooms}];
  }
  const fromPrice=a=>Math.min(...a.prices.map(x=>Number(x[1])));
  const art=`<svg viewBox="0 0 120 120" aria-hidden="true">
    <circle cx="60" cy="64" r="48" fill="#fff" opacity=".08"/>
    <path d="M12 103V56Q12 35 60 9Q108 35 108 56V103" fill="none" stroke="#f9da92" opacity=".62"/>
    <path d="M47 26a11 11 0 1 0 17-10 10 10 0 0 1-17 10M81 35l2 5 5 2-5 2-2 5-2-5-5-2 5-2" fill="#ffde94"/>
    <path fill="#16182a" d="M23 56L69 44 98 55V97L69 109 23 98Z"/>
    <path fill="#323349" d="M23 56L69 44V109L23 98Z"/>
    <path fill="#f3c573" d="M23 64L69 54 98 64V70L69 60 23 70ZM53 73L64 72V94L53 93Z"/>
    <path fill="none" stroke="#f3c573" d="M23 74L69 64 98 74"/>
  </svg>`;
  const live=b=>['مطلوب','مؤكد'].includes(b.state);
  const isoDay=v=>/^\d{4}-\d{2}-\d{2}$/.test(v||'');
  const tripDate=v=>isoDay(v)?new Intl.DateTimeFormat('ar-EG-u-nu-latn',{weekday:'long',day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(v+'T12:00:00Z')).replace('،',''):esc(v);
  const people=n=>n===1?'مسافر واحد':n===2?'مسافران':n<11?n+' مسافرين':n+' مسافراً';
  // موعد هجري في الإعلان ⇒ هو الأصل، والميلادي تقريبي
  const when=a=>a.depart_label?`${esc(a.depart_label)}${isoDay(a.depart)?` (نحو ${tripDate(a.depart)})`:''}`:tripDate(a.depart);
  const stay=a=>!a.days?'':/^\d+$/.test(a.days)?a.days+' يوم':esc(a.days);
  function daysLeft(a){
    if(!isoDay(a.depart))return '';
    const n=Math.round((Date.parse(a.depart)-Date.parse(todayEg()))/864e5), near=a.depart_label?'نحو ':'';
    return n<0?'':n===0?'السفر اليوم':n===1?'السفر غداً':'باقي '+near+(n===2?'يومين':n<11?n+' أيام':n+' يوماً');
  }
  function summary(b){
    const q=quote(+b.unit_price,b.travelers,b.pct==null?null:+b.pct,b.months);
    const paid=b.payments.reduce((s,x)=>s+Math.round(x.amount*100),0);
    return {...q,paid,due:live(b)?q.total-paid:0};
  }
  function ledger(b){
    const q=summary(b);
    return `<div class="pj-ledger">
      <span>الإجمالي<b>${cash(q.total)}</b></span><span>المسدد<b>${cash(q.paid)}</b></span>
      <span>المتبقي<b>${cash(q.due)}</b></span></div>
      <details class="pj-history"><summary>تفاصيل الحجز وحركات السداد (${b.payments.length})</summary>
      <p>تاريخ الطلب ${dt(b.created_at)} · سعر الفرد ${cash(Math.round(+b.unit_price*100))}</p>
      <p>${q.tbd?`المقدم تحدده الجهة المنظمة · ${b.months} شهر · القسط بحد أقصى ${cash(q.payment)}`:`المقدم ${cash(q.down)} · ${b.months} شهر · القسط ${cash(q.payment)}${q.last!==q.payment?' · الأخير '+cash(q.last):''}`}</p>
      ${b.companions?`<p>المرافقون — ${esc(b.companions).replaceAll('\n','، ')}</p>`:''}
      ${b.payments.map(x=>`<div class="pj-move"><span>${esc(x.kind)} · ${dt(x.paid_on)}<br>مرجع ${esc(x.receipt)}</span><b>${cash(Math.round(x.amount*100))}</b></div>`).join('')||'<p>لم يُسجّل سداد بعد.</p>'}</details>`;
  }
  function mine(offer){
    if(S.pjMineError)return `<div class="card">${esc(S.pjMineError)}</div>`;
    return (S.pjMine||[]).filter(b=>!offer||b.offer_id===offer).map(b=>`<div class="card pj-record pj-mine"><div class="pj-toolbar"><b>حجزي رقم ${b.ref}</b><span class="pill ${b.state==='مؤكد'?'ok':b.state==='مطلوب'?'warn':'bad'}">${b.state==='مطلوب'?'بانتظار التأكيد':esc(b.state)}</span></div>
      <h3>${esc(b.title)}</h3>${esc(b.room)} · عدد المسافرين ${b.travelers}
      ${b.state==='مطلوب'?'<p>هنبلّغك في الإشعارات أول ما اللجنة تأكد الحجز.</p>':b.state==='مؤكد'?`<p>تم التأكيد ${dt(b.decided_at)} · ${summary(b).due?'تابع دفعاتك من سجل السداد':'اكتمل السداد'}</p>`:''}
      ${b.reason?`<p>${esc(b.reason)}</p>`:''}${ledger(b)}
      ${b.state==='مطلوب'?`<button class="btn sec sm" data-act="pjCancel" data-id="${b.id}">إلغاء الطلب</button>`:''}</div>`).join('');
  }
  function available(o){
    const date=todayEg(),a=read(o);
    return o.pj_open&&o.status==='الطلب مقفول'&&(!o.order_open||o.order_open<=date)&&(!o.order_close||o.order_close>=date)&&(!/^\d{4}-/.test(a.depart)||a.depart>=date);
  }
  // open الحجز مفتوح · ended انتهى الحجز (بقرار المسئول أو بمرور الموعد) · soon لم يُفتح بعد
  function phase(o){
    const date=todayEg(),a=read(o);
    if(o.pj_ended_at||o.status==='منتهٍ'||(o.order_close&&o.order_close<date)||(isoDay(a.depart)&&a.depart<date))return 'ended';
    return available(o)?'open':'soon';
  }
  const PHASE={open:['ok','الحجز مفتوح'],ended:['bad','انتهى الحجز'],soon:['warn','الحجز يُفتح قريباً']};
  const phasePill=o=>{const [c,t]=PHASE[phase(o)];return `<span class="pill ${c}">${t}</span>`;};
  function booking(o){
    if(S.pjMineError)return '<p>تعذّر التحقق من حجوزاتك. أعد المحاولة قبل الحجز.</p>';
    if((S.pjMine||[]).some(b=>live(b)&&b.offer_id===o.id))return '<p>حجزك مسجّل. راجع حالته أعلى الصفحة.</p>';
    if(!available(o))return `<p>${phase(o)==='ended'?'انتهى الحجز على هذه الرحلة.':o.order_open&&o.order_open>todayEg()?'الحجز يبدأ '+tripDate(o.order_open)+'.':'الحجز لم يُفتح بعد. تابع الصفحة لمعرفة موعد فتحه.'}</p>`;
    return `<button type="button" class="pj-book">راجع الحجز وأرسله</button>
      ${o.order_close?`<p>آخر يوم للحجز ${dt(o.order_close)}</p>`:''}`;
  }
  function request(o,a,i,n){
    const [room,price]=a.prices[i], q=quote(price,n,a.pct,a.months);
    openModal(`<h3>مراجعة طلب الحجز</h3><form id="pjRequest" data-nodraft>
      <div class="pj-banner"><small>السفر ${when(a)}</small><h2>${esc(o.title)}</h2></div>
      <p>${esc(room)} · عدد المسافرين ${n} بمن فيهم صاحب الطلب</p>
      <div class="pj-ledger"><span>الإجمالي<b>${cash(q.total)}</b></span><span>المقدم<b>${q.tbd?'يُحدد لاحقاً':cash(q.down)}</b></span><span>قسط الشهر${q.tbd?' بحد أقصى':''}<b>${cash(q.payment)}</b></span></div>
      <p>${q.tbd?`تقسيط على ${a.months} شهر بدون فوائد. قيمة المقدم تؤكدها الجمعية قبل تأكيد الحجز، وكل مقدم يقلّل القسط.`:`المتبقي بعد المقدم ${cash(q.balance)} على ${a.months} شهر${q.last!==q.payment?' · آخر قسط '+cash(q.last):''}`}</p>
      ${n>1?`<label class="f"><span>أسماء المرافقين (${n-1})، كل اسم في سطر</span><textarea class="input" required maxlength="1600" rows="4" name="companions"></textarea></label>`:''}
      <p class="muted">الطلب ينتظر تأكيد اللجنة. لن يُخصم أي مبلغ عند إرسال الطلب.</p>
      <div role="alert"></div><div class="acts"><button type="submit" class="btn">إرسال طلب الحجز</button><button type="button" class="btn sec" data-close>رجوع</button></div></form>`,()=>{
      const form=$('#pjRequest');
      form.onsubmit=async e=>{
        e.preventDefault();
        const names=(formData(form).companions||'').split('\n').map(x=>x.trim()).filter(Boolean);
        const error=form.querySelector('[role=alert]');
        if(names.length!==n-1){error.textContent='اكتب اسمًا لكل مرافق في سطر مستقل.';return;}
        const r=await busy(form.querySelector('[type=submit]'),()=>call('DEV_PJ_BOOK',{offerId:o.id,choice:i,travelers:n,companions:names.join('\n'),room,price,pct:a.pct,months:a.months}));
        if(!r.success){error.textContent=r.message;return;}
        closeModal();toast('تم إرسال طلب الحجز رقم '+r.ref);render();
      };
    });
  }

  // بطاقة الرحلة في القائمة
  function tile(o){
    const a=read(o),ph=phase(o),d=isoDay(a.depart)?new Date(a.depart+'T12:00:00Z'):null;
    const hj=String(a.depart_label||'').match(/^(\d+)\s+(\S+)/);
    const [day,month]=hj?[hj[1],hj[2]]:d?[d.getUTCDate(),new Intl.DateTimeFormat('ar-EG',{month:'long',timeZone:'UTC'}).format(d)]:['🕋',''];
    const H=hotels(a), left=ph==='open'?daysLeft(a):'';
    return `<a class="pj-tile ${ph}" href="#/umrah/${o.id}">
      <span class="pj-day"><small>السفر</small><b>${esc(day)}</b><i>${esc(month)}</i></span>
      <span class="pj-main"><b>${esc(o.title)}</b><small>${hj&&d?'نحو '+tripDate(a.depart):when(a)}</small>
        <span class="pj-tags">${phasePill(o)}${left?`<i>${left}</i>`:''}${stay(a)?`<i>${stay(a)}</i>`:''}${H.length>1?`<i>${H.length} فنادق بمكة</i>`:''}</span></span>
      <span class="pj-from"><small>للفرد من</small><b>${fromPrice(a).toLocaleString('en-US')}</b><small>جنيه</small></span></a>`;
  }
  function list(){
    const all=visible(); if(!all.length)return '';
    const live=all.filter(o=>phase(o)!=='ended'), off=all.filter(o=>phase(o)==='ended');
    const months=[...new Set(live.map(o=>read(o).months))];
    return `<div class="pj"><div class="pj-hero"><div><small>للعاملين وأسرهم</small><h2>رحلات العمرة والحج</h2>
        ${live.length?`${live.length===1?'رحلة متاحة':live.length===2?'رحلتان متاحتان':live.length<11?live.length+' رحلات متاحة':live.length+' رحلة متاحة'}${months.length===1?` · تقسيط ${months[0]} شهر بدون فوائد`:' · تقسيط بدون فوائد'}`:'لا توجد رحلات مفتوحة للحجز الآن. الرحلات الجديدة تظهر هنا فور إعلانها.'}</div>${art}</div>
      ${live.map(tile).join('')}
      ${off.length?`<h3 class="pj-sep">انتهى الحجز عليها</h3>${off.map(tile).join('')}`:''}</div>`;
  }
  function shareText(o){
    const a=read(o);
    return [`🕋 ${o.title}`,`السفر: ${when(a)}`,a.flight&&'الطيران: '+a.flight,
      ...hotels(a).map(h=>`\n${h.name?`🏨 ${h.name}${h.access?` (${h.access})`:''}\n`:''}${h.rooms.map(x=>`• ${x.name}: ${x.price.toLocaleString('en-US')} جنيه`).join('\n')}`),
      `\nالسعر للفرد، بالتقسيط على ${a.months} شهر بدون فوائد`,o.contact&&'للاستفسار والحجز: '+o.contact,a.email&&'البريد: '+a.email,
      `الحجز من تطبيق ${APP_NAME}: ${location.origin}/#/umrah/${o.id}`].filter(Boolean).join('\n');
  }
  function view(o,preview=false){
    const a=read(o), H=hotels(a), ph=phase(o), ended=ph==='ended'&&preview!==true, left=ph==='open'?daysLeft(a):'';
    const phones=(o.contact||'').match(/\+?\d{7,15}/g)||[];
    const facts=[['plane','الطيران',a.flight],['hotel','المدينة',a.madinah],['pay','التقسيط',`${esc(a.months)} شهر بدون فوائد`],['clock',a.pct==null?'المقدم':'المقدم المطلوب',a.pct==null?'تؤكده الجمعية':esc(a.pct)+'٪']].filter(x=>x[2]);
    const lines=[['الذهاب',when(a)],['العودة',a.back?tripDate(a.back):'لم يُحدد بعد'],['المسار',a.route&&esc(a.route)],['مكة',a.makkah&&esc(a.makkah)],['المدينة',a.madinah&&esc(a.madinah)]].filter(x=>x[1]);
    return `<article class="pj" data-pjid="${o.id||''}">
      <div class="pj-hero"><div><small>${esc(o.category)}${stay(a)?' · '+stay(a):''}</small>
      <h2>${esc(o.title)}</h2>${esc(a.summary)}</div>${art}
      <footer><b>السفر ${when(a)}</b>${ended?'<span class="pill bad">انتهى الحجز</span>':left?`<span class="pj-left">${left}</span>`:''}</footer></div>
      ${ended?'<div class="pj-ended"><b>انتهى الحجز على هذه الرحلة</b><span>الأسعار معروضة للاطلاع فقط. <a href="#/umrah">شاهد الرحلات المتاحة</a></span></div>':''}
      <div class="pj-facts">${facts.map(([k,l,v])=>`<div>${svg(k)}<span>${l}<b>${v}</b></span></div>`).join('')}</div>
      <section class="pj-calc"><h3>${H[0].name?(ended?'فنادق مكة وأسعارها':'اختر فندق مكة ونوع الغرفة'):(ended?'أسعار الإقامة':'اختر الإقامة واحسب التكلفة')}</h3>
      <p>السعر للفرد بالجنيه، يبدأ من ${fromPrice(a).toLocaleString('en-US')}</p>
      ${H.map((h,i)=>`<div class="pj-hotel${h.name?'':' plain'}${i===0&&!ended?' on':''}">${h.name?`<header>${svg('hotel')}<b>${esc(h.name)}</b>${h.access?`<span>${svg(route(h.access))}${esc(h.access)}</span>`:''}</header>`:''}
        <div class="pj-options${h.rooms.length===4?' four':''}">${h.rooms.map(x=>ended?`<div>${esc(x.name)}<bdi>${x.price.toLocaleString('en-US')}</bdi></div>`:`<button type="button" aria-pressed="${x.k===H[0].rooms[0].k}" data-pj="${x.k}">${esc(x.name)}<bdi>${x.price.toLocaleString('en-US')}</bdi></button>`).join('')}</div></div>`).join('')}
      ${ended?'':`<div class="pj-count"><b>عدد المسافرين</b><div><button type="button" aria-label="زيادة فرد" data-step="1">+</button><input type="text" inputmode="numeric" maxlength="2" aria-label="عدد المسافرين" value="1"><button type="button" aria-label="نقص فرد" data-step="-1">−</button></div></div>
      <div class="pj-result" aria-live="polite"></div>
      <p>${a.pct==null?`قيمة المقدم تؤكدها الجمعية قبل تأكيد الحجز، وكل مقدم يقلّل القسط. `:'تقسيط من الراتب بدون فوائد. '}الحجز يشمل نفس فئة الإقامة لكل المسافرين.</p>${preview===true?'':booking(o)}`}</section>
      <section class="pj-itinerary"><h3>برنامج الرحلة</h3>
      ${lines.map(([k,v])=>`<div class="pj-line"><span>${k}</span><b>${v}</b></div>`).join('')}
      ${a.includes.trim()?`<h4>السعر يشمل</h4><div class="pj-list">${a.includes.split('\n').filter(Boolean).map(x=>`<span>✓ ${esc(x)}</span>`).join('')}</div>`:''}
      </section>
      ${ended?'':`<section class="pj-how"><h3>خطوات الحجز</h3><ol><li>اختر الفندق والغرفة وعدد المسافرين</li><li>راجع التكلفة وأرسل الطلب</li><li>اللجنة تؤكد الحجز ويصلك إشعار</li><li>تابع المقدم والأقساط من نفس الصفحة</li></ol></section>`}
      <section><h3>الشروط والتواصل للحجز</h3><p style="white-space:pre-line">${esc(a.terms)}</p>
      <p>تنظيم ${esc(o.supplier)}</p>
      <div class="pj-phones">${phones.map(t=>`<a href="tel:${t}">${svg('call')}<bdi>${t}</bdi></a>`).join('')}${a.email?`<a class="pj-mail" href="mailto:${esc(a.email)}?subject=${encodeURIComponent('استفسار عن '+o.title)}">${svg('mail')}<bdi dir="ltr">${esc(a.email)}</bdi></a>`:''}${ended||preview===true?'':`<a class="pj-share" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(shareText(o))}">${svg('share')}مشاركة واتساب</a>`}</div></section>
    </article>`;
  }
  // صفحة رحلة واحدة: #/umrah/<id>
  function page(id){
    const o=visible().find(x=>x.id===id); if(!o)return '';
    return `<a class="pj-back" href="#/umrah">‹ كل الرحلات</a>${mine(id)}${view(o)}`;
  }
  function bind(root,offers){
    root.querySelectorAll('.pj[data-pjid]').forEach(card=>{
      const o=offers.find(x=>String(x.id||'')===card.dataset.pjid), input=card.querySelector('.pj-count input'), result=card.querySelector('.pj-result');
      if(!o||!input)return;
      const a=read(o);
      let selected=Number(card.querySelector('[data-pj][aria-pressed=true]').dataset.pj);
      function calc(){
        const raw=input.value.replace(/[٠-٩]/g,c=>c.charCodeAt(0)-1632), n=Number(raw);
        card.querySelector('[data-step="-1"]').disabled=!(n>1);
        card.querySelector('[data-step="1"]').disabled=n>=20;
        if(!/^\d{1,3}$/.test(raw)||n<1||n>20){result.textContent='اكتب عددًا صحيحًا من 1 إلى 20.';return;}
        const {total,down,balance,payment,last,tbd}=quote(a.prices[selected][1],n,a.pct,a.months);
        const pick=`<div class="pj-pick">${esc(a.prices[selected][0])}${n>1?' · '+people(n):''}</div>`;
        if(tbd){
          result.innerHTML=pick+`<div>الإجمالي <b>${cash(total)}</b></div><div>المقدم <b>تؤكده الجمعية</b></div>
            <div>القسط على ${a.months} شهر، بحد أقصى <b>${cash(payment)}</b></div>`;
          return;
        }
        result.innerHTML=pick+`<div>الإجمالي <b>${cash(total)}</b></div>
          <div>المقدم (${a.pct}٪) <b>${cash(down)}</b></div>
          <div>المتبقي <b>${cash(balance)}</b></div>
          <div>القسط × ${last===payment?a.months:a.months-1} شهر <b>${cash(payment)}</b></div>
          ${last!==payment?`<div>القسط الأخير <b>${cash(last)}</b></div>`:''}`;
      }
      input.oninput=calc;
      const book=card.querySelector('.pj-book');
      if(book)book.onclick=()=>{
        const raw=input.value.replace(/[٠-٩]/g,c=>c.charCodeAt(0)-1632);
        if(!/^\d+$/.test(raw)||+raw<1||+raw>20)return toast('الحجز من 1 إلى 20 مسافرًا في الطلب.',true);
        request(o,a,selected,+raw);
      };
      card.querySelectorAll('[data-pj],[data-step]').forEach(b=>b.onclick=()=>{
        if(b.dataset.step)input.value=Math.min(20,Math.max(1,(Number(input.value.replace(/[٠-٩]/g,c=>c.charCodeAt(0)-1632))||0)+Number(b.dataset.step)));
        else {
          selected=Number(b.dataset.pj);
          card.querySelectorAll('[data-pj]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));
          card.querySelectorAll('.pj-hotel').forEach(x=>x.classList.toggle('on',x.contains(b)));
        }
        calc();
      });
      calc();
    });
  }
  const visible=()=> (S.devOffers||[]).filter(o=>read(o)&&o.status==='الطلب مقفول').sort((x,y)=>String(read(x).depart).localeCompare(String(read(y).depart)));
  return {read,view,list,page,bind,visible,quote,ledger,mine,summary,cash,live,available,phase,tripDate,when,stay,hotels};
})();
// ───────── حضور الرحلات: المشرف يمسح QR بطاقة العضو ⇒ حضور حجزه، كشف الغائبين، وكشف حضور تلقائي ─────────
// الخادم: ACT_ATT_MINE / ACT_ATT_SHEET / ACT_ATT_SCAN / ACT_ATT_MARK / ACT_ATT_CLOSE (migration 193).
const attD = s => !s ? '' : /^\d{4}-\d\d-\d\d$/.test(s) ? s.replace(/-/g, '/') : ymd(new Date(s));
const attT = s => s ? hm12(new Date(s)) : '';
const attMyPid = () => S.me && S.me.profile && S.me.profile.person ? S.me.profile.person.id : null;
const attIsSup = a => !!a && (a.supervisors || []).some(s => s.person_id === attMyPid());
// بطاقة في صفحة الرحلة لمشرفها (أو لمسئول الأنشطة)
function supCheckinCard(a) {
  if (!a || ['ملغى', 'مسودة'].includes(a.status) || !(attIsSup(a) || (isStaff() && can('activities.manage')))) return '';
  return `<a class="card att-cta" href="#/checkin/${a.id}"><span>📷</span><div><b>تسجيل حضور الرحلة</b><small>${attIsSup(a) ? 'أنت مشرف الرحلة دي — ' : ''}امسح بطاقة كل عضو عند الركوب</small></div><i>‹</i></a>`;
}

function checkinView() {
  const r = S.att || {}, a = r.activity || {}, sm = r.summary || {}, F = S.attF || 'all', q = (S.attQ || '').trim();
  const st = b => { const p = b.people || []; return p.every(x => x.attended === true) ? 'in' : p.some(x => x.attended === true) ? 'part' : p.some(x => x.attended === false) ? 'out' : 'wait'; };
  const items = (r.items || []).filter(b => (F === 'all' || (F === 'in' ? ['in', 'part'].includes(st(b)) : st(b) === F)) && (!q || srchHas(q, b.name + ' ' + b.jobId)));
  const cnt = f => (r.items || []).filter(b => f === 'in' ? ['in', 'part'].includes(st(b)) : st(b) === f).length;
  const pct = sm.people ? Math.round(sm.present * 100 / sm.people) : 0;
  const chip = (k, l, n) => `<button class="att-chip ${F === k ? 'on' : ''}" data-attf="${k}">${l}${n != null ? ` <b>${numAr(n)}</b>` : ''}</button>`;
  const closed = !!a.rollClosedAt;
  return `<div class="card att-hd"><div class="att-ttl"><small>${attD(a.start_date)}${a.location ? ' · ' + esc(a.location) : ''}</small><h2>${esc(a.title || '')}</h2></div>
      <div class="att-ring" style="--p:${pct}"><b>${numAr(pct)}٪</b><small>حضور</small></div>
      <div class="att-kpis"><div><b>${numAr(sm.present || 0)}</b><small>حاضر</small></div><div class="w"><b>${numAr(sm.pending || 0)}</b><small>لسه</small></div><div class="x"><b>${numAr(sm.absent || 0)}</b><small>غائب</small></div><div><b>${numAr(sm.people || 0)}</b><small>الإجمالي</small></div></div>
      ${closed ? `<div class="alert ok" style="margin:10px 0 0">🔒 التفقد مقفول ${attD(a.rollClosedAt)} ${attT(a.rollClosedAt)} — من لم يُسجَّل اعتُبر غائباً</div>` : ''}
      <div class="att-acts">${closed ? '' : '<button class="btn att-scan" data-act="attScan">📷 امسح بطاقة العضو</button>'}
        <form id="attJob" class="att-job"><input class="input" name="code" inputmode="numeric" placeholder="أو اكتب الرقم الوظيفي" autocomplete="off"><button class="btn sec" type="submit">تسجيل</button></form></div>
      <div class="att-tools"><button class="btn sm sec" data-act="attPrint">🖨️ كشف الحضور</button><button class="btn sm sec" data-act="attAbsent">📋 الغائبين</button>
        ${closed ? '' : '<button class="btn sm bad" data-act="attClose">🔒 إقفال التفقد</button>'}</div></div>
    <div class="card"><div class="att-chips">${chip('all', 'الكل', (r.items || []).length)}${chip('wait', 'لسه', cnt('wait'))}${chip('in', 'حضر', cnt('in'))}${chip('out', 'غائب', cnt('out'))}</div>
      <input class="input" id="attQ" placeholder="بحث بالاسم أو الوظيفي" value="${esc(S.attQ || '')}" style="margin:8px 0">
      <div class="att-list">${items.map(b => `<div class="att-bk ${st(b)}"><div class="att-bk-h"><div><b>${esc(b.name || '—')}</b><small><span dir="ltr">${esc(b.jobId || '')}</span>${b.status !== 'مؤكد' ? ` · <em class="warn">${esc(b.status)}</em>` : ''}${+b.due > 0.01 ? ` · <em class="bad">متبقٍ ${money(b.due)}</em>` : ''}</small></div>
          ${b.phone ? `<a class="btn sm sec" href="tel:${esc(b.phone)}" title="اتصال">📞</a>` : ''}</div>
        ${(b.people || []).map(p => `<div class="att-p"><span class="att-p-n">${esc(p.name || p.relation)}<small>${esc(p.relation || '')}${p.seat ? ' · كرسي ' + numAr(p.seat) : ''}${p.at ? ' · ' + attT(p.at) : ''}</small></span>
          <span class="att-tg"><button class="${p.attended === true ? 'on in' : ''}" data-attm="${b.bookingId}|${p.seq}|true" title="حاضر">✓</button><button class="${p.attended === false ? 'on out' : ''}" data-attm="${b.bookingId}|${p.seq}|false" title="غائب">✗</button></span></div>`).join('')}</div>`).join('')
        || '<div class="empty">لا يوجد</div>'}</div></div>`;
}

async function attLoad() { const r = await call('ACT_ATT_SHEET', { activityId: S.attId }); if (r.success) S.att = r; return r; }

// ── الماسح: BarcodeDetector إن وُجد (أندرويد/كروم)، وإلا jsQR (الآيفون) يُحمَّل عند الحاجة فقط ──
let attStream = null, attTimer = 0, attBusy = false, attLast = '';
function attLoadJsQR() {
  if (window.jsQR) return Promise.resolve();
  return new Promise((ok, bad) => { const s = document.createElement('script'); s.src = '/js/vendor/jsQR-1.4.0.min.js'; s.onload = ok; s.onerror = bad; document.head.appendChild(s); });
}
function attStop() { clearInterval(attTimer); attTimer = 0; if (attStream) attStream.getTracks().forEach(t => t.stop()); attStream = null; }
async function attOpenScanner() {
  openModal(`<h3>📷 امسح QR بطاقة العضو</h3><div class="att-cam"><video id="attV" playsinline muted></video><i class="att-frame"></i></div>
    <div id="attRes" class="att-res"><small class="muted">وجّه الكاميرا لرمز QR في بطاقة العضو الرقمية أو المطبوعة</small></div>
    <div class="acts"><button class="btn sec" type="button" data-close>إنهاء المسح</button></div>`, () => {
    $('#modal [data-close]').onclick = () => { attStop(); closeModal(); render(); };
  });
  const v = $('#attV');
  try { attStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false }); }
  catch (_) { $('#attRes').innerHTML = '<div class="alert bad">تعذّر فتح الكاميرا — اسمح للمتصفح باستخدامها، أو اكتب الرقم الوظيفي</div>'; return; }
  v.srcObject = attStream; await v.play().catch(() => {});
  let detect;
  if ('BarcodeDetector' in window) { const bd = new window.BarcodeDetector({ formats: ['qr_code'] }); detect = async () => { const c = await bd.detect(v); return c[0] && c[0].rawValue; }; }
  else {
    try { await attLoadJsQR(); } catch (_) { $('#attRes').innerHTML = '<div class="alert bad">تعذّر تحميل قارئ QR — اكتب الرقم الوظيفي</div>'; return; }
    const cv = document.createElement('canvas'), cx = cv.getContext('2d', { willReadFrequently: true });
    detect = async () => { if (!v.videoWidth) return null; const w = Math.min(640, v.videoWidth), h = Math.round(v.videoHeight * w / v.videoWidth); cv.width = w; cv.height = h; cx.drawImage(v, 0, 0, w, h);
      const r = window.jsQR(cx.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: 'dontInvert' }); return r && r.data; };
  }
  attTimer = setInterval(async () => {
    if (attBusy || !attStream) return;
    let code; try { code = await detect(); } catch (_) { return; }
    if (!code || code === attLast) return;
    attLast = code; setTimeout(() => { if (attLast === code) attLast = ''; }, 4000);   // نفس البطاقة لا تُقرأ مرتين متتاليتين
    attBusy = true; try { await attSubmit(code, true); } finally { attBusy = false; }
  }, 350);
}
async function attSubmit(code, inScanner) {
  const r = await call('ACT_ATT_SCAN', { activityId: S.attId, code });
  const box = inScanner ? $('#attRes') : null;
  try { navigator.vibrate && navigator.vibrate(r.success && !r.already ? 120 : [60, 60, 60]); } catch (_) {}
  const msg = !r.success ? `<div class="alert bad">✗ ${esc(r.message)}</div>`
    : r.already ? `<div class="alert warn">↺ <b>${esc(r.name)}</b> اتسجّل حضوره قبل كده${r.at ? ' الساعة ' + attT(r.at) : ''}</div>`
    : `<div class="alert ok">✓ <b>${esc(r.name)}</b> — حضر${(r.people || []).length > 1 ? ` (${numAr(r.people.length)} أفراد: ${r.people.map(p => esc((p.name || '').split(' ')[0] || p.relation)).join('، ')})` : ''}${r.status !== 'مؤكد' ? ` · <b>${esc(r.status)}</b>` : ''}</div>`;
  if (box) box.innerHTML = msg; else toast(r.success ? (r.already ? 'متسجّل قبل كده: ' + r.name : '✓ حضر: ' + r.name) : r.message, !r.success);
  if (r.success) { await attLoad(); if (!inScanner) render(); }
  return r;
}

function attSheetHTML(onlyAbsent) {
  const r = S.att || {}, a = r.activity || {}, sm = r.summary || {};
  const th = x => `<thead><tr>${x.map(c => `<th${c[1] ? ` class="c" style="width:${c[1]}"` : ''}>${c[0]}</th>`).join('')}</tr></thead>`;
  const rows = []; (r.items || []).forEach(b => (b.people || []).forEach(p => rows.push({ b, p })));
  const list = onlyAbsent ? rows.filter(x => x.p.attended !== true) : rows;
  const stTxt = p => p.attended === true ? 'حاضر' : p.attended === false ? 'غائب' : 'لم يُسجَّل';
  const body = `<div class="ed-kpi4"><div class="ed-kpi"><small>المسجّلون</small><b>${numAr(sm.people || 0)}</b></div><div class="ed-kpi green"><small>حاضر</small><b>${numAr(sm.present || 0)}</b></div>
      <div class="ed-kpi rose"><small>غائب</small><b>${numAr(sm.absent || 0)}</b></div><div class="ed-kpi amber"><small>لم يُسجَّل</small><b>${numAr(sm.pending || 0)}</b></div></div>
    <table class="ed-tbl">${th([['م', '30px'], ['الوظيفي', '70px'], ['صاحب الحجز'], ['الفرد'], ['الصلة', '70px'], ['كرسي', '44px'], ['الحالة', '70px'], ['الوقت', '64px'], ...(onlyAbsent ? [['الهاتف', '96px']] : [])])}
    <tbody>${list.map((x, i) => `<tr><td class="c">${numAr(i + 1)}</td><td class="c"><b dir="ltr">${esc(x.b.jobId || '')}</b></td><td class="nm"><b>${esc(x.b.name || '')}</b></td>
      <td>${esc(x.p.name || '')}</td><td class="c">${esc(x.p.relation || '')}</td><td class="c">${x.p.seat ? numAr(x.p.seat) : '—'}</td><td class="c"><b>${stTxt(x.p)}</b></td>
      <td class="c">${x.p.at ? attT(x.p.at) : '—'}</td>${onlyAbsent ? `<td class="c" dir="ltr">${esc(x.b.phone || '')}</td>` : ''}</tr>`).join('') || `<tr><td colspan="${onlyAbsent ? 9 : 8}" class="c">لا يوجد</td></tr>`}</tbody></table>`;
  const sup = (a.supervisors || []).join('، ');
  return erpDoc({ kind: 'كشف حضور', code: 'ATT', refLbl: 'النشاط', refNo: a.code || 'رحلة', date: todayEg(),
    ctrl: [['تاريخ الرحلة', a.start_date || '—'], ['التفقد', a.rollClosedAt ? 'مقفول' : 'مفتوح']],
    title: (onlyAbsent ? 'كشف الغائبين — ' : 'كشف حضور — ') + esc(a.title || ''), sub: esc(a.location || ''), body,
    status: `${numAr(sm.present || 0)} حاضر من ${numAr(sm.people || 0)}`, statusCls: 'ok', style: 'mod',
    sigCols: s => [['مشرف الرحلة', sup], ['رئيس اللجنة النقابية', s.chair]] });
}

function bindCheckin() {
  if (!location.hash.startsWith('#/checkin/')) return;
  const app = $('#app');
  app.querySelectorAll('[data-attf]').forEach(b => b.onclick = () => { S.attF = b.dataset.attf; render(); });
  const qi = $('#attQ'); if (qi) qi.oninput = () => { S.attQ = qi.value; clearTimeout(qi._t); qi._t = setTimeout(() => { S.quiet = 1; render().finally(() => { S.quiet = 0; const n = $('#attQ'); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }); }, 300); };
  const f = $('#attJob'); if (f) f.onsubmit = async e => { e.preventDefault(); const c = toEnDigits(f.code.value.trim()); if (!c) return; await busy(f.querySelector('button'), () => attSubmit(c, false)); };
  app.querySelectorAll('[data-attm]').forEach(b => b.onclick = async () => {
    const [bookingId, seq, v] = b.dataset.attm.split('|'), cur = b.classList.contains('on');
    const r = await busy(b, () => call('ACT_ATT_MARK', { activityId: S.attId, bookingId, seq: +seq, attended: cur ? null : v === 'true' }));
    if (!r.success) return toast(r.message, true); await attLoad(); S.quiet = 1; render().finally(() => { S.quiet = 0; });
  });
  const on = (k, fn) => app.querySelectorAll(`[data-act=${k}]`).forEach(b => b.onclick = () => fn(b));
  on('attScan', () => { if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return toast('الكاميرا غير متاحة في المتصفح ده — اكتب الرقم الوظيفي', true); attOpenScanner(); });
  on('attPrint', () => printDoc(attSheetHTML(false)));
  on('attAbsent', () => printDoc(attSheetHTML(true)));
  on('attClose', async b => {
    const sm = (S.att || {}).summary || {};
    const ok = await uiConfirm({ title: 'إقفال التفقد', msg: `${numAr(sm.pending || 0)} فرد لسه ما اتسجّلش — هيتسجّلوا «غائب». الغائب لا يُحتسب له دعم الرحلة عند إقفال النشاط. متأكد؟`, tone: 'warn', okText: 'إقفال التفقد' });
    if (!ok) return;
    const r = await busy(b, () => call('ACT_ATT_CLOSE', { activityId: S.attId })); if (!r.success) return toast(r.message, true);
    S.att = r; toast(`اتقفل التفقد ✓ ${numAr(r.absent)} غائب`); render();
  });
}
// ───────── استطلاعات رأي الأعضاء (migration 194): العضو يصوّت مرة واحدة، والمجلس ينشئ وينشر ويقفل ويطبع النتائج ─────────
const pollD = s => s ? ymd(new Date(s)) + ' ' + hm12(new Date(s)) : '';
const pollLocal = s => { if (!s) return ''; const d = new Date(s), p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`; };
const pollPill = p => p.status === 'مسودة' ? '<span class="pill">مسودة</span>' : p.ended ? '<span class="pill">انتهى</span>' : p.isOpen ? '<span class="pill ok">مفتوح للتصويت</span>' : '<span class="pill warn">لم يبدأ</span>';
function pollBars(p) {
  const mine = p.myVote || [], mx = Math.max(0, ...(p.options || []).map(o => +o.votes || 0));
  return `<div class="poll-res">${(p.options || []).map(o => `<div class="poll-bar ${mine.includes(o.id) ? 'pb-mine' : ''} ${+o.votes && +o.votes === mx ? 'pb-top' : ''}">
      <div class="pb-l"><span>${esc(o.label)}${mine.includes(o.id) ? ' <small>✓ اختيارك</small>' : ''}</span><b>${numAr(+o.pct || 0)}٪</b></div>
      <div class="pb-t"><i style="width:${Math.max(+o.pct || 0, 1)}%"></i></div></div>`).join('')}
    <small class="muted">${numAr(+p.voters || 0)} صوت${p.multi ? ' · يمكن اختيار أكثر من إجابة فالمجموع قد يتجاوز ١٠٠٪' : ''}</small></div>`;
}
function pollCard(p, mg) {
  const voted = (p.myVote || []).length > 0, canVote = p.isOpen && !voted && S.me && S.me.profile;
  const part = mg && S.pollElig ? Math.round((+p.voters || 0) * 100 / S.pollElig) : null;
  return `<article class="card poll" data-poll="${p.id}"><div class="poll-h"><h3>${esc(p.title)}</h3>${pollPill(p)}</div>
    ${p.description ? `<p class="poll-d">${esc(p.description)}</p>` : ''}
    <div class="poll-meta">${p.closeAt ? `<span>⏳ حتى ${pollD(p.closeAt)}</span>` : ''}${p.openAt && !p.isOpen && !p.ended ? `<span>🕒 يبدأ ${pollD(p.openAt)}</span>` : ''}${p.multi ? '<span>☑️ أكثر من اختيار</span>' : ''}
      ${mg && part != null && p.status !== 'مسودة' ? `<span>👥 المشاركة ${numAr(+p.voters || 0)} من ${numAr(S.pollElig)} (${numAr(part)}٪)</span>` : ''}</div>
    ${canVote ? `<form class="poll-f" data-pollf="${p.id}">${(p.options || []).map(o => `<label class="poll-opt"><input type="${p.multi ? 'checkbox' : 'radio'}" name="opt" value="${o.id}"><span>${esc(o.label)}</span></label>`).join('')}
        <button class="btn block" type="submit">صوّت</button><small class="muted">الصوت سري ونهائي</small></form>`
      : p.showResults ? pollBars(p)
      : voted ? '<div class="alert ok">✓ صوتك اتسجّل — النتيجة تظهر بعد إقفال الاستطلاع</div>'
      : `<ul class="poll-ol">${(p.options || []).map(o => `<li>${esc(o.label)}</li>`).join('')}</ul>`}
    ${mg ? `<div class="poll-acts">${p.status === 'مسودة' ? `<button class="btn sm" data-pollact="pub" data-id="${p.id}">📣 نشر للأعضاء</button>` : ''}
        ${['مسودة', 'منشور'].includes(p.status) && !+p.voters ? `<button class="btn sm sec" data-pollact="edit" data-id="${p.id}">✏️ تعديل</button>` : ''}
        ${p.status === 'منشور' ? `<button class="btn sm gold" data-pollact="close" data-id="${p.id}">🔒 إقفال</button>` : ''}
        ${p.status !== 'مسودة' ? `<button class="btn sm sec" data-pollact="print" data-id="${p.id}">🖨️ النتائج</button>` : ''}
        ${!+p.voters ? `<button class="btn sm bad" data-pollact="cancel" data-id="${p.id}">إلغاء</button>` : ''}
        ${(p.byWorkplace || []).length ? `<details class="poll-wp"><summary>المشاركة حسب جهة العمل</summary>${p.byWorkplace.map(w => `<div class="kv"><span>${esc(w.k)}</span><b>${numAr(w.n)}</b></div>`).join('')}</details>` : ''}</div>` : ''}
  </article>`;
}
function pollsView() {
  const L = S.polls || [], mg = S.pollMg;
  const open = L.filter(p => p.isOpen), other = L.filter(p => !p.isOpen);
  return `${mg ? '<div class="card row" style="align-items:center"><div style="flex:1"><b>استطلاعات رأي الأعضاء</b><div class="muted">انشر سؤال واعرف رأي الأعضاء بالنسب — التصويت سري</div></div><button class="btn" data-pollact="new">+ استطلاع جديد</button></div>' : ''}
    ${open.map(p => pollCard(p, mg)).join('')}
    ${other.length ? `<div class="m-sec-hd" style="margin:14px 4px 6px"><h3>${mg ? 'المسودات والسابقة' : 'استطلاعات سابقة'}</h3></div>${other.map(p => pollCard(p, mg)).join('')}` : ''}
    ${L.length ? '' : '<div class="card m-empty"><span>🗳️</span><b>لا توجد استطلاعات حالياً</b><small>أي استطلاع جديد هيوصلك إشعار بيه</small></div>'}`;
}
const pollForm = p => { p = p || {}; return `<h3>${p.id ? 'تعديل الاستطلاع' : 'استطلاع رأي جديد'}</h3><form id="pollF">
  <label class="f"><span>السؤال</span><input class="input" name="title" value="${esc(p.title || '')}" required maxlength="200" placeholder="مثال: تحب الرحلة الجاية تكون فين؟"></label>
  <label class="f"><span>تفاصيل (اختياري)</span><textarea class="input" name="description" rows="2">${esc(p.description || '')}</textarea></label>
  <label class="f"><span>الاختيارات (كل اختيار في سطر)</span><textarea class="input" name="options" rows="5" required placeholder="الإسكندرية&#10;الفيوم&#10;الأقصر وأسوان">${esc((p.options || []).map(o => o.label).join('\n'))}</textarea></label>
  <div class="grid2"><label class="f"><span>يبدأ (اختياري)</span><input class="input" type="datetime-local" name="open_at" value="${pollLocal(p.openAt)}"></label>
    <label class="f"><span>ينتهي (اختياري)</span><input class="input" type="datetime-local" name="close_at" value="${pollLocal(p.closeAt)}"></label></div>
  <div class="grid2"><label class="f"><span>النتيجة تظهر للعضو</span><select class="input" name="results_mode"><option value="after_vote" ${p.resultsMode !== 'after_close' ? 'selected' : ''}>بعد ما يصوّت</option><option value="after_close" ${p.resultsMode === 'after_close' ? 'selected' : ''}>بعد إقفال الاستطلاع</option></select></label>
    <label class="row" style="align-items:center;gap:6px;margin-top:22px"><input type="checkbox" name="multi" ${p.multi ? 'checked' : ''}> يسمح بأكثر من اختيار</label></div>
  <div id="ferr"></div><div class="acts"><button class="btn" type="submit">حفظ كمسودة</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`; };

function pollResultsHTML(p) {
  const rows = (p.options || []).map((o, i) => `<tr><td class="c">${numAr(i + 1)}</td><td class="nm"><b>${esc(o.label)}</b></td><td class="c"><b>${numAr(+o.votes || 0)}</b></td><td class="c">${numAr(+o.pct || 0)}٪</td>
    <td><div style="height:10px;background:#ede7f6;border-radius:6px"><div style="height:10px;width:${+o.pct || 0}%;background:#5b2a86;border-radius:6px"></div></div></td></tr>`).join('');
  const part = S.pollElig ? Math.round((+p.voters || 0) * 100 / S.pollElig) : 0;
  const body = `<div class="ed-kpi4"><div class="ed-kpi"><small>عدد المصوّتين</small><b>${numAr(+p.voters || 0)}</b></div><div class="ed-kpi green"><small>نسبة المشاركة</small><b>${numAr(part)}٪</b></div>
      <div class="ed-kpi"><small>الأعضاء المستحقون</small><b>${numAr(S.pollElig || 0)}</b></div><div class="ed-kpi amber"><small>نوع الاختيار</small><b>${p.multi ? 'متعدد' : 'واحد'}</b></div></div>
    ${p.description ? `<div class="ed-box">${esc(p.description)}</div>` : ''}
    <div class="ed-sec">النتائج</div><table class="ed-tbl"><thead><tr><th class="c" style="width:30px">م</th><th>الاختيار</th><th class="c" style="width:70px">الأصوات</th><th class="c" style="width:60px">النسبة</th><th style="width:30%"></th></tr></thead><tbody>${rows}</tbody></table>
    ${(p.byWorkplace || []).length ? `<div class="ed-sec">المشاركة حسب جهة العمل</div><table class="ed-tbl"><thead><tr><th>جهة العمل</th><th class="c" style="width:80px">المصوّتون</th></tr></thead><tbody>${p.byWorkplace.map(w => `<tr><td>${esc(w.k)}</td><td class="c">${numAr(w.n)}</td></tr>`).join('')}</tbody></table>` : ''}
    <div class="ed-box" style="font-size:12px">التصويت سري: النظام لا يعرض من صوّت لأي اختيار.</div>`;
  return erpDoc({ kind: 'نتيجة استطلاع', code: 'POLL', refLbl: 'الحالة', refNo: p.ended ? 'مقفول' : 'جارٍ', date: todayEg(),
    ctrl: [['النشر', p.publishedAt ? ymd(new Date(p.publishedAt)) : '—'], ['الإقفال', p.closedAt || p.closeAt ? ymd(new Date(p.closedAt || p.closeAt)) : '—']],
    title: 'نتيجة استطلاع رأي الأعضاء', sub: esc(p.title), body, status: `${numAr(+p.voters || 0)} صوت`, statusCls: 'ok', style: 'mod' });
}

function bindPolls() {
  if (!location.hash.startsWith('#/polls')) return;
  const app = $('#app'), find = id => (S.polls || []).find(x => x.id === id);
  app.querySelectorAll('[data-pollf]').forEach(f => f.onsubmit = async e => {
    e.preventDefault(); const opts = [...f.querySelectorAll('input[name=opt]:checked')].map(i => i.value);
    if (!opts.length) return toast('اختار إجابة الأول', true);
    const r = await busy(f.querySelector('[type=submit]'), () => call('POLL_VOTE', { id: f.dataset.pollf, options: opts }));
    if (!r.success) return toast(r.message, true);
    S.polls = (S.polls || []).map(x => x.id === r.poll.id ? r.poll : x); S.homePolls = null; toast('شكراً ✓ صوتك اتسجّل'); S.pollNoFetch = 1; render();
  });
  const edit = p => openModal(pollForm(p), () => {
    $('#modal [data-close]').onclick = closeModal;
    $('#pollF').onsubmit = async e => { e.preventDefault(); const d = formData(e.target), iso = v => v ? new Date(v).toISOString() : '';
      const r = await busy(e.target.querySelector('[type=submit]'), () => call('POLL_SAVE', { id: p && p.id, title: d.title, description: d.description,
        options: String(d.options || '').split('\n').map(s => s.trim()).filter(Boolean), multi: !!e.target.multi.checked, results_mode: d.results_mode, open_at: iso(d.open_at), close_at: iso(d.close_at) }));
      if (!r.success) { $('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
      closeModal(); toast(p && p.status === 'منشور' ? 'اتحفظ ✓' : 'اتحفظ كمسودة ✓ — اضغط «نشر» لما تكون جاهز'); render(); };
  });
  app.querySelectorAll('[data-pollact]').forEach(b => b.onclick = async () => {
    const k = b.dataset.pollact, p = find(b.dataset.id);
    if (k === 'new') return edit(null);
    if (k === 'edit') return edit(p);
    if (k === 'print') return printDoc(pollResultsHTML(p));
    const conf = { pub: ['نشر الاستطلاع', 'هيوصل إشعار لكل الأعضاء ومش هينفع تغيّر الاختيارات بعد أول صوت.', 'نشر'], close: ['إقفال الاستطلاع', 'التصويت هيقف والنتيجة النهائية تظهر للأعضاء.', 'إقفال'], cancel: ['إلغاء الاستطلاع', 'الاستطلاع هيختفي من عند الأعضاء.', 'إلغاء الاستطلاع'] }[k];
    if (!conf || !await uiConfirm({ title: conf[0], msg: conf[1], tone: k === 'cancel' ? 'bad' : 'warn', okText: conf[2] })) return;
    const r = await busy(b, () => call({ pub: 'POLL_PUBLISH', close: 'POLL_CLOSE', cancel: 'POLL_CANCEL' }[k], { id: p.id }));
    if (!r.success) return toast(r.message, true); toast(k === 'pub' ? 'اتنشر ✓ ووصل إشعار للأعضاء' : 'تم ✓'); render();
  });
}
// ───────── تقرير المجلس الشهري (migration 195): لقطة شهرية تلقائية أول كل شهر + طباعة PDF ─────────

// ───────── العدالة في التوزيع (migration 196): آخر استفادة ترفيهية لكل متقدم قبل توزيع الرحلة/المصيف، والأولوية لمن لم يستفد ─────────
// ───────── خدمات المعاش (migration 197): العضو قبل معاشه بـ 6 شهور يعرف موعده والمستندات المطلوبة ومزاياه بعد المعاش،
const retD = s => s ? String(s).slice(0, 10).replace(/-/g, '/') : '—';
const retLeft = d => { d = +d || 0; if (d <= 0) return 'النهارده'; if (d < 45) return `${numAr(d)} يوم`; const m = Math.round(d / 30.4); return `${numAr(m)} ${m <= 10 ? 'شهور' : 'شهر'} تقريباً`; };
function myRetireView() {
  const r = S.myRet || {}, done = r.docs_done || [], retired = r.state === 'معاش';
  const docs = (r.docs || []).map((d, i) => `<li class="${done.includes(i) ? 'ret-ok' : ''}"><i>${done.includes(i) ? '✓' : '○'}</i><span>${esc(d)}${done.includes(i) ? ' <small>اتسلّم</small>' : ''}</span></li>`).join('');
  const ben = (r.benefits || []).map(b => `<li><i>🌿</i><span>${esc(b)}</span></li>`).join('');
  const head = retired ? `<div class="ret-hero"><span>🎖️</span><div><b>شكراً على سنين عطائك</b><small>أنت دلوقتي عضو معاش في النقابة${r.ret_date ? ' منذ ' + retD(r.ret_date) : ''}</small></div></div>`
    : r.ret_date ? `<div class="ret-hero"><span>🗓️</span><div><small>موعد معاشك بإذن الله</small><b>${retD(r.ret_date)}</b><small>${+r.days > 0 ? 'فاضل ' + retLeft(r.days) : ''}</small></div></div>`
    : `<div class="ret-hero"><span>🗓️</span><div><b>تاريخ المعاش غير مسجّل في ملفك</b><small>كلّم شئون الأعضاء لتحديثه</small></div></div>`;
  const early = !retired && r.ret_date && !r.window ? `<div class="alert">هيوصلك إشعار بالتفاصيل قبل معاشك بـ ${numAr(r.months || 6)} شهور. المعلومات دي للاطلاع من دلوقتي.</div>` : '';
  const fw = r.farewell ? `<div class="card ret-fw"><h3>🎉 دعوة لحفل تكريمك</h3><div>يوم <b>${retD(r.farewell.date)}</b>${r.farewell.place ? ' في <b>' + esc(r.farewell.place) + '</b>' : ''}</div></div>` : '';
  return `<div class="card">${head}${early}</div>${fw}
    ${!retired ? `<div class="card"><h3>📄 المستندات المطلوبة</h3><ul class="ret-list">${docs || '<li><span class="muted">لا يوجد</span></li>'}</ul><small class="muted">سلّم المستندات لشئون الأعضاء في اللجنة النقابية قبل موعد المعاش.</small></div>` : ''}
    <div class="card"><h3>🌿 مزاياك بعد المعاش</h3><ul class="ret-list">${ben || '<li><span class="muted">لا يوجد</span></li>'}</ul></div>`;
}

// ── الإدارة ──
// ───────── تصويت المجلس الإلكتروني + محضر تلقائي (migration 198) ─────────
// لأعضاء المجلس الحاليين (boardRoleToday) ولمن له صلاحية الحوكمة. الرئيس/الأمين العام أو governance.manage يدير البنود.
const BV_RES = { 'معتمد': 'ok', 'مرفوض': 'bad', 'مؤجل': 'warn' };
const BV_CH = [['موافق', '✅', 'ok'], ['غير موافق', '❌', 'bad'], ['ممتنع', '⏸️', '']];
const bvDT = s => { if (!s) return '—'; const d = new Date(s); return `${ymd(d)} ${hm12(d)}`; };
const bvD = s => s ? String(s).slice(0, 10).replace(/-/g, '/') : '—';
function bvListView() {
  const r = S.bvHome || {}, L = r.meetings || [];
  return `<div class="card"><h2>🗳️ التصويت الإلكتروني للمجلس</h2>
      <div class="muted">البند يتعتمد لو صوّت أغلبية أعضاء المجلس (النصاب) والموافقون أكثر من المعترضين، ويتسجّل قراراً برقم الجلسة تلقائياً. أقل من النصاب = مؤجل.</div>
      ${r.canManage ? '<div class="row" style="margin-top:10px"><button class="btn" data-bv="newMeeting">+ جلسة جديدة</button></div>' : ''}</div>
    <div class="card fair-list">${L.map(m => `<a class="fair-it bv-m" href="#/boardvote/${m.id}">
        <span class="fair-rk">${numAr(m.meeting_no)}</span>
        <div class="fair-b"><b>${esc(m.title)}</b><small>${bvD(m.meeting_date)} · ${numAr(m.items)} بند${+m.signed ? ` · ✍️ ${numAr(m.signed)} توقيع` : ''}</small></div>
        ${+m.myPending ? `<span class="pill warn">${numAr(m.myPending)} مستني صوتك</span>` : +m.open ? `<span class="pill info">${numAr(m.open)} مفتوح</span>` : ''}</a>`).join('') || '<div class="empty">لا جلسات حديثة</div>'}</div>`;
}
function bvItemHTML(it, r) {
  const m = r.meeting, mg = r.canManage, n = (m.board || []).length, open = it.status === 'مفتوح';
  const tot = (+it.votes_for || 0) + (+it.votes_against || 0) + (+it.votes_abstain || 0);
  const bar = it.status === 'مغلق' ? `<div class="bv-bar">${[['votes_for', 'ok'], ['votes_against', 'bad'], ['votes_abstain', 'mid']].map(([k, c]) => `<i class="${c}" style="width:${tot ? (+it[k] || 0) * 100 / tot : 0}%"></i>`).join('')}</div>
      <small>موافق <b>${numAr(+it.votes_for || 0)}</b> · غير موافق <b>${numAr(+it.votes_against || 0)}</b> · ممتنع <b>${numAr(+it.votes_abstain || 0)}</b> من ${numAr(+it.seats || n)} مقعد${it.decision_no ? ` · قرار رقم <b dir="ltr">${esc(it.decision_no)}</b>` : ''}</small>` : '';
  const voters = (it.voters || []).length ? `<div class="bv-voters">${it.voters.map(v => `<span class="${v.choice ? (BV_CH.find(c => c[0] === v.choice) || [])[2] || '' : ''}">${esc(v.full_name)}${v.choice ? ' · ' + esc(v.choice) : ' ✓'}</span>`).join('')}</div>` : '';
  return `<div class="bv-it ${open ? 'open' : ''}">
    <div class="bv-hd"><b>${numAr(it.seq)}.</b><span>${esc(it.text)}</span>
      <em class="pill ${it.status === 'مغلق' ? BV_RES[it.result] || '' : open ? 'info' : ''}">${it.status === 'مغلق' ? esc(it.result) : esc(it.status)}</em></div>
    <small class="muted">${esc(it.category)}${it.amount != null && +it.amount > 0 ? ' · ' + money(it.amount) : ''}${open ? ` · يقفل ${bvDT(it.closes_at)} · صوّت ${numAr(+it.voted || 0)} من ${numAr(n)}` : ''}</small>
    ${open && r.isVoter ? `<div class="bv-ch">${BV_CH.map(([c, ic, cls]) => `<button class="btn sm ${it.myChoice === c ? 'on ' + cls : 'sec'}" data-bvcast="${it.id}" data-c="${c}">${ic} ${c}</button>`).join('')}</div>
      ${it.myChoice ? '<small class="muted">تقدر تغيّر صوتك لحد ما البند يقفل.</small>' : ''}` : ''}
    ${bar}${voters}
    ${mg && (open || it.status === 'مسودة') ? `<div class="row" style="gap:6px;margin-top:6px;flex-wrap:wrap">
      ${it.status === 'مسودة' ? `<button class="btn sm sec" data-bvedit="${it.id}">✏️ تعديل</button>` : `<button class="btn sm gold" data-bvclose="${it.id}">🔒 إقفال وفرز</button>`}
      <button class="btn sm sec" data-bvcancel="${it.id}">إلغاء البند</button></div>` : ''}</div>`;
}
function bvMeetingView() {
  const r = S.bvMeet || {}, m = r.meeting || {}, items = m.items || [];
  const drafts = items.filter(i => i.status === 'مسودة').length, live = items.filter(i => ['مسودة', 'مفتوح'].includes(i.status)).length;
  const closed = items.filter(i => i.status === 'مغلق').length, signed = (m.board || []).filter(b => b.signed_at).length;
  return `<a href="#/boardvote" class="btn sm sec" style="display:inline-block;margin-bottom:10px;text-decoration:none">→ الجلسات</a>
  <div class="card"><h2>🗳️ ${esc(m.title || '')}</h2>
    <div class="muted">جلسة رقم ${numAr(m.meeting_no)} · ${bvD(m.meeting_date)}${m.meeting_time ? ' · ' + esc(m.meeting_time) : ''}${m.venue ? ' · ' + esc(m.venue) : ''}</div>
    <div class="row" style="gap:6px;margin-top:10px;flex-wrap:wrap">
      ${r.canManage ? '<button class="btn sm" data-bv="addItem">+ إضافة بند</button>' : ''}
      ${r.canManage && drafts ? `<button class="btn sm gold" data-bv="open">🗳️ فتح التصويت (${numAr(drafts)})</button>` : ''}
      ${closed ? '<button class="btn sm sec" data-bv="minutes">🖨️ المحضر</button>' : ''}
      ${r.isVoter && closed && !live && !m.mySigned ? '<button class="btn sm gold" data-bv="sign">✍️ أوقّع على المحضر</button>' : ''}
      ${m.mySigned ? `<span class="pill ok">✍️ وقّعت ${bvDT(m.mySigned)}</span>` : ''}</div></div>
  <div class="card">${items.map(i => bvItemHTML(i, r)).join('') || `<div class="empty">مفيش بنود${r.canManage ? ' — اضغط «إضافة بند»' : ''}</div>`}</div>
  ${closed ? `<div class="card"><h3>✍️ توقيعات المحضر (${numAr(signed)} من ${numAr((m.board || []).length)})</h3>${(m.board || []).map(b => `<div class="kv"><span><b>${esc(b.full_name)}</b> <small class="muted">· ${esc(b.role)}</small></span>${b.signed_at ? `<span class="pill ok" style="white-space:nowrap">✓ ${bvDT(b.signed_at)}</span>` : '<span class="pill" style="white-space:nowrap">لم يوقّع</span>'}</div>`).join('')}</div>` : ''}`;
}
function bvMinutesHTML() {
  const m = (S.bvMeet || {}).meeting || {}, items = (m.items || []).filter(i => i.status === 'مغلق');
  const att = (m.attendance || []).length ? `<div class="ed-box"><b>الحضور:</b> ${m.attendance.filter(a => a.status === 'حاضر').map(a => esc(a.full_name)).join('، ') || '—'}</div>` : '';
  const body = `<div class="ed-box">انعقد مجلس إدارة اللجنة النقابية — الجلسة رقم (${numAr(m.meeting_no)}) ${esc(m.term_title || '')} بتاريخ ${bvD(m.meeting_date)}${m.venue ? ' بـ' + esc(m.venue) : ''}، وتم التصويت على بنود جدول الأعمال إلكترونياً عبر منصة النقابة، وجاءت النتائج كالآتي:</div>${att}
    ${items.map(i => `<div class="ed-box"><div style="display:flex;justify-content:space-between;gap:8px"><b style="color:#46256b">البند (${numAr(i.seq)}) — [${esc(i.category)}]</b><b>${esc(i.result)}${i.decision_no ? ' · قرار رقم ' + esc(i.decision_no) : ''}</b></div>
      <div>${esc(i.text)}${i.amount != null && +i.amount > 0 ? ` — بمبلغ ${money(i.amount)}` : ''}</div>
      <div style="font-size:11.5px;color:#475569;margin-top:4px;border-top:1px dashed #cbd5e1;padding-top:3px">موافق (${numAr(+i.votes_for || 0)}) · غير موافق (${numAr(+i.votes_against || 0)}) · ممتنع (${numAr(+i.votes_abstain || 0)}) من ${numAr(+i.seats || 0)} مقعد · أُقفل ${bvDT(i.closed_at)}
        ${(i.voters || []).length ? '<br>' + i.voters.map(v => `${esc(v.full_name)}: ${esc(v.choice || '')}`).join(' · ') : ''}</div></div>`).join('')}
    <table class="ed-tbl"><thead><tr><th class="c" style="width:30px">م</th><th>عضو المجلس</th><th>الصفة</th><th class="c">التوقيع الإلكتروني</th><th class="c" style="width:90px">التوقيع</th></tr></thead>
      <tbody>${(m.board || []).map((b, k) => `<tr><td class="c">${numAr(k + 1)}</td><td class="nm"><b>${esc(b.full_name)}</b></td><td>${esc(b.role)}</td><td class="c">${b.signed_at ? '✓ ' + bvDT(b.signed_at) : '—'}</td><td></td></tr>`).join('')}</tbody></table>`;
  const sg = (m.board || []).filter(b => b.signed_at).length;
  return erpDoc({ kind: 'محضر اجتماع مجلس الإدارة', code: 'MIN', refLbl: 'رقم الجلسة', refNo: String(m.meeting_no || ''), date: bvD(m.meeting_date), ctrl: [['التصويت', 'إلكتروني']],
    title: 'محضر اجتماع مجلس الإدارة — ' + esc(m.title || ''), body, status: `${numAr(sg)} توقيع إلكتروني`, statusCls: 'ok', style: 'mod' });
}
async function bvLoad(id) {
  if (id) { const r = await call('BVOTE_MEETING', { id }); if (r.success) S.bvMeet = r; return r; }
  const r = await call('BVOTE_HOME'); if (r.success) S.bvHome = r; return r;
}
function bindBoardVote() {
  if (!location.hash.startsWith('#/boardvote')) return;
  const app = $('#app'), mid = (S.bvMeet && S.bvMeet.meeting || {}).id;
  const upd = r => { if (!r.success) return toast(r.message, true), false; S.bvMeet.meeting = r.meeting; S.homeBv = null; S.bvKeep = 1; render(); return true; };
  const itemForm = it => openModal(`<h3>${it ? 'تعديل البند' : 'بند جديد للتصويت'}</h3><form id="bvF">
      <label class="f"><span>نص البند / القرار المقترح</span><textarea class="input" name="text" rows="3" required maxlength="1000">${esc(it ? it.text : '')}</textarea></label>
      <div class="grid2"><label class="f"><span>الفئة</span><select class="input" name="category">${['إداري', 'صرف', 'دعم نشاط', 'منحة', 'إعفاء', 'تكليف', 'موازنة', 'لائحة', 'أخرى'].map(c => `<option ${(it ? it.category : 'إداري') === c ? 'selected' : ''}>${c}</option>`).join('')}</select></label>
        <label class="f"><span>المبلغ إن وُجد</span><input class="input" name="amount" inputmode="decimal" data-num value="${it && it.amount != null ? esc(it.amount) : ''}"></label></div>
      <div id="ferr"></div><div class="acts"><button class="btn" type="submit">حفظ كمسودة</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`, () => {
    $('#bvF').onsubmit = async e => { e.preventDefault(); const d = formData(e.target);
      const r = await busy(e.target.querySelector('[type=submit]'), () => call('BVOTE_SAVE_ITEM', { id: it && it.id, meetingId: mid, text: d.text, category: d.category, amount: toEnDigits(d.amount || '') }));
      if (!r.success) { $('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
      closeModal(); upd(r); };
  });
  const find = id => ((S.bvMeet || {}).meeting.items || []).find(i => i.id === id);
  app.querySelectorAll('[data-bv]').forEach(b => b.onclick = async () => {
    const k = b.dataset.bv;
    if (k === 'newMeeting') return openModal(`<h3>جلسة جديدة</h3><form id="bvMF">
        <label class="f"><span>العنوان</span><input class="input" name="title" required maxlength="160" value="اجتماع مجلس الإدارة"></label>
        <div class="grid2"><label class="f"><span>التاريخ</span><input class="input" type="date" name="meeting_date" required value="${todayEg()}"></label>
          <label class="f"><span>الوقت (اختياري)</span><input class="input" name="meeting_time" placeholder="6 مساءً"></label></div>
        <div class="grid2"><label class="f"><span>المكان (اختياري)</span><input class="input" name="venue" placeholder="مقر اللجنة النقابية"></label>
          <label class="f"><span>النوع</span><select class="input" name="kind"><option>عادي</option><option>طارئ</option></select></label></div>
        <div id="ferr"></div><div class="acts"><button class="btn" type="submit">إنشاء</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`, () => {
      $('#bvMF').onsubmit = async e => { e.preventDefault(); const d = formData(e.target);
        const r = await busy(e.target.querySelector('[type=submit]'), () => call('BVOTE_NEW_MEETING', { ...d, meeting_date: toEnDigits(d.meeting_date) }));
        if (!r.success) { $('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
        closeModal(); S.meetings = null; location.hash = '#/boardvote/' + r.id; };
    });
    if (k === 'addItem') return itemForm(null);
    if (k === 'minutes') return printDoc(bvMinutesHTML());
    if (k === 'open') return openModal(`<h3>🗳️ فتح التصويت</h3><form id="bvOF"><div class="muted" style="margin-bottom:8px">هيوصل إشعار لكل أعضاء المجلس، ومش هينفع تعدّل البنود بعد الفتح.</div>
        <label class="f"><span>مدة التصويت</span><select class="input" name="hours"><option value="24">يوم</option><option value="48" selected>يومين</option><option value="72">3 أيام</option><option value="168">أسبوع</option></select></label>
        <div class="acts"><button class="btn gold" type="submit">فتح التصويت</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`, () => {
      $('#bvOF').onsubmit = async e => { e.preventDefault(); const d = formData(e.target);
        const r = await busy(e.target.querySelector('[type=submit]'), () => call('BVOTE_OPEN', { meetingId: mid, hours: d.hours }));
        closeModal(); if (upd(r)) toast(`اتفتح التصويت على ${numAr(r.opened)} بند ✓ ووصل إشعار للمجلس`); };
    });
    if (k === 'sign') {
      if (!await uiConfirm({ title: 'التوقيع على المحضر', msg: 'بتأكيدك إن نتائج التصويت في المحضر صحيحة. التوقيع نهائي.', tone: 'warn', okText: 'أوقّع' })) return;
      const r = await busy(b, () => call('BVOTE_SIGN', { meetingId: mid })); if (upd(r)) toast('اتسجّل توقيعك ✓');
    }
  });
  app.querySelectorAll('[data-bvcast]').forEach(b => b.onclick = async () => {
    const r = await busy(b, () => call('BVOTE_CAST', { id: b.dataset.bvcast, choice: b.dataset.c })); if (upd(r)) toast('صوتك اتسجّل ✓');
  });
  app.querySelectorAll('[data-bvedit]').forEach(b => b.onclick = () => itemForm(find(b.dataset.bvedit)));
  app.querySelectorAll('[data-bvclose]').forEach(b => b.onclick = async () => {
    if (!await uiConfirm({ title: 'إقفال البند وفرز الأصوات', msg: 'لو معتمد هيتسجّل قراراً برقم الجلسة تلقائياً، والنتيجة توصل للمجلس.', tone: 'warn', okText: 'إقفال' })) return;
    const r = await busy(b, () => call('BVOTE_CLOSE', { id: b.dataset.bvclose })); if (upd(r)) { S.decisions = null; toast('اتقفل ✓'); }
  });
  app.querySelectorAll('[data-bvcancel]').forEach(b => b.onclick = async () => {
    if (!await uiConfirm({ title: 'إلغاء البند', msg: 'البند هيتشال من جدول الأعمال والتصويت.', tone: 'bad', okText: 'إلغاء البند' })) return;
    upd(await busy(b, () => call('BVOTE_CANCEL', { id: b.dataset.bvcancel })));
  });
}
// نصوص الإشعارات من الخادم: الأرقام تُعرض بالأرقام العربية (والنقطة العشرية ٫) — عدا الروابط
const arD = t => String(t ?? '').split(/(https?:\/\/\S+)/).map((x, i) => i % 2 ? x : x.replace(/[0-9]/g, d => '٠١٢٣٤٥٦٧٨٩'[d]).replace(/([٠-٩])\.(?=[٠-٩])/g, '$1٫')).join('');
// ───────── الإشعارات (v2.10.30): شاشة العضو/الإدارة + إرسال وتعديل وإخفاء الإشعارات (migration 199) ─────────
// مجموعة كل نوع: لون الأيقونة والفلتر. الأنواع الجديدة من شاشة الإرسال: إعلان/تنبيه/تذكير/تهنئة/عاجل/منحة/رحلة
const NTF_GRP = { trips: ['رحلات', '#0f766e', '#e6f6f3'], dev: ['أجهزة', '#1d4ed8', '#e8efff'], ann: ['إعلانات', '#b45309', '#fff4e0'], req: ['طلباتي', '#6d28d9', '#f1eafd'], urg: ['عاجل', '#b91c1c', '#fdecec'], joy: ['تهاني', '#be185d', '#fde8f1'] };
const ntfGrp = k => ({ 'رحلة': 'trips', 'activities': 'trips', 'مصيف': 'trips', 'عمرة': 'trips', 'جهاز': 'dev', 'devices': 'dev', 'إعلان': 'ann', 'تنبيه': 'ann', 'تذكير': 'ann', 'عاجل': 'urg', 'تهنئة': 'joy' }[k] || 'req');
const NTF_KINDS = [['إعلان', '📣'], ['تنبيه', '⚠️'], ['تذكير', '⏰'], ['عاجل', '🚨'], ['تهنئة', '💐'], ['منحة', '🎁'], ['رحلة', '🚌']];
const ntfIcon = k => NTF_ICON[k] || (NTF_KINDS.find(x => x[0] === k) || [])[1] || '🔔';
function ntfAgo(d) {
  const t = new Date(d), m = Math.round((Date.now() - t) / 60000);
  if (m < 1) return 'دلوقتي'; if (m < 60) return `من ${numAr(m)} دقيقة`; if (m < 1440) return `من ${numAr(Math.round(m / 60))} ساعة`;
  return `${ymd(t)} · ${hm12(t)}`;
}
function ntfDay(d) {
  const t = new Date(d), a = new Date(); a.setHours(0, 0, 0, 0);
  const diff = Math.floor((a - new Date(t.getFullYear(), t.getMonth(), t.getDate())) / 86400000);
  return diff <= 0 ? 'اليوم' : diff === 1 ? 'أمس' : diff < 7 ? 'هذا الأسبوع' : diff < 31 ? 'هذا الشهر' : 'أقدم';
}
const ntfItem = n => { const gk = ntfGrp(n.kind), g = NTF_GRP[gk];
  return `<a class="nt-it${n.unread ? ' new' : ''}" href="${esc(n.link || '#/home')}">
    <i class="nt-ic g-${gk}">${ntfIcon(n.kind)}</i>
    <span class="nt-tx"><b>${esc(arD(n.title))}</b>${n.body ? `<span class="nt-bd">${esc(arD(n.body))}</span>` : ''}
      <span class="nt-mt"><em class="g-${gk}">${g[0]}</em><span>${ntfAgo(n.at)}</span></span></span>
    ${n.unread ? '<s class="nt-dot" aria-label="جديد"></s>' : '<span class="nt-go" aria-hidden="true">‹</span>'}</a>`; };

function notificationsView() {
  const r = S.ntf || {}, items = r.items || [], f = S.ntfF || 'all';
  const tasks = isStaff() || isOfficer() ? (r.tasks || []) : [];   // مهام الإدارة لا تظهر في تطبيق العضو
  const unread = items.filter(n => n.unread).length;
  const cnt = g => items.filter(n => ntfGrp(n.kind) === g || (g === 'ann' && ntfGrp(n.kind) === 'urg')).length;
  const chips = [['all', 'الكل', items.length], ['new', 'جديد', unread], ['req', 'طلباتي', cnt('req')], ['trips', 'رحلات', cnt('trips')], ['dev', 'أجهزة', cnt('dev')], ['ann', 'إعلانات', cnt('ann')]].filter(c => c[0] === 'all' || c[2]);
  const shown = items.filter(n => f === 'all' || (f === 'new' ? n.unread : f === 'ann' ? ['ann', 'urg', 'joy'].includes(ntfGrp(n.kind)) : ntfGrp(n.kind) === f));
  const groups = []; shown.forEach(n => { const d = ntfDay(n.at), g = groups.find(x => x[0] === d); g ? g[1].push(n) : groups.push([d, [n]]); });
  const admin = can('news.manage') && isStaff();
  return `<div class="nt-hero"><div><b>${unread ? `عندك ${numAr(unread)} ${unread === 1 ? 'إشعار جديد' : 'إشعارات جديدة'}` : 'كل إشعاراتك مقروءة ✓'}</b><small>آخر ${numAr(items.length)} إشعار خلال ${numAr(60)} يوم</small></div>
      ${admin ? '<a class="btn sm gold" href="#/ntfadmin">📣 إرسال إشعار</a>' : ''}</div>
    ${pushCard(false)}
    ${tasks.length ? `<div class="card nt-tasks"><h2>📌 مهام مستنياك</h2><div class="nt-tg">${tasks.map(t => `<a class="nt-tk ${t.level || ''}" href="${esc(t.link)}"><b>${numAr(t.count)}</b><span>${esc(t.title)}</span></a>`).join('')}</div></div>` : ''}
    ${items.length ? `<div class="nt-chips">${chips.map(c => `<button type="button" data-ntff="${c[0]}" class="${f === c[0] ? 'on' : ''}">${c[1]}${c[2] ? `<small>${numAr(c[2])}</small>` : ''}</button>`).join('')}</div>` : ''}
    ${groups.map(g => `<section class="nt-day"><h3>${g[0]}</h3><div class="nt-list">${g[1].map(ntfItem).join('')}</div></section>`).join('')
      || `<div class="card nt-empty"><i>🔔</i><b>${items.length ? 'مفيش إشعارات هنا' : 'لا إشعارات لسه'}</b><small>${items.length ? 'جرّب «الكل»' : 'أي جديد في طلباتك ورحلاتك وإعلانات النقابة هيظهر هنا'}</small></div>`}`;
}

// ── شاشة الإدارة: إرسال إشعار + المُرسَل (تعديل/إخفاء/نسبة القراءة) ──

function bindNtf() {
  const app = $('#app'), h = location.hash;
  if (h.startsWith('#/notifications')) app.querySelectorAll('[data-ntff]').forEach(b => b.onclick = () => { S.ntfF = b.dataset.ntff; S.ntfNoFetch = 1; softRender(); });
  if (!h.startsWith('#/ntfadmin')) return;
  const f = app.querySelector('#ntfF'); if (!f) return;
  const re = () => { S.ntfKeep = 1; render(); };
  const keep = () => { S.ntfDraft = { title: f.title.value, body: f.body.value, link: f.link.value }; };
  if (S.ntfDraft && !S.ntfEdit) { f.title.value = S.ntfDraft.title; f.body.value = S.ntfDraft.body; f.link.value = S.ntfDraft.link; }
  const prev = () => { $('#ntPT').textContent = f.title.value.trim() || 'عنوان الإشعار'; $('#ntPB').textContent = f.body.value.trim() || 'نص الإشعار هيظهر هنا';
    $('#ntT').textContent = f.title.value.length + '/120'; $('#ntB').textContent = f.body.value.length + '/500'; };
  f.title.oninput = f.body.oninput = prev; prev();
  f.querySelectorAll('[name=kind]').forEach(r => r.onchange = () => { f.querySelectorAll('.nt-kinds label').forEach(l => l.classList.toggle('on', l.contains(r) && r.checked)); if (!S.ntfEdit) S.ntfKind = r.value; else S.ntfEdit.kind = r.value; });
  f.querySelectorAll('[data-ntaud]').forEach(b => b.onclick = () => { keep(); S.ntfAud = b.dataset.ntaud; re(); });
  if (S.ntfAud === 'segment' && !S.ntfSegs && !S.ntfSegsL) { S.ntfSegsL = 1; call('NTF_ADM_SEGMENTS').then(r => { S.ntfSegsL = 0; if (!r.success) return toast(r.message, true); S.ntfSegs = r.items; keep(); re(); }); }
  f.querySelectorAll('[data-ntseg]').forEach(b => b.onclick = () => { keep(); S.ntfSeg = b.dataset.ntseg; re(); });
  f.querySelectorAll('[data-ntrm]').forEach(b => b.onclick = () => { keep(); S.ntfSel = (S.ntfSel || []).filter(p => p.id !== b.dataset.ntrm); re(); });
  const q = f.querySelector('#ntQ');
  if (q) { let tm; q.oninput = () => { clearTimeout(tm); const v = toEnDigits(q.value.trim()); const box = f.querySelector('#ntRes'); if (v.length < 2) return box.innerHTML = '';
    tm = setTimeout(async () => { const r = await call('SEARCH_PERSONS', { q: v, limit: 8 }); if (!r.success) return;
      const have = new Set((S.ntfSel || []).map(p => p.id));
      box.innerHTML = (r.items || []).slice(0, 8).map(p => `<button type="button" data-ntadd="${p.id}" data-nm="${esc(p.full_name)}" ${have.has(p.id) ? 'disabled' : ''}><b>${esc(p.full_name)}</b><small class="mono">${esc(p.job_id || '')}</small></button>`).join('') || '<div class="muted">لا نتائج</div>';
      box.querySelectorAll('[data-ntadd]').forEach(b => b.onclick = () => { keep(); S.ntfSel = [...(S.ntfSel || []), { id: b.dataset.ntadd, name: b.dataset.nm }]; re(); setTimeout(() => { const nq = $('#ntQ'); if (nq) nq.focus(); }, 30); }); }, 280); }; }
  const on = (a, fn) => app.querySelectorAll(`[data-act=${a}]`).forEach(b => b.onclick = () => fn(b));
  on('ntfCancel', () => { S.ntfEdit = null; S.ntfDraft = null; re(); });
  app.querySelectorAll('[data-ntedit]').forEach(b => b.onclick = () => { S.ntfEdit = { ...(S.ntfAdm.items.find(x => x.id === b.dataset.ntedit) || {}) }; S.ntfDraft = null; re(); window.scrollTo({ top: 0, behavior: 'smooth' }); });
  app.querySelectorAll('[data-nthide]').forEach(b => b.onclick = async () => {
    const show = !!b.dataset.show;
    if (!show && !(await uiConfirm({ title: 'إخفاء الإشعار', msg: 'هيختفي من شاشة الإشعارات عند كل المستلمين. تقدر ترجّعه في أي وقت.', okText: 'إخفاء' }))) return;
    const r = await busy(b, () => call('NTF_ADM_HIDE', { id: b.dataset.nthide, show })); if (!r.success) return toast(r.message, true);
    S.ntfAdm.items = S.ntfAdm.items.map(x => x.id === r.item.id ? r.item : x); toast(show ? 'رجع الإشعار للأعضاء ✓' : 'اتخفى الإشعار ✓'); re(); });
  f.onsubmit = async ev => { ev.preventDefault();
    const e = S.ntfEdit, data = { id: e ? e.id : undefined, kind: f.querySelector('[name=kind]:checked').value, title: f.title.value.trim(), body: f.body.value.trim(), link: f.link.value, audience: e ? e.audience : (S.ntfAud || 'all'), persons: (S.ntfSel || []).map(p => p.id), segment: S.ntfSeg };
    const err = m => (f.querySelector('#ferr').innerHTML = `<div class="alert bad">${esc(m)}</div>`);
    if (!data.title) return err('اكتب عنوان الإشعار.');
    if (!e && data.audience === 'persons' && !data.persons.length) return err('اختار عضو واحد على الأقل.');
    const sg = (S.ntfSegs || []).find(g => g.key === data.segment);
    if (!e && data.audience === 'segment' && !sg) return err('اختار الشريحة اللي هيوصلها الإشعار.');
    if (!e && !(await uiConfirm({ title: 'إرسال الإشعار', msg: data.audience === 'all' ? `هيوصل لكل الأعضاء (${S.ntfAdm.members}) في المنصة، وكإشعار فوري للي مفعّلين الإشعارات على موبايلاتهم.` : data.audience === 'segment' ? `هيوصل لـ ${sg.count} عضو (${sg.label}) فقط.` : `هيوصل لـ ${data.persons.length} عضو.`, okText: 'إرسال' }))) return;
    const r = await busy(f.querySelector('[type=submit]'), () => call('NTF_ADM_SAVE', { ntf: data })); if (!r.success) return err(r.message);
    S.ntfAdm.items = e ? S.ntfAdm.items.map(x => x.id === r.item.id ? r.item : x) : [r.item, ...S.ntfAdm.items];
    toast(e ? 'اتحفظ التعديل ✓' : 'اتبعت الإشعار ✓'); S.ntfEdit = null; S.ntfDraft = null; S.ntfSel = []; S.ntfAud = 'all'; S.ntfSeg = ''; S.ntfSegs = null; re(); };
}
// ───────── وحدة «مجلس الإدارة» لعضو المجلس في تطبيق العضو (BOARD_ME، migration 238) ─────────
// تظهر تلقائياً لصاحب مقعد قائم اليوم (profile.boardRoleToday) بلا أي صلاحية إدارية — قراءة فقط،
// عدا تحديث حالة تنفيذ القرارات المكلّف بها العضو نفسه (BOARD_DEC_EXEC).
const isBoardToday = () => !!(S.me && S.me.profile && S.me.profile.boardRoleToday);
const MB_TABS = [['', '🪪', 'مقعدي'], ['board', '👥', 'المجلس'], ['meetings', '🗓️', 'الاجتماعات'], ['decisions', '⚖️', 'القرارات'], ['money', '💰', 'مستحقاتي'], ['elections', '🗳️', 'الانتخابات']];
const MB_ATT = { 'حاضر': ['ok', '✓ حاضر'], 'غائب': ['bad', '✗ غائب'], 'غائب بعذر': ['warn', '⏸ بعذر'] };
const MB_EX = { 'منفّذ': 'ok', 'قيد التنفيذ': 'warn', 'لم يبدأ': 'bad', 'لا يتطلب تنفيذ': '' };
const MB_ROLE_IC = { 'رئيس المجلس': '⭐', 'الأمين العام': '📜', 'أمين الصندوق': '💰' };
// كالـ kv لكن القيمة HTML جاهز (مُهرَّب مسبقاً)
const mbKv = (k, v) => `<div class="kv"><span>${esc(k)}</span><span>${v || '<span class="muted">—</span>'}</span></div>`;
const mbD = s => s ? dt(String(s).slice(0, 10)) : '—';
const mbToday = () => todayEg();
function mbStats(r) {
  const mine = (r.meetings || []).filter(m => m.status === 'منعقد' && m.mine);
  const pr = mine.filter(m => m.mine === 'حاضر').length;
  return { held: mine.length, pr, ex: mine.filter(m => m.mine === 'غائب بعذر').length, ab: mine.filter(m => m.mine === 'غائب').length,
    rate: mine.length ? Math.round(100 * pr / mine.length) : 0 };
}
const mbNext = r => (r.meetings || []).filter(m => m.status === 'مجدول' && String(m.date) >= mbToday()).sort((a, b) => String(a.date).localeCompare(String(b.date)))[0];
const mbLate = r => (r.meetings || []).filter(m => m.status === 'مجدول' && String(m.date) < mbToday());


function myBoardView(tab) {
  const data = S.myBoard || {};
  const r = can('users.manage') ? data : { ...data, meetings: (data.meetings || []).filter(m => m.status !== 'بانتظار التأكيد') };
  const seat = r.seat || {}, t = r.term || {}, st = mbStats(r), nx = mbNext(r);
  const mineDec = (r.decisions || []).filter(d => d.mine && !['منفّذ', 'لا يتطلب تنفيذ'].includes(d.exec_status));
  const pending = +((S.homeBv || {}).pending || 0);
  const hero = `<div class="card mb-hero"><div class="mb-hd"><span class="mb-ic">${MB_ROLE_IC[seat.role] || '🏛️'}</span>
      <div><b>${esc(seat.role || '')}</b><small>${esc(t.title || '')}</small></div></div>
    <div class="mb-kpis">
      <a href="#/myboard/meetings"><b>${numAr(st.rate)}%</b><small>نسبة حضوري</small></a>
      <a href="#/myboard/decisions"><b>${numAr(mineDec.length)}</b><small>قرارات مكلّف بها</small></a>
      <a href="#/boardvote"><b>${numAr(pending)}</b><small>بنود تنتظر صوتي</small></a>
      <a href="#/myboard/elections"><b>${numAr(+t.days_left || 0)}</b><small>يوماً على نهاية الدورة</small></a>
    </div></div>`;
  const tabs = `<nav class="mb-tabs" aria-label="أقسام مجلس الإدارة">${MB_TABS.map(([k, i, l]) => `<a href="#/myboard${k ? '/' + k : ''}" class="${(tab || '') === k ? 'on' : ''}"><i>${i}</i>${l}</a>`).join('')}</nav>`;
  const body = { '': mbSeat, board: mbBoard, meetings: mbMeetings, decisions: mbDecisions, money: mbMoney, elections: mbElections }[tab || ''] || mbSeat;
  return '<section class="member-board">' + hero + tabs + body(r, st, nx) + '</section>';
}

function mbSeat(r, st, nx) {
  const seat = r.seat || {}, t = r.term || {}, c = seat.cand || {}, late = mbLate(r);
  return `${late.length ? `<div class="alert warn">🗓️ ${late.map(m => `الاجتماع رقم ${numAr(m.no)} (${mbD(m.date)})`).join('، ')} فات موعده وما زال «مجدول» — تابع مع الأمين العام تسجيل انعقاده.</div>` : ''}
    ${nx ? `<div class="card mb-next"><h2>🗓️ الاجتماع القادم</h2>
      ${mbKv('الموعد', `${mbD(nx.date)}${nx.time ? ' · ' + esc(nx.time) : ''}`)}${mbKv('المكان', esc(nx.venue || 'لم يُحدد بعد'))}${mbKv('العنوان', esc(nx.title || ''))}
      ${Array.isArray(nx.agenda) && nx.agenda.length ? `<div class="mb-agenda"><b>جدول الأعمال</b><ol>${nx.agenda.map(a => `<li>${esc(typeof a === 'string' ? a : a.text || a.title || '')}</li>`).join('')}</ol></div>` : ''}</div>` : ''}
    <div class="card"><h2>🪪 مقعدي</h2>
      ${mbKv('المنصب', esc(seat.role || ''))}${mbKv('عضو منذ', mbD(seat.from_date))}${mbKv('طريقة الدخول', esc(seat.join_method || ''))}
      ${c.votes != null ? kv('أصواتي في الانتخابات', `${numAr(c.votes)} صوت · الترتيب ${numAr(c.rank)} على مقعد ${esc(c.position || '')}`) : ''}
      ${mbKv('الدورة', `${esc(t.title || '')}<br><small class="muted">من ${mbD(t.start_date)} إلى ${mbD(t.end_date)}</small>`)}</div>
    <div class="card"><h2>📊 حضوري</h2><div class="mb-att">
      <span class="ok"><b>${numAr(st.pr)}</b>حاضر</span><span class="warn"><b>${numAr(st.ex)}</b>بعذر</span><span class="bad"><b>${numAr(st.ab)}</b>غائب</span><span><b>${numAr(st.held)}</b>اجتماعاً</span></div>
      <div class="mb-bar" role="img" aria-label="نسبة الحضور ${st.rate}%"><i style="width:${st.rate}%"></i></div></div>
    <div class="card"><h2>🔗 أدوات المجلس</h2><div class="mb-links">
      <a href="#/boardvote">🗳️ التصويت الإلكتروني</a><a href="#/boardreport">📊 التقرير الشهري للمجلس</a><button type="button" class="btn sm sec" data-act="mbPrint">🖨️ طباعة سجل حضوري ومستحقاتي</button></div></div>`;
}

function mbBoard(r) {
  const b = r.board || [], t = r.term || {}, vac = Math.max(0, (+t.target_seats || 0) - b.length);
  return `<div class="card"><h2>👥 تشكيل المجلس الحالي <span class="pill">${numAr(b.length)} من ${numAr(+t.target_seats || b.length)}</span></h2>
    ${b.map(m => `<div class="fam${m.me ? ' mb-me' : ''}"><div class="av">${MB_ROLE_IC[m.role] || '👤'}</div>
      <div class="nm"><b>${esc(m.full_name)}${m.me ? ' <span class="pill ok">أنا</span>' : ''}</b><span class="muted">${esc(m.role)} · منذ ${mbD(m.from_date)} · ${esc(m.join_method || '')}</span></div></div>`).join('')}
    ${vac ? `<div class="alert warn" style="margin-top:10px">🪑 ${numAr(vac)} مقعد شاغر — يُشغل بقرار تصعيد للاحتياطي التالي حسب نتيجة الانتخابات.</div>` : ''}</div>`;
}

function mbMeetings(r, st) {
  const L = r.meetings || [];
  return `<div class="card"><h2>🗓️ الاجتماعات المنعقدة <span class="pill">${numAr(L.filter(m => m.status === 'منعقد').length)}</span></h2>
    <div class="muted" style="margin-bottom:6px">حضرت ${numAr(st.pr)} من ${numAr(st.held)} اجتماعاً منذ عضويتي (${numAr(st.rate)}%).</div>
    ${L.map(m => { const a = MB_ATT[m.mine];
      return `<div class="fair-it mb-mt"><span class="fair-rk">${numAr(m.no)}</span>
        <div class="fair-b"><b>${esc(m.title || 'اجتماع')}</b><small>${mbD(m.date)}${m.time ? ' · ' + esc(m.time) : ''} · ${esc(m.kind || '')}${m.status === 'منعقد' ? ` · حضر ${numAr(m.present)} من ${numAr(m.seats)}` : ''}${+m.decisions ? ` · ${numAr(m.decisions)} قرار` : ''}${m.allowance ? ` · بدل ${mbPounds(m.allowance)}` : ''}</small></div>
        ${m.status !== 'منعقد' ? `<span class="pill ${String(m.date) < mbToday() ? 'bad' : 'info'}">${esc(m.status)}</span>` : a ? `<span class="pill ${a[0]}">${a[1]}</span>` : '<span class="pill">قبل عضويتي</span>'}</div>`; }).join('') || '<div class="empty">لا اجتماعات</div>'}</div>`;
}

function mbDecisions(r) {
  const L = r.decisions || [], f = S.mbDecF || 'all';
  const rows = L.filter(d => f === 'all' || (f === 'mine' && d.mine) || (f === 'open' && !['منفّذ', 'لا يتطلب تنفيذ'].includes(d.exec_status)));
  return `<div class="card"><h2>⚖️ قرارات الدورة <span class="pill">${numAr(L.filter(m => m.status === 'منعقد').length)}</span></h2>
    <div class="chips" style="margin-bottom:8px">${[['all', 'الكل'], ['mine', 'المكلّف بها'], ['open', 'لم تُنفّذ بعد']].map(([k, l]) => `<button type="button" class="btn sm ${f === k ? '' : 'sec'}" data-mbdecf="${k}">${l}</button>`).join('')}</div>
    <input class="input" id="mbDecQ" placeholder="🔎 ابحث في نص القرار أو رقمه…" style="margin-bottom:8px">
    <div id="mbDecL">${rows.map(d => `<div class="mb-dec${d.mine ? ' mine' : ''}" data-q="${esc((d.no + ' ' + d.text + ' ' + (d.category || '')).toLowerCase())}">
      <div class="mb-dec-hd"><b>قرار ${esc(d.no)}</b><small class="muted">${mbD(d.date)} · ${esc(d.category || '')}${d.amount != null && +d.amount > 0 ? ' · ' + moneyM(d.amount) : ''}</small>
        <span class="pill ${MB_EX[d.exec_status] || ''}">${esc(d.exec_status || '')}</span></div>
      <div>${esc(d.text)}</div>
      <small class="muted">موافق ${numAr(+d.for || 0)} · غير موافق ${numAr(+d.against || 0)} · ممتنع ${numAr(+d.abstain || 0)}${d.assignee ? ' · التنفيذ: ' + esc(d.assignee) : ''}${d.due_date ? ' · الموعد ' + mbD(d.due_date) : ''}</small>
      ${d.mine ? `<div class="row" style="margin-top:6px;gap:6px"><button type="button" class="btn sm gold" data-mbexec="${d.id}">✏️ تحديث التنفيذ</button>${d.follow_up ? `<small class="muted">${esc(d.follow_up)}</small>` : ''}</div>` : ''}
    </div>`).join('') || '<div class="empty">لا قرارات</div>'}</div></div>`;
}

const mbPounds = amount => numAr(Math.round(Number(amount)));
const mbDueTypes = [['attendance', 'بدل حضور الجلسات'], ['transport', 'بدل الانتقال'], ['hospitality', 'الضيافة']];
function mbSessionLabel(n) {
  if (!n) return 'لا جلسات ببدل';
  if (+n === 1) return 'جلسة واحدة ببدل';
  if (+n === 2) return 'جلستان ببدل';
  return `${numAr(n)} ${n <= 10 ? 'جلسات' : 'جلسة'} ببدل`;
}
function mbDueButton(row, [key, label]) {
  const yearly = row.year != null;
  const amount = mbPounds(row[key]);
  return `<button type="button" class="mb-due" data-due="${key}" data-year="${yearly ? Number(row.year) : ''}"
    aria-haspopup="dialog" aria-label="تفاصيل ${label}، ${yearly ? numAr(row.year) : 'كل السنوات'}، ${amount} جنيه">
    <span>${label}</span><b>${amount}${yearly ? '' : ' جنيه'}</b><i aria-hidden="true">‹</i></button>`;
}

function mbDueDetails(key, year) {
  const [, label] = mbDueTypes.find(([k]) => k === key);
  const [summary, ...years] = S.myBoard.duesByYear;
  const rows = year ? years.filter(x => String(x.year) === year) : years;
  const total = year ? rows[0][key] : summary[key];
  const items = rows.flatMap(x => (x.details || []).filter(d => d.type === key));
  const missing = rows.some(x => +x[key] && !Array.isArray(x.details));
  const empty = missing ? 'تعذّر تحميل التفاصيل. حاول مرة أخرى.' : 'لا توجد مبالغ مسجّلة لهذا البدل في الفترة المحددة.';
  openModal(`<h3>${label}</h3><div class="mb-due-sheet">
    <div class="mb-dues-total"><span>${year ? 'سنة ' + numAr(year) : 'كل السنوات'}</span><strong>${mbPounds(total)} جنيه</strong></div>
    ${!missing && items.length ? items.map(d => `<div class="mb-due-item">
      <div><b>${esc(d.description || label)}</b><small>${mbD(d.date)}${d.basis && d.basis !== d.description ? ' · ' + esc(d.basis) : ''}</small></div>
      <strong>${mbPounds(d.amount)} جنيه</strong></div>`).join('') : `<div class="empty">${empty}</div>`}
    <button type="button" class="btn sec" data-close>إغلاق</button></div>`);
}

function mbMoney(r) {
  const [summary, ...years] = r.duesByYear || [];
  if (!summary) return '<div class="card empty">تعذّر تحميل المستحقات</div>';
  return `<div class="card"><h2>إجمالي مستحقاتي</h2>
    <div class="mb-dues-total"><strong>${mbPounds(summary.total)} جنيه</strong><span>${mbSessionLabel(summary.sessions)}</span></div>
    ${mbDueTypes.map(type => mbDueButton(summary, type)).join('')}
    </div>
    ${years.length ? `<div class="card"><h2>المستحقات حسب السنة</h2>
      ${years.map(x => `<section class="mb-dues-year">
        <header><bdi>${numAr(x.year)}</bdi><span>${mbSessionLabel(x.sessions)}</span><b>${mbPounds(x.total)} جنيه</b></header>
        <div>${mbDueTypes.map(type => mbDueButton(x, type)).join('')}</div>
      </section>`).join('')}</div>` : '<div class="card empty">لا مستحقات مسجّلة</div>'}`;
}

function mbDuesPrint(r) {
  const [summary, ...years] = r.duesByYear || [];
  if (!summary) return '<p>تعذّر تحميل المستحقات</p>';
  const row = x => `<tr><td>${x.year == null ? 'الإجمالي' : numAr(x.year)}</td><td>${numAr(x.sessions)}</td>
    ${mbDueTypes.map(([key]) => `<td>${mbPounds(x[key])}</td>`).join('')}<td>${mbPounds(x.total)}</td></tr>`;
  return `<h3>المستحقات حسب السنة</h3><table class="pm"><thead><tr><th>السنة</th><th>جلسات ببدل</th>
    ${mbDueTypes.map(([, label]) => `<th>${label}</th>`).join('')}<th>الإجمالي</th></tr></thead>
    <tbody>${years.map(row).join('')}</tbody><tfoot>${row(summary)}</tfoot></table>`;
}

function mbElections(r) {
  const t = r.term || {}, C = r.candidates || [];
  const res = { 'فائز أصلي': 'ok', 'احتياطي': 'warn', 'لم يفز': '', 'منسحب': 'bad' };
  return `<div class="card"><h2>🗳️ ${esc(t.title || 'الدورة')}</h2>
      ${mbKv('تاريخ الانتخاب', mbD(t.election_date))}${mbKv('مدة الدورة', `${mbD(t.start_date)} ← ${mbD(t.end_date)}`)}${mbKv('المقاعد', numAr(+t.target_seats || 0))}
      ${mbKv('المتبقي', `${numAr(+t.days_left || 0)} يوماً`)}</div>
    <div class="card"><h2>📋 نتيجة الانتخابات</h2>${C.map((c, i) => `<div class="fair-it${c.me ? ' mb-me' : ''}"><span class="fair-rk">${c.position === 'رئيس' ? '⭐' : numAr(c.rank ?? i + 1)}</span>
      <div class="fair-b"><b>${esc(c.full_name)}${c.me ? ' <span class="pill ok">أنا</span>' : ''}</b><small>على مقعد ${esc(c.position)}${c.votes != null ? ' · ' + numAr(c.votes) + ' صوت' : ''}</small></div>
      <span class="pill ${res[c.result] || ''}">${esc(c.result || '')}</span></div>`).join('') || '<div class="empty">لا نتائج مسجّلة</div>'}</div>`;
}

function mbPrintHTML() {
  const r = S.myBoard || {}, p = (S.me.profile || {}).person || {}, st = mbStats(r);
  const mt = (r.meetings || []).filter(m => m.status === 'منعقد' && m.mine).slice().reverse();
  return `<h2 style="text-align:center">سجل عضو مجلس الإدارة</h2>
    <p><b>${esc(p.full_name || '')}</b> — ${esc((r.seat || {}).role || '')} · ${esc((r.term || {}).title || '')}</p>
    <p>حضر ${numAr(st.pr)} · بعذر ${numAr(st.ex)} · غائب ${numAr(st.ab)} من ${numAr(st.held)} اجتماعاً (${numAr(st.rate)}%)</p>
    <table class="pm"><thead><tr><th>رقم</th><th>التاريخ</th><th>الاجتماع</th><th>الحضور</th><th>البدل</th></tr></thead><tbody>
      ${mt.map(m => `<tr><td>${numAr(m.no)}</td><td>${mbD(m.date)}</td><td>${esc(m.title || '')}</td><td>${esc(m.mine)}</td><td>${m.allowance ? mbPounds(m.allowance) : '—'}</td></tr>`).join('')}</tbody></table>
    ${mbDuesPrint(r)}`;
}

function bindMyBoard() {
  if (!location.hash.startsWith('#/myboard')) return;
  const app = $('#app');
  app.querySelectorAll('[data-due]').forEach(b => b.onclick = () => mbDueDetails(b.dataset.due, b.dataset.year));
  app.querySelectorAll('[data-mbdecf]').forEach(b => b.onclick = () => { S.mbDecF = b.dataset.mbdecf; render(); });
  const q = $('#mbDecQ');
  if (q) q.oninput = () => { const v = q.value.trim().toLowerCase(); app.querySelectorAll('#mbDecL .mb-dec').forEach(x => { x.hidden = !!v && !x.dataset.q.includes(v); }); };
  const pb = app.querySelector('[data-act=mbPrint]'); if (pb) pb.onclick = () => printDoc(mbPrintHTML());
  app.querySelectorAll('[data-mbexec]').forEach(b => b.onclick = () => {
    const d = ((S.myBoard || {}).decisions || []).find(x => x.id === b.dataset.mbexec); if (!d) return;
    openModal(`<h3>تحديث تنفيذ القرار ${esc(d.no)}</h3><form id="mbExF">
      <label class="muted">حالة التنفيذ</label><select class="input" name="exec_status">${['لم يبدأ', 'قيد التنفيذ', 'منفّذ'].map(s => `<option ${d.exec_status === s ? 'selected' : ''}>${s}</option>`).join('')}</select>
      <label class="muted">ملاحظة المتابعة</label><textarea class="input" name="follow_up" rows="3">${esc(d.follow_up || '')}</textarea>
      <div id="mbExErr"></div><div class="acts"><button class="btn">حفظ</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`, () => {
      $('#mbExF').onsubmit = async e => {
        e.preventDefault(); const f = formData(e.target);
        const r = await busy(e.target.querySelector('.btn'), () => call('BOARD_DEC_EXEC', { id: d.id, exec_status: f.exec_status, follow_up: f.follow_up }));
        if (!r.success) { $('#mbExErr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
        closeModal(); toast('تم تحديث حالة التنفيذ ✓'); S.myBoard = null; render();
      };
    });
  });
}
// ───────── «مجلسك» (#/council): يتعرّف العضو على مجلس الإدارة ويتواصل معه داخل التطبيق ─────────
// بطاقة لكل عضو مجلس (المنصب، سنوات الخدمة، نبذة، الملفات التي يتولاها، مواعيد التواجد، سرعة الرد، التقييم)
// + رسائل خاصة بالرد والتقييم.
// بقرار النقابة (248): تظهر بيانات التواصل الرسمية (الموبايل/الواتساب/البريد) + مكان العمل (251) + الصورة المعتمدة أو الافتراضية حسب النوع (252) بضغطة للاتصال. صندوق الرسائل وملفه في #/council/inbox.
const CN_TOPIC_IC = { 'الرحلات والأنشطة': '🚌', 'المنح والرعاية الاجتماعية': '🎁', 'الرعاية الطبية': '🩺', 'المصايف': '🏖️', 'حجز الأجهزة': '📱', 'العمرة والحج': '🕋', 'الكتب': '📚', 'الترقيات وشئون العاملين': '📈', 'الاشتراكات والمالية': '💰', 'الشكاوى والمقترحات': '💬', 'أخرى': '✳️' };
const cnYears = d => { if (!d) return ''; const y = Math.floor((Date.now() - new Date(d)) / 3.156e10); return y >= 1 ? `${numAr(y)} ${y === 1 ? 'سنة' : y === 2 ? 'سنتين' : y <= 10 ? 'سنوات' : 'سنة'} في المجلس` : 'عضو جديد بالمجلس'; };
const cnSpeed = h => h == null ? '' : +h < 1 ? '⚡ يرد عادة خلال ساعة' : +h <= 24 ? `⚡ يرد عادة خلال ${numAr(Math.ceil(+h))} ساعة` : `يرد عادة خلال ${numAr(Math.ceil(+h / 24))} يوم`;
const cnRoleCls = r => /رئيس/.test(r) ? 'pres' : /الأمين العام|أمين الصندوق|نائب/.test(r) ? 'off' : '';

function councilCard(b, hl) {
  const ports = b.portfolios || [];
  return `<div class="cn-card ${cnRoleCls(b.role)}${hl ? ' hl' : ''}" data-cn="${b.id}">
    <div class="cn-top"><span class="cn-av">${photoImg({ id: b.id, gender: b.gender, has_photo: b.has_photo })}</span>
      <div class="cn-who"><b>${esc(b.name)}</b><span class="cn-role">${esc(b.role)}</span><small>${cnYears(b.since)}</small></div></div>
    <div class="cn-ct">${b.phone ? `<a href="tel:${esc(String(b.phone).replace(/[^\d+]/g, ''))}"><i>📞</i><span class="mono" dir="ltr">${esc(b.phone)}</span></a>` : ''}${b.wa ? `<a target="_blank" rel="noopener" href="https://wa.me/2${esc(String(b.wa).replace(/\D/g, '').replace(/^2?0/, '0'))}"><i>🟢</i><span class="mono" dir="ltr">${esc(b.wa)}</span></a>` : ''}${b.email ? `<a href="mailto:${esc(b.email)}"><i>✉️</i><span dir="ltr">${esc(b.email)}</span></a>` : ''}${b.workplace ? `<span class="cn-wp"><i>🏢</i><span>${esc(b.workplace)}</span></span>` : ''}</div>
    ${b.bio ? `<p class="cn-bio">${esc(b.bio)}</p>` : ''}
    ${ports.length ? `<div class="cn-ports">${ports.map(t => `<span>${CN_TOPIC_IC[t] || '•'} ${esc(t)}</span>`).join('')}</div>` : ''}
    <div class="cn-meta">${b.hours ? `<span>🕘 ${esc(b.hours)}</span>` : ''}${cnSpeed(b.replyHrs) ? `<span>${cnSpeed(b.replyHrs)}</span>` : ''}${b.stars ? `<span>⭐ ${numAr(b.stars)}</span>` : ''}</div>
    <div class="cn-acts">${b.phone ? `<a class="btn sm" href="tel:${esc(String(b.phone).replace(/[^\d+]/g, ''))}">📞 اتصال</a>` : ''}
      ${b.wa ? `<a class="btn sm cn-wa" target="_blank" rel="noopener" href="https://wa.me/2${esc(String(b.wa).replace(/\D/g, '').replace(/^2?0/, '0'))}">🟢 واتساب</a>` : ''}
      ${b.email ? `<a class="btn sm cn-mail" href="mailto:${esc(b.email)}">✉️ بريد</a>` : ''}
      ${b.accepts && b.id !== S.me.profile.person.id ? `<button type="button" class="btn sm sec" data-cnmsg="${b.id}">💬 رسالة</button>` : ''}</div></div>`;
}

function councilView() {
  const d = S.council || {}, L = d.items || [], mine = d.mine || [];
  const off = L.filter(b => cnRoleCls(b.role)), rest = L.filter(b => !cnRoleCls(b.role));
  const ago = t => dt(String(t).slice(0, 10));
  return `<div class="tkh cn-hero"><div class="tkh-bg"></div>
      <div class="tkh-top"><span class="tkh-ic">🏛️</span><div><h2>مجلسك</h2><small>تعرّف على مجلس إدارة نقابتك وتواصل معه مباشرة</small></div></div>
      <div class="tkh-ks"><div><b>${numAr(L.length)}</b><small>عضو مجلس</small></div><div><b>${numAr(L.reduce((a, b) => a + (+b.replies || 0), 0))}</b><small>رسالة تم الرد عليها</small></div><div><b>${numAr(mine.length)}</b><small>رسائلك</small></div></div>
      ${d.isBoard ? `<a class="ma-hlink" href="#/council/inbox">📥 صندوق رسائلي كعضو مجلس${+d.unread ? ` (${numAr(d.unread)} بانتظار الرد)` : ''} ‹</a>` : ''}</div>
    <div class="m-sec"><div class="m-sec-hd"><h3>هيئة المكتب</h3></div><div class="cn-grid">${off.map(b => councilCard(b)).join('')}</div></div>
    <div class="m-sec"><div class="m-sec-hd"><h3>أعضاء المجلس</h3></div><div class="cn-grid">${rest.map(b => councilCard(b)).join('')}</div></div>
    ${mine.length ? `<div class="m-sec"><div class="m-sec-hd"><h3>✉️ رسائلي للمجلس</h3></div>${mine.map(m => `<div class="cn-msg">
      <div class="cn-mh"><b>إلى ${esc(m.toName)}</b><span>${CN_TOPIC_IC[m.topic] || ''} ${esc(m.topic)} · ${ago(m.at)}</span></div>
      <p>${esc(m.body)}</p>
      ${m.reply ? `<div class="cn-rep"><small>💬 الرد · ${ago(m.repliedAt)}</small><p>${esc(m.reply)}</p>
        <div class="cn-rate">${m.rating ? `قيّمت الرد ${'⭐'.repeat(m.rating)}` : `قيّم الرد: ${[1, 2, 3, 4, 5].map(i => `<button type="button" data-cnrate="${m.id}" data-v="${i}" aria-label="${i} نجوم">☆</button>`).join('')}`}</div></div>`
        : `<div class="cn-wait">${m.read ? '👀 اتقرت — في انتظار الرد' : '📨 اتبعتت'}</div>`}</div>`).join('')}</div>` : ''}`;
}

function councilInboxView() {
  const d = S.cnInbox || {}, L = d.items || [], pf = d.profile || {}, mine = pf.portfolios || [];
  return `<a href="#/council" class="btn sm sec" style="display:inline-block;margin-bottom:10px;text-decoration:none">→ مجلسك</a>
    <div class="m-sec"><div class="m-sec-hd"><h3>🪪 بطاقتي كما يراها الأعضاء</h3></div>
    <form id="cnPf" class="card">
      <label class="muted">نبذة قصيرة عنك (حتى 400 حرف)</label><textarea class="input" name="bio" rows="3" maxlength="400" placeholder="مثال: عضو مجلس منذ 2022، أتابع ملف الرحلات والأنشطة…">${esc(pf.bio || '')}</textarea>
      <label class="muted">الملفات التي تتولاها (يُرشَّح لك العضو حسبها)</label>
      <div class="cn-topics">${(d.topics || []).filter(t => t !== 'أخرى').map(t => `<label class="cn-chk"><input type="checkbox" name="p" value="${esc(t)}" ${mine.includes(t) ? 'checked' : ''}> ${CN_TOPIC_IC[t] || ''} ${esc(t)}</label>`).join('')}</div>
      <label class="muted">مواعيد تواجدك (اختياري)</label><input class="input" name="hours" maxlength="120" value="${esc(pf.office_hours || '')}" placeholder="مثال: الأحد والثلاثاء 10–1 بمقر النقابة">
      <label class="cn-chk"><input type="checkbox" name="accepts" ${pf.accepts_msgs === false ? '' : 'checked'}> أستقبل رسائل الأعضاء</label>
      <div id="cnPfErr"></div><button class="btn">حفظ بطاقتي</button></form></div>
    <div class="m-sec"><div class="m-sec-hd"><h3>📥 رسائل الأعضاء <small>${numAr(L.filter(m => !m.reply).length)} بانتظار الرد</small></h3></div>
    ${L.length ? L.map(m => `<div class="cn-msg${m.reply ? '' : ' new'}"><div class="cn-mh"><b>${esc(m.from)}</b><span>${CN_TOPIC_IC[m.topic] || ''} ${esc(m.topic)} · ${dt(String(m.at).slice(0, 10))}</span></div>
      <p>${esc(m.body)}</p>${m.reply ? `<div class="cn-rep"><small>ردّك${m.rating ? ` · تقييم العضو ${'⭐'.repeat(m.rating)}` : ''}</small><p>${esc(m.reply)}</p></div>`
        : `<form class="cn-rf" data-cnreply="${m.id}"><textarea class="input" name="reply" rows="2" maxlength="1000" placeholder="اكتب ردك…"></textarea><button class="btn sm">إرسال الرد</button></form>`}</div>`).join('')
      : '<div class="m-empty"><span>📭</span><b>لا توجد رسائل بعد</b><small>رسائل الأعضاء لك تظهر هنا ويصلك إشعار بكل رسالة</small></div>'}</div>`;
}

async function councilLoad(inbox) {
  if (inbox) { const r = await call('COUNCIL_INBOX'); if (!r.success) { toast(r.message, true); location.hash = '#/council'; return null; } S.cnInbox = r; return councilInboxView(); }
  const r = await call('COUNCIL_LIST'); if (!r.success) { toast(r.message, true); return ''; } S.council = r; return councilView();
}

function cnCompose(id) {
  const d = S.council || {}, b = (d.items || []).find(x => x.id === id); if (!b) return;
  const t0 = S.cnTopic || ((b.portfolios || [])[0]) || '';
  openModal(`<h3>✉️ رسالة إلى ${esc(b.name)}</h3><form id="cnF">
    <div class="muted" style="margin-bottom:6px">${esc(b.role)} — الرسالة خاصة بينك وبينه، ويصلك إشعار بالرد.</div>
    <label class="muted">الموضوع</label><select class="input" name="topic">${(d.topics || []).map(t => `<option ${t === t0 ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>
    <label class="muted">رسالتك</label><textarea class="input" name="body" rows="5" maxlength="1000" required placeholder="اكتب سؤالك أو مقترحك بوضوح…"></textarea>
    <div id="cnErr"></div><div class="acts"><button class="btn">إرسال</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`, () => {
    $('#cnF').onsubmit = async e => { e.preventDefault(); const f = formData(e.target);
      const r = await busy(e.target.querySelector('button'), () => call('COUNCIL_SEND', { to: id, topic: f.topic, body: f.body }));
      if (!r.success) { $('#cnErr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
      closeModal(); toast('✅ وصلت رسالتك — هيوصلك إشعار بالرد'); render(); };
  });
}

function bindCouncil() {
  if (!location.hash.startsWith('#/council')) return;
  const app = $('#app');
  hydratePhotos();
  app.querySelectorAll('[data-cntopic]').forEach(b => b.onclick = () => { S.cnTopic = S.cnTopic === b.dataset.cntopic ? '' : b.dataset.cntopic; render(); });
  app.querySelectorAll('[data-cnmsg]').forEach(b => b.onclick = () => cnCompose(b.dataset.cnmsg));
  app.querySelectorAll('[data-cnrate]').forEach(b => b.onclick = async () => { const r = await call('COUNCIL_RATE', { id: b.dataset.cnrate, rating: +b.dataset.v }); if (!r.success) return toast(r.message, true); toast('شكراً لتقييمك ⭐'); render(); });
  app.querySelectorAll('[data-cnreply]').forEach(f => f.onsubmit = async e => { e.preventDefault();
    const r = await busy(f.querySelector('button'), () => call('COUNCIL_REPLY', { id: f.dataset.cnreply, reply: f.reply.value }));
    if (!r.success) return toast(r.message, true); toast('✅ أُرسل الرد وأُبلغ العضو'); render(); });
  const pf = $('#cnPf');
  if (pf) pf.onsubmit = async e => { e.preventDefault();
    const d = { bio: pf.bio.value, hours: pf.hours.value, accepts: pf.accepts.checked, portfolios: [...pf.querySelectorAll('[name=p]:checked')].map(x => x.value) };
    const r = await busy(pf.querySelector('button'), () => call('COUNCIL_PROFILE_SAVE', d));
    if (!r.success) { $('#cnPfErr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; } toast('✅ حُفظت بطاقتك'); };
}
// ───────── نافذة ملف العضو المنبثقة ─────────
// الضغط على اسم أي عضو في أي مكان (رابط #/person/، صف أو بطاقة [data-person]، خلية اسم في جدول grid) يفتح ملخص ملفه
// في نافذة منبثقة بدل مغادرة الشاشة، ومنها «فتح الملف الكامل». لمن يملك صلاحية عرض الملفات فقط؛ غيره يبقى السلوك كما هو.
let ppSeq = 0, PP_BACK = null;   // PP_BACK: دالة لإعادة فتح النافذة السابقة (قائمة) عند الفتح من داخلها
const ppCan = () => isStaff() && can('profile.view');
// الربط بالعضو نفسه دون تخمين هويته من اسمه أو رقم المناسبة.
function ppName(id, name) {
  const label = esc(name || '');
  return label && id && ppCan()
    ? `<a class="pp-name" aria-haspopup="dialog" href="#/person/${esc(id)}">${label}</a>`
    : label;
}
async function personPop(id, jid, back) {
  if (!ppCan()) return;
  const seq = ++ppSeq;
  const current = $('#modal'), focus = document.activeElement;
  const previous = !current.hidden && !current.classList.contains('pp-modal') ?
    { nodes: [...current.childNodes], cls: current.className, click: current.onclick, scroll: current.querySelector('.m-body')?.scrollTop || 0 } : null;
  openModal('<h3>بطاقة العضو</h3><div class="pp"><div class="spin"></div></div>', null, 'pp-modal');
  current.ppRestore = () => {
    ++ppSeq;
    if (previous && ppCan()) {
      current.replaceChildren(...previous.nodes); current.hidden = false; current.className = previous.cls;
      current.onclick = previous.click;
      const body = current.querySelector('.m-body'); if (body) body.scrollTop = previous.scroll;
    }
    if (focus && focus.isConnected) focus.focus({preventScroll:true});
  };
  const box = () => ppCan() && seq === ppSeq && !$('#modal').hidden ? $('#modal .pp') : null;
  const fail = m => { const b = box(); if (b) b.innerHTML = `<div class="empty">${esc(m || 'تعذّر تحميل الملف')}</div>`; };
  if (!id && jid) {
    const s = await call('SEARCH_PERSONS', { q: String(jid), limit: 5 });
    const x = s.success && (s.items || []).find(i => String(i.job_id) === String(jid));
    if (!x) return fail('لم يُعثر على العضو برقم ' + jid);
    if (!box()) return;
    id = x.id;
  }
  const [r, b] = await Promise.all([call('GET_PERSON', { id }), can('benefits.view') ? call('BEN_PERSON', { personId: id }) : null]);
  if (!box()) return;
  if (!r.success) return fail(r.message);
  box().innerHTML = personPopBody(r.profile, b && b.success ? b.benefits : null) + (back ? '<button class="btn sec pp-back" type="button">→ رجوع للقائمة</button>' : '');
  box().querySelector('.pp-full').onclick = () => { current.ppRestore = null; closeModal(); };
  const bk = box().querySelector('.pp-back'); if (bk) bk.onclick = () => back();
}
function personPopBody(pr, ben) {
  const p = pr.person || {}, board = (pr.board || []).find(x => !x.to_date), n = nameParts(p.full_name || '');
  const bd = p.birth_date || (typeof birthFromNid === 'function' ? birthFromNid(p.national_id) : null);
  const ph = /^\+?[\d -]{10,16}$/.test(p.phone || '') ? p.phone.replace(/\D/g,'') : '', wa = ph ? (ph.startsWith('0') ? '2' + ph : ph) : '';
  const bi = ben ? (ben.items || []) : [], btot = bi.reduce((t, x) => t + (+x.amount || 0), 0);
  const row = (i, l, v) => v ? `<div><i>${i}</i><small>${l}</small><b>${v}</b></div>` : '';
  const contact = (i, label, value) => `<div class="pp-contact"><i>${i}</i><small>${label}</small><b><bdi dir="ltr">${esc(value || 'غير مسجّل')}</bdi></b></div>`;
  return `<div class="pp-hero"><span class="pp-av">${mpAvatar(p)}</span><div class="pp-who"><h2 title="${esc(p.full_name)}">${esc(n.first)}${n.rest ? ` <small>${esc(n.rest)}</small>` : ''}</h2>
      <div class="pp-tags"><span class="pp-id">رقم ${esc(p.job_id || '—')}</span>${p.member_state ? `<span class="pill ${p.member_state === 'نشط' ? 'ok' : 'warn'}">${esc(p.member_state)}</span>` : ''}
        <span class="pill ${pr.eligibleToday ? 'ok' : 'warn'}">${pr.eligibleToday ? 'مستحق الدعم' : 'غير مستحق الدعم'}</span>${board ? `<span class="pill ok">🏛️ ${esc(board.role)}</span>` : ''}</div></div></div>
    <div class="pp-grid">
      ${contact('🪪','الرقم القومي',p.national_id)}
      ${contact('📱','الموبايل',p.phone)}
      ${contact('✉️','البريد الإلكتروني',p.email)}
      ${row('🏢', 'جهة العمل', esc(p.workplace || ''))}${row('💼', 'الوظيفة', esc(p.job_title || ''))}${row('🎖️', 'الدرجة', esc(p.grade || ''))}
      ${row('📅', 'تاريخ التعيين', p.hire_date ? dt(p.hire_date) : '')}${row('🎂', 'السن', bd && typeof exactAgeAr === 'function' ? esc(exactAgeAr(bd)) : '')}
      ${row('🏛️', 'النقابة', esc(p.union_org || ''))}
      ${row('👨‍👩‍👧', 'الأسرة', numAr((pr.family || []).length) + ' فرد')}
    </div>
    ${ben ? `<div class="pp-ben"><div><small>🏅 ما استفاد به من النقابة</small><b>${moneyM(btot)}</b></div><span>${numAr(bi.length)} ميزة</span></div>` : ''}
    <div class="pp-act"><a class="btn pp-full" href="#/person/${esc(p.id)}" data-close>فتح الملف الكامل</a>
      ${ph ? `<a class="btn sec" href="tel:${esc(ph)}">اتصال</a><a class="btn sec" href="https://wa.me/${esc(wa)}" target="_blank" rel="noopener">واتساب</a>` : ''}</div>`;
}
// اعتراض الضغط (مرحلة الالتقاط) قبل معالجات التنقل الموجودة
document.addEventListener('click', e => {
  if (e.button || e.ctrlKey || e.metaKey || e.shiftKey || !ppCan()) return;
  const t = e.target;
  if (!t.closest || t.closest('.pp-full, [data-nopop]')) return;
  let id = null, jid = null;
  const a = t.closest('a[href^="#/person/"]');
  if (a) id = a.getAttribute('href').split('/')[2];
  else {
    if (t.closest('input, select, textarea, a, .pgr')) return;
    const td = t.closest('[data-pp], [data-ppj]');
    // داخل صف اختيار، الاسم الصريح وحده يفتح البطاقة وتظل أدوات الاختيار مستقلة.
    const control = t.closest('button,label');
    if (control && (!td || td === control || !control.contains(td))) return;
    const el = t.closest('[data-person]');
    if (td) { id = td.dataset.pp || (el && el.dataset.person) || null; jid = id ? null : td.dataset.ppj || null; }
    else if (el && !t.closest('[data-act]')) id = el.dataset.person;
  }
  if (!id && !jid) return;

  e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
  personPop(id, jid, t.closest('#modal.pp-backable') ? PP_BACK : null);
}, true);
// ───────── المالية والخزينة (بوابة التنقّل المؤسسية الموحّدة + دورة طلبات الصرف والشيكات) ─────────
const money = v => `<span class="dt">${Number(v || 0).toLocaleString('ar-EG', { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: false })}</span>`;
const kvh = (k, vHtml) => `<div class="kv"><span>${k}</span><span>${vHtml}</span></div>`;

function sortCheques(list) {
  const chqNum = v => { const n = parseFloat(String(v || '').replace(/[^\d.]/g, '')); return isNaN(n) ? Infinity : n; };
  return (list || []).slice().sort((a, b) => {
    const sa = a.sort_order != null ? +a.sort_order : Infinity;
    const sb = b.sort_order != null ? +b.sort_order : Infinity;
    if (sa !== sb) return sa - sb;
    return String(a.cleared_date || '9999').localeCompare(String(b.cleared_date || '9999'))
      || String(a.issue_date || '9999').localeCompare(String(b.issue_date || '9999'))
      || (chqNum(a.cheque_no) - chqNum(b.cheque_no))
      || String(a.cheque_no || '').localeCompare(String(b.cheque_no || ''))
      || String(a.payee_name || '').localeCompare(String(b.payee_name || ''), 'ar');
  });
}
function orderedCheques() {
  const list = S.cheques || [];
  if (S.chqReorder && Array.isArray(S.chqOrderIds)) {
    const byId = new Map(list.map(c => [c.id, c]));
    const out = [];
    S.chqOrderIds.forEach(id => { const c = byId.get(id); if (c) { out.push(c); byId.delete(id); } });
    if (byId.size) sortCheques([...byId.values()]).forEach(c => out.push(c));
    return out;
  }
  return sortCheques(list);
}

// ───────── الموازنة التقديرية مقابل الفعلي ─────────

// ───────── البنك: المطابقة ودفاتر الشيكات ─────────

// ───────── سجل حسابات النقابة البنكية ─────────
// ───────── استوديو المستندات والسندات والتقارير الرسمية المعتمدة (A4 Document Studio) ─────────
function printDoc(html, opts = {}) {
  const m = $('#modal');
  let land = !!opts.landscape;
  m.className = 'modal doc-studio' + (land ? ' ds-land' : '');
  m.innerHTML = `<div class="sheet"><div class="ds-bar noprint">
      <div class="ds-ttl">📄 <b>مستند رسمي (A4)</b><small id="dsOriLbl">${land ? 'اتجاه أفقي (Landscape)' : 'معاينة الطباعة المعتمدة'}</small></div>
      <button class="btn sm sec" type="button" data-dsori>${land ? '📄 تحويل لعمودي' : '🔄 تحويل لأفقي'}</button>
      <button class="btn sm sec" type="button" data-dszoom>🔍 ١٠٠٪</button>
      <button class="btn sm gold" type="button" data-vprint>🖨️ طباعة / PDF</button>
      <button class="btn sm sec" type="button" data-close>✕ إغلاق</button>
    </div>
    <div class="ds-stage"><div class="erp-paper">${html}</div></div></div>`;
  m.hidden = false;
  const syncOriCss = () => {
    let st = document.getElementById('ds-page-ori');
    if (land) {
      if (!st) { st = document.createElement('style'); st.id = 'ds-page-ori'; document.head.appendChild(st); }
      st.textContent = '@page { size: A4 landscape; margin: 7mm; }';
    } else if (st) { st.remove(); }
  };
  let fitted = window.innerWidth < (land ? 1150 : 830);
  const syncZoom = () => {
    const baseW = land ? 1123 : 794;
    const fitScale = Math.min(1, Math.max(0.42, (window.innerWidth - 28) / baseW));
    m.classList.toggle('ds-land', land);
    m.style.setProperty('--ds-zoom', fitted ? fitScale.toFixed(3) : '1');
    m.classList.toggle('ds-fit', fitted);
    const zb = m.querySelector('[data-dszoom]');
    if (zb) zb.textContent = fitted ? '🔍 حجم ١٠٠٪' : '📐 ملاءمة الصفحة';
    const ob = m.querySelector('[data-dsori]');
    if (ob) ob.textContent = land ? '📄 تحويل لعمودي' : '🔄 تحويل لأفقي';
    const ol = m.querySelector('#dsOriLbl');
    if (ol) ol.textContent = land ? 'اتجاه أفقي (A4 Landscape)' : 'اتجاه عمودي (A4 Portrait)';
    syncOriCss();
  };
  syncZoom();
  m.querySelector('[data-dsori]').onclick = () => { land = !land; fitted = window.innerWidth < (land ? 1150 : 830); syncZoom(); };
  m.querySelector('[data-dszoom]').onclick = () => { fitted = !fitted; syncZoom(); };
  m.querySelector('[data-close]').onclick = () => { const st = document.getElementById('ds-page-ori'); if (st) st.remove(); closeModal(); };
  m.querySelector('[data-vprint]').onclick = () => { syncOriCss(); document.body.dataset.printVoucher = 1; window.print(); delete document.body.dataset.printVoucher; };
  loadQR().then(Q => {
    m.querySelectorAll('[data-dqr]').forEach(el => {
      try { const q = Q(0, 'M'); q.addData(el.dataset.dqr); q.make(); el.innerHTML = q.createSvgTag({ cellSize: 2, margin: 0, scalable: true }); } catch (_) {}
    });
  }).catch(() => {});
  if (isStaff() && !S.gov && (can('governance.view') || can('governance.manage'))) {
    loadGov().then(() => {
      const s = getOfficialSigs(), map = { 'أمين الصندوق': s.treasurer, 'الأمين العام': s.secretary, 'رئيس اللجنة النقابية': s.chair };
      m.querySelectorAll('[data-sigrole]').forEach(el => { if (!el.textContent.trim() && map[el.dataset.sigrole]) el.textContent = map[el.dataset.sigrole]; });
    });
  }
}

function grantRequestHTML(g) {
  const p = g.person || (S.me.profile && S.me.profile.person) || {};
  const docsRows = (g.docs || []).map((d, i) => `<tr><td class="c">${numAr(i + 1)}</td><td class="tx"><b>${esc(d.name)}</b></td><td class="c">${d.received ? '☑ مستوفى ومطابق' : '☐ قيد الاستيفاء'}</td></tr>`).join('')
    || '<tr><td colspan="3" class="c">لا توجد مستندات مسجّلة على الطلب</td></tr>';
  const fem = p.gender === 'أنثى', mem = fem ? 'العضوة' : 'العضو';
  return erpDoc({
    kind: 'استمارة منحة اجتماعية', code: 'GRT',
    refLbl: 'رقم الطلب', refNo: g.req_no, date: String(g.created_at || '').slice(0, 10) || g.event_date,
    ctrl: [['نوع المنحة', g.type_name]],
    title: `استمارة طلب وصرف منحة — ${esc(g.type_name)}`, sub: 'صندوق الرعاية الاجتماعية ومزايا السادة أعضاء اللجنة النقابية',
    status: g.status, statusCls: ['مصروف', 'معتمد'].includes(g.status) ? 'ok' : ['مرفوض', 'ملغى'].includes(g.status) ? 'bad' : 'warn',
    sigCols: s => [[fem ? 'مقدّمة الطلب (العضوة)' : 'مقدّم الطلب (العضو)', p.full_name || ''], ['أمين الصندوق', s.treasurer], ['رئيس اللجنة النقابية', s.chair]],
    body: `<div class="ed-box grt-addr"><b>السيد / رئيس اللجنة النقابية</b><div>تحية طيبة وبعد،،</div>
      <div>أتقدم لسيادتكم أنا ${mem} <b>${esc(p.full_name || '')}</b> (رقم وظيفي ${esc(p.job_id || '—')}) بطلب صرف <b>${esc(g.type_name)}</b> عن الواقعة المؤرخة ${dt(g.event_date)}، مرفقاً به المستندات المبيّنة أدناه، وتفضلوا بقبول فائق الاحترام.</div></div>`
      + (g.amount ? edMoney(g.amount, 'قيمة المنحة المقررة / المعتمدة') : '') + edGrid([
      [5, 'اسم العضو الرباعي', `<b>${esc(p.full_name || '')}</b>`],
      [3, 'الرقم الوظيفي', `<span class="dt">${esc(p.job_id || '—')}</span>`],
      [4, 'جهة العمل والتنظيم', esc([p.workplace, p.union_org].filter(Boolean).join(' · ') || '—')],
      [4, 'نوع المنحة الاجتماعية', esc(g.type_name)],
      [4, 'تاريخ الواقعة', dt(g.event_date)],
      [4, 'المستفيد وصلته بالعضو', esc((g.subject_name || p.full_name || '') + (g.subject_relation ? ` (${g.subject_relation})` : ''))],
      [4, 'تاريخ قيد الطلب', dt(String(g.created_at || '').slice(0, 10))],
      ...(g.decision && isStaff() ? [[4, 'سند الاعتماد', `قرار رقم (${esc(g.decision.decision_no)})`]] : []),
      [4, 'بيانات الصرف البنكي', g.cheque ? `شيك رقم ${esc(g.cheque.cheque_no || '—')} بتاريخ ${dt(g.cheque.issue_date)}` : 'لم يُصرف بعد'],
    ]) + `<div class="ed-sec">المستندات المطلوبة وموقف مراجعتها</div>
      <table class="ed-tbl"><thead><tr><th class="c" style="width:38px">م</th><th>بيان المستند المطلوب</th><th class="c" style="width:150px">موقف الاستيفاء</th></tr></thead><tbody>${docsRows}</tbody></table>`
      + (g.reject_reason ? `<div class="ed-box" style="border-color:#dc2626;background:#fef2f2;color:#991b1b"><b>سبب رفض الطلب:</b> ${esc(g.reject_reason)}</div>` : '')
      + `<div class="ed-box gold"><b>${fem ? 'إقرار مقدّمة الطلب' : 'إقرار مقدّم الطلب'}:</b> أقر أنا ${mem} ${fem ? 'الموقّعة' : 'الموقّع'} أدناه بصحة كافة البيانات والمستندات المقدمة، وعدم سبق صرف ذات المنحة عن نفس الواقعة، وأتحمل المسئولية القانونية الكاملة حال ثبوت خلاف ذلك.</div>`
  });
}

function bookingHTML(b, a, p) {
  const paidAll = (+b.paid || 0) + (+b.direct_paid || 0), rest = Math.max(0, +b.total - paidAll);
  const pRows = (b.people || []).map((x, i) => `<tr><td class="c">${numAr(i + 1)}</td><td class="nm"><b>${/^(فرد أسرة|مرافق) \d+$/.test(x.full_name || '') ? esc(x.full_name.replace(/ \d+$/, '')) + ' (غير مسجّل الاسم)' : esc(x.full_name)}</b></td><td class="c">${esc(x.relation || '—')}</td><td class="c">${esc(x.seat_no || '—')}</td><td class="n">${money(x.price)}</td></tr>`).join('');
  return erpDoc({
    kind: 'إيصال حجز نشاط', code: 'BKG',
    refLbl: 'رقم الحجز', refNo: b.booking_no, date: String(b.created_at || '').slice(0, 10) || a.start_date,
    ctrl: [['عدد الأفراد', `${numAr((b.people || []).length)} مشارك`]],
    title: `إيصال حجز واشتراك نشاط — ${esc(a.title)}`, sub: `${esc(a.location || 'رحلة / فعالية نقابية')} · تاريخ التنفيذ: ${dt(a.start_date)}${a.end_date && a.end_date !== a.start_date ? ' ← ' + dt(a.end_date) : ''}`,
    status: b.status, statusCls: b.status === 'مؤكد' ? 'ok' : b.status === 'ملغى' ? 'bad' : 'warn',
    sigCols: s => [['العضو الحاجز', p.full_name || ''], ['أمين الصندوق', s.treasurer], ['رئيس اللجنة النقابية', s.chair]],
    body: edMoney(paidAll || +b.total, paidAll ? 'المبلغ المسدّد من الاشتراك' : 'إجمالي قيمة الحجز المطلوب') + edGrid([
      [5, 'اسم العضو الحاجز', `<b>${esc(p.full_name || '')}</b>`],
      [3, 'الرقم الوظيفي', `<span class="dt">${esc(p.job_id || '—')}</span>`],
      [4, 'وجهة / مقر النشاط', esc(a.location || '—')],
    ]) + `<div class="ed-sec">بيان السادة المشاركين والمقاعد المخصّصة</div>
      <table class="ed-tbl"><thead><tr><th class="c" style="width:38px">م</th><th>اسم المشارك</th><th class="c">صلة القرابة</th><th class="c">رقم المقعد</th><th class="n">الاشتراك</th></tr></thead>
      <tbody>${pRows}</tbody>
      <tfoot>
        <tr><th colspan="4">إجمالي قيمة الاشتراك بعد الدعم</th><th class="n">${money(b.total)}</th></tr>
        ${+b.subsidy ? `<tr><th colspan="4">دعم اللجنة النقابية الممنوح للعضو وأسرته</th><th class="n">${money(b.subsidy)}</th></tr>` : ''}
        <tr><th colspan="4">المسدّد الفعلي${+b.direct_paid > 0 ? ' (منه ' + money(b.direct_paid) + ' مباشرة خارج صندوق النقابة)' : ''} · المتبقي للسداد: ${money(rest)}</th><th class="n">${money(paidAll)}</th></tr>
      </tfoot></table>`
  });
}

function changeReqHTML(items, person) {
  const rows = (items || []).map((r, i) => `<tr><td class="c">${numAr(i + 1)}</td><td><b>${esc(FIELD_LBL[r.field] || r.field)}</b></td><td>${esc(r.old_value || '—')}</td><td><b>${esc(r.new_value)}</b></td><td class="tx">${esc(r.reason || '—')}</td><td class="c">${esc(r.status || 'معلّق')}</td></tr>`).join('')
    || '<tr><td colspan="6" class="c">لا توجد طلبات تعديل معلّقة</td></tr>';
  return erpDoc({
    kind: 'نموذج تحديث بيانات', code: 'CHG',
    refLbl: 'الرقم الوظيفي', refNo: person.job_id || '—',
    title: 'استمارة طلب تعديل وتحديث بيانات عضو', sub: 'تُرفق بصور المستندات الرسمية المؤيدة للتعديل لاعتمادها في ملف العضو',
    status: items.length && items.every(r => r.status === 'معتمد') ? 'معتمد' : 'قيد المراجعة والاعتماد',
    statusCls: items.length && items.every(r => r.status === 'معتمد') ? 'ok' : 'warn',
    sigCols: s => [['مقدّم الطلب', person.full_name || ''], ['أمين الصندوق', s.treasurer], ['رئيس اللجنة النقابية', s.chair]],
    body: edGrid([
      [6, 'اسم العضو الرباعي', `<b>${esc(person.full_name || '')}</b>`],
      [3, 'الرقم الوظيفي', `<span class="dt">${esc(person.job_id || '—')}</span>`],
      [3, 'عدد البنود المطلوب تعديلها', `${numAr(items.length)} بند`],
    ]) + `<div class="ed-sec">تفاصيل التعديلات المطلوبة على سجل العضوية</div>
      <table class="ed-tbl"><thead><tr><th class="c" style="width:36px">م</th><th>البيان</th><th>القيمة المسجّلة حالياً</th><th>القيمة الصحيحة المطلوبة</th><th>السبب / السند</th><th class="c">الحالة</th></tr></thead><tbody>${rows}</tbody></table>
      <div class="ed-box gold"><b>إقرار:</b> أقر أنا العضو الموقّع أدناه بصحة البيانات المطلوب إثباتها في سجلات اللجنة النقابية، ومرفق طيّه صور المستندات الرسمية الدالة عليها.</div>`
  });
}

// ───────── تقارير المرحلة 33 المؤسسية المتخصصة ─────────

// ───────── حصة الاشتراكات (6/3/1) واللائحة المالية ─────────

// ───────── العمليات المالية (قيد يدوي منضبط) والأطراف الخارجية ─────────

// ───────── القوائم المالية (عرض وتجميع لأرصدة ميزان المراجعة المحسوبة على الخادم) ─────────

async function loadGov() { const r = await call('GOV_OVERVIEW'); if (r.success) S.gov = r; else toast(r.message, true); }

// ───────── الموجّه ─────────
async function loadLists() { const r = await call('GET_LISTS'); if (r.success) S.lists = r.lists || {}; }
// ───────── التثبيت كتطبيق (PWA) ─────────
let installEvt = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; if (location.hash.startsWith('#/home')) render(); });
// يُتذكَّر التثبيت على الجهاز فلا تظهر بطاقة التثبيت في الرئيسية مرة أخرى (تبقى في «المزيد»)
const markInstalled = () => { try { localStorage.setItem('erp_installed', '1'); } catch (_) { } };
const installed = () => { if (isStandalone()) { markInstalled(); return true; } try { return localStorage.getItem('erp_installed') === '1'; } catch (_) { return false; } };
window.addEventListener('appinstalled', () => { installEvt = null; markInstalled(); toast('اتثبّت التطبيق ✓'); });
const isStandalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent);
function installCard() {
  if (isStandalone()) return '';
  if (installEvt) return `<div class="card row" style="align-items:center"><span style="font-size:28px">📲</span>
    <div style="flex:1"><b>ثبّت المنصة على موبايلك</b><div class="muted">تفتح من أيقونة على الشاشة زي أي تطبيق</div></div>
    <button class="btn sm" data-act="install">تثبيت</button></div>`;
  if (isIOS()) return `<div class="card row" style="align-items:center"><span style="font-size:28px">📲</span>
    <div style="flex:1"><b>ثبّت المنصة على الآيفون</b><div class="muted">من Safari: زر المشاركة ⬆️ ← «إضافة إلى الشاشة الرئيسية»</div></div></div>`;
  return '';
}

// ───────── الأخبار ─────────
const NEWS_ICON = { 'خبر': '📰', 'قرار': '📜', 'موعد': '📅', 'تهنئة': '🎉', 'تعزية': '🕊️' };
function newsItem(n, full) {
  return `<div class="kv" style="display:block${n.active === false ? ';opacity:.5' : ''}"><div class="row"><b style="flex:1">${NEWS_ICON[n.category] || '📰'} ${esc(n.title)}${n.pinned ? ' 📌' : ''}</b>
      <small class="muted">${dt(String(n.published_at).slice(0, 10))}</small></div>
    ${n.body ? `<div style="white-space:pre-line;margin-top:4px">${esc(full ? n.body : n.body.slice(0, 160) + (n.body.length > 160 ? '…' : ''))}</div>` : ''}
    ${full && S.newsManage ? `<div class="row" style="margin-top:6px"><button class="btn sm sec" data-act="newsEdit" data-id="${n.id}">تعديل</button>
      <button class="btn sm ${n.active === false ? '' : 'bad'}" data-act="newsHide" data-id="${n.id}" data-show="${n.active === false ? 1 : 0}">${n.active === false ? 'إظهار' : 'إخفاء'}</button>
      ${n.active === false ? '<span class="pill">مخفي</span>' : ''}${n.expires_at ? `<span class="pill">حتى ${dt(n.expires_at)}</span>` : ''}</div>` : ''}</div>`;
}
function newsView() {
  return `${S.newsManage ? '<div class="card"><button class="btn" data-act="newsNew">+ خبر / إعلان جديد</button></div>' : ''}
    <div class="card">${(S.news || []).filter(n => S.newsManage || n.active).map(n => newsItem(n, true)).join('') || '<div class="empty">لا أخبار</div>'}</div>`;
}
const newsForm = n => { n = n || {}; return `<h3>${n.id ? 'تعديل' : 'خبر جديد'}</h3><form id="nwf">
  <div class="grid2"><label class="f"><span>النوع</span><select class="input" name="category">${options(['خبر', 'قرار', 'موعد', 'تهنئة', 'تعزية'], n.category || 'خبر', false)}</select></label>
    <label class="f"><span>يختفي بعد (اختياري)</span><input class="input" type="date" name="expires_at" value="${esc(n.expires_at || '')}"></label></div>
  <label class="f"><span>العنوان</span><input class="input" name="title" value="${esc(n.title)}" required></label>
  <label class="f"><span>التفاصيل</span><textarea class="input" name="body" rows="5">${esc(n.body)}</textarea></label>
  <label class="row"><input type="checkbox" name="pinned" ${n.pinned ? 'checked' : ''}> تثبيت في الأعلى</label>
  ${n.id ? '' : '<div class="muted">النشر بيبعت إشعار لكل الأعضاء.</div>'}
  <div id="ferr"></div><div class="acts"><button class="btn" type="submit">${n.id ? 'حفظ' : 'نشر'}</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`; };

// ───────── الإشعارات ─────────
const NTF_ICON = { 'رحلة': '🚌', 'activities': '🚌', 'مصيف': '🏖️', 'منحة': '🎁', 'جهاز': '📱', 'devices': '📱', 'عمرة': '🕋', 'بيانات': '🪪', 'طلب تعديل': '🪪', 'إعلان': '📣', 'تهنئة': '💐', 'system': '🛡️', 'تنبيه': '⚠️', 'تذكير': '⏰', 'عاجل': '🚨' };
async function refreshNtf() {
  const r = await call('NTF_LIST'); if (!r.success) return;
  const n = (+r.unread || 0) + (r.tasks || []).reduce((a, t) => a + +t.count, 0);
  S.ntf = r; if (n !== S.ntfCount) { S.ntfCount = n; const b = document.querySelector('.top .bell'); if (b) b.outerHTML = `<a href="#/notifications" class="bell" title="الإشعارات">🔔${n ? `<span class="badge">${n > 9 ? '9+' : n}</span>` : ''}</a>`; }
}
// ── إشعارات Push: تصل العضو والتطبيق مقفول (الاشتراك لكل جهاز، والإرسال من الخادم erp-push) ──
const pushOK = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const b64u = s => { const b = atob((s + '='.repeat((4 - s.length % 4) % 4)).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(b, c => c.charCodeAt(0)); };
async function pushSub() { try { return await (await navigator.serviceWorker.ready).pushManager.getSubscription(); } catch (_) { return null; } }
// الحالة: na غير مدعوم · ios يلزم التثبيت أولاً · denied مرفوض · off · on
async function pushState() {
  if (!S.me || !S.me.profile) return 'staff';
  if (!pushOK()) return isIOS() && !isStandalone() ? 'ios' : 'na';
  if (Notification.permission === 'denied') return 'denied';
  return Notification.permission === 'granted' && await pushSub() ? 'on' : 'off';
}
const pushPayload = sub => { const j = sub.toJSON(); return { endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth, ua: navigator.userAgent.slice(0, 200) }; };
async function pushEnable() {
  if (!pushOK()) return toast(isIOS() && !isStandalone() ? 'على الآيفون: ثبّت المنصة على الشاشة الرئيسية الأول (من Safari) وافتحها من أيقونتها، وبعدين فعّل الإشعارات' : 'المتصفح ده مش بيدعم الإشعارات — جرّب Chrome', true);
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') { S.pushSt = await pushState(); render(); return toast('لازم توافق على الإشعارات من نافذة المتصفح', true); }
  const k = await call('NTF_PUSH_KEY'); if (!k.success || !k.key) return toast(k.message || 'الخدمة غير جاهزة حالياً', true);
  try {
    const reg = await navigator.serviceWorker.ready;
    let sub = await reg.pushManager.getSubscription();
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64u(k.key) });
    const r = await call('NTF_PUSH_SUB', pushPayload(sub)); if (!r.success) return toast(r.message, true);
    S.pushSt = 'on'; toast('تمام ✓ الإشعارات هتوصلك على الجهاز ده حتى والتطبيق مقفول'); render();
  } catch (e) { toast('تعذّر تفعيل الإشعارات على الجهاز ده', true); }
}
async function pushDisable(silent) {
  const sub = await pushSub(); if (!sub) return;
  if (S.token) await call('NTF_PUSH_UNSUB', { endpoint: sub.endpoint }).catch(() => {});
  try { await sub.unsubscribe(); } catch (_) {}
  S.pushSt = 'off'; if (!silent) { toast('اتوقفت الإشعارات على الجهاز ده'); render(); }
}
// بعد الدخول: يربط اشتراك الجهاز (إن وُجد) بالعضو الحالي — مرة واحدة لكل جلسة
async function pushSync() {
  S.pushSt = await pushState();
  if (S.pushSt === 'on' && !S.pushSynced) { const sub = await pushSub(); if (sub) { S.pushSynced = 1; call('NTF_PUSH_SUB', pushPayload(sub)); } }
}
function pushCard(home) {
  const st = S.pushSt; if (!st || st === 'on' && home || st === 'na' && home) return '';
  if (home) { try { if (localStorage.getItem('nk_push_skip') === '1') return ''; } catch (_) {} }
  const box = (ic, t, sub, btns) => `<div class="card push-card"><span class="pc-ic">${ic}</span><div class="pc-tx"><b>${t}</b><small>${sub}</small></div>${btns ? `<div class="pc-bt">${btns}</div>` : ''}</div>`;
  if (st === 'on') return box('🔔', 'الإشعارات مفعّلة على الجهاز ده', 'هيوصلك تذكير الرحلة وجاهزية الجهاز والمنح حتى والتطبيق مقفول', '<button class="btn sm sec" data-act="pushTest">تجربة</button><button class="btn sm sec" data-act="pushOff">إيقاف</button>');
  if (st === 'ios') return box('📲', 'فعّل الإشعارات على الآيفون', 'من Safari: زر المشاركة ⬆️ ← «إضافة إلى الشاشة الرئيسية»، وافتح المنصة من أيقونتها وارجع هنا');
  if (st === 'denied') return box('🔕', 'الإشعارات مقفولة من المتصفح', 'افتح إعدادات الموقع في المتصفح (🔒 جنب العنوان) ← الإشعارات ← سماح، وبعدين ارجع هنا');
  if (st === 'staff') return '';   // حساب إدارة غير مربوط بملف عضو: الإشعارات الفورية لحسابات الأعضاء
  if (st === 'na') return box('ℹ️', 'إشعارات الموبايل', 'المتصفح الحالي مش بيدعمها (غالباً فاتح الرابط من جوه واتساب أو فيسبوك) — افتح المنصة في Chrome أو ثبّتها على الشاشة الرئيسية');
  return box('🔔', 'خلّي الإشعارات توصلك على الموبايل', 'تذكير الرحلة، جهازك جاهز، ردّ المنحة… حتى والتطبيق مقفول', `<button class="btn sm" data-act="pushOn">تفعيل</button>${home ? '<button class="btn sm sec" data-act="pushSkip">لاحقاً</button>' : ''}`);
}
async function boot() {
  if (location.hash.startsWith('#/verify/') || location.hash.startsWith('#/join/')) return render();
  if (!S.token) { location.hash = '#/login'; return render(); }
  if (S.kind === 'staff') loadAdmin();   // تنزيل حزمة الإدارة بالتوازي مع GET_ME
  const r = await call('GET_ME');
  if (!r.success) return;
  S.me = r;
  if (S.kind === 'guest') { if (location.hash !== '#/events') location.hash = '#/events'; return render(); }
  if (!isStaff() && r.profile && /^(#\/home|#\/login|#?)$/.test(location.hash || '')) homeLoad();   // بيانات الرئيسية بالتوازي مع القوائم
  await Promise.all([loadLists(), isStaff() && (can('governance.view') || can('governance.manage')) ? loadGov() : null]);
  refreshNtf(); pushSync().then(() => { if (location.hash.startsWith('#/home') && S.me && S.me.profile) softRender(); }); if (!S.ntfTimer) S.ntfTimer = setInterval(() => { if (S.token && !document.hidden) refreshNtf(); }, 120000);
  if (isStaff() && r.mustChange) location.hash = '#/account';
  else if (!location.hash || location.hash === '#/login') location.hash = isStaff() ? '#/dash' : '#/home';
  render();
}
// فرع إداري في المُوجّه: يُحمّل حزمة الإدارة أولاً ثم يرسم شاشتها (ADM.routes)
async function admRoute(key, h, app) {
  if (!await loadAdmin()) {
    app.innerHTML = shell('تعذّر التحميل', '<div class="empty">تعذّر تحميل شاشات الإدارة — تحقّق من الاتصال.<div style="margin-top:10px"><button class="btn" data-act="admRetry">إعادة المحاولة</button></div></div>');
    bindPage(); const b = app.querySelector('[data-act=admRetry]'); if (b) b.onclick = () => render();
    return null;
  }
  return ADM.routes[key](h, app);
}
// بيانات الرئيسية: كل ما انتهت صلاحيته يُطلب في دفعة واحدة متوازية (بدل 4–5 دفعات متتالية)
const HOME_TTL = 60000;
const homeStale = () => [S.mySumAt, S.newsAt, S.trackAt].some(t => !t || Date.now() - t > HOME_TTL) || !S.promoAt;
let homeBusy = null;
function homeLoad() {
  if (homeBusy) return homeBusy;
  const pr = S.me.profile, who = pr.person.id, now = Date.now(), old = t => !t || now - t > HOME_TTL || S.homeFor !== who;
  const none = Promise.resolve(null), sum = old(S.mySumAt), news = old(S.newsAt), track = old(S.trackAt), promo = !S.promoAt || S.homeFor !== who;
  const before = JSON.stringify([S.mySum, S.homeNews, S.promo, S.homeTrack, S.homeDvb, S.homeSup, S.homePolls, S.homeRet, S.homeBv]);
  homeBusy = Promise.all([
    sum ? call('BEN_MY') : none, sum ? call('ACT_MY_BOOKINGS') : none,
    news ? call('NEWS_LIST', { limit: 12 }) : none, promo ? call('PROMO_MY') : none,
    track ? call('NTF_MINE') : none, track ? call('DVB_OFFERS') : none, track ? call('ACT_ATT_MINE') : none, track ? call('POLL_LIST') : none,
    track ? call('RET_MINE') : none, track && pr.boardRoleToday ? call('BVOTE_HOME') : none,
  ]).then(([bn, bk, nw, pm, t, dv, sp, pl, rt, bv]) => {
    if (!S.me || !S.me.profile || S.me.profile.person.id !== who) return false;   // خرج/تبدّل الحساب أثناء التحميل
    const at = Date.now();
    if (sum) {
      const total = bn.success ? bn.benefits?.total : null;
      S.mySum = { ben: total != null && total !== '' && Number.isFinite(+total) ? +total : null,
        first: bk.success && Array.isArray(bk.items) && !bk.items.length && !bn.benefits?.items?.length };
      S.mySumAt = at;
    }
    if (news) {
      S.homeNews = nw.success ? (nw.items || []).filter(n => n.active !== false && !['تهنئة','تعزية'].includes(n.category)).slice(0,3) : null;
      S.newsAt = at;
    }
    if (promo) { S.promo = pm.success ? pm : {}; S.promoAt = at; }
    if (track) { S.homeTrack = t.success ? t.items || [] : []; S.homeDvb = dv.success ? dv.items : []; S.homeSup = sp.success ? sp.items : [];
      S.homePolls = pl.success ? pl.items : []; S.homeRet = rt.success ? rt : null; S.homeBv = bv && bv.success ? bv : null; S.trackAt = at; }
    S.homeFor = who;
    return JSON.stringify([S.mySum, S.homeNews, S.promo, S.homeTrack, S.homeDvb, S.homeSup, S.homePolls, S.homeRet, S.homeBv]) !== before;
  }).finally(() => { homeBusy = null; });
  return homeBusy;
}
let renderSeq = 0;
async function render() {
  const app = $('#app'), h = location.hash || '#/login', seq = ++renderSeq;
  if (h.startsWith('#/verify/')) { app.innerHTML = verifyView(null); const r = await call('VERIFY_CARD', { token: h.split('/')[2] }); app.innerHTML = verifyView(r); return; }
  if (h.startsWith('#/join/')) return renderJoin(h.split('/')[2]);
  if (!S.token || !S.me || h === '#/login') { app.innerHTML = loginView(); return bindLogin(); }
  if (S.kind === 'guest') { document.title = APP_NAME; return renderGuest(); }
  // وضع «تحديث البيانات» من الرابط: صفحة الملف والأسرة فقط، بلا قوائم ولا سجلات ولا مستندات
  document.body.classList.toggle('upd-mode', S.kind === 'member' && updActive());
  if (S.kind === 'member' && updActive() && !h.startsWith('#/profile')) { location.hash = '#/profile'; return; }
  // من له دور إداري: حزمة الإدارة قبل الرسم (أزرار الإدارة داخل الشاشات المشتركة تُربط منها)
  if (needsAdmin() && !ADM.ready && !await loadAdmin()) toast('تعذّر تحميل أدوات الإدارة — تحقّق من الاتصال ثم حدّث الصفحة', true);
  let title = APP_NAME, body = '';
  if (!h.startsWith('#/person/')) S.personHash = null;
  document.body.classList.toggle('member-app', !isStaff());
  if (!isStaff() && (h.startsWith('#/dash') || h === '#/')) { location.hash = '#/home'; return; }
  if (isOfficer() && !officerAllowed(h)) { location.hash = '#/home'; return; }
  if (isRetMember() && !retAllowed(h)) { location.hash = '#/home'; return; }
  if (h.startsWith('#/dash')) { const r = await admRoute('dash', h, app); if (!r) return; ({ title, body } = r); }
  else if (h.startsWith('#/users')) { const r = await admRoute('users', h, app); if (!r) return; ({ title, body } = r); }
  else if (h.startsWith('#/audit')) { const r = await admRoute('audit', h, app); if (!r) return; ({ title, body } = r); }
  else if (h.startsWith('#/usage')) { const r = await admRoute('usage', h, app); if (!r) return; ({ title, body } = r); }
  else if (h.startsWith('#/calendar')) {
    title = 'التقويم'; S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>'));
    const gov = isStaff() && (can('governance.view') || can('governance.manage'));
    const [a, sm, mt] = await Promise.all([call('ACT_LIST', { all: true }), call('SUM_LIST'), gov ? call('GOV_LIST_MEETINGS') : null]);
    S.acts = a.success ? a.items : []; S.seasons = sm.success ? sm.items : []; S.meetings = mt && mt.success ? mt.items : (gov ? S.meetings : []);
    body = calendarView();
  }
  else if (h.startsWith('#/memberlists')) { const r = await admRoute('memberlists', h, app); if (!r) return; ({ title, body } = r); }
  else if (h.startsWith('#/annual')) { const r = await admRoute('annual', h, app); if (!r) return; ({ title, body } = r); }
  else if (h.startsWith('#/help')) { title = 'المساعدة'; body = helpView(); }
  else if (h.startsWith('#/archive')) { const r = await admRoute('archive', h, app); if (!r) return; ({ title, body } = r); }
  else if (h.startsWith('#/inbox')) { const r = await admRoute('inbox', h, app); if (!r) return; ({ title, body } = r); }
  else if (h.startsWith('#/myrequests')) {
    title = 'طلباتي'; S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>'));
    const r = await call('NTF_MINE'); if (!r.success) return toast(r.message, true); S.myReq = r.items; body = myReqView();
  }
  else if (h.startsWith('#/tickets')) {
    title = isStaff() ? 'شكاوى ومقترحات الأعضاء' : 'الشكاوى والمقترحات'; S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>'));
    const r = await call('TKT_LIST', { mine: !isStaff() }); if (!r.success) return toast(r.message, true); S.tickets = r; body = ticketsView();
  }
  else if (h.startsWith('#/joinlinks')) { const r = await admRoute('joinlinks', h, app); if (!r) return; ({ title, body } = r); }
  else if (h.startsWith('#/activations')) { const r = await admRoute('activations', h, app); if (!r) return; ({ title, body } = r); }
  else if (h.startsWith('#/home')) {
    title = 'الرئيسية';
    if (S.me.profile) {
      // عرض فوري من آخر بيانات محفوظة ثم تحديث هادئ بالخلفية؛ أول مرة: كل الطلبات دفعة واحدة متوازية
      const who = S.me.profile.person.id, have = S.homeFor === who && S.mySum && S.homeTrack;
      if (!have) { S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>')); await homeLoad(); }
      else if (homeStale()) homeLoad().then(ch => { if (ch && (location.hash || '').startsWith('#/home') && $('#modal').hidden) softRender(); });
    } else if (!S.newsAt || Date.now() - S.newsAt > 60000) { const r = await call('NEWS_LIST', { limit: 3 }); S.homeNews = r.success ? r.items : []; S.newsAt = Date.now(); }
    body = S.me.profile ? homeView() : '<div class="empty">الحساب مش مربوط بملف عضو</div>';
  }
  else if (h === '#/telecom' || h === '#/telecom/gold' || h === '#/telecom/business') { title = 'الإنترنت والموبايل'; const res=await call('DEV_NET_LIST');
    body=res.success&&Array.isArray(res.catalog)?Telecom.view(res.catalog):'<div class="card">تعذر تحميل الباقات. تحقق من الاتصال ثم أعد المحاولة.</div>'; }
  else if (h.startsWith('#/services')) { title = 'الخدمات'; body = servicesView(); }
  else if (h.startsWith('#/more')) { title = 'المزيد'; body = moreView(); }
  else if (h.startsWith('#/occasions')) { title = 'المناسبات والتهاني'; S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>')); body = await window.SOC.route(); }
  else if (h.startsWith('#/promotions')) { const r = await admRoute('promotions', h, app); if (!r) return; ({ title, body } = r); }
  else if (h.startsWith('#/medical')) {
    title = window.MED.titleOf(h); if (!S.medOnce) { S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>')); S.medOnce = 1; }
    body = await window.MED.route(h);
  }
  else if (h.startsWith('#/news')) {
    title = 'أخبار النقابة'; S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>'));
    const r = await call('NEWS_LIST', { all: true, limit: 50 }); S.news = r.success ? r.items : []; S.newsManage = r.canManage; body = newsView();
  }
  else if (h.startsWith('#/card')) { title = 'بطاقة العضوية'; body = S.me.profile ? cardView(S.me.profile, false) : '<div class="empty">الحساب مش مربوط بملف عضو</div>'; }
  else if (h.startsWith('#/profile')) { title = 'ملفي'; body = S.me.profile ? updBanner() + myProfileView(S.me.profile) : '<div class="empty">الحساب مش مربوط بملف عضو</div>'; }
  else if (h.startsWith('#/family')) { title = 'أسرتي'; body = S.me.profile ? familyView(S.me.profile, false) : '<div class="empty">الحساب مش مربوط بملف عضو</div>'; }
  else if (h.startsWith('#/account')) { title = 'حسابي'; S.sec = null; if (S.kind === 'staff') { const mr = await call('SYS_MY_ROLES'); S.myRoles = mr.success ? mr : null; } body = accountView(); if (isStaff()) setTimeout(loadSec, 0); }
  else if (h.startsWith('#/admin')) { const r = await admRoute('admin', h, app); if (!r) return; ({ title, body } = r); }
  else if (h.startsWith('#/former')) { const r = await admRoute('former', h, app); if (!r) return; ({ title, body } = r); }
  else if (h.startsWith('#/person/')) { const r = await admRoute('person/', h, app); if (!r) return; ({ title, body } = r); }
  else if (h.startsWith('#/requests')) { const r = await admRoute('requests', h, app); if (!r) return; ({ title, body } = r); }
  else if (h.startsWith('#/lists')) { const r = await admRoute('lists', h, app); if (!r) return; ({ title, body } = r); }
  else if (h.startsWith('#/history')) {
    title = 'سجلي مع النقابة'; S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>'));
    if (!S.hist || Date.now() - (S.histAt || 0) > 60000) { const r = await call('MY_HISTORY'); S.hist = r.success ? r.items : []; S.histAt = Date.now(); } body = historyView();
  }
  else if (h.startsWith('#/profadmin')) { const r = await admRoute('profadmin', h, app); if (!r) return; ({ title, body } = r); }
  else if (h.startsWith('#/trips')) {
    if (isStaff() || can('activities.manage')) { const r = await admRoute('trips', h, app); if (!r) return; ({ title, body } = r); }
    else {   // العضو: شاشته في حزمة العضو (مفتوحة للحجز · شاركت فيها · سابقة)
      title = 'الأنشطة والرحلات'; S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>'));
      const [r, bk] = await Promise.all([call('ACT_LIST'), call('ACT_MY_BOOKINGS')]);
      S.acts = r.success ? r.items : []; S.myBk = bk.success ? bk.items : []; body = memberActsView();
    }
  }
  else if (h.startsWith('#/ntfadmin')) { const r = await admRoute('ntfadmin', h, app); if (!r) return; ({ title, body } = r); }
  else if (h.startsWith('#/council')) {
    const ib = h.startsWith('#/council/inbox'); title = ib ? 'رسائل الأعضاء' : 'مجلسك'; S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>'));
    body = await councilLoad(ib); if (body == null) return;
  }
  else if (h.startsWith('#/myboard')) {
    title = 'مجلس الإدارة';
    if (!isBoardToday()) { location.hash = '#/home'; return; }
    const mbWho = S.me.profile.person.id + ':' + S.kind + ':' + can('users.manage');   // الكاش لصاحبه فقط (خروج ودخول حساب آخر في نفس التبويب)
    if (!S.myBoard || S.myBoardFor !== mbWho || Date.now() - (S.myBoardAt || 0) > 60000) {
      S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>'));
      const [r, bv] = await Promise.all([call('BOARD_ME'), S.homeBv ? Promise.resolve({ success: true, ...S.homeBv }) : call('BVOTE_HOME')]);
      if (!r.success) { toast(r.message, true); location.hash = '#/home'; return; }
      S.myBoard = r; S.myBoardAt = Date.now(); S.myBoardFor = mbWho; if (bv.success) S.homeBv = bv;
    }
    body = myBoardView(h.split('/')[2] || '');
  }
  else if (h.startsWith('#/boardvote')) {
    title = 'التصويت الإلكتروني للمجلس'; const id = h.split('/')[2] || '';
    if (!S.bvKeep || (id && (!S.bvMeet || S.bvMeet.meeting.id !== id))) {
      S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>'));
      const r = await bvLoad(id); if (!r.success) { toast(r.message, true); location.hash = isStaff() ? '#/dash' : '#/home'; return; }
    }
    S.bvKeep = 0; body = id ? bvMeetingView() : bvListView();
  }
  else if (h.startsWith('#/myretire')) {
    title = 'خدمات المعاش'; S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>'));
    const r = await call('RET_MINE'); if (!r.success) { toast(r.message, true); location.hash = '#/home'; return; }
    S.myRet = r; S.homeRet = r; body = myRetireView();
  }
  else if (h.startsWith('#/retireadmin')) { const r = await admRoute('retireadmin', h, app); if (!r) return; ({ title, body } = r); }
  else if (h.startsWith('#/fair/')) { const r = await admRoute('fair/', h, app); if (!r) return; ({ title, body } = r); }
  else if (h.startsWith('#/boardreport')) { const r = await admRoute('boardreport', h, app); if (!r) return; ({ title, body } = r); }
  else if (h.startsWith('#/polls')) {
    title = 'استطلاعات الرأي'; S.quiet || S.pollNoFetch || (app.innerHTML = shell(title, '<div class="spin"></div>'));
    if (!S.pollNoFetch) { const r = await call('POLL_LIST'); if (!r.success) return toast(r.message, true); S.polls = r.items; S.pollMg = r.canManage; S.pollElig = r.eligible; }
    S.pollNoFetch = 0; body = pollsView();
  }
  else if (h.startsWith('#/checkin/')) {
    title = 'تسجيل حضور الرحلة'; S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>'));
    const id = h.split('/')[2]; if (S.attId !== id) { S.attId = id; S.attF = 'all'; S.attQ = ''; S.att = null; }
    if (!S.quiet || !S.att) { const r = await attLoad(); if (!r.success) { toast(r.message, true); location.hash = '#/home'; return; } }
    body = checkinView();
  }
  else if (h.startsWith('#/trip/')) {
    title = 'الرحلة'; S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>'));
    const r = await call('ACT_GET', { activityId: h.split('/')[2] }); if (!r.success) return toast(r.message, true);
    S.trip = r.activity; S.tripFb = null;
    if (['انتهى', 'مغلق'].includes(S.trip.status) && !S.trip.books) { const f = await call('ACT_FEEDBACK_GET', { activityId: S.trip.id }); S.tripFb = f.success ? f : null; }
    body = supCheckinCard(S.trip) + tripView();
  }
  else if (h.startsWith('#/mytrips')) {
    title = 'حجوزاتي'; S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>'));
    const [r, dv] = await Promise.all([call('ACT_MY_BOOKINGS'), call('DVB_MY')]); S.myBk = r.success ? r.items : []; S.dvbMy = dv.success ? dv.items : []; body = myTripsView();
  }
  else if (h.startsWith('#/actadmin/')) { const r = await admRoute('actadmin/', h, app); if (!r) return; ({ title, body } = r); }
  else if (h.startsWith('#/notifications')) {
    title = 'الإشعارات'; S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>'));
    if (!S.ntfNoFetch) await Promise.all([refreshNtf(), pushState().then(v => S.pushSt = v)]);
    S.ntfNoFetch = 0; body = notificationsView();
    if (+(S.ntf || {}).unread) { await call('NTF_READ'); S.ntf.unread = 0; S.ntfCount = (S.ntf.tasks || []).reduce((a, t) => a + +t.count, 0); }
  }
  else if (h.startsWith('#/reports')) { const r = await admRoute('reports', h, app); if (!r) return; ({ title, body } = r); }
  else if (h==='#/netadmin') { const r=await admRoute('netadmin',h,app);if(!r)return;({title,body}=r); }
  else if (h.startsWith('#/devadmin')) { const r = await admRoute('devadmin', h, app); if (!r) return; ({ title, body } = r); }
  else if (h.startsWith('#/dvbadmin')) { const r = await admRoute('dvbadmin', h, app); if (!r) return; ({ title, body } = r); }
  else if (h.startsWith('#/devices')) {
    title = 'حجز الأجهزة'; S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>'));
    const [o, t] = await Promise.all([call('DVB_OFFERS'), call('DVB_TYPES')]);
    S.dvbOffers = o.success ? o.items : []; S.dvbTypes = t.success ? t.items : []; body = dvbMemberView();
  }
  else if (h.startsWith('#/umrah')) {
    S.devPage = h.startsWith('#/umrah') ? 'umrah' : 'devices';
    title = S.devPage === 'umrah' ? 'العمرة والحج' : 'أجهزة بالتقسيط'; S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>'));
    const [o,mine] = await Promise.all([call('DEV_OFFERS'),call('DEV_PJ_MINE')]);
    S.pjMineError=mine.success?'':(mine.message||'تعذّر تحميل حجوزاتك');
    S.pjMine=mine.success?mine.items:[];
    S.devOffers = o.success ? o.items : []; body = Pilgrimage.page(h.split('/')[2]) || Pilgrimage.mine()+devicesView();
  }
  else if (h.startsWith('#/grantsadmin')) { const r = await admRoute('grantsadmin', h, app); if (!r) return; ({ title, body } = r); }
  else if (h.startsWith('#/grants')) {
    title = h.startsWith('#/grants/company') ? 'طلب صرف للشركة' : h.startsWith('#/grants/union') ? 'طلب صرف للنقابة' : 'الرعاية الاجتماعية'; S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>'));
    body = await Care.route(h);
  }
  else if (h.startsWith('#/summer')) {
    title = 'المصايف'; S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>'));
    const r = await call('SUM_LIST'); S.seasons = r.success ? r.items : []; body = summerListView();
  }
  else if (h.startsWith('#/season/')) {
    title = 'المصيف'; S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>'));
    const r = await call('SUM_GET', { seasonId: h.split('/')[2] }); if (!r.success) return toast(r.message, true);
    S.season = r.season; body = seasonView();
  }
  else if (h.startsWith('#/sumadmin/')) { const r = await admRoute('sumadmin/', h, app); if (!r) return; ({ title, body } = r); }
  else if (h.startsWith('#/mypromo')) {
    title = 'الترقيات'; if (!S.promoAt) { const r = await call('PROMO_MY'); S.promo = r.success ? r : {}; S.promoAt = Date.now(); } body = myPromoView();
  }
  else if (h.startsWith('#/wallet')) {
    title = 'محفظة مزاياي'; S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>'));
    const r = await call('BEN_MY'); if (!r.success) return toast(r.message, true); S.wallet = r.benefits; body = walletView();
  }
  else if (h.startsWith('#/mybenefits')) {
    title = 'النقابة جنبك'; S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>'));
    const r = await call('BEN_MY'); if (!r.success) return toast(r.message, true);
    body = benefitsBody(r.benefits, '🎁 كل ما استفدت به من النقابة');
  }
  else if (h.startsWith('#/garoster')) { const r = await admRoute('garoster', h, app); if (!r) return; ({ title, body } = r); }
  else if (h.startsWith('#/benmatrix')) { const r = await admRoute('benmatrix', h, app); if (!r) return; ({ title, body } = r); }
  else if (h.startsWith('#/bendist')) { const r = await admRoute('bendist', h, app); if (!r) return; ({ title, body } = r); }
  else if (h.startsWith('#/benefits')) { const r = await admRoute('benefits', h, app); if (!r) return; ({ title, body } = r); }
  else if (['#/finance', '#/payreqs', '#/cheques', '#/cheque/', '#/receipts', '#/trial', '#/statements', '#/budget', '#/bankaccts', '#/bank', '#/chqbooks', '#/settlements', '#/dues', '#/policy', '#/periods', '#/journal', '#/parties', '#/ledger/', '#/entries'].some(x => h.startsWith(x))) { const r = await admRoute('finance', h, app); if (!r) return; ({ title, body } = r); }
  else if (h.startsWith('#/guests')) { const r = await admRoute('guests', h, app); if (!r) return; ({ title, body } = r); }
  else if (h.startsWith('#/elections')) { const r = await admRoute('elections', h, app); if (!r) return; ({ title, body } = r); }
  else if (h.startsWith('#/board') || h.startsWith('#/meetings') || h.startsWith('#/meeting/') || h.startsWith('#/decisions')) { const r = await admRoute('board', h, app); if (!r) return; ({ title, body } = r); }
  else { location.hash = isStaff() ? '#/dash' : '#/home'; return; }
  if (seq !== renderSeq) return;   // انتقل المستخدم لشاشة أخرى أثناء التحميل: لا نرسم فوقها شاشة قديمة
  closeDP();
  app.innerHTML = shell(title, body);
  bindPage();
  if (h === '#/telecom' || h === '#/telecom/gold' || h === '#/telecom/business') { if(app.querySelector(".net-unit"))Telecom.bind(app); }
  if (h.startsWith('#/medical')) window.MED.bind(app);
  if (h.startsWith('#/occasions') && window.SOC) { window.SOC.bind(app); window.SOC.popup(); }
  enhanceUI(app);
}

// إعادة رسم هادئة: بلا شاشة تحميل وبنفس موضع التمرير (بعد إجراءات داخل الصفحة)
async function softRender() {
  const se = document.scrollingElement || document.documentElement, y = se.scrollTop, inner = [...document.querySelectorAll('.main,.content')].map(e => e.scrollTop);
  S.quiet = true; try { await render(); } finally { S.quiet = false; }
  se.scrollTop = y; document.querySelectorAll('.main,.content').forEach((e, i) => { if (inner[i]) e.scrollTop = inner[i]; });
}
// ───────── الأحداث ─────────
function bindPage(gridOnly) {
   
  const app = $('#app');
  const on = (act, fn) => app.querySelectorAll(`[data-act=${act}]`).forEach(b => b.onclick = () => fn(b));
  on('promoCardSave', () => promoCardPNG());
  if (location.hash.startsWith('#/joinlinks')) { bindJoinAdmin(); S.joinAdm = null; }
  bindUpdBanner();
  bindCheckin();
  bindPolls();
  bindBoardVote();
  bindMyBoard(); bindCouncil();
  bindNtf();
  // الضغط مجدداً على الرئيسية يعيد العضو إلى بداية البطاقة بعد التمرير.
  if (location.hash === '#/home') {
    const home = app.querySelector('.mnav a[href="#/home"]');
    if (home) home.addEventListener('click', scrollPageToTop);
  }
  app.querySelectorAll('[data-act=hmMine]').forEach(b => b.onclick = hmMineSheet);
  { const m = location.hash.match(/^#\/profile\/([a-z]+)/), el = m && document.getElementById('mp-' + m[1]);
    if (el && S.mpScrolled !== location.hash) { S.mpScrolled = location.hash; setTimeout(() => el.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60); } else if (!m) S.mpScrolled = null; }
  app.querySelectorAll('[data-hnews]').forEach(b => {
    const n = S.homeNews[b.dataset.hnews];
    b.onclick = () => openModal(`<h3>أخبار النقابة</h3><article class="hn-detail">${hmNewsMeta(n)}<h2>${esc(n.title)}</h2><p>${esc(n.body || '')}</p></article>`);
  });
  app.querySelectorAll('[data-act=hmAll]').forEach(b => b.onclick = () => { S.hmAll = !S.hmAll; softRender(); });
  if (!gridOnly) bindGrids();
   
   
   
   
   
  app.querySelectorAll('[data-cal]').forEach(b => b.onclick = () => { const k = +b.dataset.cal, n = new Date(), m = S.calM || new Date(n.getFullYear(), n.getMonth(), 1);
    S.calM = k ? new Date(m.getFullYear(), m.getMonth() + k, 1) : new Date(n.getFullYear(), n.getMonth(), 1); render(); });
   
  hydratePhotos();
  if ($('#mqr')) drawCardQR(location.hash.startsWith('#/person/') ? S.person.person.id : null);
   
   
  app.querySelectorAll('[data-grtprint]').forEach(b => b.onclick = () => {
    const g = [...(S.grtList || []), ...(S.grtMy || []), ...((S.payReqs && S.payReqs.approvedGrants) || [])].find(x => x.id === b.dataset.grtprint);
    if (g) printDoc(grantRequestHTML(g));
  });
  app.querySelectorAll('[data-fbstar]').forEach(b => b.onclick = () => { S.fbPick = +b.dataset.fbstar; app.querySelectorAll('[data-fbstar]').forEach(x => x.classList.toggle('on', +x.dataset.fbstar <= S.fbPick)); });
  app.querySelectorAll('[data-act=fbSave]').forEach(b => b.onclick = async () => {
    const rating = S.fbPick || (S.tripFb && S.tripFb.mine && S.tripFb.mine.rating); if (!rating) return toast('اختر عدد النجوم أولاً', true);
    const r = await busy(b, () => call('ACT_FEEDBACK', { activityId: S.trip.id, rating, comment: (app.querySelector('#fbComment') || {}).value || '' }));
    if (!r.success) return toast(r.message, true); S.tripFb = r; S.fbPick = 0; toast('شكراً على تقييمك ⭐'); render(); });
  app.querySelectorAll('[data-act=bkPrint]').forEach(b => b.onclick = () => { const a = S.trip, mb = a && a.myBooking; if (mb) printDoc(bookingHTML(mb, a, (S.me.profile || {}).person || {})); });
  app.querySelectorAll('[data-act=myCrPrint]').forEach(b => b.onclick = () => { const pr = S.me.profile; printDoc(changeReqHTML((pr.requests || []).filter(r => r.status === 'معلّق'), pr.person)); });
  loadDocBoxes();
  const hq = $('#helpq'); if (hq) hq.oninput = () => { S.helpQ = hq.value; const pos = hq.selectionStart; render().then(() => { const n = $('#helpq'); if (n) { n.focus(); n.setSelectionRange(pos, pos); } }); };
  const ha = $('#helpall'); if (ha) ha.onchange = () => { S.helpAll = ha.checked; render(); };
  app.querySelectorAll('[data-grtdocs]').forEach(b => b.onclick = () => { const box = app.querySelector(`[data-grtdocbox="${b.dataset.grtdocs}"]`);
    if (box.innerHTML) { box.innerHTML = ''; return; } box.innerHTML = docsBox('grant', b.dataset.grtdocs, '📎 مستندات الطلب (صور أو PDF)').replace('class="card docbox"', 'class="docbox inl"'); loadDocBoxes(); });
   
  app.querySelectorAll('tr[data-docopen]').forEach(tr => tr.onclick = ev => { if (!ev.target.closest('a')) openDoc(tr.dataset.docopen); });
   
   
  app.querySelectorAll('[data-act=cardPrint]').forEach(b => b.onclick = () => { document.body.dataset.printCard = 1; window.print(); delete document.body.dataset.printCard; });
  app.querySelectorAll('[data-act=logout]').forEach(b => b.onclick = async () => {
    const ok = await uiConfirm({ title: 'تسجيل الخروج', msg: 'هل تود إنهاء الجلسة الحالية وتسجيل الخروج من المنظومة؟', tone: 'info', okText: 'تسجيل الخروج' });
    if (ok) { await pushDisable(true); logout(); }
  });
  on('pushOn', b => busy(b, pushEnable));
  on('pushOff', b => busy(b, () => pushDisable()));
  on('pushHelp', () => toast('افتح إعدادات الموقع في المتصفح (🔒 جنب العنوان) ← الإشعارات ← سماح، وبعدين ارجع هنا'));
  on('pushSkip', () => { try { localStorage.setItem('nk_push_skip', '1'); } catch (_) {} render(); });
  on('pushTest', b => busy(b, () => call('NTF_PUSH_TEST')).then(r => toast(r.success ? 'اتبعت إشعار تجربة — هيظهر خلال ثواني' : r.message, !r.success)));
  const admin = location.hash.startsWith('#/person/');
  const pr = admin ? S.person : S.me.profile;
  const pid = admin ? S.person.person.id : null;

  on('editSelf', () => openModal(selfForm(pr.person), () => bindSelfForm(pid)));
  on('hqAdd', () => openModal(hqForm(null), () => bindHqForm(null, pid)));
  app.querySelectorAll('[data-hq]').forEach(b => b.onclick = () => { const h = (pr.person.higher_quals || []).find(x => x.id === b.dataset.hq); openModal(hqForm(h), () => bindHqForm(h, pid)); });
  app.querySelectorAll('[data-hqdel]').forEach(b => b.onclick = async () => { if (!confirm('حذف هذا المؤهل؟')) return;
    const r = await call('HQ_DELETE', { id: b.dataset.hqdel, personId: pid || undefined }); if (!r.success) return toast(r.message, true);
    if (pid) S.person = r.profile; else S.me.profile = r.profile; render(); });
  on('mpEdit', b => { const k = b.dataset.sec; openModal(mpForm(k, pr.person), () => bindMpForm(k, pr.person, pid)); });
  on('addFam', b => { const m0 = b.dataset.rel ? { relation: b.dataset.rel } : {}; openModal(famForm(m0), () => bindFamForm({}, pid)); });
  on('famPhoto', b => { const m = pr.family.find(x => x.id === b.dataset.id); if (m) openModal(photoModal(pr.person, m), () => bindPhotoModal(pr.person, m)); });
  on('editFam', b => { const m = pr.family.find(x => x.id === b.dataset.id); openModal(famForm(m, !pid, !pid), () => bindFamForm(m, pid)); });
  on('request', () => openModal(requestForm(pr.person), () => {
    $('#modal [data-close]').onclick = closeModal;
    $('#rf').onsubmit = async e => { e.preventDefault();
      const r = await busy(e.target.querySelector('[type=submit]'), () => call('REQUEST_CHANGE', formData(e.target)));
      if (!r.success) { $('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
      closeModal(); toast('اتبعت الطلب للمسؤول ✓'); const me = await call('GET_ME'); if (me.success) S.me = me; render(); };
  }));

   
   
   

  app.querySelectorAll('[data-histg]').forEach(b => b.onclick = () => { S.histG = b.dataset.histg; render(); });
   
  on('mpPhoto', () => openModal(photoModal(S.me.profile.person), () => bindPhotoModal(S.me.profile.person)));
  on('mpPdf', () => { const pr = S.me.profile; if (pr) printDoc(myProfileDocHTML(pr)); });
  on('mpShare', async () => { const p = S.me.profile && S.me.profile.person; if (!p) return; const text = myProfileShareText(p);
    try { if (navigator.share) { await navigator.share({ title: 'بيانات العضو — ' + p.full_name, text }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(text); toast('اتنسخت البيانات ✓ الصقها في أي مكان'); } catch { toast('المشاركة غير مدعومة على الجهاز ده', true); } });
  on('crAll', () => { S.crAll = !S.crAll; softRender(); });
  app.querySelectorAll('[data-mpgo]').forEach(b => b.onclick = () => { const el = document.getElementById(b.dataset.mpgo); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); });

   
   

  // ── المجلس ──

  // ── الأنشطة ──
  app.querySelectorAll('[data-trip]').forEach(c => c.onclick = e => { if (e.target.closest('[data-books-sso]')) return; location.hash = '#/trip/' + c.dataset.trip; });
  // شاشة الأنشطة للعضو: إضافة نشاط للتقويم (.ics) وطي/فتح الأنشطة السابقة
  on('maIcs', b => { const a = (S.acts || []).find(x => x.id === b.dataset.id); if (!a) return;
    const url = URL.createObjectURL(new Blob([actIcs(a)], { type: 'text/calendar;charset=utf-8' })), l = document.createElement('a');
    l.href = url; l.download = (a.code || 'nekaba-activity') + '.ics'; document.body.appendChild(l); l.click(); l.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000); toast('افتح الملف لإضافته للتقويم ✓'); });
  on('maPastAll', () => { S.maPastAll = !S.maPastAll; softRender(); });
  const compRow = () => `<div data-comp style="margin:6px 0;padding:8px;border:1px dashed var(--line);border-radius:10px">
    <div class="row" style="gap:6px"><input class="input" style="flex:2" name="c_name" placeholder="اسم المرافق">
      <input class="input" style="flex:1" name="c_rel" placeholder="صلته"><input class="input" style="flex:1" name="c_age" inputmode="numeric" placeholder="السن"></div>
    <div class="row" style="gap:6px;margin-top:6px"><input class="input" style="flex:1" name="c_nid" inputmode="numeric" dir="ltr" placeholder="الرقم القومي (اختياري)">
      <input class="input" style="flex:1" name="c_phone" inputmode="tel" dir="ltr" placeholder="رقم الموبايل (اختياري)"></div></div>`;
  on('compAdd', () => { const box = $('#comps'); if (box.querySelectorAll('[data-comp]').length >= S.trip.max_companions) return toast('وصلت للحد الأقصى للمرافقين', true);
    box.insertAdjacentHTML('beforeend', compRow()); });
  const bkf = $('#bkf');
  if (bkf) bkf.onsubmit = async e => { e.preventDefault();
    const people = [...bkf.querySelectorAll('[name=fam]:checked')].map(c => ({ family_member_id: c.value }))
      .concat([...bkf.querySelectorAll('[data-comp]')].map(r => ({ full_name: r.querySelector('[name=c_name]').value.trim(),
        relation: r.querySelector('[name=c_rel]').value.trim() || 'مرافق', age: r.querySelector('[name=c_age]').value.trim(),
        national_id: r.querySelector('[name=c_nid]')?.value.trim() || '', phone: r.querySelector('[name=c_phone]')?.value.trim() || '' })).filter(x => x.full_name));
    const r = await busy(bkf.querySelector('[type=submit]'), () => call('ACT_BOOK', { activityId: S.trip.id, people }));
    if (!r.success) { $('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
    toast(r.booking.status === 'قائمة انتظار' ? 'المقاعد اكتملت — اتسجلت في قائمة الانتظار' : 'اتحجز ✓ ادفع خلال المهلة علشان يتأكد'); render(); };
  on('myCancel', async b => {
    const ok = await uiConfirm({ title: 'إلغاء حجز النشاط', msg: 'هل أنت متأكد من رغبتك في إلغاء حجزك في هذا النشاط وفق لائحة الاسترداد المعلنة؟', tone: 'bad', okText: 'تأكيد إلغاء الحجز' });
    if (!ok) return;
    const r = await busy(b, () => call('ACT_CANCEL_MY', { bookingId: b.dataset.id }));
    if (!r.success) return toast(r.message, true); toast(+r.refund ? `اتلغى — هيترد لك ${r.refund}` : 'اتلغى الحجز'); render(); });
  // ربط مقاعد «فرد أسرة N» بأفراد الأسرة المسجّلين (أسماء فقط — بلا أي أثر مالي)
  on('famLink', async b => {
    const r = await call('ACT_FAM_OPTIONS', { bookingId: b.dataset.id }); if (!r.success) return toast(r.message, true);
    const fam = r.family || [], seats = r.seats || [], mine = !location.hash.startsWith('#/actadmin');
    const opt = s0 => `<option value="">— غير مربوط —</option>${fam.map(f => `<option value="${f.id}"${f.id === s0.fid ? ' selected' : ''}>${esc(f.full_name)} · ${esc(f.relation)}${f.birth_date ? ' · ' + esc(String(f.birth_date).slice(0, 4)) : ''}</option>`).join('')}`;
    openModal(`<h3>👨‍👩‍👧 ربط أفراد الأسرة بالحجز</h3>
      <p class="muted" style="margin:0 0 8px">اختر لكل مقعد فرد الأسرة المسجّل. الربط يغيّر الأسماء فقط ولا يمس السعر أو الدعم.</p>
      ${fam.length ? '' : `<div class="alert warn">لا يوجد أفراد أسرة مسجّلون${mine ? ' في ملفك — أضفهم من «ملفي ← أسرتي» ثم ارجع هنا.' : ' في ملف العضو بعد. عند تحديث العضو لبياناته يمكن ربطهم.'}</div>`}
      <form id="flf" class="flk">${seats.map(s0 => `<label class="flk-r${s0.fid ? ' on' : ''}"><span class="flk-n">مقعد ${numAr(s0.seq)}<small>${esc(s0.fid ? s0.relation : s0.full_name)}</small></span>
        <select class="input" name="s${s0.seq}" data-seq="${s0.seq}">${opt(s0)}</select></label>`).join('')}
      <div id="ferr"></div><div class="acts"><button class="btn" type="submit">حفظ الربط</button>${fam.length ? '<button class="btn sec" type="button" id="flAuto">⚡ ربط تلقائي</button>' : ''}<button class="btn sec" type="button" data-close>إغلاق</button></div></form>`, m => {
      const fm = m.querySelector('form'), sels = [...fm.querySelectorAll('select')];
      sels.forEach(x => x.onchange = () => { if (x.value) sels.forEach(y => { if (y !== x && y.value === x.value) y.value = ''; });
        sels.forEach(y => y.closest('.flk-r').classList.toggle('on', !!y.value)); });
      const done = async n => { closeModal(); toast(n ? `تم ربط ${n} ✓` : 'لا تغيير'); S.myBk = null; S.trip = null; render(); };
      const au = m.querySelector('#flAuto'); if (au) au.onclick = async () => { const x = await busy(au, () => call('ACT_FAM_LINK', { bookingId: b.dataset.id, auto: true }));
        if (!x.success) return m.querySelector('#ferr').innerHTML = `<div class="alert bad">${esc(x.message)}</div>`; done(x.linked); };
      fm.onsubmit = async e => { e.preventDefault();
        const links = sels.map(x => ({ seq: +x.dataset.seq, fid: x.value })).filter(l => (seats.find(s0 => s0.seq === l.seq) || {}).fid !== (l.fid || null) && !(!l.fid && !(seats.find(s0 => s0.seq === l.seq) || {}).fid));
        const x = await busy(fm.querySelector('[type=submit]'), () => call('ACT_FAM_LINK', { bookingId: b.dataset.id, links }));
        if (!x.success) return m.querySelector('#ferr').innerHTML = `<div class="alert bad">${esc(x.message)}</div>`; done(x.linked); }; });
  });

  // ── المصايف ──
  app.querySelectorAll('[data-season]').forEach(c => c.onclick = () => { location.hash = '#/season/' + c.dataset.season; });
  const sumCall = async (b, action, extra, msg) => { const r = await busy(b, () => call(action, extra));
    if (!r.success) { toast(r.message, true); return null; } if (msg) toast(msg(r)); render(); return r; };
  const saf = $('#saf');
  if (saf) saf.onsubmit = async e => { e.preventDefault();
    const prefs = [...saf.querySelectorAll('[data-pref]')].map(r => ({ batch_id: r.querySelector('[name=batch_id]').value,
      resort_id: r.querySelector('[name=resort_id]').value, unit_type: r.querySelector('[name=unit_type]').value })).filter(p => p.batch_id);
    const fam = [...saf.querySelectorAll('[name=fam]:checked')].map(c => c.value);
    const r = await busy(saf.querySelector('[type=submit]'), () => call('SUM_APPLY', { seasonId: S.season.id, prefs, family_member_ids: fam }));
    if (!r.success) { $('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
    toast('اتقدّم الطلب ✓ رقم ' + r.application.app_no); render(); };
  on('sumWithdraw', async b => {
    const ok = await uiConfirm({ title: 'سحب طلب المصيف', msg: 'هل تريد سحب طلبك من موسم المصيف قبل إجراء التخصيص؟', tone: 'warn', okText: 'سحب الطلب' });
    if (ok) sumCall(b, 'SUM_WITHDRAW', { applicationId: b.dataset.id }, () => 'اتسحب الطلب');
  });
  on('sumApolMy', async b => {
    const reason = await uiPrompt({ title: 'الاعتذار عن تخصيص المصيف', msg: 'أدخل سبب الاعتذار (اختياري) وسيُحسب الاسترداد حسب اللائحة:', label: 'سبب الاعتذار', required: false, tone: 'warn', okText: 'تسجيل الاعتذار' });
    if (reason === null) return;
    sumCall(b, 'SUM_APOLOGIZE_MY', { applicationId: b.dataset.id, reason }, r => +r.refund ? `اتسجل الاعتذار — هيترد لك ${r.refund}` : 'اتسجل الاعتذار');
  });
  const swapForm = (id, admin) => {
    const s = S.season, units = s.resorts.flatMap(r => r.units.filter(u => u.active).map(u => ({ ...u, resort: r.name })));
    openModal(`<h3>طلب تبديل</h3><form id="swf">
      <label class="f"><span>النوع</span><select class="input" name="kind">${options(['تبديل فوج', 'تبديل وحدة', 'تبادل'], 'تبديل فوج', false)}</select></label>
      <label class="f"><span>الفوج المطلوب</span><select class="input" name="batch_id"><option value="">نفس الفوج</option>${s.batches.map(b => `<option value="${b.id}">${esc(b.name)}</option>`).join('')}</select></label>
      <label class="f"><span>الوحدة المطلوبة (اختياري)</span><select class="input" name="unit_id"><option value="">أي وحدة مناسبة</option>${units.map(u => `<option value="${u.id}">${esc(u.resort)} ${esc(u.code)} (${u.beds})</option>`).join('')}</select></label>
      <label class="f"><span>للتبادل: رقم طلب العضو الآخر (لازم يوافق)</span><input class="input" name="withAppNo" placeholder="مصيف-2027-00012"></label>
      <label class="f"><span>السبب</span><input class="input" name="reason"></label>
      <div id="ferr"></div><div class="acts"><button class="btn" type="submit">إرسال</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`, () => {
      $('#modal [data-close]').onclick = closeModal;
      $('#swf').onsubmit = async e => { e.preventDefault(); const d = formData(e.target);
        const r = await busy(e.target.querySelector('[type=submit]'), () => call(admin ? 'SUM_SWAP_REQUEST' : 'SUM_SWAP_REQUEST_MY', { applicationId: id, ...d }));
        if (!r.success) { $('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
        closeModal(); toast(d.kind === 'تبادل' ? 'اتبعت للعضو الآخر للموافقة ثم الإدارة' : 'اتبعت للإدارة للاعتماد'); render(); };
    }); };
  on('sumSwapMy', b => swapForm(b.dataset.id, false));
  on('swAccept', b => sumCall(b, 'SUM_SWAP_ACCEPT', { swapId: b.dataset.id, accept: b.dataset.v === '1' }, () => b.dataset.v === '1' ? 'وافقت — بانتظار اعتماد الإدارة' : 'اترفض'));

  // ── المنح ──
  const gaf = $('#gaf');
  if (gaf) {
    const sync = () => {
      const t = (S.grtTypes || []).find(x => x.code === gaf.type.value);
      $('#gother').hidden = gaf.who.value !== 'other';
      const rel = gaf.who.value === 'other' ? gaf.subject_relation.value : (gaf.who.selectedOptions[0]?.dataset.rel || 'العضو');
      const calc = calcGrantRate(t, rel, !!S.grtIsBoard);
      const ab = $('#grtAmtBox');
      if (ab) ab.innerHTML = calc ? `<div class="alert ok" style="margin:0">💰 <b>المبلغ المقرر لهذه الحالة: ${money(calc.amount)}</b></div>` : '';
      if (t) grtReqDocs(t.code, rel).then(docs => { const g = $('#gdocs'); if (g) g.innerHTML = grtDocsGuideHTML(docs, t.deadline_days); });
    };
    gaf.onchange = sync; sync();
    gaf.onsubmit = async e => { e.preventDefault(); const d = formData(gaf);
      const p = { type: d.type, event_date: d.event_date, notes: d.notes };
      if (d.who === 'other') Object.assign(p, { subject_name: d.subject_name, subject_relation: d.subject_relation });
      else if (d.who !== 'self') p.family_member_id = d.who;
      const r = await busy(gaf.querySelector('[type=submit]'), () => call('GRT_APPLY', p));
      if (!r.success) { $('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
      toast('اتقدّم الطلب ✓ رقم ' + r.request.req_no); S.coAt = 0; location.hash = '#/grants'; };
  }
  Care.bind(app);
  app.querySelectorAll('[data-gst]').forEach(b => b.onclick = () => { S.grtF = { status: b.dataset.gst || undefined }; render(); });
  const grtDo = async (b, action, extra, msg) => { const r = await busy(b, () => call(action, extra)); if (!r.success) return toast(r.message, true); S.coAt = 0; toast(msg); render(); };
  on('grtCancel', async b => {
    const ok = await uiConfirm({ title: 'إلغاء طلب المنحة', msg: 'هل تود إلغاء طلب المنحة المقدّم؟', tone: 'bad', okText: 'إلغاء الطلب' });
    if (ok) grtDo(b, 'GRT_CANCEL_MY', { requestId: b.dataset.id }, 'اتلغى الطلب');
  });

  bindDvb(app, on);
  // ── الأجهزة ──
  if(app.querySelector('.pj')) Pilgrimage.bind(app,Pilgrimage.visible());
  const devDo = async (b, action, extra, msg) => { const r = await busy(b, () => call(action, extra)); if (!r.success) return toast(r.message, true); toast(msg); render(); };
  app.querySelectorAll('form[data-devorder]').forEach(f => f.onsubmit = e => { e.preventDefault();
    devDo(f.querySelector('button'), 'DEV_ORDER', { itemId: f.dataset.devorder, ...formData(f) }, 'اتسجل الحجز ✓ — المسئول هيأكد معاك'); });
  on('pjCancel',async b=>{
    const row=S.pjMine.find(x=>x.id===b.dataset.id);
    if(row&&await uiConfirm('إلغاء طلب حجز '+row.title+'؟'))devDo(b,'DEV_PJ_CANCEL',{bookingId:row.id,offerId:row.offer_id},'تم الإلغاء');
  });
  on('devCancel', async b => {
    const ok = await uiConfirm({ title: 'إلغاء حجز العرض / الجهاز', msg: 'هل تود إلغاء حجزك من هذا العرض؟', tone: 'bad', okText: 'إلغاء الحجز' });
    if (ok) devDo(b, 'DEV_CANCEL_MY', { orderId: b.dataset.id }, 'اتلغى');
  });

  // ── التقارير ومركز التقارير المؤسسية ──

  on('install', async () => {
    if (!installEvt) return toast(isIOS() ? 'من Safari: زر المشاركة ⬆️ ← «إضافة إلى الشاشة الرئيسية»' : installed() ? 'المنصة مثبّتة على هذا الجهاز ✓ افتحها من أيقونتها' : 'افتح قائمة المتصفح ⋮ ← «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية»');
    installEvt.prompt(); const ch = await installEvt.userChoice; installEvt = null; if (ch && ch.outcome === 'accepted') markInstalled(); render(); });
  // ── الأخبار ──
  const newsOpen = n => openModal(newsForm(n), () => {
    $('#modal [data-close]').onclick = closeModal;
    $('#nwf').onsubmit = async e => { e.preventDefault();
      const r = await busy(e.target.querySelector('[type=submit]'), () => call('NEWS_SAVE', { news: { ...formData(e.target), id: n && n.id } }));
      if (!r.success) { $('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
      closeModal(); S.newsAt = 0; toast(n ? 'اتحفظ ✓' : 'اتنشر ✓ ووصل إشعار للأعضاء'); render(); }; });
  on('newsNew', () => newsOpen(null));
  on('newsEdit', b => newsOpen(S.news.find(x => x.id === b.dataset.id)));
  on('newsHide', b => busy(b, () => call('NEWS_HIDE', { id: b.dataset.id, show: b.dataset.show === '1' })).then(r => { if (!r.success) return toast(r.message, true); S.newsAt = 0; render(); }));

  // ── المزايا ──

  // ── المالية ──
  app.querySelectorAll('[data-chqmv]').forEach(b => b.onclick = ev => {
    ev.stopPropagation();
    if (!S.chqReorder || !Array.isArray(S.chqOrderIds)) return;
    const [dir, id] = b.dataset.chqmv.split(':');
    const vis = gridView('chq').map(c => c.id);
    const vi = vis.indexOf(id), tvi = dir === 'up' ? vi - 1 : vi + 1;
    if (vi < 0 || tvi < 0 || tvi >= vis.length) return;
    const i1 = S.chqOrderIds.indexOf(vis[vi]), i2 = S.chqOrderIds.indexOf(vis[tvi]);
    if (i1 < 0 || i2 < 0) return;
    [S.chqOrderIds[i1], S.chqOrderIds[i2]] = [S.chqOrderIds[i2], S.chqOrderIds[i1]];
    if (G.chq) {
      G.chq.rows = orderedCheques();
      const tb = document.querySelector('[data-gb="chq"]');
      if (tb) { tb.innerHTML = gridRows('chq'); bindPage(true); }
    }
  });

  // ── طلبات الصرف واستخراج الشيكات (FIN_PAY_*) ──

  on('benView', b => {
    const x = (S._benItems || [])[+b.dataset.bidx]; if (!x) return;
    if (!isStaff() || location.hash.startsWith('#/mybenefits')) {
      const yr = String(x.date || '').slice(0, 4), t = memBenText(x);
      const sameYr = (S._benItems || []).filter(y => String(y.date || '').slice(0, 4) === yr);
      return openModal(`<h3>${KIND_ICON[x.kind] || '🎁'} ${esc(x.category)}</h3>
        <div class="ben-mv"><b>${money(x.amount)}</b><span>📅 ${dt(x.date)}</span></div>
        <div style="display:grid;gap:6px;margin-top:8px">
          ${t ? kvh('التفاصيل', esc(t)) : ''}
          ${kvh('استفاداتك في ' + esc(yr), `${numAr(sameYr.length)} ميزة بإجمالي ${money(sameYr.reduce((a, y) => a + +y.amount, 0))}`)}
          ${kvh('ترتيبها بين استفاداتك', `رقم ${numAr((S._benItems || []).length - (S._benItems || []).indexOf(x))} من ${numAr((S._benItems || []).length)}`)}
        </div>
        <div class="muted" style="font-size:12.5px;margin-top:10px">لأي استفسار عن هذه الميزة تواصل مع اللجنة النقابية من «الشكاوى والمقترحات».</div>
        <div class="acts"><a class="btn sec" href="#/tickets" style="text-decoration:none;text-align:center">💬 استفسار</a><button class="btn sec" type="button" data-close>إغلاق</button></div>`, m => {
        m.querySelector('[data-close]').onclick = closeModal; m.querySelector('a').onclick = closeModal; });
    }
    openModal(`<h3>${KIND_ICON[x.kind] || '🎁'} تفاصيل الميزة الكاملة</h3>
      <div style="display:grid;gap:6px">
        ${kvh('البند', `<b>${esc(x.category)}</b>`)}
        ${kvh('نوع الميزة', `<span class="pill">${esc(x.kind)}</span>`)}
        ${kvh('القيمة', `<b style="font-size:17px;color:var(--brand)">${money(x.amount)}</b>`)}
        ${kvh('التاريخ', dt(x.date))}
        ${kvh('المصدر', esc(x.source === 'MyNekaba' ? 'سجل سابق (مستورد في Supabase)' : x.source))}
        ${x.basis ? kvh('السند / المرجع', esc(x.basis)) : ''}
        ${x.ref ? kvh('الكود المرجعي', `<span class="dt">${esc(x.ref)}</span>`) : ''}
        ${x.board_role ? kvh('الصفة وقت الصرف', esc(x.board_role)) : ''}
        ${x.union_org ? kvh('التبعية النقابية', esc(x.union_org)) : ''}
        ${x.notes ? kvh('الملاحظات والتفاصيل', esc(x.notes)) : ''}
      </div>
      <div class="acts"><button class="btn sec" type="button" data-close>إغلاق</button></div>`, m => {
      m.querySelector('[data-close]').onclick = closeModal;
    });
  });

  // ── المرحلتان 35 و 36: إقفال الفترات، مستندات بوابة العضو، الشكاوى، وطلبات التفعيل ──
  on('secSwitch', () => { const sp = sectionPages(), h = location.hash || ''; if (!sp.length) return;
    const inSec = sp.some(n => h.startsWith(n[0])), first = sp.find(n => n[0] !== '#/inbox') || sp[0];
    location.hash = inSec ? '#/home' : first[0]; toast(inSec ? 'تطبيق العضو' : secTitle()); });
  on('viewSwitch', () => { if (!isStaff() && S.kind === 'staff' && adminLocked()) { setAdminLock(false); logout(); return toast('للأمان: مرّت ساعة بدون نشاط. سجّل الدخول تاني لفتح لوحة الإدارة.', true); }
    S.viewAs = isStaff() ? 'member' : ''; try { localStorage.setItem('erp_view', S.viewAs); } catch (_) {}
    S.mySumAt = 0; S.trackAt = 0; location.hash = isStaff() ? '#/dash' : '#/home'; render(); toast(isStaff() ? 'لوحة الإدارة' : 'تطبيق العضو'); });
  on('prtMemberCert', () => { if (S.me && S.me.profile) printDoc(memberCertHTML(S.me.profile)); });
  on('walYear', b => { S.walY = b.dataset.y; S.walM = null; softRender(); });
  on('walPt', b => { if (b.dataset.y) S.walY = b.dataset.y, S.walM = null; else S.walM = S.walM === +b.dataset.i ? null : +b.dataset.i; softRender(); });
  on('prtMemberBen', async () => {
    const r = await call('BEN_MY');
    if (!r.success) return toast(r.message, true);
    printDoc(memberBenefitsPrintHTML(S.me.profile, r.benefits));
  });
  const tktf = $('#tktf');
  if (tktf) tktf.onsubmit = async e => {
    e.preventDefault();
    const r = await busy(tktf.querySelector('[type=submit]'), () => call('TKT_CREATE', formData(tktf)));
    if (!r.success) { $('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
    toast(`تم إرسال رسالتك برقم ${r.ticket_no} ✓`); render();
  };

  const pw = $('#pw');
  if (pw) pw.onsubmit = async e => { e.preventDefault();
    const r = await busy(pw.querySelector('button'), () => call('CHANGE_PASSWORD', formData(pw)));
    if (!r.success) { $('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
    toast('اتغيرت كلمة المرور ✓ — وأُغلقت جلساتك على الأجهزة الأخرى'); S.me.mustChange = false; location.hash = '#/admin'; };
  if (ADM.bind.bindPage) ADM.bind.bindPage({ gridOnly, app, on, pr, pid, swapForm, sumCall, grtDo, devDo });   // ربط عناصر الشاشات الإدارية (حزمة الإدارة)
}

// جسر للوحدات المنفصلة (الدليل الطبي js/medical.js)
window.NKB = { ppName, call, esc, toast, numAr, openModal, closeModal, busy, formData, S, rerender: () => render(), srchScore, pagerHTML, bindPager, pgClamp, PG_SIZE, dt, cardQRInto, erpDoc, printDoc, todayEg };
function scrollPageToTop() {
  window.scrollTo(0, 0);
  if (document.scrollingElement) document.scrollingElement.scrollTop = 0;
  document.querySelectorAll('.main,.content').forEach(e => e.scrollTop = 0);
}
window.addEventListener('hashchange', () => {
  document.body.classList.remove('drawer-open');
  closeDP();
  if (dlgState) closeDlg(null);
  if (!$('#modal').hidden) closeModal();
  // الانتقال لتبويب/صفحة أخرى يبدأ من أعلى الصفحة (لا عند تغيير مرشحات نفس الصفحة)
  const base = (location.hash || '').split('?')[0], top = base !== lastRoute; lastRoute = base;
  if (top) scrollPageToTop();
  Promise.resolve(render()).finally(() => { if (top) requestAnimationFrame(scrollPageToTop); });
});
let lastRoute = (location.hash || '').split('?')[0];
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
boot();
window.__erp = { S, call, grantRequestHTML, printDoc, closeModal };   // للاختبار الآلي ومعاينة النماذج
