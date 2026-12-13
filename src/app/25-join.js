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
