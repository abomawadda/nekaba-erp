// ───────── خدمات المعاش (migration 197): العضو قبل معاشه بـ 6 شهور يعرف موعده والمستندات المطلوبة ومزاياه بعد المعاش،
//           والإدارة (retire.manage) تتابع «مهمة التكريم» لكل محال: مطلوب ← مُجدول ← تم / لا يلزم ─────────
const RET_ST = { 'مطلوب': 'warn', 'مُجدول': 'info', 'تم': 'ok', 'لا يلزم': '' };
const retD = s => s ? String(s).slice(0, 10).replace(/-/g, '/') : '—';
const retLeft = d => { d = +d || 0; if (d <= 0) return 'النهارده'; if (d < 45) return `${numAr(d)} يوم`; const m = Math.round(d / 30.4); return `${numAr(m)} ${m <= 10 ? 'شهور' : 'شهر'} تقريباً`; };
// كارت الرئيسية: يظهر للعضو النشط داخل فترة الـ 6 شهور فقط
function retHomeCard() {
  const r = S.homeRet; if (!r || !r.window || r.state === 'معاش' || !(+r.days > 0)) return '';
  return `<div class="m-sec"><a class="m-note ret-note" href="#/myretire"><span>🎖️</span><div><b>خدمات المعاش — فاضل ${retLeft(r.days)}</b><small>معاشك يوم ${retD(r.ret_date)} · جهّز مستنداتك واعرف مزاياك بعد المعاش</small></div><i>‹</i></a></div>`;
}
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
function retireAdminView() {
  const r = S.retA || {}, F = S.retF || 'open', items = r.items || [];
  const L = items.filter(x => F === 'all' || (F === 'open' ? ['مطلوب', 'مُجدول'].includes(x.status) : x.status === F));
  const n = k => items.filter(x => k === 'open' ? ['مطلوب', 'مُجدول'].includes(x.status) : x.status === k).length;
  const chip = (k, l, c) => `<button class="att-chip ${F === k ? 'on' : ''}" data-retf="${k}">${l} <b>${numAr(c)}</b></button>`;
  const cfg = r.config || {};
  return `<div class="card"><h2>🎖️ خدمات المعاش والتكريم</h2>
      <div class="muted">كل عضو باقي على معاشه ${numAr(cfg.months || 6)} شهور أو أقل يوصله إشعار بالمستندات والمزايا، ويتفتح له هنا مهمة تكريم.</div>
      <div class="att-chips" style="margin-top:10px">${chip('open', 'مفتوحة', n('open'))}${chip('مطلوب', 'لم يُجدول', n('مطلوب'))}${chip('مُجدول', 'مُجدول', n('مُجدول'))}${chip('تم', 'تم التكريم', n('تم'))}${chip('all', 'الكل', items.length)}</div>
      <div class="row" style="margin-top:8px;gap:6px;flex-wrap:wrap"><button class="btn sec" data-act="retPrint">🖨️ كشف التكريم</button><button class="btn sec" data-act="retCfg">⚙️ المستندات والمزايا</button></div></div>
    <div class="card fair-list">${L.map(x => `<div class="fair-it ret-it">
        <span class="fair-rk">${+x.days > 0 ? numAr(Math.ceil(x.days / 30.4)) + '<small>ش</small>' : '✓'}</span>
        <div class="fair-b"><b>${esc(x.full_name || '—')}</b><small><span dir="ltr">${esc(x.job_id || '')}</span>${x.workplace ? ' · ' + esc(x.workplace) : ''}${x.job_title ? ' · ' + esc(x.job_title) : ''}</small>
          <small>المعاش: <b>${retD(x.ret_date)}</b>${+x.days > 0 ? ' (بعد ' + retLeft(x.days) + ')' : ''}${x.farewell_date ? ` · التكريم: <b>${retD(x.farewell_date)}</b>${x.place ? ' ' + esc(x.place) : ''}` : ''} · المستندات ${numAr((x.docs_done || []).length)}/${numAr((cfg.docs || []).length)}</small>
          ${x.notes ? `<small class="muted">📝 ${esc(x.notes)}</small>` : ''}</div>
        <div class="ret-acts"><span class="pill ${RET_ST[x.status] || ''}">${esc(x.status)}</span><button class="btn sm sec" data-retedit="${x.personId}">تحديث</button></div></div>`).join('') || '<div class="empty">لا يوجد</div>'}</div>
    ${(r.upcoming || []).length ? `<div class="card"><h3>⏳ بعدهم (خلال الـ 6 شهور اللي بعد كده)</h3><div class="fair-list">${r.upcoming.map(x => `<div class="fair-it"><div class="fair-b"><b>${esc(x.full_name)}</b><small><span dir="ltr">${esc(x.job_id || '')}</span>${x.workplace ? ' · ' + esc(x.workplace) : ''} · المعاش ${retD(x.ret_date)}</small></div></div>`).join('')}</div></div>` : ''}`;
}
function retireHTML() {
  const r = S.retA || {}, L = (r.items || []).filter(x => x.status !== 'لا يلزم');
  const rows = L.map((x, i) => `<tr><td class="c">${numAr(i + 1)}</td><td class="c"><b dir="ltr">${esc(x.job_id || '')}</b></td><td class="nm"><b>${esc(x.full_name || '')}</b></td><td>${esc(x.workplace || '')}</td>
    <td class="c">${retD(x.ret_date)}</td><td class="c">${retD(x.farewell_date)}</td><td>${esc(x.place || '')}</td><td class="c"><b>${esc(x.status)}</b></td></tr>`).join('');
  const body = `<table class="ed-tbl"><thead><tr><th class="c" style="width:30px">م</th><th class="c" style="width:64px">الوظيفي</th><th>الاسم</th><th>جهة العمل</th><th class="c" style="width:76px">تاريخ المعاش</th><th class="c" style="width:76px">موعد التكريم</th><th>المكان</th><th class="c" style="width:64px">الحالة</th></tr></thead><tbody>${rows}</tbody></table>`;
  return erpDoc({ kind: 'كشف تكريم المحالين للمعاش', code: 'RETIRE', refLbl: 'العدد', refNo: numAr(L.length), date: todayEg(), title: 'كشف تكريم المحالين للمعاش', body,
    status: `${numAr(L.filter(x => x.status === 'تم').length)} تم`, statusCls: 'ok', style: 'mod', sigCols: () => [['شئون الأعضاء', ''], ['الأمين العام', ''], ['رئيس اللجنة', '']] });
}
async function retLoad() { const r = await call('RET_LIST'); if (r.success) S.retA = r; return r; }
function bindRetire() {
  const h = location.hash, app = $('#app');
  if (!h.startsWith('#/retireadmin')) return;
  app.querySelectorAll('[data-retf]').forEach(b => b.onclick = () => { S.retF = b.dataset.retf; S.retKeep = 1; render(); });
  app.querySelectorAll('[data-act=retPrint]').forEach(b => b.onclick = () => printDoc(retireHTML()));
  app.querySelectorAll('[data-act=retCfg]').forEach(b => b.onclick = () => {
    const c = (S.retA || {}).config || {};
    openModal(`<h3>⚙️ المستندات والمزايا</h3><form id="retCfgF">
      <label class="f"><span>التنبيه قبل المعاش بـ (شهور)</span><input class="input" name="months" type="number" min="1" max="24" value="${+c.months || 6}"></label>
      <label class="f"><span>المستندات المطلوبة (كل مستند في سطر)</span><textarea class="input" name="docs" rows="5">${esc((c.docs || []).join('\n'))}</textarea></label>
      <label class="f"><span>مزايا ما بعد المعاش (كل ميزة في سطر)</span><textarea class="input" name="benefits" rows="5">${esc((c.benefits || []).join('\n'))}</textarea></label>
      <div id="ferr"></div><div class="acts"><button class="btn" type="submit">حفظ</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`, () => {
      $('#retCfgF').onsubmit = async e => { e.preventDefault(); const d = formData(e.target), lines = s => String(s || '').split('\n').map(x => x.trim()).filter(Boolean);
        const r = await busy(e.target.querySelector('[type=submit]'), () => call('RET_CONFIG', { months: d.months, docs: lines(d.docs), benefits: lines(d.benefits) }));
        if (!r.success) { $('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
        closeModal(); toast('اتحفظ ✓'); render(); };
    });
  });
  app.querySelectorAll('[data-retedit]').forEach(b => b.onclick = () => {
    const x = ((S.retA || {}).items || []).find(i => i.personId === b.dataset.retedit); if (!x) return;
    const docs = ((S.retA || {}).config || {}).docs || [], done = x.docs_done || [];
    openModal(`<h3>🎖️ ${esc(x.full_name)}</h3><form id="retF">
      <div class="muted" style="margin-bottom:8px">المعاش ${retD(x.ret_date)}${x.phone ? ` · <a href="tel:${esc(x.phone)}" dir="ltr">${esc(x.phone)}</a>` : ''}</div>
      <label class="f"><span>الحالة</span><select class="input" name="status">${Object.keys(RET_ST).map(s => `<option ${x.status === s ? 'selected' : ''}>${s}</option>`).join('')}</select></label>
      <div class="grid2"><label class="f"><span>موعد التكريم</span><input class="input" type="date" name="farewell_date" value="${esc(x.farewell_date || '')}"></label>
        <label class="f"><span>المكان</span><input class="input" name="place" value="${esc(x.place || '')}" maxlength="120" placeholder="مقر النقابة"></label></div>
      ${docs.length ? `<div class="f"><span>المستندات المستلمة</span>${docs.map((d, i) => `<label class="row" style="gap:6px;align-items:center;margin:4px 0"><input type="checkbox" data-doc="${i}" ${done.includes(i) ? 'checked' : ''}> ${esc(d)}</label>`).join('')}</div>` : ''}
      <label class="f"><span>ملاحظات (هدية، شهادة، ...)</span><textarea class="input" name="notes" rows="2">${esc(x.notes || '')}</textarea></label>
      <label class="row" style="gap:6px;align-items:center"><input type="checkbox" name="notify" ${x.status === 'مُجدول' ? '' : 'checked'}> ابعت للعضو دعوة بموعد التكريم (لو الحالة مُجدول)</label>
      <div id="ferr"></div><div class="acts"><button class="btn" type="submit">حفظ</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`, m => {
      $('#retF').onsubmit = async e => { e.preventDefault(); const d = formData(e.target);
        const dd = [...m.querySelectorAll('[data-doc]')].filter(i => i.checked).map(i => +i.dataset.doc);
        const r = await busy(e.target.querySelector('[type=submit]'), () => call('RET_SAVE', { personId: x.personId, status: d.status, farewell_date: toEnDigits(d.farewell_date || ''), place: d.place, notes: d.notes, docs_done: dd, notify: d.notify && d.status === 'مُجدول' ? 'true' : '' }));
        if (!r.success) { $('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
        S.retA.items = S.retA.items.map(i => i.personId === x.personId ? r.item : i);
        closeModal(); toast(d.notify && d.status === 'مُجدول' ? 'اتحفظ ✓ ووصلت الدعوة للعضو' : 'اتحفظ ✓'); S.retKeep = 1; render(); };
    });
  });
}
