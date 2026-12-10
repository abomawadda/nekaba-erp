// ───────── حجز الأجهزة: سيناريو التشغيل + التقارير الاحترافية + عرض الموبايل ─────────
// مراحل العرض كما تُدار فعلياً: إعداد ← حجز مفتوح ← تأكيد وتجهيز وتسليم ← إقفال
const DVB_FLOW = [
  ['مسودة', '١', 'الإعداد', 'إدخال الأجهزة والكميات المحجوزة على نظام الشركة، والتواصل مع أعضاء الأولوية قبل النشر'],
  ['مفتوح للحجز', '٢', 'الحجز', 'الأعضاء يحجزون بالترتيب الزمني بالثانية حتى موعد الغلق أو نفاد الكمية'],
  ['مرحلة التأكيد', '٣', 'التأكيد والتسليم', 'الاتصال بكل عضو للتأكيد، رفع الطلبية للشركة، ثم «جاهز» عند وصول الجهاز و«استلم» بعد التوقيع'],
  ['منتهٍ', '٤', 'الإقفال', 'كل الطلبات مستلمة أو ملغاة، والتقرير الختامي معتمد'],
];
const DVB_ST = ['طلب', 'انتظار', 'مؤكد', 'جاهز للاستلام', 'مستلم', 'ملغى'];
const DVB_CK = { member: 'اعتذار العضو / عدم الرد', supply: 'نفاد أو سحب الجهاز', price: 'تغيّر السعر', other: 'أخرى' };
const dvbPct = (a, b) => b ? Math.round(a * 100 / b) : 0;
const dvbHrs = (a, b) => (a && b) ? (new Date(b) - new Date(a)) / 3600000 : null;
const dvbDur = h => h == null ? '—' : h < 1 ? numAr(Math.max(1, Math.round(h * 60))) + ' دقيقة' : h < 48 ? numAr(Math.round(h)) + ' ساعة' : numAr(Math.round(h / 24)) + ' يوم';
const dvbAvg = a => { const v = a.filter(x => x != null); return v.length ? v.reduce((s, x) => s + x, 0) / v.length : null; };
const dvbMe = () => (S.me && S.me.profile && S.me.profile.person && S.me.profile.person.full_name) || (S.me && S.me.username) || '';

// لوحة سير العمل على بطاقة العرض: المرحلة الحالية + ما ينتظر المسئول الآن + الزر التالي
function dvbFlowHTML(o) {
  const idx = Math.max(0, DVB_FLOW.findIndex(x => x[0] === o.status)), its = o.items || [];
  const s = k => its.reduce((a, i) => a + Number(i[k] || 0), 0), q = s('quantity'), bk = s('booked'), cf = s('confirmed'), dl = s('delivered'), wt = s('waiting');
  const pend = Math.max(0, bk - cf), toDeliver = Math.max(0, cf - dl), prio = (S.dvbPrio || []).filter(x => !x.booked).length;
  const closeAt = o.close_at ? new Date(o.close_at) : null, closed = closeAt && closeAt < new Date();
  const tasks = {
    'مسودة': [[its.length ? `✓ ${numAr(its.length)} جهاز بكمية ${numAr(q)}` : 'أضف أجهزة العرض وكمياتها', its.length ? 'ok' : 'bad'],
      [its.some(i => !(i.plansCalc || []).length) ? 'جهاز بلا خطة سداد' : '✓ خطط السداد محددة', its.some(i => !(i.plansCalc || []).length) ? 'bad' : 'ok'],
      [prio ? `${numAr(prio)} عضو له أولوية لم يُتواصل معه/لم يُحجز له` : '✓ أعضاء الأولوية', prio ? 'warn' : 'ok'],
      [o.close_at ? `موعد الغلق ${dvbTs(o.close_at)}` : 'حدد موعد غلق الحجز', o.close_at ? 'ok' : 'warn']],
    'مفتوح للحجز': [[`${numAr(bk)} حجز من ${numAr(q)} · متبقٍ ${numAr(Math.max(0, q - bk))}`, 'ok'], [`${numAr(wt)} في قائمة الانتظار`, wt ? 'warn' : 'ok'],
      [closeAt ? (closed ? 'انتهى موعد الحجز — اغلق وابدأ التأكيد' : `يُغلق ${dvbTs(o.close_at)}`) : 'بلا موعد غلق', closed ? 'bad' : 'ok']],
    'مرحلة التأكيد': [[pend ? `${numAr(pend)} طلب ينتظر اتصال التأكيد` : '✓ كل الطلبات مؤكدة', pend ? 'warn' : 'ok'],
      [toDeliver ? `${numAr(toDeliver)} جهاز مؤكد لم يُسلَّم بعد` : '✓ لا أجهزة معلّقة التسليم', toDeliver ? 'warn' : 'ok'],
      [`${numAr(dl)} مستلم من ${numAr(cf)} مؤكد`, 'ok'], [wt ? `${numAr(wt)} منتظر — رحّلهم عند أي إلغاء` : '✓ لا منتظرين', wt ? 'warn' : 'ok']],
    'منتهٍ': [[`${numAr(dl)} جهاز مستلم · نسبة التسليم ${numAr(dvbPct(dl, bk))}٪`, 'ok']],
  }[o.status] || [];
  return `<div class="dvfl">${DVB_FLOW.map((f, i) => `<div class="dvfl-s ${i < idx ? 'done' : i === idx ? 'on' : ''}" title="${esc(f[3])}"><i>${i < idx ? '✓' : f[1]}</i><span>${f[2]}</span></div>`).join('')}</div>
    <div class="dvfl-h">${esc((DVB_FLOW[idx] || [])[3] || '')}</div>
    <div class="dvfl-t">${tasks.map(([t, c]) => `<span class="${c}">${t}</span>`).join('')}</div>`;
}

