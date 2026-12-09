// نقابتي (منصة النقابة) — الواجهة (بلا إطار عمل). كل اتصال عبر call(action, payload).
(() => {
'use strict';
const C = window.ERP_CONFIG;
const $ = (s, el = document) => el.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const S = { token: null, me: null, lists: {}, kind: null };
try { S.token = localStorage.getItem('erp_token') || sessionStorage.getItem('erp_token'); S.kind = localStorage.getItem('erp_kind') || sessionStorage.getItem('erp_kind'); S.viewAs = localStorage.getItem('erp_view') || ''; } catch (_) {}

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

// تذييل موحّد: الحقوق ورقم الإصدار (من config.js)
const appFoot = () => `<footer class="app-foot">${esc(C.COPYRIGHT || '')}<span>·</span>الإصدار ${esc(C.APP_VERSION || '')}</footer>`;

// ── العمل دون إنترنت: آخر نسخة من بيانات «القراءة» تُحفظ على الجهاز وتُعرض عند الانقطاع.
// العمليات (حفظ/اعتماد/دفع…) لا تُنفَّذ دون اتصال إطلاقاً — كل منطق مالي يبقى على الخادم.
const OC_PFX = 'erp_oc:';
const OC_WRITE = /SAVE|UPDATE|DELETE|DEL_|_DEL|ADD|APPROVE|REJECT|CREATE|SET|SUBMIT|POST|PAY|LOGIN|LOGOUT|STATUS|REACT|SEND|CANCEL|ISSUE|VOID|CLOSE|OPEN|UPLOAD|IMPORT|RESET|CHANGE|REGISTER|BATCH|TOGGLE|MARK|ASSIGN|REQUEST|VERIFY|PIN|PASS|READ|SEEN|REMOVE|RESTORE|MOVE|EDIT|GRANT|REVOKE|ARCHIVE/;
const ocKey = (a, p) => OC_PFX + a + ':' + JSON.stringify(p || {});
function ocClear() { try { Object.keys(localStorage).filter(k => k.startsWith(OC_PFX)).forEach(k => localStorage.removeItem(k)); } catch (_) {} }
function ocPut(k, r) {
  const v = JSON.stringify({ t: Date.now(), r }); if (v.length > 400000) return;
  try { localStorage.setItem(k, v); } catch (_) { ocClear(); try { localStorage.setItem(k, v); } catch (__) {} }
}
async function call(action, payload = {}) {
  let r, net = true;
  const read = !OC_WRITE.test(action) && !!S.token;
  try {
    const res = await fetch(C.API, { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, payload, token: S.token }) });
    r = await res.json();
  } catch (_) { net = false; }
  if (!net) {
    if (read) { try { const c = JSON.parse(localStorage.getItem(ocKey(action, payload)) || 'null'); if (c && c.r) { netState(false); return Object.assign({}, c.r, { offline: true, cachedAt: c.t }); } } catch (_) {} }
    netState(false);
    return { success: false, offline: true, message: read ? 'لا يوجد اتصال بالإنترنت، وهذه الصفحة لم تُفتح من قبل على هذا الجهاز.' : 'لا يوجد اتصال بالإنترنت — لا يمكن تنفيذ هذه العملية الآن. ستعمل فور عودة الاتصال.' };
  }
  netState(true);
  if (r && r.expired) { ocClear(); logout(true); }
  if (r && r.success && /^LOGIN_/.test(action)) ocClear();
  if (r && r.success && read) ocPut(ocKey(action, payload), r);
  if (r && r.success && r.token && !/^LOGIN_/.test(action)) { let rem = true; try { rem = !!localStorage.getItem('erp_token'); } catch (_) {} saveSession(r.token, S.kind, rem); }
  return r || { success: false, message: 'رد غير متوقع.' };
}
// شريط حالة الاتصال + تحديث تلقائي عند العودة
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
    st.setItem('erp_token', token); st.setItem('erp_kind', kind); other.removeItem('erp_token'); other.removeItem('erp_kind'); } catch (_) {}
}
function logout(expired) {
  S.token = null; S.me = null;
  ocClear(); if (!expired && window.nkDraftsClear) nkDraftsClear();   // انتهاء الجلسة لا يمسح ما كتبه المستخدم
  try { localStorage.removeItem('erp_token'); sessionStorage.removeItem('erp_token'); localStorage.removeItem('erp_view'); } catch (_) {} S.viewAs = '';
  if (expired) { toast('انتهت الجلسة. سجّل الدخول تاني — ما كتبته محفوظ.', true); try { if (!/^#\/login/.test(location.hash)) sessionStorage.setItem('nk_back', location.hash); } catch (_) {} }
  location.hash = '#/login'; render();
}

// ── خروج تلقائي لحسابات الإدارة بعد ساعة بلا نشاط (مشترك بين التبويبات عبر localStorage) ──
const IDLE_MS = 60 * 60 * 1000;
const touchActivity = () => { try { localStorage.setItem('erp_last_act', String(Date.now())); } catch (_) {} };
const lastActivity = () => { try { return +localStorage.getItem('erp_last_act') || Date.now(); } catch (_) { return Date.now(); } };
let _actT = 0;
['pointerdown', 'keydown', 'scroll', 'touchstart'].forEach(ev => addEventListener(ev, () => { const n = Date.now(); if (n - _actT > 15000) { _actT = n; touchActivity(); } }, { passive: true }));
if (S.token && S.kind === 'staff' && Date.now() - lastActivity() > IDLE_MS) { S.token = null; try { localStorage.removeItem('erp_token'); } catch (_) {} }
setInterval(() => { if (S.token && S.kind === 'staff' && Date.now() - lastActivity() > IDLE_MS) { touchActivity(); logout(); toast('تم تسجيل الخروج تلقائياً لعدم النشاط ساعة.', true); } }, 60000);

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
const ORGS = ['النقابة العامة', 'نقابة مستقلة', 'غير منضم'];
const STATES = ['نشط', 'موقوف', 'إجازة بدون أجر', 'نقل', 'معاش', 'استقالة', 'وفاة', 'انتهاء'];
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
const dtHTML = s => esc(s);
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
const purposeLabel = (purpose, notes) => (_dedupParts([purpose, notes].filter(Boolean).join(' — '))[0] || '').slice(0, 70);
const purposeExtra = (purpose, notes) => _dedupParts([purpose, notes].filter(Boolean).join(' — ')).slice(1).join(' — ').slice(0, 75);
const purposeCell = (purpose, notes) => { const m = purposeLabel(purpose, notes), x = purposeExtra(purpose, notes);
  return `<b>${esc(m || '—')}</b>${x ? `<div class="pur-x">${esc(x)}</div>` : ''}`; };
const relIcon = r => ({ 'ابن': '👦', 'ابنة': '👧', 'زوج': '👨', 'زوجة': '👩', 'أب': '👴', 'أم': '👵', 'حفيد': '🧒', 'حفيدة': '🧒' }[r] || '🧑');
const ageOf = d => { if (!d) return ''; const b = new Date(d), n = new Date(); let a = n.getFullYear() - b.getFullYear();
  if (n < new Date(n.getFullYear(), b.getMonth(), b.getDate())) a--; return a >= 0 ? a + ' سنة' : ''; };
const listOpts = (key, fallback = []) => (S.lists[key] ? S.lists[key].map(x => x.value) : fallback);
const options = (arr, sel, blank = true) => (blank ? '<option value="">— اختر —</option>' : '') +
  arr.map(v => `<option ${v === sel ? 'selected' : ''}>${esc(v)}</option>`).join('');
const can = p => !!(S.me && S.me.perms && p in S.me.perms);
const isStaff = () => S.kind === 'staff' && S.viewAs !== 'member';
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
const uiAlert = (msg, o = {}) => uiDialog({ mode: 'alert', ...(typeof msg === 'object' ? msg : { msg, ...o }) });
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
  ['booking_open', 'booking_close'], ['election_date', 'start_date'], ['election_date', 'approval_date'], ['hire_date', 'retirement_date'], ['effectiveDate', 'expectedReturn'], ['bmfrom', 'bmto']];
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
function enhanceUI(root = document) {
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
function closeModal() { closeDP(); const m = $('#modal'); m.hidden = true; m.className = 'modal'; m.innerHTML = ''; }
const formData = el => Object.fromEntries([...el.querySelectorAll('[name]')].map(i =>
  [i.name, i.type === 'checkbox' ? i.checked : i.value.trim()]));
async function busy(btn, fn) { btn.disabled = true; try { return await fn(); } finally { btn.disabled = false; } }

// ───────── الدخول ─────────
// ── بوابة الدخول الموحدة (نفس نمط الكتب ورعايتي): اختيار الفئة ثم الدخول أو التسجيل ──
const APP_NAME = C.APP_NAME || 'نقابتي', APP_SLOGAN = C.APP_SLOGAN || 'نقابتك معاك… في كل خطوة';
const ENTRY = {
  emp: { ic: '👔', t: 'المصرية للاتصالات', s: 'أعضاء النقابة العامة والمستقلة', id: 'الرقم الوظيفي', ph: 'مثال: 97117' },
  retiree: { ic: '🧓', t: 'المعاشات', s: 'المحالون للمعاش والمستقيلون', id: 'الرقم الوظيفي أو رقم العضوية', ph: '97117 أو G-2026-00001', reg: true, org: 'آخر جهة عمل / سنترال', orgReq: true },
  outsource: { ic: '🏢', t: 'التعهيد', s: 'العاملون بشركات التعهيد', id: 'رقم العضوية', ph: 'G-2026-00001', reg: true, org: 'الشركة', orgReq: true, orgList: ['Tedata', 'IBS', 'Proserve', 'عقود يومية'] },
  guest: { ic: '🤝', t: 'الزوار', s: 'غير الأعضاء — الفعاليات فقط', id: 'رقم العضوية', ph: 'G-2026-00001', reg: true, org: 'جهة العمل (اختياري)' },
};
const loginKind = id => /[^\d\s]/.test(toEnDigits(String(id || '').trim())) ? 'staff' : 'member';
// ── رسوم الأشخاص: مكتبة Avataaars (DiceBear، مجانية للاستخدام التجاري) مولَّدة مسبقاً في web/img/av ──
const LG_PEOPLE = Object.fromEntries([['emp', 'man'], ['retiree', 'oldman'], ['outsource', 'worker'], ['guest', 'guest']].map(([k, f]) => [k, `<img src="img/av/${f}.svg" alt="">`]));
const LG_ICONS = {
  grant: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="8" width="18" height="13" rx="2"/><path d="M12 8v13M3 12h18M12 8S9.5 3 7 4.5 8.5 8 12 8zm0 0s2.5-5 5-3.5S15.5 8 12 8z"/></svg>',
  trip: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3 18c2.5 0 2.5-1.5 5-1.5s2.5 1.5 5 1.5 2.5-1.5 5-1.5 2 1 3 1.3"/><path d="M12 14V4l6 4-6 2"/><path d="M6 14h12"/></svg>',
  book: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3 5.5C5.5 4 9 4 12 6c3-2 6.5-2 9-.5V19c-2.5-1.5-6-1.5-9 .5-3-2-6.5-2-9-.5z"/><path d="M12 6v13.5"/></svg>',
  care: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20s-7.5-4.4-7.5-10A4.3 4.3 0 0 1 12 7.3 4.3 4.3 0 0 1 19.5 10c0 5.6-7.5 10-7.5 10z"/><path d="M12 10.5v5M9.5 13h5"/></svg>',
};
// ── «مرحباً بعودتك»: يُحفظ على هذا الجهاز فقط (عند «تذكرني») الرقم الوظيفي والموبايل والاسم الأول ⇒ الدخول التالي بآخر 4 أرقام فقط ──
const LG_KEY = 'erp_last_member';
const lgSaved = () => { try { const v = JSON.parse(localStorage.getItem(LG_KEY) || 'null'); return v && v.id && v.mobile ? v : null; } catch (_) { return null; } };
const lgGreet = () => { const h = new Date().getHours(); return h < 12 ? ['صباح الخير', '☀️'] : h < 18 ? ['مساء الخير', '🌤️'] : ['مساء الخير', '🌙']; };
const LG_SLIDES = [['grant', 'المنح والمزايا', 'قدّم طلب منحتك وتابعها حتى الصرف'], ['trip', 'الرحلات والمصايف', 'احجز مكانك وتابع دورك أولاً بأول'], ['book', 'الكتب بالتقسيط', 'اطلب كتبك وتابع أقساطك بسهولة'], ['care', 'رعايتي الطبية', 'الدليل الطبي وخصومات الأعضاء']];
function loginView() {
  if (!S.lgTab && lgSaved()) S.lgTab = 'quick';
  const t = S.lgTab || 'pick'; if (t === 'quick') return loginQuickView();
  const _t = t, c = ENTRY[t], mode = S.lgMode || 'login';
  const hero = `<aside class="lg-hero"><div class="lg-brand"><img src="img/logo-union.png" alt=""><div><b>${esc(APP_NAME)}</b><small>${esc(C.ORG_NAME)}</small></div></div>
    <h1 class="slogan">${esc(APP_SLOGAN)}</h1>
    <ul class="lg-feat"><li>🎁 المنح والمزايا</li><li>🚌 الرحلات والأنشطة والمصايف</li><li>📚 الكتب بالتقسيط</li><li>🩺 الرعاية الطبية «رعايتي»</li></ul>
    <small class="lg-foot">بوابة واحدة للأعضاء والمعاشات والتعهيد والزوار</small></aside>`;
  let body;
  const [gr, gi] = lgGreet();
  if (t === 'pick') body = `<div class="lg-ttl"><h2>${gr} ${gi}</h2><p>أهلاً بك في بوابة أعضاء النقابة</p></div>
    <div class="lg-slides" aria-hidden="true">${LG_SLIDES.map((x, i) => `<div class="lg-slide${i ? '' : ' on'}"><i class="lg-ic">${LG_ICONS[x[0]]}</i><span><b>${x[1]}</b><small>${x[2]}</small></span></div>`).join('')}
      <div class="lg-dots">${LG_SLIDES.map((_, i) => `<s class="${i ? '' : 'on'}"></s>`).join('')}</div></div>
    <button type="button" class="lg-cta" data-lg="emp"><i class="lg-ppl lg-ppl-cta">${LG_PEOPLE.emp}</i><span style="flex:1"><b>دخول الأعضاء</b><small>العاملون بالمصرية للاتصالات</small></span><i>←</i></button>
    <div class="lg-sep"><span>فئات أخرى · دخول أو تسجيل جديد</span></div>
    <div class="lg-cats">${['retiree', 'outsource', 'guest'].map(k => `<button type="button" class="lg-cat" data-lg="${k}"><i class="lg-ppl">${LG_PEOPLE[k]}</i><span><b>${ENTRY[k].t}</b></span></button>`).join('')}</div>`;
  else {
    const isAdm = t === 'adm', head = isAdm ? { ic: '⚙️', t: 'دخول الإدارة', s: 'اسم المستخدم وكلمة المرور' } : c;
    const tabs = c && c.reg ? `<div class="lg-seg"><button type="button" data-lgm="login" class="${mode === 'login' ? 'on' : ''}">دخول</button><button type="button" data-lgm="register" class="${mode === 'register' ? 'on' : ''}">تسجيل جديد</button></div>` : '';
    const top = isAdm ? `<div class="lg-adm-hd"><i class="lg-adm-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l7 3v5c0 4.5-3 8.3-7 10-4-1.7-7-5.5-7-10V6z"/><rect x="9" y="10.5" width="6" height="5" rx="1"/><path d="M10.5 10.5V9a1.5 1.5 0 0 1 3 0v1.5"/></svg></i>
      <span><b>دخول الإدارة</b><small>للمشرفين وأعضاء اللجنة المصرّح لهم فقط</small></span><button type="button" data-lg="pick" aria-label="رجوع">→ رجوع</button></div>` : `<div class="lg-chosen"><i${LG_PEOPLE[t] ? ' class="lg-ppl"' : ''}>${LG_PEOPLE[t] || head.ic}</i><span><b>${head.t}</b></span><button type="button" data-lg="pick">تغيير ↩</button></div>${tabs}`;
    if (c && c.reg && mode === 'register') body = top + `<div class="lg-note">✨ التسجيل مرة واحدة — يظهر لك <b>رقم عضوية</b> تدخل به بعد ذلك مع آخر 4 أرقام من القومي أو الموبايل.</div>
      <form id="rf" novalidate>
        <label class="f"><span>الاسم ثلاثياً على الأقل</span><input class="input" name="name" required autocomplete="name"></label>
        <label class="f"><span>الرقم القومي (14 رقماً)</span><input class="input" name="nationalId" inputmode="numeric" maxlength="14" required dir="ltr" data-digits></label>
        <label class="f"><span>رقم الموبايل</span><input class="input" name="mobile" inputmode="tel" maxlength="11" required dir="ltr" placeholder="01xxxxxxxxx" data-digits></label>
        <label class="f"><span>${esc(c.org)}</span>${c.orgList ? `<select class="input" name="org" required>${options(c.orgList, '')}</select>` : `<input class="input" name="org" ${c.orgReq ? 'required' : ''}>`}</label>
        <div id="lerr" aria-live="polite"></div><button class="btn block gold" type="submit">إنشاء الحساب</button></form>`;
    else body = top + `<form id="lf" novalidate>
        <label class="f"><span>${isAdm ? 'اسم المستخدم' : esc(c.id)}</span><input class="input" name="id" id="lfId" autocomplete="username" autocapitalize="none" spellcheck="false" dir="ltr" placeholder="${isAdm ? 'username' : esc(c.ph)}" required></label>
        <label class="f"><span>${isAdm ? 'كلمة المرور' : 'آخر 4 أرقام من الرقم القومي'}</span>
          <div class="pw-wrap"><input class="input" name="secret" id="lfSec" type="password" autocomplete="current-password" required placeholder="••••" ${isAdm ? '' : 'inputmode="numeric" maxlength="4"'}>
          <button type="button" class="pw-eye" id="lfEye" aria-label="إظهار" title="إظهار / إخفاء">👁</button></div>${isAdm ? '<small class="lg-caps" id="lfCaps" hidden>⇪ زر الأحرف الكبيرة (Caps Lock) مفعّل</small>' : ''}</label>
        ${isAdm ? '' : `<label class="f"><span>رقم الموبايل المسجّل${t === 'emp' || t === 'retiree' ? '' : ' (للأعضاء)'}</span><input class="input" name="mobile" id="lfMob" inputmode="tel" maxlength="13" dir="ltr" placeholder="01xxxxxxxxx" autocomplete="tel"></label>`}
        ${isAdm ? `<label class="f" id="lfOtpBox" hidden><span>🔐 رمز التحقق (6 أرقام من تطبيق المصادقة)</span><input class="input" name="otp" id="lfOtp" inputmode="numeric" autocomplete="one-time-code" maxlength="6" dir="ltr" placeholder="123456"></label>` : ''}
        <label class="lf-rem"><input type="checkbox" name="remember" checked> تذكرني على هذا الجهاز</label>
        <div id="lerr" aria-live="polite"></div><button class="btn block" type="submit" id="lfBtn">دخول</button></form>
      ${t === 'emp' ? '<div class="lf-help"><button type="button" class="btn sm sec" id="actvBtn">🔑 لا تستطيع الدخول؟ اطلب تفعيل حسابك</button></div>' : ''}`;
  }
  return `<div class="login lg2"><button type="button" class="theme-btn lg-theme" data-theme-btn title="المظهر: ${window.nkTheme ? nkTheme.name() : ''} — اضغط للتغيير">${window.nkTheme ? nkTheme.icon() : '🌓'}</button>${hero}<main class="lg-panel"><div class="lg-mob"><img src="img/logo-union.png" alt=""><b>${esc(APP_NAME)}</b><small class="slogan">${esc(APP_SLOGAN)}</small></div>
    <div class="box">${body}<div class="lg-trust">🔒 دخول آمن ومشفّر · بياناتك محمية ولا تُشارك</div></div><div class="lg-credit">${esc(C.ORG_NAME)}</div>${appFoot()}${t === 'pick' ? '<button type="button" class="lg-admin" data-lg="adm">دخول الإدارة</button>' : ''}</main></div>`;
}
function loginQuickView() {
  const v = lgSaved(), [gr, gi] = lgGreet(), nm = v.name || 'عضو النقابة';
  return `<div class="login lg2 lg-q"><button type="button" class="theme-btn lg-theme" data-theme-btn title="المظهر">${window.nkTheme ? nkTheme.icon() : '🌓'}</button>
  <main class="lg-panel"><div class="lg-mob"><img src="img/logo-union.png" alt=""><b>${esc(APP_NAME)}</b></div>
    <div class="box"><div class="lg-me"><div class="lg-av"><img src="${esc(v.av || 'img/av/man.svg')}" alt=""></div><small>${gr} ${gi}</small><h2>مرحباً بعودتك، ${esc(nm)}</h2>
      <p>الرقم الوظيفي <b dir="ltr">${esc(v.id)}</b> · الموبايل المنتهي بـ <b dir="ltr">${esc(String(v.mobile).slice(-3))}</b></p></div>
      <form id="lf" novalidate><input type="hidden" name="id" value="${esc(v.id)}"><input type="hidden" name="mobile" value="${esc(v.mobile)}">
        <label class="f lg-pin"><span>آخر 4 أرقام من رقمك القومي</span><input class="input" name="secret" id="lfSec" type="password" inputmode="numeric" maxlength="4" autocomplete="current-password" placeholder="• • • •" required></label>
        <input type="checkbox" name="remember" checked hidden>
        <div id="lerr" aria-live="polite"></div><button class="btn block" type="submit" id="lfBtn">دخول</button></form>
      <button type="button" class="lg-other" data-lgforget>ليس أنت؟ الدخول بحساب آخر</button>
      <div class="lg-trust">🔒 دخول آمن ومشفّر · بياناتك محمية ولا تُشارك</div></div>
    <div class="lg-credit">${esc(C.ORG_NAME)}</div>${appFoot()}</main></div>`;
}
function bindLogin() {
  const app = $('#app');
  clearInterval(S.lgSlideT); const sl = app.querySelectorAll('.lg-slide'), dots = app.querySelectorAll('.lg-dots s');
  if (sl.length && !matchMedia('(prefers-reduced-motion: reduce)').matches) { let k = 0; S.lgSlideT = setInterval(() => { if (!document.body.contains(sl[0])) return clearInterval(S.lgSlideT); sl[k].classList.remove('on'); dots[k].classList.remove('on'); k = (k + 1) % sl.length; sl[k].classList.add('on'); dots[k].classList.add('on'); }, 3200); }
  const fg = app.querySelector('[data-lgforget]'); if (fg) fg.onclick = () => { try { localStorage.removeItem(LG_KEY); } catch (_) {} S.lgTab = 'emp'; S.lgMode = 'login'; render(); };
  const q = S.lgTab === 'quick', qs = q && $('#lfSec'); if (qs) { setTimeout(() => qs.focus(), 80); qs.oninput = () => { qs.value = toEnDigits(qs.value).replace(/\D/g, '').slice(0, 4); if (qs.value.length === 4) $('#lf').requestSubmit(); }; }
  if (S.lgPrefill && $('#lfId')) { $('#lfId').value = S.lgPrefill; $('#lfId').dispatchEvent(new Event('input')); S.lgPrefill = null; }
  app.querySelectorAll('[data-lg]').forEach(b => b.onclick = () => { S.lgTab = b.dataset.lg; S.lgMode = 'login'; render(); });
  app.querySelectorAll('[data-lgm]').forEach(b => b.onclick = () => { S.lgMode = b.dataset.lgm; render(); });
  const t = S.lgTab === 'quick' ? 'emp' : S.lgTab || 'pick', sec = $('#lfSec'), idIn = $('#lfId');
  if (idIn) setTimeout(() => idIn.focus(), 50);
  const caps = $('#lfCaps'); if (caps && sec) ['keydown', 'keyup'].forEach(ev => sec.addEventListener(ev, e => { if (e.getModifierState) caps.hidden = !e.getModifierState('CapsLock'); }));
  const eye = $('#lfEye'); if (eye) eye.onclick = () => { const show = sec.type === 'password'; sec.type = show ? 'text' : 'password'; eye.textContent = show ? '🙈' : '👁'; };
  const rf = $('#rf');
  if (rf) rf.onsubmit = async e => {
    e.preventDefault(); const d = formData(rf); d.nationalId = toEnDigits(d.nationalId); d.mobile = toEnDigits(d.mobile);
    const r = await busy(rf.querySelector('[type=submit]'), () => call('GUEST_REGISTER', { ...d, category: t }));
    if (!r.success) { $('#lerr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
    S.lgMode = 'login'; render();
    setTimeout(() => { const i = $('#lfId'); if (i) i.value = r.memberNo; }, 0);
    uiDialog({ mode: 'alert', title: r.exists ? 'لديك حساب بالفعل' : '✅ تم إنشاء حسابك', msg: `رقم عضويتك: ${r.memberNo}\nاحفظه — تدخل به مع آخر 4 أرقام من القومي أو الموبايل.` });
  };
  const ab = $('#actvBtn');
  if (ab) ab.onclick = () => openModal(`<h3>🔑 طلب تفعيل حساب عضو (تحديث الرقم القومي والموبايل)</h3>
    <p class="muted" style="font-size:13px">إذا لم يكن رقمك القومي مسجّلاً بقاعدة بيانات اللجنة بعد، أرسل بياناتك ليتم التحقق وتفعيل دخولك للبوابة:</p>
    <form id="actvf">
      <label class="f"><span>الرقم الوظيفي</span><input class="input" name="job_id" inputmode="numeric" required placeholder="مثال: 97117"></label>
      <label class="f"><span>الرقم القومي كاملاً (14 رقماً)</span><input class="input" name="national_id" inputmode="numeric" minlength="14" maxlength="14" required placeholder="14 رقماً"></label>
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
    if (!id) return err(t === 'adm' ? 'اكتب اسم المستخدم.' : 'اكتب ' + (ENTRY[t] || ENTRY.emp).id + '.');
    if (!secret) return err(t === 'adm' ? 'اكتب كلمة المرور.' : 'اكتب آخر 4 أرقام من الرقم القومي.');
    const mobile = f.mobile ? toEnDigits(f.mobile.value.trim()) : '';
    $('#lerr').innerHTML = '';
    // الإدارة باسم مستخدم · رقم وظيفي (أرقام) ⇒ عضو · رقم عضوية G- ⇒ حساب فعاليات
    const kind = t === 'adm' ? (loginKind(id) === 'staff' ? 'staff' : 'member') : /^g-/i.test(id) ? 'guest' : (t === 'emp' || t === 'retiree') && /^\d+$/.test(id) ? 'member' : 'guest';
    if (kind === 'member' && (secret.length !== 4 || mobile.replace(/\D/g, '').length < 10)) return err(t === 'adm' ? 'دخول الأعضاء من «دخول الأعضاء» بالرقم الوظيفي وآخر 4 من القومي والموبايل.' : 'اكتب آخر 4 أرقام من القومي ورقم الموبايل المسجّل (11 رقماً).');
    const btn = $('#lfBtn'); btn.textContent = 'جاري الدخول…';
    const r = await busy(btn, () => call(kind === 'staff' ? 'LOGIN_ADMIN' : kind === 'member' ? 'LOGIN_MEMBER' : 'LOGIN_GUEST',
      kind === 'staff' ? { username: id, password: secret, otp: f.otp ? toEnDigits(f.otp.value.trim()) : '' } : kind === 'member' ? { jobId: id, secret, mobile } : { memberNo: id.toUpperCase(), secret }));
    btn.textContent = 'دخول';
    if (!r.success && r.need2fa) { const bx = $('#lfOtpBox'); if (bx) { bx.hidden = false; setTimeout(() => $('#lfOtp') && $('#lfOtp').focus(), 50); } return err(r.message); }
    if (!r.success) return err(r.message || 'تعذّر الدخول. حاول مرة أخرى.');
    if (r.newDevice) setTimeout(() => toast('⚠️ دخول من جهاز جديد — سُجّل في «حسابي ← الأمان». لو لم تكن أنت غيّر كلمة المرور فوراً.', true), 1500);
    S.need2faSetup = !!r.need2faSetup; S.mfaDeadline = r.mfaDeadline || ''; S.mfaBlocked = !!r.mfaBlocked;
    saveSession(r.token, kind, remember);
    S.viewAs = ''; S.lgTab = ''; try { localStorage.removeItem('erp_view'); } catch (_) {}
    let back = ''; try { back = sessionStorage.getItem('nk_back') || ''; sessionStorage.removeItem('nk_back'); } catch (_) {}
    location.hash = back && !S.mfaBlocked ? back : kind === 'staff' ? (S.mfaBlocked ? '#/account' : '#/dash') : kind === 'guest' ? '#/events' : '#/home'; await boot();
    try { if (kind === 'member' && remember) { const pn = (S.me && S.me.profile && S.me.profile.person && S.me.profile.person.full_name) || ''; const pp = (S.me.profile || {}).person || {}; localStorage.setItem(LG_KEY, JSON.stringify({ id, mobile, name: pn.split(' ').slice(0, 2).join(' '), av: typeof avSrc === 'function' ? avSrc(pp.gender, pp.birth_date || (typeof birthFromNid === 'function' ? birthFromNid(pp.national_id) : null)) : '' })); } else if (kind === 'member') localStorage.removeItem(LG_KEY); } catch (_) {}
  };
}

// ───────── تطبيق الفعاليات لغير الموظفين (معاش غير مسجّل · تعهيد · زائر) — الفعاليات والكتب فقط ─────────
const GST_CAT = { retiree: 'معاش / استقالة', outsource: 'شركات التعهيد', guest: 'زائر' };
function guestView() {
  const g = S.gst || {}, ev = S.gstEv || [], st = { 'جديد': ['warn', '⏳ طلبك قيد المراجعة'], 'مقبول': ['warn', '✅ مقبول — بانتظار السداد'], 'مؤكد': ['ok', '🎫 حجز مؤكد'], 'مرفوض': ['bad', 'لم يُقبل الطلب'] };
  return `<div class="gst"><header class="gst-hd"><img src="img/logo-union.png" alt=""><div><b>${esc(APP_NAME)}</b><small>${esc(g.name || '')} · ${esc(g.member_no || '')}</small></div>
      <button class="btn sm sec" data-gst="logout">خروج</button></header>
    <main class="gst-main">
      <section class="card gst-hi"><h2>أهلاً ${esc((g.name || '').split(' ')[0])} 👋</h2><div class="chips"><span class="pill">${esc(GST_CAT[g.category] || '')}</span>${g.org ? `<span class="pill">${esc(g.org)}</span>` : ''}<span class="pill dt">${esc(g.member_no || '')}</span></div>
        <div class="muted" style="margin-top:6px">حسابك مخصّص للاشتراك في الفعاليات والمبادرات المتاحة لغير الموظفين.</div></section>
      <a class="card gst-books" href="${esc(C.BOOKS_URL)}" target="_blank" rel="noopener"><i>📚</i><span><b>مبادرة الكتب الخارجية بالتقسيط</b><small>ادخل أو سجّل بنفس فئتك على منظومة الكتب</small></span><em>↗</em></a>
      <h3 class="gst-h">🎟️ الفعاليات المتاحة للحجز</h3>
      ${ev.map(a => { const m = st[a.myStatus];
        return `<article class="card gst-ev"><div class="gst-ev-top"><b>${esc(a.title)}</b><span class="pill">${esc(a.kind || '')}</span></div>
          <div class="gst-meta"><span>📅 ${dt(a.start_date)}${a.end_date && a.end_date !== a.start_date ? ' ← ' + dt(a.end_date) : ''}</span>${a.location ? `<span>📍 ${esc(a.location)}</span>` : ''}<span>💺 متبقٍ ${numAr(a.seatsLeft)}</span>${a.price != null ? `<span>💵 ${money(a.price)} ج</span>` : ''}</div>
          ${a.description ? `<p class="muted gst-desc">${esc(a.description)}</p>` : ''}
          ${a.bookingNo ? `<div class="gst-pay"><span>رقم الحجز <b class="dt">${esc(a.bookingNo)}</b></span><span>الأفراد <b>${numAr(1 + (+a.companions || 0))}</b></span><span>المطلوب <b>${money(a.amount)} ج</b></span><span>المسدد <b>${money(a.paid)} ج</b></span>${+a.amount > +a.paid ? `<span>المتبقي <b class="gst-due">${money(a.amount - a.paid)} ج</b></span>` : ''}</div>` : ''}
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

// ───────── الهيكل (ERP: قائمة جانبية قابلة للطي ومجموعات قابلة للطي + درج ذكي على التابلت والموبايل) ─────────
function navModel() {
  const gov = can('governance.view') || can('governance.manage');
  const fin = can('finance.view');
  const pay = fin || can('treasury.payment.request') || can('treasury.payment.approve') || can('treasury.cheque.issue');
  if (isStaff()) return [
    ['الرئيسية', [['#/dash', '📊', 'لوحة القيادة', true], ['#/inbox', '📥', 'صندوق الاعتمادات', true], ['#/calendar', '📅', 'التقويم', true], ['#/notifications', '🔔', 'الإشعارات', true]]],
    ['العضوية', [['#/admin', '👥', 'الأعضاء', can('profile.view')], ['#/memberlists', '📋', 'كشوف الأعضاء', can('profile.view')], ['#/garoster', '🏛️', 'كشف الجمعية العمومية', can('profile.view')], ['#/requests', '📝', 'طلبات التعديل', can('profile.change.approve')], ['#/profadmin', '📊', 'جودة ملفات الأعضاء', can('profile.view')], ['#/joinlinks', '🆕', 'تسجيل الأعضاء الجدد', can('profile.edit')], ['#/activations', '🔑', 'طلبات تفعيل الأعضاء', can('profile.edit') || can('profile.change.approve')], ['#/lists', '🗂️', 'القوائم', can('lists.manage')]]],
    ['الحوكمة', [['#/board', '🏛️', 'المجلس', gov], ['#/meetings', '🗓️', 'الاجتماعات', gov], ['#/decisions', '⚖️', 'القرارات', gov], ['#/elections', '🗳️', 'الانتخابات والدورات', gov && can('governance.manage')]]],
    ['المالية والخزينة', [['#/finance', '💰', 'المالية', fin], ['#/payreqs', '📝', 'طلبات الصرف والشيكات', pay], ['#/cheques', '🧾', 'الشيكات والعُهد', fin], ['#/settlements', '🧮', 'التسويات والعُهد المفتوحة', fin], ['#/bank', '🏦', 'مطابقة البنك', fin], ['#/chqbooks', '📗', 'دفاتر الشيكات', fin], ['#/bankaccts', '🏛️', 'حسابات النقابة البنكية', fin], ['#/receipts', '📥', 'المقبوضات', fin], ['#/entries', '📒', 'القيود', fin], ['#/trial', '⚖️', 'ميزان المراجعة', fin], ['#/statements', '📑', 'القوائم المالية', fin], ['#/budget', '🎯', 'الموازنة التقديرية', fin], ['#/dues', '🧮', 'حصة الاشتراكات', fin], ['#/policy', '📜', 'اللائحة المالية', fin], ['#/periods', '🔒', 'إقفال الفترات والسنوات', fin], ['#/journal', '✍️', 'عملية مالية / قيد', can('finance.journal')], ['#/parties', '🏢', 'الأطراف الخارجية', fin]]],
    ['الخدمات والمزايا', [['#/trips', '🚌', 'الأنشطة', can('activities.manage')], ['#/summer', '🏖️', 'المصايف', can('summer.manage')], ['#/grantsadmin', '🎁', 'المنح', canGrtAdmin()], ['#/devadmin', '📱', 'الأجهزة والعمرة', can('devices.manage')], ['#/benefits', '🏅', 'المزايا', can('benefits.view')], ['#/benmatrix', '📊', 'كشف الدعم المجمع', can('benefits.view')], ['#/bendist', '🎁', 'توزيع مزايا الأنشطة السابقة', can('benefits.manage')], ['#/guests', '🎟️', 'حسابات وطلبات الفعاليات', can('activities.manage')], ['#/medical', '🩺', 'الدليل الطبي', true], ['#/promotions', '📈', 'الترقيات', can('promo.manage')], ['#/occasions', '🎈', 'المناسبات والتهاني', true]]],
    ['التقارير والاتصال', [['#/reports', '📈', 'التقارير', can('reports.view') || fin], ['#/annual', '📘', 'التقرير السنوي', (can('reports.view') || fin) && fin], ['#/tickets', '💬', 'شكاوى ومقترحات الأعضاء', can('profile.view') || can('profile.change.approve')], ['#/news', '📰', 'الأخبار', can('news.manage')]]],
    ['النظام', [['#/users', '🔐', 'المستخدمون والصلاحيات', can('users.manage')], ['#/archive', '🗂️', 'المستندات', can('finance.view') || can('audit.view') || can('governance.view')], ['#/audit', '🛡️', 'سجل التدقيق', can('audit.view')], ['#/help', '❓', 'المساعدة', true], ['#/account', '⚙️', 'حسابي', true]]],
  ];
  return [
    ['الرئيسية', [['#/home', '🏠', 'الرئيسية', true], ['#/myrequests', '📋', 'طلباتي ومتابعتها', true], ['#/medical', '🩺', 'الرعاية الطبية', true], ['#/occasions', '🎈', 'المناسبات والتهاني', true], ['#/calendar', '📅', 'التقويم', true], ['#/notifications', '🔔', 'الإشعارات', true]]],
    ['خدماتي', [['#/trips', '🚌', 'الرحلات والفعاليات', true], ['#/mytrips', '🎫', 'حجوزاتي', true], ['#/summer', '🏖️', 'المصايف', true], ['#/grants', '🎁', 'المنح', true], ['#/devices', '📱', 'الأجهزة', true], ['#/umrah', '🕋', 'العمرة والحج', true]]],
    ['ملفي', [['#/card', '💳', 'بطاقة العضوية', true], ['#/profile', '🪪', 'ملفي وأسرتي', true], ['#/family', '👨‍👩‍👧', 'أسرتي', true], ['#/history', '🕓', 'سجلي مع النقابة', true], ['#/mybenefits', '🤝', 'النقابة جنبك', true]]],
    ['الإدارة', [['#/board', '🏛️', 'المجلس', gov && S.kind !== 'staff'], ['#/finance', '💰', 'المالية', fin && S.kind !== 'staff'], ['#/reports', '📈', 'التقارير', can('reports.view') && S.kind !== 'staff'], ['#/news', '📰', 'الأخبار', can('news.manage') && S.kind !== 'staff']]],
    ['الدعم والحساب', [['#/more', '☰', 'المزيد', true], ['#/tickets', '💬', 'الشكاوى والمقترحات', true], ['#/help', '❓', 'المساعدة', true], ['#/account', '⚙️', 'حسابي', true]]],
  ];
}
const MEMBER_TABS = [['#/home', '🏠', 'الرئيسية'], ['#/services', '🧩', 'الخدمات', ['#/grants', '#/trips', '#/trip/', '#/summer', '#/devices', '#/umrah', '#/mytrips']],
  ['#/medical', '🩺', 'الرعاية الطبية'], ['#/myrequests', '📋', 'طلباتي'], ['#/more', '☰', 'المزيد', ['#/occasions', '#/card', '#/profile', '#/family', '#/history', '#/mybenefits', '#/tickets', '#/help', '#/account', '#/notifications', '#/calendar', '#/news']]];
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
  const mob = all.filter(n => !['#/garoster', '#/notifications', '#/payreqs', '#/journal', '#/parties', '#/dues', '#/policy', '#/annual', '#/help', '#/archive', '#/calendar', '#/memberlists', '#/card', '#/bank', '#/bankaccts', '#/chqbooks', '#/settlements', '#/myrequests', '#/statements', '#/budget', '#/bendist', '#/users', '#/audit', '#/meetings', '#/decisions', '#/cheques', '#/receipts', '#/entries', '#/trial', '#/mytrips', '#/umrah', '#/mybenefits'].includes(n[0])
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
      <img src="img/logo-union.png" alt=""><div class="t"><small class="crumb"><a href="${isStaff() ? '#/dash' : '#/home'}" style="color:inherit;text-decoration:none">الرئيسية</a>${grp && grp[0] !== 'الرئيسية' ? ' ‹ ' + esc(grp[0]) : ''}</small><b>${esc(title)}</b><small class="nm" title="${esc(name)}">${esc((name || '').split(' ').slice(0, 2).join(' '))}</small></div>
      ${isStaff() && can('profile.view') ? `<form class="gs" id="gs"><input name="q" placeholder="🔎 بحث عن عضو: اسم، رقم وظيفي، موبايل…" value="${esc(S.q || '')}"></form>` : ''}
      <a href="#/notifications" class="bell" title="الإشعارات">🔔${S.ntfCount ? `<span class="badge">${S.ntfCount > 9 ? '9+' : S.ntfCount}</span>` : ''}</a>
      ${S.kind === 'staff' && hasMemberProfile() ? `<button type="button" class="view-sw" data-act="viewSwitch" title="تبديل العرض">${isStaff() ? '👤 تطبيق العضو' : '🏢 لوحة الإدارة'}</button>` : ''}
      <button type="button" class="theme-btn" data-theme-btn title="المظهر: ${window.nkTheme ? nkTheme.name() : ''} — اضغط للتغيير">${window.nkTheme ? nkTheme.icon() : '🌓'}</button>
      <button data-act="logout">خروج</button></div>
    <div class="wrap">${body}${appFoot()}</div></div></div>
    ${isStaff() ? `<nav class="nav">${(mob.length > 5 ? mob.slice(0, 4) : mob).map(n => `<a href="${n[0]}" class="${h.startsWith(n[0]) ? 'on' : ''}"><i>${n[1]}</i>${n[2]}</a>`).join('')}${mob.length > 5 ? '<button type="button" data-act="drawerToggle"><i>☰</i>الأقسام</button>' : ''}</nav>`
      : `<nav class="nav mnav">${MEMBER_TABS.map(([href, ic, t, alt]) => `<a href="${href}" class="${[href, ...(alt || [])].some(x => h.startsWith(x)) ? 'on' : ''}"><i>${ic}</i><span>${t}</span></a>`).join('')}</nav>`}`;
}

// ───────── لوحة القيادة (الإدارة) ─────────
const numAr = v => Number(v || 0).toLocaleString('ar-EG');
const jobSortNum = j => { const d = String(j || '').replace(/\D/g, ''); return d ? parseInt(d, 10) : 999999999999; };
const sortMembers = arr => [...(arr || [])].sort((a, b) => (jobSortNum(a.job_id) - jobSortNum(b.job_id)) || String(a.full_name || '').localeCompare(String(b.full_name || ''), 'ar'));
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
const bars = (o, money_ = false) => { const e = Object.entries(o || {}).sort((x, y) => y[1] - x[1]); const mx = Math.max(1, ...e.map(x => +x[1]));
  return e.map(([k, v]) => `<div class="bar"><span>${esc(k)}</span><div><i style="width:${Math.max(2, 100 * v / mx)}%"></i></div><b>${money_ ? money(v) : numAr(v)}</b></div>`).join('') || '<div class="empty">لا بيانات</div>'; };
function dashView() {
  const d = S.dash || {}, r = d.rep || {}, f = d.fin || {}, n = S.ntf || {}, m = r.members || {}, b = r.benefits || {}, rf = r.finance || {};
  const tasks = n.tasks || [], y = new Date().getFullYear();
  const kpi = (i, v, l, href, cls = '') => `<a class="kpi ${cls}" ${href ? `href="${href}"` : ''}><i>${i}</i><div><b>${v}</b><small>${l}</small></div></a>`;
  const qa = [
    ['#/admin', '👤', 'بحث عن عضو', can('profile.view')],
    ['payReqNew', '📝', 'طلب استخراج شيك', can('treasury.payment.request') || can('treasury.cheque.issue')],
    ['grtStaffNew', '🎁', 'طلب استخراج منحة', can('grants.review')],
    ['#/payreqs', '🧾', 'طابور الصرف والشيكات', can('finance.view') || can('treasury.cheque.issue') || can('treasury.payment.approve')],
    ['rcptNew', '📥', 'إيداع / تحصيل', can('treasury.receipt')],
    ['#/meetings', '🗓️', 'الاجتماعات والقرارات', can('governance.view') || can('governance.manage')],
    ['#/trips', '🚌', 'الأنشطة والرحلات', can('activities.manage')],
    ['#/reports', '📈', 'التقارير الشاملة', can('reports.view') || can('finance.view')],
    ['#/benmatrix', '📊', 'كشف الدعم المجمع', can('benefits.view')],
  ].filter(x => x[3]);
  const surplus = +rf.revenue - +rf.expense;
  return mfaNudge() + `<div class="hello"><div><h1>أهلاً${S.me.username ? '، ' + esc(S.me.username) : ''} 👋</h1><div class="muted">ملخص المنظومة لسنة ${y} — ${dt(todayEg())}</div></div></div>
    <div class="kpis">
      ${r.members ? kpi('👥', numAr(m.total), 'عضو مسجّل', '#/admin') : ''}
      ${f.bank !== undefined ? kpi('🏦', money(f.bank), 'رصيد البنك الدفتري', '#/ledger/1102') : ''}
      ${f.custody !== undefined ? kpi('🧾', money(f.custody), `عُهد تحت التسوية (${numAr(f.unsettled)} شيك)`, '#/settlements', +f.custody ? 'warn' : '') : ''}
      ${r.finance ? kpi(surplus >= 0 ? '📈' : '📉', money(surplus), `فائض / (عجز) ${r.year || y}`, '#/reports', surplus >= 0 ? 'ok' : 'bad') : ''}
      ${r.benefits ? kpi('🏅', money(b.total), `مزايا ${r.year || y} لـ ${numAr(b.people)} مستفيد`, '#/benefits') : ''}
      ${kpi('📌', numAr(tasks.reduce((a, t) => a + +t.count, 0)), 'مهام تنتظر إجراءك', '#/inbox', tasks.length ? 'warn' : 'ok')}
    </div>
    <div class="dgrid">
      <div class="card"><h2>📌 صندوق المهام<span class="sp"></span><a class="pill" href="#/inbox" style="text-decoration:none">الكل</a></h2>
        ${tasks.map(t => `<a class="task ${t.level || ''}" href="${esc(t.link)}"><span>${esc(t.title)}</span><span class="pill ${t.level === 'bad' ? 'bad' : 'warn'}">${t.level && +t.count === 1 && /لم تُعمل/.test(t.title) ? '!' : numAr(t.count)}</span><em>←</em></a>`).join('') || '<div class="empty">✅ لا مهام معلّقة — كل شيء تمام</div>'}</div>
      <div class="card"><h2>⚡ إجراءات سريعة</h2><div class="qa qa-dash">${qa.map(([k, i, t]) => k.startsWith('#') ? `<a href="${k}"><i>${i}</i>${t}</a>` : `<button data-act="${k}"><i>${i}</i>${t}</button>`).join('')}</div></div>
      ${r.finance ? `<div class="card"><h2>💰 الأداء المالي ${r.year || y}<span class="sp"></span><a class="pill" href="#/finance" style="text-decoration:none">المالية</a></h2>
        ${bars({ 'الإيرادات': +rf.revenue || 0, 'المصروفات': +rf.expense || 0 }, true)}
        <div style="margin-top:8px">${kvh('الخزينة الآن', money(rf.cash))}${kvh('عُهد تحت التسوية', money(rf.custody))}</div></div>` : ''}
      ${(f.byGroup || []).length ? `<div class="card"><h2>📊 المصروفات حسب المجموعة</h2>${bars(Object.fromEntries(f.byGroup.map(g => [g.name, +g.amount])), true)}</div>` : ''}
      ${r.members ? `<div class="card"><h2>👥 الأعضاء حسب التنظيم</h2>${bars(m.byOrg)}</div><div class="card"><h2>🪪 الأعضاء حسب الحالة</h2>${bars(m.byState)}</div>` : ''}
      ${(b.byCategory || []).length ? `<div class="card"><h2>🏅 المزايا حسب البند</h2>${bars(Object.fromEntries(b.byCategory.map(c => [c.category, +c.total])), true)}</div>` : ''}
      ${(f.openCustody || []).length ? `<div class="card"><h2>🧾 العُهد المفتوحة</h2>${f.openCustody.map(o => kvh(esc(o.party), money(o.balance))).join('')}</div>` : ''}
      ${(r.activities || []).length ? `<div class="card"><h2>🚌 الأنشطة ${r.year || y}</h2>${r.activities.slice(0, 6).map(a => kvh(`${esc(a.title)} <small class="muted">${dt(a.date)}</small>`, numAr(a.people) + ' مشارك')).join('')}</div>` : ''}
      ${(n.items || []).length ? `<div class="card"><h2>🕘 آخر الأحداث</h2>${n.items.slice(0, 6).map(x => `<a class="kv" href="${esc(x.link || '#/notifications')}" style="text-decoration:none;color:inherit"><span>${NTF_ICON[x.kind] || '🔔'} ${esc(x.title)}</span><span class="muted">${dt(String(x.at).slice(0, 10))}</span></a>`).join('')}</div>` : ''}
    </div>`;
}


// ───────── مسارات الاعتماد ─────────
function stepper(it) {
  const st = it.stages || [], i = +it.idx, closed = i < 0;
  return `<div class="steps ${closed ? 'x' : ''}">${st.map((t, k) => `<div class="stp ${!closed && k < i ? 'done' : ''} ${!closed && k === i ? 'cur' : ''}"><span>${!closed && k < i ? '✓' : k + 1}</span><small>${esc(t)}</small></div>`).join('')}</div>`;
}
function wfCard(it, staff) {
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
function inboxView() {
  const items = S.inbox || [], f = S.inboxF || '', mods = [...new Set(items.map(x => x.module))];
  const list = items.filter(x => !f || x.module === f);
  return `<div class="kpis">${[['📥', items.length, 'طلب ينتظر إجراءك'], ...mods.map(m => [items.find(x => x.module === m).icon, items.filter(x => x.module === m).length, m])]
      .map(([i, v, l]) => `<div class="kpi"><i>${i}</i><div><b>${numAr(v)}</b><small>${esc(l)}</small></div></div>`).join('')}</div>
    ${mods.length > 1 ? `<div class="subtabs"><button data-wff="" class="${!f ? 'on' : ''}">📂 الكل<span class="st-cnt">${numAr(items.length)}</span></button>${mods.map(m => `<button data-wff="${esc(m)}" class="${f === m ? 'on' : ''}">${esc(m)}<span class="st-cnt">${numAr(items.filter(x => x.module === m).length)}</span></button>`).join('')}</div>` : ''}
    ${list.map(x => wfCard(x, true)).join('') || '<div class="card empty">✅ لا طلبات تنتظر إجراءك — كل شيء تمام</div>'}`;
}
function myReqView() {
  const items = S.myReq || [], open = items.filter(x => +x.idx >= 0 && +x.idx < x.stages.length - 1);
  return `<div class="card"><h2>📋 طلباتي ومتابعتها</h2><div class="muted">كل طلب قدّمته: وصل لفين ومستني مين.</div></div>
    ${open.length ? `<h3 class="sec-h">قيد التنفيذ (${numAr(open.length)})</h3>${open.map(x => wfCard(x, false)).join('')}` : ''}
    ${items.length > open.length ? `<h3 class="sec-h">المنتهية</h3>${items.filter(x => !open.includes(x)).map(x => wfCard(x, false)).join('')}` : ''}
    ${items.length ? '' : '<div class="card empty">لسه ما قدّمتش أي طلب</div>'}`;
}


// ───────── إدارة النظام: المستخدمون والصلاحيات، سجل التدقيق ─────────
function mfaNudge() {
  if (!S.need2faSetup) return '';
  if (S.mfaBlocked) return '<a class="alert bad sec-nudge" href="#/account">⛔ صلاحياتك المالية/الإدارية <b>موقوفة</b> لأن التحقق بخطوتين غير مفعّل. فعّله الآن من «حسابي ← الأمان» (دقيقة واحدة) لتعود فوراً.</a>';
  const d = S.mfaDeadline ? Math.max(0, Math.ceil((new Date(S.mfaDeadline) - Date.now()) / 864e5)) : 0;
  return `<a class="alert warn sec-nudge" href="#/account">🔐 دورك يتطلب <b>التحقق بخطوتين</b> — فعّله من «حسابي ← الأمان»${d ? `. متبقٍ <b>${numAr(d)} يوم</b> وبعدها تُوقف صلاحيات الدور حتى التفعيل` : ''}.</a>`;
}
const roleName = c => ((S.sys && S.sys.roles) || []).find(r => r.code === c)?.name || c;
const PM_MOD = { core: '👥 الأعضاء والمنظومة', governance: '🏛️ المجلس والقرارات', finance: '📒 الماليات', treasury: '💰 الخزينة', benefits: '🎁 المزايا', activities: '🚌 الأنشطة والرحلات', grants: '🤝 المنح', hr: '🧑‍💼 شئون العاملين', medical: '🩺 الرعاية الطبية', social: '❤️ الخدمات الاجتماعية', reports: '📊 التقارير', audit: '🔎 المراجعة' };
function permMatrixHTML(roles, perms) {
  const v = S.pmView || 'role', rs = roles.filter(r => r.kind !== 'admin'), adm = roles.filter(r => r.kind === 'admin');
  const mods = [...new Set(perms.map(p => p.module))], has = (r, c) => (r.perms || []).find(y => y.code === c);
  const tag = x => x.max != null ? ` <span class="pill warn" title="حد أقصى">حد ${numAr(x.max)}</span>` : '';
  const tabs = `<div class="seg pm-tabs"><button class="btn sm ${v === 'role' ? '' : 'sec'}" data-pmv="role">🎭 حسب الدور</button><button class="btn sm ${v === 'mod' ? '' : 'sec'}" data-pmv="mod">🧩 حسب الصلاحية</button></div>`;
  const byRole = `<div class="pm-roles">${rs.map(r => { const own = mods.map(m => [m, perms.filter(p => p.module === m && has(r, p.code))]).filter(x => x[1].length);
    return `<div class="pm-role"><div class="pm-rh"><b>${esc(r.name)}</b><span class="pill">${numAr(own.reduce((a, x) => a + x[1].length, 0))} صلاحية</span>${r.mfa ? ' 🔐' : ''}</div>
      ${own.length ? own.map(([m, ps]) => `<div class="pm-mod"><small>${PM_MOD[m] || esc(m)}</small><div>${ps.map(p => `<span class="pm-chip">${esc(p.name)}${tag(has(r, p.code))}</span>`).join('')}</div></div>`).join('') : '<div class="muted">صلاحيات العضو فقط</div>'}</div>`; }).join('')}
    ${adm.map(r => `<div class="pm-role adm"><div class="pm-rh"><b>${esc(r.name)}</b><span class="pill bad">كل الصلاحيات</span></div></div>`).join('')}</div>`;
  const byMod = `<div class="pm-mods">${mods.map(m => `<div class="pm-mg"><div class="pm-mt">${PM_MOD[m] || esc(m)}</div>${perms.filter(p => p.module === m).map(p => { const who = rs.filter(r => has(r, p.code));
    return `<div class="pm-pr"><span class="pm-pn">${esc(p.name)}</span><div>${who.map(r => `<span class="pm-chip">${esc(r.name)}${tag(has(r, p.code))}</span>`).join('') || '<span class="muted" style="font-size:12px">مدير النظام فقط</span>'}</div></div>`; }).join('')}</div>`).join('')}</div>`;
  return `<details class="card" ${S.pmOpen ? 'open' : ''} id="pmBox"><summary><b>🧩 مصفوفة الصلاحيات الكاملة</b></summary><div style="margin-top:10px">${tabs}${v === 'role' ? byRole : byMod}</div></details>`;
}
function usersView() {
  const d = S.sys || {}, users = d.users || [], roles = d.roles || [], perms = d.perms || [];
  return `${reviewCard(d)}<div class="card row"><button class="btn" data-act="userNew">+ مستخدم جديد</button><span class="muted" style="flex:1">${numAr(users.filter(u => u.active).length)} مستخدم نشط من ${numAr(users.length)}</span></div>
    ${grid('users', [
      { t: 'اسم المستخدم', v: u => `<b>${esc(u.username)}</b>${u.must_change ? ' <span class="pill warn">كلمة مؤقتة</span>' : ''}`, raw: u => u.username },
      { t: 'العضو المرتبط', v: u => esc(u.person || '—'), raw: u => u.person || '' },
      { t: 'الأدوار', v: u => (u.roles || []).map(r => `<span class="pill ${r === 'SYS_ADMIN' ? 'bad' : 'ok'}">${esc(roleName(r))}</span>`).join(' ') || '<span class="muted">بلا دور</span>', raw: u => (u.roles || []).map(roleName).join('، ') },
      { t: 'الحالة', v: u => u.active ? '<span class="pill ok">نشط</span>' : '<span class="pill bad">موقوف</span>', raw: u => u.active ? 'نشط' : 'موقوف' },
      { t: 'التحقق بخطوتين', v: u => u.totp ? '<span class="pill ok">🔐 مفعّل</span>' : u.mfa_needed ? '<span class="pill bad">مطلوب — غير مفعّل</span>' : '<span class="muted">—</span>', raw: u => u.totp ? 'مفعّل' : u.mfa_needed ? 'مطلوب' : '' },
      { t: 'آخر دخول', v: u => u.last_login ? dt(String(u.last_login).slice(0, 16).replace('T', ' ')) : '<span class="muted">لم يدخل</span>', raw: u => u.last_login || '' },
    ], users, { title: '🔐 المستخدمون', file: 'users', attr: u => `data-user="${esc(u.username)}"`, empty: 'لا مستخدمين' })}
    ${tempRolesCard(users)}
    <div class="card"><div class="rl-hd"><h2>🎭 الأدوار والمهام <span class="pill">${numAr(roles.length)}</span></h2><button class="btn sm" data-act="roleNew">+ دور جديد</button></div>
      <div class="muted" style="font-size:13px">كل مستخدم عضو موظف يدخل باسم مستخدم وكلمة سر، وتُضاف له مهام الدور فوق صلاحياته كعضو. 🔐 = يتطلب تحققاً بخطوتين.</div>
      <div class="rl-grid">${roles.map(r => `<div class="rl ${r.kind === 'admin' ? 'adm' : ''}"><div class="rl-t"><b>${esc(r.name)}</b>${r.mfa ? '<span class="pill warn" title="يتطلب تحققاً بخطوتين">🔐</span>' : ''}${r.custom ? '<span class="pill">مخصّص</span>' : ''}</div>
        <small class="muted">${esc(r.description || (r.kind === 'admin' ? 'كل الصلاحيات في المنظومة' : ''))}</small>
        <div class="rl-m"><span>👥 ${numAr(r.users || 0)} مستخدم</span><span>🧩 ${r.kind === 'admin' ? 'الكل' : numAr((r.perms || []).length) + ' صلاحية'}</span></div>
        ${r.kind === 'admin' ? '' : `<div class="rl-a"><button class="btn sm sec" data-role="${esc(r.code)}">✏️ تعديل</button>${r.custom && !+r.users ? `<button class="btn sm bad" data-roledel="${esc(r.code)}">🗑️</button>` : ''}</div>`}</div>`).join('')}</div></div>
    ${permMatrixHTML(roles, perms)}`;
}
// ───────── المرحلة د: المراجعة الدورية + تنبيهات الأمان + ملف المستخدم ─────────
function reviewCard(d) {
  const al = d.alerts || [], unseen = al.filter(a => !a.seen), lr = d.lastReview, age = lr ? Math.floor((Date.now() - new Date(lr.at)) / 864e5) : null, due = age == null || age > 90;
  return `<div class="card rv ${due ? 'due' : ''}"><div class="rl-hd"><h2>🛡️ مراجعة الصلاحيات${unseen.length ? ` <span class="pill bad">${numAr(unseen.length)} تنبيه جديد</span>` : ''}</h2>
      <div class="row" style="gap:6px"><button class="btn sm sec" data-act="reviewPrint">🖨️ تقرير</button><button class="btn sm ${due ? '' : 'sec'}" data-act="reviewDone">✔️ تمت المراجعة</button></div></div>
    <div class="muted" style="font-size:13px">${lr ? `آخر مراجعة ${dt(String(lr.at).slice(0, 10))} بواسطة <b>${esc(lr.by || '')}</b> (منذ ${numAr(age)} يوم).` : 'لم تُسجَّل أي مراجعة بعد.'} ${due ? '<b class="bad-t">المراجعة مستحقة</b> — راجع أدوار كل مستخدم والتكليفات المؤقتة ثم سجّل المراجعة (كل ٣ أشهر).' : 'المراجعة القادمة بعد ' + numAr(90 - age) + ' يوم.'}</div>
    ${al.length ? `<details ${unseen.length ? 'open' : ''}><summary>🔔 تنبيهات الأمان (${numAr(al.length)})</summary><ul class="rv-al">${al.map(a => `<li class="${a.seen ? '' : 'new'}"><b>${esc(a.title)}</b> <small class="muted">${dt(String(a.at).slice(0, 16).replace('T', ' '))}</small><div>${esc(a.body || '')}</div></li>`).join('')}</ul>
      ${unseen.length ? '<button class="btn sm sec" data-act="alertsSeen">تمييز الكل كمقروء</button>' : ''}</details>` : ''}</div>`;
}
function accessReportHTML() {
  const d = S.sys || {}, us = (d.users || []).filter(u => u.active), lr = d.lastReview, al = d.alerts || [];
  const temps = us.flatMap(u => (u.temp || []).map(t => ({ ...t, user: u.username })));
  return erpDoc({
    kind: 'تقرير مراجعة الصلاحيات', code: 'ACCESS-REV', refLbl: 'المستخدمون النشطون', refNo: numAr(us.length), date: todayEg(),
    ctrl: [['آخر مراجعة', lr ? String(lr.at).slice(0, 10) + ' — ' + (lr.by || '') : 'لا توجد']],
    title: 'تقرير مراجعة المستخدمين والصلاحيات', sub: 'يُراجَع كل ٣ أشهر: هل ما زال كل مستخدم يحتاج أدواره؟',
    status: `${numAr(us.filter(u => u.mfa_needed && !u.totp).length)} بلا تحقق بخطوتين`, statusCls: us.some(u => u.mfa_needed && !u.totp) ? 'warn' : 'ok',
    body: `<div class="ed-sec">المستخدمون النشطون وأدوارهم</div>
      <table class="ed-tbl ed-gtbl"><thead><tr><th class="c">م</th><th>المستخدم</th><th>العضو</th><th>الأدوار</th><th class="c">خطوتين</th><th class="c">آخر دخول</th><th class="c">يستمر؟</th></tr></thead><tbody>
      ${us.map((u, i) => `<tr><td class="c">${numAr(i + 1)}</td><td dir="ltr">${esc(u.username)}</td><td>${esc(u.person || '—')}</td><td>${(u.roles || []).map(roleName).map(esc).join('، ') || '—'}</td>
        <td class="c">${u.totp ? '✔' : u.mfa_needed ? '✘ مطلوب' : '—'}</td><td class="c">${u.last_login ? String(u.last_login).slice(0, 10) : 'لم يدخل'}</td><td class="c">☐ نعم ☐ لا</td></tr>`).join('')}</tbody></table>
      ${temps.length ? `<div class="ed-sec">التكليفات المؤقتة</div><table class="ed-tbl"><thead><tr><th>المستخدم</th><th>الدور</th><th>حتى</th><th>ملاحظة</th></tr></thead><tbody>
        ${temps.map(t => `<tr><td dir="ltr">${esc(t.user)}</td><td>${esc(roleName(t.role))}</td><td>${esc(String(t.until || '').slice(0, 10))}</td><td>${esc(t.note || '')}</td></tr>`).join('')}</tbody></table>` : ''}
      ${al.length ? `<div class="ed-sec">آخر تنبيهات الأمان</div><table class="ed-tbl"><tbody>${al.map(a => `<tr><td>${esc(String(a.at).slice(0, 16).replace('T', ' '))}</td><td><b>${esc(a.title)}</b> — ${esc(a.body || '')}</td></tr>`).join('')}</tbody></table>` : ''}`,
  });
}
const LOGIN_FMT = x => `<tr><td>${dt(String(x.at).slice(0, 16).replace('T', ' '))}</td><td>${x.ok ? '<span class="pill ok">نجح</span>' : '<span class="pill bad">فشل</span>'}${x.new_device ? ' <span class="pill warn">جهاز جديد</span>' : ''}</td><td><small>${esc(x.note || '')}</small></td><td><small class="muted" dir="ltr">${esc((x.device || '').replace(/^Mozilla\/5\.0 /, ''))}</small></td></tr>`;
function userDetailHTML(u, x) {
  const pm = (S.sys.perms || []), eff = (x.effective && x.effective.perms) || {}, have = pm.filter(p => p.code in eff);
  const mods = [...new Set(have.map(p => p.module))];
  return `<h3>👤 ${esc(u.username)}${u.person ? ' — ' + esc(u.person) : ''}</h3>
    <div class="row" style="gap:6px;flex-wrap:wrap">${u.active ? '<span class="pill ok">نشط</span>' : '<span class="pill bad">موقوف</span>'}
      ${x.totp ? '<span class="pill ok">🔐 تحقق بخطوتين</span>' : x.mfaNeeded ? `<span class="pill bad">🔐 مطلوب${x.mfaOk ? ' (مهلة)' : ' — الصلاحيات موقوفة'}</span>` : ''}
      <span class="pill">📝 ${numAr(x.actionsCount || 0)} عملية / ٩٠ يوماً</span><span style="flex:1"></span><button class="btn sm" data-act="userEdit">✏️ تعديل</button></div>
    <div class="tabs ud-tabs" style="margin-top:10px"><button class="on" data-udt="g">الأدوار</button><button data-udt="e">ما يراه</button><button data-udt="l">الدخول</button><button data-udt="a">النشاط</button></div>
    <div data-udp="g"><table class="pm"><thead><tr><th>الدور</th><th>أُسند بواسطة</th><th>التاريخ</th><th>ينتهي</th></tr></thead><tbody>
      ${(x.grants || []).map(g => `<tr class="${g.live ? '' : 'old'}"><td><b>${esc(g.name)}</b>${g.note ? `<br><small class="muted">${esc(g.note)}</small>` : ''}</td><td>${esc(g.by || '—')}</td><td>${g.at ? dt(String(g.at).slice(0, 10)) : '—'}</td><td>${g.until ? dt(String(g.until).slice(0, 10)) + (g.live ? '' : ' <span class="pill">منتهٍ</span>') : 'دائم'}</td></tr>`).join('') || '<tr><td colspan="4" class="muted">عضو فقط — بلا أدوار إضافية</td></tr>'}</tbody></table></div>
    <div data-udp="e" hidden><div class="muted" style="font-size:13px;margin-bottom:6px">عرض للقراءة فقط لما يستطيع هذا المستخدم فعله الآن (${numAr(have.length)} صلاحية).</div>
      ${mods.map(m => `<div class="ud-mod"><b>${esc(MOD_LBL[m] || m)}</b><div>${have.filter(p => p.module === m).map(p => `<span class="pill ok">${esc(p.name)}${eff[p.code] != null ? ' ≤ ' + numAr(eff[p.code]) : ''}</span>`).join(' ')}</div></div>`).join('') || '<div class="muted">صلاحيات العضو الذاتية فقط.</div>'}</div>
    <div data-udp="l" hidden><div class="gtw"><table class="pm"><tbody>${(x.logins || []).map(LOGIN_FMT).join('') || '<tr><td class="muted">لا دخول مسجّل</td></tr>'}</tbody></table></div></div>
    <div data-udp="a" hidden><div class="gtw"><table class="pm"><tbody>${(x.actions || []).map(a => `<tr><td>${dt(String(a.at).slice(0, 16).replace('T', ' '))}</td><td>${esc((ACT_LBL[a.action] || [a.action])[0])}</td><td>${esc(ENT_LBL[a.entity] || a.entity || '')}</td><td><small class="muted">${esc(a.reason || '')}</small></td></tr>`).join('') || '<tr><td class="muted">لا نشاط مسجّل</td></tr>'}</tbody></table></div></div>`;
}
async function openUserDetail(u) {
  const x = await call('SYS_USER_DETAIL', { username: u.username }); if (!x.success) return toast(x.message, true);
  openModal(userDetailHTML(u, x), m => {
    m.querySelectorAll('[data-udt]').forEach(b => b.onclick = () => { m.querySelectorAll('[data-udt]').forEach(y => y.classList.toggle('on', y === b)); m.querySelectorAll('[data-udp]').forEach(p => p.hidden = p.dataset.udp !== b.dataset.udt); });
    m.querySelector('[data-act=userEdit]').onclick = () => openModal(userForm(u), () => bindUserForm(u));
  });
}
function tempRolesCard(users) {
  const rows = users.flatMap(u => (u.temp || []).map(t => ({ ...t, user: u.username })));
  return `<div class="card"><div class="rl-hd"><h2>⏳ التكليفات المؤقتة والبدلاء <span class="pill">${numAr(rows.length)}</span></h2><button class="btn sm" data-act="tempNew">+ تكليف / بديل</button></div>
    <div class="muted" style="font-size:13px">دور يُسند لمدة محددة (مثلاً بديل أمين الصندوق في إجازته) ويسقط تلقائياً بانتهاء المدة.</div>
    ${rows.length ? `<div class="tr-list">${rows.map(t => { const d = Math.ceil((new Date(t.until) - Date.now()) / 864e5);
      return `<div class="tr-it"><div><b dir="ltr">${esc(t.user)}</b> ← <span class="pill ok">${esc(roleName(t.role))}</span>${t.for ? ` <small class="muted">بدلاً من <b dir="ltr">${esc(t.for)}</b></small>` : ''}
        <small class="muted" style="display:block">حتى ${dt(new Date(new Date(t.until) - 1).toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' }))} · متبقٍ ${numAr(d)} يوم${t.note ? ' · ' + esc(t.note) : ''}</small></div>
        <button class="btn sm bad" data-tempend="${esc(t.user)}|${esc(t.role)}">إنهاء</button></div>`; }).join('')}</div>` : '<div class="muted" style="margin-top:8px">لا توجد تكليفات سارية.</div>'}</div>`;
}
function tempForm() {
  const d = S.sys || {}, us = (d.users || []).filter(u => u.active), rs = (d.roles || []).filter(r => r.kind !== 'admin');
  const tomorrow = new Date(Date.now() + 864e5).toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' });
  return `<h3>⏳ تكليف مؤقت / بديل</h3><form id="tpf">
    <label class="f"><span>المستخدم المكلَّف</span><select class="input" name="username" required><option value="">— اختر —</option>${us.map(u => `<option value="${esc(u.username)}">${esc(u.username)}${u.person ? ' — ' + esc(u.person) : ''}</option>`).join('')}</select></label>
    <label class="f"><span>الدور</span><select class="input" name="role" required><option value="">— اختر —</option>${rs.map(r => `<option value="${esc(r.code)}">${esc(r.name)}${r.mfa ? ' 🔐' : ''}</option>`).join('')}</select></label>
    <label class="f"><span>بدلاً من (اختياري)</span><select class="input" name="actingFor"><option value="">— تكليف إضافي —</option>${us.map(u => `<option value="${esc(u.username)}">${esc(u.username)}${u.person ? ' — ' + esc(u.person) : ''}</option>`).join('')}</select></label>
    <label class="f"><span>ينتهي في نهاية يوم</span><input class="input" type="date" name="until" required min="${tomorrow}"></label>
    <label class="f"><span>السبب / ملاحظة</span><input class="input" name="note" placeholder="مثال: إجازة سنوية لأمين الصندوق"></label>
    <div class="muted" style="font-size:12.5px">الأدوار 🔐 تتطلب أن يفعّل المكلَّف التحقق بخطوتين.</div>
    <div id="ferr"></div><div class="acts"><button class="btn" type="submit">إسناد</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`;
}
function bindTempForm() {
  $('#modal [data-close]').onclick = closeModal;
  $('#tpf').onsubmit = async e => { e.preventDefault(); const f = e.target, d = Object.fromEntries(new FormData(f));
    if (!d.actingFor) delete d.actingFor;
    const r = await busy(f.querySelector('[type=submit]'), () => call('SYS_ROLE_TEMP', d));
    if (!r.success) { $('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
    closeModal(); toast('تم الإسناد ✓'); render(); };
}
// فصل المهام: تنبيه عند جمع صلاحيات متعارضة لنفس المستخدم (التحقق الفعلي على الخادم عند كل عملية)
const SOD = [['treasury.payment.request', 'treasury.payment.approve', 'طلب الصرف واعتماده'], ['treasury.payment.approve', 'treasury.cheque.issue', 'اعتماد الصرف وإصدار الشيك'],
  ['grants.review', 'grants.approve', 'مراجعة المنح واعتمادها'], ['finance.journal', 'finance.period.close', 'تسجيل القيود وإقفال الفترة']];
function sodWarn(codes) {
  const rs = ((S.sys || {}).roles || []).filter(r => codes.includes(r.code));
  if (rs.some(r => r.kind === 'admin')) return '';
  const ps = new Set(rs.flatMap(r => (r.perms || []).map(p => p.code)));
  const hits = SOD.filter(([a, b]) => ps.has(a) && ps.has(b)).map(x => x[2]);
  return hits.length ? `<div class="alert warn">⚖️ تنبيه فصل المهام: هذه الأدوار تجمع ${hits.map(h => '«' + h + '»').join(' و')} لنفس الشخص. المنظومة تمنع نفس الشخص من تنفيذ المرحلتين على نفس المعاملة، لكن يُفضّل توزيعها على أشخاص مختلفين.</div>` : '';
}
const MOD_LBL = { core: '👤 الأعضاء والنظام', audit: '🕵️ التدقيق', governance: '🏛️ المجلس والقرارات', finance: '💰 الحسابات', treasury: '🏦 الخزينة والبنك', benefits: '🎁 المزايا', activities: '🎉 الأنشطة والأجهزة', grants: '🤝 المنح', reports: '📊 التقارير', medical: '🩺 الرعاية الطبية', hr: '🧑‍💼 الموارد البشرية والأجور', social: '💐 المناسبات' };
const ADMIN_ONLY = ['users.manage', 'settings.manage'];
function roleForm(r) {
  const perms = ((S.sys || {}).perms || []).filter(p => !ADMIN_ONLY.includes(p.code)), isNew = !r; r = r || { perms: [] };
  const mods = [...new Set(perms.map(p => p.module))];
  const has = c => (r.perms || []).find(x => x.code === c);
  return `<h3>${isNew ? '➕ دور جديد' : '✏️ تعديل دور: ' + esc(r.name)}</h3><form id="rlf">
    <div class="ja-form"><label class="f"><span>اسم الدور</span><input class="input" name="name" required minlength="3" value="${esc(r.name || '')}" placeholder="مثال: مسئول الرحلات"></label>
    <label class="f"><span>الرمز (إنجليزي)</span><input class="input" name="code" required dir="ltr" pattern="[A-Za-z][A-Za-z0-9_]{2,29}" value="${esc(r.code || '')}" ${isNew ? '' : 'readonly'} placeholder="TRIPS_HEAD"></label>
    <label class="f ja-wide"><span>المهام (وصف مختصر)</span><input class="input" name="description" value="${esc(r.description || '')}"></label></div>
    <label class="rl-mfa"><input type="checkbox" name="mfa" ${r.mfa ? 'checked' : ''}> 🔐 يتطلب تحققاً بخطوتين (للأدوار المالية والإدارية)</label>
    <div class="rl-perms">${mods.map(m => `<fieldset><legend>${MOD_LBL[m] || esc(m)}</legend>${perms.filter(p => p.module === m).map(p => { const x = has(p.code), money = /approve|payment|cheque/.test(p.code);
      return `<label class="rl-p"><input type="checkbox" name="perm" value="${esc(p.code)}" ${x ? 'checked' : ''}><span>${esc(p.name)}</span>${money ? `<input class="input rl-max" name="max_${esc(p.code)}" type="number" min="0" inputmode="numeric" placeholder="حد مالي" value="${x && x.max != null ? +x.max : ''}">` : ''}</label>`; }).join('')}</fieldset>`).join('')}</div>
    <div id="ferr"></div><div class="acts"><button class="btn" type="submit">حفظ الدور</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`;
}
function bindRoleForm() {
  $('#modal [data-close]').onclick = closeModal;
  $('#rlf').onsubmit = async e => { e.preventDefault(); const f = e.target;
    const d = { code: f.code.value.trim().toUpperCase(), name: f.name.value.trim(), description: f.description.value.trim(), mfa: f.mfa.checked,
      perms: [...f.querySelectorAll('[name=perm]:checked')].map(i => { const m = f.querySelector(`[name="max_${i.value}"]`); return { code: i.value, max: m && m.value !== '' ? m.value : null }; }) };
    const r = await busy(f.querySelector('[type=submit]'), () => call('SYS_ROLE_SAVE', d));
    if (!r.success) { $('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
    closeModal(); toast('اتحفظ الدور ✓'); render(); };
}
function userForm(u) {
  const roles = (S.sys || {}).roles || [], isNew = !u;
  u = u || { roles: [], active: true };
  return `<h3>${isNew ? 'مستخدم جديد' : 'تعديل ' + esc(u.username)}</h3><form id="uf">
    <label class="f"><span>اسم المستخدم (إنجليزي صغير)</span><input class="input" name="username" value="${esc(u.username || '')}" ${isNew ? '' : 'readonly'} required pattern="[a-z0-9_.]{3,30}" dir="ltr"></label>
    <label class="f"><span>${isNew ? 'كلمة مرور مؤقتة (8+ أحرف) — يُلزم بتغييرها' : 'كلمة مرور جديدة (اتركها فارغة لعدم التغيير)'}</span><input class="input" name="password" type="text" ${isNew ? 'required' : ''} minlength="8" dir="ltr" autocomplete="off"></label>
    <label class="f"><span>ربط بعضو (اختياري) — ابحث بالاسم أو الرقم الوظيفي</span><div class="row"><input class="input" id="upq" style="flex:1" placeholder="${esc(u.person || 'بحث…')}"><button class="btn sm sec" type="button" id="ups">بحث</button></div>
      <select class="input" name="personId" id="upsel" style="margin-top:6px"><option value="${esc(u.person_id || '')}">${esc(u.person || '— بدون ربط —')}</option>${u.person_id ? '<option value="">— إلغاء الربط —</option>' : ''}</select></label>
    <div class="f"><span class="muted" style="font-size:13px">الأدوار</span><div class="rolebox">${roles.map(r => `<label><input type="checkbox" name="role" value="${esc(r.code)}" ${(u.roles || []).includes(r.code) ? 'checked' : ''}><span><b>${esc(r.name)}</b>${r.mfa ? ' 🔐' : ''}<small class="muted" style="display:block">${esc(r.description || (r.kind === 'admin' ? 'كل الصلاحيات' : numAr((r.perms || []).length) + ' صلاحية'))}</small></span></label>`).join('')}</div></div>
    <div id="sodw">${sodWarn(u.roles || [])}</div>
    <label class="f"><input type="checkbox" name="active" ${u.active ? 'checked' : ''}> الحساب نشط</label>
    <div id="ferr"></div><div class="acts"><button class="btn" type="submit">حفظ</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`;
}
function bindUserForm(u) {
  $('#modal [data-close]').onclick = closeModal;
  $('#ups').onclick = async () => { const q = $('#upq').value.trim(); if (!q) return;
    const r = await call('SEARCH_PERSONS', { q }); if (!r.success) return toast(r.message, true);
    $('#upsel').innerHTML = '<option value="">— بدون ربط —</option>' + r.items.slice(0, 30).map(x => `<option value="${x.id}">${esc(x.full_name)} — ${esc(x.job_id || '')}</option>`).join(''); };
  $('#uf').querySelectorAll('[name=role]').forEach(c => c.onchange = () => { $('#sodw').innerHTML = sodWarn([...$('#uf').querySelectorAll('[name=role]:checked')].map(i => i.value)); });
  $('#uf').onsubmit = async e => { e.preventDefault(); const f = e.target;
    const d = { username: f.username.value.trim().toLowerCase(), active: f.active.checked, roles: [...f.querySelectorAll('[name=role]:checked')].map(i => i.value) };
    if (f.password.value) d.password = f.password.value;
    if (f.personId.value !== (u && u.person_id || '')) d.personId = f.personId.value || null;
    const r = await busy(f.querySelector('[type=submit]'), () => call('SYS_USER_SAVE', d));
    if (!r.success) { $('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
    closeModal(); toast('اتحفظ ✓' + (d.password ? ' — بلّغ المستخدم بكلمة المرور المؤقتة' : '')); render(); };
}
const ENT_LBL = { 'core.persons': 'الأشخاص', 'core.person_movements': 'الحركات', 'core.family_members': 'الأسرة', 'core.change_requests': 'طلبات التعديل', 'core.users': 'المستخدمون',
  'core.user_roles': 'أدوار المستخدمين', 'finance.entries': 'القيود', 'finance.budgets': 'الموازنة', 'treasury.cheques': 'الشيكات', 'treasury.receipts': 'المقبوضات', 'benefits.ledger': 'سجل المزايا',
  'governance.decisions': 'القرارات', 'governance.meetings': 'الاجتماعات', 'governance.attendance': 'الحضور', 'governance.candidates': 'المرشحون' };
const ACT_LBL = { INSERT: ['إضافة', 'ok'], UPDATE: ['تعديل', 'warn'], DELETE: ['حذف', 'bad'] };
function auditView() {
  const d = S.audit || {}, f = S.audF || {};
  return `<div class="card"><form id="auf" class="row">
      <select class="input" style="flex:1;min-width:140px" name="entity"><option value="">كل الجداول</option>${(d.entities || []).map(e => `<option value="${esc(e)}" ${f.entity === e ? 'selected' : ''}>${esc(ENT_LBL[e] || e)}</option>`).join('')}</select>
      <select class="input" style="flex:1;min-width:100px" name="action"><option value="">كل العمليات</option>${Object.entries(ACT_LBL).map(([k, [t]]) => `<option value="${k}" ${f.action === k ? 'selected' : ''}>${t}</option>`).join('')}</select>
      <input class="input" style="flex:1;min-width:100px" name="actor" value="${esc(f.actor || '')}" placeholder="المستخدم">
      <input class="input" style="flex:1" type="date" name="from" value="${esc(f.from || '')}"><input class="input" style="flex:1" type="date" name="to" value="${esc(f.to || '')}">
      <button class="btn">عرض</button></form></div>
    ${grid('audit', [
      { t: 'الوقت', v: x => dt(String(x.at).slice(0, 19).replace('T', ' ')), raw: x => x.at },
      { t: 'المستخدم', v: x => `<b>${esc(x.actor || 'SYSTEM')}</b>`, raw: x => x.actor || '' },
      { t: 'العملية', v: x => { const a = ACT_LBL[x.action] || [x.action, '']; return `<span class="pill ${a[1]}">${esc(a[0])}</span>`; }, raw: x => (ACT_LBL[x.action] || [x.action])[0] },
      { t: 'الجدول', v: x => esc(ENT_LBL[x.entity] || x.entity), raw: x => ENT_LBL[x.entity] || x.entity },
      { t: 'الحقول المتغيّرة', v: x => x.action === 'UPDATE' ? esc((x.changed || []).map(k => FIELD_LBL[k] || k).join('، ')) : '<span class="muted">السجل كاملاً</span>', raw: x => (x.changed || []).join(' ') },
      { t: 'السبب', v: x => esc(x.reason || ''), raw: x => x.reason || '' },
    ], d.items, { title: '🛡️ سجل التدقيق', file: 'audit-log', attr: x => `data-aud="${x.id}"`, empty: 'لا سجلات في الفترة' })}`;
}
function auditModal(x) {
  const b = x.before || {}, a = x.after || {}, keys = [...new Set([...Object.keys(b), ...Object.keys(a)])].filter(k => x.action !== 'UPDATE' || JSON.stringify(b[k]) !== JSON.stringify(a[k]));
  const fv = v => v == null ? '<span class="muted">—</span>' : esc(typeof v === 'object' ? JSON.stringify(v) : v);
  return `<h3>${esc((ACT_LBL[x.action] || [x.action])[0])} — ${esc(ENT_LBL[x.entity] || x.entity)}</h3>
    <div class="muted">${dt(String(x.at).slice(0, 19).replace('T', ' '))} · بواسطة <b>${esc(x.actor || 'SYSTEM')}</b> · سجل #${x.id}${x.reason ? ' · السبب: ' + esc(x.reason) : ''}</div>
    <div class="gtw" style="margin-top:10px"><table class="pm"><thead><tr><th>الحقل</th>${x.action !== 'INSERT' ? '<th>قبل</th>' : ''}${x.action !== 'DELETE' ? '<th>بعد</th>' : ''}</tr></thead><tbody>
    ${keys.filter(k => !/password|hash|salt/.test(k)).map(k => `<tr><td><b>${esc(FIELD_LBL[k] || k)}</b></td>${x.action !== 'INSERT' ? `<td class="old">${fv(b[k])}</td>` : ''}${x.action !== 'DELETE' ? `<td class="new">${fv(a[k])}</td>` : ''}</tr>`).join('')}</tbody></table></div>
    <div class="acts"><button class="btn sec" type="button" data-close>إغلاق</button></div>`;
}


// ───────── التقويم الموحّد ─────────
const MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
function calEvents() {
  const ev = [], add = (date, icon, title, kind, link) => { if (date) ev.push({ date: String(date).slice(0, 10), icon, title, kind, link }); };
  (S.acts || []).forEach(a => {
    const link = (isStaff() && can('activities.manage') ? '#/actadmin/' : '#/trip/') + a.id;
    const st = new Date(a.start_date), en = new Date(a.end_date || a.start_date);
    for (let d = new Date(st), i = 0; d <= en && i < 31; d.setDate(d.getDate() + 1), i++) add(iso(d), '🚌', a.title, 'act', link);
    if (a.booking_close) add(a.booking_close, '⏰', 'آخر حجز: ' + a.title, 'dead', link);
  });
  (S.seasons || []).forEach(x => { const link = (isStaff() && can('summer.manage') ? '#/sumadmin/' : '#/season/') + x.id;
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
function memberListsView() {
  const r = S.mlist || {}, f = S.mlF || {}, fc = r.facets || {};
  const sel = (k, lbl) => `<select class="input" name="${k}" style="flex:1;min-width:130px"><option value="">${lbl}: الكل</option>${Object.entries(fc[k] || {}).sort((a, b) => b[1] - a[1])
    .filter(([v]) => v !== '—').map(([v, n]) => `<option value="${esc(v)}" ${f[k] === v ? 'selected' : ''}>${esc(v)} (${numAr(n)})</option>`).join('')}</select>`;
  const presets = [['', 'كل الأعضاء'], ['pens', '⚠️ معاش بلا تاريخ معاش'], ['phone', '📵 بلا موبايل'], ['nid', '🪪 بلا رقم قومي'], ['gen', '✅ النقابة العامة النشطين']];
  return `<div class="card"><form id="mlf" class="row">${sel('union_org', 'التنظيم')}${sel('member_state', 'الحالة')}${sel('workplace', 'جهة العمل')}${sel('job_title', 'الوظيفة')}${sel('grade', 'الدرجة')}
      <select class="input" name="missing" style="flex:1;min-width:130px"><option value="">كل البيانات</option>${[['phone', 'بلا موبايل'], ['national_id', 'بلا رقم قومي'], ['hire_date', 'بلا تاريخ تعيين'], ['retirement_date', 'معاش بلا تاريخ معاش']].map(([v, t]) => `<option value="${v}" ${f.missing === v ? 'selected' : ''}>${t}</option>`).join('')}</select>
      <button class="btn">تطبيق</button></form>
    <div class="chips" style="margin-top:10px">${presets.map(([k, t]) => `<button class="btn sm sec" data-mlp="${k}">${t}</button>`).join('')}
      <button class="btn sm gold" type="button" data-act="gaRepPrint">🏛️ تقرير وكشف الجمعية العمومية (نقابة عامة)</button></div></div>
    <div class="kpis"><div class="kpi"><i>👥</i><div><b>${numAr(r.total)}</b><small>عضو في الكشف</small></div></div>
      ${Object.entries(r.byState || {}).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, v]) => `<div class="kpi"><i>🪪</i><div><b>${numAr(v)}</b><small>${esc(k)}</small></div></div>`).join('')}</div>
    ${fixBox(r, f)}
    <div class="mlist-wrap">${grid('mlist', [
      { t: 'م', v: (x, i) => `<span class="ml-idx">${numAr((i || 0) + 1)}</span>`, raw: () => 0 },
      { t: 'الوظيفي', v: x => x.job_id ? `<span class="m-job-pill">${esc(x.job_id)}</span>` : '<span class="muted">—</span>', raw: x => jobSortNum(x.job_id), num: true },
      { t: 'الاسم الرباعي', v: x => `<div class="m-nm" title="${esc(x.full_name)}">${esc(x.full_name)}</div>`, raw: x => x.full_name },
      { t: 'الموبايل', v: x => x.phone ? `<span class="dt ml-ph">${esc(x.phone)}</span>` : '<span class="muted">—</span>', raw: x => x.phone || '' },
      { t: 'جهة العمل', v: x => `<span class="ml-wp" title="${esc(x.workplace || '')}">${esc(x.workplace || '—')}</span>`, raw: x => x.workplace || '' },
      { t: 'الوظيفة / الدرجة', v: x => { const j = (x.job_title || '').trim(), g = (x.grade || '').trim(); const showG = g && g !== j; return `<div class="ml-job" title="${esc(j + (showG ? ' — ' + g : ''))}"><b>${esc(j || '—')}</b>${showG ? `<small>${esc(g)}</small>` : ''}</div>`; }, raw: x => x.job_title || '' },
      { t: 'التعيين', v: x => x.hire_date ? dt(x.hire_date) : '<span class="muted">—</span>', raw: x => x.hire_date || '' },
      { t: 'المعاش', v: x => { const rd = legalRetireDate(x); if (!rd) return '<span class="muted">—</span>';
          const d = (new Date(rd) - Date.now()) / 864e5;
          return `<div class="ml-ret">${dt(rd)}${d >= 0 && d <= 365 ? '<small class="ml-soon">خلال سنة</small>' : ''}</div>`; }, raw: x => legalRetireDate(x) || '' },
      { t: 'الحالة', v: x => { const st = x.member_state || '—'; const nonGen = x.union_org && x.union_org !== 'النقابة العامة'; return `<div class="ml-st"><span class="pill ${st === 'نشط' ? 'ok' : ''}">${esc(st)}</span>${nonGen ? `<small class="ml-org">${esc(x.union_org)}</small>` : ''}</div>`; }, raw: x => `${x.member_state || ''} ${x.union_org || ''}` },
    ], sortMembers(r.items), { title: '📋 كشف الأعضاء (مرتب بالرقم الوظيفي تصاعدياً)', file: 'members-list', attr: x => `data-person="${x.id}"`, empty: 'لا أعضاء مطابقين' })}</div>
    <div class="card"><h2>🏢 التوزيع حسب جهة العمل</h2>${bars(r.byWorkplace)}</div>`;
}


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
const ENT_DOC = { cheque: ['🧾 شيك', id => '#/cheque/' + id], payreq: ['📝 طلب صرف', () => '#/payreqs'], receipt: ['📥 مقبوضات', () => '#/receipts'], entry: ['📒 قيد', () => '#/entries'], grant: ['🎁 منحة', () => '#/grantsadmin'],
  meeting: ['🗓️ اجتماع', id => '#/meeting/' + id], decision: ['⚖️ قرار', () => '#/decisions'], person: ['👤 عضو', id => '#/person/' + id], activity: ['🚌 نشاط', id => '#/actadmin/' + id], general: ['🗂️ عام', () => '#/archive'] };
function archiveView() {
  const f = S.arcF || {}, all = S.arc || [];
  const cnt = k => all.filter(d => d.entity_type === k).length, st = k => all.filter(d => (d.storage || 'server') === k).length;
  const hub = `<div class="card"><h2>🗂️ وحدة المستندات</h2>
    <div class="muted" style="margin-bottom:8px">المستندات تُحفظ على <b>Google Drive</b> أو <b>الهارد المحلي</b> وتُربط هنا بالرابط أو المسار — لا تُرفع على الخادم. كل طلب وشيك وقرار وعضو له مكان مستندات خاص داخل شاشته.</div>
    <div class="doc-hub">${Object.entries(ENT_DOC).map(([k, [t]]) => `<button class="doc-fold${f.entityType === k ? ' on' : ''}" data-docfold="${k}"><span>${t.split(' ')[0]}</span><b>${esc(t.split(' ').slice(1).join(' '))}</b><small>${numAr(cnt(k))} مستند</small></button>`).join('')}</div>
    <div class="chips" style="margin-top:8px"><span class="pill">🟢 Drive: ${numAr(st('drive'))}</span><span class="pill">💽 محلي: ${numAr(st('local'))}</span><span class="pill">🔗 روابط: ${numAr(st('link'))}</span><span class="pill">🖼️ على الخادم: ${numAr(st('server'))}</span></div></div>`;
  return hub + `<div class="card"><form id="arcf" class="row"><input class="input" name="q" value="${esc(f.q || '')}" placeholder="بحث في وصف المستند" style="flex:2;min-width:150px">
      <select class="input" name="entityType" style="flex:1;min-width:120px"><option value="">كل السجلات</option>${Object.entries(ENT_DOC).map(([k, [t]]) => `<option value="${k}" ${f.entityType === k ? 'selected' : ''}>${t}</option>`).join('')}</select>
      <select class="input" name="docType" style="flex:1;min-width:120px"><option value="">كل الأنواع</option>${DOC_TYPES.map(t => `<option ${f.docType === t ? 'selected' : ''}>${t}</option>`).join('')}</select>
      <button class="btn">بحث</button></form></div>
    ${docsBox('general', 'archive', '🗂️ مستندات عامة (لوائح، خطابات، عقود…)')}
    ${grid('arc', [
      { t: 'التاريخ', v: d => dt(String(d.at).slice(0, 10)), raw: d => d.at },
      { t: 'المستند', v: d => `${DOC_ICON(d)} <b>${esc(d.title)}</b>`, raw: d => d.title },
      { t: 'مكان الحفظ', v: d => esc(DOC_STORE[d.storage || 'server']), raw: d => d.storage || 'server' },
      { t: 'النوع', v: d => esc(d.doc_type), raw: d => d.doc_type },
      { t: 'مرفق بـ', v: d => `<a href="${(ENT_DOC[d.entity_type] || ['', () => '#'])[1](d.entity_id)}">${(ENT_DOC[d.entity_type] || [d.entity_type])[0]}</a>`, raw: d => (ENT_DOC[d.entity_type] || [d.entity_type])[0] },
      { t: 'رفعه', v: d => esc(d.by || ''), raw: d => d.by || '' },
      { t: 'الحجم', v: d => d.size ? Math.ceil(d.size / 1024) + ' ك.ب' : '—', raw: d => d.size || 0, num: true },
    ], S.arc, { title: '📚 كل المستندات', file: 'archive', attr: d => `data-docopen="${d.id}"`, empty: 'لا مستندات' })}`;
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
function applyPaste(mode) {
  const lines = $('#pasteBox').value.split(/\r?\n/).map(l => l.split(/\t|,|;/).map(x => x.trim())).filter(x => x[0]);
  const byJob = {}; (S.mlist.items || []).forEach(x => { if (x.job_id) byJob[String(x.job_id).trim()] = x; });
  let ok = 0; const miss = [], bad = [];
  lines.forEach(([job, val]) => { job = String(job).replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)); const x = byJob[job];
    if (!x) { if (/\d/.test(job)) miss.push(job); return; }
    const v = mode === 'ret' ? parseAnyDate(val) : String(val || '').replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/\D/g, '').replace(/^1(\d{9})$/, '01$1');
    if (!v || (mode === 'phone' && !/^01\d{9}$/.test(v))) { bad.push(job); return; }
    const inp = document.querySelector(`[data-fix="${x.id}"]`); if (inp) { inp.value = v; inp.classList.add('filled'); ok++; } });
  $('#pasteRes').innerHTML = `<div class="alert ${miss.length || bad.length ? 'warn' : 'ok'}" style="margin-top:6px">اتملى ${ok} صف — راجعهم (باللون الأخضر) واضغط «حفظ المكتوب».
    ${miss.length ? `<br>أرقام وظيفية مش في الكشف (${miss.length}): ${miss.slice(0, 20).map(esc).join('، ')}` : ''}${bad.length ? `<br>قيمة غير مفهومة (${bad.length}): ${bad.slice(0, 20).map(esc).join('، ')}` : ''}</div>`;
}

function fixBox(r, f) {
  const mode = f.missing === 'retirement_date' && can('profile.movement') && can('profile.edit') ? 'ret' : f.missing === 'phone' && can('profile.edit') ? 'phone' : null;
  if (!mode || !(r.items || []).length) return '';
  const rows = r.items.slice(0, 200);
  return `<div class="card fixbox"><h2>✍️ استكمال ${mode === 'ret' ? 'تواريخ المعاش' : 'أرقام الموبايل'} (${numAr(rows.length)})</h2>
    <div class="muted">${mode === 'ret' ? 'اكتب تاريخ المعاش لكل عضو (من كشف شئون العاملين) — المنظومة هتسجّله «نشط» من تعيينه لحد تاريخ المعاش، و«معاش» بعده، فمعاملاته القديمة تتقبل صح. اللي مش عارف تاريخه سيبه فاضي.' : 'اكتب الموبايل للي عندك رقمه وسيب الباقي فاضي.'}</div>
    <div class="gtw" style="margin-top:8px"><table class="bt"><thead><tr><th>الاسم</th><th>الرقم الوظيفي</th><th>${mode === 'ret' ? 'تاريخ التعيين' : 'جهة العمل'}</th><th>${mode === 'ret' ? 'تاريخ المعاش' : 'الموبايل'}</th></tr></thead><tbody>
    ${rows.map(x => `<tr><td class="nm" data-l="الاسم"><b>${esc(x.full_name)}</b></td><td data-l="الرقم">${esc(x.job_id || '')}</td><td data-l="${mode === 'ret' ? 'التعيين' : 'الجهة'}">${mode === 'ret' ? dt(x.hire_date) || '<span class="muted">—</span>' : esc(x.workplace || '—')}</td>
      <td data-l="${mode === 'ret' ? 'المعاش' : 'الموبايل'}"><input class="input fixin" data-fix="${x.id}" ${mode === 'ret' ? `type="date" min="${esc(x.hire_date || '')}" max="${todayEg()}"` : 'inputmode="tel" dir="ltr" placeholder="01xxxxxxxxx"'}></td></tr>`).join('')}</tbody></table></div>
    <details class="paste" style="margin-top:10px"><summary><b>📋 لصق من Excel</b> <span class="muted">— انسخ عمودين: الرقم الوظيفي ثم ${mode === 'ret' ? 'تاريخ المعاش' : 'الموبايل'}</span></summary>
      <textarea class="input" id="pasteBox" rows="5" dir="ltr" placeholder="${mode === 'ret' ? '97117   30/06/2020' : '97117   01012345678'}"></textarea>
      <button class="btn sm" data-act="pasteApply" data-mode="${mode}" style="margin-top:6px">مطابقة وتعبئة الجدول</button><div id="pasteRes"></div></details>
    <div class="row" style="margin-top:10px"><input class="input" id="fixReason" placeholder="مصدر البيانات (مثلاً: كشف شئون العاملين نوفمبر 2026)" style="flex:1;min-width:200px">
      <button class="btn gold" data-act="fixSave" data-mode="${mode}">💾 حفظ المكتوب</button></div><div id="fixres"></div></div>`;
}

// ───────── التقرير السنوي للجمعية العمومية ─────────
function annualGenStats(A) {
  A = A || {};
  const y = A.year || String(new Date().getFullYear());
  const m = (A.rep && A.rep.members) || {};
  const today = todayEg();
  const yEnd = `${y}-12-31`;
  const asOf = yEnd < today ? yEnd : today;
  if (m.general) return m.general;
  const src = A.memAll || S.memAll;
  if (Array.isArray(src) && src.length) {
    const gen = src.filter(x => x.union_org === 'النقابة العامة' && (!x.hire_date || x.hire_date <= asOf));
    const byState = {};
    let male = 0, female = 0, nog = 0;
    gen.forEach(x => {
      const retiredByAsOf = x.retirement_date && x.retirement_date <= asOf;
      const st = x.member_state === 'نشط' && retiredByAsOf ? 'معاش' : (x.member_state || 'غير محدد');
      byState[st] = (byState[st] || 0) + 1;
      if (st === 'نشط') {
        if (x.gender === 'ذكر') male++;
        else if (x.gender === 'أنثى') female++;
        else nog++;
      }
    });
    return { asOf, total: gen.length, ga: { total: male + female + nog, male, female, nog }, byState };
  }
  const st = m.byState || {}, act = +(st['نشط'] || 0);
  const gTot = +((m.byOrg && m.byOrg['النقابة العامة']) || m.total || 0);
  return { asOf, total: gTot, ga: { total: act, male: null, female: null, nog: 0 }, byState: st };
}
function annualMembershipHTML(A) {
  const y = (A && A.year) || new Date().getFullYear();
  const g = annualGenStats(A), ga = g.ga || {}, tot = +g.total || 0;
  const pct = (n, base) => base > 0 ? numAr(Math.round((n / base) * 1000) / 10) + '%' : '٠%';
  const states = Object.entries(g.byState || {}).sort((a, b) => (a[0] === 'نشط' ? -1 : b[0] === 'نشط' ? 1 : b[1] - a[1]));
  const gaTot = +ga.total || 0;
  const hasGender = ga.male != null && ga.female != null;
  const gaTbl = `<table class="ed-tbl ann-ga-tbl">
    <thead><tr><th>الجمعية العمومية (النقابة العامة · نشط)</th><th class="c">ذكور</th><th class="c">إناث</th>${ga.nog ? '<th class="c">غير محدد</th>' : ''}<th class="c">الإجمالي</th></tr></thead>
    <tbody><tr>
      <td><b>أعضاء الجمعية العمومية</b></td>
      <td class="c"><b>${hasGender ? numAr(ga.male) : '—'}</b>${hasGender && gaTot ? ` <small class="muted">(${pct(ga.male, gaTot)})</small>` : ''}</td>
      <td class="c"><b>${hasGender ? numAr(ga.female) : '—'}</b>${hasGender && gaTot ? ` <small class="muted">(${pct(ga.female, gaTot)})</small>` : ''}</td>
      ${ga.nog ? `<td class="c">${numAr(ga.nog)}</td>` : ''}
      <td class="c"><b>${numAr(gaTot)}</b></td>
    </tr></tbody></table>`;
  const stTbl = `<table class="ed-tbl ann-st-tbl">
    <thead><tr><th>حالة العضوية (النقابة العامة)</th><th class="c">العدد</th><th class="c">النسبة</th></tr></thead>
    <tbody>${states.map(([k, v]) => `<tr><td>${k === 'نشط' ? '<b>نشط</b>' : esc(k)}</td><td class="c"><b>${numAr(v)}</b></td><td class="c">${pct(v, tot)}</td></tr>`).join('') || '<tr><td colspan="3" class="c muted">لا بيانات</td></tr>'}</tbody>
    <tfoot><tr><th>إجمالي أعضاء النقابة العامة</th><th class="c">${numAr(tot)}</th><th class="c">١٠٠%</th></tr></tfoot></table>`;
  return `<p>بلغ إجمالي أعضاء <b>النقابة العامة</b> خلال عام <b>${esc(y)}</b> عدد <b>${numAr(tot)}</b> عضواً، منهم <b>${numAr(gaTot)}</b> عضو جمعية عمومية (نشط)${hasGender ? ` (<b>${numAr(ga.male)}</b> ذكور · <b>${numAr(ga.female)}</b> إناث)` : ''}.</p>
    <div class="ann-mem-wrap">${gaTbl}${stTbl}</div>`;
}
function annualView() {
  const A = S.annual || {}, y = A.year, r = A.rep || {}, b = A.ben || {}, f = r.finance || {};
  const meets = (A.meetings || []).filter(x => String(x.meeting_date).startsWith(y)), decs = (A.decisions || []).filter(x => String(x.meeting_date).startsWith(y));
  const byCat = {}; decs.forEach(d => { byCat[d.category || 'أخرى'] = (byCat[d.category || 'أخرى'] || 0) + 1; });
  const years = r.years || [];
  const tbl = (head, rows) => `<table class="ed-tbl"><thead><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.join('') || `<tr><td colspan="${head.length}" class="muted">لا بيانات</td></tr>`}</tbody></table>`;
  return `<div class="card noprint row"><select class="input" id="annY" style="max-width:160px">${years.map(x => `<option ${String(x) === String(y) ? 'selected' : ''}>${x}</option>`).join('')}</select>
      <button class="btn" data-act="annGo">عرض</button><button class="btn gold" data-act="annPrint">🖨️ طباعة / PDF</button>
      </div>
    <div class="annual">
    <div class="ann-cover"><img src="img/logo-union.png" alt=""><div style="font-size:12px;font-weight:700;color:#64748b;margin-top:6px">${ORG_HEAD}</div><h1>${ORG_COMMITTEE}</h1><h2>التقرير السنوي لمجلس الإدارة عن عام ${esc(y)}</h2>
      <div class="muted">مقدَّم إلى الجمعية العمومية الموقرة — أُعد آلياً من منظومة النقابة في ${dt(todayEg())}</div></div>
    <section><h3>أولاً: العضوية</h3>
      ${annualMembershipHTML(A)}</section>
    <section><h3>ثانياً: نشاط مجلس الإدارة</h3>
      <p>عقد المجلس <b>${numAr(meets.length)}</b> اجتماعاً خلال العام، وأصدر <b>${numAr(decs.length)}</b> قراراً.</p>
      <div class="ann2">${tbl(['الاجتماع', 'التاريخ', 'الحضور', 'القرارات'], meets.slice().reverse().map(x => `<tr><td>${esc(x.title)}</td><td>${dt(x.meeting_date)}</td><td class="c">${x.present ? numAr(x.present) + '/' + numAr(x.seats) : '—'}</td><td class="c">${numAr(x.decisions_count)}</td></tr>`))}
        ${tbl(['تصنيف القرارات', 'العدد'], Object.entries(byCat).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<tr><td>${esc(k)}</td><td class="n">${numAr(v)}</td></tr>`))}</div></section>
    <section><h3>ثالثاً: الموقف المالي</h3>
      <p>بلغت الإيرادات <b>${money(f.revenue)}</b> جنيه، والمصروفات <b>${money(f.expense)}</b> جنيه، بـ${+f.revenue - +f.expense >= 0 ? 'فائض' : 'عجز'} قدره <b>${money(Math.abs(+f.revenue - +f.expense))}</b> جنيه.
        ورصيد البنك الدفتري الحالي ${money(f.bank)} جنيه، والعُهد تحت التسوية ${money(f.custody)} جنيه.</p>
      ${fsTables()}</section>
    <section><h3>رابعاً: الخدمات والمزايا المقدَّمة للأعضاء</h3>
      <p>استفاد <b>${numAr(b.beneficiaries)}</b> عضواً من مزايا النقابة بإجمالي <b>${money(b.total)}</b> جنيه.</p>
      <div class="ann2">${tbl(['البند', 'المستفيدون', 'القيمة'], (b.byCategory || []).map(c => `<tr><td>${esc(c.category)}</td><td class="n">${numAr(c.people)}</td><td class="n">${money(c.total)}</td></tr>`))}
        ${tbl(['المنحة', 'المصروف', 'القيمة'], ((r.grants || {}).byType || []).map(g => `<tr><td>${esc(g.type)}</td><td class="n">${numAr(g.paid)}</td><td class="n">${money(g.amount)}</td></tr>`))}</div></section>
    <section><h3>خامساً: الأنشطة والرحلات</h3>
      ${tbl(['النشاط', 'التاريخ', 'المشاركون', 'المحصّل', 'دعم النقابة'], (r.activities || []).map(a => `<tr><td>${esc(a.title)}</td><td>${dt(a.date)}</td><td class="n">${numAr(a.people)}</td><td class="n">${money(a.collected)}</td><td class="n">${money(a.subsidy)}</td></tr>`))}
      ${(r.summer || []).length ? tbl(['المصيف', 'الحالة', 'الطلبات', 'الدعم'], r.summer.map(x => `<tr><td>${esc(x.title)}</td><td>${esc(x.status)}</td><td class="n">${numAr(x.applied)}</td><td class="n">${money(x.subsidy)}</td></tr>`)) : ''}</section>
    ${edSigs(null, 'ANNUAL-' + y)}
    </div>`;
}

// ───────── ملخص العضو ─────────
function memberStrip() {
  const s = S.mySum; if (!s) return '';
  const it = (i, v, l, href) => `<a class="kpi" href="${href}"><i>${i}</i><div><b>${v}</b><small>${l}</small></div></a>`;
  return `<div class="kpis">${it('🏅', money(s.ben), 'إجمالي استفاداتك', '#/mybenefits')}${it('🎫', numAr(s.bk), 'حجوزات قائمة', '#/mytrips')}
    ${it('🎁', numAr(s.grt), 'طلبات منح تحت الإجراء', '#/grants')}${it('👨‍👩‍👧', numAr(s.fam), 'أفراد الأسرة', '#/family')}</div>`;
}

// ───────── بوابة العضو المؤسسية (المرحلة 36) ─────────
// ───────── تطبيق العضو ─────────
const MEMBER_SERVICES = [
  { i: '🎁', b: 'الرعاية الاجتماعية', s: 'زواج · مولود · وفاة · تفوق · علاج', href: '#/grants', key: 'grants' },
  { i: '🩺', b: 'الرعاية الطبية', s: 'الأهلية والتغطية والطلبات الطبية', href: '#/medical', key: 'medical' },
  { i: '🚌', b: 'الأنشطة والرحلات', s: 'احجز لك ولأسرتك', href: '#/trips', key: 'trips' },
  { i: '🎫', b: 'حجوزاتي', s: 'متابعة الحجز والسداد', href: '#/mytrips', key: 'mytrips' },
  { i: '🏖️', b: 'المصايف', s: 'قدّم على المصيف وتابع الفوج', href: '#/summer', key: 'summer' },
  { i: '📱', b: 'أجهزة بالتقسيط', s: 'العروض المتاحة', href: '#/devices', key: 'devices' },
  { i: '🕋', b: 'العمرة والحج', s: 'عروض الشركات المعتمدة', href: '#/umrah', key: 'umrah' },
  { i: '📚', b: 'حجز الكتب', s: 'الكتب الخارجية للأولاد بالتقسيط', href: C.BOOKS_URL, ext: true, sso: true, key: 'books' },
];
const QUICK = ['grants', 'medical', 'books', 'trips', 'mytrips', 'profile'];
const svcTile = t => `<a class="qa" href="${esc(t.href)}" ${t.ext ? 'target="_blank" rel="noopener"' : ''}${t.sso ? ' data-books-sso' : ''}><span class="qa-ic">${t.i}</span><b>${esc(t.b)}</b>${t.s ? `<small>${esc(t.s)}</small>` : ''}</a>`;
function trackItem(x) {
  const st = x.stages || [], idx = Math.max(0, +x.idx || 0), pct = st.length > 1 ? Math.round((idx / (st.length - 1)) * 100) : 100;
  return `<a class="trk" href="${esc(x.mylink || '#/myrequests')}"><div class="trk-hd"><span class="trk-ic">${x.icon || '📄'}</span><div style="flex:1;min-width:0"><b>${esc(x.module || x.title || 'طلب')}</b>
      <small class="muted">${[x.ref, x.actor ? 'عند: ' + x.actor : ''].filter(Boolean).map(esc).join(' · ')}</small></div><span class="pill ${pct >= 100 ? 'ok' : 'warn'}">${esc(x.status || st[idx] || '')}</span></div>
    <div class="trk-bar"><i style="width:${pct}%"></i></div>
    <div class="trk-steps">${st.map((t, k) => `<span class="${k < idx ? 'done' : k === idx ? 'cur' : ''}">${esc(t)}</span>`).join('')}</div></a>`;
}
// ── الترقيات: المستوفون للمدة البينية (في الانتظار) + المعتمدون للدرجات (بعد الاعتماد) + تصدير PDF / PNG (مقسّمة لصفحات) / XLSX ──
const PROMO_ORD = [
  'مهندس أول', 'مهندس ثان', 'مهندس ثالث',
  'أخصائي أول', 'أخصائي ثان', 'أخصائي ثالث',
  'رئيس فنيين', 'فني أول', 'فني ثان', 'فني ثالث', 'فني رابع', 'فني خامس',
  'رئيس كتاب', 'كاتب أول', 'كاتب ثان', 'كاتب ثالث', 'كاتب رابع', 'كاتب خامس',
  'حرفي أول', 'حرفي ثان', 'حرفي ثالث', 'حرفي رابع', 'حرفي خامس',
  'معاون ثالث', 'معاون رابع', 'معاون خامس', 'معاون سادس'
];
const promoGradeRank = g => {
  const i = PROMO_ORD.indexOf(String(g || '').trim());
  if (i !== -1) return i;
  const s = String(g || '');
  if (/مهندس/.test(s)) return 100;
  if (/أخصائي|اخصائي/.test(s)) return 200;
  if (/فني/.test(s)) return 300;
  if (/كاتب|كتاب/.test(s)) return 400;
  if (/حرفي/.test(s)) return 500;
  if (/معاون/.test(s)) return 600;
  return 999;
};
const promoGroupOf = g => {
  const t = String(g || '');
  if (/مهندس/.test(t)) return 'المجموعة الهندسية (مهندسون)';
  if (/أخصائي|اخصائي/.test(t)) return 'مجموعة الأخصائيين';
  if (/فني/.test(t)) return 'المجموعة الفنية';
  if (/كاتب|كتاب/.test(t)) return 'المجموعة المكتبية';
  if (/حرفي/.test(t)) return 'المجموعة الحرفية';
  if (/معاون/.test(t)) return 'مجموعة الخدمة المعاونة';
  return 'مجموعات أخرى';
};
function promoGroupedLines(rows) {
  const grpCnt = {}, subCnt = {};
  rows.forEach(x => {
    const g = promoGroupOf(x.grade), sub = `${x.grade} ← ${x.target}`;
    grpCnt[g] = (grpCnt[g] || 0) + 1;
    subCnt[sub] = (subCnt[sub] || 0) + 1;
  });
  const out = [];
  let curG = '', curSub = '', seq = 0;
  rows.forEach(x => {
    const g = promoGroupOf(x.grade), sub = `${x.grade} ← ${x.target}`;
    if (g !== curG) { curG = g; out.push({ kind: 'grp', title: g, count: grpCnt[g] }); }
    if (sub !== curSub) { curSub = sub; seq = 0; out.push({ kind: 'sub', title: sub, count: subCnt[sub] }); }
    seq++;
    out.push({ kind: 'row', seq, x });
  });
  return out;
}
const promoParseJobs = txt => [...new Set(String(txt || '')
  .replace(/[٠-٩]/g, d => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
  .split(/[\s,،;؛|]+/)
  .map(s => s.trim())
  .filter(Boolean))];
const promoDecShort = x => {
  const no = (x && x.decision_no || '').trim(), dtStr = (x && x.decision_date || '').trim();
  if (no && dtStr) return `رقم ${no} (${fmtDate(dtStr)})`;
  if (no) return `رقم ${no}`;
  if (dtStr) return fmtDate(dtStr);
  return '—';
};
function promoData(mode) {
  const A = S.promoAdm || {}, r = A.round, F = S.promoF || (S.promoF = { ks: [], q: '', tab: 'pending', dec: '' });
  if (!Array.isArray(F.ks)) F.ks = F.k ? [F.k] : [];
  const isApp = (mode || F.tab) === 'approved';
  const activeCutoff = (A.as_of || (r && r.cutoff) || '');
  const raw = isApp ? (A.approved || []) : (A.items || []);
  const norm = raw.map(x => ({
    id: x.id, name: x.name, job: x.job || '', wp: x.wp || '',
    grade: x.grade || '—', since: x.since || '',
    target: isApp ? (x.to_grade || x.next || '—') : (x.next || '—'),
    date: isApp ? (x.effective || (r && r.cutoff) || '') : (x.due || ''),
    decision_no: x.decision_no || '',
    decision_date: x.decision_date || '',
  }));
  norm.sort((a, b) => (promoGradeRank(a.grade) - promoGradeRank(b.grade)) || (promoGradeRank(a.target) - promoGradeRank(b.target)) || String(a.date || a.since || '9999').localeCompare(String(b.date || b.since || '9999')) || (jobSortNum(a.job) - jobSortNum(b.job)) || String(a.name || '').localeCompare(String(b.name || ''), 'ar'));
  const decs = isApp ? [...new Set(norm.map(x => x.decision_no).filter(Boolean))] : [];
  const decF = (isApp && F.dec && decs.includes(F.dec)) ? F.dec : '';
  const afterDec = decF ? norm.filter(x => x.decision_no === decF) : norm;
  const key = x => x.grade + ' ← ' + x.target;
  const by = {};
  afterDec.forEach(x => { const k = key(x); by[k] = (by[k] || 0) + 1; });
  const ks = F.ks.filter(k => k in by);
  const q = (F.q || '').trim();
  const rows = afterDec.filter(x => (!ks.length || ks.includes(key(x))) && (!q || [x.name, x.job, x.wp, x.grade, x.target, x.decision_no].join(' ').includes(q)));
  const filterLbl = !ks.length ? 'جميع الفئات' : ks.length === 1 ? ks[0] : `${numAr(ks.length)} فئات (${ks.join(' · ')})`;
  const shortFilterLbl = !ks.length ? '' : ks.length === 1 ? ks[0] : `${numAr(ks.length)} فئات محددة`;
  return { A, r, F, ks, isApp, activeCutoff, decs, decF, norm, by, rows, filterLbl, shortFilterLbl };
}
function promoReportHTML(mode, opts = {}) {
  const { r, ks, isApp, activeCutoff, decF, rows, filterLbl, shortFilterLbl } = promoData(mode);
  const pub = !!opts.publish;
  const ttl = isApp ? 'كشف المرقيين الفعليين (المعتمدون بأمر إداري)' : 'كشف المستحقين للترقية (المستوفون للمدة البينية)';
  const roundTtl = (r && r.title) || 'حركة الترقيات';
  const byG = {};
  rows.forEach(x => { byG[x.target] = (byG[x.target] || 0) + 1; });
  const allG = Object.entries(byG);
  const decSample = decF ? rows.find(x => x.decision_no === decF) : null;
  const decMeta = decF ? `أمر إداري رقم ${decF}${decSample && decSample.decision_date ? ' بتاريخ ' + fmtDate(decSample.decision_date) : ''}` : '';
  const subTxt = pub
    ? (isApp ? `تهنئ اللجنة النقابية السادة الأعضاء المرقيين فعلياً — ألف مبروك وبالتوفيق الدائم${decMeta ? ' · ' + esc(decMeta) : ''}${ks.length ? ' · ' + esc(filterLbl) : ''}`
             : `يُنشر للسادة الأعضاء المستوفين للمدة البينية حتى تاريخ ${dt(activeCutoff)} للمراجعة والاطلاع${ks.length ? ' · ' + esc(filterLbl) : ''}`)
    : `${isApp ? 'السادة الأعضاء الذين صدرت أوامر إدارية فعلية بترقيتهم واعتماد درجاتهم' + (decMeta ? ' — ' + esc(decMeta) : '') : 'الأعضاء المستوفون للمدة البينية حتى تاريخ ' + dt(activeCutoff)}${ks.length ? ' · ' + esc(filterLbl) : ''}`;
  const kpiBlock = pub ? '' : `<div class="pr-pdf-kpis">
        <div class="ed-kpi pr-kpi-tot"><small>${isApp ? 'إجمالي المرقيين الفعليين' : 'إجمالي المستوفين'}</small><b>${numAr(rows.length)} عضو</b></div>
        ${allG.map(([g, n], i) => `<div class="ed-kpi ${['green', 'amber', ''][i % 3]}"><small>إلى درجة ${esc(g)}</small><b>${numAr(n)} عضو</b></div>`).join('')}
      </div>`;
  const colSpan = isApp ? 8 : 7;
  const ctrl = isApp
    ? [['الحركة', roundTtl], ...(decMeta ? [['الأمر الإداري', decMeta]] : [['تاريخ القطع', activeCutoff || '—']]), ['الفئة', shortFilterLbl || 'جميع الفئات']]
    : [['الحركة', roundTtl], ['الاستحقاق حتى', activeCutoff || '—'], ['الفئة', shortFilterLbl || 'جميع الفئات']];
  return erpDoc({
    kind: pub ? (isApp ? 'إعلان ترقيات معتمد' : 'كشف للنشر للأعضاء') : (isApp ? 'كشف المرقيين الفعليين' : 'كشف المستحقين للترقية'),
    code: pub ? 'PROMO-PUB' : (isApp ? 'PROMO-OK' : 'PROMO-DUE'),
    refLbl: 'عدد الأعضاء', refNo: numAr(rows.length), date: activeCutoff || todayEg(),
    ctrl,
    title: `<span class="pr-ttl-l1">${ttl}</span><span class="pr-ttl-l2">${esc(roundTtl)}${decMeta ? ' — ' + esc(decMeta) : ''}</span>`,
    sub: subTxt,
    status: `${numAr(rows.length)} عضو`, statusCls: isApp ? 'ok' : 'warn',
    body: `${kpiBlock}
      <div class="ed-sec">${ttl} — ${esc(filterLbl)} (${numAr(rows.length)} عضو)</div>
      <table class="ed-tbl pr-pdf-tbl" style="table-layout:fixed;width:100%">
        <thead><tr>
          <th class="c" style="width:4%">م</th>
          <th class="c" style="width:9%">الوظيفي</th>
          <th style="width:${isApp ? '26%' : '31.5%'}">الاسم الرباعي</th>
          <th style="width:${isApp ? '12.5%' : '15%'}">جهة العمل</th>
          <th style="width:${isApp ? '11%' : '13%'}">${isApp ? 'الدرجة السابقة' : 'الدرجة الحالية'}</th>
          <th class="c" style="width:${isApp ? '12%' : '13.5%'}">${isApp ? 'الدرجة المعتمدة' : 'الدرجة المستحقة'}</th>
          <th class="c" style="width:${isApp ? '11.5%' : '13.5%'}">${isApp ? 'بدء الدرجة' : 'إتمام المدة'}</th>
          ${isApp ? '<th class="c" style="width:14%">الأمر الإداري</th>' : ''}
        </tr></thead>
        <tbody>${promoGroupedLines(rows).map(ln => ln.kind === 'grp'
          ? `<tr class="ed-grp"><td colspan="${colSpan}"><span>🏛️ ${esc(ln.title)}</span><b>${numAr(ln.count)} عضو</b></td></tr>`
          : ln.kind === 'sub'
          ? `<tr class="ed-subgrp"><td colspan="${colSpan}"><span>▸ ${esc(ln.title)}</span><small>${numAr(ln.count)} عضو</small></td></tr>`
          : `<tr>
          <td class="c">${numAr(ln.seq)}</td>
          <td class="c"><span class="dt" dir="ltr">${esc(ln.x.job || '—')}</span></td>
          <td class="nm"><b>${esc(ln.x.name)}</b></td>
          <td>${esc(ln.x.wp || '—')}</td>
          <td>${esc(ln.x.grade)}</td>
          <td class="c"><span class="ed-type ${isApp ? 'in' : ''}">${esc(ln.x.target)}</span></td>
          <td class="c">${ln.x.date ? dt(ln.x.date) : '—'}</td>
          ${isApp ? `<td class="c" style="font-size:10.5px">${esc(promoDecShort(ln.x))}</td>` : ''}
        </tr>`).join('') || `<tr><td colspan="${colSpan}" class="c">لا توجد بيانات</td></tr>`}</tbody>
      </table>`
  });
}
function exportPromoXLSX(mode) {
  const { r, ks, isApp, activeCutoff, decF, rows, filterLbl } = promoData(mode);
  if (!rows.length) return toast('لا توجد بيانات للتصدير', true);
  const ttl = `${isApp ? 'المرقيون الفعليون (المعتمدون)' : 'المستحقون للترقية حتى ' + fmtDate(activeCutoff)} — ${(r && r.title) || ''}${decF ? ' — أمر إداري ' + decF : ''}${ks.length ? ' — ' + filterLbl : ''}`;
  const hdrs = isApp
    ? ['م', 'الرقم الوظيفي', 'الاسم الرباعي', 'جهة العمل', 'الدرجة السابقة', 'الدرجة المعتمدة', 'تاريخ بدء الدرجة', 'رقم الأمر الإداري', 'تاريخ الأمر الإداري']
    : ['م', 'الرقم الوظيفي', 'الاسم الرباعي', 'جهة العمل', 'الدرجة الحالية', 'تاريخ الدرجة', 'الدرجة المستحقة', 'تاريخ إتمام المدة'];
  const data = isApp
    ? rows.map((x, i) => [i + 1, x.job || '', x.name, x.wp || '', x.grade, x.target, fmtDate(x.date), x.decision_no || '', fmtDate(x.decision_date)])
    : rows.map((x, i) => [i + 1, x.job || '', x.name, x.wp || '', x.grade, fmtDate(x.since), x.target, fmtDate(x.date)]);
  xlsxDownload(isApp ? 'promotions-approved' : 'promotions-waiting', isApp ? 'المرقيون الفعليون' : 'المستحقون للترقية', hdrs, data, ttl);
  toast('تم تنزيل ملف Excel (.xlsx) ✓');
}
async function exportPromoPNG(mode) {
  const { r, ks, isApp, activeCutoff, decF, rows, filterLbl } = promoData(mode);
  if (!rows.length) return toast('لا توجد بيانات للتصدير', true);
  let logoImg = null;
  try {
    logoImg = await new Promise((ok, no) => { const im = new Image(); im.crossOrigin = 'anonymous'; im.onload = () => ok(im); im.onerror = no; im.src = 'img/logo-union.png'; });
  } catch (_) {}
  const lines = promoGroupedLines(rows);
  const PER_PAGE = 25;
  const totalPages = Math.ceil(lines.length / PER_PAGE);
  const W = 1360, PAD = 38, HDR = 156, TH = 44, RH = 39, FTR = 54;
  const cols = isApp ? [
    { t: 'م', w: 50, a: 'center' },
    { t: 'الوظيفي', w: 100, a: 'center' },
    { t: 'الاسم الرباعي', w: 330, a: 'right' },
    { t: 'جهة العمل', w: 170, a: 'right' },
    { t: 'الدرجة السابقة', w: 145, a: 'right' },
    { t: 'المعتمدة', w: 150, a: 'center' },
    { t: 'بدء الدرجة', w: 140, a: 'center' },
    { t: 'الأمر الإداري', w: 199, a: 'center' },
  ] : [
    { t: 'م', w: 56, a: 'center' },
    { t: 'الوظيفي', w: 112, a: 'center' },
    { t: 'الاسم الرباعي', w: 406, a: 'right' },
    { t: 'جهة العمل', w: 205, a: 'right' },
    { t: 'الدرجة الحالية', w: 170, a: 'right' },
    { t: 'الدرجة المستحقة', w: 175, a: 'center' },
    { t: 'إتمام المدة', w: 160, a: 'center' },
  ];
  const baseDate = todayEg();
  const baseName = isApp ? 'promotions-approved' : 'promotions-waiting';
  const ttl = `${isApp ? 'كشف المرقيين الفعليين (المعتمدون)' : 'كشف المستحقين للترقية (المستوفون للمدة البينية)'} — ${(r && r.title) || ''}${decF ? ' · أمر ' + decF : ''}`;

  for (let pg = 0; pg < totalPages; pg++) {
    const slice = lines.slice(pg * PER_PAGE, (pg + 1) * PER_PAGE);
    const H = HDR + TH + slice.length * RH + FTR + PAD;
    const cv = document.createElement('canvas');
    const dpr = 2; cv.width = W * dpr; cv.height = H * dpr;
    const ctx = cv.getContext('2d'); ctx.scale(dpr, dpr);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#46256b'; ctx.fillRect(0, 0, W, 118);
    ctx.fillStyle = '#c99738'; ctx.fillRect(0, 118, W, 5);
    if (logoImg) {
      ctx.save(); ctx.beginPath(); ctx.arc(W - 72, 59, 36, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill(); ctx.clip();
      ctx.drawImage(logoImg, W - 104, 27, 64, 64); ctx.restore();
    }
    ctx.direction = 'rtl'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fde68a'; ctx.font = '700 17px Cairo, Tahoma, Arial'; ctx.textAlign = 'right';
    ctx.fillText(ORG_HEAD, W - 126, 32);
    ctx.fillStyle = '#ffffff'; ctx.font = '800 22px Cairo, Tahoma, Arial';
    ctx.fillText(ORG_COMMITTEE, W - 126, 62);
    ctx.fillStyle = '#e9d5ff'; ctx.font = '700 14.5px Cairo, Tahoma, Arial';
    let subTxt = ttl + (ks.length ? ` · ${filterLbl}` : '');
    while (ctx.measureText(subTxt).width > W - 430 && subTxt.length > 20) subTxt = subTxt.slice(0, -2) + '…';
    ctx.fillText(subTxt, W - 126, 94);
    ctx.fillStyle = 'rgba(255,255,255,0.14)'; ctx.fillRect(PAD, 18, 255, 82);
    ctx.fillStyle = '#ffffff'; ctx.font = '800 18px Cairo, Tahoma, Arial'; ctx.textAlign = 'center';
    ctx.fillText(`${numAr(rows.length)} عضو`, PAD + 127, 40);
    ctx.fillStyle = '#fde68a'; ctx.font = '700 13px Cairo, Tahoma, Arial';
    ctx.direction = 'ltr'; ctx.textAlign = 'center';
    ctx.fillText(`${fmtDate(activeCutoff || '')}  :${isApp ? 'القطع' : 'حتى'}`, PAD + 127, 64);
    ctx.direction = 'rtl';
    ctx.fillStyle = '#e9d5ff'; ctx.font = '700 12.5px Cairo, Tahoma, Arial';
    ctx.fillText(`صفحة ${numAr(pg + 1)} من ${numAr(totalPages)}`, PAD + 127, 86);
    let y = HDR;
    ctx.fillStyle = '#46256b'; ctx.fillRect(PAD, y, W - PAD * 2, TH);
    ctx.fillStyle = '#c99738'; ctx.fillRect(PAD, y + TH - 3, W - PAD * 2, 3);
    ctx.font = '800 14px Cairo, Tahoma, Arial'; ctx.fillStyle = '#ffffff';
    let x = W - PAD;
    for (const c of cols) {
      ctx.textAlign = c.a;
      ctx.fillText(c.t, c.a === 'center' ? x - c.w / 2 : x - 10, y + TH / 2);
      x -= c.w;
    }
    y += TH;
    for (let i = 0; i < slice.length; i++) {
      const ln = slice[i];
      if (ln.kind === 'grp') {
        ctx.fillStyle = '#ede9fe'; ctx.fillRect(PAD, y, W - PAD * 2, RH);
        ctx.fillStyle = '#c99738'; ctx.fillRect(W - PAD - 5, y, 5, RH);
        ctx.strokeStyle = '#c4b5fd'; ctx.lineWidth = 1; ctx.strokeRect(PAD, y, W - PAD * 2, RH);
        ctx.direction = 'rtl'; ctx.font = '800 15px Cairo, Tahoma, Arial'; ctx.fillStyle = '#46256b'; ctx.textAlign = 'right';
        ctx.fillText(`🏛️ ${ln.title}`, W - PAD - 16, y + RH / 2);
        ctx.textAlign = 'left'; ctx.fillText(`${numAr(ln.count)} عضو`, PAD + 14, y + RH / 2);
        y += RH; continue;
      }
      if (ln.kind === 'sub') {
        ctx.fillStyle = '#f8f5ff'; ctx.fillRect(PAD, y, W - PAD * 2, RH);
        ctx.strokeStyle = '#ddd6fe'; ctx.lineWidth = 1; ctx.strokeRect(PAD, y, W - PAD * 2, RH);
        ctx.direction = 'rtl'; ctx.font = '700 14px Cairo, Tahoma, Arial'; ctx.fillStyle = '#5b21b6'; ctx.textAlign = 'right';
        ctx.fillText(`▸ ${ln.title}`, W - PAD - 16, y + RH / 2);
        ctx.fillStyle = '#64748b'; ctx.textAlign = 'left'; ctx.fillText(`${numAr(ln.count)} عضو`, PAD + 14, y + RH / 2);
        y += RH; continue;
      }
      const it = ln.x;
      ctx.fillStyle = ln.seq % 2 === 0 ? '#faf8fe' : '#ffffff';
      ctx.fillRect(PAD, y, W - PAD * 2, RH);
      ctx.strokeStyle = '#e5ddf2'; ctx.lineWidth = 1;
      ctx.strokeRect(PAD, y, W - PAD * 2, RH);
      const vals = isApp
        ? [numAr(ln.seq), it.job || '—', it.name || '', it.wp || '—', it.grade || '—', it.target || '—', fmtDate(it.date) || '—', promoDecShort(it)]
        : [numAr(ln.seq), it.job || '—', it.name || '', it.wp || '—', it.grade || '—', it.target || '—', fmtDate(it.date) || '—'];
      let cx = W - PAD;
      for (let k = 0; k < cols.length; k++) {
        const c = cols[k];
        if (k > 0) { ctx.beginPath(); ctx.moveTo(cx, y); ctx.lineTo(cx, y + RH); ctx.stroke(); }
        ctx.font = (k === 2 || k === 5) ? '700 14px Cairo, Tahoma, Arial' : '600 13px Cairo, Tahoma, Arial';
        ctx.fillStyle = k === 5 ? (isApp ? '#15803d' : '#5b21b6') : k === 0 ? '#64748b' : '#0f172a';
        ctx.direction = (k === 1 || k === 6) ? 'ltr' : 'rtl';
        ctx.textAlign = c.a;
        let txt = String(vals[k]);
        while (ctx.measureText(txt).width > c.w - 14 && txt.length > 4) txt = txt.slice(0, -2) + '…';
        ctx.fillText(txt, c.a === 'center' ? cx - c.w / 2 : cx - 10, y + RH / 2);
        ctx.direction = 'rtl';
        cx -= c.w;
      }
      y += RH;
    }
    ctx.fillStyle = '#64748b'; ctx.font = '600 12.5px Cairo, Tahoma, Arial'; ctx.direction = 'rtl'; ctx.textAlign = 'right';
    ctx.fillText(`${ORG_HEAD} — ${ORG_COMMITTEE} · ${filterLbl}`, W - PAD, y + 28);
    ctx.direction = 'ltr'; ctx.textAlign = 'center';
    ctx.fillText(fmtDate(baseDate), W / 2, y + 28);
    ctx.direction = 'rtl';
    ctx.textAlign = 'left';
    ctx.fillText(`صفحة ${numAr(pg + 1)} / ${numAr(totalPages)}`, PAD, y + 28);

    const a = document.createElement('a');
    a.href = cv.toDataURL('image/png');
    a.download = totalPages > 1 ? `${baseName}-${baseDate}-p${pg + 1}-of-${totalPages}.png` : `${baseName}-${baseDate}.png`;
    a.click();
    if (pg < totalPages - 1) await new Promise(res => setTimeout(res, 260));
  }
  toast(totalPages > 1 ? `تم تنزيل ${numAr(totalPages)} صور PNG (كل صفحة برأسها الكامل) ✓` : 'تم تنزيل صورة الكشف (PNG) ✓');
}
function openPromoSingleModal(item, onDone) {
  const r = S.promoAdm && S.promoAdm.round;
  const last = S.promoLastDec || {};
  const effDef = last.effective || (r && r.cutoff) || todayEg();
  const grds = [...new Set([...PROMO_ORD, ...(item.target ? [item.target] : [])])];
  openModal(`<h3>✅ اعتماد ترقية عضو</h3>
    <div class="alert" style="margin-bottom:10px"><b>${esc(item.name)}</b> ${item.job ? `<span class="m-job-pill" style="margin-inline-start:6px">${esc(item.job)}</span>` : ''}<br><small class="muted">الدرجة الحالية: ${esc(item.grade || '—')}</small></div>
    <form id="prOneF" class="form">
      <div class="grid2">
        <label class="f"><span>الدرجة المعتمدة *</span><select class="input" name="to_grade" required>${options(grds, item.target || '', false)}</select></label>
        <label class="f"><span>تاريخ بدء / سريان الدرجة (اعتباراً من) *</span><input class="input" type="date" name="effective" required value="${esc(effDef)}"></label>
      </div>
      <div class="grid2">
        <label class="f"><span>رقم الأمر الإداري (اختياري)</span><input class="input" name="decision_no" placeholder="مثال: 142/2026" value="${esc(last.decision_no || '')}"></label>
        <label class="f"><span>تاريخ الأمر الإداري (اختياري)</span><input class="input" type="date" name="decision_date" value="${esc(last.decision_date || '')}"></label>
      </div>
      <small class="muted" style="display:block;margin:-4px 0 8px">ملاحظة: «تاريخ بدء الدرجة» هو تاريخ سريان الترقية (اعتباراً من) وقد يختلف عن تاريخ صدور الأمر الإداري.</small>
      <div id="ferr"></div>
      <div class="acts"><button class="btn gold" type="submit">✅ اعتماد وتحديث الدرجة</button><button class="btn sec" type="button" data-close>إلغاء</button></div>
    </form>`, () => {
    $('#prOneF').onsubmit = async e => {
      e.preventDefault();
      const fd = formData(e.target);
      S.promoLastDec = { effective: fd.effective, decision_no: fd.decision_no, decision_date: fd.decision_date };
      const res = await busy(e.target.querySelector('[type=submit]'), () => call('PROMO_APPROVE_TOGGLE', {
        person_id: item.id, to_grade: fd.to_grade, effective: fd.effective,
        decision_no: fd.decision_no, decision_date: fd.decision_date, approve: true
      }));
      if (!res.success) { $('#ferr').innerHTML = `<div class="alert bad">${esc(res.message || 'تأكد من تطبيق الترحيل 100 في Supabase')}</div>`; return; }
      closeModal();
      toast('تم اعتماد الترقية وتحديث درجة العضو تلقائياً ✓');
      if (onDone) await onDone();
    };
  });
}
function openPromoBatchModal(onDone) {
  const r = S.promoAdm && S.promoAdm.round;
  const last = S.promoLastDec || {};
  const effDef = last.effective || (r && r.cutoff) || todayEg();
  openModal(`<h3>⚡ اعتماد جماعي للترقيات بالأرقام الوظيفية</h3>
    <form id="prBatF" class="form">
      <div class="form-sec"><div class="form-sec-hd"><span>١. بيانات الأمر الإداري وتاريخ بدء الدرجة</span></div>
        <div class="grid3">
          <label class="f"><span>رقم الأمر الإداري</span><input class="input" name="decision_no" placeholder="مثال: 142/2026" value="${esc(last.decision_no || '')}"></label>
          <label class="f"><span>تاريخ الأمر الإداري</span><input class="input" type="date" name="decision_date" value="${esc(last.decision_date || '')}"></label>
          <label class="f"><span>تاريخ بدء الدرجة (اعتباراً من) *</span><input class="input" type="date" name="effective" required value="${esc(effDef)}"></label>
        </div>
        <label class="f" style="margin-top:6px"><span>الدرجة المعتمدة</span>
          <select class="input" name="to_grade">
            <option value="">✨ تلقائي — الدرجة التالية لكل عضو وفق جدول الترقيات</option>
            ${PROMO_ORD.map(g => `<option value="${esc(g)}">${esc(g)}</option>`).join('')}
          </select>
        </label>
        <small class="muted" style="display:block;margin-top:4px">يمكنك التمييز بين «تاريخ صدور الأمر الإداري» و«تاريخ بدء/سريان الدرجة (اعتباراً من)» بحيث يُسجَّل كل منهما بدقة في الكشف ومسيرة العضو.</small>
      </div>
      <div class="form-sec"><div class="form-sec-hd"><span>٢. الأرقام الوظيفية المراد اعتمادها</span><button type="button" class="btn sm sec" id="prBatPrevBtn">🔍 معاينة الأسماء</button></div>
        <label class="f"><textarea class="input" id="prBatJobs" name="jobs" rows="4" dir="ltr" required placeholder="أدخل الأرقام الوظيفية — كل رقم في سطر أو مفصولة بمسافة أو فاصلة&#10;مثال:&#10;111740&#10;115205&#10;115362"></textarea></label>
        <div id="prBatPrev"></div>
      </div>
      <div id="ferr"></div>
      <div class="acts"><button class="btn gold" type="submit">✅ اعتماد وتحديث الدرجات فوراً</button><button class="btn sec" type="button" data-close>إلغاء</button></div>
    </form>`, () => {
    $('#prBatPrevBtn').onclick = async () => {
      const jobs = promoParseJobs($('#prBatJobs').value);
      if (!jobs.length) return toast('أدخل رقماً وظيفياً واحداً على الأقل للمعاينة', true);
      const res = await busy($('#prBatPrevBtn'), () => call('PROMO_LOOKUP_JOBS', { job_ids: jobs }));
      if (!res.success) { $('#prBatPrev').innerHTML = `<div class="alert bad">${esc(res.message || 'تأكد من تطبيق الترحيل 100 في Supabase')}</div>`; return; }
      const found = res.found || [], nf = res.not_found || [];
      $('#prBatPrev').innerHTML = `
        <div class="alert ${nf.length ? 'warn' : 'ok'}" style="margin-top:8px">
          تم العثور على <b>${numAr(found.length)}</b> عضو${nf.length ? ` · لم يُعثر على <b>${numAr(nf.length)}</b> رقم: <span dir="ltr">${esc(nf.join(', '))}</span>` : ''}
        </div>
        ${found.length ? `<div style="max-height:190px;overflow:auto;margin-top:6px;border:1px solid var(--line);border-radius:8px">
          <table class="pr-tbl" style="font-size:12px"><thead><tr><th class="c">الوظيفي</th><th>الاسم</th><th>الحالية</th><th class="c">التالية</th><th class="c">الحالة</th></tr></thead>
          <tbody>${found.map(x => `<tr>
            <td class="c"><span class="m-job-pill">${esc(x.job)}</span></td>
            <td><b>${esc(x.name)}</b></td>
            <td>${esc(x.grade || '—')}</td>
            <td class="c"><span class="pr-pill ${x.next ? 'ok' : ''}">${esc(x.next || 'غير محددة')}</span></td>
            <td class="c">${x.already ? '<span class="pill ok">معتمد سابقاً (سيُحدَّث)</span>' : esc(x.state || '—')}</td>
          </tr>`).join('')}</tbody></table></div>` : ''}`;
    };
    $('#prBatF').onsubmit = async e => {
      e.preventDefault();
      const fd = formData(e.target);
      const jobs = promoParseJobs(fd.jobs);
      if (!jobs.length) { $('#ferr').innerHTML = '<div class="alert bad">أدخل رقماً وظيفياً واحداً على الأقل.</div>'; return; }
      S.promoLastDec = { effective: fd.effective, decision_no: fd.decision_no, decision_date: fd.decision_date };
      const res = await busy(e.target.querySelector('[type=submit]'), () => call('PROMO_BATCH_APPROVE', {
        job_ids: jobs, to_grade: fd.to_grade || '', effective: fd.effective,
        decision_no: fd.decision_no || '', decision_date: fd.decision_date || ''
      }));
      if (!res.success) { $('#ferr').innerHTML = `<div class="alert bad">${esc(res.message || 'تأكد من تطبيق الترحيل 100 في Supabase')}</div>`; return; }
      const nf = res.not_found || [], sk = res.skipped || [];
      if (!nf.length && !sk.length) {
        closeModal();
        toast(`تم اعتماد ${numAr(res.approved || 0)} عضو وتحديث درجاتهم تلقائياً ✓`);
        if (onDone) await onDone(true);
      } else {
        $('#ferr').innerHTML = `<div class="alert ${res.approved ? 'warn' : 'bad'}">
          تم اعتماد <b>${numAr(res.approved || 0)}</b> عضو بنجاح.
          ${nf.length ? `<br>أرقام غير موجودة (${numAr(nf.length)}): <b dir="ltr">${esc(nf.join(', '))}</b>` : ''}
          ${sk.length ? `<br>تم تخطي (${numAr(sk.length)}): ${sk.map(s => `${esc(s.name)} (${esc(s.job)}): ${esc(s.reason)}`).join(' · ')}` : ''}
        </div>`;
        if (res.approved && onDone) await onDone(true);
      }
    };
  });
}
function promoAdminView() {
  const { A, r, F, ks, isApp, activeCutoff, decs, decF, by, rows, shortFilterLbl } = promoData();
  const pendCnt = (A.items || []).length, appCnt = (A.approved || []).length;
  const appIds = new Set((A.approved || []).map(x => x.id));
  const isCustomAsOf = !!(r && activeCutoff && activeCutoff !== r.cutoff);
  return `<div class="card pr-head"><form id="prF" class="form"><div class="pr-hrow">
      <label class="f"><span>اسم الحركة</span><input class="input" name="title" required value="${esc(r ? r.title : 'حركة ترقيات يناير 2027')}"></label>
      <label class="f"><span>تاريخ القطع المحفوظ للحركة</span><input class="input" name="cutoff" type="date" required value="${esc(r ? r.cutoff : '2027-01-01')}"></label>
      <button class="btn" style="align-self:end">${r ? 'حفظ' : 'إنشاء الحركة'}</button></div>
      ${r ? `<label class="md-chk"><input type="checkbox" name="show" ${r.show_due ? 'checked' : ''}> إظهار رسالة «في انتظار الدرجة» للأعضاء المستوفين</label>
      <div class="pr-hrow pr-cg"><label class="f"><span>🎉 تظهر بطاقة التهنئة من</span><input class="input" name="cg_from" type="date" value="${esc(r.congrats_from || '')}"></label>
        <label class="f"><span>⏳ وتختفي بعد</span><input class="input" name="cg_until" type="date" value="${esc(r.congrats_until || '')}"></label></div>
      <small class="muted">اتركهما فارغين لتظهر التهنئة فور الاعتماد ودون انتهاء. اضغط «حفظ» لتطبيق المؤقت.</small>` : ''}</form>
      ${r ? `<div class="row" style="margin-top:10px;padding-top:10px;border-top:1px dashed var(--line);gap:8px;align-items:flex-end;flex-wrap:wrap">
        <label class="f" style="min-width:210px;flex:0 1 240px;margin:0"><span>📅 حساب المستحقين حتى تاريخ محدد</span><input class="input" id="prAsOf" type="date" value="${esc(activeCutoff)}"></label>
        <button type="button" class="btn sm" id="prAsOfBtn">🔍 حساب المدد حتى هذا التاريخ</button>
        ${isCustomAsOf ? `<span class="pill warn">📌 معاينة حتى ${dt(activeCutoff)}</span><button type="button" class="btn sm sec" id="prAsOfReset">↩️ تاريخ الحركة (${dt(r.cutoff)})</button>` : `<span class="muted" style="font-size:12px">يحسب المدد البينية للمستحقين وفق التاريخ المختار دون تعديل تاريخ الحركة المحفوظ.</span>`}
      </div>` : ''}
      ${(A.unknown || []).length ? `<div class="alert warn">درجات خارج جدول الترقيات (مستبعدة من الحركة): ${A.unknown.map(esc).join('، ')}</div>` : ''}</div>
    ${r ? `<div class="card pr-expbar">
      <div class="stl-segs">
        <button type="button" class="${!isApp ? 'on' : ''}" data-prtab="pending">⏳ المستحقون للترقية (${numAr(pendCnt)})</button>
        <button type="button" class="${isApp ? 'on' : ''}" data-prtab="approved">✅ المرقيون الفعليون (${numAr(appCnt)})</button>
      </div>
      <div class="row" style="gap:6px;flex-wrap:wrap;align-items:center">
        <button type="button" class="btn sm gold" id="prBatchBtn">⚡ اعتماد جماعي بالأرقام الوظيفية</button>
        ${shortFilterLbl ? `<span class="pill ok">📌 ${esc(shortFilterLbl)} (${numAr(rows.length)})</span>` : `<span class="pill">الكل (${numAr(rows.length)})</span>`}
        <button type="button" class="btn sm" data-prexp="pdf">🖨️ طباعة ${isApp ? 'كشف المرقيين الفعليين' : 'كشف المستحقين'}</button>
        ${!isApp && appCnt ? `<button type="button" class="btn sm sec" data-prexp="pdf-app" title="طباعة كشف الأعضاء الذين صدرت قرارات ترقيتهم فعلياً">✅ طباعة المرقيين الفعليين (${numAr(appCnt)})</button>` : ''}
        <button type="button" class="btn sm" data-prexp="pub">📢 طباعة للنشر</button>
        <button type="button" class="btn sm sec" data-prexp="xlsx">📊 Excel (.xlsx)</button>
        <button type="button" class="btn sm sec" data-prexp="png">🖼️ صور (PNG)</button>
      </div>
    </div>
    <div class="pr-kpi"><button type="button" class="${!ks.length ? 'on' : ''}" data-prk=""><b>${numAr(Object.values(by).reduce((s, n) => s + n, 0))}</b><small>${isApp ? 'الكل (المرقيون)' : 'الكل (المستوفون)'}</small></button>
      ${Object.entries(by).map(([k, v]) => { const [a, b2] = k.split(' ← '); return `<button type="button" class="${ks.includes(k) ? 'on' : ''}" data-prk="${esc(k)}" title="اضغط للتحديد أو إلغاء التحديد (يمكن اختيار أكثر من فئة)"><b>${numAr(v)}</b><small>${esc(a)} <i>←</i> ${esc(b2)}</small></button>`; }).join('')}</div>
    <div class="card pr-list"><div class="pr-tools">
      <input class="input" id="prQ" type="search" placeholder="🔍 بحث بالاسم أو الرقم الوظيفي أو جهة العمل${isApp ? ' أو رقم الأمر الإداري' : ''}" value="${esc(F.q)}">
      ${isApp && decs.length ? `<select class="input" id="prDecF" style="max-width:220px"><option value="">كل الأوامر الإدارية (${numAr(decs.length)})</option>${decs.map(d => `<option value="${esc(d)}" ${d === decF ? 'selected' : ''}>أمر إداري رقم ${esc(d)}</option>`).join('')}</select>` : ''}
      <span class="muted">${numAr(rows.length)} عضو${ks.length ? ' · يمكنك اختيار أكثر من فئة أو «الكل»' : ''}</span></div>
      <div class="pr-tbl-wrap">
        <table class="pr-tbl">
          <thead><tr>
            <th class="c" style="width:4%">م</th>
            <th class="c" style="width:8%">الوظيفي</th>
            <th style="width:${isApp ? '22%' : '25%'}">الاسم الرباعي</th>
            <th style="width:${isApp ? '11.5%' : '13.5%'}">جهة العمل</th>
            <th style="width:${isApp ? '10.5%' : '11.5%'}">${isApp ? 'الدرجة السابقة' : 'الدرجة الحالية'}</th>
            ${isApp ? '' : '<th class="c" style="width:9.5%">تاريخ الدرجة</th>'}
            <th class="c" style="width:${isApp ? '10.5%' : '11%'}">${isApp ? 'المعتمدة' : 'المستحقة'}</th>
            <th class="c" style="width:9.5%">${isApp ? 'بدء الدرجة' : 'الاستيفاء'}</th>
            ${isApp ? '<th class="c" style="width:13%">الأمر الإداري</th>' : ''}
            <th class="c" style="width:${isApp ? '11%' : '8.5%'}">إجراء</th>
          </tr></thead>
          <tbody>
            ${rows.slice(0, 400).map((x, i) => { const isOk = appIds.has(x.id); return `<tr>
              <td class="c" data-l="م"><span class="ml-idx">${numAr(i + 1)}</span></td>
              <td class="c" data-l="الوظيفي">${x.job ? `<span class="m-job-pill">${esc(x.job)}</span>` : '<span class="muted">—</span>'}</td>
              <td class="pr-td-nm" data-l="الاسم"><a href="#/person/${esc(x.id)}" title="${esc(x.name)}"><b>${esc(x.name)}</b></a></td>
              <td class="pr-td-wp" data-l="جهة العمل" title="${esc(x.wp || '')}">${esc(x.wp || '—')}</td>
              <td class="pr-td-g" data-l="${isApp ? 'الدرجة السابقة' : 'الدرجة الحالية'}">${esc(x.grade)}</td>
              ${isApp ? '' : `<td class="c" data-l="تاريخ الدرجة">${x.since ? dt(x.since) : '<span class="muted">—</span>'}</td>`}
              <td class="c" data-l="${isApp ? 'المعتمدة' : 'المستحقة'}"><span class="pr-pill ${isOk || isApp ? 'ok' : ''}">${esc(x.target)}</span></td>
              <td class="c" data-l="${isApp ? 'بدء الدرجة' : 'الاستيفاء'}">${x.date ? dt(x.date) : '<span class="muted">—</span>'}</td>
              ${isApp ? `<td class="c" data-l="الأمر الإداري" style="font-size:12px">${esc(promoDecShort(x))}</td>` : ''}
              <td class="c pr-td-act" data-l="إجراء">${isOk || isApp
                ? `<button type="button" class="btn sm bad" data-prcancel="${esc(x.id)}" data-prnm="${esc(x.name)}" data-prto="${esc(x.target)}" title="إلغاء الاعتماد وإرجاع الدرجة السابقة">✕ إلغاء الاعتماد</button>`
                : `<button type="button" class="btn sm gold" data-prapp="${esc(x.id)}">✓ اعتماد</button>`}</td>
            </tr>`; }).join('') || `<tr><td colspan="9" class="c"><div class="empty">${isApp ? 'لم يُعتمد أعضاء بعد — يمكنك اعتماد المستحقين فردياً أو عبر «اعتماد جماعي بالأرقام الوظيفية».' : 'لا نتائج.'}</div></td></tr>`}
          </tbody>
        </table>
      </div></div>` : ''}`;
}
function bindPromoFilters() {
  const redraw = () => { const v = $('#prV'); if (!v) return; const ae = document.activeElement && document.activeElement.id; v.innerHTML = promoAdminView(); enhanceUI(v); bindPromoFilters();
    const pf = $('#prF'); if (pf && S.promoSubmit) pf.onsubmit = S.promoSubmit; if (ae === 'prQ') { const n = $('#prQ'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); } };
  const reloadAdm = async (asOfOverride, switchApproved) => {
    const curAsOf = asOfOverride !== undefined ? asOfOverride : (S.promoAdm && S.promoAdm.as_of) || '';
    const adm = await call('PROMO_ADMIN', curAsOf ? { as_of: curAsOf } : {});
    if (adm.success) S.promoAdm = adm;
    S.memAll = null; S.former = null; S.gaData = null; S.person = null;
    if (switchApproved) { S.promoF.tab = 'approved'; S.promoF.ks = []; }
    redraw();
  };
  document.querySelectorAll('[data-prtab]').forEach(b => b.onclick = () => { S.promoF.tab = b.dataset.prtab; S.promoF.ks = []; redraw(); });
  document.querySelectorAll('[data-prk]').forEach(b => b.onclick = () => {
    const k = b.dataset.prk;
    if (!k) S.promoF.ks = [];
    else {
      const ks = Array.isArray(S.promoF.ks) ? S.promoF.ks : [];
      S.promoF.ks = ks.includes(k) ? ks.filter(x => x !== k) : [...ks, k];
    }
    redraw();
  });
  document.querySelectorAll('[data-prexp]').forEach(b => b.onclick = () => {
    const t = b.dataset.prexp, m = S.promoF.tab || 'pending';
    if (t === 'pdf') printDoc(promoReportHTML(m), { landscape: false });
    else if (t === 'pdf-app') printDoc(promoReportHTML('approved'), { landscape: false });
    else if (t === 'pub') printDoc(promoReportHTML(m, { publish: true }), { landscape: false });
    else if (t === 'xlsx') exportPromoXLSX(m);
    else if (t === 'png') exportPromoPNG(m);
  });
  const asBtn = $('#prAsOfBtn');
  if (asBtn) asBtn.onclick = async () => {
    const val = ($('#prAsOf') && $('#prAsOf').value) || '';
    if (!val) return toast('اختر تاريخاً لحساب الاستحقاق', true);
    await busy(asBtn, () => reloadAdm(val, false));
    toast(`تم حساب المستحقين حتى ${fmtDate(val)} ✓`);
  };
  const asReset = $('#prAsOfReset');
  if (asReset) asReset.onclick = async () => {
    await busy(asReset, () => reloadAdm('', false));
  };
  const batchBtn = $('#prBatchBtn');
  if (batchBtn) batchBtn.onclick = () => openPromoBatchModal(sw => reloadAdm(undefined, sw));
  const decSel = $('#prDecF');
  if (decSel) decSel.onchange = () => { S.promoF.dec = decSel.value; S.promoF.ks = []; redraw(); };
  document.querySelectorAll('[data-prapp]').forEach(b => b.onclick = () => {
    const { rows } = promoData('pending');
    const item = rows.find(x => x.id === b.dataset.prapp);
    if (!item) return;
    openPromoSingleModal(item, () => reloadAdm(undefined, false));
  });
  document.querySelectorAll('[data-prcancel]').forEach(b => b.onclick = async () => {
    const ok = await uiConfirm({
      title: 'إلغاء اعتماد الترقية',
      msg: `هل تريد إلغاء اعتماد ترقية «${b.dataset.prnm}» إلى «${b.dataset.prto}» وإرجاع درجته السابقة في المسيرة وكشف الأعضاء؟`,
      tone: 'bad', okText: 'إلغاء الاعتماد'
    });
    if (!ok) return;
    const res = await busy(b, () => call('PROMO_APPROVE_TOGGLE', { person_id: b.dataset.prcancel, to_grade: b.dataset.prto, approve: false }));
    if (!res.success) return toast(res.message || 'تأكد من تطبيق الترحيل 100 في Supabase', true);
    await reloadAdm(undefined, false);
    toast('تم إلغاء الاعتماد وإرجاع الدرجة السابقة ✓');
  });
  const q = $('#prQ'); if (q) { let t; q.oninput = () => { clearTimeout(t); t = setTimeout(() => { S.promoF.q = q.value; redraw(); }, 250); }; }
}
// ── بطاقة تهنئة العضو عند اعتماد ترقيته (تظهر في الرئيسية + حفظها صورة للمشاركة) ──
function promoCongratsCard(p, pm) {
  const w = pm.won, name = (p.full_name || '').split(' ').slice(0, 3).join(' ');
  const meta = [w.eff ? `<span><i>سريان الدرجة</i><b>${dt(w.eff)}</b></span>` : '',
    w.dec_no ? `<span><i>الأمر الإداري</i><b>رقم ${esc(w.dec_no)}</b></span>` : '',
    w.dec_date ? `<span><i>تاريخ الأمر</i><b>${dt(w.dec_date)}</b></span>` : ''].join('');
  return `<div class="pcg" role="region" aria-label="تهنئة بالترقية">
    <div class="pcg-conf" aria-hidden="true">${Array.from({ length: 14 }, (_, i) => `<i style="--i:${i}"></i>`).join('')}</div>
    <div class="pcg-top"><img src="img/logo-union.png" alt=""><small>${esc(C.ORG_NAME)}</small></div>
    <div class="pcg-k">ألف مبروك</div>
    <h3 class="pcg-name">${esc(name)}</h3>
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
  const p = S.me.profile.person, name = (p.full_name || '').split(' ').slice(0, 3).join(' ');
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
  T(name, 590, '700 64px "Readex Pro", Cairo', '#fff');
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
function homeView() {
  const pr = S.me.profile, p = pr.person, c = pr.completeness;
  const elig = pr.eligibleToday, ms = S.mySum || { ben: 0, fam: (pr.family || []).length };
  const open = (S.homeTrack || []).filter(x => +x.idx >= 0 && +x.idx < (x.stages || []).length - 1);
  const quick = QUICK.map(k => k === 'profile' ? { i: '🪪', b: 'ملفي وأسرتي', href: '#/profile' } : MEMBER_SERVICES.find(x => x.key === k));
  const pm = S.promo || {}, promoBox = pm.won ? promoCongratsCard(p, pm)
    : pm.me ? `<div class="promo-box">⏳ <div><b>أنت مستوفٍ للمدة البينية لدرجة «${esc(pm.me.next)}»</b><small>${esc(pm.round.title)} — في انتظار صدور قرار الحركة (الترقية بالأقدمية والاختيار وفق اللائحة)</small></div></div>` : '';
  const bd = (pr.board || []).find(x => !x.to_date), sub = [p.grade, p.workplace].filter(Boolean);
  return (window.SOC ? window.SOC.pinnedHTML() : '') + `<div class="m-hero">
      <div class="m-hero-row"><div class="m-av m-av-ph">${photoImg(p)}</div>
        <div style="flex:1;min-width:0"><div class="m-hi">${esc(C.ORG_NAME)}</div><h2 title="${esc(p.full_name)}">${esc(nameParts(p.full_name).first)}</h2>
          <div class="m-tags">${bd ? `<span class="m-tag ok">⭐ ${esc(bd.role)}</span>` : ''}${p.member_state ? `<span class="m-tag">${esc(p.member_state)}</span>` : ''}<span class="m-tag">رقم ${esc(p.job_id || '—')}${p.union_org ? ` · ${esc(p.union_org)}` : ''}</span></div></div></div>
      <div class="mm-meta">${memberMeta(p)}</div>
      <div class="m-stats"><a href="#/mybenefits"><b>${numAr(Math.round(+ms.ben || 0))}<em>ج.م</em></b><small>مزاياك من النقابة</small></a><a href="#/myrequests"><b>${numAr(open.length)}</b><small>طلبات جارية</small></a><a href="#/family"><b>${numAr(ms.fam || 0)}</b><small>أفراد الأسرة</small></a></div>
    </div>
    ${promoBox}
    <div class="m-sec"><div class="m-sec-hd"><h3>الوصول السريع</h3><a href="#/services">كل الخدمات</a></div><div class="qa-grid qa-home">${quick.map(svcTile).join('')}</div></div>
    <div class="m-cols"><div class="m-col">
    <div class="m-sec"><div class="m-sec-hd"><h3>متابعة طلباتي</h3><a href="#/myrequests">الكل</a></div>
      ${S.homeTrack == null ? '<div class="skel-card"></div>' : open.length ? open.slice(0, 3).map(trackItem).join('') : '<div class="m-empty"><span>✅</span><b>لا توجد طلبات جارية</b><small>أي منحة أو حجز تقدّمه يظهر هنا بمراحله</small></div>'}</div>
    </div><div class="m-col">
    ${c.percent < 100 ? `<a class="m-note" href="#/profile"><span>🪪</span><div><b>أكمل ملفك (${numAr(c.percent)}%)</b><small>${c.missing.slice(0, 3).map(esc).join('، ')}${c.missing.length > 3 ? '…' : ''}</small></div><i>‹</i></a>` : ''}
    ${(S.homeNews || []).length ? `<div class="m-sec"><div class="m-sec-hd"><h3>أحدث الأخبار</h3><a href="#/news">الكل</a></div><div class="card" style="margin:0">${S.homeNews.map(n => newsItem(n, false)).join('')}</div></div>` : ''}</div></div>
    ${window.SOC ? window.SOC.homeHTML() : ''}${installed() ? '' : installCard()}`;
}
function servicesView() {
  return `<div class="m-sec"><div class="m-sec-hd"><h3>الخدمات النقابية</h3></div><div class="qa-grid qa-full">${MEMBER_SERVICES.map(svcTile).join('')}</div></div>`;
}
function moreView() {
  const row = (href, ic, t, sub, act) => act ? `<button type="button" class="m-row" data-act="${act}"><span>${ic}</span><div><b>${t}</b>${sub ? `<small>${sub}</small>` : ''}</div><i>‹</i></button>`
    : `<a class="m-row" href="${href}"><span>${ic}</span><div><b>${t}</b>${sub ? `<small>${sub}</small>` : ''}</div><i>‹</i></a>`;
  return `<div class="m-list"><div class="m-list-hd">حسابي</div>
      ${row('#/card', '💳', 'بطاقة العضوية الرقمية', 'اعرضها أو اطبعها برمز QR')}${row('#/profile', '🪪', 'ملفي الشخصي')}${row('#/family', '👨‍👩‍👧', 'أسرتي')}${row('#/mybenefits', '🤝', 'النقابة جنبك', 'كل ما قدمته لك النقابة')}</div>
    <div class="m-list"><div class="m-list-hd">المستندات</div>
      ${row('', '📜', 'إفادة عضوية نقابية', 'معاينة وطباعة بـ QR', 'prtMemberCert')}${row('', '🧾', 'كشف المزايا المعتمد', 'المنح والدعم والتوفير', 'prtMemberBen')}</div>
    <div class="m-list"><div class="m-list-hd">التواصل والدعم</div>
      ${row('#/occasions', '🎈', 'المناسبات والتهاني', 'أفراح الزملاء وأحزانهم')}${row('#/notifications', '🔔', 'الإشعارات')}${row('#/calendar', '📅', 'التقويم')}${row('#/news', '📰', 'أخبار النقابة')}${row('#/tickets', '💬', 'الشكاوى والمقترحات', 'تواصل مع اللجنة النقابية')}${row('#/help', '❓', 'المساعدة')}</div>
    <div class="m-list">${isStandalone() ? '' : row('', '📲', 'تثبيت المنصة على الموبايل', installed() ? 'مثبّتة على هذا الجهاز ✓' : 'افتحها من أيقونة زي أي تطبيق', 'install')}${row('#/account', '⚙️', 'إعدادات الحساب')}${S.kind === 'staff' ? row('', '🏢', 'العودة للوحة الإدارة', '', 'viewSwitch') : ''}${row('', '🚪', 'تسجيل الخروج', '', 'logout')}</div>`;
}
// ── الرعاية الطبية: واجهة جاهزة للربط مع منظومة «رعايتي» عبر js/reayati.js ──
async function reayatiOpen(key) {
  const R = window.REAYATI || {}, sec = (R.sections || []).find(x => x.key === key);
  if (!sec) return;
  if (!(R.enabled && R.baseUrl)) return toast(`«${sec.title}» — سيتاح بعد ربط المنصة بمنظومة رعايتي.`);
  let url = R.baseUrl.replace(/\/$/, '') + sec.path;
  if (R.mode === 'sso' && typeof R.tokenProvider === 'function') {
    const t = await R.tokenProvider({ call, person: S.me.profile.person }); if (!t) return toast('تعذّر إنشاء رمز الدخول لمنظومة رعايتي.', true);
    url += (url.includes('?') ? '&' : '?') + (R.ssoParam || 'token') + '=' + encodeURIComponent(t);
  }
  if (R.mode === 'iframe') { const w = $('#medFrameWrap'), f = $('#medFrame'); if (w && f) { f.src = url; w.hidden = false; w.scrollIntoView({ behavior: 'smooth' }); return; } }
  open(url, '_blank', 'noopener');
}
function medicalView() {
  const pr = S.me.profile, p = pr.person, fam = pr.family || [], R = window.REAYATI || {};
  const elig = pr.eligibleToday, live = R.enabled && R.baseUrl;
  const cov = fam.reduce((m, f) => (m[f.relation] = (m[f.relation] || 0) + 1, m), {});
  const tiles = (R.sections || []).map(x => `<button type="button" class="qa" data-med="${esc(x.key)}"><span class="qa-ic">${x.icon}</span><b>${esc(x.title)}</b><small>${esc(x.sub || '')}</small>${live ? '' : '<em class="soon">قريباً</em>'}</button>`).join('');
  return `<div class="m-hero med">
      <div class="m-hero-row"><div class="m-av">🩺</div><div style="flex:1"><div class="m-hi">الرعاية الطبية</div><h2>${elig ? 'أنت مشمول بالرعاية' : 'الأهلية غير مؤكدة'}</h2>
        <div class="m-tags"><span class="m-tag ${elig ? 'ok' : ''}">${elig ? '✓ مؤهل' : 'تواصل مع اللجنة'}</span>${p.member_state ? `<span class="m-tag">${esc(p.member_state)}</span>` : ''}<span class="m-tag">${esc(p.union_org || '—')}</span></div></div></div>
    </div>
    <div class="m-sec"><div class="m-sec-hd"><h3>تغطية الأسرة</h3><a href="#/family">إدارة الأسرة</a></div>
      <div class="med-fam"><div><b>${numAr(1 + fam.length)}</b><small>إجمالي المشمولين</small></div><div><b>${numAr(1)}</b><small>العضو</small></div>
        ${Object.entries(cov).map(([k, v]) => `<div><b>${numAr(v)}</b><small>${esc(k)}</small></div>`).join('')}</div>
      ${fam.length ? '' : '<div class="m-empty" style="margin-top:8px"><span>👨‍👩‍👧</span><b>لم تسجّل أفراد أسرتك بعد</b><small>سجّلهم من «أسرتي» لتظهر تغطيتهم هنا</small></div>'}</div>
    <div class="m-sec"><div class="m-sec-hd"><h3>الخدمات الطبية</h3>${live ? '<span class="pill ok">متصل بمنظومة رعايتي</span>' : '<span class="pill">الربط مع منظومة رعايتي قريباً</span>'}</div>
      <div class="qa-grid">${tiles}</div></div>
    ${live && R.mode === 'iframe' ? `<div class="card med-frame-wrap" id="medFrameWrap" hidden><iframe id="medFrame" title="رعايتي" loading="lazy" referrerpolicy="no-referrer"></iframe></div>` : ''}`;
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
    <td>${esc([x.basis, x.description, x.notes].filter(Boolean).join(' — ') || '—')}</td>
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
        <table class="ed-tbl"><thead><tr><th class="c" style="width:32px">م</th><th class="c" style="width:82px">التاريخ</th><th style="width:140px">نوع الاستفادة</th><th>البيان والتفاصيل</th><th class="n" style="width:100px">القيمة (ج.م)</th></tr></thead>
        <tbody>${rows}</tbody>
        <tfoot><tr><th colspan="4">الإجمالي العام للاستفادات</th><th class="n">${money(tot)}</th></tr></tfoot></table>`
  });
}

function boardMemberReportHTML(rep) {
  if (!rep || !rep.person) return '';
  const p = rep.person, st = rep.stats || {}, seats = rep.seats || [], mts = rep.meetings || [], ben = rep.benefits || {};
  const today = todayEg();
  const curSeat = seats.find(s => !s.to_date) || seats[seats.length - 1] || {};
  const byKind = Object.entries(ben.byKind || {});
  const items = ben.items || [];
  const seatRows = seats.map((s, i) => `<tr>
    <td class="c">${numAr(i + 1)}</td>
    <td><b>${esc(s.role)}</b></td>
    <td>${esc(s.term_title || '—')}</td>
    <td class="c" style="white-space:nowrap">${dt(s.from_date)}</td>
    <td class="c" style="white-space:nowrap">${s.to_date ? dt(s.to_date) : 'حتى تاريخه'}</td>
    <td class="c">${esc(s.join_method || '—')}${s.end_reason ? ' / ' + esc(s.end_reason) : ''}</td>
  </tr>`).join('') || '<tr><td colspan="6" class="c">—</td></tr>';
  const mtRows = mts.map((m, i) => `<tr>
    <td class="c">${numAr(i + 1)}</td>
    <td class="c"><b>#${numAr(m.meeting_no)}</b></td>
    <td class="c" style="white-space:nowrap">${dt(m.meeting_date)}</td>
    <td>${esc(m.title || 'اجتماع مجلس إدارة')}</td>
    <td class="c" style="white-space:nowrap"><span class="ed-type ${m.status === 'حاضر' ? 'in' : m.status === 'غائب' ? 'out' : ''}">${esc(m.status)}</span></td>
    <td>${esc(m.notes || '—')}</td>
  </tr>`).join('') || '<tr><td colspan="6" class="c">لا توجد جلسات مسجّلة في فترة العضوية</td></tr>';
  const benRows = items.map((x, i) => `<tr>
    <td class="c">${numAr(i + 1)}</td>
    <td class="c" style="white-space:nowrap">${dt(x.date)}</td>
    <td class="c">${esc(x.kind)}</td>
    <td><b>${esc(x.category)}</b></td>
    <td>${esc([x.basis, x.notes].filter(Boolean).join(' — ') || '—')}</td>
    <td class="n" style="white-space:nowrap"><b>${money(x.amount)}</b></td>
  </tr>`).join('') || '<tr><td colspan="6" class="c">لا توجد مبالغ أو مزايا مسجّلة</td></tr>';
  return erpDoc({
    kind: 'تقرير عضو مجلس إدارة شامل', code: 'BRD-MEM',
    refLbl: 'الرقم الوظيفي', refNo: p.job_id || '—', date: today,
    ctrl: [['الصفة', curSeat.role || 'عضو مجلس إدارة'], ['نسبة الحضور', `${st.attendance_pct || 0}%`]],
    title: `تقرير جلسات ومستحقات عضو مجلس الإدارة — ${esc(p.full_name)}`,
    sub: `${esc(curSeat.role || 'عضو مجلس إدارة')} · ${esc(p.workplace || '—')}`,
    status: curSeat.to_date ? `انتهت العضوية (${curSeat.end_reason || ''})` : 'عضو مجلس حالي',
    statusCls: curSeat.to_date ? 'warn' : 'ok',
    body: `<div class="ed-kpi4">
        <div class="ed-kpi"><small>إجمالي الجلسات بفترة العضوية</small><b>${numAr(st.total_meetings || 0)} جلسة</b></div>
        <div class="ed-kpi green"><small>جلسات الحضور (${st.attendance_pct || 0}%)</small><b>${numAr(st.present_count || 0)} جلسة</b></div>
        <div class="ed-kpi rose"><small>غياب (${numAr(st.absent_count || 0)}) · اعتذار (${numAr(st.excused_count || 0)})</small><b>${numAr((+st.absent_count || 0) + (+st.excused_count || 0))} جلسة</b></div>
        <div class="ed-kpi amber"><small>إجمالي المبالغ والمزايا</small><b>${money(ben.total || 0)} ج.م</b></div>
      </div>`
    + edGrid([
      [5, 'الاسم الرباعي', `<b>${esc(p.full_name)}</b>`],
      [3, 'الرقم الوظيفي', `<span class="dt">${esc(p.job_id || '—')}</span>`],
      [4, 'جهة العمل', esc(p.workplace || '—')],
      [4, 'الصفة النقابية', esc(curSeat.role || '—')],
      [4, 'الحالة الوظيفية', esc(p.member_state || '—')],
      [4, 'التبعية النقابية', esc(p.union_org || '—')],
    ])
    + `<div class="ed-sec">أولاً: فترات العضوية والمقاعد بمجلس الإدارة</div>
      <table class="ed-tbl"><thead><tr><th class="c" style="width:28px">م</th><th>الصفة</th><th>الدورة</th><th class="c" style="width:84px">من تاريخ</th><th class="c" style="width:84px">إلى تاريخ</th><th class="c">الانضمام / الانتهاء</th></tr></thead>
      <tbody>${seatRows}</tbody></table>`
    + (byKind.length ? `<div class="ed-sec">ثانياً: ملخص المبالغ والمزايا حسب النوع</div>
      <table class="ed-tbl"><thead><tr><th>نوع البدل / الميزة</th><th class="n" style="width:140px">الإجمالي (ج.م)</th></tr></thead>
      <tbody>${byKind.map(([k, v]) => `<tr><td><b>${esc(k)}</b></td><td class="n"><b>${money(v)}</b></td></tr>`).join('')}</tbody>
      <tfoot><tr><th>الإجمالي العام لكافة المبالغ والمزايا</th><th class="n">${money(ben.total || 0)}</th></tr></tfoot></table>` : '')
    + `<div class="ed-sec">ثالثاً: سجل حضور اجتماعات مجلس الإدارة (${numAr(mts.length)} جلسة)</div>
      <table class="ed-tbl"><thead><tr><th class="c" style="width:26px">م</th><th class="c" style="width:52px">الجلسة</th><th class="c" style="width:78px">التاريخ</th><th>عنوان الاجتماع</th><th class="c" style="width:68px">الحضور</th><th>ملاحظات</th></tr></thead>
      <tbody>${mtRows}</tbody></table>`
    + `<div class="ed-sec">رابعاً: كشف تفصيلي بكافة المبالغ والبدلات والمزايا المنصرفة (${numAr(items.length)} بند)</div>
      <table class="ed-tbl"><thead><tr><th class="c" style="width:26px">م</th><th class="c" style="width:76px">التاريخ</th><th class="c" style="width:64px">النوع</th><th style="width:120px">البند</th><th>السند والبيان</th><th class="n" style="width:82px">المبلغ (ج.م)</th></tr></thead>
      <tbody>${benRows}</tbody>
      <tfoot><tr><th colspan="5">إجمالي المبالغ والمزايا المنصرفة للعضو</th><th class="n">${money(ben.total || 0)}</th></tr></tfoot></table>`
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
        ${staff ? `<div class="row" style="margin-top:8px"><button class="btn sm ${t.reply ? 'sec' : 'gold'}" data-tktrpl="${t.id}">${t.reply ? '✏️ تحديث الرد' : '↩️ الرد على العضو'}</button></div>` : ''}
      </div>`).join('') || '<div class="empty">لا توجد رسائل مسجّلة حتى الآن</div>'}
    </div>`;
}

function activationsView() {
  const data = S.actvs || { items: [], pendingCount: 0 }, items = data.items || [];
  return `<div class="card row" style="align-items:center">
      <div><h2 style="margin:0">🔑 طلبات تفعيل حسابات الأعضاء (تحديث الرقم القومي)</h2>
      </div>
      <span class="sp"></span><span class="pill ${data.pendingCount ? 'warn' : 'ok'}">${numAr(data.pendingCount || 0)} بانتظار المراجعة</span>
    </div>
    ${grid('actv', [
      { t: 'التاريخ', v: x => dt(x.created_at), raw: x => x.created_at },
      { t: 'الرقم الوظيفي', v: x => `<b>${esc(x.job_id)}</b>`, raw: x => x.job_id },
      { t: 'الاسم بالقاعدة', v: x => `<b>${esc(x.full_name)}</b>`, raw: x => x.full_name },
      { t: 'الرقم القومي المقدّم', v: x => `<span class="dt">${esc(x.national_id)}</span>`, raw: x => x.national_id },
      { t: 'الموبايل', v: x => `<span class="dt">${esc(x.phone)}</span>`, raw: x => x.phone },
      { t: 'الحالة', v: x => `<span class="pill ${x.status === 'معتمد' ? 'ok' : x.status === 'مرفوض' ? 'bad' : 'warn'}">${esc(x.status)}</span>`, raw: x => x.status },
      { t: 'إجراء', v: x => x.status === 'معلّق' ? `<div class="row" style="gap:4px"><button class="btn sm ok" data-actvok="${x.id}">✓ اعتماد وتفعيل</button><button class="btn sm bad" data-actvno="${x.id}">✕ رفض</button></div>` : esc(x.notes || '—'), raw: () => '' },
    ], items, { title: '📋 سجل طلبات التفعيل', file: 'activation-requests', empty: 'لا توجد طلبات تفعيل معلّقة 👌' })}`;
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
  const kid = a != null ? a < 16 : ['ابن', 'ابنة', 'حفيد', 'حفيدة'].includes(rel); return 'img/av/' + (kid ? (f ? 'girl' : 'boy') : a != null && a >= 55 ? (f ? 'oldwoman' : 'oldman') : (f ? 'woman' : 'man')) + '.svg'; };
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
function mpCard(key, p, rows, editable = true) {
  const S0 = MP_SECS[key] || {}, fs = (S0.f || []).filter(x => mpApplies(p, x[0])), done = fs.filter(x => mpFilled(p, x[0])).length;
  const pct = fs.length ? Math.round(100 * done / fs.length) : 100;
  return `<section class="card mp-sec" id="mp-${key}"><div class="mp-sh"><span class="mp-ic">${S0.i || ''}</span><h2>${esc(S0.t || '')}</h2>
    ${fs.length ? `<span class="mp-pct ${pct === 100 ? 'ok' : ''}">${numAr(pct)}%</span>` : ''}<span class="sp"></span>
    ${editable && fs.length ? `<button class="btn sm sec" data-act="mpEdit" data-sec="${key}">✏️ تعديل</button>` : ''}</div>
    ${pfTiles(rows || fs.map(([k, l]) => [l, mpVal(p, k), 0, /phone|whatsapp|email/.test(k)]))}</section>`;
}
// ── المؤهلات الأعلى (دبلوم دراسات عليا / ماجستير / دكتوراه) — منفصلة عن المؤهل الأساسي ──
const HQ_DEG = ['دبلوم دراسات عليا', 'ماجستير', 'دكتوراه'], HQ_GRADES = ['امتياز', 'امتياز مع مرتبة الشرف', 'جيد جداً', 'جيد', 'مقبول', 'مرتبة الشرف الأولى', 'مرتبة الشرف الثانية'];
const HQ_IC = { 'دكتوراه': '🎓', 'ماجستير': '📜', 'دبلوم دراسات عليا': '📘' };
function hqCard(p, editable = true) {
  const L = p.higher_quals || [];
  return `<section class="card mp-sec hq" id="mp-hq"><div class="mp-sh"><span class="mp-ic">🏅</span><h2>المؤهلات الأعلى</h2><span class="sp"></span>
    ${editable ? '<button class="btn sm" data-act="hqAdd">➕ إضافة مؤهلات أعلى</button>' : ''}</div>
    ${L.length ? `<div class="hq-list">${L.map(h => { const miss = !h.university;
      return `<div class="hq-it${miss ? ' miss' : ''}"><div class="hq-t"><b>${HQ_IC[h.degree] || ''} ${esc(h.degree)}${h.track ? ` <span class="pill">${esc(h.track)}</span>` : ''}</b>
        ${editable ? `<span class="sp"></span><button class="btn sm sec" data-hq="${h.id}">✏️</button><button class="btn sm sec" data-hqdel="${h.id}">🗑️</button>` : ''}</div>
        ${miss ? '<div class="alert warn" style="margin:6px 0 0">⚠️ نُقل من «المؤهل الأساسي» — أكمل الجامعة والتفاصيل.</div>' : ''}
        <div class="hq-d">${[h.university, h.faculty, h.specialization].filter(Boolean).map(esc).join(' · ')}</div>
        ${h.thesis ? `<div class="hq-d">📖 الرسالة: <b>${esc(h.thesis)}</b></div>` : ''}
        ${h.awarded_on || h.grade ? `<div class="hq-d muted">${h.awarded_on ? '📅 ' + dt(h.awarded_on) : ''}${h.awarded_on && h.grade ? ' · ' : ''}${h.grade ? 'التقدير: ' + esc(h.grade) : ''}</div>` : ''}</div>`; }).join('')}</div>`
      : `<div class="muted" style="font-size:13px">لا توجد مؤهلات أعلى. حاصل على دبلوم دراسات عليا أو ماجستير أو دكتوراه؟ أضفه هنا ولا تغيّر «المؤهل الأساسي».</div>`}</section>`;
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
function myProfileView(pr) {
  const p = pr.person, c = pr.pcomp || { pct: 0, missing: [] }, bd = p.birth_date || birthFromNid(p.national_id);
  const st = p.member_state || '', R = 2 * Math.PI * 34, off = R * (1 - (c.pct || 0) / 100);
  const secOf = f => Object.keys(MP_SECS).find(k => MP_SECS[k].f.some(x => x[0] === f)) || '';
  return `<div class="mp">
  <div class="mp-hero mp2">
    <div class="mp2-top">
      <button class="mp-av" data-act="mpPhoto" title="الصورة الشخصية">${mpAvatar(p)}<i class="mp-cam">📷</i>${p.photo_status === 'معلّقة' ? '<i class="mp-phst">⏳</i>' : ''}</button>
      <div class="mp-who">${(() => { const n = nameParts(p.full_name); return `<h1 title="${esc(p.full_name)}"><span>${esc(n.first)}</span>${n.rest ? `<small>${esc(n.rest)}</small>` : ''}</h1>`; })()}
        <div class="mp-tags"><span class="mp-id">رقم ${esc(p.job_id || '—')}</span>${st ? `<span class="pill ${st === 'نشط' ? 'ok' : 'warn'}">${esc(st)}</span>` : ''}${p.union_org ? `<span class="pill">${esc(p.union_org)}</span>` : ''}</div></div>
    </div>
    <div class="mm-meta">${memberMeta(p)}</div>
    <div class="mp2-prog" title="اكتمال الملف"><div><span>اكتمال الملف</span><b>${numAr(c.pct || 0)}٪</b></div><i><s style="width:${Math.max(0, Math.min(100, c.pct || 0))}%"></s></i></div>
  </div>
  ${c.missing && c.missing.length ? `<div class="card mp-miss"><b>أكمل ملفك:</b> ${c.missing.map(m => secOf(m.field) ? `<button class="chip" data-act="mpEdit" data-sec="${secOf(m.field)}">+ ${esc(m.label)}</button>` : `<span class="chip">${esc(m.label)}</span>`).join('')}</div>` : ''}
  <div class="mp-grid">
  ${mpCard('personal', p, [['الاسم', p.full_name], ['الرقم القومي', p.national_id, 0, 1], ['تاريخ الميلاد', bd ? dt(bd) : '', 1], ['السن', exactAgeAr(bd), 0],
    ['النوع', p.gender], ['محافظة الميلاد', p.birth_gov], ['الحالة الاجتماعية', p.marital_status]])}
  ${mpCard('contact', p)}
  ${profileBody(pr, false, 'job').replace('<div class="card pf-inst">', '<div class="card pf-inst mp-sec" id="mp-job">')}
  ${mpCard('edu', p)}
  ${hqCard(p)}
  ${mpCard('health', p)}
  </div>
  <div class="mp-note muted">🔒 بياناتك الصحية لا يراها إلا المسؤول المختص. الاسم والرقم القومي وتاريخ الميلاد تُستنتج من الرقم القومي ولا تُعدَّل إلا بطلب.</div>
  ${familyView(pr, false, true)}
  ${updActive() ? `<div class="card upd-bn upd-end"><b>هل راجعت كل بياناتك وبيانات أسرتك؟</b><p class="muted" style="margin:6px 0 10px">كل تعديل تحفظه يُسجَّل فوراً. اضغط للتأكيد وإنهاء التحديث.</p><button class="btn" data-act="updOk">✅ بياناتي صحيحة ومحدّثة</button></div>` : `${profileBody(pr, false, 'board')}${profileBody(pr, false, 'career')}
  <a class="card mp-hist-link" href="#/history"><span>🕓</span><div><b>سجلي مع النقابة</b><small>كل ما قدمته لك النقابة ومعاملاتك معها على خط زمني واحد</small></div><i>‹</i></a>
  ${docsBox('person', p.id, '📎 مستنداتي <small class="muted" style="font-weight:400">(صورة البطاقة، المؤهل، شهادات الميلاد، القرارات…)</small>')}`}
  </div>`;
}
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
      ['الرقم القومي', p.national_id, 0, 1],
      ['الرقم التأميني', p.insurance_no, 0, 1],
      ['تاريخ التعيين', p.hire_date ? dt(p.hire_date) : '', 1],
      ...(() => { const r = updActive() ? null : legalRetireInfo(p); return r ? [['تاريخ المعاش القانوني', `${dt(r.date)}${r.age ? ` <small class="muted">(سن ${numAr(r.age)} — قانون ١٤٨)</small>` : ''}`, 1]] : []; })(),
      ...(p.monthly_dues != null && !updActive() ? [['الاستقطاع الشهري', p.monthly_dues + ' ج']] : [])
    ])}
    ${reqPending.length ? `<div class="alert warn" style="margin-top:10px">طلبات تعديل تحت المراجعة: ${reqPending.map(r => esc(FIELD_LBL[r.field] || r.field) + ' ← ' + esc(r.new_value)).join(' · ')}
      <button class="btn sm sec" data-act="myCrPrint" style="margin-inline-start:8px">طباعة الطلب</button></div>` : ''}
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
  return `<table class="pf-tbl"><tbody>${items.map(([l, v, html, ltr]) => `<tr>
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
function photoModal(p) {
  const st = p.photo_status;
  return `<h3>📷 الصورة الشخصية</h3>
    ${st === 'معلّقة' ? '<div class="alert warn">⏳ صورتك الجديدة بانتظار اعتماد النقابة. لحد ما تتعتمد هتفضل الصورة الحالية.</div>' : ''}
    ${st === 'مرفوضة' ? `<div class="alert bad">الصورة الأخيرة اترفضت${p.photo_note ? ': ' + esc(p.photo_note) : ''}. ارفع صورة تانية.</div>` : ''}
    <div class="ph-crop" id="phc"><div class="ph-hint">${photoImg(p)}</div></div>
    <div id="phz" hidden><label class="f"><span>تكبير</span><input type="range" id="phzr" min="1" max="3" step="0.01" value="1"></label>
      <div class="muted" style="font-size:12px;margin-top:-6px">اسحب الصورة لضبط الوجه في المنتصف.</div></div>
    <div class="muted" style="font-size:12.5px;margin:8px 0">صورة حديثة وواضحة للوجه، بخلفية فاتحة. هتظهر في ملفك وعلى بطاقة العضوية بعد اعتماد النقابة.</div>
    <input type="file" id="phf" accept="image/*" hidden>
    <div id="ferr"></div>
    <div class="acts"><button class="btn" type="button" id="phpick">📁 اختيار صورة</button><button class="btn" type="button" id="phsave" hidden>إرسال للاعتماد</button>
      ${p.has_photo || st === 'معلّقة' ? '<button class="btn bad" type="button" id="phdel">حذف الصورة</button>' : ''}<button class="btn sec" type="button" data-close>إغلاق</button></div>`;
}
function bindPhotoModal(p) {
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
      x = (SZ - img.width * base) / 2; y = (SZ - img.height * base) / 2;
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
    const r = await busy($('#phsave'), () => call('PHOTO_UPLOAD', { data }));
    if (!r.success) { $('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
    S.me.profile = r.profile; closeModal(); toast('اتبعتت للنقابة للاعتماد ✓'); render(); };
  const del = $('#phdel'); if (del) del.onclick = async () => {
    if (!(await uiConfirm('هتتشال صورتك من الملف والبطاقة وترجع الصورة الافتراضية. متأكد؟', { title: 'حذف الصورة', tone: 'bad', okText: 'حذف' }))) return;
    const r = await busy(del, () => call('PHOTO_REMOVE')); if (!r.success) return toast(r.message, true);
    delete S.photos[p.id]; S.me.profile = r.profile; closeModal(); toast('اتشالت'); render(); };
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
function familyView(pr, admin, embed) {
  const f = (pr.family || []).filter(m => m.active !== false), pend = pr.fam_pending || [], edit = !admin || can('profile.edit');
  const g = (pr.person || {}).gender, inTrk = (t, m) => t.rel ? t.rel.includes(m.relation) : !FAM_TRK.some(x => x.rel && x.rel.includes(m.relation));
  const card = m => {
    const kid = KIDS.includes(m.relation), sg = kid && m.birth_date ? suggestGrade(m.birth_date) : null;
    const off = sg && sg.grade && m.edu_grade && sg.grade !== m.edu_grade && sg.stage !== 'جامعي';
    const miss = [!m.national_id && 'الرقم القومي', !m.birth_date && 'الميلاد', kid && !m.edu_stage && 'المرحلة الدراسية'].filter(Boolean);
    const chip = (i, v, c = '') => v ? `<span class="fc ${c}">${i} ${v}</span>` : '';
    return `<div class="fmc">
      <div class="fmc-av"><img class="ph" alt="" src="${avSrc(m.gender, m.birth_date, m.relation)}"></div>
      <div class="fmc-b"><b>${esc(m.full_name)}</b>
        <div class="fmc-c">${chip('', esc(m.relation), 'rel')}${m.birth_date ? chip('🎂', ageOf(m.birth_date)) : ''}
          ${kid ? chip('🎒', esc(m.edu_grade || m.edu_stage || '')) + chip('🏫', esc(m.school_type || '')) + (m.edu_track ? chip('📚', esc(m.edu_track)) : '')
            + (m.university ? chip('🎓', esc(m.university + (m.faculty ? ' — ' + m.faculty : ''))) : '') : ''}
          ${m.special_needs ? chip('♿', 'ذوي الهمم') : ''}${m.national_id ? chip('🪪', 'الرقم القومي ✓', 'ok') : ''}</div>
        ${pend.includes(m.id) ? '<span class="fc warn">⏳ طلب تعديل قيد المراجعة</span>' : ''}
        ${miss.length ? `<span class="fc miss">ناقص: ${miss.join('، ')}</span>` : ''}
        ${off ? `<span class="fc miss">💡 حسب السن غالباً «${esc(sg.grade)}»</span>` : ''}</div>
      ${edit ? `<button class="btn sm sec" data-act="editFam" data-id="${m.id}">تعديل</button>` : ''}</div>`;
  };
  const trk = t => { const l = f.filter(m => inTrk(t, m)); if (!l.length && (t.k === 'oth' || t.k === 'par')) return '';
    const sub = t.k === 'kid' && l.length ? ` · ${numAr(l.filter(m => m.relation === 'ابن').length)} ولد و${numAr(l.filter(m => m.relation === 'ابنة').length)} بنت` : '';
    return `<div class="ftrk ftrk-${t.k}"><div class="ftrk-h"><i>${t.i}</i><b>${t.t}</b><small>${numAr(l.length)}${sub}</small><span class="sp"></span>
      ${edit && !(t.k === 'sp' && l.length && g !== 'ذكر') ? `<button class="btn sm sec" data-act="addFam" data-rel="${t.add(g)}">+ إضافة</button>` : ''}</div>
      ${l.length ? l.map(card).join('') : `<div class="ftrk-e">${t.k === 'sp' ? 'لم تُسجَّل بعد' : 'لا يوجد أبناء مسجّلون'}</div>`}</div>`; };
  return `<div class="card ${embed ? 'mp-sec' : ''}" ${embed ? 'id="mp-fam"' : ''}><h2>👨‍👩‍👧 ${admin ? 'الأسرة' : 'أسرتي'} <small class="muted" style="font-weight:400">(${numAr(f.length)})</small><span class="sp"></span>
      ${edit ? '<button class="btn sm" data-act="addFam">+ إضافة فرد</button>' : ''}</h2>
    ${!admin && !embed ? '<div class="muted" style="margin-bottom:8px">اكتب الرقم القومي لكل فرد — هنستنتج منه تاريخ الميلاد والنوع، ونقترح الصف الدراسي للأبناء. البيانات دي بتُستخدم في الرحلات والمصايف والكتب.</div>' : ''}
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
  return `<div class="card"><h2>⚙️ حسابي</h2>
      ${isStaff() ? `${S.me.mustChange ? '<div class="alert warn">لازم تغيّر كلمة المرور المؤقتة دلوقتي.</div>' : ''}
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
    <div class="row" style="gap:6px;margin:10px 0"><button class="btn sm sec" data-sec="others">🚪 خروج من كل الأجهزة الأخرى</button></div>
    <h3 class="sec-h">🕓 آخر عمليات دخولك</h3>
    <div class="gtw"><table class="bt sec-log"><thead><tr><th>الوقت</th><th>الحدث</th><th>الجهاز</th><th>IP</th></tr></thead><tbody>${(x.mine || []).map(row).join('') || '<tr><td colspan="4" class="muted">لا يوجد بعد</td></tr>'}</tbody></table></div>
    ${x.users2fa ? `<h3 class="sec-h">👥 التحقق بخطوتين لحسابات الإدارة</h3><div class="gtw"><table class="bt"><thead><tr><th>المستخدم</th><th>الحالة</th><th>آخر دخول</th><th></th></tr></thead><tbody>
      ${x.users2fa.map(u => `<tr><td dir="ltr">${esc(u.username)}</td><td>${u.totp ? '<span class="pill ok">مفعّل</span>' : '<span class="pill warn">غير مفعّل</span>'}</td><td>${u.last ? esc(String(u.last).slice(0, 16).replace('T', ' ')) : '—'}</td>
        <td>${u.totp ? `<button class="btn sm sec" data-secreset="${esc(u.username)}" title="لمن فقد موبايله">إعادة ضبط</button>` : ''}</td></tr>`).join('')}</tbody></table></div>` : ''}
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
    if (await go('SEC_2FA_RESET', { username: b.dataset.secreset })) { toast('تمت إعادة الضبط'); loadSec(); } });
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
      <div class="sp-logo"><span class="sp-ring" aria-hidden="true"></span><img src="img/logo-union.png" alt=""></div>
      <h1 class="sp-name">${esc(APP_NAME)}</h1><p class="sp-slogan slogan">${esc(APP_SLOGAN)}</p>
      <div class="upd-ttl">📝 تحديث البيانات</div><small class="upd-org">${esc(C.ORG_NAME)}</small></div>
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
function joinAdminView() {
  const J = S.joinAdm || { links: [], pending: [] };
  const wps = (S.lists && S.lists.workplace) || [];
  const act = J.links.filter(l => l.active), conf = J.confirmed || [], ed = conf.filter(p => (p.changes || []).length).length;
  const stat = (ic, n, t, c = '') => `<div class="ja-st ${c}"><i>${ic}</i><b>${numAr(n)}</b><small>${t}</small></div>`;
  return `<div class="ja-stats">${stat('🔗', act.length, 'رابط سارٍ')}${stat('🆕', J.pending.length, 'بانتظار المراجعة', J.pending.length ? 'warn' : '')}${stat('✅', conf.length, 'أكّدوا بياناتهم', 'ok')}${stat('✏️', ed, 'عدّلوا بيانات')}</div>
  ${jaCampaign(J)}
  <div class="ja-top">
  <details class="card ja-new" ${J.links.length ? '' : 'open'}><summary><span>➕ إنشاء رابط جديد</span><small>تسجيل أعضاء جدد أو تحديث بيانات</small></summary>
    <form id="jaF" class="ja-form">
      <div class="ja-kind"><label><input type="radio" name="kind" value="join" checked><span><b>🆕 تسجيل أعضاء جدد</b><small>للمعيّنين الجدد غير المسجّلين</small></span></label>
        <label><input type="radio" name="kind" value="update"><span><b>📝 تحديث البيانات</b><small>للمسجّلين، ويسمح بتسجيل الجديد</small></span></label></div>
      <label class="f ja-wide"><span>اسم الرابط</span><input class="input" name="label" required placeholder="مثال: دفعة تعيين ديسمبر 2026"></label>
      <label class="f ja-wide"><span>جهة العمل المقترحة <small class="muted">(اختياري)</small></span><select class="input" name="workplace">${jOpts(wps.map(x => x.value), '', 'بدون')}</select></label>
      <label class="f"><span>صالح لمدة (يوم)</span><input class="input" name="days" type="number" min="1" max="90" value="14" inputmode="numeric"></label>
      <label class="f"><span>أقصى عدد</span><input class="input" name="maxUses" type="number" min="1" max="1000" value="50" inputmode="numeric"></label>
      <button class="btn block ja-wide" type="submit">إنشاء الرابط</button></form></details>
  <div class="card ja-links"><h3>🔗 الروابط <span class="pill">${numAr(J.links.length)}</span></h3>${J.links.length ? J.links.map(l => { const pct = Math.min(100, Math.round(100 * (+l.uses || 0) / (+l.max_uses || 1)));
    return `<div class="ja-lk ${l.active ? '' : 'off'}"><div class="ja-lk-hd"><b>${esc(l.label)}</b><span class="pill">${l.kind === 'update' ? '📝 تحديث' : '🆕 تسجيل'}</span><span class="pill ${l.active ? 'ok' : 'bad'}">${l.active ? 'سارٍ' : 'منتهٍ'}</span></div>
      <div class="ja-lk-meta"><span>📅 ${l.active ? 'حتى' : 'انتهى'} ${dt(String(l.expires_at).slice(0, 10))}</span>${l.workplace ? `<span>🏢 ${esc(l.workplace)}</span>` : ''}<span>👥 ${l.kind === 'update' ? 'دخل' : 'سُجّل'} ${numAr(l.uses)} / ${numAr(l.max_uses)}</span>${l.kind === 'update' ? `<span>✅ أكّد ${numAr(l.confirmed || 0)}</span>` : ''}</div>
      <div class="ja-bar"><i style="width:${pct}%"></i></div>
      ${l.active ? `<div class="ja-lk-act"><button class="btn sm" data-act="jaCopy" data-t="${l.token}">📋 نسخ</button><button class="btn sm sec" data-act="jaWa" data-t="${l.token}" data-l="${esc(l.label)}" data-k="${l.kind || 'join'}">💬 واتساب</button><button class="btn sm bad" data-act="jaStop" data-t="${l.token}">⏹ إيقاف</button></div>` : ''}</div>`; }).join('') : '<div class="muted">لا توجد روابط بعد.</div>'}</div></div>
  <div class="card"><h3 style="margin-top:0">🆕 مسجّلون بالرابط — للمراجعة <span class="pill">${numAr(J.pending.length)}</span></h3>
    ${J.pending.length ? `<div class="ja-grid">${J.pending.map(p => jaPerson(p, true)).join('')}</div>` : '<div class="muted">لا يوجد مسجّلون بانتظار المراجعة.</div>'}</div>
  <div class="card"><h3 style="margin-top:0">✅ أكّدوا/حدّثوا بياناتهم <span class="pill">${numAr((J.confirmed || []).length)}</span></h3>
    ${(J.confirmed || []).length ? jaConfirmed(J.confirmed) : '<div class="muted">لم يؤكّد أحد بعد.</div>'}</div>`;
}
const jaWhen = v => { if (!v) return ''; const d = new Date(v); if (isNaN(d)) return esc(v);
  const o = { timeZone: 'Africa/Cairo' }, day = new Intl.DateTimeFormat('en-CA', o).format(d), t = d.toLocaleTimeString('ar-EG', { ...o, hour: 'numeric', minute: '2-digit' });
  const lbl = day === todayEg() ? 'اليوم' : day === new Intl.DateTimeFormat('en-CA', o).format(new Date(Date.now() - 864e5)) ? 'أمس' : d.toLocaleDateString('ar-EG', { ...o, day: 'numeric', month: 'short', year: 'numeric' });
  return `<span class="jc-when">${lbl} ${t}</span>`; };
const jaKey = c => c.field === 'family' ? 'f' + JSON.stringify(c.new) : c.field;
function jaCampaign(J) {
  const cv = J.coverage || []; if (!cv.length) return '';
  const T = cv.reduce((a, r) => ({ n: a.n + r.n, c: a.c + r.c, e: a.e + r.e }), { n: 0, c: 0, e: 0 });
  const pc = (a, b) => b ? Math.round(100 * a / b) : 0, P = pc(T.c, T.n);
  const days = []; for (let i = 13; i >= 0; i--) { const d = new Date(Date.now() - i * 864e5).toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' }); const r = (J.daily || []).find(x => x.d === d); days.push({ d, n: r ? +r.n : 0 }); }
  const mx = Math.max(1, ...days.map(x => x.n));
  const row = r => { const p = pc(r.c, r.n); return `<div class="cp-r"><span class="cp-w">${esc(r.w)}</span><span class="cp-b"><i class="c" style="width:${p}%"></i><i class="e" style="width:${pc(r.e, r.n)}%"></i></span><span class="cp-v"><b>${numAr(p)}٪</b> <small>${numAr(r.c)}/${numAr(r.n)}</small></span></div>`; };
  const srt = [...cv].sort((a, b) => b.n - a.n);
  return `<div class="card cp"><div class="cp-hd"><div class="cp-ring" style="--p:${P}"><b>${numAr(P)}٪</b><small>أكّدوا</small></div>
    <div class="cp-sum"><h3>📊 متابعة حملة التحديث</h3><div>✅ أكّد <b>${numAr(T.c)}</b> من <b>${numAr(T.n)}</b> عضو</div><div>✏️ منهم عدّل <b>${numAr(T.e)}</b> · ⏳ متبقٍ <b>${numAr(T.n - T.c)}</b></div></div>
    <div class="cp-spark" title="التأكيدات آخر ١٤ يوماً">${days.map(x => `<i style="height:${Math.max(4, 100 * x.n / mx)}%" title="${x.d}: ${x.n}"></i>`).join('')}<small>آخر ١٤ يوماً · اليوم ${numAr(days[13].n)}</small></div></div>
    <div class="cp-lg"><span><i class="c"></i> أكّد</span><span><i class="e"></i> عدّل</span></div>
    <div class="cp-list">${srt.slice(0, 8).map(row).join('')}</div>
    ${srt.length > 8 ? `<details class="cp-more"><summary>عرض كل الجهات (${numAr(srt.length)})</summary><div class="cp-list">${srt.slice(8).map(row).join('')}</div></details>` : ''}</div>`;
}
function jaConfirmed(list) {
  const nCh = p => new Set((p.changes || []).map(jaKey)).size, nFam = p => new Set((p.changes || []).filter(c => c.field === 'family').map(jaKey)).size;
  const edited = list.filter(p => nCh(p)).length;
  return `<div class="jc-bar"><input class="input" type="search" id="jcQ" placeholder="🔎 بحث بالاسم أو الرقم الوظيفي">
    <div class="jc-seg" id="jcF"><button class="on" data-f="all">الكل <b>${numAr(list.length)}</b></button><button data-f="ed">عدّلوا <b>${numAr(edited)}</b></button><button data-f="ok">أكّدوا فقط <b>${numAr(list.length - edited)}</b></button></div>
    <button class="btn sm sec" data-act="jcAll">⇕ فتح/طي الكل</button></div>
  <div class="jc-list">${list.map(p => { const n = nameParts(p.full_name), c = nCh(p), f = nFam(p);
    return `<details class="jc" data-k="${c ? 'ed' : 'ok'}" data-s="${esc((p.full_name || '') + ' ' + (p.job_id || ''))}"><summary>
      <span class="ja-av">${esc((n.first || '؟').charAt(0))}</span>
      <span class="jc-nm"><b class="jc-full">${esc(p.full_name || '—')}</b><span class="jc-row"><small class="jc-sub">🪪 <span dir="ltr">${esc(p.job_id || '—')}</span> · 🕒 ${jaWhen(p.at)}</small>
      <span class="jc-tags">${c ? `${c - f ? `<span class="jc-t ed">✏️ ${numAr(c - f)} بند</span>` : ''}${f ? `<span class="jc-t fam">👪 ${numAr(f)} أسرة</span>` : ''}` : '<span class="jc-t ok">✔️ بلا تعديل</span>'}</span></span></span>
      <span class="jc-go">${c ? 'التفاصيل' : ''}</span></summary>
      <div class="jc-body">${c ? updChangesList(p.changes) : '<div class="muted">أكّد صحة بياناته دون أي تعديل.</div>'}
        <div class="jc-ft"><small class="muted">${p.link ? `🔗 ${esc(p.link)}` : ''}</small><a class="btn sm sec" href="#/person/${p.id}">فتح الملف ←</a></div></div></details>`; }).join('')}</div>
  <div class="muted jc-none" hidden>لا نتائج مطابقة.</div><button class="btn sec jc-more" data-act="jcMore" hidden>عرض المزيد</button>`;
}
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
function jaPerson(p, pending) {
  const n = nameParts(p.full_name), ago = String(pending ? p.self_reg_at : p.at).slice(0, 10);
  return `<div class="ja-p ${pending ? 'new' : 'ok'}">
    <div class="ja-p-hd"><span class="ja-av">${esc((n.first || '؟').charAt(0))}</span>
      <div style="min-width:0"><a href="#/person/${p.id}" class="ja-nm" title="${esc(p.full_name)}">${esc(n.first)}${n.rest ? ` <small>${esc(n.rest)}</small>` : ''}</a>
        <span class="ja-id">رقم وظيفي <b dir="ltr">${esc(p.job_id || '—')}</b></span></div></div>
    ${pending ? `<div class="ja-p-meta">${p.job_title ? `<span>💼 ${esc(p.job_title)}</span>` : ''}${p.grade ? `<span>🎖️ ${esc(p.grade)}</span>` : ''}
      ${p.workplace ? `<span>🏢 ${esc(p.workplace)}</span>` : ''}${p.hire_date ? `<span>📅 تعيين ${dt(p.hire_date)}</span>` : ''}</div>` : ''}
    ${!pending ? ((p.changes || []).length ? `<details class="ja-ch" open><summary>✏️ عدّل ${numAr(new Set(p.changes.map(c => c.field === 'family' ? 'f' + JSON.stringify(c.new) : c.field)).size)} بند</summary>${updChangesList(p.changes)}</details>` : '<div class="muted" style="font-size:12px">✔️ أكّد دون تعديل</div>') : ''}
    <div class="ja-p-ft"><small class="muted">${pending ? 'سُجّل' : 'أكّد'} ${dt(ago)}${p.link ? ` · 🔗 ${esc(p.link)}` : ''}</small>
      <span class="ja-p-act"><a class="btn sm sec" href="#/person/${p.id}">فتح الملف</a>${pending ? `<button class="btn sm" data-act="jaOk" data-id="${p.id}">✓ تمت المراجعة</button>` : ''}</span></div></div>`;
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
const memF = () => (S.memF = S.memF || { seg: 'all', wp: '' });
// غير العاملين (مطابق للإعداد INACTIVE_MEMBER_STATES على الخادم): لا يظهرون في الكشوف، ولهم «سجل غير العاملين»
const MEM_EXCL = new Set(['معاش', 'وفاة', 'استقالة', 'انتهاء', 'نقل']);
const memVisible = x => !MEM_EXCL.has(x.member_state);
const FORMER_TABS = [['all', 'الكل'], ['معاش', 'معاش'], ['استقالة', 'استقالة'], ['نقل', 'نقل'], ['انتهاء', 'انتهاء'], ['وفاة', 'وفاة'], ['dues', '🔴 متعلقات مالية'], ['board', '🏛️ مجلس سابق']];
function formerView() {
  const all = S.former || [], t = S.formerTab || 'all';
  const fit = x => t === 'all' ? true : t === 'dues' ? !!x.has_dues : t === 'board' ? !!x.was_board : x.member_state === t;
  const cnt = k => all.filter(x => k === 'all' ? true : k === 'dues' ? !!x.has_dues : k === 'board' ? !!x.was_board : x.member_state === k).length;
  return `<a href="#/admin" class="btn sm sec" style="display:inline-block;margin-bottom:10px;text-decoration:none">→ الأعضاء</a>
    <div class="card mem-head"><h2 style="margin:0">🗂️ سجل غير العاملين</h2>
      <div class="muted" style="margin-top:4px">أصحاب المعاش والمستقيلون والمنقولون ومنتهية خدمتهم والمتوفون — لا يظهرون في كشوف الأعضاء والجمعية العمومية والترقيات، ويبقون في الماليات والتاريخ. يدخلون التطبيق للاطلاع فقط (عدا الوفاة).</div>
      <div class="mem-segs" style="margin-top:10px">${FORMER_TABS.map(([k, l]) => `<button class="${t === k ? 'on' : ''}" data-ftab="${k}"><b>${numAr(cnt(k))}</b><span>${l}</span></button>`).join('')}</div></div>
    ${grid('former', [
      { t: 'الرقم الوظيفي', v: x => x.job_id ? `<span class="m-job-pill">${esc(x.job_id)}</span>` : '<span class="muted">—</span>', raw: x => jobSortNum(x.job_id), num: true },
      { t: 'الاسم', v: x => `<div class="m-nm">${esc(x.full_name)}</div>`, raw: x => x.full_name },
      { t: 'الحالة', v: x => `<span class="pill warn">${esc(x.member_state || '—')}</span>`, raw: x => x.member_state || '' },
      { t: 'منذ', v: x => x.state_since ? dt(x.state_since) : '<span class="muted">—</span>', raw: x => x.state_since || '' },
      { t: 'جهة العمل', v: x => esc(x.workplace || '—'), raw: x => x.workplace || '' },
      { t: 'تنبيهات', v: x => [x.has_dues ? '<span class="pill bad">متعلقات مالية</span>' : '', x.was_board ? '<span class="pill">مجلس سابق</span>' : ''].join(' ') || '<span class="muted">—</span>', raw: x => (x.has_dues ? 2 : 0) + (x.was_board ? 1 : 0) },
    ], sortMembers(all.filter(fit)), { title: 'غير العاملين', file: 'former-members', ph: '🔎 بحث بالاسم أو الرقم الوظيفي…', attr: x => `data-person="${x.id}"`, empty: 'لا يوجد' })}`;
}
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
const retireDateFromNid = nid => { const r = law148Retire(birthFromNid(nid)); return r ? r.date : ''; };
const legalRetireInfo = x => {
  const bd = (x && x.birth_date) || birthFromNid(x && x.national_id);
  const r = law148Retire(bd);
  if (r) return r;
  return (x && x.retirement_date) ? { date: x.retirement_date, age: null } : null;
};
const legalRetireDate = x => { const r = legalRetireInfo(x); return r ? r.date : ''; };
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
const isDueLegalRetire = x => {
  if (!x || !['نشط', 'موقوف', 'إجازة بدون أجر'].includes(x.member_state)) return false;
  const rd = legalRetireDate(x);
  return !!(rd && rd <= todayEg());
};
function newPersonForm() {
  const today = todayEg();
  const wps = listOpts('workplace'), jts = listOpts('job_title'), grds = [...new Set([...PROMO_ORD, ...listOpts('grade')])];
  return `<h3>➕ إضافة عضو جديد</h3><form id="npf">
    <div class="form-sec"><div class="form-sec-hd"><span>🏢 ١. البيانات الأساسية والوظيفية</span></div>
      <div class="grid2">
        <label class="f"><span>الاسم الرباعي *</span><input class="input" name="full_name" required placeholder="الاسم الرباعي كاملاً"></label>
        <label class="f"><span>الرقم الوظيفي</span><input class="input" name="job_id" dir="ltr" inputmode="numeric" placeholder="مثال: 115400"></label>
      </div>
      <div class="grid2">
        <label class="f"><span>الرقم القومي (١٤ رقم)</span><input class="input" name="national_id" id="npNid" dir="ltr" maxlength="14" inputmode="numeric" placeholder="يحسب تاريخ المعاش تلقائياً"></label>
        <label class="f"><span>الرقم التأميني</span><input class="input" name="insurance_no" dir="ltr" inputmode="numeric"></label>
      </div>
      <div class="grid2">
        <label class="f"><span>المسمى الوظيفي</span><input class="input" name="job_title" list="npJobT" placeholder="مثال: فني أول / مهندس ثالث"><datalist id="npJobT">${jts.map(x => `<option value="${esc(x)}">`).join('')}</datalist></label>
        <label class="f"><span>جهة العمل</span><select class="input" name="workplace">${options(wps, '')}</select></label>
      </div>
      <div class="grid3">
        <label class="f"><span>الدرجة الوظيفية</span><select class="input" name="grade">${options(grds, '')}</select></label>
        <label class="f"><span>التنظيم النقابي</span><select class="input" name="union_org">${options(ORGS, 'النقابة العامة', false)}</select></label>
        <label class="f"><span>الحالة</span><select class="input" name="member_state">${options(STATES, 'نشط', false)}</select></label>
      </div>
      <div class="grid2">
        <label class="f"><span>تاريخ التعيين</span><input class="input" type="date" name="hire_date"></label>
        <label class="f"><span>تاريخ المعاش القانوني</span><input class="input" type="date" name="retirement_date" id="npRet"></label>
      </div>
    </div>
    <div class="form-sec"><div class="form-sec-hd"><span>📇 ٢. بيانات التواصل (اختياري)</span></div>
      <div class="grid3">
        <label class="f"><span>الموبايل</span><input class="input" name="phone" dir="ltr" inputmode="tel" placeholder="01xxxxxxxxx"></label>
        <label class="f"><span>البريد الإلكتروني</span><input class="input" name="email" dir="ltr" type="email"></label>
        <label class="f"><span>المؤهل</span><select class="input" name="qualification">${options(listOpts('qualification'), '')}</select></label>
      </div>
      <label class="f"><span>العنوان</span><input class="input" name="address"></label>
    </div>
    <div id="ferr"></div>
    <div class="acts"><button class="btn gold" type="submit">💾 إضافة العضو</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`;
}
const MEM_SEGS = [['all', 'الكل', () => true], ['active', 'نشط', x => x.member_state === 'نشط'], ['general', 'النقابة العامة', x => x.member_state === 'نشط' && x.union_org === 'النقابة العامة'],
  ['indep', 'نقابة مستقلة', x => x.member_state === 'نشط' && x.union_org === 'نقابة مستقلة'], ['other', 'حالات أخرى', x => x.member_state !== 'نشط']];
function adminView() {
  const f = memF(), searching = !!(S.q && S.results);
  const all = searching ? (S.results || []) : (S.memAll || []);
  if (!searching && !S.memAll) return '<div class="spin"></div>';
  const visAll = searching ? all : all.filter(memVisible);
  const seg = MEM_SEGS.find(x => x[0] === f.seg) || MEM_SEGS[0];
  const wps = [...new Set(visAll.map(x => x.workplace).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ar'));
  const rows = searching ? all : visAll.filter(x => seg[2](x) && (!f.wp || x.workplace === f.wp));
  const stPill = x => `<span class="pill ${x.member_state === 'نشط' ? 'ok' : x.member_state === 'معاش' ? '' : 'warn'}">${esc(x.member_state || '—')}</span>${MEM_EXCL.has(x.member_state) && x.has_dues ? ' <span class="pill warn">متعلقات مالية</span>' : ''}`;
  const retDue = (S.retDue || []).filter(x => x.due && !x.hold_until).length;
  return `${retDue && !searching ? `<div class="alert warn" style="margin-bottom:10px">👴 <b>${numAr(retDue)}</b> عضو بلغ سن المعاش ولم تُسجَّل إحالته — <a href="#/profadmin/retire">مراجعة المعاش ←</a></div>` : ''}<div class="card mem-head">
      <div class="row" style="align-items:center;gap:8px;flex-wrap:wrap">
        <h2 style="margin:0;flex:1;min-width:200px">👥 سجل الأعضاء</h2>
        ${can('profile.edit') ? '<button class="btn sm gold" type="button" data-act="personNew">+ إضافة عضو جديد</button>' : ''}
        ${can('profile.movement') ? (() => { const dueN = (S.memAll || []).filter(isDueLegalRetire).length; return `<button class="btn sm ${dueN ? 'bad' : 'sec'}" type="button" data-act="syncRetire" title="تحويل الأعضاء الذين بلغوا سن المعاش القانوني إلى حالة معاش تلقائياً">🔄 تحديث المعاش القانوني${dueN ? ` (${numAr(dueN)})` : ''}</button>`; })() : ''}
        ${can('profile.edit') ? '<a class="btn sm" href="#/memberlists" style="text-decoration:none">📋 الكشوف</a>' : ''}
        <a class="btn sm sec" href="#/garoster" style="text-decoration:none">🏛️ الجمعية العمومية</a>
        ${can('profile.view') ? '<a class="btn sm sec" href="#/former" style="text-decoration:none">🗂️ غير العاملين</a>' : ''}
        ${((S.me || {}).roles || []).some(r => r === 'SYS_ADMIN' || r === 'TREASURER') ? `<a class="btn sm sec" href="${esc(C.BOOKS_URL)}" target="_blank" rel="noopener" data-books-sso style="text-decoration:none">📚 إدارة الكتب</a>` : ''}
      </div>
      ${!searching && S.memAll ? gaStatsHTML((S.memAll || []).filter(x => x.union_org === 'النقابة العامة' && x.member_state === 'نشط' && !(x.retirement_date && x.retirement_date <= gaToday()))) : ''}
      ${searching ? `<div class="alert" style="margin:10px 0 0">نتائج البحث عن «<b>${esc(S.q)}</b>»: ${numAr(all.length)} نتيجة <button class="btn sm sec" data-act="memClear" style="margin-inline-start:8px">✕ عرض كل الأعضاء</button></div>`
      : `<div class="mem-segs">${MEM_SEGS.map(([k, t, fn]) => `<button class="${f.seg === k ? 'on' : ''}" data-memseg="${k}"><b>${numAr(visAll.filter(fn).length)}</b><span>${t}</span></button>`).join('')}</div>
      <div class="row" style="margin-top:8px;gap:8px"><select class="input" id="memWp" style="max-width:260px"><option value="">كل جهات العمل</option>${wps.map(w => `<option ${w === f.wp ? 'selected' : ''}>${esc(w)}</option>`).join('')}</select>
        <span class="muted" style="font-size:12.5px">للبحث بالرقم القومي أو الموبايل استخدم مربع البحث أعلى الصفحة.</span></div>`}
    </div>
    ${grid('mem', [
      { t: 'م', v: (x, i) => `<span class="ml-idx">${numAr((i || 0) + 1)}</span>`, raw: () => 0 },
      { t: 'الرقم الوظيفي', v: x => x.job_id ? `<span class="m-job-pill">${esc(x.job_id)}</span>` : '<span class="muted">—</span>', raw: x => jobSortNum(x.job_id), num: true },
      { t: 'الاسم الرباعي', v: x => `<div class="m-nm">${esc(x.full_name)}</div>`, raw: x => x.full_name },
      { t: 'جهة العمل', v: x => esc(x.workplace || '—'), raw: x => x.workplace || '' },
      { t: 'الدرجة', v: x => esc(x.grade || '—'), raw: x => x.grade || '' },
      { t: 'المعاش القانوني', v: x => { const r = legalRetireInfo(x); return r ? `<span title="${r.age ? 'سن ' + r.age + ' — قانون ١٤٨ لسنة ٢٠١٩' : ''}">${dt(r.date)}</span>` : '<span class="muted">—</span>'; }, raw: x => legalRetireDate(x) },
      { t: 'الموبايل', v: x => x.phone ? `<span class="dt">${esc(x.phone)}</span>` : '<span class="muted">—</span>', raw: x => x.phone || '' },
      { t: 'التنظيم', v: x => `<span class="pill ${x.union_org === 'النقابة العامة' ? 'ok' : 'warn'}">${esc(x.union_org || '؟')}</span>`, raw: x => x.union_org || '' },
      { t: 'الحالة', v: x => stPill(x), raw: x => x.member_state || '' },
    ], sortMembers(rows), { title: `${esc(searching ? 'نتائج البحث' : seg[1])}${f.wp && !searching ? ' · ' + esc(f.wp) : ''}`, file: 'members', ph: '🔎 بحث بالاسم أو الرقم الوظيفي أو الجهة…', attr: x => `data-person="${x.id}"`, empty: 'لا يوجد أعضاء مطابقون', searchRows: searching ? null : sortMembers(S.memAll || []) })}`;
}
// ── ما عدّله العضو بنفسه (رابط التحديث أو تطبيقه) — مميَّز للإدارة عند المراجعة ──
const UPD_LBL = { phone: 'الموبايل', phone2: 'موبايل آخر', whatsapp: 'واتساب', email: 'البريد', gov: 'المحافظة', district: 'المركز / المدينة',
  address: 'العنوان', qualification: 'المؤهل', specialization: 'التخصص', university: 'الجامعة', faculty: 'الكلية', school_type: 'نوع المدرسة',
  grad_year: 'سنة التخرج', marital_status: 'الحالة الاجتماعية', blood_type: 'فصيلة الدم', special_needs: 'ذوو الهمم', chronic: 'الأمراض المزمنة',
  emergency: 'جهة الطوارئ', languages: 'اللغات', courses: 'الدورات', family: 'الأسرة' };
const updVal = v => { if (v == null || v === '') return '<span class="muted">فارغ</span>';
  if (Array.isArray(v)) return v.length ? esc(v.map(x => typeof x === 'object' ? (x.lang || x.name || '') + (x.level ? ' (' + x.level + ')' : '') : x).join('، ')) : '<span class="muted">فارغ</span>';
  if (typeof v === 'object') return v.name ? esc([v.name, v.relation, v.phone].filter(Boolean).join(' · ')) : '<span class="muted">فارغ</span>';
  return esc(v); };
function updChangeRow(c) {
  if (c.field === 'family') { const n = c.new || {}, op = { add: ['➕', 'أُضيف'], edit: ['✏️', 'عُدّل'], remove: ['➖', 'حُذف'] }[n.op] || ['✏️', 'عُدّل'];
    return `<li class="upc-${n.op || 'edit'}"><b>${op[0]} الأسرة</b> ${op[1]}: ${esc(n.name || '')}${n.relation ? ` <small class="muted">(${esc(n.relation)})</small>` : ''}</li>`; }
  return `<li><b>${esc(UPD_LBL[c.field] || c.field)}</b> <span class="upc-old">${updVal(c.old)}</span> ← <span class="upc-new">${updVal(c.new)}</span></li>`;
}
function updChangesList(list) {
  const L = list || [], seen = new Set(), last = [];
  L.forEach(c => { const k = c.field === 'family' ? 'f' + JSON.stringify(c.new) : c.field; if (!seen.has(k)) { seen.add(k); last.push(c); } });   // الأحدث لكل حقل
  return `<ul class="upc">${last.map(updChangeRow).join('')}</ul>`;
}
function personView() {
  const pr = S.person; if (!pr) return '<div class="empty">...</div>';
  const p = pr.person, c = pr.completeness, b = S.personBen, fam = pr.family || [], board = (pr.board || []).find(x => !x.to_date);
  const tab = S.ptab || 'data';
  const tabs = [['data', '🏢 البيانات'], ['family', `👨‍👩‍👧 الأسرة (${fam.length})`], ['ben', '🏅 المزايا', !!b], ['career', '🕓 المسيرة'], ['board', '🏛️ المجلس', (pr.board || []).length > 0], ['card', '💳 البطاقة'], ['docs', '📎 المستندات']].filter(t => t[2] !== false);
  const kpi = (i, v, l, t) => `<a class="kpi" ${t ? `data-ptab="${t}"` : ''}><i>${i}</i><div><b>${v}</b><small>${l}</small></div></a>`;
  const body = tab === 'docs' ? docsBox('person', p.id, '📎 مستندات العضو (بطاقة، مؤهل، قرارات…)') : tab === 'card' ? cardView(pr, true) : tab === 'family' ? familyView(pr, true) : tab === 'ben' ? benefitsBody(b, '🏅 ما استفاد به من النقابة', can('benefits.manage')) : tab === 'career' ? profileBody(pr, true, 'career')
    : tab === 'board' ? profileBody(pr, true, 'board') : (() => { const ed = can('profile.edit'), bd = p.birth_date || birthFromNid(p.national_id);
      return `<div class="mp mp-adm"><div class="mp-grid">
        ${mpCard('personal', p, [['الاسم', p.full_name], ['الرقم القومي', p.national_id, 0, 1], ['تاريخ الميلاد', bd ? dt(bd) : '', 1], ['السن', exactAgeAr(bd), 0], ['النوع', p.gender], ['محافظة الميلاد', p.birth_gov], ['الحالة الاجتماعية', p.marital_status]], ed)}
        ${mpCard('contact', p, null, ed)}
        ${profileBody(pr, true, 'job')}
        ${mpCard('edu', p, null, ed)}
        ${hqCard(p, ed)}
        ${mpCard('health', p, null, ed)}
      </div>${profileBody(pr, true, 'personal')}</div>`; })();
  return `<a href="#/admin" class="btn sm sec" style="display:inline-block;margin-bottom:10px;text-decoration:none">→ الأعضاء</a>
    <div class="mp mp-adm"><div class="mp-hero mp2">
      <div class="mp2-top">
        <span class="mp-av">${mpAvatar(p)}</span>
        <div class="mp-who">${(() => { const n = nameParts(p.full_name); return `<h1 title="${esc(p.full_name)}"><span>${esc(n.first)}</span>${n.rest ? `<small>${esc(n.rest)}</small>` : ''}</h1>`; })()}
          <div class="mp-tags"><span class="mp-id">رقم ${esc(p.job_id || '—')}</span>${p.member_state ? `<span class="pill ${p.member_state === 'نشط' ? 'ok' : 'warn'}">${esc(p.member_state)}</span>` : ''}${p.union_org ? `<span class="pill">${esc(p.union_org)}</span>` : ''}
            <span class="pill ${pr.eligibleToday ? 'ok' : 'warn'}">${pr.eligibleToday ? 'مستحق الدعم' : 'غير مستحق الدعم'}</span>${board ? `<span class="pill ok">🏛️ ${esc(board.role)}</span>` : ''}</div></div>
      </div>
      <div class="mm-meta">${memberMeta(p)}</div>
      ${pr.pcomp ? `<div class="mp2-prog" title="اكتمال الملف"><div><span>اكتمال الملف</span><b>${numAr(pr.pcomp.pct || 0)}٪</b></div><i><s style="width:${Math.max(0, Math.min(100, pr.pcomp.pct || 0))}%"></s></i></div>` : ''}
      <div class="pacts mp-adm-acts">
        ${b && +b.total > 0 ? '<button class="btn sm gold" data-act="prtPersonBen">🖨️ تقرير المزايا</button>' : ''}
        ${(pr.board || []).length ? `<button class="btn sm gold" data-bmrep="${p.id}">🏛️ تقرير عضو المجلس</button>` : ''}</div>
    </div></div>
    <div class="kpis p-kpis">${b ? kpi('🏅', money(b.total), 'إجمالي ما استفاد به', 'ben') : ''}${kpi('👨‍👩‍👧', numAr(fam.length), 'أفراد الأسرة', 'family')}
      ${pr.pcomp ? '' : kpi('📋', c.percent + '%', 'اكتمال الملف' + (c.missing.length ? ' — ناقص ' + c.missing.length : ''), 'data')}${kpi('🕓', numAr((pr.movements || []).length), 'حركة مسجّلة', 'career')}</div>
    ${c.missing.length ? `<div class="alert warn">بيانات ناقصة: ${c.missing.map(esc).join('، ')}</div>` : ''}
    <div class="subtabs">${tabs.map(([k, t]) => `<button data-ptab="${k}" class="${tab === k ? 'on' : ''}">${t}</button>`).join('')}</div>
    ${body}`;
}
// نوع الحركة ⇒ البُعد والقيمة (مطابق لـ core.movement_target على الخادم) + أسباب خاصة بكل نوع
const MV_MAP = {
  'نقل جهة عمل': ['workplace', null, ['بناءً على طلبه', 'لصالح العمل', 'إعادة توزيع/هيكلة', 'ظروف صحية', 'لمّ شمل أسرة']],
  'نقل خارج الدقهلية': ['workplace', 'خارج الدقهلية', ['بناءً على طلبه', 'لصالح العمل', 'إعادة توزيع/هيكلة', 'ظروف صحية', 'لمّ شمل أسرة']],
  'انتداب/إعارة': ['workplace', null, ['انتداب داخلي', 'إعارة لجهة أخرى', 'ندب مؤقت لسد عجز']],
  'ترقية': ['grade', null, ['بالأقدمية', 'بالاختيار', 'حصول على مؤهل أعلى', 'تسوية حالة']],
  'تغيير وظيفة/مسمى': ['job_title', null, ['إعادة تسكين', 'تغيير مسار وظيفي', 'تسوية مؤهل', 'قرار إداري']],
  'إحالة للمعاش': ['member_state', 'معاش', ['بلوغ السن القانونية', 'معاش مبكر بناءً على طلبه', 'عجز/أسباب صحية', 'خروج على المعاش المبكر (برنامج الشركة)']],
  'استقالة': ['member_state', 'استقالة', ['ظروف شخصية/أسرية', 'الالتحاق بعمل آخر', 'السفر/الهجرة', 'أسباب صحية']],
  'إنهاء خدمة': ['member_state', 'استقالة', ['انتهاء العقد', 'فصل تأديبي', 'انقطاع عن العمل', 'حكم قضائي']],
  'وفاة': ['member_state', 'وفاة', ['وفاة طبيعية', 'حادث', 'إصابة عمل']],
  'إيقاف': ['member_state', 'موقوف', ['إيقاف احتياطي لتحقيق', 'جزاء تأديبي', 'حبس احتياطي']],
  'عودة من إيقاف': ['member_state', 'نشط', ['انتهاء مدة الإيقاف', 'حفظ التحقيق', 'براءة']],
  'إجازة بدون أجر': ['member_state', 'إجازة بدون أجر', ['رعاية طفل', 'مرافقة زوج/زوجة', 'عمل بالخارج', 'ظروف خاصة']],
  'عودة من إجازة': ['member_state', 'نشط', ['انتهاء الإجازة', 'قطع الإجازة بطلبه']],
  'انتقال إلى النقابة العامة': ['union_org', 'النقابة العامة', ['بناءً على طلبه']],
  'انضمام للنقابة العامة (أول مرة)': ['union_org', 'النقابة العامة', ['عضوية جديدة']],
  'انتقال إلى نقابة مستقلة': ['union_org', 'نقابة مستقلة', ['بناءً على طلبه']],
  'انسحاب من التنظيم': ['union_org', 'غير منضم', ['بناءً على طلبه', 'إلغاء الاستقطاع']],
};
function movementForm(pr, preset) {
  const p = pr.person;
  return `<h3>تسجيل حركة — ${esc(p.full_name)}</h3><form id="mf">
    <label class="f"><span>نوع الحركة</span><select class="input" name="kind" id="mfKind" required>${options(listOpts('movement_kind'), preset)}</select></label>
    <div id="mfDim"></div>
    <div class="grid2">
      <label class="f"><span>السبب / التفاصيل</span><select class="input" id="mfReason"></select></label>
      <label class="f" id="mfReasonOtherW" style="display:none"><span>سبب آخر</span><input class="input" id="mfReasonOther"></label></div>
    <div class="grid2">
      <label class="f"><span>تاريخ السريان</span><input class="input" type="date" name="effectiveDate" required value="${todayEg()}"></label>
      <label class="f" id="mfRetW"><span>تاريخ العودة المتوقع</span><input class="input" type="date" name="expectedReturn"></label></div>
    <div class="grid2">
      <label class="f"><span>رقم القرار</span><input class="input" name="decisionRef"></label>
      <label class="f"><span>تاريخ القرار</span><input class="input" type="date" name="decisionDate"></label></div>
    <label class="f"><span>ملاحظات</span><input class="input" name="notes"></label>
    <div id="ferr"></div>
    <div class="acts"><button class="btn" type="submit">تسجيل</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`;
}
function bindMovementForm(pr, pid) {
  const p = pr.person;
  $('#modal [data-close]').onclick = closeModal;
  const sync = () => {
    const k = $('#mfKind').value, m = MV_MAP[k];
    if (m && m[1]) $('#mfDim').innerHTML = `<div class="alert" style="margin:4px 0">تغيير <b>${FIELD_LBL[m[0]]}</b>: ${esc(p[m[0]] || '—')} ← <b>${esc(m[1])}</b>${k === 'نقل خارج الدقهلية' ? `<br>و<b>الحالة</b>: ${esc(p.member_state || '—')} ← <b>موقوف</b> تلقائياً` : ''}</div><input type="hidden" name="field" value="${m[0]}"><input type="hidden" name="toValue" value="${esc(m[1])}">`;
    else if (m) $('#mfDim').innerHTML = `<input type="hidden" name="field" value="${m[0]}"><label class="f"><span>${FIELD_LBL[m[0]]} الجديدة (حالياً: ${esc(p[m[0]] || '—')})</span>${toValueInput(m[0])}</label>`;
    else { $('#mfDim').innerHTML = `<label class="f"><span>البُعد اللي بيتغير</span><select class="input" name="field" id="mfField" required>
      ${['workplace', 'job_title', 'grade', 'union_org', 'member_state'].map(f => `<option value="${f}">${FIELD_LBL[f]} (حالياً: ${esc(p[f] || '—')})</option>`).join('')}</select></label><label class="f"><span>القيمة الجديدة</span><span id="mfTo"></span></label>`;
      const s2 = () => ($('#mfTo').innerHTML = toValueInput($('#mfField').value)); s2(); $('#mfField').onchange = s2; }
    const rs = (m ? m[2] : []).concat(['أخرى']);
    $('#mfReason').innerHTML = rs.map(x => `<option>${esc(x)}</option>`).join('');
    $('#mfReasonOtherW').style.display = rs.length === 1 ? '' : 'none';
    $('#mfRetW').style.display = /إيقاف|إجازة|انتداب/.test(k) && !/عودة/.test(k) ? '' : 'none';
  };
  $('#mfKind').onchange = sync; sync();
  $('#mfReason').onchange = () => { $('#mfReasonOtherW').style.display = $('#mfReason').value === 'أخرى' ? '' : 'none'; };
  $('#mf').onsubmit = async e => { e.preventDefault();
    const d = formData(e.target), why = $('#mfReason').value === 'أخرى' ? $('#mfReasonOther').value.trim() : $('#mfReason').value;
    d.notes = [why && 'السبب: ' + why, d.notes].filter(Boolean).join(' — ');
    const r = await busy(e.target.querySelector('[type=submit]'), () => call('ADD_MOVEMENT', { personId: pid, ...d }));
    if (!r.success) { $('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
    closeModal(); toast('اتسجلت الحركة ✓'); S.person = r.profile; S.memAll = null; S.former = null; S.gaData = null; S.retDue = null; S.paCore = null; render(); };
}
function stateForm(pr) {
  const p = pr.person, opts = Object.entries(MV_MAP).filter(([, m]) => m[0] === 'member_state' && m[1] !== p.member_state);
  return `<h3>تغيير حالة العضو — ${esc(p.full_name)}</h3><div class="muted" style="margin-bottom:8px">الحالة الحالية: <b>${esc(p.member_state || '—')}</b>. يُسجَّل التغيير كحركة بتاريخ سريان لتبقى المسيرة محفوظة.</div>
    <div class="grid2">${opts.map(([k, m]) => `<button class="btn sec" type="button" data-stk="${esc(k)}">${esc(k)} ← ${esc(m[1])}</button>`).join('')}</div>
    <div class="acts"><button class="btn sec" type="button" data-close>إلغاء</button></div>`;
}
function toValueInput(field) {
  const src = { union_org: ORGS, member_state: STATES, grade: listOpts('grade'), workplace: listOpts('workplace'), job_title: listOpts('job_title') }[field] || [];
  return src.length ? `<select class="input" name="toValue" required>${options(src)}</select>`
                    : `<input class="input" name="toValue" required>`;
}
function adminFieldsForm(p) {
  const today = todayEg();
  const wps = [...new Set([...listOpts('workplace'), ...(p.workplace ? [p.workplace] : [])])];
  const jts = listOpts('job_title');
  const grds = [...new Set([...PROMO_ORD, ...listOpts('grade'), ...(p.grade ? [p.grade] : [])])];
  return `<h3>✏️ تعديل شامل لبيانات العضو (الإدارة)</h3><form id="af">
    <div class="form-sec"><div class="form-sec-hd"><span>🏢 ١. البيانات الوظيفية والنقابية</span></div>
      <div class="grid2">
        <label class="f"><span>الاسم الرباعي</span><input class="input" name="full_name" value="${esc(p.full_name)}" required></label>
        <label class="f"><span>الرقم الوظيفي</span><input class="input" name="job_id" dir="ltr" value="${esc(p.job_id)}"></label>
      </div>
      <div class="grid2">
        <label class="f"><span>المسمى الوظيفي (الوظيفة)</span><input class="input" name="job_title" list="dlJobT" value="${esc(p.job_title || '')}" placeholder="مثال: مدير منشأة / فني أول"><datalist id="dlJobT">${jts.map(x => `<option value="${esc(x)}">`).join('')}</datalist></label>
        <label class="f"><span>مكان / جهة العمل</span><select class="input" name="workplace">${options(wps, p.workplace)}</select></label>
      </div>
      <div class="grid3">
        <label class="f"><span>الدرجة الوظيفية</span><select class="input" name="grade">${options(grds, p.grade)}</select></label>
        <label class="f"><span>التنظيم النقابي</span><select class="input" name="union_org">${options(ORGS, p.union_org, false)}</select></label>
        <label class="f"><span>الحالة</span><select class="input" name="member_state">${options(STATES, p.member_state, false)}</select></label>
      </div>
      <div class="grid2">
        <label class="f"><span>تاريخ سريان التعديلات الوظيفية</span><input class="input" type="date" name="mv_date" value="${today}"></label>
        <label class="f"><span>سبب التعديل (اختياري)</span><input class="input" name="reason" placeholder="مثال: تحديث إداري / قرار نقل…"></label>
      </div>
    </div>
    <div class="form-sec"><div class="form-sec-hd"><span>🪪 ٢. البيانات الرسمية والتعيين</span></div>
      <div class="grid3">
        <label class="f"><span>الرقم القومي</span><input class="input" name="national_id" dir="ltr" maxlength="14" value="${esc(p.national_id)}"></label>
        <label class="f"><span>الرقم التأميني</span><input class="input" name="insurance_no" dir="ltr" value="${esc(p.insurance_no)}"></label>
        <label class="f"><span>الاستقطاع الشهري (ج.م)</span><input class="input" name="monthly_dues" dir="ltr" inputmode="decimal" value="${esc(p.monthly_dues)}"></label>
      </div>
      <div class="grid2">
        <label class="f"><span>تاريخ التعيين</span><input class="input" type="date" name="hire_date" value="${esc(p.hire_date)}"></label>
        <label class="f"><span>تاريخ المعاش</span><input class="input" type="date" name="retirement_date" value="${esc(p.retirement_date)}"></label>
      </div>
    </div>
    <div class="form-sec"><div class="form-sec-hd"><span>📇 ٣. البيانات الشخصية والتواصل</span></div>
      <div class="grid3">
        <label class="f"><span>الموبايل</span><input class="input" name="phone" dir="ltr" inputmode="tel" value="${esc(p.phone)}"></label>
        <label class="f"><span>موبايل 2</span><input class="input" name="phone2" dir="ltr" inputmode="tel" value="${esc(p.phone2)}"></label>
        <label class="f"><span>البريد الإلكتروني</span><input class="input" name="email" dir="ltr" type="email" value="${esc(p.email)}"></label>
      </div>
      <div class="grid2">
        <label class="f"><span>العنوان</span><input class="input" name="address" value="${esc(p.address)}"></label>
        <label class="f"><span>المؤهل</span><select class="input" name="qualification">${options(listOpts('qualification'), p.qualification)}</select></label>
      </div>
      <div class="grid3">
        <label class="f"><span>التخصص</span><input class="input" name="specialization" value="${esc(p.specialization)}"></label>
        <label class="f"><span>الحالة الاجتماعية</span><select class="input" name="marital_status">${options(MARITAL, p.marital_status)}</select></label>
        <label class="f"><span>فصيلة الدم</span><select class="input" name="blood_type">${options(['A+','A-','B+','B-','AB+','AB-','O+','O-'], p.blood_type)}</select></label>
      </div>
    </div>
    <div id="ferr"></div>
    <div class="acts"><button class="btn gold" type="submit">💾 حفظ جميع التعديلات</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`;
}
function requestsView() {
  const items = S.requests || [], ph = S.photoReqs || [];
  return `${ph.length ? `<div class="card"><h2>📸 صور شخصية بانتظار الاعتماد <small class="muted">(${numAr(ph.length)})</small></h2>
    <div class="muted" style="margin-bottom:8px">اعتمد الصورة لو كانت واضحة للوجه، حديثة، بخلفية مناسبة. الصورة المعتمدة تظهر في ملف العضو وعلى بطاقة العضوية.</div>
    <div class="ph-grid">${ph.map(x => `<div class="ph-it"><img src="${x.url}" alt=""><b>${esc(x.full_name)}</b><small class="muted">${esc(x.job_id || '')}${x.has_old ? ' · تغيير صورة' : ' · أول صورة'}</small>
      <div class="row"><button class="btn sm" data-act="phOk" data-id="${x.id}">اعتماد</button><button class="btn sm bad" data-act="phNo" data-id="${x.id}">رفض</button></div></div>`).join('')}</div></div>` : ''}
  <div class="card"><h2>📝 طلبات تعديل البيانات</h2>
    <div class="subtabs">${['معلّق', 'معتمد', 'مرفوض'].map(t => `<button data-crst="${t}" class="${(S.crSt || 'معلّق') === t ? 'on' : ''}">${t}</button>`).join('')}</div>
    ${items.length ? items.map(r => `<div class="card" style="box-shadow:none;border:1px solid var(--line)">
      <b>${esc(r.full_name)}</b> <span class="muted">(${esc(r.job_id || '')})</span>
      <div>${esc(FIELD_LBL[r.field] || r.field)}: <span class="muted">${esc(r.old_value || '—')}</span> ← <b>${esc(r.new_value)}</b></div>
      ${r.reason ? `<div class="muted">السبب: ${esc(r.reason)}</div>` : ''}
      ${r.status !== 'معلّق' ? `<div class="muted" style="font-size:12.5px">${esc(r.status)} · ${dt(String(r.decided_at || '').slice(0, 10))}${r.decision_note ? ' · ' + esc(r.decision_note) : ''}</div>` : ''}
      <div class="row" style="margin-top:8px">${r.status === 'معلّق' ? `<button class="btn sm" data-act="approve" data-id="${r.id}">اعتماد</button>
        <button class="btn sm bad" data-act="reject" data-id="${r.id}">رفض</button>` : ''}<button class="btn sm sec" data-crprint="${r.id}">🖨️ طباعة</button></div></div>`).join('')
      : `<div class="empty">مفيش طلبات ${esc(S.crSt || 'معلّق')}ة 👌</div>`}</div>`;
}
// ───────── جودة ملفات الأعضاء (المرحلة 5) ─────────
function profAdminView() {
  const t = S.paTab || 'comp';
  const tabs = `<div class="subtabs"><button data-patab="comp" class="${t === 'comp' ? 'on' : ''}">📈 اكتمال الملفات</button>${can('profile.edit') ? `<button data-patab="core" class="${t === 'core' ? 'on' : ''}">🧾 بيانات أساسية ناقصة${S.paCore ? ` (${numAr(S.paCore.length)})` : ''}</button>` : ''}<button data-patab="nid" class="${t === 'nid' ? 'on' : ''}">🪪 فروق الرقم القومي${S.paNid ? ` (${numAr(S.paNid.length)})` : ''}</button>${can('profile.movement') ? `<button data-patab="retire" class="${t === 'retire' ? 'on' : ''}">👴 مراجعة المعاش${S.paRet ? ` (${numAr(S.paRet.length)})` : ''}</button>` : ''}</div>`;
  if (t === 'retire') {
    const it = S.paRet || [];
    return `<div class="card"><h2>👴 مراجعة الإحالة للمعاش</h2>${tabs}
      <div class="muted" style="margin:8px 0">أعضاء حالتهم نشط/موقوف/إجازة وبلغوا سن المعاش القانوني أو يبلغونه خلال ٩٠ يوماً. «إحالة» تسجّل حركة «إحالة للمعاش» بتاريخ المعاش القانوني، و«تأجيل» لمد الخدمة بقرار (بسبب وتاريخ، مسجّل في التدقيق).</div>
      ${it.length ? `<div class="tbl-wrap"><table class="bt"><thead><tr><th>الرقم الوظيفي</th><th>الاسم</th><th>جهة العمل</th><th>الحالة</th><th>تاريخ المعاش</th><th></th></tr></thead><tbody>
      ${it.map(x => `<tr><td><a href="#/person/${x.id}">${esc(x.job_id || '—')}</a></td><td>${esc(x.full_name)}</td><td>${esc(x.workplace || '—')}</td><td>${esc(x.state)}</td>
        <td><b class="${x.due ? 'bad-t' : ''}">${esc(x.ret_date)}</b>${x.due ? ' <small class="pill bad">مستحق</small>' : ' <small class="pill warn">قريباً</small>'}${x.hold_until ? `<div class="muted" style="font-size:12px">مؤجَّل حتى ${esc(x.hold_until)} · ${esc(x.hold_reason)}</div>` : ''}</td>
        <td class="row" style="gap:4px">${x.due ? `<button class="btn sm" data-act="retOne" data-id="${x.id}" data-nm="${esc(x.full_name)}">إحالة</button>` : ''}
          ${x.hold_until ? `<button class="btn sm sec" data-act="retUnhold" data-id="${x.id}">إلغاء التأجيل</button>` : `<button class="btn sm sec" data-act="retHold" data-id="${x.id}" data-nm="${esc(x.full_name)}">تأجيل</button>`}</td></tr>`).join('')}</tbody></table></div>`
      : '<div class="empty">لا أحد بلغ أو يقترب من سن المعاش 👌</div>'}</div>`;
  }
  if (t === 'core') {
    const it = S.paCore || [], miss = x => [x.no_nid && 'الرقم القومي', x.no_phone && 'الموبايل', x.no_wp && 'جهة العمل'].filter(Boolean);
    return `<div class="card"><h2>🧾 أعضاء نشطون بيانات أساسية ناقصة</h2>${tabs}
      <div class="muted" style="margin:8px 0">بدون الرقم القومي لا يستطيع العضو الدخول ولا استخدام رابط التحديث؛ أكمله هنا. «إكمال» يحفظ ما تُدخله فقط.</div>
      ${it.length ? `<div class="tbl-wrap"><table class="bt"><thead><tr><th>الرقم الوظيفي</th><th>الاسم</th><th>جهة العمل</th><th>الناقص</th><th></th></tr></thead><tbody>
      ${it.map(x => `<tr><td><a href="#/person/${x.id}">${esc(x.job_id || '—')}</a></td><td>${esc(x.full_name)}</td><td>${esc(x.workplace || '—')}</td>
        <td>${miss(x).map(m => `<span class="pill bad">${m}</span>`).join(' ')}</td><td><button class="btn sm" data-act="coreFix" data-id="${x.id}">إكمال</button></td></tr>`).join('')}</tbody></table></div>`
      : '<div class="empty">كل الأعضاء النشطين بياناتهم الأساسية مكتملة 👌</div>'}</div>`;
  }
  if (t === 'nid') {
    const it = S.paNid || [];
    return `<div class="card"><h2>🪪 فروق الرقم القومي</h2>${tabs}
      <div class="muted" style="margin:8px 0">سجلات تاريخ ميلادها أو نوعها لا يطابق المستنتج من الرقم القومي، أو رقمها القومي غير صالح. «تطبيق» يعدّل الميلاد والنوع حسب الرقم (لو الخطأ في الرقم نفسه صحّحه من ملف العضو).</div>
      ${it.length ? `<div class="tbl-wrap"><table class="bt"><thead><tr><th>الرقم الوظيفي</th><th>الاسم</th><th>الرقم القومي</th><th>المسجّل</th><th>حسب الرقم</th><th></th></tr></thead><tbody>
      ${it.map(x => `<tr><td><a href="#/person/${x.person_id}">${esc(x.job_id || '—')}</a></td><td>${esc(x.full_name)}${x.kind === 'family' ? ' <small class="pill">أسرة</small>' : ''}</td><td dir="ltr">${esc(x.national_id)}</td>
        <td>${esc(x.birth_date || '—')} · ${esc(x.gender || '—')}</td>
        <td>${x.valid ? `<b>${esc(x.nid_birth)} · ${esc(x.nid_gender)}</b>` : `<span class="bad-t">${esc(x.error)}</span>`}</td>
        <td>${x.valid && can('profile.edit') ? `<button class="btn sm" data-act="nidFix" data-kind="${x.kind}" data-id="${x.id}">تطبيق</button>` : ''}</td></tr>`).join('')}</tbody></table></div>`
      : '<div class="empty">لا توجد فروق 👌</div>'}</div>`;
  }
  const d = S.paData; if (!d) return '<div class="spin"></div>';
  const b = d.bands || {}, wps = (S.lists.workplace || []).map(x => x.value);
  const bar = (l, v, mx) => `<div class="bar"><span>${esc(l)}</span><div><i style="width:${Math.max(2, 100 * v / (mx || 1))}%"></i></div><b>${numAr(v)}</b></div>`;
  return `<div class="card"><h2>📈 اكتمال ملفات الأعضاء</h2>${tabs}
    <select class="input" id="paw" style="margin:8px 0">${options(wps, S.paWp || '', false).replace('<option', '<option value="">كل جهات العمل</option><option')}</select>
    <div class="kpis">${[['👥', numAr(d.total), 'عضو'], ['📊', numAr(d.avg || 0) + '%', 'متوسط الاكتمال'], ['✅', numAr(b.full || 0), 'مكتمل 100%'], ['🟢', numAr(b.high || 0), '75–99%'], ['🟡', numAr(b.mid || 0), '50–74%'], ['🔴', numAr(b.low || 0), 'أقل من 50%']]
      .map(([i, v, l]) => `<div class="kpi"><i>${i}</i><div><b>${v}</b><small>${l}</small></div></div>`).join('')}</div></div>
  <div class="mp-grid"><div class="card"><h2>🧩 البيانات الناقصة</h2>${(d.fields || []).map(f => bar(f.label, f.missing, d.total)).join('') || '<div class="empty">لا نقص</div>'}</div>
    <div class="card"><h2>🏢 حسب جهة العمل <small class="muted">(متوسط %)</small></h2>${(d.workplaces || []).map(w => bar(w.workplace + ' (' + numAr(w.count) + ')', w.avg, 100)).join('')}</div></div>
  <div class="card"><h2>📋 الأقل اكتمالاً <small class="muted">(أول ${numAr((d.lowest || []).length)})</small></h2>
    <div class="tbl-wrap"><table class="bt"><thead><tr><th>الرقم الوظيفي</th><th>الاسم</th><th>جهة العمل</th><th>%</th><th>الناقص</th></tr></thead><tbody>
    ${(d.lowest || []).map(x => `<tr><td><a href="#/person/${x.id}">${esc(x.job_id)}</a></td><td>${esc(x.full_name)}</td><td>${esc(x.workplace || '—')}</td><td><b>${numAr(x.pct)}%</b></td><td class="muted" style="font-size:12px">${esc(x.missing || '')}</td></tr>`).join('')}</tbody></table></div></div>`;
}
const LIST_PARENT = { district: 'governorate', edu_grade: 'edu_stage' };
function listsView() {
  const keys = { workplace: 'جهات العمل', job_title: 'الوظائف', grade: 'الدرجات', qualification: 'المؤهلات', movement_kind: 'أنواع الحركات',
    marital_status: 'الحالة الاجتماعية', blood_type: 'فصائل الدم', chronic: 'الأمراض المزمنة', special_need: 'الاحتياجات الخاصة',
    language: 'اللغات', language_level: 'مستويات اللغة', governorate: 'المحافظات', district: 'المراكز (حسب المحافظة)',
    relation: 'صلة القرابة', emergency_relation: 'صلة جهة الطوارئ', edu_stage: 'المراحل الدراسية', edu_grade: 'الصفوف (حسب المرحلة)',
    edu_track: 'الشعب', school_type: 'أنواع المدارس' };
  const k = S.listKey || 'workplace', par = LIST_PARENT[k], pv = S.listPar || (par && (S.lists[par] || [])[0] || {}).value || '';
  return `<div class="card"><h2>🗂️ القوائم</h2>
    <select class="input" id="lk">${Object.entries(keys).map(([a, b]) => `<option value="${a}" ${a === k ? 'selected' : ''}>${b}</option>`).join('')}</select>
    ${par ? `<select class="input" id="lpar" style="margin-top:8px">${options((S.lists[par] || []).map(x => x.value), pv, false)}</select>` : ''}
    <form id="la" class="row" style="margin-top:10px"><input class="input" style="flex:1" name="value" placeholder="قيمة جديدة" required><button class="btn">إضافة</button></form>
    <div class="list" style="margin-top:10px">${(S.lists[k] || []).filter(x => !par || x.parent === pv).map(x => `<div class="li"><div class="nm">${esc(x.value)}</div>
      <button class="btn sm bad" data-act="hideItem" data-v="${esc(x.value)}">إخفاء</button></div>`).join('') || '<div class="empty">القائمة فاضية</div>'}</div></div>`;
}

// ───────── المجلس (الحوكمة) ─────────
const ROLES = ['رئيس المجلس', 'نائب الرئيس', 'الأمين العام', 'أمين الصندوق', 'عضو مجلس إدارة'];
const DEC_CATS = ['صرف', 'دعم نشاط', 'منحة', 'إعفاء', 'تكليف', 'موازنة', 'لائحة', 'إداري', 'أخرى'];
const govTabs = act => `<div class="subtabs mod-nav-dup">${[['#/board', '🏛️ تشكيل المجلس والمقاعد'], ['#/meetings', '🗓️ الجلسات والمحاضر'], ['#/decisions', '⚖️ سجل ومتابعة القرارات'], ['#/elections', '🗳️ الانتخابات والدورات']]
  .map(([h, t]) => `<button data-go="${h}" class="${act === h ? 'on' : ''}">${t}</button>`).join('')}</div>`;
function boardView() {
  const g = S.gov, t = g && g.term;
  if (!t) return govTabs('#/board') + `<div class="card empty">لا توجد دورة جارية${g && g.canManage ? '<br><button class="btn" style="margin-top:10px" data-act="termEdit">+ دورة جديدة</button>' : ''}</div>`;
  const cur = sortBoard(t.seats.filter(s => !s.to_date)), old = sortBoard(t.seats.filter(s => s.to_date));
  const seat = s => `<div class="fam"><div class="av">${s.role === 'رئيس المجلس' ? '⭐' : s.role === 'أمين الصندوق' ? '💰' : s.role === 'الأمين العام' ? '📜' : '👤'}</div>
    <div class="nm"><b>${esc(s.full_name)}</b><span class="muted">${esc(s.role)} · من ${dt(s.from_date)}${s.to_date ? ' إلى ' + dt(s.to_date) : ''}
      · ${esc(s.join_method)}${s.workplace ? ' · ' + esc(s.workplace) : ''}${s.end_reason ? ' · ' + esc(s.end_reason) : ''}</span></div>
    <div class="row" style="gap:6px"><button class="btn sm sec" type="button" data-bmrep="${s.person_id}" title="تقرير العضو">🖨️ تقرير</button>${g.canManage && !s.to_date ? `<button class="btn sm sec" data-act="seatEnd" data-id="${s.id}">إنهاء/تغيير</button>` : ''}</div></div>`;
  return govTabs('#/board') + `<div class="card"><h2>🏛️ ${esc(t.title)}<span class="sp"></span>
      ${g.canManage ? '<button class="btn sm sec" data-act="termEdit">تعديل</button>' : ''}</h2>
    ${kv('المدة', `${t.start_date} ← ${t.end_date || '—'}`)}${kv('قرار الاعتماد', t.approval_ref)}${kv('المقاعد المستهدفة', t.target_seats)}
    ${t.opening_balance != null ? kv('الرصيد الافتتاحي', Number(t.opening_balance).toLocaleString('ar-EG') + ' ج') : ''}
    <div class="row" style="margin-top:8px"><span class="pill ok">${cur.length} عضواً حالياً</span>
      <span class="pill">${t.stats.meetings} اجتماعاً</span><span class="pill">${t.stats.decisions} قراراً</span></div></div>
  <div class="card"><h2>👥 المجلس الحالي<span class="sp"></span>${g.canManage ? '<button class="btn sm" data-act="seatAdd">+ مقعد</button>' : ''}</h2>
    ${cur.map(seat).join('') || '<div class="empty">لا مقاعد</div>'}</div>
  ${old.length ? `<div class="card"><h2>📁 مقاعد منتهية</h2>${old.map(seat).join('')}</div>` : ''}
  ${t.candidates.length ? `<div class="card"><h2>🗳️ نتيجة الانتخابات</h2>${t.candidates.map(c => `<div class="kv">
    <span>${esc(c.full_name)} <small class="muted">(${esc(c.position)})</small></span>
    <span>${c.votes ?? '—'} صوت · <span class="pill ${c.result === 'فائز أصلي' ? 'ok' : c.result === 'احتياطي' ? 'warn' : ''}">${esc(c.result || '')}</span></span></div>`).join('')}</div>` : ''}`;
}
// ───────── إدارة العملية الانتخابية ─────────
const CAND_RESULTS = ['فائز أصلي', 'احتياطي', 'لم يفز', 'منسحب'];
const candSort = cs => [...cs].sort((a, b) => (a.position === 'رئيس' ? 0 : 1) - (b.position === 'رئيس' ? 0 : 1)
  || CAND_RESULTS.indexOf(a.result) - CAND_RESULTS.indexOf(b.result) || (b.votes ?? -1) - (a.votes ?? -1) || jobSortNum(a.job_id) - jobSortNum(b.job_id));
function electionsView() {
  const terms = S.elec || [], st = { 'جارية': 'ok', 'مخططة': 'warn', 'منتهية': '' };
  const termCard = t => {
    const open = t.status !== 'منتهية', cs = candSort(t.candidates || []);
    const won = cs.filter(c => c.result === 'فائز أصلي').length, res = cs.filter(c => c.result === 'احتياطي').length;
    return `<div class="card"><h2>🗳️ ${esc(t.title)} <span class="pill ${st[t.status] || ''}">${esc(t.status)}</span></h2>
      <div class="row" style="gap:6px;margin-bottom:8px"><button class="btn sm sec" data-act="elTerm" data-id="${t.id}">✏️ بيانات الدورة</button>
        ${open ? `<button class="btn sm" data-act="elCand" data-term="${t.id}">+ مرشح</button>` : ''}</div>
      <div class="chips"><span class="pill">📅 الانتخاب: ${dt(t.election_date) || '—'}</span><span class="pill">المدة: ${dt(t.start_date)} ← ${dt(t.end_date) || '—'}</span>
        <span class="pill">المقاعد: ${numAr(t.target_seats || 0)}</span><span class="pill ok">فائز ${numAr(won)}</span><span class="pill warn">احتياطي ${numAr(res)}</span><span class="pill">مرشحون ${numAr(cs.length)}</span></div>
      <div style="margin-top:10px">${cs.map((c, i) => `<div class="fam"><div class="av">${c.position === 'رئيس' ? '⭐' : numAr(i + 1)}</div>
        <div class="nm"><b>${esc(c.full_name)}</b><span class="muted"><span class="dt">${esc(c.job_id || '—')}</span> · ${esc(c.workplace || '—')} · على مقعد ${esc(c.position)}</span>
          <div class="chips" style="margin-top:4px"><span class="pill ${c.result === 'فائز أصلي' ? 'ok' : c.result === 'احتياطي' ? 'warn' : c.result ? 'bad' : ''}">${esc(c.result || 'لم تُعلن')}</span>
            <span class="pill">🗳️ ${c.votes != null ? numAr(c.votes) + ' صوت' : '—'}</span>${c.rank != null ? `<span class="pill">الترتيب ${numAr(c.rank)}</span>` : ''}</div></div>
        ${open ? `<div class="row" style="gap:6px;flex-wrap:nowrap"><button class="btn sm sec" data-act="elCand" data-term="${t.id}" data-id="${c.id}">✏️</button><button class="btn sm sec" data-act="elDel" data-id="${c.id}">🗑️</button></div>` : ''}</div>`).join('')
        || '<div class="empty">لا مرشحين بعد</div>'}</div>
      ${!open ? '<div class="muted" style="margin-top:6px">الدورة منتهية — النتائج للعرض فقط.</div>' : ''}</div>`;
  };
  return govTabs('#/elections') + `<div class="card"><h2>🗳️ إدارة العملية الانتخابية<span class="sp"></span><button class="btn sm" data-act="elNewTerm">+ دورة جديدة</button></h2>
      <div class="muted">الدورات الجارية والقادمة (المخططة): تسجيل المرشحين والأصوات وإعلان النتائج وتعديلها. الدورات المنتهية للعرض فقط. لإضافة أنشطة واجتماعات سابقة يجب أن تقع داخل مدة الدورة.</div></div>
    ${terms.map(termCard).join('') || '<div class="card empty">لا دورات</div>'}`;
}
const GST_ST = { 'جديد': ['warn', '⏳ جديد'], 'مقبول': ['warn', '✅ مقبول — بانتظار السداد'], 'مؤكد': ['ok', '🎫 مؤكد'], 'مرفوض': ['bad', '✖️ مرفوض'], 'ملغى': ['', '➖ ملغى'] };
function guestsAdminView() {
  const r = S.gstAdm || {}, rq = r.requests || [], gs = r.guests || [], t = r.totals || {}, f = S.gstF || 'open';
  const shown = rq.filter(x => f === 'all' || (f === 'open' ? ['جديد', 'مقبول', 'مؤكد'].includes(x.status) : x.status === f));
  return `<div class="alert warn">🔒 دفتر مستقل لحجوزات غير الموظفين — <b>لا يُرحَّل لحسابات الصندوق أو النقابة</b> ولا يظهر في القيود أو الميزان أو الميزانية أو أي تقرير مالي. إيصالاته بترقيم مستقل GR-.</div>
    <div class="kpis"><div class="kpi"><i>🎫</i><div><b>${numAr(rq.filter(x => ['مقبول', 'مؤكد'].includes(x.status)).length)}</b><small>حجز قائم</small></div></div>
      <div class="kpi"><i>💵</i><div><b>${money(t.due)}</b><small>المطلوب (ج)</small></div></div><div class="kpi"><i>✅</i><div><b>${money(t.paid)}</b><small>المحصّل (ج)</small></div></div>
      <div class="kpi"><i>⏳</i><div><b>${money((+t.due || 0) - (+t.paid || 0))}</b><small>المتبقي (ج)</small></div></div></div>
    <div class="card"><h2>🎟️ طلبات وحجوزات الفعاليات</h2>
      <div class="chips" style="margin-bottom:8px">${[['open', 'القائمة'], ['جديد', 'جديد'], ['مقبول', 'بانتظار السداد'], ['مؤكد', 'مؤكد'], ['all', 'الكل']].map(([k, l]) => `<button type="button" class="fchip ${f === k ? 'on' : ''}" data-act="gstF" data-f="${k}">${l}</button>`).join('')}</div>
      ${shown.map(x => { const sp = GST_ST[x.status] || ['', x.status], rem = (+x.amount || 0) - (+x.paid || 0);
        return `<div class="gst-rq"><div class="gst-rq-hd"><b>${esc(x.name)}</b><span class="pill ${sp[0]}">${sp[1]}</span></div>
        <div class="muted"><span class="dt">${esc(x.member_no)}</span> · ${esc(GST_CAT[x.category] || '')}${x.org ? ' · ' + esc(x.org) : ''} · <span class="dt">${esc(x.phone)}</span></div>
        <div class="muted">🎟️ ${esc(x.activity)} · ${dt(x.start_date)} · الأفراد ${numAr(1 + (+x.companions || 0))}${x.unit_price != null ? ` · سعر الفرد ${money(x.unit_price)} ج` : ''}</div>
        ${x.booking_no ? `<div class="gst-pay"><span>الحجز <b class="dt">${esc(x.booking_no)}</b></span><span>المطلوب <b>${money(x.amount)}</b></span><span>المسدد <b>${money(x.paid)}</b></span><span>المتبقي <b class="${rem > 0 ? 'gst-due' : ''}">${money(rem)}</b></span></div>` : ''}
        ${(x.payments || []).length ? `<div class="gst-rc">${x.payments.map(pm => `<span class="pill ${pm.kind === 'رد' ? 'bad' : 'ok'}">${pm.kind === 'رد' ? '↩️' : '🧾'} <span class="dt">${esc(pm.receipt_no)}</span> · ${money(pm.amount)} · ${dt(String(pm.at).slice(0, 10))}</span>`).join('')}</div>` : ''}
        <div class="gst-act">${x.status === 'جديد' ? `<button class="btn sm" data-act="gstDec" data-id="${x.id}" data-st="مقبول" data-amt="${(+x.unit_price || 0) * (1 + (+x.companions || 0))}">قبول وتحويل لحجز</button><button class="btn sm sec" data-act="gstDec" data-id="${x.id}" data-st="مرفوض">رفض</button>` : ''}
          ${['مقبول', 'مؤكد'].includes(x.status) && rem > 0 ? `<button class="btn sm gold" data-act="gstPay" data-id="${x.id}" data-rem="${rem}">🧾 تسجيل سداد</button>` : ''}
          ${['مقبول', 'مؤكد'].includes(x.status) ? `<button class="btn sm sec" data-act="gstCancel" data-id="${x.id}" data-paid="${+x.paid || 0}">إلغاء الحجز</button>` : ''}</div></div>`; }).join('') || '<div class="empty">لا طلبات</div>'}</div>
    <div class="card"><h2>👥 حسابات الفعاليات (${numAr(gs.length)})</h2>
      ${gs.map(x => `<div class="fam"><div class="av">${x.category === 'retiree' ? '🧓' : x.category === 'outsource' ? '🏢' : '🤝'}</div>
        <div class="nm"><b>${esc(x.name)}</b><span class="muted"><span class="dt">${esc(x.member_no)}</span> · ${esc(GST_CAT[x.category] || '')}${x.org ? ' · ' + esc(x.org) : ''} · <span class="dt">${esc(x.phone)}</span></span></div>
        <button class="btn sm sec" data-act="gstTog" data-id="${x.id}">${x.active ? 'إيقاف' : 'تفعيل'}</button></div>`).join('') || '<div class="empty">لا حسابات بعد</div>'}</div>`;
}
function candForm(t, c = {}) {
  return `<h3>${c.id ? 'تعديل مرشح' : 'إضافة مرشح'} — ${esc(t.title)}</h3><form id="cf">
    <div class="grid2"><label class="f"><span>الرقم الوظيفي</span><input class="input" name="jobId" inputmode="numeric" required value="${esc(c.job_id || '')}"></label>
      <label class="f"><span>الترشح على مقعد</span><select class="input" name="position">${options(['عضو', 'رئيس'], c.position || 'عضو', false)}</select></label></div>
    <div class="grid2"><label class="f"><span>تاريخ الترشح</span><input class="input" type="date" name="nomination_date" value="${esc(c.nomination_date || '')}" ${t.election_date ? `max="${esc(t.election_date)}"` : ''}></label>
      <label class="f"><span>النتيجة</span><select class="input" name="result">${options(CAND_RESULTS, c.result || '')}</select></label></div>
    <div class="grid2"><label class="f"><span>عدد الأصوات</span><input class="input" name="votes" inputmode="numeric" value="${esc(c.votes ?? '')}"></label>
      <label class="f"><span>الترتيب</span><input class="input" name="rank" inputmode="numeric" value="${esc(c.rank ?? '')}"></label></div>
    <label class="f"><span>ملاحظات</span><input class="input" name="notes" value="${esc(c.notes || '')}"></label>
    <div id="ferr"></div><div class="acts"><button class="btn" type="submit">حفظ</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`;
}
const EXEC_STATES = ['لم يبدأ', 'قيد التنفيذ', 'منفّذ', 'لا يتطلب تنفيذ'];
const execPill = s => `<span class="pill ${s === 'منفّذ' ? 'ok' : s === 'قيد التنفيذ' ? 'warn' : s === 'لم يبدأ' ? 'bad' : ''}">${esc(s || 'لم يبدأ')}</span>`;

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
const govMinutesSigs = s => [
  ['أمين الصندوق', s.treasurer],
  ['الأمين العام', s.secretary],
  ['رئيس اللجنة النقابية', s.chair],
];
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
  <div class="ed-mnum"><small>${esc(plain(lbl))}</small><b>${money(amt)} ج.م</b></div>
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

function meetingMinutesHTML(m) {
  const q = m.seats ? m.present >= Math.floor(m.seats / 2) + 1 : false;
  const attRows = sortBoard(m.attendance.length ? m.attendance : (m.board || []).map(b => ({ ...b, status: '—' })))
    .map((a, i) => `<tr><td class="c">${numAr(i + 1)}</td><td class="nm"><b>${esc(a.full_name)}</b></td><td>${esc(a.role || 'عضو مجلس إدارة')}</td><td class="c">${esc(a.status)}</td><td>${esc(a.notes || '')}</td></tr>`).join('');
  const decHtml = (m.decisions || []).map(d => `<div class="ed-box">
    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:4px">
      <b style="color:#46256b">قرار رقم (${esc(d.decision_no)}) — [${esc(d.category)}]</b>
      <small style="font-weight:700;color:#475569">${d.amount != null && +d.amount > 0 ? 'السقف المالي: ' + money(d.amount) + ' ج · ' : ''}${esc(d.status)}</small>
    </div>
    <div>${esc(d.text)}</div>
    ${d.votes_for != null ? `<div style="font-size:11.5px;color:#475569;margin-top:4px;border-top:1px dashed #cbd5e1;padding-top:3px">نتيجة التصويت: موافق (${numAr(d.votes_for)}) · معترض (${numAr(d.votes_against ?? 0)}) · ممتنع (${numAr(d.votes_abstain ?? 0)})</div>` : ''}</div>`).join('')
    || '<div class="ed-box">لم تصدر قرارات مسجّلة في هذه الجلسة.</div>';
  return erpDoc({
    kind: 'وثيقة حوكمة رسمية',
    refLbl: 'رقم الجلسة', refNo: `MTG-${m.meeting_no}`, date: m.meeting_date,
    ctrl: [['نوع الجلسة', m.kind]],
    title: 'محضر اجتماع مجلس الإدارة', sub: `${esc(m.title)} — ${esc(m.term_title || '')}`,
    status: m.present ? (q ? 'نصاب قانوني مكتمل' : 'أقل من النصاب') : m.status, statusCls: m.present ? (q ? 'ok' : 'bad') : 'warn',
    sigs: m.signatories, sigCols: govMinutesSigs,
    body: edGrid([
      [3, 'رقم الجلسة', `جلسة رقم (${numAr(m.meeting_no)})`],
      [3, 'تاريخ الانعقاد', dt(m.meeting_date)],
      [3, 'وقت الانعقاد', esc(m.meeting_time || '—')],
      [3, 'النصاب القانوني', m.present ? `${numAr(m.present)} من ${numAr(m.seats)} عضو` : 'غير مسجّل'],
      [12, 'مقر الانعقاد', esc(m.venue || 'مقر اللجنة النقابية')],
    ]) + `<div class="ed-sec">أولاً: إثبات حضور أعضاء مجلس الإدارة</div>
      <table class="ed-tbl"><thead><tr><th style="width:38px" class="c">م</th><th>اسم عضو المجلس</th><th>الصفة بالمجلس</th><th class="c" style="width:95px">حالة الحضور</th><th>ملاحظات</th></tr></thead><tbody>${attRows}</tbody></table>
      ${(m.agenda || []).length ? `<div class="ed-sec">ثانياً: جدول الأعمال المعروض</div><div class="ed-box gold"><ol style="margin:0;padding-inline-start:20px">${m.agenda.map(a => `<li>${esc(a)}</li>`).join('')}</ol></div>` : ''}
      <div class="ed-sec">${(m.agenda || []).length ? 'ثالثاً' : 'ثانياً'}: القرارات الصادرة عن المجلس (${numAr((m.decisions || []).length)})</div>${decHtml}
      ${m.notes ? `<div class="ed-sec">ملاحظات ختامية</div><div class="ed-box">${esc(m.notes)}</div>` : ''}
      <div style="font-size:12px;color:#334155;margin-top:8px">أُقفل المحضر عقب تلاوته والتصديق عليه من السادة الحاضرين في تاريخه وساعته.</div>`
  });
}
function attendanceSheetHTML(m, blank = false) {
  const list = sortBoard(!blank && m.attendance && m.attendance.length ? m.attendance : (m.board || []));
  const rows = list.map((a, i) => `<tr><td class="c">${numAr(i + 1)}</td><td class="nm"><b>${esc(a.full_name)}</b></td><td class="c">${esc(a.job_id || '—')}</td><td>${esc(a.role || 'عضو مجلس إدارة')}</td>
    <td class="c">${blank ? '' : esc(a.status || '')}</td><td style="width:28%"></td></tr>`).join('');
  return erpDoc({
    compact: true,
    kind: blank ? 'نموذج توقيع حي' : 'كشف حضور رسمي',
    refLbl: 'رقم الجلسة', refNo: `ATT-${m.meeting_no}`, date: m.meeting_date,
    title: 'كشف حضور وتوقيع أعضاء مجلس الإدارة', sub: esc(m.title),
    status: blank ? 'نموذج للتوقيع الحي' : `${numAr(m.present || 0)} حاضر من ${numAr(m.seats || list.length)}`, statusCls: blank ? 'warn' : 'ok',
    sigs: m.signatories, sigCols: govMinutesSigs,
    body: edGrid([
      [3, 'رقم الجلسة', numAr(m.meeting_no)], [3, 'التاريخ', dt(m.meeting_date)],
      [3, 'الوقت', esc(m.meeting_time || '—')], [3, 'المقر', esc(m.venue || 'مقر اللجنة')],
    ]) + `<div class="ed-sec">بيان السادة أعضاء مجلس الإدارة والتوقيع بالحضور</div>
      <table class="ed-tbl"><thead><tr><th style="width:34px" class="c">م</th><th>الاسم الرباعي</th><th class="c">الرقم الوظيفي</th><th>الصفة بالمجلس</th><th class="c" style="width:76px">الحالة</th><th>التوقيع الحي بالحضور</th></tr></thead><tbody>${rows}</tbody></table>`
  });
}
function allowanceSheetHTML(m, rateOverride) {
  const alw = m.allowance || {}, rate = +(rateOverride || alw.rate || 75);
  const att = sortBoard((m.attendance || []).filter(a => a.status === 'حاضر'));
  const tot = alw.paid && !rateOverride ? +alw.total : att.length * rate;
  const share = att.length ? +(tot / att.length).toFixed(2) : rate;
  const rows = att.map((a, i) => {
    const amt = i === att.length - 1 ? +(tot - share * (att.length - 1)).toFixed(2) : share;
    return `<tr><td class="c">${numAr(i + 1)}</td><td class="nm"><b>${esc(a.full_name)}</b></td><td class="c">${esc(a.job_id || '—')}</td><td>${esc(a.role || 'عضو مجلس إدارة')}</td>
      <td class="n"><b>${money(amt)}</b></td><td style="width:26%"></td></tr>`;
  }).join('') || '<tr><td colspan="6" class="c">لم يُسجَّل حاضرون لهذه الجلسة بعد</td></tr>';
  return erpDoc({
    compact: true,
    kind: 'كشف صرف مالي',
    refLbl: 'مرجع الكشف', refNo: `ALW-${m.meeting_no}`, date: m.meeting_date,
    ctrl: [['الحساب المحاسبي', '5401 بدلات جلسات']],
    title: 'كشف صرف بدل حضور جلسة مجلس الإدارة', sub: `${esc(m.title)} — المنعقدة بتاريخ ${dt(m.meeting_date)}`,
    status: alw.paid ? `صُرف ضمن شيك ${alw.cheque_no || ''}` : 'معد للصرف والتسوية', statusCls: alw.paid ? 'ok' : 'warn',
    sigs: m.signatories, sigCols: govMinutesSigs,
    body: edMoney(tot, 'إجمالي بدلات الجلسة') + edGrid([
      [4, 'رقم وتاريخ الجلسة', `جلسة (${numAr(m.meeting_no)}) — ${dt(m.meeting_date)}`],
      [4, 'عدد الحاضرين المستحقين', `${numAr(att.length)} عضو مجلس`],
      [4, 'فئة البدل للعضو الحاضر', `${money(rate)} جنيه مصري`],
    ]) + `<div class="ed-sec">بيان السادة المستحقين وتوقيع الاستلام</div>
      <table class="ed-tbl"><thead><tr><th style="width:32px" class="c">م</th><th>اسم العضو المستحق</th><th class="c" style="width:82px">الرقم الوظيفي</th><th>الصفة بالمجلس</th><th class="n" style="width:82px">المبلغ (ج.م)</th><th>التوقيع بالاستلام</th></tr></thead>
      <tbody>${rows}</tbody>
      <tfoot><tr><th colspan="4">الإجمالي العام للكشف</th><th class="n">${money(tot)}</th><th>${esc(tafqeet(tot))}</th></tr></tfoot></table>
      <div class="ed-box ${alw.paid ? '' : 'gold'}">${alw.paid
        ? `<b>✓ إثبات الصرف المالي:</b> تم صرف وتسوية هذا الكشف ضمن تسوية الشيك رقم (${esc(alw.cheque_no || 'بدون رقم')}) بتاريخ ${dt(alw.settle_date)}، وأُدرج في سجل مزايا السادة الأعضاء.`
        : 'يُعتمد هذا الكشف ويُرفق بأصل التوقيعات ضمن مستندات تسوية العهدة بالخزينة لقيده على حـ/ 5401 (بدلات جلسات المجلس).'}</div>`
  });
}
function decisionExtractHTML(d) {
  const hasCeil = d.amount != null && +d.amount > 0;
  return erpDoc({
    kind: 'مستخرج قرار رسمي',
    refLbl: 'رقم القرار', refNo: d.decision_no, date: d.meeting_date,
    ctrl: [['رقم الجلسة', `جلسة (${numAr(d.meeting_no)})`], ['التصنيف', d.category]],
    title: 'مستخرج رسمي من قرار مجلس الإدارة', sub: esc(d.term_title || 'الدورة النقابية الجارية'),
    status: `${d.status} · ${d.exec_status || 'لم يبدأ'}`, statusCls: d.status === 'معتمد' ? 'ok' : 'bad',
    sigs: d.signatories,
    body: (hasCeil ? edMoney(d.amount, 'السقف المالي المعتمد للقرار') : '') + edGrid([
      [3, 'رقم القرار', `(${esc(d.decision_no)})`],
      [3, 'تاريخ صدور القرار', dt(d.meeting_date)],
      [3, 'الجلسة الصادر عنها', `${esc(d.meeting_title || 'جلسة ' + d.meeting_no)} (${esc(d.meeting_kind || 'عادي')})`],
      [3, 'نتيجة التصويت', d.votes_for != null ? `موافق ${numAr(d.votes_for)} / معترض ${numAr(d.votes_against ?? 0)} / ممتنع ${numAr(d.votes_abstain ?? 0)}` : 'معتمد بالإجماع'],
    ]) + `<div class="ed-sec">منطوق القرار المعتمد</div>
      <div class="ed-box gold" style="font-size:14.5px;padding:14px 16px">
        <div style="font-weight:800;color:#46256b;margin-bottom:6px">بعد الاطلاع على لائحة النظام الأساسي واللائحة المالية، قرّر مجلس إدارة اللجنة النقابية في جلسته رقم (${numAr(d.meeting_no)}) المنعقدة بتاريخ ${dt(d.meeting_date)} ما يلي:</div>
        <div style="font-weight:700;color:#0f172a">${esc(d.text)}</div>
      </div>
      <div class="ed-sec">بيانات التنفيذ والمتابعة المالية</div>` + edGrid([
      [4, 'حالة التنفيذ الحالية', esc(d.exec_status || 'لم يبدأ')],
      [4, 'المسئول عن التنفيذ', esc(d.assignee_display || 'الإدارة المختصة')],
      [4, 'الموعد المستهدف / تاريخ التنفيذ', d.executed_at ? 'نُفّذ في ' + dt(d.executed_at) : d.due_date ? 'مستهدف ' + dt(d.due_date) : '—'],
      [6, 'صافي المنصرف الفعلي المرتبط بالقرار', +d.spent > 0 ? `${money(d.spent)} ج.م (${numAr((d.cheques || []).length)} شيك)` : 'لا يوجد منصرف مسجّل بعد'],
      [6, 'ملاحظات المتابعة', esc(d.follow_up || '—')],
    ]) + `<div style="font-size:12px;color:#334155;margin-top:8px">أُعطي هذا المستخرج الرسمي طبق الأصل من سجل قرارات مجلس الإدارة للعمل بموجبه وإرفاقه بالمستندات المالية والإدارية.</div>`
  });
}

function decisionCardHTML(d, showMeet = true) {
  const hasCeil = d.amount != null && +d.amount > 0, spent = +(d.spent || 0);
  const over = hasCeil && spent > +d.amount + 0.005;
  const overdue = d.due_date && d.due_date < todayEg() && ['لم يبدأ', 'قيد التنفيذ'].includes(d.exec_status);
  const pct = hasCeil ? Math.min(100, Math.round((spent / +d.amount) * 100)) : 0;
  const cls = over || overdue ? 'over' : d.exec_status === 'منفّذ' ? 'done' : d.exec_status === 'قيد التنفيذ' ? 'prog' : '';
  return `<div class="dec-card ${cls}" data-decopen="${d.id}">
    <div class="row" style="align-items:center;gap:6px;margin-bottom:4px">
      <span class="dec-no">قرار ${esc(d.decision_no)}</span>
      <span class="pill">${esc(d.category)}</span>
      ${execPill(d.exec_status)}
      ${overdue ? '<span class="pill bad">⏰ متأخر</span>' : ''}
      ${over ? `<span class="pill bad">⚠️ تجاوز السقف بـ ${money(spent - +d.amount)}</span>` : ''}
      <span class="sp"></span>
      <button class="btn sm sec" type="button" data-decprt="${d.id}" title="طباعة مستخرج القرار">🖨️ مستخرج</button>
    </div>
    <div style="font-weight:700;margin:4px 0">${esc(d.text)}</div>
    <div class="muted" style="font-size:12px;display:flex;flex-wrap:wrap;gap:10px">
      ${showMeet && d.meeting_title ? `<span>🗓️ ${esc(d.meeting_title)} (${dt(d.meeting_date)})</span>` : ''}
      ${d.assignee || d.assignee_display ? `<span>👤 المسئول: <b>${esc(d.assignee || d.assignee_display)}</b></span>` : ''}
      ${d.due_date ? `<span>🎯 الموعد: ${dt(d.due_date)}</span>` : ''}
      ${d.cheques_count ? `<span>🧾 ${numAr(d.cheques_count)} شيك مرتبط</span>` : ''}
      ${d.votes_for != null ? `<span>🗳️ موافق ${numAr(d.votes_for)} / معترض ${numAr(d.votes_against ?? 0)}</span>` : ''}
    </div>
    ${hasCeil || spent > 0 ? `<div class="pbar-wrap">
      <div class="row" style="justify-content:space-between;font-size:12px">
        <span>💰 المنصرف الفعلي: ${spent > 0 || d.cheques_count ? `<b>${money(spent)} ج</b>` : '<b class="warn-t">لا شيكات مربوطة بالقرار</b>'}</span>
        <span>${hasCeil ? `السقف المعتمد: <b>${money(d.amount)} ج</b> (${numAr(pct)}%)` : 'بلا سقف رقمي محدد'}</span>
      </div>
      ${hasCeil && (spent > 0 || d.cheques_count) ? `<div class="pbar ${over ? 'over' : ''}"><i style="width:${pct}%"></i></div>` : ''}
    </div>` : ''}
  </div>`;
}

function decisionModalHTML(d, canManage) {
  const hasCeil = d.amount != null && +d.amount > 0, spent = +(d.spent || 0), over = hasCeil && spent > +d.amount + 0.005;
  const pct = hasCeil ? Math.min(100, Math.round((spent / +d.amount) * 100)) : 0;
  return `<div class="gov-hero" style="margin:-4px 0 12px">
      <div class="gh-meta"><span class="gh-chip gh-gold">قرار رقم ${esc(d.decision_no)}</span>
        <span class="gh-chip">🗓️ ${esc(d.meeting_title)} · ${dt(d.meeting_date)}</span>
        <span class="gh-chip">${esc(d.category)}</span></div>
      <div style="font-size:15px;font-weight:700;line-height:1.7">${esc(d.text)}</div>
      <div class="gh-acts">
        <button class="btn sm gold" type="button" data-act="decModalPrint">🖨️ طباعة مستخرج رسمي للقرار</button>
        <a class="btn sm" href="#/meeting/${d.meeting_id}" style="text-decoration:none">🗓️ فتح الجلسة</a>
      </div></div>
    ${hasCeil || spent > 0 || (d.cheques || []).length ? `<div class="form-sec">
      <div class="form-sec-hd"><span>💰 الموقف المالي والشيكات المرتبطة بالقرار</span>
        ${over ? `<span class="pill bad">تجاوز السقف بـ ${money(spent - +d.amount)} ج</span>` : hasCeil ? `<span class="pill ok">متبقي من السقف ${money(+d.amount - spent)} ج</span>` : ''}</div>
      <div class="alw-stats">
        <div class="alw-stat"><small>السقف المعتمد</small><b>${hasCeil ? money(d.amount) + ' ج' : 'غير محدد'}</b></div>
        <div class="alw-stat"><small>صافي المنصرف الفعلي</small><b style="color:${over ? 'var(--bad)' : 'var(--ok)'}">${money(spent)} ج</b></div>
        <div class="alw-stat"><small>الشيكات المرتبطة</small><b>${numAr((d.cheques || []).length)}</b></div></div>
      ${hasCeil && (spent > 0 || d.cheques_count) ? `<div class="pbar ${over ? 'over' : ''}"><i style="width:${pct}%"></i></div>` : ''}
      ${(d.cheques || []).map(c => `<div class="kv" style="align-items:center">
        <span><a href="#/cheque/${c.id}"><b>شيك ${esc(c.cheque_no || 'بدون رقم')}</b></a> — ${esc(c.payee_name)} <small class="muted">(${dt(c.issue_date)})</small></span>
        <span><b>${money(c.amount)}</b> ${stPill(c.status)}</span></div>`).join('')}
      ${(d.activities || []).map(a => `<div class="kv"><span>🚌 نشاط: <a href="#/actadmin/${a.id}"><b>${esc(a.title)}</b></a> (${dt(a.start_date)})</span><span class="pill">${esc(a.status)}</span></div>`).join('')}
    </div>` : ''}
    ${canManage ? `<form id="dcf" class="form-sec">
      <div class="form-sec-hd"><span>⚙️ متابعة التنفيذ وتحديث بيانات القرار</span></div>
      <input type="hidden" name="exec_status" value="${esc(d.exec_status || 'لم يبدأ')}">
      <div class="muted" style="font-size:12px">حالة التنفيذ (اضغط للاختيار):</div>
      <div class="step-seg">${[['لم يبدأ', '📌 لم يبدأ'], ['قيد التنفيذ', '⚙️ قيد التنفيذ'], ['منفّذ', '✅ منفّذ'], ['لا يتطلب تنفيذ', '➖ لا يتطلب']].map(([v, l]) =>
        `<button type="button" data-step="${v}" class="${(d.exec_status || 'لم يبدأ') === v ? 'on' : ''}">${l}</button>`).join('')}</div>
      <div class="grid2">
        <label class="f"><span>الفئة</span><select class="input" name="category">${options(DEC_CATS, d.category, false)}</select></label>
        <label class="f"><span>سقف المبلغ المعتمد (ج)</span><input class="input" name="amount" inputmode="decimal" value="${esc(d.amount ?? '')}" placeholder="اختياري"></label></div>
      <div class="grid2">
        <label class="f"><span>المسئول عن التنفيذ (اسم أو صفة)</span><input class="input" name="assignee_name" value="${esc(d.assignee_name || d.assignee_display || '')}" placeholder="مثلاً: أمين الصندوق / لجنة الرحلات"></label>
        <label class="f"><span>أو الرقم الوظيفي للمسئول</span><input class="input" name="assignee_job" inputmode="numeric" value="${esc(d.assignee_job || '')}" placeholder="اختياري لربطه بملفه"></label></div>
      <div class="grid2">
        <label class="f"><span>الموعد المستهدف للتنفيذ</span><input class="input" type="date" name="due_date" value="${esc(d.due_date || '')}"></label>
        <label class="f"><span>تاريخ تمام التنفيذ</span><input class="input" type="date" name="executed_at" value="${esc(d.executed_at || '')}"></label></div>
      <div class="grid2">
        <label class="f"><span>ملاحظات المتابعة وما تم إنجازه</span><input class="input" name="follow_up" value="${esc(d.follow_up || '')}" placeholder="خطوات التنفيذ، رقم المحضر، أو سبب التأجيل"></label>
        <label class="f"><span>حالة اعتماد القرار</span><select class="input" name="status">${options(['معتمد', 'مرفوض', 'مؤجل', 'ملغى'], d.status || 'معتمد', false)}</select></label></div>
      <div id="ferr"></div>
      <div class="acts"><button class="btn" type="submit">💾 حفظ متابعة القرار</button><button class="btn sec" type="button" data-close>إغلاق</button></div>
    </form>` : `<div class="acts"><button class="btn sec" type="button" data-close>إغلاق</button></div>`}
    ${docsBox('decision', d.id, '📎 مستندات ومرفقات القرار (خطابات، عروض أسعار، محاضر)').replace('class="card docbox"', 'class="docbox inl"')}`;
}

function meetingsView() {
  const all = S.meetings || [], g = S.gov || {}, mf = S.meetF || 'all', rate = S.govRate || g.allowanceRate || 75;
  const withAtt = all.filter(m => m.present > 0), noAtt = all.filter(m => !m.present), unpaid = withAtt.filter(m => !m.allowance_paid);
  const items = mf === 'att' ? withAtt : mf === 'noatt' ? noAtt : mf === 'unpaid' ? unpaid : all;
  const kpi = (i, v, l, cls = '') => `<div class="kpi ${cls}"><i>${i}</i><div><b>${v}</b><small>${l}</small></div></div>`;
  return govTabs('#/meetings') + `<div class="kpis">
      ${kpi('🗓️', numAr(all.length), 'إجمالي الجلسات المسجّلة')}
      ${kpi('✅', numAr(withAtt.length), 'مسجّل حضورها ونصابها', 'ok')}
      ${kpi('📝', numAr(noAtt.length), 'بانتظار تفريغ الحضور', noAtt.length ? 'warn' : 'ok')}
      ${kpi('💼', money(rate) + ' ج', 'فئة بدل الجلسة للعضو')}</div>
    <div class="card"><div class="row" style="align-items:center;gap:8px">
        <b style="font-size:16px">📅 سجل جلسات مجلس الإدارة</b><span class="sp"></span>
        ${g.canManage ? `<button class="btn sm sec" data-act="alwRateSet">⚙️ فئة البدل (${numAr(rate)} ج)</button><button class="btn sm" data-act="meetNew">+ تسجيل جلسة جديدة</button>` : ''}</div>
      <div class="fchips">
        ${[['all', `الكل (${numAr(all.length)})`], ['att', `✓ مسجّل الحضور (${numAr(withAtt.length)})`], ['noatt', `📝 حضور ناقص (${numAr(noAtt.length)})`], ['unpaid', `💰 بدل لم يُصرف (${numAr(unpaid.length)})`]]
          .map(([k, l]) => `<button type="button" class="fchip ${mf === k ? 'on' : ''}" data-mfchip="${k}">${l}</button>`).join('')}
      </div>
      <div class="list">${items.map(m => {
        const q = m.seats ? m.present >= Math.floor(m.seats / 2) + 1 : false;
        return `<div class="li" data-meet="${m.id}" style="align-items:center"><div class="nm">
            <b><span class="dec-no" style="margin-inline-end:6px">#${numAr(m.meeting_no)}</span>${esc(m.title)}</b>
            <span class="muted">${dt(m.meeting_date)} · ${esc(m.kind)}${m.venue ? ' · ' + esc(m.venue) : ''} · ${numAr(m.decisions_count)} قرار</span></div>
          <div class="row" style="gap:4px;justify-content:flex-end">
            ${m.allowance_paid ? `<span class="pill ok" title="صُرف بدل الجلسة">💼 ${money(m.allowance_amount)}</span>` : m.present ? `<span class="pill warn">💼 ${money(m.allowance_amount)} لم يُصرف</span>` : ''}
            <span class="pill ${m.present ? (q ? 'ok' : 'bad') : ''}">${m.present ? `${numAr(m.present)}/${numAr(m.seats)} ${q ? 'نصاب' : 'بلا نصاب'}` : 'حضور غير مسجّل'}</span>
          </div></div>`;
      }).join('') || '<div class="empty">لا اجتماعات مطابقة للفلتر</div>'}</div></div>`;
}

function attSegRows(board, attMap) {
  return board.map(b => {
    const cur = attMap[b.person_id] || 'حاضر';
    return `<div class="att-row" data-attrow="${b.person_id}">
      <div><b>${esc(b.full_name)}</b> <small class="muted">· ${esc(b.role || 'عضو مجلس')}</small></div>
      <input type="hidden" data-att="${b.person_id}" value="${esc(cur)}">
      <div class="att-seg">${[['حاضر', '✓ حاضر'], ['غائب بعذر', '⏳ بعذر'], ['غائب', '✕ غائب']].map(([v, l]) =>
        `<button type="button" data-v="${v}" class="${cur === v ? 'on' : ''}">${l}</button>`).join('')}</div></div>`;
  }).join('');
}

function meetingView() {
  const m = S.meeting, g = S.gov || {}; if (!m) return '';
  const q = m.seats ? m.present >= Math.floor(m.seats / 2) + 1 : false;
  const pct = m.seats ? Math.min(100, Math.round((m.present / m.seats) * 100)) : 0;
  const alw = m.allowance || { rate: 75, present: m.present || 0, total: 0, paid: false };
  const presentList = sortBoard((m.attendance || []).filter(a => a.status === 'حاضر'));
  const attMap = {}; (m.attendance || []).forEach(a => (attMap[a.person_id] = a.status));
  const showQuickAtt = g.canManage && (!m.attendance.length || S.quickAttOpen);
  return `<a href="#/meetings" class="btn sm sec" style="display:inline-block;margin-bottom:10px;text-decoration:none">→ سجل الاجتماعات</a>
  <div class="gov-hero">
    <div class="gh-meta">
      <span class="gh-chip gh-gold">جلسة رقم ${numAr(m.meeting_no)} · ${esc(m.kind)}</span>
      <span class="gh-chip">📅 ${dt(m.meeting_date)}${m.meeting_time ? ' · ' + esc(m.meeting_time) : ''}</span>
      <span class="gh-chip">📍 ${esc(m.venue || 'مقر اللجنة النقابية')}</span>
      <span class="gh-chip">${esc(m.status)}</span>
    </div>
    <h2>${esc(m.title)}</h2>
    <div style="font-size:13px;opacity:.95">النصاب القانوني: <b>${m.present ? `${numAr(m.present)} حاضرون من ${numAr(m.seats)} (${q ? 'نصاب مكتمل ✓' : 'أقل من النصاب'})` : 'الحضور غير مسجّل بعد'}</b></div>
    <div class="qbar ${!m.present ? 'empty' : q ? '' : 'bad'}"><i style="width:${pct}%"></i></div>
    <div class="gh-acts">
      <button class="btn sm gold" data-act="prtMinutes">🖨️ محضر الاجتماع</button>
      <button class="btn sm" data-act="prtAttend">🖨️ كشف الحضور والتوقيع</button>
      ${!m.attendance.length ? '<button class="btn sm" data-act="prtAttendBlank">🖨️ كشف توقيع فارغ</button>' : ''}
      <button class="btn sm" data-act="prtAllow">🖨️ كشف صرف البدلات</button>
      ${g.canManage ? '<button class="btn sm" data-act="meetEdit">✏️ تعديل شامل</button>' : ''}
    </div>
  </div>

  <div class="alw-card">
    <div class="row" style="align-items:center;gap:8px">
      <b style="font-size:16px;color:var(--brand)">💼 بدل حضور الجلسة</b><span class="sp"></span>
      ${alw.paid ? `<span class="pill ok">✓ صُرف البدل${alw.cheque_no ? ' — شيك ' + esc(alw.cheque_no) : ''} (${dt(alw.settle_date)})</span>`
                 : m.present ? '<span class="pill warn">⏳ محسوب وجاهز للصرف في التسوية</span>' : '<span class="pill">سجّل الحضور لحساب البدل</span>'}
    </div>
    <div class="alw-stats">
      <div class="alw-stat"><small>فئة البدل للعضو الحاضر</small><b>${money(alw.rate)} ج</b></div>
      <div class="alw-stat"><small>الحاضرون المستحقون</small><b>${numAr(m.present || 0)} عضو</b></div>
      <div class="alw-stat"><small>إجمالي بدل الجلسة</small><b>${money(alw.total)} ج</b></div>
    </div>
    ${presentList.length ? `<div class="mchips">${presentList.map(a => `<span class="mchip"><b>${esc(a.full_name)}</b><small class="muted">${esc(a.role)}</small><i>+${money(alw.rate)}</i></span>`).join('')}</div>` : ''}
    <div class="row" style="margin-top:10px;gap:8px">
      <button class="btn sm sec" data-act="prtAllow">🖨️ طباعة كشف البدلات للتوقيع</button>
      ${alw.paid && alw.cheque_id ? `<a class="btn sm sec" href="#/cheque/${alw.cheque_id}" style="text-decoration:none">🧾 فتح شيك التسوية</a>`
        : !alw.paid && m.present && can('treasury.settlement') ? '<a class="btn sm gold" href="#/settlements" style="text-decoration:none">💰 إدراج البدل في تسوية عهدة</a>' : ''}
    </div>
  </div>

  ${(m.agenda || []).length ? `<div class="card"><h2>📋 جدول الأعمال</h2><ol style="margin:6px 0;padding-inline-start:20px">${m.agenda.map(a => `<li style="margin-bottom:4px">${esc(a)}</li>`).join('')}</ol></div>` : ''}

  <div class="card">
    <div class="row" style="align-items:center;margin-bottom:8px">
      <h2 style="margin:0">⚖️ القرارات الصادرة (${numAr(m.decisions.length)})</h2><span class="sp"></span>
      <small class="muted">اضغط على أي قرار لمتابعة تنفيذه ومرفقاته وشيكاته</small></div>
    ${m.decisions.map(d => decisionCardHTML(d, false)).join('') || '<div class="empty">لا قرارات مسجّلة لهذه الجلسة</div>'}
  </div>

  <div class="card">
    <div class="row" style="align-items:center;margin-bottom:8px">
      <h2 style="margin:0">👥 سجل الحضور (${numAr(m.attendance.length)})</h2><span class="sp"></span>
      ${g.canManage && m.attendance.length ? `<button class="btn sm sec" data-act="toggleQuickAtt">${S.quickAttOpen ? 'إلغاء' : '✏️ تعديل سريع للحضور'}</button>` : ''}
    </div>
    ${showQuickAtt ? `<div class="form-sec" id="qattBox" data-seats="${(m.board || []).length}">
        <div class="form-sec-hd"><span id="qattStat">حدد حالة كل عضو مجلس بنقرة واحدة:</span>
          <button class="btn sm sec" type="button" data-act="attAllPresent">✓ تحديد الكل حاضر</button></div>
        ${attSegRows(sortBoard(m.board || []), attMap)}
        <div class="acts" style="margin-top:8px"><button class="btn" type="button" data-act="saveQuickAtt">💾 حفظ كشف الحضور وحساب البدل</button></div>
      </div>`
      : sortBoard(m.attendance || []).map(a => `<div class="kv"><span><b>${esc(a.full_name)}</b> <small class="muted">· ${esc(a.role || '')}</small></span>
          <span class="pill ${a.status === 'حاضر' ? 'ok' : a.status === 'غائب' ? 'bad' : 'warn'}">${esc(a.status)}</span></div>`).join('') || '<div class="empty">الحضور غير مسجّل</div>'}
  </div>
  ${docsBox('meeting', m.id, '📎 محضر الاجتماع الموقّع ومستنداته')}`;
}

function decisionsView() {
  const items = S.decisions || [], f = S.decF || {}, sm = S.decSummary || {};
  const kpi = (i, v, l, cls = '') => `<div class="kpi ${cls}"><i>${i}</i><div><b>${v}</b><small>${l}</small></div></div>`;
  const chipKey = f.alert ? 'al:' + f.alert : f.exec_status ? 'ex:' + f.exec_status : 'all';
  return govTabs('#/decisions') + `<div class="kpis">
      ${kpi('⚖️', numAr(sm.total || items.length), 'إجمالي القرارات المعتمدة')}
      ${kpi('✅', numAr(sm.executed || 0), 'قرارات منفّذة', 'ok')}
      ${kpi('⏳', numAr((sm.in_progress || 0) + (sm.not_started || 0)), 'قيد التنفيذ أو لم تبدأ', (sm.in_progress || sm.not_started) ? 'warn' : 'ok')}
      ${kpi('💰', money(sm.total_spent || 0), `منصرف فعلي (من سقوف ${money(sm.total_ceiling || 0)})`, (sm.exceeded || 0) > 0 ? 'bad' : 'ok')}</div>
    ${(sm.overdue || 0) > 0 || (sm.exceeded || 0) > 0 ? `<div class="alert bad" style="margin-bottom:12px">
      تنبيه رقابي: ${sm.overdue ? `<b>${numAr(sm.overdue)}</b> قرار متأخر عن موعد تنفيذه` : ''}${sm.overdue && sm.exceeded ? ' · ' : ''}${sm.exceeded ? `<b>${numAr(sm.exceeded)}</b> قرار تجاوز المنصرف عليه سقفه المعتمد` : ''} — اضغط الفلتر بالأسفل للمراجعة.</div>` : ''}
    <div class="card">
      <form id="df" class="row" style="gap:8px">
        <input class="input" style="flex:2;min-width:150px" name="q" value="${esc(f.q || '')}" placeholder="🔎 ابحث في نص القرار، رقمه (مثل 31/3)، أو اسم المسئول…">
        <select class="input" style="flex:1;min-width:120px" name="category"><option value="">كل الفئات</option>${options(DEC_CATS, f.category, false)}</select>
        <button class="btn">بحث</button>
        <button class="btn sec" type="button" data-act="decExecRep">🖨️ تقرير متابعة القرارات</button></form>
      <div class="fchips">
        ${[['all', `الكل (${numAr(sm.total || items.length)})`],
           ['ex:قيد التنفيذ', `⚙️ قيد التنفيذ (${numAr(sm.in_progress || 0)})`],
           ['ex:لم يبدأ', `📌 لم يبدأ (${numAr(sm.not_started || 0)})`],
           ['ex:منفّذ', `✅ منفّذ (${numAr(sm.executed || 0)})`],
           ['al:exceeded', `⚠️ تجاوز السقف (${numAr(sm.exceeded || 0)})`],
           ['al:overdue', `⏰ متأخر (${numAr(sm.overdue || 0)})`],
           ['ex:لا يتطلب تنفيذ', `➖ إجرائي (${numAr(sm.no_exec || 0)})`]]
          .map(([k, l]) => `<button type="button" class="fchip ${chipKey === k ? 'on' : ''}" data-dfchip="${k}">${l}</button>`).join('')}
      </div></div>
    <div>${items.map(d => decisionCardHTML(d, true)).join('') || '<div class="card empty">لا قرارات مطابقة للبحث</div>'}</div>`;
}
function termForm(t = {}) {
  return `<h3>${t.id ? 'تعديل الدورة' : 'دورة جديدة'}</h3><form id="tf">
    <label class="f"><span>اسم الدورة</span><input class="input" name="title" value="${esc(t.title)}" required></label>
    <div class="grid2"><label class="f"><span>رقم الدورة</span><input class="input" name="term_no" inputmode="numeric" value="${esc(t.term_no)}"></label>
      <label class="f"><span>تاريخ الانتخاب</span><input class="input" type="date" name="election_date" value="${esc(t.election_date)}"></label></div>
    <div class="grid2"><label class="f"><span>البداية</span><input class="input" type="date" name="start_date" value="${esc(t.start_date)}" required></label>
      <label class="f"><span>النهاية</span><input class="input" type="date" name="end_date" value="${esc(t.end_date)}"></label></div>
    <div class="grid2"><label class="f"><span>قرار الاعتماد</span><input class="input" name="approval_ref" value="${esc(t.approval_ref)}"></label>
      <label class="f"><span>تاريخ الاعتماد</span><input class="input" type="date" name="approval_date" value="${esc(t.approval_date)}"></label></div>
    <div class="grid2"><label class="f"><span>المقاعد المستهدفة</span><input class="input" name="target_seats" inputmode="numeric" value="${esc(t.target_seats)}"></label>
      <label class="f"><span>الرصيد الافتتاحي</span><input class="input" name="opening_balance" inputmode="decimal" value="${esc(t.opening_balance)}"></label></div>
    <label class="f"><span>الحالة</span><select class="input" name="status">${options(['مخططة', 'جارية', 'منتهية'], t.status || 'جارية', false)}</select></label>
    <div id="ferr"></div><div class="acts"><button class="btn" type="submit">حفظ</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`;
}
function seatAddForm() {
  return `<h3>إضافة مقعد</h3><form id="saf">
    <label class="f"><span>الرقم الوظيفي للعضو</span><input class="input" name="jobId" inputmode="numeric" required></label>
    <label class="f"><span>المنصب</span><select class="input" name="role">${options(ROLES, 'عضو مجلس إدارة', false)}</select></label>
    <div class="grid2"><label class="f"><span>من تاريخ</span><input class="input" type="date" name="fromDate" required></label>
      <label class="f"><span>طريقة الشغل</span><select class="input" name="joinMethod">${options(['انتخاب', 'تصعيد', 'تعيين', 'توزيع مناصب'], 'انتخاب', false)}</select></label></div>
    <label class="f"><span>رقم القرار</span><input class="input" name="decisionRef"></label>
    <div id="ferr"></div><div class="acts"><button class="btn" type="submit">إضافة</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`;
}
function seatEndForm(s) {
  return `<h3>${esc(s.full_name)} — ${esc(s.role)}</h3><form id="sef">
    <div class="grid2"><label class="f"><span>تاريخ الانتهاء</span><input class="input" type="date" name="toDate" required></label>
      <label class="f"><span>رقم القرار</span><input class="input" name="decisionRef"></label></div>
    <label class="f"><span>السبب</span><select class="input" name="reason" required>${options(['إعادة توزيع المناصب', 'استقالة من المجلس', 'معاش', 'وفاة', 'إسقاط عضوية', 'انتهاء الدورة', 'أخرى'])}</select></label>
    <label class="f"><span>يكمل بمنصب جديد؟ (اختياري — يبدأ من اليوم التالي)</span><select class="input" name="newRole">${options(ROLES)}</select></label>
    <div id="ferr"></div><div class="acts"><button class="btn" type="submit">تأكيد</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`;
}
const decRow = (d, i) => `<div class="card" style="box-shadow:none;border:1px solid var(--line);border-inline-start:4px solid var(--brand2);padding:10px;margin-bottom:8px" data-dec>
      <div class="row" style="align-items:center;margin-bottom:6px"><span class="dec-no">قرار #${numAr(i + 1)}</span><span class="sp"></span>
        <select class="input" style="width:auto;padding:4px 8px" name="d_status">${options(['معتمد', 'مرفوض', 'مؤجل', 'ملغى'], d.status || 'معتمد', false)}</select></div>
      <label class="f"><span>منطوق القرار</span><textarea class="input" name="d_text" rows="2" placeholder="اكتب نص القرار بوضوح…">${esc(d.text)}</textarea></label>
      <div class="grid2"><label class="f"><span>الفئة</span><select class="input" name="d_category">${options(DEC_CATS, d.category || 'إداري', false)}</select></label>
        <label class="f"><span>السقف المالي المعتمد (إن وُجد)</span><input class="input" name="d_amount" inputmode="decimal" value="${esc(d.amount)}" placeholder="0.00"></label></div>
      <div class="grid2"><label class="f"><span>التصويت (موافق / معترض / ممتنع)</span><div class="row" style="gap:4px">
        <input class="input" style="flex:1" name="d_for" inputmode="numeric" value="${esc(d.votes_for)}" placeholder="موافق">
        <input class="input" style="flex:1" name="d_against" inputmode="numeric" value="${esc(d.votes_against)}" placeholder="معترض">
        <input class="input" style="flex:1" name="d_abstain" inputmode="numeric" value="${esc(d.votes_abstain)}" placeholder="ممتنع"></div></label>
        <label class="f"><span>حالة التنفيذ</span><select class="input" name="d_exec">${options(EXEC_STATES, d.exec_status || 'لم يبدأ', false)}</select></label></div>
      <div class="grid2"><label class="f"><span>المسئول عن التنفيذ (اختياري)</span><input class="input" name="d_assignee" value="${esc(d.assignee_name || d.assignee_display || '')}" placeholder="مثلاً: أمين الصندوق"></label>
        <label class="f"><span>موعد التنفيذ المستهدف</span><input class="input" type="date" name="d_due" value="${esc(d.due_date || '')}"></label></div></div>`;
function meetingForm(m) {
  const board = sortBoard((m && m.board && m.board.length) ? m.board : boardOnDate(m && m.meeting_date));
  const att = {}; ((m && m.attendance) || []).forEach(a => (att[a.person_id] = a.status));
  const decs = (m && m.decisions && m.decisions.length) ? m.decisions : [{}];
  return `<h3>${m && m.id ? '✏️ تعديل بيانات ومحضر الجلسة' : '🗓️ تسجيل جلسة مجلس إدارة جديدة'}</h3><form id="mtf">
    <div class="form-sec">
      <div class="form-sec-hd"><span>📌 أولاً: بيانات الانعقاد وجدول الأعمال</span></div>
      <label class="f"><span>عنوان الجلسة</span><input class="input" name="title" value="${esc(m && m.title)}" required placeholder="مثلاً: الاجتماع الدوري رقم 32"></label>
      <div class="grid2"><label class="f"><span>تاريخ الانعقاد</span><input class="input" type="date" name="meeting_date" value="${esc(m && m.meeting_date)}" required></label>
        <label class="f"><span>نوع الاجتماع</span><select class="input" name="kind">${options(['عادي', 'طارئ', 'سنوي', 'جمعية عمومية'], (m && m.kind) || 'عادي', false)}</select></label></div>
      <div class="grid2"><label class="f"><span>وقت الانعقاد</span><input class="input" name="meeting_time" value="${esc(m && m.meeting_time)}" placeholder="مثلاً: 5:00 مساءً"></label>
        <label class="f"><span>مقر الانعقاد</span><input class="input" name="venue" value="${esc((m && m.venue) || 'مقر اللجنة النقابية')}"></label></div>
      <label class="f"><span>جدول الأعمال (اكتب كل بند في سطر مستقل)</span><textarea class="input" name="agenda" rows="3" placeholder="1- التصديق على محضر الجلسة السابقة&#10;2- مناقشة طلبات المنح والأنشطة">${esc(((m && m.agenda) || []).join('\n'))}</textarea></label>
    </div>
    <div class="form-sec" data-seats="${board.length}">
      <div class="form-sec-hd"><span id="mtfQuorum">👥 ثانياً: سجل الحضور والنصاب</span>
        <button class="btn sm sec" type="button" data-act="attAllPresent">✓ الكل حاضر</button></div>
      ${attSegRows(board, att)}
    </div>
    <div class="form-sec">
      <div class="form-sec-hd"><span>⚖️ ثالثاً: القرارات الصادرة والتصويت</span>
        <button class="btn sm sec" type="button" data-act="decAdd">+ إضافة قرار</button></div>
      <div id="decs">${decs.map(decRow).join('')}</div>
    </div>
    <div id="ferr"></div><div class="acts"><button class="btn" type="submit">💾 حفظ الجلسة والمحضر</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`;
}
// ───────── الأنشطة والرحلات ─────────
const BK_PILL = { 'شاركت ✓': 'ok', 'مؤكد': 'ok', 'بانتظار السداد': 'warn', 'قائمة انتظار': 'warn', 'ملغى': 'bad', 'منتهٍ': '' };
const bkPill = s => `<span class="pill ${BK_PILL[s] ?? ''}">${esc(s)}</span>`;
function tripsView() {
  const all = S.acts || [], mgr = can('activities.manage'), f = (S.actF = S.actF || { st: '', yr: '', q: '' });
  const yrs = [...new Set(all.map(a => String(a.start_date || '').slice(0, 4)).filter(Boolean))].sort().reverse();
  const sts = [...new Set(all.map(a => a.status).filter(Boolean))];
  const q = f.q.trim().toLowerCase();
  const items = all.filter(a => (!f.st || a.status === f.st) && (!f.yr || String(a.start_date || '').startsWith(f.yr))
    && (!q || [a.title, a.location, a.kind].some(v => String(v || '').toLowerCase().includes(q))));
  const grp = { open: items.filter(a => a.status === 'الحجز مفتوح'), past: items.filter(actIsPast) };
  grp.next = items.filter(a => !grp.open.includes(a) && !grp.past.includes(a) && a.status !== 'ملغى');
  return `<div class="card act-head">
      <div class="row" style="align-items:center;gap:8px;flex-wrap:wrap">
        <h2 style="margin:0;flex:1;min-width:180px">🚌 الأنشطة والرحلات</h2>
        <a class="btn sm sec" href="#/mytrips" style="text-decoration:none">🎫 حجوزاتي</a>
        ${mgr ? '<button class="btn sm" data-act="actNew">+ نشاط جديد</button>' : ''}
      </div>
      ${all.length > 1 ? `<div class="fchips" style="margin-top:10px">
        <button class="fchip ${!f.st ? 'on' : ''}" data-actst="">الكل (${numAr(all.length)})</button>
        ${sts.map(st => `<button class="fchip ${f.st === st ? 'on' : ''}" data-actst="${esc(st)}">${esc(st)} (${numAr(all.filter(a => a.status === st).length)})</button>`).join('')}
      </div>
      <div class="row" style="gap:8px;margin-top:8px">
        <input class="input" id="actq" style="flex:2;min-width:160px" value="${esc(f.q)}" placeholder="🔎 بحث بالاسم أو المكان أو النوع">
        ${yrs.length > 1 ? `<select class="input" id="actyr" style="flex:1;min-width:110px"><option value="">كل السنوات</option>${yrs.map(y => `<option ${y === f.yr ? 'selected' : ''}>${y}</option>`).join('')}</select>` : ''}
      </div>` : ''}
    </div>
    ${f.st ? `<div class="act-grid">${items.map(actCard).join('') || '<div class="card empty">لا توجد أنشطة مطابقة</div>'}</div>`
      : [['🟢 مفتوحة للحجز', grp.open, 'لا توجد أنشطة مفتوحة للحجز حالياً'], ['🗓️ أنشطة قادمة', grp.next, 'لا توجد أنشطة قادمة معلنة'], ['✅ أنشطة سابقة', grp.past, 'لا توجد أنشطة سابقة']]
        .filter(([, l], i) => l.length || i === 0).map(([t, l, e]) => `<div class="act-sec"><h3>${t} <small>${numAr(l.length)}</small></h3>
          <div class="act-grid">${l.map(actCard).join('') || `<div class="card empty">${e}</div>`}</div></div>`).join('')}`;
}
const actIsPast = a => ['انتهى', 'مغلق'].includes(a.status) || (a.status !== 'الحجز مفتوح' && String(a.start_date || '') < new Date().toISOString().slice(0, 10));
function actCard(a) {
  const stCls = st => st === 'الحجز مفتوح' ? 'ok' : st === 'ملغى' ? 'bad' : st === 'مسودة' ? 'warn' : '';
  const past = actIsPast(a), used = Math.max((+a.capacity || 0) - (+a.seatsLeft || 0), 0);
  return `<div class="card act-card${past ? ' past' : ''}" data-trip="${a.id}">
      <div class="row" style="align-items:flex-start;gap:8px"><h3 style="margin:0;flex:1">🚌 ${esc(a.title)}</h3>${a.myStatus ? bkPill(past && a.myStatus !== 'ملغى' ? 'شاركت ✓' : a.myStatus) : `<span class="pill ${stCls(a.status)}">${esc(past ? (a.status === 'مغلق' ? 'تم التنفيذ' : a.status) : a.status)}</span>`}</div>
      <div class="muted" style="margin-top:4px">${[dt(a.start_date), esc(a.location || ''), esc(a.kind || '')].filter(Boolean).join(' · ')}</div>
      <div class="row" style="margin-top:8px;gap:6px">${past ? `<span class="pill">👥 ${numAr(used)} مشارك</span>`
        : `${a.memberPrice != null ? `<span class="pill ok">للعضو من ${money(a.memberPrice)} ج</span>` : ''}<span class="pill">${numAr(a.seatsLeft)} / ${numAr(a.capacity)} مقعد متاح</span>`}</div></div>`;
}
function tripView() {
  const a = S.trip; if (!a) return '';
  if (['انتهى', 'مغلق'].includes(a.status)) return doneTripView(a);
  const mb = a.myBooking, fam = (S.me.profile && S.me.profile.family) || [];
  const prices = (a.prices || []).map(p => kvh(`${esc(p.label)} <small class="muted">(${esc(p.applies_to)}${p.max_age != null ? ' حتى ' + p.max_age + ' سنة' : ''}${p.takes_seat ? '' : ' · بدون كرسي'})</small>`,
    p.applies_to !== 'المرافق' && a.eligible !== false && +p.member_price < +p.full_price ? `${money(p.member_price)} <s class="muted">${money(p.full_price)}</s>` : money(p.full_price))).join('');
  const pol = (mb ? mb.cancelPolicy : a.cancel_policy) || [];
  return `<a href="#/trips" class="btn sm sec" style="display:inline-block;margin-bottom:10px;text-decoration:none">→ الأنشطة</a>
  <div class="card"><h2>🚌 ${esc(a.title)}<span class="sp"></span><span class="pill">${esc(a.status)}</span></h2>
    ${kvh('الموعد', dt(a.start_date))}${a.location ? kvh('المكان', esc(a.location)) : ''}${kvh('المقاعد المتاحة', `${a.seatsLeft} من ${a.capacity}`)}
    ${a.decision ? kvh('القرار', esc(a.decision.decision_no)) : ''}${a.description ? `<p>${esc(a.description)}</p>` : ''}
    ${a.open_to_retired ? '<div class="alert">👴 هذا النشاط مفتوح لأصحاب المعاش بسعر العضو.</div>' : ''}
    ${can('activities.manage') ? `<button class="btn sm ${a.open_to_retired ? 'gold' : 'sec'}" type="button" data-act="actRetired">${a.open_to_retired ? '✓ مفتوح لأصحاب المعاش — اضغط للإغلاق' : '👴 فتح النشاط لأصحاب المعاش'}</button>` : ''}
    ${a.eligible === false ? '<div class="alert warn">بتشارك بالسعر الكامل — الدعم لأعضاء النقابة العامة النشطين.</div>' : ''}</div>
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
const bkPPrice = p => +p.price ? (+p.full_price > +p.price ? `<s class="muted" style="font-size:.85em">${money(p.full_price)}</s> ` : '') + money(p.price) : '<em>معفى</em>';
function doneTripView(a) {
  const mb = a.myBooking, closed = a.status === 'مغلق', used = Math.max((+a.capacity || 0) - (+a.seatsLeft || 0), 0);
  const isMem = p => /^العضو/.test(p.relation || ''), isComp = p => p.relation === 'مرافق';
  const sups = a.supervisors || [];
  const fact = (i, l, v) => `<div class="dt-fact"><i>${i}</i><div><small>${l}</small><b>${v}</b></div></div>`;
  const myCard = mb ? (() => {
    const ppl = mb.people || [], cnt = f => ppl.filter(f).length;
    return `<div class="card dt-my"><div class="dt-my-h"><div><small>حجزي</small><b>${esc(mb.booking_no)}</b></div>${bkPill(mb.status)}</div>
      <div class="dt-pax">${ppl.map(p => `<div class="dt-p ${isMem(p) ? 'm' : isComp(p) ? 'c' : 'f'}"><span class="dt-av">${isMem(p) ? '👤' : isComp(p) ? '🧳' : '👪'}</span>
        <div class="dt-pn"><b>${bkPName(p.full_name)}</b><small>${esc(p.relation || '')}${p.seat_no ? ' · كرسي ' + p.seat_no : ''}</small></div><span class="dt-pp">${bkPPrice(p)}</span></div>`).join('')}</div>
      <div class="dt-legend"><span class="m">عضو ${cnt(isMem)}</span><span class="f">أسرة ${cnt(p => !isMem(p) && !isComp(p))}</span><span class="c">مرافق ${cnt(isComp)}</span></div>
      <div class="dt-sum">${+mb.subsidy ? `<div><small>قبل الدعم</small><b>${money(+mb.total + +mb.subsidy)}</b></div><div class="g"><small>دعم النقابة</small><b>${money(mb.subsidy)}</b></div>` : ''}<div><small>المطلوب</small><b>${money(mb.total)}</b></div>
        <div class="ok"><small>المدفوع</small><b>${money(bkPaidAll(mb))}</b></div>${bkRest(mb) > 0.01 ? `<div class="bad"><small>المتبقي</small><b>${money(bkRest(mb))}</b></div>` : ''}</div>
      ${+mb.direct_paid > 0 ? `<div class="muted" style="font-size:12px;margin-top:6px">منه ${money(mb.direct_paid)} سُدّد مباشرة خارج صندوق النقابة.</div>` : ''}
      <button class="btn sec block" style="margin-top:12px" data-act="bkPrint">🖨️ طباعة إيصال الحجز</button></div>`;
  })() : `<div class="card dt-none"><i>📭</i><b>لم تشارك في هذا النشاط</b><small>${closed ? 'تم تنفيذ النشاط وإغلاق الحجز' : 'انتهى النشاط'} — تابع «الأنشطة المفتوحة للحجز» لتشارك في القادم.</small><a class="btn sm" href="#/trips" style="text-decoration:none;margin-top:10px">🚌 الأنشطة المتاحة</a></div>`;
  return `<a href="#/trips" class="btn sm sec" style="display:inline-block;margin-bottom:10px;text-decoration:none">→ الأنشطة</a>
  <div class="dt-hero"><div class="dt-badge">${closed ? '✅ تم التنفيذ · النشاط مغلق' : '✅ انتهى النشاط'}</div>
    <h1>${esc(a.title)}</h1>${a.description ? `<p>${esc(a.description)}</p>` : ''}
    <div class="dt-facts">${fact('📅', 'التاريخ', dt(a.start_date) + (a.end_date && a.end_date !== a.start_date ? ' — ' + dt(a.end_date) : ''))}
      ${a.location ? fact('📍', 'الوجهة', esc(a.location)) : ''}${fact('👥', 'المشاركون', used + ' فرد')}
      ${a.decision ? fact('📜', 'قرار المجلس', esc(a.decision.decision_no)) : ''}</div></div>
  ${myCard}
  ${sups.length ? `<div class="card"><h2>🧑‍✈️ مشرفو الرحلة</h2><div class="dt-sups">${sups.map(x => `<span class="dt-sup">${esc(x.full_name)}</span>`).join('')}</div></div>` : ''}
  ${a.decision && a.decision.text ? `<div class="card dt-dec"><small>📜 سند النشاط — قرار ${esc(a.decision.decision_no)}</small><div>${esc(a.decision.text)}</div></div>` : ''}
  ${can('activities.manage') ? `<a class="btn" style="display:block;text-align:center;text-decoration:none" href="#/actadmin/${a.id}">⚙️ إدارة النشاط</a>` : ''}`;
}
function myBookingCard(b, a) {
  return `<div class="card"><h2>🎫 حجزي ${esc(b.booking_no)}<span class="sp"></span>${bkPill(b.status)}</h2>
    ${b.status === 'قائمة انتظار' ? `<div class="alert warn">أنت رقم ${b.waitlistNo} في قائمة الانتظار — هيتأكد لك تلقائياً لو فضي مكان.</div>` : ''}
    ${b.status === 'بانتظار السداد' && b.hold_until ? `<div class="alert warn">ادفع قبل ${dt(String(b.hold_until).slice(0, 16).replace('T', ' '))} وإلا الحجز يسقط ويروح للمنتظرين.</div>` : ''}
    ${b.people.map(p => kvh(`${bkPName(p.full_name)} <small class="muted">(${esc(p.relation)}${p.seat_no ? ' · كرسي ' + p.seat_no : ''})</small>`, bkPPrice(p))).join('')}
    ${kvh('<b>الإجمالي</b>', `<b>${money(b.total)}</b>`)}${+b.subsidy ? kvh('دعم النقابة', money(b.subsidy)) : ''}${kvh('المدفوع', money(bkPaidAll(b)) + (+b.direct_paid > 0 ? ' <small class="muted">(منه مباشر ' + money(b.direct_paid) + ')</small>' : ''))}${bkRest(b) > 0.01 ? kvh('المتبقي', `<b class="bad-t">${money(bkRest(b))}</b>`) : ''}
    ${['مؤكد', 'بانتظار السداد', 'قائمة انتظار'].includes(b.status) ? `<div class="muted" style="margin-top:6px">لو ألغيت دلوقتي: تسترد ${b.refundPctNow}% من المدفوع.</div>
      <button class="btn bad block" style="margin-top:8px" data-act="myCancel" data-id="${b.id}">إلغاء الحجز</button>` : ''}
    <button class="btn sec block" style="margin-top:8px" data-act="bkPrint">🖨️ طباعة إيصال الحجز</button></div>`;
}
function myTripsView() {
  const all = (S.myBk || []).filter(b => b.status !== 'ملغى' && b.activity);
  const past = all.filter(b => actIsPast(b.activity)), cur = all.filter(b => !past.includes(b));
  const sum = f => all.reduce((x, b) => x + f(b), 0), n0 = v => Number(v || 0).toLocaleString('ar-EG', { maximumFractionDigits: 0 });
  const tot = { n: all.length, ppl: sum(b => (b.people || []).length), sub: sum(b => +b.subsidy || 0), paid: sum(bkPaidAll), rest: sum(bkRest) };
  const isMem = p => /^العضو/.test(p.relation || ''), isComp = p => p.relation === 'مرافق';
  const MON = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
  const card = b => {
    const a = b.activity, d = String(a.start_date || ''), ppl = b.people || [], isPast = past.includes(b);
    const need = +b.total || 0, pd = bkPaidAll(b), rest = bkRest(b), pct = need ? Math.min(100, Math.round(pd / need * 100)) : 100;
    const sup = ppl.some(p => /مشرف/.test(p.relation || ''));
    const grp = [['m', '👤', ppl.filter(isMem).length, 'عضو'], ['f', '👪', ppl.filter(p => !isMem(p) && !isComp(p)).length, 'أسرة'], ['c', '🧳', ppl.filter(isComp).length, 'مرافق']].filter(x => x[2]);
    return `<div class="tk${isPast ? ' past' : ''}" data-trip="${a.id}">
      <div class="tk-hd"><div class="tk-day"><b>${numAr(+d.slice(8, 10) || 0)}</b><span>${MON[(+d.slice(5, 7) || 1) - 1]}</span><span>${d.slice(0, 4).replace(/\d/g, c => '٠١٢٣٤٥٦٧٨٩'[c])}</span></div>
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
      <div class="tkh-big"><small>إجمالي ما قدّمته لك النقابة من دعم</small><b>${n0(tot.sub)} <i>ج.م</i></b></div>
      <div class="tkh-ks"><div><b>${numAr(tot.n)}</b><small>حجز</small></div><div><b>${numAr(tot.ppl)}</b><small>فرد شارك</small></div>
        <div class="${tot.rest > 0.01 ? 'bad' : 'ok'}"><b>${tot.rest > 0.01 ? n0(tot.rest) : '✓'}</b><small>${tot.rest > 0.01 ? 'متبقٍ عليك' : 'لا مستحقات عليك'}</small></div></div></div>
    <div class="act-sec"><h3>🟢 حجوزات قادمة <small>${numAr(cur.length)}</small></h3>${cur.map(card).join('') || '<div class="tk-empty"><i>🧭</i><b>لا توجد حجوزات قادمة</b><a class="btn sm" href="#/trips">تصفّح الأنشطة المفتوحة</a></div>'}</div>
    <div class="act-sec"><h3>✅ أنشطة شاركت فيها <small>${numAr(past.length)}</small></h3>${past.map(card).join('') || '<div class="tk-empty"><i>🌱</i><b>لم تشارك في أنشطة سابقة بعد</b></div>'}</div>`;
}
function actAdminView() {
  const a = S.trip, s = S.actSum || {}, items = S.actBk || [], invs = a?.invitees || []; if (!a) return '';
  const closed = a.status === 'مغلق', isSys = can('users.manage'), lock = closed && !(isSys && S.actUnlock === a.id);
  const next = { 'مسودة': ['الحجز مفتوح'], 'الحجز مفتوح': ['الحجز مقفول'], 'الحجز مقفول': ['الحجز مفتوح'], 'انتهى': ['مغلق'] }[a.status] || [];
  const stLbl = { 'الحجز مفتوح': 'فتح الحجز', 'الحجز مقفول': 'قفل الحجز', 'مغلق': '🔒 إغلاق النشاط نهائياً' };
  const hasDir = +(s.direct_collected || 0) > 0, hasCol = +(s.collected || 0) > 0;
  const paidSum = items.filter(b => b.status !== 'ملغى').reduce((t, b) => t + (+b.paid || 0), 0);
  const colVal = hasCol ? s.collected : hasDir ? s.direct_collected : closed ? paidSum : 0;
  const colLbl = hasCol ? 'محصّل بالصندوق' : hasDir ? 'محصّل خارج الصندوق' : closed ? 'مدفوع (مسجّل بالحجوزات)' : 'محصّل';
  const sumBy = (b, f) => (b.people || []).filter(f).length;
  const isMem = p => /^العضو/.test(p.relation || ''), isComp = p => p.relation === 'مرافق';
  const kpi = (v, l, tone = '') => `<div class="act-kpi ${tone}"><b>${v}</b><small>${l}</small></div>`;
  const pax = (b, p) => `<span class="act-pax${isMem(p) ? ' m' : isComp(p) ? ' c' : ' f'}">${esc(p.full_name)}<small>${esc(p.relation || '')}${p.seat_no ? ' · كرسي ' + p.seat_no : ''} · ${money(p.price)}</small>${!lock && !isMem(p) && b.status !== 'ملغى' ? `<button type="button" class="act-x" data-act="bkCompDel" data-id="${b.id}" data-seq="${p.seq}" title="حذف">×</button>` : ''}</span>`;
  const tot = items.reduce((t, b) => (t.n += (b.people || []).length, t.req += +b.total || 0, t.paid += +b.paid || 0, t.sub += +b.subsidy || 0, t), { n: 0, req: 0, paid: 0, sub: 0 });
  const rows = items.map((b, i) => `<tr class="act-row" data-act="bkToggle" data-id="${b.id}">
      <td class="c">${i + 1}</td><td><b>${esc(b.person.full_name)}</b><div class="muted" style="font-size:11.5px">${esc(b.person.job_id || '')} · ${esc(b.booking_no)}</div></td>
      <td class="c">${sumBy(b, isMem)}</td><td class="c">${sumBy(b, p => !isMem(p) && !isComp(p))}</td><td class="c">${sumBy(b, isComp)}</td>
      <td class="n">${money(b.total)}</td><td class="n">${money(b.paid)}</td><td class="n">${+b.subsidy ? money(b.subsidy) : '—'}</td>
      <td class="c">${bkPill(b.status)}${b.eligible ? '' : ' <span class="pill warn">سعر كامل</span>'}</td><td class="c act-caret">▾</td></tr>
    <tr class="act-det" id="bkd-${b.id}" hidden><td colspan="10"><div class="act-paxs">${(b.people || []).map(p => pax(b, p)).join('')}</div>
      ${+b.direct_paid > 0 || +b.refunded ? `<div class="muted" style="margin-top:6px">${+b.direct_paid > 0 ? 'محصّل خارج الصندوق ' + money(b.direct_paid) : ''}${+b.refunded ? ' · مردود ' + money(b.refunded) : ''}</div>` : ''}
      ${lock ? '' : `<div class="row" style="margin-top:8px;gap:6px;flex-wrap:wrap">${b.status !== 'ملغى' ? `<button class="btn sm sec" data-act="bkDirectPay" data-id="${b.id}" data-val="${+b.direct_paid || 0}">💵 تحصيل خارج الصندوق</button><button class="btn sm sec" data-act="bkCompAdd" data-id="${b.id}">+ مرافق</button>` : ''}
        ${!isArchiveAct(a) && ['بانتظار السداد', 'مؤكد'].includes(b.status) && +b.paid < +b.total && can('treasury.receipt') ? `<button class="btn sm" data-act="bkPay" data-id="${b.id}" data-rest="${(+b.total - +b.paid).toFixed(2)}">تحصيل</button>` : ''}
        ${['بانتظار السداد', 'مؤكد', 'قائمة انتظار'].includes(b.status) ? `<button class="btn sm bad" data-act="bkCancel" data-id="${b.id}">إلغاء الحجز</button>` : ''}</div>`}</td></tr>`).join('');
  return `<a href="#/trip/${a.id}" class="btn sm sec" style="display:inline-block;margin-bottom:10px;text-decoration:none">→ صفحة النشاط</a>
  <div class="card act-head">
    <div class="act-title"><div><h2 style="margin:0">${esc(a.title)}</h2><div class="muted act-meta"><span>${esc(a.code)}</span><span>${esc(a.kind || '')}</span><span>📅 ${dt(a.start_date)}${a.end_date && a.end_date !== a.start_date ? ' — ' + dt(a.end_date) : ''}</span>${a.location ? `<span>📍 ${esc(a.location)}</span>` : ''}</div></div>
      <span class="pill ${closed ? 'bad' : a.status === 'انتهى' ? '' : 'ok'} act-st">${closed ? '🔒 ' : ''}${esc(a.status)}</span></div>
    ${closed ? `<div class="alert ${lock ? '' : 'warn'} act-lock">${lock ? '🔒 <b>النشاط مغلق:</b> اكتمل التنفيذ وأُغلق الحجز، وكل أدوات التعديل معطلة. الكشوف متاحة للطباعة.' : '🔓 <b>وضع تعديل مدير المنظومة:</b> الأدوات مفعّلة مؤقتاً لتحسين البيانات — أعد القفل بعد الانتهاء.'}
      ${isSys ? `<button class="btn sm ${lock ? 'sec' : 'gold'}" type="button" data-act="actUnlock">${lock ? '🔓 تفعيل أدوات التعديل' : '🔒 إعادة القفل'}</button>` : ''}</div>` : ''}
    ${a.no_fund && !closed ? '<div class="alert warn" style="margin-top:8px">🏷️ بدون دعم من الصندوق</div>' : ''}
    ${isArchiveAct(a) ? '<div class="alert ok" style="margin-top:8px">📁 <b>نشاط أرشيفي / مرجعي فقط:</b> التحصيل المالي بالخزينة مقفل لمنع أي أثر على الحسابات.</div>' : ''}
    <div class="act-kpis">
      ${kpi(`${s.used || 0}<small>/${s.seats || a.capacity}</small>`, 'المقاعد' + (invs.length ? ` (${invs.length} مدعو)` : ''))}
      ${kpi(items.filter(b => b.status !== 'ملغى').length, 'الحجوزات')}
      ${closed || a.status === 'انتهى' ? kpi(money(tot.req), 'إجمالي المطلوب') : kpi(`${s.pending || 0} + ${s.waitlist || 0}`, 'سداد / انتظار', 'warn')}
      ${kpi(money(colVal), colLbl, 'ok')}${kpi(money(s.subsidy), 'دعم النقابة', 'brand')}${kpi(money(s.expenses), 'مصروفات')}</div>
    ${lock ? '' : `<div class="act-tools">${next.map(x => `<button class="btn sm ${x === 'مغلق' ? 'gold' : ''}" data-act="actStatus" data-s="${x}">${stLbl[x]}</button>`).join('')}
      <button class="btn sm sec" data-act="actEdit">✏️ تعديل البيانات</button>
      <button class="btn sm sec" data-act="actSup">🧑‍✈️ الإشراف</button>
      <button class="btn sm sec" data-act="actSeats">💺 توزيع الكراسي</button>
      <button class="btn sm sec" data-act="actInvAdd">🎖️ مدعو للحفل</button>
      <button class="btn sm sec" data-act="actBulkBen">📋 كشف الأعضاء ومزاياهم</button>
      ${['الحجز مفتوح', 'الحجز مقفول'].includes(a.status) ? '<button class="btn sm gold" data-act="actClose">إقفال بعد الرحلة</button>' : ''}
      ${!['انتهى', 'مغلق', 'ملغى'].includes(a.status) ? '<button class="btn sm sec" data-act="actCancelAll">إلغاء النشاط</button>' : ''}
      <span class="sp" style="flex:1"></span><button class="btn sm bad" data-act="actDelete">🗑️ حذف</button></div>`}
    <div class="act-reps"><span class="muted">🖨️ الكشوف:</span>
      <button class="btn sm sec" type="button" data-act="actRepFull">🎫 الحجز والمشتركين والدفع</button>
      <button class="btn sm sec" type="button" data-act="actRepBus">🚌 المقاعد وتفقد المشرف</button>
      ${closed ? '' : '<button class="btn sm sec" type="button" data-act="actRepUnpaid">⚠️ متابعة المتأخرات</button>'}</div></div>
  ${(a.supervisors || []).length ? `<div class="card"><h2>🧑‍✈️ المشرفون (${a.supervisors.length})<span class="sp"></span>${lock ? '' : '<button class="btn sm sec" type="button" data-act="actSup">تعديل</button>'}</h2>
    <div class="act-sups">${a.supervisors.map(x => `<div class="act-sup"><b>${esc(x.full_name)}</b><small>${esc(x.task)} · إعفاء ${x.self_exempt_pct}%${x.decision_ref ? ' · ' + esc(x.decision_ref) : ''}</small>${lock ? '' : `<button class="act-x" type="button" data-act="actSupDel" data-pid="${x.person_id}" title="إزالة">×</button>`}</div>`).join('')}</div></div>` : ''}
  ${invs.length ? `<div class="card"><h2>🎖️ المدعوون (${invs.length}) <small class="muted">بدون تحمل أو ميزة</small><span class="sp"></span>${lock ? '' : '<button class="btn sm sec" type="button" data-act="actInvAdd">+ مدعو</button>'}</h2>${invs.map(iv => `<div class="kv" style="display:flex;align-items:center;gap:8px"><div style="flex:1"><b>${esc(iv.full_name)}</b> <span class="pill">${esc(iv.job_title)}</span>${iv.organization ? ` <small class="muted">· ${esc(iv.organization)}</small>` : ''}</div>${lock ? '' : `<button class="btn sm bad" style="padding:2px 8px" type="button" data-act="actInvDel" data-id="${iv.id}">×</button>`}</div>`).join('')}</div>` : ''}
  <div class="card"><h2>🎫 الحجوزات والمشاركون <small class="muted">(${items.length} حجز · ${tot.n} فرد)</small></h2>
    ${items.length ? `<div class="tbl-wrap"><table class="ed-tbl actbk-tbl"><thead><tr><th class="c">#</th><th>العضو / الحجز</th><th class="c">عضو</th><th class="c">أسرة</th><th class="c">مرافق</th><th class="n">المطلوب</th><th class="n">المدفوع</th><th class="n">الدعم</th><th class="c">الحالة</th><th></th></tr></thead>
      <tbody>${rows}</tbody><tfoot><tr><th colspan="2">الإجمالي</th><th class="c" colspan="3">${tot.n} فرد</th><th class="n">${money(tot.req)}</th><th class="n">${money(tot.paid)}</th><th class="n">${money(tot.sub)}</th><th colspan="2"></th></tr></tfoot></table></div>
      <div class="muted" style="font-size:12px;margin-top:4px">اضغط على أي حجز لعرض أفراده${lock ? '' : ' وأدواته'}.</div>` : '<div class="empty">لا حجوزات بعد</div>'}</div>`;
}
const isArchiveAct = a => !!(a && String(a.description || '').includes('[أرشيفي]'));
const stripArchTag = s => String(s || '').replace(/\s*\[أرشيفي\]\s*/g, '').trim();
const ACT_KIND_CFG = {
  'رحلة يوم واحد': {
    icon: '🚌', sec1: 'بيانات الرحلة والموعد', startLbl: 'تاريخ الرحلة', hasEnd: false, locLbl: 'وجهة الرحلة',
    capLbl: 'عدد مقاعد الأتوبيس', showComp: true, showSeat: true, seatLbl: 'مقعد', showCancel: true,
    prTitle: 'جدول أسعار الرحلة (ج.م)', descLbl: 'الوصف', progLbl: 'خط السير والبرنامج',
    prices: [
      { label: 'العضو', applies_to: 'العضو', takes_seat: true },
      { label: 'فرد من الأسرة', applies_to: 'الأسرة', takes_seat: true },
      { label: 'طفل حتى 6 سنوات', applies_to: 'الأسرة', max_age: 6, takes_seat: false },
      { label: 'مرافق', applies_to: 'المرافق', takes_seat: true },
    ]
  },
  'رحلة بإقامة': {
    icon: '🏨', sec1: 'بيانات رحلة الإقامة', startLbl: 'تاريخ التحرك', hasEnd: true, endLbl: 'تاريخ العودة', locLbl: 'المدينة / الفندق',
    capLbl: 'عدد الأفراد', showComp: true, showSeat: true, seatLbl: 'مقعد/سرير', showCancel: true,
    prTitle: 'جدول أسعار الإقامة والانتقال (ج.م)', descLbl: 'تفاصيل الفندق والوجبات', progLbl: 'برنامج الرحلة اليومي',
    prices: [
      { label: 'العضو (غرفة مزدوجة)', applies_to: 'العضو', takes_seat: true },
      { label: 'فرد من الأسرة', applies_to: 'الأسرة', takes_seat: true },
      { label: 'طفل حتى 6 سنوات', applies_to: 'الأسرة', max_age: 6, takes_seat: false },
      { label: 'مرافق', applies_to: 'المرافق', takes_seat: true },
    ]
  },
  'إفطار': {
    icon: '🍽️', sec1: 'بيانات حفل الإفطار', startLbl: 'تاريخ الإفطار', hasEnd: false, locLbl: 'القاعة / النادي / المطعم',
    capLbl: 'عدد الوجبات / الكراسي', showComp: true, showSeat: true, seatLbl: 'وجبة', showCancel: true,
    prTitle: 'جدول أسعار الوجبات (ج.م)', descLbl: 'قائمة الإفطار والضيافة', progLbl: 'فقرات الحفل',
    prices: [
      { label: 'وجبة العضو', applies_to: 'العضو', takes_seat: true },
      { label: 'وجبة فرد أسرة', applies_to: 'الأسرة', takes_seat: true },
      { label: 'وجبة طفل', applies_to: 'الأسرة', max_age: 8, takes_seat: true },
      { label: 'وجبة مرافق', applies_to: 'المرافق', takes_seat: true },
    ]
  },
  'مصيف': {
    icon: '🏖️', sec1: 'بيانات المصيف والفوج', startLbl: 'بداية الفوج', hasEnd: true, endLbl: 'نهاية الفوج', locLbl: 'المصيف / القرية السياحية',
    capLbl: 'عدد الوحدات / الشاليهات', showComp: false, showSeat: false, seatLbl: 'وحدة', showCancel: true,
    prTitle: 'جدول أسعار الوحدات (ج.م)', descLbl: 'مواصفات الشاليهات والقرية', progLbl: 'مواعيد التسليم والاستلام',
    prices: [
      { label: 'وحدة / شاليه للعضو', applies_to: 'العضو', takes_seat: true },
      { label: 'وحدة / شاليه (سعر كامل)', applies_to: 'المرافق', takes_seat: true },
    ]
  },
  'فعالية': {
    icon: '🎤', sec1: 'بيانات الفعالية / المناسبة', startLbl: 'تاريخ الفعالية', hasEnd: false, locLbl: 'مقر الانعقاد / القاعة',
    capLbl: 'سعة الحضور', showComp: true, showSeat: false, seatLbl: 'مقعد', showCancel: false,
    prTitle: 'رسوم الاشتراك (إن وجدت — 0 للمجاني)', descLbl: 'تفاصيل الفعالية', progLbl: 'جدول الفعالية',
    prices: [
      { label: 'العضو', applies_to: 'العضو', full_price: 0, member_price: 0, takes_seat: true },
      { label: 'مرافق / ضيف', applies_to: 'المرافق', full_price: 0, member_price: 0, takes_seat: true },
    ]
  },
  'عمرة/حج': {
    icon: '🕋', sec1: 'بيانات برنامج العمرة / الحج', startLbl: 'تاريخ السفر', hasEnd: true, endLbl: 'تاريخ العودة', locLbl: 'شركة السياحة / الفنادق',
    capLbl: 'عدد المعتمرين / الحجاج', showComp: true, showSeat: true, seatLbl: 'مقعد', showCancel: true,
    prTitle: 'جدول مستويات الغرف والأسعار (ج.م)', descLbl: 'فنادق مكة والمدينة والانتقالات', progLbl: 'برنامج الرحلة والمزارات',
    prices: [
      { label: 'غرفة ثنائية (عضو)', applies_to: 'العضو', takes_seat: true },
      { label: 'غرفة ثلاثية (عضو)', applies_to: 'العضو', takes_seat: true },
      { label: 'غرفة رباعية (عضو)', applies_to: 'العضو', takes_seat: true },
      { label: 'مرافق', applies_to: 'المرافق', takes_seat: true },
    ]
  }
};
const actPriceRowHTML = (p = {}, showSeat = true) => `<tr data-pr>
  <td><input class="input" name="label" value="${esc(p.label || '')}" placeholder="اسم الفئة"></td>
  <td><select class="input" name="applies_to">${options(['العضو', 'الأسرة', 'المرافق'], p.applies_to || 'العضو', false)}</select></td>
  <td><input class="input" name="max_age" inputmode="numeric" value="${esc(p.max_age ?? '')}" placeholder="—"></td>
  <td><input class="input" name="full_price" inputmode="decimal" value="${esc(p.full_price ?? '')}" placeholder="0"></td>
  <td><input class="input" name="member_price" inputmode="decimal" value="${esc(p.member_price ?? '')}" placeholder="0"></td>
  <td class="c" data-seatcol ${showSeat ? '' : 'hidden'}><input type="checkbox" name="takes_seat" ${p.takes_seat === false ? '' : 'checked'} style="width:17px;height:17px;cursor:pointer"></td>
  <td class="c"><button type="button" class="act-del-btn" data-prdel title="حذف الفئة">✕</button></td>
</tr>`;
const actPolRowHTML = (x = {}) => `<tr data-pol>
  <td><input class="input" name="days" inputmode="numeric" value="${esc(x.days_before ?? '')}" placeholder="0"></td>
  <td><input class="input" name="pct" inputmode="numeric" value="${esc(x.refund_pct ?? '')}" placeholder="0"></td>
  <td class="c"><button type="button" class="act-del-btn" data-poldel title="حذف الشريحة">✕</button></td>
</tr>`;
function activityForm(a) {
  a = a || {};
  const kind = a.kind || 'رحلة يوم واحد';
  const cfg = ACT_KIND_CFG[kind] || ACT_KIND_CFG['رحلة يوم واحد'];
  const decs = (S.decOpts || []).map(d => `<option value="${d.id}" ${d.id === a.decision_id ? 'selected' : ''}>${esc(d.decision_no)} — ${esc(d.text.slice(0, 50))}</option>`).join('');
  const pr = (a.prices && a.prices.length) ? a.prices : cfg.prices;
  const pol = (a.cancel_policy && a.cancel_policy.length) ? a.cancel_policy : [
    { days_before: 7, refund_pct: 100 },
    { days_before: 3, refund_pct: 50 },
    { days_before: 0, refund_pct: 0 },
  ];
  return `<h3 id="acfTitle">${a.id ? '✏️ تعديل النشاط / الفعالية' : `${cfg.icon} إنشاء ${esc(kind)}`}</h3><form id="acf">
    <div class="form-sec">
      <div class="form-sec-hd"><span id="acfSec1">📌 ١. ${cfg.sec1}</span></div>
      <div class="grid2">
        <label class="f"><span>نوع النشاط / الفعالية</span><select class="input" name="kind" id="acfKind">${options(Object.keys(ACT_KIND_CFG), kind, false)}</select></label>
        <label class="f"><span>العنوان</span><input class="input" name="title" value="${esc(a.title)}" required></label>
      </div>
      <div class="act-grid3" style="margin-top:6px">
        <label class="f"><span id="acfStartLbl">${cfg.startLbl}</span><input class="input" type="date" name="start_date" value="${esc(a.start_date)}" required></label>
        <label class="f" id="acfEndWrap" ${cfg.hasEnd ? '' : 'hidden'}><span id="acfEndLbl">${cfg.endLbl || 'تاريخ العودة'}</span><input class="input" type="date" name="end_date" value="${esc(a.end_date || '')}"></label>
        <label class="f"><span id="acfLocLbl">${cfg.locLbl}</span><input class="input" name="location" value="${esc(a.location)}"></label>
      </div>
      <div class="act-grid3" style="margin-top:6px">
        <label class="f"><span id="acfCapLbl">${cfg.capLbl}</span><input class="input" name="capacity" inputmode="numeric" value="${esc(a.capacity || 50)}" required></label>
        <label class="f" id="acfCompWrap" ${cfg.showComp ? '' : 'hidden'}><span>حد المرافقين للعضو</span><input class="input" name="max_companions" inputmode="numeric" value="${esc(a.max_companions ?? 4)}"></label>
        <label class="f"><span>مهلة السداد (ساعة)</span><input class="input" name="hold_hours" inputmode="numeric" value="${esc(a.hold_hours || 48)}"></label>
      </div>
      <div class="grid2" style="margin-top:6px">
        <label class="f"><span>قرار المجلس</span><select class="input" name="decision_id"><option value="">— بدون قرار —</option>${decs}</select></label>
        <label class="f"><span>رابط جروب واتساب</span><input class="input" name="whatsapp_link" dir="ltr" value="${esc(a.whatsapp_link)}"></label>
      </div>
    </div>

    <div class="form-sec">
      <div class="form-sec-hd"><span>💰 ٢. التمويل والدعم المالي</span></div>
      <div class="grid2" style="align-items:end">
        <label class="f" style="flex-direction:row;align-items:center;gap:8px;background:#fffbeb;border:1px solid #f2d194;border-radius:10px;padding:9px 12px;margin:0;cursor:pointer">
          <input type="checkbox" name="no_fund" id="acfNoFund" ${a.no_fund ? 'checked' : ''} style="width:18px;height:18px;flex:none">
          <b>🏷️ بدون دعم من الصندوق (تمويل ذاتي)</b>
        </label>
        <label class="f" style="margin:0"><span>مبلغ شيك الدعم (ج.م)</span><input class="input" name="support_amount" id="acfSupAmt" inputmode="decimal" value="${esc(a.support_amount || '')}" placeholder="0" ${a.no_fund ? 'disabled' : ''}></label>
      </div>
      <label class="f" style="flex-direction:row;align-items:center;gap:8px;background:#f5f3ff;border:1px solid #ddd6fe;border-radius:10px;padding:9px 12px;margin:8px 0 0;cursor:pointer">
        <input type="checkbox" name="archive_only" id="acfArchive" ${isArchiveAct(a) ? 'checked' : ''} style="width:18px;height:18px;flex:none">
        <span><b>📁 نشاط أرشيفي / مرجعي فقط</b> <small class="muted">(لأنشطة سابقة منتهية — يُغلق التحصيل بالخزينة ويسمح بالتوثيق خارج الصندوق فقط)</small></span>
      </label>
    </div>

    <div class="form-sec">
      <div class="form-sec-hd"><span id="acfPrTitle">🎫 ٣. ${cfg.prTitle}</span><button type="button" class="btn sm sec" id="acfAddPr">+ إضافة فئة</button></div>
      <div class="act-tbl-wrap">
        <table class="act-tbl">
          <thead><tr>
            <th style="width:26%">اسم الفئة</th>
            <th style="width:17%">التصنيف</th>
            <th style="width:12%">حتى سن</th>
            <th style="width:16%">السعر الكامل</th>
            <th style="width:16%">سعر العضو</th>
            <th class="c" style="width:7%" id="acfSeatTh" data-seatcol ${cfg.showSeat ? '' : 'hidden'}>${cfg.seatLbl}</th>
            <th class="c" style="width:6%">حذف</th>
          </tr></thead>
          <tbody id="acfPrBody">${pr.map(p => actPriceRowHTML(p, cfg.showSeat)).join('')}</tbody>
        </table>
      </div>
    </div>

    <div class="form-sec" id="acfCancelSec" ${cfg.showCancel ? '' : 'hidden'}>
      <div class="form-sec-hd"><span>↩️ ٤. لائحة الاسترداد عند الإلغاء</span><button type="button" class="btn sm sec" id="acfAddPol">+ إضافة شريحة</button></div>
      <div class="act-tbl-wrap">
        <table class="act-tbl" style="min-width:340px">
          <thead><tr>
            <th style="width:45%">قبل الموعد بـ (عدد الأيام)</th>
            <th style="width:45%">نسبة الاسترداد (%)</th>
            <th class="c" style="width:10%">حذف</th>
          </tr></thead>
          <tbody id="acfPolBody">${pol.map(actPolRowHTML).join('')}</tbody>
        </table>
      </div>
    </div>

    <div class="form-sec">
      <div class="form-sec-hd"><span>📝 التفاصيل والبرنامج</span></div>
      <div class="grid2">
        <label class="f"><span id="acfDescLbl">${cfg.descLbl}</span><textarea class="input" name="description" rows="3">${esc(stripArchTag(a.description))}</textarea></label>
        <label class="f"><span id="acfProgLbl">${cfg.progLbl}</span><textarea class="input" name="program" rows="3">${esc((a.program || []).map(x => (x.time ? x.time + ' - ' : '') + (x.text || '')).join('\n'))}</textarea></label>
      </div>
    </div>

    <div id="ferr"></div>
    <div class="acts"><button class="btn gold" type="submit">حفظ</button><button class="btn sec" type="button" data-close>إلغاء</button></div>
  </form>`;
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
    ${s.decision ? kvh('القرار', esc(s.decision.decision_no)) : ''}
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
function sumAdminView() {
  const s = S.season, m = S.sumSum || {}, items = S.sumApps || [], swaps = S.sumSwaps || []; if (!s) return '';
  const st = s.status, by = m.byStatus || {};
  return back('#/season/' + s.id, 'صفحة الموسم') + `<div class="card"><h2>⚙️ ${esc(s.title)} <small class="muted">${esc(s.code)}</small><span class="sp"></span><span class="pill">${esc(st)}</span></h2>
    <div class="tiles" style="grid-template-columns:repeat(3,1fr)">
      <div class="tile"><b>${m.slots || 0}</b><small>خانة (وحدة×فوج)</small></div><div class="tile"><b>${m.applied || 0}</b><small>طلب</small></div>
      <div class="tile"><b>${(by['مؤكد'] || 0) + (by['منتهٍ'] || 0)}</b><small>مؤكد</small></div>
      <div class="tile"><b>${by['بانتظار السداد'] || 0}+${by['احتياطي'] || 0}</b><small>سداد/احتياطي</small></div>
      <div class="tile"><b>${money(m.collected)}</b><small>محصّل</small></div><div class="tile"><b>${money(m.subsidy)}</b><small>دعم</small></div></div>
    ${+m.depositsHeld ? `<div class="muted" style="margin-top:6px">تأمينات محتجزة: ${money(m.depositsHeld)}</div>` : ''}
    <div class="row" style="margin-top:10px">
      ${['مسودة', 'التقديم مفتوح', 'التقديم مقفول'].includes(st) ? '<button class="btn sm sec" data-act="sumEdit">تعديل الموسم والوحدات</button>' : ''}
      ${['مسودة', 'التقديم مقفول'].includes(st) ? '<button class="btn sm" data-act="sumStatus" data-s="التقديم مفتوح">فتح التقديم</button>' : ''}
      ${st === 'التقديم مفتوح' ? '<button class="btn sm" data-act="sumStatus" data-s="التقديم مقفول">قفل التقديم</button>' : ''}
      ${st === 'التقديم مقفول' ? '<button class="btn sm gold" data-act="sumAlloc">التوزيع' + (s.method === 'أسبقية' ? '' : ' بالقرعة') + '</button>' : ''}
      ${st === 'تم التوزيع' ? '<button class="btn sm gold" data-act="sumClose">إقفال الموسم</button>' : ''}
      <button class="btn sm sec" type="button" data-act="sumRepPrint">🖨️ كشف إسكان وتحصيل المصيف</button>
      ${!['منتهٍ', 'ملغى'].includes(st) ? '<button class="btn sm bad" data-act="sumCancelAll">إلغاء الموسم</button>' : ''}</div></div>
  ${swaps.length ? `<div class="card"><h2>🔁 طلبات التبديل</h2>${swaps.map(w => `<div class="kv" style="display:block"><b>${esc(w.kind)}</b> — ${esc(w.from)}${w.to ? ' ⇄ ' + esc(w.to) : ''}${w.to_batch ? ' ← ' + esc(w.to_batch) : ''}${w.to_unit ? ' / ' + esc(w.to_unit) : ''}
      <small class="muted">${esc(w.status)}${w.reason ? ' · ' + esc(w.reason) : ''}</small>
      <div class="row" style="margin-top:4px">${w.kind !== 'تبادل' || w.status === 'وافق الطرف الآخر' ? `<button class="btn sm" data-act="swDecide" data-id="${w.id}" data-v="1">اعتماد</button>` : '<span class="muted">بانتظار موافقة العضو الآخر</span>'}
        <button class="btn sm bad" data-act="swDecide" data-id="${w.id}" data-v="0">رفض</button></div></div>`).join('')}</div>` : ''}
  <div class="card"><h2>📋 الطلبات (${items.length})</h2>${items.map(ap => {
    const ho = (ap.handovers || []).map(h => h.kind);
    return `<div class="kv" style="display:block" data-app="${ap.id}">
      <div class="row"><b style="flex:1">${ap.rank ? '#' + ap.rank + ' ' : ''}${esc(ap.person.full_name)} <small class="muted">${esc(ap.person.job_id || '')} · ${esc(ap.app_no)} · ${ap.family_size} فرد</small></b>${sumPill(ap.status)}</div>
      <div class="muted">${ap.unit ? unitLbl(ap.unit) + ' · ' + esc(ap.batch.name) : ap.reserve_rank ? 'احتياطي رقم ' + ap.reserve_rank : ''}${ap.prior_benefit ? ' · <span class="pill warn">استفاد سابقاً</span>' : ''}${ap.eligible ? '' : ' · <span class="pill warn">سعر كامل</span>'}</div>
      <div class="row" style="margin-top:4px"><span>${+ap.total ? 'المطلوب ' + money(ap.total) + ' · مدفوع ' + money(ap.paid) : ''}${+ap.refunded ? ' · مردود ' + money(ap.refunded) : ''}${+ap.deposit_held ? ' · تأمين ' + money(ap.deposit_held) : ''}</span><span style="flex:1"></span>
        ${['بانتظار السداد', 'مؤكد'].includes(ap.status) && +ap.paid < +ap.total && can('treasury.receipt') ? `<button class="btn sm" data-act="sumPay" data-id="${ap.id}" data-rest="${(+ap.total - +ap.paid).toFixed(2)}">تحصيل</button>` : ''}
        ${ap.status === 'مؤكد' && !ho.length && can('treasury.receipt') ? `<button class="btn sm sec" data-act="sumHand" data-k="تسليم" data-id="${ap.id}">محضر تسليم</button>` : ''}
        ${ho.includes('تسليم') && !ho.includes('استلام') && can('treasury.receipt') ? `<button class="btn sm sec" data-act="sumHand" data-k="استلام" data-id="${ap.id}">محضر استلام</button>` : ''}
        ${['بانتظار السداد', 'مؤكد'].includes(ap.status) && !ho.length ? `<button class="btn sm sec" data-act="sumSwapAdm" data-id="${ap.id}">تبديل</button>` : ''}
        ${['بانتظار السداد', 'مؤكد', 'احتياطي'].includes(ap.status) && !ho.length ? `<button class="btn sm bad" data-act="sumApol" data-id="${ap.id}">اعتذار</button>` : ''}</div></div>`; }).join('') || '<div class="empty">لا طلبات بعد</div>'}</div>`;
}
function seasonForm(s) {
  s = s || {}; const locked = (S.sumApps || []).length > 0;
  const decs = (S.decOpts || []).map(d => `<option value="${d.id}" ${d.id === s.decision_id ? 'selected' : ''}>${esc(d.decision_no)} — ${esc(d.text.slice(0, 50))}</option>`).join('');
  const pol = s.cancel_policy || [{ days_before: 14, refund_pct: 100 }, { days_before: 7, refund_pct: 50 }, { days_before: 0, refund_pct: 0 }];
  const bl = (s.batches || []).map(b => `${b.name} | ${b.start_date} | ${b.end_date}`).join('\n');
  const ul = (s.resorts || []).flatMap(r => r.units.map(u => [r.name, r.owner_party || '', u.code, u.unit_type, u.beds, +u.full_price, +u.member_price, +u.deposit, +u.owner_cost].join(' | '))).join('\n');
  return `<h3>${s.id ? 'تعديل الموسم' : 'موسم جديد'}</h3><form id="ssf">
    <div class="grid2"><label class="f"><span>العنوان</span><input class="input" name="title" value="${esc(s.title || 'مصيف ' + (new Date().getFullYear() + 1))}" required></label>
      <label class="f"><span>السنة</span><input class="input" name="year" inputmode="numeric" value="${esc(s.year || new Date().getFullYear() + 1)}" required></label></div>
    <div class="grid2"><label class="f"><span>طريقة التوزيع (قرار الموسم)</span><select class="input" name="method">${options(['قرعة', 'أسبقية', 'أولوية لمن لم يستفد'], s.method || 'قرعة', false)}</select></label>
      <label class="f"><span>«لم يستفد» خلال (سنة)</span><input class="input" name="lookback_years" inputmode="numeric" value="${esc(s.lookback_years ?? 2)}"></label></div>
    <div class="grid2"><label class="f"><span>آخر موعد للتقديم</span><input class="input" type="date" name="apply_close" value="${esc(String(s.apply_close || '').slice(0, 10))}"></label>
      <label class="f"><span>عدد التفضيلات</span><input class="input" name="max_prefs" inputmode="numeric" value="${esc(s.max_prefs || 3)}"></label></div>
    <div class="grid2"><label class="f"><span>مهلة السداد بعد القبول (ساعة)</span><input class="input" name="hold_hours" inputmode="numeric" value="${esc(s.hold_hours || 72)}"></label>
      <label class="f"><span>قرار المجلس</span><select class="input" name="decision_id"><option value="">— اختر —</option>${decs}</select></label></div>
    <label class="f"><span>الأفواج — سطر لكل فوج: الاسم | من | إلى ${locked ? '<small class="muted">(فيه طلبات: لا تحذف أفواجاً)</small>' : ''}</span>
      <textarea class="input" name="batches" rows="3" placeholder="الفوج الأول | 2027-07-01 | 2027-07-07" ${locked ? 'readonly' : ''}>${esc(bl)}</textarea></label>
    <label class="f"><span>الوحدات — سطر لكل وحدة: المصيف | المالك/الشركة | رقم الوحدة | النوع | السراير | السعر الكامل | سعر المستحق | التأمين | تكلفة المالك</span>
      <textarea class="input" name="units" rows="5" placeholder="رأس البر | شركة كذا | A1 | شقة | 5 | 3000 | 1200 | 500 | 2500">${esc(ul)}</textarea></label>
    <b>الاسترداد عند الاعتذار</b>
    ${pol.map(x => `<div class="row" data-pol style="margin:4px 0"><span>قبل الفوج بـ</span><input class="input" style="width:70px" name="days" value="${x.days_before}"><span>يوم ⇐</span>
      <input class="input" style="width:70px" name="pct" value="${x.refund_pct}"><span>%</span></div>`).join('')}
    <div id="ferr"></div><div class="acts"><button class="btn" type="submit">حفظ</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`;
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
    ${kvh('تاريخ الواقعة', dt(g.event_date))}${kvh('المبلغ', g.amount ? money(g.amount) : '<span class="muted">يحدده المجلس</span>')}
    ${docs.length ? `<div style="margin-top:6px"><b>المستندات</b> ${admin && ['مقدَّم', 'ناقص مستندات', 'مستوفى'].includes(g.status) && can('grants.review')
      ? `<form data-docs="${g.id}">${docs.map((d, i) => `<label class="row"><input type="checkbox" name="d${i}" ${d.received ? 'checked' : ''}> ${esc(d.name)}</label>`).join('')}
         <button class="btn sm" style="margin-top:4px">حفظ المراجعة</button></form>`
      : docs.map(d => `<div>${d.received ? '✅' : '⏳'} ${esc(d.name)}</div>`).join('')}</div>` : ''}
    ${g.status === 'ناقص مستندات' && !admin ? '<div class="alert warn">سلّم أصل المستندات الناقصة لمكتب النقابة.</div>' : ''}
    ${g.reject_reason ? `<div class="alert bad">سبب الرفض: ${esc(g.reject_reason)}</div>` : ''}
    ${g.cheque ? kvh('الشيك', `${esc(g.cheque.cheque_no || 'بدون رقم')} — ${dt(g.cheque.issue_date)}`) : ''}
    ${g.decision ? kvh('القرار', esc(g.decision.decision_no)) : ''}${g.exception_note ? kvh('استثناء', esc(g.exception_note)) : ''}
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
function grantsView() {
  const types = S.grtTypes || [], my = S.grtMy || [], fam = (S.me.profile && S.me.profile.family) || [];
  return `${S.grtElig === false ? '<div class="alert warn">المنح لأعضاء النقابة العامة النشطين.</div>' : ''}
  ${S.grtIsBoard ? '<div class="alert ok" style="margin-bottom:10px">🏛️ <b>عضو مجلس إدارة:</b> تُطبَّق عليك فئة أعضاء مجلس الإدارة تلقائياً.</div>' : ''}
  <div class="card"><h2>📝 تقديم طلب منحة</h2><form id="gaf">
    <div class="grid2">
      <label class="f"><span>نوع المنحة</span><select class="input" name="type">${types.map(t => `<option value="${t.code}">${esc(t.name)}</option>`).join('')}</select></label>
      <label class="f"><span>تاريخ الواقعة</span><input class="input" type="date" name="event_date" required></label>
    </div>
    <label class="f"><span>المستفيد / صاحب الواقعة</span><select class="input" name="who"><option value="self" data-rel="العضو">أنا (العضو نفسه)</option>
      ${fam.map(f => `<option value="${f.id}" data-rel="${esc(f.relation)}">${esc(f.full_name)} (${esc(f.relation)})</option>`).join('')}<option value="other">شخص آخر من الأسرة (اكتب اسمه وصلته)</option></select></label>
    <div class="grid2" id="gother" hidden><input class="input" name="subject_name" placeholder="الاسم بالكامل"><select class="input" name="subject_relation">${options(['أب', 'أم', 'زوج', 'زوجة', 'ابن', 'ابنة'], '', false)}</select></div>
    <div id="grtAmtBox" style="margin:8px 0"></div>
    <div id="gdocs"></div>
    <label class="f" style="margin-top:6px"><span>ملاحظات</span><input class="input" name="notes" placeholder="أي تفاصيل إضافية (اختياري)"></label>
    <div id="ferr"></div><button class="btn gold block" type="submit">تقديم طلب المنحة</button></form></div>
  <h3 style="margin:14px 4px 6px">طلباتي السابقة</h3>${my.map(g => grantCard(g, false)).join('') || '<div class="card empty">لا طلبات</div>'}`;
}
function grantsAdminView() {
  const c = S.grtCounts || {}, f = S.grtF || {};
  const allRates = (S.grtTypes || []).flatMap(t => (t.rates || []).map(r => ({ ...r, type_name: t.name, type_code: t.code })));
  return `<div class="subtabs">${[['', '📂 المفتوحة'], ['مقدَّم', '🆕 جديد'], ['ناقص مستندات', '⚠️ ناقص مستندات'], ['مستوفى', '📋 جاهز للاعتماد'], ['معتمد', '🧾 معتمد للصرف'], ['مصروف', '✅ مصروف'], ['مرفوض', '✕ مرفوض']]
      .map(([s, t]) => `<button data-gst="${s}" class="${(f.status || '') === s ? 'on' : ''}">${t}${s && c[s] ? `<span class="st-cnt">${numAr(c[s])}</span>` : ''}</button>`).join('')}</div>
    <div class="card row">
      <div style="flex:1;min-width:200px"><b>🎁 إدارة طلبات واستخراج المنح الاجتماعية</b></div>
      ${can('grants.review') ? '<button class="btn gold" data-act="grtStaffNew">+ إنشاء طلب استخراج منحة</button>' : ''}
      <button class="btn sec" type="button" data-act="grtRepPrint">🖨️ سجل المنح</button>
      ${can('treasury.cheque.issue') || can('finance.view') ? '<a class="btn sec" href="#/payreqs" style="text-decoration:none">🧾 طابور الشيكات</a>' : ''}
    </div>
    ${(S.grtList || []).map(g => grantCard(g, true)).join('') || '<div class="card empty">لا توجد طلبات منح في هذا التصنيف حالياً</div>'}
    ${can('grants.approve') ? `<div class="card">
      <div class="row" style="align-items:center;margin-bottom:8px">
        <div><h2 style="margin:0">💰 فئات ومبالغ المنح المرنة (قابلة للتعديل في أي وقت)</h2>
        </div>
        <span class="sp"></span>
        <button class="btn sm gold" data-act="grtRate">⚙️ + إضافة / تعديل فئة منحة</button>
      </div>
      ${allRates.map(r => `<div class="kv" style="align-items:center">
        <div><b>${esc(r.type_name)}</b> — <span class="pill">${esc(r.relation || 'افتراضي / درجة أولى')}</span>
          <small class="muted">سارية من ${dt(r.valid_from)}${r.notes ? ' · ' + esc(r.notes) : ''}</small></div>
        <div class="row" style="gap:8px;align-items:center"><b style="color:var(--brand)">${money(r.amount)} ج.م</b>
          <button class="btn sm bad" data-grtdel="${r.id}" title="حذف هذه الفئة">🗑️</button></div>
      </div>`).join('') || '<div class="empty">لا فئات مسجّلة</div>'}
    </div>` : ''}`;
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
  const offers = (S.devOffers || []).filter(f => cats.includes(f.category || 'أجهزة') && (f.status === 'الطلب مفتوح' || f.myOrders.length));
  return `
  ${offers.map(f => `<div class="card"><h2>${f.category === 'عمرة' || f.category === 'حج' ? '🕋' : '🛒'} ${esc(f.title)}<span class="sp"></span><span class="pill">${esc(f.status)}</span></h2>
      <div class="muted">${esc(f.supplier)}${f.contact ? ' · ' + esc(f.contact) : ''}${f.order_close ? ' · آخر حجز ' + dt(f.order_close) : ''}</div>
      ${f.notes ? `<div style="margin-top:6px">${esc(f.notes)}</div>` : ''}
      ${f.items.map(i => `<div class="kv" style="display:block"><div class="row"><b style="flex:1">${esc(i.name)}</b><b>${money(i.offer_price)}</b></div>
        <div class="muted">${i.market_price ? 'سعر السوق ' + Number(i.market_price).toLocaleString('ar-EG') + ' · ' : ''}تقسيط حتى ${i.max_months} شهر${i.left !== null && i.left !== undefined ? ' · متبقي ' + i.left : ''}${i.notes ? ' · ' + esc(i.notes) : ''}</div>
        ${f.status === 'الطلب مفتوح' && !f.myOrders.some(o => o.item_id === i.id) && (i.left === null || i.left === undefined || i.left > 0) ? `<form class="row" data-devorder="${i.id}" style="margin-top:4px">
          ${trip ? '<input class="input" name="travelers" inputmode="numeric" value="1" style="width:56px" title="عدد المسافرين">' : ''}
          <select class="input" name="method" style="flex:1"><option>تقسيط</option><option>كاش</option></select>
          <select class="input" name="months" style="flex:1">${Array.from({ length: i.max_months }, (_, k) => i.max_months - k).map(m => `<option value="${m}">${m} شهر</option>`).join('')}</select>
          <button class="btn sm">احجز</button></form>` : ''}</div>`).join('')}
      ${f.myOrders.length ? '<b style="display:block;margin-top:8px">حجوزاتي</b>' + f.myOrders.map(o => devOrderCard(o, false)).join('') : ''}</div>`).join('') || '<div class="card empty">لا توجد عروض حالياً</div>'}`;
}
function devAdminView() {
  const f = S.devOffer;
  return `<div class="card"><button class="btn" data-act="devNew">+ عرض جديد</button></div>
    ${(S.devOffers || []).map(o => `<div class="card" ${f && f.id === o.id ? 'style="outline:2px solid var(--brand)"' : ''}><h2>🛒 ${esc(o.title)}<span class="sp"></span><span class="pill">${esc(o.status)}</span></h2>
      <div class="muted">${esc(o.category || 'أجهزة')} · ${esc(o.supplier)} · ${o.items.length} صنف · ${o.orderCount} حجز</div>
      <div class="row" style="margin-top:8px"><button class="btn sm sec" data-act="devOrders" data-id="${o.id}">الحجوزات</button>
        <button class="btn sm sec" data-act="devEdit" data-id="${o.id}">تعديل</button>
        ${o.status === 'مسودة' || o.status === 'الطلب مقفول' ? `<button class="btn sm" data-act="devStatus" data-s="الطلب مفتوح" data-id="${o.id}">فتح الحجز</button>` : ''}
        ${o.status === 'الطلب مفتوح' ? `<button class="btn sm" data-act="devStatus" data-s="الطلب مقفول" data-id="${o.id}">قفل الحجز</button>` : ''}
        ${o.status === 'الطلب مقفول' ? `<button class="btn sm sec" data-act="devStatus" data-s="منتهٍ" data-id="${o.id}">إنهاء</button>` : ''}</div></div>`).join('')}
    ${f ? `<div class="card"><h2>📋 حجوزات: ${esc(f.title)} (${(S.devOrders || []).length})</h2>${(S.devOrders || []).map(o => devOrderCard(o, true)).join('') || '<div class="empty">لا حجوزات</div>'}</div>` : ''}`;
}
function devOfferForm(o) {
  o = o || {};
  const il = (o.items || []).map(i => [i.name, i.offer_price, i.market_price ?? '', i.max_months, i.stock ?? '', i.notes ?? ''].join(' | ')).join('\n');
  return `<h3>${o.id ? 'تعديل العرض' : 'عرض جديد'}</h3><form id="dof">
    <div class="grid2"><label class="f"><span>النوع</span><select class="input" name="category">${options(['أجهزة', 'عمرة', 'حج'], o.category || 'أجهزة', false)}</select></label>
      <label class="f"><span>العنوان</span><input class="input" name="title" value="${esc(o.title)}" required></label></div>
    <div class="grid2"><label class="f"><span>المورد / شركة السياحة</span><input class="input" name="supplier" value="${esc(o.supplier)}" required></label>
      <label class="f"><span>التواصل</span><input class="input" name="contact" value="${esc(o.contact)}"></label></div>
    <label class="f"><span>آخر موعد للحجز</span><input class="input" type="date" name="order_close" value="${esc(o.order_close || '')}"></label>
    <label class="f"><span>تفاصيل/شروط العرض</span><textarea class="input" name="notes" rows="2">${esc(o.notes)}</textarea></label>
    <label class="f"><span>الأصناف/الباقات — سطر لكل واحد: الاسم | السعر | سعر السوق | أقصى شهور تقسيط | الكمية أو المقاعد | التفاصيل</span>
      <textarea class="input" name="items" rows="4" placeholder="غسالة 8 كيلو | 6500 | 7000 | 10 | |">${esc(il)}</textarea></label>
    <div id="ferr"></div><div class="acts"><button class="btn" type="submit">حفظ</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`;
}

// ───────── حزمة التقارير حسب الجهة ─────────
const PACK_SECTIONS = [['fs', 'القوائم المالية (المركز المالي والإيرادات والمصروفات)'], ['tb', 'ميزان المراجعة'], ['bud', 'الموازنة التقديرية مقابل الفعلي'],
  ['bank', 'مذكرة مطابقة البنك'], ['adv', 'العُهد والسلف المفتوحة'], ['grt', 'سجل المنح المنصرفة'], ['dec', 'متابعة تنفيذ قرارات المجلس'], ['ben', 'المزايا والدعم النقابي'], ['dues', 'تحويلات النقابة العامة (حصة الاشتراكات)']];
const PACK_PRESETS = {
  'جهة رقابية': ['fs', 'tb', 'bank', 'adv', 'grt', 'bud', 'dues'],
  'مجلس الإدارة': ['fs', 'bud', 'bank', 'adv', 'dec', 'ben'],
  'الجمعية العمومية': ['fs', 'bud', 'ben', 'dec'],
  'النقابة العامة': ['fs', 'tb', 'bud', 'dues'],
};
async function buildReportPack(o) {
  const yr = o.year || new Date().getFullYear(), from = `${yr}-01-01`, to = `${yr}-12-31`;
  const need = new Set(o.order);
  const want = (k, fn) => need.has(k) || (k === 'tb' && need.has('fs')) ? fn() : null;
  const [tb, ac, bud, bank, adv, grt, dec, ben, dues] = await Promise.all([
    want('tb', () => call('FIN_TRIAL_BALANCE', { from, to })), need.has('fs') && !S.accts ? call('FIN_ACCOUNTS') : null,
    want('bud', () => call('REP_BUDGET', { year: String(yr) })), want('bank', () => call('BANK_RECON', {})),
    want('adv', () => call('FIN_SETTLEMENTS')), want('grt', () => call('GRT_LIST', {})),
    want('dec', () => call('GOV_LIST_DECISIONS', {})), want('ben', () => call('BEN_REPORT', { year: yr })), want('dues', () => call('DUES_STATUS'))]);
  const chk = (r, t) => { if (r && !r.success) throw new Error(`${t}: ${r.message}`); return r; };
  if (ac && ac.success) S.accts = ac.items;
  const parts = [];
  for (const k of o.order) {
    const t = (PACK_SECTIONS.find(x => x[0] === k) || [k, k])[1];
    if (k === 'fs') { S.trial = chk(tb, t); parts.push([t, financialStatementsReportHTML(tb)]); }
    if (k === 'tb') { S.trial = chk(tb, t); parts.push([t, trialBalanceReportHTML(tb)]); }
    if (k === 'bud') { S.bud = chk(bud, t).report; parts.push([t, budgetReportHTML(bud.report)]); }
    if (k === 'bank') { S.recon = chk(bank, t).recon; parts.push([t, bankReconReportHTML(bank.recon)]); }
    if (k === 'adv') { S.openAdv = chk(adv, t).open; parts.push([t, openAdvancesReportHTML(adv.open || [])]); }
    if (k === 'grt') { S.grtList = chk(grt, t).items; parts.push([t, grantsRegisterReportHTML(grt.items)]); }
    if (k === 'dec') { chk(dec, t); S.decisions = dec.items; S.decSummary = dec.summary || {}; parts.push([t, decisionsExecReportHTML(dec.items, dec.summary)]); }
    if (k === 'ben') { S.benRep = chk(ben, t).report; parts.push([t, benefitsSummaryReportHTML(ben.report)]); }
    if (k === 'dues') { chk(dues, t); parts.push([t, duesReportHTML(dues.status, dues.recon)]); }
  }
  const cover = erpDoc({
    kind: 'حزمة تقارير رسمية', code: 'PACK',
    refLbl: 'رقم الحزمة', refNo: o.pack_no, date: String(o.issued_at || '').slice(0, 10) || undefined,
    ctrl: [['الجهة', o.audience], ['السنة المالية', String(yr)], ['عدد الأقسام', numAr(parts.length)]],
    title: `حزمة التقارير المقدمة إلى ${esc(o.addressee || o.audience)}`, sub: `عن السنة المالية ${esc(yr)} (${dt(from)} — ${dt(to)})`,
    sigs: o.signatories, sigCols: govMinutesSigs,
    body: `<div class="ed-box"><b>محتويات الحزمة</b><ol class="pack-toc">${parts.map(([t], i) => `<li><span>${esc(t)}</span><b>القسم ${numAr(i + 1)}</b></li>`).join('')}</ol></div>
      ${o.notes ? `<div class="ed-box">${esc(o.notes)}</div>` : ''}
      <div class="ed-box" style="font-size:12px;color:#475569">كل قسم صادر من سجلات المنظومة المعتمدة (قيود مرحّلة متوازنة) في تاريخ إصدار الحزمة، ومرقّم برقم الحزمة للرجوع والتحقق.</div>`,
  });
  return [cover, ...parts.map(x => x[1])].join('<div class="pack-break"></div>');
}

// ───────── مركز التقارير والكشوف الرسمية المعتمدة ─────────
function reportsView() {
  const r = S.rep; if (!r) return '<div class="spin"></div>';
  const m = r.members, b = r.benefits, f = r.finance, num = v => Number(v || 0).toLocaleString('ar-EG');
  const kv2 = o => Object.entries(o || {}).sort((x, y) => y[1] - x[1]).map(([k, v]) => kvh(esc(k), num(v))).join('');
  const cards = [
    ['gold', '📦', 'حزمة التقارير حسب الجهة', 'ملف واحد مرقّم لجهة محددة (رقابية / مجلس الإدارة / الجمعية العمومية / النقابة العامة) بغلاف وفهرس وتوقيعات، يجمع التقارير المعتمدة التي تختارها.', '<button class="btn sm gold" type="button" data-act="hubPack">📦 إعداد حزمة</button> <button class="btn sm sec" type="button" data-act="hubPackLog">🗂️ سجل الحزم</button>', can('finance.view') || can('reports.view')],
    ['gold', '🏦', 'كشف حساب العمليات والشيكات', 'حركة البنك والخزينة بالرصيد المتحرك بعد كل عملية وسجل الشيكات الصادرة والمنصرفة والمعلّقة.', '<button class="btn sm gold" type="button" data-act="opsRepOpen">🖨️ استخراج الكشف</button>', can('finance.view') || can('reports.view')],
    ['gold', '🧾', 'تقرير تسوية سلفة عهدة (مفردة / مجمّعة)', 'كشف رسمي ببنود الصرف المسوّاة والحسابات المحاسبية والشيكات المجمّعة والمبالغ المتبقية وطريقة معالجتها.', '<button class="btn sm gold" type="button" data-act="stlRepPick">🖨️ اختيار تسوية وطباعتها</button>', can('finance.view') || can('reports.view')],
    ['ok', '🏛️', 'تقرير الجمعية العمومية (نقابة عامة)', 'كشف أعضاء الجمعية العمومية (نقابة عامة · نشط) ببيان عددي حسب النوع وجهة العمل وأعضاء المجلس.', '<button class="btn sm" type="button" data-act="gaRepPrint">🖨️ استخراج الكشف</button>', can('profile.view') || can('reports.view') || can('governance.view')],
    ['', '📑', 'الميزانية العمومية والحساب الختامي', 'قائمة المركز المالي وقائمة الإيرادات والمصروفات المقارنة وميزان المراجعة بالمجاميع والأرصدة.', '<button class="btn sm" type="button" data-act="hubFsPrint">🖨️ الميزانية</button><button class="btn sm sec" type="button" data-act="hubTbPrint">⚖️ الميزان</button>', can('finance.view') || can('reports.view')],
    ['', '🎯', 'الموازنة التقديرية ومتابعة الانحرافات', 'مقارنة الاعتمادات التقديرية السنوية بالمحقق الفعلي ونسب التنفيذ والوفورات والتجاوزات.', '<button class="btn sm" type="button" data-act="hubBudPrint">🖨️ طباعة الموازنة</button>', can('finance.view') || can('reports.view')],
    ['', '🏦', 'مذكرة مطابقة وتسوية البنك المعتمدة', 'مذكرة التسوية البنكية الرسمية شاملة الشيكات الصادرة لم تُقدم للصرف والإيداعات بالطريق.', '<button class="btn sm" type="button" data-act="hubBankPrint">🖨️ مذكرة التسوية</button>', can('finance.view')],
    ['gold', '🚌', 'كشوف حجز الرحلات والمشتركين والدفع', 'كشف الاشتراكات والتحصيل المالي وأرقام الإيصالات وكشف تسكين الأتوبيس وتفقد المشرف.', '<button class="btn sm gold" type="button" data-act="hubTripPick">🖨️ اختيار رحلة / نشاط</button>', can('activities.manage') || can('reports.view') || can('finance.view')],
    ['', '🎁', 'سجل المنح الاجتماعية المنصرفة', 'تقرير تحليلي وتفصيلي بالمنح الاجتماعية حسب النوع والمستفيدين وأرقام الشيكات الصادرة.', '<button class="btn sm" type="button" data-act="hubGrtPrint">🖨️ سجل المنح</button>', canGrtAdmin() || can('reports.view')],
    ['', '⚖️', 'متابعة تنفيذ قرارات مجلس الإدارة', 'موقف تنفيذ القرارات والاعتمادات المالية والمنصرف الفعلي مقابل السقوف المعتمدة.', '<button class="btn sm" type="button" data-act="hubDecPrint">🖨️ تقرير القرارات</button>', can('governance.view') || can('governance.manage') || can('reports.view')],
    ['ok', '🏅', 'عدالة توزيع المزايا والدعم النقابي', 'بيان شامل للمزايا الممنوحة للأعضاء حسب البند والسنة ومزايا أعضاء مجلس الإدارة بشفافية.', '<button class="btn sm" type="button" data-act="hubBenPrint">🖨️ تقرير المزايا</button>', can('benefits.view') || can('reports.view')],
    ['', '🧾', 'بيان العُهد والسلف المفتوحة وأعمارها', 'حصر رقابي بجميع شيكات العُهد المفتوحة تحت التسوية وأعمارها الزمنية (+٣٠ / +٩٠ يوماً).', '<button class="btn sm" type="button" data-act="hubAdvPrint">🖨️ العهد المفتوحة</button>', can('finance.view') || can('reports.view')],
    ['', '📈', 'التقرير التنفيذي والمالي الشامل', 'ملخص الإدارة العليا لمؤشرات العضوية والموقف المالي والمزايا والأنشطة عن السنة المختارة.', '<button class="btn sm" type="button" data-act="repPrint">🖨️ التقرير الشامل</button>', true],
  ].filter(c => c[5]);
  return `<div class="card"><div class="row" style="margin-bottom:8px">
      <div style="flex:1;min-width:220px"><h2 style="margin:0">📑 مركز التقارير والكشوف المؤسسية المعتمدة</h2>
        </div>
      <form id="repf" class="row"><select class="input" name="year"><option value="">كل السنوات</option>
        ${(r.years || []).map(y => `<option ${String(y) === String(r.year) ? 'selected' : ''}>${y}</option>`).join('')}</select><button class="btn">تحديث السنة</button></form>
    </div></div>
    <div class="rep-hub">${cards.map(([cls, ic, ttl, desc, btns]) => `<div class="rep-card ${cls}">
      <div class="rep-card-hd"><div class="rep-ic">${ic}</div><h3>${ttl}</h3></div>
      <p>${desc}</p>
      <div class="rep-card-ft">${btns}</div>
    </div>`).join('')}</div>
    <div class="tiles" style="grid-template-columns:repeat(auto-fit,minmax(190px,1fr));margin-bottom:14px">
      <div class="tile"><i>⬆️</i><b>${money(f.revenue)}</b><small>الإيرادات</small></div>
      <div class="tile"><i>⬇️</i><b>${money(f.expense)}</b><small>المصروفات</small></div>
      <div class="tile"><i>🎁</i><b>${money(b.total)}</b><small>المزايا (${num(b.people)} مستفيد)</small></div>
      <div class="tile"><i>🏦</i><b>${money(f.bank)}</b><small>البنك الدفتري (الآن)</small></div></div>
    <div class="dgrid">
      <div class="card"><h2>👥 الأعضاء (${num(m.total)})</h2><b>التنظيم</b>${kv2(m.byOrg)}<b style="display:block;margin-top:8px">الحالة</b>${kv2(m.byState)}</div>
      <div class="card"><h2>🎁 المزايا حسب البند</h2>${(b.byCategory || []).map(c => kvh(`${esc(c.category)} <small class="muted">(${num(c.people)})</small>`, money(c.total))).join('') || '<div class="empty">لا شيء</div>'}</div>
      <div class="card"><h2>🎁 المنح</h2>${(r.grants.byType || []).map(g => kvh(`${esc(g.type)} <small class="muted">(${num(g.paid)} مصروفة${g.open ? ' · ' + num(g.open) + ' تحت الإجراء' : ''})</small>`, money(g.amount))).join('') || '<div class="empty">لا طلبات</div>'}</div>
      <div class="card"><h2>🚌 الأنشطة (${(r.activities || []).length})</h2>${(r.activities || []).map(a => `<div class="kv" style="display:block"><div class="row"><b style="flex:1">${esc(a.title)}</b><small class="muted">${esc(a.kind)} · ${dt(a.date)}</small></div>
        <div class="muted">${num(a.people)} مشارك · محصّل ${num(a.collected)} · دعم ${num(a.subsidy)} · مصروفات ${num(a.expenses)}</div></div>`).join('') || '<div class="empty">لا أنشطة</div>'}</div>
      ${(r.summer || []).length ? `<div class="card"><h2>🏖️ المصايف</h2>${r.summer.map(s => kvh(esc(s.title) + ' <small class="muted">' + esc(s.status) + '</small>', `${num(s.applied)} طلب · ${num(s.slots)} خانة · دعم ${num(s.subsidy)}`)).join('')}</div>` : ''}
      <div class="card"><h2>📒 الإيرادات والمصروفات حسب الحساب</h2>${(f.byAccount || []).map(a => kvh(`<small class="muted">${esc(a.code)}</small> ${esc(a.name)} <small class="muted">(${esc(a.type)})</small>`, money(a.amount))).join('')}
        ${kvh('<b>الفائض / (العجز)</b>', `<b>${money(+f.revenue - +f.expense)}</b>`)}${kvh('الخزينة الآن', money(f.cash))}${kvh('عُهد تحت التسوية الآن', money(f.custody))}</div>
    </div>`;
}

// ───────── سجل المزايا ─────────
const KIND_ICON = { 'منحة': '🎁', 'بدل': '💼', 'جائزة': '🏆', 'دعم': '🤝', 'إعفاء': '🎟️', 'خصم': '📚', 'ميزة عينية': '📦' };
// وصف الميزة كما يراه العضو: يُحذف أي مرجع مالي (شيك، قيد، سند، مصروف، خصم مسجّل، أكواد) ويبقى الوصف المفيد
const BEN_FIN_RE = /شيك|قيد|سند|إيصال|مصروف|خصم المسجل|المسجل سابق|بيان دعم|مجمع|XLS|الخزينة|يدوي|\d{5,}/;
function memBenText(x) {
  const parts = cleanDesc([x.basis, x.notes].filter(Boolean).join(' — '), x.category).split(' — ').map(t => t.trim()).filter(t => t && !BEN_FIN_RE.test(t));
  return parts.join(' — ');
}
// طبيعة الميزة: نقدي (صُرف من الصندوق) · عيني (دفعت النقابة ثمنه) · خدمي (توفير بلا صرف)
const BEN_NAT = { 'نقدي': { ic: '💵', t: 'دعم نقدي', c: 'ok' }, 'عيني': { ic: '📦', t: 'دعم عيني', c: 'info' }, 'خدمي': { ic: '🛠️', t: 'خدمة وتوفير', c: 'warn' } };
const benNat = x => x.nature || 'نقدي';
function benefitsBody(b, title, admin) {
  if (!b) return '<div class="spin"></div>';
  S._benItems = sortBenefits(b.items, 'desc');
  const canEdit = !!(admin && can('benefits.manage'));
  const mem = !isStaff() || location.hash.startsWith('#/mybenefits');   // عرض العضو: بلا أرقام شيكات أو مصادر أو ارتباطات مالية
  const nat = {}; (b.items || []).forEach(x => { const n = benNat(x); nat[n] = (nat[n] || 0) + +x.amount; });
  const got = (nat['نقدي'] || 0) + (nat['عيني'] || 0), saved = nat['خدمي'] || 0;
  return `<div class="card"><h2>${title}</h2>${admin ? '<button class="btn sm" style="float:left" data-act="benAdd">+ ميزة مباشرة</button>' : ''}
      <div class="ben-sum">
        ${got || !saved ? `<div class="ben-sum-box"><span>🎁 ما حصلت عليه</span><b>${money(got)} <small>ج</small></b>
          <div class="ben-sum-sub">${['نقدي', 'عيني'].filter(n => nat[n]).map(n => `<span>${BEN_NAT[n].ic} ${BEN_NAT[n].t}: ${money(nat[n])}</span>`).join('')}</div></div>` : ''}
        ${saved ? `<div class="ben-sum-box sv"><span>🛠️ ما وفّرته لك النقابة</span><b>${money(saved)} <small>ج</small></b>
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
              ${x.board_role ? `<span>🏛️ بصفته ${esc(x.board_role)}</span>` : ''}
            </div>
            ${!mem && x.notes && cleanDesc(x.notes, x.category + ' — ' + (x.basis || '')) ? `<div class="ben-notes">${esc(cleanDesc(x.notes, x.category + ' — ' + (x.basis || '')))}</div>` : ''}
          </div>
        </div>
        <div class="ben-side">
          <div class="ben-amt">${money(x.amount)} <small style="font-size:11px;font-weight:700;color:#64748b">ج.م</small></div>
          <div class="ben-acts">
            <button class="btn sm sec" data-act="benView" data-bidx="${idx}" title="عرض التفاصيل الكاملة">👁️ عرض</button>
            ${canEdit && x.source !== 'الكتب' ? `<button class="btn sm gold" data-act="benEdit" data-bidx="${idx}" title="تعديل المبلغ أو البيانات">✏️ تعديل</button>
            <button class="btn sm bad" data-act="benCancel" data-bidx="${idx}" title="حذف / إلغاء الميزة">🗑️ حذف</button>` : ''}
          </div>
        </div>
      </div>`).join('') || '<div class="empty">لا توجد مزايا مسجّلة</div>'}</div>
    </div>`;
}
function benefitsReportView() {
  const r = S.benRep; if (!r) return '<div class="spin"></div>';
  const years = (r.byYear || []).map(y => y.year);
  const cats = r.byCategory || [];
  const maxCat = Math.max(1, ...cats.map(c => +c.total || 0));
  const yrs = r.byYear || [];
  const maxYr = Math.max(1, ...yrs.map(y => +y.total || 0));
  const brd = sortBoard(r.board || []);
  const top = r.top || [];
  const maxTop = Math.max(1, ...top.map(t => +t.total || 0));
  const medal = i => i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : numAr(i + 1);
  return `<div class="card"><form id="byf" class="row" style="flex-wrap:wrap;gap:8px"><select class="input" style="flex:1;min-width:180px" name="year"><option value="">كل السنوات</option>
      ${years.map(y => `<option ${String(y) === String(r.year) ? 'selected' : ''}>${y}</option>`).join('')}</select><button class="btn">عرض</button>
      <button class="btn sec" type="button" data-act="benRepPrint">🖨️ طباعة تقرير المزايا</button>
      <button class="btn sec" type="button" data-act="benRepXls">⬇️ Excel</button></form></div>
    <div class="tiles" style="grid-template-columns:repeat(3,1fr);margin-bottom:14px">
      <div class="tile"><i>🎁</i><b>${money(r.total)}</b><small>إجمالي المزايا (ج.م)</small></div>
      <div class="tile"><i>👥</i><b>${numAr(r.beneficiaries)}</b><small>عدد المستفيدين</small></div>
      <div class="tile"><i>📊</i><b>${r.beneficiaries ? money((+r.total || 0) / r.beneficiaries) : '٠٫٠٠'}</b><small>متوسط نصيب المستفيد</small></div>
    </div>
    <div class="ben-rep-grid">
      <div class="card" style="margin:0"><h2>📊 التوزيع حسب البند</h2>${cats.map(c => {
        const pct = Math.max(3, Math.round(((+c.total || 0) / maxCat) * 100));
        return `<div class="ben-cat-row"><div style="flex:1;min-width:0">
          <div class="row" style="justify-content:space-between;gap:8px"><b>${KIND_ICON[c.kind] || '•'} ${esc(c.category)} <small class="muted">(${numAr(c.people)} مستفيد)</small></b><b style="white-space:nowrap">${money(c.total)}</b></div>
          <div class="ben-cat-bar"><i style="width:${pct}%"></i></div></div></div>`;
      }).join('') || '<div class="empty">لا بيانات</div>'}</div>
      ${!r.year ? `<div class="card" style="margin:0"><h2>📅 التوزيع حسب السنة</h2>${yrs.map(y => {
        const pct = Math.max(3, Math.round(((+y.total || 0) / maxYr) * 100));
        return `<div class="ben-cat-row"><div style="flex:1;min-width:0">
          <div class="row" style="justify-content:space-between;gap:8px"><b>سنة ${esc(y.year)} <small class="muted">(${numAr(y.people)} مستفيد)</small></b><b style="white-space:nowrap">${money(y.total)}</b></div>
          <div class="ben-cat-bar"><i style="width:${pct}%"></i></div></div></div>`;
      }).join('') || '<div class="empty">لا بيانات</div>'}</div>` : ''}
    </div>
    <div class="card"><h2>🏛️ مزايا أعضاء مجلس الإدارة <small class="muted">(${numAr(brd.length)} عضو · بالترتيب المؤسسي)</small></h2>
      <div class="brd-ben-list">${brd.map(b => `<div class="brd-ben-card" data-person="${b.person_id}">
        <div class="brd-ben-hd">
          <div><b>${esc(b.full_name)}</b><div class="muted" style="font-size:12px">${esc(b.role || 'عضو مجلس إدارة سابق')}</div></div>
          <div class="top-ben-amt">${money(b.total)}<small>ج.م</small></div>
        </div>
        <div class="brd-ben-chips">${Object.entries(b.byKind || {}).map(([k, v]) => `<span>${KIND_ICON[k] || '•'} ${esc(k)}: <b>${Number(v).toLocaleString('ar-EG')}</b></span>`).join('')}</div>
      </div>`).join('') || '<div class="empty">لا شيء</div>'}</div>
    </div>
    <div class="card">
      <div class="row" style="justify-content:space-between;flex-wrap:wrap;gap:8px">
        <h2 style="margin:0">🏆 أعلى 20 مستفيداً من مزايا النقابة</h2>
        
      </div>
      <div class="top-ben-grid">${top.map((t, i) => {
        const pct = Math.max(4, Math.round(((+t.total || 0) / maxTop) * 100));
        return `<div class="top-ben-card ${i < 3 ? 'top3' : ''}" data-person="${t.person_id}">
          <div class="top-rank ${i < 3 ? 'r' + (i + 1) : ''}">${medal(i)}</div>
          <div class="top-ben-info">
            <div class="top-ben-name"><b>${esc(t.full_name)}</b>${t.job_id ? `<span class="m-job-pill">${esc(t.job_id)}</span>` : ''}</div>
            <div class="ben-cat-bar" style="margin-top:6px"><i style="width:${pct}%"></i></div>
          </div>
          <div class="top-ben-amt">${money(t.total)}<small>ج.م</small></div>
        </div>`;
      }).join('') || '<div class="empty">لا بيانات</div>'}</div>
    </div>`;
}


// ───────── جدول البيانات (فرز · فلترة · تصدير Excel · طباعة) — جدول على الكمبيوتر وكروت على الموبايل ─────────
const G = {};
const plain = h => String(h ?? '').replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").trim();
function grid(id, cols, rows, o = {}) {
  const st = (S.grid = S.grid || {})[id] = (S.grid || {})[id] || { q: '', sort: null, dir: 1 };
  G[id] = { cols, rows: rows || [], o };
  return `<div class="card grid" id="g-${id}">
    <div class="gbar">${o.title ? `<h2>${o.title}</h2>` : ''}<span class="sp"></span>
      <input class="input gq" data-gq="${id}" value="${esc(st.q)}" placeholder="${esc(o.ph || '🔎 فلترة النتائج…')}">
      <span class="pill gcount" data-gc="${id}"></span>
      <button class="btn sm sec" data-gx="${id}" title="تصدير Excel">⬇️ Excel</button>
      <button class="btn sm sec gprint" data-gp="${id}" title="طباعة">🖨️</button></div>
    <div class="gtw"><table class="gt"><thead><tr>${cols.map((c, i) => `<th data-gs="${id}:${i}" class="${c.num ? 'n' : ''}">${esc(c.t)}${st.sort === i ? (st.dir > 0 ? ' ▲' : ' ▼') : ''}</th>`).join('')}</tr></thead>
    <tbody data-gb="${id}">${gridRows(id)}</tbody>${o.foot ? `<tfoot>${o.foot}</tfoot>` : ''}</table></div></div>`;
}
const isNameCol = c => /^(الاسم|اسم |المستفيد|صاحب العهدة|العضو$)/.test(c.t || '');
const cellRaw = (c, r) => c.raw ? c.raw(r) : plain(c.v(r));
function gridView(id) {
  const g = G[id], st = S.grid[id], q = st.q.trim().toLowerCase();
  const src = q && g.o.searchRows ? g.o.searchRows : g.rows;
  let rows = src.filter(r => !q || g.cols.some(c => String(cellRaw(c, r)).toLowerCase().includes(q)));
  if (st.sort != null) { const c = g.cols[st.sort];
    rows = rows.slice().sort((a, b) => { const x = cellRaw(c, a), y = cellRaw(c, b);
      return (c.num ? (+x || 0) - (+y || 0) : String(x).localeCompare(String(y), 'ar')) * st.dir; }); }
  return rows;
}
function gridRows(id) {
  const g = G[id], st = S.grid[id], rows = gridView(id), searchingAll = !!(st && st.q.trim() && g.o.searchRows);
  setTimeout(() => { const el = document.querySelector(`[data-gc="${id}"]`); if (el) el.textContent = searchingAll ? rows.length.toLocaleString('ar-EG') + ' نتيجة' : rows.length.toLocaleString('ar-EG') + (rows.length !== g.rows.length ? ' من ' + g.rows.length.toLocaleString('ar-EG') : '') + ' سجل'; });
  return rows.map((r, i) => `<tr ${g.o.attr ? g.o.attr(r) : ''}>${g.cols.map(c => `<td data-l="${esc(c.t)}" class="${c.num ? 'n' : isNameCol(c) ? 'nm' : ''}">${c.v(r, i) ?? ''}</td>`).join('')}</tr>`).join('')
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
  const styles = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="#,##0.00"/></numFmts><fonts count="3"><font><sz val="11"/><name val="Arial"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Arial"/></font><font><b/><sz val="14"/><name val="Arial"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF1F3A5F"/></patternFill></fill></fills><borders count="2"><border/><border><left style="thin"><color rgb="FFBBBBBB"/></left><right style="thin"><color rgb="FFBBBBBB"/></right><top style="thin"><color rgb="FFBBBBBB"/></top><bottom style="thin"><color rgb="FFBBBBBB"/></bottom></border></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="5"><xf fontId="0" borderId="1" applyBorder="1"><alignment horizontal="right" vertical="center"/></xf><xf fontId="1" fillId="2" borderId="1" applyFont="1" applyFill="1" applyBorder="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf><xf fontId="0" borderId="1" applyBorder="1"/><xf numFmtId="164" fontId="0" borderId="1" applyNumberFormat="1" applyBorder="1"><alignment horizontal="right"/></xf><xf fontId="2" applyFont="1"/></cellXfs></styleSheet>`;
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
const BM_GROUPS = [
  { g: 'مبالغ منصرفة من صندوق النقابة', cols: [['وفاة', ['منحة وفاة']], ['زواج', ['منحة زواج']], ['وجبة', ['دعم وجبات / إفطار']], ['مسابقة', ['جائزة مسابقة', 'جوائز نقدية']], ['رحلة', ['دعم رحلة']], ['تذاكر', ['دعم تذاكر']], ['زيارة', ['دعم زيارة']]] },
  { g: 'خدمات خارج الصندوق', cols: [['كتب', ['خصم كتب دراسية']], ['فودافون', ['دعم فودافون']], ['إقرار', ['إقرار ذمة مالية']]] },
  { g: 'مجلس الإدارة', cols: [['بدلات المجلس', ['بدل جلسات', 'بدل انتقال', 'بدل ضيافة']]] }
];
const BM_KNOWN = new Set(BM_GROUPS.flatMap(g => g.cols.flatMap(c => c[1])));
const BM_FLAT = BM_GROUPS.flatMap(g => g.cols.map(c => ({ g: g.g, t: c[0], cats: c[1] }))).concat([{ g: 'أخرى', t: 'أخرى', cats: null }]);
const bmVal = (r, c) => c.cats ? c.cats.reduce((a, k) => a + (+(r.cats || {})[k] || 0), 0) : Object.entries(r.cats || {}).reduce((a, [k, v]) => a + (BM_KNOWN.has(k) ? 0 : +v || 0), 0);
const bmSeg = r => r.state === 'وفاة' ? 'death' : r.state === 'معاش' ? 'pension' : r.union_org === 'نقابة مستقلة' ? 'indep' : r.union_org === 'النقابة العامة' ? 'gen' : 'other';
const BM_SEGS = [['all', 'الكل'], ['gen', 'النقابة العامة'], ['indep', 'النقابة المستقلة'], ['pension', 'المعاشات'], ['death', 'الوفاة']];
const bmF = v => v ? Number(v).toLocaleString('ar-EG', { maximumFractionDigits: 2 }) : '<span class="bm-z">·</span>';
function bmState() { return S.bm = S.bm || { seg: 'all', q: '', wp: '', min: '', sort: 'total', dir: -1, from: '', to: '' }; }
function bmRows() {
  const st = bmState(), q = st.q.trim().toLowerCase(), data = (S.bmData || []);
  let rows = data.filter(r => (st.seg === 'all' || bmSeg(r) === st.seg) && (!st.wp || r.workplace === st.wp) && (!st.min || r.total >= +st.min)
    && (!q || [r.name, r.job_id, r.workplace].some(v => String(v || '').toLowerCase().includes(q))));
  const k = st.sort, d = st.dir;
  const keyf = r => k === 'total' ? +r.total : k === 'name' ? r.name : k === 'job' ? +r.job_id || 0 : k === 'wp' ? r.workplace || '' : bmVal(r, BM_FLAT[+k.slice(1)]);
  rows = rows.slice().sort((a, b) => { const x = keyf(a), y = keyf(b); return (typeof x === 'string' ? x.localeCompare(y, 'ar') : x - y) * d; });
  return rows;
}
function bmTable(rows) {
  const st = bmState(), th = (key, t, cls = '', rs = '') => `<th class="${cls}" ${rs ? 'rowspan="2"' : ''} data-bms="${key}">${esc(t)}${st.sort === key ? (st.dir > 0 ? ' ▲' : ' ▼') : ''}</th>`;
  const tot = BM_FLAT.map(c => rows.reduce((a, r) => a + bmVal(r, c), 0)), grand = rows.reduce((a, r) => a + (+r.total || 0), 0);
  const gh = BM_GROUPS.map(g => `<th colspan="${g.cols.length}" class="bm-g">${esc(g.g)}</th>`).join('') + `<th class="bm-g">أخرى</th>`;
  return `<table class="bm-t"><thead><tr><th rowspan="2" class="c">م</th>${th('job', 'الرقم', '', 1)}${th('name', 'الاسم', 'bm-name', 1)}${th('wp', 'الجهة / السنترال', '', 1)}<th rowspan="2">الحالة</th>${gh}<th rowspan="2" data-bms="total" class="bm-tot">${'الإجمالي' + (st.sort === 'total' ? (st.dir > 0 ? ' ▲' : ' ▼') : '')}</th></tr>
    <tr>${BM_FLAT.map((c, i) => th('c' + i, c.t, 'n')).join('')}</tr></thead>
    <tbody>${rows.map((r, i) => `<tr data-person="${r.person_id}"><td class="c">${numAr(i + 1)}</td><td>${esc(r.job_id)}</td><td class="bm-name">${esc(r.name)}</td><td>${esc(r.workplace || '')}</td><td><span class="pill ${r.state === 'نشط' ? 'ok' : ''}">${esc(r.state || '')}</span></td>${BM_FLAT.map(c => `<td class="n">${bmF(bmVal(r, c))}</td>`).join('')}<td class="n bm-tot"><b>${bmF(r.total)}</b></td></tr>`).join('') || `<tr><td colspan="${6 + BM_FLAT.length}" class="c">لا نتائج مطابقة</td></tr>`}</tbody>
    <tfoot><tr><td colspan="5"><b>الإجمالي (${numAr(rows.length)} عضو)</b></td>${tot.map(v => `<td class="n"><b>${bmF(v)}</b></td>`).join('')}<td class="n bm-tot"><b>${bmF(grand)}</b></td></tr></tfoot></table>`;
}
function benMatrixView() {
  const st = bmState(), data = S.bmData || [];
  const segCount = k => data.filter(r => k === 'all' || bmSeg(r) === k).length;
  const wps = [...new Set(data.map(r => r.workplace).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ar'));
  const rows = bmRows(), grand = rows.reduce((a, r) => a + (+r.total || 0), 0);
  return `<div class="card" id="bmwrap">
    <div class="row" style="flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:10px"><h2 style="margin:0;flex:1">📊 كشف الدعم والخدمات المقدمة للعاملين</h2>
      <button class="btn sm sec" data-act="bmXls">⬇️ Excel</button><button class="btn sm gold" data-act="bmPrint">🖨️ طباعة (أفقي A4)</button></div>
    <div class="bm-tabs">${BM_SEGS.map(([k, t]) => `<button type="button" class="bm-tab ${st.seg === k ? 'on' : ''}" data-bmseg="${k}">${t} <small>${numAr(segCount(k))}</small></button>`).join('')}</div>
    <div class="bm-filters">
      <label class="bm-f bm-f2"><span>بحث</span><input class="input" id="bmq" placeholder="الاسم / الرقم الوظيفي / الجهة" value="${esc(st.q)}"></label>
      <label class="bm-f"><span>الجهة</span><select class="input" id="bmwp"><option value="">كل الجهات</option>${wps.map(w => `<option ${w === st.wp ? 'selected' : ''}>${esc(w)}</option>`).join('')}</select></label>
      <label class="bm-f"><span>حد أدنى للإجمالي</span><input class="input" id="bmmin" type="number" min="0" placeholder="0" value="${esc(st.min)}"></label>
      <label class="bm-f"><span>من تاريخ</span><input class="input" id="bmfrom" type="date" value="${esc(st.from)}"></label>
      <label class="bm-f"><span>إلى تاريخ</span><input class="input" id="bmto" type="date" value="${esc(st.to)}"></label>
      <div class="bm-f"><span>&nbsp;</span><button class="btn" data-act="bmApply" type="button">تطبيق الفترة</button></div></div>
    <div class="tiles" style="grid-template-columns:repeat(3,1fr);margin-bottom:10px"><div class="tile"><i>👥</i><b id="bmN">${numAr(rows.length)}</b><small>عدد الأعضاء</small></div>
      <div class="tile"><i>💰</i><b id="bmT">${money(grand)}</b><small>إجمالي الدعم (ج.م)</small></div>
      <div class="tile"><i>📈</i><b id="bmA">${rows.length ? money(grand / rows.length) : '٠٫٠٠'}</b><small>متوسط نصيب العضو</small></div></div>
    <div class="bm-scroll" id="bmbody">${bmTable(rows)}</div></div>`;
}
function benMatrixPrintHTML() {
  const rows = bmRows(), st = bmState(), seg = (BM_SEGS.find(x => x[0] === st.seg) || [])[1];
  const tot = BM_FLAT.map(c => rows.reduce((a, r) => a + bmVal(r, c), 0)), grand = rows.reduce((a, r) => a + (+r.total || 0), 0);
  const f = v => v ? Number(v).toLocaleString('ar-EG', { maximumFractionDigits: 2 }) : '·';
  return erpDoc({
    kind: 'كشف الدعم المجمع', code: 'BEN-MTX', refLbl: 'الفئة', refNo: seg || 'الكل',
    title: 'كشف الدعم والخدمات المقدمة للعاملين', sub: `${seg || ''} — ${numAr(rows.length)} عضو${st.from || st.to ? ` — الفترة ${st.from || '…'} إلى ${st.to || '…'}` : ''}`,
    status: `${numAr(rows.length)} عضو`, statusCls: 'ok',
    body: `<table class="ed-tbl bm-pt"><colgroup><col style="width:3%"><col style="width:5%"><col style="width:21%"><col style="width:9%">${BM_FLAT.map(() => '<col style="width:4.3%">').join('')}<col style="width:8.5%"></colgroup>
      <thead><tr><th rowspan="2">م</th><th rowspan="2">الرقم</th><th rowspan="2">الاسم</th><th rowspan="2">الجهة</th>${BM_GROUPS.map(g => `<th colspan="${g.cols.length}">${esc(g.g)}</th>`).join('')}<th rowspan="2">أخرى</th><th rowspan="2">الإجمالي</th></tr><tr>${BM_GROUPS.flatMap(g => g.cols.map(c => `<th>${esc(c[0])}</th>`)).join('')}</tr></thead>
      <tbody>${rows.map((r, i) => `<tr><td>${numAr(i + 1)}</td><td>${esc(r.job_id)}</td><td class="bm-pn">${esc(r.name)}</td><td class="bm-pn">${esc(r.workplace || '')}</td>${BM_FLAT.map(c => `<td>${f(bmVal(r, c))}</td>`).join('')}<td><b>${f(r.total)}</b></td></tr>`).join('')}</tbody>
      <tfoot><tr><th colspan="4">الإجمالي</th>${tot.map(v => `<th>${f(v)}</th>`).join('')}<th>${f(grand)}</th></tr></tfoot></table>`
  });
}
// ───────── كشف أعضاء الجمعية العمومية (نقابة عامة — نشط فقط) — بلا نصاب ولا حضور ─────────
const GA_COLS = [
  ['job', 'الرقم الوظيفي', '7.5%'],
  ['name', 'الاسم', '27.5%'],
  ['nid', 'الرقم القومي', '13.5%'],
  ['wp', 'السنترال / جهة العمل', '12%'],
  ['grade', 'الدرجة', '9.5%'],
  ['gender', 'النوع', '5.5%'],
  ['ret', 'تاريخ المعاش', '9.5%'],
  ['phone', 'الموبايل', '11%']
];
const gaToday = () => todayEg();
const gaPhones = r => r.phone || '';
const gaState = () => (S.gaSt = S.gaSt || { q: '', wp: '', title: '', grade: '', sort: 'job', dir: 1 });
function gaRows() {
  const st = gaState(), q = st.q.trim().toLowerCase();
  const key = { job: r => +r.job_id || 0, name: r => r.full_name || '', gender: r => r.gender || '', wp: r => r.workplace || '', title: r => r.job_title || '', grade: r => r.grade || '', nid: r => r.national_id || '', ret: r => r.retirement_date || '', phone: r => r.phone || '' }[st.sort] || (r => r.full_name || '');
  // احتياط: من بلغ تاريخ معاشه لا يظهر حتى لو لم تُسجَّل حركته بعد
  return (S.gaData || []).filter(r => !(r.retirement_date && r.retirement_date <= gaToday())).filter(r => (!st.wp || r.workplace === st.wp) && (!st.title || r.job_title === st.title) && (!st.grade || r.grade === st.grade)
    && (!q || [r.full_name, r.job_id, r.workplace, r.phone, r.national_id].some(v => String(v || '').toLowerCase().includes(q))))
    .slice().sort((a, b) => { const x = key(a), y = key(b); return (typeof x === 'string' ? x.localeCompare(y, 'ar') : x - y) * st.dir; });
}
function gaTable(rows) {
  const st = gaState(), arrow = k => st.sort === k ? (st.dir > 0 ? ' ▲' : ' ▼') : '';
  return `<table class="bnk-stmt-tbl ga-tbl"><thead><tr><th class="c" style="width:4%">م</th>${GA_COLS.map(([k, t, w]) => `<th data-gas="${k}" style="width:${w};cursor:pointer">${t}${arrow(k)}</th>`).join('')}</tr></thead>
    <tbody>${rows.map((r, i) => `<tr data-person="${r.id}"><td class="c">${numAr(i + 1)}</td><td class="c">${esc(r.job_id || '—')}</td><td class="nm" title="${esc(r.full_name)}"><b>${esc(r.full_name)}</b>${r.board ? ' <span class="pill warn" style="font-size:10.5px">مجلس</span>' : ''}</td><td class="c"><span class="dt">${esc(r.national_id || '—')}</span></td><td>${esc(r.workplace || '—')}</td><td>${esc(r.grade || '—')}</td><td class="c">${esc(r.gender || '—')}</td><td class="c">${r.retirement_date ? dt(r.retirement_date) : '—'}</td><td class="c"><span class="dt">${esc(gaPhones(r) || '—')}</span></td></tr>`).join('')
      || '<tr><td colspan="9" class="c">لا يوجد أعضاء مطابقون</td></tr>'}</tbody></table>`;
}
function gaRosterView() {
  const st = gaState(), all = S.gaData || [], rows = gaRows();
  const uniq = f => [...new Set(all.map(f).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ar'));
  const sel = (id, lbl, list, v) => `<label class="f"><span>${lbl}</span><select class="input" id="${id}"><option value="">الكل</option>${list.map(x => `<option ${x === v ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></label>`;
  return `<div class="card" id="gawrap">
    <div class="row" style="align-items:center;gap:8px;flex-wrap:wrap">
      <h2 style="margin:0;flex:1;min-width:220px">🏛️ كشف أعضاء الجمعية العمومية</h2>
      <span class="pill ok">نقابة عامة · نشط فقط (بدون المعاش والاستقالة)</span>
      <span class="pill">🗓️ آخر تحديث: <b>${S.gaUpd ? dt(S.gaUpd) : '—'}</b>${can('profile.edit') ? ' <button class="btn sm sec" data-act="gaUpdEdit" title="تعديل" style="padding:0 6px">✏️</button>' : ''}</span>
      <button class="btn sm sec" data-act="gaXls">⬇️ Excel</button><button class="btn sm gold" data-act="gaPrint">🖨️ طباعة A4</button>
    </div>
    <div class="ga-filters">
      <label class="f"><span>بحث</span><input class="input" id="gaq" value="${esc(st.q)}" placeholder="الاسم / الرقم الوظيفي / القومي / السنترال / الموبايل"></label>
      ${sel('gawp', 'السنترال / جهة العمل', uniq(r => r.workplace), st.wp)}${sel('gagrade', 'الدرجة', uniq(r => r.grade), st.grade)}
    </div>
    ${gaStatsHTML(rows)}
    <div class="muted" style="margin:6px 0">المعروض: <b id="gaN">${numAr(rows.length)}</b> من ${numAr(all.length)} عضو · اضغط عنوان أي عمود للفرز</div>
    <div class="bnk-stmt-wrap" id="gabody">${gaTable(rows)}</div>
  </div>`;
}
// بيان عددي للجمعية العمومية (نقابة عامة · نشط): الإجمالي، المجلس، النوع، جهة العمل
function gaStats(rows) {
  const by = f => Object.entries(rows.reduce((a, r) => { const k = f(r) || 'غير محدد'; a[k] = (a[k] || 0) + 1; return a; }, {})).sort((a, b) => b[1] - a[1]);
  return { total: rows.length, board: rows.filter(r => r.board).length, male: rows.filter(r => r.gender === 'ذكر').length,
    female: rows.filter(r => r.gender === 'أنثى').length, nog: rows.filter(r => !r.gender).length, wp: by(r => r.workplace) };
}
function gaStatsHTML(rows) {
  const g = gaStats(rows), kpi = (i, v, l, c = '') => `<div class="kpi ${c}"><i>${i}</i><div><b>${v}</b><small>${l}</small></div></div>`;
  return `<div class="ga-stats">
    <div class="kpis">${kpi('🏛️', numAr(g.total), 'عضو جمعية عمومية (نقابة عامة · نشط)', 'ok')}${kpi('⭐', numAr(g.board), 'منهم أعضاء مجلس الإدارة', 'warn')}${kpi('👨', numAr(g.male), 'ذكور')}${kpi('👩', numAr(g.female), 'إناث' + (g.nog ? ` · ${numAr(g.nog)} بلا نوع` : ''))}</div>
    <details class="ga-wp"><summary>📍 التوزيع حسب السنترال / جهة العمل (${numAr(g.wp.length)} جهة)</summary>
      <div class="ga-wp-grid">${g.wp.map(([w, n]) => `<div><span>${esc(w)}</span><b>${numAr(n)}</b><i style="width:${Math.max(4, Math.round(n / (g.wp[0] ? g.wp[0][1] : 1) * 100))}%"></i></div>`).join('')}</div></details></div>`;
}
function gaPrintHTML() {
  const rows = gaRows(), st = gaState(), g = gaStats(rows);
  const flt = [st.wp && `السنترال: ${st.wp}`, st.grade && `الدرجة: ${st.grade}`, st.q && `بحث: ${st.q}`].filter(Boolean).join(' · ');
  const today = todayEg();
  return erpDoc({
    kind: 'كشف رسمي معتمد', code: 'GA-ROSTER', refLbl: 'عدد الأعضاء', refNo: numAr(rows.length), date: today,
    ctrl: [['التنظيم', 'النقابة العامة'], ['الحالة', 'نشط']],
    title: 'كشف أعضاء الجمعية العمومية', sub: `أعضاء النقابة العامة النشطون حتى ${dt(today)}${S.gaUpd ? ' · آخر تحديث للكشف ' + dt(S.gaUpd) : ''}${flt ? ' — ' + esc(flt) : ''} · مرتب بالرقم الوظيفي`,
    status: `${numAr(rows.length)} عضو`, statusCls: 'ok',
    sigCols: govMinutesSigs,
    body: `<div class="ed-kpi4">
        <div class="ed-kpi"><small>إجمالي أعضاء الجمعية العمومية</small><b>${numAr(g.total)} عضو</b></div>
        <div class="ed-kpi amber"><small>منهم أعضاء مجلس الإدارة</small><b>${numAr(g.board)} عضو</b></div>
        <div class="ed-kpi green"><small>ذكور</small><b>${numAr(g.male)}</b></div>
        <div class="ed-kpi rose"><small>إناث</small><b>${numAr(g.female)}</b></div>
      </div>
      <div class="ed-sec">أولاً: التوزيع حسب السنترال / جهة العمل</div>
      <table class="ed-tbl ga-wp-tbl"><thead><tr>${[0, 1, 2].map(() => '<th>السنترال / جهة العمل</th><th class="c" style="width:52px">العدد</th>').join('')}</tr></thead>
        <tbody>${Array.from({ length: Math.ceil(g.wp.length / 3) }, (_, i) => `<tr>${[0, 1, 2].map(k => { const x = g.wp[i * 3 + k]; return x ? `<td>${esc(x[0])}</td><td class="c"><b>${numAr(x[1])}</b></td>` : '<td></td><td></td>'; }).join('')}</tr>`).join('')}</tbody>
        <tfoot><tr><th colspan="5">الإجمالي</th><th class="c">${numAr(g.total)}</th></tr></tfoot></table>
      <div class="ed-sec">ثانياً: الكشف التفصيلي (${numAr(rows.length)} عضو)</div>
      <table class="ed-tbl ga-print"><thead><tr><th class="c" style="width:4%">م</th><th class="c" style="width:8%">الوظيفي</th><th style="width:30.5%">الاسم</th><th class="c" style="width:15.5%">الرقم القومي</th><th style="width:13.5%">جهة العمل</th><th style="width:11%">الدرجة</th><th class="c" style="width:5%">النوع</th><th class="c" style="width:12.5%">الموبايل</th></tr></thead>
      <tbody>${rows.map((r, i) => `<tr><td class="c">${numAr(i + 1)}</td><td class="c"><span dir="ltr"><b>${esc(r.job_id || '—')}</b></span></td><td class="nm"><b>${esc(r.full_name)}</b>${r.board ? ' <small style="color:#b45309">(مجلس)</small>' : ''}</td><td class="c" style="font-family:monospace;letter-spacing:.2px"><span dir="ltr">${esc(r.national_id || '—')}</span></td><td>${esc(r.workplace || '—')}</td><td>${esc(r.grade || '—')}</td><td class="c">${esc(r.gender || '—')}</td><td class="c" style="font-family:monospace"><span dir="ltr">${esc(r.phone || '—')}</span></td></tr>`).join('')}</tbody>
      <tfoot><tr><th colspan="8">إجمالي أعضاء الجمعية العمومية بالكشف: ${numAr(rows.length)} عضو (ذكور ${numAr(g.male)} · إناث ${numAr(g.female)} · منهم ${numAr(g.board)} أعضاء مجلس)</th></tr></tfoot></table>`
  });
}
function bindGA() {
  const w = $('#gawrap'); if (!w) return; const st = gaState();
  const refresh = () => { const rows = gaRows(); $('#gabody').innerHTML = gaTable(rows); $('#gaN').textContent = numAr(rows.length); const sw = w.querySelector('.ga-stats'); if (sw) sw.outerHTML = gaStatsHTML(rows); head(); };
  const head = () => { w.querySelectorAll('[data-gas]').forEach(h => h.onclick = () => { const k = h.dataset.gas; if (st.sort === k) st.dir = -st.dir; else { st.sort = k; st.dir = 1; } refresh(); });
    w.querySelectorAll('tr[data-person]').forEach(tr => tr.ondblclick = () => { location.hash = '#/person/' + tr.dataset.person; }); };
  $('#gaq').oninput = e => { st.q = e.target.value; refresh(); };
  $('#gawp').onchange = e => { st.wp = e.target.value; refresh(); };
  $('#gagrade').onchange = e => { st.grade = e.target.value; refresh(); };
  w.querySelector('[data-act=gaPrint]').onclick = () => printDoc(gaPrintHTML(), { landscape: false });
  w.querySelector('[data-act=gaXls]').onclick = () => xlsxDownload('general-assembly-roster', 'الجمعية العمومية', ['م', 'الرقم الوظيفي', 'الاسم', 'الرقم القومي', 'السنترال / جهة العمل', 'الدرجة', 'النوع', 'تاريخ المعاش', 'الموبايل', 'عضو مجلس'],
    gaRows().map((r, i) => [i + 1, r.job_id || '', r.full_name, r.national_id || '', r.workplace || '', r.grade || '', r.gender || '', r.retirement_date || '', r.phone || '', r.board ? 'نعم' : '']), 'كشف أعضاء الجمعية العمومية — نقابة عامة نشط');
  head();
}
function bindBM() {
  const w = $('#bmwrap'); if (!w) return; const st = bmState();
  const refresh = () => { const rows = bmRows(), g = rows.reduce((a, r) => a + (+r.total || 0), 0);
    $('#bmbody').innerHTML = bmTable(rows); $('#bmN').textContent = numAr(rows.length); $('#bmT').innerHTML = money(g); $('#bmA').innerHTML = rows.length ? money(g / rows.length) : '٠٫٠٠'; bindHead(); };
  const bindHead = () => { w.querySelectorAll('[data-bms]').forEach(h => h.onclick = () => { const k = h.dataset.bms; if (st.sort === k) st.dir = -st.dir; else { st.sort = k; st.dir = k === 'name' || k === 'wp' ? 1 : -1; } refresh(); });
    w.querySelectorAll('tr[data-person]').forEach(tr => tr.ondblclick = () => { location.hash = '#/person/' + tr.dataset.person; }); };
  w.querySelectorAll('[data-bmseg]').forEach(b => b.onclick = () => { st.seg = b.dataset.bmseg; w.querySelectorAll('[data-bmseg]').forEach(x => x.classList.toggle('on', x === b)); refresh(); });
  $('#bmq').oninput = e => { st.q = e.target.value; refresh(); };
  $('#bmwp').onchange = e => { st.wp = e.target.value; refresh(); };
  $('#bmmin').oninput = e => { st.min = e.target.value; refresh(); };
  $('#bmfrom').onchange = e => { st.from = e.target.value; }; $('#bmto').onchange = e => { st.to = e.target.value; };
  w.querySelector('[data-act=bmApply]').onclick = async () => { const r = await call('BEN_MATRIX', { from: st.from, to: st.to }); if (!r.success) return toast(r.message, true); S.bmData = r.rows; render(); };
  w.querySelector('[data-act=bmPrint]').onclick = () => printDoc(benMatrixPrintHTML(), { landscape: true });
  w.querySelector('[data-act=bmXls]').onclick = () => { const rows = bmRows();
    xlsxDownload('benefits-matrix', 'كشف الدعم المجمع', ['م', 'الرقم', 'الاسم', 'الجهة', 'الحالة', 'النقابة', ...BM_FLAT.map(c => c.g + ' - ' + c.t), 'الإجمالي'],
      rows.map((r, i) => [i + 1, r.job_id, r.name, r.workplace || '', r.state || '', r.union_org || '', ...BM_FLAT.map(c => bmVal(r, c)), +r.total || 0]), 'كشف الدعم والخدمات المقدمة للعاملين'); };
  bindHead();
}
function bindGrids() {
  document.querySelectorAll('[data-gq]').forEach(i => i.oninput = () => { const id = i.dataset.gq; S.grid[id].q = i.value;
    document.querySelector(`[data-gb="${id}"]`).innerHTML = gridRows(id); bindPage(true); });
  document.querySelectorAll('[data-gs]').forEach(th => th.onclick = () => { const [id, i] = th.dataset.gs.split(':'), st = S.grid[id];
    if (st.sort === +i) st.dir = -st.dir; else { st.sort = +i; st.dir = 1; } render(); });
  document.querySelectorAll('[data-gx]').forEach(b => b.onclick = () => { const id = b.dataset.gx, g = G[id];
    xlsxDownload(g.o.file || id, String(g.o.title || id).replace(/^[^\p{L}\p{N}]+/u, ''), ['م', ...g.cols.map(c => c.t)],
      gridView(id).map((r, i) => [i + 1, ...g.cols.map(c => { const v = cellRaw(c, r); return c.num ? (+v || 0) : v; })]), String(g.o.title || '').replace(/^[^\p{L}\p{N}]+/u, '')); });
  document.querySelectorAll('[data-gp]').forEach(b => b.onclick = () => printDoc(gridReportHTML(b.dataset.gp), { landscape: gridPrintCols(b.dataset.gp) > 7 }));
}


// ───────── توزيع مزايا نشاط سابق (migration 136) ─────────
const BD_KINDS = ['دعم', 'منحة', 'جائزة', 'بدل', 'إعفاء', 'خصم', 'ميزة عينية'];
function benDistView() {
  const d = S.bd || {}, ev = d.events || [];
  return `<div class="card row"><button class="btn" data-act="bdNew">➕ توزيع نشاط سابق</button>
      <span class="muted" style="flex:1;font-size:13px">سجّل مزايا رحلات وأنشطة نُفّذت سابقاً: تُضاف لسجل كل عضو في «مزاياي» بتاريخ النشاط الحقيقي، بلا قيود محاسبية.</span></div>
    ${grid('bd', [
      { t: 'التاريخ', v: e => dt(e.date), raw: e => e.date },
      { t: 'النشاط', v: e => `<b>${esc(e.title)}</b>${e.decision ? `<br><small class="muted">${esc(e.decision)}</small>` : ''}`, raw: e => e.title },
      { t: 'البند', v: e => `<span class="pill">${esc(e.kind)}</span> ${esc(e.category)}`, raw: e => e.kind + ' — ' + e.category },
      { t: 'المستفيدون', v: e => numAr(e.n), raw: e => e.n },
      { t: 'الإجمالي', v: e => money(e.total), raw: e => e.total },
      { t: 'الحالة', v: e => e.status === 'معتمد' ? '<span class="pill ok">معتمد</span>' : '<span class="pill bad">ملغى</span>', raw: e => e.status },
    ], ev, { title: '🎁 توزيعات الأنشطة السابقة', file: 'past-events', attr: e => `data-bd="${e.id}"`, empty: 'لا توجد توزيعات بعد — ابدأ بـ «➕ توزيع نشاط سابق»' })}`;
}
function bdForm(ev) {
  const cats = (S.bd && S.bd.categories) || [];
  return `<h3>🎁 ${ev ? 'إضافة مستفيدين: ' + esc(ev.title) : 'توزيع مزايا نشاط سابق'}</h3><form id="bdf">
    ${ev ? '' : `<label class="f"><span>اسم النشاط</span><input class="input" name="title" required maxlength="150" placeholder="مثال: رحلة الإسكندرية — صيف 2024"></label>
    <div class="grid2"><label class="f"><span>النوع</span><select class="input" name="kind">${BD_KINDS.map(k => `<option>${k}</option>`).join('')}</select></label>
      <label class="f"><span>البند</span><input class="input" name="category" required list="bdcats" placeholder="دعم رحلة"><datalist id="bdcats">${cats.map(c => `<option value="${esc(c)}">`).join('')}</datalist></label></div>
    <div class="grid2"><label class="f"><span>تاريخ النشاط</span><input class="input" type="date" name="date" required max="${new Date().toISOString().slice(0, 10)}"></label>
      <label class="f"><span>السند (قرار/كشف) — اختياري</span><input class="input" name="decision" maxlength="120"></label></div>`}
    <label class="f"><span>المبلغ الافتراضي لكل عضو (إن لم يُكتب بجوار الرقم)</span><input class="input" name="amount" type="number" min="0" step="0.01" dir="ltr"></label>
    <label class="f"><span>الكشف: سطر لكل عضو — <b>الرقم الوظيفي</b> ثم المبلغ (اختياري) ثم ملاحظة (اختياري). يمكن اللصق من Excel مباشرة.</span>
      <textarea class="input" name="text" rows="7" dir="ltr" placeholder="12345	300	مع مرافق&#10;12346&#10;12347	150"></textarea></label>
    <div id="bdPrev"></div><div id="ferr"></div>
    <div class="acts"><button class="btn sec" type="button" data-act="bdPreview">🔍 معاينة</button><button class="btn" type="submit" disabled>✔️ اعتماد التوزيع</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`;
}
function bindBdForm(ev) {
  const f = $('#bdf'), sub = f.querySelector('[type=submit]'); let rows = null;
  const val = () => formData(f);
  f.querySelector('[name=text]').oninput = () => { rows = null; sub.disabled = true; $('#bdPrev').innerHTML = ''; };
  f.querySelector('[data-act=bdPreview]').onclick = async () => {
    const d = val(); const r = await call('BEN_DIST_PREVIEW', { text: d.text, amount: d.amount, category: ev ? ev.category : d.category, date: ev ? ev.date : d.date, eventId: ev && ev.id });
    if (!r.success) return toast(r.message, true);
    rows = r.rows; const ok = rows.filter(x => !x.error), bad = rows.length - ok.length, warn = ok.filter(x => x.warn).length;
    const tot = ok.reduce((a, x) => a + +x.amount, 0);
    $('#bdPrev').innerHTML = `<div class="row" style="gap:6px;flex-wrap:wrap;margin:6px 0"><span class="pill ok">${numAr(ok.length)} صالح</span>${bad ? `<span class="pill bad">${numAr(bad)} مرفوض</span>` : ''}${warn ? `<span class="pill warn">${numAr(warn)} للتأكد</span>` : ''}<span class="pill">الإجمالي ${money(tot)}</span></div>
      <div class="gtw" style="max-height:300px;overflow:auto"><table class="pm bd-tbl"><thead><tr><th class="num">#</th><th class="num">الرقم</th><th>الاسم</th><th class="num">المبلغ</th><th>ملاحظة</th></tr></thead><tbody>
      ${rows.map(x => `<tr class="${x.error ? 'old' : ''}"><td class="num">${numAr(x.n)}</td><td class="num">${esc(x.job_id)}</td><td>${esc(x.name || '—')}${x.workplace ? `<br><small class="muted">${esc(x.workplace)}</small>` : ''}</td><td class="num">${x.amount != null ? money(x.amount) : '—'}</td>
        <td>${x.error ? `<span class="pill bad">${esc(x.error)}</span>` : x.warn ? `<span class="pill warn">${esc(x.warn)}</span>` : ''} <small>${esc(x.note || '')}</small></td></tr>`).join('')}</tbody></table></div>
      ${bad ? '<div class="muted" style="font-size:12px">الأسطر المرفوضة لن تُسجّل؛ صحّحها في الكشف وأعد المعاينة إن أردت.</div>' : ''}`;
    sub.disabled = !ok.length;
  };
  f.onsubmit = async e => { e.preventDefault(); if (!rows) return;
    const ok = rows.filter(x => !x.error); const d = val();
    if (!confirm(`اعتماد تسجيل ${ok.length} ميزة في سجلات الأعضاء؟`)) return;
    const r = await call('BEN_DIST_POST', { event: ev ? { id: ev.id } : { title: d.title, kind: d.kind, category: d.category, date: d.date, decision: d.decision },
      rows: ok.map(x => ({ personId: x.personId, amount: x.amount, note: x.note })) });
    if (!r.success) { $('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
    closeModal(); toast(`سُجّلت ${numAr(r.inserted)} ميزة ✓${r.skipped ? ` (تخطّي ${numAr(r.skipped)} مكرر)` : ''}`); render(); };
}
async function openBdEvent(ev) {
  const r = await call('BEN_DIST_ROWS', { id: ev.id }); if (!r.success) return toast(r.message, true);
  openModal(`<h3>🎁 ${esc(ev.title)}</h3><div class="muted">${dt(ev.date)} · ${esc(ev.kind)} — ${esc(ev.category)}${ev.decision ? ' · ' + esc(ev.decision) : ''} · بواسطة ${esc(ev.by || '')}</div>
    <div class="row" style="gap:6px;margin:8px 0"><span class="pill">${numAr(ev.n)} مستفيد</span><span class="pill">${money(ev.total)}</span><span style="flex:1"></span>
      ${ev.status === 'معتمد' ? '<button class="btn sm" data-act="bdMore">➕ إضافة مستفيدين</button><button class="btn sm bad" data-act="bdCancel">إلغاء التوزيع</button>' : '<span class="pill bad">ملغى</span>'}</div>
    <div class="gtw" style="max-height:420px;overflow:auto"><table class="pm bd-tbl"><thead><tr><th class="num">الرقم</th><th>الاسم</th><th>جهة العمل</th><th class="num">المبلغ</th><th>ملاحظة</th></tr></thead><tbody>
    ${r.rows.map(x => `<tr class="${x.status === 'ملغاة' ? 'old' : ''}"><td class="num">${esc(x.job_id || '')}</td><td>${esc(x.name)}</td><td>${esc(x.workplace || '')}</td><td class="num">${money(x.amount)}</td><td>${esc(x.notes || '')}</td></tr>`).join('')}</tbody></table></div>`, m => {
    const more = m.querySelector('[data-act=bdMore]'); if (more) more.onclick = () => openModal(bdForm(ev), () => bindBdForm(ev));
    const c = m.querySelector('[data-act=bdCancel]'); if (c) c.onclick = async () => { const reason = prompt('سبب إلغاء التوزيع كله (يُلغى من سجلات كل المستفيدين):'); if (!reason) return;
      const x = await call('BEN_DIST_CANCEL', { id: ev.id, reason }); if (!x.success) return toast(x.message, true); closeModal(); toast('أُلغي التوزيع'); render(); };
  });
}
// ───────── المالية والخزينة (بوابة التنقّل المؤسسية الموحّدة + دورة طلبات الصرف والشيكات) ─────────
const money = v => `<span class="dt">${Number(v || 0).toLocaleString('ar-EG', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>`;
const PURPOSES = ['منحة', 'عهدة', 'دعم نشاط', 'مصروف', 'أخرى'];
const PAY_PURPOSES = ['مصروف', 'عهدة', 'دعم نشاط', 'أخرى'];
const RCPT_KINDS = ['حصة الاشتراكات', 'تحويل النقابة العامة', 'اشتراكات', 'رد عهدة', 'إيرادات أخرى', 'رسوم بنكية'];
const FIN_GROUPS = [
  ['ops', '💰', 'العمليات والصرف', [
    ['#/finance', '📊', 'ملخص المالية', () => can('finance.view')],
    ['#/payreqs', '📝', 'طلبات الصرف والشيكات', () => can('finance.view') || can('treasury.payment.request') || can('treasury.payment.approve') || can('treasury.cheque.issue')],
    ['#/cheques', '🧾', 'سجل الشيكات', () => can('finance.view')],
    ['#/settlements', '🧮', 'التسويات والعُهد', () => can('finance.view')],
    ['#/receipts', '📥', 'المقبوضات', () => can('finance.view')],
  ]],
  ['bank', '🏦', 'البنك والأطراف', [
    ['#/bank', '🏦', 'البنك والمطابقة', () => can('finance.view')],
    ['#/chqbooks', '📗', 'دفاتر الشيكات', () => can('finance.view')],
    ['#/bankaccts', '🏛️', 'حسابات النقابة البنكية', () => can('finance.view')],
    ['#/parties', '🏢', 'الأطراف والموردون', () => can('finance.view')],
  ]],
  ['acct', '📒', 'القيود والدفاتر', [
    ['#/journal', '✍️', 'عملية مالية / قيد', () => can('finance.journal')],
    ['#/entries', '📒', 'دفتر القيود', () => can('finance.view')],
    ['#/trial', '⚖️', 'ميزان المراجعة', () => can('finance.view')],
  ]],
  ['rep', '📊', 'القوائم والرقابة', [
    ['#/statements', '📑', 'القوائم المالية', () => can('finance.view')],
    ['#/budget', '🎯', 'الموازنة التقديرية', () => can('finance.view')],
    ['#/dues', '🧮', 'حصة الاشتراكات', () => can('finance.view')],
    ['#/policy', '📜', 'اللائحة المالية', () => can('finance.view')],
    ['#/periods', '🔒', 'إقفال الفترات والسنوات', () => can('finance.view')],
  ]],
];
function finTabs(act) {
  const groups = FIN_GROUPS.map(([k, ic, lbl, items]) => [k, ic, lbl, items.filter(x => x[3]())]).filter(g => g[3].length);
  if (!groups.length) return '';
  const owner = (groups.find(g => g[3].some(i => i[0] === act)) || groups[0])[0];
  const curGrp = S.finGrp && groups.some(g => g[0] === S.finGrp) ? S.finGrp : owner;
  const activeGrp = groups.find(g => g[0] === curGrp) || groups[0];
  return `<div class="mod-nav mod-nav-dup noprint">
    <div class="mn-groups">
      ${groups.map(([k, ic, lbl]) => `<button type="button" class="mn-grp ${!S.finAll && curGrp === k ? 'on' : ''}" data-fgrp="${k}"><i>${ic}</i>${lbl}</button>`).join('')}
      <button type="button" class="mn-grp mn-all-btn ${S.finAll ? 'on' : ''}" data-fgrp="all">⊞ كل الأقسام</button>
    </div>
    ${S.finAll
      ? `<div class="mn-mega">${groups.map(([, ic, lbl, items]) => `<div class="mn-col"><div class="mn-col-hd"><span>${ic}</span>${lbl}</div>
          ${items.map(([h, ii, t]) => `<button type="button" class="mn-item ${act === h ? 'on' : ''}" data-go="${h}"><i>${ii}</i>${t}</button>`).join('')}</div>`).join('')}</div>`
      : `<div class="mn-items">${activeGrp[3].map(([h, ii, t]) => `<button type="button" class="mn-item ${act === h ? 'on' : ''}" data-go="${h}"><i>${ii}</i>${t}</button>`).join('')}</div>`}
  </div>`;
}
const periodForm = f => `<form id="pf" class="row" style="margin-bottom:10px"><input class="input" style="flex:1" type="date" name="from" value="${esc(f.from || '')}">
  <input class="input" style="flex:1" type="date" name="to" value="${esc(f.to || '')}"><button class="btn sm">عرض الفترة</button></form>`;
function finSummaryView() {
  const s = S.fin || {}, y = s.year || {};
  return finTabs('#/finance') + `<div class="card">${periodForm(S.finP || { from: s.from, to: s.to })}
    <div class="tiles" style="grid-template-columns:repeat(auto-fit,minmax(190px,1fr))">
      <div class="tile" data-ledger="1102"><i>🏦</i><b>${money(s.bank)}</b><small>رصيد البنك الدفتري (1102)</small></div>
      <div class="tile" data-ledger="1103"><i>🧾</i><b>${money(s.custody)}</b><small>عُهد تحت التسوية (${s.unsettled || 0} شيك مفتوح)</small></div>
      <div class="tile"><i>⬆️</i><b>${money(y.revenue)}</b><small>إيرادات الفترة</small></div>
      <div class="tile"><i>⬇️</i><b>${money(y.expense)}</b><small>مصروفات الفترة</small></div></div></div>
  <div class="card row">
    ${can('treasury.payment.request') || can('treasury.cheque.issue') ? '<button class="btn gold" data-act="payReqNew">📝 + طلب صرف واستخراج شيك</button>' : ''}
    ${can('grants.review') ? '<button class="btn sec" data-act="grtStaffNew">🎁 + طلب استخراج منحة</button>' : ''}
    ${can('treasury.cheque.issue') ? '<button class="btn sec" data-act="chqNew">⚡ إصدار شيك مباشر</button>' : ''}
    ${can('treasury.receipt') ? '<button class="btn sec" data-act="rcptNew">📥 + إيداع / تحصيل</button>' : ''}
    <button class="btn sec" data-act="opsRepOpen">🖨️ كشف حساب العمليات والشيكات</button>
  </div>
  <div class="dgrid">
    <div class="card"><h2>📊 المصروفات حسب المجموعة</h2>${(s.byGroup || []).map(g => kvh(g.name, money(g.amount))).join('') || '<div class="empty">لا مصروفات في الفترة</div>'}</div>
    <div class="card"><h2>🧾 العُهد المفتوحة</h2>${(s.openCustody || []).map(o => kvh(esc(o.party), money(o.balance))).join('') || '<div class="empty">لا عُهد مفتوحة 👌</div>'}</div>
  </div>`;
}
const kvh = (k, vHtml) => `<div class="kv"><span>${k}</span><span>${vHtml}</span></div>`;
const stPill = st => `<span class="pill ${['مسوّى', 'معتمدة', 'مصروف', 'معتمد'].includes(st) ? 'ok' : ['صادر', 'مسودة', 'مرحّل الرصيد', 'مقدَّم'].includes(st) ? 'warn' : ['ملغى', 'مسترجعة', 'مرفوض'].includes(st) ? 'bad' : ''}">${esc(st)}</span>`;

function paymentRequestHTML(r) {
  const accTxt = r.requires_settlement ? '1103 — عُهد تحت التسوية (بذمة المستلم لحين التسوية)' : `${esc(r.expense_account || '')} — ${esc(r.account_name || '')}`;
  return erpDoc({
    kind: 'إذن وطلب استخراج شيك', code: 'PAYREQ',
    refLbl: 'رقم طلب الصرف', refNo: r.req_no, date: r.req_date,
    ctrl: [['سند الصرف', r.auth_basis], ['طبيعة الصرف', r.purpose]],
    title: 'استمارة طلب صرف واستخراج شيك بنكي (إذن صرف)',
    sub: 'مستند رقابة داخلية ومراجعة واعتماد مالي سابق لإصدار الشيك البنكي',
    status: r.status, statusCls: ['مصروف', 'معتمد'].includes(r.status) ? 'ok' : r.status === 'مقدَّم' ? 'warn' : 'bad',
    sigCols: s => [['مقدّم الطلب', r.requested_by_name || ''], ['أمين الصندوق', s.treasurer], ['رئيس اللجنة النقابية', s.chair]],
    body: edMoney(r.amount, 'المبلغ المطلوب استخراج شيك به') + edGrid([
      [6, 'يُحرر الشيك لأمر السيد / الجهة', `<b>${esc(r.payee_name)}</b>${r.person?.job_id ? ` <small>(رقم وظيفي: ${esc(r.person.job_id)})</small>` : ''}`],
      [3, 'تاريخ الطلب', dt(r.req_date)],
      [3, 'طبيعة الصرف', esc(r.purpose)],
      [6, 'التوجيه المحاسبي عند الإصدار', accTxt],
      [6, 'سند الصلاحية الإدارية', r.decision ? `قرار مجلس رقم (${esc(r.decision.decision_no)}) — ${esc(r.decision.text)}` : `${esc(r.auth_basis)} (لا يشترط قرار مجلس)`],
      [12, 'البيان التفصيلي والغرض من الصرف', `<b>${esc(r.description)}</b>`],
      [12, 'المستندات والفواتير المؤيدة للصرف', esc(r.supporting_docs || 'مرفق بأصل المستندات المؤيدة')],
      [4, 'مقدّم الطلب', esc(r.requested_by_name || '—')],
      [4, 'معتمِد الصرف', esc(r.approved_by_name || 'قيد الاعتماد') + (r.approval_note ? ` (${esc(r.approval_note)})` : '')],
      [4, 'بيانات الشيك المستخرج', r.cheque ? `شيك رقم ${esc(r.cheque.cheque_no || 'بدون رقم')} بتاريخ ${dt(r.cheque.issue_date)}` : 'لم يُستخرج الشيك بعد'],
    ]) + (r.reject_reason ? `<div class="ed-box" style="border-color:#dc2626;background:#fef2f2;color:#991b1b"><b>سبب الرفض / الإلغاء:</b> ${esc(r.reject_reason)}</div>` : '')
      + `<div class="ed-box gold"><b>ضوابط الرقابة الداخلية والمحاسبية:</b> لا يترتب على هذا الطلب أي قيد محاسبي بالدفاتر إلا عند الإصدار الفعلي للشيك البنكي واستلامه، ويُحفظ هذا الإذن مرفقاً بأصل الفواتير ومستند الصرف في الأرشيف المالي.</div>`
  });
}

function payReqsView() {
  const d = S.payReqs || {}, items = d.items || [], grants = d.approvedGrants || [], c = d.counts || {}, f = S.payF || {};
  const canReq = can('treasury.payment.request') || can('treasury.cheque.issue');
  const canApp = can('treasury.payment.approve');
  const canChq = can('treasury.cheque.issue');
  const kpi = (i, v, l, cls = '') => `<div class="kpi ${cls}"><i>${i}</i><div><b>${numAr(v)}</b><small>${l}</small></div></div>`;
  return finTabs('#/payreqs')
    + `<div class="kpis">
        ${kpi('⏳', c.pending || 0, 'طلبات صرف بانتظار الاعتماد', c.pending ? 'warn' : 'ok')}
        ${kpi('🧾', c.approved || 0, 'أوامر صرف جاهزة لاستخراج شيك', c.approved ? 'warn' : 'ok')}
        ${kpi('🎁', c.grantsReady || 0, 'منح معتمدة جاهزة لاستخراج شيك', c.grantsReady ? 'warn' : 'ok')}
        ${kpi('✅', c.paid || 0, 'طلبات صُرفت بشيكات بنكية', 'ok')}
      </div>
      <div class="card row">
        <div style="flex:1;min-width:220px">
          <b>📝 دورة طلبات الصرف واستخراج الشيكات والمنح</b>
          
        </div>
        ${canReq ? '<button class="btn gold" data-act="payReqNew">+ طلب صرف واستخراج شيك</button>' : ''}
        ${can('grants.review') ? '<button class="btn sec" data-act="grtStaffNew">🎁 + طلب استخراج منحة</button>' : ''}
      </div>
      ${grants.length ? `<div class="card" style="border-inline-start:5px solid var(--gold);background:#fffdf8">
        <h2>🎁 منح اجتماعية معتمدة جاهزة لاستخراج الشيك (${numAr(grants.length)})</h2>
        ${grants.map(g => `<div class="kv" style="align-items:center;flex-wrap:wrap">
          <div><b>${esc(g.type_name)} — ${esc(g.person?.full_name || '')}</b> <small class="muted">(${esc(g.req_no)} · رقم وظيفي ${esc(g.person?.job_id || '—')})</small>
            <div class="muted">المستفيد: ${esc(g.subject_name || '')} (${esc(g.subject_relation || '')}) · الواقعة: ${dt(g.event_date)}${g.decision ? ' · قرار ' + esc(g.decision.decision_no) : ' · صرف لائحي'}</div></div>
          <div class="row" style="gap:8px">
            <b style="font-size:16px;color:var(--brand)">${money(g.amount)} ج.م</b>
            <button class="btn sm sec" data-grtprint="${g.id}">🖨️ الاستمارة</button>
            ${canChq ? `<button class="btn sm gold" data-grtissue="${g.id}">🧾 استخراج الشيك</button>` : ''}
          </div></div>`).join('')}
      </div>` : ''}
      <div class="subtabs">
        ${[['', '📂 الكل'], ['مقدَّم', '⏳ بانتظار الاعتماد', c.pending], ['معتمد', '🧾 جاهز لاستخراج شيك', c.approved], ['مصروف', '✅ مصروف بشيك', c.paid], ['مرفوض', '✕ مرفوض', c.rejected]]
          .map(([s, t, n]) => `<button data-payf="${s}" class="${(f.status || '') === s ? 'on' : ''}">${t}${n ? `<span class="st-cnt">${numAr(n)}</span>` : ''}</button>`).join('')}
      </div>
      <div class="card"><form id="prf" class="row">
        <input class="input" style="flex:1;min-width:180px" name="q" value="${esc(f.q || '')}" placeholder="🔎 بحث برقم الطلب، اسم المستفيد، أو البيان…">
        <button class="btn">بحث</button>
      </form></div>
      ${items.map(r => {
        const cls = r.status === 'مصروف' ? 'st-ok' : ['مقدَّم', 'معتمد'].includes(r.status) ? 'st-warn' : 'st-bad';
        const stageIdx = r.status === 'مقدَّم' ? 1 : r.status === 'معتمد' ? 2 : r.status === 'مصروف' ? 3 : -1;
        return `<div class="req-card ${cls}">
          <div class="row">
            <span class="dec-no">${esc(r.req_no)}</span>
            <span class="pill">${esc(r.purpose)}</span>
            <span class="pill ${r.decision ? 'ok' : ''}">${r.decision ? '⚖️ قرار ' + esc(r.decision.decision_no) : '📜 ' + esc(r.auth_basis)}</span>
            <span class="sp" style="flex:1"></span>
            <b style="font-size:18px;color:var(--brand)">${money(r.amount)} ج.م</b>
            ${stPill(r.status)}
          </div>
          <div style="margin-top:6px;font-size:15px"><b>المستفيد: ${esc(r.payee_name)}</b>${r.person?.job_id ? ` <small class="muted">(${esc(r.person.job_id)})</small>` : ''} — ${esc(r.description)}</div>
          <div class="req-meta">
            <span>📅 تاريخ الطلب: ${dt(r.req_date)}</span>
            <span>📒 الحساب: <b>${r.requires_settlement ? '1103 عُهد تحت التسوية' : esc((r.expense_account || '') + ' ' + (r.account_name || ''))}</b></span>
            ${r.supporting_docs ? `<span>📎 المسوّغات: ${esc(r.supporting_docs)}</span>` : ''}
            <span>👤 قدّمه: ${esc(r.requested_by_name || '—')}</span>
            ${r.approved_by_name ? `<span>✓ المعتمِد: ${esc(r.approved_by_name)}</span>` : ''}
            ${r.cheque ? `<span>🧾 الشيك: <a href="#/cheque/${r.cheque.id}"><b>${esc(r.cheque.cheque_no || 'بدون رقم')}</b></a> (${dt(r.cheque.issue_date)})</span>` : ''}
          </div>
          ${r.reject_reason ? `<div class="alert bad" style="margin:6px 0">${esc(r.reject_reason)}</div>` : ''}
          ${stepper({ stages: ['تقديم الطلب', 'اعتماد الصرف', 'استخراج الشيك', 'تم الصرف'], idx: stageIdx })}
          <div class="row" style="margin-top:8px">
            ${r.status === 'مقدَّم' && canApp ? `<button class="btn sm" data-payapp="${r.id}">✓ اعتماد الصرف</button><button class="btn sm bad" data-payrej="${r.id}">✕ رفض</button>` : ''}
            ${r.status === 'معتمد' && canChq ? `<button class="btn sm gold" data-payissue="${r.id}">🧾 استخراج وإصدار الشيك</button>` : ''}
            ${r.cheque ? `<a class="btn sm sec" href="#/cheque/${r.cheque.id}" style="text-decoration:none">فتح الشيك وسند الصرف</a>` : ''}
            <button class="btn sm sec" data-payprt="${r.id}">🖨️ إذن الصرف (A4)</button>
            <button class="btn sm sec" data-paydocs="${r.id}">📎 المرفقات${r.docs_count ? ` (${numAr(r.docs_count)})` : ''}</button>
            ${r.status === 'مقدَّم' ? `<button class="btn sm bad" data-paycan="${r.id}">إلغاء الطلب</button>` : ''}
          </div>
          <div data-paydocbox="${r.id}"></div>
        </div>`;
      }).join('') || '<div class="card empty">لا توجد طلبات صرف مطابقة — اضغط «+ طلب صرف واستخراج شيك» لإنشاء طلب جديد</div>'}`;
}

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
function chequesView() {
  const f = S.chqF || {};
  const canEdit = can('treasury.cheque.issue') || can('finance.journal');
  const rows = orderedCheques();
  const hasManual = (S.cheques || []).some(c => c.sort_order != null);
  return finTabs('#/cheques') + `<div class="card row">
      <form id="cf" class="row" style="flex:1"><input class="input" style="flex:2;min-width:140px" name="q" value="${esc(f.q || '')}" placeholder="🔎 مستفيد / رقم شيك / بيان">
        <select class="input" style="flex:1;min-width:105px" name="purpose"><option value="">كل الأغراض</option>${options(PURPOSES, f.purpose, false)}</select>
        <select class="input" style="flex:1;min-width:105px" name="status"><option value="">كل الحالات</option>${options(['صادر', 'مسوّى', 'مرحّل الرصيد'], f.status, false)}</select>
        <button class="btn">بحث</button></form>
      <button class="btn sec" type="button" data-act="opsRepOpen">🖨️ كشف العمليات والشيكات</button>
      ${canEdit && !S.chqReorder ? `<button class="btn sec" type="button" data-act="chqReorderOn" title="ترتيب الشيكات يدوياً (أعلى / أسفل) لمطابقة كشف البنك">↕️ ترتيب يدوي${hasManual ? ' ✓' : ''}</button>` : ''}
      ${can('treasury.payment.request') || can('treasury.cheque.issue') ? '<button class="btn gold" data-act="payReqNew">📝 + طلب استخراج شيك</button>' : ''}
      ${can('treasury.cheque.issue') ? '<button class="btn sec" data-act="chqNew">⚡ شيك مباشر</button>' : ''}
    </div>` + (S.chqReorder ? `<div class="card row" style="background:#fffbeb;border:1px solid #f59e0b;align-items:center;gap:8px;flex-wrap:wrap">
      <span style="flex:1;min-width:200px"><b>↕️ وضع الترتيب اليدوي:</b> استخدم أزرار <b>▲ أعلى</b> و <b>▼ أسفل</b> لترتيب الشيكات وفق كشف البنك الورقي، ثم اضغط «تأكيد وحفظ الترتيب».</span>
      <button class="btn" type="button" data-act="chqReorderSave">✓ تأكيد وحفظ الترتيب</button>
      <button class="btn sec" type="button" data-act="chqReorderReset" title="العودة للترتيب التلقائي (تاريخ الصرف ثم تاريخ الشيك ثم رقم الشيك)">↺ الترتيب التلقائي</button>
      <button class="btn sec" type="button" data-act="chqReorderCancel">إلغاء</button>
    </div>` : '') + (() => {
    const uncleared = rows.filter(c => c.status !== 'ملغى' && !c.cleared_date);
    const mainRows = S.chqReorder ? rows : rows.filter(c => c.status === 'ملغى' || !!c.cleared_date);
    const baseCols = [
      { t: 'تاريخ الإصدار', v: c => dt(c.issue_date), raw: c => c.issue_date },
      { t: 'رقم الشيك', v: c => `<span class="dt">${esc(c.cheque_no || '—')}</span>`, raw: c => c.cheque_no || '' },
      { t: 'الاسم', v: c => `<b>${esc(c.payee_name)}</b>`, raw: c => c.payee_name },
      { t: 'الغرض والبيان', v: c => purposeCell(c.purpose, c.notes), raw: c => purposeLabel(c.purpose, c.notes) },
      { t: 'المبلغ', v: c => money(c.amount), raw: c => +c.amount, num: true },
      { t: 'الحالة', v: c => stPill(c.status), raw: c => c.status },
      { t: 'تاريخ الصرف', v: c => c.status === 'ملغى' ? '<span class="pill bad">ملغى</span>' : c.cleared_date ? `<span class="pill ok">${dt(c.cleared_date)}</span>` : '<span class="pill warn">لم يُصرف</span>', raw: c => c.status === 'ملغى' ? 'ملغى' : c.cleared_date || 'لم يُصرف' },
    ];
    const actCol = canEdit ? [{ t: 'إجراء', v: c => c.status === 'ملغى' ? '' : `<button class="btn sm sec" data-chqq="${c.id}" title="تاريخ الصرف / تعديل / إلغاء">⚙️</button>`, raw: () => '' }] : [];
    const mvCol = S.chqReorder ? [{
      t: 'ترتيب',
      v: (c, i) => `<span style="display:inline-flex;gap:3px;white-space:nowrap"><button class="btn sm sec" type="button" data-chqmv="up:${c.id}" title="تحريك لأعلى"${i === 0 ? ' disabled' : ''}>▲</button><button class="btn sm sec" type="button" data-chqmv="dn:${c.id}" title="تحريك لأسفل"${i >= rows.length - 1 ? ' disabled' : ''}>▼</button></span>`,
      raw: () => ''
    }] : [];
    const unTot = uncleared.reduce((x, c) => x + +c.amount, 0);
    const clTot = mainRows.filter(c => c.status !== 'ملغى' && c.cleared_date).reduce((x, c) => x + +c.amount, 0);
    return (!S.chqReorder && uncleared.length ? `<div style="border-inline-start:4px solid #d97706;border-radius:12px;margin-bottom:12px">${grid('chq_un', [...baseCols, ...actCol], uncleared, {
        title: `⏳ شيكات لم تُصرف (${numAr(uncleared.length)} شيك — لا تظهر في كشف الحساب البنكي النهائي)`,
        file: 'uncleared-cheques', attr: c => `data-chq="${c.id}"`, empty: 'لا توجد شيكات غير منصرفة',
        foot: `<tr><td colspan="4"><b>إجمالي الشيكات التي لم تُصرف بعد</b></td><td class="n"><b>${money(unTot)}</b></td><td colspan="${canEdit ? 3 : 2}"></td></tr>`
      })}</div>` : '')
      + grid('chq', [...baseCols, ...mvCol, ...actCol], mainRows, {
        title: S.chqReorder ? '🧾 الشيكات (وضع الترتيب اليدوي)' : '🧾 سجل الشيكات المنصرفة',
        file: 'cheques', attr: c => `data-chq="${c.id}"`, empty: 'لا شيكات',
        foot: `<tr><td colspan="4"><b>الإجمالي المصروف (بدون الملغى ولم يُصرف)</b></td><td class="n"><b>${money(clTot)}</b></td><td colspan="${(canEdit ? 3 : 2) + (S.chqReorder ? 1 : 0)}"></td></tr>`
      });
  })();
}
function chequeView() {
  const c = S.cheque; if (!c) return '';
  const st = c.settlement;
  return `<a href="#/cheques" class="btn sm sec" style="display:inline-block;margin-bottom:10px;text-decoration:none">→ الشيكات</a>
  <div class="card"><h2>شيك ${esc(c.cheque_no || 'بدون رقم')}<span class="sp"></span>${stPill(c.status)}</h2>
    ${kvh('المستفيد', esc(c.payee_name))}${kvh('التاريخ', dt(c.issue_date))}${kvh('المبلغ', money(c.amount))}${kvh('الغرض', esc(purposeLabel(c.purpose, c.notes)))}
    ${kvh('السند', c.decision ? '⚖️ قرار ' + esc(c.decision.decision_no + ' — ' + c.decision.text) : c.basis === 'اللائحة المالية' ? '📜 اللائحة المالية (منح الزواج والوفاة والعهد والسلف)' : '<span class="warn-t">⚠️ يحتاج ربطاً بقرار مجلس (أنشطة/رحلات/إفطار/مسابقات)</span>')}
    ${c.notes ? kvh('البيان', esc(c.notes)) : ''}
    ${kvh('تاريخ الصرف', c.status === 'ملغى' ? `<span class="pill bad">ملغى</span> ${esc(c.void_reason || '')}` : c.cleared_date ? `<span class="pill ok">${dt(c.cleared_date)}</span>` : '<span class="pill warn">لم يُصرف بعد</span>')}
    <div class="row" style="margin-top:10px;gap:6px;flex-wrap:wrap">
    ${can('treasury.cheque.issue') && c.status !== 'ملغى' ? '<button class="btn sm gold" data-act="chqEdit">✏️ تعديل الشيك</button>' : ''}
    <button class="btn sm sec" data-act="chqMemberReq">🖨️ طلب الصرف المقدم من العضو</button>
    <button class="btn sm sec" data-act="voucher">🖨️ سند الصرف</button>
    ${c.entry_id ? `<button class="btn sm sec" data-entry="${c.entry_id}">عرض القيد</button>` : ''}
    ${c.void_entry_id ? `<button class="btn sm sec" data-entry="${c.void_entry_id}">قيد الإلغاء</button>` : ''}
    ${can('treasury.cheque.issue') && c.status !== 'ملغى' ? `<button class="btn sm ${c.cleared_date ? 'sec' : ''}" data-act="chqClear">${c.cleared_date ? 'إلغاء تأكيد الصرف' : '✓ تأكيد الصرف من البنك'}</button>` : ''}
    ${can('treasury.cheque.issue') && c.status === 'صادر' && !c.cleared_date && !st ? '<button class="btn sm bad" data-act="chqVoid">✗ إلغاء الشيك</button>' : ''}
    ${can('users.manage') && (!st || st.status !== 'معتمدة') ? '<button class="btn sm bad" data-act="chqAdminDel" title="حذف نهائي للشيك وقيده (للمطابقة التاريخية)">🗑️ حذف نهائي (المدير)</button>' : ''}
    ${c.requires_settlement && c.status === 'صادر' && can('treasury.settlement') ? `<button class="btn sm gold" data-act="settleNew">${st && st.status === 'مسودة' ? '✏️ استكمال مسودة التسوية' : 'تسوية العهدة'}</button>` : ''}</div></div>
  ${st ? `<div class="card"><h2>🧮 التسوية (${dt(st.settle_date)})<span class="sp"></span><span class="pill ${st.status === 'مسودة' ? 'warn' : 'ok'}">${esc(st.status || 'معتمدة')}</span></h2>
    ${st.status === 'مسودة' ? '<div class="alert warn">مسودة محفوظة — لا قيد ولا مزايا لحد الاعتماد.</div>' : ''}
    ${(st.cheques || []).length > 1 ? kvh('شيكات المجموعة', st.cheques.map(x => `<a href="#/cheque/${x.id}">${esc(x.cheque_no || 'بدون رقم')}</a> (${money(x.amount)})`).join(' + ')) : ''}
    ${kvh('العهدة', money(st.advance))}${+st.prev_balance ? kvh('رصيد مرحّل سابق' + (st.carried_from_no ? ' من شيك ' + esc(st.carried_from_no) : ''), money(st.prev_balance)) : ''}
    ${+st.subscriptions ? kvh('اشتراكات المشاركين', money(st.subscriptions)) : ''}${kvh('المصروف', money(st.spent))}
    ${+st.returned ? kvh(esc(st.return_mode), money(st.returned)) : ''}
    ${sortSettleLines(st.lines).map(l => `<div class="kv"><span>${esc(l.category)}${l.notes ? ' <small class="muted">' + esc(l.notes) + '</small>' : ''}</span><span>${money(l.amount)}</span></div>`).join('')}
    <div class="row" style="margin-top:8px">
    <button class="btn sm gold" type="button" data-stlprt="${st.id}">🖨️ كشف التسوية (A4)</button>
    ${st.entry_id ? `<button class="btn sm sec" data-entry="${st.entry_id}">عرض قيد التسوية</button>` : ''}
    ${st.status === 'مسودة' && can('treasury.settlement') ? '<button class="btn sm bad" data-act="stlDraftDel">🗑️ حذف المسودة</button>' : ''}
    ${st.status !== 'مسودة' && can('finance.journal') ? '<button class="btn sm bad" data-act="stlReverse">↩️ استرجاع التسوية (قيد عكسي)</button>' : ''}</div></div>` : ''}
  ${(c.reversed || []).length ? `<div class="card"><h2>↩️ تسويات مسترجعة</h2>${c.reversed.map(r => `<div class="kv"><span>${dt(r.settle_date)} — مصروف ${money(r.spent)} <small class="muted">السبب: ${esc(r.reason || '')}</small></span>
    <span class="row" style="gap:6px"><button class="btn sm sec" data-stlprt="${r.id}">🖨️ الكشف</button>${r.reverse_entry_id ? `<button class="btn sm sec" data-entry="${r.reverse_entry_id}">القيد العكسي</button>` : ''}</span></div>`).join('')}</div>` : ''}
  ${docsBox('cheque', c.id, '📎 مستندات الشيك والتسوية (قرار، فواتير، إيصالات)')}`;
}
function receiptsView() {
  return finTabs('#/receipts') + `${can('treasury.receipt') ? '<div class="card"><button class="btn" data-act="rcptNew">+ إيداع / تحصيل / رسوم</button></div>' : ''}
  ${grid('rcpt', [
    { t: 'التاريخ', v: r => dt(r.receipt_date), raw: r => r.receipt_date },
    { t: 'رقم الإيصال', v: r => esc(r.receipt_no), raw: r => r.receipt_no },
    { t: 'النوع', v: r => `<b>${esc(r.kind)}</b>`, raw: r => r.kind },
    { t: 'الجهة', v: r => esc(r.party || '—'), raw: r => r.party || '' },
    { t: 'المبلغ', v: r => money(r.amount), raw: r => +r.amount, num: true },
    { t: 'سند / إجراء', v: r => `<span class="row" style="gap:4px;flex-wrap:nowrap"><button class="btn sm sec" data-rcptv="${r.id}">🖨️ سند</button>${can('users.manage') ? `<button class="btn sm gold" data-rcpted="${r.id}" title="تعديل السند (المدير)">✏️</button><button class="btn sm bad" data-rcptdel="${r.id}" title="حذف السند والقيد (المدير)">🗑️</button>` : ''}</span>`, raw: () => '' },
  ], (S.receipts || []).filter(r => !isBankFee(r)), { title: '📥 المقبوضات (سندات القبض)', file: 'receipts', attr: r => r.entry_id ? `data-entry="${r.entry_id}"` : '', empty: 'لا مقبوضات في الفترة',
    foot: `<tr><td colspan="4"><b>الإجمالي</b></td><td class="n"><b>${money((S.receipts || []).filter(r => !isBankFee(r)).reduce((x, r) => x + +r.amount, 0))}</b></td><td></td></tr>` })}
  ${grid('bankfee', [
    { t: 'التاريخ', v: r => dt(r.receipt_date), raw: r => r.receipt_date },
    { t: 'رقم الإشعار', v: r => esc(r.receipt_no), raw: r => r.receipt_no },
    { t: 'البيان', v: r => esc(r.notes || 'رسوم وعمولات بنكية'), raw: r => r.notes || '' },
    { t: 'المبلغ المخصوم', v: r => money(r.amount), raw: r => +r.amount, num: true },
    { t: 'مستند / إجراء', v: r => `<span class="row" style="gap:4px;flex-wrap:nowrap"><button class="btn sm sec" data-rcptv="${r.id}">🖨️ إشعار</button>${can('users.manage') ? `<button class="btn sm gold" data-rcpted="${r.id}" title="تعديل الإشعار (المدير)">✏️</button><button class="btn sm bad" data-rcptdel="${r.id}" title="حذف الإشعار والقيد (المدير)">🗑️</button>` : ''}</span>`, raw: () => '' },
  ], (S.receipts || []).filter(isBankFee), { title: '🏦 إشعارات الخصم البنكي (رسوم وعمولات — مصروف حـ/ 5502)', file: 'bank-fees', attr: r => r.entry_id ? `data-entry="${r.entry_id}"` : '', empty: 'لا رسوم بنكية في الفترة',
    foot: `<tr><td colspan="3"><b>إجمالي الرسوم والعمولات</b></td><td class="n"><b>${money((S.receipts || []).filter(isBankFee).reduce((x, r) => x + +r.amount, 0))}</b></td><td></td></tr>` })}`;
}


// ───────── الموازنة التقديرية مقابل الفعلي ─────────
function budgetView() {
  const b = S.bud || {}, items = b.items || [], ed = S.budEdit;
  const part = type => { const rows = items.filter(x => x.type === type), bt = rows.reduce((a, x) => a + +x.budget, 0), at = rows.reduce((a, x) => a + +x.actual, 0);
    const groups = [...new Set(rows.map(x => x.grp))];
    const pctBar = (a, bd) => { if (!+bd) return '<span class="muted">—</span>'; const p = Math.round(100 * a / bd), over = type === 'مصروفات' ? p > 100 : p < 100;
      return `<div class="pb ${over ? 'bad' : 'ok'}"><i style="width:${Math.min(p, 100)}%"></i></div><small>${numAr(p)}%</small>`; };
    return { bt, at, html: `<div class="card"><h2>${type === 'إيرادات' ? '⬆️ الإيرادات' : '⬇️ المصروفات'}</h2><div class="gtw"><table class="bt">
      <thead><tr><th>الحساب</th><th class="n">الموازنة</th><th class="n">الفعلي</th><th class="n">الانحراف</th><th>نسبة التنفيذ</th></tr></thead><tbody>
      ${groups.map(g => { const gr = rows.filter(x => x.grp === g), gb = gr.reduce((a, x) => a + +x.budget, 0), ga = gr.reduce((a, x) => a + +x.actual, 0);
        return `<tr class="bg"><td>${esc(g)} — ${esc(gr[0].grp_name || '')}</td><td class="n">${money(gb)}</td><td class="n">${money(ga)}</td><td class="n">${money(gb - ga)}</td><td>${pctBar(ga, gb)}</td></tr>` +
          gr.map(x => `<tr><td data-l="الحساب"><span class="muted">${esc(x.code)}</span> ${esc(x.name)}</td>
            <td class="n" data-l="الموازنة">${ed ? `<input class="input bi" type="number" min="0" step="0.01" data-bacc="${esc(x.code)}" value="${+x.budget || ''}" placeholder="0">` : money(x.budget)}</td>
            <td class="n" data-l="الفعلي"><a href="#/ledger/${esc(x.code)}">${money(x.actual)}</a></td>
            <td class="n ${(type === 'مصروفات' ? +x.budget - +x.actual : +x.actual - +x.budget) < 0 && +x.budget ? 'neg' : ''}" data-l="الانحراف">${money(+x.budget - +x.actual)}</td>
            <td data-l="التنفيذ">${pctBar(+x.actual, +x.budget)}</td></tr>`).join(''); }).join('')}
      </tbody><tfoot><tr><td>الإجمالي</td><td class="n">${money(bt)}</td><td class="n">${money(at)}</td><td class="n">${money(bt - at)}</td><td>${pctBar(at, bt)}</td></tr></tfoot></table></div></div>` };
  };
  const rv = part('إيرادات'), ex = part('مصروفات');
  const kpi = (i, v, l, c = '') => `<div class="kpi ${c}"><i>${i}</i><div><b>${v}</b><small>${l}</small></div></div>`;
  return finTabs('#/budget') + `<div class="card"><form id="byr" class="row"><select class="input" style="flex:1" name="year">${(b.years || []).map(y => `<option ${+y === +b.year ? 'selected' : ''}>${y}</option>`).join('')}</select>
      <button class="btn">عرض</button>${ed ? '<button class="btn gold" type="button" data-act="budSave">💾 حفظ الموازنة</button>' : ''}<button class="btn sec" type="button" data-act="budPrint">🖨️ طباعة الموازنة</button></form>
      <div class="muted" style="margin-top:6px">الموازنة التقديرية لسنة ${b.year} مقابل الفعلي من القيود المرحّلة.${ed ? ' اكتب مبلغ كل بند ثم احفظ — كل تعديل يُسجَّل في سجل التدقيق.' : ''}</div></div>
    <div class="kpis">${kpi('⬆️', money(rv.bt), 'إيرادات مقدّرة')}${kpi('✅', money(rv.at), 'إيرادات فعلية', rv.at >= rv.bt ? 'ok' : 'warn')}
      ${kpi('⬇️', money(ex.bt), 'مصروفات مقدّرة')}${kpi('🧾', money(ex.at), 'مصروفات فعلية', ex.at > ex.bt && ex.bt ? 'bad' : 'ok')}
      ${kpi('📊', money(rv.bt - ex.bt), 'الفائض المقدّر')}${kpi(rv.at - ex.at >= 0 ? '📈' : '📉', money(rv.at - ex.at), 'الفائض الفعلي', rv.at - ex.at >= 0 ? 'ok' : 'bad')}</div>
    <div id="buderr"></div>${rv.html}${ex.html}`;
}

// ───────── البنك: المطابقة ودفاتر الشيكات ─────────
function bankView() {
  const r = S.recon || {}, f = S.bankF || {}, ed = can('treasury.cheque.issue'), diff = r.difference == null ? null : +r.difference, today = todayEg();
  const rows = (items, kind) => items.map(x => `<tr><td>${ed ? `<input type="checkbox" data-clr="${kind}" value="${x.id}">` : ''}</td>
      <td>${dt(kind === 'cheque' ? x.issue_date : x.receipt_date)}</td><td>${esc(kind === 'cheque' ? (x.cheque_no || '—') : x.receipt_no)}</td>
      <td>${esc(kind === 'cheque' ? x.payee_name : (x.kind + (x.party ? ' — ' + x.party : '')))}${x.stale ? ' <span class="pill bad">متقادم +6 شهور</span>' : ''}</td><td class="n">${money(x.amount)}</td>
      ${kind === 'cheque' ? `<td>${ed ? `<button class="btn sm sec" data-chqgo="${x.id}">فتح</button>` : ''}</td>` : '<td></td>'}</tr>`).join('');
  return finTabs('#/bank') + `<div class="card"><form id="bankf" class="row">
      <label style="flex:1;min-width:140px"><span class="muted" style="font-size:12px">تاريخ كشف البنك</span><input class="input" type="date" name="date" value="${esc(f.date || r.date || today)}"></label>
      <label style="flex:1;min-width:140px"><span class="muted" style="font-size:12px">الرصيد في كشف البنك</span><input class="input" type="number" step="0.01" name="stmtBalance" value="${esc(f.stmtBalance ?? '')}" placeholder="مثال: 14000"></label>
      <button class="btn" style="align-self:flex-end">احسب المطابقة</button>
      <button class="btn sec" type="button" data-act="bankRepPrint" style="align-self:flex-end">🖨️ طباعة مذكرة التسوية</button></form></div>
    <div class="card recon"><h2>🏦 مذكرة تسوية البنك — ${dt(r.date)}</h2>
      ${kvh('الرصيد في الدفاتر (حساب 1102)', money(r.book_balance))}
      ${kvh(`(+) شيكات صادرة لم تُصرف بعد <small class="muted">(${numAr((r.cheques || []).length)})</small>`, money(r.outstanding_cheques))}
      ${kvh(`(−) إيداعات لم تظهر في البنك بعد <small class="muted">(${numAr((r.deposits || []).length)})</small>`, money(r.deposits_in_transit))}
      ${kvh('<b>= الرصيد المتوقع في كشف البنك</b>', `<b>${money(r.adjusted)}</b>`)}
      ${r.stmt_balance != null ? kvh('الرصيد الفعلي في كشف البنك', money(r.stmt_balance)) : ''}
      ${diff == null ? '<div class="alert warn" style="margin-top:10px">اكتب رصيد كشف البنك واحسب المطابقة.</div>'
        : `<div class="alert ${Math.abs(diff) < 0.01 ? 'ok' : 'bad'}" style="margin-top:10px;font-size:16px">${Math.abs(diff) < 0.01 ? '✓ مطابق — لا يوجد فرق' : `فرق غير مفسَّر: <b>${money(diff)}</b><br><small>علِّم الشيكات اللي ظهرت في كشف البنك كـ«منصرفة»، والإيداعات اللي ظهرت كـ«مودعة». الفرق الباقي غالباً مصاريف أو فوايد بنكية في الكشف ماتسجّلتش — سجّلها من «المقبوضات» (رسوم بنكية / إيرادات أخرى).</small>`}</div>`}
      ${ed && diff != null ? `<div class="row" style="margin-top:10px"><button class="btn sec" data-act="reconSave">💾 حفظ المطابقة</button>${Math.abs(diff) < 0.01 ? '<button class="btn gold" data-act="reconApprove">✓ اعتماد المطابقة</button>' : ''}</div>` : ''}</div>
    ${ed ? `<div class="card"><details class="paste"><summary><b>📋 لصق كشف البنك</b> </summary>
      
      <textarea class="input" id="stmtBox" rows="6" dir="ltr" style="margin-top:6px" placeholder="مثال: 15/11/2026  شيك 100006859333  300.00"></textarea>
      <button class="btn sm" data-act="stmtMatch" style="margin-top:6px">مطابقة</button><div id="stmtRes"></div></details></div>` : ''}
    <div class="card"><h2>🧾 شيكات صادرة لم تُصرف من البنك<span class="sp"></span>${ed ? '<input class="input" type="date" id="clrDate" style="max-width:160px" value="' + esc(f.date || today) + '"><button class="btn sm" data-act="clrSel" data-kind="cheque">✓ المحدد ظهر في الكشف</button>' : ''}</h2>
      
      <div class="gtw"><table class="bt"><thead><tr><th>${ed ? '<input type="checkbox" data-all="cheque">' : ''}</th><th>التاريخ</th><th>رقم الشيك</th><th>المستفيد</th><th class="n">المبلغ</th><th></th></tr></thead>
      <tbody>${rows(r.cheques || [], 'cheque') || '<tr><td colspan="6"><div class="empty">لا شيكات معلّقة 👌</div></td></tr>'}</tbody></table></div></div>
    <div class="card"><h2>📥 إيداعات لم تظهر في البنك<span class="sp"></span>${ed ? '<button class="btn sm" data-act="clrSel" data-kind="receipt">✓ المحدد ظهر في الكشف</button>' : ''}</h2>
      <div class="gtw"><table class="bt"><thead><tr><th>${ed ? '<input type="checkbox" data-all="receipt">' : ''}</th><th>التاريخ</th><th>الإيصال</th><th>البيان</th><th class="n">المبلغ</th><th></th></tr></thead>
      <tbody>${rows(r.deposits || [], 'receipt') || '<tr><td colspan="6"><div class="empty">لا إيداعات معلّقة</div></td></tr>'}</tbody></table></div></div>
    ${ed ? `<div class="card"><h2>⚡ تأكيد جماعي للفترات القديمة</h2>
      <div class="row" style="margin-top:8px"><input class="input" type="date" id="uptoDate" style="max-width:180px"><button class="btn sec" data-act="clrUpto">تأكيد كل ما قبل هذا التاريخ</button></div></div>` : ''}
    <div class="card"><h2>📚 المطابقات السابقة</h2>${(r.history || []).map(x => kvh(`${dt(x.stmt_date)} <span class="pill ${x.status === 'معتمدة' ? 'ok' : ''}">${esc(x.status)}</span> <small class="muted">${esc(x.created_by || '')}${x.approved_by ? ' · اعتمد ' + esc(x.approved_by) : ''}</small>`,
      `${money(x.stmt_balance)} <small class="muted">فرق ${money(x.difference)}</small>`)).join('') || '<div class="empty">لا مطابقات محفوظة</div>'}</div>`;
}

function matchStatement() {
  const r = S.recon || {}, norm = v => String(v).replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[٬،]/g, ',').replace(/٫/g, '.');
  const lines = norm($('#stmtBox').value).split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  const chq = {}; (r.cheques || []).forEach(c => { if (c.cheque_no) chq[String(c.cheque_no)] = c; });
  const deps = (r.deposits || []).slice(), usedDep = new Set(), hits = [], unmatched = [];
  let lastDate = null;
  for (const l of lines) {
    const dm = l.match(/(\d{1,2}[-/.]\d{1,2}[-/.]\d{4}|\d{4}[-/.]\d{1,2}[-/.]\d{1,2})/), date = dm ? parseAnyDate(dm[1]) : lastDate; if (date) lastDate = date;
    const amounts = (l.replace(dm ? dm[1] : '', ' ').match(/\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+\.\d{1,2}|\d+/g) || []).map(x => +x.replace(/,/g, ''));
    const tokens = l.match(/\d{6,18}/g) || [];
    const c = tokens.map(t => chq[t] || Object.values(chq).find(x => x.cheque_no.endsWith(t) && t.length >= 6)).find(Boolean);
    if (c) { const okAmt = amounts.some(a => Math.abs(a - +c.amount) < 0.01);
      const cb = document.querySelector(`[data-clr=cheque][value="${c.id}"]`); if (cb && okAmt) { cb.checked = true; cb.closest('tr').classList.add('hit'); }
      hits.push({ kind: 'شيك ' + c.cheque_no, amt: +c.amount, date, ok: okAmt }); delete chq[c.cheque_no]; continue; }
    const d = deps.find(x => !usedDep.has(x.id) && amounts.some(a => Math.abs(a - +x.amount) < 0.01));
    if (d) { usedDep.add(d.id); const cb = document.querySelector(`[data-clr=receipt][value="${d.id}"]`); if (cb) { cb.checked = true; cb.closest('tr').classList.add('hit'); }
      hits.push({ kind: 'إيداع ' + d.receipt_no, amt: +d.amount, date, ok: true }); continue; }
    const big = amounts.filter(a => a > 0 && a < 1e8); if (big.length) unmatched.push({ l, date });
  }
  const dates = hits.filter(h => h.ok && h.date).map(h => h.date).sort(); if (dates.length && $('#clrDate')) $('#clrDate').value = dates[dates.length - 1];
  $('#stmtRes').innerHTML = `<div class="alert ${hits.length ? 'ok' : 'warn'}" style="margin-top:8px">اتعلّم ${hits.filter(h => h.ok).length} (شيكات وإيداعات) — راجعهم في الجداول تحت (باللون الأخضر) واضغط «✓ المحدد ظهر في الكشف».
    ${hits.filter(h => !h.ok).length ? `<br>⚠️ رقم شيك موجود بس المبلغ مختلف: ${hits.filter(h => !h.ok).map(h => esc(h.kind)).join('، ')}` : ''}</div>
    ${unmatched.length ? `<div class="alert warn">سطور مالهاش مقابل في الدفاتر (${unmatched.length}) — غالباً مصاريف/فوائد بنكية أو تحويلات لازم تتسجّل من «المقبوضات»:<br><span dir="ltr" style="font-size:12px">${unmatched.slice(0, 30).map(u => esc(u.l)).join('<br>')}</span></div>` : ''}`;
}
const BOOK_ST_CLS = { 'جديد': 'warn', 'نشط': 'ok', 'منتهي': '', 'ملغى': 'bad' };
function booksView() {
  const items = S.books || [], ed = can('treasury.cheque.issue'), open = S.bookOpen;
  const tot = k => items.reduce((a, b) => a + (+b[k] || 0), 0);
  const row = b => {
    const used = (+b.issued || 0) > 0;
    return `<tr class="${open === b.id ? 'on' : ''}">
      <td><b>${esc(b.book_no || '—')}</b></td>
      <td class="c"><span class="dt">${esc(b.first_no)}</span><br><span class="dt">${esc(b.last_no)}</span></td>
      <td class="c">${dt(b.received_date)}</td>
      <td class="c"><span class="pill ${BOOK_ST_CLS[b.status] || ''}">${esc(b.status === 'جديد' ? 'جديد (تحت اليد)' : b.status)}</span></td>
      <td class="c">${numAr(b.size)}</td><td class="c">${numAr((+b.issued || 0) - (+b.voided || 0))}</td><td class="c">${numAr(b.voided)}</td>
      <td class="c">${numAr(b.spoiled_t ?? b.spoiled)}</td><td class="c">${numAr(b.cancelled || 0)}</td>
      <td class="c">${numAr(b.outstanding)}</td><td class="c"><b>${numAr(Math.max(0, +b.remaining || 0))}</b></td>
      <td class="c">${b.next_no ? `<span class="dt">${esc(b.next_no)}</span>` : '<span class="muted">خلص</span>'}</td>
      <td class="c" style="white-space:nowrap">
        <button class="btn sm sec" data-bookopen="${b.id}">${open === b.id ? '▲' : '▼'} تفاصيل</button>
        <button class="btn sm gold" data-bookrep="${b.id}">🖨️ تقرير</button>
      </td></tr>
      ${open === b.id ? `<tr class="bk-det"><td colspan="13">
        ${(b.gaps || []).length ? `<div class="alert warn">⚠️ أرقام متخطّاة (لا شيك ولا مسجّلة تالفة/ملغاة): ${b.gaps.map(g => `<span class="dt">${esc(g)}</span>`).join('، ')}</div>` : ''}
        ${(b.spoiled_list || []).length ? `<table class="bnk-stmt-tbl" style="margin:6px 0"><thead><tr><th class="c">رقم الورقة</th><th class="c">النوع</th><th class="c">التاريخ</th><th>السبب</th></tr></thead><tbody>
          ${b.spoiled_list.map(x => `<tr><td class="c"><span class="dt">${esc(x.cheque_no)}</span></td><td class="c"><span class="pill ${x.kind === 'ملغى' ? 'bad' : 'warn'}">${esc(x.kind === 'ملغى' ? 'ملغاة' : 'تالفة')}</span></td><td class="c">${dt(x.date)}</td><td>${esc(x.reason)}</td></tr>`).join('')}</tbody></table>` : '<div class="muted">لا أوراق تالفة أو ملغاة مسجّلة على الدفتر.</div>'}
        ${ed ? `<div class="row" style="margin-top:8px;gap:6px;flex-wrap:wrap">
          <input class="input" placeholder="رقم الورقة" data-spno="${b.id}" dir="ltr" inputmode="numeric" style="flex:1;min-width:140px">
          <select class="input" data-spk="${b.id}" style="flex:0 0 150px"><option value="تالف">ورقة تالفة</option><option value="ملغى">ورقة ملغاة</option></select>
          <input class="input" placeholder="السبب" data-spr="${b.id}" style="flex:2;min-width:160px">
          <button class="btn sm bad" data-spoil="${b.id}">تسجيل الورقة</button>
          <button class="btn sm sec" data-bookedit="${b.id}">✏️ تعديل الدفتر</button>${used ? '' : `<button class="btn sm bad" data-bookdel="${b.id}">🗑️ حذف الدفتر</button>`}
          ${b.status === 'جديد' ? `<button class="btn sm" data-bookact="${b.id}">▶️ بدء الاستخدام (نشط)</button>` : ''}
          ${b.status === 'نشط' ? `<button class="btn sm sec" data-bookclose="${b.id}">إقفال الدفتر</button>` : ''}
          ${used ? '<span class="muted" style="font-size:12px">لا يُحذف دفتر صدر منه شيك — يُقفل «منتهي».</span>' : ''}</div>` : ''}
      </td></tr>` : ''}`;
  };
  return finTabs('#/chqbooks') + `${ed ? `<div class="card"><h2>➕ تسجيل دفتر شيكات</h2><form id="cbf" class="row" style="gap:6px;flex-wrap:wrap">
      <input class="input" name="bookNo" placeholder="رقم الدفتر" style="flex:1;min-width:110px">
      <input class="input" name="firstNo" placeholder="أول رقم شيك" required inputmode="numeric" dir="ltr" style="flex:2;min-width:150px">
      <input class="input" name="lastNo" placeholder="آخر رقم شيك" required inputmode="numeric" dir="ltr" style="flex:2;min-width:150px">
      <input class="input" type="date" name="receivedDate" title="تاريخ الاستلام" style="flex:1;min-width:130px">
      <select class="input" name="status" style="flex:1;min-width:150px"><option value="جديد">جديد (تحت اليد)</option><option value="نشط">نشط (قيد الاستخدام)</option></select>
      <button class="btn">تسجيل</button></form><div id="cberr"></div></div>` : ''}
    <div class="card"><div class="row" style="align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px">
      <h2 style="margin:0;flex:1">📗 دفاتر الشيكات <small class="muted">(من الأقدم للأحدث)</small></h2>
      <a class="btn sm sec" href="#/bankaccts" style="text-decoration:none">🏦 حسابات النقابة البنكية</a>
      ${items.length ? '<button class="btn sm gold" type="button" data-act="allBooksRep">🖨️ تقرير شامل (A4 أفقي)</button>' : ''}</div>
      ${items.length ? `<div class="bnk-stmt-wrap"><table class="bnk-stmt-tbl bk-tbl"><thead><tr><th>الدفتر</th><th class="c">النطاق</th><th class="c">الاستلام</th><th class="c">الحالة</th><th class="c">أوراق</th><th class="c">صحيح</th><th class="c">شيك ملغى</th><th class="c">تالفة</th><th class="c">ملغاة</th><th class="c">معلّق</th><th class="c">متبقي</th><th class="c">التالي</th><th class="c">إجراءات</th></tr></thead>
        <tbody>${items.map(row).join('')}</tbody>
        <tfoot><tr><th colspan="4">الإجمالي (${numAr(items.length)} دفتر)</th><th class="c">${numAr(tot('size'))}</th><th class="c">${numAr(tot('issued') - tot('voided'))}</th><th class="c">${numAr(tot('voided'))}</th><th class="c">${numAr(items.reduce((a, b) => a + (+(b.spoiled_t ?? b.spoiled) || 0), 0))}</th><th class="c">${numAr(tot('cancelled'))}</th><th class="c">${numAr(tot('outstanding'))}</th><th class="c">${numAr(tot('remaining'))}</th><th colspan="2"></th></tr></tfoot></table></div>`
      : '<div class="empty">لا دفاتر مسجّلة بعد — سجّل الدفتر بأول وآخر رقم.</div>'}</div>`;
}

// ───────── سجل حسابات النقابة البنكية ─────────
function bankAcctsView() {
  const items = S.baccts || [], ed = S.bacctsEdit;
  return finTabs('#/bank') + `<div class="card"><div class="row" style="align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px">
      <h2 style="margin:0;flex:1">🏦 حسابات النقابة والبنوك المتعامل معها</h2>
      ${ed ? '<button class="btn sm" data-act="bacctNew">➕ إضافة حساب</button>' : ''}
      ${items.length ? '<button class="btn sm gold" data-act="bacctPrint">🖨️ طباعة</button>' : ''}</div>
    <div class="muted" style="margin-bottom:8px">الرصيد اليدوي = الرصيد الظاهر بآخر كشف حساب من البنك وتاريخه، ويُقارن تلقائياً بالرصيد الدفتري للحساب المرتبط في نفس التاريخ للمراجعة اليدوية.</div>
    ${items.length ? `<div class="bnk-stmt-wrap"><table class="bnk-stmt-tbl"><thead><tr><th>البنك / الفرع</th><th class="c">رقم الحساب</th><th class="c">IBAN</th><th class="c">النوع</th><th class="c">حساب الأستاذ</th><th class="n">الرصيد اليدوي (كشف البنك)</th><th class="c">تاريخ الكشف</th><th class="n">الرصيد الدفتري بنفس التاريخ</th><th class="n">الفرق</th><th class="c">الحالة</th>${ed ? '<th></th>' : ''}</tr></thead><tbody>
      ${items.map(a => { const df = a.manual_balance != null && a.book_balance != null ? +a.manual_balance - +a.book_balance : null;
        return `<tr><td><b>${esc(a.bank_name)}</b>${a.branch ? `<div class="muted" style="font-size:12px">${esc(a.branch)}</div>` : ''}</td>
        <td class="c"><span class="dt">${esc(a.account_no)}</span></td><td class="c"><span class="dt" style="font-size:11px">${esc(a.iban || '—')}</span></td><td class="c">${esc(a.account_type || '—')}</td>
        <td class="c">${a.gl_account ? `<a href="#/ledger/${esc(a.gl_account)}">${esc(a.gl_account)}</a> ${esc(a.gl_name || '')}` : '—'}</td>
        <td class="n">${a.manual_balance != null ? money(a.manual_balance) : '—'}</td><td class="c">${a.balance_date ? dt(a.balance_date) : '<span class="warn-t">لم يُسجّل</span>'}</td>
        <td class="n">${a.book_balance != null ? money(a.book_balance) : '—'}</td>
        <td class="n">${df == null ? '—' : Math.abs(df) < 0.005 ? '<span class="pill ok">مطابق</span>' : `<b class="warn-t">${money(df)}</b>`}</td>
        <td class="c"><span class="pill ${a.active ? 'ok' : ''}">${a.active ? 'نشط' : 'مغلق'}</span></td>
        ${ed ? `<td class="c" style="white-space:nowrap"><button class="btn sm sec" data-bacct="${a.id}">✏️ تعديل / تحديث الرصيد</button></td>` : ''}</tr>`; }).join('')}</tbody></table></div>`
      : '<div class="empty">لا توجد حسابات مسجّلة — أضف حسابات النقابة البنكية بأرقامها والرصيد من آخر كشف.</div>'}</div>`;
}
function bacctForm(a) {
  a = a || { active: true, gl_account: '1102', currency: 'ج.م' };
  const f = (n, l, v, x = '') => `<label class="f"><span>${l}</span><input class="input" name="${n}" value="${esc(v ?? '')}" ${x}></label>`;
  return `<h3>${a.id ? '✏️ تعديل حساب بنكي' : '➕ إضافة حساب بنكي'}</h3><form id="baf">
    <div class="grid2">${f('bankName', 'اسم البنك', a.bank_name, 'required')}${f('branch', 'الفرع', a.branch)}</div>
    <div class="grid2">${f('accountNo', 'رقم الحساب', a.account_no, 'required dir="ltr"')}${f('iban', 'IBAN', a.iban, 'dir="ltr"')}</div>
    <div class="grid3">${f('accountType', 'نوع الحساب', a.account_type, 'placeholder="جاري / توفير / ودائع"')}${f('currency', 'العملة', a.currency)}${f('glAccount', 'حساب الأستاذ المرتبط', a.gl_account, 'dir="ltr" placeholder="1102"')}</div>
    <div class="grid2">${f('manualBalance', 'الرصيد اليدوي من كشف الحساب', a.manual_balance, 'type="number" step="0.01" dir="ltr"')}${f('balanceDate', 'تاريخ الكشف', a.balance_date, 'type="date"')}</div>
    <div class="grid2">${f('notes', 'ملاحظات', a.notes)}<label class="f"><span>الحالة</span><select class="input" name="active"><option value="true" ${a.active ? 'selected' : ''}>نشط</option><option value="false" ${a.active ? '' : 'selected'}>مغلق</option></select></label></div>
    <div id="ferr"></div><div class="acts"><button class="btn gold" type="submit">💾 حفظ</button>${a.id ? '<button class="btn bad" type="button" data-bacctdel>🗑️ حذف</button>' : ''}<button class="btn sec" type="button" data-close>إلغاء</button></div></form>`;
}
function bankAcctsReportHTML() {
  const items = S.baccts || [];
  return erpDoc({ kind: 'سجل الحسابات البنكية', code: 'BNK-ACC', refLbl: 'عدد الحسابات', refNo: numAr(items.length),
    date: todayEg(), title: 'سجل حسابات النقابة لدى البنوك والأرصدة اليدوية للمراجعة', sub: 'الرصيد اليدوي من آخر كشف بنكي مقابل الرصيد الدفتري في نفس التاريخ',
    body: `<table class="ed-tbl"><thead><tr><th class="c">م</th><th>البنك / الفرع</th><th class="c">رقم الحساب</th><th class="c">النوع</th><th class="n">رصيد الكشف</th><th class="c">تاريخه</th><th class="n">الرصيد الدفتري</th><th class="n">الفرق</th></tr></thead><tbody>
      ${items.map((a, i) => `<tr><td class="c">${numAr(i + 1)}</td><td>${esc(a.bank_name)}${a.branch ? ' — ' + esc(a.branch) : ''}</td><td class="c">${esc(a.account_no)}</td><td class="c">${esc(a.account_type || '')}</td>
        <td class="n">${a.manual_balance != null ? money(a.manual_balance) : '—'}</td><td class="c">${a.balance_date ? dt(a.balance_date) : '—'}</td><td class="n">${a.book_balance != null ? money(a.book_balance) : '—'}</td>
        <td class="n">${a.manual_balance != null && a.book_balance != null ? money(+a.manual_balance - +a.book_balance) : '—'}</td></tr>`).join('')}</tbody></table>` });
}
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

function memberChequeRequestHTML(c) {
  const pur = purposeLabel(c.purpose, c.notes) || c.purpose || 'صرف مستحق';
  const extra = purposeExtra(c.purpose, c.notes);
  return erpDoc({
    kind: 'طلب صرف مقدم من العضو', code: 'MEM-REQ',
    refLbl: 'مرجع الشيك', refNo: c.cheque_no || 'بدون رقم', date: c.issue_date,
    ctrl: [['الغرض', pur], ['رقم الشيك', c.cheque_no || '—']],
    title: `طلب صرف — ${esc(pur)}`,
    sub: 'طلب مقدم من العضو إلى السيد رئيس اللجنة النقابية باتصالات الدقهلية',
    status: c.status, statusCls: c.status === 'ملغى' ? 'bad' : 'ok',
    sigCols: s => [['مقدّم الطلب (العضو)', c.payee_name || ''], ['أمين الصندوق', s.treasurer], ['رئيس اللجنة النقابية', s.chair]],
    body: `<div class="ed-box grt-addr"><b>السيد / رئيس اللجنة النقابية باتصالات الدقهلية</b><div>تحية طيبة وبعد،،</div>
      <div>أتقدم لسيادتكم أنا العضو <b>${esc(c.payee_name || '')}</b> بطلب صرف <b>${esc(pur)}</b>${extra ? ` (${esc(extra)})` : ''} وفقاً للائحة اللجنة النقابية، وتفضلوا بقبول فائق الاحترام.</div></div>`
      + edMoney(c.amount, 'المبلغ المقرر صرفه') + edGrid([
      [6, 'اسم العضو / مقدّم الطلب', `<b>${esc(c.payee_name || '—')}</b>`],
      [3, 'تاريخ الطلب / الإصدار', dt(c.issue_date)],
      [3, 'الغرض', `<b>${esc(pur)}</b>`],
      [4, 'رقم الشيك الصادر', `<span class="dt">${esc(c.cheque_no || '—')}</span>`],
      [4, 'تاريخ الصرف البنكي', c.cleared_date ? dt(c.cleared_date) : 'لم يُصرف بعد'],
      [4, 'الحالة', esc(c.status || 'صادر')],
      ...(c.notes ? [[12, 'البيان التفصيلي', esc(cleanDesc(c.notes))]] : []),
    ]) + `<div class="ed-box gold"><b>إقرار مقدّم الطلب:</b> أقر أنا الموقّع أدناه بصحة البيانات والمستندات المقدمة واستحقاقي للمبلغ الموضح أعلاه وفقاً للائحة اللجنة النقابية.</div>`
  });
}

function voucherHTML(c) {
  const stTxt = c.status === 'ملغى' ? 'شيك ملغى' : c.cleared_date ? 'منصرف من البنك' : c.status;
  const stCls = c.status === 'ملغى' ? 'bad' : ['مسوّى'].includes(c.status) || c.cleared_date ? 'ok' : 'warn';
  return erpDoc({
    kind: 'سند صرف مالي', code: 'CHQ',
    refLbl: 'رقم الشيك', refNo: c.cheque_no || 'بدون رقم', date: c.issue_date,
    ctrl: [['حساب البنك', '1102 — الجاري'], ['طبيعة الصرف', purposeLabel(c.purpose, c.notes)]],
    title: 'سند صرف بشيك بنكي', sub: 'أمر دفع رسمي مسحوب على الحساب الجاري للجنة النقابية بالبنك',
    status: stTxt, statusCls: stCls,
    sigCols: s => [['توقيع المستلم', c.payee_name], ['أمين الصندوق', s.treasurer], ['رئيس اللجنة النقابية', s.chair]],
    body: edMoney(c.amount, 'صافي قيمة الشيك المنصرف') + edGrid([
      [6, 'يُصرف لأمر السيد / الجهة المستفيدة', `<b>${esc(c.payee_name)}</b>`],
      [3, 'رقم الشيك البنكي', `<span class="dt">${esc(c.cheque_no || 'بدون رقم')}</span>`],
      [3, 'تاريخ الإصدار', dt(c.issue_date)],
      [4, 'الغرض / طبيعة الصرف', esc(purposeLabel(c.purpose, c.notes))],
      [4, 'الحساب المسحوب عليه', '1102 — البنك (الحساب الجاري)'],
      [4, 'موقف التسوية والصرف البنكي', esc(c.status) + (c.cleared_date ? ' · صُرف ' + dt(c.cleared_date) : '')],
      [12, 'وذلك قيمة / البيان التفصيلي للصرف', esc(c.notes || c.purpose)],
      [12, 'سند الاعتماد (قرار مجلس الإدارة)', c.decision ? `قرار مجلس الإدارة رقم (${esc(c.decision.decision_no)}) — ${esc(c.decision.text)}` : 'وفق الصلاحيات المعتمدة باللائحة المالية'],
    ]) + (c.status === 'ملغى' ? `<div class="ed-box" style="border-color:#dc2626;background:#fef2f2;color:#991b1b"><b>✗ تنبيه إلغاء:</b> أُلغي هذا الشيك بقيد عكسي — السبب: ${esc(c.void_reason || '—')}</div>` : '')
      + `<div class="ed-box gold"><b>إقرار استلام:</b> أقر أنا الموقّع أدناه باستلام الشيك البنكي المبيّن رقمه وقيمته أعلاه على سبيل (${esc(c.purpose)})${c.requires_settlement ? '، وأتعهد بتقديم الفواتير ومستندات التسوية المعتمدة في الموعد المقرر باللائحة المالية.' : ' خالصاً ومبرئاً لذمة اللجنة النقابية عن البيان المذكور.'}</div>`
  });
}

const isBankFee = r => r && r.kind === 'رسوم بنكية';
function bankDebitAdviceHTML(r) {
  return erpDoc({
    kind: 'إشعار خصم بنكي', code: 'BANKFEE',
    refLbl: 'رقم الإشعار', refNo: r.receipt_no, date: r.receipt_date,
    ctrl: [['الحساب', '1102 البنك']],
    title: 'إشعار خصم بنكي — رسوم وعمولات', sub: 'مبلغ خصمه البنك من الحساب الجاري للجنة النقابية مقابل رسوم أو عمولات مصرفية',
    status: 'مرحّل بالدفاتر', statusCls: 'ok',
    sigCols: s => [['المحاسب', ''], ['أمين الصندوق', s.treasurer], ['رئيس اللجنة النقابية', s.chair]],
    body: edMoney(r.amount, 'المبلغ المخصوم من البنك') + edGrid([
      [4, 'رقم الإشعار', `<span class="dt">${esc(r.receipt_no)}</span>`],
      [4, 'تاريخ الخصم', dt(r.receipt_date)],
      [4, 'نوع الخصم', 'رسوم وعمولات بنكية'],
      [6, 'الحساب المدين (مصروف)', '5502 — مصروفات ورسوم بنكية'],
      [6, 'الحساب الدائن', '1102 — البنك (الحساب الجاري)'],
      [12, 'البيان', esc(r.notes || 'رسوم وعمولات بنكية وفق كشف الحساب')],
    ]) + `<div class="ed-box">هذا المستند إثبات لمصروف بنكي (خصم من الرصيد) وليس سند قبض؛ قُيّد آلياً من حـ/ مصروفات ورسوم بنكية إلى حـ/ البنك.</div>`
  });
}
function receiptVoucherHTML(r) {
  if (isBankFee(r)) return bankDebitAdviceHTML(r);
  const dest = r.cash_account === '1101' ? '1101 — خزينة اللجنة النقابية' : '1102 — البنك (الحساب الجاري)';
  return erpDoc({
    kind: 'سند قبض وتوريد', code: 'RCPT',
    refLbl: 'رقم الإيصال', refNo: r.receipt_no, date: r.receipt_date,
    ctrl: [['جهة الإيداع', r.cash_account === '1101' ? '1101 الخزينة' : '1102 البنك']],
    title: 'سند قبض وتوريد مالي', sub: 'إيصال استلام وتوريد مبالغ مالية بحسابات اللجنة النقابية',
    status: 'مرحّل بالدفاتر', statusCls: 'ok',
    sigCols: s => [['المُسلِّم / المورِّد', r.party || ''], ['أمين الصندوق', s.treasurer], ['رئيس اللجنة النقابية', s.chair]],
    body: edMoney(r.amount, 'المبلغ المقبوض والمورَّد') + edGrid([
      [6, 'استلمنا من السيد / الجهة', `<b>${esc(r.party || '—')}</b>`],
      [3, 'رقم سند القبض', `<span class="dt">${esc(r.receipt_no)}</span>`],
      [3, 'تاريخ التحصيل', dt(r.receipt_date)],
      [6, 'بند الإيراد / نوع التحصيل', esc(r.kind)],
      [6, 'أُودع في حساب', dest],
      [12, 'وذلك قيمة / البيان التفصيلي', esc(r.notes || r.kind)],
    ]) + `<div class="ed-box">قُيّد المبلغ بالحسابات المالية للجنة النقابية بموجب قيد يومية آلي مرحّل، ويُعد هذا السند إيصالاً رسمياً بالاستلام بعد توقيعه وختمه بخاتم اللجنة.</div>`
  });
}

function grantRequestHTML(g) {
  const p = g.person || (S.me.profile && S.me.profile.person) || {};
  const docsRows = (g.docs || []).map((d, i) => `<tr><td class="c">${numAr(i + 1)}</td><td><b>${esc(d.name)}</b></td><td class="c">${d.received ? '☑ مستوفى ومطابق' : '☐ قيد الاستيفاء'}</td></tr>`).join('')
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
      ...(g.decision ? [[4, 'سند الاعتماد', `قرار رقم (${esc(g.decision.decision_no)})`]] : []),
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
      <table class="ed-tbl"><thead><tr><th class="c" style="width:38px">م</th><th>اسم المشارك</th><th class="c">صلة القرابة</th><th class="c">رقم المقعد</th><th class="n">الاشتراك (ج.م)</th></tr></thead>
      <tbody>${pRows}</tbody>
      <tfoot>
        <tr><th colspan="4">إجمالي قيمة الاشتراك بعد الدعم</th><th class="n">${money(b.total)}</th></tr>
        ${+b.subsidy ? `<tr><th colspan="4">دعم اللجنة النقابية الممنوح للعضو وأسرته</th><th class="n">${money(b.subsidy)}</th></tr>` : ''}
        <tr><th colspan="4">المسدّد الفعلي${+b.direct_paid > 0 ? ' (منه ' + money(b.direct_paid) + ' مباشرة خارج صندوق النقابة)' : ''} · المتبقي للسداد: ${money(rest)} ج.م</th><th class="n">${money(paidAll)}</th></tr>
      </tfoot></table>`
  });
}

function changeReqHTML(items, person) {
  const rows = (items || []).map((r, i) => `<tr><td class="c">${numAr(i + 1)}</td><td><b>${esc(FIELD_LBL[r.field] || r.field)}</b></td><td>${esc(r.old_value || '—')}</td><td><b>${esc(r.new_value)}</b></td><td>${esc(r.reason || '—')}</td><td class="c">${esc(r.status || 'معلّق')}</td></tr>`).join('')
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

function duesReportHTML(d, recon) {
  d = d || {}; const sp = d.split || { local: 6 }, R = recon || [], all = R.reduce((x, r) => x + +r.transfers, 0);
  const rows = R.map((x, i) => `<tr><td class="c">${numAr(i + 1)}</td><td class="c"><b>${esc(x.year)}</b></td><td class="c">${numAr(x.count)}</td><td class="n"><b>${money(x.transfers)}</b></td><td class="c">${numAr(x.members)}</td><td class="n">${money(x.expected)}</td></tr>`).join('')
    || '<tr><td colspan="6" class="c">لا توجد تحويلات مسجّلة</td></tr>';
  return erpDoc({
    kind: 'تقرير إيرادات', code: 'DUES',
    refLbl: 'الحساب', refNo: '4101 — تحويلات النقابة العامة',
    title: 'بيان تحويلات النقابة العامة (حصة اللجنة من الاشتراكات)', sub: 'الأثر المالي من التحويلات الفعلية فقط — المرجع الاسترشادي غير محاسبي',
    body: edMoney(all, 'إجمالي التحويلات الواردة المسجّلة (حـ/ 4101)') + `<div class="ed-sec">التحويلات حسب السنة</div>
      <table class="ed-tbl"><thead><tr><th class="c" style="width:32px">م</th><th class="c">السنة</th><th class="c">عدد التحويلات</th><th class="n">المحوَّل فعلاً</th><th class="c">أعضاء النقابة العامة النشطون</th><th class="n">مرجع استرشادي (${numAr(sp.local)} ج)</th></tr></thead>
      <tbody>${rows}</tbody><tfoot><tr><th colspan="3">الإجمالي</th><th class="n">${money(all)}</th><th colspan="2"></th></tr></tfoot></table>
      <div class="ed-box" style="font-size:12px">الاشتراكات المستقطعة من المرتبات غير ثابتة شهرياً؛ المرجع (${numAr(sp.local)} ج × الأعضاء × الشهور) للاسترشاد والمتابعة مع النقابة العامة فقط ولا يُقيد محاسبياً.</div>`
  });
}
function openAdvancesReportHTML(items) {
  const list = items || [], today = new Date(), age = c => Math.floor((today - new Date(c.issue_date)) / 864e5);
  const tot = list.reduce((a, c) => a + +c.amount, 0);
  const over30 = list.filter(c => age(c) > 30).length, over90 = list.filter(c => age(c) > 90).length;
  const rows = list.map((c, i) => `<tr><td class="c">${numAr(i + 1)}</td><td>${dt(c.issue_date)}</td><td class="c"><span class="dt">${esc(c.cheque_no || '—')}</span></td>
    <td class="nm"><b>${esc(c.payee_name)}</b></td><td>${purposeCell(c.purpose, c.notes)}</td><td class="c">${numAr(age(c))} يوم</td><td class="n"><b>${money(c.amount)}</b></td></tr>`).join('')
    || '<tr><td colspan="7" class="c">لا توجد عُهد أو سلف مفتوحة تحت التسوية حالياً</td></tr>';
  return erpDoc({
    kind: 'تقرير رقابي مالي', code: 'ADV',
    refLbl: 'حساب المراقبة', refNo: '1103 — عُهد مفتوحة',
    title: 'بيان العُهد والسلف المفتوحة تحت التسوية', sub: 'حصر تفصيلي بالشيكات المنصرفة كعُهد أو دعم أنشطة ولم تُقفل بتسوية معتمدة حتى تاريخه',
    status: list.length ? `${numAr(list.length)} عهدة مفتوحة` : 'رصيد صفري منطبق', statusCls: list.length ? 'warn' : 'ok',
    body: edMoney(tot, 'إجمالي رصيد العُهد المفتوحة (حـ/ 1103)') + edGrid([
      [4, 'إجمالي عدد الشيكات المفتوحة', `${numAr(list.length)} شيك`],
      [4, 'عُهد تجاوزت ٣٠ يوماً', `${numAr(over30)} عهدة`],
      [4, 'عُهد متقادمة (+٩٠ يوماً)', `${numAr(over90)} عهدة`],
    ]) + `<div class="ed-sec">بيان الشيكات وأصحاب العُهد وأعمارها الزمنية</div>
      <table class="ed-tbl"><thead><tr><th class="c" style="width:36px">م</th><th>تاريخ الصرف</th><th class="c">رقم الشيك</th><th>صاحب العهدة</th><th>الغرض والبيان</th><th class="c">العمر</th><th class="n">المبلغ (ج.م)</th></tr></thead>
      <tbody>${rows}</tbody><tfoot><tr><th colspan="6">الإجمالي العام للعُهد تحت التسوية</th><th class="n">${money(tot)}</th></tr></tfoot></table>`
  });
}

function partyStatementHTML(x, items) {
  const list = items || [], validTot = list.filter(i => i.status !== 'ملغى').reduce((a, i) => a + +i.amount, 0);
  const rows = list.map((it, i) => `<tr><td class="c">${numAr(i + 1)}</td><td>${dt(it.date)}</td><td class="c">${esc(it.doc || '—')}</td>
    <td>${esc(it.notes || '—')}</td><td class="c">${esc(it.status || '')}</td><td class="n"><b>${money(it.amount)}</b></td></tr>`).join('')
    || '<tr><td colspan="6" class="c">لا توجد معاملات مسجّلة لهذا الطرف</td></tr>';
  return erpDoc({
    kind: 'كشف حساب رسمي', code: 'PRTY',
    refLbl: 'تصنيف الطرف', refNo: x.kind || 'طرف خارجي',
    title: `كشف حساب مالي لطرف خارجي — ${esc(x.name)}`, sub: 'حصر شامل لجميع الشيكات والمدفوعات المسجّلة بالدفاتر المالية للجنة النقابية',
    status: x.active !== false ? 'طرف نشط' : 'موقوف', statusCls: x.active !== false ? 'ok' : 'bad',
    body: edMoney(validTot, 'صافي إجمالي المنصرف المعتمد (بدون الملغى)') + edGrid([
      [5, 'اسم المورد / الجهة', `<b>${esc(x.name)}</b>`],
      [3, 'التصنيف', esc(x.kind || '—')],
      [4, 'رقم التليفون', `<span class="dt">${esc(x.phone || '—')}</span>`],
      [5, 'البطاقة الضريبية / السجل التجاري', esc(x.tax_id || '—')],
      [5, 'العنوان', esc(x.address || '—')],
      [2, 'عدد المعاملات', numAr(list.length)],
    ]) + `<div class="ed-sec">سجل المعاملات والمدفوعات الزمنية</div>
      <table class="ed-tbl"><thead><tr><th class="c" style="width:36px">م</th><th>التاريخ</th><th class="c">المستند / الشيك</th><th>البيان التفصيلي</th><th class="c">الحالة</th><th class="n">المبلغ (ج.م)</th></tr></thead>
      <tbody>${rows}</tbody><tfoot><tr><th colspan="5">صافي الإجمالي المعتمد (مستبعداً الملغى)</th><th class="n">${money(validTot)}</th></tr></tfoot></table>`
  });
}

function financialStatementsReportHTML(t = S.trial) {
  t = t || {};
  const items = t.items || [], names = Object.fromEntries((S.accts || []).map(a => [a.code, a.name])), parents = Object.fromEntries((S.accts || []).map(a => [a.code, a.parent]));
  const grp = (type, val) => {
    const g = {};
    items.filter(x => x.type === type).forEach(x => {
      const k = parents[x.code] || x.code.slice(0, 2), v = val(x);
      if (Math.abs(v) < 0.005) return;
      (g[k] = g[k] || { name: names[k] || k, total: 0, rows: [] }).total += v;
      g[k].rows.push([x.code, x.name, v]);
    });
    return Object.entries(g).sort();
  };
  const tot = gs => gs.reduce((a, [, g]) => a + g.total, 0);
  const pct = (v, base) => base > 0.005 ? numAr(Math.round((1000 * v) / base) / 10) + '%' : '—';
  const renderSec = (gs, base, emptyMsg) => gs.map(([k, g]) =>
    `<tr style="background:#f1f5f9;font-weight:800"><td class="c">${esc(k)}</td><td>${esc(g.name)}</td><td class="n">${money(g.total)}</td><td class="c">${pct(g.total, base)}</td></tr>` +
    g.rows.map(([c, n, v]) => `<tr><td class="c">${esc(c)}</td><td style="padding-inline-start:20px">${esc(n)}</td><td class="n">${money(v)}</td><td class="c">${pct(v, base)}</td></tr>`).join('')
  ).join('') || `<tr><td colspan="4" class="c">${emptyMsg}</td></tr>`;
  const rev = grp('إيرادات', x => +x.credit - +x.debit), exp = grp('مصروفات', x => +x.debit - +x.credit);
  const revTot = tot(rev), expTot = tot(exp), surplus = revTot - expTot;
  const ast = grp('أصول', x => +x.closing), lia = grp('خصوم', x => -x.closing), fnd = grp('أرصدة', x => -x.closing);
  const accum = -items.filter(x => x.type === 'إيرادات' || x.type === 'مصروفات').reduce((a, x) => a + +x.closing, 0);
  const astTot = tot(ast), liaTot = tot(lia), fndTot = tot(fnd), rightTot = liaTot + fndTot + accum, ok = Math.abs(astTot - rightTot) < 0.01;
  const accVal = code => +((items.find(x => x.code === code) || {}).closing || 0);
  return erpDoc({
    kind: 'الميزانية العمومية والحساب الختامي', code: 'BS-FS',
    refLbl: 'تاريخ الميزانية', refNo: t.to || todayEg(), date: t.to,
    ctrl: [['بداية الفترة', dt(t.from)], ['تاريخ الإقفال', dt(t.to)]],
    title: 'الميزانية العمومية (قائمة المركز المالي) والحساب الختامي للإيرادات والمصروفات',
    sub: `معدّة وفق النظام المحاسبي الموحد من واقع القيود المرحّلة عن الفترة من ${dt(t.from)} حتى ${dt(t.to)}`,
    status: ok ? 'ميزانية متوازنة ومطابقة ✓' : 'تحتاج مراجعة توازن', statusCls: ok ? 'ok' : 'bad',
    body: edMoney(astTot, 'إجمالي الميزانية العمومية (إجمالي الأصول = إجمالي الخصوم وصافي الأرصدة)') + edGrid([
      [3, 'إجمالي الإيرادات المحققة', `<b>${money(revTot)} ج.م</b>`],
      [3, 'إجمالي المصروفات والأعباء', `<b>${money(expTot)} ج.م</b>`],
      [3, surplus >= 0 ? 'صافي فائض الفترة' : 'صافي عجز الفترة', `<b style="color:${surplus >= 0 ? '#166534' : '#991b1b'}">${money(Math.abs(surplus))} ج.م</b>`],
      [3, 'نقدية بالبنك والخزينة (1101+1102)', `<b>${money(accVal('1101') + accVal('1102'))} ج.م</b>`],
    ]) + `<div class="ed-sec">أولاً: الحساب الختامي — قائمة الإيرادات والمصروفات (${dt(t.from)} ← ${dt(t.to)})</div>
      <table class="ed-tbl"><thead><tr><th class="c" style="width:76px">رقم الحساب</th><th>بيان الحساب / المجموعة المحاسبية</th><th class="n" style="width:140px">المبلغ (ج.م)</th><th class="c" style="width:72px">الوزن %</th></tr></thead>
      <tbody>
        <tr style="background:#eee8f7;font-weight:800;color:#46256b"><td colspan="2">١. الإيرادات المحققة خلال الفترة</td><td class="n">${money(revTot)}</td><td class="c">١٠٠٪</td></tr>
        ${renderSec(rev, revTot, 'لا توجد إيرادات مسجّلة في الفترة')}
        <tr style="background:#eee8f7;font-weight:800;color:#46256b"><td colspan="2">٢. المصروفات والمنح والأنشطة خلال الفترة</td><td class="n">${money(expTot)}</td><td class="c">١٠٠٪</td></tr>
        ${renderSec(exp, expTot, 'لا توجد مصروفات مسجّلة في الفترة')}
      </tbody>
      <tfoot><tr><th colspan="2">${surplus >= 0 ? 'صافي فائض الإيرادات عن المصروفات المرحّل لقائمة المركز المالي' : 'صافي عجز الفترة المرحّل لقائمة المركز المالي'}</th><th class="n">${money(Math.abs(surplus))}</th><th class="c">${revTot > 0 ? pct(Math.abs(surplus), revTot) : '—'}</th></tr></tfoot></table>
      <div class="ed-sec">ثانياً: الميزانية العمومية (قائمة المركز المالي) كما في ${dt(t.to)}</div>
      <table class="ed-tbl"><thead><tr><th class="c" style="width:76px">رقم الحساب</th><th>بيان الأصول والخصوم وصافي الأرصدة والصناديق</th><th class="n" style="width:140px">الرصيد (ج.م)</th><th class="c" style="width:72px">الوزن %</th></tr></thead>
      <tbody>
        <tr style="background:#eee8f7;font-weight:800;color:#46256b"><td colspan="2">أولاً: الأصول (النقدية بالصندوق والبنوك والعُهد والمدينون)</td><td class="n">${money(astTot)}</td><td class="c">١٠٠٪</td></tr>
        ${renderSec(ast, astTot, 'لا توجد أرصدة أصول')}
        <tr style="background:#eee8f7;font-weight:800;color:#46256b"><td colspan="2">ثانياً: الخصوم والالتزامات المتداولة</td><td class="n">${money(liaTot)}</td><td class="c">${pct(liaTot, rightTot)}</td></tr>
        ${renderSec(lia, rightTot, 'لا توجد التزامات قائمة')}
        <tr style="background:#eee8f7;font-weight:800;color:#46256b"><td colspan="2">ثالثاً: المال الاحتياطي والصناديق والفائض المتراكم</td><td class="n">${money(fndTot + accum)}</td><td class="c">${pct(fndTot + accum, rightTot)}</td></tr>
        ${renderSec(fnd, rightTot, '—')}
        <tr><td class="c">—</td><td>صافي الفائض / (العجز) المتراكم للنشاط حتى ${dt(t.to)}</td><td class="n"><b>${money(accum)}</b></td><td class="c">${pct(Math.abs(accum), rightTot)}</td></tr>
      </tbody>
      <tfoot><tr><th colspan="2">إجمالي الخصوم والمال الاحتياطي والفائض المتراكم (${ok ? 'مطابق لإجمالي الأصول ✓' : 'غير مطابق'})</th><th class="n">${money(rightTot)}</th><th class="c">١٠٠٪</th></tr></tfoot></table>
      <div class="ed-box gold"><b>إقرار واعتماد الميزانية:</b> أُعدت هذه الميزانية العمومية والحساب الختامي من واقع دفاتر اليومية والأستاذ العام والقيود المحاسبية المؤيدة بالمستندات، وتعبّر بصدق وعدالة عن المركز المالي للجنة النقابية في ${dt(t.to)}.</div>`
  });
}

function trialBalanceReportHTML(t = S.trial) {
  t = t || {};
  const items = (t.items || []).filter(x => Math.abs(+x.opening || 0) > 0.004 || Math.abs(+x.debit || 0) > 0.004 || Math.abs(+x.credit || 0) > 0.004 || Math.abs(+x.closing || 0) > 0.004);
  let opDr = 0, opCr = 0, mvDr = 0, mvCr = 0, clDr = 0, clCr = 0;
  const rows = items.map(x => {
    const op = +x.opening || 0, dr = +x.debit || 0, cr = +x.credit || 0, cl = +x.closing || 0;
    const oD = op > 0 ? op : 0, oC = op < 0 ? -op : 0;
    const cD = cl > 0 ? cl : 0, cC = cl < 0 ? -cl : 0;
    opDr += oD; opCr += oC; mvDr += dr; mvCr += cr; clDr += cD; clCr += cC;
    return `<tr>
      <td class="c"><b>${esc(x.code)}</b></td>
      <td>${esc(x.name)} <small class="muted">(${esc(x.type || '')})</small></td>
      <td class="n">${oD ? money(oD) : '—'}</td><td class="n">${oC ? money(oC) : '—'}</td>
      <td class="n">${dr ? money(dr) : '—'}</td><td class="n">${cr ? money(cr) : '—'}</td>
      <td class="n"><b>${cD ? money(cD) : '—'}</b></td><td class="n"><b>${cC ? money(cC) : '—'}</b></td>
    </tr>`;
  }).join('') || '<tr><td colspan="8" class="c">لا توجد أرصدة أو حركات خلال الفترة</td></tr>';
  const ok = Math.abs(mvDr - mvCr) < 0.01 && Math.abs(clDr - clCr) < 0.01;
  return erpDoc({
    kind: 'ميزان المراجعة المعتمد', code: 'TB',
    refLbl: 'نهاية الفترة', refNo: t.to || todayEg(), date: t.to,
    ctrl: [['بداية الفترة', dt(t.from)], ['عدد الحسابات المتحركة', numAr(items.length)]],
    title: 'ميزان المراجعة بالمجاميع والأرصدة (ستة أعمدة)',
    sub: `شامل أرصدة أول المدة وحركة الفترة والأرصدة الختامية من ${dt(t.from)} إلى ${dt(t.to)}`,
    status: ok ? 'متوازن حسابياً ✓' : 'غير متوازن', statusCls: ok ? 'ok' : 'bad',
    body: edGrid([
      [4, 'إجمالي حركة الفترة (مدين / دائن)', `<b>${money(mvDr)} / ${money(mvCr)} ج.م</b>`],
      [4, 'إجمالي الأرصدة الختامية (مدين / دائن)', `<b>${money(clDr)} / ${money(clCr)} ج.م</b>`],
      [4, 'حالة التوازن المحاسبي', ok ? '<b style="color:#166534">متوازن ومطابق تماماً ✓</b>' : '<b style="color:#991b1b">يوجد فرق يحتاج مراجعة</b>'],
    ]) + `<div class="ed-sec">جدول ميزان المراجعة التحليلي بالمجاميع والأرصدة</div>
      <table class="ed-tbl">
        <thead>
          <tr>
            <th class="c" rowspan="2" style="width:58px">الكود</th>
            <th rowspan="2">اسم الحساب</th>
            <th class="c" colspan="2">رصيد أول المدة</th>
            <th class="c" colspan="2">حركة الفترة</th>
            <th class="c" colspan="2">الرصيد الختامي</th>
          </tr>
          <tr>
            <th class="n">مدين</th><th class="n">دائن</th>
            <th class="n">مدين</th><th class="n">دائن</th>
            <th class="n">مدين</th><th class="n">دائن</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
        <tfoot>
          <tr>
            <th colspan="2">الإجمالي العام لميزان المراجعة</th>
            <th class="n">${money(opDr)}</th><th class="n">${money(opCr)}</th>
            <th class="n">${money(mvDr)}</th><th class="n">${money(mvCr)}</th>
            <th class="n">${money(clDr)}</th><th class="n">${money(clCr)}</th>
          </tr>
        </tfoot>
      </table>`
  });
}

function budgetReportHTML(b = S.bud) {
  b = b || {};
  const items = b.items || [], yr = b.year || new Date().getFullYear();
  const buildPart = type => {
    const rows = items.filter(x => x.type === type), bt = rows.reduce((a, x) => a + +x.budget, 0), at = rows.reduce((a, x) => a + +x.actual, 0);
    const groups = [...new Set(rows.map(x => x.grp))];
    const pct = (a, bd) => +bd ? numAr(Math.round((100 * a) / bd)) + '%' : '—';
    const stLbl = (a, bd) => {
      if (!+bd && !+a) return '—';
      if (!+bd) return 'غير مقدّر';
      if (type === 'مصروفات') return a > bd ? 'تجاوز' : a === bd ? 'مطابق' : 'وفر مالي';
      return a >= bd ? 'محقق ✓' : 'قيد التحقيق';
    };
    const trs = groups.map(g => {
      const gr = rows.filter(x => x.grp === g && (+x.budget || +x.actual));
      if (!gr.length) return '';
      const gb = gr.reduce((a, x) => a + +x.budget, 0), ga = gr.reduce((a, x) => a + +x.actual, 0);
      return `<tr style="background:#f1f5f9;font-weight:800"><td class="c">${esc(g)}</td><td>${esc(gr[0].grp_name || 'مجموعة رئيسية')}</td>
        <td class="n">${money(gb)}</td><td class="n">${money(ga)}</td><td class="n">${money(gb - ga)}</td><td class="c">${pct(ga, gb)}</td><td class="c">${stLbl(ga, gb)}</td></tr>` +
        gr.map(x => `<tr><td class="c">${esc(x.code)}</td><td style="padding-inline-start:18px">${esc(x.name)}</td>
          <td class="n">${money(x.budget)}</td><td class="n">${money(x.actual)}</td><td class="n">${money(+x.budget - +x.actual)}</td>
          <td class="c">${pct(+x.actual, +x.budget)}</td><td class="c">${stLbl(+x.actual, +x.budget)}</td></tr>`).join('');
    }).join('') || '<tr><td colspan="7" class="c">لا توجد تقديرات أو حركات فعلية مسجّلة</td></tr>';
    return { bt, at, tbl: `<table class="ed-tbl"><thead><tr><th class="c" style="width:62px">الكود</th><th>البند / الحساب بالموازنة</th><th class="n">المعتمد التقديري</th><th class="n">المنفّذ الفعلي</th><th class="n">الانحراف (وفر/عجز)</th><th class="c" style="width:68px">التنفيذ</th><th class="c" style="width:82px">التقييم</th></tr></thead>
      <tbody>${trs}</tbody><tfoot><tr><th colspan="2">إجمالي ${type}</th><th class="n">${money(bt)}</th><th class="n">${money(at)}</th><th class="n">${money(bt - at)}</th><th class="c">${pct(at, bt)}</th><th class="c">${stLbl(at, bt)}</th></tr></tfoot></table>` };
  };
  const rv = buildPart('إيرادات'), ex = buildPart('مصروفات');
  const estSurplus = rv.bt - ex.bt, actSurplus = rv.at - ex.at;
  return erpDoc({
    kind: 'الموازنة التقديرية المعتمدة', code: 'BUD',
    refLbl: 'السنة المالية', refNo: String(yr),
    ctrl: [['الفائض المقدّر', money(estSurplus)], ['الفائض الفعلي', money(actSurplus)]],
    title: `الموازنة التقديرية المعتمدة ومقارنة الأداء الفعلي لعام ${esc(yr)}`,
    sub: 'تحليل الاعتمادات التقديرية ومعدلات التنفيذ الفعلي والوفورات والانحرافات المالية',
    status: `موازنة عام ${yr}`, statusCls: ex.at > ex.bt && ex.bt ? 'warn' : 'ok',
    body: edGrid([
      [4, 'إجمالي الإيرادات (مقدّر / فعلي)', `${money(rv.bt)} / <b>${money(rv.at)} ج.م</b>`],
      [4, 'إجمالي المصروفات (مقدّر / فعلي)', `${money(ex.bt)} / <b>${money(ex.at)} ج.م</b>`],
      [4, 'صافي الفائض أو العجز (مقدّر / فعلي)', `${money(estSurplus)} / <b>${money(actSurplus)} ج.م</b>`],
    ]) + `<div class="ed-sec">أولاً: موازنة الإيرادات التقديرية والمحققة</div>${rv.tbl}
      <div class="ed-sec">ثانياً: موازنة المصروفات والاعتمادات والوفورات</div>${ex.tbl}
      <div class="ed-box gold"><b>ملاحظة رقابية:</b> تُقاس نسب التنفيذ الفعلي آلياً من واقع القيود المحاسبية المرحّلة حتى تاريخه، ولا يجوز تجاوز الاعتماد المقرر لأي بند إلا بقرار مسبّب من مجلس الإدارة.</div>`
  });
}

function comprehensiveReportHTML() {
  const r = S.rep || {}, m = r.members || {}, b = r.benefits || {}, f = r.finance || {};
  const yrLbl = r.year ? `سنة ${r.year}` : 'تراكمي شامل لجميع السنوات';
  const memRows = Object.entries(m.byState || {}).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<tr><td>${esc(k)}</td><td class="n"><b>${numAr(v)}</b></td></tr>`).join('');
  const orgRows = Object.entries(m.byOrg || {}).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<tr><td>${esc(k)}</td><td class="n"><b>${numAr(v)}</b></td></tr>`).join('');
  const accRows = (f.byAccount || []).map(a => `<tr><td class="c">${esc(a.code)}</td><td>${esc(a.name)}</td><td class="c">${esc(a.type)}</td><td class="n">${money(a.amount)}</td></tr>`).join('')
    || '<tr><td colspan="4" class="c">لا توجد حركات مالية</td></tr>';
  const benRows = (b.byCategory || []).map(c => `<tr><td><b>${esc(c.category)}</b></td><td class="c">${numAr(c.people)}</td><td class="n">${money(c.total)}</td></tr>`).join('')
    || '<tr><td colspan="3" class="c">لا توجد مزايا مسجّلة</td></tr>';
  const actRows = (r.activities || []).map(a => `<tr><td><b>${esc(a.title)}</b></td><td class="c">${dt(a.date)}</td><td class="c">${numAr(a.people)}</td><td class="n">${money(a.collected)}</td><td class="n">${money(a.subsidy)}</td></tr>`).join('')
    || '<tr><td colspan="5" class="c">لا توجد أنشطة مسجّلة</td></tr>';
  return erpDoc({
    kind: 'تقرير تنفيذي شامل', code: 'EXEC',
    refLbl: 'نطاق التقرير', refNo: r.year || 'ALL',
    title: `التقرير التنفيذي والمالي الشامل للجنة النقابية (${esc(yrLbl)})`,
    sub: 'ملخص مؤشرات العضوية والموقف المالي والمزايا والمنح والأنشطة النقابية',
    status: yrLbl, statusCls: 'ok',
    body: edGrid([
      [3, 'إجمالي الأعضاء المسجّلين', `<b>${numAr(m.total)} عضو</b>`],
      [3, 'إجمالي الإيرادات', `<b>${money(f.revenue)} ج.م</b>`],
      [3, 'إجمالي المصروفات', `<b>${money(f.expense)} ج.م</b>`],
      [3, 'رصيد البنك الدفتري الحالي', `<b>${money(f.bank)} ج.م</b>`],
      [4, 'صافي الفائض / (العجز)', `<b>${money(+f.revenue - +f.expense)} ج.م</b>`],
      [4, 'إجمالي المزايا الممنوحة للأعضاء', `<b>${money(b.total)} ج.م (${numAr(b.people)} مستفيد)</b>`],
      [4, 'عُهد تحت التسوية حالياً', `<b>${money(f.custody)} ج.م</b>`],
    ]) + `<div class="ed-sec">أولاً: هيكل العضوية حسب التنظيم النقابي والحالة</div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
        <table class="ed-tbl"><thead><tr><th>التنظيم النقابي</th><th class="n">العدد</th></tr></thead><tbody>${orgRows}</tbody></table>
        <table class="ed-tbl"><thead><tr><th>حالة العضوية</th><th class="n">العدد</th></tr></thead><tbody>${memRows}</tbody></table>
      </div>
      <div class="ed-sec">ثانياً: بيان الإيرادات والمصروفات حسب الحساب</div>
      <table class="ed-tbl"><thead><tr><th class="c" style="width:68px">الكود</th><th>اسم الحساب</th><th class="c" style="width:90px">النوع</th><th class="n">المبلغ (ج.م)</th></tr></thead><tbody>${accRows}</tbody></table>
      <div class="ed-sec">ثالثاً: المزايا والمنح والخدمات الاجتماعية</div>
      <table class="ed-tbl"><thead><tr><th>بند الميزة / المنحة</th><th class="c">عدد المستفيدين</th><th class="n">الإجمالي (ج.م)</th></tr></thead><tbody>${benRows}</tbody></table>
      <div class="ed-sec">رابعاً: الأنشطة والرحلات والفعاليات (${numAr((r.activities || []).length)})</div>
      <table class="ed-tbl"><thead><tr><th>اسم النشاط</th><th class="c">التاريخ</th><th class="c">المشاركون</th><th class="n">المحصّل</th><th class="n">دعم النقابة</th></tr></thead><tbody>${actRows}</tbody></table>`
  });
}

function annualReportHTML(A = S.annual) {
  A = A || {};
  const y = A.year || new Date().getFullYear(), r = A.rep || {}, g = annualGenStats(A), b = A.ben || {}, f = r.finance || {};
  const meets = (A.meetings || []).filter(x => String(x.meeting_date).startsWith(y)), decs = (A.decisions || []).filter(x => String(x.meeting_date).startsWith(y));
  const surplus = (+f.revenue || 0) - (+f.expense || 0);
  const meetRows = meets.slice().reverse().map((x, i) => `<tr><td class="c">${numAr(i + 1)}</td><td><b>${esc(x.title)}</b></td><td class="c">${dt(x.meeting_date)}</td><td class="c">${x.present ? numAr(x.present) + ' / ' + numAr(x.seats) : '—'}</td><td class="c">${numAr(x.decisions_count)}</td></tr>`).join('') || '<tr><td colspan="5" class="c">لا توجد اجتماعات مسجّلة خلال العام</td></tr>';
  const accRows = (f.byAccount || []).map(a => `<tr><td class="c">${esc(a.code)}</td><td>${esc(a.name)}</td><td class="c">${esc(a.type)}</td><td class="n"><b>${money(a.amount)}</b></td></tr>`).join('') || '<tr><td colspan="4" class="c">لا توجد حركات مالية</td></tr>';
  const benRows = (b.byCategory || []).map(c => `<tr><td><b>${esc(c.category)}</b></td><td class="c">${numAr(c.people)}</td><td class="n">${money(c.total)}</td></tr>`).join('') || '<tr><td colspan="3" class="c">لا توجد مزايا مسجّلة</td></tr>';
  return erpDoc({
    kind: 'التقرير السنوي والحساب الختامي', code: 'ANNUAL',
    refLbl: 'السنة المالية', refNo: String(y),
    ctrl: [['اجتماعات المجلس', numAr(meets.length)], ['القرارات الصادرة', numAr(decs.length)]],
    title: `التقرير السنوي لمجلس الإدارة والحساب الختامي عن عام ${esc(y)}`,
    sub: 'مقدّم إلى السادة أعضاء الجمعية العمومية الموقرة للنظر والاعتماد',
    status: `عام ${y}`, statusCls: 'ok',
    body: edGrid([
      [3, 'أعضاء النقابة العامة', `<b>${numAr(g.total)} عضو</b> <small>(جمعية عمومية: ${numAr((g.ga && g.ga.total) || 0)})</small>`],
      [3, 'إجمالي الإيرادات السنوية', `<b>${money(f.revenue)} ج.م</b>`],
      [3, 'إجمالي المصروفات السنوية', `<b>${money(f.expense)} ج.م</b>`],
      [3, surplus >= 0 ? 'فائض العام' : 'عجز العام', `<b>${money(Math.abs(surplus))} ج.م</b>`],
      [4, 'رصيد البنك الدفتري الحالي', `<b>${money(f.bank)} ج.م</b>`],
      [4, 'العُهد المفتوحة تحت التسوية', `<b>${money(f.custody)} ج.م</b>`],
      [4, 'إجمالي المزايا والمنح للأعضاء', `<b>${money(b.total)} ج.م (${numAr(b.beneficiaries || b.people || 0)} مستفيد)</b>`],
    ]) + `<div class="ed-sec">أولاً: العضوية — النقابة العامة والجمعية العمومية</div>
      ${annualMembershipHTML(A)}
      <div class="ed-sec">ثانياً: نشاط مجلس الإدارة والاجتماعات والقرارات (${numAr(meets.length)} جلسة · ${numAr(decs.length)} قرار)</div>
      <table class="ed-tbl"><thead><tr><th class="c" style="width:36px">م</th><th>عنوان الجلسة</th><th class="c">التاريخ</th><th class="c">الحضور</th><th class="c">القرارات</th></tr></thead><tbody>${meetRows}</tbody></table>
      <div class="ed-sec">ثالثاً: ملخص الحساب الختامي للإيرادات والمصروفات</div>
      <table class="ed-tbl"><thead><tr><th class="c" style="width:68px">الكود</th><th>الحساب</th><th class="c" style="width:90px">الطبيعة</th><th class="n">المبلغ (ج.م)</th></tr></thead><tbody>${accRows}</tbody></table>
      <div class="ed-sec">رابعاً: المزايا والمنح والخدمات الاجتماعية المؤداة للأعضاء</div>
      <table class="ed-tbl"><thead><tr><th>بند الخدمة / الميزة</th><th class="c">عدد المستفيدين</th><th class="n">الإجمالي (ج.م)</th></tr></thead><tbody>${benRows}</tbody></table>`
  });
}

// ───────── تقارير المرحلة 33 المؤسسية المتخصصة ─────────

// 1 & 2) تقرير وكشف تسوية سلفة عهدة (مفردة أو مجمّعة متعددة الشيكات)
// ترتيب بنود التسوية من الأقدم إلى الأحدث (بدون تاريخ في النهاية، والتعادل بترتيب الإدخال)
const sortSettleLines = arr => (arr || []).map((l, i) => [l, i]).sort((a, b) => {
  const x = String(a[0].doc_date || ''), y = String(b[0].doc_date || '');
  if (x && y) return x.localeCompare(y) || a[1] - b[1];
  if (x) return -1; if (y) return 1; return a[1] - b[1];
}).map(z => z[0]);
function settlementReportHTML(st) {
  if (!st) return '';
  const chqs = st.cheques || [];
  const isGrp = st.is_grouped || chqs.length > 1;
  const lines = sortSettleLines(st.lines), byAcc = st.by_account || [];
  const adv = +st.advance || 0, prev = +st.prev_balance || 0, subs = +st.subscriptions || 0;
  const avail = +(st.available_total ?? (adv + prev + subs)), spent = +st.spent || 0, ret = +st.returned || 0;
  const rem = +(st.remaining_balance ?? (avail - spent - ret));
  const unspent = +(avail - spent).toFixed(2);
  const cust = st.custodian || {};
  const cleanChqNote = c => {
    let txt = String(c.notes || '').replace(/\s*[—–-]\s*سُوّ?ي ضمن تسوية مجمّ?عة/g, '').trim();
    if (!txt || txt === 'عهدة') return 'سلفة مؤقتة';
    return txt;
  };
  const chqRows = chqs.map((c, i) => `<tr>
    <td class="c">${numAr(i + 1)}</td>
    <td class="c" style="white-space:nowrap"><span class="dt ed-chqno">${esc(c.cheque_no || 'بدون رقم')}</span></td>
    <td class="c" style="white-space:nowrap">${dt(c.issue_date)}</td>
    <td>${esc(cleanChqNote(c))}</td>
    <td class="c" style="white-space:nowrap">${c.cleared_date ? 'منصرف ' + dt(c.cleared_date) : esc(c.status || 'صادر')}</td>
    <td class="n" style="white-space:nowrap"><b>${money(c.amount)}</b></td>
  </tr>`).join('') || '<tr><td colspan="6" class="c">—</td></tr>';

  const normNm = s => String(s || '').trim().replace(/\s+/g, ' ');
  const lineRows = lines.map((l, i) => {
    const rawBens = l.beneficiaries_list || [];
    const cat = String(l.category || '');
    const isBoardAllow = /بدل\s*(جلسات|ضيافة|انتقال)/.test(cat);
    const sortedBens = (isBoardAllow || /جلسات|مجلس/.test(cat)) ? sortBoard(rawBens) : sortMembers(rawBens);
    const boardSeats = isBoardAllow ? boardOnDate(l.doc_date || st.settle_date) : [];
    let bensHtml = '';
    if (sortedBens.length) {
      if (isBoardAllow && boardSeats.length) {
        const matchSeat = (b, s) => (b.job_id && s.job_id && String(b.job_id) === String(s.job_id)) || (b.person_id && s.person_id && String(b.person_id) === String(s.person_id)) || normNm(b.full_name) === normNm(s.full_name);
        const nonBoard = sortedBens.filter(b => !boardSeats.some(s => matchSeat(b, s)));
        const absent = boardSeats.filter(s => !sortedBens.some(b => matchSeat(b, s)));
        if (nonBoard.length === 0 && absent.length === 0) {
          bensHtml = `<div style="font-size:10.5px;color:#0f5132;margin-top:2px;font-weight:700">👥 تم الصرف للجميع (${numAr(boardSeats.length)} عضواً)</div>`;
        } else if (nonBoard.length === 0 && absent.length < sortedBens.length) {
          bensHtml = `<div style="font-size:10.5px;color:#475569;margin-top:2px">👥 تم الصرف للجميع ما عدا (${absent.map(a => esc(a.full_name)).join(' ، ')})</div>`;
        }
      }
      if (!bensHtml) {
        const bens = sortedBens.map(b => `${esc(b.full_name)}${b.job_id ? ' (' + esc(b.job_id) + ')' : ''}${b.amount ? ': ' + money(b.amount) : ''}`).join(' ، ');
        bensHtml = `<div style="font-size:10.5px;color:#475569;margin-top:2px">👥 المستفيدون: ${bens}</div>`;
      }
    }
    return `<tr>
      <td class="c">${numAr(i + 1)}</td>
      <td class="c" style="white-space:nowrap">${dt(l.doc_date || st.settle_date)}</td>
      <td><b>${esc(l.category)}</b><div style="font-size:10px;color:#64748b"><span class="dt">${esc(l.account || '')}</span> ${esc(l.account_name || '')}</div></td>
      <td>${esc(l.notes || '—')}${bensHtml}</td>
      <td class="n"><b>${money(l.amount)}</b></td>
    </tr>`;
  }).join('') || '<tr><td colspan="5" class="c">لا توجد بنود مصروفات مسجّلة في هذه التسوية</td></tr>';

  const accRows = byAcc.map(a => `<tr>
    <td class="c"><span class="dt"><b>${esc(a.account)}</b></span></td>
    <td>${esc(a.account_name || '')}</td>
    <td class="c">${numAr(a.lines_count)}</td>
    <td class="n"><b>${money(a.total)}</b></td>
  </tr>`).join('');

  let dispTxt = 'تسوية متوازنة بالكامل (المتاح يساوي المنصرف الفعلي — رصيد متبقي صفر)';
  if (unspent > 0.005) {
    if (ret > 0.005) {
      dispTxt = `توريد ورد مبلغ (${money(ret)} ج.م) بطريقة (${esc(st.return_mode || 'رد نقدي للخزينة')})` + (Math.abs(rem) > 0.005 ? ` · ومتبقي (${money(rem)} ج.م)` : ' — رصيد العهدة مقفل بالكامل ✓');
    } else if (st.return_mode === 'ترحيل' || rem > 0.005) {
      dispTxt = `ترحيل الفائض المتبقي وقدره (${money(unspent)} ج.م) كرصيد مرحّل للعهدة التالية لنفس صاحب العهدة` + (st.carried_to_info ? ` (استُخدم في تسوية شيك ${esc(st.carried_to_info.cheque_no || '')} بتاريخ ${dt(st.carried_to_info.settle_date)})` : ' (جاهز للترحيل الآلي)');
    }
  } else if (unspent < -0.005) {
    dispTxt = `زيادة منصرف عن المتاح بمبلغ (${money(Math.abs(unspent))} ج.م) — ${st.decision ? 'معتمدة بقرار رقم ' + esc(st.decision.decision_no) : 'تُعالج وفق الاعتماد المالي'}`;
  }

  return erpDoc({
    kind: isGrp ? 'كشف تسوية عهدة مجمّعة' : 'كشف تسوية عهدة مالية',
    code: isGrp ? 'STL-GRP' : 'STL',
    refLbl: 'قيد التسوية', refNo: st.entry_no || (st.status === 'مسودة' ? 'مسودة' : String(st.id || '').slice(0, 8).toUpperCase()),
    date: st.settle_date,
    ctrl: [['عدد الشيكات المسوّاة', `${numAr(chqs.length)} شيك`], ['عدد الفواتير والبنود', `${numAr(lines.length)} بند`]],
    title: isGrp
      ? `كشف تسوية عهدة مالية مجمّعة (${numAr(chqs.length)} شيكات)`
      : `كشف تسوية عهدة مالية (سلفة مفردة)`,
    sub: `تاريخ التسوية والإقفال: ${dt(st.settle_date)} · قيد اليومية: ${st.entry_no ? esc(st.entry_no) : 'مسودة قبل الترحيل'}`,
    status: st.status || 'معتمدة',
    statusCls: st.status === 'معتمدة' ? 'ok' : st.status === 'مسودة' ? 'warn' : 'bad',
    sigCols: s => [['صاحب العهدة / مسؤول التسوية', st.payee_name || ''], ['أمين الصندوق', s.treasurer], ['رئيس اللجنة النقابية', s.chair]],
    body: `<div class="ed-cust-bar">
        <div><span class="ed-cust-lbl">اسم مسؤول التسوية (صاحب العهدة):</span><span class="ed-cust-nm">${esc(st.payee_name || '—')}</span></div>
        <div style="display:flex;gap:6px;flex-wrap:wrap">
          ${cust.job_id ? `<span class="ed-cust-meta">الرقم الوظيفي: ${esc(cust.job_id)}</span>` : ''}
          <span class="ed-cust-meta">${esc(cust.workplace || 'اللجنة النقابية')}</span>
          <span class="ed-cust-meta">${isGrp ? `تسوية مجمّعة (${numAr(chqs.length)} شيكات)` : 'تسوية عهدة مفردة'}</span>
        </div>
      </div>
      <div class="ed-kpi4">
        <div class="ed-kpi"><small>${isGrp ? 'إجمالي الشيكات المجمّعة' : 'قيمة شيك العهدة'}</small><b>${money(adv)} ج.م</b></div>
        <div class="ed-kpi amber"><small>رصيد مرحّل من قبل${subs ? ' + اشتراكات' : ''}</small><b>${money(prev + subs)} ج.م</b></div>
        <div class="ed-kpi green"><small>إجمالي ميزانية التسوية</small><b>${money(avail)} ج.م</b></div>
        <div class="ed-kpi rose"><small>المنصرف الفعلي بالفواتير</small><b>${money(spent)} ج.م</b></div>
      </div>`
    + edGrid([
      [4, 'رقم قيد اليومية المرحّل', st.entry_no ? `<span class="dt"><b>${esc(st.entry_no)}</b></span>` : 'مسودة (قبل الترحيل)'],
      [5, 'قرار مجلس الإدارة المرتبط', st.decision ? `قرار (${esc(st.decision.decision_no)}) — ${esc(st.decision.text)}` : 'صرف وتسوية وفق اللائحة المالية'],
      [3, 'مُعد التسوية بالمنظومة', esc(st.created_by_name || 'الإدارة المالية')],
    ])
    + `<div class="ed-sec">أولاً: تفاصيل الشيكات ${isGrp ? 'المجمّعة' : 'المسوّاة'} (${numAr(chqs.length)} شيك)</div>
      <table class="ed-tbl">
        <thead><tr><th class="c" style="width:32px">م</th><th class="c" style="width:105px">رقم الشيك</th><th class="c" style="width:95px">تاريخ الإصدار</th><th>الغرض والبيان عند الصرف</th><th class="c" style="width:155px">حالة الشيك</th><th class="n" style="width:100px">المبلغ (ج.م)</th></tr></thead>
        <tbody>${chqRows}</tbody>
        <tfoot><tr><th colspan="5">إجمالي قيمة الشيكات المشمولة في التسوية (حـ/ 1103 عُهد تحت التسوية)</th><th class="n">${money(adv)}</th></tr></tfoot>
      </table>`
    + `<div class="ed-sec">ثانياً: بيان الفواتير والمصروفات المدرجة (${numAr(lines.length)} بند)</div>
      <table class="ed-tbl">
        <thead><tr><th class="c" style="width:30px">م</th><th class="c" style="width:76px">التاريخ</th><th style="width:165px">التصنيف المحاسبي</th><th>البيان والملاحظات والمستفيدون</th><th class="n" style="width:96px">المبلغ (ج.م)</th></tr></thead>
        <tbody>${lineRows}</tbody>
        <tfoot><tr><th colspan="4">إجمالي مبلغ الفواتير والمصروفات الفعلية المعتمدة</th><th class="n">${money(spent)}</th></tr></tfoot>
      </table>`
    + (byAcc.length > 1 ? `<div class="ed-sec">ثالثاً: ملخص التوزيع المحاسبي على حسابات المصروفات</div>
      <table class="ed-tbl"><thead><tr><th class="c" style="width:90px">كود الحساب</th><th>اسم الحساب بدليل الحسابات</th><th class="c" style="width:90px">عدد البنود</th><th class="n" style="width:135px">الإجمالي المحمّل</th></tr></thead>
      <tbody>${accRows}</tbody></table>` : '')
    + `<div class="ed-sec">${byAcc.length > 1 ? 'رابعاً' : 'ثالثاً'}: الموقف المالي النهائي للسلفة وبيان المبالغ المتبقية</div>
      <table class="ed-tbl">
        <tbody>
          <tr><td>(+) إجمالي الشيكات المنصرفة كعهدة</td><td class="n" style="width:160px"><b>${money(adv)} ج.م</b></td></tr>
          ${prev ? `<tr><td>(+) رصيد فائض مرحّل من عهدة سابقة${st.carried_from_info ? ` (شيك رقم ${esc(st.carried_from_info.cheque_no || '—')} بتاريخ ${dt(st.carried_from_info.settle_date)})` : ''}</td><td class="n"><b>${money(prev)} ج.م</b></td></tr>` : ''}
          ${subs ? `<tr><td>(+) اشتراكات وتحصيلات نقدية مضافة على العهدة (حـ/ 4201)</td><td class="n"><b>${money(subs)} ج.م</b></td></tr>` : ''}
          <tr style="background:#ecfdf5;font-weight:800"><td>(=) إجمالي ميزانية التسوية المتاحة تحت يد صاحب العهدة</td><td class="n ed-in">${money(avail)} ج.م</td></tr>
          <tr><td>(−) يُخصم: إجمالي المصروفات الفعلية المسوّاة بالمستندات</td><td class="n ed-out">${money(spent)} ج.م</td></tr>
          <tr style="background:#fffbeb;font-weight:800"><td>(=) الفائض / الرصيد قبل التوريد أو الترحيل</td><td class="n">${money(unspent)} ج.م</td></tr>
          ${ret ? `<tr><td>(−) المبلغ المورّد / المردود فعلياً (${esc(st.return_mode || 'رد نقدي')})</td><td class="n">${money(ret)} ج.م</td></tr>` : ''}
        </tbody>
        <tfoot>
          <tr><th>صافي الرصيد المتبقي بذمة صاحب العهدة بعد التسوية</th><th class="n">${money(rem)} ج.م</th></tr>
        </tfoot>
      </table>
      <div class="ed-box gold"><b>بيان معالجة الرصيد وإخلاء الطرف:</b> ${dispTxt}. وقد روجعت كافة الفواتير والمستندات المؤيدة للصرف وأُرفقت بأصل ملف التسوية.</div>`
    + (st.status === 'مسترجعة' ? `<div class="ed-box" style="border-color:#dc2626;background:#fef2f2;color:#991b1b"><b>↩️ تنبيه استرجاع محاسبي:</b> أُلغيت هذه التسوية بقيد عكسي رقم (${esc(st.reverse_entry_no || '—')}) — السبب: ${esc(st.reverse_reason || '—')}.</div>` : '')
  });
}

// 3) تقرير كشف حساب العمليات والشيكات (دفتر الأستاذ والبنك والخزينة)
function operationsAndChequesReportHTML(rep) {
  if (!rep) return '';
  let runBal = +rep.opening || 0;
  const chqByNo = {}; (rep.cheques || []).forEach(c => { if (c.cheque_no) chqByNo[String(c.cheque_no)] = c; });
  const _n = v => { const x = parseFloat(String(v || '').replace(/[^\d.]/g, '')); return isNaN(x) ? Infinity : x; };
  const sortedChqs = (rep.cheques || []).slice().sort((a, b) => String(a.issue_date || '').localeCompare(String(b.issue_date || '')) || (_n(a.cheque_no) - _n(b.cheque_no)) || String(a.cleared_date || '9999').localeCompare(String(b.cleared_date || '9999')) || String(a.payee_name || '').localeCompare(String(b.payee_name || ''), 'ar'));
  const parseOp = o => {
    const raw = String(o.description || '').trim();
    const cleaned = o.doc_ref
      ? raw.replace(new RegExp('^شيك\\s*' + String(o.doc_ref).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*[—–-]\\s*'), '')
      : raw.replace(/^شيك\s*\d+\s*[—–-]\s*/, '');
    const parts = cleaned.split(/\s*[—–]\s*/).map(s => s.trim()).filter(Boolean);
    const knownCats = ['عهدة', 'منحة', 'مصروف', 'دعم نشاط', 'تحويل النقابة العامة', 'مصاريف بنكية', 'إيداع نقدي', 'توريد للبنك'];
    let cat = 'عملية', startIdx = 0;
    if (parts.length && knownCats.includes(parts[0])) {
      cat = parts[0] === 'تحويل النقابة العامة' ? 'تحويل' : parts[0];
      startIdx = 1;
    } else if (/تحويل النقابة العامة|حصة الاشتراكات/.test(raw)) {
      cat = 'تحويل';
    } else if (/مصاريف بنكية|رسوم بنكية/.test(raw)) {
      cat = 'مصاريف بنكية';
    } else if (/عهدة|سلفة/.test(raw)) {
      cat = 'عهدة';
    } else if (/منحة|رعاية\s*(وفاة|زواج)/.test(raw)) {
      cat = 'منحة';
    } else if (/إيداع|توريد/.test(raw)) {
      cat = 'إيداع';
    } else {
      cat = (+o.debit > 0 && +o.credit === 0) ? 'إيداع' : 'مصروف';
    }
    const restParts = parts.slice(startIdx);
    const who = String(o.party || restParts[0] || '').trim();
    const tail = (o.party ? restParts.filter(p => p !== o.party.trim()) : restParts.slice(1));
    let summary = tail.join(' — ');
    if (/سلفة\s*مؤقتة/.test(tail.join(' '))) summary = 'سلفة مؤقتة';
    else summary = cleanDesc(tail.map(p => p.replace(/^(مصروف\s*إداري\s*[-—–]?\s*|مصروفات\s*(فعالية|نشاط|رحلة)?\s*)/, '').trim()).join(' — '), who);
    const detailHtml = who && summary && who !== summary
      ? `<b>${esc(who)}</b> <span style="color:#475569">— ${esc(summary)}</span>`
      : `<b>${esc(who || summary || raw)}</b>`;
    return { cat, detailHtml };
  };
  const ops = (rep.operations || []).map((o, i) => {
    const db = +o.debit || 0, cr = +o.credit || 0;
    runBal += db - cr;
    const isIn = db > 0 && cr === 0;
    const kindLbl = o.status === 'معكوس' ? 'معكوس' : isIn ? 'وارد' : 'صرف';
    const { cat, detailHtml } = parseOp(o);
    return `<tr>
      <td class="c">${numAr(i + 1)}</td>
      <td class="c" style="white-space:nowrap">${dt((chqByNo[String(o.doc_ref)] || {}).issue_date || o.date)}</td>
      <td class="c" style="white-space:nowrap">${o.doc_ref ? `<span class="dt ed-chqno">${esc(o.doc_ref)}</span>` : '—'}</td>
      <td class="c" style="white-space:nowrap">${(chqByNo[String(o.doc_ref)] || {}).cleared_date ? dt(chqByNo[String(o.doc_ref)].cleared_date) : '—'}</td>
      <td class="c" style="white-space:nowrap"><span class="ed-type ${isIn ? 'in' : 'out'}">${kindLbl}</span></td>
      <td class="c" style="white-space:nowrap"><b>${esc(cat)}</b></td>
      <td style="line-height:1.4">${detailHtml}${o.status === 'معكوس' ? ' <span style="color:#b91c1c;font-weight:700">[معكوس]</span>' : ''}</td>
      <td class="n ${db ? 'ed-in' : ''}" style="white-space:nowrap">${db ? money(db) : '—'}</td>
      <td class="n ${cr ? 'ed-out' : ''}" style="white-space:nowrap">${cr ? money(cr) : '—'}</td>
      <td class="n ed-bal" style="white-space:nowrap">${money(runBal)}</td>
    </tr>`;
  }).join('') || '<tr><td colspan="10" class="c">لا توجد عمليات مالية مسجّلة خلال هذه الفترة</td></tr>';

  const chqs = sortedChqs, cs = rep.cheques_summary || {};
  const chqRows = chqs.map((c, i) => `<tr>
    <td class="c">${numAr(i + 1)}</td>
    <td class="c" style="white-space:nowrap">${dt(c.issue_date)}</td>
    <td class="c" style="white-space:nowrap"><span class="dt ed-chqno">${esc(c.cheque_no || 'بدون رقم')}</span></td>
    <td class="c" style="white-space:nowrap">${c.cleared_date ? dt(c.cleared_date) : '—'}</td>
    <td class="nm"><b>${esc(c.payee_name || '')}</b></td>
    <td>${purposeCell(c.purpose, c.notes)}${c.expense_account ? `<div class="pur-x">${esc(c.expense_account)}</div>` : ''}</td>
    <td class="c" style="white-space:nowrap">${c.status === 'ملغى' ? '<span class="ed-type out">ملغى</span>' : c.cleared_date ? '<span class="ed-type in">مصروف</span>' : '<span class="ed-type">' + esc(c.status || 'صادر') + ' (معلّق)</span>'}</td>
    <td class="n" style="white-space:nowrap"><b>${money(c.amount)}</b></td>
  </tr>`).join('') || '<tr><td colspan="8" class="c">لا توجد شيكات صادرة خلال هذه الفترة</td></tr>';

  return erpDoc({
    kind: 'كشف حساب العمليات والشيكات', code: 'OPS-CHQ',
    refLbl: 'الحساب', refNo: rep.account === 'ALL' ? '1101+1102' : rep.account, date: rep.to,
    ctrl: [['الفترة من', dt(rep.from)], ['إلى تاريخ', dt(rep.to)], ['عدد الحركات', `${numAr((rep.operations || []).length)} حركة`]],
    title: `كشف حساب الخزينة والبنك والعمليات والشيكات (${esc(rep.account_label)})`,
    sub: `دفتر الأستاذ التفصيلي بالرصيد المتحرك وسجل الشيكات الصادرة عن الفترة من ${dt(rep.from)} إلى ${dt(rep.to)}`,
    status: `${numAr((rep.operations || []).length)} عملية · ${numAr(cs.total_count || 0)} شيك`, statusCls: 'ok',
    body: `<div class="ed-open-bar">
        <span>الرصيد الافتتاحي للفترة (في ${dt(rep.from)}):</span>
        <b>${money(rep.opening)} ج.م</b>
      </div>
      <div class="ed-kpi4">
        <div class="ed-kpi"><small>رصيد أول المدة</small><b>${money(rep.opening)} ج.م</b></div>
        <div class="ed-kpi green"><small>إجمالي الوارد والإيداعات (+)</small><b>+ ${money(rep.total_debit)} ج.م</b></div>
        <div class="ed-kpi rose"><small>إجمالي المنصرف والشيكات (−)</small><b>− ${money(rep.total_credit)} ج.م</b></div>
        <div class="ed-kpi amber"><small>الرصيد الدفتري الختامي</small><b>${money(rep.closing)} ج.م</b></div>
      </div>`
    + edGrid([
      [4, 'شيكات صادرة لم تُصرف من البنك حتى تاريخه', `<b>${money(rep.uncleared_cheques_total)} ج.م (${numAr(rep.uncleared_cheques_count)} شيك)</b>`],
      [4, 'إيداعات بالطريق لم تظهر بالبنك', `<b>${money(rep.uncleared_deposits_total)} ج.م</b>`],
      [4, 'الرصيد المتوقع بكشف البنك', `<b>${money(rep.expected_bank_balance)} ج.م</b>`],
    ])
    + `<div class="ed-sec">أولاً: كشف حساب العمليات المالية التفصيلي بالرصيد المتحرك (${numAr((rep.operations || []).length)} حركة)</div>
      <table class="ed-tbl ed-ops" style="table-layout:fixed;width:100%">
        <thead>
          <tr>
            <th class="c" style="width:3.5%">م</th>
            <th class="c" style="width:9%">الإصدار</th>
            <th class="c" style="width:10.5%">رقم الشيك</th>
            <th class="c" style="width:9%">الصرف</th>
            <th class="c" style="width:6%">الحركة</th>
            <th class="c" style="width:6.5%">النوع</th>
            <th style="width:25%">الاسم والبيان</th>
            <th class="n" style="width:10%">وارد (+)</th>
            <th class="n" style="width:10%">منصرف (−)</th>
            <th class="n" style="width:10.5%">الرصيد</th>
          </tr>
        </thead>
        <tbody>
          <tr style="background:#ecfdf5;font-weight:800"><td colspan="9" style="color:#065f46">الرصيد الافتتاحي المنقول في ${dt(rep.from)}</td><td class="n ed-in">${money(rep.opening)}</td></tr>
          ${ops}
        </tbody>
        <tfoot>
          <tr><th colspan="7">إجمالي الحركة والرصيد الختامي في ${dt(rep.to)}</th><th class="n ed-in">${money(rep.total_debit)}</th><th class="n ed-out">${money(rep.total_credit)}</th><th class="n ed-bal">${money(rep.closing)}</th></tr>
        </tfoot>
      </table>`
    + `<div class="ed-sec">ثانياً: سجل الشيكات البنكية الصادرة خلال الفترة (${numAr(cs.total_count || 0)} شيك — الصحيح منها ${numAr(cs.valid_count || 0)} بقيمة ${money(cs.valid_amount)} ج.م)</div>
      <table class="ed-tbl">
        <thead>
          <tr>
            <th class="c" style="width:26px">م</th>
            <th class="c" style="width:72px">تاريخ الإصدار</th>
            <th class="c" style="width:88px">رقم الشيك</th>
            <th class="c" style="width:78px">تاريخ الصرف</th>
            <th>الاسم</th>
            <th>الغرض والحساب</th>
            <th class="c" style="width:90px">الحالة</th>
            <th class="n" style="width:84px">المبلغ (ج.م)</th>
          </tr>
        </thead>
        <tbody>${chqRows}</tbody>
        <tfoot>
          <tr><th colspan="7">إجمالي الشيكات الصحيحة (منصرف بالبنك: ${money(cs.cleared_amount)} · معلّق: ${money(cs.uncleared_amount)}${+cs.voided_count ? ' · ملغى مستبعد: ' + numAr(cs.voided_count) : ''})</th><th class="n">${money(cs.valid_amount)}</th></tr>
        </tfoot>
      </table>`
  });
}

function chqBookReportHTML(b, allCheques) {
  if (!b) return '';
  const lo = BigInt(String(b.first_no || '0').replace(/\D/g, '') || '0');
  const hi = BigInt(String(b.last_no || '0').replace(/\D/g, '') || '0');
  const inBook = (allCheques || []).filter(c => {
    const s = String(c.cheque_no || '').replace(/\D/g, '');
    if (!s) return false;
    try { const n = BigInt(s); return n >= lo && n <= hi; } catch (_) { return false; }
  }).sort((a, x) => String(a.cheque_no || '').localeCompare(String(x.cheque_no || ''), 'en', { numeric: true }));
  const validChqs = inBook.filter(c => c.status !== 'ملغى');
  const validTot = validChqs.reduce((s, c) => s + (+c.amount || 0), 0);
  const rows = inBook.map((c, i) => `<tr${c.status === 'ملغى' ? ' style="background:#fef2f2;color:#991b1b"' : ''}>
    <td class="c">${numAr(i + 1)}</td>
    <td class="c" style="white-space:nowrap"><span class="dt ed-chqno">${esc(c.cheque_no)}</span></td>
    <td class="c" style="white-space:nowrap">${dt(c.issue_date)}</td>
    <td class="nm"><b>${esc(c.payee_name || '—')}</b></td>
    <td>${purposeCell(c.purpose, c.notes)}</td>
    <td class="c" style="white-space:nowrap">${c.status === 'ملغى' ? `<span class="ed-type out">ملغى</span>${c.void_reason ? '<div style="font-size:9.5px">' + esc(c.void_reason) + '</div>' : ''}` : c.cleared_date ? dt(c.cleared_date) : `<span class="ed-type">لم يُصرف بعد</span>`}</td>
    <td class="n" style="white-space:nowrap"><b>${money(c.amount)}</b></td>
  </tr>`).join('') || '<tr><td colspan="7" class="c">لا توجد شيكات صادرة من هذا الدفتر بعد</td></tr>';
  const spoiled = b.spoiled_list || [], gaps = b.gaps || [];
  return erpDoc({
    kind: 'تقرير دفتر شيكات رسمي', code: 'CHQ-BK',
    refLbl: 'رقم الدفتر', refNo: b.book_no || `${b.first_no}–${b.last_no}`,
    date: todayEg(),
    ctrl: [['النطاق التسلسلي', `${b.first_no} ← ${b.last_no}`], ['عدد الأوراق', `${numAr(b.size)} ورقة`], ['الحالة', b.status]],
    title: `تقرير جرد وحركة دفتر الشيكات (${esc(b.book_no || 'دفتر')})`,
    sub: `النطاق من شيك رقم ${esc(b.first_no)} حتى شيك رقم ${esc(b.last_no)} · تاريخ الاستلام: ${dt(b.received_date)}`,
    status: b.status, statusCls: b.status === 'نشط' ? 'ok' : 'warn',
    body: `<div class="ed-kpi4">
        <div class="ed-kpi"><small>إجمالي أوراق الدفتر</small><b>${numAr(b.size)} ورقة</b></div>
        <div class="ed-kpi green"><small>شيكات صحيحة (${numAr(validChqs.length)})</small><b>${money(validTot)} ج.م</b></div>
        <div class="ed-kpi rose"><small>شيك ملغى (${numAr(b.voided)}) · تالفة (${numAr(b.spoiled_t ?? b.spoiled)}) · ملغاة (${numAr(b.cancelled || 0)})</small><b>${numAr((+b.voided || 0) + (+b.spoiled || 0))} ورقة</b></div>
        <div class="ed-kpi amber"><small>أوراق متبقية بالدفتر</small><b>${numAr(b.remaining)} ورقة</b></div>
      </div>`
    + `<div class="ed-sec">أولاً: كشف الشيكات الصادرة من الدفتر بالتسلسل الرقمي (${numAr(inBook.length)} شيك)</div>
      <table class="ed-tbl" style="table-layout:fixed;width:100%">
        <thead><tr>
          <th class="c" style="width:4%">م</th>
          <th class="c" style="width:12%">رقم الشيك</th>
          <th class="c" style="width:10%">تاريخ الإصدار</th>
          <th style="width:27%">اسم المستفيد</th>
          <th style="width:23%">الغرض والبيان</th>
          <th class="c" style="width:14%">تاريخ الصرف</th>
          <th class="n" style="width:10%">المبلغ (ج.م)</th>
        </tr></thead>
        <tbody>${rows}</tbody>
        <tfoot><tr><th colspan="6">إجمالي الشيكات الصحيحة الصادرة من هذا الدفتر (${numAr(validChqs.length)} شيك)</th><th class="n">${money(validTot)}</th></tr></tfoot>
      </table>`
    + [['تالف', 'ثانياً: الأوراق التالفة'], ['ملغى', 'ثالثاً: الأوراق الملغاة (قبل الإصدار)']].map(([k, ttl]) => { const L = spoiled.filter(x => (x.kind || 'تالف') === k);
      return `<div class="ed-sec">${ttl} (${numAr(L.length)} ورقة)</div>` + (L.length ? `<table class="ed-tbl"><thead><tr><th class="c" style="width:34px">م</th><th class="c" style="width:130px">رقم الورقة</th><th class="c" style="width:100px">التاريخ</th><th>السبب</th></tr></thead>
      <tbody>${L.map((x, i) => `<tr><td class="c">${numAr(i + 1)}</td><td class="c"><span class="dt">${esc(x.cheque_no)}</span></td><td class="c">${dt(x.date)}</td><td>${esc(x.reason)}</td></tr>`).join('')}</tbody></table>` : '<div class="ed-box">لا يوجد</div>'); }).join('')
    + (gaps.length ? `<div class="ed-box" style="border-color:#d97706;background:#fffbeb;color:#92400e"><b>⚠️ أرقام متخطّاة (لم يصدر بها شيك ولم تُسجّل تالفة):</b> ${gaps.map(g => `<span class="dt">${esc(g)}</span>`).join(' ، ')}</div>` : '')
  });
}

function allChqBooksReportHTML(books, allCheques) {
  const list = books || [];
  let tSize = 0, tValid = 0, tVoid = 0, tSpoil = 0, tRem = 0, tOut = 0, tOutAmt = 0;
  const rows = list.map((b, i) => {
    const v = (+b.issued || 0) - (+b.voided || 0);
    tSize += +b.size || 0; tValid += v; tVoid += +b.voided || 0; tSpoil += +b.spoiled || 0;
    tRem += +b.remaining || 0; tOut += +b.outstanding || 0; tOutAmt += +b.outstanding_amount || 0;
    return `<tr>
      <td class="c">${numAr(i + 1)}</td>
      <td><b>${esc(b.book_no || 'دفتر')}</b></td>
      <td class="c" style="white-space:nowrap"><span class="dt">${esc(b.first_no)} ← ${esc(b.last_no)}</span></td>
      <td class="c" style="white-space:nowrap">${dt(b.received_date)}</td>
      <td class="c">${numAr(b.size)}</td>
      <td class="c ed-in"><b>${numAr(v)}</b></td>
      <td class="c ed-out">${numAr(b.voided)}</td>
      <td class="c">${numAr(b.spoiled)}</td>
      <td class="c">${numAr(b.outstanding)}</td>
      <td class="c"><b>${numAr(b.remaining)}</b></td>
      <td class="c"><span class="ed-type ${b.status === 'نشط' ? 'in' : ''}">${esc(b.status)}</span></td>
    </tr>`;
  }).join('') || '<tr><td colspan="11" class="c">لا توجد دفاتر مسجلة</td></tr>';
  return erpDoc({
    kind: 'تقرير جرد دفاتر الشيكات', code: 'CHQ-BKS',
    refLbl: 'عدد الدفاتر', refNo: String(list.length),
    date: todayEg(),
    title: 'التقرير الشامل لجرد ومتابعة جميع دفاتر الشيكات البنكية',
    sub: `حصر الأوراق المنصرفة والملغاة والتالفة والمعلّقة والمتبقية حتى ${dt(todayEg())}`,
    status: `${numAr(list.length)} دفتر`, statusCls: 'ok',
    body: `<div class="ed-kpi4">
        <div class="ed-kpi"><small>إجمالي الأوراق المستلمة</small><b>${numAr(tSize)} ورقة</b></div>
        <div class="ed-kpi green"><small>إجمالي الشيكات الصحيحة</small><b>${numAr(tValid)} شيك</b></div>
        <div class="ed-kpi rose"><small>ملغى (${numAr(tVoid)}) · تالف (${numAr(tSpoil)})</small><b>${numAr(tVoid + tSpoil)} ورقة</b></div>
        <div class="ed-kpi amber"><small>متبقي (${numAr(tRem)}) · معلّق (${numAr(tOut)})</small><b>${money(tOutAmt)} ج.م</b></div>
      </div>
      <div class="ed-sec">جدول جرد دفاتر الشيكات (${numAr(list.length)} دفتر)</div>
      <table class="ed-tbl">
        <thead><tr>
          <th class="c" style="width:28px">م</th><th>رقم / اسم الدفتر</th><th class="c">النطاق التسلسلي</th><th class="c">تاريخ الاستلام</th>
          <th class="c">الأوراق</th><th class="c">صحيح</th><th class="c">شيك ملغى</th><th class="c">تالفة/ملغاة</th><th class="c">معلّق</th><th class="c">متبقي</th><th class="c">الحالة</th>
        </tr></thead>
        <tbody>${rows}</tbody>
        <tfoot><tr><th colspan="4">الإجمالي العام لجميع الدفاتر</th><th class="c">${numAr(tSize)}</th><th class="c">${numAr(tValid)}</th><th class="c">${numAr(tVoid)}</th><th class="c">${numAr(tSpoil)}</th><th class="c">${numAr(tOut)}</th><th class="c">${numAr(tRem)}</th><th></th></tr></tfoot>
      </table>`
  });
}

// 4) تقرير وكشف الجمعية العمومية (نقابة عامة)
function generalAssemblyReportHTML(rep) {
  if (!rep) return '';
  const items = sortMembers(rep.items || []), wpList = rep.by_workplace || [], comp = rep.completeness || {};
  const stateLbl = rep.filter_state === 'الكل' ? 'جميع المقيدين بالنقابة العامة' : `الأعضاء (${rep.filter_state})`;
  const wpRows = wpList.map((w, i) => `<tr>
    <td class="c">${numAr(i + 1)}</td>
    <td><b>${esc(w.workplace)}</b></td>
    <td class="n"><b>${numAr(w.count)}</b></td>
    <td class="c">${items.length ? numAr(Math.round((1000 * w.count) / Math.max(1, wpList.reduce((a, x) => a + +x.count, 0))) / 10) + '%' : '—'}</td>
  </tr>`).join('') || '<tr><td colspan="4" class="c">—</td></tr>';

  const memRows = items.map((m, i) => `<tr>
    <td class="c">${numAr(i + 1)}</td>
    <td class="c"><span class="dt"><b>${esc(m.job_id || '—')}</b></span></td>
    <td class="nm"><b>${esc(m.full_name)}</b></td>
    <td class="c"><span class="dt">${esc(m.national_id || '—')}</span></td>
    <td>${esc(m.workplace || '—')}</td>
    <td>${esc(m.job_title || m.grade || '—')}</td>
    <td class="c"><span class="dt">${esc(m.phone || '—')}</span></td>
    <td></td>
  </tr>`).join('') || '<tr><td colspan="8" class="c">لا يوجد أعضاء مطابقون لمعيار التصفية</td></tr>';

  return erpDoc({
    kind: 'تقرير وكشف الجمعية العمومية', code: 'GA-GEN',
    refLbl: 'تاريخ الحصر', refNo: String(rep.as_of || todayEg()), date: rep.as_of,
    ctrl: [['التنظيم النقابي', 'النقابة العامة'], ['نطاق الكشف', stateLbl]],
    title: 'التقرير الإحصائي والكشف الرسمي لأعضاء الجمعية العمومية (النقابة العامة)',
    sub: `${rep.filter_workplace ? 'جهة العمل: ' + esc(rep.filter_workplace) + ' · ' : ''}مرتب بالرقم الوظيفي من الأقل للأكبر · مُعد وفق لائحة النظام الأساسي`,
    status: `${numAr(items.length)} عضو بالكشف`, statusCls: 'ok',
    body: edGrid([
      [3, 'أعضاء النقابة العامة النشطون (لهم حق التصويت)', `<b>${numAr(rep.active_voting)} عضو</b>`],
      [3, 'النصاب القانوني للاجتماع الأول (٥٠٪ + ١)', `<b style="color:#46256b">${numAr(rep.quorum_first)} عضو حاضر</b>`],
      [3, 'النصاب القانوني للاجتماع الثاني (٢٥٪)', `<b>${numAr(rep.quorum_second)} عضو حاضر</b>`],
      [3, 'إجمالي المقيدين بالنقابة العامة (نشط + معاش)', `<b>${numAr(rep.total_general_union)} عضو</b>`],
      [4, 'استيفاء الرقم القومي بالكشف', `${numAr(comp.with_nid || 0)} من ${numAr(items.length)}`],
      [4, 'استيفاء رقم التليفون بالكشف', `${numAr(comp.with_phone || 0)} من ${numAr(items.length)}`],
      [4, 'نطاق الكشف المطبوع أدناه', `<b>${esc(stateLbl)}${rep.filter_workplace ? ' — ' + esc(rep.filter_workplace) : ''} (${numAr(items.length)})</b>`],
    ])
    + (!rep.filter_workplace && wpList.length > 1 ? `<div class="ed-sec">أولاً: التوزيع الإحصائي لأعضاء الجمعية العمومية حسب مقر / جهة العمل</div>
      <table class="ed-tbl"><thead><tr><th class="c" style="width:38px">م</th><th>جهة / مقر العمل</th><th class="n" style="width:110px">عدد الأعضاء</th><th class="c" style="width:90px">النسبة %</th></tr></thead>
      <tbody>${wpRows}</tbody></table>` : '')
    + `<div class="ed-sec">${!rep.filter_workplace && wpList.length > 1 ? 'ثانياً' : 'أولاً'}: الكشف الاسمي لأعضاء الجمعية العمومية — النقابة العامة (${numAr(items.length)} عضو)</div>
      <table class="ed-tbl ga-tbl">
        <thead>
          <tr>
            <th class="c" style="width:4%">م</th>
            <th class="c" style="width:9%">الرقم الوظيفي</th>
            <th style="width:22%">الاسم الرباعي للعضو</th>
            <th class="c" style="width:15%">الرقم القومي</th>
            <th style="width:11%">جهة العمل</th>
            <th style="width:16%">الوظيفة / الدرجة</th>
            <th class="c" style="width:11%">التليفون</th>
            <th class="c" style="width:12%">التوقيع</th>
          </tr>
        </thead>
        <tbody>${memRows}</tbody>
      </table>
      <div class="ed-box gold"><b>إقرار صحة الحصر:</b> أُعد هذا الكشف آلياً من قاعدة بيانات العضوية المعتمدة باللجنة النقابية، ويقتصر حق الحضور والتصويت بالجمعية العمومية للنقابة العامة على الأعضاء النشطين المسددين لاشتراكاتهم النقابية.</div>`
  });
}

// 9) ابتكار كشوف احترافية لحجز الرحلات والمشتركين والدفع وتسكين الأتوبيس
function tripManifestReportHTML(a, items, sum, mode = 'full') {
  if (!a) return '';
  const active = (items || []).filter(b => b.status !== 'ملغى');
  const confirmed = active.filter(b => ['مؤكد', 'منتهٍ', 'بانتظار السداد', 'معلق الدفع'].includes(b.status));
  const wait = active.filter(b => b.status === 'قائمة انتظار');
  const invs = a.invitees || [];
  const totReq = confirmed.reduce((s, b) => s + (+b.total || 0), 0);
  const totPaid = confirmed.reduce((s, b) => s + (+b.paid || 0), 0);
  const totDirect = confirmed.reduce((s, b) => s + (+b.direct_paid || 0), 0);
  const totSub = confirmed.reduce((s, b) => s + (+b.subsidy || 0), 0);
  const totRest = Math.max(0, totReq - totPaid - totDirect);   // الدفع المباشر خارج الصندوق يُحسب سداداً
  const sups = (a.supervisors || []).map(s => `${esc(s.full_name)} (${esc(s.task || 'مشرف')})`).join(' · ') || 'لم يُحدد بعد';
  // ضيوف من خارج النقابة (طلبات مؤكدة) — تصل للإدارة فقط
  const gsts = a.guests || [], gstN = gsts.reduce((x, g) => x + 1 + (+g.companions || 0), 0);
  const gstSec = (bus) => gsts.length ? `<div class="ed-sec">الضيوف من خارج النقابة العامة (${numAr(gsts.length)} طلب، ${numAr(gstN)} أفراد)</div>
    <table class="ed-tbl tp-tbl"><thead><tr><th class="c" style="width:28px">م</th><th class="c" style="width:84px">رقم الطلب</th><th>اسم الضيف</th><th class="c" style="width:60px">الأفراد</th><th class="c" style="width:92px">الموبايل</th>${bus ? '<th class="c" style="width:74px">تفقد (ذهاب/عودة)</th>' : '<th class="n" style="width:70px">المبلغ</th><th class="n" style="width:70px">المسدّد</th>'}</tr></thead>
    <tbody>${gsts.map((g, i) => `<tr class="tp-r tp-main"><td class="c">${numAr(i + 1)}</td><td class="c"><span class="dt">${esc(g.booking_no || g.member_no || '')}</span></td>
      <td class="tp-nm"><b>${esc(g.full_name)}</b> <small class="muted">${esc(g.member_no || '')}${g.org ? ' — ' + esc(g.org) : ''}</small></td>
      <td class="c">${numAr(1 + (+g.companions || 0))}</td><td class="c"><span class="dt">${esc(g.phone || '—')}</span></td>
      ${bus ? '<td class="c tp-chk">☐ ذ &nbsp; ☐ ع</td>' : `<td class="n">${money(g.amount)}</td><td class="n">${money(g.paid)}</td>`}</tr>`).join('')}</tbody></table>` : '';
  const invSecHTML = invs.length ? `<div class="ed-sec">المدعوون للحفل بدون تحمل مالي أو ميزة (${numAr(invs.length)} مدعو)</div>
    <table class="ed-tbl"><thead><tr><th class="c" style="width:32px">م</th><th>اسم المدعو</th><th>الصفة الوظيفية</th><th>الجهة</th><th class="c" style="width:95px">الموبايل</th><th>ملاحظات</th></tr></thead>
    <tbody>${invs.map((iv, i) => `<tr><td class="c">${numAr(i + 1)}</td><td class="nm"><b>${esc(iv.full_name)}</b></td><td>${esc(iv.job_title)}</td><td>${esc(iv.organization || '—')}</td><td class="c"><span class="dt">${esc(iv.phone || '—')}</span></td><td>${esc(iv.notes || 'بدون تحمل أو ميزة')}</td></tr>`).join('')}</tbody></table>` : '';

  if (mode === 'bus') {
    // كل حجز مجموعة: العضو الأساسي ثم أسرته ومرافقوه متفرّعون منه؛ الموبايل والسداد مرة واحدة للمجموعة
    const grp = confirmed.map(b => {
      const mem = p => ['عضو', 'العضو'].includes(p.relation || 'عضو') ? -1 : 0;
      const ppl = (b.people || []).slice().sort((x, y) => mem(x) - mem(y) || (+x.seat_no || 9999) - (+y.seat_no || 9999));
      return { b, ppl, first: Math.min(...ppl.map(p => +p.seat_no || 9999), 9999), ok: (+b.paid || 0) + (+b.direct_paid || 0) >= (+b.total || 0) - 0.01,
        rest: Math.max(0, (+b.total || 0) - (+b.paid || 0) - (+b.direct_paid || 0)) };
    }).filter(g => g.ppl.length).sort((x, y) => x.first - y.first);
    const pax = grp.flatMap(g => g.ppl);
    let n = 0;
    const pRows = grp.map((g, gi) => g.ppl.map((p, i) => { n++; const main = i === 0, last = i === g.ppl.length - 1, k = g.ppl.length;
      return `<tr class="tp-r ${main ? 'tp-main' : 'tp-sub'} ${last ? 'tp-last' : ''} ${gi % 2 ? 'tp-alt' : ''}">
      <td class="c tp-seat"><b>${p.seat_no ? numAr(p.seat_no) : '—'}</b></td>
      <td class="c tp-n">${numAr(n)}</td>
      <td class="tp-nm">${main ? '' : `<span class="tp-br">${last ? '└' : '├'}</span>`}<b>${esc(p.full_name)}</b>${main && g.b.person?.job_id ? ` <small class="muted">(${esc(g.b.person.job_id)})</small>` : ''}${main && k > 1 ? ` <span class="tp-cnt">+${numAr(k - 1)}</span>` : ''}</td>
      <td class="c tp-rel">${esc(main ? 'العضو' : (p.relation || 'مرافق'))}${p.age ? ' · ' + numAr(p.age) : ''}</td>
      ${main ? `<td class="c" rowspan="${k}"><span class="dt">${esc(p.phone || g.b.person?.phone || '—')}</span></td>
      <td class="c" rowspan="${k}">${g.ok ? '<span class="tp-ok">✓ خالص</span>' : `<span class="tp-due">متبقي ${money(g.rest)}</span>`}</td>` : ''}
      <td class="c tp-chk">☐ ذ &nbsp; ☐ ع</td>
    </tr>`; }).join('')).join('') || '<tr><td colspan="7" class="c">لا يوجد مشاركون مسجّلون بعد</td></tr>';

    return erpDoc({
      kind: 'كشف تسكين وتفقد الرحلة', code: 'TRIP-BUS',
      refLbl: 'تاريخ الرحلة', refNo: String(a.start_date || ''), date: a.start_date,
      ctrl: [['الوجهة', a.location || '—'], ['إجمالي المشاركين', `${numAr(pax.length + invs.length + gstN)} فرد`]],
      title: `كشف تسكين المقاعد وتفقد المشرفين — ${esc(a.title)}`,
      sub: `الوجهة: ${esc(a.location || '—')} · من ${dt(a.start_date)} إلى ${dt(a.end_date || a.start_date)} · المشرفون: ${sups}`,
      status: `${numAr(pax.length + invs.length + gstN)} مقعد / مشارك`, statusCls: 'ok',
      body: edGrid([
        [4, 'إجمالي السعة المقررة / المشغول', `${numAr(a.capacity)} / <b>${numAr(pax.length + invs.length + gstN)} مقعد</b>`],
        [4, 'نقطة وموعد التجمع والانطلاق', esc((a.program && a.program[0] && (a.program[0].time ? a.program[0].time + ' — ' + a.program[0].text : a.program[0].text)) || a.location || 'مقر اللجنة النقابية')],
        [4, 'مشرفو الفوج المعتمدون', sups],
      ]) + `<div class="ed-sec">قائمة تسكين المقاعد وتفقد الركاب (ذهاباً وعودةً)</div>
        <table class="ed-tbl tp-tbl">
          <thead><tr><th class="c" style="width:44px">المقعد</th><th class="c" style="width:28px">م</th><th>الراكب (العضو ثم أسرته ومرافقوه)</th><th class="c" style="width:74px">الصلة</th><th class="c" style="width:92px">موبايل التواصل</th><th class="c" style="width:78px">السداد</th><th class="c" style="width:74px">تفقد (ذهاب/عودة)</th></tr></thead>
          <tbody>${pRows}</tbody>
        </table>` + gstSec(true) + invSecHTML
    });
  }

  const list = mode === 'unpaid' ? confirmed.filter(b => (+b.total - +b.paid - (+b.direct_paid || 0)) > 0.01) : confirmed;
  const rows = list.map((b, i) => {
    const rest = Math.max(0, (+b.total || 0) - (+b.paid || 0) - (+b.direct_paid || 0));
    const rcpts = (b.payments || []).filter(p => +p.amount > 0).map(p => p.receipt_no).filter(Boolean).join('، ') || (+b.direct_paid > 0 ? 'تحصيل مباشر' : '—');
    const seats = (b.people || []).map(p => p.seat_no).filter(Boolean).join('، ') || '—';
    const isMem = p => ['عضو', 'العضو'].includes(p.relation || 'عضو');
    const others = (b.people || []).filter(p => !isMem(p));
    const names = others.map(p => `<span class="tp-chip">${esc(p.full_name)} <i>${esc(p.relation || 'مرافق')}${p.seat_no ? ' · م' + numAr(p.seat_no) : ''}</i></span>`).join('');
    const paidCell = +b.direct_paid > 0 && +b.paid <= 0
      ? `<b>${money(b.direct_paid)}</b><div style="font-size:9.5px;color:#64748b">خارج الصندوق</div>`
      : +b.direct_paid > 0
        ? `<b>${money(b.paid)}</b><div style="font-size:9.5px;color:#64748b">+ ${money(b.direct_paid)} مباشر</div>`
        : `<b>${money(b.paid)}</b>`;
    return `<tr>
      <td class="c">${numAr(i + 1)}</td>
      <td class="c"><span class="dt">${esc(b.booking_no || '')}</span></td>
      <td class="tp-bk"><div class="tp-bk-hd"><b>${esc(b.person?.full_name || '')}</b> <small class="muted">(${esc(b.person?.job_id || '—')})</small>${b.person?.phone ? ` <span class="dt tp-ph">${esc(b.person.phone)}</span>` : ''}<span class="tp-cnt">${numAr((b.people || []).length)} فرد</span></div>
        ${others.length ? `<div class="tp-chips">${names}</div>` : ''}</td>
      <td class="c">${esc(seats)}</td>
      <td class="n">${money(b.total)}</td>
      <td class="n">${paidCell}</td>
      <td class="n" style="${rest > 0.01 ? 'color:#b91c1c;font-weight:800' : 'color:#166534'}">${rest > 0.01 ? money(rest) : 'خالص ✓'}</td>
      <td class="c">${/\d/.test(rcpts) ? `<span class="dt">${esc(rcpts)}</span>` : esc(rcpts)}</td>
      <td class="c">${esc(b.status)}</td>
    </tr>`;
  }).join('') || `<tr><td colspan="9" class="c">${mode === 'unpaid' ? 'جميع الحجوزات مسدّدة بالكامل ولا توجد متأخرات 👌' : 'لا توجد حجوزات مسجّلة حتى الآن'}</td></tr>`;

  const waitRows = mode === 'full' && wait.length ? `<div class="ed-sec">قائمة الانتظار الاحتياطية (${numAr(wait.length)} طلب)</div>
    <table class="ed-tbl"><thead><tr><th class="c" style="width:36px">م</th><th>رقم الحجز</th><th>اسم العضو</th><th class="c">الرقم الوظيفي</th><th class="c">عدد الأفراد</th><th class="c">التليفون</th><th class="n">قيمة الاشتراك</th></tr></thead>
    <tbody>${wait.map((b, i) => `<tr><td class="c">${numAr(i + 1)}</td><td class="c">${esc(b.booking_no)}</td><td><b>${esc(b.person?.full_name || '')}</b></td><td class="c">${esc(b.person?.job_id || '')}</td><td class="c">${numAr((b.people || []).length)}</td><td class="c"><span class="dt">${esc(b.person?.phone || '—')}</span></td><td class="n">${money(b.total)}</td></tr>`).join('')}</tbody></table>` : '';

  return erpDoc({
    kind: mode === 'unpaid' ? 'كشف متأخرات تحصيل رحلة' : 'كشف حجز المشتركين والدفع',
    code: mode === 'unpaid' ? 'TRIP-DUE' : 'TRIP-PAY',
    refLbl: 'تاريخ التنفيذ', refNo: String(a.start_date || ''), date: a.start_date,
    ctrl: [['نوع النشاط', a.kind || 'رحلة'], ['الحالة', a.status || '—']],
    title: mode === 'unpaid'
      ? `كشف متابعة سداد المتأخرات المالية للمشتركين — ${esc(a.title)}`
      : `الكشف الشامل لحجز الرحلة والمشتركين والتحصيل المالي — ${esc(a.title)}`,
    sub: `الوجهة: ${esc(a.location || '—')} · الفترة: ${dt(a.start_date)}${a.end_date && a.end_date !== a.start_date ? ' ← ' + dt(a.end_date) : ''} · المشرفون: ${sups}`,
    status: totRest > 0.01 ? `متبقي للتحصيل ${money(totRest)} ج.م` : 'مكتمل التحصيل ✓',
    statusCls: totRest > 0.01 ? 'warn' : 'ok',
    body: edMoney(mode === 'unpaid' ? totRest : (totPaid > 0 ? totPaid : totDirect), mode === 'unpaid' ? 'إجمالي المبالغ المتبقية المطلوب تحصيلها قبل الرحلة' : (totPaid > 0 ? 'إجمالي الاشتراكات المحصّلة فعلياً بإيصالات رسمية' : 'إجمالي المبالغ المحصّلة من الأعضاء (خارج الصندوق — بدون ترحيل للخزينة)')) + edGrid([
      [3, 'السعة / المقاعد المحجوزة', `${numAr(a.capacity)} / <b>${numAr(sum?.used ?? sum?.seats_used ?? confirmed.reduce((x, b) => x + (b.people || []).length, 0) + invs.length + gstN)} مقعد</b>`],
      [3, 'إجمالي الاشتراكات المطلوبة', `<b>${money(totReq)} ج.م</b>`],
      [3, totDirect > 0 ? 'تحصيل مباشر (خارج الصندوق)' : 'المحصّل الفعلي / المتبقي', totDirect > 0 ? `<b style="color:#166534">${money(totDirect)} ج.م</b>` : `<b style="color:#166534">${money(totPaid)}</b> / <b style="color:#b91c1c">${money(totRest)}</b>`],
      [3, 'إجمالي دعم اللجنة النقابية', `<b>${money(totSub)} ج.م</b>`],
    ]) + `<div class="ed-sec">${mode === 'unpaid' ? 'بيان الحجوزات التي عليها مبالغ متبقية للسداد' : 'أولاً: كشف الحجوزات والمشتركين والموقف المالي وأرقام الإيصالات'} (${numAr(list.length)} حجز)</div>
      <table class="ed-tbl tp-tbl">
        <thead>
          <tr>
            <th class="c" style="width:26px">م</th>
            <th class="c" style="width:84px">رقم الحجز</th>
            <th>العضو الحاجز والمرافقون</th>
            <th class="c" style="width:58px">المقاعد</th>
            <th class="n" style="width:78px">المطلوب</th>
            <th class="n" style="width:78px">المسدّد</th>
            <th class="n" style="width:78px">المتبقي</th>
            <th class="c" style="width:92px">أرقام الإيصالات</th>
            <th class="c" style="width:68px">الحالة</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
        <tfoot>
          <tr>
            <th colspan="4">الإجمالي المالي للكشف</th>
            <th class="n">${money(list.reduce((s, b) => s + +b.total, 0))}</th>
            <th class="n">${money(list.reduce((s, b) => s + (+b.paid || 0) + (+b.direct_paid || 0), 0))}</th>
            <th class="n">${money(list.reduce((s, b) => s + Math.max(0, +b.total - +b.paid - (+b.direct_paid || 0)), 0))}</th>
            <th colspan="2"></th>
          </tr>
        </tfoot>
      </table>` + (mode === 'full' ? gstSec(false) + invSecHTML : '') + waitRows
  });
}

// 10) تقارير مؤسسية مبتكرة إضافية (مذكرة البنك · تنفيذ القرارات · سجل المنح · عدالة المزايا · كشف المصيف)
function bankReconReportHTML(r = S.recon) {
  r = r || {};
  const diff = r.difference == null ? null : +r.difference;
  const chqRows = (r.cheques || []).map((c, i) => `<tr><td class="c">${numAr(i + 1)}</td><td class="c">${dt(c.issue_date)}</td><td class="c"><span class="dt"><b>${esc(c.cheque_no || '—')}</b></span></td><td class="nm">${esc(c.payee_name || '')}</td><td class="c">${c.stale ? 'متقادم (+٦ شهور)' : 'ساري'}</td><td class="n"><b>${money(c.amount)}</b></td></tr>`).join('')
    || '<tr><td colspan="6" class="c">لا توجد شيكات معلّقة لم تُصرف من البنك 👌</td></tr>';
  const depRows = (r.deposits || []).map((d, i) => `<tr><td class="c">${numAr(i + 1)}</td><td class="c">${dt(d.receipt_date)}</td><td class="c"><span class="dt">${esc(d.receipt_no || '')}</span></td><td>${esc(d.kind + (d.party ? ' — ' + d.party : ''))}</td><td class="n"><b>${money(d.amount)}</b></td></tr>`).join('')
    || '<tr><td colspan="5" class="c">لا توجد إيداعات معلّقة بالطريق</td></tr>';
  return erpDoc({
    kind: 'مذكرة تسوية البنك', code: 'RECON',
    refLbl: 'تاريخ المطابقة', refNo: String(r.date || todayEg()), date: r.date,
    ctrl: [['حساب البنك', '1102 — الجاري']],
    title: `مذكرة مطابقة وتسوية حساب البنك المعتمدة كما في ${dt(r.date)}`,
    sub: 'مطابقة الرصيد الدفتري لحساب البنك (1102) مع الرصيد الوارد بكشف حساب البنك الرسمي',
    status: diff != null && Math.abs(diff) < 0.01 ? 'مطابق تماماً ✓' : diff == null ? 'مذكرة موقف دفتري' : 'يوجد فرق قيد التسوية',
    statusCls: diff != null && Math.abs(diff) < 0.01 ? 'ok' : 'warn',
    body: edMoney(r.adjusted, 'الرصيد المعدّل المتوقع بكشف حساب البنك') + `<div class="ed-sec">أولاً: معادلة التسوية والمطابقة البنكية</div>
      <table class="ed-tbl"><tbody>
        <tr><td>الرصيد الدفتري لحساب البنك بالدفاتر المحاسبية (حـ/ 1102) في ${dt(r.date)}</td><td class="n" style="width:165px"><b>${money(r.book_balance)} ج.م</b></td></tr>
        <tr><td>(+) يُضاف: شيكات صادرة للمستفيدين ولم تُقدّم للصرف بالبنك بعد (${numAr((r.cheques || []).length)} شيك)</td><td class="n">+ ${money(r.outstanding_cheques)} ج.م</td></tr>
        <tr><td>(−) يُخصم: إيداعات وتحصيلات بالطريق لم تظهر بكشف البنك بعد (${numAr((r.deposits || []).length)} إيصال)</td><td class="n">− ${money(r.deposits_in_transit)} ج.م</td></tr>
        <tr style="background:#f3eefa;font-weight:800"><td>(=) الرصيد المتوقع ظهوره في كشف حساب البنك</td><td class="n">${money(r.adjusted)} ج.م</td></tr>
        ${r.stmt_balance != null ? `<tr><td>الرصيد الفعلي الوارد في كشف حساب البنك المرفق</td><td class="n"><b>${money(r.stmt_balance)} ج.م</b></td></tr>
        <tr style="background:${Math.abs(diff) < 0.01 ? '#f0fdf4' : '#fef2f2'};font-weight:800"><td>الفرق بين الكشف البنكي والرصيد المعدّل</td><td class="n">${money(diff)} ج.م</td></tr>` : ''}
      </tbody></table>
      <div class="ed-sec">ثانياً: بيان الشيكات الصادرة ولم تُصرف من البنك حتى ${dt(r.date)}</div>
      <table class="ed-tbl"><thead><tr><th class="c" style="width:36px">م</th><th class="c">تاريخ الإصدار</th><th class="c">رقم الشيك</th><th>اسم المستفيد</th><th class="c">الحالة</th><th class="n">المبلغ (ج.م)</th></tr></thead><tbody>${chqRows}</tbody></table>
      <div class="ed-sec">ثالثاً: بيان الإيداعات بالطريق التي لم تظهر بالكشف البنكي</div>
      <table class="ed-tbl"><thead><tr><th class="c" style="width:36px">م</th><th class="c">تاريخ الإيصال</th><th class="c">رقم الإيصال</th><th>البيان والجهة</th><th class="n">المبلغ (ج.م)</th></tr></thead><tbody>${depRows}</tbody></table>`
  });
}

function decisionsExecReportHTML(items = S.decisions, sm = S.decSummary) {
  const list = items || [], s = sm || {};
  const totCeiling = list.reduce((a, d) => a + (+d.amount || 0), 0), totSpent = list.reduce((a, d) => a + (+d.spent || 0), 0);
  const rows = list.map((d, i) => `<tr>
    <td class="c">${numAr(i + 1)}</td>
    <td class="c"><span class="dt"><b>${esc(d.decision_no)}</b></span></td>
    <td class="c">${dt(d.meeting_date)}</td>
    <td class="c">${esc(d.category)}</td>
    <td><b>${esc(d.text)}</b>${d.assignee_name ? `<div style="font-size:10.5px;color:#475569">المكلف: ${esc(d.assignee_name)}</div>` : ''}</td>
    <td class="c">${esc(d.exec_status || 'لم يبدأ')}</td>
    <td class="n">${d.amount != null ? money(d.amount) : '—'}</td>
    <td class="n"><b>${+d.spent ? money(d.spent) : '—'}</b></td>
  </tr>`).join('') || '<tr><td colspan="8" class="c">لا توجد قرارات مسجّلة</td></tr>';
  return erpDoc({
    kind: 'تقرير متابعة قرارات المجلس', code: 'DEC-REP',
    refLbl: 'عدد القرارات', refNo: numAr(list.length),
    title: 'تقرير متابعة تنفيذ قرارات مجلس الإدارة والاعتمادات المالية المنصرفة عليها',
    sub: 'مقارنة السقوف المالية المعتمدة بقرارات المجلس مع المنصرف الفعلي بالشيكات والقيود وموقف التنفيذ',
    status: `منفّذ ${numAr(s.done || 0)} من ${numAr(s.total || list.length)}`, statusCls: s.overdue ? 'warn' : 'ok',
    body: edGrid([
      [3, 'إجمالي القرارات المسجّلة', `<b>${numAr(s.total || list.length)} قرار</b>`],
      [3, 'تم التنفيذ / جارٍ التنفيذ', `<b style="color:#166534">${numAr(s.done || 0)}</b> / <b>${numAr(s.doing || 0)}</b>`],
      [3, 'إجمالي السقوف المعتمدة', `<b>${money(totCeiling)} ج.م</b>`],
      [3, 'إجمالي المنصرف الفعلي عليها', `<b>${money(totSpent)} ج.م</b>`],
    ]) + `<div class="ed-sec">سجل القرارات وموقف التنفيذ والصرف المالي</div>
      <table class="ed-tbl"><thead><tr><th class="c" style="width:32px">م</th><th class="c" style="width:74px">رقم القرار</th><th class="c" style="width:76px">تاريخ الجلسة</th><th class="c" style="width:76px">التصنيف</th><th>نص القرار والتكليف</th><th class="c" style="width:78px">التنفيذ</th><th class="n" style="width:84px">السقف المعتمد</th><th class="n" style="width:84px">المنصرف الفعلي</th></tr></thead>
      <tbody>${rows}</tbody><tfoot><tr><th colspan="6">الإجمالي العام للاعتمادات والمنصرف</th><th class="n">${money(totCeiling)}</th><th class="n">${money(totSpent)}</th></tr></tfoot></table>`
  });
}

function grantsRegisterReportHTML(items = S.grtList) {
  const list = items || [], paid = list.filter(g => g.status === 'مصروف'), approved = list.filter(g => g.status === 'معتمد');
  const totPaid = paid.reduce((a, g) => a + (+g.amount || 0), 0), totApp = approved.reduce((a, g) => a + (+g.amount || 0), 0);
  const byType = {};
  paid.forEach(g => { const k = g.type_name || 'منحة'; (byType[k] = byType[k] || { cnt: 0, amt: 0 }).cnt++; byType[k].amt += (+g.amount || 0); });
  const sumRows = Object.entries(byType).map(([k, v], i) => `<tr><td class="c">${numAr(i + 1)}</td><td><b>${esc(k)}</b></td><td class="c">${numAr(v.cnt)}</td><td class="n"><b>${money(v.amt)}</b></td></tr>`).join('')
    || '<tr><td colspan="4" class="c">لا توجد منح مصروفة</td></tr>';
  const rows = list.map((g, i) => `<tr>
    <td class="c">${numAr(i + 1)}</td>
    <td class="c"><span class="dt">${esc(g.req_no)}</span></td>
    <td><b>${esc(g.person?.full_name || '')}</b> <small class="muted">(${esc(g.person?.job_id || '—')})</small></td>
    <td>${esc(g.type_name)} <small class="muted">(${esc(g.subject_relation || 'العضو')})</small></td>
    <td class="c">${dt(g.event_date)}</td>
    <td class="c">${esc(g.status)}</td>
    <td class="c"><span class="dt">${esc(g.cheque?.cheque_no || '—')}</span></td>
    <td class="n"><b>${g.amount ? money(g.amount) : '—'}</b></td>
  </tr>`).join('') || '<tr><td colspan="8" class="c">لا توجد طلبات منح</td></tr>';
  return erpDoc({
    kind: 'سجل المنح الاجتماعية', code: 'GRT-REG',
    refLbl: 'إجمالي الطلبات', refNo: numAr(list.length),
    title: 'التقرير التحليلي والكشف التفصيلي لسجل المنح الاجتماعية',
    sub: 'حصر شامل لطلبات المنح الاجتماعية المنصرفة والمعتمدة وقيد المراجعة وأرقام شيكات الصرف',
    status: `${numAr(paid.length)} منحة مصروفة`, statusCls: 'ok',
    body: edMoney(totPaid, 'إجمالي قيمة المنح الاجتماعية المنصرفة بشيكات بنكية') + edGrid([
      [4, 'منح مصروفة فعلياً', `<b>${numAr(paid.length)} منحة (${money(totPaid)} ج.م)</b>`],
      [4, 'منح معتمدة بانتظار الشيك', `<b>${numAr(approved.length)} منحة (${money(totApp)} ج.م)</b>`],
      [4, 'طلبات قيد الاستيفاء والمراجعة', `<b>${numAr(list.filter(g => ['مقدَّم', 'تحت المراجعة'].includes(g.status)).length)} طلب</b>`],
    ]) + `<div class="ed-sec">أولاً: الملخص الإحصائي للمنح المنصرفة حسب النوع</div>
      <table class="ed-tbl"><thead><tr><th class="c" style="width:36px">م</th><th>نوع المنحة الاجتماعية</th><th class="c" style="width:120px">العدد المنصرف</th><th class="n" style="width:150px">إجمالي المنصرف (ج.م)</th></tr></thead><tbody>${sumRows}</tbody></table>
      <div class="ed-sec">ثانياً: السجل التفصيلي لطلبات المنح الاجتماعية (${numAr(list.length)} طلب)</div>
      <table class="ed-tbl"><thead><tr><th class="c" style="width:32px">م</th><th class="c" style="width:94px">رقم الطلب</th><th>اسم العضو</th><th>نوع المنحة والصلة</th><th class="c" style="width:76px">تاريخ الواقعة</th><th class="c" style="width:72px">الحالة</th><th class="c" style="width:86px">رقم الشيك</th><th class="n" style="width:88px">المبلغ</th></tr></thead><tbody>${rows}</tbody></table>`
  });
}

function benefitsSummaryReportHTML(r = S.benRep) {
  if (!r) return '';
  const yrLbl = r.year ? `سنة ${r.year}` : 'شامل كافة السنوات';
  const catRows = (r.byCategory || []).map((c, i) => `<tr><td class="c">${numAr(i + 1)}</td><td><b>${esc(c.category)}</b></td><td class="c">${esc(c.kind || '—')}</td><td class="c">${numAr(c.people)}</td><td class="n"><b>${money(c.total)}</b></td></tr>`).join('') || '<tr><td colspan="5" class="c">لا توجد مزايا مسجّلة</td></tr>';
  const brdRows = (r.board || []).map((b, i) => `<tr><td class="c">${numAr(i + 1)}</td><td class="nm"><b>${esc(b.full_name)}</b></td><td>${b.role ? esc(b.role) : '<span class="muted">عضو مجلس إدارة سابق</span>'}</td><td>${Object.entries(b.byKind || {}).map(([k, v]) => `${esc(k)}: ${money(v)}`).join(' · ')}</td><td class="n"><b>${money(b.total)}</b></td></tr>`).join('') || '<tr><td colspan="5" class="c">لا توجد مزايا مسجّلة لأعضاء المجلس</td></tr>';
  return erpDoc({
    kind: 'تقرير عدالة توزيع المزايا', code: 'BEN-REP',
    refLbl: 'النطاق الزمني', refNo: r.year || 'ALL',
    title: `تقرير عدالة توزيع المزايا والدعم والمنح النقابية (${esc(yrLbl)})`,
    sub: 'بيان إحصائي وشفاف لإجمالي المزايا الممنوحة للأعضاء وإفصاح مزايا السادة أعضاء مجلس الإدارة',
    status: `${numAr(r.beneficiaries || 0)} عضو مستفيد`, statusCls: 'ok',
    body: edMoney(r.total, `إجمالي قيمة المزايا والمنح والدعم المقدّم للأعضاء (${esc(yrLbl)})`) + edGrid([
      [4, 'إجمالي عدد المستفيدين', `<b>${numAr(r.beneficiaries || 0)} عضو</b>`],
      [4, 'متوسط نصيب المستفيد', `<b>${money((+r.total || 0) / Math.max(1, +r.beneficiaries || 1))} ج.م</b>`],
      [4, 'النطاق الزمني للتقرير', `<b>${esc(yrLbl)}</b>`],
    ]) + `<div class="ed-sec">أولاً: توزيع المزايا والدعم حسب البند ونوع الخدمة</div>
      <table class="ed-tbl"><thead><tr><th class="c" style="width:36px">م</th><th>بند الميزة / الخدمة</th><th class="c">التصنيف</th><th class="c">عدد المستفيدين</th><th class="n">إجمالي القيمة (ج.م)</th></tr></thead><tbody>${catRows}</tbody></table>
      <div class="ed-sec">ثانياً: بيان الإفصاح والشفافية لما تقاضاه أو استفاد به أعضاء مجلس الإدارة خلال عضويتهم</div>
      <table class="ed-tbl"><thead><tr><th class="c" style="width:36px">م</th><th>اسم عضو المجلس</th><th>الصفة بالمجلس</th><th>تفصيل النوع</th><th class="n">الإجمالي (ج.م)</th></tr></thead><tbody>${brdRows}</tbody></table>`
  });
}

function summerManifestReportHTML(s = S.season, items = S.sumApps, m = S.sumSum) {
  if (!s) return '';
  const list = (items || []).filter(a => !['مسحوب', 'ملغى'].includes(a.status));
  const rows = list.map((a, i) => {
    const rest = Math.max(0, (+a.member_price || 0) - (+a.paid || 0));
    return `<tr>
      <td class="c">${numAr(i + 1)}</td>
      <td class="c"><span class="dt">${esc(a.app_no)}</span></td>
      <td><b>${esc(a.person?.full_name || '')}</b> <small class="muted">(${esc(a.person?.job_id || '—')})</small></td>
      <td>${a.alloc ? `${esc(a.alloc.batch || '')} — ${esc(a.alloc.resort || '')} (${esc(a.alloc.unit || '')})` : 'احتياطي / لم يُخصّص'}</td>
      <td class="c">${esc(a.status)}</td>
      <td class="n">${a.member_price != null ? money(a.member_price) : '—'}</td>
      <td class="n"><b>${money(a.paid)}</b></td>
      <td class="n">${a.member_price != null ? money(rest) : '—'}</td>
      <td class="n">${+a.deposit_paid ? money(a.deposit_paid) : '—'}</td>
    </tr>`;
  }).join('') || '<tr><td colspan="9" class="c">لا توجد طلبات مسجّلة بالموسم</td></tr>';
  return erpDoc({
    kind: 'كشف إسكان وتحصيل المصيف', code: 'SUM-MAN',
    refLbl: 'سنة الموسم', refNo: String(s.year || ''),
    title: `كشف تخصيص الوحدات والأفواج والتحصيل المالي — ${esc(s.title)}`,
    sub: `طريقة التخصيص: ${esc(s.method)} · الحالة: ${esc(s.status)}${s.lottery_seed ? ' · البذرة المعلنة: ' + esc(s.lottery_seed) : ''}`,
    status: esc(s.status), statusCls: 'ok',
    body: edGrid([
      [3, 'إجمالي الخانات / مقبول', `${numAr(s.total_slots)} / <b>${numAr((m || {}).accepted || 0)}</b>`],
      [3, 'الاشتراكات المحصّلة', `<b>${money((m || {}).collected || 0)} ج.م</b>`],
      [3, 'دعم اللجنة النقابية', `<b>${money((m || {}).subsidy || 0)} ج.م</b>`],
      [3, 'التأمينات المحصّلة', `<b>${money((m || {}).deposits_held || 0)} ج.م</b>`],
    ]) + `<div class="ed-sec">كشف الأعضاء والوحدات المخصّصة وموقف السداد والتأمين (${numAr(list.length)} طلب)</div>
      <table class="ed-tbl"><thead><tr><th class="c" style="width:32px">م</th><th class="c" style="width:94px">رقم الطلب</th><th>اسم العضو</th><th>الفوج والقرية والوحدة</th><th class="c">الحالة</th><th class="n">المطلوب</th><th class="n">المسدّد</th><th class="n">المتبقي</th><th class="n">التأمين</th></tr></thead><tbody>${rows}</tbody></table>`
  });
}

function settlementsView() {
  const items = S.openAdv || [], drafts = S.stlDrafts || [], carries = S.stlCarries || [], hist = S.stlItems || [];
  const today = new Date(), age = c => Math.floor((today - new Date(c.issue_date)) / 864e5);
  const tot = items.reduce((a, c) => a + +c.amount, 0), over30 = items.filter(c => age(c) > 30);
  const approved = hist.filter(s => s.status === 'معتمدة');
  const totRetOrCarry = approved.reduce((a, s) => a + (+s.returned || 0) + (s.return_mode === 'ترحيل' ? Math.max(0, (+s.advance || 0) + (+s.prev_balance || 0) + (+s.subscriptions || 0) - (+s.spent || 0)) : 0), 0);
  const byParty = {}; items.forEach(c => { byParty[c.payee_name] = (byParty[c.payee_name] || 0) + +c.amount; });
  const canStl = can('treasury.settlement'), canRev = can('finance.journal');
  const openIssued = items.filter(c => c.status === 'صادر');
  const kpi = (i, v, l, cls = '') => `<div class="kpi ${cls}"><i>${i}</i><div><b>${v}</b><small>${l}</small></div></div>`;
  const chqList = arr => (arr || []).map(x => `<a href="#/cheque/${x.id}">${esc(x.cheque_no || 'بدون رقم')}</a>`).join(' + ') || '—';
  return finTabs('#/settlements') + `<div class="kpis">${kpi('🧾', money(tot), `عُهد وسلف مفتوحة (${numAr(items.length)})`, items.length ? 'warn' : 'ok')}
      ${kpi('⏳', numAr(over30.length), 'متأخرة +30 يوماً', over30.length ? 'warn' : 'ok')}${kpi('📝', numAr(drafts.length), 'مسودات محفوظة', drafts.length ? 'warn' : '')}
      ${kpi('✅', numAr(approved.length), 'تسويات معتمدة', 'ok')}
      ${kpi('🔄', money(totRetOrCarry), `مرتد أو مرحّل (${numAr(carries.length)} جاهز للترحيل)`, carries.length ? 'warn' : '')}</div>
    <div class="card">
      <div class="row" style="margin-top:8px;gap:8px">${canStl && openIssued.length ? '<button class="btn sm gold" data-act="stlPick">+ تسوية شيك مفرد / تسوية مجمّعة</button>' : ''}
        <button class="btn sm sec" type="button" data-act="stlRepPick">🖨️ طباعة كشف تسوية (مفردة / مجمّعة)</button>
        <button class="btn sm sec" data-act="advPrint">🖨️ طباعة كشف العهد المفتوحة</button></div></div>
    ${drafts.length ? `<div class="card"><h2>📝 مسودات التسوية المحفوظة (${numAr(drafts.length)})</h2>
      ${drafts.map(d => `<div class="kv" style="align-items:center"><div><b>${esc(d.payee_name)}</b> — شيكات: ${chqList(d.cheques)}
        <div class="muted" style="font-size:13px">العهدة ${money(d.advance)}${+d.prev_balance ? ' + مرحّل ' + money(d.prev_balance) : ''} · مصروف مسجّل ${money(d.spent)}</div></div>
        <div class="row" style="gap:6px"><button class="btn sm sec" data-stlprt="${d.id}">🖨️ معاينة الكشف</button>${canStl ? `<button class="btn sm gold" data-stopen="${d.cheque_id}">✏️ استكمال</button><button class="btn sm bad" data-stddel="${d.id}">🗑️ حذف</button>` : ''}</div></div>`).join('')}</div>` : ''}
    ${carries.length ? `<div class="card"><h2>🔄 أرصدة مرحّلة جاهزة للترحيل الآلي (${numAr(carries.length)})</h2>
      
      ${carries.map(x => kvh(`<b>${esc(x.payee_name)}</b> — شيك <a href="#/cheque/${x.cheque_id}">${esc(x.cheque_no || 'بدون رقم')}</a> (${dt(x.settle_date)})`, `<b>${money(x.amount)}</b>`)).join('')}</div>` : ''}
    ${grid('adv', [
      { t: 'التاريخ', v: c => dt(c.issue_date), raw: c => c.issue_date },
      { t: 'رقم الشيك', v: c => esc(c.cheque_no || '—'), raw: c => c.cheque_no || '' },
      { t: 'صاحب العهدة', v: c => `<b>${esc(c.payee_name)}</b>`, raw: c => c.payee_name },
      { t: 'البيان', v: c => esc(cleanDesc(c.notes) || '—'), raw: c => c.notes || '' },
      { t: 'المبلغ', v: c => money(c.amount), raw: c => +c.amount, num: true },
      { t: 'العمر', v: c => { const a = age(c); return `<span class="pill ${a > 90 ? 'bad' : a > 30 ? 'warn' : 'ok'}">${numAr(a)} يوم</span>`; }, raw: c => age(c), num: true },
      { t: 'الحالة', v: c => stPill(c.status) + (c.draft_id ? ' <span class="pill warn">مسودة</span>' : ''), raw: c => c.status },
      { t: 'إجراء', v: c => canStl && c.status === 'صادر' ? `<button class="btn sm gold" data-stopen="${c.id}">${c.draft_id ? '✏️ مسودة' : 'تسوية'}</button>` : '', raw: () => '' },
    ], items, { title: '🧮 العُهد والسلف تحت التسوية', file: 'open-advances', attr: c => `data-chq="${c.id}"`, empty: 'لا عُهد مفتوحة 👌',
      foot: `<tr><td colspan="4"><b>الإجمالي</b></td><td class="n"><b>${money(tot)}</b></td><td colspan="3"></td></tr>` })}
    <div class="card stl-pro-wrap">
      <div class="stl-pro-top">
        <div>
          <h2 style="margin:0">📋 سجل التسويات المعتمدة والمسترجعة <span class="stl-cnt">${numAr(hist.length)}</span></h2>
        </div>
        <div class="stl-pro-tools">
          <div class="stl-segs" id="stlSegs">
            <button type="button" class="on" data-stlseg="all">الكل (${numAr(hist.length)})</button>
            <button type="button" data-stlseg="ok">معتمدة (${numAr(hist.filter(x => x.status === 'معتمدة').length)})</button>
            <button type="button" data-stlseg="grp">مجمّعة (${numAr(hist.filter(x => (x.cheques || []).length > 1).length)})</button>
            ${hist.some(x => x.status === 'مسترجعة') ? `<button type="button" data-stlseg="rev">مسترجعة (${numAr(hist.filter(x => x.status === 'مسترجعة').length)})</button>` : ''}
          </div>
          <input class="input" id="stlHistQ" placeholder="🔎 بحث بالاسم أو رقم الشيك…" style="max-width:230px;padding:6px 11px;font-size:13px">
        </div>
      </div>
      <div class="stl-pro-list" id="stlHistList">${hist.map((s, idx) => {
        const chqs = s.cheques || [], isGrp = chqs.length > 1;
        const extraIn = (+s.prev_balance || 0) + (+s.subscriptions || 0);
        const avail = (+s.advance || 0) + extraIn;
        const spent = +s.spent || 0;
        const unspent = +(avail - spent).toFixed(2);
        const pct = avail > 0 ? Math.min(100, Math.round((spent / avail) * 100)) : 100;
        const disp = +s.returned > 0.005
          ? `<span class="stl-badge blue">توريد ${money(s.returned)} ج · ${esc(s.return_mode)}</span>`
          : s.return_mode === 'ترحيل'
            ? `<span class="stl-badge amber">ترحيل ${money(unspent)} ج</span>`
            : Math.abs(unspent) <= 0.005 ? '<span class="stl-badge ok">متوازن ✓</span>' : `<span class="stl-badge">${money(unspent)} ج</span>`;
        const srch = `${s.payee_name || ''} ${s.settle_date || ''} ${chqs.map(x => x.cheque_no).join(' ')} ${s.status || ''}`.toLowerCase();
        const segs = `all ${s.status === 'مسترجعة' ? 'rev' : 'ok'}${isGrp ? ' grp' : ''}`;
        return `<article class="stl-pro-row${s.status === 'مسترجعة' ? ' is-rev' : ''}" data-stlh="${esc(srch)}" data-stlsegs="${segs}">
          <div class="stl-pro-main">
            <div class="stl-pro-id">
              <span class="stl-idx">${numAr(idx + 1)}</span>
              <div class="stl-who-box">
                <div class="stl-who-line">
                  <b class="stl-name">${esc(s.payee_name)}</b>
                  <span class="stl-type ${isGrp ? 'grp' : ''}">${isGrp ? `مجمّعة · ${numAr(chqs.length)} شيكات` : 'شيك مفرد'}</span>
                  ${s.status === 'مسترجعة' ? '<span class="pill bad">مسترجعة</span>' : '<span class="stl-dot-ok">● معتمدة</span>'}
                </div>
                <div class="stl-sub-line">
                  <span class="stl-date">📅 ${dt(s.settle_date)}</span>
                  <span class="stl-sep">·</span>
                  <div class="stl-chqs-inl">${chqs.map(x => `<a class="stl-chip" href="#/cheque/${x.id}"><span class="dt">${esc(x.cheque_no || 'بدون رقم')}</span><b>${money(x.amount)}</b></a>`).join('') || '<span class="muted">—</span>'}</div>
                </div>
              </div>
            </div>
            <div class="stl-pro-acts">
              <button class="btn sm gold" data-stlprt="${s.id}">🖨️ كشف التسوية</button>
              ${s.entry_id ? `<button class="btn sm sec" data-entry="${s.entry_id}">📒 القيد</button>` : ''}
              ${s.reverse_entry_id ? `<button class="btn sm sec" data-entry="${s.reverse_entry_id}">قيد العكس</button>` : ''}
              ${s.status === 'معتمدة' && canRev ? `<button class="btn sm bad" data-strev="${s.id}" title="استرجاع التسوية">↩️ استرجاع</button>` : ''}
            </div>
          </div>
          <div class="stl-pro-fin">
            <div class="stl-metric"><small>العهدة</small><b>${money(s.advance)} <small>ج</small></b></div>
            ${extraIn > 0.005 ? `<div class="stl-metric amber"><small>مرحّل / اشتراكات</small><b>+${money(extraIn)} <small>ج</small></b></div>` : ''}
            <div class="stl-metric spent"><small>المنصرف الفعلي</small><b>${money(spent)} <small>ج</small></b></div>
            <div class="stl-bar-col">
              <div class="stl-bar-hd"><span>نسبة الصرف</span><b>${numAr(pct)}%</b></div>
              <div class="stl-bar"><i style="width:${pct}%"></i></div>
            </div>
            <div class="stl-metric res"><small>التصرف</small><div>${disp}</div></div>
          </div>
          ${s.reverse_reason ? `<div class="stl-rev-note">↩️ سبب الاسترجاع: ${esc(s.reverse_reason)}</div>` : ''}
        </article>`;
      }).join('') || '<div class="empty">لا تسويات مسجّلة</div>'}</div>
    </div>
    <div class="card"><h2>👥 العُهد المفتوحة حسب صاحب العهدة</h2>${bars(byParty, true)}</div>`;
}


// ───────── حصة الاشتراكات (6/3/1) واللائحة المالية ─────────
function duesView() {
  const d = S.dues || {}, sp = d.split || { total: 10, local: 6, general: 3, federation: 1 }, ed = S.duesEdit;
  const next = d.lastTo ? new Date(new Date(d.lastTo).getTime() + 864e5).toISOString().slice(0, 7) : '';
  const kpi = (i, v, l, c = '') => `<div class="kpi ${c}"><i>${i}</i><div><b>${v}</b><small>${l}</small></div></div>`;
  const R = S.duesRecon || [], cur = R[0] || {}, all = R.reduce((x, r) => x + +r.transfers, 0);
  return finTabs('#/dues') + `<div class="card"><h2>🏛️ حصة اللجنة من اشتراكات الأعضاء</h2>
      <div class="muted">الأثر المالي والمحاسبي يُثبت <b>فقط</b> من تحويلات النقابة العامة الفعلية على حـ/ 4101. مبلغ ${numAr(sp.local)} ج للعضو شهرياً <b>مرجع استرشادي فقط</b> — الاشتراكات المستقطعة غير ثابتة شهرياً وتختلف.</div></div>
    <div class="kpis">${kpi('📥', money(cur.transfers || 0), `تحويلات ${esc(cur.year || '')} الواردة`, 'ok')}${kpi('🧾', numAr(cur.count || 0), 'عدد تحويلات السنة')}${kpi('Σ', money(all), 'إجمالي التحويلات المسجّلة')}${kpi('👥', numAr(d.membersNow), 'أعضاء النقابة العامة النشطون الآن')}</div>
    ${ed ? `<div class="card row"><button class="btn sec" data-act="duesRcpt">📥 تسجيل تحويل وارد من النقابة العامة</button></div>` : ''}
    ${(S.duesRecon || []).length ? `<div class="card"><h2>📊 تحويلات النقابة العامة حسب السنة (مع مرجع استرشادي)</h2>
      <div class="muted" style="margin-bottom:8px">المرجع = الأعضاء النشطون منتصف السنة × ${numAr(sp.local)} ج × الشهور — للاسترشاد فقط ولا يدخل في أي قيد أو تقرير مالي.</div>
      <div class="gtw"><table class="bt"><thead><tr><th>السنة</th><th>الأعضاء</th><th>الشهور</th><th class="n">المحوَّل فعلاً (4101)</th><th class="n">المرجع الاسترشادي</th><th class="n">الفرق عن المرجع</th><th>عدد التحويلات</th></tr></thead><tbody>
      ${S.duesRecon.map(x => { const diff = +x.transfers - +x.expected, open = S.duesYr === x.year; return `<tr data-duesyr="${x.year}" style="cursor:pointer" title="اضغط لعرض بيان تحويلات السنة"><td><b><span class="dues-ar">${open ? '▾' : '▸'}</span> ${esc(x.year)}</b></td><td>${numAr(x.members)}</td><td>${numAr(x.months)}</td><td class="n"><b>${money(x.transfers)}</b></td><td class="n muted">${money(x.expected)}</td>
        <td class="n"><span class="pill ${Math.abs(diff) < 1 ? 'ok' : diff > 0 ? '' : 'warn'}">${diff > 0 ? '+' : ''}${money(diff)}</span></td><td>${numAr(x.count)}</td></tr>${`<tr class="dues-det" data-duesdet="${x.year}"${open ? '' : ' hidden'}><td colspan="7">${(x.items || []).length ? `<table class="bt dues-items"><thead><tr><th>م</th><th>التاريخ</th><th>رقم القيد</th><th>الإيصال</th><th>البيان</th><th class="n">المبلغ</th></tr></thead><tbody>
          ${x.items.map((it, i) => `<tr><td>${numAr(i + 1)}</td><td>${dt(it.date)}</td><td>${esc(it.no || '')}</td><td>${esc(it.receipt || '—')}</td><td>${esc(cleanDesc(it.desc || it.source || ''))}</td><td class="n"><b>${money(it.amount)}</b></td></tr>`).join('')}
          </tbody><tfoot><tr><th colspan="5">إجمالي ${esc(x.year)}</th><th class="n">${money(x.transfers)}</th></tr></tfoot></table>` : '<div class="muted">لا تحويلات مسجّلة في هذه السنة.</div>'}</td></tr>`}`; }).join('')}</tbody></table></div>
      <div class="muted" style="margin-top:4px;font-size:12.5px">🛡️ تسجيل تحويل بنفس التاريخ ونفس المبلغ مرة ثانية يُرفض تلقائياً، فلا يُحتسب مرتين.</div>
      <div class="muted" style="margin-top:6px;font-size:12.5px">الفرق مؤشر للمتابعة مع النقابة العامة فقط، وليس مستحقاً محاسبياً.</div></div>` : ''}
    <div class="card"><h2>📥 التحويلات الواردة</h2>${(d.receipts || []).map(r => kvh(`${dt(r.date)} <small class="muted">${esc(r.no)}${r.notes ? ' · ' + esc(r.notes) : ''}</small>`, money(r.amount))).join('') || '<div class="empty">لا تحويلات مسجّلة</div>'}</div>`;
}
function periodsView() {
  const data = S.periods || { years: [], canClose: false, isAdmin: false };
  const yrs = data.years || [];
  const moNames = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
  return finTabs('#/periods') + `<div class="card">
      <h2>🔒 إقفال الفترات المحاسبية والسنوات المالية</h2>
      <div class="muted">إقفال أي شهر يمنع إدخال أو تعديل أي قيود محاسبية داخل ذلك الشهر (التصحيح لاحقاً يتم بقيد عكسي في فترة مفتوحة). أما <b>إقفال السنة المالية</b> فيُرحّل تلقائياً صافي الفائض أو العجز من الإيرادات (4xxx) والمصروفات (5xxx) إلى حـ/ <b>3201 فائض/عجز سنوات سابقة</b> ويُقفل الأشهر الـ 12 بالكامل.</div>
    </div>`
    + yrs.map(y => {
      const net = (+y.revenues || 0) - (+y.expenses || 0);
      const isClosedYr = !!y.closing_entry_id;
      return `<div class="card">
        <div class="row" style="align-items:center;gap:8px;flex-wrap:wrap">
          <h2 style="margin:0">📅 السنة المالية ${numAr(y.year)}</h2>
          <span class="pill">${numAr(y.entries_count)} قيد مرحّل</span>
          <span class="pill ${y.closed_months === 12 ? 'ok' : 'warn'}">${numAr(y.closed_months)} / ١٢ شهر مقفول</span>
          ${isClosedYr ? `<span class="pill ok">✓ مقفولة سنوياً (${esc(y.closing_entry_no || 'قيد إقفال')})</span>` : ''}
          ${+y.draft_settlements ? `<span class="pill bad">⚠️ ${numAr(y.draft_settlements)} مسودة تسوية معلّقة</span>` : ''}
          <span class="sp"></span>
          ${isClosedYr
            ? `<button class="btn sm sec" data-entry="${y.closing_entry_id}">📒 عرض قيد الإقفال</button>`
            : data.canClose ? `<button class="btn sm gold" data-yrclose="${y.year}" ${+y.draft_settlements ? 'disabled title="اعتمد أو احذف مسودات التسوية أولاً"' : ''}>🔒 إقفال سنة ${numAr(y.year)} وترحيل الفائض/العجز</button>` : ''}
        </div>
        <div class="kpis" style="margin:10px 0 6px">
          <div class="kpi ok"><i>📈</i><div><b>${money(y.revenues)} ج</b><small>إجمالي إيرادات ${numAr(y.year)}</small></div></div>
          <div class="kpi warn"><i>📉</i><div><b>${money(y.expenses)} ج</b><small>إجمالي مصروفات ${numAr(y.year)}</small></div></div>
          <div class="kpi ${net >= 0 ? 'ok' : 'bad'}"><i>⚖️</i><div><b>${money(net)} ج</b><small>${net >= 0 ? 'صافي الفائض القابل للترحيل (3201)' : 'صافي العجز المرحّل (3201)'}</small></div></div>
        </div>
        <div class="period-grid">${(y.months || []).map(m => {
          const cl = m.status === 'مقفولة';
          const dis = cl ? !data.isAdmin : !data.canClose;
          return `<button type="button" class="period-m ${cl ? 'closed' : ''}" data-ptog="${y.year}-${m.month}" data-pst="${cl ? 'مفتوحة' : 'مقفولة'}" ${dis ? 'disabled' : ''}>
            <b>${moNames[m.month - 1]}</b>
            <small>${cl ? '🔒 مقفول' : '🔓 مفتوح'}</small>
          </button>`;
        }).join('')}</div>
      </div>`;
    }).join('');
}

function policyView() {
  const items = S.pol || [], ed = S.polEdit;
  return finTabs('#/policy') + `<div class="card"><h2>📜 اللائحة المالية — حدود بنود الصرف</h2>
      </div>
    ${grid('pol', [
      { t: 'البند', v: x => `<b>${esc(x.account)}</b> ${esc(x.name)}`, raw: x => x.account },
      { t: 'حد الصرف الواحد', v: x => x.policy && x.policy.max_per_txn ? money(x.policy.max_per_txn) : '<span class="muted">—</span>', raw: x => +(x.policy || {}).max_per_txn || 0, num: true },
      { t: 'السقف السنوي', v: x => x.policy && x.policy.annual_cap ? money(x.policy.annual_cap) : '<span class="muted">—</span>', raw: x => +(x.policy || {}).annual_cap || 0, num: true },
      { t: 'المصروف هذا العام', v: x => { const cap = +(x.policy || {}).annual_cap; return money(x.spent) + (cap ? ` <small class="muted">(${Math.round(100 * x.spent / cap)}%)</small>` : ''); }, raw: x => +x.spent, num: true },
      { t: 'قرار مجلس', v: x => x.policy ? (x.policy.requires_decision ? '✅' : '—') : '<span class="muted">غير محدد</span>', raw: x => x.policy && x.policy.requires_decision ? 'نعم' : 'لا' },
      { t: 'التطبيق', v: x => x.policy ? `<span class="pill ${x.policy.enforce === 'منع' ? 'bad' : 'warn'}">${esc(x.policy.enforce)}</span>${x.policy.active ? '' : ' <span class="pill">موقوف</span>'}` : '', raw: x => (x.policy || {}).enforce || '' },
      { t: 'المادة', v: x => esc((x.policy || {}).article_ref || ''), raw: x => (x.policy || {}).article_ref || '' },
    ], items, { title: 'بنود المصروفات', file: 'financial-policy', attr: x => ed ? `data-pol="${esc(x.account)}"` : '', empty: 'لا بنود' })}
    ${ed ? '<div class="muted card">اضغط على أي بند لتعديل حدوده.</div>' : ''}`;
}
function policyForm(x) {
  const p = x.policy || { requires_decision: false, enforce: 'منع', active: true };
  return `<h3>${esc(x.account)} — ${esc(x.name)}</h3><form id="polf">
    <div class="grid2"><label class="f"><span>حد الصرف الواحد (فاضي = بلا حد)</span><input class="input" name="max_per_txn" inputmode="decimal" value="${esc(p.max_per_txn || '')}"></label>
      <label class="f"><span>السقف السنوي (فاضي = بلا سقف)</span><input class="input" name="annual_cap" inputmode="decimal" value="${esc(p.annual_cap || '')}"></label></div>
    <div class="grid2"><label class="f"><span>جهة الاعتماد</span><input class="input" name="approver" value="${esc(p.approver || '')}" placeholder="مثال: مجلس الإدارة / الرئيس وأمين الصندوق"></label>
      <label class="f"><span>رقم المادة في اللائحة</span><input class="input" name="article_ref" value="${esc(p.article_ref || '')}"></label></div>
    <label class="f"><span>المستندات المطلوبة</span><input class="input" name="required_docs" value="${esc(p.required_docs || '')}" placeholder="فاتورة ضريبية، قرار، كشف توقيع المستفيدين…"></label>
    <div class="grid2"><label class="f"><span>التطبيق</span><select class="input" name="enforce">${options(['منع', 'تنبيه'], p.enforce, false)}</select></label>
      <label class="f"><span>ملاحظات</span><input class="input" name="notes" value="${esc(p.notes || '')}"></label></div>
    <label class="f"><input type="checkbox" name="requires_decision" ${p.requires_decision ? 'checked' : ''}> يشترط قرار مجلس</label>
    <label class="f"><input type="checkbox" name="active" ${p.active !== false ? 'checked' : ''}> البند مفعّل</label>
    <label class="f"><span>سبب التعديل / رقم قرار اعتماد اللائحة</span><input class="input" name="reason" required></label>
    <div id="ferr"></div><div class="acts"><button class="btn" type="submit">حفظ</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`;
}

// ───────── العمليات المالية (قيد يدوي منضبط) والأطراف الخارجية ─────────
const JTPL = {
  'مصروف نقدي من الخزينة': [['exp', 'debit'], ['1101', 'credit']],
  'مصروف من البنك (تحويل/خصم مباشر)': [['exp', 'debit'], ['1102', 'credit']],
  'إيداع نقدية الخزينة في البنك': [['1102', 'debit'], ['1101', 'credit']],
  'سحب من البنك للخزينة': [['1101', 'debit'], ['1102', 'credit']],
  'قيد يومية حر (متعدد الأطراف)': null,
};
function journalView() {
  const t = S.jTpl || 'مصروف نقدي من الخزينة', acc = (S.accounts || []).filter(a => a.postable), tpl = JTPL[t];
  const accOpts = (sel, only) => acc.filter(a => !only || a.type === only).map(a => `<option value="${a.code}" ${a.code === sel ? 'selected' : ''}>${a.code} — ${esc(a.name)}</option>`).join('');
  const decs = (S.allDecs || []).map(d => `<option value="${d.id}">${esc(d.decision_no)} — ${esc(String(d.text).slice(0, 60))}</option>`).join('');
  const lineRow = (a = '', side = 'debit') => `<div class="row jl" style="margin-bottom:6px"><select class="input" name="jacc" style="flex:3">${accOpts(a)}</select>
      <input class="input" name="jdr" inputmode="decimal" placeholder="مدين" style="flex:1" ${side === 'debit' ? '' : 'value=""'}><input class="input" name="jcr" inputmode="decimal" placeholder="دائن" style="flex:1">
      <input class="input" name="jparty" placeholder="الطرف" list="partyList" style="flex:2"></div>`;
  return finTabs('#/journal') + `<div class="card"><h2>✍️ عملية مالية</h2>
      <div class="muted">كل عملية تُسجَّل <b>قيداً مرحّلاً متوازناً لا يُعدَّل</b> (التصحيح بقيد عكسي)، وتخضع للائحة المالية، ويُرفق مستندها بعد التسجيل من شاشة القيد/الأرشيف. استخدم القيد الحر للتسويات المحاسبية فقط.</div>
      <div class="chips" style="margin-top:10px">${Object.keys(JTPL).map(k => `<button class="btn sm ${k === t ? '' : 'sec'}" data-jtpl="${esc(k)}">${esc(k)}</button>`).join('')}</div></div>
    <div class="card"><form id="jf">
      <div class="grid2"><label class="f"><span>التاريخ</span><input class="input" type="date" name="date" required value="${todayEg()}"></label>
        <label class="f"><span>قرار المجلس (لو البند يشترطه)</span><select class="input" name="decision_id"><option value="">— بدون —</option>${decs}</select></label></div>
      <label class="f"><span>البيان</span><input class="input" name="description" required placeholder="مثال: شراء أدوات مكتبية بفاتورة رقم …"></label>
      ${tpl ? `<div class="grid2"><label class="f"><span>${tpl[0][0] === 'exp' ? 'بند المصروف' : 'من / إلى'}</span>${tpl[0][0] === 'exp' ? `<select class="input" name="exp">${accOpts(null, 'مصروفات')}</select>` : `<input class="input" disabled value="${esc(tpl[0][0])} ⇐ ${esc(tpl[1][0])}">`}</label>
          <label class="f"><span>المبلغ</span><input class="input" name="amount" inputmode="decimal" required></label></div>
        <label class="f"><span>الطرف (المورد/المستلم)</span><input class="input" name="party" list="partyList"></label>`
        : `<b>السطور</b><div id="jls">${lineRow()}${lineRow('', 'credit')}</div><button class="btn sm sec" type="button" data-act="jlAdd">+ سطر</button><div class="alert" id="jbal" style="margin-top:8px"></div>`}
      <div id="polMsg"></div><div id="ferr"></div><button class="btn" type="submit" style="margin-top:8px">تسجيل وترحيل</button></form>
      <datalist id="partyList">${(S.partyNames || []).map(n => `<option value="${esc(n)}">`).join('')}</datalist></div>`;
}
function journalLines(f) {
  const t = S.jTpl || 'مصروف نقدي من الخزينة', tpl = JTPL[t];
  if (tpl) { const amt = +f.amount.value, acc = x => x === 'exp' ? f.exp.value : x;
    return tpl.map(([a, side]) => ({ account: acc(a), [side]: amt, party: f.party.value.trim() || null })); }
  return [...f.querySelectorAll('.jl')].map(r => ({ account: r.querySelector('[name=jacc]').value, debit: +r.querySelector('[name=jdr]').value || 0,
    credit: +r.querySelector('[name=jcr]').value || 0, party: r.querySelector('[name=jparty]').value.trim() || null })).filter(l => l.debit || l.credit);
}
const PARTY_KINDS = ['مورد', 'شركة نقل', 'شركة سياحة', 'فندق/مصيف', 'جهة حكومية', 'بنك', 'فرد غير عضو', 'أخرى'];
function partiesView() {
  const ed = S.partiesEdit;
  return finTabs('#/parties') + `<div class="card row">
      ${ed ? '<button class="btn" data-act="partyNew">+ طرف جديد</button>' : ''}</div>
    ${grid('parties', [
      { t: 'الاسم', v: x => `<b>${esc(x.name)}</b>${x.active ? '' : ' <span class="pill">موقوف</span>'}`, raw: x => x.name },
      { t: 'النوع', v: x => esc(x.kind), raw: x => x.kind },
      { t: 'التليفون', v: x => x.phone ? `<span class="dt">${esc(x.phone)}</span>` : '—', raw: x => x.phone || '' },
      { t: 'رقم ضريبي/سجل', v: x => esc(x.tax_id || '—'), raw: x => x.tax_id || '' },
      { t: 'شيكات', v: x => numAr(x.cheques), raw: x => +x.cheques, num: true },
      { t: 'إجمالي المصروف له', v: x => money(x.paid), raw: x => +x.paid, num: true },
      { t: 'آخر تعامل', v: x => dt(x.last), raw: x => x.last || '' },
    ], S.parties, { title: '🏢 الأطراف الخارجية', file: 'parties', attr: x => `data-party="${esc(x.id)}"`, empty: 'لا أطراف مسجّلة بعد' })}`;
}
function partyForm(x) {
  x = x || { kind: 'مورد', active: true };
  return `<h3>${x.id ? 'تعديل طرف' : 'طرف جديد'}</h3><form id="ptf">
    <label class="f"><span>الاسم (كما يُكتب في الشيك)</span><input class="input" name="name" required value="${esc(x.name || '')}"></label>
    <div class="grid2"><label class="f"><span>النوع</span><select class="input" name="kind">${options(PARTY_KINDS, x.kind, false)}</select></label>
      <label class="f"><span>التليفون</span><input class="input" name="phone" dir="ltr" value="${esc(x.phone || '')}"></label></div>
    <div class="grid2"><label class="f"><span>رقم ضريبي/سجل تجاري</span><input class="input" name="tax_id" value="${esc(x.tax_id || '')}"></label>
      <label class="f"><span>العنوان</span><input class="input" name="address" value="${esc(x.address || '')}"></label></div>
    <label class="f"><span>ملاحظات</span><input class="input" name="notes" value="${esc(x.notes || '')}"></label>
    ${x.id ? `<label class="f"><input type="checkbox" name="active" ${x.active ? 'checked' : ''}> نشط</label>` : ''}
    <div id="ferr"></div><div class="acts"><button class="btn" type="submit">حفظ</button>${x.id ? '<button class="btn sec" type="button" data-act="partyStmt">📄 كشف حساب</button>' : ''}<button class="btn sec" type="button" data-close>إلغاء</button></div></form>`;
}

// ───────── القوائم المالية (عرض وتجميع لأرصدة ميزان المراجعة المحسوبة على الخادم) ─────────
function statementsView() {
  const t = S.trial || {}, items = t.items || [], names = Object.fromEntries((S.accts || []).map(a => [a.code, a.name])), parents = Object.fromEntries((S.accts || []).map(a => [a.code, a.parent]));
  const grp = (type, val) => { const g = {}; items.filter(x => x.type === type).forEach(x => { const k = parents[x.code] || x.code.slice(0, 2), v = val(x);
      if (Math.abs(v) < 0.005) return; (g[k] = g[k] || { name: names[k] || k, total: 0, rows: [] }).total += v; g[k].rows.push([x.code, x.name, v]); });
    return Object.entries(g).sort(); };
  const tot = gs => gs.reduce((a, [, g]) => a + g.total, 0);
  const sec = (title, gs, label) => `<tr class="sh"><td colspan="2">${title}</td></tr>${gs.map(([k, g]) => `<tr class="sg"><td>${esc(k)} — ${esc(g.name)}</td><td class="n">${money(g.total)}</td></tr>
      ${g.rows.map(([c, n, v]) => `<tr class="sr" data-ledger="${c}"><td>${esc(c)} ${esc(n)}</td><td class="n">${money(v)}</td></tr>`).join('')}`).join('') || '<tr><td colspan="2" class="muted">لا حركة</td></tr>'}
    <tr class="st"><td>${label}</td><td class="n">${money(tot(gs))}</td></tr>`;
  const rev = grp('إيرادات', x => +x.credit - +x.debit), exp = grp('مصروفات', x => +x.debit - +x.credit);
  const surplus = tot(rev) - tot(exp);
  const ast = grp('أصول', x => +x.closing), lia = grp('خصوم', x => -x.closing), fnd = grp('أرصدة', x => -x.closing);
  const accum = -items.filter(x => x.type === 'إيرادات' || x.type === 'مصروفات').reduce((a, x) => a + +x.closing, 0);
  const right = tot(lia) + tot(fnd) + accum, ok = Math.abs(tot(ast) - right) < 0.01;
  return finTabs('#/statements') + `<div class="card">${periodForm(S.finP || { from: t.from, to: t.to })}
      <div class="row"><span class="muted" style="flex:1">الفترة من ${dt(t.from)} إلى ${dt(t.to)} — من القيود المرحّلة</span>
        <button class="btn sm gold" data-act="stPrint">🖨️ طباعة الميزانية والحساب الختامي (A4)</button>
        <button class="btn sm sec" data-act="tbPrint">⚖️ طباعة ميزان المراجعة</button></div></div>
    ${fsTables()}`;
}
function fsTables() {
  const t = S.trial || {}, items = t.items || [], names = Object.fromEntries((S.accts || []).map(a => [a.code, a.name])), parents = Object.fromEntries((S.accts || []).map(a => [a.code, a.parent]));
  const grp = (type, val) => { const g = {}; items.filter(x => x.type === type).forEach(x => { const k = parents[x.code] || x.code.slice(0, 2), v = val(x);
      if (Math.abs(v) < 0.005) return; (g[k] = g[k] || { name: names[k] || k, total: 0, rows: [] }).total += v; g[k].rows.push([x.code, x.name, v]); });
    return Object.entries(g).sort(); };
  const tot = gs => gs.reduce((a, [, g]) => a + g.total, 0);
  const sec = (title, gs, label) => `<tr class="sh"><td colspan="2">${title}</td></tr>${gs.map(([k, g]) => `<tr class="sg"><td>${esc(k)} — ${esc(g.name)}</td><td class="n">${money(g.total)}</td></tr>
      ${g.rows.map(([c, n, v]) => `<tr class="sr" data-ledger="${c}"><td>${esc(c)} ${esc(n)}</td><td class="n">${money(v)}</td></tr>`).join('')}`).join('') || '<tr><td colspan="2" class="muted">لا حركة</td></tr>'}
    <tr class="st"><td>${label}</td><td class="n">${money(tot(gs))}</td></tr>`;
  const rev = grp('إيرادات', x => +x.credit - +x.debit), exp = grp('مصروفات', x => +x.debit - +x.credit);
  const surplus = tot(rev) - tot(exp);
  const ast = grp('أصول', x => +x.closing), lia = grp('خصوم', x => -x.closing), fnd = grp('أرصدة', x => -x.closing);
  const accum = -items.filter(x => x.type === 'إيرادات' || x.type === 'مصروفات').reduce((a, x) => a + +x.closing, 0);
  const right = tot(lia) + tot(fnd) + accum, ok = Math.abs(tot(ast) - right) < 0.01;
  return `<div class="dgrid fs">
    <div class="card"><div class="fsh"><b>${esc(C.ORG_NAME)}</b><h2>قائمة الإيرادات والمصروفات</h2><small>عن الفترة من ${dt(t.from)} إلى ${dt(t.to)}</small></div>
      <table class="fst">${sec('الإيرادات', rev, 'إجمالي الإيرادات')}${sec('المصروفات', exp, 'إجمالي المصروفات')}
      <tr class="sf ${surplus >= 0 ? 'ok' : 'bad'}"><td>${surplus >= 0 ? 'فائض الفترة' : 'عجز الفترة'}</td><td class="n">${money(Math.abs(surplus))}</td></tr></table></div>
    <div class="card"><div class="fsh"><b>${esc(C.ORG_NAME)}</b><h2>قائمة المركز المالي</h2><small>في ${dt(t.to)}</small></div>
      <table class="fst">${sec('الأصول', ast, 'إجمالي الأصول')}${sec('الخصوم', lia, 'إجمالي الخصوم')}${sec('الأرصدة والصناديق', fnd, 'إجمالي الأرصدة')}
      <tr class="sg"><td>الفائض (العجز) المتراكم</td><td class="n">${money(accum)}</td></tr>
      <tr class="sf"><td>إجمالي الخصوم والأرصدة والفائض</td><td class="n">${money(right)}</td></tr></table>
      <div class="alert ${ok ? 'ok' : 'bad'}" style="margin-top:10px">${ok ? 'القائمة متوازنة ✓ (الأصول = الخصوم + الأرصدة + الفائض)' : 'القائمة غير متوازنة — راجع الميزان'}</div></div></div>`;
}
function trialView() {
  const t = S.trial || {}, items = t.items || [];
  const sum = k => items.reduce((a, x) => a + Number(x[k] || 0), 0);
  return finTabs('#/trial') + `<div class="card">${periodForm(S.finP || { from: t.from, to: t.to })}
    <div class="row"><span class="muted" style="flex:1">ميزان المراجعة من القيود المرحّلة</span><button class="btn sm gold" type="button" data-act="tbPrint">🖨️ طباعة ميزان المراجعة بالمجاميع والأرصدة (A4)</button></div></div>
  ${grid('trial', [
    { t: 'الكود', v: x => `<b>${esc(x.code)}</b>`, raw: x => x.code },
    { t: 'الحساب', v: x => esc(x.name), raw: x => x.name },
    { t: 'مدين الفترة', v: x => money(x.debit), raw: x => +x.debit || 0, num: true },
    { t: 'دائن الفترة', v: x => money(x.credit), raw: x => +x.credit || 0, num: true },
    { t: 'الرصيد', v: x => `<b>${money(x.closing)}</b>`, raw: x => +x.closing || 0, num: true },
  ], items, { title: '⚖️ ميزان المراجعة', file: 'trial-balance', attr: x => `data-ledger="${x.code}"`, empty: 'لا حركة',
    foot: `<tr><td colspan="2"><b>الإجمالي</b></td><td class="n"><b>${money(sum('debit'))}</b></td><td class="n"><b>${money(sum('credit'))}</b></td><td></td></tr>` })}<div class="card">
    <div class="kv"><span><b>مدين الفترة / دائن الفترة</b></span><span>${money(sum('debit'))} / ${money(sum('credit'))}</span></div>
    <div class="alert ${Math.abs(sum('debit') - sum('credit')) < 0.005 ? 'ok' : 'bad'}" style="margin-top:8px">${Math.abs(sum('debit') - sum('credit')) < 0.005 ? 'الميزان متوازن ✓' : 'الميزان غير متوازن!'}</div></div>`;
}
function parseLedgerRow(x) {
  const raw = String(x.description || '').trim();
  let docNo = '—', who = String(x.party || '').trim(), desc = raw;
  const cm = raw.match(/شيك\s*(\d+)/);
  if (cm) docNo = cm[1];
  else {
    const rm = raw.match(/(قبض|رسوم|إيصال)-\d{4}-\d+/);
    if (rm) docNo = rm[0];
  }
  const parts = raw.replace(/^شيك\s*\d+\s*[—–-]\s*/, '').split(/\s*[—–]\s*/).map(s => s.trim()).filter(Boolean);
  const purposes = ['منحة', 'عهدة', 'مصروف', 'دعم نشاط', 'أخرى'];
  if (cm && parts.length) {
    let idx = 0;
    const purp = purposes.includes(parts[0]) ? parts[idx++] : '';
    if (!who && parts[idx]) who = parts[idx++];
    const rest = parts.slice(idx).join(' — ');
    desc = rest || purp || 'شيك بنكي';
  } else if (/رصيد افتتاحي/.test(raw)) {
    who = who || 'رصيد افتتاحي';
    desc = 'رصيد افتتاحي منقول';
  } else if (/تحويل النقابة العامة|النقابة العامة للاتصالات/.test(raw)) {
    who = who || 'النقابة العامة للاتصالات';
    desc = /اشتراكات/.test(raw) ? 'حصة الاشتراكات' : 'تحويل / إيداع بنكي';
  } else if (/مصاريف بنكية|عمولة بنكية|رسوم بنكية/.test(raw)) {
    who = who || 'البنك';
    desc = 'مصاريف بنكية';
  } else if (/توريد فائض|رد فائض|توريد متبقي/.test(raw)) {
    const cmWho = raw.match(/لعهدة\s+([^—–()]+?)(?:\s*[—–]|\s*$)/);
    if (!who && cmWho) who = cmWho[1].trim();
    who = who || 'توريد للبنك';
    desc = 'توريد فائض عهدة';
  } else if (/^تسوية\s*عهدة/.test(raw)) {
    if (!who && parts.length > 1) who = parts[1];
    desc = 'تسوية عهدة';
  } else if (!who && parts.length > 1) {
    who = parts[0];
    desc = parts.slice(1).join(' — ');
  }
  // اختصار البيان وإزالة التكرارات مع الإبقاء على الصفة الأدق (رعاية زواج ابنة، رعاية وفاة أب...)
  const _mDeath = raw.match(/(?:رعاية|منحة)\s*وفاة(?:\s+(?:أب|اب|أم|ام|زوجة|زوجه|زوج|ابن|ابنة|ابنه|عضو|والد|والدة))?/);
  const _mMar = raw.match(/(?:رعاية|منحة)\s*زواج(?:\s+(?:ابن|ابنة|ابنه|عضو|نفسه|شخصي))?/);
  if (/^تسوية\s*عهدة/.test(raw)) desc = 'تسوية عهدة';
  else if (_mDeath) desc = _mDeath[0].replace(/^منحة/, 'رعاية');
  else if (_mMar) desc = _mMar[0].replace(/^منحة/, 'رعاية');
  else if (/سلفة\s*مؤقتة/.test(desc) || (/عهدة/.test(raw) && !desc)) desc = 'سلفة مؤقتة';
  else if (/مسابقة\s*رمضان/.test(raw)) {
    const ym = raw.match(/20\d{2}/);
    desc = 'جائزة مسابقة رمضان' + (ym ? ' ' + ym[0] : '');
  } else {
    const segs = desc.split(/\s*[—–]\s*/).map(p => p.trim()).filter(Boolean);
    const uniq = [];
    segs.forEach(p => {
      const cleanP = p.replace(/^مصروفات\s*(فعالية|نشاط|رحلة)?\s*/, '').trim();
      const dupIdx = uniq.findIndex(u => u === p || u.includes(p) || p.includes(u) || (cleanP && (u === cleanP || u.includes(cleanP) || cleanP.includes(u))));
      if (dupIdx === -1) uniq.push(p);
      else if (cleanP && cleanP.length < uniq[dupIdx].length && uniq[dupIdx].includes(cleanP)) uniq[dupIdx] = cleanP;
    });
    desc = uniq.join(' — ');
    if (desc.length > 58) desc = desc.slice(0, 56) + '…';
  }
  return { docNo, who: who || '—', desc: desc || '—' };
}
function ledgerDefaultCmp(a, b) {
  const numNo = v => { const n = parseFloat(String(v || '').replace(/[^\d.]/g, '')); return isNaN(n) ? Infinity : n; };
  const sa = a.sort_order != null ? +a.sort_order : Infinity;
  const sb = b.sort_order != null ? +b.sort_order : Infinity;
  if (sa !== sb) return sa - sb;
  return String(a._effDate || '9999').localeCompare(String(b._effDate || '9999'))
    || String(a.issue || '9999').localeCompare(String(b.issue || '9999'))
    || (numNo(a.docNo === '—' ? '' : a.docNo) - numNo(b.docNo === '—' ? '' : b.docNo))
    || String(a.docNo === '—' ? '' : a.docNo || '').localeCompare(String(b.docNo === '—' ? '' : b.docNo || ''))
    || (Number(a.entry_no || 0) - Number(b.entry_no || 0))
    || String(a.who || '').localeCompare(String(b.who || ''), 'ar');
}
function sortLedgerRows(rows) {
  const st = S.ldgSort;
  if (S.ldgReorder || !st) return rows.slice().sort(ledgerDefaultCmp);
  const d = st.dir || 1;
  const num = v => { const n = parseFloat(String(v).replace(/[^\d.]/g, '')); return isNaN(n) ? Infinity : n; };
  const str = v => String(v || ''), emptyLast = (a, b, cmp) => (!a && !b) ? 0 : !a ? 1 : !b ? -1 : cmp(a, b) * d;
  const cDate = (a, b) => emptyLast(str(a.issue), str(b.issue), (x, y) => x.localeCompare(y));
  const cNo = (a, b) => emptyLast(a.docNo === '—' ? '' : a.docNo, b.docNo === '—' ? '' : b.docNo, (x, y) => (num(x) - num(y)) || x.localeCompare(y));
  const cClr = (a, b) => emptyLast(a._effDate === '9999' ? '' : a._effDate, b._effDate === '9999' ? '' : b._effDate, (x, y) => x.localeCompare(y));
  const cWho = (a, b) => str(a.who).localeCompare(str(b.who), 'ar') * d;
  const tie = (a, b) => cClr(a, b) || cDate(a, b) || cNo(a, b) || cWho(a, b);
  const by = { issue: cDate, docNo: cNo, cleared: cClr, who: cWho, desc: (a, b) => str(a.desc).localeCompare(str(b.desc), 'ar') * d,
    debit: (a, b) => ((+a.debit || 0) - (+b.debit || 0)) * d, credit: (a, b) => ((+a.credit || 0) - (+b.credit || 0)) * d, bal: (a, b) => (a._bal - b._bal) * d }[st.key] || cClr;
  return rows.slice().sort((a, b) => by(a, b) || tie(a, b));
}
const LDG_COLS = [['issue', 'تاريخ الإصدار'], ['docNo', 'رقم الشيك'], ['cleared', 'تاريخ الصرف'], ['who', 'الاسم'], ['desc', 'البيان'], ['debit', 'وارد (+)'], ['credit', 'منصرف (−)'], ['bal', 'الرصيد']];
const ldgArrow = k => {
  if (S.ldgReorder) return '';
  if (!S.ldgSort) return (k === 'cleared' && !((S.ledger && S.ledger.items) || []).some(x => x.sort_order != null)) ? ' ▲' : '';
  return S.ldgSort.key === k ? (S.ldgSort.dir > 0 ? ' ▲' : ' ▼') : '';
};
function ledgerPrepared() {
  const l = S.ledger || {};
  const showRev = !!S.ldgShowRev;
  const isBankAcc = !!(l.account && l.account.code === '1102');
  const isUnclearedBankChq = x => isBankAcc && !!(x.cheque_no || x.issue_date) && !x.cleared_date && x.status !== 'معكوس';
  const baseItems = (l.items || []).filter(x => showRev || (x.status !== 'معكوس' && !x.reversal && !/^عكس\s+قيد-/.test(String(x.description || '').trim())));
  const unclearedItems = baseItems.filter(isUnclearedBankChq);
  const unclearedAmt = +unclearedItems.reduce((s, x) => s + (+x.credit || 0), 0).toFixed(2);
  const rawItems = baseItems.filter(x => !isUnclearedBankChq(x));
  let parsed = rawItems.map(x => {
    const p = parseLedgerRow(x);
    const isChq = !!(x.cheque_no || x.issue_date);
    const cleared = x.cleared_date || '';
    const effDate = isChq ? (cleared || '9999') : (x.date || '9999');
    return { ...x, ...p, docNo: x.cheque_no || p.docNo, issue: x.issue_date || x.date, cleared, _effDate: effDate, _yr: String(x.date || '').slice(0, 4) };
  });
  if (S.ldgReorder && Array.isArray(S.ldgOrderIds)) {
    const byId = new Map(parsed.map(x => [String(x.line_id), x]));
    const out = [];
    S.ldgOrderIds.forEach(id => { const x = byId.get(String(id)); if (x) { out.push(x); byId.delete(String(id)); } });
    if (byId.size) [...byId.values()].sort(ledgerDefaultCmp).forEach(x => out.push(x));
    parsed = out;
  } else {
    parsed.sort(ledgerDefaultCmp);
  }
  let bal = Number(l.opening || 0);
  const all = parsed.map(x => {
    bal = +(bal + Number(x.debit || 0) - Number(x.credit || 0)).toFixed(2);
    return { ...x, _bal: bal };
  });
  const yr = S.ldgYear || '';
  const q = String(S.ldgQ || '').trim().toLowerCase();
  const years = [...new Set(all.map(x => x._yr).filter(Boolean))].sort().reverse();
  let openBal = Number(l.opening || 0);
  if (yr) {
    const prev = all.filter(x => x._yr < yr);
    openBal = prev.length ? prev[prev.length - 1]._bal : openBal;
  }
  const chrono = all.filter(x => (!yr || x._yr === yr) && (!q || `${x.date} ${x.docNo} ${x.who} ${x.desc}`.toLowerCase().includes(q)));
  const totIn = +chrono.reduce((s, x) => s + (+x.debit || 0), 0).toFixed(2);
  const totOut = +chrono.reduce((s, x) => s + (+x.credit || 0), 0).toFixed(2);
  let rows = S.ldgReorder ? chrono : sortLedgerRows(chrono);
  const st = S.ldgSort;
  if (!q && (S.ldgReorder || !st || (st.dir === 1 && ['issue', 'cleared', 'docNo'].includes(st.key)))) {
    let rb = openBal;
    rows = rows.map(x => { rb = +(rb + Number(x.debit || 0) - Number(x.credit || 0)).toFixed(2); return { ...x, _bal: rb }; });
  }
  const closeBal = !q ? +(openBal + totIn - totOut).toFixed(2) : (chrono.length ? chrono[chrono.length - 1]._bal : openBal);
  return { l, years, yr, q, showRev, openBal, rows, totIn, totOut, closeBal, unclearedCnt: unclearedItems.length, unclearedAmt };
}
function ledgerBodyHTML(openBal, yr, rows) {
  const re = !!S.ldgReorder;
  return `<tr class="open-row"><td colspan="8">رصيد أول المدة${yr ? ' في ' + yr + '-01-01' : ''}</td><td class="n">${money(openBal)}</td>${re ? '<td></td>' : ''}</tr>`
    + (rows.map((x, i) => `<tr data-entry="${x.entry_id}" class="${x.status === 'معكوس' ? 'rev-row' : ''}">
      <td class="c">${numAr(i + 1)}</td>
      <td class="c" style="white-space:nowrap">${dt(x.issue)}</td>
      <td class="c" style="white-space:nowrap">${x.docNo !== '—' ? `<span class="bnk-chq">${esc(x.docNo)}</span>` : '—'}</td>
      <td class="c" style="white-space:nowrap">${x.cleared ? dt(x.cleared) : '—'}</td>
      <td class="ldg-who" title="${esc(x.who)}"><b>${esc(x.who)}</b>${x.status === 'معكوس' ? ' <span class="pill bad">معكوس</span>' : ''}</td>
      <td class="ldg-desc">${esc(cleanDesc(x.desc, x.who))}</td>
      <td class="n bnk-in" style="white-space:nowrap">${+x.debit ? money(x.debit) : '—'}</td>
      <td class="n bnk-out" style="white-space:nowrap">${+x.credit ? money(x.credit) : '—'}</td>
      <td class="n bnk-bal" style="white-space:nowrap">${money(x._bal)}</td>
      ${re ? `<td class="c" style="white-space:nowrap"><span style="display:inline-flex;gap:3px"><button class="btn sm sec" type="button" data-ldgmv="up:${x.line_id}" title="تحريك لأعلى"${i === 0 ? ' disabled' : ''}>▲</button><button class="btn sm sec" type="button" data-ldgmv="dn:${x.line_id}" title="تحريك لأسفل"${i >= rows.length - 1 ? ' disabled' : ''}>▼</button></span></td>` : ''}
    </tr>`).join('') || `<tr><td colspan="${re ? 10 : 9}" class="c">لا توجد حركات مطابقة</td></tr>`);
}
function ledgerView() {
  const { l, years, yr, q, showRev, openBal, rows, totIn, totOut, closeBal, unclearedCnt, unclearedAmt } = ledgerPrepared();
  const accTitle = l.account ? `${l.account.code} — ${l.account.name}` : 'كشف الحساب';
  const canEdit = can('treasury.cheque.issue') || can('finance.journal');
  const hasManual = (l.items || []).some(x => x.sort_order != null);
  const re = !!S.ldgReorder;
  return `<div class="row" style="margin-bottom:10px;flex-wrap:wrap;gap:6px">
    <a href="#/trial" class="btn sm sec" style="text-decoration:none">→ الميزان</a>
    <span class="sp"></span>
    ${canEdit && !re ? `<button class="btn sm sec" type="button" data-act="ldgReorderOn" title="ترتيب حركات كشف الحساب يدوياً (أعلى / أسفل) لمطابقة كشف البنك الورقي">↕️ ترتيب يدوي${hasManual ? ' ✓' : ''}</button>` : ''}
    <button class="btn sm gold" type="button" data-act="ledgerPrint">🖨️ طباعة كشف الحساب (A4 عمودي)</button>
    <button class="btn sm sec" type="button" data-act="ledgerExcel">⬇️ Excel</button>
    <button class="btn sm sec" type="button" data-act="opsRepOpen">📑 كشف العمليات والشيكات</button>
  </div>
  ${re ? `<div class="card row" style="background:#fffbeb;border:1px solid #f59e0b;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px">
    <span style="flex:1;min-width:200px"><b>↕️ وضع الترتيب اليدوي:</b> استخدم أزرار <b>▲ أعلى</b> و <b>▼ أسفل</b> لترتيب الحركات (إيداعات، شيكات، عمولات) وفق كشف البنك الورقي مع تحديث الرصيد المتحرك تلقائياً، ثم اضغط «تأكيد وحفظ الترتيب».</span>
    <button class="btn sm" type="button" data-act="ldgReorderSave">✓ تأكيد وحفظ الترتيب</button>
    <button class="btn sm sec" type="button" data-act="ldgReorderReset" title="العودة للترتيب التلقائي (تاريخ الصرف ثم تاريخ الشيك ثم رقم الشيك)">↺ الترتيب التلقائي</button>
    <button class="btn sm sec" type="button" data-act="ldgReorderCancel">إلغاء</button>
  </div>` : ''}
  <div class="card">
    <div class="row" style="justify-content:space-between;flex-wrap:wrap;gap:8px;margin-bottom:10px">
      <h2 style="margin:0">🏦 كشف حساب: ${esc(accTitle)}</h2>
      <div class="row" style="gap:6px;flex-wrap:wrap;align-items:center">
        <select class="input" id="ldgYear" style="width:auto;min-width:120px;padding:6px 10px"${re ? ' disabled' : ''}>
          <option value="">كل السنوات</option>
          ${years.map(y => `<option value="${y}" ${y === yr ? 'selected' : ''}>سنة ${y}</option>`).join('')}
        </select>
        <input class="input" id="ldgQ" value="${esc(q)}" placeholder="🔎 بحث بالشيك أو المستفيد أو البيان…" style="width:210px;padding:6px 10px"${re ? ' disabled' : ''}>
        <label style="display:inline-flex;align-items:center;gap:5px;font-size:12.5px;cursor:pointer"><input type="checkbox" id="ldgShowRev" ${showRev ? 'checked' : ''}${re ? ' disabled' : ''}> إظهار المعكوس</label>
        <span class="pill">${numAr(rows.length)} حركة</span>
      </div>
    </div>
    <div class="tiles" style="grid-template-columns:repeat(4,1fr);margin-bottom:12px">
      <div class="tile"><i>🏦</i><b>${money(openBal)}</b><small>رصيد أول المدة</small></div>
      <div class="tile"><i style="color:var(--ok)">⬆️</i><b style="color:var(--ok)">${money(totIn)}</b><small>إجمالي الوارد (+)</small></div>
      <div class="tile"><i style="color:var(--bad)">⬇️</i><b style="color:var(--bad)">${money(totOut)}</b><small>إجمالي المنصرف (−)</small></div>
      <div class="tile"><i>⚖️</i><b>${money(closeBal)}</b><small>الرصيد الختامي</small></div>
    </div>
    ${unclearedCnt ? `<div class="alert warn" style="margin-bottom:10px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px">
      <span>⏳ <b>ملاحظة مطابقة بنكية:</b> يوجد <b>${numAr(unclearedCnt)}</b> شيك صادر لم يُصرف من البنك بعد بقيمة <b>${money(unclearedAmt)} ج.م</b> — مُستبعدة من هذا الكشف البنكي النهائي وتظهر في سجل الشيكات تحت بند «شيكات لم تُصرف».</span>
      <a href="#/cheques" class="btn sm sec" style="text-decoration:none">عرض الشيكات غير المنصرفة ←</a>
    </div>` : ''}
    <div class="bnk-stmt-wrap">
      <table class="bnk-stmt-tbl">
        <thead><tr>
          <th class="c" style="width:3.5%">م</th>
          <th class="c" data-ldgs="issue" style="width:9.5%;cursor:pointer">تاريخ الإصدار${ldgArrow('issue')}</th>
          <th class="c" data-ldgs="docNo" style="width:11%;cursor:pointer">رقم الشيك${ldgArrow('docNo')}</th>
          <th class="c" data-ldgs="cleared" style="width:9.5%;cursor:pointer">تاريخ الصرف${ldgArrow('cleared')}</th>
          <th data-ldgs="who" style="width:23.5%;cursor:pointer">الاسم${ldgArrow('who')}</th>
          <th data-ldgs="desc" style="width:16%;cursor:pointer">البيان${ldgArrow('desc')}</th>
          <th class="n" data-ldgs="debit" style="width:9%;cursor:pointer">وارد (+)${ldgArrow('debit')}</th>
          <th class="n" data-ldgs="credit" style="width:9%;cursor:pointer">منصرف (−)${ldgArrow('credit')}</th>
          <th class="n" data-ldgs="bal" style="width:9%;cursor:pointer">الرصيد${ldgArrow('bal')}</th>
          ${re ? '<th class="c" style="width:7%">ترتيب</th>' : ''}
        </tr></thead>
        <tbody id="ldgBody">${ledgerBodyHTML(openBal, yr, rows)}</tbody>
        <tfoot><tr>
          <th colspan="6">الإجمالي والرصيد الختامي (${numAr(rows.length)} حركة)</th>
          <th class="n bnk-in">${money(totIn)}</th>
          <th class="n bnk-out">${money(totOut)}</th>
          <th class="n bnk-bal">${money(closeBal)}</th>
          ${re ? '<th></th>' : ''}
        </tr></tfoot>
      </table>
    </div>
  </div>`;
}
function shortLedgerDesc(desc, who) {
  const s = cleanDesc(desc, who);
  if (!s || s === '—') return '—';
  const rules = [
    [/رصيد\s*افتتاحي/, 'رصيد افتتاحي'],
    [/زواج/, 'رعاية زواج'],
    [/وفاة/, 'رعاية وفاة'],
    [/علاج|مرض|طبي/, 'رعاية علاج'],
    [/معاش|تقاعد/, 'حفل معاش'],
    [/اشتراكات/, 'اشتراكات رحلة'],
    [/رد\s*عهدة/, 'رد عهدة'],
    [/فائض\s*تسوية/, 'فائض تسوية'],
    [/posline|موقع/i, 'موقع المسابقة'],
    [/مسابقة/, 'مسابقة رمضان'],
    [/إفطار|افطار/, 'إفطار رمضان'],
    [/انتخابات|مشاركة\s*وطنية/, 'مشاركة وطنية'],
    [/فلسطين/, 'مناصرة فلسطين'],
    [/أكتوبر|اكتوبر/, 'نصر أكتوبر'],
    [/شرم/, 'رحلة شرم'],
    [/إسكندرية|اسكندرية/, 'رحلة إسكندرية'],
    [/المتحف/, 'رحلة المتحف'],
    [/الفيوم/, 'رحلة الفيوم'],
    [/رحلة/, 'مصروفات رحلة'],
    [/الكتب|كتب/, 'نقل كتب'],
    [/عزاء/, 'مصاريف عزاء'],
    [/أتوبيس|اتوبيس|رفح/, 'تأجير أتوبيسات'],
    [/إعداد\s*ميزاني|ميزانيات/, 'إعداد ميزانيات'],
    [/سلفة/, 'سلفة مؤقتة'],
    [/شهادة\s*أرصدة/, 'شهادة أرصدة'],
    [/دفتر\s*شيكات|دفاتر\s*شيكات/, 'دفتر شيكات'],
    [/كشف\s*حساب/, 'كشف حساب'],
    [/بريد|مطبوعات/, 'رسوم بريدية'],
    [/رسوم\s*بنكية|عمولات|عمولة|مصاريف\s*بنكية/, 'عمولة بنكية'],
    [/تحويل|النقابة\s*العامة|مستحقات/, 'تحويل نقابة'],
    [/إيداع|ايداع|توريد/, 'إيداع بنكي'],
    [/عهدة/, 'عهدة مؤقتة'],
  ];
  for (const [re, lbl] of rules) { if (re.test(s)) return lbl; }
  const cleaned = s
    .replace(/^(?:بند\s*خاص|مصروف\s*إداري|مخصص\s*لجنة|ميزانية\s*تشغيل|أخرى|مصروفات|صرف)\s*[—–\-:]?\s*/g, '')
    .replace(/[—–\-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const words = (cleaned || s).split(' ').filter(Boolean);
  return words.slice(0, 2).join(' ');
}
function ledgerStatementHTML(periodOpts) {
  const base = ledgerPrepared();
  const l = base.l || {};
  const acc = l.account || {};
  const today = todayEg();
  const mode = (periodOpts && periodOpts.mode) || (base.yr ? 'year' : 'all');
  let pFrom = '', pTo = '', periodLbl = 'كامل الدورة', subLbl = 'كشف الحركة التفصيلي بالرصيد المتحرك عن كامل الفترة', openLbl = 'رصيد أول المدة';
  const qNames = { 1: ['الربع الأول', '01-01', '03-31'], 2: ['الربع الثاني', '04-01', '06-30'], 3: ['الربع الثالث', '07-01', '09-30'], 4: ['الربع الرابع', '10-01', '12-31'] };
  if (mode === 'year') {
    const y = (periodOpts && periodOpts.year) || base.yr || String(new Date().getFullYear());
    pFrom = `${y}-01-01`; pTo = `${y}-12-31`;
    periodLbl = `عام ${y}`;
    subLbl = `كشف الحركة التفصيلي بالرصيد المتحرك عن عام ${y}`;
    openLbl = `رصيد أول المدة في ${fmtDate(pFrom)}`;
  } else if (mode === 'quarter') {
    const y = (periodOpts && periodOpts.year) || base.yr || String(new Date().getFullYear());
    const qn = +(periodOpts && periodOpts.quarter) || 1;
    const [qTitle, d1, d2] = qNames[qn] || qNames[1];
    pFrom = `${y}-${d1}`; pTo = `${y}-${d2}`;
    periodLbl = `${qTitle} ${y}`;
    subLbl = `كشف الحركة التفصيلي بالرصيد المتحرك عن ${qTitle} لعام ${y} (${fmtDate(pFrom)} — ${fmtDate(pTo)})`;
    openLbl = `رصيد أول المدة في ${fmtDate(pFrom)}`;
  } else if (mode === 'range') {
    pFrom = (periodOpts && periodOpts.from) || '';
    pTo = (periodOpts && periodOpts.to) || '';
    periodLbl = pFrom && pTo ? `${fmtDate(pFrom)} — ${fmtDate(pTo)}` : pFrom ? `من ${fmtDate(pFrom)}` : pTo ? `حتى ${fmtDate(pTo)}` : 'كامل الدورة';
    subLbl = `كشف الحركة التفصيلي بالرصيد المتحرك عن الفترة (${periodLbl})`;
    if (pFrom) openLbl = `رصيد أول المدة قبل ${fmtDate(pFrom)}`;
  }

  let openBal = Number(l.opening || 0);
  let rows = base.rows;
  let totIn = base.totIn, totOut = base.totOut, closeBal = base.closeBal;

  if (mode !== 'all' && (pFrom || pTo)) {
    // إعادة الفلترة على كامل الحركات المرتّبة مع احتساب رصيد أول المدة الدقيق قبل بداية الفترة
    const savedYr = S.ldgYear, savedQ = S.ldgQ;
    S.ldgYear = ''; S.ldgQ = '';
    const full = ledgerPrepared();
    S.ldgYear = savedYr; S.ldgQ = savedQ;
    const rowDt = x => (x._effDate && x._effDate !== '9999') ? x._effDate : String(x.date || '');
    openBal = Number(l.opening || 0);
    const filtered = [];
    full.rows.forEach(x => {
      const d = rowDt(x);
      if (pFrom && d && d < pFrom) {
        openBal = +(openBal + Number(x.debit || 0) - Number(x.credit || 0)).toFixed(2);
      } else if ((!pFrom || !d || d >= pFrom) && (!pTo || !d || d <= pTo)) {
        filtered.push(x);
      }
    });
    let rb = openBal;
    rows = filtered.map(x => {
      rb = +(rb + Number(x.debit || 0) - Number(x.credit || 0)).toFixed(2);
      return { ...x, _bal: rb };
    });
    totIn = +rows.reduce((s, x) => s + (+x.debit || 0), 0).toFixed(2);
    totOut = +rows.reduce((s, x) => s + (+x.credit || 0), 0).toFixed(2);
    closeBal = +(openBal + totIn - totOut).toFixed(2);
  }

  return erpDoc({
    kind: 'كشف حساب بنكي مؤسسي', code: 'STMT-' + (acc.code || 'ACC'),
    refLbl: S.bankNo ? 'رقم الحساب البنكي' : 'رقم الحساب', refNo: S.bankNo ? S.bankNo.no : (acc.code || '1102'), date: today,
    ctrl: [...(S.bankNo && S.bankNo.bank ? [['البنك', S.bankNo.bank]] : []), ['الفترة', periodLbl], ['عدد الحركات', `${numAr(rows.length)} حركة`]],
    title: `كشف حساب — ${esc(acc.name || '')} (${esc(acc.code || '')})`,
    sub: subLbl,
    status: `${numAr(rows.length)} حركة`, statusCls: 'ok',
    body: `<div class="ed-kpi4">
        <div class="ed-kpi"><small>رصيد أول المدة</small><b>${money(openBal)} ج.م</b></div>
        <div class="ed-kpi green"><small>إجمالي الوارد (+)</small><b>${money(totIn)} ج.م</b></div>
        <div class="ed-kpi rose"><small>إجمالي المنصرف (−)</small><b>${money(totOut)} ج.م</b></div>
        <div class="ed-kpi amber"><small>الرصيد الختامي</small><b>${money(closeBal)} ج.م</b></div>
      </div>
      <div class="bnk-a4-wrap">
      <table class="ed-tbl bnk-a4">
        <thead><tr>
          <th class="c bnk-seq" style="width:4.5%">م</th>
          <th class="c" style="width:9.5%">الإصدار</th>
          <th class="c" style="width:11.5%">رقم الشيك</th>
          <th class="c" style="width:9.5%">الصرف</th>
          <th style="width:26%">الاسم</th>
          <th style="width:12%">البيان</th>
          <th class="n" style="width:8.5%">وارد (+)</th>
          <th class="n" style="width:8.5%">منصرف (−)</th>
          <th class="n" style="width:10%">الرصيد</th>
        </tr></thead>
        <tbody>
          <tr class="bnk-open"><td colspan="8" style="color:#065f46">${esc(openLbl)}</td><td class="n ed-in">${money(openBal)}</td></tr>
          ${rows.map((x, i) => `<tr${x.status === 'معكوس' ? ' style="background:#fef2f2;color:#991b1b"' : ''}>
            <td class="c bnk-seq">${numAr(i + 1)}</td>
            <td class="c">${dt(x.issue)}</td>
            <td class="c"><span class="dt">${esc(x.docNo)}</span></td>
            <td class="c">${x.cleared ? dt(x.cleared) : '—'}</td>
            <td class="bnk-who"><b>${esc(x.who)}</b>${x.status === 'معكوس' ? ' [معكوس]' : ''}</td>
            <td class="bnk-desc">${esc(shortLedgerDesc(x.desc, x.who))}</td>
            <td class="n ${+x.debit ? 'ed-in' : ''}">${+x.debit ? money(x.debit) : '—'}</td>
            <td class="n ${+x.credit ? 'ed-out' : ''}">${+x.credit ? money(x.credit) : '—'}</td>
            <td class="n ed-bal">${money(x._bal)}</td>
          </tr>`).join('') || '<tr><td colspan="9" class="c">لا توجد حركات خلال الفترة المحددة</td></tr>'}
        </tbody>
        <tfoot><tr>
          <th colspan="6">الإجمالي والرصيد الختامي (${numAr(rows.length)} حركة)</th>
          <th class="n ed-in">${money(totIn)}</th>
          <th class="n ed-out">${money(totOut)}</th>
          <th class="n ed-bal">${money(closeBal)}</th>
        </tr></tfoot>
      </table>
      </div>`
  });
}
function journalDescCell(e) {
  let raw = String(e.description || '').replace(/\s+/g, ' ').trim();
  const tags = [];
  const pull = (re, fmt) => { raw = raw.replace(re, (...m) => { const t = fmt(...m); if (t) tags.push(t); return ' '; }); };
  // استخراج المراجع إلى وسوم أنيقة بدلاً من تكديسها كنص مذكرة
  pull(/عكس\s+(قيد-[\d-]+)\s*:?\s*/g, (_, a) => `عكس ${a}`);
  pull(/\(?(قيد-[\d-]+)\)?/g, (_, a) => a);
  pull(/شيك\s+(\d{4,18})/g, (_, a) => `شيك ${a}`);
  pull(/طلب\s+منحة-([\d-]+)/g, (_, a) => `منحة-${a}`);
  pull(/قبض-([\d-]+)/g, (_, a) => `قبض-${a}`);
  pull(/ACT-([\d-]+)/g, (_, a) => `نشاط ${a}`);
  raw = raw.replace(/^[\s—–\-:،·]+|[\s—–\-:،·]+$/g, '');
  // اختصار صيغ التصحيح والعكس الطويلة
  raw = raw.replace(/^تصحيح طرف\s*:\s*إسناد\s+/i, '').replace(/\s*—\s*رد سداد\s*$/i, '').replace(/^حذف نشاط\s*$/i, 'إلغاء نشاط ورد سداد').replace(/^إلغاء(\s*[—–-]|\s*$)/, 'إلغاء شيك$1');
  const parts = cleanDesc(raw).split(/\s+[—–]\s+/).map(x => x.trim()).filter(Boolean);
  const title = parts.slice(0, 2).join(' — ') || cleanDesc(e.description) || '—';
  const rest = parts.slice(2).join(' · ');
  if (rest) tags.push(rest);
  const uniq = [...new Set(tags)].slice(0, 3);
  return `<div class="jrn-desc"><b class="jrn-t">${esc(title)}</b>${uniq.length ? `<div class="jrn-tags">${uniq.map(t => `<span>${esc(t)}</span>`).join('')}</div>` : ''}</div>`;
}
const jrnSrcPill = src => {
  const m = { 'شيك': 'chq', 'تسوية': 'stl', 'قبض': 'rcpt', 'عكس': 'rev', 'يدوي': 'man' };
  return `<span class="jrn-src ${m[src] || ''}">${esc(src || '—')}</span>`;
};
function entriesView() {
  const all = S.entries || [], sf = (S.entF || {}).src || '';
  const list = sf ? all.filter(e => e.source === sf) : all;
  const srcs = [['', 'الكل'], ['شيك', 'شيكات'], ['تسوية', 'تسويات'], ['قبض', 'مقبوضات'], ['عكس', 'قيود عكسية']];
  const tot = list.filter(e => e.status !== 'معكوس').reduce((a, e) => a + (+e.total || 0), 0);
  return finTabs('#/entries') + `<div class="card jrn-bar">
    <form id="ef" class="row" style="flex:1;min-width:240px">
      <input class="input" style="flex:1" name="q" value="${esc((S.entF || {}).q || '')}" placeholder="🔎 بحث في البيان أو رقم القيد أو الشيك…">
      <button class="btn">بحث</button>
    </form>
    <div class="stl-segs">${srcs.map(([k, l]) => `<button type="button" class="${sf === k ? 'on' : ''}" data-entsrc="${k}">${l}</button>`).join('')}</div>
    <button class="btn sec" type="button" data-act="opsRepOpen">🖨️ كشف العمليات والشيكات</button>
  </div>
  <div class="jrn-wrap">${grid('ent', [
    { t: 'التاريخ', v: e => dt(e.entry_date), raw: e => e.entry_date },
    { t: 'رقم القيد', v: e => `<span class="jrn-no dt">${esc(e.entry_no)}</span>`, raw: e => e.entry_no },
    { t: 'البيان', v: e => journalDescCell(e), raw: e => cleanDesc(e.description) },
    { t: 'المصدر', v: e => jrnSrcPill(e.source), raw: e => e.source },
    { t: 'الحالة', v: e => e.status === 'معكوس' ? '<span class="pill bad">معكوس</span>' : `<span class="pill ok">${esc(e.status || 'مرحّل')}</span>`, raw: e => e.status },
    { t: 'القيمة', v: e => `<b class="jrn-amt">${money(e.total)}</b>`, raw: e => +e.total, num: true },
  ], list, { title: '📒 دفتر اليومية', file: 'journal', attr: e => `data-entry="${e.id}"`, empty: 'لا قيود',
    foot: `<tr><td colspan="5"><b>إجمالي القيود الفعالة (${numAr(list.filter(e => e.status !== 'معكوس').length)} قيد)</b></td><td class="n"><b>${money(tot)}</b></td></tr>` })}</div>`;
}
function entryModal(e) {
  return `<h3>${esc(e.entry_no)} <small class="muted">${dt(e.entry_date)}</small></h3><p>${esc(e.description)}</p>
    ${e.decision ? `<p class="muted">قرار ${esc(e.decision.decision_no)} — ${esc(e.decision.text)}</p>` : ''}
    ${(e.lines || []).map(l => `<div class="kv"><span><b>${esc(l.account)}</b> ${esc(l.name)}${l.party ? '<br><small class="muted">' + esc(l.party) + '</small>' : ''}</span>
      <span>${+l.debit ? 'مدين ' + money(l.debit) : 'دائن ' + money(l.credit)}</span></div>`).join('')}
    ${e.status === 'معكوس' ? '<div class="alert warn">هذا القيد معكوس</div>' : ''}
    ${docsBox('entry', e.id, '📎 مستندات القيد').replace('class="card docbox"', 'class="docbox inl"')}
    <div class="acts">${e.status === 'مرحّل' && e.source === 'شيك' && can('users.manage') ? '<button class="btn gold" data-act="editEntryChq">✏️ تعديل الشيك (المدير)</button>' : ''}
      ${e.status === 'مرحّل' && ['قبض', 'رسوم بنكية', 'إيداع'].includes(e.source) && can('users.manage') ? '<button class="btn gold" data-act="editEntryRcpt">✏️ تعديل السند (المدير)</button><button class="btn bad" data-act="delEntryRcpt">🗑️ حذف السند</button>' : ''}
      ${e.status === 'مرحّل' && can('finance.journal') ? '<button class="btn bad" data-act="revEntry">قيد عكسي</button>' : ''}
      <button class="btn sec" type="button" data-close>إغلاق</button></div>`;
}
function chequeForm(nextNo = '') {
  const today = todayEg();
  const decs = (S.decOpts || []).map(d => `<option value="${d.id}">${esc(d.decision_no)} — ${esc(String(d.text || '').slice(0, 65))}</option>`).join('');
  return `<h3>⚡ إصدار شيك بنكي مباشر</h3>
    
    <form id="chf">
    <div class="form-sec"><div class="form-sec-hd"><span>🧾 بيانات الشيك والمستفيد</span>${nextNo ? `<small class="muted">الرقم المقترح من الدفتر النشط: <b class="dt">${esc(nextNo)}</b></small>` : ''}</div>
      <div class="grid3">
        <label class="f"><span>طبيعة الصرف</span><select class="input" name="purpose" id="chPurpose">${options(PAY_PURPOSES, 'عهدة', false)}</select></label>
        <label class="f"><span>المبلغ (ج.م)</span><input class="input" name="amount" inputmode="decimal" required placeholder="0.00"></label>
        <label class="f"><span>تاريخ الإصدار</span><input class="input" type="date" name="date" value="${today}" required></label>
      </div>
      <div class="grid2">
        <label class="f"><span>المستفيد (الاسم كما يُحرر في الشيك)</span><input class="input" name="payee_name" required list="partyList2" placeholder="اسم العضو أو المورد أو الجهة"><datalist id="partyList2">${(S.partyNames || []).map(n => `<option value="${esc(n)}">`).join('')}</datalist></label>
        <label class="f"><span>رقم الشيك البنكي</span><input class="input" name="cheque_no" inputmode="numeric" dir="ltr" value="${esc(nextNo || '')}" placeholder="من دفتر الشيكات النشط"></label>
      </div>
      <div class="grid2">
        <label class="f"><span>الرقم الوظيفي (اختياري — إن كان عضواً)</span><input class="input" name="person_job" inputmode="numeric" dir="ltr" placeholder="مثال: 97117"></label>
        <label class="f" id="chAcc"><span>بند / حساب المصروف</span><select class="input" name="expense_account">${(S.accounts || []).filter(a => a.postable && a.type === 'مصروفات')
          .map(a => `<option value="${a.code}">${a.code} — ${esc(a.name)}</option>`).join('')}</select></label>
      </div>
    </div>
    <div class="form-sec"><div class="form-sec-hd"><span>⚖️ السند الإداري والبيان</span></div>
      <label class="f"><span>قرار مجلس الإدارة (اختياري — للصرف غير اللائحي أو الاستثنائي فقط)</span><select class="input" name="decision_id"><option value="">— بدون قرار (صرف لائحي / ضمن الصلاحية المعتمدة) —</option>${decs}</select></label>
      <label class="f"><span>البيان التفصيلي للصرف</span><input class="input" name="notes" placeholder="وذلك قيمة…"></label>
    </div>
    <div id="chqCustAlert"></div><div id="polMsg"></div><div id="ferr"></div>
    <div class="acts"><button class="btn gold" type="submit">🧾 إصدار الشيك وترحيل القيد</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`;
}

function payReqForm() {
  const today = todayEg();
  const decs = (S.decOpts || []).map(d => `<option value="${d.id}">${esc(d.decision_no)} — ${esc(String(d.text || '').slice(0, 65))}</option>`).join('');
  const accs = (S.accounts || []).filter(a => a.postable && a.type === 'مصروفات')
    .map(a => `<option value="${a.code}">${a.code} — ${esc(a.name)}</option>`).join('');
  return `<h3>📝 طلب صرف واستخراج شيك بنكي (إذن صرف)</h3>
    <div class="alert" style="margin-bottom:10px;font-size:12.5px">🛡️ <b>الدورة المالية والمحاسبية السليمة:</b> يُسجَّل الطلب للمراجعة والاعتماد مع فصل المهام، <b>ولا يُرحَّل أي قيد محاسبي</b> إلا عند استخراج الشيك الفعلي بعد الاعتماد.</div>
    <form id="prqf">
      <div class="form-sec"><div class="form-sec-hd"><span>👤 الجهة / المستفيد وطبيعة الصرف</span></div>
        <div class="grid3">
          <label class="f"><span>طبيعة الصرف</span><select class="input" name="purpose" id="prqPurpose">${options(PAY_PURPOSES, 'مصروف', false)}</select></label>
          <label class="f"><span>المبلغ المطلوب (ج.م)</span><input class="input" name="amount" inputmode="decimal" required placeholder="0.00"></label>
          <label class="f"><span>تاريخ الطلب</span><input class="input" type="date" name="date" value="${today}" required></label>
        </div>
        <label class="f" id="prqSettleWrap" hidden style="flex-direction:row;align-items:center;gap:8px;margin-top:6px"><input type="checkbox" name="requires_settlement" id="prqSettle"> <span>يُصرف كسلفة / عهدة نشاط تحت التسوية (يُقيد على حساب 1103 لحين تقديم الفواتير)</span></label>
        <div class="grid2" style="margin-top:6px">
          <div class="f"><span>بحث سريع عن عضو (اختياري — بالاسم أو الرقم الوظيفي)</span>
            <div class="mlookup"><input class="input" id="prqMemQ" autocomplete="off" placeholder="🔎 اكتب اسم العضو أو رقمه الوظيفي…"><div class="mlookup-list" id="prqMemList" hidden></div></div>
            <input type="hidden" name="person_id" id="prqPid">
            <div id="prqPicked"></div>
          </div>
          <label class="f"><span>اسم المستفيد كما يُكتب في الشيك (عضو / مورد / جهة)</span>
            <input class="input" name="payee_name" id="prqPayee" required list="partyListReq" placeholder="اسم المستفيد أو الشركة الموردة">
            <datalist id="partyListReq">${(S.partyNames || []).map(n => `<option value="${esc(n)}">`).join('')}</datalist>
          </label>
        </div>
      </div>
      <div class="form-sec"><div class="form-sec-hd"><span>📒 التوجيه المحاسبي والمستندات المؤيدة</span></div>
        <div class="grid2">
          <label class="f" id="prqAcc"><span>بند المصروف بالموازنة ودليل الحسابات</span><select class="input" name="expense_account">${accs}</select></label>
          <label class="f"><span>المستندات المؤيدة المرفقة</span><input class="input" name="supporting_docs" placeholder="مثال: فاتورة ضريبية رقم … / ٣ عروض أسعار / مذكرة عرض"></label>
        </div>
        <label class="f"><span>البيان التفصيلي والغرض من استخراج الشيك</span><textarea class="input" name="description" rows="2" required placeholder="اكتب تفاصيل العملية والغرض من الصرف بوضوح…"></textarea></label>
        <label class="f"><span>قرار مجلس الإدارة (اختياري — للصرف غير اللائحي أو لتجاوز حد الاعتماد المباشر)</span>
          <select class="input" name="decision_id"><option value="">— بدون قرار مجلس (صرف لائحي / ضمن الصلاحية المالية) —</option>${decs}</select></label>
      </div>
      <div id="polMsg"></div><div id="ferr"></div>
      <div class="acts"><button class="btn gold" type="submit">📤 تقديم طلب الصرف للاعتماد</button><button class="btn sec" type="button" data-close>إلغاء</button></div>
    </form>`;
}

function payApproveModalHTML(r) {
  const decs = (S.decOpts || []).map(d => `<option value="${d.id}" ${r.decision_id === d.id ? 'selected' : ''}>${esc(d.decision_no)} — ${esc(String(d.text || '').slice(0, 65))}</option>`).join('');
  return `<h3>✓ اعتماد إذن الصرف (${esc(r.req_no)})</h3>
    <div class="form-sec" style="background:#f8fafc">
      ${kvh('المستفيد', `<b>${esc(r.payee_name)}</b>`)}${kvh('المبلغ المطلوب', `<b style="font-size:16px;color:var(--brand)">${money(r.amount)} ج.م</b>`)}
      ${kvh('التوجيه المحاسبي', r.requires_settlement ? '1103 — عُهد تحت التسوية' : esc((r.expense_account || '') + ' — ' + (r.account_name || '')))}
      ${kvh('البيان', esc(r.description))}${kvh('مقدّم الطلب', esc(r.requested_by_name || '—'))}
    </div>
    <form id="papf">
      <label class="f"><span>ربط بقرار مجلس إدارة (اختياري — مطلوب فقط إن تجاوز المبلغ حد صلاحيتك المباشر)</span>
        <select class="input" name="decision_id"><option value="">— بدون قرار (اعتماد ضمن الصلاحية اللائحية) —</option>${decs}</select></label>
      <label class="f"><span>ملاحظة الاعتماد / التوجيه لأمين الصندوق (اختياري)</span><input class="input" name="note" placeholder="مثال: راجعت الفاتورة الضريبية ويُصرف بشيك…"></label>
      <div id="ferr"></div>
      <div class="acts"><button class="btn" type="submit">✓ اعتماد وإحالة لاستخراج الشيك</button><button class="btn sec" type="button" data-close>إلغاء</button></div>
    </form>`;
}

function issueChequeModalHTML(o) {
  const today = todayEg();
  const decs = o.allowDecision ? (S.decOpts || []).map(d => `<option value="${d.id}" ${o.decision_id === d.id ? 'selected' : ''}>${esc(d.decision_no)} — ${esc(String(d.text || '').slice(0, 60))}</option>`).join('') : '';
  return `<h3>🧾 استخراج وإصدار الشيك البنكي (${esc(o.refNo)})</h3>
    <div class="form-sec" style="background:#fffdf7;border-color:#ead89c">
      ${kvh('يُحرر الشيك لأمر', `<b>${esc(o.payee)}</b>`)}${kvh('صافي مبلغ الشيك', `<b style="font-size:17px;color:var(--brand)">${money(o.amount)} ج.م</b>`)}
      ${kvh('تفقيط المبلغ', `<span style="font-size:12.5px;font-weight:700;color:var(--brand)">${esc(typeof tafqeet === 'function' ? tafqeet(o.amount) : '')}</span>`)}
      ${kvh('القيد الآلي عند الإصدار', `مدين: <b>${esc(o.debitLabel)}</b> ⇐ دائن: <b>1102 البنك (الحساب الجاري)</b>`)}
    </div>
    <form id="ichqf">
      <div class="grid2">
        <label class="f"><span>رقم الشيك البنكي ${o.nextNo ? '<small class="muted">(مقترح تلقائياً من الدفتر)</small>' : ''}</span>
          <input class="input" name="cheque_no" inputmode="numeric" dir="ltr" value="${esc(o.nextNo || '')}" placeholder="رقم الورقة من الدفتر النشط"></label>
        <label class="f"><span>تاريخ تحرير وإصدار الشيك</span>
          <input class="input" type="date" name="date" value="${today}" required></label>
      </div>
      ${o.allowDecision ? `<label class="f"><span>قرار مجلس الإدارة (اختياري)</span><select class="input" name="decision_id"><option value="">— بدون قرار (معتمد لائحياً) —</option>${decs}</select></label>` : ''}
      <div id="ferr"></div>
      <div class="acts"><button class="btn gold" type="submit">🧾 تأكيد إصدار الشيك وترحيل القيد</button><button class="btn sec" type="button" data-close>إلغاء</button></div>
    </form>`;
}

function staffGrantForm() {
  const today = todayEg();
  const types = S.grtTypes || [];
  const decs = (S.decOpts || []).map(d => `<option value="${d.id}">${esc(d.decision_no)} — ${esc(String(d.text || '').slice(0, 60))}</option>`).join('');
  return `<h3>🎁 إنشاء طلب استخراج منحة اجتماعية</h3>
    
    <form id="sgf">
      <div class="form-sec"><div class="form-sec-hd"><span>👤 ١. بيانات العضو والتحقق من الاستحقاق</span></div>
        <div class="f"><span>ابحث بالاسم أو الرقم الوظيفي أو رقم الموبايل</span>
          <div class="mlookup"><input class="input" id="sgMemQ" autocomplete="off" placeholder="🔎 مثال: اسم العضو أو الرقم الوظيفي…"><div class="mlookup-list" id="sgMemList" hidden></div></div>
        </div>
        <input type="hidden" name="personId" id="sgPid"><input type="hidden" name="jobId" id="sgJob">
        <div id="sgPicked"></div>
      </div>
      <div class="form-sec"><div class="form-sec-hd"><span>🎁 ٢. نوع المنحة والواقعة والمستفيد</span><span id="sgRateHint" class="pill gold"></span></div>
        <div class="grid2">
          <label class="f"><span>نوع المنحة الاجتماعية</span><select class="input" name="type" id="sgType">${types.map(t => `<option value="${t.code}">${esc(t.name)}${t.amount ? ' — ' + Number(t.amount).toLocaleString('ar-EG') + ' ج.م' : ''}</option>`).join('')}</select></label>
          <label class="f"><span>تاريخ الواقعة الفعلي</span><input class="input" type="date" name="event_date" id="sgDate" value="${today}" required></label>
        </div>
        <label class="f"><span>المستفيد / صاحب الواقعة</span>
          <select class="input" name="who" id="sgWho">
            <option value="self">العضو نفسه (أو وفاة العضو)</option>
            <option value="other">فرد أسرة (إدخال الاسم والصلة يدوياً)</option>
          </select>
        </label>
        <div class="grid2" id="sgOther" hidden style="margin-top:6px">
          <label class="f"><span>اسم فرد الأسرة رباعياً</span><input class="input" name="subject_name" placeholder="الاسم كما في شهادة الواقعة"></label>
          <label class="f"><span>صلة القرابة بالعضو</span><select class="input" name="subject_relation">${options(['أب', 'أم', 'زوج', 'زوجة', 'ابن', 'ابنة'], 'ابن', false)}</select></label>
        </div>
      </div>
      <div class="form-sec"><div class="form-sec-hd"><span>📎 ٣. مطابقة المسوّغات والسند الإداري</span></div>
        <div id="sgDocsBox" style="margin-bottom:8px"></div>
        <label class="f" style="flex-direction:row;align-items:center;gap:8px;padding:8px 10px;background:#f0fdf4;border:1px solid #bbf7d0;border-radius:10px;cursor:pointer">
          <input type="checkbox" name="staff_verified" id="sgVerified" checked>
          <span><b>تم استلام ومطابقة المستندات المعلَّمة أعلاه</b> (ينتقل الطلب فوراً لحالة «مستوفى» جاهزاً للاعتماد)</span>
        </label>
        <div class="grid2" style="margin-top:8px">
          <label class="f"><span>قرار مجلس الإدارة (اختياري — للاستثناء من المهلة فقط)</span><select class="input" name="decision_id"><option value="">— بدون قرار (صرف لائحي) —</option>${decs}</select></label>
          <label class="f"><span>ملاحظات المراجعة (اختياري)</span><input class="input" name="notes" placeholder="رقم شهادة الواقعة / اسم مستلم الشيك في حالة الوفاة…"></label>
        </div>
      </div>
      ${can('grants.approve') && can('treasury.cheque.issue') ? `<div class="form-sec" style="border-color:#d4af37;background:#fffdf5">
        <div class="form-sec-hd"><span>⚡ ٤. الاعتماد والصرف الفوري بالشيك (خطوة واحدة)</span></div>
        <label class="f" style="flex-direction:row;align-items:center;gap:8px;padding:8px 10px;background:#fef9e7;border:1px solid #f2d194;border-radius:10px;cursor:pointer">
          <input type="checkbox" name="express_pay" id="sgExpress">
          <span><b>اعتماد الطلب وإصدار الشيك وترحيل القيد والميزة فوراً في خطوة واحدة</b></span>
        </label>
        <div id="sgExpressBox" hidden style="margin-top:8px">
          <div class="grid2">
            <label class="f"><span>رقم الشيك البنكي</span><input class="input" name="cheque_no" id="sgChqNo" dir="ltr" placeholder="أدخل رقم الشيك من الدفتر النشط"></label>
            <label class="f"><span>تاريخ الشيك / الصرف</span><input class="input" type="date" name="pay_date" value="${today}"></label>
          </div>
          <div class="grid2" style="margin-top:6px">
            <label class="f"><span>تعديل المبلغ (اختياري — اتركه فارغاً للمبلغ اللائحي التلقائي)</span><input class="input" name="override_amount" inputmode="decimal" placeholder="يُحسب تلقائياً حسب الصلة"></label>
            <label class="f"><span>ملاحظة / موافقة تعديل المبلغ (عند التعديل فقط)</span><input class="input" name="exception_note" placeholder="مثلاً: موافقة مجلس الإدارة"></label>
          </div>
        </div>
      </div>` : ''}
      <div id="ferr"></div>
      <div class="acts"><button class="btn gold" type="submit" id="sgSubmitBtn">📥 تسجيل طلب استخراج المنحة</button><button class="btn sec" type="button" data-close>إلغاء</button></div>
    </form>`;
}
// «1234, 5678:200» ⇒ [{job_id:'1234'},{job_id:'5678',amount:200}] — كل مستفيد يتسجّل له ميزة بنصيبه على الخادم
function parseBens(v) {
  const a = String(v || '').split(/[,،\s]+/).map(x => x.trim()).filter(Boolean)
    .map(x => { const [j, m] = x.split(':'); return m ? { job_id: j, amount: +m } : { job_id: j }; });
  return a.length ? a : undefined;
}
function benForm() {
  return `<h3>تسجيل ميزة مباشرة</h3><form id="bnf">
    <div class="grid2"><label class="f"><span>النوع</span><select class="input" name="kind">${options(Object.keys(KIND_ICON), 'دعم', false)}</select></label>
      <label class="f"><span>القيمة</span><input class="input" name="amount" inputmode="decimal" required></label></div>
    <label class="f"><span>البند</span><input class="input" name="category" placeholder="مثلاً: دعم مبادرة الكتب 2024" required></label>
    <div class="grid2"><label class="f"><span>التاريخ</span><input class="input" type="date" name="date" required></label>
      <label class="f"><span>السند (مستند/كشف)</span><input class="input" name="basis"></label></div>
    <label class="f"><span>قرار المجلس (اختياري)</span><select class="input" name="decision_id"><option value="">—</option>${(S.decAll || []).map(d => `<option value="${d.id}">${esc((d.decision_no || '') + ' ' + (d.title || d.text || '')).slice(0, 80)}</option>`).join('')}</select></label>
    <label class="f"><span>ملاحظات</span><input class="input" name="notes"></label>
    <div id="ferr"></div><div class="acts"><button class="btn" type="submit">تسجيل</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`;
}
function settleCatOptions(cats, selected) {
  const list = (cats && cats.length ? cats.map(x => typeof x === 'string' ? x : x.category) : ['بدل جلسات', 'بدل ضيافة', 'بدل انتقال', 'هدايا', 'جوائز نقدية', 'مشروبات ومأكولات', 'مطبوعات ولافتات', 'إيجار سيارة', 'انتقالات بالباص', 'حجز تذاكر', 'رسوم', 'إقامة بالفندق', 'أدوات مكتبية', 'مشتريات أخرى']);
  return list.map(c => `<option value="${esc(c)}" ${c === selected ? 'selected' : ''}>${esc(c)}</option>`).join('')
    + `<option value="__NEW__">➕ إضافة عنصر جديد للقائمة…</option>`;
}
function settleTransGridHTML(dateStr, existingBens) {
  const board = boardOnDate(dateStr);
  const byJob = {};
  (existingBens || []).forEach(b => { if (b.job_id) byJob[String(b.job_id)] = b.amount || ''; });
  return board.map(m => {
    const j = String(m.job_id || '');
    const on = j && (j in byJob);
    const val = on ? byJob[j] : '';
    return `<div class="stl-trans-item ${on ? 'on' : ''}" data-titem>
      <label><input type="checkbox" data-tchk value="${esc(j)}" ${on ? 'checked' : ''}><span><b>${esc(m.full_name)}</b></span></label>
      <input class="input stl-trans-amt" data-tamt inputmode="decimal" placeholder="ج.م" value="${esc(val)}" ${on ? '' : 'disabled'}>
    </div>`;
  }).join('') || '<div class="muted" style="font-size:12px">لا يوجد أعضاء مجلس إدارة</div>';
}
function settleRowHTML(l = {}, idx = 1, h = {}) {
  const meetings = h.meetings || [], allMeetings = h.all_meetings || meetings, cats = h.categories || [];
  const v = x => esc(x == null ? '' : String(x));
  const bensTxt = b => (b || []).map(x => x.amount ? `${x.job_id}:${x.amount}` : x.job_id).join(', ');
  const selMids = new Set(l.meeting_ids || []);
  const catVal = l.category || 'بدل ضيافة';
  const isAlw = catVal === 'بدل جلسات', isHosp = catVal === 'بدل ضيافة', isTrans = catVal === 'بدل انتقال';
  const mtList = meetings.length
    ? meetings.map(m => `<label class="stl-alw-item">
        <input type="checkbox" data-rmalw value="${m.id}" ${selMids.has(m.id) ? 'checked' : ''}>
        <div style="flex:1"><b>جلسة #${numAr(m.meeting_no)} — ${esc(m.title)}</b> <small class="muted">(${dt(m.meeting_date)} · ${numAr(m.present)} حاضر × ${money(m.rate)} ج)</small></div>
        <b style="color:var(--brand)">${money(m.total)} ج</b>
      </label>`).join('')
    : '<div class="muted" style="font-size:12px">لا توجد جلسات غير مسوّاة حالياً</div>';
  const hospOpts = `<option value="">— اختر الاجتماع المرتبط بالضيافة —</option>`
    + allMeetings.map(m => `<option value="${m.id}">جلسة #${numAr(m.meeting_no)} — ${esc(m.title)} (${dt(m.meeting_date)} · ${numAr(m.present)} حاضراً)</option>`).join('');
  return `<div class="stl-row" data-sl ${selMids.size ? `data-mids="${esc([...selMids].join(','))}"` : ''}>
    <div class="stl-row-hd">
      <span>🧾 بند مصروف #<i data-slnum style="font-style:normal">${numAr(idx)}</i></span>
      <button type="button" class="btn sm bad" data-sldel style="padding:2px 9px;font-size:11.5px">🗑️ حذف</button>
    </div>
    <div class="stl-row-grid">
      <label class="f" style="margin:0"><span>البند المحاسبي</span><select class="input" name="cat" data-prev="${esc(catVal)}">${settleCatOptions(cats, catVal)}</select></label>
      <label class="f" style="margin:0"><span>المبلغ (ج.م)</span><input class="input" name="amt" inputmode="decimal" placeholder="0" value="${v(l.amount)}"></label>
      <label class="f" style="margin:0"><span>تاريخ الفاتورة</span><input class="input" type="date" name="doc_date" value="${v(l.doc_date)}"></label>
      <label class="f" style="margin:0"><span>البيان / رقم الفاتورة</span><input class="input" name="note" placeholder="البيان" value="${v(l.notes)}"></label>
    </div>

    <div class="stl-smart-box" data-alwpanel ${isAlw ? '' : 'hidden'}>
      <div class="stl-smart-ttl"><span>🏛️ الجلسات غير المسوّاة (بدل الجلسات)</span></div>
      ${mtList}
    </div>

    <div class="stl-smart-box hosp" data-hosppanel ${isHosp ? '' : 'hidden'}>
      <div class="stl-smart-ttl"><span>☕ ربط الضيافة بالاجتماع وتقسيمها على الحاضرين</span><span data-hospinfo></span></div>
      <select class="input" data-hospmt>${hospOpts}</select>
    </div>

    <div class="stl-smart-box trans" data-transpanel ${isTrans ? '' : 'hidden'}>
      <div class="stl-smart-ttl"><span>🚗 مستحقو بدل الانتقال من مجلس الإدارة</span><span class="pill ok" data-transsum>٠٫٠٠ ج</span></div>
      <div class="stl-trans-grid" data-transgrid>${settleTransGridHTML(l.doc_date, l.beneficiaries)}</div>
    </div>

    <label class="f" style="margin-top:8px;margin-bottom:0"><span>المستفيدون (أرقام وظيفية أو رقم:مبلغ)</span><input class="input" style="font-size:12.5px" name="bens" dir="ltr" value="${v(bensTxt(l.beneficiaries))}"></label>
  </div>`;
}
function settleForm(c, h = {}, dr = null) {
  const v = x => esc(x == null ? '' : String(x)), d = dr || {};
  const today = todayEg();
  const ids = d.cheque_ids || [];
  const grp = (h.group || []).length ? `<div class="form-sec"><div class="form-sec-hd"><span>🧾 شيكات مجمّعة لنفس صاحب العهدة</span></div>
    ${h.group.map(g => `<label style="display:flex;gap:8px;align-items:center;padding:6px 10px;margin:4px 0;background:#fff;border:1px solid var(--line);border-radius:8px;cursor:pointer"><input type="checkbox" name="grp" value="${g.id}" data-amt="${g.amount}" ${ids.includes(g.id) ? 'checked' : ''}>
      <div style="flex:1"><b>شيك ${esc(g.cheque_no || 'بدون رقم')}</b> — ${dt(g.issue_date)}${g.notes ? ' · <small class="muted">' + esc(g.notes) + '</small>' : ''}</div>
      <b style="color:var(--brand)">${money(g.amount)} ج</b></label>`).join('')}</div>` : '';
  const car = (h.carry || []).length ? `<label class="f"><span>🔄 رصيد مرحّل من تسوية سابقة</span><select class="input" name="carried_from"><option value="" data-amt="0">— لا يوجد —</option>
    ${h.carry.map(x => `<option value="${x.id}" data-amt="${x.amount}" ${d.carried_from === x.id ? 'selected' : ''}>شيك ${esc(x.cheque_no || 'بدون رقم')} — تسوية ${dt(x.settle_date)} — متبقي ${money(x.amount)} ج</option>`).join('')}</select></label>` : '';
  const acts = (h.activities || []).length ? `<label class="f"><span>🚌 ربط بنشاط / رحلة</span><select class="input" name="activity_id" id="stlActSel"><option value="">— بدون ربط —</option>
    ${h.activities.map(a => `<option value="${a.id}" data-paid="${a.paid_bookings || 0}" data-cnt="${a.bookings_count || 0}" ${d.activity_id === a.id ? 'selected' : ''}>${esc(a.title)} (${dt(a.start_date)} · محصّل: ${money(a.paid_bookings || 0)} ج)</option>`).join('')}</select><div id="stlActInfo"></div></label>` : '';
  const initLines = (d.lines || []).length ? sortSettleLines(d.lines) : [{}];
  const linesHtml = initLines.map((l, i) => settleRowHTML(l, i + 1, h)).join('');
  return `<h3>🧮 تسوية عهدة مالية — ${esc(c.payee_name)} <small class="muted">(شيك ${esc(c.cheque_no || 'بدون رقم')})</small></h3>
    ${dr ? '<div class="alert warn">📝 مسودة محفوظة</div>' : ''}
    <div class="stl-kpis">
      <div class="stl-kpi"><small>إجمالي الشيكات</small><b id="stKpiAdv">${money(c.amount)} ج</b></div>
      <div class="stl-kpi amber"><small>مرحّل + اشتراكات</small><b id="stKpiPrev">٠٫٠٠ ج</b></div>
      <div class="stl-kpi green"><small>إجمالي المتاح</small><b id="stKpiAvail">${money(c.amount)} ج</b></div>
      <div class="stl-kpi rose"><small>إجمالي المصروفات</small><b id="stKpiSpent">٠٫٠٠ ج</b></div>
    </div>
    <form id="stf">
      <div class="form-sec">
        <div class="form-sec-hd"><span>📌 ١. بيانات التسوية والمصادر</span></div>
        <div class="grid2">
          <label class="f"><span>تاريخ التسوية</span><input class="input" type="date" name="date" value="${v(d.date || today)}" required></label>
          <label class="f"><span>اشتراكات نقدية مضافة (ج.م)</span><input class="input" name="subscriptions" inputmode="decimal" value="${v(d.subscriptions ?? 0)}"></label>
        </div>
        ${car}${acts}
      </div>
      ${grp}
      <div class="form-sec">
        <div class="form-sec-hd">
          <span>📑 ٢. بنود المصروفات والفواتير</span>
          <div class="row" style="gap:6px">
            <button class="btn sm sec" type="button" id="stlCatNewBtn">+ عنصر جديد للقائمة</button>
            <button class="btn sm gold" type="button" data-act="slAdd">+ إضافة بند مصروف</button>
          </div>
        </div>
        <div id="stlNewCatBox" hidden style="background:#fffdf5;border:1px solid #f2d194;border-radius:10px;padding:10px;margin-bottom:10px">
          <div class="grid2" style="align-items:end">
            <label class="f" style="margin:0"><span>اسم البند الجديد</span><input class="input" id="stlNewCatName" placeholder="مثال: صيانة أجهزة / إيجار قاعة"></label>
            <label class="f" style="margin:0"><span>الحساب المحاسبي</span><select class="input" id="stlNewCatAcc">${(h.expense_accounts || []).map(a => `<option value="${esc(a.code)}" ${a.code === '5501' ? 'selected' : ''}>${esc(a.code)} — ${esc(a.name)}</option>`).join('')}</select></label>
          </div>
          <div class="row" style="margin-top:8px;gap:6px">
            <button class="btn sm gold" type="button" id="stlNewCatSave">💾 حفظ في السيرفر</button>
            <button class="btn sm sec" type="button" id="stlNewCatCancel">إلغاء</button>
          </div>
        </div>
        <div id="sls">${linesHtml}</div>
      </div>
      <div class="form-sec">
        <div class="form-sec-hd"><span>⚖️ ٣. معالجة الفائض / المتبقي</span></div>
        <div class="grid2">
          <label class="f"><span>التصرف في المتبقي</span><select class="input" name="return_mode">${options(['لا يوجد', 'ترحيل', 'توريد للبنك', 'رد للخزينة'], d.return_mode || 'لا يوجد', false)}</select></label>
          <label class="f"><span>المبلغ المردود / المورّد (ج.م)</span><input class="input" name="returned" inputmode="decimal" value="${v(d.returned ?? 0)}"></label>
        </div>
      </div>
      <div class="alert warn" id="stCalc"></div>
      <div id="ferr"></div>
      <div class="acts"><button class="btn gold" type="submit">✓ اعتماد التسوية وترحيل القيد</button><button class="btn sec" type="button" data-act="stlDraft">💾 حفظ كمسودة</button><button class="btn sec" type="button" data-close>إلغاء</button></div>
    </form>`;
}
function receiptForm() {
  return `<h3>إيداع / تحصيل / رسوم بنكية</h3><form id="rcf">
    <div class="grid2"><label class="f"><span>النوع</span><select class="input" name="kind">${options(RCPT_KINDS, 'تحويل النقابة العامة', false)}</select></label>
      <label class="f"><span>المبلغ</span><input class="input" name="amount" inputmode="decimal" required></label></div>
    <div class="grid2"><label class="f"><span>التاريخ</span><input class="input" type="date" name="date" required></label>
      <label class="f"><span>إلى/من</span><select class="input" name="cash_account"><option value="1102">البنك</option><option value="1101">الخزينة</option></select></label></div>
    <label class="f"><span>الطرف</span><input class="input" name="party"></label>
    <label class="f"><span>البيان</span><input class="input" name="notes"></label>
    <div id="ferr"></div><div class="acts"><button class="btn" type="submit">تسجيل</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`;
}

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
const NTF_ICON = { 'رحلة': '🚌', 'مصيف': '🏖️', 'منحة': '🎁', 'جهاز': '📱', 'عمرة': '🕋', 'بيانات': '🪪', 'إعلان': '📣' };
async function refreshNtf() {
  const r = await call('NTF_LIST'); if (!r.success) return;
  const n = (+r.unread || 0) + (r.tasks || []).reduce((a, t) => a + +t.count, 0);
  S.ntf = r; if (n !== S.ntfCount) { S.ntfCount = n; const b = document.querySelector('.top .bell'); if (b) b.outerHTML = `<a href="#/notifications" class="bell" title="الإشعارات">🔔${n ? `<span class="badge">${n > 9 ? '9+' : n}</span>` : ''}</a>`; }
}
function notificationsView() {
  const r = S.ntf || {}, ago = d => { const m = Math.round((Date.now() - new Date(d)) / 60000);
    return m < 60 ? `من ${Math.max(m, 1)} دقيقة` : m < 1440 ? `من ${Math.round(m / 60)} ساعة` : dt(String(d).slice(0, 10)); };
  return `${(r.tasks || []).length ? `<div class="card"><h2>📌 مهام مستنياك</h2>${r.tasks.map(t => `<a class="kv task ${t.level || ''}" href="${esc(t.link)}" style="text-decoration:none;color:inherit"><span>${esc(t.title)}</span><span class="pill ${t.level === 'bad' ? 'bad' : 'warn'}">${t.count}</span></a>`).join('')}</div>` : ''}
    <div class="card list">${(r.items || []).map(n => `<a class="li" href="${esc(n.link || '#/home')}" style="text-decoration:none;color:inherit${n.unread ? ';background:#f7f3fc' : ''}">
      <div class="av" style="width:36px;height:36px;border-radius:50%;display:grid;place-items:center;background:#f0eaf8;flex:none">${NTF_ICON[n.kind] || '🔔'}</div>
      <div class="nm"><b>${esc(n.title)}${n.unread ? ' <span class="pill ok" style="font-size:10px">جديد</span>' : ''}</b><span class="muted">${esc(n.body || '')} · ${ago(n.at)}</span></div></a>`).join('')
      || '<div class="empty">لا إشعارات</div>'}</div>`;
}

async function boot() {
  if (location.hash.startsWith('#/verify/') || location.hash.startsWith('#/join/')) return render();
  if (!S.token) { location.hash = '#/login'; return render(); }
  const r = await call('GET_ME');
  if (!r.success) return;
  S.me = r;
  if (S.kind === 'guest') { if (location.hash !== '#/events') location.hash = '#/events'; return render(); }
  await Promise.all([loadLists(), isStaff() && (can('governance.view') || can('governance.manage')) ? loadGov() : null]);
  refreshNtf(); if (!S.ntfTimer) S.ntfTimer = setInterval(() => { if (S.token && !document.hidden) refreshNtf(); }, 120000);
  if (isStaff() && r.mustChange) location.hash = '#/account';
  else if (!location.hash || location.hash === '#/login') location.hash = isStaff() ? '#/dash' : '#/home';
  render();
}
// البحث العام يبدأ دائماً من نتائج نظيفة: فلتر الجدول القديم كان يخفي العضو الموجود
function memGridReset() { if (S.grid && S.grid.mem) S.grid.mem.q = ''; }
async function render() {
  const app = $('#app'), h = location.hash || '#/login';
  if (h.startsWith('#/verify/')) { app.innerHTML = verifyView(null); const r = await call('VERIFY_CARD', { token: h.split('/')[2] }); app.innerHTML = verifyView(r); return; }
  if (h.startsWith('#/join/')) return renderJoin(h.split('/')[2]);
  if (!S.token || !S.me || h === '#/login') { app.innerHTML = loginView(); return bindLogin(); }
  if (S.kind === 'guest') { document.title = APP_NAME; return renderGuest(); }
  // وضع «تحديث البيانات» من الرابط: صفحة الملف والأسرة فقط، بلا قوائم ولا سجلات ولا مستندات
  document.body.classList.toggle('upd-mode', S.kind === 'member' && updActive());
  if (S.kind === 'member' && updActive() && !h.startsWith('#/profile')) { location.hash = '#/profile'; return; }
  let title = APP_NAME, body = '';
  if (!h.startsWith('#/person/')) S.personHash = null;
  document.body.classList.toggle('member-app', !isStaff());
  if (!isStaff() && (h.startsWith('#/dash') || h === '#/')) { location.hash = '#/home'; return; }
  if (h.startsWith('#/dash')) {
    title = 'لوحة القيادة'; app.innerHTML = shell(title, '<div class="spin"></div>');
    const want = can('reports.view') || can('finance.view');
    const [rep, fin] = await Promise.all([want ? call('REP_OVERVIEW', { year: String(new Date().getFullYear()) }) : null,
      can('finance.view') ? call('FIN_SUMMARY', {}) : null, refreshNtf()]);
    S.dash = { rep: rep && rep.success ? rep.report : null, fin: fin && fin.success ? fin : null }; body = dashView();
  }
  else if (h.startsWith('#/users')) {
    title = 'المستخدمون والصلاحيات'; app.innerHTML = shell(title, '<div class="spin"></div>');
    const r = await call('SYS_USERS'); if (!r.success) return toast(r.message, true); S.sys = r; body = usersView();
  }
  else if (h.startsWith('#/audit')) {
    title = 'سجل التدقيق'; app.innerHTML = shell(title, '<div class="spin"></div>');
    const r = await call('SYS_AUDIT', S.audF || {}); if (!r.success) return toast(r.message, true); S.audit = r; body = auditView();
  }
  else if (h.startsWith('#/calendar')) {
    title = 'التقويم'; app.innerHTML = shell(title, '<div class="spin"></div>');
    const gov = isStaff() && (can('governance.view') || can('governance.manage'));
    const [a, sm, mt] = await Promise.all([call('ACT_LIST', { all: true }), call('SUM_LIST'), gov ? call('GOV_LIST_MEETINGS') : null]);
    S.acts = a.success ? a.items : []; S.seasons = sm.success ? sm.items : []; S.meetings = mt && mt.success ? mt.items : (gov ? S.meetings : []);
    body = calendarView();
  }
  else if (h.startsWith('#/memberlists')) {
    title = 'كشوف الأعضاء'; app.innerHTML = shell(title, '<div class="spin"></div>');
    const r = await call('REP_MEMBERS', S.mlF || {}); if (!r.success) return toast(r.message, true); S.mlist = r.report; body = memberListsView();
  }
  else if (h.startsWith('#/annual')) {
    title = 'التقرير السنوي'; app.innerHTML = shell(title, '<div class="spin"></div>');
    const y = S.annY || String(new Date().getFullYear() - (new Date().getMonth() < 2 ? 1 : 0));
    const gov = can('governance.view') || can('governance.manage');
    const [rep, tb, ac, bn, mt, dc, ml] = await Promise.all([call('REP_OVERVIEW', { year: y }), call('FIN_TRIAL_BALANCE', { from: y + '-01-01', to: y + '-12-31' }),
      S.accts ? null : call('FIN_ACCOUNTS'), can('benefits.view') ? call('BEN_REPORT', { year: y }) : null, gov ? call('GOV_LIST_MEETINGS') : null, gov ? call('GOV_LIST_DECISIONS', {}) : null,
      !S.memAll && can('profile.view') ? call('REP_MEMBERS', {}) : null]);
    if (!rep.success) return toast(rep.message, true); if (ac && ac.success) S.accts = ac.items; S.trial = tb.success ? tb : {};
    if (ml && ml.success && ml.report && ml.report.items) S.memAll = ml.report.items;
    S.annual = { year: y, rep: rep.report, memAll: S.memAll || null, ben: bn && bn.success ? bn : {}, meetings: mt && mt.success ? mt.items : [], decisions: dc && dc.success ? dc.items : [] };
    body = annualView();
  }
  else if (h.startsWith('#/help')) { title = 'المساعدة'; body = helpView(); }
  else if (h.startsWith('#/archive')) {
    title = 'المستندات'; app.innerHTML = shell(title, '<div class="spin"></div>');
    const r = await call('DOC_SEARCH', S.arcF || {}); if (!r.success) return toast(r.message, true); S.arc = r.items; body = archiveView();
  }
  else if (h.startsWith('#/inbox')) {
    title = 'صندوق الاعتمادات'; app.innerHTML = shell(title, '<div class="spin"></div>');
    const r = await call('NTF_INBOX'); if (!r.success) return toast(r.message, true); S.inbox = r.items; body = inboxView();
  }
  else if (h.startsWith('#/myrequests')) {
    title = 'طلباتي'; app.innerHTML = shell(title, '<div class="spin"></div>');
    const r = await call('NTF_MINE'); if (!r.success) return toast(r.message, true); S.myReq = r.items; body = myReqView();
  }
  else if (h.startsWith('#/tickets')) {
    title = isStaff() ? 'شكاوى ومقترحات الأعضاء' : 'الشكاوى والمقترحات'; app.innerHTML = shell(title, '<div class="spin"></div>');
    const r = await call('TKT_LIST', { mine: !isStaff() }); if (!r.success) return toast(r.message, true); S.tickets = r; body = ticketsView();
  }
  else if (h.startsWith('#/joinlinks')) {
    title = 'تسجيل الأعضاء الجدد'; app.innerHTML = shell(title, '<div class="spin"></div>');
    if (!S.joinAdm) { const r = await call('JOINADM_LIST'); if (!r.success) return toast(r.message, true); S.joinAdm = r; }
    body = joinAdminView();
  }
  else if (h.startsWith('#/activations')) {
    title = 'طلبات تفعيل الأعضاء'; app.innerHTML = shell(title, '<div class="spin"></div>');
    const r = await call('ACTV_LIST', {}); if (!r.success) return toast(r.message, true); S.actvs = r; body = activationsView();
  }
  else if (h.startsWith('#/home')) {
    title = 'الرئيسية';
    if (S.me.profile && (!S.mySumAt || Date.now() - S.mySumAt > 60000)) {
      const [bn, bk, gr] = await Promise.all([call('BEN_MY'), call('ACT_MY_BOOKINGS'), call('GRT_MY')]);
      const open = st => !/ملغ|مرفوض|منته|مصروف|مقفل|معتذر/.test(st || '');
      S.mySum = { ben: bn.success ? bn.benefits.total : 0, bk: bk.success ? bk.items.filter(x => open(x.status)).length : 0,
        grt: gr.success ? gr.items.filter(x => open(x.status)).length : 0, fam: (S.me.profile.family || []).length }; S.mySumAt = Date.now();
    }
    if (!S.newsAt || Date.now() - S.newsAt > 60000) { const r = await call('NEWS_LIST', { limit: 3 }); S.homeNews = r.success ? r.items : []; S.newsAt = Date.now(); }
    if (window.SOC) await window.SOC.loadHome();
    if (S.me.profile && !S.promoAt) { const r = await call('PROMO_MY'); S.promo = r.success ? r : {}; S.promoAt = Date.now(); }
    if (S.me.profile && (!S.trackAt || Date.now() - S.trackAt > 60000)) { const t = await call('NTF_MINE'); S.homeTrack = t.success ? t.items || [] : []; S.trackAt = Date.now(); }
    body = S.me.profile ? homeView() : '<div class="empty">الحساب مش مربوط بملف عضو</div>';
  }
  else if (h.startsWith('#/services')) { title = 'الخدمات'; body = servicesView(); }
  else if (h.startsWith('#/more')) { title = 'المزيد'; body = moreView(); }
  else if (h.startsWith('#/occasions')) { title = 'المناسبات والتهاني'; app.innerHTML = shell(title, '<div class="spin"></div>'); body = await window.SOC.route(); }
  else if (h.startsWith('#/promotions')) {
    title = 'الترقيات'; app.innerHTML = shell(title, '<div class="spin"></div>');
    const r = await call('PROMO_ADMIN'); if (!r.success) return toast(r.message, true); S.promoAdm = r; body = `<div id="prV">${promoAdminView()}</div>`;
  }
  else if (h.startsWith('#/medical')) {
    title = window.MED.titleOf(h); if (!S.medOnce) { app.innerHTML = shell(title, '<div class="spin"></div>'); S.medOnce = 1; }
    body = await window.MED.route(h);
  }
  else if (h.startsWith('#/news')) {
    title = 'أخبار النقابة'; app.innerHTML = shell(title, '<div class="spin"></div>');
    const r = await call('NEWS_LIST', { all: true, limit: 50 }); S.news = r.success ? r.items : []; S.newsManage = r.canManage; body = newsView();
  }
  else if (h.startsWith('#/card')) { title = 'بطاقة العضوية'; body = S.me.profile ? cardView(S.me.profile, false) : '<div class="empty">الحساب مش مربوط بملف عضو</div>'; }
  else if (h.startsWith('#/profile')) { title = 'ملفي'; body = S.me.profile ? updBanner() + myProfileView(S.me.profile) : '<div class="empty">الحساب مش مربوط بملف عضو</div>'; }
  else if (h.startsWith('#/family')) { title = 'أسرتي'; body = familyView(S.me.profile, false); }
  else if (h.startsWith('#/account')) { title = 'حسابي'; S.sec = null; body = accountView(); if (isStaff()) setTimeout(loadSec, 0); }
  else if (h.startsWith('#/admin')) { title = 'الأعضاء';
    if (!S.memAll) { app.innerHTML = shell(title, '<div class="spin"></div>'); const r = await call('REP_MEMBERS', {}); if (!r.success) return toast(r.message, true); S.memAll = (r.report && r.report.items) || []; }
    if (!S.retDue && can('profile.movement')) { const q = await call('PADM_RETIRE_QUEUE'); S.retDue = q.success ? q.items : []; }
    body = adminView(); }
  else if (h.startsWith('#/former')) { title = 'سجل غير العاملين';
    if (!S.former) { app.innerHTML = shell(title, '<div class="spin"></div>'); const r = await call('REP_MEMBERS', { scope: 'former' }); if (!r.success) return toast(r.message, true); S.former = (r.report && r.report.items) || []; }
    body = formerView(); }
  else if (h.startsWith('#/person/')) {
    title = 'ملف عضو'; const id = h.split('/')[2];
    // يُعاد الجلب من الخادم عند كل فتح للملف (لتظهر تعديلات العضو أو غيره)، ويُحتفظ به فقط أثناء إعادة الرسم داخل نفس الشاشة
    const entered = S.personHash !== h; S.personHash = h;
    if (!S.person || S.person.person.id !== id || entered) {
      app.innerHTML = shell(title, '<div class="spin"></div>');
      const r = await call('GET_PERSON', { id }); if (!r.success) return toast(r.message, true);
      const keepTab = S.person && S.person.person.id === id ? S.ptab : 'data';
      S.person = r.profile; S.personUpd = r.updates || []; S.personBen = null; S.ptab = keepTab || 'data';
      if (can('benefits.view')) { const b = await call('BEN_PERSON', { personId: id }); S.personBen = b.success ? b.benefits : null; }
    }
    body = personView();
  }
  else if (h.startsWith('#/requests')) {
    title = 'طلبات التعديل'; app.innerHTML = shell(title, '<div class="spin"></div>');
    const [r, pq] = await Promise.all([call('LIST_CHANGE_REQUESTS', { status: S.crSt || 'معلّق' }), call('PHOTO_PENDING')]); S.requests = r.success ? r.items : []; S.photoReqs = pq.success ? pq.items : []; body = requestsView();
  }
  else if (h.startsWith('#/lists')) { title = 'القوائم'; body = listsView(); }
  else if (h.startsWith('#/history')) {
    title = 'سجلي مع النقابة'; app.innerHTML = shell(title, '<div class="spin"></div>');
    if (!S.hist || Date.now() - (S.histAt || 0) > 60000) { const r = await call('MY_HISTORY'); S.hist = r.success ? r.items : []; S.histAt = Date.now(); } body = historyView();
  }
  else if (h.startsWith('#/profadmin')) {
    title = 'جودة ملفات الأعضاء'; app.innerHTML = shell(title, '<div class="spin"></div>');
    if ((S.paTab || 'comp') === 'comp' && !S.paData) { const r = await call('PADM_COMPLETENESS', S.paWp ? { workplace: S.paWp } : {}); S.paData = r.success ? r : { total: 0, bands: {} }; }
    if (h === '#/profadmin/retire') S.paTab = 'retire';
    if (S.paTab === 'retire' && !S.paRet) { const r = await call('PADM_RETIRE_QUEUE'); S.paRet = r.success ? r.items : []; }
    if (S.paTab === 'core' && !S.paCore) { const r = await call('PADM_MISSING_CORE'); S.paCore = r.success ? r.items : []; }
    if (S.paTab === 'nid' && !S.paNid) { const r = await call('PADM_NID_ISSUES'); S.paNid = r.success ? r.items : []; }
    body = profAdminView();
  }
  else if (h.startsWith('#/trips')) {
    title = 'الرحلات والفعاليات'; app.innerHTML = shell(title, '<div class="spin"></div>');
    const r = await call('ACT_LIST'); S.acts = r.success ? r.items : []; body = tripsView();
  }
  else if (h.startsWith('#/trip/')) {
    title = 'الرحلة'; app.innerHTML = shell(title, '<div class="spin"></div>');
    const r = await call('ACT_GET', { activityId: h.split('/')[2] }); if (!r.success) return toast(r.message, true);
    S.trip = r.activity; body = tripView();
  }
  else if (h.startsWith('#/mytrips')) {
    title = 'حجوزاتي'; app.innerHTML = shell(title, '<div class="spin"></div>');
    const r = await call('ACT_MY_BOOKINGS'); S.myBk = r.success ? r.items : []; body = myTripsView();
  }
  else if (h.startsWith('#/actadmin/')) {
    title = 'إدارة النشاط'; app.innerHTML = shell(title, '<div class="spin"></div>');
    const id = h.split('/')[2];
    const [g, b] = await Promise.all([call('ACT_GET', { activityId: id }), call('ACT_BOOKINGS', { activityId: id })]);
    if (!g.success) return toast(g.message, true); if (!b.success) return toast(b.message, true);
    S.trip = g.activity; S.actBk = b.items; S.actSum = b.summary; body = actAdminView();
  }
  else if (h.startsWith('#/notifications')) {
    title = 'الإشعارات'; app.innerHTML = shell(title, '<div class="spin"></div>');
    await refreshNtf(); body = notificationsView();
    if (+(S.ntf || {}).unread) { await call('NTF_READ'); S.ntf.unread = 0; S.ntfCount = (S.ntf.tasks || []).reduce((a, t) => a + +t.count, 0); }
  }
  else if (h.startsWith('#/reports')) {
    title = 'التقارير الشاملة'; app.innerHTML = shell(title, '<div class="spin"></div>');
    if (S.repYear === undefined) S.repYear = String(new Date().getFullYear());
    const r = await call('REP_OVERVIEW', { year: S.repYear }); if (!r.success) return toast(r.message, true);
    S.rep = r.report; body = reportsView();
  }
  else if (h.startsWith('#/devadmin')) {
    title = 'عروض الأجهزة والعمرة'; app.innerHTML = shell(title, '<div class="spin"></div>');
    const o = await call('DEV_OFFERS'); S.devOffers = o.success ? o.items : [];
    if (S.devOffer) { const r = await call('DEV_ORDERS', { offerId: S.devOffer.id }); S.devOrders = r.success ? r.items : []; }
    body = devAdminView();
  }
  else if (h.startsWith('#/devices') || h.startsWith('#/umrah')) {
    S.devPage = h.startsWith('#/umrah') ? 'umrah' : 'devices';
    title = S.devPage === 'umrah' ? 'العمرة والحج' : 'أجهزة بالتقسيط'; app.innerHTML = shell(title, '<div class="spin"></div>');
    const o = await call('DEV_OFFERS');
    S.devOffers = o.success ? o.items : []; body = devicesView();
  }
  else if (h.startsWith('#/grantsadmin')) {
    title = 'طلبات المنح'; app.innerHTML = shell(title, '<div class="spin"></div>');
    const [t, l] = await Promise.all([call('GRT_TYPES'), call('GRT_LIST', S.grtF || {})]);
    if (!l.success) return toast(l.message, true);
    S.grtTypes = t.success ? t.items : []; S.grtList = l.items; S.grtCounts = l.counts || {}; body = grantsAdminView();
  }
  else if (h.startsWith('#/grants')) {
    title = 'الرعاية الاجتماعية'; app.innerHTML = shell(title, '<div class="spin"></div>');
    const [t, m] = await Promise.all([call('GRT_TYPES'), call('GRT_MY')]);
    S.grtTypes = t.success ? t.items : []; S.grtElig = t.eligibleToday; S.grtIsBoard = !!(t.success && t.isBoardMember); S.grtMy = m.success ? m.items : []; body = grantsView();
  }
  else if (h.startsWith('#/summer')) {
    title = 'المصايف'; app.innerHTML = shell(title, '<div class="spin"></div>');
    const r = await call('SUM_LIST'); S.seasons = r.success ? r.items : []; body = summerListView();
  }
  else if (h.startsWith('#/season/')) {
    title = 'المصيف'; app.innerHTML = shell(title, '<div class="spin"></div>');
    const r = await call('SUM_GET', { seasonId: h.split('/')[2] }); if (!r.success) return toast(r.message, true);
    S.season = r.season; body = seasonView();
  }
  else if (h.startsWith('#/sumadmin/')) {
    title = 'إدارة المصيف'; app.innerHTML = shell(title, '<div class="spin"></div>');
    const id = h.split('/')[2];
    const [g, b] = await Promise.all([call('SUM_GET', { seasonId: id }), call('SUM_APPS', { seasonId: id })]);
    if (!g.success) return toast(g.message, true); if (!b.success) return toast(b.message, true);
    S.season = g.season; S.sumApps = b.items; S.sumSum = b.summary; S.sumSwaps = b.swaps; body = sumAdminView();
  }
  else if (h.startsWith('#/mybenefits')) {
    title = 'النقابة جنبك'; app.innerHTML = shell(title, '<div class="spin"></div>');
    const r = await call('BEN_MY'); if (!r.success) return toast(r.message, true);
    body = benefitsBody(r.benefits, '🎁 كل ما استفدت به من النقابة');
  }
  else if (h.startsWith('#/garoster')) {
    title = 'كشف الجمعية العمومية'; app.innerHTML = shell(title, '<div class="spin"></div>');
    const [r, lu] = await Promise.all([call('REP_MEMBERS', { union_org: 'النقابة العامة', member_state: 'نشط' }), call('GA_LASTUPD_GET')]); if (!r.success) return toast(r.message, true);
    S.gaUpd = lu.success ? lu.date : null;
    S.gaData = (r.report && r.report.items) || []; body = gaRosterView();
  }
  else if (h.startsWith('#/benmatrix')) {
    title = 'كشف الدعم المجمع'; app.innerHTML = shell(title, '<div class="spin"></div>');
    const r = await call('BEN_MATRIX', {}); if (!r.success) return toast(r.message, true);
    S.bmData = r.rows; body = benMatrixView();
  }
  else if (h.startsWith('#/bendist')) {
    title = 'توزيع مزايا الأنشطة السابقة'; app.innerHTML = shell(title, '<div class="spin"></div>');
    const r = await call('BEN_DIST_LIST', {}); if (!r.success) return toast(r.message, true);
    S.bd = r; body = benDistView();
  }
  else if (h.startsWith('#/benefits')) {
    title = 'سجل المزايا'; app.innerHTML = shell(title, '<div class="spin"></div>');
    const r = await call('BEN_REPORT', { year: S.benYear || '' }); if (!r.success) return toast(r.message, true);
    S.benRep = r; body = benefitsReportView();
  }
  else if (['#/finance', '#/payreqs', '#/cheques', '#/cheque/', '#/receipts', '#/trial', '#/statements', '#/budget', '#/bankaccts', '#/bank', '#/chqbooks', '#/settlements', '#/dues', '#/policy', '#/periods', '#/journal', '#/parties', '#/ledger/', '#/entries'].some(x => h.startsWith(x))) {
    title = h.startsWith('#/payreqs') ? 'طلبات الصرف والشيكات' : h.startsWith('#/periods') ? 'إقفال الفترات والسنوات' : 'المالية';
    app.innerHTML = shell(title, '<div class="spin"></div>');
    const P = S.finP || {};
    if (h.startsWith('#/finance')) { const r = await call('FIN_SUMMARY', P); if (!r.success) return toast(r.message, true); S.fin = r; body = finSummaryView(); }
    else if (h.startsWith('#/payreqs')) { const r = await call('FIN_PAY_LIST', S.payF || {}); if (!r.success) return toast(r.message, true); S.payReqs = r; body = payReqsView(); }
    else if (h.startsWith('#/cheques')) { S.chqReorder = false; S.chqOrderIds = null; const r = await call('FIN_CHEQUES', { from: '2000-01-01', ...(S.chqF || {}) }); S.cheques = r.success ? r.items : []; body = chequesView(); }
    else if (h.startsWith('#/cheque/')) { const r = await call('FIN_CHEQUE', { id: h.split('/')[2] }); if (!r.success) return toast(r.message, true); S.cheque = r.cheque; body = chequeView(); }
    else if (h.startsWith('#/receipts')) { const r = await call('FIN_RECEIPTS', { from: '2000-01-01', ...P }); S.receipts = r.success ? r.items : []; body = receiptsView(); }
    else if (h.startsWith('#/journal')) {
      if (!S.accounts) { const r = await call('FIN_ACCOUNTS'); S.accounts = r.success ? r.items : []; }
      if (!S.allDecs) { const r = await call('GOV_LIST_DECISIONS'); S.allDecs = r.success ? r.items : []; }
      body = journalView();
    }
    else if (h.startsWith('#/parties')) {
      const r = await call('POL_PARTIES'); if (!r.success) return toast(r.message, true); S.parties = r.items; S.partiesEdit = r.canEdit; body = partiesView();
    }
    else if (h.startsWith('#/dues')) {
      const r = await call('DUES_STATUS'); if (!r.success) return toast(r.message, true); S.dues = r.status; S.duesRecon = r.recon || []; S.duesEdit = r.canEdit; body = duesView();
    }
    else if (h.startsWith('#/policy')) {
      const r = await call('POL_LIST'); if (!r.success) return toast(r.message, true); S.pol = r.items; S.polEdit = r.canEdit; body = policyView();
    }
    else if (h.startsWith('#/periods')) {
      const r = await call('FIN_PERIODS_LIST'); if (!r.success) return toast(r.message, true); S.periods = r; body = periodsView();
    }
    else if (h.startsWith('#/settlements')) {
      const r = await call('FIN_SETTLEMENTS'); if (!r.success) return toast(r.message, true);
      S.openAdv = r.open; S.stlDrafts = r.drafts; S.stlCarries = r.carries; S.stlItems = r.items; body = settlementsView();
    }
    else if (h.startsWith('#/bank') && !h.startsWith('#/bankaccts')) {
      const f = S.bankF || {}; const r = await call('BANK_RECON', f); if (!r.success) return toast(r.message, true); S.recon = r.recon; body = bankView();
    }
    else if (h.startsWith('#/bankaccts')) {
      const r = await call('BANK_ACCTS'); if (!r.success) return toast(r.message, true); S.baccts = r.items; S.bacctsEdit = r.canEdit; body = bankAcctsView();
    }
    else if (h.startsWith('#/chqbooks')) {
      const r = await call('BANK_BOOKS'); if (!r.success) return toast(r.message, true); S.books = r.items; body = booksView();
    }
    else if (h.startsWith('#/budget')) {
      const r = await call('REP_BUDGET', { year: S.budYear || String(new Date().getFullYear()) }); if (!r.success) return toast(r.message, true);
      S.bud = r.report; S.budEdit = r.canEdit; body = budgetView();
    }
    else if (h.startsWith('#/statements')) {
      const [t, a] = await Promise.all([call('FIN_TRIAL_BALANCE', { from: (P.from || new Date().getFullYear() + '-01-01'), to: P.to || todayEg() }), S.accts ? null : call('FIN_ACCOUNTS')]);
      if (!t.success) return toast(t.message, true); S.trial = t; if (a && a.success) S.accts = a.items; body = statementsView();
    }
    else if (h.startsWith('#/trial')) { const r = await call('FIN_TRIAL_BALANCE', { from: '2000-01-01', ...P }); S.trial = r.success ? r : {}; body = trialView(); }
    else if (h.startsWith('#/ledger/')) { const acc = h.split('/')[2]; S.ldgReorder = false; S.ldgOrderIds = null; if (S.ldgAcc !== acc) { S.ldgAcc = acc; S.ldgSort = null; } const r = await call('FIN_LEDGER', { account: acc, from: '2000-01-01', ...P }); S.ledger = r.success ? r : {}; body = ledgerView(); }
    else { const r = await call('FIN_ENTRIES', { from: '2000-01-01', ...(S.entF || {}) }); S.entries = r.success ? r.items : []; body = entriesView(); }
  }
  else if (h.startsWith('#/guests')) {
    title = 'حسابات وطلبات الفعاليات'; app.innerHTML = shell(title, '<div class="spin"></div>');
    const r = await call('GST_ADM_LIST'); if (!r.success) return toast(r.message, true); S.gstAdm = r; body = guestsAdminView();
  }
  else if (h.startsWith('#/elections')) {
    title = 'الانتخابات والدورات'; app.innerHTML = shell(title, '<div class="spin"></div>');
    const r = await call('ELEC_TERMS'); if (!r.success) return toast(r.message, true);
    S.elec = r.items; body = electionsView();
  }
  else if (h.startsWith('#/board') || h.startsWith('#/meetings') || h.startsWith('#/meeting/') || h.startsWith('#/decisions')) {
    title = h.startsWith('#/meetings') ? 'الاجتماعات' : h.startsWith('#/meeting/') ? 'محضر الاجتماع' : h.startsWith('#/decisions') ? 'القرارات' : 'المجلس';
    if (!S.gov) { app.innerHTML = shell(title, '<div class="spin"></div>'); await loadGov(); }
    if (h.startsWith('#/board')) body = boardView();
    else if (h.startsWith('#/meetings')) {
      if (!S.meetings) { const r = await call('GOV_LIST_MEETINGS'); S.meetings = r.success ? r.items : []; if (r.success) S.govRate = r.allowanceRate; }
      body = meetingsView();
    } else if (h.startsWith('#/meeting/')) {
      const id = h.split('/')[2];
      if (!S.meeting || S.meeting.id !== id) {
        S.quickAttOpen = false;
        app.innerHTML = shell(title, '<div class="spin"></div>');
        const r = await call('GOV_GET_MEETING', { id }); if (!r.success) return toast(r.message, true); S.meeting = r.meeting;
      }
      body = meetingView();
    } else {
      if (!S.decisions) { const r = await call('GOV_LIST_DECISIONS', S.decF || {}); S.decisions = r.success ? r.items : []; S.decSummary = r.success ? r.summary : {}; }
      body = decisionsView();
    }
  }
  else { location.hash = isStaff() ? '#/dash' : '#/home'; return; }
  closeDP();
  app.innerHTML = shell(title, body);
  bindPage();
  if (h.startsWith('#/medical')) window.MED.bind(app);
  if ((h.startsWith('#/home') || h.startsWith('#/occasions')) && window.SOC) { window.SOC.bind(app); if (h.startsWith('#/home') && window.SOC.popup) window.SOC.popup(); }
  enhanceUI(app);
}

function openBacct(a) {
  openModal(bacctForm(a), () => {
    $('#modal [data-close]').onclick = closeModal;
    const del = $('#modal [data-bacctdel]'); if (del) del.onclick = async () => {
      if (!await uiConfirm({ title: 'حذف الحساب البنكي', msg: `حذف ${a.bank_name} — ${a.account_no} من السجل؟ (لا يؤثر على القيود)`, tone: 'bad', okText: 'حذف' })) return;
      const r = await call('BANK_ACCT_DELETE', { id: a.id }); if (!r.success) return toast(r.message, true); S.baccts = r.items; closeModal(); toast('حُذف ✓'); render(); };
    $('#baf').onsubmit = async e => { e.preventDefault();
      const r = await busy(e.target.querySelector('[type=submit]'), () => call('BANK_ACCT_SAVE', { ...(a && a.id ? { id: a.id } : {}), ...formData(e.target) }));
      if (!r.success) { $('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
      S.baccts = r.items; closeModal(); toast('اتحفظ ✓'); render(); };
  });
}
// ───────── الأحداث ─────────
function bindPage(gridOnly) {
  bindPromoFilters();
  const prF = $('#prF'); if (prF) prF.onsubmit = S.promoSubmit = async e => { e.preventDefault(); const f = formData(e.target); if (S.promoAdm.round) f.id = S.promoAdm.round.id;
    const r = await call('PROMO_ROUND_SAVE', f); if (!r.success) return toast(r.message, true); toast('تم الحفظ'); render(); };
  const app = $('#app');
  const on = (act, fn) => app.querySelectorAll(`[data-act=${act}]`).forEach(b => b.onclick = () => fn(b));
  on('promoCardSave', () => promoCardPNG());
  if (location.hash.startsWith('#/joinlinks')) { bindJoinAdmin(); S.joinAdm = null; }
  bindUpdBanner();
  if (!gridOnly) bindGrids();
  if (!gridOnly) { bindBM(); bindGA(); }
  app.querySelectorAll('[data-fgrp]').forEach(b => b.onclick = () => {
    if (b.dataset.fgrp === 'all') S.finAll = !S.finAll;
    else { S.finAll = false; S.finGrp = b.dataset.fgrp; }
    render();
  });
  const byr = $('#byr'); if (byr) byr.onsubmit = e => { e.preventDefault(); S.budYear = formData(byr).year; render(); };
  app.querySelectorAll('[data-act=budPrint]').forEach(b => b.onclick = () => printDoc(budgetReportHTML()));
  app.querySelectorAll('[data-act=budSave]').forEach(b => b.onclick = async () => {
    const items = [...app.querySelectorAll('[data-bacc]')].map(i => ({ account: i.dataset.bacc, amount: i.value === '' ? 0 : +i.value }))
      .filter(x => { const o = (S.bud.items || []).find(y => y.code === x.account); return o && +o.budget !== x.amount; });
    if (!items.length) return toast('مفيش تغييرات');
    const r = await busy(b, () => call('REP_BUDGET_SAVE', { year: S.bud.year, items }));
    if (!r.success) { $('#buderr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
    S.bud = r.report; toast(`اتحفظ ${r.saved} بند ✓`); render(); });
  app.querySelectorAll('[data-act=stPrint]').forEach(b => b.onclick = () => printDoc(financialStatementsReportHTML()));
  app.querySelectorAll('[data-act=tbPrint]').forEach(b => b.onclick = () => printDoc(trialBalanceReportHTML()));
  on('ledgerPrint', async () => {
    // اختيار الفترة ورقم الحساب البنكي أعلى كشف الحساب المطبوع
    if (!S.baccts) { const r = await call('BANK_ACCTS'); if (r.success) S.baccts = r.items; }
    const list = S.baccts || [], cur = S.bankNo || {};
    const { years, yr } = ledgerPrepared();
    const curYr = yr || years[0] || String(new Date().getFullYear());
    const pCur = S.ldgPrintP || { mode: yr ? 'year' : 'all', year: curYr, quarter: 1, from: curYr + '-01-01', to: todayEg() };
    openModal(`<h3>🖨️ إعدادات طباعة كشف الحساب (A4 عمودي)</h3>
      <label class="f"><span>نطاق الفترة المطلوبة</span>
        <select class="input" id="bnMode">
          <option value="all" ${pCur.mode === 'all' ? 'selected' : ''}>📅 كامل الفترة (كل الحركات)</option>
          <option value="year" ${pCur.mode === 'year' ? 'selected' : ''}>📆 سنة محددة</option>
          <option value="quarter" ${pCur.mode === 'quarter' ? 'selected' : ''}>📊 فترة ربع سنوية (ربع أول / ثان / ثالث / رابع)</option>
          <option value="range" ${pCur.mode === 'range' ? 'selected' : ''}>🗓️ من تاريخ إلى تاريخ</option>
        </select>
      </label>
      <div class="row" id="bnYrRow" style="gap:6px">
        <label class="f" style="flex:1"><span>السنة</span>
          <select class="input" id="bnYr">${(years.length ? years : [curYr]).map(y => `<option value="${y}" ${String(pCur.year || curYr) === String(y) ? 'selected' : ''}>سنة ${y}</option>`).join('')}</select>
        </label>
        <label class="f" id="bnQBox" style="flex:1.4"><span>الربع السنوي</span>
          <select class="input" id="bnQ">
            <option value="1" ${+pCur.quarter === 1 ? 'selected' : ''}>الربع الأول (يناير – مارس)</option>
            <option value="2" ${+pCur.quarter === 2 ? 'selected' : ''}>الربع الثاني (أبريل – يونيو)</option>
            <option value="3" ${+pCur.quarter === 3 ? 'selected' : ''}>الربع الثالث (يوليو – سبتمبر)</option>
            <option value="4" ${+pCur.quarter === 4 ? 'selected' : ''}>الربع الرابع (أكتوبر – ديسمبر)</option>
          </select>
        </label>
      </div>
      <div class="row" id="bnRngRow" style="gap:6px">
        <label class="f" style="flex:1"><span>من تاريخ</span><input class="input" type="date" id="bnFrom" value="${esc(pCur.from || curYr + '-01-01')}"></label>
        <label class="f" style="flex:1"><span>إلى تاريخ</span><input class="input" type="date" id="bnTo" value="${esc(pCur.to || todayEg())}"></label>
      </div>
      <hr style="border:0;border-top:1px dashed var(--line);margin:10px 0">
      <label class="f"><span>رقم الحساب البنكي أعلى الكشف</span><select class="input" id="bnSel"><option value="">— بدون رقم بنكي —</option>
        ${list.map((a, i) => `<option value="${i}" ${cur.no === a.account_no ? 'selected' : ''}>${esc(a.bank_name)}${a.branch ? ' — ' + esc(a.branch) : ''} · ${esc(a.account_no)}</option>`).join('')}<option value="m" ${cur.no && !list.some(a => a.account_no === cur.no) ? 'selected' : ''}>✍️ إدخال يدوي</option></select></label>
      <div class="row" id="bnMan" style="gap:6px"><input class="input" id="bnBank" placeholder="اسم البنك / الفرع" value="${esc(cur.bank || '')}" style="flex:1"><input class="input" id="bnNo" dir="ltr" placeholder="رقم الحساب" value="${esc(cur.no || '')}" style="flex:1"></div>
      <div class="acts"><button class="btn gold" id="bnGo">🖨️ معاينة الطباعة</button><button class="btn sec" data-close>إلغاء</button></div>`, m => {
      const sel = m.querySelector('#bnSel'), man = m.querySelector('#bnMan');
      const modeEl = m.querySelector('#bnMode'), yrRow = m.querySelector('#bnYrRow'), qBox = m.querySelector('#bnQBox'), rngRow = m.querySelector('#bnRngRow');
      const sync = () => {
        man.style.display = sel.value === 'm' ? '' : 'none';
        const md = modeEl.value;
        yrRow.style.display = (md === 'year' || md === 'quarter') ? '' : 'none';
        qBox.style.display = md === 'quarter' ? '' : 'none';
        rngRow.style.display = md === 'range' ? '' : 'none';
      };
      sel.onchange = sync; modeEl.onchange = sync; sync();
      m.querySelector('[data-close]').onclick = closeModal;
      m.querySelector('#bnGo').onclick = () => {
        const md = modeEl.value;
        const fromV = m.querySelector('#bnFrom').value, toV = m.querySelector('#bnTo').value;
        if (md === 'range' && fromV && toV && fromV > toV) return toast('تاريخ البداية أكبر من تاريخ النهاية', true);
        const v = sel.value, a = list[+v];
        S.bankNo = v === '' ? null : v === 'm' ? (m.querySelector('#bnNo').value.trim() ? { no: m.querySelector('#bnNo').value.trim(), bank: m.querySelector('#bnBank').value.trim() } : null)
          : { no: a.account_no, bank: a.bank_name + (a.branch ? ' — ' + a.branch : '') };
        S.ldgPrintP = { mode: md, year: m.querySelector('#bnYr').value, quarter: +m.querySelector('#bnQ').value || 1, from: fromV, to: toV };
        closeModal(); printDoc(ledgerStatementHTML(S.ldgPrintP));
      };
    });
  });
  on('ledgerExcel', () => {
    const { l, rows } = ledgerPrepared();
    const acc = (l.account && l.account.code) || 'ledger';
    xlsxDownload('statement-' + acc, 'كشف حساب ' + acc, ['تاريخ الإصدار', 'رقم الشيك', 'تاريخ الصرف', 'الاسم', 'البيان', 'وارد (+)', 'منصرف (-)', 'الرصيد'],
      rows.map(x => [x.issue, x.docNo, x.cleared || '', x.who, x.desc, +x.debit || 0, +x.credit || 0, +(+x._bal || 0).toFixed(2)]), 'كشف حساب ' + acc);
  });
  const paintLdg = () => { app.innerHTML = shell('المالية', ledgerView()); bindPage(); enhanceUI(app); };
  on('ldgReorderOn', () => {
    if (S.ldgYear || String(S.ldgQ || '').trim()) return toast('الرجاء اختيار «كل السنوات» وإلغاء البحث أولاً قبل الترتيب اليدوي', true);
    const { rows } = ledgerPrepared();
    if (!rows.length) return;
    S.ldgSort = null;
    S.ldgOrderIds = rows.map(x => String(x.line_id));
    S.ldgReorder = true;
    paintLdg();
  });
  on('ldgReorderCancel', () => { S.ldgReorder = false; S.ldgOrderIds = null; paintLdg(); });
  on('ldgReorderSave', async b => {
    const acc = S.ledger && S.ledger.account && S.ledger.account.code;
    if (!acc || !S.ldgOrderIds || !S.ldgOrderIds.length) return;
    const r = await busy(b, () => call('FIN_LEDGER_REORDER', { account: acc, line_ids: S.ldgOrderIds }));
    if (!r.success) return toast(r.message || 'تعذر حفظ الترتيب', true);
    const pos = new Map(S.ldgOrderIds.map((id, i) => [String(id), i + 1]));
    ((S.ledger && S.ledger.items) || []).forEach(x => { if (pos.has(String(x.line_id))) x.sort_order = pos.get(String(x.line_id)); });
    S.ldgReorder = false; S.ldgOrderIds = null; S.ldgSort = null;
    toast('تم تأكيد وحفظ الترتيب اليدوي ✓');
    paintLdg();
  });
  on('ldgReorderReset', async b => {
    const acc = S.ledger && S.ledger.account && S.ledger.account.code;
    if (!acc) return;
    const ok = await uiConfirm({
      title: 'إعادة الترتيب التلقائي',
      msg: 'سيتم إلغاء الترتيب اليدوي المحفوظ لهذا الحساب والعودة للترتيب التلقائي (تاريخ الصرف ثم تاريخ الشيك ثم رقم الشيك). هل تود المتابعة؟',
      okText: 'إعادة الترتيب التلقائي'
    });
    if (!ok) return;
    const r = await busy(b, () => call('FIN_LEDGER_REORDER', { account: acc, reset: true }));
    if (!r.success) return toast(r.message || 'تعذر إعادة الترتيب', true);
    ((S.ledger && S.ledger.items) || []).forEach(x => { x.sort_order = null; });
    S.ldgReorder = false; S.ldgOrderIds = null; S.ldgSort = null;
    toast('تمت العودة للترتيب التلقائي ✓');
    paintLdg();
  });
  app.querySelectorAll('[data-ldgmv]').forEach(b => b.onclick = ev => {
    ev.stopPropagation();
    if (!S.ldgReorder || !Array.isArray(S.ldgOrderIds)) return;
    const [dir, id] = b.dataset.ldgmv.split(':');
    const i1 = S.ldgOrderIds.indexOf(String(id));
    const i2 = dir === 'up' ? i1 - 1 : i1 + 1;
    if (i1 < 0 || i2 < 0 || i2 >= S.ldgOrderIds.length) return;
    [S.ldgOrderIds[i1], S.ldgOrderIds[i2]] = [S.ldgOrderIds[i2], S.ldgOrderIds[i1]];
    const { openBal, yr, rows } = ledgerPrepared();
    const tb = $('#ldgBody');
    if (tb) { tb.innerHTML = ledgerBodyHTML(openBal, yr, rows); bindPage(true); }
  });
  app.querySelectorAll('[data-ldgs]').forEach(h => h.onclick = () => { if (S.ldgReorder) return;
    const k = h.dataset.ldgs, c = S.ldgSort || { key: 'cleared', dir: 1 };
    S.ldgSort = (S.ldgSort && c.key === k) ? { key: k, dir: -c.dir } : { key: k, dir: 1 }; paintLdg(); });
  const lyr = $('#ldgYear'); if (lyr) lyr.onchange = () => { S.ldgYear = lyr.value; paintLdg(); };
  const lq = $('#ldgQ'); if (lq) { let lt; lq.oninput = () => { clearTimeout(lt); lt = setTimeout(() => { S.ldgQ = lq.value; const pos = lq.selectionStart; paintLdg(); const nq = $('#ldgQ'); if (nq) { nq.focus(); try { nq.setSelectionRange(pos, pos); } catch (_) { } } }, 180); }; }
  const lsr = $('#ldgShowRev'); if (lsr) lsr.onchange = () => { S.ldgShowRev = lsr.checked; paintLdg(); };
  app.querySelectorAll('[data-act=bankRepPrint]').forEach(b => b.onclick = () => printDoc(bankReconReportHTML()));
  app.querySelectorAll('[data-act=userNew]').forEach(b => b.onclick = () => openModal(userForm(null), () => bindUserForm(null)));
  app.querySelectorAll('[data-act=tempNew]').forEach(b => b.onclick = () => openModal(tempForm(), bindTempForm));
  app.querySelectorAll('[data-tempend]').forEach(b => b.onclick = async () => { const [username, role] = b.dataset.tempend.split('|');
    if (!confirm('إنهاء هذا التكليف الآن؟')) return; const r = await call('SYS_ROLE_TEMP_END', { username, role }); if (!r.success) return toast(r.message, true); toast('انتهى التكليف ✓'); render(); });
  app.querySelectorAll('[data-act=roleNew]').forEach(b => b.onclick = () => openModal(roleForm(null), bindRoleForm));
  app.querySelectorAll('[data-role]').forEach(b => b.onclick = () => { const r = S.sys.roles.find(x => x.code === b.dataset.role); openModal(roleForm(r), bindRoleForm); });
  app.querySelectorAll('[data-pmv]').forEach(b => b.onclick = () => { S.pmView = b.dataset.pmv; S.pmOpen = true; render(); });
  { const pb = app.querySelector('#pmBox'); if (pb) pb.ontoggle = () => { S.pmOpen = pb.open; }; }
  app.querySelectorAll('[data-roledel]').forEach(b => b.onclick = async () => { if (!confirm('حذف هذا الدور المخصّص؟')) return;
    const r = await call('SYS_ROLE_DELETE', { code: b.dataset.roledel }); if (!r.success) return toast(r.message, true); toast('حُذف ✓'); render(); });
  app.querySelectorAll('[data-user]').forEach(tr => tr.onclick = () => { const u = S.sys.users.find(x => x.username === tr.dataset.user); openUserDetail(u); });
  app.querySelectorAll('[data-act=reviewDone]').forEach(b => b.onclick = async () => { const note = prompt('ملاحظة المراجعة (اختياري):', '') ; if (note === null) return;
    const r = await call('SYS_REVIEW_DONE', { note }); if (!r.success) return toast(r.message, true); toast('سُجّلت المراجعة ✓'); render(); });
  app.querySelectorAll('[data-act=bdNew]').forEach(b => b.onclick = () => openModal(bdForm(null), () => bindBdForm(null)));
  app.querySelectorAll('[data-bd]').forEach(tr => tr.onclick = () => openBdEvent(S.bd.events.find(e => String(e.id) === tr.dataset.bd)));
  app.querySelectorAll('[data-act=reviewPrint]').forEach(b => b.onclick = () => printDoc(accessReportHTML(), { landscape: true }));
  app.querySelectorAll('[data-act=alertsSeen]').forEach(b => b.onclick = async () => { const r = await call('SYS_ALERTS_SEEN'); if (!r.success) return toast(r.message, true); render(); });
  const auf = $('#auf'); if (auf) auf.onsubmit = e => { e.preventDefault(); S.audF = Object.fromEntries(Object.entries(formData(auf)).filter(([, v]) => v)); render(); };
  app.querySelectorAll('[data-aud]').forEach(tr => tr.onclick = async () => { const r = await call('SYS_AUDIT_GET', { id: +tr.dataset.aud });
    if (!r.success || !r.item) return toast(r.message || 'غير موجود', true); openModal(auditModal(r.item), m => m.querySelector('[data-close]').onclick = closeModal); });
  app.querySelectorAll('[data-cal]').forEach(b => b.onclick = () => { const k = +b.dataset.cal, n = new Date(), m = S.calM || new Date(n.getFullYear(), n.getMonth(), 1);
    S.calM = k ? new Date(m.getFullYear(), m.getMonth() + k, 1) : new Date(n.getFullYear(), n.getMonth(), 1); render(); });
  const mlf = $('#mlf'); if (mlf) mlf.onsubmit = e => { e.preventDefault(); S.mlF = Object.fromEntries(Object.entries(formData(mlf)).filter(([, v]) => v)); render(); };
  app.querySelectorAll('[data-mlp]').forEach(b => b.onclick = () => { S.mlF = ({ '': {}, pens: { member_state: 'معاش', missing: 'retirement_date' }, phone: { missing: 'phone' },
    nid: { missing: 'national_id' }, gen: { union_org: 'النقابة العامة', member_state: 'نشط' } })[b.dataset.mlp]; render(); });
  hydratePhotos();
  if ($('#mqr')) drawCardQR(location.hash.startsWith('#/person/') ? S.person.person.id : null);
  app.querySelectorAll('[data-act=cardReissue]').forEach(b => b.onclick = async () => {
    const ok = await uiConfirm({ title: 'إعادة إصدار بطاقة العضوية', msg: 'سيتم إلغاء البطاقة السابقة ورمز QR الخاص بها فوراً وإصدار بطاقة جديدة. هل تود المتابعة؟', tone: 'warn', okText: 'إصدار بطاقة جديدة' });
    if (ok) drawCardQR(S.person.person.id, true).then(() => toast('اتصدرت بطاقة جديدة ✓'));
  });
  const bankf = $('#bankf'); if (bankf) bankf.onsubmit = e => { e.preventDefault(); S.bankF = Object.fromEntries(Object.entries(formData(bankf)).filter(([, v]) => v !== '')); render(); };
  app.querySelectorAll('[data-all]').forEach(c => c.onchange = () => app.querySelectorAll(`[data-clr=${c.dataset.all}]`).forEach(x => x.checked = c.checked));
  app.querySelectorAll('[data-chqgo]').forEach(b => b.onclick = () => { location.hash = '#/cheque/' + b.dataset.chqgo; });
  app.querySelectorAll('[data-act=clrSel]').forEach(b => b.onclick = async () => { const kind = b.dataset.kind, ids = [...app.querySelectorAll(`[data-clr=${kind}]:checked`)].map(x => x.value);
    if (!ids.length) return toast('حدّد من الجدول الأول', true);
    const r = await busy(b, () => call('BANK_CLEAR', { kind, ids, date: ($('#clrDate') || {}).value || (S.bankF || {}).date || todayEg() }));
    if (!r.success) return toast(r.message, true); toast(`اتأكد ${r.updated} ✓`); render(); });
  app.querySelectorAll('[data-act=stmtMatch]').forEach(b => b.onclick = matchStatement);
  app.querySelectorAll('[data-act=clrUpto]').forEach(b => b.onclick = async () => { const d = $('#uptoDate').value; if (!d) return toast('حدد التاريخ', true);
    const ok = await uiConfirm({ title: 'تأكيد جماعي للصرف البنكي', msg: `سيتم تأكيد صرف جميع الشيكات والإيداعات الصادرة حتى تاريخ ${d}. هل أنت متأكد؟`, tone: 'warn', okText: 'تأكيد الصرف الجماعي' });
    if (!ok) return;
    const r = await busy(b, () => call('BANK_CLEAR_UPTO', { upto: d })); if (!r.success) return toast(r.message, true); toast(`اتأكد ${r.updated} شيك ✓`); render(); });
  app.querySelectorAll('[data-act=reconSave],[data-act=reconApprove]').forEach(b => b.onclick = async () => { const f = S.bankF || {};
    const r = await busy(b, () => call('BANK_RECON_SAVE', { date: f.date || S.recon.date, stmtBalance: f.stmtBalance, approve: b.dataset.act === 'reconApprove' }));
    if (!r.success) return toast(r.message, true); toast(b.dataset.act === 'reconApprove' ? 'اتعتمدت المطابقة ✓' : 'اتحفظت ✓'); render(); });
  const cbf = $('#cbf'); if (cbf) cbf.onsubmit = async e => { e.preventDefault(); const r = await busy(cbf.querySelector('button'), () => call('BANK_BOOK_SAVE', formData(cbf)));
    if (!r.success) { $('#cberr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; } toast('اتسجّل الدفتر ✓'); render(); };
  app.querySelectorAll('[data-spoil]').forEach(b => b.onclick = async () => { const id = b.dataset.spoil;
    const r = await busy(b, () => call('BANK_SPOIL', { bookId: id, chequeNo: app.querySelector(`[data-spno="${id}"]`).value.trim(), reason: app.querySelector(`[data-spr="${id}"]`).value.trim(), kind: (app.querySelector(`[data-spk="${id}"]`) || {}).value }));
    if (!r.success) return toast(r.message, true); toast('اتسجّلت ✓'); render(); });
  app.querySelectorAll('[data-bookclose]').forEach(b => b.onclick = async () => { const bk = S.books.find(x => x.id === b.dataset.bookclose);
    const ok = await uiConfirm({ title: 'إقفال دفتر الشيكات', msg: `هل تريد إقفال الدفتر (${bk.first_no} ← ${bk.last_no}) واعتباره منتهياً؟`, tone: 'warn', okText: 'إقفال الدفتر' });
    if (!ok) return;
    const r = await call('BANK_BOOK_SAVE', { id: bk.id, bookNo: bk.book_no, firstNo: bk.first_no, lastNo: bk.last_no, status: 'منتهي', notes: bk.notes }); if (!r.success) return toast(r.message, true); render(); });
  app.querySelectorAll('[data-bookopen]').forEach(b => b.onclick = () => { S.bookOpen = S.bookOpen === b.dataset.bookopen ? null : b.dataset.bookopen; render(); });
  app.querySelectorAll('[data-bookact]').forEach(b => b.onclick = async () => { const bk = S.books.find(x => x.id === b.dataset.bookact);
    const r = await busy(b, () => call('BANK_BOOK_SAVE', { id: bk.id, bookNo: bk.book_no, firstNo: bk.first_no, lastNo: bk.last_no, status: 'نشط', notes: bk.notes })); if (!r.success) return toast(r.message, true); toast('الدفتر نشط ✓'); render(); });
  on('bacctNew', () => openBacct(null));
  app.querySelectorAll('[data-bacct]').forEach(b => b.onclick = () => openBacct((S.baccts || []).find(x => x.id === b.dataset.bacct)));
  on('bacctPrint', () => printDoc(bankAcctsReportHTML(), { landscape: true }));
  app.querySelectorAll('[data-bookdel]').forEach(b => b.onclick = async () => { const bk = S.books.find(x => x.id === b.dataset.bookdel); if (!bk) return;
    const ok = await uiConfirm({ title: 'حذف دفتر الشيكات', msg: `سيُحذف الدفتر ${bk.book_no || ''} (${bk.first_no} ← ${bk.last_no}) نهائياً مع أي أوراق تالفة مسجّلة عليه. الحذف مسموح فقط إن لم يصدر منه أي شيك.`, tone: 'bad', okText: 'حذف الدفتر' });
    if (!ok) return;
    const r = await busy(b, () => call('BANK_BOOK_DELETE', { id: bk.id })); if (!r.success) return toast(r.message, true); toast('حُذف الدفتر ✓'); render(); });
  app.querySelectorAll('[data-bookrep]').forEach(b => b.onclick = async () => {
    const bk = (S.books || []).find(x => x.id === b.dataset.bookrep); if (!bk) return;
    const r = await busy(b, () => call('FIN_CHEQUES', { from: '2000-01-01', to: '2100-12-31' }));
    if (!r.success) return toast(r.message, true);
    printDoc(chqBookReportHTML(bk, r.items || []), { landscape: true });
  });
  on('allBooksRep', async b => {
    const r = await busy(b, () => call('FIN_CHEQUES', { from: '2000-01-01', to: '2100-12-31' }));
    if (!r.success) return toast(r.message, true);
    printDoc(allChqBooksReportHTML(S.books || [], r.items || []), { landscape: true });
  });
  app.querySelectorAll('[data-bookedit]').forEach(b => b.onclick = () => {
    const bk = S.books.find(x => x.id === b.dataset.bookedit); if (!bk) return;
    openModal(`<h3>✏️ تعديل بيانات دفتر الشيكات</h3><form id="bkef">
      <div class="grid2">
        <label class="f"><span>رقم / اسم الدفتر</span><input class="input" name="bookNo" value="${esc(bk.book_no || '')}"></label>
        <label class="f"><span>الحالة</span><select class="input" name="status">${options(['جديد', 'نشط', 'منتهي'], bk.status || 'نشط', false)}</select></label>
      </div>
      <div class="grid2">
        <label class="f"><span>أول رقم شيك</span><input class="input" name="firstNo" dir="ltr" inputmode="numeric" required value="${esc(bk.first_no)}"></label>
        <label class="f"><span>آخر رقم شيك</span><input class="input" name="lastNo" dir="ltr" inputmode="numeric" required value="${esc(bk.last_no)}"></label>
      </div>
      <div class="grid2">
        <label class="f"><span>تاريخ الاستلام</span><input class="input" type="date" name="receivedDate" value="${esc(bk.received_date || '')}"></label>
        <label class="f"><span>ملاحظات</span><input class="input" name="notes" value="${esc(bk.notes || '')}"></label>
      </div>
      <div id="ferr"></div><div class="acts"><button class="btn gold" type="submit">💾 حفظ التعديل</button><button class="btn sec" type="button" data-close>إلغاء</button></div>
    </form>`, () => {
      $('#modal [data-close]').onclick = closeModal;
      $('#bkef').onsubmit = async e => { e.preventDefault();
        const r = await busy(e.target.querySelector('[type=submit]'), () => call('BANK_BOOK_SAVE', { id: bk.id, ...formData(e.target) }));
        if (!r.success) { $('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
        closeModal(); toast('تم تعديل الدفتر ✓'); render();
      };
    });
  });
  app.querySelectorAll('[data-act=chqClear]').forEach(b => b.onclick = async () => { const c = S.cheque;
    let d = '';
    if (c.cleared_date) {
      const ok = await uiConfirm({ title: 'إلغاء تأكيد الصرف البنكي', msg: 'سيتم إعادة الشيك إلى حالة «لم يُصرف من البنك بعد» في مذكرة التسوية. هل تود المتابعة؟', tone: 'warn', okText: 'إلغاء التأكيد' });
      if (!ok) return;
    } else {
      d = await uiPrompt({ title: 'تأكيد صرف الشيك من البنك', msg: `حدد تاريخ ظهور الشيك رقم (${c.cheque_no || 'بدون رقم'}) في كشف حساب البنك:`, label: 'تاريخ الصرف البنكي', kind: 'date', value: todayEg(), okText: 'تأكيد الصرف' });
      if (d === null) return;
    }
    const r = await call('BANK_CLEAR', { kind: 'cheque', ids: [c.id], date: d }); if (!r.success || !r.updated) return toast(r.message || 'التاريخ قبل تاريخ الإصدار', true);
    toast('اتحدّث ✓'); render(); });
  app.querySelectorAll('[data-act=chqAdminDel]').forEach(b => b.onclick = async () => {
    const c = S.cheque; if (!c) return;
    const reason = await uiPrompt({
      title: `حذف الشيك (${c.cheque_no || 'بدون رقم'}) نهائياً`,
      msg: `⚠️ الحذف النهائي للحالات الاستثنائية فقط (شيك مُسجَّل مرتين أو لم يصدر أصلاً). لو الشيك صدر فعلاً ثم أُلغي استخدم «إلغاء الشيك» بقيد عكسي بدلاً من الحذف.\n\nسيُحذف الشيك بقيمة ${money(c.amount)} ج وقيده وسطوره، وتُحفظ نسخة كاملة منه في سجل التدقيق مع السبب. غير مسموح في الفترات المقفولة.`,
      label: 'سبب الحذف (إجباري — 10 أحرف على الأقل)', tone: 'bad', okText: 'حذف نهائي'
    });
    if (!reason) return;
    if (reason.trim().length < 10) return toast('اكتب السبب بوضوح (10 أحرف على الأقل).', true);
    const r = await busy(b, () => call('BANK_CHQ_ADMIN_DELETE', { id: c.id, reason: reason.trim() }));
    if (!r.success) return toast(r.message || 'تعذر الحذف', true);
    toast('تم حذف الشيك وقيده نهائياً ✓'); location.hash = '#/cheques'; render();
  });
  app.querySelectorAll('[data-act=chqVoid]').forEach(b => b.onclick = async () => {
    const reason = await uiPrompt({
      title: 'إلغاء الشيك البنكي وأثره المالي والإداري',
      msg: 'سيتم تنفيذ الآتي تلقائياً: (1) إنشاء قيد محاسبي عكسي يعيد المبلغ لرصيد البنك ويعكس المصروف/العهدة، (2) إلغاء أي ميزة مسجلة للعضو عن هذا الشيك، (3) إعادة طلب المنحة أو طلب الصرف المرتبط به لحالة «معتمد» لإصدار شيك بديل، (4) تسجيل الشيك كملغى في دفتر الشيكات.',
      label: 'سبب الإلغاء (إجباري للتدقيق)', placeholder: 'مثال: خطأ في بيانات المستفيد / تلف الورقة…', tone: 'bad', okText: 'تأكيد إلغاء الشيك'
    });
    if (!reason) return;
    const r = await busy(b, () => call('BANK_VOID', { id: S.cheque.id, reason })); if (!r.success) return toast(r.message, true); toast('تم إلغاء الشيك وتنفيذ القيد العكسي والآثار الإدارية ✓'); render(); });
  app.querySelectorAll('[data-rcptv]').forEach(b => b.onclick = ev => { ev.stopPropagation(); const r = (S.receipts || []).find(x => x.id === b.dataset.rcptv); if (r) printDoc(receiptVoucherHTML(r)); });
  const openReceiptEditModal = async r => {
    if (!r) return;
    if (!(S.accounts || []).length) { const ar = await call('FIN_ACCOUNTS'); if (ar.success) S.accounts = ar.items || ar.accounts || []; }
    const accs = (S.accounts || []).filter(a => a.postable);
    const kinds = ['تحويل النقابة العامة', 'اشتراكات', 'رد عهدة', 'إيرادات أخرى', 'رسوم بنكية'];
    openModal(`<h3>✏️ تعديل ${r.kind === 'رسوم بنكية' ? 'إشعار الخصم' : 'سند القبض'} (${esc(r.receipt_no)}) <span class="pill ok">صلاحية المدير</span></h3>
      <form id="rcptEdF">
        <div class="grid2">
          <label class="f"><span>التاريخ</span><input class="input" type="date" name="receipt_date" required value="${esc(r.receipt_date || '')}"></label>
          <label class="f"><span>المبلغ (ج.م)</span><input class="input" name="amount" inputmode="decimal" dir="ltr" required value="${esc(r.amount || '')}"></label>
        </div>
        <div class="grid2">
          <label class="f"><span>النوع</span><select class="input" name="kind">${options(kinds, r.kind, false)}</select></label>
          <label class="f"><span>الجهة / الطرف</span><input class="input" name="party" value="${esc(r.party || '')}" placeholder="اسم العضو أو الجهة"></label>
        </div>
        <div class="grid2">
          <label class="f"><span>حساب البنك / الخزينة</span><select class="input" name="cash_account">
            ${accs.filter(a => ['1101', '1102'].includes(a.code) || a.code === r.cash_account).map(a => `<option value="${esc(a.code)}" ${a.code === (r.cash_account || '1102') ? 'selected' : ''}>${esc(a.code)} — ${esc(a.name)}</option>`).join('')}
          </select></label>
          <label class="f"><span>الحساب المقابل</span><select class="input" name="account">
            ${accs.map(a => `<option value="${esc(a.code)}" ${a.code === r.account ? 'selected' : ''}>${esc(a.code)} — ${esc(a.name)}</option>`).join('')}
          </select></label>
        </div>
        <label class="f"><span>البيان / الملاحظات</span><input class="input" name="notes" value="${esc(r.notes || '')}" placeholder="البيان التفصيلي"></label>
        <div class="acts"><button class="btn gold" type="submit">💾 حفظ التعديل وتحديث القيد</button><button class="btn sec" type="button" data-close>إلغاء</button></div>
      </form>`);
    $('#rcptEdF').onsubmit = async ev => {
      ev.preventDefault();
      const d = Object.fromEntries(new FormData(ev.target));
      const res = await call('BANK_RCPT_ADMIN_EDIT', { id: r.id, ...d });
      if (!res.success) return toast(res.message || 'تعذر الحفظ — تأكد من تطبيق الترحيل 93 في Supabase', true);
      closeModal(); toast('تم تعديل السند وتحديث القيد المرتبط ✓'); render();
    };
  };
  const confirmDeleteReceipt = async r => {
    if (!r) return;
    const ok = await uiConfirm({
      title: `حذف ${r.kind === 'رسوم بنكية' ? 'إشعار الخصم' : 'سند القبض'} (${r.receipt_no}) نهائياً`,
      msg: `سيتم حذف السند بقيمة ${money(r.amount)} ج وحذف القيد المحاسبي المرتبط به بالكامل وإزالة أثره من دفتر اليومية وميزان المراجعة. هل تود المتابعة؟`,
      tone: 'bad', okText: 'حذف نهائي'
    });
    if (!ok) return;
    const res = await call('BANK_RCPT_ADMIN_DELETE', { id: r.id });
    if (!res.success) return toast(res.message || 'تعذر الحذف — تأكد من تطبيق الترحيل 93 في Supabase', true);
    closeModal(); toast('تم حذف السند والقيد وإزالة أثرهما من الميزان ✓'); render();
  };
  app.querySelectorAll('[data-rcpted]').forEach(b => b.onclick = ev => { ev.stopPropagation(); const r = (S.receipts || []).find(x => x.id === b.dataset.rcpted); openReceiptEditModal(r); });
  app.querySelectorAll('[data-rcptdel]').forEach(b => b.onclick = ev => { ev.stopPropagation(); const r = (S.receipts || []).find(x => x.id === b.dataset.rcptdel); confirmDeleteReceipt(r); });
  app.querySelectorAll('[data-grtprint]').forEach(b => b.onclick = () => {
    const g = [...(S.grtList || []), ...(S.grtMy || []), ...((S.payReqs && S.payReqs.approvedGrants) || [])].find(x => x.id === b.dataset.grtprint);
    if (g) printDoc(grantRequestHTML(g));
  });
  app.querySelectorAll('[data-act=advPrint]').forEach(b => b.onclick = () => printDoc(openAdvancesReportHTML(S.openAdv || [])));
  app.querySelectorAll('[data-act=bkPrint]').forEach(b => b.onclick = () => { const a = S.trip, mb = a && a.myBooking; if (mb) printDoc(bookingHTML(mb, a, (S.me.profile || {}).person || {})); });
  app.querySelectorAll('[data-crprint]').forEach(b => b.onclick = () => { const r = (S.requests || []).find(x => x.id === b.dataset.crprint); if (r) printDoc(changeReqHTML([r], { full_name: r.full_name, job_id: r.job_id })); });
  app.querySelectorAll('[data-act=myCrPrint]').forEach(b => b.onclick = () => { const pr = S.me.profile; printDoc(changeReqHTML((pr.requests || []).filter(r => r.status === 'معلّق'), pr.person)); });
  loadDocBoxes();
  app.querySelectorAll('[data-act=annGo]').forEach(b => b.onclick = () => { S.annY = $('#annY').value; render(); });
  app.querySelectorAll('[data-act=annPrint]').forEach(b => b.onclick = () => printDoc(annualReportHTML()));
  app.querySelectorAll('[data-act=pasteApply]').forEach(b => b.onclick = () => applyPaste(b.dataset.mode));
  app.querySelectorAll('[data-act=fixSave]').forEach(b => b.onclick = async () => {
    const items = [...app.querySelectorAll('[data-fix]')].filter(i => i.value.trim()).map(i => ({ personId: i.dataset.fix, v: i.value.trim() }));
    const reason = $('#fixReason').value.trim(); if (!items.length) return toast('مفيش حاجة مكتوبة', true); if (!reason) return toast('اكتب مصدر البيانات', true);
    const okConfirm = await uiConfirm({ title: 'حفظ التحديثات الجماعية', msg: `سيتم حفظ وتحديث ${numAr(items.length)} سجل عضو، مع تسجيل كل تعديل في سجل التدقيق الرسمي.`, tone: 'warn', okText: 'حفظ واعتماد' });
    if (!okConfirm) return;
    let ok = 0, bad = [];
    await busy(b, async () => {
      if (b.dataset.mode === 'ret') {
        const r = await call('SYS_BULK_RETIRE', { reason, items: items.map(x => ({ personId: x.personId, date: x.v })) });
        if (!r.success) return toast(r.message, true); ok = r.fixed; bad = r.skipped || [];
      } else for (const x of items) {
        if (!/^01\d{9}$/.test(x.v.replace(/\s/g, ''))) { bad.push({ personId: x.personId, why: 'رقم غير صحيح' }); continue; }
        const r = await call('SAVE_PERSON', { id: x.personId, fields: { phone: x.v.replace(/\s/g, '') }, reason }); if (r.success) ok++; else bad.push({ personId: x.personId, why: r.message });
      }
    });
    const nm = id => ((S.mlist.items || []).find(x => x.id === id) || {}).full_name || id;
    toast(`اتحفظ ${ok} ✓`); const res = $('#fixres');
    if (bad.length) { res.innerHTML = `<div class="alert warn" style="margin-top:8px">ما اتحفظش (${bad.length}):<br>${bad.map(x => `${esc(nm(x.personId))} — ${esc(x.why)}`).join('<br>')}</div>`; }
    else render(); });
  const hq = $('#helpq'); if (hq) hq.oninput = () => { S.helpQ = hq.value; const pos = hq.selectionStart; render().then(() => { const n = $('#helpq'); if (n) { n.focus(); n.setSelectionRange(pos, pos); } }); };
  const ha = $('#helpall'); if (ha) ha.onchange = () => { S.helpAll = ha.checked; render(); };
  app.querySelectorAll('[data-grtdocs]').forEach(b => b.onclick = () => { const box = app.querySelector(`[data-grtdocbox="${b.dataset.grtdocs}"]`);
    if (box.innerHTML) { box.innerHTML = ''; return; } box.innerHTML = docsBox('grant', b.dataset.grtdocs, '📎 مستندات الطلب (صور أو PDF)').replace('class="card docbox"', 'class="docbox inl"'); loadDocBoxes(); });
  app.querySelectorAll('[data-docfold]').forEach(b => b.onclick = () => { const k = b.dataset.docfold; S.arcF = { ...(S.arcF || {}) }; if (S.arcF.entityType === k) delete S.arcF.entityType; else S.arcF.entityType = k; render(); });
  const arcf = $('#arcf'); if (arcf) arcf.onsubmit = e => { e.preventDefault(); S.arcF = Object.fromEntries(Object.entries(formData(arcf)).filter(([, v]) => v)); render(); };
  app.querySelectorAll('tr[data-docopen]').forEach(tr => tr.onclick = ev => { if (!ev.target.closest('a')) openDoc(tr.dataset.docopen); });
  const duesf = $('#duesf'); if (duesf) duesf.onsubmit = async e => { e.preventDefault(); const d = formData(duesf); d.from = d.from + '-01';
    const ok = await uiConfirm({ title: 'إثبات استحقاق حصة الاشتراكات', msg: `سيتم إثبات استحقاق ${d.months} شهر بدءاً من ${d.from} وترحيل قيد محاسبي آلي. هل تود المتابعة؟`, tone: 'info', okText: 'إثبات وترحيل القيد' });
    if (!ok) return;
    const r = await busy(duesf.querySelector('button'), () => call('DUES_ACCRUE', d)); if (!r.success) { $('#duesErr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
    toast('اتثبت الاستحقاق بقيد ✓'); render(); };
  app.querySelectorAll('[data-pol]').forEach(tr => tr.onclick = () => { const x = S.pol.find(i => i.account === tr.dataset.pol);
    openModal(policyForm(x), m => { m.querySelector('[data-close]').onclick = closeModal;
      $('#polf').onsubmit = async e => { e.preventDefault(); const f = e.target, d = formData(f); d.account = x.account;
        const r = await busy(f.querySelector('[type=submit]'), () => call('POL_SAVE', d)); if (!r.success) { $('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
        closeModal(); toast('اتحفظ البند ✓'); render(); }; }); });
  app.querySelectorAll('[data-jtpl]').forEach(b => b.onclick = () => { S.jTpl = b.dataset.jtpl; render(); });
  const jf = $('#jf'); if (jf) {
    if (!S.partyNames) call('POL_PARTIES').then(r => { S.partyNames = r.success ? r.items.filter(x => x.active).map(x => x.name) : []; const dl = $('#partyList'); if (dl) dl.innerHTML = S.partyNames.map(n => `<option value="${esc(n)}">`).join(''); });
    const bal = () => { const b = $('#jbal'); if (!b) return; const ls = journalLines(jf), d = ls.reduce((a, l) => a + (+l.debit || 0), 0), c = ls.reduce((a, l) => a + (+l.credit || 0), 0);
      b.className = 'alert ' + (Math.abs(d - c) < 0.005 && d > 0 ? 'ok' : 'warn'); b.textContent = `مدين ${d.toLocaleString('ar-EG')} — دائن ${c.toLocaleString('ar-EG')} ${Math.abs(d - c) < 0.005 && d > 0 ? '✓ متوازن' : '(غير متوازن)'}`; };
    jf.addEventListener('input', bal); bal();
    const addBtn = jf.querySelector('[data-act=jlAdd]'); if (addBtn) addBtn.onclick = () => { $('#jls').insertAdjacentHTML('beforeend', $('#jls .jl').outerHTML); $('#jls .jl:last-child').querySelectorAll('input').forEach(i => i.value = ''); };
    jf.onsubmit = async e => { e.preventDefault(); const lines = journalLines(jf);
      const ok = await uiConfirm({ title: 'ترحيل قيد يومية محاسبي', msg: 'سيتم تسجيل القيد وترحيله نهائياً بالدفاتر. القيود المرحّلة لا تُعدَّل ويتم تصحيحها بقيد عكسي فقط.', tone: 'warn', okText: 'تسجيل وترحيل' });
      if (!ok) return;
      const r = await busy(jf.querySelector('[type=submit]'), () => call('FIN_JOURNAL', { date: jf.date.value, description: jf.description.value.trim(), decision_id: jf.decision_id.value || null, lines }));
      if (!r.success) { $('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
      toast('اتسجّل القيد ✓ — ارفع المستند من شاشة القيود'); jf.reset(); location.hash = '#/entries'; };
  }
  app.querySelectorAll('[data-act=partyNew],[data-party]').forEach(b => b.onclick = () => { const x = b.dataset.party ? S.parties.find(p => p.id === b.dataset.party) : null;
    openModal(partyForm(x), m => { m.querySelector('[data-close]').onclick = closeModal;
      const st = m.querySelector('[data-act=partyStmt]'); if (st) st.onclick = async () => { const r = await call('POL_PARTY_STATEMENT', { name: x.name }); if (!r.success) return toast(r.message, true);
        printDoc(partyStatementHTML(x, r.items)); };
      $('#ptf').onsubmit = async e => { e.preventDefault(); const d = formData(e.target); if (x) d.id = x.id;
        const r = await busy(e.target.querySelector('[type=submit]'), () => call('POL_PARTY_SAVE', d)); if (!r.success) { $('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
        closeModal(); S.partyNames = null; toast('اتحفظ ✓'); render(); }; }); });
  app.querySelectorAll('[data-act=voucher]').forEach(b => b.onclick = () => printDoc(voucherHTML(S.cheque)));
  app.querySelectorAll('[data-act=chqMemberReq]').forEach(b => b.onclick = async () => {
    const c = S.cheque; if (!c) return;
    await busy(b, async () => {
      try {
        const gr = await call('GRT_LIST', { q: c.payee_name || '' });
        const g = ((gr && gr.items) || []).find(x => x.cheque_id === c.id || (c.cheque_no && x.cheque && String(x.cheque.cheque_no) === String(c.cheque_no)));
        if (g) { printDoc(grantRequestHTML(g)); return; }
      } catch (_) {}
      try {
        const pr = await call('FIN_PAY_LIST', { q: c.payee_name || '' });
        const r = ((pr && pr.items) || []).find(x => x.cheque && (x.cheque.id === c.id || (c.cheque_no && String(x.cheque.cheque_no) === String(c.cheque_no))));
        if (r) { printDoc(paymentRequestHTML(r)); return; }
      } catch (_) {}
      printDoc(memberChequeRequestHTML(c));
    });
  });
  const openChequeEditModal = async c => {
    if (!c) return;
    const isAdmin = can('users.manage');
    let curAcc = c.requires_settlement ? '1103' : '';
    if (isAdmin) {
      if (!(S.accounts || []).length) { const ar = await call('FIN_ACCOUNTS'); if (ar.success) S.accounts = ar.items || ar.accounts || []; }
      if (c.entry_id) {
        const er = await call('FIN_ENTRY', { id: c.entry_id });
        const dl = er.success && er.entry && (er.entry.lines || []).find(l => +l.debit > 0);
        if (dl && dl.account) curAcc = dl.account;
      }
    }
    const accOpts = (S.accounts || []).filter(a => a.postable && (a.code === '1103' || a.type === 'مصروفات' || a.code === curAcc));
    openModal(`<h3>✏️ تعديل بيانات الشيك (${esc(c.cheque_no || 'بدون رقم')})${isAdmin ? ' <span class="pill ok">صلاحية المدير</span>' : ''}</h3>
      <form id="chqEdF">
        <div class="grid2">
          <label class="f"><span>رقم الشيك</span><input class="input" name="cheque_no" dir="ltr" value="${esc(c.cheque_no || '')}"></label>
          <label class="f"><span>المستفيد</span><input class="input" name="payee_name" required value="${esc(c.payee_name || '')}"></label>
        </div>
        <div class="grid2">
          <label class="f"><span>تاريخ الإصدار</span><input class="input" type="date" name="issue_date" required value="${esc(c.issue_date || '')}"></label>
          <label class="f"><span>تاريخ الصرف البنكي</span><input class="input" type="date" name="cleared_date" value="${esc(c.cleared_date || '')}"></label>
        </div>
        <div class="grid2">
          <label class="f"><span>الغرض</span><select class="input" name="purpose">${options(PURPOSES, c.purpose, false)}</select></label>
          <label class="f"><span>البيان</span><input class="input" name="notes" value="${esc(c.notes || '')}" placeholder="مثال: رعاية زواج ابنة / سلفة مؤقتة…"></label>
        </div>
        ${isAdmin ? `<div class="form-sec" style="margin-top:8px;background:#faf8ff;border:1px solid #ddd6fe;border-radius:10px;padding:10px">
          <div class="form-sec-hd" style="margin-bottom:6px"><span>🔐 التعديل المحاسبي (صلاحية المدير — يُحدّث القيد المرتبط تلقائياً)</span></div>
          <div class="grid2">
            <label class="f"><span>المبلغ (ج.م)</span><input class="input" name="amount" inputmode="decimal" dir="ltr" required value="${esc(c.amount || '')}"></label>
            <label class="f"><span>الحساب المدين (عهدة أو مصروف)</span><select class="input" name="debit_account">
              <option value="">— بدون تغيير —</option>
              ${accOpts.map(a => `<option value="${esc(a.code)}" ${a.code === curAcc ? 'selected' : ''}>${esc(a.code)} — ${esc(a.name)}</option>`).join('')}
            </select></label>
          </div>
        </div>` : ''}
        <div class="acts"><button class="btn gold" type="submit">💾 حفظ التعديلات</button><button class="btn sec" type="button" data-close>إلغاء</button></div>
      </form>`);
    $('#chqEdF').onsubmit = async ev => {
      ev.preventDefault();
      const d = Object.fromEntries(new FormData(ev.target));
      let r = await call(isAdmin ? 'BANK_CHQ_ADMIN_EDIT' : 'BANK_CHQ_EDIT', { id: c.id, ...d });
      if (!r.success && isAdmin && /غير معروفة/.test(r.message || '')) {
        r = await call('BANK_CHQ_EDIT', { id: c.id, ...d });
      }
      if (!r.success) return toast(r.message || 'تعذر حفظ التعديل — تأكد من تطبيق الترحيل 91 في Supabase', true);
      closeModal(); toast('تم تعديل الشيك وتحديث القيد بنجاح ✓'); render();
    };
  };
  app.querySelectorAll('[data-act=chqEdit]').forEach(b => b.onclick = () => openChequeEditModal(S.cheque));
  app.querySelectorAll('[data-act=cardPrint]').forEach(b => b.onclick = () => { document.body.dataset.printCard = 1; window.print(); delete document.body.dataset.printCard; });
  app.querySelectorAll('[data-wff]').forEach(b => b.onclick = () => { S.inboxF = b.dataset.wff; render(); });
  app.querySelectorAll('[data-ptab]').forEach(b => b.onclick = () => { S.ptab = b.dataset.ptab; render(); });
  app.querySelectorAll('[data-act=logout]').forEach(b => b.onclick = async () => {
    const ok = await uiConfirm({ title: 'تسجيل الخروج', msg: 'هل تود إنهاء الجلسة الحالية وتسجيل الخروج من المنظومة؟', tone: 'info', okText: 'تسجيل الخروج' });
    if (ok) logout();
  });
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
  on('editFam', b => { const m = pr.family.find(x => x.id === b.dataset.id); openModal(famForm(m, !pid, !pid), () => bindFamForm(m, pid)); });
  on('request', () => openModal(requestForm(pr.person), () => {
    $('#modal [data-close]').onclick = closeModal;
    $('#rf').onsubmit = async e => { e.preventDefault();
      const r = await busy(e.target.querySelector('[type=submit]'), () => call('REQUEST_CHANGE', formData(e.target)));
      if (!r.success) { $('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
      closeModal(); toast('اتبعت الطلب للمسؤول ✓'); const me = await call('GET_ME'); if (me.success) S.me = me; render(); };
  }));
  on('movement', () => openModal(movementForm(pr), () => bindMovementForm(pr, pid)));
  on('stateEdit', () => openModal(stateForm(pr), () => {
    $('#modal [data-close]').onclick = closeModal;
    document.querySelectorAll('#modal [data-stk]').forEach(b => b.onclick = () => { const k = b.dataset.stk; closeModal(); setTimeout(() => openModal(movementForm(pr, k), () => bindMovementForm(pr, pid)), 50); });
  }));
  app.querySelectorAll('[data-mvdel]').forEach(b => b.onclick = async () => {
    const ok = await uiConfirm({ title: 'حذف حركة من المسيرة', msg: 'سيتم حذف هذه الحركة من مسيرة العضو وإعادة احتساب الوضع الحالي تلقائياً. هل تود المتابعة؟', tone: 'bad', okText: 'حذف الحركة' });
    if (!ok) return;
    const r = await busy(b, () => call('DELETE_MOVEMENT', { id: b.dataset.mvdel }));
    if (!r.success) return toast(r.message || 'تأكد من تطبيق الترحيل 96 في Supabase', true);
    S.person = r.profile; S.memAll = null; S.former = null; S.gaData = null; S.promoAdm = null;
    toast('تم حذف الحركة وتحديث البيانات ✓'); render();
  });
  on('personDel', async b => {
    const ok = await uiConfirm({ title: 'حذف العضو نهائياً', msg: `سيُحذف ملف «${pr.person.full_name}» ومسيرته وأسرته نهائياً. يُرفض الحذف إن كان عليه أي معاملات مالية أو مزايا أو حجوزات — وفي هذه الحالة غيّر حالته بدلاً من الحذف.`, tone: 'bad', okText: 'حذف نهائي' });
    if (!ok) return;
    const r = await busy(b, () => call('PERSON_DELETE', { id: pid })); if (!r.success) return uiConfirm({ title: 'تعذّر الحذف', msg: r.message, tone: 'warn', okText: 'حسناً' });
    toast('حُذف العضو ✓'); S.memAll = null; S.former = null; S.gaData = null; location.hash = '#/admin'; });
  on('editAdmin', async () => {
    if (!S.lists || !S.lists.workplace || !S.lists.grade) {
      const lr = await call('GET_LISTS');
      if (lr.success && lr.lists) S.lists = lr.lists;
    }
    openModal(adminFieldsForm(pr.person), () => {
    $('#af').onsubmit = async e => {
      e.preventDefault();
      $('#ferr').innerHTML = '';
      const d = formData(e.target), p0 = pr.person;
      const reason = (d.reason || '').trim() || 'تحديث إداري';
      const todayISO = todayEg();
      let mvDate = (d.mv_date || '').trim() || todayISO;
      if (typeof parseAnyDate === 'function') { const pd = parseAnyDate(mvDate); if (pd) mvDate = pd; }
      delete d.reason; delete d.mv_date;

      const mvFields = ['job_title', 'workplace', 'grade', 'union_org', 'member_state'];
      const mvChanges = [];
      mvFields.forEach(k => {
        const nv = String(d[k] ?? '').trim(), ov = String(p0[k] ?? '').trim();
        if (nv && nv !== ov) mvChanges.push([k, nv]);
        delete d[k];
      });

      const allowed = ['full_name','job_id','national_id','insurance_no','hire_date','retirement_date','monthly_dues','phone','phone2','email','address','qualification','specialization','marital_status','blood_type','special_needs'];
      const changedD = {};
      allowed.forEach(k => {
        if (!(k in d)) return;
        let nv = String(d[k] ?? '').trim();
        if ((k === 'hire_date' || k === 'retirement_date') && nv && typeof parseAnyDate === 'function') {
          const pd = parseAnyDate(nv); if (pd) nv = pd;
        }
        const ov = String(p0[k] ?? '').trim();
        if (nv !== ov) changedD[k] = nv;
      });

      for (const k of ['phone', 'phone2']) if (changedD[k] && !/^01\d{9}$/.test(changedD[k])) {
        const msg = `${FIELD_LBL[k]} لازم 11 رقم ويبدأ بـ 01`;
        $('#ferr').innerHTML = `<div class="alert bad">${msg}</div>`; toast(msg, true); return;
      }
      if (!Object.keys(changedD).length && !mvChanges.length) {
        toast('لم يتم تغيير أي بيان'); closeModal(); return;
      }

      const btn = e.target.querySelector('[type=submit]');
      await busy(btn, async () => {
        if (Object.keys(changedD).length) {
          const r = await call('SAVE_PERSON', { id: pid, fields: changedD, reason });
          if (!r.success) { $('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; toast(r.message, true); return; }
        }
        for (const [field, toValue] of mvChanges) {
          const kind = field === 'workplace' ? 'نقل' : field === 'grade' ? 'ترقية' : field === 'job_title' ? 'تكليف' : 'أخرى';
          const mr = await call('ADD_MOVEMENT', { personId: pid, field, toValue, effectiveDate: mvDate, kind, notes: reason });
          if (!mr.success) { const msg = `في ${FIELD_LBL[field] || field}: ${mr.message}`; $('#ferr').innerHTML = `<div class="alert bad">${esc(msg)}</div>`; toast(msg, true); return; }
        }
        // إعادة جلب الملف من الخادم للتأكد من ثبات التعديلات
        const fresh = await call('GET_PERSON', { id: pid });
        if (fresh.success && fresh.profile) S.person = fresh.profile;
        S.memAll = null; S.former = null; S.gaData = null; S.promoAdm = null;
        closeModal(); toast('تم حفظ جميع التعديلات وتأكيدها ✓'); render();
      });
    };
  }, 'lg'); });

  const gs = $('#gs');
  if (gs) gs.onsubmit = async e => { e.preventDefault(); S.q = formData(gs).q; if (!S.q) return; memGridReset();
    const r = await call('SEARCH_PERSONS', { q: S.q }); S.results = r.success ? r.items : []; if (!r.success) toast(r.message, true);
    if (location.hash.startsWith('#/admin')) render(); else location.hash = '#/admin'; };
  app.querySelectorAll('[data-actst]').forEach(b => b.onclick = () => { (S.actF = S.actF || {}).st = b.dataset.actst; render(); });
  const actq = $('#actq'); if (actq) actq.oninput = () => { S.actF.q = actq.value; const pos = actq.selectionStart; render().then?.(() => { const n = $('#actq'); if (n) { n.focus(); n.setSelectionRange(pos, pos); } }); };
  const actyr = $('#actyr'); if (actyr) actyr.onchange = () => { S.actF.yr = actyr.value; render(); };
  app.querySelectorAll('[data-memseg]').forEach(b => b.onclick = () => { memF().seg = b.dataset.memseg; render(); });
  app.querySelectorAll('[data-ftab]').forEach(b => b.onclick = () => { S.formerTab = b.dataset.ftab; render(); });
  const memWp = $('#memWp'); if (memWp) memWp.onchange = () => { memF().wp = memWp.value; render(); };
  on('memClear', () => { S.q = ''; S.results = null; memGridReset(); render(); });
  on('personNew', async () => {
    if (!S.lists || !S.lists.workplace || !S.lists.grade) {
      const lr = await call('GET_LISTS'); if (lr.success && lr.lists) S.lists = lr.lists;
    }
    openModal(newPersonForm(), () => {
      const nid = $('#npNid'), ret = $('#npRet');
      if (nid && ret) nid.oninput = () => { const rd = retireDateFromNid(nid.value); if (rd && !ret.value) ret.value = rd; };
      $('#npf').onsubmit = async e => {
        e.preventDefault();
        $('#ferr').innerHTML = '';
        const d = formData(e.target);
        if (d.phone && !/^01\d{9}$/.test(d.phone)) { $('#ferr').innerHTML = '<div class="alert bad">الموبايل لازم 11 رقم ويبدأ بـ 01</div>'; return; }
        if (d.national_id && !/^[23]\d{13}$/.test(d.national_id)) { $('#ferr').innerHTML = '<div class="alert bad">الرقم القومي لازم 14 رقم ويبدأ بـ 2 أو 3</div>'; return; }
        const mvFields = ['union_org', 'member_state', 'workplace', 'job_title', 'grade'];
        const mvs = [];
        mvFields.forEach(k => { if (d[k]) mvs.push([k, d[k]]); delete d[k]; });
        const allowed = ['full_name','job_id','national_id','insurance_no','hire_date','retirement_date','phone','email','address','qualification'];
        const fields = {};
        allowed.forEach(k => {
          let v = (d[k] || '').trim();
          if ((k === 'hire_date' || k === 'retirement_date') && v && typeof parseAnyDate === 'function') { const pd = parseAnyDate(v); if (pd) v = pd; }
          if (v) fields[k] = v;
        });
        if (!fields.retirement_date && fields.national_id) { const rd = retireDateFromNid(fields.national_id); if (rd) fields.retirement_date = rd; }
        const mvDate = fields.hire_date || todayEg();
        const btn = e.target.querySelector('[type=submit]');
        await busy(btn, async () => {
          const r = await call('SAVE_PERSON', { id: null, fields });
          if (!r.success || !r.profile) { $('#ferr').innerHTML = `<div class="alert bad">${esc(r.message || 'تعذر إضافة العضو')}</div>`; return; }
          const newId = r.profile.person.id;
          for (const [field, toValue] of mvs) {
            await call('ADD_MOVEMENT', { personId: newId, field, toValue, effectiveDate: mvDate, kind: 'افتتاحي', notes: 'إضافة عضو جديد' });
          }
          S.memAll = null; S.former = null; S.gaData = null; S.promoAdm = null; S.person = null;
          closeModal(); toast('تمت إضافة العضو بنجاح ✓');
          location.hash = '#/person/' + newId;
        });
      };
    }, 'lg');
  });
  on('actRetired', async b => {
    const r = await busy(b, () => call('ACT_RETIRED_SET', { activityId: S.trip.id, value: !S.trip.open_to_retired }));
    if (!r.success) return toast(r.message, true);
    S.trip = r.activity; toast(S.trip.open_to_retired ? 'تم فتح النشاط لأصحاب المعاش ✓' : 'تم إغلاق النشاط أمام أصحاب المعاش ✓'); render();
  });
  on('syncRetire', async b => {
    const due = (S.memAll || []).filter(isDueLegalRetire);
    if (!due.length) return toast('جميع الأعضاء محدثون — لا يوجد عضو نشط بلغ سن المعاش القانوني ✓');
    const preview = due.slice(0, 12).map(x => `• ${x.full_name} (${x.job_id || '—'}) — ${fmtDate(legalRetireDate(x))}`).join('\n');
    const ok = await uiConfirm({
      title: `تحويل ${numAr(due.length)} عضو إلى «معاش»`,
      msg: `الأعضاء التالية أسماؤهم بلغوا تاريخ المعاش القانوني وما زالت حالتهم «نشط» — سيتم تحويلهم إلى «معاش» تلقائياً وإلغاء حالة «نشط»:\n${preview}${due.length > 12 ? `\n… وعدد ${numAr(due.length - 12)} آخرين` : ''}`,
      tone: 'warn', okText: `تحويل الكل إلى معاش (${numAr(due.length)})`
    });
    if (!ok) return;
    const r = await busy(b, () => call('RETIRE_SYNC', {}));
    if (!r.success) return toast(r.message, true);
    const done = +r.updated || 0;
    S.memAll = null; S.former = null; S.gaData = null; S.promoAdm = null;
    toast(`تم تحويل ${numAr(done)} عضو إلى «معاش» وإلغاء حالة «نشط» ✓`);
    render();
  });
  const qs = $('#qs');
  if (qs) qs.onsubmit = async e => { e.preventDefault(); S.q = formData(qs).q; memGridReset();
    const r = await busy(qs.querySelector('button'), () => call('SEARCH_PERSONS', { q: S.q }));
    S.results = r.success ? r.items : []; if (!r.success) toast(r.message, true); render(); };
  app.querySelectorAll('[data-person]').forEach(li => li.onclick = () => { location.hash = '#/person/' + li.dataset.person; });

  on('approve', async b => { const r = await busy(b, () => call('DECIDE_CHANGE_REQUEST', { id: b.dataset.id, approve: true }));
    toast(r.success ? 'اتعتمد ✓' : r.message, !r.success); render(); });
  on('phOk', async b => { const r = await busy(b, () => call('PHOTO_DECIDE', { id: b.dataset.id, approve: true })); toast(r.success ? 'اتعتمدت ✓' : r.message, !r.success); render(); });
  on('phNo', async b => {
    const note = await uiPrompt({ title: 'رفض الصورة الشخصية', msg: 'السبب يظهر للعضو عشان يرفع صورة مناسبة:', label: 'سبب الرفض', tone: 'bad', okText: 'رفض' });
    if (!note) return; const r = await busy(b, () => call('PHOTO_DECIDE', { id: b.dataset.id, approve: false, note })); toast(r.success ? 'اترفضت' : r.message, !r.success); render(); });
  app.querySelectorAll('[data-histg]').forEach(b => b.onclick = () => { S.histG = b.dataset.histg; render(); });
  app.querySelectorAll('[data-crst]').forEach(b => b.onclick = () => { S.crSt = b.dataset.crst; render(); });
  app.querySelectorAll('[data-patab]').forEach(b => b.onclick = () => { S.paTab = b.dataset.patab; render(); });
  const paw = $('#paw'); if (paw) paw.onchange = () => { S.paWp = paw.value; S.paData = null; render(); };
  on('retOne', async b => {
    const ok = await uiConfirm({ title: 'إحالة للمعاش', msg: `تسجيل حركة «إحالة للمعاش» للعضو ${b.dataset.nm} بتاريخ المعاش القانوني؟`, tone: 'warn', okText: 'إحالة' });
    if (!ok) return; const r = await busy(b, () => call('PADM_RETIRE_ONE', { personId: b.dataset.id }));
    toast(r.success ? 'اتسجلت الإحالة ✓' : r.message, !r.success); if (r.success) { S.paRet = null; S.retDue = null; S.memAll = null; render(); } });
  on('retHold', async b => {
    const until = await uiPrompt({ title: 'تأجيل الإحالة للمعاش', msg: `مد خدمة ${b.dataset.nm} حتى تاريخ (yyyy-mm-dd):`, label: 'حتى تاريخ', okText: 'التالي' });
    if (!until) return;
    const reason = await uiPrompt({ title: 'سبب التأجيل', msg: 'اكتب السبب ورقم القرار (يُسجَّل في التدقيق):', label: 'السبب', okText: 'تأجيل' });
    if (!reason) return; const r = await busy(b, () => call('PADM_RETIRE_HOLD', { personId: b.dataset.id, until: until.trim(), reason }));
    toast(r.success ? 'اتأجل ✓' : r.message, !r.success); if (r.success) { S.paRet = null; S.retDue = null; render(); } });
  on('coreFix', b => { const x = (S.paCore || []).find(y => y.id === b.dataset.id); if (!x) return;
    openModal(`<h3>🧾 إكمال بيانات ${esc(x.full_name)}</h3><form id="cfF">
      ${x.no_nid ? '<label class="f"><span>الرقم القومي</span><input class="input" name="national_id" inputmode="numeric" maxlength="14" dir="ltr"></label>' : ''}
      ${x.no_phone ? '<label class="f"><span>الموبايل</span><input class="input" name="phone" inputmode="tel" dir="ltr" placeholder="01xxxxxxxxx"></label>' : ''}
      ${x.no_wp ? `<label class="f"><span>جهة العمل</span><select class="input" name="workplace">${options(listOpts('workplace'), '')}</select></label>` : ''}
      <div id="ferr"></div><div class="acts"><button class="btn gold" type="submit">💾 حفظ</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`, () => {
      $('#cfF').onsubmit = async e => { e.preventDefault(); const d = formData(e.target), fields = {};
        if (d.national_id) { fields.national_id = d.national_id.trim(); const rd = retireDateFromNid(fields.national_id); if (rd) fields.retirement_date = rd; }
        if (d.phone) fields.phone = d.phone.trim();
        const bad = m => { $('#ferr').innerHTML = `<div class="alert bad">${esc(m)}</div>`; };
        const r = await busy(e.target.querySelector('[type=submit]'), async () => {
          if (Object.keys(fields).length) { const a = await call('SAVE_PERSON', { id: x.id, fields }); if (!a.success) return a; }
          if (d.workplace) return call('ADD_MOVEMENT', { personId: x.id, field: 'workplace', toValue: d.workplace, effectiveDate: todayEg(), kind: 'افتتاحي', notes: 'إكمال بيانات أساسية' });
          return { success: true }; });
        if (!r || !r.success) return bad((r && r.message) || 'تعذر الحفظ');
        closeModal(); toast('اتحفظ ✓'); S.paCore = null; S.memAll = null; S.gaData = null; render(); };
    }); });
  on('retUnhold', async b => { const r = await busy(b, () => call('PADM_RETIRE_HOLD', { personId: b.dataset.id }));
    toast(r.success ? 'اتلغى التأجيل ✓' : r.message, !r.success); if (r.success) { S.paRet = null; S.retDue = null; render(); } });
  on('nidFix', async b => {
    const reason = await uiPrompt({ title: 'تطبيق بيانات الرقم القومي', msg: 'هيتعدّل تاريخ الميلاد والنوع ليطابقوا الرقم القومي. اكتب السبب للتدقيق:', label: 'السبب', okText: 'تطبيق' });
    if (!reason) return; const r = await busy(b, () => call('PADM_NID_FIX', { kind: b.dataset.kind, id: b.dataset.id, reason }));
    toast(r.success ? 'اتصحح ✓' : r.message, !r.success); if (r.success) { S.paNid = null; render(); } });
  on('mpPhoto', () => openModal(photoModal(S.me.profile.person), () => bindPhotoModal(S.me.profile.person)));
  on('reject', async b => {
    const note = await uiPrompt({ title: 'رفض طلب تعديل البيانات', msg: 'أدخل سبب رفض الطلب ليظهر للعضو في ملفه:', label: 'سبب الرفض (إجباري)', tone: 'bad', okText: 'تأكيد الرفض' });
    if (!note) return;
    const r = await busy(b, () => call('DECIDE_CHANGE_REQUEST', { id: b.dataset.id, approve: false, note }));
    toast(r.success ? 'اترفض' : r.message, !r.success); render(); });

  const lk = $('#lk'); if (lk) lk.onchange = () => { S.listKey = lk.value; S.listPar = ''; render(); };
  const lpar = $('#lpar'); if (lpar) lpar.onchange = () => { S.listPar = lpar.value; render(); };
  const la = $('#la');
  if (la) la.onsubmit = async e => { e.preventDefault();
    const r = await call('SAVE_LIST_ITEM', { listKey: S.listKey || 'workplace', value: formData(la).value, ...(lpar ? { parent: lpar.value, sort: (S.lists[S.listKey] || []).length + 1 } : {}) });
    if (!r.success) return toast(r.message, true); await loadLists(); render(); };
  on('hideItem', async b => {
    const ok = await uiConfirm({ title: 'إخفاء عنصر من القائمة', msg: `هل تريد إخفاء «${b.dataset.v}» من خيارات الإدخال الجديدة؟`, tone: 'warn', okText: 'إخفاء العنصر' });
    if (!ok) return;
    const r = await call('SAVE_LIST_ITEM', { listKey: S.listKey || 'workplace', value: b.dataset.v, active: false, ...(lpar ? { parent: lpar.value } : {}) });
    if (!r.success) return toast(r.message, true); await loadLists(); render(); });

  // ── المجلس ──
  app.querySelectorAll('[data-go]').forEach(b => b.onclick = () => { S.finAll = false; S.finGrp = null; location.hash = b.dataset.go; });
  app.querySelectorAll('[data-meet]').forEach(li => li.onclick = () => { location.hash = '#/meeting/' + li.dataset.meet; });
  const govDone = r => { S.gov = { ...S.gov, term: r.term || S.gov.term }; closeModal(); toast('اتحفظ ✓'); render(); };
  const govForm = (html, formId, build, action, after) => openModal(html, () => {
    $('#modal [data-close]').onclick = closeModal;
    $(formId).onsubmit = async e => { e.preventDefault();
      const r = await busy(e.target.querySelector('[type=submit]'), () => call(action, build(e.target)));
      if (!r.success) { $('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
      after(r); };
  });
  on('termEdit', () => govForm(termForm(S.gov && S.gov.term || {}), '#tf',
    f => ({ term: { ...formData(f), id: S.gov && S.gov.term ? S.gov.term.id : undefined } }), 'GOV_SAVE_TERM', r => { S.gov = null; closeModal(); toast('اتحفظ ✓'); render(); }));
  on('seatAdd', () => govForm(seatAddForm(), '#saf', f => ({ termId: S.gov.term.id, ...formData(f) }), 'GOV_ADD_SEAT', govDone));
  on('seatEnd', b => { const s = S.gov.term.seats.find(x => x.id === b.dataset.id);
    govForm(seatEndForm(s), '#sef', f => ({ seatId: s.id, ...formData(f) }), 'GOV_END_SEAT', govDone); });
  on('gstF', b => { S.gstF = b.dataset.f; render(); });
  on('gstDec', async b => {
    let amount;
    if (b.dataset.st === 'مقبول') { amount = await uiPrompt({ title: 'قبول وتحويل لحجز', label: 'إجمالي المطلوب من الضيف (ج) — سعر غير الأعضاء', kind: 'amount', value: b.dataset.amt }); if (amount == null) return; amount = toEnDigits(String(amount)).replace(/,/g, ''); }
    else if (!await uiConfirm({ title: 'رفض الطلب', msg: 'رفض طلب الاشتراك؟', tone: 'bad', okText: 'رفض' })) return;
    const r = await call('GST_ADM_DECIDE', { id: b.dataset.id, status: b.dataset.st, amount }); if (!r.success) return toast(r.message, true);
    toast(r.booking_no ? `تم الحجز ${r.booking_no} ✓` : 'تم'); render(); });
  on('gstPay', async b => {
    const v = await uiPrompt({ title: '🧾 تسجيل سداد (دفتر مستقل — لا يُرحَّل للمالية)', label: 'المبلغ المحصّل (ج)', kind: 'amount', value: b.dataset.rem }); if (v == null) return;
    const r = await call('GST_ADM_PAY', { id: b.dataset.id, amount: toEnDigits(String(v)).replace(/,/g, '') }); if (!r.success) return toast(r.message, true);
    toast(`إيصال ${r.receipt_no} ✓`); render(); });
  on('gstCancel', async b => {
    if (!await uiConfirm({ title: 'إلغاء الحجز', msg: +b.dataset.paid ? `سيُسجَّل رد ${money(b.dataset.paid)} ج للضيف (في الدفتر المستقل فقط). متابعة؟` : 'إلغاء الحجز وتحرير المقاعد؟', tone: 'bad', okText: 'إلغاء الحجز' })) return;
    const r = await call('GST_ADM_CANCEL', { id: b.dataset.id }); if (!r.success) return toast(r.message, true); toast('أُلغي الحجز'); render(); });
  on('gstTog', async b => { const r = await call('GST_ADM_TOGGLE', { id: b.dataset.id }); if (!r.success) return toast(r.message, true); render(); });
  const elDone = () => { S.gov = null; closeModal(); toast('اتحفظ ✓'); render(); };
  on('elNewTerm', () => govForm(termForm({ status: 'مخططة' }), '#tf', f => ({ term: formData(f) }), 'GOV_SAVE_TERM', elDone));
  on('elTerm', b => { const t = S.elec.find(x => x.id === b.dataset.id);
    govForm(termForm(t), '#tf', f => ({ term: { ...formData(f), id: t.id } }), 'GOV_SAVE_TERM', elDone); });
  on('elCand', b => { const t = S.elec.find(x => x.id === b.dataset.term), c = (t.candidates || []).find(x => x.id === b.dataset.id) || {};
    govForm(candForm(t, c), '#cf', f => ({ termId: t.id, id: c.id, ...formData(f) }), 'ELEC_SAVE_CAND', elDone); });
  on('elDel', async b => {
    if (!await uiConfirm({ title: 'حذف مرشح', msg: 'حذف هذا المرشح من الدورة؟', tone: 'bad', okText: 'حذف' })) return;
    const r = await call('ELEC_DEL_CAND', { id: b.dataset.id }); if (!r.success) return toast(r.message, true); toast('حُذف ✓'); render();
  });
  const bindAttBox = (root, statEl) => {
    if (!root) return;
    const seats = +(root.dataset.seats || 0);
    const upd = () => {
      const pres = [...root.querySelectorAll('[data-att]')].filter(i => i.value === 'حاضر').length;
      const q = seats ? pres >= Math.floor(seats / 2) + 1 : false;
      if (statEl) statEl.innerHTML = `👥 الحضور: <b>${numAr(pres)}</b> من <b>${numAr(seats)}</b> — ${q ? '<span style="color:var(--ok)">نصاب مكتمل ✓</span>' : '<span style="color:var(--bad)">أقل من النصاب</span>'}`;
    };
    root.querySelectorAll('.att-seg button').forEach(b => b.onclick = () => {
      const r = b.closest('[data-attrow]'); r.querySelector('[data-att]').value = b.dataset.v;
      r.querySelectorAll('.att-seg button').forEach(x => x.classList.toggle('on', x === b)); upd();
    });
    const allBtn = root.querySelector('[data-act=attAllPresent]');
    if (allBtn) allBtn.onclick = () => {
      root.querySelectorAll('[data-attrow]').forEach(r => {
        r.querySelector('[data-att]').value = 'حاضر';
        r.querySelectorAll('.att-seg button').forEach(x => x.classList.toggle('on', x.dataset.v === 'حاضر'));
      }); upd();
    };
    upd();
  };
  bindAttBox($('#qattBox'), $('#qattStat'));
  on('toggleQuickAtt', () => { S.quickAttOpen = !S.quickAttOpen; render(); });
  on('saveQuickAtt', async b => {
    const box = $('#qattBox'); if (!box) return;
    const attendance = [...box.querySelectorAll('[data-att]')].map(i => ({ person_id: i.dataset.att, status: i.value }));
    const r = await busy(b, () => call('GOV_SAVE_ATTENDANCE', { meetingId: S.meeting.id, attendance }));
    if (!r.success) return toast(r.message, true);
    S.meeting = r.meeting; S.meetings = null; S.quickAttOpen = false; toast('اتحفظ كشف الحضور واتحسب البدل ✓'); render();
  });
  on('alwRateSet', async () => {
    const cur = S.govRate || (S.gov && S.gov.allowanceRate) || 75;
    const v = await uiPrompt({ title: 'تحديد فئة بدل حضور الجلسات', msg: 'أدخل قيمة بدل حضور جلسة مجلس الإدارة للعضو الحاضر (بالجنيه):', label: 'فئة بدل الجلسة (ج.م)', kind: 'amount', value: String(cur), okText: 'حفظ الفئة' });
    if (!v) return;
    const r = await call('GOV_SET_ALLOWANCE_RATE', { rate: v });
    if (!r.success) return toast(r.message, true);
    S.govRate = r.rate; S.meetings = null; S.meeting = null; toast('اتحدثت فئة البدل ✓'); render();
  });
  app.querySelectorAll('[data-mfchip]').forEach(b => b.onclick = () => { S.meetF = b.dataset.mfchip; render(); });
  on('prtMinutes', () => S.meeting && printDoc(meetingMinutesHTML(S.meeting)));
  on('prtAttend', () => S.meeting && printDoc(attendanceSheetHTML(S.meeting, false)));
  on('prtAttendBlank', () => S.meeting && printDoc(attendanceSheetHTML(S.meeting, true)));
  on('prtAllow', () => S.meeting && printDoc(allowanceSheetHTML(S.meeting)));
  on('decExecRep', () => printDoc(decisionsExecReportHTML()));

  const meetBuild = (f, id) => ({ termId: S.gov.term.id, meeting: { ...formData(f), id,
    agenda: f.agenda.value.split('\n').map(x => x.trim()).filter(Boolean),
    attendance: [...f.querySelectorAll('[data-att]')].map(s => ({ person_id: s.dataset.att, status: s.value })),
    decisions: [...f.querySelectorAll('[data-dec]')].map(d => ({ text: d.querySelector('[name=d_text]').value.trim(),
      category: d.querySelector('[name=d_category]').value, amount: d.querySelector('[name=d_amount]').value.trim(),
      votes_for: d.querySelector('[name=d_for]').value.trim(), votes_against: d.querySelector('[name=d_against]').value.trim(),
      votes_abstain: d.querySelector('[name=d_abstain]').value.trim(), status: d.querySelector('[name=d_status]').value,
      exec_status: d.querySelector('[name=d_exec]').value, assignee_name: d.querySelector('[name=d_assignee]').value.trim(),
      due_date: d.querySelector('[name=d_due]').value })).filter(d => d.text) } });
  const meetAfter = r => { S.meeting = r.meeting; S.meetings = null; S.decisions = null; S.gov = null; closeModal(); toast('اتحفظ ✓');
    location.hash = '#/meeting/' + r.meeting.id; render(); };
  const bindMeetModal = () => {
    bindAttBox($('#mtf [data-seats]'), $('#mtfQuorum'));
    const b = $('#modal [data-act=decAdd]'); if (b) b.onclick = () => {
      const box = $('#decs'), n = box.querySelectorAll('[data-dec]').length, tmp = document.createElement('div');
      tmp.innerHTML = decRow({}, n); box.appendChild(tmp.firstElementChild); enhanceUI(box); };
  };
  on('meetNew', () => { govForm(meetingForm(null), '#mtf', f => meetBuild(f), 'GOV_SAVE_MEETING', meetAfter); bindMeetModal(); });
  on('meetEdit', () => { govForm(meetingForm(S.meeting), '#mtf', f => meetBuild(f, S.meeting.id), 'GOV_SAVE_MEETING', meetAfter); bindMeetModal(); });

  const reloadDecs = async () => {
    const r = await call('GOV_LIST_DECISIONS', S.decF || {});
    if (r.success) { S.decisions = r.items; S.decSummary = r.summary || {}; }
  };
  const df = $('#df');
  if (df) df.onsubmit = async e => { e.preventDefault(); S.decF = { ...(S.decF || {}), ...formData(df) };
    await busy(df.querySelector('button'), reloadDecs); render(); };
  app.querySelectorAll('[data-dfchip]').forEach(b => b.onclick = async () => {
    const k = b.dataset.dfchip, base = { q: (S.decF || {}).q || '', category: (S.decF || {}).category || '' };
    if (k.startsWith('ex:')) base.exec_status = k.slice(3);
    else if (k.startsWith('al:')) base.alert = k.slice(3);
    S.decF = base; await reloadDecs(); render();
  });
  app.querySelectorAll('[data-decprt]').forEach(b => b.onclick = async ev => {
    ev.stopPropagation();
    const r = await busy(b, () => call('GOV_GET_DECISION', { id: b.dataset.decprt }));
    if (!r.success) return toast(r.message, true);
    printDoc(decisionExtractHTML(r.decision));
  });
  app.querySelectorAll('[data-decopen]').forEach(el => el.onclick = async () => {
    const r = await call('GOV_GET_DECISION', { id: el.dataset.decopen });
    if (!r.success) return toast(r.message, true);
    const d = r.decision;
    openModal(decisionModalHTML(d, r.canManage), m => {
      m.querySelectorAll('[data-close]').forEach(x => (x.onclick = closeModal));
      const prt = m.querySelector('[data-act=decModalPrint]');
      if (prt) prt.onclick = () => printDoc(decisionExtractHTML(d));
      m.querySelectorAll('[data-step]').forEach(sb => sb.onclick = () => {
        m.querySelector('[name=exec_status]').value = sb.dataset.step;
        m.querySelectorAll('[data-step]').forEach(x => x.classList.toggle('on', x === sb));
      });
      const dcf = m.querySelector('#dcf');
      if (dcf) dcf.onsubmit = async e => {
        e.preventDefault();
        const s = await busy(dcf.querySelector('[type=submit]'), () => call('GOV_SAVE_DECISION', { id: d.id, ...formData(dcf) }));
        if (!s.success) { m.querySelector('#ferr').innerHTML = `<div class="alert bad">${esc(s.message)}</div>`; return; }
        S.decisions = null; if (S.meeting && S.meeting.id === d.meeting_id) S.meeting = null;
        closeModal(); toast('اتحفظت متابعة القرار ✓'); render();
      };
      loadDocBoxes();
    });
  });

  // ── الأنشطة ──
  app.querySelectorAll('[data-trip]').forEach(c => c.onclick = () => { location.hash = '#/trip/' + c.dataset.trip; });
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
    if (!r.success) return toast(r.message, true); toast(+r.refund ? `اتلغى — هيترد لك ${r.refund} ج` : 'اتلغى الحجز'); render(); });
  const loadDecs = async () => { if (!S.decOpts) { const r = await call('GOV_LIST_DECISIONS'); S.decOpts = r.success ? r.items.filter(d => ['صرف', 'دعم نشاط', 'منحة', 'إعفاء'].includes(d.category)) : []; } };
  const actFormOpen = async a => { await loadDecs();
    openModal(activityForm(a), m => {
      m.querySelector('[data-close]').onclick = closeModal;
      const nf = m.querySelector('#acfNoFund'), sa = m.querySelector('#acfSupAmt'), kindSel = m.querySelector('#acfKind');
      let pricesDirty = !!(a && a.id);
      if (nf && sa) nf.onchange = () => { sa.disabled = nf.checked; if (nf.checked) sa.value = ''; };
      const bindDel = () => {
        m.querySelectorAll('[data-prdel]').forEach(b => b.onclick = () => { if (m.querySelectorAll('[data-pr]').length > 1) { b.closest('tr').remove(); pricesDirty = true; } });
        m.querySelectorAll('[data-poldel]').forEach(b => b.onclick = () => { if (m.querySelectorAll('[data-pol]').length > 1) b.closest('tr').remove(); });
        m.querySelectorAll('#acfPrBody input, #acfPrBody select').forEach(el => { el.oninput = () => { pricesDirty = true; }; });
      };
      const syncKindUI = (resetPrices) => {
        const k = kindSel ? kindSel.value : 'رحلة يوم واحد';
        const cfg = ACT_KIND_CFG[k] || ACT_KIND_CFG['رحلة يوم واحد'];
        const setTxt = (sel, txt) => { const el = m.querySelector(sel); if (el) el.textContent = txt; };
        if (!a || !a.id) setTxt('#acfTitle', `${cfg.icon} إنشاء ${k}`);
        setTxt('#acfSec1', `📌 ١. ${cfg.sec1}`);
        setTxt('#acfStartLbl', cfg.startLbl);
        setTxt('#acfEndLbl', cfg.endLbl || 'تاريخ العودة');
        setTxt('#acfLocLbl', cfg.locLbl);
        setTxt('#acfCapLbl', cfg.capLbl);
        setTxt('#acfPrTitle', `🎫 ٣. ${cfg.prTitle}`);
        setTxt('#acfSeatTh', cfg.seatLbl);
        setTxt('#acfDescLbl', cfg.descLbl);
        setTxt('#acfProgLbl', cfg.progLbl);
        const ew = m.querySelector('#acfEndWrap'); if (ew) { ew.hidden = !cfg.hasEnd; if (!cfg.hasEnd) { const ei = ew.querySelector('input'); if (ei) ei.value = ''; } }
        const cw = m.querySelector('#acfCompWrap'); if (cw) cw.hidden = !cfg.showComp;
        const cs = m.querySelector('#acfCancelSec'); if (cs) cs.hidden = !cfg.showCancel;
        if (resetPrices && !pricesDirty) {
          m.querySelector('#acfPrBody').innerHTML = cfg.prices.map(p => actPriceRowHTML(p, cfg.showSeat)).join('');
          bindDel();
        }
        m.querySelectorAll('[data-seatcol]').forEach(el => { el.hidden = !cfg.showSeat; });
      };
      bindDel();
      if (kindSel) kindSel.onchange = () => syncKindUI(true);
      const addPr = m.querySelector('#acfAddPr');
      if (addPr) addPr.onclick = () => {
        const cfg = ACT_KIND_CFG[kindSel ? kindSel.value : 'رحلة يوم واحد'] || ACT_KIND_CFG['رحلة يوم واحد'];
        m.querySelector('#acfPrBody').insertAdjacentHTML('beforeend', actPriceRowHTML({ applies_to: 'المرافق', takes_seat: true }, cfg.showSeat));
        pricesDirty = true; bindDel();
      };
      const addPol = m.querySelector('#acfAddPol');
      if (addPol) addPol.onclick = () => { m.querySelector('#acfPolBody').insertAdjacentHTML('beforeend', actPolRowHTML({ days_before: 0, refund_pct: 0 })); bindDel(); };
      m.querySelector('#acf').onsubmit = async e => { e.preventDefault(); const f = e.target, d = formData(f);
        const cfg = ACT_KIND_CFG[d.kind] || ACT_KIND_CFG['رحلة يوم واحد'];
        const isArch = !!(f.archive_only && f.archive_only.checked);
        const cleanD = stripArchTag(d.description || '');
        const act = { ...d, id: a && a.id, description: isArch ? (cleanD ? cleanD + ' [أرشيفي]' : '[أرشيفي]') : cleanD, end_date: cfg.hasEnd ? (d.end_date || null) : null, no_fund: !!(f.no_fund && f.no_fund.checked), support_amount: (f.no_fund && f.no_fund.checked) ? 0 : (d.support_amount || 0),
          program: f.program.value.split('\n').map(x => x.trim()).filter(Boolean).map(x => { const m2 = x.split(' - '); return m2.length > 1 ? { time: m2[0], text: m2.slice(1).join(' - ') } : { text: x }; }),
          cancel_policy: cfg.showCancel ? [...f.querySelectorAll('[data-pol]')].map(r => ({ days_before: +r.querySelector('[name=days]').value || 0, refund_pct: +r.querySelector('[name=pct]').value || 0 })) : [] };
        delete act.archive_only; delete act.label; delete act.applies_to; delete act.max_age; delete act.full_price; delete act.member_price; delete act.takes_seat; delete act.days; delete act.pct;
        if (!a || !(S.actBk || []).some(b => b.status !== 'ملغى')) act.prices = [...f.querySelectorAll('[data-pr]')].map(r => ({ label: r.querySelector('[name=label]').value,
          applies_to: r.querySelector('[name=applies_to]').value, max_age: r.querySelector('[name=max_age]').value, full_price: r.querySelector('[name=full_price]').value,
          member_price: r.querySelector('[name=member_price]').value, takes_seat: r.querySelector('[name=takes_seat]').checked })).filter(p => p.label && p.full_price !== '');
        if (act.prices) {
          act.prices.forEach(x => { if (String(x.member_price).trim() === '') x.member_price = x.full_price; });
          const bad = act.prices.find(x => +x.member_price > +x.full_price);
          if (bad) { m.querySelector('#ferr').innerHTML = `<div class="alert bad">في بند «${esc(bad.label)}»: سعر العضو (${esc(bad.member_price)}) أكبر من السعر الكامل (${esc(bad.full_price)}). اجعل سعر العضو أقل من أو يساوي السعر الكامل.</div>`; return; }
        }
        const r = await busy(f.querySelector('[type=submit]'), () => call('ACT_SAVE', { activity: act }));
        if (!r.success) { m.querySelector('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
        closeModal(); toast('اتحفظ ✓'); location.hash = '#/actadmin/' + r.activity.id; render(); };
    }, 'lg'); };
  on('actNew', () => actFormOpen(null));
  on('actEdit', () => actFormOpen(S.trip));
  on('actBulkBen', () => {
    const a = S.trip; if (!a) return;
    const existingPids = new Set((S.actBk || []).filter(b => b.status !== 'ملغى').map(b => b.person_id));
    const selected = []; // [{ id, full_name, job_id, direct_paid, companions: [{ full_name, relation, national_id, phone }] }]
    let lastResults = [], searchTimer = null;

    openModal(`<h3>📋 تسجيل كشف الأعضاء ومزاياهم — ${esc(a.title)}</h3><form id="abkf">
      <div class="f">
        <span>🔍 البحث عن عضو (برقم العضو أو أي جزء من الاسم) والضغط لإضافته</span>
        <div class="row" style="gap:6px">
          <input class="input" id="abkQ" style="flex:1" placeholder="اكتب رقم العضو أو أي جزء من الاسم…" autocomplete="off">
          <button class="btn sm sec" type="button" id="abkQBtn">بحث</button>
        </div>
        <div id="abkRes" style="margin-top:6px;max-height:190px;overflow-y:auto;border-radius:10px"></div>
      </div>

      <div class="grid2">
        <label class="f"><span>💵 المبلغ المحصّل من العضو (ج.م) — خارج الصندوق</span>
          <input class="input" name="direct_paid" id="abkDefDir" inputmode="decimal" value="0" placeholder="مثال: 200">
          <small class="muted">يُسجَّل بكشف النشاط فقط ولا يظهر في حركة الصندوق أو الاشتراكات أو الإيرادات</small></label>
        <label class="f"><span>قيمة الميزة لكل عضو (ج.م — اختياري)</span>
          <input class="input" name="amount" inputmode="decimal" value="${a.no_fund ? '0' : ''}" ${a.no_fund ? 'readonly' : ''} placeholder="0 أو مثال: 100"></label>
      </div>
      <div class="grid2">
        <label class="f"><span>بند الميزة في سجل العضو</span><input class="input" name="category" value="دعم ${esc(a.kind)}"></label>
        <label class="f"><span>ملاحظات إضافية (اختياري)</span><input class="input" name="notes" placeholder="مثلاً: كشف المشاركين في ${esc(a.title)}"></label>
      </div>

      <div class="f">
        <div class="row" style="align-items:center"><span id="abkSelHdr">👥 قائمة المشتركين المختارين (0)</span><span class="sp"></span><small class="muted">يمكنك تعديل المبلغ المحصّل وإضافة مرافقين لكل عضو</small></div>
        <div id="abkSel" style="margin-top:6px;display:flex;flex-direction:column;gap:8px"></div>
      </div>

      <details style="margin:6px 0 10px">
        <summary class="muted" style="cursor:pointer;font-size:13px">أو لصق أرقام وظيفية دفعة واحدة (اختياري)</summary>
        <textarea class="input" name="jobs" rows="3" dir="ltr" style="margin-top:6px" placeholder="مثال:\n97117\n103625\n68669"></textarea>
      </details>

      <div id="ferr"></div>
      <div class="acts"><button class="btn gold" type="submit">حفظ الكشف وتسجيل المشاركين</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`, m => {
      m.querySelector('[data-close]').onclick = closeModal;
      const qInp = m.querySelector('#abkQ'), resBox = m.querySelector('#abkRes'), selBox = m.querySelector('#abkSel'), selHdr = m.querySelector('#abkSelHdr'), defDirInp = m.querySelector('#abkDefDir');

      const renderSelected = () => {
        selHdr.textContent = `👥 قائمة المشتركين المختارين (${selected.length})`;
        if (!selected.length) {
          selBox.innerHTML = '<div class="muted" style="padding:10px;border:1px dashed var(--line);border-radius:10px;text-align:center">لم يتم اختيار أعضاء بعد — ابحث بالأعلى واضغط على العضو لإضافته</div>';
          return;
        }
        selBox.innerHTML = selected.map((item, idx) => `<div style="border:1px solid var(--line);border-radius:10px;padding:8px 10px;background:var(--bg2,rgba(0,0,0,.02))" data-sidx="${idx}">
          <div class="row" style="align-items:center;gap:6px;flex-wrap:wrap">
            <b style="flex:1">${esc(item.full_name)} <small class="muted">(${esc(item.job_id || '—')})</small></b>
            <label style="display:inline-flex;align-items:center;gap:4px;font-size:12px"><span>محصّل:</span>
              <input class="input" style="width:92px;padding:4px 6px" inputmode="decimal" data-sdir="${idx}" value="${esc(item.direct_paid)}">
            </label>
            <button class="btn sm sec" type="button" data-scomp="${idx}">+ مرافق</button>
            <button class="btn sm bad" type="button" data-sdel="${idx}" style="padding:2px 8px">×</button>
          </div>
          ${item.companions.length ? `<div style="margin-top:6px;display:flex;flex-direction:column;gap:5px">${item.companions.map((c, ci) => `<div class="row" style="gap:5px;flex-wrap:wrap">
            <input class="input" style="flex:2;min-width:120px;padding:4px 6px" placeholder="اسم المرافق *" data-cf="${idx}:${ci}:full_name" value="${esc(c.full_name)}">
            <input class="input" style="flex:1;min-width:75px;padding:4px 6px" placeholder="الصلة" data-cf="${idx}:${ci}:relation" value="${esc(c.relation)}">
            <input class="input" style="flex:1.2;min-width:115px;padding:4px 6px" dir="ltr" inputmode="numeric" placeholder="الرقم القومي (اختياري)" data-cf="${idx}:${ci}:national_id" value="${esc(c.national_id)}">
            <input class="input" style="flex:1.1;min-width:105px;padding:4px 6px" dir="ltr" inputmode="tel" placeholder="الموبايل (اختياري)" data-cf="${idx}:${ci}:phone" value="${esc(c.phone)}">
            <button class="btn sm sec" type="button" data-cdel="${idx}:${ci}" style="padding:2px 7px">×</button>
          </div>`).join('')}</div>` : ''}
        </div>`).join('');

        selBox.querySelectorAll('[data-sdir]').forEach(el => { el.oninput = () => { selected[+el.dataset.sdir].direct_paid = el.value; }; });
        selBox.querySelectorAll('[data-sdel]').forEach(el => { el.onclick = () => { selected.splice(+el.dataset.sdel, 1); renderSelected(); renderResults(); }; });
        selBox.querySelectorAll('[data-scomp]').forEach(el => { el.onclick = () => {
          selected[+el.dataset.scomp].companions.push({ full_name: '', relation: 'مرافق', national_id: '', phone: '' });
          renderSelected();
        }; });
        selBox.querySelectorAll('[data-cf]').forEach(el => { el.oninput = () => {
          const [i, ci, k] = el.dataset.cf.split(':');
          selected[+i].companions[+ci][k] = el.value;
        }; });
        selBox.querySelectorAll('[data-cdel]').forEach(el => { el.onclick = () => {
          const [i, ci] = el.dataset.cdel.split(':');
          selected[+i].companions.splice(+ci, 1); renderSelected();
        }; });
      };

      const renderResults = () => {
        if (!lastResults.length) { resBox.innerHTML = ''; return; }
        const selIds = new Set(selected.map(x => x.id));
        resBox.innerHTML = `<div style="border:1px solid var(--line);border-radius:10px;overflow:hidden">${lastResults.map((p, i) => {
          const added = selIds.has(p.id), booked = existingPids.has(p.id);
          return `<div data-pick="${i}" style="display:flex;align-items:center;gap:8px;padding:7px 10px;border-bottom:1px solid var(--line);cursor:pointer;background:${added ? 'rgba(22,163,74,.08)' : 'transparent'}">
            <div style="flex:1"><b>${esc(p.full_name)}</b> <small class="muted" dir="ltr">${esc(p.job_id || '')}</small>${p.workplace ? ` <small class="muted">· ${esc(p.workplace)}</small>` : ''}</div>
            ${added ? '<span class="pill ok">✓ مضاف</span>' : booked ? '<span class="pill warn">مسجّل سابقاً (+ تحديث)</span>' : '<span class="btn sm sec">+ إضافة</span>'}
          </div>`;
        }).join('')}</div>`;
        resBox.querySelectorAll('[data-pick]').forEach(row => {
          row.onclick = () => {
            const p = lastResults[+row.dataset.pick];
            if (!p || selected.some(x => x.id === p.id)) return;
            selected.push({ id: p.id, full_name: p.full_name, job_id: p.job_id, direct_paid: defDirInp.value || '0', companions: [] });
            renderSelected(); renderResults();
          };
        });
      };

      const doSearch = async () => {
        const q = qInp.value.trim();
        if (!q) { lastResults = []; renderResults(); return; }
        resBox.innerHTML = '<div class="muted" style="padding:8px;text-align:center">جاري البحث…</div>';
        const r = await call('SEARCH_PERSONS', { q, limit: 20 });
        if (!r.success) { resBox.innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
        lastResults = r.items || [];
        if (!lastResults.length) { resBox.innerHTML = '<div class="muted" style="padding:8px;text-align:center">لا توجد نتائج مطابقة</div>'; return; }
        renderResults();
      };

      qInp.oninput = () => { clearTimeout(searchTimer); searchTimer = setTimeout(doSearch, 250); };
      qInp.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); clearTimeout(searchTimer); doSearch(); } };
      m.querySelector('#abkQBtn').onclick = () => { clearTimeout(searchTimer); doSearch(); };
      renderSelected();

      m.querySelector('#abkf').onsubmit = async e => {
        e.preventDefault(); const f = e.target;
        const job_ids = (f.jobs?.value || '').split(/[\s,،;]+/).map(s => s.trim()).filter(Boolean);
        const members = selected.map(s => ({
          person_id: s.id,
          job_id: s.job_id,
          direct_paid: s.direct_paid === '' ? 0 : +s.direct_paid || 0,
          companions: s.companions.filter(c => c.full_name.trim()).map(c => ({
            full_name: c.full_name.trim(),
            relation: c.relation.trim() || 'مرافق',
            national_id: c.national_id.trim(),
            phone: c.phone.trim()
          }))
        }));
        if (!members.length && !job_ids.length) {
          m.querySelector('#ferr').innerHTML = '<div class="alert bad">اختر عضواً واحداً على الأقل من البحث أو أدخل رقماً وظيفياً.</div>';
          return;
        }
        const r = await busy(f.querySelector('[type=submit]'), () => call('ACT_BULK_BENEFITS', {
          activityId: a.id, members, job_ids,
          direct_paid: f.direct_paid.value || 0,
          amount: f.amount.value || 0,
          category: f.category.value,
          notes: f.notes.value
        }));
        if (!r.success) { m.querySelector('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
        const res = r.result || {};
        const parts = [`${res.added || 0} مشارك`];
        if (res.companions) parts.push(`${res.companions} مرافق`);
        if (res.benefits) parts.push(`${res.benefits} ميزة`);
        const miss = (res.missing || []).length ? ` · أرقام غير موجودة: ${res.missing.join(', ')}` : '';
        closeModal(); toast(`تم تسجيل ${parts.join(' و')} ✓${miss}`); render();
      };
    }, 'lg');
  });
  on('actDelete', async b => {
    const a = S.trip; if (!a) return;
    const ok = await uiConfirm({ title: 'حذف النشاط / الرحلة نهائياً', msg: `سيتم حذف «${a.title}» وجميع حجوزاته ومزاياه، وردّ كل المبالغ المحصّلة له من الخزينة بقيود عكسية موثّقة (القيود الأصلية لا تُحذف). لا يُحذف إن كان عليه شيكات صرف أو تسويات معتمدة.`, tone: 'bad', okText: 'حذف النشاط نهائياً' });
    if (!ok) return;
    const r = await busy(b, () => call('ACT_DELETE', { activityId: a.id }));
    if (!r.success) return toast(r.message, true);
    toast(`تم حذف النشاط ✓${+((r.result || r).refunded || 0) ? ' · رُدّ ' + money((r.result || r).refunded) + ' ج من الخزينة' : ''}`); location.hash = '#/trips'; render();
  });
  on('actRepFull', () => printDoc(tripManifestReportHTML(S.trip, S.actBk, S.actSum, 'full')));
  on('actRepBus', () => printDoc(tripManifestReportHTML(S.trip, S.actBk, S.actSum, 'bus')));
  on('actRepUnpaid', () => printDoc(tripManifestReportHTML(S.trip, S.actBk, S.actSum, 'unpaid')));
  const actDo = async (b, action, extra, msg) => { const r = await busy(b, () => call(action, { activityId: S.trip.id, ...extra }));
    if (!r.success) return toast(r.message, true); toast(msg(r)); render(); };
  on('actStatus', async b => {
    if (b.dataset.s === 'مغلق' && !(await uiConfirm({ title: 'إغلاق النشاط نهائياً', msg: 'بعد الإغلاق تتعطل كل أدوات التعديل والحجز، ولا يعيد تفعيلها إلا مدير المنظومة. هل تود المتابعة؟', tone: 'warn', okText: 'إغلاق النشاط' }))) return;
    actDo(b, 'ACT_SET_STATUS', { status: b.dataset.s }, () => 'اتغيرت الحالة ✓');
  });
  on('actUnlock', () => { S.actUnlock = S.actUnlock === S.trip.id ? null : S.trip.id; render(); });
  on('bkToggle', b => { const d = document.getElementById('bkd-' + b.dataset.id); if (d) { d.hidden = !d.hidden; b.classList.toggle('open', !d.hidden); } });
  on('actSeats', b => actDo(b, 'ACT_ASSIGN_SEATS', {}, r => `اتوزعت ${r.seats} كرسي بالأسبقية ✓`));
  on('actClose', async b => {
    const ok = await uiConfirm({ title: 'إقفال النشاط وترحيل المزايا', msg: 'سيتم إقفال النشاط وتسجيل دعم فرق السعر وحصة كل عضو من شيك دعم النشاط (مع استبعاد الإشراف والإعفاء) وإعفاءات المشرفين في سجل المزايا. هل تود المتابعة؟', tone: 'warn', okText: 'إقفال النشاط' });
    if (ok) actDo(b, 'ACT_CLOSE', {}, r => {
      const res = r.result || {};
      const parts = [`${res.benefits || 0} ميزة فرق سعر`];
      if (res.pool_benefits) parts.push(`${res.pool_benefits} حصة من شيك الدعم (${res.pool_share} ج/عضو)`);
      parts.push(`${res.supervisors || 0} إعفاء مشرف`);
      return `اتقفل ✓ — ${parts.join(' · ')}`;
    });
  });
  on('actCancelAll', async b => {
    const ok = await uiConfirm({ title: 'إلغاء النشاط بالكامل', msg: 'سيتم إلغاء النشاط ورد كامل المبالغ المسدّدة لجميع الحاجزين. هل أنت متأكد؟', tone: 'bad', okText: 'إلغاء النشاط ورد المدفوع' });
    if (ok) actDo(b, 'ACT_SET_STATUS', { status: 'ملغى' }, () => 'اتلغى النشاط واترد المدفوع');
  });
  on('actSup', async () => {
    const a = S.trip; if (!a) return;
    let board = a.boardMembers || [];
    if (!board.length) {
      const g = S.gov?.term?.seats?.length ? S.gov : await call('GOV_OVERVIEW');
      if (g?.success) S.gov = g;
      board = (S.gov?.term?.seats || []).filter(s => !s.to_date).map(s => ({ person_id: s.person_id, full_name: s.full_name, job_id: s.job_id, role: s.role }));
    }
    const curSups = a.supervisors || [];
    const curIds = new Set(curSups.map(x => x.person_id));
    const boardIds = new Set(board.map(x => x.person_id));
    const extraSups = curSups.filter(x => !boardIds.has(x.person_id)).map(x => ({ person_id: x.person_id, full_name: x.full_name, job_id: x.job_id, role: 'مشرف حالي' }));
    const allOpts = [...board, ...extraSups];
    const defTask = (curSups[0] && curSups[0].task) || 'مشرف نشاط';
    const defPct = curSups[0] ? curSups[0].self_exempt_pct : (a.no_fund ? 0 : 100);

    openModal(`<h3>🧑‍✈️ إشراف النشاط — اختيار من مجلس الإدارة</h3><form id="supf">
      <div class="f">
        <div class="row" style="align-items:center"><span>اختر مشرفاً أو أكثر من أعضاء مجلس الإدارة</span><span class="sp"></span><small class="pill" id="supCnt">المختارون: ${curIds.size}</small></div>
        <div class="rolebox" style="max-height:260px;overflow-y:auto;margin-top:6px">
          ${allOpts.length ? allOpts.map(bm => `<label style="display:flex;align-items:center;gap:8px;padding:6px 4px">
            <input type="checkbox" name="sup_pid" value="${bm.person_id}" ${curIds.has(bm.person_id) ? 'checked' : ''}>
            <span style="flex:1"><b>${esc(bm.full_name)}</b> <small class="muted">(${esc(bm.role || 'عضو مجلس إدارة')}${bm.job_id ? ' · ' + esc(bm.job_id) : ''})</small></span>
          </label>`).join('') : '<div class="muted">لا توجد بيانات لمجلس الإدارة حالياً.</div>'}
        </div>
      </div>
      <div class="grid2">
        <label class="f"><span>المهمة المكلّف بها</span><input class="input" name="task" value="${esc(defTask)}"></label>
        <label class="f"><span>نسبة الإعفاء من الاشتراك (%)</span><input class="input" name="pct" type="number" min="0" max="100" value="${defPct}"></label>
      </div>
      <div id="ferr"></div>
      <div class="acts"><button class="btn" type="submit">حفظ المشرفين</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`, m => {
      m.querySelector('[data-close]').onclick = closeModal;
      const syncCnt = () => { m.querySelector('#supCnt').textContent = `المختارون: ${m.querySelectorAll('[name=sup_pid]:checked').length}`; };
      m.querySelectorAll('[name=sup_pid]').forEach(cb => { cb.onchange = syncCnt; });
      m.querySelector('#supf').onsubmit = async e => {
        e.preventDefault();
        const f = e.target;
        const personIds = [...f.querySelectorAll('[name=sup_pid]:checked')].map(c => c.value);
        const r = await busy(f.querySelector('[type=submit]'), () => call('ACT_SUPERVISORS_SET', {
          activityId: a.id, personIds, task: f.task.value.trim() || 'مشرف نشاط', self_exempt_pct: +f.pct.value || 0
        }));
        if (!r.success) { m.querySelector('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
        closeModal(); toast(`تم تحديث الإشراف (${personIds.length} مشرف) ✓`); render();
      };
    });
  });
  on('actSupDel', async b => {
    const ok = await uiConfirm({ title: 'إزالة مشرف', msg: 'هل تريد إزالة هذا المشرف من إشراف النشاط؟', tone: 'warn', okText: 'إزالة' });
    if (!ok) return;
    actDo(b, 'ACT_SUPERVISOR', { personId: b.dataset.pid, remove: true }, () => 'تمت إزالة المشرف ✓');
  });
  on('bkDirectPay', async b => {
    const amt = await uiPrompt({
      title: 'تسجيل مبلغ محصّل من العضو (خارج الصندوق)',
      msg: 'يُسجَّل هذا المبلغ في كشف النشاط فقط للمتابعة ولا يظهر نهائياً في حركة الصندوق أو الاشتراكات أو الإيرادات:',
      label: 'المبلغ المحصّل من العضو (ج.م)',
      kind: 'amount',
      value: b.dataset.val || '0',
      okText: 'حفظ المبلغ'
    });
    if (amt === null) return;
    const r = await busy(b, () => call('ACT_DIRECT_PAID', { bookingId: b.dataset.id, direct_paid: amt || 0 }));
    if (!r.success) return toast(r.message, true);
    toast('تم حفظ المبلغ المحصّل (خارج الصندوق) ✓'); render();
  });
  on('bkCompAdd', b => {
    openModal(`<h3>👥 إضافة مرافق للعضو</h3><form id="compf">
      <div class="grid2">
        <label class="f"><span>اسم المرافق *</span><input class="input" name="full_name" required placeholder="الاسم الكامل للمرافق"></label>
        <label class="f"><span>الصلة (اختياري)</span><input class="input" name="relation" value="مرافق" placeholder="مرافق / زوجة / ابن..."></label>
      </div>
      <div class="grid2">
        <label class="f"><span>الرقم القومي (اختياري)</span><input class="input" name="national_id" inputmode="numeric" dir="ltr" placeholder="اختياري"></label>
        <label class="f"><span>رقم الموبايل (اختياري)</span><input class="input" name="phone" inputmode="tel" dir="ltr" placeholder="اختياري"></label>
      </div>
      <label class="f"><span>السن (اختياري)</span><input class="input" name="age" inputmode="numeric" placeholder="اختياري"></label>
      <div id="ferr"></div>
      <div class="acts"><button class="btn" type="submit">إضافة المرافق</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`, m => {
      m.querySelector('[data-close]').onclick = closeModal;
      m.querySelector('#compf').onsubmit = async e => {
        e.preventDefault();
        const d = formData(e.target);
        const r = await busy(e.target.querySelector('[type=submit]'), () => call('ACT_COMPANION_ADD', { bookingId: b.dataset.id, ...d }));
        if (!r.success) { m.querySelector('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
        closeModal(); toast('تمت إضافة المرافق ✓'); render();
      };
    });
  });
  on('bkCompDel', async b => {
    const ok = await uiConfirm({ title: 'حذف مرافق', msg: 'هل تريد حذف هذا المرافق من الحجز؟', tone: 'bad', okText: 'حذف' });
    if (!ok) return;
    const r = await busy(b, () => call('ACT_COMPANION_DEL', { bookingId: b.dataset.id, seq: +b.dataset.seq }));
    if (!r.success) return toast(r.message, true);
    toast('تم حذف المرافق ✓'); render();
  });
  on('actInvAdd', () => {
    const a = S.trip; if (!a) return;
    openModal(`<h3>🎖️ إضافة مدعو للحفل — ${esc(a.title)}</h3><form id="invf">
      <div class="alert ok" style="margin-bottom:10px">يُسجَّل المدعو ضمن كشف الحفل بـ <b>0 ج.م</b> بدون أي تحمل مالي أو ميزة في سجل المزايا.</div>
      <div class="grid2">
        <label class="f"><span>اسم المدعو *</span><input class="input" name="full_name" required placeholder="الاسم الكامل للمدعو"></label>
        <label class="f"><span>الصفة الوظيفية / المنصب *</span><input class="input" name="job_title" required placeholder="مثال: مدير عام القطاع / رئيس النقابة العامة"></label>
      </div>
      <div class="grid2">
        <label class="f"><span>الجهة (اختياري)</span><input class="input" name="organization" placeholder="اختياري"></label>
        <label class="f"><span>رقم الموبايل (اختياري)</span><input class="input" name="phone" inputmode="tel" dir="ltr" placeholder="اختياري"></label>
      </div>
      <label class="f"><span>ملاحظات (اختياري)</span><input class="input" name="notes" placeholder="اختياري"></label>
      <div id="ferr"></div>
      <div class="acts"><button class="btn" type="submit">إضافة المدعو</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`, m => {
      m.querySelector('[data-close]').onclick = closeModal;
      m.querySelector('#invf').onsubmit = async e => {
        e.preventDefault();
        const d = formData(e.target);
        const r = await busy(e.target.querySelector('[type=submit]'), () => call('ACT_INVITEE_SAVE', { activityId: a.id, ...d }));
        if (!r.success) { m.querySelector('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
        closeModal(); toast('تمت إضافة المدعو للحفل ✓'); render();
      };
    });
  });
  on('actInvDel', async b => {
    const ok = await uiConfirm({ title: 'حذف مدعو من الحفل', msg: 'هل تريد حذف هذا المدعو من كشف الحفل؟', tone: 'bad', okText: 'حذف' });
    if (!ok) return;
    actDo(b, 'ACT_INVITEE_DEL', { id: b.dataset.id }, () => 'تم حذف المدعو ✓');
  });
  on('bkPay', async b => {
    const amt = await uiPrompt({ title: 'تحصيل اشتراك حجز رحلة', msg: 'أدخل المبلغ المحصّل من العضو لإصدار سند قبض رسمي:', label: 'المبلغ المحصّل (ج.م)', kind: 'amount', value: b.dataset.rest, okText: 'تحصيل وإصدار إيصال' });
    if (!amt) return;
    busy(b, () => call('ACT_PAY', { bookingId: b.dataset.id, amount: amt })).then(r => { if (!r.success) return toast(r.message, true); toast('اتحصّل — إيصال ' + r.receipt_no); render(); });
  });
  on('bkCancel', async b => {
    const reason = await uiPrompt({ title: 'إلغاء حجز عضو بالنشاط', msg: 'أدخل سبب إلغاء الحجز لحساب المردود وفق لائحة النشاط:', label: 'سبب الإلغاء (إجباري)', tone: 'bad', okText: 'تأكيد الإلغاء' });
    if (!reason) return;
    busy(b, () => call('ACT_CANCEL', { bookingId: b.dataset.id, reason })).then(r => { if (!r.success) return toast(r.message, true); toast(+r.refund ? 'اتلغى — مردود ' + r.refund : 'اتلغى'); render(); });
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
    sumCall(b, 'SUM_APOLOGIZE_MY', { applicationId: b.dataset.id, reason }, r => +r.refund ? `اتسجل الاعتذار — هيترد لك ${r.refund} ج` : 'اتسجل الاعتذار');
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
  on('sumSwapAdm', b => swapForm(b.dataset.id, true));
  on('swAccept', b => sumCall(b, 'SUM_SWAP_ACCEPT', { swapId: b.dataset.id, accept: b.dataset.v === '1' }, () => b.dataset.v === '1' ? 'وافقت — بانتظار اعتماد الإدارة' : 'اترفض'));
  on('swDecide', b => sumCall(b, 'SUM_SWAP_DECIDE', { swapId: b.dataset.id, approve: b.dataset.v === '1' }, () => b.dataset.v === '1' ? 'اتنفذ التبديل ✓' : 'اترفض'));
  const sumFormOpen = async s => { await loadDecs();
    openModal(seasonForm(s), () => {
      $('#modal [data-close]').onclick = closeModal;
      $('#ssf').onsubmit = async e => { e.preventDefault(); const f = e.target, d = formData(f);
        const season = { id: s && s.id, title: d.title, year: d.year, method: d.method, lookback_years: d.lookback_years, max_prefs: d.max_prefs,
          hold_hours: d.hold_hours, decision_id: d.decision_id, apply_close: d.apply_close ? d.apply_close + 'T23:59:59' : '',
          cancel_policy: [...f.querySelectorAll('[data-pol]')].map(r => ({ days_before: +r.querySelector('[name=days]').value || 0, refund_pct: +r.querySelector('[name=pct]').value || 0 })) };
        const rows = t => t.split('\n').map(x => x.split('|').map(y => y.trim())).filter(x => x[0]);
        if (!f.batches.readOnly) season.batches = rows(f.batches.value).map(x => ({ name: x[0], start_date: x[1], end_date: x[2] }));
        else season.batches = s.batches.map(b => ({ id: b.id, name: b.name, start_date: b.start_date, end_date: b.end_date }));
        const res = {};
        rows(f.units.value).forEach(x => { const k = x[0]; const old = s && s.resorts.find(r => r.name === k);
          res[k] = res[k] || { id: old && old.id, name: k, owner_party: x[1], location: old && old.location, units: [] };
          res[k].units.push({ code: x[2], unit_type: x[3] || 'شقة', beds: x[4], full_price: x[5], member_price: x[6], deposit: x[7] || 0, owner_cost: x[8] || 0 }); });
        season.resorts = Object.values(res);
        const r = await busy(f.querySelector('[type=submit]'), () => call('SUM_SAVE', { season }));
        if (!r.success) { $('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
        closeModal(); toast('اتحفظ ✓'); location.hash = '#/sumadmin/' + r.season.id; render(); };
    }); };
  on('sumNew', () => sumFormOpen(null));
  on('sumEdit', () => sumFormOpen(S.season));
  on('sumRepPrint', () => printDoc(summerManifestReportHTML()));
  const sid = () => ({ seasonId: S.season.id });
  on('sumStatus', b => sumCall(b, 'SUM_SET_STATUS', { ...sid(), status: b.dataset.s }, () => 'اتغيرت الحالة ✓'));
  on('sumAlloc', async b => { let seed = '';
    if (S.season.method !== 'أسبقية') {
      seed = await uiPrompt({ title: 'إجراء القرعة العلنية وتوزيع الوحدات', msg: 'أدخل البذرة المعلنة للقرعة (تُنشر مع النتيجة ليتحقق منها أي عضو). يُجرى التوزيع مرة واحدة ولا يُعاد.', label: 'البذرة المعلنة للقرعة', value: S.season.lottery_seed || '', tone: 'warn', okText: 'تنفيذ القرعة والتوزيع' });
      if (!seed) return;
    } else {
      const ok = await uiConfirm({ title: 'توزيع وحدات المصيف بالأسبقية', msg: 'التوزيع يُجرى مرة واحدة ولا يُعاد. هل أنت متأكد من المتابعة؟', tone: 'warn', okText: 'تنفيذ التوزيع' });
      if (!ok) return;
    }
    sumCall(b, 'SUM_ALLOCATE', { ...sid(), seed }, r => `اتوزّع ✓ ${r.result.accepted} مقبول و${r.result.reserve} احتياطي`); });
  on('sumClose', async b => {
    const ok = await uiConfirm({ title: 'إقفال موسم المصيف', msg: 'سيتم تسجيل دعم النقابة في سجل المزايا وقيد مستحقات ملاك الوحدات محاسبياً. هل تود المتابعة؟', tone: 'warn', okText: 'إقفال الموسم' });
    if (ok) sumCall(b, 'SUM_CLOSE', sid(), r => `اتقفل ✓ — ${r.result.benefits} ميزة دعم و${r.result.owner_entries} قيد استحقاق`);
  });
  on('sumCancelAll', async b => {
    const ok = await uiConfirm({ title: 'إلغاء موسم المصيف بالكامل', msg: 'سيتم إلغاء الموسم ورد كافة المبالغ المحصّلة بالكامل. هل أنت متأكد؟', tone: 'bad', okText: 'إلغاء الموسم' });
    if (ok) sumCall(b, 'SUM_SET_STATUS', { ...sid(), status: 'ملغى' }, () => 'اتلغى الموسم');
  });
  on('sumPay', async b => {
    const amt = await uiPrompt({ title: 'تحصيل اشتراك المصيف', msg: 'أدخل المبلغ المحصّل لإصدار سند قبض رسمي:', label: 'المبلغ المحصّل (ج.م)', kind: 'amount', value: b.dataset.rest, okText: 'تحصيل وإصدار إيصال' });
    if (!amt) return;
    sumCall(b, 'SUM_PAY', { applicationId: b.dataset.id, amount: amt }, r => 'اتحصّل — إيصال ' + r.receipt_no);
  });
  on('sumApol', async b => {
    const reason = await uiPrompt({ title: 'تسجيل اعتذار عضو عن المصيف', msg: 'أدخل سبب الاعتذار لحساب المردود وتصعيد الاحتياطي:', label: 'سبب الاعتذار (إجباري)', tone: 'warn', okText: 'تسجيل الاعتذار' });
    if (!reason) return;
    sumCall(b, 'SUM_APOLOGIZE', { applicationId: b.dataset.id, reason }, r => +r.refund ? 'اتسجل — مردود ' + r.refund : 'اتسجل الاعتذار');
  });
  on('sumHand', b => { const k = b.dataset.k;
    openModal(`<h3>محضر ${k} الوحدة</h3><form id="hof"><label class="f"><span>حالة الوحدة</span><textarea class="input" name="condition" rows="2" placeholder="سليمة / ملاحظات العفش والأجهزة"></textarea></label>
      ${k === 'استلام' ? '<label class="f"><span>قيمة التلفيات (تُخصم من التأمين)</span><input class="input" name="damages" inputmode="decimal" value="0"></label>' : '<div class="muted">هيتحصّل التأمين بإيصال ويُرد عند الاستلام.</div>'}
      <label class="f"><span>ملاحظات</span><input class="input" name="notes"></label>
      <div id="ferr"></div><div class="acts"><button class="btn" type="submit">تسجيل</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`, () => {
      $('#modal [data-close]').onclick = closeModal;
      $('#hof').onsubmit = async e => { e.preventDefault();
        const r = await busy(e.target.querySelector('[type=submit]'), () => call('SUM_HANDOVER', { applicationId: b.dataset.id, kind: k, ...formData(e.target) }));
        if (!r.success) { $('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
        closeModal(); const x = r.result;
        toast(k === 'تسليم' ? (+x.deposit ? `اتسلّمت — تأمين ${x.deposit} إيصال ${x.receipt_no}` : 'اتسلّمت ✓') : `اتسلّمت — خصم ${x.deducted} ورد ${x.returned}${+x.uncovered ? ' · غير مغطى ' + x.uncovered : ''}`); render(); };
    }); });

  // ── المنح ──
  const gaf = $('#gaf');
  if (gaf) {
    const sync = () => {
      const t = (S.grtTypes || []).find(x => x.code === gaf.type.value);
      $('#gother').hidden = gaf.who.value !== 'other';
      const rel = gaf.who.value === 'other' ? gaf.subject_relation.value : (gaf.who.selectedOptions[0]?.dataset.rel || 'العضو');
      const calc = calcGrantRate(t, rel, !!S.grtIsBoard);
      const ab = $('#grtAmtBox');
      if (ab) ab.innerHTML = calc ? `<div class="alert ok" style="margin:0">💰 <b>المبلغ المقرر لهذه الحالة: ${money(calc.amount)} ج.م</b></div>` : '';
      if (t) grtReqDocs(t.code, rel).then(docs => { const g = $('#gdocs'); if (g) g.innerHTML = grtDocsGuideHTML(docs, t.deadline_days); });
    };
    gaf.onchange = sync; sync();
    gaf.onsubmit = async e => { e.preventDefault(); const d = formData(gaf);
      const p = { type: d.type, event_date: d.event_date, notes: d.notes };
      if (d.who === 'other') Object.assign(p, { subject_name: d.subject_name, subject_relation: d.subject_relation });
      else if (d.who !== 'self') p.family_member_id = d.who;
      const r = await busy(gaf.querySelector('[type=submit]'), () => call('GRT_APPLY', p));
      if (!r.success) { $('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
      toast('اتقدّم الطلب ✓ رقم ' + r.request.req_no); render(); };
  }
  app.querySelectorAll('[data-gst]').forEach(b => b.onclick = () => { S.grtF = { status: b.dataset.gst || undefined }; render(); });
  on('grtRepPrint', () => printDoc(grantsRegisterReportHTML(S.grtList)));
  const grtDo = async (b, action, extra, msg) => { const r = await busy(b, () => call(action, extra)); if (!r.success) return toast(r.message, true); toast(msg); render(); };
  on('grtCancel', async b => {
    const ok = await uiConfirm({ title: 'إلغاء طلب المنحة', msg: 'هل تود إلغاء طلب المنحة المقدّم؟', tone: 'bad', okText: 'إلغاء الطلب' });
    if (ok) grtDo(b, 'GRT_CANCEL_MY', { requestId: b.dataset.id }, 'اتلغى الطلب');
  });
  app.querySelectorAll('form[data-docs]').forEach(f => f.onsubmit = e => { e.preventDefault();
    const g = S.grtList.find(x => x.id === f.dataset.docs);
    const docs = g.docs.map((d, i) => ({ ...d, received: f.querySelector(`[name=d${i}]`).checked }));
    grtDo(f.querySelector('button'), 'GRT_REVIEW', { requestId: g.id, docs }, 'اتحفظت المراجعة ✓'); });
  on('grtApprove', async b => { await loadDecs();
    openModal(`<h3>اعتماد المنحة</h3><form id="gdf"><label class="f"><span>المبلغ</span><input class="input" name="amount" inputmode="decimal" value="${esc(b.dataset.amt)}"></label>
      <label class="f"><span>استثناء: موافقة رئيس المجلس (لو المبلغ غير المقرر)</span><input class="input" name="exception_note" placeholder="مثلاً: موافقة رئيس المجلس بتاريخ …"></label>
      <label class="f"><span>أو قرار المجلس</span><select class="input" name="decision_id"><option value="">—</option>${(S.decOpts || []).map(d => `<option value="${d.id}">${esc(d.decision_no)} — ${esc(d.text.slice(0, 50))}</option>`).join('')}</select></label>
      <div id="ferr"></div><div class="acts"><button class="btn" type="submit">اعتماد</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`, () => {
      $('#modal [data-close]').onclick = closeModal;
      $('#gdf').onsubmit = async e => { e.preventDefault();
        const r = await busy(e.target.querySelector('[type=submit]'), () => call('GRT_DECIDE', { requestId: b.dataset.id, approve: true, ...formData(e.target) }));
        if (!r.success) { $('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
        closeModal(); toast('اتعتمد ✓ — جاهز للصرف من أمين الصندوق'); render(); }; }); });
  on('grtReject', async b => {
    const reason = await uiPrompt({ title: 'رفض طلب المنحة الاجتماعية', msg: 'أدخل سبب رفض الطلب ليُثبت في سجل العضو:', label: 'سبب الرفض (إجباري)', tone: 'bad', okText: 'تأكيد الرفض' });
    if (!reason) return;
    grtDo(b, 'GRT_DECIDE', { requestId: b.dataset.id, approve: false, reason }, 'اترفض');
  });
  const openGrantChequeModal = async gid => {
    const g = [...(S.grtList || []), ...((S.payReqs && S.payReqs.approvedGrants) || [])].find(x => x.id === gid);
    if (!g) return;
    let nextNo = S.payReqs && S.payReqs.nextChequeNo;
    if (!nextNo) { const nx = await call('FIN_NEXT_CHEQUE'); if (nx.success) nextNo = nx.next_no; }
    openModal(issueChequeModalHTML({
      refNo: g.req_no, payee: g.person?.full_name || g.subject_name || '—', amount: g.amount,
      debitLabel: `${g.expense_account || '5200'} — ${g.type_name}`, nextNo, allowDecision: false
    }), m => {
      m.querySelector('[data-close]').onclick = closeModal;
      m.querySelector('#ichqf').onsubmit = async e => {
        e.preventDefault();
        const d = formData(e.target);
        const r = await busy(e.target.querySelector('[type=submit]'), () => call('GRT_PAY', { requestId: g.id, cheque_no: d.cheque_no, date: d.date }));
        if (!r.success) { m.querySelector('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
        closeModal();
        const cid = r.request && r.request.cheque && r.request.cheque.id;
        toast('اتستخرج الشيك واترحّل القيد واتسجّل في المزايا ✓');
        if (cid) location.hash = '#/cheque/' + cid; else render();
      };
    });
  };
  on('grtPay', b => openGrantChequeModal(b.dataset.id));
  app.querySelectorAll('[data-grtissue]').forEach(b => b.onclick = () => openGrantChequeModal(b.dataset.grtissue));

  const openStaffGrantModal = async () => {
    if (!S.grtTypes) { const r = await call('GRT_TYPES'); if (r.success) S.grtTypes = r.items; }
    await loadDecs();
    openModal(staffGrantForm(), m => {
      m.querySelector('[data-close]').onclick = closeModal;
      const f = m.querySelector('#sgf'), qIn = m.querySelector('#sgMemQ'), lst = m.querySelector('#sgMemList');
      const pidIn = m.querySelector('#sgPid'), jobIn = m.querySelector('#sgJob'), picked = m.querySelector('#sgPicked');
      const whoSel = m.querySelector('#sgWho'), otherBox = m.querySelector('#sgOther');
      const typeSel = m.querySelector('#sgType'), docsBoxEl = m.querySelector('#sgDocsBox'), rateHint = m.querySelector('#sgRateHint');
      let curMem = null, tmr = null;
      const renderMemCard = mem => {
        curMem = mem;
        if (!mem) { pidIn.value = ''; jobIn.value = ''; picked.innerHTML = ''; return; }
        pidIn.value = mem.id; jobIn.value = mem.job_id || '';
        picked.innerHTML = `<div class="mpicked">
          <div><b>👤 ${esc(mem.full_name)}</b> <small class="muted">(${esc(mem.job_id || 'بدون رقم وظيفي')})</small>
            <div class="muted">${esc(mem.workplace || '—')} · ${esc(mem.union_org || '—')} · ${esc(mem.member_state || '—')}</div></div>
          <span class="pill ${mem.eligible ? 'ok' : 'bad'}">${mem.eligible ? '✓ مستحق للمنح' : '⚠️ غير مستحق حالياً'}</span>
        </div>`;
        const famOpts = (mem.family || []).map(fm => `<option value="${fm.id}" data-rel="${esc(fm.relation)}">${esc(fm.full_name)} (${esc(fm.relation)})</option>`).join('');
        whoSel.innerHTML = `<option value="self">العضو نفسه / وفاة العضو (${esc(mem.full_name)})</option>${famOpts}<option value="other">فرد أسرة آخر (إدخال يدوي)</option>`;
        syncGrantUI();
      };
      const syncGrantUI = () => {
        const t = (S.grtTypes || []).find(x => x.code === typeSel.value);
        otherBox.hidden = whoSel.value !== 'other';
        let rel = 'العضو';
        if (whoSel.value === 'other') rel = f.subject_relation.value;
        else if (whoSel.value !== 'self') rel = whoSel.selectedOptions[0]?.dataset.rel || '';
        let amt = t ? t.amount : null;
        if (t && Array.isArray(t.rates) && t.rates.length) {
          const rMatch = t.rates.find(rt => rt.relation === rel) || t.rates.find(rt => !rt.relation);
          if (rMatch) amt = rMatch.amount;
        }
        rateHint.textContent = amt ? `الفئة المقررة: ${Number(amt).toLocaleString('ar-EG')} ج.م` : 'يحدده المجلس';
        if (!t) { docsBoxEl.innerHTML = ''; return; }
        grtReqDocs(t.code, rel, pidIn.value).then(docs => {
          docsBoxEl.innerHTML = `<div class="grt-guide"><b>📋 تعليمات المستندات المطلوبة${t.deadline_days ? ` <small>(خلال ${numAr(t.deadline_days)} يوماً من الواقعة)</small>` : ''}</b>
            <div class="muted" style="font-size:12px;margin:2px 0 4px">ألغِ علامة أي مستند لم يُستلم بعد:</div>
            ${docs.map(dn => `<label class="row" style="gap:8px;padding:4px 0;cursor:pointer"><input type="checkbox" data-sgdoc="${esc(dn)}" checked> <span>${esc(dn)}</span></label>`).join('')}</div>`;
        });
      };
      qIn.oninput = () => {
        clearTimeout(tmr);
        const q = qIn.value.trim();
        if (q.length < 2) { lst.hidden = true; return; }
        tmr = setTimeout(async () => {
          const r = await call('FIN_MEMBER_LOOKUP', { q, date: f.event_date.value });
          const items = (r.success && r.items) || [];
          if (!items.length) { lst.innerHTML = '<div class="mlookup-item"><small>لا يوجد عضو مطابق</small></div>'; lst.hidden = false; return; }
          lst.innerHTML = items.map((x, idx) => `<div class="mlookup-item" data-midx="${idx}">
            <b>${esc(x.full_name)}</b> <span class="pill ${x.eligible ? 'ok' : 'warn'}" style="float:left">${x.eligible ? 'مستحق' : esc(x.union_org || 'غير مستحق')}</span>
            <small>رقم وظيفي: ${esc(x.job_id || '—')} · ${esc(x.workplace || '—')} · أسرة مسجّلة: ${numAr((x.family || []).length)}</small>
          </div>`).join('');
          lst.hidden = false;
          lst.querySelectorAll('[data-midx]').forEach(el => el.onclick = () => {
            const pickedMem = items[+el.dataset.midx];
            qIn.value = pickedMem.full_name;
            lst.hidden = true;
            renderMemCard(pickedMem);
          });
        }, 220);
      };
      f.event_date.addEventListener('change', async () => {
        if (curMem && curMem.job_id) {
          const r = await call('FIN_MEMBER_LOOKUP', { q: curMem.job_id, date: f.event_date.value });
          const hit = (r.items || []).find(x => x.id === curMem.id);
          if (hit) renderMemCard(hit);
        }
      });
      typeSel.onchange = syncGrantUI;
      whoSel.onchange = syncGrantUI;
      f.subject_relation.onchange = syncGrantUI;
      const expChk = m.querySelector('#sgExpress'), expBox = m.querySelector('#sgExpressBox'), subBtn = m.querySelector('#sgSubmitBtn'), chqNoIn = m.querySelector('#sgChqNo');
      if (expChk && expBox) {
        expChk.onchange = async () => {
          expBox.hidden = !expChk.checked;
          if (subBtn) subBtn.textContent = expChk.checked ? '⚡ إنشاء واعتماد وإصدار الشيك الآن' : '📥 تسجيل طلب استخراج المنحة';
          if (expChk.checked && chqNoIn && !chqNoIn.value) {
            const br = await call('BANK_BOOKS');
            const actBk = br.success && (br.items || []).find(b => b.status === 'نشط' && b.next_no);
            if (actBk) chqNoIn.value = actBk.next_no;
          }
        };
      }
      syncGrantUI();
      f.onsubmit = async e => {
        e.preventDefault();
        if (!pidIn.value && !qIn.value.trim()) {
          m.querySelector('#ferr').innerHTML = '<div class="alert bad">اختر العضو أولاً من مربع البحث بالاسم أو الرقم الوظيفي.</div>';
          return;
        }
        const d = formData(f);
        const isExp = !!(expChk && expChk.checked);
        if (isExp && !String(d.cheque_no || '').trim()) {
          m.querySelector('#ferr').innerHTML = '<div class="alert bad">أدخل رقم الشيك البنكي لإتمام الصرف الفوري.</div>';
          return;
        }
        const docs = [...f.querySelectorAll('[data-sgdoc]')].map(ch => ({ name: ch.dataset.sgdoc, received: ch.checked }));
        const payload = {
          personId: pidIn.value || undefined,
          jobId: !pidIn.value ? qIn.value.trim() : undefined,
          type: d.type,
          event_date: d.event_date,
          decision_id: d.decision_id || undefined,
          notes: d.notes || undefined,
          staff_verified: isExp ? true : f.staff_verified.checked,
          docs
        };
        if (d.who === 'self') payload.subject_relation = 'العضو';
        else if (d.who === 'other') { payload.subject_name = d.subject_name; payload.subject_relation = d.subject_relation; }
        else payload.family_member_id = d.who;

        const btn = f.querySelector('[type=submit]');
        const r = await busy(btn, async () => {
          const r1 = await call('GRT_APPLY', payload);
          if (!r1.success) return r1;
          if (!isExp) return r1;
          const reqId = r1.request.id;
          const decP = { requestId: reqId, approve: true, decision_id: d.decision_id || undefined };
          if (String(d.override_amount || '').trim()) { decP.amount = d.override_amount; decP.exception_note = d.exception_note || 'موافقة الإدارة'; }
          const r2 = await call('GRT_DECIDE', decP);
          if (!r2.success) return { success: false, message: `تم إنشاء الطلب (${r1.request.req_no}) لكن تعذر الاعتماد: ${r2.message}` };
          const r3 = await call('GRT_PAY', { requestId: reqId, cheque_no: d.cheque_no, date: d.pay_date || undefined });
          if (!r3.success) return { success: false, message: `تم إنشاء واعتماد الطلب (${r1.request.req_no}) لكن تعذر إصدار الشيك: ${r3.message}` };
          return { success: true, express: true, request: r3.request || r2.request || r1.request, cheque_id: r3.cheque_id || (r3.request && r3.request.cheque_id) };
        });
        if (!r.success) { m.querySelector('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }

        if (r.express) {
          const g = r.request, cid = r.cheque_id || (g && g.cheque && g.cheque.id);
          toast(`تم الإنشاء والاعتماد وصرف الشيك بنجاح ✓`);
          openModal(`<h3>✅ تم إنشاء واعتماد وصرف المنحة بنجاح</h3>
            <div class="alert ok" style="margin-bottom:10px">رقم الطلب: <b>${esc(g.req_no)}</b> · القيمة المصروفة: <b>${money(g.amount)} ج.م</b> · تم ترحيل القيد المحاسبي وتسجيل الميزة في سجل العضو تلقائياً.</div>
            <div style="display:grid;gap:8px">
              <button class="btn gold block" type="button" id="sgPrtReq">🖨️ طباعة طلب المنحة (استمارة العضو للتوقيع)</button>
              ${cid ? '<button class="btn block" type="button" id="sgPrtVch">🖨️ طباعة سند صرف الشيك المالي</button>' : ''}
              ${cid ? `<a class="btn sec block" href="#/cheque/${cid}" id="sgOpenChq" style="text-align:center;text-decoration:none">🧾 فتح صفحة الشيك</a>` : ''}
            </div>
            <div class="acts"><button class="btn sec" type="button" data-close>إغلاق</button></div>`, sm => {
            sm.querySelector('[data-close]').onclick = () => { closeModal(); render(); };
            const pr = sm.querySelector('#sgPrtReq');
            if (pr) pr.onclick = () => printDoc(grantRequestHTML(g));
            const pv = sm.querySelector('#sgPrtVch');
            if (pv && cid) pv.onclick = async () => {
              const cr = await busy(pv, () => call('FIN_CHEQUE', { id: cid }));
              if (!cr.success || !cr.cheque) return toast(cr.message || 'تعذر تحميل الشيك', true);
              printDoc(voucherHTML(cr.cheque));
            };
            const oc = sm.querySelector('#sgOpenChq');
            if (oc) oc.onclick = () => closeModal();
          });
          return;
        }

        closeModal();
        toast(`اتسجّل طلب المنحة ${r.request.req_no} (${r.request.status}) ✓`);
        if (location.hash.startsWith('#/grantsadmin') || location.hash.startsWith('#/payreqs')) render();
        else location.hash = '#/grantsadmin';
      };
    }, 'lg');
  };
  on('grtStaffNew', openStaffGrantModal);
  on('grtProxy', openStaffGrantModal);
  on('grtRate', async b => { await loadDecs();
    const today = todayEg();
    openModal(`<h3>⚙️ إضافة / تعديل فئة ومبلغ منحة</h3><form id="grf">
      <div class="grid2">
        <label class="f"><span>نوع المنحة</span><select class="input" name="type">${(S.grtTypes || []).map(t => `<option value="${t.code}">${esc(t.name)}</option>`).join('')}</select></label>
        <label class="f"><span>المبلغ (ج.م)</span><input class="input" name="amount" inputmode="decimal" required placeholder="مثال: 500 أو 1000"></label>
      </div>
      <div class="grid2">
        <label class="f"><span>الفئة / صلة القرابة</span><select class="input" name="relation"><option value="">الكل (الدرجة الأولى / الافتراضي)</option>${options(['العضو', 'زوج', 'زوجة', 'أب', 'أم', 'ابن', 'ابنة', 'عضو مجلس إدارة'], '', false)}</select></label>
        <label class="f"><span>يسري من تاريخ</span><input class="input" type="date" name="valid_from" value="${today}"></label>
      </div>
      <div class="grid2">
        <label class="f"><span>قرار المجلس (اختياري)</span><select class="input" name="decision_id"><option value="">— لائحي —</option>${(S.decOpts || []).map(d => `<option value="${d.id}">${esc(d.decision_no)}</option>`).join('')}</select></label>
        <label class="f"><span>ملاحظات / سند اللائحة</span><input class="input" name="notes" placeholder="مثال: لائحة الدورة الحالية"></label>
      </div>
      <div id="ferr"></div><div class="acts"><button class="btn gold" type="submit">💾 حفظ الفئة</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`, () => {
      $('#modal [data-close]').onclick = closeModal;
      $('#grf').onsubmit = async e => { e.preventDefault();
        const r = await busy(e.target.querySelector('[type=submit]'), () => call('GRT_SET_RATE', formData(e.target)));
        if (!r.success) { $('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
        closeModal(); toast('تم حفظ فئة المنحة ✓'); render(); }; }); });
  app.querySelectorAll('[data-grtdel]').forEach(b => b.onclick = async () => {
    const ok = await uiConfirm({ title: 'حذف فئة منحة', msg: 'هل تريد حذف هذه الفئة من جدول اللائحة؟ (لا يؤثر على المنح المصروفة سابقاً).', tone: 'bad', okText: 'حذف الفئة' });
    if (!ok) return;
    const r = await busy(b, () => call('GRT_DEL_RATE', { id: b.dataset.grtdel }));
    if (!r.success) return toast(r.message, true);
    toast('تم حذف الفئة ✓'); render();
  });

  // ── الأجهزة ──
  const devDo = async (b, action, extra, msg) => { const r = await busy(b, () => call(action, extra)); if (!r.success) return toast(r.message, true); toast(msg); render(); };
  app.querySelectorAll('form[data-devorder]').forEach(f => f.onsubmit = e => { e.preventDefault();
    devDo(f.querySelector('button'), 'DEV_ORDER', { itemId: f.dataset.devorder, ...formData(f) }, 'اتسجل الحجز ✓ — المسئول هيأكد معاك'); });
  on('devCancel', async b => {
    const ok = await uiConfirm({ title: 'إلغاء حجز العرض / الجهاز', msg: 'هل تود إلغاء حجزك من هذا العرض؟', tone: 'bad', okText: 'إلغاء الحجز' });
    if (ok) devDo(b, 'DEV_CANCEL_MY', { orderId: b.dataset.id }, 'اتلغى');
  });
  const reloadOrders = async () => { if (S.devOffer) { const r = await call('DEV_ORDERS', { offerId: S.devOffer.id }); S.devOrders = r.success ? r.items : []; } };
  on('devOrders', async b => { S.devOffer = S.devOffers.find(o => o.id === b.dataset.id); await reloadOrders(); render(); });
  const devFormOpen = o => openModal(devOfferForm(o), () => {
    $('#modal [data-close]').onclick = closeModal;
    $('#dof').onsubmit = async e => { e.preventDefault(); const d = formData(e.target);
      const items = d.items.split('\n').map(x => x.split('|').map(y => y.trim())).filter(x => x[0]).map(x => ({ name: x[0], offer_price: x[1], market_price: x[2],
        max_months: x[3], stock: x[4], notes: x[5] }));
      const r = await busy(e.target.querySelector('[type=submit]'), () => call('DEV_SAVE', { offer: { ...d, id: o && o.id, items } }));
      if (!r.success) { $('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
      closeModal(); toast('اتحفظ ✓'); render(); }; });
  on('devNew', () => devFormOpen(null));
  on('devEdit', b => devFormOpen(S.devOffers.find(o => o.id === b.dataset.id)));
  on('devStatus', b => devDo(b, 'DEV_SET_STATUS', { offerId: b.dataset.id, status: b.dataset.s }, 'اتغيرت الحالة ✓'));
  on('devDecide', async b => { let reason = '';
    if (b.dataset.s === 'مرفوض') {
      reason = await uiPrompt({ title: 'رفض طلب حجز جهاز / عرض', msg: 'أدخل سبب رفض الطلب:', label: 'سبب الرفض (إجباري)', tone: 'bad', okText: 'تأكيد الرفض' });
      if (!reason) return;
    }
    const r = await busy(b, () => call('DEV_DECIDE', { orderId: b.dataset.id, status: b.dataset.s, reason }));
    if (!r.success) return toast(r.message, true); toast('اتحدّث ✓'); await reloadOrders(); render(); });

  // ── التقارير ومركز التقارير المؤسسية ──
  const repf = $('#repf');
  if (repf) repf.onsubmit = e => { e.preventDefault(); S.repYear = repf.year.value; render(); };
  on('repPrint', () => printDoc(comprehensiveReportHTML()));

  const printSettlementById = async id => {
    const [r] = await Promise.all([
      call('REP_SETTLEMENT', { id }),
      !S.gov?.term?.seats?.length ? call('GOV_OVERVIEW').then(g => { if (g.success) S.gov = g; }) : null,
    ]);
    if (!r.success || !r.settlement) return toast(r.message || 'تعذر تحميل بيانات التسوية', true);
    printDoc(settlementReportHTML(r.settlement));
  };
  app.querySelectorAll('[data-stlprt]').forEach(b => b.onclick = ev => { ev.stopPropagation(); printSettlementById(b.dataset.stlprt); });

  on('stlRepPick', async b => {
    const r = await busy(b, () => call('REP_SETTLEMENT', {}));
    if (!r.success) return toast(r.message, true);
    const list = r.items || [];
    if (!list.length) return uiAlert({ title: 'لا توجد تسويات مسجّلة', msg: 'لم تُسجّل أي تسوية سلفة أو عهدة حتى الآن. يمكنك إنشاء تسوية جديدة من شاشة التسويات والعُهد المفتوحة.', tone: 'warn' });
    openModal(`<h3>🧾 طباعة تقرير وكشف تسوية سلفة عهدة</h3>
      
      <form id="stlrpf">
        <label class="f"><span>سجل التسويات المسجّلة (${numAr(list.length)})</span>
          <select class="input" name="id">${list.map(s => `<option value="${s.id}">${dt(s.settle_date)} — ${esc(s.payee_name || '—')} — ${s.cheques_count > 1 ? `مجمّعة (${numAr(s.cheques_count)} شيكات: ${esc(s.cheques_nos)})` : `شيك ${esc(s.cheques_nos)}`} — مصروف ${money(s.spent)} [${esc(s.status)}]</option>`).join('')}</select>
        </label>
        <div class="acts"><button class="btn gold" type="submit">🖨️ عرض وطباعة كشف التسوية (A4)</button><button class="btn sec" type="button" data-close>إلغاء</button></div>
      </form>`, m => {
      m.querySelector('[data-close]').onclick = closeModal;
      m.querySelector('#stlrpf').onsubmit = async e => {
        e.preventDefault();
        const id = e.target.id.value;
        await busy(e.target.querySelector('[type=submit]'), () => printSettlementById(id));
      };
    });
  });

  on('opsRepOpen', () => {
    const yr = (S.rep && S.rep.year) || new Date().getFullYear();
    const defFrom = (S.finP && S.finP.from) || `${yr}-01-01`;
    const defTo = (S.finP && S.finP.to) || todayEg();
    const defAcc = location.hash.startsWith('#/ledger/1101') ? '1101' : '1102';
    openModal(`<h3>🏦 استخراج كشف حساب العمليات والشيكات</h3>
      
      <form id="opsrf">
        <label class="f"><span>نطاق الحساب المالي</span>
          <select class="input" name="account">
            <option value="1102" ${defAcc === '1102' ? 'selected' : ''}>1102 — البنك (الحساب الجاري للجنة النقابية)</option>
            <option value="1101" ${defAcc === '1101' ? 'selected' : ''}>1101 — خزينة اللجنة النقابية (النقدية بالصندوق)</option>
            <option value="ALL">مجمّع — البنك والخزينة معاً (1101 + 1102)</option>
          </select>
        </label>
        <div class="grid2">
          <label class="f"><span>من تاريخ</span><input class="input" type="date" name="from" value="${esc(defFrom)}" required></label>
          <label class="f"><span>إلى تاريخ</span><input class="input" type="date" name="to" value="${esc(defTo)}" required></label>
        </div>
        <div id="ferr"></div>
        <div class="acts"><button class="btn gold" type="submit">🖨️ استخراج الكشف الرسمي (A4)</button><button class="btn sec" type="button" data-close>إلغاء</button></div>
      </form>`, m => {
      m.querySelector('[data-close]').onclick = closeModal;
      m.querySelector('#opsrf').onsubmit = async e => {
        e.preventDefault();
        const d = formData(e.target);
        const r = await busy(e.target.querySelector('[type=submit]'), () => call('REP_OPS_STATEMENT', d));
        if (!r.success) { m.querySelector('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
        printDoc(operationsAndChequesReportHTML(r.report), { landscape: true });
      };
    });
  });

  on('gaUpdEdit', () => openModal(`<h3>🗓️ آخر تحديث لكشف الجمعية العمومية</h3><form id="gauf"><label class="f"><span>التاريخ</span><input class="input" type="date" name="date" value="${esc(S.gaUpd || todayEg())}" required></label><div id="ferr"></div>
    <div class="acts"><button class="btn gold" type="submit">💾 حفظ</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`, () => {
    $('#gauf').onsubmit = async e => { e.preventDefault();
      const r = await busy(e.target.querySelector('[type=submit]'), () => call('GA_LASTUPD_SET', { date: e.target.date.value }));
      if (!r.success) { $('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
      S.gaUpd = r.date; closeModal(); toast('اتحفظ ✓'); render(); };
  }));
  on('gaRepPrint', async b => {
    const r = await busy(b, () => call('REP_MEMBERS', { union_org: 'النقابة العامة', member_state: 'نشط' })); if (!r.success) return toast(r.message, true);
    const lu = await call('GA_LASTUPD_GET'); S.gaUpd = lu.success ? lu.date : null;
    S.gaData = (r.report && r.report.items) || []; printDoc(gaPrintHTML(), { landscape: false });
  });

  on('hubPackLog', async b => {
    const r = await busy(b, () => call('REP_PACK_LIST'));
    if (!r.success) return toast(r.message, true);
    const nm = k => (PACK_SECTIONS.find(x => x[0] === k) || [k, k])[1];
    const items = r.items || [];
    openModal(`<h3>🗂️ سجل حزم التقارير الصادرة</h3>
      <div class="gtw"><table class="bt"><thead><tr><th>رقم الحزمة</th><th>الجهة</th><th>المرسل إليها</th><th>السنة</th><th>الأقسام</th><th>أصدرها</th><th>تاريخ الإصدار</th></tr></thead><tbody>
      ${items.map(x => `<tr><td><b class="dt">${esc(x.pack_no)}</b></td><td>${esc(x.audience)}</td><td>${esc(x.addressee || '—')}</td><td class="c">${esc(x.year || '—')}</td>
        <td style="white-space:normal;font-size:12px">${PACK_SECTIONS.filter(([k]) => (x.sections || []).includes(k)).map(([k]) => esc(nm(k))).join('، ')}</td><td>${esc(x.issued_by || '')}</td><td>${dt(String(x.issued_at || '').slice(0, 10))}</td></tr>`).join('')
        || '<tr><td colspan="7" class="c">لم تصدر أي حزمة بعد</td></tr>'}</tbody></table></div>
      <div class="acts"><button class="btn sec" type="button" data-close>إغلاق</button></div>`, m => { m.querySelector('[data-close]').onclick = closeModal; });
  });
  on('hubPack', () => {
    const yr = (S.rep && S.rep.year) || new Date().getFullYear();
    const aud = Object.keys(PACK_PRESETS);
    openModal(`<h3>📦 حزمة التقارير حسب الجهة</h3>
      <form id="packf">
        <div class="grid2">
          <label class="f"><span>الجهة</span><select class="input" name="audience" id="packAud">${aud.map(a => `<option>${esc(a)}</option>`).join('')}<option>مخصص</option></select></label>
          <label class="f"><span>السنة المالية</span><input class="input" name="year" inputmode="numeric" value="${esc(yr)}" required></label>
        </div>
        <label class="f"><span>اسم الجهة المرسل إليها (اختياري)</span><input class="input" name="addressee" placeholder="مثال: مديرية القوى العاملة بالدقهلية"></label>
        <div class="f"><span>الأقسام</span><div class="pack-secs">${PACK_SECTIONS.map(([k, t]) => `<label><input type="checkbox" name="sec" value="${k}"> ${esc(t)}</label>`).join('')}</div></div>
        <label class="f"><span>ملاحظات الغلاف (اختياري)</span><input class="input" name="notes"></label>
        <div id="ferr"></div>
        <div class="acts"><button class="btn gold" type="submit">🖨️ إصدار الحزمة</button><button class="btn sec" type="button" data-close>إلغاء</button></div>
      </form>`, m => {
      const f = m.querySelector('#packf');
      const apply = () => { const pre = PACK_PRESETS[f.audience.value]; if (pre) f.querySelectorAll('[name=sec]').forEach(c => { c.checked = pre.includes(c.value); }); };
      f.audience.onchange = apply; apply();
      m.querySelector('[data-close]').onclick = closeModal;
      f.onsubmit = async e => {
        e.preventDefault();
        const secs = [...f.querySelectorAll('[name=sec]:checked')].map(c => c.value);
        const err = msg => { m.querySelector('#ferr').innerHTML = `<div class="alert bad">${esc(msg)}</div>`; };
        if (!secs.length) return err('اختر قسماً واحداً على الأقل.');
        const btn = f.querySelector('[type=submit]');
        const html = await busy(btn, async () => {
          const iss = await call('REP_PACK_ISSUE', { audience: f.audience.value, year: f.year.value, addressee: f.addressee.value, notes: f.notes.value, sections: secs });
          if (!iss.success) { err(iss.message); return null; }
          try { return await buildReportPack({ ...iss, audience: f.audience.value, year: +f.year.value, addressee: f.addressee.value, notes: f.notes.value, order: secs }); }
          catch (x) { err('تعذّر تجهيز قسم: ' + x.message); return null; }
        });
        if (html) { closeModal(); printDoc(html); }
      };
    });
  });
  on('hubFsPrint', async b => {
    const yr = (S.rep && S.rep.year) || new Date().getFullYear();
    const [t, a] = await busy(b, () => Promise.all([
      call('FIN_TRIAL_BALANCE', { from: `${yr}-01-01`, to: S.rep && S.rep.year ? `${yr}-12-31` : todayEg() }),
      S.accts ? null : call('FIN_ACCOUNTS')
    ]));
    if (!t.success) return toast(t.message, true);
    S.trial = t; if (a && a.success) S.accts = a.items;
    printDoc(financialStatementsReportHTML(t));
  });
  on('hubTbPrint', async b => {
    const yr = (S.rep && S.rep.year) || new Date().getFullYear();
    const t = await busy(b, () => call('FIN_TRIAL_BALANCE', { from: `${yr}-01-01`, to: S.rep && S.rep.year ? `${yr}-12-31` : todayEg() }));
    if (!t.success) return toast(t.message, true);
    S.trial = t; printDoc(trialBalanceReportHTML(t));
  });
  on('hubBudPrint', async b => {
    const yr = (S.rep && S.rep.year) || new Date().getFullYear();
    const r = await busy(b, () => call('REP_BUDGET', { year: String(yr) }));
    if (!r.success) return toast(r.message, true);
    S.bud = r.report; printDoc(budgetReportHTML(r.report));
  });
  on('hubBankPrint', async b => {
    const r = await busy(b, () => call('BANK_RECON', {}));
    if (!r.success) return toast(r.message, true);
    S.recon = r.recon; printDoc(bankReconReportHTML(r.recon));
  });
  on('hubTripPick', async b => {
    const r = await busy(b, () => call('ACT_LIST', { all: true }));
    if (!r.success) return toast(r.message, true);
    const acts = r.items || [];
    if (!acts.length) return uiAlert({ title: 'لا توجد رحلات أو أنشطة مسجّلة', msg: 'لم يُسجّل أي نشاط أو رحلة بعد. يمكنك إضافة رحلة جديدة من قسم الأنشطة والرحلات.', tone: 'warn' });
    openModal(`<h3>🚌 استخراج كشوف حجز الرحلات والمشتركين والدفع</h3>
      
      <form id="trprpf">
        <label class="f"><span>الرحلة / النشاط (${numAr(acts.length)})</span>
          <select class="input" name="id">${acts.map(a => `<option value="${a.id}">${esc(a.title)} — ${dt(a.start_date)} (${esc(a.status)})</option>`).join('')}</select>
        </label>
        <label class="f"><span>نوع الكشف المطلوب</span>
          <select class="input" name="mode">
            <option value="full">🎫 الكشف الشامل للمشتركين والتحصيل المالي وأرقام الإيصالات</option>
            <option value="bus">🚌 كشف تسكين مقاعد الأتوبيس وتفقد المشرف (ذهاباً وعودةً)</option>
            <option value="unpaid">⚠️ كشف متابعة تحصيل المبالغ المتأخرة قبل الرحلة</option>
          </select>
        </label>
        <div id="ferr"></div>
        <div class="acts"><button class="btn gold" type="submit">🖨️ عرض وطباعة الكشف (A4)</button><button class="btn sec" type="button" data-close>إلغاء</button></div>
      </form>`, m => {
      m.querySelector('[data-close]').onclick = closeModal;
      m.querySelector('#trprpf').onsubmit = async e => {
        e.preventDefault();
        const d = formData(e.target);
        const [ga, bk] = await busy(e.target.querySelector('[type=submit]'), () => Promise.all([
          call('ACT_GET', { id: d.id }),
          call('ACT_BOOKINGS', { activityId: d.id })
        ]));
        if (!ga.success || !bk.success) { m.querySelector('#ferr').innerHTML = `<div class="alert bad">${esc((!ga.success ? ga.message : bk.message) || 'تعذر التحميل')}</div>`; return; }
        printDoc(tripManifestReportHTML(ga.activity, bk.items, bk.summary, d.mode));
      };
    });
  });
  on('hubGrtPrint', async b => {
    const r = await busy(b, () => call('GRT_LIST', {}));
    if (!r.success) return toast(r.message, true);
    S.grtList = r.items; printDoc(grantsRegisterReportHTML(r.items));
  });
  on('hubDecPrint', async b => {
    const r = await busy(b, () => call('GOV_LIST_DECISIONS', {}));
    if (!r.success) return toast(r.message, true);
    S.decisions = r.items; S.decSummary = r.summary || {}; printDoc(decisionsExecReportHTML(r.items, r.summary));
  });
  on('hubBenPrint', async b => {
    const r = await busy(b, () => call('BEN_REPORT', { year: (S.rep && S.rep.year) || undefined }));
    if (!r.success) return toast(r.message, true);
    S.benRep = r.report; printDoc(benefitsSummaryReportHTML(r.report));
  });
  on('hubAdvPrint', async b => {
    const r = await busy(b, () => call('FIN_SETTLEMENTS'));
    if (!r.success) return toast(r.message, true);
    S.openAdv = r.open; printDoc(openAdvancesReportHTML(r.open || []));
  });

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
  const byf = $('#byf');
  if (byf) byf.onsubmit = e => { e.preventDefault(); S.benYear = formData(byf).year; render(); };
  on('benRepPrint', () => printDoc(benefitsSummaryReportHTML()));
  on('benRepXls', () => { const r = S.benRep || {};
    xlsxDownload('benefits-report', 'تقرير المزايا', ['البند', 'النوع', 'عدد المستفيدين', 'الإجمالي (ج.م)'],
      (r.byCategory || []).map(c => [c.category, c.kind, +c.people || 0, +c.total || 0]), 'تقرير مزايا النقابة' + (r.year ? ' — ' + r.year : '')); });

  // ── المالية ──
  const paintChqs = () => { app.innerHTML = shell('المالية', chequesView()); bindPage(); enhanceUI(app); };
  on('chqReorderOn', () => {
    const f = S.chqF || {};
    if (f.q || f.purpose || f.status) return toast('الرجاء إلغاء البحث/الفلتر أولاً (عرض كل الشيكات) قبل الترتيب اليدوي', true);
    if (S.grid && S.grid.chq) { S.grid.chq.sort = null; S.grid.chq.q = ''; }
    S.chqOrderIds = sortCheques(S.cheques).map(c => c.id);
    S.chqReorder = true;
    paintChqs();
  });
  on('chqReorderCancel', () => { S.chqReorder = false; S.chqOrderIds = null; paintChqs(); });
  on('chqReorderSave', async b => {
    if (!S.chqOrderIds || !S.chqOrderIds.length) return;
    const r = await busy(b, () => call('BANK_CHQ_REORDER', { ids: S.chqOrderIds }));
    if (!r.success) return toast(r.message || 'تعذر حفظ الترتيب', true);
    const pos = new Map(S.chqOrderIds.map((id, i) => [id, i + 1]));
    (S.cheques || []).forEach(c => { if (pos.has(c.id)) c.sort_order = pos.get(c.id); });
    S.chqReorder = false; S.chqOrderIds = null;
    toast('تم تأكيد وحفظ الترتيب اليدوي ✓');
    paintChqs();
  });
  on('chqReorderReset', async b => {
    const ok = await uiConfirm({
      title: 'إعادة الترتيب التلقائي',
      msg: 'سيتم إلغاء الترتيب اليدوي المحفوظ والعودة للترتيب التلقائي (تاريخ الصرف ثم تاريخ الشيك ثم رقم الشيك). هل تود المتابعة؟',
      okText: 'إعادة الترتيب التلقائي'
    });
    if (!ok) return;
    const r = await busy(b, () => call('BANK_CHQ_REORDER', { reset: true }));
    if (!r.success) return toast(r.message || 'تعذر إعادة الترتيب', true);
    (S.cheques || []).forEach(c => { c.sort_order = null; });
    S.chqReorder = false; S.chqOrderIds = null;
    toast('تمت العودة للترتيب التلقائي ✓');
    paintChqs();
  });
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
  app.querySelectorAll('[data-chq]').forEach(li => li.onclick = () => { if (S.chqReorder) return; location.hash = '#/cheque/' + li.dataset.chq; });
  // إجراءات سريعة على الشيك من نفس الجدول: تعديل تاريخ الصرف · لم يُصرف · إلغاء الشيك
  app.querySelectorAll('[data-chqq]').forEach(b => b.onclick = ev => { ev.stopPropagation();
    const c = (S.cheques || []).find(x => x.id === b.dataset.chqq); if (!c) return;
    const canVoid = can('treasury.cheque.issue') && c.status === 'صادر';
    openModal(`<h3>⚙️ شيك ${esc(c.cheque_no || 'بدون رقم')} — ${esc(c.payee_name)}</h3>
      <div class="muted" style="margin-bottom:8px">صادر ${dt(c.issue_date)} · ${money(c.amount)} ج · ${c.cleared_date ? 'منصرف ' + dt(c.cleared_date) : 'لم يُصرف بعد'}</div>
      <label class="f"><span>تاريخ الصرف من البنك</span><input class="input" type="date" id="cqDate" value="${esc(c.cleared_date || todayEg())}" min="${esc(c.issue_date)}"></label>
      <div class="acts" style="flex-wrap:wrap">
        <button class="btn" id="cqSave">💾 ${c.cleared_date ? 'تعديل تاريخ الصرف' : 'تأكيد الصرف بهذا التاريخ'}</button>
        ${can('users.manage') || can('treasury.cheque.issue') ? '<button class="btn gold" id="cqFullEd">✏️ تعديل الشيك</button>' : ''}
        ${c.cleared_date ? '<button class="btn sec" id="cqUn">↩️ لم يُصرف</button>' : ''}
        ${canVoid ? '<button class="btn bad" id="cqVoid">✗ إلغاء الشيك</button>' : ''}
        <button class="btn sec" data-close>إغلاق</button></div>
      ${canVoid && c.cleared_date ? '<div class="muted" style="font-size:12px;margin-top:6px">لإلغاء شيك منصرف: اضغط «لم يُصرف» أولاً.</div>' : ''}`, m => {
      const done = (msg, patch) => { Object.assign(c, patch); closeModal(); toast(msg); render(); };
      m.querySelector('[data-close]').onclick = closeModal;
      m.querySelector('#cqSave').onclick = async () => { const d = m.querySelector('#cqDate').value; if (!d) return toast('حدد التاريخ', true);
        const r = await call('BANK_CLEAR', { kind: 'cheque', ids: [c.id], date: d }); if (!r.success || !r.updated) return toast(r.message || 'تاريخ الصرف قبل تاريخ الإصدار', true); done('اتحفظ تاريخ الصرف ✓', { cleared_date: d }); };
      const fe = m.querySelector('#cqFullEd'); if (fe) fe.onclick = () => openChequeEditModal(c);
      const un = m.querySelector('#cqUn'); if (un) un.onclick = async () => {
        const r = await call('BANK_CLEAR', { kind: 'cheque', ids: [c.id], date: '' }); if (!r.success) return toast(r.message, true); done('اتعلّم «لم يُصرف» ✓', { cleared_date: null }); };
      const vd = m.querySelector('#cqVoid'); if (vd) vd.onclick = async () => {
        if (c.cleared_date) return toast('الشيك منصرف — اضغط «لم يُصرف» أولاً', true);
        const reason = await uiPrompt({ title: 'إلغاء الشيك', msg: 'سيُنشأ قيد عكسي يعيد المبلغ للبنك، وتُلغى أي ميزة عنه، ويعود الطلب المرتبط «معتمد».', label: 'سبب الإلغاء', tone: 'bad', okText: 'تأكيد الإلغاء' });
        if (!reason) return;
        const r = await call('BANK_VOID', { id: c.id, reason }); if (!r.success) return toast(r.message, true); done('اتلغى الشيك ✓', { status: 'ملغى' }); };
    });
  });
  app.querySelectorAll('[data-ledger]').forEach(li => li.onclick = () => { location.hash = '#/ledger/' + li.dataset.ledger; });
  app.querySelectorAll('[data-entry]').forEach(li => li.onclick = async ev => { ev.stopPropagation();
    if (S.ldgReorder) return;
    const r = await call('FIN_ENTRY', { id: li.dataset.entry }); if (!r.success || !r.entry) return toast(r.message || 'غير موجود', true);
    openModal(entryModal(r.entry), () => { loadDocBoxes();
      $('#modal [data-close]').onclick = closeModal;
      const ec = $('#modal [data-act=editEntryChq]');
      if (ec) ec.onclick = async () => {
        const cr = await call('BANK_CHQ_BY_ENTRY', { entry_id: r.entry.id });
        if (!cr.success || !cr.cheque) return toast(cr.message || 'تأكد من تطبيق الترحيل 91 في Supabase', true);
        openChequeEditModal(cr.cheque);
      };
      const erEd = $('#modal [data-act=editEntryRcpt]');
      if (erEd) erEd.onclick = async () => {
        const rr = await call('BANK_RCPT_BY_ENTRY', { entry_id: r.entry.id });
        if (!rr.success || !rr.receipt) return toast(rr.message || 'لا يوجد سند مرتبط بهذا القيد (أو لم يُطبّق الترحيل 93)', true);
        openReceiptEditModal(rr.receipt);
      };
      const erDel = $('#modal [data-act=delEntryRcpt]');
      if (erDel) erDel.onclick = async () => {
        const rr = await call('BANK_RCPT_BY_ENTRY', { entry_id: r.entry.id });
        if (!rr.success || !rr.receipt) return toast(rr.message || 'لا يوجد سند مرتبط بهذا القيد (أو لم يُطبّق الترحيل 93)', true);
        confirmDeleteReceipt(rr.receipt);
      };
      const rv = $('#modal [data-act=revEntry]');
      if (rv) rv.onclick = async () => {
        const reason = await uiPrompt({ title: 'إنشاء قيد عكسي للقيد المحاسبي', msg: `سيتم إنشاء قيد عكسي لإلغاء أثر القيد رقم (${r.entry.entry_no}) مع حفظ القيدين في سجل التدقيق:`, label: 'سبب القيد العكسي (إجباري)', tone: 'bad', okText: 'إنشاء القيد العكسي' });
        if (!reason) return;
        const x = await busy(rv, () => call('FIN_REVERSE', { id: r.entry.id, reason }));
        if (!x.success) return toast(x.message, true); closeModal(); toast('اتعمل قيد عكسي ✓'); render(); };
    }); });
  const pf = $('#pf');
  if (pf) pf.onsubmit = e => { e.preventDefault(); S.finP = formData(pf); render(); };
  const cf = $('#cf');
  if (cf) cf.onsubmit = e => { e.preventDefault(); S.chqF = formData(cf); render(); };
  app.querySelectorAll('[data-entsrc]').forEach(b => b.onclick = () => { S.entF = { ...(S.entF || {}), src: b.dataset.entsrc }; render(); });
  const ef = $('#ef');
  if (ef) ef.onsubmit = e => { e.preventDefault(); S.entF = formData(ef); render(); };
  const finForm = (html, id, build, action, msg, after, cls = '') => openModal(html, () => {
    $('#modal [data-close]').onclick = closeModal;
    $(id).onsubmit = async e => { e.preventDefault();
      const r = await busy(e.target.querySelector('[type=submit]'), () => call(action, build(e.target)));
      if (!r.success) { $('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
      closeModal(); toast(msg); after ? after(r) : render(); };
  }, cls);
  const ensureFinMeta = async () => {
    await Promise.all([
      !S.accounts ? call('FIN_ACCOUNTS').then(r => { S.accounts = r.success ? r.items : []; }) : null,
      !S.partyNames ? call('POL_PARTIES').then(r => { S.partyNames = r.success ? r.items.filter(x => x.active).map(x => x.name) : []; }) : null,
      !S.decOpts ? call('GOV_LIST_DECISIONS').then(r => { S.decOpts = r.success ? r.items.filter(d => ['صرف', 'دعم نشاط', 'منحة', 'إعفاء'].includes(d.category)) : []; }) : null,
    ]);
  };
  on('chqNew', async () => {
    const [, nx] = await Promise.all([ensureFinMeta(), call('FIN_NEXT_CHEQUE')]);
    finForm(chequeForm(nx && nx.success ? nx.next_no : ''), '#chf', f => formData(f), 'FIN_ISSUE_CHEQUE', 'اتصرف الشيك واترحّل القيد ✓', r => { location.hash = '#/cheque/' + r.id; }, 'lg');
    const f = $('#chf'), chk = async () => {
      if (!f || !f.isConnected) return;
      const d = formData(f), pm = f.querySelector('#polMsg');
      if (!d.expense_account || !+d.amount || f.purpose.value === 'عهدة') { if (pm) pm.innerHTML = ''; return; }
      const r = await call('POL_CHECK', { account: d.expense_account, amount: +d.amount, date: d.date, hasDecision: !!d.decision_id });
      if (pm && pm.isConnected) pm.innerHTML = r.success && r.message ? `<div class="alert warn">📜 ${esc(r.message)}</div>` : '';
    };
    ['amount', 'expense_account', 'decision_id', 'date', 'purpose'].forEach(n => { if (f[n]) f[n].addEventListener('change', chk); });
    const sync = () => { if ($('#chAcc')) $('#chAcc').style.display = $('#chPurpose').value === 'عهدة' ? 'none' : ''; chkCust(); };
    const chkCust = async () => {
      if (!f || !f.isConnected) return;
      const box = f.querySelector('#chqCustAlert');
      const nm = (f.payee_name && f.payee_name.value || '').trim();
      if (!box || f.purpose.value !== 'عهدة' || nm.length < 3) { if (box) box.innerHTML = ''; return; }
      const r = await call('FIN_CUSTODIAN_ALERT', { name: nm });
      if (!box.isConnected) return;
      if (r.success && r.count > 0) {
        box.innerHTML = `<div class="alert ${r.overdue_count > 0 ? 'bad' : 'warn'}" style="margin-bottom:8px">⚠️ <b>تنبيه عُهد مفتوحة على «${esc(nm)}»:</b> يوجد لديه <b>${numAr(r.count)}</b> عهدة مفتوحة بإجمالي <b>${money(r.total)} ج</b>${r.overdue_count > 0 ? ` — منها <b>${numAr(r.overdue_count)} عهدة متأخرة (+30 يوم) بقيمة ${money(r.overdue_total)} ج</b>` : ''}. يُنصح بتسوية العهدة السابقة أو تجميعها.</div>`;
      } else box.innerHTML = '';
    };
    if (f.payee_name) f.payee_name.addEventListener('blur', chkCust);
    sync(); $('#chPurpose').onchange = sync;
  });

  // ── طلبات الصرف واستخراج الشيكات (FIN_PAY_*) ──
  app.querySelectorAll('[data-payf]').forEach(b => b.onclick = () => { S.payF = { ...(S.payF || {}), status: b.dataset.payf || undefined }; render(); });
  const prf = $('#prf');
  if (prf) prf.onsubmit = e => { e.preventDefault(); S.payF = { ...(S.payF || {}), q: formData(prf).q || undefined }; render(); };
  on('payReqNew', async () => {
    await ensureFinMeta();
    openModal(payReqForm(), m => {
      m.querySelector('[data-close]').onclick = closeModal;
      const f = m.querySelector('#prqf'), purp = m.querySelector('#prqPurpose'), stlWrap = m.querySelector('#prqSettleWrap'), stlCb = m.querySelector('#prqSettle'), accWrap = m.querySelector('#prqAcc');
      const qIn = m.querySelector('#prqMemQ'), lst = m.querySelector('#prqMemList'), pidIn = m.querySelector('#prqPid'), payeeIn = m.querySelector('#prqPayee'), picked = m.querySelector('#prqPicked');
      let tmr = null;
      const syncCustody = () => {
        stlWrap.hidden = purp.value !== 'دعم نشاط';
        if (purp.value !== 'دعم نشاط') stlCb.checked = false;
        const isCustody = purp.value === 'عهدة' || (purp.value === 'دعم نشاط' && stlCb.checked);
        accWrap.style.display = isCustody ? 'none' : '';
        chkPol();
      };
      const chkPol = async () => {
        if (!f.isConnected) return;
        const d = formData(f), pm = m.querySelector('#polMsg');
        const isCustody = purp.value === 'عهدة' || (purp.value === 'دعم نشاط' && stlCb.checked);
        if (isCustody || !d.expense_account || !+d.amount) { if (pm) pm.innerHTML = ''; return; }
        const r = await call('POL_CHECK', { account: d.expense_account, amount: +d.amount, date: d.date, hasDecision: !!d.decision_id });
        if (pm && pm.isConnected) pm.innerHTML = r.success && r.message ? `<div class="alert warn">📜 ${esc(r.message)}</div>` : '';
      };
      purp.onchange = syncCustody;
      stlCb.onchange = syncCustody;
      ['amount', 'expense_account', 'decision_id', 'date'].forEach(n => { if (f[n]) f[n].addEventListener('change', chkPol); });
      syncCustody();
      qIn.oninput = () => {
        clearTimeout(tmr);
        const q = qIn.value.trim();
        if (q.length < 2) { lst.hidden = true; return; }
        tmr = setTimeout(async () => {
          const r = await call('FIN_MEMBER_LOOKUP', { q });
          const items = (r.success && r.items) || [];
          if (!items.length) { lst.innerHTML = '<div class="mlookup-item"><small>لا يوجد عضو مطابق</small></div>'; lst.hidden = false; return; }
          lst.innerHTML = items.map((x, idx) => `<div class="mlookup-item" data-pidx="${idx}">
            <b>${esc(x.full_name)}</b><small>رقم وظيفي: ${esc(x.job_id || '—')} · ${esc(x.workplace || '—')}</small></div>`).join('');
          lst.hidden = false;
          lst.querySelectorAll('[data-pidx]').forEach(el => el.onclick = () => {
            const mem = items[+el.dataset.pidx];
            pidIn.value = mem.id;
            payeeIn.value = mem.full_name;
            qIn.value = '';
            lst.hidden = true;
            picked.innerHTML = `<div class="mpicked"><div><b>👤 ${esc(mem.full_name)}</b> <small class="muted">(${esc(mem.job_id || '—')})</small></div>
              <button type="button" class="btn sm sec" id="prqClearMem">✕ إلغاء الربط</button></div>`;
            m.querySelector('#prqClearMem').onclick = () => { pidIn.value = ''; picked.innerHTML = ''; };
          });
        }, 220);
      };
      f.onsubmit = async e => {
        e.preventDefault();
        const r = await busy(f.querySelector('[type=submit]'), () => call('FIN_PAY_CREATE', formData(f)));
        if (!r.success) { m.querySelector('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
        closeModal();
        toast(`اتسجّل طلب الصرف ${r.request.req_no} بانتظار الاعتماد ✓`);
        if (location.hash.startsWith('#/payreqs')) render(); else location.hash = '#/payreqs';
      };
    }, 'lg');
  });
  const findPayReq = id => ((S.payReqs && S.payReqs.items) || []).find(x => x.id === id);
  app.querySelectorAll('[data-payprt]').forEach(b => b.onclick = () => { const r = findPayReq(b.dataset.payprt); if (r) printDoc(paymentRequestHTML(r)); });
  app.querySelectorAll('[data-paydocs]').forEach(b => b.onclick = () => {
    const box = app.querySelector(`[data-paydocbox="${b.dataset.paydocs}"]`);
    if (box.innerHTML) { box.innerHTML = ''; return; }
    box.innerHTML = docsBox('payreq', b.dataset.paydocs, '📎 الفواتير وعروض الأسعار والمستندات المؤيدة').replace('class="card docbox"', 'class="docbox inl"');
    loadDocBoxes();
  });
  app.querySelectorAll('[data-paycan]').forEach(b => b.onclick = async () => {
    const ok = await uiConfirm({ title: 'إلغاء طلب الصرف', msg: 'هل تود إلغاء طلب الصرف قبل اعتماده؟', tone: 'bad', okText: 'إلغاء الطلب' });
    if (!ok) return;
    const r = await busy(b, () => call('FIN_PAY_CANCEL', { id: b.dataset.paycan }));
    if (!r.success) return toast(r.message, true);
    toast('اتلغى طلب الصرف'); render();
  });
  app.querySelectorAll('[data-payrej]').forEach(b => b.onclick = () => {
    const req = findPayReq(b.dataset.payrej); if (!req) return;
    openModal(`<h3>✕ رفض طلب الصرف (${esc(req.req_no)})</h3>
      <form id="prjf"><label class="f"><span>سبب الرفض (إجباري — يُثبت في سجل الطلب)</span><textarea class="input" name="reason" rows="2" required placeholder="مثال: عدم استيفاء عروض الأسعار / تجاوز البند…"></textarea></label>
      <div id="ferr"></div><div class="acts"><button class="btn bad" type="submit">تأكيد الرفض</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`, m => {
      m.querySelector('[data-close]').onclick = closeModal;
      m.querySelector('#prjf').onsubmit = async e => {
        e.preventDefault();
        const r = await busy(e.target.querySelector('[type=submit]'), () => call('FIN_PAY_DECIDE', { id: req.id, approve: false, reason: formData(e.target).reason }));
        if (!r.success) { m.querySelector('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
        closeModal(); toast('اترفض الطلب'); render();
      };
    });
  });
  app.querySelectorAll('[data-payapp]').forEach(b => b.onclick = async () => {
    const req = findPayReq(b.dataset.payapp); if (!req) return;
    await ensureFinMeta();
    openModal(payApproveModalHTML(req), m => {
      m.querySelector('[data-close]').onclick = closeModal;
      m.querySelector('#papf').onsubmit = async e => {
        e.preventDefault();
        const d = formData(e.target);
        const r = await busy(e.target.querySelector('[type=submit]'), () => call('FIN_PAY_DECIDE', { id: req.id, approve: true, decision_id: d.decision_id || undefined, note: d.note || undefined }));
        if (!r.success) { m.querySelector('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
        closeModal(); toast('اتعتمد إذن الصرف ✓ — جاهز لاستخراج الشيك'); render();
      };
    });
  });
  app.querySelectorAll('[data-payissue]').forEach(b => b.onclick = async () => {
    const req = findPayReq(b.dataset.payissue); if (!req) return;
    await ensureFinMeta();
    let nextNo = S.payReqs && S.payReqs.nextChequeNo;
    if (!nextNo) { const nx = await call('FIN_NEXT_CHEQUE'); if (nx.success) nextNo = nx.next_no; }
    openModal(issueChequeModalHTML({
      refNo: req.req_no, payee: req.payee_name, amount: req.amount,
      debitLabel: req.requires_settlement ? '1103 — عُهد تحت التسوية' : `${req.expense_account || ''} — ${req.account_name || ''}`,
      nextNo, allowDecision: !req.decision_id, decision_id: req.decision_id
    }), m => {
      m.querySelector('[data-close]').onclick = closeModal;
      m.querySelector('#ichqf').onsubmit = async e => {
        e.preventDefault();
        const d = formData(e.target);
        const r = await busy(e.target.querySelector('[type=submit]'), () => call('FIN_PAY_ISSUE', { id: req.id, cheque_no: d.cheque_no, date: d.date, decision_id: d.decision_id || undefined }));
        if (!r.success) { m.querySelector('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
        closeModal(); toast('اتستخرج الشيك واترحّل القيد المحاسبي آلياً ✓');
        location.hash = '#/cheque/' + r.cheque_id;
      };
    });
  });

  const refreshMemberBen = async () => {
    if (S.person && S.person.person) {
      const b = await call('BEN_PERSON', { personId: S.person.person.id });
      if (b.success) S.personBen = b.benefits;
    } else {
      const b = await call('BEN_MY');
      if (b.success) S.myBen = b.benefits;
    }
    render();
  };
  on('benAdd', async () => {
    if (!S.decAll) { const r = await call('GOV_LIST_DECISIONS'); S.decAll = r.success ? r.items : []; }
    const pid = S.person.person.id;
    finForm(benForm(), '#bnf', f => ({ ...formData(f), person_id: pid }), 'BEN_ADD', 'اتسجّلت الميزة ✓', refreshMemberBen);
  });
  on('benView', b => {
    const x = (S._benItems || [])[+b.dataset.bidx]; if (!x) return;
    if (!isStaff() || location.hash.startsWith('#/mybenefits')) {
      const yr = String(x.date || '').slice(0, 4), t = memBenText(x);
      const sameYr = (S._benItems || []).filter(y => String(y.date || '').slice(0, 4) === yr);
      return openModal(`<h3>${KIND_ICON[x.kind] || '🎁'} ${esc(x.category)}</h3>
        <div class="ben-mv"><b>${money(x.amount)} <small>ج.م</small></b><span>📅 ${dt(x.date)}</span></div>
        <div style="display:grid;gap:6px;margin-top:8px">
          ${t ? kvh('التفاصيل', esc(t)) : ''}
          ${x.board_role ? kvh('صفتك وقت الاستفادة', esc(x.board_role)) : ''}
          ${kvh('استفاداتك في ' + esc(yr), `${numAr(sameYr.length)} ميزة بإجمالي ${money(sameYr.reduce((a, y) => a + +y.amount, 0))} ج`)}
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
        ${kvh('القيمة', `<b style="font-size:17px;color:var(--brand)">${money(x.amount)} ج.م</b>`)}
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
  on('benEdit', b => {
    const x = (S._benItems || [])[+b.dataset.bidx]; if (!x || !S.person?.person) return;
    const pid = S.person.person.id;
    openModal(`<h3>✏️ تعديل ميزة العضو</h3><form id="bnef">
      <div class="grid2">
        <label class="f"><span>القيمة (ج.م)</span><input class="input" name="amount" inputmode="decimal" value="${esc(x.amount)}" required></label>
        <label class="f"><span>التاريخ</span><input class="input" type="date" name="date" value="${esc(String(x.date || '').slice(0, 10))}" required></label>
      </div>
      <div class="grid2">
        <label class="f"><span>نوع الميزة</span><select class="input" name="kind">${options(['منحة', 'دعم', 'إعفاء', 'خصم', 'بدل', 'جائزة', 'ميزة عينية'], x.kind, false)}</select></label>
        <label class="f"><span>البند</span><input class="input" name="category" value="${esc(x.category)}" required></label>
      </div>
      <label class="f"><span>السند / رقم الشيك أو الكشف</span><input class="input" name="basis" value="${esc(x.basis || '')}"></label>
      <label class="f"><span>الملاحظات</span><textarea class="input" name="notes" rows="2">${esc(x.notes || '')}</textarea></label>
      <div id="ferr"></div>
      <div class="acts"><button class="btn gold" type="submit">حفظ التعديل</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`, m => {
      m.querySelector('[data-close]').onclick = closeModal;
      m.querySelector('#bnef').onsubmit = async e => {
        e.preventDefault(); const f = e.target, d = formData(f);
        const r = await busy(f.querySelector('[type=submit]'), () => call('BEN_UPDATE', {
          person_id: pid, ref: x.ref, source: x.source,
          amount: d.amount, date: d.date, kind: d.kind, category: d.category, basis: d.basis, notes: d.notes
        }));
        if (!r.success) { m.querySelector('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
        closeModal(); toast('تم تعديل الميزة بنجاح ✓'); refreshMemberBen();
      };
    });
  });
  on('benCancel', async b => {
    const x = (S._benItems || [])[+b.dataset.bidx];
    const ref = x ? x.ref : b.dataset.ref;
    const source = x ? x.source : undefined;
    const pid = S.person && S.person.person ? S.person.person.id : undefined;
    const reason = await uiPrompt({ title: 'حذف / إلغاء ميزة من سجل العضو', msg: `أدخل سبب حذف ميزة «${x ? x.category : ''}» (${x ? x.amount + ' ج' : ''}) من سجل العضو:`, label: 'سبب الحذف (إجباري للتوثيق)', tone: 'bad', okText: 'تأكيد الحذف' });
    if (!reason) return;
    const r = await call('BEN_CANCEL', { person_id: pid, ref, source, reason });
    if (!r.success) return toast(r.message, true);
    toast('تم حذف الميزة من سجل العضو ✓'); refreshMemberBen();
  });
  app.querySelectorAll('[data-duesyr]').forEach(r => r.onclick = () => { const y = +r.dataset.duesyr; S.duesYr = S.duesYr === y ? null : y;
    app.querySelectorAll('[data-duesdet]').forEach(d => { d.hidden = +d.dataset.duesdet !== S.duesYr; });
    app.querySelectorAll('[data-duesyr]').forEach(t => { const a = t.querySelector('.dues-ar'); if (a) a.textContent = +t.dataset.duesyr === S.duesYr ? '▾' : '▸'; }); });
  on('duesRcpt', () => { finForm(receiptForm(), '#rcf', f => formData(f), 'FIN_RECEIPT', 'اتسجّل الوارد واترحّل القيد ✓', () => render());
    const k = $('#modal [name=kind]'); if (k) k.value = 'حصة الاشتراكات'; const pt = $('#modal [name=party]'); if (pt) pt.value = 'النقابة العامة'; });
  on('rcptNew', () => finForm(receiptForm(), '#rcf', f => formData(f), 'FIN_RECEIPT', 'اتسجّل واترحّل القيد ✓',
    r => { toast('رقم الإيصال: ' + r.receipt_no); location.hash = '#/receipts'; render(); }));
  const openSettle = async cid => {
    let c = S.cheque && S.cheque.id === cid ? S.cheque : null;
    if (!c) { const x = await call('FIN_CHEQUE', { id: cid }); if (!x.success) return toast(x.message, true); c = x.cheque; }
    const st = c.settlement;
    const [h, actsRes] = await Promise.all([
      call('FIN_SETTLE_HELP', { cheque_id: c.id }),
      call('FIN_SETTLE_ACTIVITIES'),
      !S.gov?.term?.seats?.length ? call('GOV_OVERVIEW').then(g => { if (g.success) S.gov = g; }) : null,
    ]);
    if (!h.success) return toast(h.message, true);
    h.activities = actsRes && actsRes.success ? actsRes.items : [];
    const dr = st && st.status === 'مسودة' ? st.draft : null;
    const build = f => ({ cheque_id: c.id, date: f.date.value, subscriptions: f.subscriptions.value, returned: f.returned.value,
      return_mode: f.return_mode.value, cheque_ids: [...f.querySelectorAll('[name=grp]:checked')].map(i => i.value),
      carried_from: f.carried_from ? f.carried_from.value : '',
      activity_id: f.activity_id ? f.activity_id.value : '',
      lines: sortSettleLines([...f.querySelectorAll('[data-sl]')].map(r => ({ category: r.querySelector('[name=cat]').value,
        amount: r.querySelector('[name=amt]').value.trim(),
        doc_date: (r.querySelector('[name=doc_date]')?.value || '').trim() || undefined,
        notes: r.querySelector('[name=note]').value.trim(),
        meeting_ids: r.dataset.mids ? r.dataset.mids.split(',').filter(Boolean) : undefined,
        beneficiaries: parseBens(r.querySelector('[name=bens]').value) })).filter(l => +l.amount > 0)) });

    openModal(settleForm(c, h, dr), m => {
      m.querySelector('[data-close]').onclick = closeModal;
      const f = m.querySelector('#stf');
      let pendingCatSel = null;
      const newCatBox = m.querySelector('#stlNewCatBox'), newCatName = m.querySelector('#stlNewCatName'), newCatAcc = m.querySelector('#stlNewCatAcc');
      const openNewCat = sel => {
        pendingCatSel = sel || null;
        if (newCatBox) { newCatBox.hidden = false; if (newCatName) { newCatName.value = ''; newCatName.focus(); } }
      };
      const catNewBtn = m.querySelector('#stlCatNewBtn');
      if (catNewBtn) catNewBtn.onclick = () => openNewCat(null);
      const catCancelBtn = m.querySelector('#stlNewCatCancel');
      if (catCancelBtn) catCancelBtn.onclick = () => { if (newCatBox) newCatBox.hidden = true; pendingCatSel = null; };
      const catSaveBtn = m.querySelector('#stlNewCatSave');
      if (catSaveBtn) catSaveBtn.onclick = async () => {
        const nm = (newCatName && newCatName.value || '').trim();
        if (!nm) return toast('أدخل اسم البند الجديد', true);
        const r = await busy(catSaveBtn, () => call('FIN_CAT_ADD', { category: nm, account: newCatAcc ? newCatAcc.value : '5501' }));
        if (!r.success) return toast(r.message, true);
        h.categories = r.categories || h.categories;
        f.querySelectorAll('[name=cat]').forEach(sel => {
          const cur = sel === pendingCatSel ? r.category : sel.value;
          sel.innerHTML = settleCatOptions(h.categories, cur);
          sel.dataset.prev = cur;
        });
        if (pendingCatSel) pendingCatSel.dispatchEvent(new Event('change'));
        if (newCatBox) newCatBox.hidden = true;
        pendingCatSel = null;
        toast(`تم حفظ «${r.category}» في القائمة ✓`);
      };

      const getNums = () => {
        const spent = [...f.querySelectorAll('[name=amt]')].reduce((a, i) => a + (+i.value || 0), 0);
        const grp = [...f.querySelectorAll('[name=grp]:checked')].reduce((a, i) => a + (+i.dataset.amt || 0), 0);
        const prev = f.carried_from ? +(f.carried_from.selectedOptions[0]?.dataset.amt || 0) : 0;
        const subs = +f.subscriptions.value || 0;
        const adv = +c.amount + grp, avail = adv + prev + subs, ret = +f.returned.value || 0;
        const unspent = +(avail - spent).toFixed(2), left = +(unspent - ret).toFixed(2);
        return { adv, prev, subs, avail, spent, ret, unspent, left };
      };
      const calc = () => {
        const n = getNums();
        if ($('#stKpiAdv')) $('#stKpiAdv').innerHTML = `${money(n.adv)} ج`;
        if ($('#stKpiPrev')) $('#stKpiPrev').innerHTML = `${money(n.prev + n.subs)} ج`;
        if ($('#stKpiAvail')) $('#stKpiAvail').innerHTML = `${money(n.avail)} ج`;
        if ($('#stKpiSpent')) $('#stKpiSpent').innerHTML = `${money(n.spent)} ج`;
        const box = $('#stCalc');
        if (!box) return;
        const isCarry = f.return_mode.value === 'ترحيل' && n.unspent > 0.005;
        if (Math.abs(n.left) <= 0.005 || isCarry) {
          box.className = 'alert ok';
          box.innerHTML = isCarry
            ? `✓ <b>متوازن مع ترحيل فائض (${money(n.unspent)} ج)</b>`
            : `✓ <b>التسوية متوازنة بالكامل</b> (${money(n.avail)} ج)`;
        } else if (n.left > 0.005) {
          box.className = 'alert warn';
          box.innerHTML = `⚖️ <b>فائض متبقي: ${money(n.left)} ج</b>`;
        } else {
          box.className = 'alert bad';
          box.innerHTML = `⚠️ <b>زيادة منصرف (عجز): ${money(Math.abs(n.left))} ج</b>`;
        }
      };
      const renumber = () => {
        [...f.querySelectorAll('[data-sl]')].forEach((r, i) => {
          const el = r.querySelector('[data-slnum]'); if (el) el.textContent = numAr(i + 1);
        });
      };
      const bindRow = row => {
        const cat = row.querySelector('[name=cat]'), amtIn = row.querySelector('[name=amt]'), dateIn = row.querySelector('[name=doc_date]');
        const noteIn = row.querySelector('[name=note]'), bensIn = row.querySelector('[name=bens]');
        const alwPanel = row.querySelector('[data-alwpanel]'), hospPanel = row.querySelector('[data-hosppanel]'), transPanel = row.querySelector('[data-transpanel]');
        const hospSel = row.querySelector('[data-hospmt]'), hospInfo = row.querySelector('[data-hospinfo]');
        const transGrid = row.querySelector('[data-transgrid]'), transSum = row.querySelector('[data-transsum]');

        const syncHosp = () => {
          if (!hospSel || !hospInfo) return;
          const mt = (h.all_meetings || h.meetings || []).find(x => x.id === hospSel.value);
          if (!mt) { hospInfo.innerHTML = ''; return; }
          const atts = (mt.attendees || []).filter(a => a.job_id);
          const tot = +amtIn.value || 0;
          const share = atts.length && tot > 0 ? (tot / atts.length) : 0;
          hospInfo.innerHTML = `<span class="stl-hosp-pill">👥 ${numAr(atts.length)} حاضراً${share > 0 ? ` × ${money(share)} ج/عضو` : ''}</span>`;
          if (mt.meeting_date && dateIn) dateIn.value = mt.meeting_date;
          if (!noteIn.value || noteIn.value.startsWith('بدل ضيافة اجتماع')) noteIn.value = `بدل ضيافة اجتماع ${mt.meeting_no}`;
          bensIn.value = atts.map(a => a.job_id).join(', ');
        };

        const bindTransItems = () => {
          if (!transGrid) return;
          const syncTrans = () => {
            const pairs = []; let sum = 0;
            transGrid.querySelectorAll('[data-titem]').forEach(it => {
              const ch = it.querySelector('[data-tchk]'), ai = it.querySelector('[data-tamt]');
              it.classList.toggle('on', ch.checked);
              ai.disabled = !ch.checked;
              if (ch.checked) {
                const v = +ai.value || 0;
                sum += v;
                if (v > 0) pairs.push(`${ch.value}:${v}`);
              }
            });
            if (transSum) transSum.innerHTML = `${money(sum)} ج`;
            if (cat.value === 'بدل انتقال' && sum > 0) {
              amtIn.value = String(+sum.toFixed(2));
              bensIn.value = pairs.join(', ');
              calc();
            }
          };
          transGrid.querySelectorAll('[data-tchk]').forEach(ch => ch.onchange = () => {
            const ai = ch.closest('[data-titem]').querySelector('[data-tamt]');
            if (ch.checked && !ai.value) ai.focus();
            syncTrans();
          });
          transGrid.querySelectorAll('[data-tamt]').forEach(ai => ai.oninput = syncTrans);
          syncTrans();
        };
        bindTransItems();

        const syncCat = () => {
          if (cat.value === '__NEW__') {
            cat.value = cat.dataset.prev || 'بدل ضيافة';
            openNewCat(cat);
            return;
          }
          cat.dataset.prev = cat.value;
          if (alwPanel) alwPanel.hidden = cat.value !== 'بدل جلسات';
          if (hospPanel) hospPanel.hidden = cat.value !== 'بدل ضيافة';
          if (transPanel) transPanel.hidden = cat.value !== 'بدل انتقال';
        };
        cat.onchange = () => { syncCat(); calc(); };
        syncCat();

        if (hospSel) hospSel.onchange = () => { syncHosp(); calc(); };
        amtIn.addEventListener('input', () => { if (cat.value === 'بدل ضيافة' && hospSel && hospSel.value) syncHosp(); });
        if (dateIn) dateIn.onchange = () => {
          if (cat.value === 'بدل انتقال' && transGrid) {
            transGrid.innerHTML = settleTransGridHTML(dateIn.value, parseBens(bensIn.value));
            bindTransItems();
          }
        };

        row.querySelectorAll('[data-rmalw]').forEach(ch => ch.onchange = () => {
          const picked = [...row.querySelectorAll('[data-rmalw]:checked')]
            .map(x => (h.meetings || []).find(mt => mt.id === x.value)).filter(Boolean);
          if (!picked.length) { row.removeAttribute('data-mids'); calc(); return; }
          const byJob = {}; let tot = 0;
          picked.forEach(mt => {
            tot += +mt.total;
            (mt.attendees || []).forEach(a => { if (a.job_id) byJob[a.job_id] = +(+(byJob[a.job_id] || 0) + +mt.rate).toFixed(2); });
          });
          row.dataset.mids = picked.map(mt => mt.id).join(',');
          amtIn.value = String(tot);
          if (picked.length === 1 && dateIn) dateIn.value = picked[0].meeting_date || '';
          noteIn.value = 'بدل جلسات اجتماع ' + picked.map(mt => mt.meeting_no).join(' + ');
          bensIn.value = Object.entries(byJob).map(([j, amt]) => `${j}:${amt}`).join(', ');
          calc();
        });
        const delBtn = row.querySelector('[data-sldel]');
        if (delBtn) delBtn.onclick = () => {
          if (f.querySelectorAll('[data-sl]').length <= 1) {
            row.removeAttribute('data-mids');
            row.querySelectorAll('input').forEach(i => { if (i.type === 'checkbox') i.checked = false; else i.value = ''; });
          } else { row.remove(); renumber(); }
          calc();
        };
      };
      f.querySelectorAll('[data-sl]').forEach(bindRow);

      m.querySelector('[data-act=slAdd]').onclick = () => {
        const box = $('#sls'), t = document.createElement('div');
        t.innerHTML = settleRowHTML({}, box.children.length + 1, h);
        const nr = t.firstElementChild;
        box.appendChild(nr); enhanceUI(nr); bindRow(nr); renumber(); calc();
      };

      const actSel = $('#stlActSel');
      if (actSel) {
        const syncAct = () => {
          const opt = actSel.selectedOptions[0], box = $('#stlActInfo');
          if (!box) return;
          const pd = +(opt && opt.dataset.paid || 0), cnt = +(opt && opt.dataset.cnt || 0);
          box.innerHTML = actSel.value
            ? `<div class="alert ${pd > 0 ? 'warn' : ''}" style="margin-top:6px;font-size:12.5px">🚌 محصّل بإيصالات للنشاط: <b>${money(pd)} ج</b> (${numAr(cnt)} حجز)</div>`
            : '';
        };
        actSel.onchange = syncAct; syncAct();
      }

      m.querySelector('[data-act=stlDraft]').onclick = async e => {
        const r = await busy(e.target, () => call('FIN_SETTLE', { ...build(f), draft: true }));
        if (!r.success) { $('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
        closeModal(); toast('اتحفظت المسودة ✓'); render();
      };

      const pickSurplusAction = amt => new Promise(resolve => {
        const dlg = $('#dlg');
        dlg.innerHTML = `<div class="dlg-box warn">
          <div class="dlg-hd"><span class="dlg-ic">💡</span><h4>يوجد مبلغ متبقي لم يُحدَّد التصرف فيه (${money(amt)} ج.م)</h4></div>
          <div class="dlg-bd">
            <p><b>التفقيط:</b> ${esc(tafqeet(amt))}</p>
            <p class="muted" style="font-size:13px">كيف تم التصرف في هذا الفائض بالدفاتر؟ اختر الإجراء لإتمام اعتماد التسوية فوراً:</p>
            <div class="stl-surplus-opts">
              <button type="button" class="stl-surplus-btn" data-spact="ترحيل"><i>🔄</i><div><b>ترحيل المتبقي (${money(amt)} ج) للعهدة التالية</b><small>يظهر تلقائياً في التسوية القادمة لنفس صاحب العهدة</small></div></button>
              <button type="button" class="stl-surplus-btn" data-spact="توريد للبنك"><i>🏦</i><div><b>إيداع / توريد المتبقي (${money(amt)} ج) في البنك</b><small>يُقفل العهدة ويُثبت الإيداع في حـ/ 1102 البنك</small></div></button>
              <button type="button" class="stl-surplus-btn" data-spact="رد للخزينة"><i>💵</i><div><b>رد المتبقي (${money(amt)} ج) نقداً للخزينة</b><small>يُقفل العهدة ويُثبت الرد النقدي في حـ/ 1101 الخزينة</small></div></button>
            </div>
          </div>
          <div class="dlg-ft"><button type="button" class="btn sec" id="spCancel">العودة لتعديل الفواتير</button></div>
        </div>`;
        dlg.hidden = false;
        dlg.querySelector('#spCancel').onclick = () => { dlg.hidden = true; resolve(null); };
        dlg.querySelectorAll('[data-spact]').forEach(b => b.onclick = () => { dlg.hidden = true; resolve(b.dataset.spact); });
      });

      f.onsubmit = async e => {
        e.preventDefault();
        const n = getNums();
        if (n.left > 0.005 && f.return_mode.value === 'لا يوجد' && n.ret === 0) {
          const mode = await pickSurplusAction(n.left);
          if (!mode) return;
          f.return_mode.value = mode;
          f.returned.value = mode === 'ترحيل' ? '0' : String(n.left);
          calc();
        }
        const r = await busy(f.querySelector('[type=submit]'), () => call('FIN_SETTLE', build(f)));
        if (!r.success) { $('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
        closeModal(); toast('اتسوّت العهدة واترحّل القيد ✓'); S.meetings = null; S.meeting = null; render();
      };

      f.addEventListener('input', calc); f.addEventListener('change', calc); calc();
    }, 'lg');
  };
  const delDraft = async id => {
    const ok = await uiConfirm({ title: 'حذف مسودة التسوية', msg: 'سيتم حذف المسودة المحفوظة نهائياً مع بقاء الشيكات مفتوحة للتسوية لاحقاً. هل تود المتابعة؟', tone: 'bad', okText: 'حذف المسودة' });
    if (!ok) return;
    const r = await call('FIN_SETTLE_DRAFT_DELETE', { id });
    if (!r.success) return toast(r.message, true); toast('اتمسحت المسودة ✓'); render();
  };
  const revSettle = async id => {
    const reason = await uiPrompt({ title: 'استرجاع التسوية بقيد محاسبي عكسي', msg: 'سيتم إنشاء قيد عكسي آلي وإلغاء المزايا المرتبطة وإعادة الشيكات لحالة «صادر» مفتوحة للتسوية من جديد:', label: 'سبب الاسترجاع (إجباري للتدقيق)', tone: 'bad', okText: 'استرجاع التسوية بقيد عكسي' });
    if (!reason) return;
    const r = await call('FIN_SETTLE_REVERSE', { id, reason });
    if (!r.success) return toast(r.message, true); toast('اتسترجعت التسوية بقيد عكسي ✓'); render();
  };
  on('settleNew', () => openSettle(S.cheque.id));
  on('stlPick', () => {
    const opts = (S.openAdv || []).filter(c => c.status === 'صادر');
    if (opts.length === 1) return openSettle(opts[0].id);
    openModal(`<h3>اختر شيك العهدة الأساسي</h3>
      <form id="stpk"><label class="f"><span>شيك العهدة</span><select class="input" name="cid">${opts.map(c => `<option value="${c.id}">شيك ${esc(c.cheque_no || 'بدون رقم')} — ${esc(c.payee_name)} — ${money(c.amount)}${c.notes ? ' (' + esc(c.notes).slice(0, 40) + ')' : ''}</option>`).join('')}</select></label>
      <div class="acts"><button class="btn" type="submit">متابعة للتسوية</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`, () => {
      $('#modal [data-close]').onclick = closeModal;
      $('#stpk').onsubmit = e => { e.preventDefault(); const cid = e.target.cid.value; closeModal(); openSettle(cid); };
    });
  });
  app.querySelectorAll('[data-stopen]').forEach(b => b.onclick = ev => { ev.stopPropagation(); openSettle(b.dataset.stopen); });
  app.querySelectorAll('[data-stddel]').forEach(b => b.onclick = ev => { ev.stopPropagation(); delDraft(b.dataset.stddel); });
  app.querySelectorAll('[data-strev]').forEach(b => b.onclick = ev => { ev.stopPropagation(); revSettle(b.dataset.strev); });
  const shq = $('#stlHistQ'), sseg = $('#stlSegs');
  const applyStlFilter = () => {
    const q = (shq ? shq.value : '').trim().toLowerCase();
    const seg = sseg ? (sseg.querySelector('.on')?.dataset.stlseg || 'all') : 'all';
    app.querySelectorAll('[data-stlh]').forEach(el => {
      const okQ = !q || el.dataset.stlh.includes(q);
      const okS = seg === 'all' || (el.dataset.stlsegs || '').split(' ').includes(seg);
      el.hidden = !(okQ && okS);
    });
  };
  if (shq) shq.oninput = applyStlFilter;
  if (sseg) sseg.querySelectorAll('button').forEach(b => b.onclick = () => {
    sseg.querySelectorAll('button').forEach(x => x.classList.remove('on')); b.classList.add('on'); applyStlFilter();
  });
  on('stlDraftDel', () => delDraft(S.cheque.settlement.id));
  on('stlReverse', () => revSettle(S.cheque.settlement.id));

  // ── المرحلتان 35 و 36: إقفال الفترات، مستندات بوابة العضو، الشكاوى، وطلبات التفعيل ──
  on('viewSwitch', () => { S.viewAs = isStaff() ? 'member' : ''; try { localStorage.setItem('erp_view', S.viewAs); } catch (_) {}
    S.mySumAt = 0; S.trackAt = 0; location.hash = isStaff() ? '#/dash' : '#/home'; render(); toast(isStaff() ? 'لوحة الإدارة' : 'تطبيق العضو'); });
  app.querySelectorAll('[data-med]').forEach(b => b.onclick = () => reayatiOpen(b.dataset.med));
  on('prtMemberCert', () => { if (S.me && S.me.profile) printDoc(memberCertHTML(S.me.profile)); });
  on('prtMemberBen', async () => {
    const r = await call('BEN_MY');
    if (!r.success) return toast(r.message, true);
    printDoc(memberBenefitsPrintHTML(S.me.profile, r.benefits));
  });
  on('prtPersonBen', () => {
    if (S.person && S.personBen) printDoc(memberBenefitsPrintHTML(S.person, S.personBen));
  });
  app.querySelectorAll('[data-bmrep]').forEach(b => b.onclick = async () => {
    const r = await busy(b, () => call('GOV_BOARD_MEMBER_REPORT', { personId: b.dataset.bmrep }));
    if (!r.success || !r.report) return toast(r.message || 'تعذر تحميل التقرير', true);
    printDoc(boardMemberReportHTML(r.report));
  });
  const tktf = $('#tktf');
  if (tktf) tktf.onsubmit = async e => {
    e.preventDefault();
    const r = await busy(tktf.querySelector('[type=submit]'), () => call('TKT_CREATE', formData(tktf)));
    if (!r.success) { $('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
    toast(`تم إرسال رسالتك برقم ${r.ticket_no} ✓`); render();
  };
  app.querySelectorAll('[data-tktrpl]').forEach(b => b.onclick = async () => {
    const reply = await uiPrompt({ title: 'الرد على رسالة العضو', msg: 'سيتم حفظ الرد وإرسال إشعار فوري في بوابة العضو:', label: 'نص الرد الرسمي', okText: 'إرسال الرد' });
    if (!reply) return;
    const r = await busy(b, () => call('TKT_REPLY', { id: b.dataset.tktrpl, reply, status: 'تم الرد' }));
    if (!r.success) return toast(r.message, true);
    toast('تم إرسال الرد وإشعار العضو ✓'); render();
  });
  app.querySelectorAll('[data-actvok]').forEach(b => b.onclick = async () => {
    const ok = await uiConfirm({ title: 'اعتماد تفعيل حساب العضو', msg: 'سيتم تحديث الرقم القومي والموبايل في ملف العضو وتفعيل دخوله الفوري لبوابة العضو. هل تود المتابعة؟', tone: 'ok', okText: 'اعتماد وتفعيل' });
    if (!ok) return;
    const r = await busy(b, () => call('ACTV_DECIDE', { id: b.dataset.actvok, approve: true }));
    if (!r.success) return toast(r.message, true);
    toast('تم تفعيل حساب العضو ✓'); render();
  });
  app.querySelectorAll('[data-actvno]').forEach(b => b.onclick = async () => {
    const notes = await uiPrompt({ title: 'رفض طلب التفعيل', msg: 'اذكر سبب الرفض للتدقيق:', label: 'سبب الرفض', tone: 'bad', okText: 'رفض الطلب' });
    if (!notes) return;
    const r = await busy(b, () => call('ACTV_DECIDE', { id: b.dataset.actvno, approve: false, notes }));
    if (!r.success) return toast(r.message, true);
    toast('تم رفض الطلب ✓'); render();
  });
  app.querySelectorAll('[data-ptog]').forEach(b => b.onclick = async () => {
    const [year, month] = b.dataset.ptog.split('-').map(Number), st = b.dataset.pst;
    const ok = await uiConfirm({
      title: st === 'مقفولة' ? `إقفال شهر ${month} / ${year}` : `إعادة فتح شهر ${month} / ${year}`,
      msg: st === 'مقفولة' ? 'لن يُسمح بإدخال أو تعديل أي قيود بتاريخ داخل هذا الشهر بعد إقفاله.' : 'إعادة فتح فترة مقفولة تُسجل في سجل التدقيق. هل أنت متأكد؟',
      tone: 'warn', okText: st === 'مقفولة' ? 'إقفال الشهر' : 'إعادة الفتح'
    });
    if (!ok) return;
    const r = await busy(b, () => call('FIN_PERIOD_TOGGLE', { year, month, status: st }));
    if (!r.success) return toast(r.message, true);
    toast(st === 'مقفولة' ? 'تم إقفال الشهر ✓' : 'تم إعادة فتح الشهر ✓'); render();
  });
  app.querySelectorAll('[data-yrclose]').forEach(b => b.onclick = async () => {
    const year = +b.dataset.yrclose;
    const ok = await uiConfirm({
      title: `إقفال السنة المالية ${year}`,
      msg: `سيتم إنشاء قيد إقفال سنوي آلي بتاريخ ${year}-12-31 يُقفل كافة الإيرادات والمصروفات ويُرحّل صافي الفائض/العجز إلى حـ/ 3201، مع إقفال الأشهر الـ 12 بالكامل. هل أنت متأكد؟`,
      tone: 'warn', okText: `تأكيد إقفال سنة ${year}`
    });
    if (!ok) return;
    const r = await busy(b, () => call('FIN_YEAR_CLOSE', { year }));
    if (!r.success) return toast(r.message, true);
    toast(`تم إقفال السنة المالية ${year} بنجاح ✓`); render();
  });

  const pw = $('#pw');
  if (pw) pw.onsubmit = async e => { e.preventDefault();
    const r = await busy(pw.querySelector('button'), () => call('CHANGE_PASSWORD', formData(pw)));
    if (!r.success) { $('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
    toast('اتغيرت كلمة المرور ✓ — وأُغلقت جلساتك على الأجهزة الأخرى'); S.me.mustChange = false; location.hash = '#/admin'; };
}

// جسر للوحدات المنفصلة (الدليل الطبي js/medical.js)
window.NKB = { call, esc, toast, numAr, openModal, closeModal, busy, formData, S, rerender: () => render() };
window.addEventListener('hashchange', () => {
  document.body.classList.remove('drawer-open');
  closeDP();
  if (dlgState) closeDlg(null);
  if (!$('#modal').hidden) closeModal();
  // الانتقال لتبويب/صفحة أخرى يبدأ من أعلى الصفحة (لا عند تغيير مرشحات نفس الصفحة)
  const base = (location.hash || '').split('?')[0], top = base !== lastRoute; lastRoute = base;
  const toTop = () => { window.scrollTo(0, 0); document.scrollingElement && (document.scrollingElement.scrollTop = 0); document.querySelectorAll('.main,.content').forEach(e => e.scrollTop = 0); };
  if (top) toTop();
  Promise.resolve(render()).finally(() => { if (top) requestAnimationFrame(toTop); });
});
let lastRoute = (location.hash || '').split('?')[0];
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
boot();
window.__erp = { S, call, grantRequestHTML, printDoc, closeModal };   // للاختبار الآلي ومعاينة النماذج
})();
