
// ───────── حجز الأجهزة (تنظيم ودعم فقط — لا أثر مالي) ─────────
// مرحلة الحجز (ترتيب بالثانية، الأعداد مخفية عن العضو) ثم مرحلة التأكيد المنفصلة (للمسئولين).
// الأولوية لمن لم يستفد سابقاً: تظهر للمسئول والإدارة فقط.
const DVB_ICON = { mobile: '📱', laptop: '💻', acc: '🎧' };
const dvbIcon = (t, types) => ((types || S.dvbTypes || []).find(x => x.code === t) || {}).icon || DVB_ICON[t] || '📦';
const dvbN = v => Number(v || 0).toLocaleString('ar-EG', { maximumFractionDigits: 2 });
const dvbTs = v => { if (!v) return ''; const d = new Date(v), p = n => String(n).padStart(2, '0');
  return `<span class="dt" dir="ltr">${p(d.getDate())}/${p(d.getMonth() + 1)} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}</span>`; };
const DVB_STEPS = ['طلب', 'مؤكد', 'جاهز للاستلام', 'مستلم'];
const DVB_PILL = { 'طلب': 'pv', 'انتظار': 'py', 'مؤكد': 'pg', 'جاهز للاستلام': 'pb', 'مستلم': 'pg', 'ملغى': 'pr' };
const dvbPill = (s, w) => `<span class="dvp ${DVB_PILL[s] || ''}">${s === 'انتظار' && w ? 'انتظار ' + w : esc(s)}</span>`;
const dvbName = i => [i.brand, i.product, i.model].filter(Boolean).map(esc).join(' ');
const dvbPlanTxt = p => p ? `${p.months} شهر · مقدم ${dvbN(p.down)} + ${p.months - 1} × ${dvbN(p.inst)}` : '';