// ── الإحصاءات المشتركة بين الشاشة والمطبوع ──
function dvbStats(rows) {
  const by = st => rows.filter(r => r.status === st), live = rows.filter(r => r.status !== 'ملغى');
  const cnt = Object.fromEntries(DVB_ST.map(s => [s, by(s).length]));
  const sum = (a, f) => a.reduce((x, r) => x + Number(f(r) || 0), 0);
  const booked = cnt['طلب'] + cnt['مؤكد'] + cnt['جاهز للاستلام'] + cnt['مستلم'], conf = cnt['مؤكد'] + cnt['جاهز للاستلام'] + cnt['مستلم'];
  const members = new Set(live.map(r => r.person && r.person.id)).size;
  const items = {}; rows.forEach(r => { const k = r.item_id; const x = items[k] = items[k] || { name: [r.item.brand, r.item.product, r.item.capacity].filter(Boolean).join(' '), price: r.item.total_price, offer: r.offer_title, n: Object.fromEntries(DVB_ST.map(s => [s, 0])), value: 0 };
    x.n[r.status]++; if (r.status !== 'ملغى' && r.status !== 'انتظار') x.value += Number(r.item.total_price || 0); });
  const grp = f => { const m = {}; live.forEach(r => { const k = f(r) || '—'; m[k] = (m[k] || 0) + 1; }); return Object.entries(m).sort((a, b) => b[1] - a[1]); };
  return { cnt, booked, conf, members, total: rows.length, live: live.length,
    value: sum(live.filter(r => r.status !== 'انتظار'), r => r.item.total_price), delivered: sum(by('مستلم'), r => r.item.total_price),
    rConf: dvbPct(conf, booked + cnt['ملغى']), rDel: dvbPct(cnt['مستلم'], conf), rCan: dvbPct(cnt['ملغى'], rows.length),
    tConf: dvbAvg(rows.map(r => dvbHrs(r.requested_at, r.confirmed_at))), tDel: dvbAvg(rows.map(r => dvbHrs(r.confirmed_at, r.delivered_at))),
    prio: live.filter(r => r.priority).length, proxy: live.filter(r => r.by_officer).length, pa: rows.filter(r => r.price_ack === 'pending').length,
    items: Object.values(items).sort((a, b) => a.name.localeCompare(b.name, 'ar')),
    wp: grp(r => r.person && r.person.workplace), plan: grp(r => r.item.plan && r.item.plan.months ? (r.item.plan.months <= 1 ? 'نقداً' : r.item.plan.months + ' شهر') : ''),
    ck: (() => { const m = {}; by('ملغى').forEach(r => { const k = DVB_CK[r.cancel_kind] || 'أخرى'; m[k] = (m[k] || 0) + 1; }); return Object.entries(m).sort((a, b) => b[1] - a[1]); })() };
}

