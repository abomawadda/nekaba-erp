// ───────── الأنشطة والرحلات ─────────
const BK_PILL = { 'شاركت ✓': 'ok', 'مؤكد': 'ok', 'بانتظار السداد': 'warn', 'قائمة انتظار': 'warn', 'ملغى': 'bad', 'منتهٍ': '' };
const bkPill = s => `<span class="pill ${BK_PILL[s] ?? ''}">${esc(s)}</span>`;
// للأعضاء: لا تظهر أرقام القرارات ولا ما يخص المجلس (تظهر للإدارة فقط)
const govVis = () => isStaff();
// مبلغ بلا كسور صفرية للعضو: ١٬٩٠٠ بدل ١٬٩٠٠٫٠٠
const moneyM = v => `<span class="dt">${(+v || 0).toLocaleString('ar-EG', { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: false })}</span>`;   // المبالغ: رقمان عشريان بلا فواصل آلاف
const actIsPast = a => a.books ? a.status === 'انتهى' : ['انتهى', 'مغلق'].includes(a.status) || (a.status !== 'الحجز مفتوح' && String(a.start_date || '') < new Date().toISOString().slice(0, 10));
// مبادرة الكتب (منصة الكتب): مراحل الترم وتقدّم العضو — قراءة فقط، والحجز من المنصة
const BK_PH_ST = { Open: 'الحجز مفتوح', Closed: 'الحجز مغلق', Ordered: 'تم الطلب من المورّد', Receiving: 'جاري الاستلام من المورّد', Delivering: 'جاري التسليم', Completed: 'اكتملت' };
const booksBtn = (lbl = '📚 احجز كتبك ‹', cls = 'gold') => `<a class="btn sm ${cls}" href="#" data-books-sso style="text-decoration:none">${lbl}</a>`;
const booksPhases = mb => `<div class="bk-phs">${(mb.phases || []).map((p, i) => `<div class="bk-ph"><i>${numAr(i + 1)}</i><div><b>${esc(p.name || 'المرحلة ' + numAr(i + 1))}</b>
    <small>${numAr(+p.books)} كتاب · استلمت ${numAr(+p.delivered)}${+p.carried ? ` · <em>${numAr(+p.carried)} مرحّل للمرحلة التالية</em>` : ''}</small><span class="bk-st">${esc(BK_PH_ST[p.status] || p.status || '')}</span></div></div>`).join('')}</div>`;