function dvbPriceBox(m) {
  const pv = m.price_prev; if (!pv || ['ملغى', 'مستلم'].includes(m.status)) return '';
  const pl = m.item.plan, row = (t, x) => `<div class="dvpc-r"><small>${t}</small><b>${dvbN(x.total)}</b><span>${x.months} شهر · مقدم ${dvbN(x.down)} + ${x.months - 1} × ${dvbN(x.inst)}</span></div>`;
  const now = { total: m.item.total_price, months: pl.months, down: pl.down, inst: pl.inst };
  if (m.price_ack === 'pending') return `<div class="dvpc"><b>⚠️ تحديث في سعر الجهاز من الشركة</b><div class="dvpc-g">${row('السعر السابق', pv)}${row('السعر الجديد', now)}</div>
    <div class="mut">لن يُستكمل التأكيد أو التسليم قبل موافقتك. إن لم يناسبك السعر يمكنك الاعتذار دون أي التزام.</div>
    <div class="row"><button class="btn sm" data-act="dvbAck" data-ok="1" data-id="${m.id}">موافق على السعر الجديد</button><button class="btn sm sec" data-act="dvbAck" data-ok="0" data-id="${m.id}">أعتذر عن الطلب</button></div></div>`;
  if (Number(now.total) < Number(pv.total)) return `<div class="dvm-note">🎉 انخفض سعر جهازك من ${dvbN(pv.total)} إلى ${dvbN(now.total)}</div>`;
  return '';
}
function dvbMineCard(m) {
  const k = DVB_STEPS.indexOf(m.status);
  if (m.status === 'ملغى') return `<div class="dvm off"><b>${dvbName(m.item)}</b> ${dvbPill('ملغى')}<div class="mut">${esc(m.cancel_reason || '')}</div></div>`;
  if (m.status === 'انتظار') return `<div class="dvm wt"><div class="dvm-r"><div class="dvm-n"><small>ترتيبك</small><b>#${m.rank}</b></div>
      <div style="flex:1"><b>أنت على قائمة الانتظار</b><div class="mut">${dvbTs(m.requested_at)}</div></div></div>${dvbPriceBox(m)}
      <div class="dvm-note">سنبلغك فوراً إذا أصبح جهاز متاحاً لك حسب ترتيبك.</div>
      <button class="btn sm sec" data-act="dvbCancel" data-id="${m.id}">انسحاب من القائمة</button></div>`;
  return `<div class="dvm"><div class="dvm-r"><div class="dvm-n"><small>ترتيبك</small><b>#${m.rank}</b></div>
      <div style="flex:1"><b>${m.status === 'طلب' ? 'طلبك مسجّل' : m.status === 'مؤكد' ? 'تم تأكيد حجزك ✅' : m.status === 'جاهز للاستلام' ? 'جاهز للاستلام 📦' : 'تم الاستلام 🎉'}</b>
      <div class="mut">${dvbTs(m.requested_at)}</div><div class="mut">${dvbPlanTxt(m.item.plan)}</div></div></div>
    ${dvbPriceBox(m)}
    <div class="dvm-st">${DVB_STEPS.map((s, i) => `<span class="${i <= k ? 'on' : ''}"></span>`).join('')}</div>
    <div class="dvm-lb"><span>تم الطلب</span><span>تم التأكيد</span><span>جاهز للاستلام</span><span>استُلم</span></div>
    ${m.status === 'طلب' ? '<div class="dvm-note">⏳ بعد غلق الحجز يُسجَّل طلبك على نظام الشركة ويصلك إشعار التأكيد.</div>' : ''}
    ${['طلب', 'مؤكد'].includes(m.status) ? `<button class="btn sm sec" data-act="dvbCancel" data-id="${m.id}">إلغاء الطلب</button>` : ''}</div>`;
}
function dvbItemCard(f, i) {
  const open = f.status === 'مفتوح للحجز', mine = f.mine.filter(m => m.item_id === i.id && m.status !== 'ملغى');
  const specs = Object.entries(i.specs || {}).filter(([, v]) => v);
  const p0 = (i.plans || [])[(i.plans || []).length - 1];
  return `<div class="dvi"><div class="dvi-im">${i.image_url ? `<img src="${esc(i.image_url)}" alt="">` : dvbIcon(i.type_code)}</div>
    <div class="dvi-b"><div class="dvi-br">${esc(i.brand || '')}</div><h3>${esc(i.product)}${i.model ? ' <small>' + esc(i.model) + '</small>' : ''}</h3>
      <div class="dvi-ch">${i.capacity ? `<span>${esc(i.capacity)}</span>` : ''}${specs.map(([k, v]) => `<span title="${esc(k)}">${esc(v)}</span>`).join('')}</div>
      <div class="dvi-pr"><div><small>سعر الجهاز</small><b>${dvbN(i.total_price)}</b></div>${p0 ? `<div><small>القسط من</small><b>${dvbN(p0.inst)}</b></div><div><small>حتى</small><b>${p0.months} شهر</b></div>` : ''}</div>
      ${i.notes ? `<div class="mut">${esc(i.notes)}</div>` : ''}
      ${open ? `<span class="dva ${i.available ? 'ok' : 'wt'}">${i.available ? '● متاح للحجز' : '⏳ اكتمل العدد المتاح — يمكنك التسجيل في قائمة الانتظار'}</span>` : ''}
      ${mine.length ? mine.map(dvbMineCard).join('')
        : open ? (`<form class="dvi-f" data-dvbreq="${i.id}"><select class="input" name="months">${(i.plans || []).map(p => `<option value="${p.months}">${dvbPlanTxt(p)}</option>`).join('')}</select>
            <button class="btn ${i.available ? '' : 'gold'}">${i.available ? 'احجز الآن' : 'انضم لقائمة الانتظار'}</button></form>`) : ''}
    </div></div>`;
}
function dvbMemberView() {
  const offers = S.dvbOffers || [];
  return `<div class="dvh"><h2>📱 حجز الأجهزة بالتقسيط</h2><small>موبايلات · لابتوب · إكسسوارات — احجز من مكانك، ومسئولو الحجز يسجّلون جهازك على نظام الشركة</small></div>
  ${offers.map(f => `<div class="dvo"><div class="dvo-h"><b>${esc(f.title)}</b><span class="dvs ${f.status === 'مفتوح للحجز' ? 'ok' : ''}">${f.status === 'مفتوح للحجز' ? 'الحجز مفتوح' : f.status === 'مرحلة التأكيد' ? 'انتهى الحجز — جارٍ التأكيد' : esc(f.status)}</span></div>
      <div class="mut">${f.close_at && f.status === 'مفتوح للحجز' ? 'الحجز حتى ' + dvbTs(f.close_at) + ' · ' : ''}الترتيب حسب وقت الطلب</div>
      ${f.notes ? `<div class="dvo-n">${esc(f.notes)}</div>` : ''}
      ${f.items.map(i => dvbItemCard(f, i)).join('')}</div>`).join('') || '<div class="card empty">لا توجد عروض أجهزة حالياً — سنبلغك عند فتح الحجز</div>'}`;
}