// ── نتائج التقرير: جدول على الكمبيوتر + بطاقات مدمجة على الموبايل ──
function dvbResultsHTML(rows) {
  const cards = rows.map(r => `<div class="dvrc ${r.status === 'ملغى' ? 'dvx' : ''}"><div class="dvrc-h">${r.priority ? '<span class="dvpr">⭐</span>' : ''}<b>${esc(r.person.full_name)}</b><span class="sp"></span>${dvbPill(r.status, r.wait_pos)}</div>
      <div class="dvrc-g"><span><small>الوظيفي</small><b class="mono">${esc(r.person.job_id || '—')}</b></span><span><small>الجهاز</small><b>${esc(r.item.product)}</b></span>
        <span><small>السعر</small><b>${dvbN(r.item.total_price)}</b></span><span><small>الخطة</small><b>${r.item.plan ? dvbPlanShort(r.item.plan) : '—'}</b></span></div>
      <div class="dvrc-f"><span>🏢 ${esc(r.person.workplace || '—')}</span><span>🕒 ${dvbTs(r.requested_at)}</span></div></div>`).join('');
  return `<div class="dvwrap dv-desk"><table class="dvtb"><thead><tr><th>#</th><th>الرقم الوظيفي</th><th>الاسم</th><th>مكان العمل</th><th>الجهاز</th><th>الخطة</th><th>السعر</th><th>وقت الطلب</th><th>الحالة</th></tr></thead><tbody>
    ${rows.map((r, i) => `<tr class="${r.status === 'ملغى' ? 'dvx' : ''}"><td>${i + 1}</td><td class="mono">${esc(r.person.job_id || '')}</td><td>${r.priority ? '⭐ ' : ''}${esc(r.person.full_name)}</td><td>${esc(r.person.workplace || '')}</td><td>${esc(r.item.product)}</td><td>${r.item.plan ? dvbPlanShort(r.item.plan) : ''}</td><td>${dvbN(r.item.total_price)}</td><td>${dvbTs(r.requested_at)}</td><td>${dvbPill(r.status, r.wait_pos)}</td></tr>`).join('')}</tbody></table></div>
    <div class="dv-mob">${cards || '<div class="empty">لا نتائج</div>'}</div>`;
}