const booksSum = mb => `<div class="dt-sum"><div><small>الكتب</small><b>${numAr(+mb.books)}</b></div><div class="ok"><small>استلمت</small><b>${numAr(+mb.delivered)}</b></div>${+mb.remaining ? `<div class="bad"><small>متبقٍ</small><b>${numAr(+mb.remaining)}</b></div>` : ''}<div><small>قيمتها</small><b>${moneyM(mb.amount)}</b></div></div>`;
function booksTripView(a) {
  const mb = a.myBooks, open = a.status === 'الحجز مفتوح', st = a.booksStats;
  const close = a.booking_close ? Math.ceil((new Date(a.booking_close) - Date.now()) / 864e5) : null;
  return `<a href="#/trips" class="btn sm sec" style="display:inline-block;margin-bottom:10px;text-decoration:none">→ الأنشطة</a>
  <div class="dt-hero"><div class="dt-badge">${mb ? '✓ حجزت' : open ? '🟢 الحجز مفتوح' : esc(a.status)}</div><h1>${esc(a.title)}</h1>
    <div class="dt-chips"><span>📚 حجز كتب الترم الثاني</span>${open && close != null && close >= 0 ? `<span>⏳ ${close ? `باقي ${numAr(close)} يوم على غلق المرحلة` : 'آخر يوم في المرحلة'}</span>` : ''}</div></div>
  ${a.description ? `<details class="card dt-about"><summary>ℹ️ عن المبادرة</summary><p>${esc(a.description)}</p></details>` : ''}
  ${mb ? `<div class="card"><h2>📦 حجزي من الكتب</h2>${booksSum(mb)}${booksPhases(mb)}
      <div style="margin-top:12px">${booksBtn('📚 تفاصيل حجزي في منصة الكتب ‹', 'sec block')}</div></div>`
    : `<div class="card dt-none"><i>📚</i><b>${open ? 'لم تحجز كتبك بعد' : 'لم تحجز في هذه المبادرة'}</b><small>${open ? 'الحجز والسداد والاستلام من منصة الكتب — قد يكون على أكثر من مرحلة.' : 'تابع الإشعارات لفتح المرحلة التالية.'}</small>${open ? `<div style="margin-top:10px">${booksBtn()}</div>` : ''}</div>`}
  ${st ? `<div class="card"><h2>📊 المبادرة (للإدارة)</h2><div class="dt-sum"><div><small>أعضاء حجزوا</small><b>${numAr(+st.members)}</b></div><div><small>كتب</small><b>${numAr(+st.books)}</b></div><div class="ok"><small>سُلّمت</small><b>${numAr(+st.delivered)}</b></div></div>
      ${(st.phases || []).map(p => kvh(`${esc(p.name)} <small class="muted">(${esc(BK_PH_ST[p.status] || p.status)})</small>`, `${numAr(+p.members)} عضو · ${numAr(+p.books)} كتاب · سُلّم ${numAr(+p.delivered)}${+p.carried ? ' · مرحّل ' + numAr(+p.carried) : ''}`)).join('')}</div>` : ''}`;
}
function tripView() {
  const a = S.trip; if (!a) return '';
  if (a.books) return booksTripView(a);
  if (['انتهى', 'مغلق'].includes(a.status)) return doneTripView(a);
  const mb = a.myBooking, fam = (S.me.profile && S.me.profile.family) || [];
  const prices = (a.prices || []).map(p => kvh(`${esc(p.label)} <small class="muted">(${esc(p.applies_to)}${p.max_age != null ? ' حتى ' + p.max_age + ' سنة' : ''}${p.takes_seat ? '' : ' · بدون كرسي'})</small>`,
    p.applies_to !== 'المرافق' && a.eligible !== false && +p.member_price < +p.full_price ? `${moneyM(p.member_price)} <s class="was" title="السعر قبل دعم النقابة">${moneyM(p.full_price)}</s>` : moneyM(p.full_price))).join('');
  const pol = (mb ? mb.cancelPolicy : a.cancel_policy) || [];
  return `<a href="#/trips" class="btn sm sec" style="display:inline-block;margin-bottom:10px;text-decoration:none">→ الأنشطة</a>
  <div class="card"><h2>🚌 ${esc(a.title)}<span class="sp"></span><span class="pill">${esc(a.status)}</span></h2>
    ${kvh('الموعد', dt(a.start_date))}${a.location ? kvh('المكان', esc(a.location)) : ''}${kvh('المقاعد المتاحة', `${a.seatsLeft} من ${a.capacity}`)}
    ${a.decision && govVis() ? kvh('القرار', esc(a.decision.decision_no)) : ''}${a.description ? `<p>${esc(a.description)}</p>` : ''}
    ${a.open_to_retired ? '<div class="alert">👴 هذا النشاط مفتوح لأصحاب المعاش بسعر العضو.</div>' : ''}
    ${can('activities.manage') ? `<button class="btn sm ${a.open_to_retired ? 'gold' : 'sec'}" type="button" data-act="actRetired">${a.open_to_retired ? '✓ مفتوح لأصحاب المعاش — اضغط للإغلاق' : '👴 فتح النشاط لأصحاب المعاش'}</button>` : ''}
    ${a.eligible === false ? '<div class="alert warn">بتشارك بالسعر الكامل — الدعم لأعضاء النقابة العامة النشطين.</div>' : ''}</div>
  ${a.decision && govVis() ? `<div class="card dt-dec"><small>📜 سند النشاط — قرار مجلس الإدارة رقم ${esc(a.decision.decision_no)}</small>${a.decision.text ? `<div>${esc(a.decision.text)}</div>` : ''}</div>` : ''}
  ${(a.program || []).length ? `<div class="card"><h2>🗓️ البرنامج</h2><div class="tl">${a.program.map(x => `<div class="it"><b>${esc(x.time || '')}</b>${esc(x.text || x)}</div>`).join('')}</div></div>` : ''}
  <div class="card"><h2>💵 الأسعار للفرد</h2>${prices}<div class="muted" style="margin-top:6px">حد المرافقين: ${a.max_companions} · مهلة السداد بعد الحجز: ${a.hold_hours} ساعة</div></div>
  <div class="card"><h2>↩️ الإلغاء والاسترداد</h2>${pol.map(x => kvh(+x.days_before ? `قبل الموعد بـ ${x.days_before} أيام أو أكثر` : 'أقل من ذلك', x.refund_pct + '%')).join('')}
    <div class="muted">لو النشاط اتلغى من النقابة: استرداد كامل.</div></div>
  ${mb ? myBookingCard(mb, a) : a.status === 'الحجز مفتوح' && (can('activities.book.self') || (a.open_to_retired && S.me.profile && (S.me.profile.person || {}).member_state === 'معاش')) ? `<div class="card"><h2>🎫 احجز</h2><form id="bkf">
      <div class="muted">أنت محجوز تلقائياً. اختار مين جاي معاك:</div>
      ${fam.map(f => `<label class="f row"><input type="checkbox" name="fam" value="${f.id}"> ${esc(f.full_name)} <small class="muted">(${esc(f.relation)}${f.birth_date ? ' · ' + ageOf(f.birth_date) : ''})</small></label>`).join('')
        || '<div class="muted">سجّل أسرتك في «أسرتي» علشان تختارهم هنا.</div>'}
      <b style="display:block;margin-top:8px">مرافقين من خارج الأسرة</b><div id="comps"></div>
      ${a.max_companions ? '<button class="btn sm sec" type="button" data-act="compAdd">+ مرافق</button>' : ''}
      <div id="ferr"></div><button class="btn block" style="margin-top:12px" type="submit">تأكيد الحجز</button></form></div>` : ''}
  ${a.whatsapp_link && mb ? `<a class="card" style="display:block;text-decoration:none" href="${esc(a.whatsapp_link)}" target="_blank" rel="noopener">💬 جروب الرحلة على واتساب</a>` : ''}
  ${can('activities.manage') ? `<a class="btn" style="display:block;text-align:center;text-decoration:none" href="#/actadmin/${a.id}">⚙️ إدارة النشاط</a>` : ''}`;
}
// المدفوع = المحصّل بالصندوق + المحصّل مباشرة خارج الصندوق؛ والأسماء المؤقتة للبيانات التاريخية تُعرض كـ«غير مسجّل الاسم»
const bkPaidAll = b => (+b.paid || 0) + (+b.direct_paid || 0);
const bkRest = b => Math.max(0, (+b.total || 0) - bkPaidAll(b));
const bkPName = n => /^(فرد أسرة|مرافق) \d+$/.test(n || '') ? `<span class="muted">${esc(n.replace(/ \d+$/, ''))} — غير مسجّل الاسم</span>` : esc(n);
const bkPPrice = p => +p.price ? (+p.full_price > +p.price ? `<s class="was" title="السعر قبل دعم النقابة">${moneyM(p.full_price)}</s> ` : '') + moneyM(p.price) : '<em>معفى</em>';
// أفراد الحجز وماليّاته — مشتركة بين صفحة النشاط و«شاركت فيها» حتى تتطابق الأرقام والأسماء
function bkPaxSum(mb) {
  const ppl = mb.people || [], cnt = f => ppl.filter(f).length;
  const isMem = p => /^العضو/.test(p.relation || ''), isComp = p => p.relation === 'مرافق';
  return `<div class="dt-pax">${ppl.map(p => `<div class="dt-p ${isMem(p) ? 'm' : isComp(p) ? 'c' : 'f'}"><span class="dt-av">${isMem(p) ? '👤' : isComp(p) ? '🧳' : '👪'}</span>
        <div class="dt-pn"><b>${bkPName(p.full_name)}</b><small>${esc(p.relation || '')}${p.seat_no ? ' · كرسي ' + p.seat_no : ''}${p.notes ? ' · 🎫 ' + esc(p.notes) : ''}</small></div><span class="dt-pp">${bkPPrice(p)}</span></div>`).join('')}</div>
      ${ppl.length > 1 ? `<div class="dt-legend">${[['m', 'عضو', cnt(isMem)], ['f', 'أسرة', cnt(p => !isMem(p) && !isComp(p))], ['c', 'مرافق', cnt(isComp)]].filter(x => x[2]).map(x => `<span class="${x[0]}">${x[1]} ${numAr(x[2])}</span>`).join('')}</div>` : ''}
      <div class="dt-sum">${+mb.subsidy ? `<div class="was"><small>قبل الدعم</small><b>${moneyM(+mb.total + +mb.subsidy)}</b></div><div class="g"><small>دعم النقابة</small><b>${moneyM(mb.subsidy)}</b></div>` : ''}<div><small>المطلوب</small><b>${moneyM(mb.total)}</b></div>
        <div class="ok"><small>المدفوع</small><b>${moneyM(bkPaidAll(mb))}</b></div>${bkRest(mb) > 0.01 ? `<div class="bad"><small>المتبقي</small><b>${moneyM(bkRest(mb))}</b></div>` : ''}</div>
      ${+mb.direct_paid > 0 ? `<div class="muted" style="font-size:12px;margin-top:6px">منه ${moneyM(mb.direct_paid)} سُدّد مباشرة خارج صندوق النقابة.</div>` : ''}`;
}
function doneTripView(a) {
  const mb = a.myBooking, closed = a.status === 'مغلق', used = Math.max((+a.capacity || 0) - (+a.seatsLeft || 0), 0);
  const pd = d => esc(String(d || '').slice(0, 10).replace(/-/g, '/'));
  const sups = a.supervisors || [], staffView = isStaff() || can('activities.manage');
  const myCard = mb ? (() => {
    const ppl = mb.people || [];
    return `<div class="card dt-my"><div class="dt-my-h"><div><small>حجزي</small><b class="dt">${esc(mb.booking_no)}</b></div>${bkPill(mb.status)}</div>
      ${bkPaxSum(mb)}
      ${ppl.length > 1 ? `<button class="btn sec block" style="margin-top:12px" data-act="famLink" data-id="${mb.id}">👨‍👩‍👧 ربط أفراد أسرتي بالحجز${ppl.some(famPh) ? ` <small>(${numAr(ppl.filter(famPh).length)} غير مربوط)</small>` : ''}</button>` : ''}
      <button class="btn sec block" style="margin-top:8px" data-act="bkPrint">🖨️ طباعة إيصال الحجز</button></div>`;
  })() : `<div class="card dt-none"><i>📭</i><b>لم تشارك في هذا النشاط</b><small>${closed ? 'تم تنفيذ النشاط وإغلاق الحجز' : 'انتهى النشاط'} — تابع «الأنشطة المفتوحة للحجز» لتشارك في القادم.</small><a class="btn sm" href="#/trips" style="text-decoration:none;margin-top:10px">🚌 الأنشطة المتاحة</a></div>`;
  return `<a href="#/trips" class="btn sm sec" style="display:inline-block;margin-bottom:10px;text-decoration:none">→ الأنشطة</a>
  <div class="dt-hero"><div class="dt-badge">${mb && mb.status !== 'ملغى' ? '✓ شاركت فيه' : '✅ انتهى النشاط'}</div>
    <h1>${esc(a.title)}</h1>
    <div class="dt-chips"><span>📅 <bdi>${pd(a.start_date)}${a.end_date && a.end_date !== a.start_date ? ' — ' + pd(a.end_date) : ''}</bdi></span>${a.location ? `<span>📍 ${esc(a.location)}</span>` : ''}
      ${staffView ? `<span>👥 ${numAr(used)} فرد</span>${closed ? '<span>🔒 مغلق</span>' : ''}` : ''}${a.decision && govVis() ? `<span>📜 قرار ${esc(a.decision.decision_no)}</span>` : ''}</div></div>
  ${a.description ? `<details class="card dt-about"><summary>ℹ️ عن النشاط</summary><p>${esc(a.description)}</p></details>` : ''}
  ${myCard}
  ${fbMemberCard()}
  ${sups.length ? `<div class="card"><h2>🧑‍✈️ مشرفو الرحلة</h2><div class="dt-sups">${sups.map(x => `<span class="dt-sup">${esc(x.full_name)}</span>`).join('')}</div></div>` : ''}
  ${a.decision && a.decision.text && govVis() ? `<div class="card dt-dec"><small>📜 سند النشاط — قرار ${esc(a.decision.decision_no)}</small><div>${esc(a.decision.text)}</div></div>` : ''}
  ${can('activities.manage') ? `<a class="btn" style="display:block;text-align:center;text-decoration:none" href="#/actadmin/${a.id}">⚙️ إدارة النشاط</a>` : ''}`;
}
// تقييم النشاط بعد انتهائه (ACT_FEEDBACK) — للمشارك فقط خلال 30 يوماً
function fbMemberCard() {
  const f = S.tripFb; if (!f || (!f.canRate && !f.mine)) return '';
  const cur = S.fbPick || (f.mine && f.mine.rating) || 0;
  const stars = [1, 2, 3, 4, 5].map(n => `<button type="button" class="fb-star ${n <= cur ? 'on' : ''}" data-fbstar="${n}" aria-label="${n} من 5" ${f.canRate ? '' : 'disabled'}>★</button>`).join('');
  return `<div class="card fb-card"><h2>⭐ ${f.mine ? 'تقييمك للنشاط' : 'قيّم النشاط'}</h2>
    <div class="fb-stars" role="group" aria-label="التقييم">${stars}</div>
    ${f.canRate ? `<textarea id="fbComment" maxlength="500" rows="2" placeholder="رأيك أو اقتراحك (اختياري)">${esc((f.mine && f.mine.comment) || '')}</textarea>
      <button class="btn block" style="margin-top:8px" data-act="fbSave">${f.mine ? 'تحديث التقييم' : 'إرسال التقييم'}</button>
      <small class="muted">التقييم يظهر للإدارة بدون اسمك.</small>` : (f.mine && f.mine.comment ? `<p class="muted">${esc(f.mine.comment)}</p>` : '')}</div>`;
}
function myBookingCard(b, a) {
  return `<div class="card"><h2>🎫 حجزي <span class="dt">${esc(b.booking_no)}</span><span class="sp"></span>${bkPill(b.status)}</h2>
    ${b.status === 'قائمة انتظار' ? `<div class="alert warn">أنت رقم ${b.waitlistNo} في قائمة الانتظار — هيتأكد لك تلقائياً لو فضي مكان.</div>` : ''}
    ${b.status === 'بانتظار السداد' && b.hold_until ? `<div class="alert warn">ادفع قبل ${dt(String(b.hold_until).slice(0, 16).replace('T', ' '))} وإلا الحجز يسقط ويروح للمنتظرين.</div>` : ''}
    ${b.people.map(p => kvh(`${bkPName(p.full_name)} <small class="muted">(${esc(p.relation)}${p.seat_no ? ' · كرسي ' + p.seat_no : ''}${p.notes ? ' · 🎫 ' + esc(p.notes) : ''})</small>`, bkPPrice(p))).join('')}
    ${kvh('<b>الإجمالي</b>', `<b>${moneyM(b.total)}</b>`)}${+b.subsidy ? kvh('دعم النقابة', moneyM(b.subsidy)) : ''}${kvh('المدفوع', moneyM(bkPaidAll(b)) + (+b.direct_paid > 0 ? ' <small class="muted">(منه مباشر ' + moneyM(b.direct_paid) + ')</small>' : ''))}${bkRest(b) > 0.01 ? kvh('المتبقي', `<b class="bad-t">${moneyM(bkRest(b))}</b>`) : ''}
    ${['مؤكد', 'بانتظار السداد', 'قائمة انتظار'].includes(b.status) ? `<div class="muted" style="margin-top:6px">لو ألغيت دلوقتي: تسترد ${b.refundPctNow}% من المدفوع.</div>
      <button class="btn bad block" style="margin-top:8px" data-act="myCancel" data-id="${b.id}">إلغاء الحجز</button>` : ''}
    ${b.people.length > 1 && b.status !== 'ملغى' ? `<button class="btn sec block" style="margin-top:8px" data-act="famLink" data-id="${b.id}">👨‍👩‍👧 ربط أفراد أسرتي بالحجز</button>` : ''}
    <button class="btn sec block" style="margin-top:8px" data-act="bkPrint">🖨️ طباعة إيصال الحجز</button></div>`;
}
// مقعد «فرد أسرة N» لم يُربط بعد بفرد مسجّل في ملف العضو
const famPh = p => !p.family_member_id && /^فرد أسرة \d+$/.test(p.full_name || '');
// ───────── شاشة الأنشطة للعضو (#/trips): مفتوحة للحجز · شاركت فيها (تفاصيل بالضغط) · سابقة لم أشارك فيها (اسم وتاريخ فقط) ─────────
function memberActsView() {
  const today = new Date().toISOString().slice(0, 10), acts = S.acts || [];
  const bkOf = {}; (S.myBk || []).filter(b => b.status !== 'ملغى' && b.activity).forEach(b => { bkOf[b.activity.id] = b; });
  const cxl = a => a.status === 'ملغى';
  const mine = acts.filter(a => !cxl(a) && (bkOf[a.id] || a.myStatus));
  const open = acts.filter(a => a.status === 'الحجز مفتوح' && !actIsPast(a) && !cxl(a)).sort((a, b) => String(a.start_date).localeCompare(String(b.start_date)));
  const soon = acts.filter(a => !actIsPast(a) && !open.includes(a) && !mine.includes(a) && a.status !== 'مسودة');
  const missed = acts.filter(a => actIsPast(a) && !mine.includes(a) && a.status !== 'مسودة').sort((a, b) => String(b.start_date).localeCompare(String(a.start_date)));
  const mineSorted = [...mine].sort((a, b) => (actIsPast(a) - actIsPast(b)) || (actIsPast(a) ? String(b.start_date).localeCompare(String(a.start_date)) : String(a.start_date).localeCompare(String(b.start_date))));
  const n0 = v => Number(v || 0).toLocaleString('ar-EG', { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: false });
  const day = d => `<div class="ma-day"><b>${numAr(+String(d || '').slice(8, 10)) || '—'}</b><span>${ACT_MON_M[+String(d || '').slice(5, 7) - 1] || ''}</span><small dir="ltr">${String(d || '').slice(0, 4)}</small></div>`;
  const daysTo = d => Math.round((new Date(String(d).slice(0, 10)) - new Date(today)) / 864e5);
  const until = a => { const n = daysTo(a.start_date); return n > 1 ? `بعد ${numAr(n)} يوم` : n === 1 ? 'غداً' : n === 0 ? 'اليوم' : ''; };
  const left = a => { if (!a.booking_close) return ''; const ms = new Date(a.booking_close) - Date.now(); if (ms <= 0) return '';
    const d = Math.floor(ms / 864e5), h = Math.floor(ms / 36e5) % 24; return `<span class="ma-tag warn">⏳ ${d ? `باقي ${numAr(d)} يوم` : `باقي ${numAr(h || 1)} ساعة`} على غلق الحجز</span>`; };
  const booksOpen = a => { const mb = a.myBooks;
    return `<div class="ma-open" data-trip="${a.id}">${day(a.start_date)}
      <div class="ma-body"><div class="ma-kind">📚 مبادرة الكتب</div><h3>${esc(a.title)}</h3>
        <div class="ma-meta"><span>حجز كتب الترم الثاني لأبناء الأعضاء</span></div>
        <div class="ma-tags">${left(a)}</div>
        <div class="ma-cta">${mb ? `<span class="ma-booked">✓ حجزت ${numAr(+mb.books)} كتاب</span><span class="ma-go">التفاصيل ‹</span>` : booksBtn()}</div></div></div>`; };
  const openCard = a => { if (a.books) return booksOpen(a); const used = Math.max((+a.capacity || 0) - (+a.seatsLeft || 0), 0), pct = +a.capacity ? Math.min(100, Math.round(used / a.capacity * 100)) : 0, b = bkOf[a.id];
    return `<div class="ma-open" data-trip="${a.id}">${day(a.start_date)}
      <div class="ma-body"><div class="ma-kind">${esc(a.kind || 'نشاط')}</div><h3>${esc(a.title)}</h3>
        <div class="ma-meta">${a.location ? `<span>📍 ${esc(a.location)}</span>` : ''}${a.end_date && a.end_date !== a.start_date ? `<span>🗓️ حتى ${dt(a.end_date)}</span>` : ''}</div>
        <div class="ma-tags">${a.memberPrice != null ? `<span class="ma-tag ok">💳 للعضو من ${moneyM(a.memberPrice)}</span>` : ''}${+a.seatsLeft > 0 && +a.seatsLeft <= 5 ? `<span class="ma-tag hot">🔥 آخر ${numAr(a.seatsLeft)} مقاعد</span>` : ''}${left(a)}</div>
        ${+a.capacity ? `<div class="ma-seat"><i><em style="width:${pct}%"></em></i><small>${+a.seatsLeft ? `${numAr(a.seatsLeft)} مقعد متاح من ${numAr(a.capacity)}` : b || a.myStatus ? 'اكتمل العدد' : 'اكتمل العدد — سجّل في قائمة الانتظار'}</small></div>` : ''}
        <div class="ma-cta">${b || a.myStatus ? `<span class="ma-booked">✓ حجزت — ${esc((b && b.status) || a.myStatus)}</span><span class="ma-go">التفاصيل ‹</span>` : '<span class="btn sm gold">احجز الآن ‹</span>'}</div></div></div>`; };
  const booksMine = a => { const mb = a.myBooks || {}, past = actIsPast(a);
    return `<details class="ma-mine${past ? ' past' : ''}"><summary>${day(a.start_date)}
        <div class="ma-sum">${past ? '' : '<small>📚 حجز كتب جارٍ</small>'}<b>${esc(a.title)}</b><span>${numAr(+mb.books || 0)} كتاب · استلمت ${numAr(+mb.delivered || 0)}${+mb.remaining && !past ? ` <em class="ma-due">متبقٍ ${numAr(+mb.remaining)} كتاب</em>` : ''}</span></div><i class="ma-car">▾</i></summary>
      <div class="ma-det">${booksSum(mb)}${booksPhases(mb)}
        <div class="ma-acts"><a class="btn sm sec" href="#/trip/${a.id}" style="text-decoration:none">صفحة المبادرة ‹</a>${booksBtn('📚 منصة الكتب ‹', 'sec')}</div></div></details>`; };
  const mineItem = a => { if (a.books) return booksMine(a); const b = bkOf[a.id], past = actIsPast(a), rest = b ? bkRest(b) : 0;
    return `<details class="ma-mine${past ? ' past' : ''}"><summary>${day(a.start_date)}
        <div class="ma-sum">${past ? '' : `<small>● حجز قادم${until(a) ? ' · ' + until(a) : ''}</small>`}<b>${esc(a.title)}</b><span>${a.location ? `📍 ${esc(a.location)}` : ''}${!past && rest > 0.01 ? ` <em class="ma-due">متبقٍ ${n0(rest)}</em>` : ''}</span></div>
        ${past && ((b && b.status) || a.myStatus) !== 'ملغى' ? '' : bkPill((b && b.status) || a.myStatus)}<i class="ma-car">▾</i></summary>
      <div class="ma-det">${b && b.status === 'قائمة انتظار' ? `<div class="alert warn">أنت ${b.waitlistNo ? `رقم ${numAr(b.waitlistNo)} ` : ''}في قائمة الانتظار — هيتأكد حجزك تلقائياً لو فضي مكان.</div>` : ''}
        ${b && b.status === 'بانتظار السداد' && b.hold_until ? `<div class="alert warn">⏳ ادفع قبل ${dt(String(b.hold_until).slice(0, 16).replace('T', ' '))} وإلا يسقط الحجز.</div>` : ''}${b ? `
        <div class="ma-kv"><span>رقم الحجز</span><b class="dt" dir="rtl" style="unicode-bidi:plaintext">${esc(b.booking_no)}</b></div>
        <div class="ma-kv"><span>التاريخ</span><b>${dt(a.start_date)}${a.end_date && a.end_date !== a.start_date ? ' — ' + dt(a.end_date) : ''}</b></div>
        ${bkPaxSum(b)}`
        : `<div class="muted">التفاصيل في صفحة النشاط.</div>`}
        <div class="ma-acts"><a class="btn sm sec" href="#/trip/${a.id}" style="text-decoration:none">صفحة النشاط ‹</a>${!past ? `<button type="button" class="btn sm sec" data-act="maIcs" data-id="${a.id}">📅 أضف لتقويمي</button>` : ''}</div></div></details>`; };
  const byYear = {}; missed.forEach(a => { const y = String(a.start_date || '').slice(0, 4) || '—'; (byYear[y] = byYear[y] || []).push(a); });
  return `<div class="tkh ma-hero"><div class="tkh-bg"></div>
      <div class="tkh-top"><span class="tkh-ic">🚌</span><div><h2>الأنشطة والرحلات</h2><small>احجز لك ولأسرتك، وتابع ما شاركت فيه</small></div></div>
      <div class="tkh-ks"><div><b>${numAr(open.length)}</b><small>مفتوح للحجز</small></div><div><b>${numAr(mine.length)}</b><small>شاركت فيه</small></div><div><b>${numAr(missed.length)}</b><small>لم تشارك فيه</small></div></div>
      <a class="ma-hlink" href="#/mytrips">🎫 حجوزاتي والسداد ‹</a></div>
    <div class="act-sec"><h3>🟢 مفتوحة للحجز الآن <small>${numAr(open.length)}</small></h3>
      ${open.length ? `<div class="ma-grid">${open.map(openCard).join('')}</div>` : '<div class="tk-empty"><i>🧭</i><b>لا توجد أنشطة مفتوحة للحجز حالياً</b><small class="muted">هيوصلك إشعار أول ما يتفتح حجز جديد</small></div>'}
      ${soon.length ? `<div class="ma-soon"><b>قريباً</b>${soon.map(a => `<span data-trip="${a.id}">${esc(a.title)} <small>${dt(a.start_date)}</small>${cxl(a) ? ' <em class="ma-cx">ملغى</em>' : ''}</span>`).join('')}</div>` : ''}</div>
    <div class="act-sec"><h3>🎫 أنشطة شاركت فيها <small>${numAr(mine.length)}</small></h3>
      ${mineSorted.map(mineItem).join('') || '<div class="tk-empty"><i>🌱</i><b>لم تشترك في أي نشاط بعد</b><small class="muted">اختار من الأنشطة المفتوحة فوق</small></div>'}</div>
    ${missed.length ? `<div class="act-sec"><h3>🗓️ أنشطة سابقة لم تشارك فيها أو ملغاة <small>${numAr(missed.length)}</small></h3>
      <div class="ma-past${missed.length > 8 && !S.maPastAll ? ' clip' : ''}">${Object.keys(byYear).sort().reverse().map(y => `<div class="ma-yr"><em>${esc(y)}</em><ul>${byYear[y].map(a => `<li><span>${esc(a.title)}${cxl(a) ? ` <em class="ma-cx">ملغى${a.myStatus || (S.myBk || []).some(b => b.activity && b.activity.id === a.id) ? ' · كنت مسجّلاً' : ''}</em>` : ''}</span><time>${dt(a.start_date)}</time></li>`).join('')}</ul></div>`).join('')}</div>
      ${missed.length > 8 ? `<button type="button" class="ma-more" data-act="maPastAll">${S.maPastAll ? 'إخفاء ▴' : `عرض الكل (${numAr(missed.length)}) ▾`}</button>` : ''}</div>` : ''}`;
}
// ملف تقويم (.ics) لنشاط قادم: يُفتح في تقويم الموبايل مع تذكير قبلها بيوم
function actIcs(a) {
  const d = x => String(x || '').slice(0, 10).replace(/-/g, ''), end = new Date(String(a.end_date || a.start_date).slice(0, 10)); end.setDate(end.getDate() + 1);
  const t = s => String(s || '').replace(/[\\,;]/g, m => '\\' + m).replace(/\n/g, '\\n');
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//nekaba//ar', 'BEGIN:VEVENT', `UID:${a.id}@nekaba`, `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').slice(0, 15)}Z`,
    `DTSTART;VALUE=DATE:${d(a.start_date)}`, `DTEND;VALUE=DATE:${end.toISOString().slice(0, 10).replace(/-/g, '')}`, `SUMMARY:${t(a.title)}`, a.location ? `LOCATION:${t(a.location)}` : '',
    `DESCRIPTION:${t('نشاط النقابة — ' + (a.kind || ''))}`, 'BEGIN:VALARM', 'TRIGGER:-P1D', 'ACTION:DISPLAY', `DESCRIPTION:${t(a.title)}`, 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].filter(Boolean).join('\r\n');
}
const ACT_MON_M = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
function myTripsView() {
  const all = (S.myBk || []).filter(b => b.status !== 'ملغى' && b.activity);
  const past = all.filter(b => actIsPast(b.activity)), cur = all.filter(b => !past.includes(b));
  const sum = f => all.reduce((x, b) => x + f(b), 0), n0 = v => Number(v || 0).toLocaleString('ar-EG', { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: false });
  const tot = { n: all.length, ppl: sum(b => (b.people || []).length), sub: sum(b => +b.subsidy || 0), paid: sum(bkPaidAll), rest: sum(bkRest) };
  const isMem = p => /^العضو/.test(p.relation || ''), isComp = p => p.relation === 'مرافق';
  const card = b => {
    const a = b.activity, d = String(a.start_date || ''), ppl = b.people || [], isPast = past.includes(b);
    const need = +b.total || 0, pd = bkPaidAll(b), rest = bkRest(b), pct = need ? Math.min(100, Math.round(pd / need * 100)) : 100;
    const sup = ppl.some(p => /مشرف/.test(p.relation || ''));
    const grp = [['m', '👤', ppl.filter(isMem).length, 'عضو'], ['f', '👪', ppl.filter(p => !isMem(p) && !isComp(p)).length, 'أسرة'], ['c', '🧳', ppl.filter(isComp).length, 'مرافق']].filter(x => x[2]);
    return `<div class="tk${isPast ? ' past' : ''}" data-trip="${a.id}">
      <div class="tk-hd"><div class="tk-day"><b>${+d.slice(8, 10) || ''}</b><span dir="ltr">${d.slice(0, 4)}/${d.slice(5, 7)}</span></div>
        <div class="tk-ttl"><small>${isPast ? '✓ نشاط منتهٍ' : '● حجز قادم'}${sup ? ' · 🧑‍✈️ مشرف الرحلة' : ''}</small><h3>${esc(a.title)}</h3>${a.location ? `<span>📍 ${esc(a.location)}</span>` : ''}</div></div>
      <div class="tk-cut"><i></i><span></span><i></i></div>
      <div class="tk-bd">
        <div class="tk-ppl">${grp.map(([c, i, n, l]) => `<div class="tk-g ${c}"><em>${i}</em><b>${numAr(n)}</b><small>${l}</small></div>`).join('')}</div>
        <div class="tk-ring" style="--p:${pct}"><div><b>${numAr(pct)}٪</b><small>مسدّد</small></div></div>
      </div>
      <div class="tk-mn"><div><small>المطلوب</small><b>${n0(need)}</b></div>${+b.subsidy ? `<div class="g"><small>دعم النقابة</small><b>${n0(b.subsidy)}</b></div>` : ''}<div class="ok"><small>المدفوع</small><b>${n0(pd)}</b></div>${rest > 0.01 ? `<div class="bad"><small>المتبقي</small><b>${n0(rest)}</b></div>` : ''}</div>
      <div class="tk-ft"><span class="dt" dir="rtl" style="unicode-bidi:plaintext">${esc(b.booking_no)}</span>${bkPill(b.status)}<span class="tk-go">التفاصيل ‹</span></div></div>`;
  };
  return `<a href="#/trips" class="btn sm sec" style="display:inline-block;margin-bottom:10px;text-decoration:none">→ الأنشطة</a>
    <div class="tkh"><div class="tkh-bg"></div>
      <div class="tkh-top"><span class="tkh-ic">🎫</span><div><h2>حجوزاتي</h2><small>رحلاتك وأنشطتك ومتابعة السداد</small></div></div>
      <div class="tkh-big"><small>إجمالي ما قدّمته لك النقابة من دعم</small><b>${n0(tot.sub)}</b></div>
      <div class="tkh-ks"><div><b>${numAr(tot.n)}</b><small>حجز</small></div><div><b>${numAr(tot.ppl)}</b><small>فرد شارك</small></div>
        <div class="${tot.rest > 0.01 ? 'bad' : 'ok'}"><b>${tot.rest > 0.01 ? n0(tot.rest) : '✓'}</b><small>${tot.rest > 0.01 ? 'متبقٍ عليك' : 'لا مستحقات عليك'}</small></div></div></div>
    <div class="act-sec"><h3>🟢 حجوزات قادمة <small>${numAr(cur.length)}</small></h3>${cur.map(card).join('') || '<div class="tk-empty"><i>🧭</i><b>لا توجد حجوزات قادمة</b><a class="btn sm" href="#/trips">تصفّح الأنشطة المفتوحة</a></div>'}</div>
    ${dvbMyTripsHTML()}
    <div class="act-sec"><h3>✅ أنشطة شاركت فيها <small>${numAr(past.length)}</small></h3>${past.map(card).join('') || '<div class="tk-empty"><i>🌱</i><b>لم تشارك في أنشطة سابقة بعد</b></div>'}</div>`;
}

