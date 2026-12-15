// ───────── تقرير المجلس الشهري (migration 195): لقطة شهرية تلقائية أول كل شهر + طباعة PDF ─────────
const brMonthNow = () => todayEg().slice(0, 7);
const brPrevMonth = m => { const [y, mo] = m.split('-').map(Number), d = new Date(y, mo - 2, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };
const brLbl = m => String(m || '').replace('-', '/');
const brDelta = (cur, prev, inv) => { cur = +cur || 0; prev = +prev || 0; if (!prev) return ''; const d = Math.round((cur - prev) * 100 / Math.abs(prev)); return d ? `<small class="${(d > 0) !== !!inv ? 'up' : 'dn'}">${d > 0 ? '▲' : '▼'} ${numAr(Math.abs(d))}٪ عن الشهر السابق</small>` : '<small>بدون تغيير</small>'; };
const canBoardRep = () => (isStaff() && (can('reports.view') || can('finance.view') || can('governance.view'))) || !!(S.me && S.me.profile && S.me.profile.boardRoleToday);
function boardRepView() {
  const r = S.brep || {}, f = r.finance || {}, b = r.benefits || {}, a = r.activities || {}, dv = r.devices || {}, g = r.grants || {}, mb = r.members || {}, cp = r.caps || {}, du = r.dues || {};
  const late = r.late || [], lateN = late.reduce((s, x) => s + (+x.n || 0), 0);
  const kpi = (l, v, sub, c = '') => `<div class="br-kpi ${c}"><small>${l}</small><b>${v}</b>${sub || ''}</div>`;
  return `<div class="card br-hd"><div><small>تقرير المجلس الشهري</small><h2>شهر ${brLbl(r.month)}</h2>
      <span class="muted">${S.brepLive ? '● الشهر الجاري — أرقام حية حتى الآن' : 'لقطة محفوظة ' + (r.generatedAt ? ymd(new Date(r.generatedAt)) : '')}</span></div>
    <div class="br-tools"><input class="input" type="month" id="brM" value="${esc(r.month || '')}" max="${brMonthNow()}">
      <button class="btn" data-act="brPrint">🖨️ PDF</button>${S.brepLive ? '' : '<button class="btn sec" data-act="brRefresh" title="إعادة الحساب من القيود الحالية">↻ تحديث</button>'}</div></div>
  <div class="br-grid">
    ${kpi('الإيرادات', money(f.revenue) + ' ج', brDelta(f.revenue, f.prevRevenue), 'ok')}
    ${kpi('المصروفات', money(f.expense) + ' ج', brDelta(f.expense, f.prevExpense, true), 'bad')}
    ${kpi('الصافي', money((+f.revenue || 0) - (+f.expense || 0)) + ' ج', '', (+f.revenue || 0) >= (+f.expense || 0) ? 'ok' : 'bad')}
    ${kpi('المزايا للأعضاء', money(b.total) + ' ج', `<small>${numAr(b.people || 0)} مستفيد</small>`)}
    ${kpi('أرصدة آخر الشهر', money((+f.bank || 0) + (+f.cash || 0)) + ' ج', `<small>بنك ${money(f.bank)} · خزينة ${money(f.cash)} · عهد ${money(f.custody)}</small>`)}
    ${kpi('طلبات متأخرة', numAr(lateN), '', lateN ? 'bad' : 'ok')}
  </div>
  <div class="card"><h2>💰 الإيرادات والمصروفات حسب الحساب</h2>${(f.byAccount || []).map(x => `<div class="kv"><span>${esc(x.name)} <small class="muted">${esc(x.type)}</small></span><b class="${x.type === 'إيرادات' ? 'ok' : ''}">${money(x.amount)} ج</b></div>`).join('') || '<div class="empty">لا قيود في الشهر</div>'}</div>
  <div class="card"><h2>🤝 المزايا حسب النوع</h2>${(b.byCategory || []).map(x => `<div class="kv"><span>${esc(x.category)} <small class="muted">${numAr(x.people)} مستفيد</small></span><b>${money(x.total)} ج</b></div>`).join('') || '<div class="empty">لا مزايا مسجّلة</div>'}</div>
  <div class="card"><h2>🚌 الأنشطة والحجوزات</h2>
    <div class="kv"><span>حجوزات جديدة</span><b>${numAr(a.newBookings || 0)}</b></div><div class="kv"><span>إلغاءات</span><b>${numAr(a.cancelled || 0)}</b></div>
    ${(a.list || []).map(x => `<div class="kv"><span>${esc(x.title)} <small class="muted">${esc(String(x.date || '').replace(/-/g, '/'))}</small></span><b>${numAr(x.people)} مشترك${+x.present ? ' · حضر ' + numAr(x.present) : ''}</b></div>${+x.subsidy || +x.paid || +x.ratings ? `<div class="kv" style="font-size:13px"><span class="muted">↳ دعم النقابة ${money(x.subsidy)} ج · محصّل ${money(x.paid)} ج</span><span>${+x.ratings ? '⭐ ' + numAr(x.rating) + ' <small class="muted">(' + numAr(x.ratings) + ')</small>' : ''}</span></div>` : ''}`).join('')}
    ${(a.list || []).some(x => +x.subsidy) ? `<div class="kv"><span><b>إجمالي دعم النقابة للأنشطة</b></span><b>${money((a.list || []).reduce((t, x) => t + (+x.subsidy || 0), 0))} ج</b></div>` : ''}</div>
  ${r.integrity ? `<div class="card"><h2>${r.integrity.ok ? '✅' : '⚠️'} سلامة الدفاتر</h2><div class="kv"><span>آخر فحص تلقائي ${esc(String(r.integrity.at).slice(0, 10).replace(/-/g, '/'))}</span><b class="${r.integrity.ok ? '' : 'bad-t'}">${r.integrity.ok ? 'متوازنة وسليمة' : numAr(r.integrity.issues) + ' مشكلة'}</b></div></div>` : ''}
  <div class="card"><h2>📱 الأجهزة والمنح والعضوية</h2>
    <div class="kv"><span>طلبات أجهزة جديدة</span><b>${numAr(dv.requests || 0)}</b></div><div class="kv"><span>أجهزة سُلّمت</span><b>${numAr(dv.delivered || 0)}</b></div>
    <div class="kv"><span>طلبات منح مقدَّمة</span><b>${numAr(g.submitted || 0)}</b></div><div class="kv"><span>منح صُرفت</span><b>${numAr(g.paid || 0)} (${money(g.paidAmount)} ج)</b></div><div class="kv"><span>منح مرفوضة</span><b>${numAr(g.rejected || 0)}</b></div>
    <div class="kv"><span>معيّنون جدد</span><b>${numAr(mb.new || 0)}</b></div><div class="kv"><span>بلغوا المعاش</span><b>${numAr(mb.retired || 0)}</b></div><div class="kv"><span>شكاوى ومقترحات</span><b>${numAr(mb.tickets || 0)}</b></div></div>
  ${r.caps ? `<div class="card"><h2>🏛️ سقوف قرارات المجلس</h2>${(cp.items || []).map(x => `<div class="kv"><span>قرار ${esc(x.no || '')} <small class="muted">${esc(x.text)}</small></span><b>${money(x.spent)} من ${money(x.cap)} ج${+x.monthSpent ? ` <small class="muted">(هذا الشهر ${money(x.monthSpent)})</small>` : ''}</b></div><div class="br-cap"><s style="width:${Math.min(100, Math.round(100 * (+x.spent || 0) / (+x.cap || 1)))}%"></s></div>`).join('') || '<div class="empty">لا قرارات ذات سقف مالي</div>'}
    ${+cp.unlinked ? `<div class="alert">⚠️ ${numAr(cp.unlinked)} شيك هذا الشهر (${money(cp.unlinkedAmount)} ج) غير مربوط بقرار مجلس — اربطها من شاشة الشيك ليظهر المنصرف الفعلي.</div>` : ''}</div>` : ''}
  ${r.dues ? `<div class="card"><h2>🧾 مستحقات على الأعضاء</h2><div class="kv"><span>متبقٍ على حجوزات الأنشطة <small class="muted">${numAr(du.bookings || 0)} حجز · ${numAr(du.people || 0)} عضو</small></span><b class="${+du.amount ? 'bad' : 'ok'}">${money(du.amount)} ج</b></div></div>` : ''}
  <div class="card"><h2>⏰ الطلبات المتأخرة</h2>${late.map(x => `<div class="kv"><span>${esc(x.k)}</span><b class="${+x.n ? 'bad' : 'ok'}">${+x.n ? numAr(x.n) : '✓ لا يوجد'}</b></div>`).join('')}</div>`;
}
function boardRepHTML() {
  const r = S.brep || {}, f = r.finance || {}, b = r.benefits || {}, a = r.activities || {}, dv = r.devices || {}, g = r.grants || {}, mb = r.members || {}, cp = r.caps || {}, du = r.dues || {};
  const th = x => `<thead><tr>${x.map(c => `<th${c[1] ? ` class="c" style="width:${c[1]}"` : ''}>${c[0]}</th>`).join('')}</tr></thead>`;
  const kpi = (l, v, c = '') => `<div class="ed-kpi ${c}"><small>${l}</small><b>${v}</b></div>`;
  const pct = (c, p) => { c = +c || 0; p = +p || 0; return p ? (c >= p ? '+' : '−') + numAr(Math.abs(Math.round((c - p) * 100 / p))) + '٪' : '—'; };
  const body = `<div class="ed-kpi4">${kpi('الإيرادات', money(f.revenue) + ' ج', 'green')}${kpi('المصروفات', money(f.expense) + ' ج', 'rose')}${kpi('الصافي', money((+f.revenue || 0) - (+f.expense || 0)) + ' ج')}${kpi('المزايا', money(b.total) + ' ج', 'amber')}</div>
    <div class="ed-sec">أولاً: الموقف المالي</div>
    <table class="ed-tbl">${th([['البند'], ['هذا الشهر', '110px'], ['الشهر السابق', '110px'], ['التغير', '70px']])}<tbody>
      <tr><td>الإيرادات</td><td class="c"><b>${money(f.revenue)}</b></td><td class="c">${money(f.prevRevenue)}</td><td class="c">${pct(f.revenue, f.prevRevenue)}</td></tr>
      <tr><td>المصروفات</td><td class="c"><b>${money(f.expense)}</b></td><td class="c">${money(f.prevExpense)}</td><td class="c">${pct(f.expense, f.prevExpense)}</td></tr>
      <tr><td>المزايا المقدَّمة للأعضاء</td><td class="c"><b>${money(b.total)}</b></td><td class="c">${money(b.prevTotal)}</td><td class="c">${pct(b.total, b.prevTotal)}</td></tr></tbody></table>
    <table class="ed-tbl">${th([['الحساب'], ['النوع', '80px'], ['المبلغ', '110px']])}<tbody>${(f.byAccount || []).map(x => `<tr><td>${esc(x.code)} — ${esc(x.name)}</td><td class="c">${esc(x.type)}</td><td class="c">${money(x.amount)}</td></tr>`).join('') || '<tr><td colspan="3" class="c">لا قيود في الشهر</td></tr>'}</tbody></table>
    <table class="ed-tbl">${th([['الرصيد في آخر الشهر'], ['المبلغ', '110px']])}<tbody><tr><td>البنك (1102)</td><td class="c">${money(f.bank)}</td></tr><tr><td>الخزينة (1101)</td><td class="c">${money(f.cash)}</td></tr><tr><td>العُهد (1103)</td><td class="c">${money(f.custody)}</td></tr></tbody></table>
    ${r.integrity ? `<p style="margin:4px 0 10px;font-size:12px">${r.integrity.ok ? '✔ الدفاتر متوازنة وسليمة' : '⚠ فحص الدفاتر: ' + numAr(r.integrity.issues) + ' مشكلة'} — آخر فحص تلقائي ${esc(String(r.integrity.at).slice(0, 10).replace(/-/g, '/'))}.</p>` : ''}
    <div class="ed-sec">ثانياً: المزايا حسب النوع</div>
    <table class="ed-tbl">${th([['النوع'], ['المستفيدون', '80px'], ['المبلغ', '110px']])}<tbody>${(b.byCategory || []).map(x => `<tr><td>${esc(x.category)}</td><td class="c">${numAr(x.people)}</td><td class="c">${money(x.total)}</td></tr>`).join('') || '<tr><td colspan="3" class="c">لا يوجد</td></tr>'}</tbody></table>
    <div class="ed-sec">ثالثاً: الأنشطة والحجوزات والأجهزة والمنح</div>
    <table class="ed-tbl">${th([['النشاط'], ['التاريخ', '72px'], ['المشتركون', '62px'], ['الحضور', '52px'], ['دعم النقابة', '80px'], ['المحصّل', '80px'], ['التقييم', '52px']])}<tbody>${(a.list || []).map(x => `<tr><td>${esc(x.title)}</td><td class="c">${esc(String(x.date || '').replace(/-/g, '/'))}</td><td class="c">${numAr(x.people)}</td><td class="c">${+x.present ? numAr(x.present) : '—'}</td><td class="c">${money(x.subsidy)}</td><td class="c">${money(x.paid)}</td><td class="c">${+x.ratings ? numAr(x.rating) + '/٥' : '—'}</td></tr>`).join('') || '<tr><td colspan="7" class="c">لا أنشطة في الشهر</td></tr>'}
      ${(a.list || []).length > 1 ? `<tr><td colspan="4"><b>الإجمالي</b></td><td class="c"><b>${money((a.list || []).reduce((t, x) => t + (+x.subsidy || 0), 0))}</b></td><td class="c"><b>${money((a.list || []).reduce((t, x) => t + (+x.paid || 0), 0))}</b></td><td></td></tr>` : ''}</tbody></table>
    <table class="ed-tbl">${th([['المؤشر'], ['العدد', '110px']])}<tbody>
      <tr><td>حجوزات أنشطة جديدة / إلغاءات</td><td class="c">${numAr(a.newBookings || 0)} / ${numAr(a.cancelled || 0)}</td></tr>
      <tr><td>طلبات أجهزة جديدة / سُلّمت</td><td class="c">${numAr(dv.requests || 0)} / ${numAr(dv.delivered || 0)}</td></tr>
      <tr><td>طلبات منح مقدَّمة / مصروفة / مرفوضة</td><td class="c">${numAr(g.submitted || 0)} / ${numAr(g.paid || 0)} / ${numAr(g.rejected || 0)}</td></tr>
      <tr><td>قيمة المنح المصروفة</td><td class="c">${money(g.paidAmount)} ج</td></tr>
      <tr><td>معيّنون جدد / بلغوا المعاش / شكاوى ومقترحات</td><td class="c">${numAr(mb.new || 0)} / ${numAr(mb.retired || 0)} / ${numAr(mb.tickets || 0)}</td></tr></tbody></table>
    ${r.caps ? `<div class="ed-sec">رابعاً: سقوف قرارات المجلس والمستحقات</div>
    <table class="ed-tbl">${th([['القرار'], ['السقف', '90px'], ['المنصرف', '90px'], ['منه هذا الشهر', '90px'], ['المتبقي', '90px']])}<tbody>${(cp.items || []).map(x => `<tr><td>${esc(x.no || '')} — ${esc(x.text)}</td><td class="c">${money(x.cap)}</td><td class="c">${money(x.spent)}</td><td class="c">${money(x.monthSpent)}</td><td class="c"><b>${money(x.left)}</b></td></tr>`).join('') || '<tr><td colspan="5" class="c">لا قرارات ذات سقف مالي</td></tr>'}</tbody></table>
    <table class="ed-tbl">${th([['البند'], ['القيمة', '160px']])}<tbody>
      <tr><td>شيكات الشهر غير المربوطة بقرار مجلس</td><td class="c">${numAr(cp.unlinked || 0)} (${money(cp.unlinkedAmount)} ج)</td></tr>
      <tr><td>متبقٍ على الأعضاء في حجوزات الأنشطة</td><td class="c">${money(du.amount)} ج — ${numAr(du.people || 0)} عضو</td></tr></tbody></table>` : ''}
    <div class="ed-sec">${r.caps ? 'خامساً' : 'رابعاً'}: الطلبات المتأخرة</div>
    <table class="ed-tbl">${th([['البند'], ['العدد', '80px']])}<tbody>${(r.late || []).map(x => `<tr><td>${esc(x.k)}</td><td class="c"><b>${+x.n ? numAr(x.n) : '—'}</b></td></tr>`).join('')}</tbody></table>`;
  return erpDoc({ kind: 'تقرير المجلس الشهري', code: 'BRD-M', refLbl: 'الشهر', refNo: brLbl(r.month), date: todayEg(),
    ctrl: [['الفترة', `${String(r.from || '').replace(/-/g, '/')} — ${String(r.to || '').replace(/-/g, '/')}`], ['عدد القيود', numAr(f.entries || 0)]],
    title: 'تقرير المجلس الشهري — ' + brLbl(r.month), sub: S.brepLive ? 'الشهر الجاري (حتى تاريخ الطباعة)' : 'لقطة الشهر المحفوظة', body, style: 'mod' });
}
async function brLoad(month, refresh) {
  const r = await call('REP_BOARD_MONTH', { month, refresh: !!refresh }); if (!r.success) { toast(r.message, true); return false; }
  S.brep = r.report; S.brepLive = r.live; return true;
}
function bindBoardRep() {
  if (!location.hash.startsWith('#/boardreport')) return;
  const app = $('#app'), m = $('#brM');
  if (m) m.onchange = () => { if (m.value) location.hash = '#/boardreport/' + m.value; };
  app.querySelectorAll('[data-act=brPrint]').forEach(b => b.onclick = () => printDoc(boardRepHTML()));
  app.querySelectorAll('[data-act=brRefresh]').forEach(b => b.onclick = async () => { if (await busy(b, () => brLoad(S.brep.month, true))) { toast('اتحدّث ✓'); render(); } });
}