// ── التقارير الجاهزة (كلها A4 رسمية بنفس هوية المنظومة) ──
const DVB_DOCS = [
  ['summary', '📊', 'التقرير التشغيلي الشامل', 'المؤشرات ونسب التحويل وزمن التنفيذ والتوزيعات والتفصيل'],
  ['vendor', '🏭', 'كشف الطلبية للشركة', 'الطلبات المؤكدة مجمعة بالجهاز والخطة لرفعها على نظام الشركة'],
  ['delivery', '✍️', 'كشف التسليم والتوقيع', 'الأجهزة المؤكدة والجاهزة بخانة توقيع العضو عند الاستلام'],
  ['calls', '📞', 'كشف اتصالات التأكيد', 'الطلبات التي تنتظر التأكيد بأرقام الهاتف وخانة نتيجة الاتصال'],
  ['waiting', '⏳', 'كشف قائمة الانتظار', 'المنتظرون بترتيبهم لكل جهاز'],
  ['cancel', '❌', 'تقرير الإلغاءات', 'الأسباب والأنواع ومن يحتفظ بالأولوية'],
  ['fair', '⚖️', 'تقرير العدالة والتوزيع', 'أماكن العمل، أصحاب الأولوية، الحجز بالنيابة، وتكرار المستفيدين'],
];
function dvbDocRows() {
  const F = S.dvbRF || {}, q = (F.q || '').trim();
  return (S.dvbRep || []).filter(r => (!F.item || r.item.product === F.item) && (!F.wp || r.person.workplace === F.wp) && (!F.pri || r.priority) && (!q || (r.person.full_name + ' ' + r.person.job_id).includes(q)));
}
function dvbDocHTML(kind) {
  const all = dvbDocRows(), offer = (S.dvbAdm || []).find(o => o.id === S.dvbRepOffer), st = dvbStats(all), meta = DVB_DOCS.find(d => d[0] === kind) || DVB_DOCS[0];
  const scope = offer ? `${esc(offer.title)}${offer.code ? ' (' + esc(offer.code) + ')' : ''} — ${esc(offer.status)}` : 'كل العروض';
  const today = todayEg(), sigs = s => [['مسئول حجز الأجهزة', dvbMe()], ['رئيس اللجنة النقابية', s.chair]];
  const th = a => `<thead><tr>${a.map(x => `<th${x[1] ? ` class="c" style="width:${x[1]}"` : ''}>${x[0]}</th>`).join('')}</tr></thead>`;
  const per = (r, i) => `<td class="c">${numAr(i + 1)}</td><td class="c"><b dir="ltr">${esc(r.person.job_id || '—')}</b></td><td class="nm"><b>${esc(r.person.full_name)}</b>${r.priority ? ' <small style="color:#b45309">⭐</small>' : ''}</td><td>${esc(r.person.workplace || '')}</td>`;
  const kpi = (l, v, c = '') => `<div class="ed-kpi ${c}"><small>${l}</small><b>${v}</b></div>`;
  const dist = (t, g, tot) => `<table class="ed-tbl">${th([[t], ['العدد', '70px'], ['النسبة', '70px']])}<tbody>${g.map(([k, v]) => `<tr><td>${esc(k)}</td><td class="c"><b>${numAr(v)}</b></td><td class="c">${numAr(dvbPct(v, tot))}٪</td></tr>`).join('') || '<tr><td colspan="3" class="c">—</td></tr>'}</tbody></table>`;
  const sortRank = a => a.slice().sort((x, y) => String(x.item.product).localeCompare(String(y.item.product), 'ar') || new Date(x.requested_at) - new Date(y.requested_at));
  let body = '', status = '', land = false;
  if (kind === 'summary') {
    land = true;
    body = `<div class="ed-kpi4">${kpi('إجمالي الطلبات', numAr(st.total))}${kpi('أعضاء مستفيدون', numAr(st.members))}${kpi('محجوز فعلياً', numAr(st.booked), 'amber')}${kpi('مستلم', numAr(st.cnt['مستلم']), 'green')}</div>
      <div class="ed-kpi4">${kpi('نسبة التأكيد', numAr(st.rConf) + '٪')}${kpi('نسبة التسليم من المؤكد', numAr(st.rDel) + '٪', 'green')}${kpi('نسبة الإلغاء', numAr(st.rCan) + '٪', 'rose')}${kpi('قائمة الانتظار', numAr(st.cnt['انتظار']), 'amber')}</div>
      <div class="ed-kpi4">${kpi('متوسط زمن التأكيد', dvbDur(st.tConf))}${kpi('متوسط زمن التسليم', dvbDur(st.tDel))}${kpi('قيمة الأجهزة المحجوزة', dvbN(st.value) + ' ج')}${kpi('قيمة المستلم', dvbN(st.delivered) + ' ج', 'green')}</div>
      <div class="ed-sec">أولاً: الموقف حسب الجهاز</div>
      <table class="ed-tbl">${th([['الجهاز'], ['السعر', '70px'], ['طلب', '48px'], ['مؤكد', '48px'], ['جاهز', '48px'], ['مستلم', '48px'], ['انتظار', '52px'], ['ملغى', '48px'], ['القيمة', '90px']])}
        <tbody>${st.items.map(x => `<tr><td><b>${esc(x.name)}</b>${offer ? '' : `<br><small>${esc(x.offer || '')}</small>`}</td><td class="c">${dvbN(x.price)}</td>${['طلب', 'مؤكد', 'جاهز للاستلام', 'مستلم', 'انتظار', 'ملغى'].map(s => `<td class="c">${x.n[s] ? '<b>' + numAr(x.n[s]) + '</b>' : '—'}</td>`).join('')}<td class="c">${dvbN(x.value)}</td></tr>`).join('')}</tbody>
        <tfoot><tr><th>الإجمالي</th><th></th>${['طلب', 'مؤكد', 'جاهز للاستلام', 'مستلم', 'انتظار', 'ملغى'].map(s => `<th class="c">${numAr(st.cnt[s])}</th>`).join('')}<th class="c">${dvbN(st.value)}</th></tr></tfoot></table>
      <div class="dvdoc-2"><div><div class="ed-sec">ثانياً: حسب مكان العمل</div>${dist('مكان العمل', st.wp.slice(0, 14), st.live)}</div>
        <div><div class="ed-sec">ثالثاً: حسب خطة السداد</div>${dist('الخطة', st.plan, st.live)}<div class="ed-sec">رابعاً: أسباب الإلغاء</div>${dist('السبب', st.ck, st.cnt['ملغى'])}</div></div>
      <div class="ed-sec">ملاحظات تشغيلية</div><div class="ed-box">• أصحاب الأولوية (لم يستفيدوا سابقاً): <b>${numAr(st.prio)}</b> · حجوزات سجلها المسئول بالنيابة: <b>${numAr(st.proxy)}</b> · بانتظار موافقة العضو على سعر جديد: <b>${numAr(st.pa)}</b>.<br>• الخدمة تنظيمية لحجز الأجهزة لدى الشركة ولا يترتب عليها أي أثر مالي على النقابة؛ القيم الواردة للمتابعة فقط.</div>`;
    status = `${numAr(st.total)} طلب`;
  } else if (kind === 'vendor') {
    const rs = sortRank(all.filter(r => ['مؤكد', 'جاهز للاستلام', 'مستلم'].includes(r.status)));
    const g = {}; rs.forEach(r => { const k = [r.item.brand, r.item.product, r.item.model, r.item.capacity].filter(Boolean).join(' ') + ' | ' + (r.item.plan ? dvbPlanShort(r.item.plan) : ''); g[k] = (g[k] || 0) + 1; });
    body = `<div class="ed-sec">أولاً: ملخص الطلبية (${numAr(rs.length)} جهاز)</div><table class="ed-tbl">${th([['الجهاز'], ['الخطة', '90px'], ['العدد', '70px']])}<tbody>${Object.entries(g).map(([k, v]) => { const [a, b] = k.split(' | '); return `<tr><td><b>${esc(a)}</b></td><td class="c">${esc(b)}</td><td class="c"><b>${numAr(v)}</b></td></tr>`; }).join('')}</tbody><tfoot><tr><th colspan="2">الإجمالي</th><th class="c">${numAr(rs.length)}</th></tr></tfoot></table>
      <div class="ed-sec">ثانياً: بيانات الموظفين لإدخالها على نظام الشركة</div>
      <table class="ed-tbl">${th([['م', '30px'], ['الوظيفي', '70px'], ['الاسم'], ['مكان العمل'], ['الجهاز'], ['الخطة', '62px'], ['المقدم', '62px'], ['القسط', '62px'], ['تم الإدخال', '58px']])}
        <tbody>${rs.map((r, i) => `<tr>${per(r, i)}<td>${esc(r.item.product)} ${esc(r.item.capacity || '')}</td><td class="c">${r.item.plan ? dvbPlanShort(r.item.plan) : ''}</td><td class="c">${dvbN(r.item.plan && r.item.plan.down)}</td><td class="c">${r.item.plan && r.item.plan.months > 1 ? dvbN(r.item.plan.inst) : '—'}</td><td class="c">☐</td></tr>`).join('')}</tbody></table>`;
    status = `${numAr(rs.length)} جهاز`;
  } else if (kind === 'delivery') {
    land = true;
    const rs = sortRank(all.filter(r => ['مؤكد', 'جاهز للاستلام', 'مستلم'].includes(r.status)));
    body = `<div class="ed-box">أقر أنا الموقّع أدناه باستلام الجهاز المبيّن قرين اسمي بحالة جيدة ومطابقاً للمواصفات، وأن سداد قيمته يتم مع الشركة وفق الخطة المختارة دون أي التزام مالي على النقابة.</div>
      <table class="ed-tbl dvdoc-sign">${th([['م', '30px'], ['الوظيفي', '70px'], ['الاسم'], ['مكان العمل'], ['الجهاز'], ['الخطة', '62px'], ['الحالة', '70px'], ['الرقم التسلسلي IMEI', '120px'], ['تاريخ الاستلام', '80px'], ['التوقيع', '110px']])}
        <tbody>${rs.map((r, i) => `<tr>${per(r, i)}<td>${esc(r.item.product)} ${esc(r.item.capacity || '')}</td><td class="c">${r.item.plan ? dvbPlanShort(r.item.plan) : ''}</td><td class="c">${r.status === 'مستلم' ? 'مستلم ✓' : esc(r.status === 'جاهز للاستلام' ? 'جاهز' : r.status)}</td><td class="c" dir="ltr" style="font-family:monospace">${esc(r.imei || '')}</td><td class="c">${r.delivered_at ? dt(String(r.delivered_at).slice(0, 10)) : ''}</td><td></td></tr>`).join('')}</tbody></table>`;
    status = `${numAr(rs.length)} جهاز`;
  } else if (kind === 'calls') {
    const rs = sortRank(all.filter(r => r.status === 'طلب' || r.price_ack === 'pending'));
    body = `<table class="ed-tbl">${th([['م', '30px'], ['الوظيفي', '70px'], ['الاسم'], ['مكان العمل'], ['الهاتف', '100px'], ['الجهاز'], ['الخطة', '60px'], ['ملاحظة', '70px'], ['نتيجة الاتصال', '130px']])}
      <tbody>${rs.map((r, i) => `<tr>${per(r, i)}<td class="c" dir="ltr">${esc(r.person.phone || r.person.whatsapp || '—')}</td><td>${esc(r.item.product)}</td><td class="c">${r.item.plan ? dvbPlanShort(r.item.plan) : ''}</td><td class="c">${r.price_ack === 'pending' ? 'موافقة سعر' : ''}</td><td>☐ أكد ☐ اعتذر ☐ لم يرد</td></tr>`).join('') || '<tr><td colspan="9" class="c">لا طلبات تنتظر التأكيد</td></tr>'}</tbody></table>`;
    status = `${numAr(rs.length)} اتصال`;
  } else if (kind === 'waiting') {
    const rs = all.filter(r => r.status === 'انتظار').sort((a, b) => String(a.item.product).localeCompare(String(b.item.product), 'ar') || (a.wait_pos || 0) - (b.wait_pos || 0));
    body = `<table class="ed-tbl">${th([['م', '30px'], ['الوظيفي', '70px'], ['الاسم'], ['مكان العمل'], ['الجهاز'], ['ترتيب الانتظار', '80px'], ['وقت الطلب', '110px'], ['الهاتف', '100px']])}
      <tbody>${rs.map((r, i) => `<tr>${per(r, i)}<td>${esc(r.item.product)}</td><td class="c"><b>${numAr(r.wait_pos || '')}</b></td><td class="c">${dvbTs(r.requested_at)}</td><td class="c" dir="ltr">${esc(r.person.phone || '')}</td></tr>`).join('') || '<tr><td colspan="8" class="c">لا يوجد منتظرون</td></tr>'}</tbody></table>`;
    status = `${numAr(rs.length)} منتظر`;
  } else if (kind === 'cancel') {
    const rs = all.filter(r => r.status === 'ملغى');
    body = `${dist('نوع الإلغاء', st.ck, rs.length)}<div class="ed-sec">التفصيل</div><table class="ed-tbl">${th([['م', '30px'], ['الوظيفي', '70px'], ['الاسم'], ['مكان العمل'], ['الجهاز'], ['النوع', '110px'], ['السبب'], ['الأولوية', '60px']])}
      <tbody>${rs.map((r, i) => `<tr>${per(r, i)}<td>${esc(r.item.product)}</td><td>${esc(DVB_CK[r.cancel_kind] || 'أخرى')}</td><td>${esc(r.cancel_reason || '')}</td><td class="c">${['supply', 'price'].includes(r.cancel_kind) ? 'تحتفظ ✓' : '—'}</td></tr>`).join('') || '<tr><td colspan="8" class="c">لا إلغاءات</td></tr>'}</tbody></table>`;
    status = `${numAr(rs.length)} إلغاء`;
  } else if (kind === 'fair') {
    const live = all.filter(r => r.status !== 'ملغى'), per2 = {}; live.forEach(r => { const k = r.person.id; per2[k] = per2[k] || { p: r.person, n: 0, pr: r.priority }; per2[k].n++; });
    const multi = Object.values(per2).filter(x => x.n > 1).sort((a, b) => b.n - a.n);
    body = `<div class="ed-kpi4">${kpi('أعضاء مستفيدون', numAr(st.members))}${kpi('أصحاب أولوية خدموا', numAr(new Set(live.filter(r => r.priority).map(r => r.person.id)).size), 'green')}${kpi('حجز بالنيابة', numAr(st.proxy), 'amber')}${kpi('أعضاء بأكثر من جهاز', numAr(multi.length), 'rose')}</div>
      <div class="ed-sec">أولاً: التوزيع حسب مكان العمل</div>${dist('مكان العمل', st.wp, st.live)}
      <div class="ed-sec">ثانياً: أعضاء حجزوا أكثر من جهاز</div><table class="ed-tbl">${th([['م', '30px'], ['الوظيفي', '70px'], ['الاسم'], ['مكان العمل'], ['عدد الأجهزة', '80px']])}
        <tbody>${multi.map((x, i) => `<tr><td class="c">${numAr(i + 1)}</td><td class="c"><b dir="ltr">${esc(x.p.job_id || '')}</b></td><td class="nm"><b>${esc(x.p.full_name)}</b></td><td>${esc(x.p.workplace || '')}</td><td class="c"><b>${numAr(x.n)}</b></td></tr>`).join('') || '<tr><td colspan="5" class="c">لا يوجد</td></tr>'}</tbody></table>`;
    status = `${numAr(st.members)} عضو`;
  }
  return { land, html: erpDoc({ kind: 'تقرير تشغيلي', code: 'DVB-' + kind.toUpperCase(), refLbl: 'النطاق', refNo: offer ? (offer.code || 'عرض') : 'الكل', date: today,
    ctrl: [['الخدمة', 'حجز الأجهزة'], ['عدد السجلات', numAr(all.length)]], title: meta[2], sub: `${scope} · ${meta[3]}`, body, status, statusCls: 'ok', sigCols: sigs, style: 'mod' }) };
}

