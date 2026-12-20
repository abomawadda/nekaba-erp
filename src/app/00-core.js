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
const ADMIN_VER = '__ADMIN_VER__';   // بصمة web/js/admin.js — يملؤها build_app.py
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
