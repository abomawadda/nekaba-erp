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

