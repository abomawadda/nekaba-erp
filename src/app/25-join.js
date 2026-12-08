// ───────── تسجيل الأعضاء الجدد برابط (migration 120) ─────────
// #/join/<token>: صفحة عامة بلا دخول يملأ منها المعيَّن الجديد بياناته فيُنشأ ملفه فوراً.
// #/joinlinks: الإدارة تُنشئ الروابط وتشاركها وتراجع المسجّلين.
const joinUrl = t => location.origin + location.pathname + '#/join/' + t;
const jOpts = (arr, sel, ph) => `<option value="">${ph || '— اختر —'}</option>` + (arr || []).map(v => `<option ${v === sel ? 'selected' : ''}>${esc(v)}</option>`).join('');
const jSec = (ic, t, inner) => `<fieldset class="jn-sec"><legend>${ic} ${t}</legend>${inner}</fieldset>`;

function joinView(info, done) {
  const shellJ = inner => `<div class="login jn"><div class="box jn-box"><div class="hd"><img src="img/logo-union.png" alt=""><h1>تسجيل عضو جديد</h1><div class="muted">${esc(C.ORG_NAME)}</div></div>${inner}</div></div>`;
  if (!info) return shellJ('<div class="spin"></div>');
  if (!info.success) return shellJ(`<div class="alert bad" style="text-align:center">✗ ${esc(info.message || 'الرابط غير صالح')}</div><a class="btn sec" style="width:100%;margin-top:10px" href="#/login">شاشة الدخول</a>`);
  if (done) return shellJ(`<div class="jn-ok"><div class="jn-ok-ic">🎉</div><h2>أهلاً بك يا ${esc(nameParts(done.name).first)}</h2>
      <p>تم تسجيلك عضواً بالنقابة${done.fam ? ` مع ${numAr(done.fam)} من أفراد أسرتك` : ''} برقم وظيفي <b dir="ltr">${esc(done.jobId)}</b>، وملفك ظاهر الآن في المنظومة.</p>
      <div class="alert ok" style="text-align:start"><b>الخطوة التالية: ادخل وراجع ملفك</b><br>ادخل بالرقم الوظيفي + آخر 4 أرقام من الرقم القومي + رقم الموبايل الذي سجّلته، ثم افتح «ملفي وأسرتي» لإكمال أي بيانات ناقصة.</div>
      <a class="btn" style="width:100%" href="#/login" data-act="joinLogin" data-job="${esc(done.jobId)}">الدخول الآن ←</a></div>`);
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
    saveSession(r.token, 'member'); try { sessionStorage.setItem('erp_upd', '1'); } catch (_) {}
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