// ───────── المصايف ─────────
const SUM_ST = { 'مؤكد': 'ok', 'منتهٍ': 'ok', 'بانتظار السداد': 'warn', 'احتياطي': 'warn', 'مقدَّم': '', 'معتذر': 'bad', 'ملغى': 'bad', 'لم يُقبل': 'bad' };
const sumPill = st => `<span class="pill ${SUM_ST[st] || ''}">${esc(st)}</span>`;
const back = (h, t) => `<a href="${h}" class="btn sm sec" style="display:inline-block;margin-bottom:10px;text-decoration:none">→ ${t}</a>`;
function summerListView() {
  return `${can('summer.manage') ? '<div class="card row"><button class="btn" data-act="sumNew">+ موسم جديد</button></div>' : ''}
  <div class="card list">${(S.seasons || []).map(s => `<div class="li" data-season="${s.id}" style="cursor:pointer"><div class="nm"><b>🏖️ ${esc(s.title)}</b>
      <span class="muted">${s.start ? 'من ' + dt(s.start) + ' · ' : ''}التوزيع: ${esc(s.method)}${s.apply_close ? ' · آخر تقديم ' + dt(String(s.apply_close).slice(0, 10)) : ''}</span></div>
      <div style="text-align:left"><span class="pill">${esc(s.status)}</span>${s.myStatus ? '<br>' + sumPill(s.myStatus) : ''}</div></div>`).join('') || '<div class="empty">لا توجد مواسم حالياً</div>'}</div>`;
}
const unitLbl = u => u ? `${esc(u.resort)} — ${esc(u.unit_type)} ${esc(u.code)} (${u.beds} سراير)` : '';
function sumAppCard(ap, mine) {
  const pend = ap.status === 'بانتظار السداد';
  return `<div class="card"><h2>📝 طلب ${esc(ap.app_no)}<span class="sp"></span>${sumPill(ap.status)}</h2>
    ${ap.status === 'مقدَّم' ? '<div class="alert">طلبك اتسجل — النتيجة بعد غلق التقديم والتوزيع.</div>' : ''}
    ${ap.status === 'احتياطي' ? `<div class="alert warn">أنت رقم ${ap.reserve_rank} في الاحتياطي — لو حد اعتذر هتتصعّد تلقائياً.</div>` : ''}
    ${pend && ap.hold_until ? `<div class="alert warn">اتقبلت! ادفع قبل ${dt(String(ap.hold_until).slice(0, 16).replace('T', ' '))} وإلا يسقط ويروح للاحتياطي.</div>` : ''}
    ${ap.unit ? kvh('الوحدة', unitLbl(ap.unit)) : ''}${ap.batch ? kvh('الفوج', `${esc(ap.batch.name)} <small class="muted">${dt(ap.batch.start_date)} ← ${dt(ap.batch.end_date)}</small>`) : ''}
    ${kvh('الأفراد', ap.family_size + ' <small class="muted">' + (ap.people || []).map(p => esc(p.full_name)).join('، ') + '</small>')}
    ${+ap.total ? kvh('<b>المطلوب</b>', `<b>${money(ap.total)}</b>`) + (+ap.subsidy ? kvh('دعم النقابة', money(ap.subsidy)) : '') + kvh('المدفوع', money(ap.paid)) : ''}
    ${ap.unit && +ap.unit.deposit ? kvh('تأمين يُدفع عند الاستلام ويُرد', money(ap.unit.deposit)) : ''}
    ${(ap.swaps || []).map(w => `<div class="alert">${w.mine ? 'طلبت' : 'طلب منك'} ${esc(w.kind)}${w.other_app ? ' مع ' + esc(w.other_app) : ''} — ${esc(w.status)}
      ${!w.mine && w.status === 'مطلوب' && mine ? `<div class="row" style="margin-top:6px"><button class="btn sm" data-act="swAccept" data-id="${w.id}" data-v="1">موافق</button><button class="btn sm bad" data-act="swAccept" data-id="${w.id}" data-v="0">رفض</button></div>` : ''}</div>`).join('')}
    ${mine ? `<div class="row" style="margin-top:8px">
      ${ap.status === 'مقدَّم' ? `<button class="btn sm bad" data-act="sumWithdraw" data-id="${ap.id}">سحب الطلب</button>` : ''}
      ${['بانتظار السداد', 'مؤكد', 'احتياطي'].includes(ap.status) && !(ap.handovers || []).length ? `<button class="btn sm bad" data-act="sumApolMy" data-id="${ap.id}">اعتذار (تسترد ${ap.refundPctNow}%)</button>` : ''}
      ${['بانتظار السداد', 'مؤكد'].includes(ap.status) && !(ap.handovers || []).length ? `<button class="btn sm sec" data-act="sumSwapMy" data-id="${ap.id}">طلب تبديل</button>` : ''}</div>` : ''}
    <details style="margin-top:8px"><summary class="muted">سجل الحركات (${(ap.events || []).length})</summary>
      ${(ap.events || []).map(e => kvh(esc(e.kind), `<small class="muted">${dt(String(e.at).slice(0, 10))}</small>`)).join('')}</details></div>`;
}
function seasonView() {
  const s = S.season; if (!s) return '';
  const my = s.myApp, open = s.status === 'التقديم مفتوح';
  const units = s.resorts.flatMap(r => r.units.filter(u => u.active).map(u => ({ ...u, resort: r.name })));
  return back('#/summer', 'المصايف') + `<div class="card"><h2>🏖️ ${esc(s.title)}<span class="sp"></span><span class="pill">${esc(s.status)}</span></h2>
    ${kvh('طريقة التوزيع', esc(s.method) + (s.method === 'أولوية لمن لم يستفد' ? ` <small class="muted">(خلال ${s.lookback_years} سنة)</small>` : ''))}
    ${s.apply_close ? kvh('آخر موعد للتقديم', dt(String(s.apply_close).slice(0, 10))) : ''}
    ${s.decision && govVis() ? kvh('القرار', esc(s.decision.decision_no)) : ''}
    ${s.lottery_hash ? `<div class="alert" style="font-size:12px;word-break:break-all">🎲 القرعة: البذرة المعلنة «${esc(s.lottery_seed)}» — مفتاح كل طلب = sha256(البذرة|رقم الطلب) بالترتيب التصاعدي.<br>بصمة النتيجة: ${esc(s.lottery_hash)}</div>` : ''}
    ${can('summer.manage') ? `<a class="btn sm gold" href="#/sumadmin/${s.id}" style="display:inline-block;margin-top:8px;text-decoration:none">⚙️ إدارة الموسم</a>` : ''}</div>
  <div class="card"><h2>📅 الأفواج</h2>${s.batches.map(b => kvh(esc(b.name), `${dt(b.start_date)} ← ${dt(b.end_date)}`)).join('')}</div>
  <div class="card"><h2>🏠 الوحدات</h2>${units.map(u => kvh(`${esc(u.resort)} — ${esc(u.unit_type)} ${esc(u.code)} <small class="muted">${u.beds} سراير</small>`,
      `${money(s.eligible === false ? u.full_price : u.member_price)}${+u.deposit ? ' <small class="muted">+ تأمين ' + Number(u.deposit) + '</small>' : ''}`)).join('')}
    ${s.eligible === false ? '<div class="muted">السعر الكامل (غير مستحق للدعم في تاريخ الموسم).</div>' : '<div class="muted">الأسعار للفوج بعد دعم النقابة.</div>'}</div>
  ${my ? sumAppCard(my, true) : open && S.me.profile ? `<div class="card"><h2>📝 قدّم طلبك</h2><form id="saf">
      <b>رتّب تفضيلاتك (حتى ${s.max_prefs})</b>
      ${Array.from({ length: s.max_prefs }, (_, i) => `<div class="row" data-pref style="margin:4px 0"><span>${i + 1}.</span>
        <select class="input" style="flex:2" name="batch_id"><option value="">— الفوج —</option>${s.batches.map(b => `<option value="${b.id}">${esc(b.name)} (${dt(b.start_date)})</option>`).join('')}</select>
        <select class="input" style="flex:2" name="resort_id"><option value="">أي مصيف</option>${s.resorts.map(r => `<option value="${r.id}">${esc(r.name)}</option>`).join('')}</select>
        <select class="input" style="flex:1" name="unit_type"><option value="">أي نوع</option>${options([...new Set(units.map(u => u.unit_type))], '', false)}</select></div>`).join('')}
      <b style="display:block;margin-top:8px">مين معاك من أسرتك؟</b>
      ${(S.me.profile.family || []).filter(f => f.active !== false).map(f => `<label class="row"><input type="checkbox" name="fam" value="${f.id}"> ${esc(f.full_name)} <small class="muted">(${esc(f.relation)})</small></label>`).join('') || '<div class="muted">لا أفراد في ملفك — ضيفهم من «أسرتي».</div>'}
      <div class="muted" style="margin-top:6px">الوحدة لازم تسع كل الأفراد (أكبر وحدة ${Math.max(...units.map(u => u.beds), 0)} سراير).</div>
      <div id="ferr"></div><button class="btn block" type="submit" style="margin-top:8px">تقديم الطلب</button></form></div>`
    : `<div class="card empty">${open ? 'التقديم للأعضاء فقط' : 'التقديم غير متاح الآن'}</div>`}`;
}