// ─── لوحة المسئول والإدارة ───
function dvbKpis(items) {
  const s = k => items.reduce((a, i) => a + Number(i[k] || 0), 0), q = s('quantity');
  return `<div class="dvk"><div><b>${q}</b><small>محجوز باسم المسئولين</small></div><div class="g"><b>${s('confirmed')}</b><small>مؤكد/محوّل</small></div>
    <div class="y"><b>${s('waiting')}</b><small>قائمة انتظار</small></div><div class="r"><b>${Math.max(q - s('booked'), 0)}</b><small>متبقٍ متاح</small></div></div>
    <div class="dvbar"><i style="width:${q ? Math.min(100, Math.round(s('confirmed') * 100 / q)) : 0}%"></i></div>`;
}
function dvbReqRow(r) {
  const p = r.person, ph = p.whatsapp || p.phone, act = (to, t, c = '') => `<button class="btn sm ${c}" data-act="dvbAct" data-to="${to}" data-id="${r.id}">${t}</button>`;
  const acts = (S.dvbOffer.status === 'مرحلة التأكيد' ? (r.status === 'طلب' ? act('مؤكد', '✔ تأكيد') : r.status === 'مؤكد' ? act('جاهز للاستلام', 'جاهز') + act('مستلم', 'استلم', 'gold') : r.status === 'جاهز للاستلام' ? act('مستلم', 'استلم', 'gold') : '') : '')
    + (!['ملغى', 'مستلم'].includes(r.status) ? `<button class="btn sm sec" data-act="dvbReprice" data-id="${r.id}">💲 السعر</button>` + act('ملغى', 'إلغاء', 'sec') : '');
  const pa = r.price_ack === 'pending' ? `<div class="dvp py" style="display:inline-block;margin-top:3px">⏳ بانتظار موافقة العضو على السعر: ${dvbN(r.price_prev.total)} ← ${dvbN(r.item.total_price)}</div>`
    : r.item.current_price != null && Number(r.item.current_price) !== Number(r.item.total_price) && !['ملغى', 'مستلم'].includes(r.status) ? `<div class="mut">سعر الطلب ${dvbN(r.item.total_price)} — السعر الحالي للجهاز ${dvbN(r.item.current_price)}</div>` : '';
  return `<div class="dvr ${r.status === 'ملغى' ? 'dvx' : ''} ${r.priority ? 'pri' : ''}"><div class="dvr-k">${r.status === 'ملغى' ? '—' : '#' + r.rank}</div>
    <div class="dvr-b"><div class="dvr-h">${r.priority ? '<span class="dvpr" title="لم يستفد سابقاً">⭐</span>' : ''}<b>${esc(p.full_name)}</b><span class="sp"></span>${dvbPill(r.status, r.wait_pos)}</div>
      <div class="dvr-l"><span class="mono">${esc(p.job_id || '')}</span><button class="cp" data-act="dvbCopy" data-t="${esc(p.job_id || '')}" title="نسخ">📋</button>
        <span class="mut">${esc(p.workplace || '')}${p.job_title ? ' · ' + esc(p.job_title) : ''}</span></div>
      <div class="dvr-l">🕒 ${dvbTs(r.requested_at)} · ${esc(r.item.product)} · <span class="mut">${dvbPlanTxt(r.item.plan)}</span></div>
      <div class="dvr-l">💰 <b>${dvbN(r.item.total_price)}</b></div>${pa}
      ${r.by_officer ? '<div class="mut">سجّله المسئول</div>' : ''}${r.cancel_reason ? `<div class="mut">سبب الإلغاء: ${esc(r.cancel_reason)}</div>` : ''}
      <div class="dvr-f"><div class="dvc">${p.phone ? `<a href="tel:${esc(p.phone)}">📞 <span dir="ltr">${esc(p.phone)}</span></a>` : ''}${ph ? `<a href="https://wa.me/2${esc(String(ph).replace(/\D/g, ''))}" target="_blank" rel="noopener">💬 واتساب</a>` : ''}</div><span class="sp"></span>${acts}</div></div></div>`;
}
function dvbPriorityList() {
  const l = S.dvbPrio || [];
  return `<div class="card"><h2>⭐ أعضاء لم يتمكنوا من الحصول على جهاز سابقاً (${l.length})</h2>
    <div class="alert warn">هؤلاء لهم أولوية العدالة: تواصل معهم <b>قبل نشر العرض</b> — إن طلب أحدهم جهازاً (أو أي جهاز آخر) سجّل الحجز باسمه من «حجز لعضو». هذه القائمة لا تظهر للأعضاء.</div>
    ${l.map(x => `<div class="dvpl"><div style="flex:1"><b>${esc(x.person.full_name)}</b> <span class="mono">${esc(x.person.job_id || '')}</span>
        <div class="mut">${esc(x.person.workplace || '')}${x.last ? ` · آخر طلب: ${esc(x.last.product)} (${esc(x.last.offer)}) ${dvbTs(x.last.requested_at)}` : ''}</div>
        <div class="dvc">${x.person.phone ? `<a href="tel:${esc(x.person.phone)}">📞 <span dir="ltr">${esc(x.person.phone)}</span></a>` : ''}${x.person.whatsapp || x.person.phone ? `<a href="https://wa.me/2${esc(String(x.person.whatsapp || x.person.phone).replace(/\D/g, ''))}" target="_blank" rel="noopener">💬 واتساب</a>` : ''}</div>
        ${x.contact ? `<div class="mut">آخر تواصل: <b>${esc(x.contact.outcome)}</b>${x.contact.note ? ' — ' + esc(x.contact.note) : ''} · ${dvbTs(x.contact.at)}</div>` : ''}</div>
      <div class="dva2">${x.booked ? '<span class="dvp pg">محجوز له ✓</span>' : `<button class="btn sm" data-act="dvbProxy" data-job="${esc(x.person.job_id || '')}">حجز له</button>`}
        <button class="btn sm sec" data-act="dvbContact" data-pid="${x.person.id}">تسجيل تواصل</button></div></div>`).join('') || '<div class="empty">لا يوجد أعضاء لهم أولوية حالياً</div>'}</div>`;
}
function dvbAdminView() {
  const offers = S.dvbAdm || [], f = S.dvbOffer && offers.find(o => o.id === S.dvbOffer.id);
  if (f) S.dvbOffer = f;
  const tab = S.dvbTab || 'offers';
  const tabs = `<div class="dvt">${[['offers', '🛒 العروض'], ['prio', '⭐ الأولوية (' + (S.dvbPrio || []).length + ')'], ['types', '🗂️ أنواع الأجهزة'], ...(S.dvbIsAdmin ? [['limits', '🔢 حدود الأعضاء']] : [])]
    .map(([k, t]) => `<button class="${tab === k ? 'on' : ''}" data-act="dvbTab" data-t="${k}">${t}</button>`).join('')}</div>`;
  if (tab === 'prio') return tabs + dvbPriorityList();
  if (tab === 'types') return tabs + `<div class="card"><h2>🗂️ أنواع الأجهزة<span class="sp"></span><button class="btn sm" data-act="dvbType">+ نوع جديد</button></h2>
      ${(S.dvbTypes || []).map(t => `<div class="kv"><span>${t.icon} <b>${esc(t.name)}</b><div class="mut">المواصفات: ${(t.spec_fields || []).map(esc).join('، ')}</div></span><button class="btn sm sec" data-act="dvbType" data-code="${t.code}">تعديل</button></div>`).join('')}</div>`;
  if (tab === 'limits') return tabs + `<div class="card"><h2>🔢 رفع الحد الأقصى لعضو (الإدارة فقط)</h2><div class="mut">الحد الافتراضي جهازان لكل عضو في العرض الواحد.</div>
      <form id="dvbLim" class="row" style="margin-top:8px"><input class="input" name="jobId" placeholder="الرقم الوظيفي" required style="flex:1"><input class="input" name="max" inputmode="numeric" placeholder="الحد" style="width:70px" required>
        <input class="input" name="reason" placeholder="السبب" style="flex:2"><button class="btn">حفظ</button></form>
      ${(S.dvbLimits || []).map(l => `<div class="kv"><span><b>${esc(l.full_name)}</b> <span class="mono">${esc(l.job_id)}</span><div class="mut">${esc(l.reason || '')}</div></span><b>${l.max} أجهزة</b></div>`).join('')}</div>`;
  return tabs + `<div class="card"><button class="btn" data-act="dvbOffer">+ عرض جديد</button></div>
    ${offers.map(o => `<div class="card dvoa ${f && f.id === o.id ? 'sel' : ''}"><h2>🛒 ${esc(o.title)}<span class="sp"></span><span class="dvs ${o.status === 'مفتوح للحجز' ? 'ok' : o.status === 'مرحلة التأكيد' ? 'y' : ''}">${esc(o.status)}</span></h2>
      <div class="mut">${esc(o.code || '')} · ${o.items.length} جهاز${o.close_at ? ' · غلق الحجز ' + dvbTs(o.close_at) : ''}</div>
      ${dvbKpis(o.items)}
      <div class="row" style="margin-top:8px;flex-wrap:wrap"><button class="btn sm" data-act="dvbOpen" data-id="${o.id}">الطلبات والأجهزة</button>
        <button class="btn sm sec" data-act="dvbOffer" data-id="${o.id}">تعديل</button>
        <button class="btn sm sec" data-act="dvbPriceLog" data-id="${o.id}">سجل الأسعار</button>
        ${o.status === 'مسودة' ? `<button class="btn sm gold" data-act="dvbStatus" data-s="مفتوح للحجز" data-id="${o.id}">نشر وفتح الحجز</button>` : ''}
        ${o.status === 'مفتوح للحجز' ? `<button class="btn sm gold" data-act="dvbStatus" data-s="مرحلة التأكيد" data-id="${o.id}">غلق الحجز وبدء التأكيد</button>` : ''}
        ${o.status === 'مرحلة التأكيد' ? `<button class="btn sm sec" data-act="dvbStatus" data-s="منتهٍ" data-id="${o.id}">إنهاء العرض</button>` : ''}</div></div>`).join('')}
    ${f ? dvbOfferDetail(f) : ''}`;
}
function dvbOfferDetail(f) {
  const it = S.dvbItem, reqs = (S.dvbReqs || []).filter(r => !it || r.item_id === it);
  const prioNotBooked = (S.dvbPrio || []).filter(x => !x.booked).length;
  return `<div class="card"><h2>📦 أجهزة العرض: ${esc(f.title)}<span class="sp"></span><button class="btn sm" data-act="dvbItem" data-offer="${f.id}">+ جهاز</button></h2>
    ${f.status === 'مسودة' && prioNotBooked ? `<div class="alert warn">⭐ يوجد ${prioNotBooked} عضو لم يستفد سابقاً ويحق له الأولوية — تواصل معهم قبل النشر <button class="btn sm" data-act="dvbTab" data-t="prio">عرض القائمة</button></div>` : ''}
    ${f.items.map(i => `<div class="dvr ${i.active ? '' : 'dvx'}"><div class="dvr-k">${dvbIcon(i.type_code)}</div><div class="dvr-b">
      <div class="dvr-h"><b>${esc([i.brand, i.product, i.model].filter(Boolean).join(' '))}</b><span class="sp"></span><b>${dvbN(i.total_price)}</b></div>
      <div class="mut">${esc(i.capacity || '')}${i.active === false ? ' · مخفي' : ''}</div>
      ${(i.plansCalc || []).map(p => `<div class="mut">• ${dvbPlanTxt(p)}</div>`).join('')}
      <div class="dvk sm"><div><b>${i.quantity}</b><small>الكمية</small></div><div><b>${i.booked}</b><small>محجوز</small></div><div class="g"><b>${i.confirmed}</b><small>مؤكد</small></div><div class="y"><b>${i.waiting}</b><small>انتظار</small></div></div>
      <div class="dvr-f"><span class="sp"></span><button class="btn sm sec" data-act="dvbItem" data-offer="${f.id}" data-id="${i.id}">تعديل</button></div></div></div>`).join('') || '<div class="empty">أضف أجهزة العرض</div>'}</div>
  <div class="card"><h2>📋 الطلبات بالترتيب الزمني (${reqs.length})<span class="sp"></span><button class="btn sm" data-act="dvbProxy">+ حجز لعضو</button></h2>
    <div class="dvt sm"><button class="${!it ? 'on' : ''}" data-act="dvbItemF" data-id="">الكل</button>${f.items.map(i => `<button class="${it === i.id ? 'on' : ''}" data-act="dvbItemF" data-id="${i.id}">${dvbIcon(i.type_code)} ${esc(i.product)}</button>`).join('')}</div>
    ${f.status === 'مفتوح للحجز' ? '<div class="alert">الحجز مفتوح — التأكيد والاستلام يبدأ بعد «غلق الحجز وبدء التأكيد».</div>' : ''}
    ${reqs.map(dvbReqRow).join('') || '<div class="empty">لا طلبات بعد</div>'}
    <div class="mut" style="margin-top:6px">⭐ = لم يستفد في عرض سابق (يظهر لكم فقط) · 📋 نسخ الرقم الوظيفي لإدخاله على نظام الشركة · الإلغاء يصعّد أول المنتظرين تلقائياً ويُبلغه</div></div>`;
}
function dvbOfferForm(o) {
  o = o || {}; const lv = v => v ? new Date(new Date(v).getTime() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 16) : '';
  return `<h3>${o.id ? 'تعديل العرض' : 'عرض أجهزة جديد'}</h3><form id="dvbOf">
    <label class="f"><span>عنوان العرض</span><input class="input" name="title" value="${esc(o.title || '')}" required placeholder="مثال: عرض موبايلات ديسمبر 2026"></label>
    <div class="grid2"><label class="f"><span>بداية الحجز</span><input class="input" type="datetime-local" name="open_at" value="${lv(o.open_at)}"></label>
      <label class="f"><span>نهاية الحجز</span><input class="input" type="datetime-local" name="close_at" value="${lv(o.close_at)}"></label></div>
    <label class="f"><span>تفاصيل وشروط العرض (تظهر للأعضاء)</span><textarea class="input" name="notes" rows="3">${esc(o.notes || '')}</textarea></label>
    <div id="ferr"></div><div class="acts"><button class="btn" type="submit">حفظ</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`;
}
function dvbItemForm(i, offerId) {
  i = i || { type_code: 'mobile', plans: [{ months: 12 }], specs: {} };
  const types = S.dvbTypes || [], t = types.find(x => x.code === i.type_code) || types[0] || { spec_fields: [] };
  const plans = (i.plans || []).map(p => `${p.months}${p.down ? ' | ' + p.down : ''}`).join('\n');
  return `<h3>${i.id ? 'تعديل جهاز' : 'إضافة جهاز للعرض'}</h3><form id="dvbIf" data-offer="${offerId}" data-id="${i.id || ''}">
    <div class="grid2"><label class="f"><span>النوع</span><select class="input" name="type_code" data-dvbtype>${types.map(x => `<option value="${x.code}" ${x.code === i.type_code ? 'selected' : ''}>${x.icon} ${esc(x.name)}</option>`).join('')}</select></label>
      <label class="f"><span>اسم المنتج</span><input class="input" name="product" value="${esc(i.product || '')}" required placeholder="Galaxy A55"></label></div>
    <div class="grid2"><label class="f"><span>الشركة المصنعة</span><input class="input" name="brand" value="${esc(i.brand || '')}" placeholder="Samsung"></label>
      <label class="f"><span>الطراز / الموديل</span><input class="input" name="model" value="${esc(i.model || '')}" placeholder="SM-A556"></label></div>
    <label class="f"><span>السعة</span><input class="input" name="capacity" value="${esc(i.capacity || '')}" placeholder="256GB / 8GB RAM / 20000mAh"></label>
    <fieldset class="dvsp"><legend>المواصفات (حسب النوع — اترك الفارغ)</legend><div class="grid2" id="dvbSpecs">${dvbSpecInputs(t, i.specs)}</div></fieldset>
    <div class="grid2"><label class="f"><span>قيمة الجهاز كاملة</span><input class="input" name="total_price" inputmode="decimal" value="${esc(i.total_price ?? '')}" required></label>
      <label class="f"><span>الكمية المحجوزة باسم المسئولين</span><input class="input" name="quantity" inputmode="numeric" value="${esc(i.quantity ?? '')}"></label></div>
    <label class="f"><span>خطط التقسيط — سطر لكل خطة: عدد الشهور | قيمة المقدم (اختياري)</span>
      <textarea class="input" name="plans" rows="3" placeholder="12 | 4000&#10;24">${esc(plans)}</textarea></label>
    <div class="mut" style="margin:-4px 0 8px">المقدم يُحسب قسطاً من ضمن العدد: باقي الأقساط = (القيمة − المقدم) ÷ (الشهور − 1). بدون مقدم ⇒ أقساط متساوية.</div>
    <div id="dvbCalc" class="dvcalc"></div>
    <label class="f"><span>رابط صورة (اختياري)</span><input class="input" name="image_url" value="${esc(i.image_url || '')}" dir="ltr"></label>
    <label class="f"><span>ملاحظات (تظهر للعضو)</span><input class="input" name="notes" value="${esc(i.notes || '')}"></label>
    ${i.id ? `<fieldset class="dvsp" id="dvbApply" hidden><legend>💲 تغيّر السعر — طبّق السعر الجديد على:</legend>
      <label class="chk"><input type="radio" name="applyTo" value="new" checked> الطلبات الجديدة فقط (الطلبات القائمة تحتفظ بسعرها)</label>
      <label class="chk"><input type="radio" name="applyTo" value="open"> كل الطلبات غير المستلمة — الزيادة تحتاج موافقة كل عضو، والتخفيض يُطبَّق تلقائياً</label>
      <input class="input" name="priceNote" placeholder="سبب التغيير (يصل للأعضاء) مثل: تحديث أسعار الشركة"></fieldset>` : ''}
    ${i.id ? `<label class="chk"><input type="checkbox" name="active" ${i.active !== false ? 'checked' : ''}> ظاهر للأعضاء</label>` : ''}
    <div id="ferr"></div><div class="acts"><button class="btn" type="submit">حفظ</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`;
}
const dvbSpecInputs = (t, sp) => (t.spec_fields || []).map(k => `<label class="f"><span>${esc(k)}</span><input class="input" data-spec="${esc(k)}" value="${esc((sp || {})[k] || '')}"></label>`).join('');
const dvbParsePlans = s => String(s || '').split('\n').map(l => l.split('|').map(x => x.trim())).filter(x => +x[0] > 0).map(x => ({ months: +x[0], down: x[1] ? +x[1] : '' }));
function dvbCalc(total, plans) {
  return plans.map(p => { const d = p.down === '' ? total / p.months : p.down, inst = p.months > 1 ? (total - d) / (p.months - 1) : 0;
    return `<div>${p.months} شهر: مقدم <b>${dvbN(d)}</b> + ${p.months - 1} قسط × <b>${dvbN(inst)}</b></div>`; }).join('');
}

