// ───────── إدارة منحة الشركة (#/grantsadmin/company — migration 274): المسئولون عن الصرف + القواعد + متابعة الطلبات ─────────
const grtAdmTabs = on => `<div class="subtabs">${[['', '🤝 منح النقابة'], ['company', '🏢 منحة الشركة']].map(([k, t]) => `<button type="button" data-goto="#/grantsadmin${k ? '/' + k : ''}" class="${on === k ? 'on' : ''}">${t}</button>`).join('')}</div>`;
const CO_LIVE = ['قيد التجهيز', 'جاهز للتقديم', 'مقدَّم للشركة'];
function companyAdminView() {
  const A = S.coAdm || {}, L = A.items || [], f = S.coF || 'live', sum = xs => xs.reduce((t, x) => t + (+x.amount || 0), 0), paid = L.filter(x => x.status === 'مصروف'), sent = L.filter(x => x.status === 'مقدَّم للشركة'), prep = L.filter(x => ['قيد التجهيز', 'جاهز للتقديم'].includes(x.status));
  const rows = L.filter(x => f === 'all' || (f === 'live' ? CO_LIVE.includes(x.status) : x.status === f)), kpi = (t, n, s) => `<div><small>${t}</small><b>${numAr(n)}</b><em>${s}</em></div>`;
  const C = A.contacts || [], T = A.types || [];
  return `<div class="sc-adm">${grtAdmTabs('company')}
    <div class="sc-kpi">${kpi('قيد التجهيز', prep.length, 'لسه ما اتقدمش')}${kpi('قُدّم للشركة', sent.length, Care.amt(sum(sent)) + ' جنيه')}${kpi('صُرف على المرتب', paid.length, Care.amt(sum(paid)) + ' جنيه')}</div>
    <div class="card"><div class="row" style="align-items:center"><h2 style="margin:0;flex:1">📇 المسئولون عن الصرف وبيانات التواصل</h2><button class="btn sm" type="button" data-coed="">+ إضافة مسئول</button></div>
      <p class="muted" style="margin:6px 0 10px">تظهر للموظف في صفحة الرعاية الاجتماعية، ومسئول منطقته يظهر له أولاً بعد تحديد السنترالات التابعة له.</p>
      ${C.map(c => `<div class="sc-adc${c.active ? '' : ' off'}"><div><b>${esc(c.name)}</b>${c.job ? ` <small>${esc(c.job)}</small>` : ''} <span class="pill">${esc(c.place || ((c.places || []).length ? 'سنترالات محددة' : 'كل السنترالات'))}</span>${c.active ? '' : ' <span class="pill bad">مخفي</span>'}
          <div class="muted">${[c.phone, c.phone2, c.whatsapp && 'واتساب ' + c.whatsapp, c.email].filter(Boolean).map(x => `<bdi>${esc(x)}</bdi>`).join(' · ')}${c.address ? `<br>📍 ${esc(c.address)}` : ''}${c.hours ? ` · 🕘 ${esc(c.hours)}` : ''}<br>🏢 ${(c.places || []).length ? esc(c.places.join('، ')) : 'يظهر لكل الموظفين — لم تُحدَّد سنترالات'}</div></div>
        <button class="btn sm sec" type="button" data-coed="${c.id}">تعديل</button><button class="btn sm bad" type="button" data-codel="${c.id}" aria-label="حذف ${esc(c.name)}">🗑️</button></div>`).join('') || '<div class="empty">لا مسئولين مسجّلين بعد — أضف أول مسئول ليظهر للموظفين.</div>'}</div>
    <div class="card"><h2>⚖️ المبالغ والشروط والمستندات</h2><div class="sc-types">${T.map(t => `<div class="sc-adt"><div class="row" style="align-items:center"><b style="flex:1">${esc(t.title)}</b>${t.active ? '' : '<span class="pill bad">موقوفة</span>'}${A.canEdit ? `<button class="btn sm sec" type="button" data-cotype="${t.code}">تعديل</button>` : ''}</div>
        <strong>${Care.amt(t.amount)} جنيه</strong><ul>${(t.rules || []).map(r => `<li>${esc(r)}</li>`).join('')}</ul><small class="muted">${numAr((t.docs || []).length)} مستندات · آخر تعديل ${dt(String(t.updated_at || '').slice(0, 10))}</small></div>`).join('')}</div></div>
    <div class="card"><h2>📂 طلبات الموظفين للشركة</h2><p class="muted" style="margin:0 0 10px">للمتابعة فقط: الصرف من الشركة على المرتب، ولا يُقيّد في حسابات النقابة.</p>
      <div class="subtabs">${[['live', 'الجارية'], ['مصروف', 'صُرفت'], ['مرفوض', 'مرفوضة'], ['all', 'الكل']].map(([k, t]) => `<button type="button" data-cof="${k}" class="${f === k ? 'on' : ''}">${t}</button>`).join('')}</div>
      <div class="sc-reqs">${rows.map(q => Care.reqCard(q, true)).join('') || '<div class="empty">لا طلبات في هذا التصنيف</div>'}</div></div></div>`;
}
function coContactForm(c) {
  c = c || {}; const P = (S.coAdm || {}).places || [], fld = (n, l, a = '') => `<label class="f"><span>${l}</span><input class="input" name="${n}" value="${esc(c[n] || '')}" ${a}></label>`;
  return `<h3>${c.id ? 'تعديل بيانات مسئول' : 'إضافة مسئول عن الصرف'}</h3><form id="cocf">
    <div class="grid2">${fld('name', 'الاسم *', 'required')}${fld('job', 'الصفة / الوظيفة', 'placeholder="رئيس قسم الرعاية الاجتماعية"')}</div>
    ${fld('place', 'المنطقة', 'placeholder="مثال: الدقهلية الأولى"')}
    <fieldset class="sc-pls"><legend>السنترالات التابعة له</legend><p class="muted">علّم سنترالاته ليظهر لموظفيها أولاً. لو سبتها فاضية يظهر للجميع.</p>
      <div class="sc-rl">${[...new Set([...P, ...(c.places || [])])].map(p => `<label><input type="checkbox" data-cpl value="${esc(p)}" ${(c.places || []).includes(p) ? 'checked' : ''}> ${esc(p)}</label>`).join('')}</div></fieldset>
    <div class="grid2">${fld('phone', 'رقم الهاتف', 'inputmode="tel" dir="ltr"')}${fld('phone2', 'رقم آخر / داخلي', 'inputmode="tel" dir="ltr"')}</div>
    <div class="grid2">${fld('whatsapp', 'واتساب', 'inputmode="tel" dir="ltr"')}${fld('email', 'البريد الإلكتروني', 'type="email" dir="ltr"')}</div>
    ${fld('address', 'العنوان', 'placeholder="المبنى والدور والشارع"')}
    <div class="grid2">${fld('hours', 'مواعيد العمل', 'placeholder="الأحد إلى الخميس ٩ ص — ٢ م"')}${fld('sort', 'ترتيب الظهور', 'type="number" min="0"')}</div>
    ${fld('notes', 'ملاحظات تظهر للموظف')}
    <label class="row" style="margin-bottom:10px"><input type="checkbox" name="active" ${c.active === false ? '' : 'checked'}> ظاهر للموظفين</label>
    <div id="ferr"></div><div class="acts"><button class="btn" type="submit">حفظ</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`;
}
// المستند يكون مطلوباً في كل الحالات، أو في صلات محددة (ولباقي الحالات: مخفي أو «إن وُجد»)
function coDocRow(t, d) {
  d = d || { n: '' }; const all = !Array.isArray(d.r);
  return `<div class="sc-dr"><div class="row"><input class="input" data-dn value="${esc(d.n)}" placeholder="اسم المستند" style="flex:1" aria-label="اسم المستند"><button type="button" class="btn sm bad" data-drdel aria-label="حذف المستند">✕</button></div>
    <label class="row"><input type="checkbox" data-dall ${all ? 'checked' : ''}> مطلوب في كل الحالات</label>
    <div data-drel ${all ? 'hidden' : ''}><div class="sc-rl">${t.relations.map(r => `<label><input type="checkbox" value="${r}" ${!all && d.r.includes(r) ? 'checked' : ''}> ${r === 'العضو' ? 'الموظف نفسه' : r}</label>`).join('')}</div>
      <label class="row"><input type="checkbox" data-dopt ${d.o ? 'checked' : ''}> يظهر لباقي الحالات بعلامة «إن وُجد»</label></div></div>`;
}
const coTypeForm = t => `<h3>تعديل ${esc(t.title)}</h3><form id="cotf">
  <label class="f"><span>المبلغ (جنيه)</span><input class="input" type="number" name="amount" min="1" step="0.01" value="${+t.amount}" required></label>
  <label class="f"><span>شروط الصرف (كل شرط في سطر)</span><textarea class="input" name="rules" rows="5">${esc((t.rules || []).join('\n'))}</textarea></label>
  <b style="font-size:13.5px">المستندات المطلوبة</b><div id="codocs">${(t.docs || []).map(d => coDocRow(t, d)).join('')}</div>
  <button type="button" class="btn sm sec" id="codocadd">+ مستند</button>
  <label class="row" style="margin:12px 0"><input type="checkbox" name="active" ${t.active ? 'checked' : ''}> المنحة متاحة للتقديم</label>
  <p class="muted" style="font-size:12.5px">التعديل يسري على الطلبات الجديدة فقط.</p>
  <div id="ferr"></div><div class="acts"><button class="btn" type="submit">حفظ</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`;