// ───────── منح المناسبات ─────────
const GRT_ST = { 'مصروف': 'ok', 'معتمد': 'ok', 'مستوفى': '', 'مقدَّم': '', 'ناقص مستندات': 'warn', 'مرفوض': 'bad', 'ملغى': 'bad' };
const grtPill = st => `<span class="pill ${GRT_ST[st] || ''}">${esc(st)}</span>`;
const canGrtAdmin = () => can('grants.review') || can('grants.approve') || can('treasury.cheque.issue');
function grantCard(g, admin) {
  const docs = g.docs || [];
  return `<div class="card"><h2>🎁 ${esc(g.type_name)} <small class="muted">${esc(g.req_no)}</small><span class="sp"></span>${grtPill(g.status)}</h2>
    ${admin ? kvh('العضو', `${esc(g.person.full_name)} <small class="muted">${esc(g.person.job_id || '')}</small>`) : ''}
    ${kvh('المستفيد', `${esc(g.subject_name || '')} <small class="muted">(${esc(g.subject_relation || '')})</small>`)}
    ${kvh('تاريخ الواقعة', dt(g.event_date))}${kvh('المبلغ', g.amount ? money(g.amount) : `<span class="muted">${admin ? 'يحدده المجلس' : 'يُحدَّد عند الاعتماد'}</span>`)}
    ${docs.length ? `<div style="margin-top:6px"><b>المستندات</b> ${admin && ['مقدَّم', 'ناقص مستندات', 'مستوفى'].includes(g.status) && can('grants.review')
      ? `<form data-docs="${g.id}">${docs.map((d, i) => `<label class="row"><input type="checkbox" name="d${i}" ${d.received ? 'checked' : ''}> ${esc(d.name)}</label>`).join('')}
         <button class="btn sm" style="margin-top:4px">حفظ المراجعة</button></form>`
      : docs.map(d => `<div>${d.received ? '✅' : '⏳'} ${esc(d.name)}</div>`).join('')}</div>` : ''}
    ${g.status === 'ناقص مستندات' && !admin ? '<div class="alert warn">سلّم أصل المستندات الناقصة لمكتب النقابة.</div>' : ''}
    ${g.reject_reason ? `<div class="alert bad">سبب الرفض: ${esc(g.reject_reason)}</div>` : ''}
    ${g.cheque ? kvh('الشيك', `${esc(g.cheque.cheque_no || 'بدون رقم')} — ${dt(g.cheque.issue_date)}`) : ''}
    ${g.decision && (admin || govVis()) ? kvh('القرار', esc(g.decision.decision_no)) : ''}${g.exception_note ? kvh('استثناء', esc(g.exception_note)) : ''}
    <div class="row" style="margin-top:8px">
      ${!admin && ['مقدَّم', 'ناقص مستندات', 'مستوفى'].includes(g.status) ? `<button class="btn sm bad" data-act="grtCancel" data-id="${g.id}">إلغاء الطلب</button>` : ''}
      ${admin && g.status === 'مستوفى' && can('grants.approve') ? `<button class="btn sm" data-act="grtApprove" data-id="${g.id}" data-amt="${g.amount || ''}">اعتماد</button>` : ''}
      ${admin && !['مصروف', 'مرفوض', 'ملغى'].includes(g.status) && can('grants.approve') ? `<button class="btn sm bad" data-act="grtReject" data-id="${g.id}">رفض</button>` : ''}
      ${admin && g.status === 'معتمد' && can('treasury.cheque.issue') ? `<button class="btn sm gold" data-act="grtPay" data-id="${g.id}">صرف شيك</button>` : ''}
      <button class="btn sm sec" data-grtprint="${g.id}">🖨️ طباعة الطلب</button><button class="btn sm sec" data-grtdocs="${g.id}">📎 المستندات</button></div>
    <div data-grtdocbox="${g.id}"></div></div>`;
}
// المستندات المطلوبة ديناميكياً من الخادم (grants.required_docs) حسب النوع وصلة المستفيد ونوع العضو
const _grtDocsCache = {};
async function grtReqDocs(type, relation, personId) {
  const k = [type, relation, personId || ''].join('|');
  if (!_grtDocsCache[k]) { const r = await call('GRT_REQ_DOCS', { type, relation, person_id: personId || undefined }); _grtDocsCache[k] = r.success ? (r.docs || []) : []; }
  return _grtDocsCache[k];
}
const grtDocsGuideHTML = (docs, deadline) => docs.length ? `<div class="grt-guide"><b>📋 تعليمات المستندات المطلوبة</b>
  <ol>${docs.map(d => `<li>${esc(d)}</li>`).join('')}</ol>${deadline ? `<small>يُقدَّم الطلب خلال ${numAr(deadline)} يوماً من تاريخ الواقعة.</small>` : ''}</div>` : '';
