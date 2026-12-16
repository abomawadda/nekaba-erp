// ───────── حجز الأجهزة (تنظيم ودعم فقط — لا أثر مالي) ─────────
// مرحلة الحجز (ترتيب بالثانية، الأعداد مخفية عن العضو) ثم مرحلة التأكيد المنفصلة (للمسئولين).
// الأولوية لمن لم يستفد سابقاً: تظهر للمسئول والإدارة فقط.
const DVB_ICON = { mobile: '📱', laptop: '💻', acc: '🎧', gaming: '🎮', cordless: '☎️', router: '📶', mifi: '📡', repeater: '🔁', simrouter: '📲' };
const dvbIcon = (t, types) => ((types || S.dvbTypes || []).find(x => x.code === t) || {}).icon || DVB_ICON[t] || '📦';
const DVB_PILL = { 'طلب': 'pv', 'انتظار': 'py', 'مؤكد': 'pg', 'جاهز للاستلام': 'pb', 'مستلم': 'pg', 'ملغى': 'pr' };
const dvbPill = (s, w) => `<span class="dvp ${DVB_PILL[s] || ''}">${s === 'انتظار' && w ? 'انتظار ' + w : esc(s)}</span>`;
const dvbPlanShort = p => p.months <= 1 ? 'نقداً' : p.months + ' شهر';
// بطاقة حجز الأجهزة في رئيسية العضو: طلباتي الجارية أو العرض المفتوح
function dvbHomeCard() {
  const of = S.homeDvb; if (!of) return '';
  const open = of.filter(f => f.status === 'مفتوح للحجز'), mine = of.flatMap(f => (f.mine || []).filter(m => !['ملغى', 'مستلم'].includes(m.status)).map(m => ({ ...m, ot: f.title })));
  const lbl = { 'طلب': 'طلبك مسجّل', 'مؤكد': 'تم تأكيد حجزك ✅', 'جاهز للاستلام': 'جاهز للاستلام 📦', 'انتظار': 'في قائمة الانتظار' };
  return `<div class="m-sec"><div class="m-sec-hd"><h3>📱 حجز الأجهزة</h3><a href="#/devices">${open.length ? 'تصفّح العروض' : 'الأجهزة'}</a></div>
    ${mine.slice(0, 3).map(m => `<a class="m-note" href="#/mytrips"><span>${dvbIcon(m.item.type_code)}</span><div><b>${dvbName(m.item)}</b><small>${lbl[m.status] || esc(m.status)} · ترتيبك #${m.rank}${m.ot ? ' · ' + esc(m.ot) : ''}</small></div><i>‹</i></a>`).join('')}
    ${open.length ? open.map(f => `<a class="m-note" href="#/devices"><span>🛍️</span><div><b>${esc(f.title)} — الحجز مفتوح</b><small>${numAr((f.items || []).length)} جهاز متاح بالتقسيط${f.close_at ? ' · الحجز حتى ' + esc(String(f.close_at).slice(0, 10)) : ''}</small></div><i>‹</i></a>`).join('')
      : mine.length ? '' : '<a class="m-note" href="#/devices"><span>📱</span><div><b>لا يوجد عرض مفتوح الآن</b><small>نبلغك فور فتح الحجز على عروض الأجهزة</small></div><i>‹</i></a>'}</div>`;
}

// ─── لوحة المسئول والإدارة ───
function dvbKpis(items) {
  const s = k => items.reduce((a, i) => a + Number(i[k] || 0), 0), q = s('quantity');
  return `<div class="dvk"><div><b>${q}</b><small>محجوز باسم المسئولين</small></div><div class="g"><b>${s('confirmed')}</b><small>مؤكد/محوّل</small></div>
    <div class="y"><b>${s('waiting')}</b><small>قائمة انتظار</small></div><div class="r"><b>${Math.max(q - s('booked'), 0)}</b><small>متبقٍ متاح</small></div></div>
    <div class="dvbar"><i style="width:${q ? Math.min(100, Math.round(s('confirmed') * 100 / q)) : 0}%"></i></div>`;
}
// رسائل واتساب جاهزة حسب حالة الطلب (تُفتح في واتساب للمراجعة قبل الإرسال)
const dvbWa = (ph, txt) => { let n = String(ph || '').replace(/\D/g, ''); if (n.startsWith('0')) n = '2' + n; else if (!n.startsWith('20')) n = '20' + n; return esc(`https://wa.me/${n}?text=${encodeURIComponent(txt)}`); };
function dvbWaText(r) {
  const nm = (r.person.full_name || '').split(' ')[0], dev = [r.item.brand, r.item.product, r.item.capacity].filter(Boolean).join(' '), pl = r.item.plan ? dvbPlanTxt(r.item.plan) : '';
  const sig = `\n\nمسئول حجز الأجهزة — ${ORG_COMMITTEE}`, hi = `الأستاذ/ ${nm}، السلام عليكم ورحمة الله.\n`;
  if (r.price_ack === 'pending') return hi + `تم تحديث سعر جهاز ${dev} إلى ${dvbN(r.item.total_price)}. برجاء فتح «حجز الأجهزة» في تطبيق النقابة للموافقة أو الاعتذار حتى نكمل إجراءات طلبك.` + sig;
  return hi + ({
    'طلب': `بخصوص حجزك جهاز ${dev} (${pl}) — ترتيبك #${r.rank}.\nبرجاء تأكيد رغبتك في استكمال الطلب بالرد بـ «تأكيد» أو «اعتذار» حتى نرفع الطلبية للشركة.`,
    'مؤكد': `تم تأكيد طلبك لجهاز ${dev} (${pl}) ورفعه للشركة. سنبلغك فور وصول الجهاز وتحديد موعد الاستلام.`,
    'جاهز للاستلام': `جهازك ${dev} وصل وجاهز للاستلام ✅\nبرجاء الحضور لمقر اللجنة النقابية ومعك بطاقة الرقم القومي للتوقيع على كشف التسليم.`,
    'مستلم': `نشكرك على ثقتك؛ تم تسليمك جهاز ${dev}. نتمنى لك استخداماً موفقاً، ولأي ملاحظة نحن في خدمتك.`,
    'انتظار': `طلبك لجهاز ${dev} في قائمة الانتظار برقم ${r.wait_pos || ''}. سنبلغك فور توفر جهاز لك.`,
    'ملغى': `نعتذر، تم إلغاء طلب جهاز ${dev}${r.cancel_reason ? ' — ' + r.cancel_reason : ''}.${['supply', 'price'].includes(r.cancel_kind) ? '\nتحتفظ بأولويتك في العرض القادم.' : ''}`,
  }[r.status] || `بخصوص طلبك لجهاز ${dev}.`) + sig;
}
const dvbWaPrio = x => `الأستاذ/ ${(x.person.full_name || '').split(' ')[0]}، السلام عليكم ورحمة الله.\nلديك أولوية في عرض الأجهزة القادم لأنك لم تحصل على جهاز في العروض السابقة. هل ترغب في حجز جهاز؟ أخبرنا بالنوع المطلوب لنسجله لك قبل فتح الحجز للجميع.\n\nمسئول حجز الأجهزة — ${ORG_COMMITTEE}`;
function dvbReqRow(r) {
  const p = r.person, ph = p.whatsapp || p.phone, act = (to, t, c = '') => `<button class="btn sm ${c}" data-act="dvbAct" data-to="${to}" data-id="${r.id}">${t}</button>`;
  const dlv = `<button class="btn sm gold" data-act="dvbDeliver" data-id="${r.id}">استلم</button>`;
  const acts = (S.dvbOffer.status === 'مرحلة التأكيد' ? (r.status === 'طلب' ? act('مؤكد', '✔ تأكيد') : r.status === 'مؤكد' ? act('جاهز للاستلام', 'جاهز') + dlv : r.status === 'جاهز للاستلام' ? dlv : '') : '')
    + (r.status === 'مستلم' ? `<button class="btn sm sec" data-act="dvbReceipt" data-id="${r.id}">🧾 إيصال</button><button class="btn sm sec" data-act="dvbImei" data-id="${r.id}">${r.imei ? '✏️ IMEI' : '+ IMEI'}</button>` : '')
    + (r.status === 'انتظار' ? `<button class="btn sm" data-act="dvbPromote" data-id="${r.id}">⬆ ترحيل</button>` : '')
    + (r.status === 'مستلم' && S.dvbIsAdmin ? act('ملغى', 'إلغاء / إرجاع', 'sec') : '')
    + (!['ملغى', 'مستلم'].includes(r.status) ? `<button class="btn sm sec" data-act="dvbReprice" data-id="${r.id}">💲 السعر</button>` + act('ملغى', 'إلغاء', 'sec') : '');
  const pa = r.price_ack === 'pending' ? `<div class="dvp py" style="display:inline-block;margin-top:3px">⏳ بانتظار موافقة العضو على السعر: ${dvbN(r.price_prev.total)} ← ${dvbN(r.item.total_price)}</div>`
    : r.item.current_price != null && Number(r.item.current_price) !== Number(r.item.total_price) && !['ملغى', 'مستلم'].includes(r.status) ? `<div class="mut">سعر الطلب ${dvbN(r.item.total_price)} — السعر الحالي للجهاز ${dvbN(r.item.current_price)}</div>` : '';
  return `<div class="dvr ${r.status === 'ملغى' ? 'dvx' : ''} ${r.priority ? 'pri' : ''}"><div class="dvr-k">${r.status === 'ملغى' ? '—' : '#' + r.rank}</div>
    <div class="dvr-b"><div class="dvr-h">${r.priority ? '<span class="dvpr" title="لم يستفد سابقاً">⭐</span>' : ''}<b${gridPP(p)}>${esc(p.full_name)}</b><span class="sp"></span>${dvbPill(r.status, r.wait_pos)}</div>
      <div class="dvr-l"><span class="mono">${esc(p.job_id || '')}</span><button class="cp" data-act="dvbCopy" data-t="${esc(p.job_id || '')}" title="نسخ">📋</button>
        <span class="mut">${esc(p.workplace || '')}${p.job_title ? ' · ' + esc(p.job_title) : ''}</span></div>
      <div class="dvr-l">🕒 ${dvbTs(r.requested_at)} · ${esc(r.item.product)} · <span class="mut">${dvbPlanTxt(r.item.plan)}</span></div>
      <div class="dvr-l">💰 <b>${dvbN(r.item.total_price)}</b></div>${pa}
      ${r.status === 'مستلم' ? `<div class="dvr-l">📦 استلم ${dvbTs(r.delivered_at)}${r.imei ? ` · IMEI <b class="mono" dir="ltr">${esc(r.imei)}</b>` : ''}${r.delivered_by ? ` · سلّمه ${esc(r.delivered_by)}` : ''}</div>` : ''}
      ${r.status === 'جاهز للاستلام' && r.ready_at ? `<div class="mut">جاهز منذ ${dvbTs(r.ready_at)}${r.reminded_at ? ' · أُرسل تذكير' : ''}</div>` : ''}
      ${r.by_officer ? '<div class="mut">سجّله المسئول</div>' : ''}${r.cancel_reason ? `<div class="mut">سبب الإلغاء: ${esc(r.cancel_reason)}</div>` : ''}
      <div class="dvr-f"><div class="dvc">${p.phone ? `<a href="tel:${esc(p.phone)}">📞 <span dir="ltr">${esc(p.phone)}</span></a>` : ''}${ph ? `<a href="${dvbWa(ph, dvbWaText(r))}" target="_blank" rel="noopener" title="رسالة جاهزة حسب حالة الطلب">💬 واتساب</a>` : ''}</div><span class="sp"></span>${acts}</div></div></div>`;
}
function dvbPriorityList() {
  const l = S.dvbPrio || [];
  return `<div class="card"><h2>⭐ أعضاء لم يتمكنوا من الحصول على جهاز سابقاً (${l.length})</h2>
    <div class="alert warn">هؤلاء لهم أولوية العدالة: تواصل معهم <b>قبل نشر العرض</b> — إن طلب أحدهم جهازاً (أو أي جهاز آخر) سجّل الحجز باسمه من «حجز لعضو». هذه القائمة لا تظهر للأعضاء.</div>
    ${l.map(x => `<div class="dvpl"><div style="flex:1"><b${gridPP(x.person)}>${esc(x.person.full_name)}</b> <span class="mono">${esc(x.person.job_id || '')}</span>
        <div class="mut">${esc(x.person.workplace || '')}${x.last ? ` · آخر طلب: ${esc(x.last.product)} (${esc(x.last.offer)}) ${dvbTs(x.last.requested_at)}` : ''}</div>
        <div class="dvc">${x.person.phone ? `<a href="tel:${esc(x.person.phone)}">📞 <span dir="ltr">${esc(x.person.phone)}</span></a>` : ''}${x.person.whatsapp || x.person.phone ? `<a href="${dvbWa(x.person.whatsapp || x.person.phone, dvbWaPrio(x))}" target="_blank" rel="noopener">💬 واتساب</a>` : ''}</div>
        ${x.contact ? `<div class="mut">آخر تواصل: <b>${esc(x.contact.outcome)}</b>${x.contact.note ? ' — ' + esc(x.contact.note) : ''} · ${dvbTs(x.contact.at)}</div>` : ''}</div>
      <div class="dva2">${x.booked ? '<span class="dvp pg">محجوز له ✓</span>' : `<button class="btn sm" data-act="dvbProxy" data-job="${esc(x.person.job_id || '')}">حجز له</button>`}
        <button class="btn sm sec" data-act="dvbContact" data-pid="${x.person.id}">تسجيل تواصل</button></div></div>`).join('') || '<div class="empty">لا يوجد أعضاء لهم أولوية حالياً</div>'}</div>`;
}
// مدير المنظومة (SYS_ADMIN): أدوات الحذف النهائي في مرحلة الاختبار
const isSysAdmin = () => ((S.me || {}).roles || []).includes('SYS_ADMIN');
function dvbAdminView() {
  const offers = S.dvbAdm || [], f = S.dvbOffer && offers.find(o => o.id === S.dvbOffer.id);
  if (f) S.dvbOffer = f;
  const tab = S.dvbTab || 'offers';
  const tl = [['offers', '🛒', 'العروض'], ['stock', '📦', 'المخزون'], ['reports', '📊', 'التقارير'], ['prio', '⭐', 'الأولوية', (S.dvbPrio || []).filter(x => !x.booked).length], ['types', '🗂️', 'الأنواع'], ...(S.dvbIsAdmin ? [['limits', '🔢', 'الحدود']] : [])];
  const tabs = `<div class="dvt dvt-main" style="--n:${tl.length > 5 ? 3 : tl.length}">${tl
    .map(([k, i, t, n]) => `<button class="${tab === k ? 'on' : ''}" data-act="dvbTab" data-t="${k}"><i>${i}</i><span>${t}</span>${n ? `<em>${numAr(n)}</em>` : ''}</button>`).join('')}</div>`;
  if (tab === 'prio') return tabs + dvbPriorityList();
  if (tab === 'reports') return tabs + dvbReportsView();
  if (tab === 'stock') return tabs + dvbStockView();
  if (tab === 'types') return tabs + `<div class="card"><h2>🗂️ أنواع الأجهزة<span class="sp"></span><button class="btn sm" data-act="dvbType">+ نوع جديد</button></h2>
      ${(S.dvbTypes || []).map(t => `<div class="kv"><span>${t.icon} <b>${esc(t.name)}</b><div class="mut">المواصفات: ${(t.spec_fields || []).map(esc).join('، ')}</div></span><button class="btn sm sec" data-act="dvbType" data-code="${t.code}">تعديل</button></div>`).join('')}</div>`;
  if (tab === 'limits') return tabs + `<div class="card"><h2>🔢 رفع الحد الأقصى لعضو (الإدارة فقط)</h2><div class="mut">الحد الافتراضي جهازان لكل عضو في العرض الواحد.</div>
      <form id="dvbLim" class="row" style="margin-top:8px"><input class="input" name="jobId" placeholder="الرقم الوظيفي" required style="flex:1"><input class="input" name="max" inputmode="numeric" placeholder="الحد" style="width:70px" required>
        <input class="input" name="reason" placeholder="السبب" style="flex:2"><button class="btn">حفظ</button></form>
      ${(S.dvbLimits || []).map(l => `<div class="kv"><span><b${gridPP(l)}>${esc(l.full_name)}</b> <span class="mono">${esc(l.job_id)}</span><div class="mut">${esc(l.reason || '')}</div></span><b>${l.max} أجهزة</b></div>`).join('')}</div>`;
  return tabs + `<div class="card"><button class="btn" data-act="dvbOffer">+ عرض جديد</button></div>
    ${offers.map(o => `<div class="card dvoa ${f && f.id === o.id ? 'sel' : ''}"><h2>🛒 ${esc(o.title)}<span class="sp"></span><span class="dvs ${o.status === 'مفتوح للحجز' ? 'ok' : o.status === 'مرحلة التأكيد' ? 'y' : ''}">${esc(o.status)}</span></h2>
      <div class="mut">${o.code ? `<bdi>${esc(o.code)}</bdi> · ` : ''}${numAr(o.items.length)} جهاز${o.close_at ? ` · غلق الحجز <bdi>${dvbTs(o.close_at)}</bdi>` : ''}</div>
      ${dvbFlowHTML(o)}${dvbKpis(o.items)}
      <div class="row" style="margin-top:8px;flex-wrap:wrap"><button class="btn sm" data-act="dvbOpen" data-id="${o.id}">الطلبات والأجهزة</button>
        <button class="btn sm sec" data-act="dvbOffer" data-id="${o.id}">تعديل</button>
        <button class="btn sm sec" data-act="dvbPriceLog" data-id="${o.id}">سجل الأسعار</button>
        ${o.status === 'مسودة' ? `<button class="btn sm gold" data-act="dvbStatus" data-s="مفتوح للحجز" data-id="${o.id}">نشر وفتح الحجز</button>` : ''}
        ${o.status === 'مفتوح للحجز' ? `<button class="btn sm gold" data-act="dvbStatus" data-s="مرحلة التأكيد" data-id="${o.id}">غلق الحجز وبدء التأكيد</button>` : ''}
        ${o.status === 'مرحلة التأكيد' ? `<button class="btn sm sec" data-act="dvbOfferDoc" data-k="calls" data-id="${o.id}">📞 كشف الاتصالات</button><button class="btn sm sec" data-act="dvbOfferDoc" data-k="vendor" data-id="${o.id}">🏭 طلبية الشركة</button><button class="btn sm sec" data-act="dvbOfferDoc" data-k="delivery" data-id="${o.id}">✍️ كشف التسليم</button><button class="btn sm sec" data-act="dvbStatus" data-s="منتهٍ" data-id="${o.id}">إقفال العرض</button>` : ''}
        ${o.status === 'منتهٍ' ? `<button class="btn sm sec" data-act="dvbOfferDoc" data-k="summary" data-id="${o.id}">📊 التقرير الختامي</button>` : ''}
        ${isSysAdmin() ? `<button class="btn sm bad" data-act="dvbPurge" data-id="${o.id}" title="لمدير المنظومة: حذف العرض بكل طلباته وإشعاراته">🗑️ حذف نهائي</button>` : ''}</div></div>`).join('')}
    ${f ? dvbOfferDetail(f) : ''}`;
}
function dvbRepRows() {
  const F = S.dvbRF || {}, q = (F.q || '').trim();
  return (S.dvbRep || []).filter(r => (!F.item || r.item.product === F.item) && (!F.st || r.status === F.st) && (!F.wp || r.person.workplace === F.wp)
    && (!F.pri || r.priority) && (!F.pa || r.price_ack === 'pending') && (!q || srchHas(q, r.person.full_name + ' ' + r.person.job_id)));
}
function dvbStockView() {
  const F = S.dvbSF || {}, offers = (S.dvbAdm || []).filter(o => F.offer ? o.id === F.offer : o.status !== 'منتهٍ');
  const rows = offers.flatMap(o => o.items.map(i => ({ ...i, o }))).filter(i => (!F.type || i.type_code === F.type) && (!F.q || [i.brand, i.product, i.model].join(' ').toLowerCase().includes(F.q.toLowerCase())));
  const left = i => Math.max(0, i.quantity - i.booked), tot = k => rows.reduce((a, i) => a + Number(typeof k === 'function' ? k(i) : i[k] || 0), 0);
  const low = rows.filter(i => i.active !== false && left(i) === 0);
  return `<div class="card"><h2>📦 مخزون الأجهزة<span class="sp"></span>${offers.length === 1 || F.offer ? `<button class="btn sm" data-act="dvbItem" data-offer="${(offers[0] || {}).id || ''}">+ إدخال جهاز</button>` : ''}</h2>
    <div class="mut">الكمية = ما حجزه المسئولون باسمهم على نظام الشركة. المتبقي = الكمية − المحجوز للأعضاء.</div>
    <div class="dvrep-f" style="margin-top:8px"><select class="input" data-dvsf="offer"><option value="">العروض الجارية</option>${(S.dvbAdm || []).map(o => `<option value="${o.id}" ${F.offer === o.id ? 'selected' : ''}>${esc(o.title)} — ${esc(o.status)}</option>`).join('')}</select>
      <select class="input" data-dvsf="type"><option value="">كل الأنواع</option>${(S.dvbTypes || []).map(t => `<option value="${t.code}" ${F.type === t.code ? 'selected' : ''}>${t.icon} ${esc(t.name)}</option>`).join('')}</select>
      <input class="input" data-dvsf="q" placeholder="🔍 بحث" value="${esc(F.q || '')}"></div>
    <div class="dvk" style="grid-template-columns:repeat(5,1fr)"><div><b>${rows.length}</b><small>صنف</small></div><div><b>${tot('quantity')}</b><small>الكمية</small></div><div class="g"><b>${tot('booked')}</b><small>محجوز</small></div><div class="y"><b>${tot('waiting')}</b><small>انتظار</small></div><div class="r"><b>${tot(left)}</b><small>متبقٍ</small></div></div>
    ${low.length ? `<div class="alert warn" style="margin-top:8px">⚠️ نفدت كمية ${low.length} صنف: ${low.map(i => esc(i.product)).join('، ')} — زِد الكمية إن حجزت الشركة أجهزة إضافية (يُصعَّد المنتظرون تلقائياً)</div>` : ''}</div>
  ${offers.length ? '' : '<div class="card empty">لا توجد عروض — أنشئ عرضاً من تبويب العروض</div>'}
  ${offers.map(o => { const its = rows.filter(i => i.o.id === o.id); return `<div class="card"><h2>🛒 ${esc(o.title)}<span class="sp"></span><span class="dvs ${o.status === 'مفتوح للحجز' ? 'ok' : ''}">${esc(o.status)}</span> <button class="btn sm" data-act="dvbItem" data-offer="${o.id}">+ جهاز</button></h2>
    ${its.map(i => { const l = left(i), pct = i.quantity ? Math.min(100, Math.round(i.booked * 100 / i.quantity)) : 0; return `<div class="dvst ${i.active === false ? 'dvx' : ''}">
      <div class="dvst-im">${dvbImg(i)}</div>
      <div class="dvst-b"><div class="dvr-h"><small class="mut">${esc(i.brand || '')}</small><span class="sp"></span>${i.active === false ? '<span class="dvp">مخفي</span>' : ''}<span class="dvp ${l ? 'pg' : 'pr'}">${l ? 'متبقٍ ' + l : 'نفد'}</span></div>
        <b>${esc([i.product, i.model].filter(Boolean).join(' '))}</b> <small class="mut">${esc(i.capacity || '')}</small>
        <div class="dvst-m"><b>${dvbN(i.total_price)}</b> · ${(i.plansCalc || []).map(dvbPlanShort).join(' / ')}</div>
        <div class="dvbar"><i style="width:${pct}%;background:${pct >= 100 ? '#c0392b' : '#22a06b'}"></i></div>
        <div class="dvst-n"><span>محجوز <b>${i.booked}</b></span><span>مؤكد <b>${i.confirmed}</b></span><span>مستلم <b>${i.delivered}</b></span><span>انتظار <b>${i.waiting}</b></span></div>
        <div class="dvr-f"><div class="dvqty"><button data-act="dvbQty" data-id="${i.id}" data-d="-1" ${i.quantity <= i.booked ? 'disabled' : ''}>−</button><b>${i.quantity}</b><button data-act="dvbQty" data-id="${i.id}" data-d="1">+</button></div>
          <button class="btn sm sec" data-act="dvbQtySet" data-id="${i.id}" data-q="${i.quantity}">تحديد</button><span class="sp"></span>
          <button class="btn sm sec" data-act="dvbItem" data-offer="${o.id}" data-id="${i.id}" data-copy="1" title="نسخ كصنف جديد">⧉</button>
          <button class="btn sm sec" data-act="dvbItem" data-offer="${o.id}" data-id="${i.id}">تعديل</button></div></div></div>`; }).join('') || '<div class="empty">لا أجهزة — اضغط «+ جهاز»</div>'}</div>`; }).join('')}`;
}
function dvbOfferDetail(f) {
  const it = S.dvbItem, rq0 = (S.dvbReqs || []).filter(r => !it || r.item_id === it), rs = S.dvbReqSt || '';
  const reqs = rq0.filter(r => !rs || (rs === 'سعر' ? r.price_ack === 'pending' : r.status === rs));
  const stc = [['', 'الكل', rq0.length], ['طلب', 'ينتظر التأكيد'], ['مؤكد', 'مؤكد'], ['جاهز للاستلام', 'جاهز'], ['مستلم', 'مستلم'], ['انتظار', 'انتظار'], ['ملغى', 'ملغى'], ['سعر', 'موافقة سعر', rq0.filter(r => r.price_ack === 'pending').length]]
    .map(([k, t, n]) => [k, t, n ?? rq0.filter(r => r.status === k).length]).filter(x => !x[0] || x[2] || x[0] === rs);
  const prioNotBooked = (S.dvbPrio || []).filter(x => !x.booked).length;
  return `<div class="card"><h2>📦 أجهزة العرض: ${esc(f.title)}<span class="sp"></span><button class="btn sm" data-act="dvbItem" data-offer="${f.id}">+ جهاز</button></h2>
    <div class="mut" style="margin:-4px 0 8px">الترحيل من الانتظار: <b>${f.auto_escalate === false ? '✋ يدوي بيد المسئول' : '⚡ تلقائي'}</b> — يُغيَّر من «تعديل العرض».</div>
    ${f.status === 'مسودة' && prioNotBooked ? `<div class="alert warn">⭐ يوجد ${prioNotBooked} عضو لم يستفد سابقاً ويحق له الأولوية — تواصل معهم قبل النشر <button class="btn sm" data-act="dvbTab" data-t="prio">عرض القائمة</button></div>` : ''}
    ${f.items.map(i => `<div class="dvr ${i.active ? '' : 'dvx'}"><div class="dvr-k">${dvbIcon(i.type_code)}</div><div class="dvr-b">
      <div class="dvr-h"><b>${esc([i.brand, i.product, i.model].filter(Boolean).join(' '))}</b><span class="sp"></span><b>${dvbN(i.total_price)}</b></div>
      <div class="mut">${esc(i.capacity || '')}${i.active === false ? ' · مخفي' : ''}</div>
      ${(i.plansCalc || []).map(p => `<div class="mut">• ${dvbPlanTxt(p)}</div>`).join('')}
      <div class="dvk sm"><div><b>${i.quantity}</b><small>الكمية</small></div><div><b>${i.booked}</b><small>محجوز</small></div><div class="g"><b>${i.confirmed}</b><small>مؤكد</small></div><div class="y"><b>${i.waiting}</b><small>انتظار</small></div></div>
      <div class="dvr-f"><span class="sp"></span><button class="btn sm sec" data-act="dvbItem" data-offer="${f.id}" data-id="${i.id}">تعديل</button></div></div></div>`).join('') || '<div class="empty">أضف أجهزة العرض</div>'}</div>
  <div class="card"><h2>📋 الطلبات بالترتيب الزمني (${reqs.length})<span class="sp"></span><button class="btn sm" data-act="dvbProxy">+ حجز لعضو</button></h2>
    <div class="dvt sm"><button class="${!it ? 'on' : ''}" data-act="dvbItemF" data-id="">الكل</button>${f.items.map(i => `<button class="${it === i.id ? 'on' : ''}" data-act="dvbItemF" data-id="${i.id}">${dvbIcon(i.type_code)} ${esc(i.product)}</button>`).join('')}</div>
    <div class="dvsc">${stc.map(([k, t, n]) => `<button class="${rs === k ? 'on' : ''}" data-act="dvbReqSt" data-s="${k}">${t} <b>${numAr(n)}</b></button>`).join('')}</div>
    ${f.status === 'مفتوح للحجز' ? '<div class="alert">الحجز مفتوح — التأكيد والاستلام يبدأ بعد «غلق الحجز وبدء التأكيد».</div>' : ''}
    ${reqs.map(dvbReqRow).join('') || '<div class="empty">لا طلبات بعد</div>'}
    <div class="mut" style="margin-top:6px">⭐ = لم يستفد في عرض سابق (يظهر لكم فقط) · 📋 نسخ الرقم الوظيفي لإدخاله على نظام الشركة · ${f.auto_escalate === false ? 'الترحيل من الانتظار يدوي بزر «⬆ ترحيل»' : 'الإلغاء يرحّل أول المنتظرين تلقائياً ويُبلغه'}</div></div>`;
}
function dvbOfferForm(o) {
  o = o || {}; const pad = n => String(n).padStart(2, '0');
  const dt = v => { if (!v) return ['', '']; const d = new Date(v); return [`${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`, `${pad(d.getHours())}:${pad(Math.floor(d.getMinutes() / 30) * 30)}`]; };
  const slots = [...Array(48)].map((_, k) => { const h = Math.floor(k / 2), m = k % 2 ? 30 : 0, h12 = h % 12 || 12;
    return [`${pad(h)}:${pad(m)}`, `${h12}:${pad(m)} ${h < 12 ? 'صباحاً' : 'مساءً'}`]; });
  const tsel = (n, v, def) => `<select class="input dvof-t" name="${n}">${slots.map(([k, l]) => `<option value="${k}" ${(v || def) === k ? 'selected' : ''}>${l}</option>`).join('')}</select>`;
  const [od, ot] = dt(o.open_at), [cd, ct] = dt(o.close_at);
  return `<div class="dvof-hd"><span>${o.id ? '✏️' : '🛍️'}</span><div><h3>${o.id ? 'تعديل العرض' : 'عرض أجهزة جديد'}</h3><small>${o.id ? esc(o.code || '') + (o.status ? ' · ' + esc(o.status) : '') : 'حدّد العنوان وفترة الحجز ثم أضف الأجهزة'}</small></div></div>
  <form id="dvbOf" class="dvof">
    <div class="dvof-s"><div class="dvof-l">📝 بيانات العرض</div>
      <label class="f"><span>عنوان العرض *</span><input class="input" name="title" value="${esc(o.title || '')}" required placeholder="مثال: عرض موبايلات ديسمبر 2026"></label></div>
    <div class="dvof-s"><div class="dvof-l">🗓️ فترة الحجز</div>
      <div class="dvof-g">
        <div class="dvof-c"><b>▶ بداية الحجز</b><input class="input" type="date" name="open_d" value="${od}">${tsel('open_t', ot, '09:00')}</div>
        <div class="dvof-c"><b>⏹ نهاية الحجز</b><input class="input" type="date" name="close_d" value="${cd}">${tsel('close_t', ct, '15:00')}</div></div>
      <div class="dvof-q"><span class="mut">مدة سريعة:</span>${[[3, '3 أيام'], [7, 'أسبوع'], [14, 'أسبوعان'], [30, 'شهر']].map(([n, l]) => `<button type="button" data-dur="${n}">${l}</button>`).join('')}</div>
      <label class="dvof-sw" style="margin-top:10px"><input type="checkbox" name="until_stock" ${o.until_stock ? 'checked' : ''}><i></i><span><b>📦 الحجز حتى نفاد المخزون</b><small>يتوقف حجز كل جهاز تلقائياً عند اكتمال كميته (بدون قائمة انتظار)، ويظهر للعضو «انتهى الحجز». تاريخ النهاية يصبح اختيارياً.</small></span></label>
      <div class="dvof-sum" id="dvofSum"></div></div>
    <div class="dvof-s"><div class="dvof-l">⚙️ الإعدادات</div>
      <label class="dvof-sw"><input type="checkbox" name="auto_escalate" ${o.auto_escalate === false ? '' : 'checked'}><i></i><span><b>ترحيل تلقائي من قائمة الانتظار</b><small>عند إلغاء طلب يُرحَّل أول المنتظرين فوراً. ألغِ التحديد ليكون الترحيل يدوياً بيد المسئول.</small></span></label></div>
    <div class="dvof-s"><div class="dvof-l">📋 تفاصيل وشروط العرض <small class="mut">(تظهر للأعضاء)</small></div>
      <textarea class="input" name="notes" rows="3" placeholder="مثال: الاستلام من مقر المنطقة بعد التأكيد · التقسيط بالاستقطاع عبر الشركة">${esc(o.notes || '')}</textarea></div>
    <div id="ferr"></div><div class="acts"><button class="btn" type="submit">💾 حفظ العرض</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`;
}
function dvbOfferBind(f) {
  const pad = n => String(n).padStart(2, '0'), iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const at = k => { const d = f.elements[k + '_d'].value; return d ? new Date(d + 'T' + f.elements[k + '_t'].value) : null; };
  const sum = () => { const a = at('open'), b = at('close'), el = f.querySelector('#dvofSum'), fm = d => ymd(d) + ' ' + hm12(d);
    const us = f.elements.until_stock && f.elements.until_stock.checked, ust = us ? '<div class="dvof-d">📦 يتوقف حجز كل جهاز تلقائياً عند نفاد كميته</div>' : '';
    if (!a && !b) return el.innerHTML = (us ? '' : '<span class="mut">بدون تحديد: يُفتح ويُغلق الحجز يدوياً من لوحة العرض.</span>') + ust;
    if (a && b && b <= a) return el.innerHTML = '<span class="bad">⚠️ نهاية الحجز يجب أن تكون بعد بدايته</span>';
    const h = a && b ? (b - a) / 36e5 : 0;
    el.innerHTML = (a ? `<div>يبدأ <b>${fm(a)}</b></div>` : '') + (b ? `<div>ينتهي <b>${fm(b)}</b></div>` : '') + (h ? `<div class="dvof-d">⏱️ مدة الحجز ${h >= 24 ? Math.floor(h / 24) + ' يوم' + (h % 24 ? ' و' + Math.round(h % 24) + ' ساعة' : '') : Math.round(h) + ' ساعة'}</div>` : '') + ust; };
  f.addEventListener('change', sum); f.addEventListener('input', sum);
  f.querySelectorAll('[data-dur]').forEach(b => b.onclick = () => { let a = at('open'); if (!a) { a = new Date(); f.elements.open_d.value = iso(a); f.elements.open_t.value = pad(a.getHours() + (a.getMinutes() > 30 ? 1 : 0)) + ':00'; a = at('open'); }
    const e = new Date(a.getTime() + b.dataset.dur * 864e5); f.elements.close_d.value = iso(e); f.elements.close_t.value = f.elements.open_t.value; sum(); });
  sum();
  return () => { const a = at('open'), b = at('close'); if (a && b && b <= a) throw new Error('نهاية الحجز يجب أن تكون بعد بدايته');
    return { open_at: a ? a.toISOString() : '', close_at: b ? b.toISOString() : '' }; };
}
function dvbItemForm(i, offerId) {
  i = i || { type_code: 'mobile', plans: [{ months: 12 }], specs: {} };
  const types = S.dvbTypes || [], t = types.find(x => x.code === i.type_code) || types[0] || { spec_fields: [] };
  const plans = (i.plans || []).map(p => `${p.months}${p.down ? ' | ' + p.down : ''}`).join('\n');
  const off = (S.dvbAdm || []).find(o => o.id === offerId);
  return `<h3>${i.id ? 'تعديل جهاز' : '➕ إدخال جهاز للمخزون'}</h3><form id="dvbIf" class="dvif" data-offer="${offerId}" data-id="${i.id || ''}">
   <div class="dvif-main">
    <div class="dvif-s"><div class="dvif-h"><span>1</span> بيانات الجهاز ${off ? `<small class="mut">· ${esc(off.title)}</small>` : ''}</div>
      <div class="dvtypes">${types.map(x => `<label><input type="radio" name="type_code" value="${x.code}" ${x.code === i.type_code ? 'checked' : ''}><span>${x.icon}<small>${esc(x.name.split(' ')[0])}</small></span></label>`).join('')}</div>
      <div class="grid2"><label class="f"><span>الشركة المصنعة</span>${dvbCombo('name="brand"', 'brand', i.type_code, i.brand)}</label>
        <label class="f"><span>اسم المنتج *</span>${dvbCombo('name="product"', 'product', i.brand, i.product)}</label></div>
      <div class="grid2"><label class="f"><span>الطراز / الموديل</span>${dvbCombo('name="model"', 'model', i.product, i.model)}</label>
        <label class="f"><span>السعة</span>${dvbCombo('name="capacity"', 'capacity', i.type_code, i.capacity)}</label></div></div>
    <div class="dvif-s"><div class="dvif-h"><span>2</span> المواصفات <small class="mut">(حسب النوع — اترك الفارغ)</small></div><div class="grid2" id="dvbSpecs">${dvbSpecInputs(t, i.specs)}</div></div>
    <div class="dvif-s"><div class="dvif-h"><span>3</span> السعر وخطط التقسيط</div>
      <div class="grid2"><label class="f"><span>قيمة الجهاز كاملة *</span><input class="input" name="total_price" inputmode="decimal" value="${esc(i.total_price ?? '')}" required></label>
        <label class="f"><span>الكمية المحجوزة باسم المسئولين</span><input class="input" name="quantity" inputmode="numeric" value="${esc(i.quantity ?? '')}"></label></div>
      <div class="dvpay"><label><input type="radio" name="paymode" value="inst" ${!i.id || (i.plans || []).some(p => p.months > 1) ? 'checked' : ''}><span>📆 بالتقسيط</span></label><label><input type="radio" name="paymode" value="cash" ${i.id && !(i.plans || []).some(p => p.months > 1) ? 'checked' : ''}><span>💵 نقداً فقط</span></label></div>
      <div class="dvinst"><div class="dvplh"><span>مدة التقسيط</span><span>المقدم</span><span>القسط الشهري</span><span></span></div>
        <div id="dvbPlans">${((i.plans || []).filter(p => p.months > 1).length ? i.plans.filter(p => p.months > 1) : [{ months: 12 }]).map(dvbPlanRow).join('')}</div>
        <button type="button" class="btn sm sec" data-addplan>+ إضافة خطة</button>
        <div class="mut" style="margin:6px 0">المقدم يُحتسب قسطاً من ضمن المدة: القسط = (القيمة − المقدم) ÷ (الشهور − 1). اترك المقدم فارغاً لأقساط متساوية.</div></div>
      <div id="dvbCalc" class="dvcalc"></div>
      ${i.id ? `<fieldset class="dvsp" id="dvbApply" hidden><legend>💲 تغيّر السعر — طبّق السعر الجديد على:</legend>
        <label class="chk"><input type="radio" name="applyTo" value="new" checked> الطلبات الجديدة فقط (الطلبات القائمة تحتفظ بسعرها)</label>
        <label class="chk"><input type="radio" name="applyTo" value="open"> كل الطلبات غير المستلمة — الزيادة تحتاج موافقة كل عضو، والتخفيض يُطبَّق تلقائياً</label>
        <input class="input" name="priceNote" placeholder="سبب التغيير (يصل للأعضاء)"></fieldset>` : ''}</div>
    <div class="dvif-s"><div class="dvif-h"><span>4</span> العرض للأعضاء</div>
      <label class="f"><span>رابط صورة المنتج</span><input class="input" name="image_url" value="${esc(i.image_url || '')}" dir="ltr" placeholder="https://…"></label>
      <label class="f"><span>ملاحظة تظهر للعضو</span><input class="input" name="notes" value="${esc(i.notes || '')}" placeholder="مثال: الضمان من الشركة لمدة عام"></label>
      ${i.id ? `<label class="chk"><input type="checkbox" name="active" ${i.active !== false ? 'checked' : ''}> ظاهر للأعضاء</label>` : ''}</div>
   </div>
   <div class="dvif-pv"><div class="dvif-h">👁️ معاينة كما يراها العضو</div><div id="dvbPv"></div></div>
   <div id="ferr"></div><div class="acts"><button class="btn" type="submit">💾 حفظ في المخزون</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`;
}
const DVB_MONTHS = [3, 4, 5, 6, 8, 9, 10, 12, 15, 18, 20, 24, 30, 36, 48];
const dvbPlanRow = p => `<div class="dvplr"><select class="input" data-pm>${DVB_MONTHS.map(m => `<option value="${m}" ${m === +p.months ? 'selected' : ''}>${m} شهر</option>`).join('')}</select>
  <input class="input" data-pd inputmode="decimal" placeholder="بدون" value="${p.down ?? ''}"><b data-pi>—</b><button type="button" class="dvplx" data-rmplan title="حذف">✕</button></div>`;
// قائمة منسدلة مرنة: اختيار من الكتالوج أو «➕ إضافة جديد» — القيمة الجديدة تُحفظ في الكتالوج عند حفظ الجهاز
const dvbCbOpts = (kind, parent, val) => { const l = (S.dvbCat || []).filter(c => c.k === kind && c.p === (parent || '')).map(c => c.v);
  if (val && !l.includes(val)) l.unshift(val);
  return `<option value="">— اختر —</option>${l.map(v => `<option ${v === val ? 'selected' : ''}>${esc(v)}</option>`).join('')}<option value="__new">➕ إضافة جديد…</option>`; };
const dvbCombo = (attr, kind, parent, val) => `<div class="dvcb" data-k="${esc(kind)}"><select class="input">${dvbCbOpts(kind, parent, val || '')}</select>
  <input class="input dvcb-n" hidden placeholder="اكتب القيمة الجديدة"><input type="hidden" ${attr} value="${esc(val || '')}"></div>`;
const dvbSpecInputs = (t, sp) => (t.spec_fields || []).map(k => `<label class="f"><span>${esc(k)}</span>${dvbCombo(`data-spec="${esc(k)}"`, 'spec:' + k, t.code, (sp || {})[k] || '')}</label>`).join('');
const dvbParsePlans = s => String(s || '').split('\n').map(l => l.split('|').map(x => x.trim())).filter(x => +x[0] > 0).map(x => ({ months: +x[0], down: x[1] ? +x[1] : '' }));
function dvbCalc(total, plans) {
  return plans.map(p => { const d = p.down === '' ? total / p.months : p.down, inst = p.months > 1 ? (total - d) / (p.months - 1) : 0;
    return p.months <= 1 ? `<div>💵 نقداً: دفعة واحدة <b>${dvbN(total)}</b></div>` : `<div>${p.months} شهر: مقدم <b>${dvbN(d)}</b> + ${p.months - 1} قسط × <b>${dvbN(inst)}</b></div>`; }).join('');
}
// ───────── bindDvb: ربط عناصر الشاشات الإدارية (يُستدعى من bindDvb في حزمة العضو) ─────────
ADM.bind.bindDvb = function ({ app, on, refresh, run, setQty }) {
  const repaint = async () => { S.dvbNoFetch = true; try { await softRender(); } finally { S.dvbNoFetch = false; } };
  app.querySelectorAll('form[data-dvbreq]').forEach(f => f.onsubmit = async e => { e.preventDefault();
    const b = f.querySelector('button'), r = await busy(b, () => call('DVB_REQUEST', { itemId: f.dataset.dvbreq, ...formData(f) }));
    if (!r.success) return toast(r.message, true);
    toast(r.request.status === 'انتظار' ? `تم تسجيلك في قائمة الانتظار — ترتيبك #${r.request.rank}` : `تم تسجيل طلبك ✓ — ترتيبك #${r.request.rank}`); softRender(); });
  on('dvbTab', b => { S.dvbTab = b.dataset.t; render(); });
  on('dvbOpen', b => { S.dvbOffer = { id: b.dataset.id }; S.dvbItem = null; S.dvbReqSt = ''; render(); });
  const reqOf = id => (S.dvbReqs || []).find(x => x.id === id);
  on('dvbDeliver', b => { const r = reqOf(b.dataset.id); if (!r) return;
    openModal(`<h3>📦 تسليم الجهاز</h3><form><div class="dpx-sum"><b${gridPP(r.person)}>${esc(r.person.full_name)}</b> <span class="mut">(${esc(r.person.job_id || '')})</span><div>📱 ${dvbName(r.item)} ${esc(r.item.capacity || '')}</div><div>💳 ${r.item.plan ? dvbPlanTxt(r.item.plan) : ''}</div></div>
      <label class="f"><span>IMEI / الرقم التسلسلي <small class="mut">(اختياري)</small></span><input class="input mono" name="imei" dir="ltr" inputmode="text" maxlength="20" placeholder="مثال: 356789104512345" autocomplete="off"></label>
      <label class="f"><span>ملاحظة الاستلام <small class="mut">(اختياري)</small></span><input class="input" name="note" placeholder="مثال: استلمه بنفسه ومعه البطاقة"></label>
      <label class="chk"><input type="checkbox" name="print" checked> طباعة إيصال الاستلام بعد التسجيل</label>
      <div id="ferr"></div><div class="acts"><button class="btn gold" type="submit">تأكيد التسليم</button><button class="btn sec" type="button" data-close>رجوع</button></div></form>`, m => {
      const fm = m.querySelector('form');
      fm.onsubmit = async e => { e.preventDefault(); const imei = toEnDigits(fm.imei.value.trim()).replace(/\s+/g, '');
        const x = await busy(fm.querySelector('[type=submit]'), () => call('DVB_ACT', { id: r.id, to: 'مستلم', imei, note: fm.note.value.trim() }));
        if (!x.success) return m.querySelector('#ferr').innerHTML = `<div class="alert bad">${esc(x.message)}</div>`;
        const pr = fm.print.checked; closeModal(); toast('تم التسليم ✓ — أُرسل إشعار للعضو');
        if (pr && x.request) { const rr = { ...r, ...x.request, person: x.request.person || r.person }; printDoc(dvbReceiptHTML(rr), { landscape: false }); }
        refresh(x); }; }); });
  on('dvbImei', async b => { const r = reqOf(b.dataset.id); if (!r) return;
    const v = await uiPrompt({ title: 'IMEI / الرقم التسلسلي', msg: `${r.person.full_name} — ${r.item.product}. اتركه فارغاً لحذفه.`, label: 'IMEI', value: r.imei || '', okText: 'حفظ', required: false });
    if (v == null) return; const x = await busy(b, () => call('DVB_SET_IMEI', { id: r.id, imei: toEnDigits(String(v).trim()).replace(/\s+/g, '') }));
    if (!x.success) return toast(x.message, true); toast('تم الحفظ ✓'); refresh(x); });
  on('dvbReceipt', b => { const r = reqOf(b.dataset.id); if (r) printDoc(dvbReceiptHTML(r), { landscape: false }); });
  on('dvbReqSt', b => { S.dvbReqSt = b.dataset.s || ''; repaint(); });
  on('dvbItemF', b => { S.dvbItem = b.dataset.id || null; repaint(); });
  on('dvbCopy', async b => { try { await navigator.clipboard.writeText(b.dataset.t); toast('نُسخ ' + b.dataset.t); } catch (_) { prompt('الرقم الوظيفي:', b.dataset.t); } });
  on('dvbStatus', async b => {
    const s = b.dataset.s, msg = s === 'مفتوح للحجز' ? 'سيظهر العرض للأعضاء ويبدأ الحجز. هل تواصلت مع أعضاء الأولوية؟' : s === 'مرحلة التأكيد' ? 'سيُغلق الحجز أمام الأعضاء وتبدأ مرحلة التأكيد.' : 'إنهاء العرض نهائياً؟ المنتظرون سيُدرجون في قائمة الأولوية للعرض التالي.';
    if (await uiConfirm({ title: s, msg, okText: 'تأكيد' })) run(b, 'DVB_SET_STATUS', { offerId: b.dataset.id, status: s }, 'تم ✓'); });
  on('dvbAct', b => { if (b.dataset.to !== 'ملغى') return run(b, 'DVB_ACT', { id: b.dataset.id, to: b.dataset.to }, 'تم ✓ — أُرسل إشعار للعضو');
    openModal(`<h3>إلغاء الطلب</h3><form><label class="f"><span>نوع الإلغاء</span><select class="input" name="kind">
        <option value="member">اعتذار العضو / عدم الرد</option><option value="supply">نفاد أو سحب الجهاز من الشركة (يحتفظ العضو بالأولوية)</option>
        <option value="price">تغيّر السعر ولم يناسب العضو (يحتفظ بالأولوية)</option><option value="other">سبب آخر</option></select></label>
      <label class="f"><span>السبب (يصل للعضو)</span><input class="input" name="reason" required></label>
      <div class="mut">${S.dvbOffer && S.dvbOffer.auto_escalate === false ? 'الترحيل في هذا العرض يدوي: رحّل من قائمة الانتظار بزر «⬆ ترحيل».' : 'سيُرحَّل أول المنتظرين تلقائياً.'}</div><div class="acts"><button class="btn bad" type="submit">إلغاء الطلب</button><button class="btn sec" type="button" data-close>رجوع</button></div></form>`, m => {
      m.querySelector('form').onsubmit = async e => { e.preventDefault(); const r = await call('DVB_ACT', { id: b.dataset.id, to: 'ملغى', ...formData(e.target) });
        if (!r.success) return toast(r.message, true); closeModal(); toast('تم الإلغاء ✓'); refresh(r); }; }); });
  on('dvbPromote', b => {
    const rq = (S.dvbReqs || []).find(x => x.id === b.dataset.id) || {}, it = ((S.dvbOffer && S.dvbOffer.items) || []).find(x => x.id === rq.item_id) || {};
    const free = Math.max(0, Number(it.quantity || 0) - Number(it.booked || 0));
    const from = (S.dvbReqs || []).filter(x => x.item_id === rq.item_id && ['طلب', 'مؤكد', 'جاهز للاستلام'].includes(x.status));
    openModal(`<h3>⬆ ترحيل من قائمة الانتظار</h3><form>
      <div class="alert ${free ? 'ok' : 'warn'}">${free ? `يوجد <b>${free}</b> مكان شاغر — سيُرحَّل الطلب عليه.` : 'لا يوجد مكان شاغر: الترحيل ينقل المكان من حجز قائم — يُلغى الحجز السابق ويُرحَّل هذا الطلب، ويبقى العدد كما هو.'}</div>
      ${free ? '' : `<label class="f"><span>الحجز الذي يُنقل منه المكان (سيُلغى)</span><select class="input" name="fromId" required><option value="">— اختر —</option>
        ${from.map(x => `<option value="${x.id}">#${x.rank} ${esc(x.person.full_name)} — ${esc(x.status)}</option>`).join('')}</select></label>
      <label class="f"><span>نوع الإلغاء</span><select class="input" name="kind"><option value="member">اعتذار العضو / عدم الرد</option><option value="other">سبب آخر</option></select></label>
      <label class="f"><span>سبب إلغاء الحجز السابق (يصل لصاحبه)</span><input class="input" name="reason" required></label>`}
      <label class="f"><span>ملاحظة الترحيل (اختياري)</span><input class="input" name="note" placeholder="مثال: تم التواصل وأكد رغبته"></label>
      <div id="ferr"></div><div class="acts"><button class="btn" type="submit">ترحيل</button><button class="btn sec" type="button" data-close>رجوع</button></div></form>`, m => {
      m.querySelector('form').onsubmit = async e => { e.preventDefault(); const d = formData(e.target);
        const r = await busy(e.target.querySelector('[type=submit]'), () => call('DVB_PROMOTE', { id: b.dataset.id, ...d }));
        if (!r.success) return m.querySelector('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; closeModal(); toast('تم الترحيل ✓ — أُرسل إشعار للعضو'); refresh(r); }; }); });
  on('dvbReprice', b => { const r = (S.dvbReqs || []).find(x => x.id === b.dataset.id); if (!r) return; const pl = r.item.plan;
    openModal(`<h3>تعديل سعر طلب: ${esc(r.person.full_name)}</h3><form><div class="mut">الحالي: ${dvbN(r.item.total_price)} · ${dvbPlanTxt(pl)}${r.item.current_price != null ? ' — سعر الجهاز الآن ' + dvbN(r.item.current_price) : ''}</div>
      <div class="grid2"><label class="f"><span>قيمة الجهاز</span><input class="input" name="total" inputmode="decimal" value="${r.item.current_price ?? r.item.total_price}" required></label>
        <label class="f"><span>عدد الشهور</span><input class="input" name="months" inputmode="numeric" value="${pl.months}" required></label></div>
      <label class="f"><span>المقدم (فارغ = قسط متساوٍ)</span><input class="input" name="down" inputmode="decimal" value="${pl.down ?? ''}"></label>
      <div id="dvbCalc" class="dvcalc"></div>
      <label class="f"><span>السبب (يصل للعضو)</span><input class="input" name="note" placeholder="تحديث سعر الشركة قبل الاستلام"></label>
      <div class="mut">الزيادة أو تغيير الخطة يحتاج موافقة العضو قبل التسليم، والتخفيض يُطبَّق تلقائياً.</div>
      <div class="acts"><button class="btn" type="submit">حفظ</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`, m => {
      const fm = m.querySelector('form'), upd = () => { const t = +fm.total.value || 0, mo = +fm.months.value || 0; m.querySelector('#dvbCalc').innerHTML = t && mo ? dvbCalc(t, [{ months: mo, down: fm.down.value === '' ? '' : +fm.down.value }]) : ''; };
      fm.oninput = upd; upd();
      fm.onsubmit = async e => { e.preventDefault(); const r2 = await call('DVB_REPRICE', { id: r.id, ...formData(fm) });
        if (!r2.success) return toast(r2.message, true); closeModal(); toast('تم ✓ — أُبلغ العضو'); softRender(); }; }); });
  on('dvbPriceLog', async b => { const r = await call('DVB_PRICE_LOG', { offerId: b.dataset.id }); if (!r.success) return toast(r.message, true);
    const f = x => x ? (x.total != null ? dvbN(x.total) : '') + (x.months ? ` · ${x.months} شهر` : '') : '';
    openModal(`<h3>سجل الأسعار</h3>${r.items.map(l => `<div class="kv" style="display:block"><b>${esc(l.kind)}</b> — ${esc(l.product)}${l.person ? ' · ' + esc(l.person) : ''}
      <div class="mut">${dvbTs(l.at)}${l.old ? ' · ' + f(l.old) + ' ← ' + f(l.new) : ''}${l.note ? ' · ' + esc(l.note) : ''}</div></div>`).join('') || '<div class="empty">لا تغييرات</div>'}
      <div class="acts"><button class="btn sec" type="button" data-close>إغلاق</button></div>`); });
  on('dvbContact', b => openModal(`<h3>تسجيل نتيجة التواصل</h3><form><label class="f"><span>النتيجة</span><select class="input" name="outcome">${options(['يريد جهازاً — تم الحجز له', 'يريد جهازاً آخر', 'لا يرغب حالياً', 'لم يرد'], '', false)}</select></label>
      <label class="f"><span>ملاحظة</span><input class="input" name="note"></label><div class="acts"><button class="btn" type="submit">حفظ</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`, m => {
      m.querySelector('form').onsubmit = async e => { e.preventDefault(); const r = await call('DVB_CONTACT', { personId: b.dataset.pid, offerId: S.dvbOffer && S.dvbOffer.id, ...formData(e.target) });
        if (!r.success) return toast(r.message, true); closeModal(); toast('تم الحفظ ✓'); softRender(); }; }));
  // حذف عرض نهائياً بكل طلباته وإشعاراته (مدير المنظومة؛ مرحلة الاختبار) — التأكيد بكتابة اسم العرض، والخادم يرفض إن وُجد أثر مالي
  on('dvbPurge', async b => { const o = (S.dvbAdm || []).find(x => x.id === b.dataset.id); if (!o) return;
    const n = o.items.reduce((a, i) => a + (+i.booked || 0) + (+i.waiting || 0), 0);
    const v = await uiPrompt({ title: '🗑️ حذف العرض نهائياً', tone: 'bad', okText: 'حذف نهائي', label: 'اكتب اسم العرض للتأكيد',
      msg: `سيُحذف «${o.title}» وأجهزته وكل طلبات الموظفين فيه${n ? ` (${numAr(n)} طلب نشط على الأقل)` : ''} وإشعاراتهم، ولن يظهر لهم بعد ذلك. لا يمكن التراجع (تبقى لقطة في سجل التدقيق).` });
    if (v == null) return;
    const r = await busy(b, () => call('DVB_OFFER_PURGE', { offerId: o.id, confirm: v })); if (!r.success) return toast(r.message, true);
    S.dvbOffer = null; toast(`حُذف العرض ✓ (${numAr(r.requests)} طلب · ${numAr(r.notifications)} إشعار)`); softRender(); });
  on('dvbOffer', b => { const o = (S.dvbAdm || []).find(x => x.id === b.dataset.id);
    openModal(dvbOfferForm(o), m => { const get = dvbOfferBind(m.querySelector('form')); m.querySelector('form').onsubmit = async e => { e.preventDefault(); const d = formData(e.target);
      try { Object.assign(d, get()); } catch (x) { return m.querySelector('#ferr').innerHTML = `<div class="alert bad">${esc(x.message)}</div>`; }
      ['open_d', 'open_t', 'close_d', 'close_t'].forEach(k => delete d[k]); d.auto_escalate = e.target.auto_escalate.checked; d.until_stock = e.target.until_stock.checked;
      const r = await busy(e.target.querySelector('[type=submit]'), () => call('DVB_SAVE_OFFER', { offer: { ...d, id: o && o.id } }));
      if (!r.success) return m.querySelector('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`;
      S.dvbOffer = { id: r.id }; closeModal(); toast('تم الحفظ ✓'); softRender(); }; }); });
  on('dvbItem', b => { const f = (S.dvbAdm || []).find(o => o.id === b.dataset.offer); let i = f && f.items.find(x => x.id === b.dataset.id);
    if (!f) return toast('اختر العرض أولاً', true);
    if (i && b.dataset.copy) i = { ...i, id: null, quantity: '', model: '', capacity: '' };
    openModal(dvbItemForm(i, b.dataset.offer), m => { const fm = m.querySelector('form');
      const tval = () => (fm.querySelector('[name=type_code]:checked') || {}).value || 'mobile';
      const cbWire = () => m.querySelectorAll('.dvcb').forEach(w => { if (w.dataset.w) return; w.dataset.w = 1;
        const sel = w.querySelector('select'), nw = w.querySelector('.dvcb-n'), h = w.querySelector('[type=hidden]');
        sel.onchange = () => { const isNew = sel.value === '__new'; nw.hidden = !isNew; h.value = isNew ? nw.value.trim() : sel.value; if (isNew) nw.focus(); cascade(h); fm.dispatchEvent(new Event('input')); };
        nw.oninput = () => { h.value = nw.value.trim(); }; nw.onchange = () => cascade(h); });
      const refill = (name, parent) => { const w = fm.querySelector(`[name=${name}]`).closest('.dvcb'), h = w.querySelector('[type=hidden]');
        w.querySelector('select').innerHTML = dvbCbOpts(w.dataset.k, parent, ''); w.querySelector('.dvcb-n').hidden = true; h.value = ''; };
      const cascade = h => { if (h.name === 'brand') { refill('product', h.value); refill('model', ''); } else if (h.name === 'product') refill('model', h.value); };
      const pv = () => { const t = +fm.total_price.value || 0, pl = readPlans().map(p => { const d = p.down === '' ? t / p.months : p.down; return { months: p.months, down: d, inst: p.months > 1 ? (t - d) / (p.months - 1) : 0 }; });
        m.querySelector('#dvbPv').innerHTML = dvbCard({ id: 'pv', type_code: tval(), brand: fm.brand.value, product: fm.product.value || 'اسم المنتج', capacity: fm.capacity.value, image_url: fm.image_url.value, total_price: t, plans: pl, available: true, offer: { mine: [] } }); };
      fm.addEventListener('input', pv); fm.addEventListener('change', pv);
      fm.querySelectorAll('[name=type_code]').forEach(x => x.onchange = () => { const t = (S.dvbTypes || []).find(y => y.code === tval()); m.querySelector('#dvbSpecs').innerHTML = dvbSpecInputs(t || {}, {}); refill('brand', tval()); refill('capacity', tval()); refill('product', ''); refill('model', ''); cbWire(); pv(); });
      cbWire();
      const readPlans = () => fm.querySelector('[name=paymode]:checked').value === 'cash' ? [{ months: 1, down: '' }]
        : [...m.querySelectorAll('.dvplr')].map(r => ({ months: +r.querySelector('[data-pm]').value, down: r.querySelector('[data-pd]').value.trim() === '' ? '' : +r.querySelector('[data-pd]').value }));
      const sig = () => fm.total_price.value + '|' + JSON.stringify(readPlans()); const p0 = sig();
      const upd = () => { const t = +fm.total_price.value || 0, pl = readPlans(); m.querySelector('#dvbCalc').innerHTML = t && pl.length ? dvbCalc(t, pl) : '';
        const ap = m.querySelector('#dvbApply'); if (ap) ap.hidden = sig() === p0;
        const t2 = +fm.total_price.value || 0; m.querySelectorAll('.dvplr').forEach(r => { const mo = +r.querySelector('[data-pm]').value, dv = r.querySelector('[data-pd]').value.trim(), d = dv === '' ? t2 / mo : +dv;
          r.querySelector('[data-pi]').textContent = t2 ? dvbN(Math.round((t2 - d) / (mo - 1) * 100) / 100) : '—'; r.querySelector('[data-pd]').classList.toggle('bad', d > t2); }); };
      fm.addEventListener('input', () => upd()); fm.addEventListener('change', () => upd());
      const pm = () => { m.querySelector('.dvinst').hidden = fm.querySelector('[name=paymode]:checked').value === 'cash'; upd(); pv(); };
      fm.querySelectorAll('[name=paymode]').forEach(x => x.onchange = pm);
      const wire = () => m.querySelectorAll('[data-rmplan]').forEach(x => x.onclick = () => { if (m.querySelectorAll('.dvplr').length > 1) x.parentNode.remove(); upd(); pv(); });
      m.querySelector('[data-addplan]').onclick = () => { m.querySelector('#dvbPlans').insertAdjacentHTML('beforeend', dvbPlanRow({ months: 24 })); wire(); upd(); pv(); }; wire();
      fm.total_price.oninput = upd; pm();
      fm.onsubmit = async e => { e.preventDefault();
        const d = Object.fromEntries(['product', 'brand', 'model', 'capacity', 'total_price', 'quantity', 'image_url', 'notes'].map(k => [k, fm[k].value.trim()]));
        d.type_code = tval();
        d.specs = Object.fromEntries([...fm.querySelectorAll('[data-spec]')].map(x => [x.dataset.spec, x.value.trim()]).filter(x => x[1]));
        d.plans = readPlans(); d.offer_id = fm.dataset.offer; d.id = fm.dataset.id || null;
        if (fm.active) d.active = fm.active.checked;
        const ap = m.querySelector('#dvbApply'), applyTo = ap && !ap.hidden ? fm.querySelector('[name=applyTo]:checked').value : 'new';
        if (applyTo === 'open' && !await uiConfirm({ title: 'تطبيق السعر على الطلبات القائمة', msg: 'سيُعاد تسعير كل الطلبات غير المستلمة ويُبلَّغ أصحابها؛ من زاد سعره لن يُسلَّم قبل موافقته.', okText: 'تطبيق' })) return;
        const r = await busy(fm.querySelector('[type=submit]'), () => call('DVB_SAVE_ITEM', { item: d, applyTo, priceNote: ap ? fm.priceNote.value.trim() : '' }));
        if (!r.success) return m.querySelector('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`;
        closeModal(); toast('تم الحفظ ✓'); softRender(); }; }); });
  on('dvbType', b => { const t = (S.dvbTypes || []).find(x => x.code === b.dataset.code) || {};
    openModal(`<h3>${t.code ? 'تعديل نوع' : 'نوع أجهزة جديد'}</h3><form><div class="grid2"><label class="f"><span>الاسم</span><input class="input" name="name" value="${esc(t.name || '')}" required></label>
      <label class="f"><span>أيقونة</span><input class="input" name="icon" value="${esc(t.icon || '📦')}"></label></div>
      <label class="f"><span>حقول المواصفات (مفصولة بفاصلة)</span><input class="input" name="spec" value="${esc((t.spec_fields || []).join('، '))}" placeholder="الرام، التخزين، اللون"></label>
      <div class="acts"><button class="btn" type="submit">حفظ</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`, m => {
      m.querySelector('form').onsubmit = async e => { e.preventDefault(); const d = formData(e.target);
        const r = await call('DVB_SAVE_TYPE', { code: t.code, name: d.name, icon: d.icon, spec_fields: d.spec.split(/[،,]/).map(x => x.trim()).filter(Boolean) });
        if (!r.success) return toast(r.message, true); closeModal(); toast('تم ✓'); softRender(); }; }); });
  app.querySelectorAll('[data-dvrf]').forEach(el => { const k = el.dataset.dvrf, ev = el.tagName === 'INPUT' && el.type !== 'checkbox' ? 'onchange' : 'onchange';
    el[ev] = () => { S.dvbRF = S.dvbRF || {}; S.dvbRF[k] = el.type === 'checkbox' ? el.checked : el.value; S.dvbRepKeep = 1; softRender(); }; });
  app.querySelectorAll('[data-dvst]').forEach(el => el.onclick = () => { S.dvbRF = S.dvbRF || {}; S.dvbRF.st = el.dataset.dvst; S.dvbRepKeep = 1; softRender(); });
  const ro = $('#dvbRO');
  if (ro) ro.onchange = () => { S.dvbRepOffer = ro.value; S.dvbRF = {}; softRender(); };
  on('dvbCsv', () => { const rows = dvbRepRows(), c = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const csv = '﻿' + [['الرقم الوظيفي', 'الاسم', 'مكان العمل', 'الهاتف', 'العرض', 'الجهاز', 'الشهور', 'المقدم', 'القسط', 'السعر', 'وقت الطلب', 'الحالة', 'سبب الإلغاء'].map(c).join(',')]
      .concat(rows.map(r => [r.person.job_id, r.person.full_name, r.person.workplace, r.person.phone, r.offer_title, r.item.product, r.item.plan && r.item.plan.months, r.item.plan && r.item.plan.down, r.item.plan && r.item.plan.inst, r.item.total_price, new Date(r.requested_at).toLocaleString('en-GB'), r.status, r.cancel_reason].map(c).join(','))).join('\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })); a.download = 'حجز-الأجهزة.csv'; a.click(); });
  on('dvbOfferDoc', async b => { const r = await busy(b, () => call('DVB_REQUESTS', { offerId: b.dataset.id })); if (!r.success) return toast(r.message, true);
    const keep = [S.dvbRep, S.dvbRepOffer, S.dvbRF]; S.dvbRep = r.items || []; S.dvbRepOffer = b.dataset.id; S.dvbRF = {};
    const d = dvbDocHTML(b.dataset.k); [S.dvbRep, S.dvbRepOffer, S.dvbRF] = keep; printDoc(d.html, { landscape: d.land }); });
  on('dvbDoc', b => { const d = dvbDocHTML(b.dataset.k); printDoc(d.html, { landscape: d.land }); });
  app.querySelectorAll('[data-dvsf]').forEach(el => el.onchange = () => { S.dvbSF = S.dvbSF || {}; S.dvbSF[el.dataset.dvsf] = el.value; repaint(); });
  on('dvbQtySet', async b => { const v = await uiPrompt({ title: 'تحديد الكمية', msg: 'الكمية المحجوزة باسم المسئولين على نظام الشركة:', label: 'الكمية', okText: 'حفظ' }); if (v != null && v !== '') setQty(b, b.dataset.id, parseInt(v, 10)); });
  const lim = $('#dvbLim');
  if (lim) lim.onsubmit = async e => { e.preventDefault(); const r = await call('DVB_SET_LIMIT', formData(lim)); if (!r.success) return toast(r.message, true); toast('تم ✓'); softRender(); };
};