function bindDvb(app, on) {
  const reload = async () => { render(); };
  const run = async (b, action, extra, msg) => { const r = await busy(b, () => call(action, extra)); if (!r.success) { toast(r.message, true); return false; } toast(msg); render(); return true; };
  app.querySelectorAll('form[data-dvbreq]').forEach(f => f.onsubmit = async e => { e.preventDefault();
    const b = f.querySelector('button'), r = await busy(b, () => call('DVB_REQUEST', { itemId: f.dataset.dvbreq, ...formData(f) }));
    if (!r.success) return toast(r.message, true);
    toast(r.request.status === 'انتظار' ? `تم تسجيلك في قائمة الانتظار — ترتيبك #${r.request.rank}` : `تم تسجيل طلبك ✓ — ترتيبك #${r.request.rank}`); render(); });
  on('dvbCancel', async b => { if (await uiConfirm({ title: 'إلغاء طلب الجهاز', msg: 'هل تريد إلغاء طلبك؟ سيُعطى مكانك لمن يليك في الترتيب.', tone: 'bad', okText: 'إلغاء الطلب' }))
    run(b, 'DVB_CANCEL_MY', { id: b.dataset.id }, 'تم الإلغاء'); });
  on('dvbTab', b => { S.dvbTab = b.dataset.t; render(); });
  on('dvbOpen', b => { S.dvbOffer = { id: b.dataset.id }; S.dvbItem = null; render(); });
  on('dvbItemF', b => { S.dvbItem = b.dataset.id || null; render(); });
  on('dvbCopy', async b => { try { await navigator.clipboard.writeText(b.dataset.t); toast('نُسخ ' + b.dataset.t); } catch (_) { prompt('الرقم الوظيفي:', b.dataset.t); } });
  on('dvbStatus', async b => {
    const s = b.dataset.s, msg = s === 'مفتوح للحجز' ? 'سيظهر العرض للأعضاء ويبدأ الحجز. هل تواصلت مع أعضاء الأولوية؟' : s === 'مرحلة التأكيد' ? 'سيُغلق الحجز أمام الأعضاء وتبدأ مرحلة التأكيد.' : 'إنهاء العرض نهائياً؟ المنتظرون سيُدرجون في قائمة الأولوية للعرض التالي.';
    if (await uiConfirm({ title: s, msg, okText: 'تأكيد' })) run(b, 'DVB_SET_STATUS', { offerId: b.dataset.id, status: s }, 'تم ✓'); });
  on('dvbAct', b => { if (b.dataset.to !== 'ملغى') return run(b, 'DVB_ACT', { id: b.dataset.id, to: b.dataset.to }, 'تم ✓ — أُرسل إشعار للعضو');
    openModal(`<h3>إلغاء الطلب</h3><form><label class="f"><span>نوع الإلغاء</span><select class="input" name="kind">
        <option value="member">اعتذار العضو / عدم الرد</option><option value="supply">نفاد أو سحب الجهاز من الشركة (يحتفظ العضو بالأولوية)</option>
        <option value="price">تغيّر السعر ولم يناسب العضو (يحتفظ بالأولوية)</option><option value="other">سبب آخر</option></select></label>
      <label class="f"><span>السبب (يصل للعضو)</span><input class="input" name="reason" required></label>
      <div class="mut">سيُصعَّد أول المنتظرين تلقائياً.</div><div class="acts"><button class="btn bad" type="submit">إلغاء الطلب</button><button class="btn sec" type="button" data-close>رجوع</button></div></form>`, m => {
      m.querySelector('form').onsubmit = async e => { e.preventDefault(); const r = await call('DVB_ACT', { id: b.dataset.id, to: 'ملغى', ...formData(e.target) });
        if (!r.success) return toast(r.message, true); closeModal(); toast('تم الإلغاء ✓'); render(); }; }); });
  on('dvbAck', async b => { const ok = b.dataset.ok === '1';
    if (!ok && !await uiConfirm({ title: 'الاعتذار عن الطلب', msg: 'سيُلغى طلبك، وتحتفظ بأولويتك في العرض القادم.', tone: 'bad', okText: 'تأكيد الاعتذار' })) return;
    run(b, 'DVB_PRICE_ACK', { id: b.dataset.id, accept: ok }, ok ? 'تم تسجيل موافقتك ✓' : 'تم إلغاء الطلب'); });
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
        if (!r2.success) return toast(r2.message, true); closeModal(); toast('تم ✓ — أُبلغ العضو'); render(); }; }); });
  on('dvbPriceLog', async b => { const r = await call('DVB_PRICE_LOG', { offerId: b.dataset.id }); if (!r.success) return toast(r.message, true);
    const f = x => x ? (x.total != null ? dvbN(x.total) : '') + (x.months ? ` · ${x.months} شهر` : '') : '';
    openModal(`<h3>سجل الأسعار</h3>${r.items.map(l => `<div class="kv" style="display:block"><b>${esc(l.kind)}</b> — ${esc(l.product)}${l.person ? ' · ' + esc(l.person) : ''}
      <div class="mut">${dvbTs(l.at)}${l.old ? ' · ' + f(l.old) + ' ← ' + f(l.new) : ''}${l.note ? ' · ' + esc(l.note) : ''}</div></div>`).join('') || '<div class="empty">لا تغييرات</div>'}
      <div class="acts"><button class="btn sec" type="button" data-close>إغلاق</button></div>`); });
  on('dvbProxy', async b => {
    const f = S.dvbOffer && (S.dvbAdm || []).find(o => o.id === S.dvbOffer.id);
    const offers = (S.dvbAdm || []).filter(o => ['مسودة', 'مفتوح للحجز'].includes(o.status));
    const items = (f && ['مسودة', 'مفتوح للحجز'].includes(f.status) ? [f] : offers).flatMap(o => o.items.filter(i => i.active).map(i => ({ ...i, ot: o.title })));
    if (!items.length) return toast('لا توجد أجهزة في عرض مسودة أو مفتوح', true);
    openModal(`<h3>حجز جهاز لعضو</h3><form id="dvbPx"><label class="f"><span>الرقم الوظيفي</span><input class="input" name="jobId" value="${esc(b.dataset.job || '')}" required></label>
      <label class="f"><span>الجهاز</span><select class="input" name="itemId">${items.map(i => `<option value="${i.id}">${esc(i.product)} ${esc(i.capacity || '')} — ${esc(i.ot)}</option>`).join('')}</select></label>
      <label class="f"><span>خطة التقسيط</span><select class="input" name="months"></select></label>
      <label class="f"><span>ملاحظة</span><input class="input" name="notes" placeholder="مثال: تم التواصل هاتفياً"></label>
      <div id="ferr"></div><div class="acts"><button class="btn" type="submit">تسجيل الحجز</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`, m => {
      const sel = m.querySelector('[name=itemId]'), ms = m.querySelector('[name=months]');
      const fill = () => { const i = items.find(x => x.id === sel.value); ms.innerHTML = (i.plansCalc || []).map(p => `<option value="${p.months}">${dvbPlanTxt(p)}</option>`).join(''); };
      sel.onchange = fill; fill();
      m.querySelector('form').onsubmit = async e => { e.preventDefault();
        const r = await busy(e.target.querySelector('[type=submit]'), () => call('DVB_REQUEST', formData(e.target)));
        if (!r.success) return m.querySelector('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`;
        closeModal(); toast(`تم الحجز للعضو — ترتيبه #${r.request.rank}`); render(); }; }); });
  on('dvbContact', b => openModal(`<h3>تسجيل نتيجة التواصل</h3><form><label class="f"><span>النتيجة</span><select class="input" name="outcome">${options(['يريد جهازاً — تم الحجز له', 'يريد جهازاً آخر', 'لا يرغب حالياً', 'لم يرد'], '', false)}</select></label>
      <label class="f"><span>ملاحظة</span><input class="input" name="note"></label><div class="acts"><button class="btn" type="submit">حفظ</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`, m => {
      m.querySelector('form').onsubmit = async e => { e.preventDefault(); const r = await call('DVB_CONTACT', { personId: b.dataset.pid, offerId: S.dvbOffer && S.dvbOffer.id, ...formData(e.target) });
        if (!r.success) return toast(r.message, true); closeModal(); toast('تم الحفظ ✓'); render(); }; }));
  on('dvbOffer', b => { const o = (S.dvbAdm || []).find(x => x.id === b.dataset.id);
    openModal(dvbOfferForm(o), m => { m.querySelector('form').onsubmit = async e => { e.preventDefault(); const d = formData(e.target);
      ['open_at', 'close_at'].forEach(k => d[k] = d[k] ? new Date(d[k]).toISOString() : '');
      const r = await busy(e.target.querySelector('[type=submit]'), () => call('DVB_SAVE_OFFER', { offer: { ...d, id: o && o.id } }));
      if (!r.success) return m.querySelector('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`;
      S.dvbOffer = { id: r.id }; closeModal(); toast('تم الحفظ ✓'); render(); }; }); });
  on('dvbItem', b => { const f = (S.dvbAdm || []).find(o => o.id === b.dataset.offer), i = f && f.items.find(x => x.id === b.dataset.id);
    openModal(dvbItemForm(i, b.dataset.offer), m => { const fm = m.querySelector('form');
      const p0 = fm.total_price.value + '|' + fm.plans.value;
      const upd = () => { const t = +fm.total_price.value || 0, pl = dvbParsePlans(fm.plans.value); m.querySelector('#dvbCalc').innerHTML = t && pl.length ? dvbCalc(t, pl) : '';
        const ap = m.querySelector('#dvbApply'); if (ap) ap.hidden = (fm.total_price.value + '|' + fm.plans.value) === p0; };
      fm.total_price.oninput = fm.plans.oninput = upd; upd();
      fm.type_code.onchange = () => { const t = (S.dvbTypes || []).find(x => x.code === fm.type_code.value); m.querySelector('#dvbSpecs').innerHTML = dvbSpecInputs(t || {}, {}); };
      fm.onsubmit = async e => { e.preventDefault();
        const d = Object.fromEntries(['type_code', 'product', 'brand', 'model', 'capacity', 'total_price', 'quantity', 'image_url', 'notes'].map(k => [k, fm[k].value.trim()]));
        d.specs = Object.fromEntries([...fm.querySelectorAll('[data-spec]')].map(x => [x.dataset.spec, x.value.trim()]).filter(x => x[1]));
        d.plans = dvbParsePlans(fm.plans.value); d.offer_id = fm.dataset.offer; d.id = fm.dataset.id || null;
        if (fm.active) d.active = fm.active.checked;
        const ap = m.querySelector('#dvbApply'), applyTo = ap && !ap.hidden ? fm.querySelector('[name=applyTo]:checked').value : 'new';
        if (applyTo === 'open' && !await uiConfirm({ title: 'تطبيق السعر على الطلبات القائمة', msg: 'سيُعاد تسعير كل الطلبات غير المستلمة ويُبلَّغ أصحابها؛ من زاد سعره لن يُسلَّم قبل موافقته.', okText: 'تطبيق' })) return;
        const r = await busy(fm.querySelector('[type=submit]'), () => call('DVB_SAVE_ITEM', { item: d, applyTo, priceNote: ap ? fm.priceNote.value.trim() : '' }));
        if (!r.success) return m.querySelector('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`;
        closeModal(); toast('تم الحفظ ✓'); render(); }; }); });
  on('dvbType', b => { const t = (S.dvbTypes || []).find(x => x.code === b.dataset.code) || {};
    openModal(`<h3>${t.code ? 'تعديل نوع' : 'نوع أجهزة جديد'}</h3><form><div class="grid2"><label class="f"><span>الاسم</span><input class="input" name="name" value="${esc(t.name || '')}" required></label>
      <label class="f"><span>أيقونة</span><input class="input" name="icon" value="${esc(t.icon || '📦')}"></label></div>
      <label class="f"><span>حقول المواصفات (مفصولة بفاصلة)</span><input class="input" name="spec" value="${esc((t.spec_fields || []).join('، '))}" placeholder="الرام، التخزين، اللون"></label>
      <div class="acts"><button class="btn" type="submit">حفظ</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`, m => {
      m.querySelector('form').onsubmit = async e => { e.preventDefault(); const d = formData(e.target);
        const r = await call('DVB_SAVE_TYPE', { code: t.code, name: d.name, icon: d.icon, spec_fields: d.spec.split(/[،,]/).map(x => x.trim()).filter(Boolean) });
        if (!r.success) return toast(r.message, true); closeModal(); toast('تم ✓'); render(); }; }); });
  const lim = $('#dvbLim'); if (lim) lim.onsubmit = async e => { e.preventDefault(); const r = await call('DVB_SET_LIMIT', formData(lim)); if (!r.success) return toast(r.message, true); toast('تم ✓'); render(); };
  void reload;
}