function dvbReportsView() {
  const all = S.dvbRep || [], F = S.dvbRF || {}, rows = dvbRepRows(), uniq = a => [...new Set(a.filter(Boolean))].sort(), st = dvbStats(rows);
  const bars = (t, g) => { const mx = Math.max(1, ...g.map(x => x[1])); return `<div class="card"><h2>${t}</h2>${g.slice(0, 10).map(([k, v]) => `<div class="dvhb"><span title="${esc(k)}">${esc(k)}</span><i style="width:${Math.max(4, v * 55 / mx)}%"></i><em>${v}</em></div>`).join('') || '<div class="empty">—</div>'}</div>`; };
  const sel = (k, lbl, opts) => `<select class="input" data-dvrf="${k}"><option value="">${lbl}</option>${opts.map(o => `<option ${F[k] === o ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>`;
  const rate = (l, v, sub, c = '') => `<div class="dvrt ${c}"><b>${v}</b><small>${l}</small>${sub ? `<em>${sub}</em>` : ''}</div>`;
  return `<div class="card"><h2>📊 تقارير حجز الأجهزة<span class="sp"></span><button class="btn sm sec" data-act="dvbCsv">⬇️ Excel</button></h2>
    <div class="dvrep-f"><select class="input" id="dvbRO"><option value="">كل العروض</option>${(S.dvbAdm || []).map(o => `<option value="${o.id}" ${S.dvbRepOffer === o.id ? 'selected' : ''}>${esc(o.title)}</option>`).join('')}</select>
      ${sel('item', 'كل الأجهزة', uniq(all.map(r => r.item.product)))}${sel('wp', 'كل أماكن العمل', uniq(all.map(r => r.person.workplace)))}
      <input class="input" data-dvrf="q" placeholder="اسم أو رقم وظيفي" value="${esc(F.q || '')}"></div>
    <div class="row" style="margin-top:6px;gap:12px;flex-wrap:wrap"><label class="chk"><input type="checkbox" data-dvrf="pri" ${F.pri ? 'checked' : ''}> ⭐ أصحاب الأولوية</label><label class="chk"><input type="checkbox" data-dvrf="pa" ${F.pa ? 'checked' : ''}> بانتظار موافقة سعر</label></div>
    <div class="dvrep-k">${[['', 'الإجمالي', rows.length], ...DVB_ST.map(s => [s, s === 'جاهز للاستلام' ? 'جاهز' : s, st.cnt[s]])].map(([k, t, v]) => `<div class="${(F.st || '') === k ? 'on' : ''}" data-dvst="${k}"><b>${v}</b><small>${t}</small></div>`).join('')}</div>
    <div class="dvrts">${rate('نسبة التأكيد', numAr(st.rConf) + '٪', 'من المحجوز')}${rate('نسبة التسليم', numAr(st.rDel) + '٪', 'من المؤكد', 'g')}${rate('نسبة الإلغاء', numAr(st.rCan) + '٪', '', 'r')}
      ${rate('زمن التأكيد', dvbDur(st.tConf), 'متوسط')}${rate('زمن التسليم', dvbDur(st.tDel), 'بعد التأكيد')}${rate('أعضاء مستفيدون', numAr(st.members), st.prio ? '⭐ ' + numAr(st.prio) + ' أولوية' : '')}</div>
    <div class="mut">قيمة الأجهزة المحجوزة: <b>${dvbN(st.value)}</b> ج · المستلمة: <b>${dvbN(st.delivered)}</b> ج — للمتابعة فقط، لا أثر مالي على النقابة</div></div>
  <div class="card"><h2>🖨️ التقارير والكشوف الجاهزة<span class="sp"></span><small class="mut">${S.dvbRepOffer ? 'للعرض المختار' : 'اختر عرضاً لكشوف التشغيل'}</small></h2>
    <div class="dvdocs">${DVB_DOCS.map(([k, i, t, d]) => `<button type="button" data-act="dvbDoc" data-k="${k}"><i>${i}</i><b>${t}</b><small>${d}</small></button>`).join('')}</div></div>
  <div class="dvgrid2">${bars('📦 حسب الجهاز', st.items.map(x => [x.name, DVB_ST.filter(s => s !== 'ملغى').reduce((a, s) => a + x.n[s], 0)]).sort((a, b) => b[1] - a[1]))}${bars('🏢 حسب مكان العمل', st.wp)}
  ${bars('🗓️ حسب خطة السداد', st.plan)}${bars('❌ أسباب الإلغاء', st.ck)}</div>
  <div class="card"><h2>📋 النتائج (${rows.length})</h2>${dvbResultsHTML(rows)}</div>`;
}

// إيصال استلام فردي (A4 عمودي) برمز QR يحمل رقم الطلب والرقم الوظيفي وIMEI وتاريخ الاستلام
function dvbReceiptHTML(r) {
  const p = r.person || {}, it = r.item || {}, pl = it.plan, d = String(r.delivered_at || new Date().toISOString()).slice(0, 10);
  const ref = r.req_no || String(r.id || '').slice(0, 8).toUpperCase();
  return erpDoc({ kind: 'إيصال استلام', code: 'DVB-RCPT', refLbl: 'رقم الطلب', refNo: ref, date: d, compact: true, style: 'cls',
    qrData: `NEKABA-DVB|${ref}|${p.job_id || ''}|${r.imei || '-'}|${d}`,
    ctrl: [['العرض', r.offer_title || '—']], title: 'إيصال استلام جهاز', sub: 'خدمة حجز الأجهزة — بلا أي التزام مالي على النقابة', status: 'مستلم ✓', statusCls: 'ok',
    sigCols: () => [['العضو المستلم', p.full_name], ['مسئول حجز الأجهزة', r.delivered_by || dvbMe()]],
    body: edGrid([[6, 'اسم العضو', `<b>${esc(p.full_name || '')}</b>`], [3, 'الرقم الوظيفي', `<b dir="ltr">${esc(p.job_id || '')}</b>`], [3, 'مكان العمل', esc(p.workplace || '')],
        [6, 'الجهاز', `<b>${dvbName(it)}</b> ${esc(it.capacity || '')}`], [6, 'IMEI / الرقم التسلسلي', r.imei ? `<b dir="ltr" style="font-family:monospace">${esc(r.imei)}</b>` : '—'],
        [3, 'قيمة الجهاز', `${dvbN(it.total_price)} ج`], [3, 'خطة السداد', pl ? (pl.months <= 1 ? 'نقداً' : numAr(pl.months) + ' شهر') : '—'],
        [3, 'المقدم', pl ? dvbN(pl.down) + ' ج' : '—'], [3, 'القسط الشهري', pl && pl.months > 1 ? dvbN(pl.inst) + ' ج' : '—'],
        [6, 'تاريخ الاستلام', dvbTs(r.delivered_at) || dt(d)], [6, 'ملاحظة', esc(r.delivery_note || '—')]])
      + `<div class="ed-box">أقر أنا الموقّع أدناه باستلام الجهاز المبيّن أعلاه بحالة جيدة ومطابقاً للمواصفات، وأن سداد قيمته يتم مع الشركة وفق الخطة المختارة، ولا يترتب على اللجنة النقابية أي التزام مالي تجاهه.</div>` });
}