async function companyAdmLoad() { const r = await call('GRT_CO_ADMIN'); if (!r.success) { toast(r.message, true); return false; } S.coAdm = r; return true; }
function bindCompanyAdmin(app) {
  app.querySelectorAll('[data-goto]').forEach(b => b.onclick = () => { location.hash = b.dataset.goto; });
  if (!location.hash.startsWith('#/grantsadmin/company')) return;
  const A = S.coAdm || {}, save = async (form, action, p, ok) => {
    const r = await busy(form.querySelector('[type=submit]'), () => call(action, p)); if (!r.success) { form.querySelector('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
    S.coAt = 0; closeModal(); toast(ok); render(); };
  app.querySelectorAll('[data-cof]').forEach(b => b.onclick = () => { S.coF = b.dataset.cof; softRender(); });
  app.querySelectorAll('[data-coed]').forEach(b => b.onclick = () => { const c = (A.contacts || []).find(x => x.id === b.dataset.coed);
    openModal(coContactForm(c), m => { const f = m.querySelector('#cocf'); f.onsubmit = e => { e.preventDefault(); save(f, 'GRT_CO_CONTACT_SAVE', { ...formData(f), places: [...f.querySelectorAll('[data-cpl]:checked')].map(x => x.value), id: c ? c.id : undefined }, 'اتحفظت البيانات ✓'); }; }); });
  app.querySelectorAll('[data-codel]').forEach(b => b.onclick = async () => { const c = (A.contacts || []).find(x => x.id === b.dataset.codel);
    if (!await uiConfirm({ title: 'حذف مسئول', msg: `حذف بيانات «${c.name}»؟ لو عايز تخفيه مؤقتاً استخدم «تعديل» وشيل علامة «ظاهر للموظفين».`, tone: 'bad', okText: 'حذف' })) return;
    const r = await busy(b, () => call('GRT_CO_CONTACT_DEL', { id: c.id })); if (!r.success) return toast(r.message, true); S.coAt = 0; toast('اتحذف'); render(); });
  app.querySelectorAll('[data-cotype]').forEach(b => b.onclick = () => { const t = (A.types || []).find(x => x.code === b.dataset.cotype);
    openModal(coTypeForm(t), m => {
      const f = m.querySelector('#cotf'), box = m.querySelector('#codocs');
      const wire = () => box.querySelectorAll('.sc-dr').forEach(r => { r.querySelector('[data-drdel]').onclick = () => r.remove(); const a = r.querySelector('[data-dall]'); a.onchange = () => { r.querySelector('[data-drel]').hidden = a.checked; }; });
      m.querySelector('#codocadd').onclick = () => { box.insertAdjacentHTML('beforeend', coDocRow(t)); wire(); box.lastElementChild.querySelector('[data-dn]').focus(); }; wire();
      f.onsubmit = e => { e.preventDefault(); const bad = m2 => { f.querySelector('#ferr').innerHTML = `<div class="alert bad">${esc(m2)}</div>`; };
        const docs = [...box.querySelectorAll('.sc-dr')].map(r => { const all = r.querySelector('[data-dall]').checked; return { n: r.querySelector('[data-dn]').value.trim(), ...(all ? {} : { r: [...r.querySelectorAll('.sc-rl input:checked')].map(x => x.value), o: r.querySelector('[data-dopt]').checked }) }; }).filter(d => d.n);
        if (!docs.length) return bad('أضف مستنداً واحداً على الأقل.');
        const none = docs.find(d => d.r && !d.r.length); if (none) return bad(`اختر الحالات المطلوب فيها «${none.n}» أو علّم «مطلوب في كل الحالات».`);
        save(f, 'GRT_CO_TYPE_SAVE', { type: t.code, amount: f.amount.value, rules: f.rules.value.split('\n').map(x => x.trim()).filter(Boolean), docs, active: f.active.checked }, 'اتحفظت القواعد ✓'); }; }); });
}