function calcGrantRate(t, rel, isBoard) {
  if (!t) return null;
  const rs = t.rates || [];
  const pick = rKey => rs.find(x => (x.relation || '') === (rKey || ''));
  if (isBoard && pick('عضو مجلس إدارة')) return { amount: +pick('عضو مجلس إدارة').amount, label: 'فئة عضو مجلس الإدارة (أو بموجب موافقة)' };
  if (rel && pick(rel)) return { amount: +pick(rel).amount, label: `صلة القرابة: ${rel}` };
  if (pick('')) return { amount: +pick('').amount, label: 'الفئة الافتراضية باللائحة' };
  return t.amount ? { amount: +t.amount, label: 'اللائحة المعتمدة' } : null;
}
// نموذج طلب منحة النقابة (#/grants/union) — pre: { type, rel } الحالة المختارة في صفحة الرعاية الاجتماعية
function grantsView(pre = {}) {
  const types = (S.grtTypes || []).filter(t => t.active !== false), fam = (S.me.profile && S.me.profile.family) || [], rel = pre.rel || 'العضو';
  const pick = fam.find(f => f.relation === rel), other = rel !== 'العضو' && !pick;
  return `${S.grtElig === false ? '<div class="alert warn">المنح لأعضاء النقابة العامة النشطين.</div>' : ''}
  ${S.grtIsBoard ? '<div class="alert ok" style="margin-bottom:10px">🏛️ <b>عضو مجلس إدارة:</b> تُطبَّق عليك فئة أعضاء مجلس الإدارة تلقائياً.</div>' : ''}
  <div class="card"><h2>📝 طلب صرف منحة من النقابة</h2><form id="gaf">
    <div class="grid2">
      <label class="f"><span>نوع المنحة</span><select class="input" name="type">${types.map(t => `<option value="${t.code}" ${t.code === pre.type ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}</select></label>
      <label class="f"><span>تاريخ الواقعة</span><input class="input" type="date" name="event_date" required></label>
    </div>
    <label class="f"><span>المستفيد / صاحب الواقعة</span><select class="input" name="who"><option value="self" data-rel="العضو">أنا (العضو نفسه)</option>
      ${fam.map(f => `<option value="${f.id}" data-rel="${esc(f.relation)}" ${pick && f.id === pick.id ? 'selected' : ''}>${esc(f.full_name)} (${esc(f.relation)})</option>`).join('')}<option value="other" ${other ? 'selected' : ''}>شخص آخر من الأسرة (اكتب اسمه وصلته)</option></select></label>
    <div class="grid2" id="gother" hidden><input class="input" name="subject_name" placeholder="الاسم بالكامل"><select class="input" name="subject_relation">${options(['أب', 'أم', 'زوج', 'زوجة', 'ابن', 'ابنة'], other ? rel : '', false)}</select></div>
    <div id="grtAmtBox" style="margin:8px 0"></div>
    <div id="gdocs"></div>
    <label class="f" style="margin-top:6px"><span>ملاحظات</span><input class="input" name="notes" placeholder="أي تفاصيل إضافية (اختياري)"></label>
    <div id="ferr"></div><button class="btn gold block" type="submit">تقديم الطلب للنقابة</button></form></div>`;
}

// ───────── الأجهزة (خدمة إعلان وحجز فقط — التقسيط والسداد مع المورد) ─────────
const DEV_ST = { 'مسلّم': 'ok', 'مؤكد': 'ok', 'مطلوب': 'warn', 'مرفوض': 'bad', 'ملغى': 'bad' };
const devPill = st => `<span class="pill ${DEV_ST[st] || ''}">${esc(st)}</span>`;
function devOrderCard(o, admin) {
  return `<div class="kv" style="display:block"><div class="row"><b style="flex:1">${admin ? esc(o.person.full_name) + ' <small class="muted">' + esc(o.person.job_id || '') + (o.person.phone ? ' · ' + esc(o.person.phone) : '') + '</small>' : (['عمرة', 'حج'].includes(o.offer.category) ? '🕋 ' : '📱 ') + esc(o.item.name)}</b>${devPill(o.status)}</div>
    <div class="muted">${admin ? esc(o.item.name) + ' · ' : ''}${esc(o.order_no)} · ${esc(o.method)}${o.months ? ' ' + o.months + ' شهر' : ''}${+o.travelers > 1 ? ' · ' + o.travelers + ' أفراد' : ''} · ${money(o.offer_price)}${o.notes ? ' · ' + esc(o.notes) : ''}</div>
    ${o.reject_reason ? `<div class="alert bad">${esc(o.reject_reason)}</div>` : ''}
    <div class="row" style="margin-top:4px">
      ${!admin && ['مطلوب', 'مؤكد'].includes(o.status) ? `<button class="btn sm bad" data-act="devCancel" data-id="${o.id}">إلغاء الحجز</button>` : ''}
      ${admin && o.status === 'مطلوب' ? `<button class="btn sm" data-act="devDecide" data-s="مؤكد" data-id="${o.id}">تأكيد</button>` : ''}
      ${admin && o.status === 'مؤكد' ? `<button class="btn sm gold" data-act="devDecide" data-s="مسلّم" data-id="${o.id}">اتسلّم</button>` : ''}
      ${admin && ['مطلوب', 'مؤكد'].includes(o.status) ? `<button class="btn sm bad" data-act="devDecide" data-s="مرفوض" data-id="${o.id}">رفض</button>` : ''}</div></div>`;
}
function devicesView() {
  const trip = S.devPage === 'umrah', cats = trip ? ['عمرة', 'حج'] : ['أجهزة'];
  const offers = (S.devOffers || []).filter(f => !Pilgrimage.read(f) && cats.includes(f.category || 'أجهزة') && (f.status === 'الطلب مفتوح' || f.myOrders.length));
  return `
  ${trip?Pilgrimage.visible().map(Pilgrimage.view).join(''):''}
  ${offers.map(f => `<div class="card"><h2>${f.category === 'عمرة' || f.category === 'حج' ? '🕋' : '🛒'} ${esc(f.title)}<span class="sp"></span><span class="pill">${esc(f.status)}</span></h2>
      <div class="muted">${esc(f.supplier)}${f.contact ? ' · ' + esc(f.contact) : ''}${f.order_close ? ' · آخر حجز ' + dt(f.order_close) : ''}</div>
      ${f.notes ? `<div style="margin-top:6px">${esc(f.notes)}</div>` : ''}
      ${f.items.map(i => `<div class="kv" style="display:block"><div class="row"><b style="flex:1">${esc(i.name)}</b><b>${money(i.offer_price)}</b></div>
        <div class="muted">${i.market_price ? 'سعر السوق ' + Number(i.market_price).toLocaleString('ar-EG', { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: false }) + ' · ' : ''}تقسيط حتى ${i.max_months} شهر${i.left !== null && i.left !== undefined ? ' · متبقي ' + i.left : ''}${i.notes ? ' · ' + esc(i.notes) : ''}</div>
        ${f.status === 'الطلب مفتوح' && !f.myOrders.some(o => o.item_id === i.id) && (i.left === null || i.left === undefined || i.left > 0) ? `<form class="row" data-devorder="${i.id}" style="margin-top:4px">
          ${trip ? '<input class="input" name="travelers" inputmode="numeric" value="1" style="width:56px" title="عدد المسافرين">' : ''}
          <select class="input" name="method" style="flex:1"><option>تقسيط</option><option>كاش</option></select>
          <select class="input" name="months" style="flex:1">${Array.from({ length: i.max_months }, (_, k) => i.max_months - k).map(m => `<option value="${m}">${m} شهر</option>`).join('')}</select>
          <button class="btn sm">احجز</button></form>` : ''}</div>`).join('')}
      ${f.myOrders.length ? '<b style="display:block;margin-top:8px">حجوزاتي</b>' + f.myOrders.map(o => devOrderCard(o, false)).join('') : ''}</div>`).join('') || (trip&&Pilgrimage.visible().length?'':'<div class="card empty">لا توجد عروض حالياً</div>')}`;
}

// ───────── حزمة التقارير حسب الجهة ─────────

// ───────── مركز التقارير والكشوف الرسمية المعتمدة ─────────

// ───────── سجل المزايا ─────────
const KIND_ICON = { 'منحة': '🎁', 'بدل': '💼', 'جائزة': '🏆', 'دعم': '🤝', 'إعفاء': '🎟️', 'خصم': '📚', 'ميزة عينية': '📦' };
// وصف الميزة كما يراه العضو: يُحذف أي مرجع مالي (شيك، قيد، سند، مصروف، خصم مسجّل، أكواد) ويبقى الوصف المفيد
const BEN_FIN_RE = /قرار|مجلس|شيك|قيد|سند|إيصال|مصروف|خصم المسجل|المسجل سابق|بيان دعم|مجمع|XLS|الخزينة|يدوي|\d{5,}/;
function memBenText(x) {
  const parts = cleanDesc([x.basis, x.notes].filter(Boolean).join(' — '), x.category).split(' — ').map(t => t.trim()).filter(t => t && !BEN_FIN_RE.test(t));
  return parts.join(' — ');
}
// طبيعة الميزة: نقدي (صُرف من الصندوق) · عيني (دفعت النقابة ثمنه) · خدمي (توفير بلا صرف)
const BEN_NAT = { 'نقدي': { ic: '💵', t: 'دعم نقدي', c: 'ok' }, 'عيني': { ic: '📦', t: 'دعم عيني', c: 'info' }, 'خدمي': { ic: '🛠️', t: 'خدمة وتوفير', c: 'warn' } };
const benNat = x => x.nature || 'نقدي';
// مخطط «على مدار السنوات/السنة»: أعمدة متدرجة بخطوط شبكة وخط متوسط، الأعلى بالذهبي، والقيمة فوق العمود
// في وضع «الكل» الضغط على سنة يفتح تفاصيلها، وفي وضع السنة الضغط على شهر يُظهر قيمته
function walChart(vals, years, y) {
  const n = vals.length, mx = Math.max(1, ...vals), act = vals.filter(v => v > 0), pk = vals.indexOf(Math.max(...vals));
  const avg = act.length ? act.reduce((t, v) => t + v, 0) / act.length : 0, few = n <= 7, sel = years ? -1 : S.walM;
  const lab = i => years ? numAr(years[i]) : numAr(i + 1), full = i => years ? 'سنة ' + numAr(years[i]) : 'شهر ' + numAr(i + 1) + '/' + numAr(y);
  const h = v => v ? Math.max(3, v / mx * 78) : 0;
  return `<div class="card wal-c"><div class="wal-chh"><h3>${years ? '📈 على مدار السنوات' : '📈 على مدار السنة'}</h3><small>${years ? 'اضغط سنة لعرض تفاصيلها' : 'اضغط شهراً لعرض قيمته'}</small></div>
  <div class="wal-ch" style="--n:${n}"><div class="wal-plot">${avg && act.length > 1 ? `<em class="wal-avg" style="bottom:${h(avg).toFixed(1)}%"><span>المتوسط</span></em>` : ''}
    ${vals.map((v, i) => `<button class="wal-col${i === pk && v ? ' pk' : ''}${i === sel ? ' on' : ''}${few ? ' lb' : ''}" data-act="walPt" data-i="${i}"${years ? ` data-y="${years[i]}"` : ''} title="${full(i)}: ${moneyM(v).replace(/<[^>]+>/g, '')}" style="--d:${i * 50}ms">${v ? `<span class="wal-v">${moneyM(v)}</span>` : ''}<i style="height:${h(v).toFixed(1)}%"></i></button>`).join('')}</div>
    <div class="wal-xs">${vals.map((v, i) => `<small class="${i === pk && v ? 'pk' : ''}">${lab(i)}</small>`).join('')}</div></div>
  ${act.length ? `<div class="wal-cst"><div class="g"><small>🏆 الأعلى</small><b>${moneyM(vals[pk])}</b><em>${full(pk)}</em></div><div><small>〰️ المتوسط</small><b>${moneyM(avg)}</b><em>لكل ${years ? 'سنة' : 'شهر'} نشط</em></div><div><small>📅 ${years ? 'سنوات' : 'أشهر'} نشطة</small><b>${numAr(act.length)}</b><em>من ${numAr(n)}</em></div></div>` : ''}</div>`;
}
// «محفظة مزاياي»: ما قدمته النقابة للعضو في سنة مختارة — إجمالي، مقارنة بالسنة السابقة، توزيع بالبند والشهر، وخط زمني
function walletView() {
  const b = S.wallet || {}, all = (b.items || []).filter(x => x.date), yrs = [...new Set(all.map(x => String(x.date).slice(0, 4)))].sort().reverse();
  // الافتراضي: كل المزايا في كل السنين، والسنوات بجوارها للتصفية
  const y = S.walY && yrs.includes(S.walY) ? S.walY : 'all', isAll = y === 'all';
  const inY = isAll ? all : all.filter(x => String(x.date).startsWith(y)), prevY = isAll ? [] : all.filter(x => String(x.date).startsWith(String(+y - 1)));
  const sum = l => l.reduce((t, x) => t + (+x.amount || 0), 0), tot = sum(inY), prev = sum(prevY), life = sum(all);
  const m0 = v => moneyM(v);
  const nat = {}; inY.forEach(x => { const n = benNat(x); nat[n] = (nat[n] || 0) + +x.amount; });
  const cats = Object.entries(inY.reduce((o, x) => (o[x.category] = (o[x.category] || 0) + +x.amount, o), {})).sort((a, c) => c[1] - a[1]);
  const mx = Math.max(1, ...cats.map(c => c[1]));
  const yAsc = yrs.slice().reverse();
  const mon = isAll ? yAsc.map(v => sum(all.filter(x => String(x.date).startsWith(v)))) : Array.from({ length: 12 }, (_, i) => sum(inY.filter(x => +String(x.date).slice(5, 7) === i + 1))), mmx = Math.max(1, ...mon);
  const yTxt = isAll ? 'كل السنوات' : numAr(y);
  const diff = prev ? Math.round((tot - prev) / prev * 100) : null;
  const ic = x => KIND_ICON[x.kind] || BEN_NAT[benNat(x)].ic;
  const list = inY.slice().sort((a, c) => String(c.date).localeCompare(String(a.date)));
  return `<div class="wal-hero"><div class="wal-top"><div><small>👛 محفظة مزاياي</small><h2>${isAll ? 'كل ما قدمته لك النقابة' : 'ما قدمته لك النقابة في ' + numAr(y)}</h2></div>
      ${yrs.length ? `<div class="wal-yrs"><button class="${isAll ? 'on' : ''}" data-act="walYear" data-y="all">الكل</button>${yrs.slice(0, 6).map(v => `<button class="${v === y ? 'on' : ''}" data-act="walYear" data-y="${v}">${numAr(v)}</button>`).join('')}</div>` : ''}</div>
    <div class="wal-big">${m0(tot)}</div>
    <div class="wal-ks"><div><b>${numAr(inY.length)}</b><small>ميزة</small></div><div><b>${numAr(cats.length)}</b><small>بند</small></div>
      ${isAll ? `<div><b>${numAr(yrs.length)}</b><small>${yrs.length === 1 ? 'سنة' : 'سنوات'}</small></div>` : `<div class="${diff == null ? '' : diff >= 0 ? 'up' : 'dn'}"><b>${diff == null ? '—' : (diff >= 0 ? '▲ ' : '▼ ') + numAr(Math.abs(diff)) + '٪'}</b><small>مقارنة بـ ${numAr(+y - 1)}</small></div>`}</div></div>
  ${inY.length ? `<div class="wal-nat">${['نقدي', 'عيني', 'خدمي'].filter(n => nat[n]).map(n => `<div class="${BEN_NAT[n].c}"><i>${BEN_NAT[n].ic}</i><div><small>${BEN_NAT[n].t}</small><b>${m0(nat[n])}</b></div></div>`).join('')}</div>
  <div class="card wal-c"><h3>📊 حسب البند</h3>${cats.map(([c, v]) => `<div class="wal-bar"><div><span>${esc(c)}</span><b>${m0(v)}</b></div><i><em style="width:${Math.max(4, Math.round(v / mx * 100))}%"></em></i></div>`).join('')}</div>
  ${walChart(mon, isAll ? yAsc : null, y)}
  <div class="card wal-c"><h3>🧾 سجل ${yTxt}</h3><div class="wal-tl">${list.map(x => `<div><span class="wal-ic">${ic(x)}</span><div class="wal-tt"><b>${esc(x.category)}</b><small>${typeof dvbDate === 'function' ? dvbDate(x.date, true) : dt(x.date)}${memBenText(x) ? ' · ' + esc(memBenText(x)) : ''}</small></div><b class="wal-am">${m0(x.amount)}</b></div>`).join('')}</div></div>`
    : `<div class="card tk-empty"><i>🌱</i><b>لا توجد مزايا مسجّلة ${isAll ? 'بعد' : 'في ' + numAr(y)}</b><small>أي منحة أو دعم أو نشاط تستفيد منه يظهر هنا تلقائياً</small></div>`}
  <div class="wal-foot"><span>💜 إجمالي ما قدمته لك النقابة منذ انضمامك: <b>${m0(life)}</b></span>
    <div class="row"><a class="btn sm sec" href="#/mybenefits" style="text-decoration:none">📋 السجل التفصيلي</a><button class="btn sm sec" data-act="prtMemberBen">🖨️ كشف المزايا</button></div></div>`;
}
function benefitsBody(b, title, admin) {
  if (!b) return '<div class="spin"></div>';
  S._benItems = sortBenefits(b.items, 'desc');
  const canEdit = !!(admin && can('benefits.manage'));
  const mem = !isStaff() || location.hash.startsWith('#/mybenefits');   // عرض العضو: بلا أرقام شيكات أو مصادر أو ارتباطات مالية
  const nat = {}; (b.items || []).forEach(x => { const n = benNat(x); nat[n] = (nat[n] || 0) + +x.amount; });
  const got = (nat['نقدي'] || 0) + (nat['عيني'] || 0), saved = nat['خدمي'] || 0;
  return `<div class="card"><h2>${title}</h2>${admin ? '<button class="btn sm" style="float:left" data-act="benAdd">+ ميزة مباشرة</button>' : ''}
      <div class="ben-sum">
        ${got || !saved ? `<div class="ben-sum-box"><span>🎁 ما حصلت عليه</span><b>${money(got)}</b>
          <div class="ben-sum-sub">${['نقدي', 'عيني'].filter(n => nat[n]).map(n => `<span>${BEN_NAT[n].ic} ${BEN_NAT[n].t}: ${money(nat[n])}</span>`).join('')}</div></div>` : ''}
        ${saved ? `<div class="ben-sum-box sv"><span>🛠️ ما وفّرته لك النقابة</span><b>${money(saved)}</b>
          <div class="ben-sum-sub"><span>خدمات مجمّعة دون صرف نقدي</span></div></div>` : ''}
      </div>
      ${(b.byYear || []).length > 1 ? `<div style="margin-top:10px">${b.byYear.map(y => kvh('سنة ' + y.year, money(y.total))).join('')}</div>` : ''}</div>
    <div class="card">
      <div class="row" style="justify-content:space-between;margin-bottom:4px">
        <h2 style="margin:0">📋 سجل المزايا التفصيلي (${numAr(S._benItems.length)})</h2>
      </div>
      <div class="ben-list">${S._benItems.map((x, idx) => `<div class="ben-card">
        <div class="ben-card-main">
          <div class="ben-ic">${KIND_ICON[x.kind] || '•'}</div>
          <div class="ben-info">
            <div class="ben-title">
              <b>${esc(x.category)}</b>
              <span class="pill ben-nat ${BEN_NAT[benNat(x)].c}">${BEN_NAT[benNat(x)].ic} ${BEN_NAT[benNat(x)].t}</span>
              ${mem ? '' : `<span class="pill">${esc(x.kind)}</span>
              <span class="pill" style="background:#f1f5f9;color:#475569">${esc(x.source === 'MyNekaba' ? 'سجل سابق' : x.source)}</span>`}
            </div>
            <div class="ben-meta">
              <span>📅 ${dt(x.date)}</span>
              ${mem ? (memBenText(x) ? `<span>📝 ${esc(memBenText(x))}</span>` : '') : x.basis && cleanDesc(x.basis, x.category) ? `<span>📄 ${esc(cleanDesc(x.basis, x.category))}</span>` : ''}
              ${x.board_role && !mem ? `<span>🏛️ بصفته ${esc(x.board_role)}</span>` : ''}
            </div>
            ${!mem && x.notes && cleanDesc(x.notes, x.category + ' — ' + (x.basis || '')) ? `<div class="ben-notes">${esc(cleanDesc(x.notes, x.category + ' — ' + (x.basis || '')))}</div>` : ''}
          </div>
        </div>
        <div class="ben-side">
          <div class="ben-amt">${money(x.amount)}</div>
          <div class="ben-acts">
            <button class="btn sm sec" data-act="benView" data-bidx="${idx}" title="عرض التفاصيل الكاملة">👁️ عرض</button>
            ${canEdit && x.source !== 'الكتب' ? `<button class="btn sm gold" data-act="benEdit" data-bidx="${idx}" title="تعديل المبلغ أو البيانات">✏️ تعديل</button>
            <button class="btn sm bad" data-act="benCancel" data-bidx="${idx}" title="حذف / إلغاء الميزة">🗑️ حذف</button>` : ''}
          </div>
        </div>
      </div>`).join('') || '<div class="empty">لا توجد مزايا مسجّلة</div>'}</div>
    </div>`;
}

// ───────── جدول البيانات (فرز · فلترة · تصدير Excel · طباعة) — جدول على الكمبيوتر وكروت على الموبايل ─────────
const G = {};
const plain = h => String(h ?? '').replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").trim();
function grid(id, cols, rows, o = {}) {
  const st = (S.grid = S.grid || {})[id] = (S.grid || {})[id] || { q: '', sort: null, dir: 1, page: 0 };
  G[id] = { cols, rows: rows || [], o };
  return `<div class="card grid" id="g-${id}">
    <div class="gbar">${o.title ? `<h2>${o.title}</h2>` : ''}<span class="sp"></span>
      <span class="gsrch"><input class="input gq" data-gq="${id}" type="search" value="${esc(st.q)}" placeholder="${esc(o.ph || '🔎 بحث ذكي: اسم، رقم، أي جزء…')}"><button type="button" class="btn sm" data-gqb="${id}" title="بحث">🔎 بحث</button></span>
      <span class="pill gcount" data-gc="${id}"></span>
      <button class="btn sm sec" data-gx="${id}" title="تصدير Excel">⬇️ Excel</button>
      <button class="btn sm sec gprint" data-gp="${id}" title="طباعة">🖨️</button></div>
    <div class="gtw"><table class="gt"><thead><tr>${cols.map((c, i) => `<th data-gs="${id}:${i}" class="${c.num ? 'n' : ''}">${esc(c.t)}${st.sort === i ? (st.dir > 0 ? ' ▲' : ' ▼') : ''}</th>`).join('')}</tr></thead>
    <tbody data-gb="${id}">${gridRows(id)}</tbody>${o.foot ? `<tfoot>${o.foot}</tfoot>` : ''}</table></div>${pagerHTML(id, gridView(id).length, st.page)}</div>`;
}
// خلية الاسم تفتح نافذة ملف العضو: بالمعرّف إن وُجد وإلا بالرقم الوظيفي
function gridPP(r) {
  if (!r || !ppCan()) return '';
  const id = r.person_id || r.personId || r.person?.id;
  const job = r.job_id || r.jobId || r.person?.job_id;
  const attr = id ? `data-pp="${esc(id)}"` : job ? `data-ppj="${esc(job)}"` : '';
  return attr ? ' ' + attr : '';
}
const isNameCol = c => /^(الاسم|اسم |المستفيد|صاحب العهدة|العضو$)/.test(c.t || '');
const cellRaw = (c, r) => c.raw ? c.raw(r) : plain(c.v(r));
function gridView(id) {
  const g = G[id], st = S.grid[id], q = st.q.trim();
  const src = q && g.o.searchRows ? g.o.searchRows : g.rows;
  let rows = src;
  if (st.sort != null) { const c = g.cols[st.sort];
    rows = rows.slice().sort((a, b) => { const x = cellRaw(c, a), y = cellRaw(c, b);
      return (c.num ? (+x || 0) - (+y || 0) : String(x).localeCompare(String(y), 'ar')) * st.dir; }); }
  // بحث ذكي (يتغاضى عن الهمزات والتاء المربوطة والياء والتشكيل، ويقبل خطأ حرف): المطابق تماماً أولاً ثم المتشابه
  return srchFilter(rows, q, r => gridText(g, r));
}
// نص البحث لكل صف (يُحسب مرة واحدة ويُحفظ)
const gridTxt = new WeakMap();
const gridText = (g, r) => { let t = r && typeof r === 'object' ? gridTxt.get(r) : null;
  if (t == null) { t = g.cols.map(c => cellRaw(c, r)).join(' '); if (r && typeof r === 'object') gridTxt.set(r, t); } return t; };
function gridRows(id) {
  const g = G[id], st = S.grid[id], all = gridView(id), searchingAll = !!(st && st.q.trim() && g.o.searchRows);
  st.page = pgClamp(st.page, all.length); const off = st.page * PG_SIZE, rows = all.slice(off, off + PG_SIZE);
  setTimeout(() => { const pg = document.querySelector(`[data-pgr="${id}"]`); if (pg) { pg.outerHTML = pagerHTML(id, all.length, st.page); bindGridPager(id); } });
  setTimeout(() => { const el = document.querySelector(`[data-gc="${id}"]`); if (el) el.textContent = searchingAll ? numAr(all.length) + ' نتيجة' : numAr(all.length) + (all.length !== g.rows.length ? ' من ' + numAr(g.rows.length) : '') + ' سجل'; });
  return rows.map((r, i) => `<tr ${g.o.attr ? g.o.attr(r) : ''}>${g.cols.map(c => `<td data-l="${esc(c.t)}" class="${c.num ? 'n' : isNameCol(c) ? 'nm' : ''}"${isNameCol(c) ? gridPP(r) : ''}>${c.v(r, off + i) ?? ''}</td>`).join('')}</tr>`).join('')
    || `<tr class="ge"><td colspan="${g.cols.length}"><div class="empty">${g.o.empty || 'لا بيانات'}</div></td></tr>`;
}
const gridPrintCols = id => G[id] ? G[id].cols.filter(c => !['سند', 'إجراء', 'إجراءات', '', 'م', 'المعاش القانوني', 'تاريخ المعاش'].includes(c.t)).length : 0;
function gridReportHTML(id) {
  const g = G[id]; if (!g) return '';
  const st = (S.grid && S.grid[id]) || { q: '' }, rows = gridView(id);
  const cols = g.cols.filter(c => !['سند', 'إجراء', 'إجراءات', '', 'م', 'المعاش القانوني', 'تاريخ المعاش'].includes(c.t));
  const cleanTitle = plain(g.o.title || 'كشف رسمي').replace(/^[\p{Extended_Pictographic}\s]+/u, '').trim() || 'كشف بيانات رسمي';
  const cleanCell = html => String(html ?? '').replace(/<button[\s\S]*?<\/button>/gi, '').replace(/<a [^>]*>([\s\S]*?)<\/a>/gi, '$1')
    .replace(/<span class="(?:pill|m-job-pill)[^"]*"[^>]*>([\s\S]*?)<\/span>/gi, '$1');
  const isMoneyCol = c => c.num && rows.some(r => String(c.v(r) || '').includes('class="dt"'));
  const hasMoney = cols.some(isMoneyCol);
  const activeRows = rows.filter(r => r.status !== 'ملغى' && r.status !== 'مسترجعة');
  const foot = hasMoney && rows.length ? `<tfoot><tr><th></th>${cols.map((c, idx) => idx === 0
    ? `<th>الإجمالي المعتمد${activeRows.length !== rows.length ? ' (بدون الملغى)' : ''}</th>`
    : isMoneyCol(c) ? `<th class="n">${money(activeRows.reduce((s, r) => s + (+cellRaw(c, r) || 0), 0))}</th>` : '<th></th>').join('')}</tr></tfoot>` : '';
  const bodyRows = rows.map((r, i) => `<tr><td class="c">${numAr(i + 1)}</td>${cols.map(c => `<td class="${c.num ? 'n' : isNameCol(c) ? 'nm' : ''}">${cleanCell(c.v(r))}</td>`).join('')}</tr>`).join('')
    || `<tr><td colspan="${cols.length + 1}" class="c">${esc(g.o.empty || 'لا توجد سجلات مطابقة')}</td></tr>`;
  return erpDoc({
    kind: 'كشف رسمي مستخرج', code: 'GRID',
    refLbl: 'كود الكشف', refNo: String(g.o.file || id).toUpperCase(),
    ctrl: [['عدد السجلات', `${numAr(rows.length)} سجل`]],
    title: cleanTitle,
    sub: st.q ? `فلتر البحث المطبّق: «${esc(st.q)}» — معروض ${numAr(rows.length)} من إجمالي ${numAr(g.rows.length)} سجل` : `بيان تفصيلي مستخرج من سجلات المنظومة (${numAr(rows.length)} سجل)`,
    status: `${numAr(rows.length)} سجل`, statusCls: 'ok',
    body: `<table class="ed-tbl ed-gtbl${cols.length > 7 ? ' ed-wide' : ''}"><thead><tr><th class="c" style="width:36px">م</th>${cols.map(c => `<th class="${c.num ? 'n' : ''}">${esc(c.t)}</th>`).join('')}</tr></thead><tbody>${bodyRows}</tbody>${foot}</table>`
  });
}
// ───────── تصدير Excel حقيقي (.xlsx) بدون مكتبات: ZIP غير مضغوط + SpreadsheetML ─────────
const _crcT = (() => { const t = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const _crc = b => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = _crcT[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
function _zip(files) {
  const enc = new TextEncoder(), parts = [], cd = []; let off = 0;
  const u16 = v => [v & 255, v >>> 8 & 255], u32 = v => [v & 255, v >>> 8 & 255, v >>> 16 & 255, v >>> 24 & 255];
  files.forEach(([name, text]) => {
    const n = enc.encode(name), d = enc.encode(text), crc = _crc(d);
    const lh = Uint8Array.from([0x50, 0x4B, 3, 4, 20, 0, 0, 8, 0, 0, 0, 0, 0x21, 0, ...u32(crc), ...u32(d.length), ...u32(d.length), ...u16(n.length), 0, 0]);
    parts.push(lh, n, d);
    cd.push(Uint8Array.from([0x50, 0x4B, 1, 2, 20, 0, 20, 0, 0, 8, 0, 0, 0, 0, 0x21, 0, ...u32(crc), ...u32(d.length), ...u32(d.length), ...u16(n.length), 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, ...u32(off)]), n);
    off += lh.length + n.length + d.length;
  });
  const cdLen = cd.reduce((a, x) => a + x.length, 0);
  parts.push(...cd, Uint8Array.from([0x50, 0x4B, 5, 6, 0, 0, 0, 0, ...u16(files.length), ...u16(files.length), ...u32(cdLen), ...u32(off), 0, 0]));
  return new Blob(parts, { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}
function xlsxDownload(fileBase, sheetName, header, rows, title) {
  const X = v => String(v ?? '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const col = i => { let s = '', n = i + 1; while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; };
  const cell = (v, i, r, st) => (typeof v === 'number' && isFinite(v))
    ? `<c r="${col(i)}${r}" s="${st || 3}"><v>${v}</v></c>`
    : `<c r="${col(i)}${r}" s="${st || 0}" t="inlineStr"><is><t xml:space="preserve">${X(v)}</t></is></c>`;
  let r = 1, body = '';
  if (title) { body += `<row r="${r}">${cell(title, 0, r, 4)}</row>`; r += 2; }
  const hr = r;
  body += `<row r="${r}">${header.map((h, i) => cell(h, i, r, 1)).join('')}</row>`; r++;
  rows.forEach(row => { body += `<row r="${r}">${row.map((v, i) => cell(v, i, r, 0)).join('')}</row>`; r++; });
  const widths = header.map((h, i) => Math.min(60, Math.max(10, String(h).length + 4, ...rows.slice(0, 200).map(x => String(x[i] ?? '').length + 2))));
  const sheet = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView rightToLeft="1" workbookViewId="0"><pane ySplit="${hr}" topLeftCell="A${hr + 1}" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols><sheetData>${body}</sheetData><autoFilter ref="A${hr}:${col(header.length - 1)}${r - 1}"/></worksheet>`;
  const styles = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="0.00"/></numFmts><fonts count="3"><font><sz val="11"/><name val="Arial"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Arial"/></font><font><b/><sz val="14"/><name val="Arial"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF1F3A5F"/></patternFill></fill></fills><borders count="2"><border/><border><left style="thin"><color rgb="FFBBBBBB"/></left><right style="thin"><color rgb="FFBBBBBB"/></right><top style="thin"><color rgb="FFBBBBBB"/></top><bottom style="thin"><color rgb="FFBBBBBB"/></bottom></border></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="5"><xf fontId="0" borderId="1" applyBorder="1"><alignment horizontal="right" vertical="center"/></xf><xf fontId="1" fillId="2" borderId="1" applyFont="1" applyFill="1" applyBorder="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf><xf fontId="0" borderId="1" applyBorder="1"/><xf numFmtId="164" fontId="0" borderId="1" applyNumberFormat="1" applyBorder="1"><alignment horizontal="right"/></xf><xf fontId="2" applyFont="1"/></cellXfs></styleSheet>`;
  const blob = _zip([
    ['[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>'],
    ['_rels/.rels', '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'],
    ['xl/workbook.xml', `<?xml version="1.0" encoding="UTF-8"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="${X(String(sheetName || 'تقرير').replace(/[\\/?*\[\]:]/g, ' ').slice(0, 31))}" sheetId="1" r:id="rId1"/></sheets></workbook>`],
    ['xl/_rels/workbook.xml.rels', '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>'],
    ['xl/styles.xml', styles], ['xl/worksheets/sheet1.xml', sheet]]);
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
  a.download = fileBase + '-' + todayEg() + '.xlsx'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
// ───────── كشف الدعم المجمع للعاملين (مصفوفة: عضو × بنود الدعم) ─────────
// ───────── كشف أعضاء الجمعية العمومية (نقابة عامة — نشط فقط) — بلا نصاب ولا حضور ─────────
// تغيير فلتر/تبويب خارج الجدول: كل الجداول تبدأ من الصفحة الأولى
const gridPage0 = () => Object.values(S.grid || {}).forEach(g => { g.page = 0; });
function gridRedraw(id) { const b = document.querySelector(`[data-gb="${id}"]`); if (b) { b.innerHTML = gridRows(id); bindPage(true); } }
function bindGridPager(id) { bindPager(document, id, p => { S.grid[id].page = p; gridRedraw(id); }); }
function bindGrids() {
  // البحث ديناميكي أثناء الكتابة (بعد توقف قصير) + زر «بحث» + Enter
  const go = id => { const i = document.querySelector(`[data-gq="${id}"]`); if (!i || !S.grid[id]) return; clearTimeout(i._t); S.grid[id].q = i.value; S.grid[id].page = 0; gridRedraw(id); };
  document.querySelectorAll('[data-gq]').forEach(i => { i.oninput = () => { clearTimeout(i._t); i._t = setTimeout(() => go(i.dataset.gq), 180); };
    i.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); go(i.dataset.gq); } }; });
  document.querySelectorAll('[data-gqb]').forEach(b => b.onclick = () => go(b.dataset.gqb));
  document.querySelectorAll('[data-pgr]').forEach(p => bindGridPager(p.dataset.pgr));
  document.querySelectorAll('[data-gs]').forEach(th => th.onclick = () => { const [id, i] = th.dataset.gs.split(':'), st = S.grid[id];
    if (st.sort === +i) st.dir = -st.dir; else { st.sort = +i; st.dir = 1; } st.page = 0; render(); });
  document.querySelectorAll('[data-gx]').forEach(b => b.onclick = () => { const id = b.dataset.gx, g = G[id];
    xlsxDownload(g.o.file || id, String(g.o.title || id).replace(/^[^\p{L}\p{N}]+/u, ''), ['م', ...g.cols.map(c => c.t)],
      gridView(id).map((r, i) => [i + 1, ...g.cols.map(c => { const v = cellRaw(c, r); return c.num ? (+v || 0) : v; })]), String(g.o.title || '').replace(/^[^\p{L}\p{N}]+/u, '')); });
  document.querySelectorAll('[data-gp]').forEach(b => b.onclick = () => printDoc(gridReportHTML(b.dataset.gp), { landscape: gridPrintCols(b.dataset.gp) > 7 }));
}

// ───────── توزيع مزايا نشاط سابق (migration 136) ─────────
