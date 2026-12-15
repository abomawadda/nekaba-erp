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

