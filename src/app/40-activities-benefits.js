// ───────── الأنشطة والرحلات ─────────
const BK_PILL = { 'شاركت ✓': 'ok', 'مؤكد': 'ok', 'بانتظار السداد': 'warn', 'قائمة انتظار': 'warn', 'ملغى': 'bad', 'منتهٍ': '' };
const bkPill = s => `<span class="pill ${BK_PILL[s] ?? ''}">${esc(s)}</span>`;
function tripsView() {
  const all = S.acts || [], mgr = can('activities.manage'), f = (S.actF = S.actF || { st: '', yr: '', q: '' });
  const yrs = [...new Set(all.map(a => String(a.start_date || '').slice(0, 4)).filter(Boolean))].sort().reverse();
  const sts = [...new Set(all.map(a => a.status).filter(Boolean))];
  const q = f.q.trim().toLowerCase();
  const items = all.filter(a => (!f.st || a.status === f.st) && (!f.yr || String(a.start_date || '').startsWith(f.yr))
    && (!q || [a.title, a.location, a.kind].some(v => String(v || '').toLowerCase().includes(q))));
  const grp = { open: items.filter(a => a.status === 'الحجز مفتوح'), past: items.filter(actIsPast) };
  grp.next = items.filter(a => !grp.open.includes(a) && !grp.past.includes(a) && a.status !== 'ملغى');
  return `<div class="card act-head">
      <div class="row" style="align-items:center;gap:8px;flex-wrap:wrap">
        <h2 style="margin:0;flex:1;min-width:180px">🚌 الأنشطة والرحلات</h2>
        <a class="btn sm sec" href="#/mytrips" style="text-decoration:none">🎫 حجوزاتي</a>
        ${mgr ? '<button class="btn sm" data-act="actNew">+ نشاط جديد</button>' : ''}
      </div>
      ${all.length > 1 ? `<div class="fchips" style="margin-top:10px">
        <button class="fchip ${!f.st ? 'on' : ''}" data-actst="">الكل (${numAr(all.length)})</button>
        ${sts.map(st => `<button class="fchip ${f.st === st ? 'on' : ''}" data-actst="${esc(st)}">${esc(st)} (${numAr(all.filter(a => a.status === st).length)})</button>`).join('')}
      </div>
      <div class="row" style="gap:8px;margin-top:8px">
        <input class="input" id="actq" style="flex:2;min-width:160px" value="${esc(f.q)}" placeholder="🔎 بحث بالاسم أو المكان أو النوع">
        ${yrs.length > 1 ? `<select class="input" id="actyr" style="flex:1;min-width:110px"><option value="">كل السنوات</option>${yrs.map(y => `<option ${y === f.yr ? 'selected' : ''}>${y}</option>`).join('')}</select>` : ''}
      </div>` : ''}
    </div>
    ${f.st ? `<div class="act-grid">${items.map(actCard).join('') || '<div class="card empty">لا توجد أنشطة مطابقة</div>'}</div>`
      : [['🟢 مفتوحة للحجز', grp.open, 'لا توجد أنشطة مفتوحة للحجز حالياً'], ['🗓️ أنشطة قادمة', grp.next, 'لا توجد أنشطة قادمة معلنة'], ['✅ أنشطة سابقة', grp.past, 'لا توجد أنشطة سابقة']]
        .filter(([, l], i) => l.length || i === 0).map(([t, l, e]) => `<div class="act-sec"><h3>${t} <small>${numAr(l.length)}</small></h3>
          <div class="act-grid">${l.map(actCard).join('') || `<div class="card empty">${e}</div>`}</div></div>`).join('')}`;
}
// للأعضاء: لا تظهر أرقام القرارات ولا ما يخص المجلس (تظهر للإدارة فقط)
const govVis = () => isStaff();
// مبلغ بلا كسور صفرية للعضو: ١٬٩٠٠ بدل ١٬٩٠٠٫٠٠
const moneyM = v => { const n = +v || 0; return `<span class="dt">${n.toLocaleString('ar-EG', { maximumFractionDigits: Number.isInteger(n) ? 0 : 2 })}</span>`; };
const ACT_MON = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
const actIsPast = a => ['انتهى', 'مغلق'].includes(a.status) || (a.status !== 'الحجز مفتوح' && String(a.start_date || '') < new Date().toISOString().slice(0, 10));
function actCard(a) {
  const stCls = st => st === 'الحجز مفتوح' ? 'ok' : st === 'ملغى' ? 'bad' : st === 'مسودة' ? 'warn' : '';
  const past = actIsPast(a), used = Math.max((+a.capacity || 0) - (+a.seatsLeft || 0), 0), d = String(a.start_date || '');
  const pct = +a.capacity ? Math.min(100, Math.round(used / a.capacity * 100)) : 0;
  const pill = a.myStatus ? bkPill(past && a.myStatus !== 'ملغى' ? 'شاركت ✓' : a.myStatus) : `<span class="pill ${stCls(a.status)}">${esc(past ? (a.status === 'مغلق' ? 'تم التنفيذ' : a.status) : a.status)}</span>`;
  return `<div class="card act-card ac2${past ? ' past' : ''}" data-trip="${a.id}">
      <div class="ac2-top"><div class="ac2-day"><b>${+d.slice(8, 10) || ''}</b><span dir="ltr">${d.slice(0, 4)}/${d.slice(5, 7)}</span></div>
        <div class="ac2-ttl"><h3>${esc(a.title)}</h3><small>${['📅 ' + dt(a.start_date), a.location ? '📍 ' + esc(a.location) : '', esc(a.kind || '')].filter(Boolean).join(' · ')}</small></div>${pill}</div>
      <div class="ac2-ft">${past ? `<span class="ac2-chip">👥 ${numAr(used)} مشارك</span>${a.decision && govVis() ? `<span class="ac2-chip">📜 قرار ${esc(a.decision.decision_no)}</span>` : ''}`
        : `${a.memberPrice != null ? `<span class="ac2-chip ok">💳 للعضو من ${moneyM(a.memberPrice)} ج</span>` : ''}${a.decision && govVis() ? `<span class="ac2-chip">📜 قرار ${esc(a.decision.decision_no)}</span>` : ''}
          <div class="ac2-seat"><div><span>المقاعد المتاحة</span><b>${numAr(a.seatsLeft)} / ${numAr(a.capacity)}</b></div><i><em style="width:${pct}%"></em></i></div>`}<span class="ac2-go">التفاصيل ‹</span></div></div>`;
}
function tripView() {
  const a = S.trip; if (!a) return '';
  if (['انتهى', 'مغلق'].includes(a.status)) return doneTripView(a);
  const mb = a.myBooking, fam = (S.me.profile && S.me.profile.family) || [];
  const prices = (a.prices || []).map(p => kvh(`${esc(p.label)} <small class="muted">(${esc(p.applies_to)}${p.max_age != null ? ' حتى ' + p.max_age + ' سنة' : ''}${p.takes_seat ? '' : ' · بدون كرسي'})</small>`,
    p.applies_to !== 'المرافق' && a.eligible !== false && +p.member_price < +p.full_price ? `${moneyM(p.member_price)} <s class="muted">${moneyM(p.full_price)}</s>` : moneyM(p.full_price))).join('');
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
const bkPPrice = p => +p.price ? (+p.full_price > +p.price ? `<s class="muted" style="font-size:.85em">${moneyM(p.full_price)}</s> ` : '') + moneyM(p.price) : '<em>معفى</em>';
function doneTripView(a) {
  const mb = a.myBooking, closed = a.status === 'مغلق', used = Math.max((+a.capacity || 0) - (+a.seatsLeft || 0), 0);
  const isMem = p => /^العضو/.test(p.relation || ''), isComp = p => p.relation === 'مرافق';
  const sups = a.supervisors || [];
  const fact = (i, l, v) => `<div class="dt-fact"><i>${i}</i><div><small>${l}</small><b>${v}</b></div></div>`;
  const myCard = mb ? (() => {
    const ppl = mb.people || [], cnt = f => ppl.filter(f).length;
    return `<div class="card dt-my"><div class="dt-my-h"><div><small>حجزي</small><b class="dt">${esc(mb.booking_no)}</b></div>${bkPill(mb.status)}</div>
      <div class="dt-pax">${ppl.map(p => `<div class="dt-p ${isMem(p) ? 'm' : isComp(p) ? 'c' : 'f'}"><span class="dt-av">${isMem(p) ? '👤' : isComp(p) ? '🧳' : '👪'}</span>
        <div class="dt-pn"><b>${bkPName(p.full_name)}</b><small>${esc(p.relation || '')}${p.seat_no ? ' · كرسي ' + p.seat_no : ''}${p.notes ? ' · 🎫 ' + esc(p.notes) : ''}</small></div><span class="dt-pp">${bkPPrice(p)}</span></div>`).join('')}</div>
      <div class="dt-legend"><span class="m">عضو ${cnt(isMem)}</span><span class="f">أسرة ${cnt(p => !isMem(p) && !isComp(p))}</span><span class="c">مرافق ${cnt(isComp)}</span></div>
      <div class="dt-sum">${+mb.subsidy ? `<div><small>قبل الدعم</small><b>${moneyM(+mb.total + +mb.subsidy)}</b></div><div class="g"><small>دعم النقابة</small><b>${moneyM(mb.subsidy)}</b></div>` : ''}<div><small>المطلوب</small><b>${moneyM(mb.total)}</b></div>
        <div class="ok"><small>المدفوع</small><b>${moneyM(bkPaidAll(mb))}</b></div>${bkRest(mb) > 0.01 ? `<div class="bad"><small>المتبقي</small><b>${moneyM(bkRest(mb))}</b></div>` : ''}</div>
      ${+mb.direct_paid > 0 ? `<div class="muted" style="font-size:12px;margin-top:6px">منه ${moneyM(mb.direct_paid)} سُدّد مباشرة خارج صندوق النقابة.</div>` : ''}
      ${ppl.length > 1 ? `<button class="btn sec block" style="margin-top:12px" data-act="famLink" data-id="${mb.id}">👨‍👩‍👧 ربط أفراد أسرتي بالحجز${ppl.some(famPh) ? ` <small>(${numAr(ppl.filter(famPh).length)} غير مربوط)</small>` : ''}</button>` : ''}
      <button class="btn sec block" style="margin-top:8px" data-act="bkPrint">🖨️ طباعة إيصال الحجز</button></div>`;
  })() : `<div class="card dt-none"><i>📭</i><b>لم تشارك في هذا النشاط</b><small>${closed ? 'تم تنفيذ النشاط وإغلاق الحجز' : 'انتهى النشاط'} — تابع «الأنشطة المفتوحة للحجز» لتشارك في القادم.</small><a class="btn sm" href="#/trips" style="text-decoration:none;margin-top:10px">🚌 الأنشطة المتاحة</a></div>`;
  return `<a href="#/trips" class="btn sm sec" style="display:inline-block;margin-bottom:10px;text-decoration:none">→ الأنشطة</a>
  <div class="dt-hero"><div class="dt-badge">${closed ? '✅ تم التنفيذ · النشاط مغلق' : '✅ انتهى النشاط'}</div>
    <h1>${esc(a.title)}</h1>${a.description ? `<p>${esc(a.description)}</p>` : ''}
    <div class="dt-facts">${fact('📅', 'التاريخ', dt(a.start_date) + (a.end_date && a.end_date !== a.start_date ? ' — ' + dt(a.end_date) : ''))}
      ${a.location ? fact('📍', 'الوجهة', esc(a.location)) : ''}${fact('👥', 'المشاركون', used + ' فرد')}
      ${a.decision && govVis() ? fact('📜', 'قرار المجلس', esc(a.decision.decision_no)) : ''}</div></div>
  ${myCard}
  ${sups.length ? `<div class="card"><h2>🧑‍✈️ مشرفو الرحلة</h2><div class="dt-sups">${sups.map(x => `<span class="dt-sup">${esc(x.full_name)}</span>`).join('')}</div></div>` : ''}
  ${a.decision && a.decision.text && govVis() ? `<div class="card dt-dec"><small>📜 سند النشاط — قرار ${esc(a.decision.decision_no)}</small><div>${esc(a.decision.text)}</div></div>` : ''}
  ${can('activities.manage') ? `<a class="btn" style="display:block;text-align:center;text-decoration:none" href="#/actadmin/${a.id}">⚙️ إدارة النشاط</a>` : ''}`;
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
function myTripsView() {
  const all = (S.myBk || []).filter(b => b.status !== 'ملغى' && b.activity);
  const past = all.filter(b => actIsPast(b.activity)), cur = all.filter(b => !past.includes(b));
  const sum = f => all.reduce((x, b) => x + f(b), 0), n0 = v => Number(v || 0).toLocaleString('ar-EG', { maximumFractionDigits: 0 });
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
      <div class="tkh-big"><small>إجمالي ما قدّمته لك النقابة من دعم</small><b>${n0(tot.sub)} <i>ج.م</i></b></div>
      <div class="tkh-ks"><div><b>${numAr(tot.n)}</b><small>حجز</small></div><div><b>${numAr(tot.ppl)}</b><small>فرد شارك</small></div>
        <div class="${tot.rest > 0.01 ? 'bad' : 'ok'}"><b>${tot.rest > 0.01 ? n0(tot.rest) : '✓'}</b><small>${tot.rest > 0.01 ? 'متبقٍ عليك' : 'لا مستحقات عليك'}</small></div></div></div>
    <div class="act-sec"><h3>🟢 حجوزات قادمة <small>${numAr(cur.length)}</small></h3>${cur.map(card).join('') || '<div class="tk-empty"><i>🧭</i><b>لا توجد حجوزات قادمة</b><a class="btn sm" href="#/trips">تصفّح الأنشطة المفتوحة</a></div>'}</div>
    ${dvbMyTripsHTML()}
    <div class="act-sec"><h3>✅ أنشطة شاركت فيها <small>${numAr(past.length)}</small></h3>${past.map(card).join('') || '<div class="tk-empty"><i>🌱</i><b>لم تشارك في أنشطة سابقة بعد</b></div>'}</div>`;
}
function actAdminView() {
  const a = S.trip, s = S.actSum || {}, items = S.actBk || [], invs = a?.invitees || []; if (!a) return '';
  const closed = a.status === 'مغلق', isSys = can('users.manage'), lock = closed && !(isSys && S.actUnlock === a.id);
  const next = { 'مسودة': ['الحجز مفتوح'], 'الحجز مفتوح': ['الحجز مقفول'], 'الحجز مقفول': ['الحجز مفتوح'], 'انتهى': ['مغلق'] }[a.status] || [];
  const stLbl = { 'الحجز مفتوح': 'فتح الحجز', 'الحجز مقفول': 'قفل الحجز', 'مغلق': '🔒 إغلاق النشاط نهائياً' };
  const hasDir = +(s.direct_collected || 0) > 0, hasCol = +(s.collected || 0) > 0;
  const paidSum = items.filter(b => b.status !== 'ملغى').reduce((t, b) => t + (+b.paid || 0), 0);
  const colVal = hasCol ? s.collected : hasDir ? s.direct_collected : closed ? paidSum : 0;
  const colLbl = hasCol ? 'محصّل بالصندوق' : hasDir ? 'محصّل خارج الصندوق' : closed ? 'مدفوع (مسجّل بالحجوزات)' : 'محصّل';
  const sumBy = (b, f) => (b.people || []).filter(f).length;
  const isMem = p => /^العضو/.test(p.relation || ''), isComp = p => p.relation === 'مرافق';
  const kpi = (v, l, tone = '') => `<div class="act-kpi ${tone}"><b>${v}</b><small>${l}</small></div>`;
  const pax = (b, p) => `<span class="act-pax${isMem(p) ? ' m' : isComp(p) ? ' c' : ' f'}${famPh(p) ? ' ph' : ''}">${esc(p.full_name)}<small>${esc(p.relation || '')}${p.seat_no ? ' · كرسي ' + p.seat_no : ''} · ${money(p.price)}${p.notes ? ' · 🎫 ' + esc(p.notes) : ''}</small>${!lock && !isMem(p) && b.status !== 'ملغى' ? `<button type="button" class="act-x" data-act="bkCompDel" data-id="${b.id}" data-seq="${p.seq}" title="حذف">×</button>` : ''}</span>`;
  const tot = items.reduce((t, b) => (t.n += (b.people || []).length, t.req += +b.total || 0, t.paid += +b.paid || 0, t.sub += +b.subsidy || 0, t), { n: 0, req: 0, paid: 0, sub: 0 });
  const rows = items.map((b, i) => `<tr class="act-row" data-act="bkToggle" data-id="${b.id}">
      <td class="c">${i + 1}</td><td><b>${esc(b.person.full_name)}</b><div class="muted" style="font-size:11.5px">${esc(b.person.job_id || '')} · <span class="dt">${esc(b.booking_no)}</span></div></td>
      <td class="c">${sumBy(b, isMem)}</td><td class="c">${sumBy(b, p => !isMem(p) && !isComp(p))}</td><td class="c">${sumBy(b, isComp)}</td>
      <td class="n">${money(b.total)}</td><td class="n">${money(b.paid)}</td><td class="n">${+b.subsidy ? money(b.subsidy) : '—'}</td>
      <td class="c">${bkPill(b.status)}${b.eligible ? '' : ' <span class="pill warn">سعر كامل</span>'}</td><td class="c act-caret">▾</td></tr>
    <tr class="act-det" id="bkd-${b.id}" hidden><td colspan="10"><div class="act-paxs">${(b.people || []).map(p => pax(b, p)).join('')}</div>
      ${+b.direct_paid > 0 || +b.refunded ? `<div class="muted" style="margin-top:6px">${+b.direct_paid > 0 ? 'محصّل خارج الصندوق ' + money(b.direct_paid) : ''}${+b.refunded ? ' · مردود ' + money(b.refunded) : ''}</div>` : ''}
      ${(b.people || []).length > 1 && b.status !== 'ملغى' ? `<div class="row" style="margin-top:8px;gap:6px"><button class="btn sm sec" data-act="famLink" data-id="${b.id}">👨‍👩‍👧 ربط الأسرة${(b.people || []).some(famPh) ? ` (${numAr((b.people || []).filter(famPh).length)} غير مربوط)` : ' ✓'}</button></div>` : ''}
      ${lock ? '' : `<div class="row" style="margin-top:8px;gap:6px;flex-wrap:wrap">${b.status !== 'ملغى' ? `${isHistAct(a) ? `<button class="btn sm sec" data-act="bkDirectPay" data-id="${b.id}" data-val="${+b.direct_paid || 0}">💵 تحصيل خارج الصندوق</button>` : ''}<button class="btn sm sec" data-act="bkCompAdd" data-id="${b.id}">+ مرافق</button>` : ''}
        ${!isArchiveAct(a) && ['بانتظار السداد', 'مؤكد'].includes(b.status) && +b.paid < +b.total && can('treasury.receipt') ? `<button class="btn sm" data-act="bkPay" data-id="${b.id}" data-rest="${(+b.total - +b.paid).toFixed(2)}">تحصيل</button>` : ''}
        ${['بانتظار السداد', 'مؤكد', 'قائمة انتظار'].includes(b.status) ? `<button class="btn sm bad" data-act="bkCancel" data-id="${b.id}">إلغاء الحجز</button>` : ''}</div>`}</td></tr>`).join('');
  return `<a href="#/trip/${a.id}" class="btn sm sec" style="display:inline-block;margin-bottom:10px;text-decoration:none">→ صفحة النشاط</a>
  <div class="card act-head">
    <div class="act-title"><div><h2 style="margin:0">${esc(a.title)}</h2><div class="muted act-meta"><span>${esc(a.code)}</span><span>${esc(a.kind || '')}</span><span>📅 ${dt(a.start_date)}${a.end_date && a.end_date !== a.start_date ? ' — ' + dt(a.end_date) : ''}</span>${a.location ? `<span>📍 ${esc(a.location)}</span>` : ''}</div></div>
      <span class="pill ${closed ? 'bad' : a.status === 'انتهى' ? '' : 'ok'} act-st">${closed ? '🔒 ' : ''}${esc(a.status)}</span></div>
    ${closed ? `<div class="alert ${lock ? '' : 'warn'} act-lock">${lock ? '🔒 <b>النشاط مغلق:</b> اكتمل التنفيذ وأُغلق الحجز، وكل أدوات التعديل معطلة. الكشوف متاحة للطباعة.' : '🔓 <b>وضع تعديل مدير المنظومة:</b> الأدوات مفعّلة مؤقتاً لتحسين البيانات — أعد القفل بعد الانتهاء.'}
      ${isSys ? `<button class="btn sm ${lock ? 'sec' : 'gold'}" type="button" data-act="actUnlock">${lock ? '🔓 تفعيل أدوات التعديل' : '🔒 إعادة القفل'}</button>` : ''}</div>` : ''}
    ${a.no_fund && !closed ? '<div class="alert warn" style="margin-top:8px">🏷️ بدون دعم من الصندوق</div>' : ''}
    ${(() => { const ph = items.filter(b => b.status !== 'ملغى').reduce((t, b) => t + (b.people || []).filter(famPh).length, 0);
      return ph ? `<div class="alert act-famph" style="margin-top:8px">👨‍👩‍👧 <b>${numAr(ph)}</b> مقعد أسرة بدون اسم — يُربط بأفراد الأسرة المسجّلين في ملفات الأعضاء.<button class="btn sm" type="button" data-act="famAutoAll">ربط تلقائي للكل</button></div>` : ''; })()}
    ${isArchiveAct(a) ? '<div class="alert ok" style="margin-top:8px">📁 <b>نشاط أرشيفي / مرجعي فقط:</b> التحصيل المالي بالخزينة مقفل لمنع أي أثر على الحسابات.</div>' : ''}
    <div class="act-kpis">
      ${kpi(`${s.used || 0}<small>/${s.seats || a.capacity}</small>`, 'المقاعد' + (invs.length ? ` (${invs.length} مدعو)` : ''))}
      ${kpi(items.filter(b => b.status !== 'ملغى').length, 'الحجوزات')}
      ${closed || a.status === 'انتهى' ? kpi(money(tot.req), 'إجمالي المطلوب') : kpi(`${s.pending || 0} + ${s.waitlist || 0}`, 'سداد / انتظار', 'warn')}
      ${kpi(money(colVal), colLbl, 'ok')}${kpi(money(s.subsidy), 'دعم النقابة', 'brand')}${kpi(money(s.expenses), 'مصروفات')}</div>
    ${lock ? '' : `<div class="act-tools">${next.map(x => `<button class="btn sm ${x === 'مغلق' ? 'gold' : ''}" data-act="actStatus" data-s="${x}">${stLbl[x]}</button>`).join('')}
      <button class="btn sm sec" data-act="actEdit">✏️ تعديل البيانات</button>
      <button class="btn sm sec" data-act="actSup">🧑‍✈️ الإشراف</button>
      <button class="btn sm sec" data-act="actSeats">💺 توزيع الكراسي</button>
      <button class="btn sm sec" data-act="actInvAdd">🎖️ مدعو للحفل</button>
      <button class="btn sm sec" data-act="actBulkBen">📋 كشف الأعضاء ومزاياهم</button>
      ${!isArchiveAct(a) && can('treasury.receipt') && items.some(bkDue) ? '<button class="btn sm gold" data-act="actPayBatch">🧾 تحصيل مجمّع</button>' : ''}
      ${['الحجز مفتوح', 'الحجز مقفول'].includes(a.status) ? '<button class="btn sm gold" data-act="actClose">إقفال بعد الرحلة</button>' : ''}
      ${!['انتهى', 'مغلق', 'ملغى'].includes(a.status) ? '<button class="btn sm sec" data-act="actCancelAll">إلغاء النشاط</button>' : ''}
      <span class="sp" style="flex:1"></span><button class="btn sm bad" data-act="actDelete">🗑️ حذف</button></div>`}
    <div class="act-reps"><span class="muted">🖨️ الكشوف:</span>
      <button class="btn sm sec" type="button" data-act="actRepFull">🎫 الحجز والمشتركين والدفع</button>
      <button class="btn sm sec" type="button" data-act="actRepBus">🚌 المقاعد وتفقد المشرف</button>
      <a class="btn sm sec" href="#/checkin/${a.id}">📷 تسجيل الحضور بالـ QR</a>
      <a class="btn sm sec" href="#/fair/act/${a.id}">⚖️ العدالة في التوزيع</a>
      ${closed ? '' : '<button class="btn sm sec" type="button" data-act="actRepUnpaid">⚠️ متابعة المتأخرات</button>'}</div></div>
  ${(a.supervisors || []).length ? `<div class="card"><h2>🧑‍✈️ المشرفون (${a.supervisors.length})<span class="sp"></span>${lock ? '' : '<button class="btn sm sec" type="button" data-act="actSup">تعديل</button>'}</h2>
    <div class="act-sups">${a.supervisors.map(x => `<div class="act-sup"><b>${esc(x.full_name)}</b><small>${esc(x.task)} · إعفاء ${x.self_exempt_pct}%${x.decision_ref ? ' · ' + esc(x.decision_ref) : ''}</small>${lock ? '' : `<button class="act-x" type="button" data-act="actSupDel" data-pid="${x.person_id}" title="إزالة">×</button>`}</div>`).join('')}</div></div>` : ''}
  ${invs.length ? `<div class="card"><h2>🎖️ المدعوون (${invs.length}) <small class="muted">بدون تحمل أو ميزة</small><span class="sp"></span>${lock ? '' : '<button class="btn sm sec" type="button" data-act="actInvAdd">+ مدعو</button>'}</h2>${invs.map(iv => `<div class="kv" style="display:flex;align-items:center;gap:8px"><div style="flex:1"><b>${esc(iv.full_name)}</b> <span class="pill">${esc(iv.job_title)}</span>${iv.organization ? ` <small class="muted">· ${esc(iv.organization)}</small>` : ''}</div>${lock ? '' : `<button class="btn sm bad" style="padding:2px 8px" type="button" data-act="actInvDel" data-id="${iv.id}">×</button>`}</div>`).join('')}</div>` : ''}
  <div class="card"><h2>🎫 الحجوزات والمشاركون <small class="muted">(${items.length} حجز · ${tot.n} فرد)</small></h2>
    ${items.length ? `<div class="tbl-wrap"><table class="ed-tbl actbk-tbl"><thead><tr><th class="c">#</th><th>العضو / الحجز</th><th class="c">عضو</th><th class="c">أسرة</th><th class="c">مرافق</th><th class="n">المطلوب</th><th class="n">المدفوع</th><th class="n">الدعم</th><th class="c">الحالة</th><th></th></tr></thead>
      <tbody>${rows}</tbody><tfoot><tr><th colspan="2">الإجمالي</th><th class="c" colspan="3">${tot.n} فرد</th><th class="n">${money(tot.req)}</th><th class="n">${money(tot.paid)}</th><th class="n">${money(tot.sub)}</th><th colspan="2"></th></tr></tfoot></table></div>
      <div class="muted" style="font-size:12px;margin-top:4px">اضغط على أي حجز لعرض أفراده${lock ? '' : ' وأدواته'}.</div>` : '<div class="empty">لا حجوزات بعد</div>'}</div>`;
}
// التحصيل خارج الصندوق للأنشطة التاريخية فقط (قبل 13-12-2026) — الجديدة بإيصال قبض مرقّم (ترحيل 216)
const isHistAct = a => !!(a && a.start_date && String(a.start_date).slice(0, 10) < '2026-12-13');
const bkDue = b => ['بانتظار السداد', 'مؤكد'].includes(b.status) && +b.paid < +b.total;
// إيصال قبض مجمّع بأسماء الأعضاء
function batchReceiptHTML(a, r, rows) {
  const body = `<table class="ed-tbl"><thead><tr><th style="width:30px">م</th><th style="width:70px">الوظيفي</th><th>العضو</th><th style="width:110px">رقم الحجز</th><th style="width:90px">المبلغ</th></tr></thead>
    <tbody>${rows.map((x, i) => `<tr><td class="c">${numAr(i + 1)}</td><td class="c"><b dir="ltr">${esc(x.job || '')}</b></td><td class="nm"><b>${esc(x.name)}</b></td>
      <td class="c dt">${esc(x.no)}</td><td class="n">${money(x.amount)}</td></tr>`).join('')}
    <tr><td colspan="4" class="c"><b>الإجمالي</b></td><td class="n"><b>${money(r.total)}</b></td></tr></tbody></table>
    <div style="margin-top:8px"><b>المبلغ بالحروف:</b> ${esc(tafqeet(+r.total))}</div>`;
  return erpDoc({ kind: 'إيصال قبض مجمّع', code: 'RCPT', refLbl: 'رقم الإيصال', refNo: r.receipt_no, date: todayEg(),
    ctrl: [['النشاط', a.code || ''], ['عدد الحجوزات', numAr(rows.length)]],
    title: 'إيصال قبض مجمّع — اشتراكات ' + esc(a.title || ''), sub: esc(a.location || ''), body,
    status: 'محصّل ' + money(r.total) + ' ج.م', statusCls: 'ok',
    sigCols: s => [['المستلم (أمين الصندوق)', s.treasurer || ''], ['رئيس اللجنة النقابية', s.chair]] });
}
const isArchiveAct = a => !!(a && String(a.description || '').includes('[أرشيفي]'));
const stripArchTag = s => String(s || '').replace(/\s*\[أرشيفي\]\s*/g, '').trim();
const ACT_KIND_CFG = {
  'رحلة يوم واحد': {
    icon: '🚌', sec1: 'بيانات الرحلة والموعد', startLbl: 'تاريخ الرحلة', hasEnd: false, locLbl: 'وجهة الرحلة',
    capLbl: 'عدد مقاعد الأتوبيس', showComp: true, showSeat: true, seatLbl: 'مقعد', showCancel: true,
    prTitle: 'جدول أسعار الرحلة (ج.م)', descLbl: 'الوصف', progLbl: 'خط السير والبرنامج',
    prices: [
      { label: 'العضو', applies_to: 'العضو', takes_seat: true },
      { label: 'فرد من الأسرة', applies_to: 'الأسرة', takes_seat: true },
      { label: 'طفل حتى 6 سنوات', applies_to: 'الأسرة', max_age: 6, takes_seat: false },
      { label: 'مرافق', applies_to: 'المرافق', takes_seat: true },
    ]
  },
  'رحلة بإقامة': {
    icon: '🏨', sec1: 'بيانات رحلة الإقامة', startLbl: 'تاريخ التحرك', hasEnd: true, endLbl: 'تاريخ العودة', locLbl: 'المدينة / الفندق',
    capLbl: 'عدد الأفراد', showComp: true, showSeat: true, seatLbl: 'مقعد/سرير', showCancel: true,
    prTitle: 'جدول أسعار الإقامة والانتقال (ج.م)', descLbl: 'تفاصيل الفندق والوجبات', progLbl: 'برنامج الرحلة اليومي',
    prices: [
      { label: 'العضو (غرفة مزدوجة)', applies_to: 'العضو', takes_seat: true },
      { label: 'فرد من الأسرة', applies_to: 'الأسرة', takes_seat: true },
      { label: 'طفل حتى 6 سنوات', applies_to: 'الأسرة', max_age: 6, takes_seat: false },
      { label: 'مرافق', applies_to: 'المرافق', takes_seat: true },
    ]
  },
  'إفطار': {
    icon: '🍽️', sec1: 'بيانات حفل الإفطار', startLbl: 'تاريخ الإفطار', hasEnd: false, locLbl: 'القاعة / النادي / المطعم',
    capLbl: 'عدد الوجبات / الكراسي', showComp: true, showSeat: true, seatLbl: 'وجبة', showCancel: true,
    prTitle: 'جدول أسعار الوجبات (ج.م)', descLbl: 'قائمة الإفطار والضيافة', progLbl: 'فقرات الحفل',
    prices: [
      { label: 'وجبة العضو', applies_to: 'العضو', takes_seat: true },
      { label: 'وجبة فرد أسرة', applies_to: 'الأسرة', takes_seat: true },
      { label: 'وجبة طفل', applies_to: 'الأسرة', max_age: 8, takes_seat: true },
      { label: 'وجبة مرافق', applies_to: 'المرافق', takes_seat: true },
    ]
  },
  'مصيف': {
    icon: '🏖️', sec1: 'بيانات المصيف والفوج', startLbl: 'بداية الفوج', hasEnd: true, endLbl: 'نهاية الفوج', locLbl: 'المصيف / القرية السياحية',
    capLbl: 'عدد الوحدات / الشاليهات', showComp: false, showSeat: false, seatLbl: 'وحدة', showCancel: true,
    prTitle: 'جدول أسعار الوحدات (ج.م)', descLbl: 'مواصفات الشاليهات والقرية', progLbl: 'مواعيد التسليم والاستلام',
    prices: [
      { label: 'وحدة / شاليه للعضو', applies_to: 'العضو', takes_seat: true },
      { label: 'وحدة / شاليه (سعر كامل)', applies_to: 'المرافق', takes_seat: true },
    ]
  },
  'فعالية': {
    icon: '🎤', sec1: 'بيانات الفعالية / المناسبة', startLbl: 'تاريخ الفعالية', hasEnd: false, locLbl: 'مقر الانعقاد / القاعة',
    capLbl: 'سعة الحضور', showComp: true, showSeat: false, seatLbl: 'مقعد', showCancel: false,
    prTitle: 'رسوم الاشتراك (إن وجدت — 0 للمجاني)', descLbl: 'تفاصيل الفعالية', progLbl: 'جدول الفعالية',
    prices: [
      { label: 'العضو', applies_to: 'العضو', full_price: 0, member_price: 0, takes_seat: true },
      { label: 'مرافق / ضيف', applies_to: 'المرافق', full_price: 0, member_price: 0, takes_seat: true },
    ]
  },
  'عمرة/حج': {
    icon: '🕋', sec1: 'بيانات برنامج العمرة / الحج', startLbl: 'تاريخ السفر', hasEnd: true, endLbl: 'تاريخ العودة', locLbl: 'شركة السياحة / الفنادق',
    capLbl: 'عدد المعتمرين / الحجاج', showComp: true, showSeat: true, seatLbl: 'مقعد', showCancel: true,
    prTitle: 'جدول مستويات الغرف والأسعار (ج.م)', descLbl: 'فنادق مكة والمدينة والانتقالات', progLbl: 'برنامج الرحلة والمزارات',
    prices: [
      { label: 'غرفة ثنائية (عضو)', applies_to: 'العضو', takes_seat: true },
      { label: 'غرفة ثلاثية (عضو)', applies_to: 'العضو', takes_seat: true },
      { label: 'غرفة رباعية (عضو)', applies_to: 'العضو', takes_seat: true },
      { label: 'مرافق', applies_to: 'المرافق', takes_seat: true },
    ]
  }
};
const actPriceRowHTML = (p = {}, showSeat = true) => `<tr data-pr>
  <td><input class="input" name="label" value="${esc(p.label || '')}" placeholder="اسم الفئة"></td>
  <td><select class="input" name="applies_to">${options(['العضو', 'الأسرة', 'المرافق'], p.applies_to || 'العضو', false)}</select></td>
  <td><input class="input" name="max_age" inputmode="numeric" value="${esc(p.max_age ?? '')}" placeholder="—"></td>
  <td><input class="input" name="full_price" inputmode="decimal" value="${esc(p.full_price ?? '')}" placeholder="0"></td>
  <td><input class="input" name="member_price" inputmode="decimal" value="${esc(p.member_price ?? '')}" placeholder="0"></td>
  <td class="c" data-seatcol ${showSeat ? '' : 'hidden'}><input type="checkbox" name="takes_seat" ${p.takes_seat === false ? '' : 'checked'} style="width:17px;height:17px;cursor:pointer"></td>
  <td class="c"><button type="button" class="act-del-btn" data-prdel title="حذف الفئة">✕</button></td>
</tr>`;
const actPolRowHTML = (x = {}) => `<tr data-pol>
  <td><input class="input" name="days" inputmode="numeric" value="${esc(x.days_before ?? '')}" placeholder="0"></td>
  <td><input class="input" name="pct" inputmode="numeric" value="${esc(x.refund_pct ?? '')}" placeholder="0"></td>
  <td class="c"><button type="button" class="act-del-btn" data-poldel title="حذف الشريحة">✕</button></td>
</tr>`;
function activityForm(a) {
  a = a || {};
  const kind = a.kind || 'رحلة يوم واحد';
  const cfg = ACT_KIND_CFG[kind] || ACT_KIND_CFG['رحلة يوم واحد'];
  const decs = (S.decOpts || []).map(d => `<option value="${d.id}" ${d.id === a.decision_id ? 'selected' : ''}>${esc(d.decision_no)} — ${esc(d.text.slice(0, 50))}</option>`).join('');
  const pr = (a.prices && a.prices.length) ? a.prices : cfg.prices;
  const pol = (a.cancel_policy && a.cancel_policy.length) ? a.cancel_policy : [
    { days_before: 7, refund_pct: 100 },
    { days_before: 3, refund_pct: 50 },
    { days_before: 0, refund_pct: 0 },
  ];
  return `<h3 id="acfTitle">${a.id ? '✏️ تعديل النشاط / الفعالية' : `${cfg.icon} إنشاء ${esc(kind)}`}</h3><form id="acf">
    <div class="form-sec">
      <div class="form-sec-hd"><span id="acfSec1">📌 ١. ${cfg.sec1}</span></div>
      <div class="grid2">
        <label class="f"><span>نوع النشاط / الفعالية</span><select class="input" name="kind" id="acfKind">${options(Object.keys(ACT_KIND_CFG), kind, false)}</select></label>
        <label class="f"><span>العنوان</span><input class="input" name="title" value="${esc(a.title)}" required></label>
      </div>
      <div class="act-grid3" style="margin-top:6px">
        <label class="f"><span id="acfStartLbl">${cfg.startLbl}</span><input class="input" type="date" name="start_date" value="${esc(a.start_date)}" required></label>
        <label class="f" id="acfEndWrap" ${cfg.hasEnd ? '' : 'hidden'}><span id="acfEndLbl">${cfg.endLbl || 'تاريخ العودة'}</span><input class="input" type="date" name="end_date" value="${esc(a.end_date || '')}"></label>
        <label class="f"><span id="acfLocLbl">${cfg.locLbl}</span><input class="input" name="location" value="${esc(a.location)}"></label>
      </div>
      <div class="act-grid3" style="margin-top:6px">
        <label class="f"><span id="acfCapLbl">${cfg.capLbl}</span><input class="input" name="capacity" inputmode="numeric" value="${esc(a.capacity || 50)}" required></label>
        <label class="f" id="acfCompWrap" ${cfg.showComp ? '' : 'hidden'}><span>حد المرافقين للعضو</span><input class="input" name="max_companions" inputmode="numeric" value="${esc(a.max_companions ?? 4)}"></label>
        <label class="f"><span>مهلة السداد (ساعة)</span><input class="input" name="hold_hours" inputmode="numeric" value="${esc(a.hold_hours || 48)}"></label>
      </div>
      <div class="grid2" style="margin-top:6px">
        <label class="f"><span>قرار المجلس</span><select class="input" name="decision_id"><option value="">— بدون قرار —</option>${decs}</select></label>
        <label class="f"><span>رابط جروب واتساب</span><input class="input" name="whatsapp_link" dir="ltr" value="${esc(a.whatsapp_link)}"></label>
      </div>
    </div>

    <div class="form-sec">
      <div class="form-sec-hd"><span>💰 ٢. التمويل والدعم المالي</span></div>
      <div class="grid2" style="align-items:end">
        <label class="f" style="flex-direction:row;align-items:center;gap:8px;background:#fffbeb;border:1px solid #f2d194;border-radius:10px;padding:9px 12px;margin:0;cursor:pointer">
          <input type="checkbox" name="no_fund" id="acfNoFund" ${a.no_fund ? 'checked' : ''} style="width:18px;height:18px;flex:none">
          <b>🏷️ بدون دعم من الصندوق (تمويل ذاتي)</b>
        </label>
        <label class="f" style="margin:0"><span>مبلغ شيك الدعم (ج.م)</span><input class="input" name="support_amount" id="acfSupAmt" inputmode="decimal" value="${esc(a.support_amount || '')}" placeholder="0" ${a.no_fund ? 'disabled' : ''}></label>
      </div>
      <label class="f" style="flex-direction:row;align-items:center;gap:8px;background:#f5f3ff;border:1px solid #ddd6fe;border-radius:10px;padding:9px 12px;margin:8px 0 0;cursor:pointer">
        <input type="checkbox" name="archive_only" id="acfArchive" ${isArchiveAct(a) ? 'checked' : ''} style="width:18px;height:18px;flex:none">
        <span><b>📁 نشاط أرشيفي / مرجعي فقط</b> <small class="muted">(لأنشطة سابقة منتهية — يُغلق التحصيل بالخزينة ويسمح بالتوثيق خارج الصندوق فقط)</small></span>
      </label>
    </div>

    <div class="form-sec">
      <div class="form-sec-hd"><span id="acfPrTitle">🎫 ٣. ${cfg.prTitle}</span><button type="button" class="btn sm sec" id="acfAddPr">+ إضافة فئة</button></div>
      <div class="act-tbl-wrap">
        <table class="act-tbl">
          <thead><tr>
            <th style="width:26%">اسم الفئة</th>
            <th style="width:17%">التصنيف</th>
            <th style="width:12%">حتى سن</th>
            <th style="width:16%">السعر الكامل</th>
            <th style="width:16%">سعر العضو</th>
            <th class="c" style="width:7%" id="acfSeatTh" data-seatcol ${cfg.showSeat ? '' : 'hidden'}>${cfg.seatLbl}</th>
            <th class="c" style="width:6%">حذف</th>
          </tr></thead>
          <tbody id="acfPrBody">${pr.map(p => actPriceRowHTML(p, cfg.showSeat)).join('')}</tbody>
        </table>
      </div>
    </div>

    <div class="form-sec" id="acfCancelSec" ${cfg.showCancel ? '' : 'hidden'}>
      <div class="form-sec-hd"><span>↩️ ٤. لائحة الاسترداد عند الإلغاء</span><button type="button" class="btn sm sec" id="acfAddPol">+ إضافة شريحة</button></div>
      <div class="act-tbl-wrap">
        <table class="act-tbl" style="min-width:340px">
          <thead><tr>
            <th style="width:45%">قبل الموعد بـ (عدد الأيام)</th>
            <th style="width:45%">نسبة الاسترداد (%)</th>
            <th class="c" style="width:10%">حذف</th>
          </tr></thead>
          <tbody id="acfPolBody">${pol.map(actPolRowHTML).join('')}</tbody>
        </table>
      </div>
    </div>

    <div class="form-sec">
      <div class="form-sec-hd"><span>📝 التفاصيل والبرنامج</span></div>
      <div class="grid2">
        <label class="f"><span id="acfDescLbl">${cfg.descLbl}</span><textarea class="input" name="description" rows="3">${esc(stripArchTag(a.description))}</textarea></label>
        <label class="f"><span id="acfProgLbl">${cfg.progLbl}</span><textarea class="input" name="program" rows="3">${esc((a.program || []).map(x => (x.time ? x.time + ' - ' : '') + (x.text || '')).join('\n'))}</textarea></label>
      </div>
    </div>

    <div id="ferr"></div>
    <div class="acts"><button class="btn gold" type="submit">حفظ</button><button class="btn sec" type="button" data-close>إلغاء</button></div>
  </form>`;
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
function sumAdminView() {
  const s = S.season, m = S.sumSum || {}, items = S.sumApps || [], swaps = S.sumSwaps || []; if (!s) return '';
  const st = s.status, by = m.byStatus || {};
  return back('#/season/' + s.id, 'صفحة الموسم') + `<div class="card"><h2>⚙️ ${esc(s.title)} <small class="muted">${esc(s.code)}</small><span class="sp"></span><span class="pill">${esc(st)}</span></h2>
    <div class="tiles" style="grid-template-columns:repeat(3,1fr)">
      <div class="tile"><b>${m.slots || 0}</b><small>خانة (وحدة×فوج)</small></div><div class="tile"><b>${m.applied || 0}</b><small>طلب</small></div>
      <div class="tile"><b>${(by['مؤكد'] || 0) + (by['منتهٍ'] || 0)}</b><small>مؤكد</small></div>
      <div class="tile"><b>${by['بانتظار السداد'] || 0}+${by['احتياطي'] || 0}</b><small>سداد/احتياطي</small></div>
      <div class="tile"><b>${money(m.collected)}</b><small>محصّل</small></div><div class="tile"><b>${money(m.subsidy)}</b><small>دعم</small></div></div>
    ${+m.depositsHeld ? `<div class="muted" style="margin-top:6px">تأمينات محتجزة: ${money(m.depositsHeld)}</div>` : ''}
    <div class="row" style="margin-top:10px">
      <a class="btn sm sec" href="#/fair/sum/${s.id}">⚖️ العدالة في التوزيع</a>
      ${['مسودة', 'التقديم مفتوح', 'التقديم مقفول'].includes(st) ? '<button class="btn sm sec" data-act="sumEdit">تعديل الموسم والوحدات</button>' : ''}
      ${['مسودة', 'التقديم مقفول'].includes(st) ? '<button class="btn sm" data-act="sumStatus" data-s="التقديم مفتوح">فتح التقديم</button>' : ''}
      ${st === 'التقديم مفتوح' ? '<button class="btn sm" data-act="sumStatus" data-s="التقديم مقفول">قفل التقديم</button>' : ''}
      ${st === 'التقديم مقفول' ? '<button class="btn sm gold" data-act="sumAlloc">التوزيع' + (s.method === 'أسبقية' ? '' : ' بالقرعة') + '</button>' : ''}
      ${st === 'تم التوزيع' ? '<button class="btn sm gold" data-act="sumClose">إقفال الموسم</button>' : ''}
      <button class="btn sm sec" type="button" data-act="sumRepPrint">🖨️ كشف إسكان وتحصيل المصيف</button>
      ${!['منتهٍ', 'ملغى'].includes(st) ? '<button class="btn sm bad" data-act="sumCancelAll">إلغاء الموسم</button>' : ''}</div></div>
  ${swaps.length ? `<div class="card"><h2>🔁 طلبات التبديل</h2>${swaps.map(w => `<div class="kv" style="display:block"><b>${esc(w.kind)}</b> — ${esc(w.from)}${w.to ? ' ⇄ ' + esc(w.to) : ''}${w.to_batch ? ' ← ' + esc(w.to_batch) : ''}${w.to_unit ? ' / ' + esc(w.to_unit) : ''}
      <small class="muted">${esc(w.status)}${w.reason ? ' · ' + esc(w.reason) : ''}</small>
      <div class="row" style="margin-top:4px">${w.kind !== 'تبادل' || w.status === 'وافق الطرف الآخر' ? `<button class="btn sm" data-act="swDecide" data-id="${w.id}" data-v="1">اعتماد</button>` : '<span class="muted">بانتظار موافقة العضو الآخر</span>'}
        <button class="btn sm bad" data-act="swDecide" data-id="${w.id}" data-v="0">رفض</button></div></div>`).join('')}</div>` : ''}
  <div class="card"><h2>📋 الطلبات (${items.length})</h2>${items.map(ap => {
    const ho = (ap.handovers || []).map(h => h.kind);
    return `<div class="kv" style="display:block" data-app="${ap.id}">
      <div class="row"><b style="flex:1">${ap.rank ? '#' + ap.rank + ' ' : ''}${esc(ap.person.full_name)} <small class="muted">${esc(ap.person.job_id || '')} · ${esc(ap.app_no)} · ${ap.family_size} فرد</small></b>${sumPill(ap.status)}</div>
      <div class="muted">${ap.unit ? unitLbl(ap.unit) + ' · ' + esc(ap.batch.name) : ap.reserve_rank ? 'احتياطي رقم ' + ap.reserve_rank : ''}${ap.prior_benefit ? ' · <span class="pill warn">استفاد سابقاً</span>' : ''}${ap.eligible ? '' : ' · <span class="pill warn">سعر كامل</span>'}</div>
      <div class="row" style="margin-top:4px"><span>${+ap.total ? 'المطلوب ' + money(ap.total) + ' · مدفوع ' + money(ap.paid) : ''}${+ap.refunded ? ' · مردود ' + money(ap.refunded) : ''}${+ap.deposit_held ? ' · تأمين ' + money(ap.deposit_held) : ''}</span><span style="flex:1"></span>
        ${['بانتظار السداد', 'مؤكد'].includes(ap.status) && +ap.paid < +ap.total && can('treasury.receipt') ? `<button class="btn sm" data-act="sumPay" data-id="${ap.id}" data-rest="${(+ap.total - +ap.paid).toFixed(2)}">تحصيل</button>` : ''}
        ${ap.status === 'مؤكد' && !ho.length && can('treasury.receipt') ? `<button class="btn sm sec" data-act="sumHand" data-k="تسليم" data-id="${ap.id}">محضر تسليم</button>` : ''}
        ${ho.includes('تسليم') && !ho.includes('استلام') && can('treasury.receipt') ? `<button class="btn sm sec" data-act="sumHand" data-k="استلام" data-id="${ap.id}">محضر استلام</button>` : ''}
        ${['بانتظار السداد', 'مؤكد'].includes(ap.status) && !ho.length ? `<button class="btn sm sec" data-act="sumSwapAdm" data-id="${ap.id}">تبديل</button>` : ''}
        ${['بانتظار السداد', 'مؤكد', 'احتياطي'].includes(ap.status) && !ho.length ? `<button class="btn sm bad" data-act="sumApol" data-id="${ap.id}">اعتذار</button>` : ''}</div></div>`; }).join('') || '<div class="empty">لا طلبات بعد</div>'}</div>`;
}
function seasonForm(s) {
  s = s || {}; const locked = (S.sumApps || []).length > 0;
  const decs = (S.decOpts || []).map(d => `<option value="${d.id}" ${d.id === s.decision_id ? 'selected' : ''}>${esc(d.decision_no)} — ${esc(d.text.slice(0, 50))}</option>`).join('');
  const pol = s.cancel_policy || [{ days_before: 14, refund_pct: 100 }, { days_before: 7, refund_pct: 50 }, { days_before: 0, refund_pct: 0 }];
  const bl = (s.batches || []).map(b => `${b.name} | ${b.start_date} | ${b.end_date}`).join('\n');
  const ul = (s.resorts || []).flatMap(r => r.units.map(u => [r.name, r.owner_party || '', u.code, u.unit_type, u.beds, +u.full_price, +u.member_price, +u.deposit, +u.owner_cost].join(' | '))).join('\n');
  return `<h3>${s.id ? 'تعديل الموسم' : 'موسم جديد'}</h3><form id="ssf">
    <div class="grid2"><label class="f"><span>العنوان</span><input class="input" name="title" value="${esc(s.title || 'مصيف ' + (new Date().getFullYear() + 1))}" required></label>
      <label class="f"><span>السنة</span><input class="input" name="year" inputmode="numeric" value="${esc(s.year || new Date().getFullYear() + 1)}" required></label></div>
    <div class="grid2"><label class="f"><span>طريقة التوزيع (قرار الموسم)</span><select class="input" name="method">${options(['قرعة', 'أسبقية', 'أولوية لمن لم يستفد'], s.method || 'قرعة', false)}</select></label>
      <label class="f"><span>«لم يستفد» خلال (سنة)</span><input class="input" name="lookback_years" inputmode="numeric" value="${esc(s.lookback_years ?? 2)}"></label></div>
    <div class="grid2"><label class="f"><span>آخر موعد للتقديم</span><input class="input" type="date" name="apply_close" value="${esc(String(s.apply_close || '').slice(0, 10))}"></label>
      <label class="f"><span>عدد التفضيلات</span><input class="input" name="max_prefs" inputmode="numeric" value="${esc(s.max_prefs || 3)}"></label></div>
    <div class="grid2"><label class="f"><span>مهلة السداد بعد القبول (ساعة)</span><input class="input" name="hold_hours" inputmode="numeric" value="${esc(s.hold_hours || 72)}"></label>
      <label class="f"><span>قرار المجلس</span><select class="input" name="decision_id"><option value="">— اختر —</option>${decs}</select></label></div>
    <label class="f"><span>الأفواج — سطر لكل فوج: الاسم | من | إلى ${locked ? '<small class="muted">(فيه طلبات: لا تحذف أفواجاً)</small>' : ''}</span>
      <textarea class="input" name="batches" rows="3" placeholder="الفوج الأول | 2027-07-01 | 2027-07-07" ${locked ? 'readonly' : ''}>${esc(bl)}</textarea></label>
    <label class="f"><span>الوحدات — سطر لكل وحدة: المصيف | المالك/الشركة | رقم الوحدة | النوع | السراير | السعر الكامل | سعر المستحق | التأمين | تكلفة المالك</span>
      <textarea class="input" name="units" rows="5" placeholder="رأس البر | شركة كذا | A1 | شقة | 5 | 3000 | 1200 | 500 | 2500">${esc(ul)}</textarea></label>
    <b>الاسترداد عند الاعتذار</b>
    ${pol.map(x => `<div class="row" data-pol style="margin:4px 0"><span>قبل الفوج بـ</span><input class="input" style="width:70px" name="days" value="${x.days_before}"><span>يوم ⇐</span>
      <input class="input" style="width:70px" name="pct" value="${x.refund_pct}"><span>%</span></div>`).join('')}
    <div id="ferr"></div><div class="acts"><button class="btn" type="submit">حفظ</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`;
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
function grantsView() {
  const types = S.grtTypes || [], my = S.grtMy || [], fam = (S.me.profile && S.me.profile.family) || [];
  return `${S.grtElig === false ? '<div class="alert warn">المنح لأعضاء النقابة العامة النشطين.</div>' : ''}
  ${S.grtIsBoard ? '<div class="alert ok" style="margin-bottom:10px">🏛️ <b>عضو مجلس إدارة:</b> تُطبَّق عليك فئة أعضاء مجلس الإدارة تلقائياً.</div>' : ''}
  <div class="card"><h2>📝 تقديم طلب منحة</h2><form id="gaf">
    <div class="grid2">
      <label class="f"><span>نوع المنحة</span><select class="input" name="type">${types.map(t => `<option value="${t.code}">${esc(t.name)}</option>`).join('')}</select></label>
      <label class="f"><span>تاريخ الواقعة</span><input class="input" type="date" name="event_date" required></label>
    </div>
    <label class="f"><span>المستفيد / صاحب الواقعة</span><select class="input" name="who"><option value="self" data-rel="العضو">أنا (العضو نفسه)</option>
      ${fam.map(f => `<option value="${f.id}" data-rel="${esc(f.relation)}">${esc(f.full_name)} (${esc(f.relation)})</option>`).join('')}<option value="other">شخص آخر من الأسرة (اكتب اسمه وصلته)</option></select></label>
    <div class="grid2" id="gother" hidden><input class="input" name="subject_name" placeholder="الاسم بالكامل"><select class="input" name="subject_relation">${options(['أب', 'أم', 'زوج', 'زوجة', 'ابن', 'ابنة'], '', false)}</select></div>
    <div id="grtAmtBox" style="margin:8px 0"></div>
    <div id="gdocs"></div>
    <label class="f" style="margin-top:6px"><span>ملاحظات</span><input class="input" name="notes" placeholder="أي تفاصيل إضافية (اختياري)"></label>
    <div id="ferr"></div><button class="btn gold block" type="submit">تقديم طلب المنحة</button></form></div>
  <h3 style="margin:14px 4px 6px">طلباتي السابقة</h3>${my.map(g => grantCard(g, false)).join('') || '<div class="card empty">لا طلبات</div>'}`;
}
function grantsAdminView() {
  const c = S.grtCounts || {}, f = S.grtF || {};
  const allRates = (S.grtTypes || []).flatMap(t => (t.rates || []).map(r => ({ ...r, type_name: t.name, type_code: t.code })));
  return `<div class="subtabs">${[['', '📂 المفتوحة'], ['مقدَّم', '🆕 جديد'], ['ناقص مستندات', '⚠️ ناقص مستندات'], ['مستوفى', '📋 جاهز للاعتماد'], ['معتمد', '🧾 معتمد للصرف'], ['مصروف', '✅ مصروف'], ['مرفوض', '✕ مرفوض']]
      .map(([s, t]) => `<button data-gst="${s}" class="${(f.status || '') === s ? 'on' : ''}">${t}${s && c[s] ? `<span class="st-cnt">${numAr(c[s])}</span>` : ''}</button>`).join('')}</div>
    <div class="card row">
      <div style="flex:1;min-width:200px"><b>🎁 إدارة طلبات واستخراج المنح الاجتماعية</b></div>
      ${can('grants.review') ? '<button class="btn gold" data-act="grtStaffNew">+ إنشاء طلب استخراج منحة</button>' : ''}
      <button class="btn sec" type="button" data-act="grtRepPrint">🖨️ سجل المنح</button>
      ${can('treasury.cheque.issue') || can('finance.view') ? '<a class="btn sec" href="#/payreqs" style="text-decoration:none">🧾 طابور الشيكات</a>' : ''}
    </div>
    ${(S.grtList || []).map(g => grantCard(g, true)).join('') || '<div class="card empty">لا توجد طلبات منح في هذا التصنيف حالياً</div>'}
    ${can('grants.approve') ? `<div class="card">
      <div class="row" style="align-items:center;margin-bottom:8px">
        <div><h2 style="margin:0">💰 فئات ومبالغ المنح المرنة (قابلة للتعديل في أي وقت)</h2>
        </div>
        <span class="sp"></span>
        <button class="btn sm gold" data-act="grtRate">⚙️ + إضافة / تعديل فئة منحة</button>
      </div>
      ${allRates.map(r => `<div class="kv" style="align-items:center">
        <div><b>${esc(r.type_name)}</b> — <span class="pill">${esc(r.relation || 'افتراضي / درجة أولى')}</span>
          <small class="muted">سارية من ${dt(r.valid_from)}${r.notes ? ' · ' + esc(r.notes) : ''}</small></div>
        <div class="row" style="gap:8px;align-items:center"><b style="color:var(--brand)">${money(r.amount)} ج.م</b>
          <button class="btn sm bad" data-grtdel="${r.id}" title="حذف هذه الفئة">🗑️</button></div>
      </div>`).join('') || '<div class="empty">لا فئات مسجّلة</div>'}
    </div>` : ''}`;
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
  const offers = (S.devOffers || []).filter(f => cats.includes(f.category || 'أجهزة') && (f.status === 'الطلب مفتوح' || f.myOrders.length));
  return `
  ${offers.map(f => `<div class="card"><h2>${f.category === 'عمرة' || f.category === 'حج' ? '🕋' : '🛒'} ${esc(f.title)}<span class="sp"></span><span class="pill">${esc(f.status)}</span></h2>
      <div class="muted">${esc(f.supplier)}${f.contact ? ' · ' + esc(f.contact) : ''}${f.order_close ? ' · آخر حجز ' + dt(f.order_close) : ''}</div>
      ${f.notes ? `<div style="margin-top:6px">${esc(f.notes)}</div>` : ''}
      ${f.items.map(i => `<div class="kv" style="display:block"><div class="row"><b style="flex:1">${esc(i.name)}</b><b>${money(i.offer_price)}</b></div>
        <div class="muted">${i.market_price ? 'سعر السوق ' + Number(i.market_price).toLocaleString('ar-EG') + ' · ' : ''}تقسيط حتى ${i.max_months} شهر${i.left !== null && i.left !== undefined ? ' · متبقي ' + i.left : ''}${i.notes ? ' · ' + esc(i.notes) : ''}</div>
        ${f.status === 'الطلب مفتوح' && !f.myOrders.some(o => o.item_id === i.id) && (i.left === null || i.left === undefined || i.left > 0) ? `<form class="row" data-devorder="${i.id}" style="margin-top:4px">
          ${trip ? '<input class="input" name="travelers" inputmode="numeric" value="1" style="width:56px" title="عدد المسافرين">' : ''}
          <select class="input" name="method" style="flex:1"><option>تقسيط</option><option>كاش</option></select>
          <select class="input" name="months" style="flex:1">${Array.from({ length: i.max_months }, (_, k) => i.max_months - k).map(m => `<option value="${m}">${m} شهر</option>`).join('')}</select>
          <button class="btn sm">احجز</button></form>` : ''}</div>`).join('')}
      ${f.myOrders.length ? '<b style="display:block;margin-top:8px">حجوزاتي</b>' + f.myOrders.map(o => devOrderCard(o, false)).join('') : ''}</div>`).join('') || '<div class="card empty">لا توجد عروض حالياً</div>'}`;
}
function devAdminView() {
  const f = S.devOffer;
  return `<div class="card"><button class="btn" data-act="devNew">+ عرض جديد</button></div>
    ${(S.devOffers || []).map(o => `<div class="card" ${f && f.id === o.id ? 'style="outline:2px solid var(--brand)"' : ''}><h2>🛒 ${esc(o.title)}<span class="sp"></span><span class="pill">${esc(o.status)}</span></h2>
      <div class="muted">${esc(o.category || 'أجهزة')} · ${esc(o.supplier)} · ${o.items.length} صنف · ${o.orderCount} حجز</div>
      <div class="row" style="margin-top:8px"><button class="btn sm sec" data-act="devOrders" data-id="${o.id}">الحجوزات</button>
        <button class="btn sm sec" data-act="devEdit" data-id="${o.id}">تعديل</button>
        ${o.status === 'مسودة' || o.status === 'الطلب مقفول' ? `<button class="btn sm" data-act="devStatus" data-s="الطلب مفتوح" data-id="${o.id}">فتح الحجز</button>` : ''}
        ${o.status === 'الطلب مفتوح' ? `<button class="btn sm" data-act="devStatus" data-s="الطلب مقفول" data-id="${o.id}">قفل الحجز</button>` : ''}
        ${o.status === 'الطلب مقفول' ? `<button class="btn sm sec" data-act="devStatus" data-s="منتهٍ" data-id="${o.id}">إنهاء</button>` : ''}</div></div>`).join('')}
    ${f ? `<div class="card"><h2>📋 حجوزات: ${esc(f.title)} (${(S.devOrders || []).length})</h2>${(S.devOrders || []).map(o => devOrderCard(o, true)).join('') || '<div class="empty">لا حجوزات</div>'}</div>` : ''}`;
}
function devOfferForm(o) {
  o = o || {};
  const il = (o.items || []).map(i => [i.name, i.offer_price, i.market_price ?? '', i.max_months, i.stock ?? '', i.notes ?? ''].join(' | ')).join('\n');
  return `<h3>${o.id ? 'تعديل العرض' : 'عرض جديد'}</h3><form id="dof">
    <div class="grid2"><label class="f"><span>النوع</span><select class="input" name="category">${options(['أجهزة', 'عمرة', 'حج'], o.category || 'أجهزة', false)}</select></label>
      <label class="f"><span>العنوان</span><input class="input" name="title" value="${esc(o.title)}" required></label></div>
    <div class="grid2"><label class="f"><span>المورد / شركة السياحة</span><input class="input" name="supplier" value="${esc(o.supplier)}" required></label>
      <label class="f"><span>التواصل</span><input class="input" name="contact" value="${esc(o.contact)}"></label></div>
    <label class="f"><span>آخر موعد للحجز</span><input class="input" type="date" name="order_close" value="${esc(o.order_close || '')}"></label>
    <label class="f"><span>تفاصيل/شروط العرض</span><textarea class="input" name="notes" rows="2">${esc(o.notes)}</textarea></label>
    <label class="f"><span>الأصناف/الباقات — سطر لكل واحد: الاسم | السعر | سعر السوق | أقصى شهور تقسيط | الكمية أو المقاعد | التفاصيل</span>
      <textarea class="input" name="items" rows="4" placeholder="غسالة 8 كيلو | 6500 | 7000 | 10 | |">${esc(il)}</textarea></label>
    <div id="ferr"></div><div class="acts"><button class="btn" type="submit">حفظ</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`;
}

// ───────── حزمة التقارير حسب الجهة ─────────
const PACK_SECTIONS = [['fs', 'القوائم المالية (المركز المالي والإيرادات والمصروفات)'], ['tb', 'ميزان المراجعة'], ['bud', 'الموازنة التقديرية مقابل الفعلي'],
  ['bank', 'مذكرة مطابقة البنك'], ['adv', 'العُهد والسلف المفتوحة'], ['grt', 'سجل المنح المنصرفة'], ['dec', 'متابعة تنفيذ قرارات المجلس'], ['ben', 'المزايا والدعم النقابي'], ['dues', 'تحويلات النقابة العامة (حصة الاشتراكات)']];
const PACK_PRESETS = {
  'جهة رقابية': ['fs', 'tb', 'bank', 'adv', 'grt', 'bud', 'dues'],
  'مجلس الإدارة': ['fs', 'bud', 'bank', 'adv', 'dec', 'ben'],
  'الجمعية العمومية': ['fs', 'bud', 'ben', 'dec'],
  'النقابة العامة': ['fs', 'tb', 'bud', 'dues'],
};
async function buildReportPack(o) {
  const yr = o.year || new Date().getFullYear(), from = `${yr}-01-01`, to = `${yr}-12-31`;
  const need = new Set(o.order);
  const want = (k, fn) => need.has(k) || (k === 'tb' && need.has('fs')) ? fn() : null;
  const [tb, ac, bud, bank, adv, grt, dec, ben, dues] = await Promise.all([
    want('tb', () => call('FIN_TRIAL_BALANCE', { from, to })), need.has('fs') && !S.accts ? call('FIN_ACCOUNTS') : null,
    want('bud', () => call('REP_BUDGET', { year: String(yr) })), want('bank', () => call('BANK_RECON', {})),
    want('adv', () => call('FIN_SETTLEMENTS')), want('grt', () => call('GRT_LIST', {})),
    want('dec', () => call('GOV_LIST_DECISIONS', {})), want('ben', () => call('BEN_REPORT', { year: yr })), want('dues', () => call('DUES_STATUS'))]);
  const chk = (r, t) => { if (r && !r.success) throw new Error(`${t}: ${r.message}`); return r; };
  if (ac && ac.success) S.accts = ac.items;
  const parts = [];
  for (const k of o.order) {
    const t = (PACK_SECTIONS.find(x => x[0] === k) || [k, k])[1];
    if (k === 'fs') { S.trial = chk(tb, t); parts.push([t, financialStatementsReportHTML(tb)]); }
    if (k === 'tb') { S.trial = chk(tb, t); parts.push([t, trialBalanceReportHTML(tb)]); }
    if (k === 'bud') { S.bud = chk(bud, t).report; parts.push([t, budgetReportHTML(bud.report)]); }
    if (k === 'bank') { S.recon = chk(bank, t).recon; parts.push([t, bankReconReportHTML(bank.recon)]); }
    if (k === 'adv') { S.openAdv = chk(adv, t).open; parts.push([t, openAdvancesReportHTML(adv.open || [])]); }
    if (k === 'grt') { S.grtList = chk(grt, t).items; parts.push([t, grantsRegisterReportHTML(grt.items)]); }
    if (k === 'dec') { chk(dec, t); S.decisions = dec.items; S.decSummary = dec.summary || {}; parts.push([t, decisionsExecReportHTML(dec.items, dec.summary)]); }
    if (k === 'ben') { S.benRep = chk(ben, t).report; parts.push([t, benefitsSummaryReportHTML(ben.report)]); }
    if (k === 'dues') { chk(dues, t); parts.push([t, duesReportHTML(dues.status, dues.recon)]); }
  }
  const cover = erpDoc({
    kind: 'حزمة تقارير رسمية', code: 'PACK',
    refLbl: 'رقم الحزمة', refNo: o.pack_no, date: String(o.issued_at || '').slice(0, 10) || undefined,
    ctrl: [['الجهة', o.audience], ['السنة المالية', String(yr)], ['عدد الأقسام', numAr(parts.length)]],
    title: `حزمة التقارير المقدمة إلى ${esc(o.addressee || o.audience)}`, sub: `عن السنة المالية ${esc(yr)} (${dt(from)} — ${dt(to)})`,
    sigs: o.signatories, sigCols: govMinutesSigs,
    body: `<div class="ed-box"><b>محتويات الحزمة</b><ol class="pack-toc">${parts.map(([t], i) => `<li><span>${esc(t)}</span><b>القسم ${numAr(i + 1)}</b></li>`).join('')}</ol></div>
      ${o.notes ? `<div class="ed-box">${esc(o.notes)}</div>` : ''}
      <div class="ed-box" style="font-size:12px;color:#475569">كل قسم صادر من سجلات المنظومة المعتمدة (قيود مرحّلة متوازنة) في تاريخ إصدار الحزمة، ومرقّم برقم الحزمة للرجوع والتحقق.</div>`,
  });
  return [cover, ...parts.map(x => x[1])].join('<div class="pack-break"></div>');
}

// ───────── مركز التقارير والكشوف الرسمية المعتمدة ─────────
function reportsView() {
  const r = S.rep; if (!r) return '<div class="spin"></div>';
  const m = r.members, b = r.benefits, f = r.finance, num = v => Number(v || 0).toLocaleString('ar-EG');
  const kv2 = o => Object.entries(o || {}).sort((x, y) => y[1] - x[1]).map(([k, v]) => kvh(esc(k), num(v))).join('');
  const cards = [
    ['gold', '📦', 'حزمة التقارير حسب الجهة', 'ملف واحد مرقّم لجهة محددة (رقابية / مجلس الإدارة / الجمعية العمومية / النقابة العامة) بغلاف وفهرس وتوقيعات، يجمع التقارير المعتمدة التي تختارها.', '<button class="btn sm gold" type="button" data-act="hubPack">📦 إعداد حزمة</button> <button class="btn sm sec" type="button" data-act="hubPackLog">🗂️ سجل الحزم</button>', can('finance.view') || can('reports.view')],
    ['gold', '🏦', 'كشف حساب العمليات والشيكات', 'حركة البنك والخزينة بالرصيد المتحرك بعد كل عملية وسجل الشيكات الصادرة والمنصرفة والمعلّقة.', '<button class="btn sm gold" type="button" data-act="opsRepOpen">🖨️ استخراج الكشف</button>', can('finance.view') || can('reports.view')],
    ['gold', '🧾', 'تقرير تسوية سلفة عهدة (مفردة / مجمّعة)', 'كشف رسمي ببنود الصرف المسوّاة والحسابات المحاسبية والشيكات المجمّعة والمبالغ المتبقية وطريقة معالجتها.', '<button class="btn sm gold" type="button" data-act="stlRepPick">🖨️ اختيار تسوية وطباعتها</button>', can('finance.view') || can('reports.view')],
    ['ok', '🏛️', 'تقرير الجمعية العمومية (نقابة عامة)', 'كشف أعضاء الجمعية العمومية (نقابة عامة · نشط) ببيان عددي حسب النوع وجهة العمل وأعضاء المجلس.', '<button class="btn sm" type="button" data-act="gaRepPrint">🖨️ استخراج الكشف</button>', can('profile.view') || can('reports.view') || can('governance.view')],
    ['', '📑', 'الميزانية العمومية والحساب الختامي', 'قائمة المركز المالي وقائمة الإيرادات والمصروفات المقارنة وميزان المراجعة بالمجاميع والأرصدة.', '<button class="btn sm" type="button" data-act="hubFsPrint">🖨️ الميزانية</button><button class="btn sm sec" type="button" data-act="hubTbPrint">⚖️ الميزان</button>', can('finance.view') || can('reports.view')],
    ['', '🎯', 'الموازنة التقديرية ومتابعة الانحرافات', 'مقارنة الاعتمادات التقديرية السنوية بالمحقق الفعلي ونسب التنفيذ والوفورات والتجاوزات.', '<button class="btn sm" type="button" data-act="hubBudPrint">🖨️ طباعة الموازنة</button>', can('finance.view') || can('reports.view')],
    ['', '🏦', 'مذكرة مطابقة وتسوية البنك المعتمدة', 'مذكرة التسوية البنكية الرسمية شاملة الشيكات الصادرة لم تُقدم للصرف والإيداعات بالطريق.', '<button class="btn sm" type="button" data-act="hubBankPrint">🖨️ مذكرة التسوية</button>', can('finance.view')],
    ['gold', '🚌', 'كشوف حجز الرحلات والمشتركين والدفع', 'كشف الاشتراكات والتحصيل المالي وأرقام الإيصالات وكشف تسكين الأتوبيس وتفقد المشرف.', '<button class="btn sm gold" type="button" data-act="hubTripPick">🖨️ اختيار رحلة / نشاط</button>', can('activities.manage') || can('reports.view') || can('finance.view')],
    ['', '🎁', 'سجل المنح الاجتماعية المنصرفة', 'تقرير تحليلي وتفصيلي بالمنح الاجتماعية حسب النوع والمستفيدين وأرقام الشيكات الصادرة.', '<button class="btn sm" type="button" data-act="hubGrtPrint">🖨️ سجل المنح</button>', canGrtAdmin() || can('reports.view')],
    ['', '⚖️', 'متابعة تنفيذ قرارات مجلس الإدارة', 'موقف تنفيذ القرارات والاعتمادات المالية والمنصرف الفعلي مقابل السقوف المعتمدة.', '<button class="btn sm" type="button" data-act="hubDecPrint">🖨️ تقرير القرارات</button>', can('governance.view') || can('governance.manage') || can('reports.view')],
    ['ok', '🏅', 'عدالة توزيع المزايا والدعم النقابي', 'بيان شامل للمزايا الممنوحة للأعضاء حسب البند والسنة ومزايا أعضاء مجلس الإدارة بشفافية.', '<button class="btn sm" type="button" data-act="hubBenPrint">🖨️ تقرير المزايا</button>', can('benefits.view') || can('reports.view')],
    ['', '🧾', 'بيان العُهد والسلف المفتوحة وأعمارها', 'حصر رقابي بجميع شيكات العُهد المفتوحة تحت التسوية وأعمارها الزمنية (+٣٠ / +٩٠ يوماً).', '<button class="btn sm" type="button" data-act="hubAdvPrint">🖨️ العهد المفتوحة</button>', can('finance.view') || can('reports.view')],
    ['', '📈', 'التقرير التنفيذي والمالي الشامل', 'ملخص الإدارة العليا لمؤشرات العضوية والموقف المالي والمزايا والأنشطة عن السنة المختارة.', '<button class="btn sm" type="button" data-act="repPrint">🖨️ التقرير الشامل</button>', true],
  ].filter(c => c[5]);
  return `<div class="card"><div class="row" style="margin-bottom:8px">
      <div style="flex:1;min-width:220px"><h2 style="margin:0">📑 مركز التقارير والكشوف المؤسسية المعتمدة</h2>
        </div>
      <form id="repf" class="row"><select class="input" name="year"><option value="">كل السنوات</option>
        ${(r.years || []).map(y => `<option ${String(y) === String(r.year) ? 'selected' : ''}>${y}</option>`).join('')}</select><button class="btn">تحديث السنة</button></form>
    </div></div>
    <div class="rep-hub">${cards.map(([cls, ic, ttl, desc, btns]) => `<div class="rep-card ${cls}">
      <div class="rep-card-hd"><div class="rep-ic">${ic}</div><h3>${ttl}</h3></div>
      <p>${desc}</p>
      <div class="rep-card-ft">${btns}</div>
    </div>`).join('')}</div>
    <div class="tiles" style="grid-template-columns:repeat(auto-fit,minmax(190px,1fr));margin-bottom:14px">
      <div class="tile"><i>⬆️</i><b>${money(f.revenue)}</b><small>الإيرادات</small></div>
      <div class="tile"><i>⬇️</i><b>${money(f.expense)}</b><small>المصروفات</small></div>
      <div class="tile"><i>🎁</i><b>${money(b.total)}</b><small>المزايا (${num(b.people)} مستفيد)</small></div>
      <div class="tile"><i>🏦</i><b>${money(f.bank)}</b><small>البنك الدفتري (الآن)</small></div></div>
    <div class="dgrid">
      <div class="card"><h2>👥 الأعضاء (${num(m.total)})</h2><b>التنظيم</b>${kv2(m.byOrg)}<b style="display:block;margin-top:8px">الحالة</b>${kv2(m.byState)}</div>
      <div class="card"><h2>🎁 المزايا حسب البند</h2>${(b.byCategory || []).map(c => kvh(`${esc(c.category)} <small class="muted">(${num(c.people)})</small>`, money(c.total))).join('') || '<div class="empty">لا شيء</div>'}</div>
      <div class="card"><h2>🎁 المنح</h2>${(r.grants.byType || []).map(g => kvh(`${esc(g.type)} <small class="muted">(${num(g.paid)} مصروفة${g.open ? ' · ' + num(g.open) + ' تحت الإجراء' : ''})</small>`, money(g.amount))).join('') || '<div class="empty">لا طلبات</div>'}</div>
      <div class="card"><h2>🚌 الأنشطة (${(r.activities || []).length})</h2>${(r.activities || []).map(a => `<div class="kv" style="display:block"><div class="row"><b style="flex:1">${esc(a.title)}</b><small class="muted">${esc(a.kind)} · ${dt(a.date)}</small></div>
        <div class="muted">${num(a.people)} مشارك · محصّل ${num(a.collected)} · دعم ${num(a.subsidy)} · مصروفات ${num(a.expenses)}</div></div>`).join('') || '<div class="empty">لا أنشطة</div>'}</div>
      ${(r.summer || []).length ? `<div class="card"><h2>🏖️ المصايف</h2>${r.summer.map(s => kvh(esc(s.title) + ' <small class="muted">' + esc(s.status) + '</small>', `${num(s.applied)} طلب · ${num(s.slots)} خانة · دعم ${num(s.subsidy)}`)).join('')}</div>` : ''}
      <div class="card"><h2>📒 الإيرادات والمصروفات حسب الحساب</h2>${(f.byAccount || []).map(a => kvh(`<small class="muted">${esc(a.code)}</small> ${esc(a.name)} <small class="muted">(${esc(a.type)})</small>`, money(a.amount))).join('')}
        ${kvh('<b>الفائض / (العجز)</b>', `<b>${money(+f.revenue - +f.expense)}</b>`)}${kvh('الخزينة الآن', money(f.cash))}${kvh('عُهد تحت التسوية الآن', money(f.custody))}</div>
    </div>`;
}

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
// «محفظة مزاياي»: ما قدمته النقابة للعضو في سنة مختارة — إجمالي، مقارنة بالسنة السابقة، توزيع بالبند والشهر، وخط زمني
function walletView() {
  const b = S.wallet || {}, all = (b.items || []).filter(x => x.date), yrs = [...new Set(all.map(x => String(x.date).slice(0, 4)))].sort().reverse();
  const cur = String(new Date().getFullYear()), y = S.walY && yrs.includes(S.walY) ? S.walY : (yrs.includes(cur) ? cur : yrs[0] || cur);
  const inY = all.filter(x => String(x.date).startsWith(y)), prevY = all.filter(x => String(x.date).startsWith(String(+y - 1)));
  const sum = l => l.reduce((t, x) => t + (+x.amount || 0), 0), tot = sum(inY), prev = sum(prevY), life = sum(all);
  const m0 = v => moneyM(Math.round(v));
  const nat = {}; inY.forEach(x => { const n = benNat(x); nat[n] = (nat[n] || 0) + +x.amount; });
  const cats = Object.entries(inY.reduce((o, x) => (o[x.category] = (o[x.category] || 0) + +x.amount, o), {})).sort((a, c) => c[1] - a[1]);
  const mx = Math.max(1, ...cats.map(c => c[1]));
  const mon = Array.from({ length: 12 }, (_, i) => sum(inY.filter(x => +String(x.date).slice(5, 7) === i + 1))), mmx = Math.max(1, ...mon);
  const diff = prev ? Math.round((tot - prev) / prev * 100) : null;
  const ic = x => KIND_ICON[x.kind] || BEN_NAT[benNat(x)].ic;
  const list = inY.slice().sort((a, c) => String(c.date).localeCompare(String(a.date)));
  return `<div class="wal-hero"><div class="wal-top"><div><small>👛 محفظة مزاياي</small><h2>ما قدمته لك النقابة في ${numAr(y)}</h2></div>
      ${yrs.length > 1 ? `<div class="wal-yrs">${yrs.slice(0, 6).map(v => `<button class="${v === y ? 'on' : ''}" data-act="walYear" data-y="${v}">${numAr(v)}</button>`).join('')}</div>` : ''}</div>
    <div class="wal-big">${m0(tot)} <i>ج.م</i></div>
    <div class="wal-ks"><div><b>${numAr(inY.length)}</b><small>ميزة</small></div><div><b>${numAr(cats.length)}</b><small>بند</small></div>
      <div class="${diff == null ? '' : diff >= 0 ? 'up' : 'dn'}"><b>${diff == null ? '—' : (diff >= 0 ? '▲ ' : '▼ ') + numAr(Math.abs(diff)) + '٪'}</b><small>مقارنة بـ ${numAr(+y - 1)}</small></div></div></div>
  ${inY.length ? `<div class="wal-nat">${['نقدي', 'عيني', 'خدمي'].filter(n => nat[n]).map(n => `<div class="${BEN_NAT[n].c}"><i>${BEN_NAT[n].ic}</i><div><small>${BEN_NAT[n].t}</small><b>${m0(nat[n])} ج</b></div></div>`).join('')}</div>
  <div class="card wal-c"><h3>📊 حسب البند</h3>${cats.map(([c, v]) => `<div class="wal-bar"><div><span>${esc(c)}</span><b>${m0(v)} ج</b></div><i><em style="width:${Math.max(4, Math.round(v / mx * 100))}%"></em></i></div>`).join('')}</div>
  <div class="card wal-c"><h3>🗓️ على مدار السنة</h3><div class="wal-mon">${mon.map((v, i) => `<div title="${y}/${String(i + 1).padStart(2, '0')}: ${Math.round(v)} ج"><i style="height:${v ? Math.max(6, Math.round(v / mmx * 100)) : 0}%"></i><small>${i + 1}</small></div>`).join('')}</div></div>
  <div class="card wal-c"><h3>🧾 سجل ${numAr(y)}</h3><div class="wal-tl">${list.map(x => `<div><span class="wal-ic">${ic(x)}</span><div class="wal-tt"><b>${esc(x.category)}</b><small>${typeof dvbDate === 'function' ? dvbDate(x.date, true) : dt(x.date)}${memBenText(x) ? ' · ' + esc(memBenText(x)) : ''}</small></div><b class="wal-am">${m0(x.amount)} ج</b></div>`).join('')}</div></div>`
    : `<div class="card tk-empty"><i>🌱</i><b>لا توجد مزايا مسجّلة في ${numAr(y)}</b><small>أي منحة أو دعم أو نشاط تستفيد منه يظهر هنا تلقائياً</small></div>`}
  <div class="wal-foot"><span>💜 إجمالي ما قدمته لك النقابة منذ انضمامك: <b>${m0(life)} ج</b></span>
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
        ${got || !saved ? `<div class="ben-sum-box"><span>🎁 ما حصلت عليه</span><b>${money(got)} <small>ج</small></b>
          <div class="ben-sum-sub">${['نقدي', 'عيني'].filter(n => nat[n]).map(n => `<span>${BEN_NAT[n].ic} ${BEN_NAT[n].t}: ${money(nat[n])}</span>`).join('')}</div></div>` : ''}
        ${saved ? `<div class="ben-sum-box sv"><span>🛠️ ما وفّرته لك النقابة</span><b>${money(saved)} <small>ج</small></b>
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
          <div class="ben-amt">${money(x.amount)} <small style="font-size:11px;font-weight:700;color:#64748b">ج.م</small></div>
          <div class="ben-acts">
            <button class="btn sm sec" data-act="benView" data-bidx="${idx}" title="عرض التفاصيل الكاملة">👁️ عرض</button>
            ${canEdit && x.source !== 'الكتب' ? `<button class="btn sm gold" data-act="benEdit" data-bidx="${idx}" title="تعديل المبلغ أو البيانات">✏️ تعديل</button>
            <button class="btn sm bad" data-act="benCancel" data-bidx="${idx}" title="حذف / إلغاء الميزة">🗑️ حذف</button>` : ''}
          </div>
        </div>
      </div>`).join('') || '<div class="empty">لا توجد مزايا مسجّلة</div>'}</div>
    </div>`;
}
function benefitsReportView() {
  const r = S.benRep; if (!r) return '<div class="spin"></div>';
  const years = (r.byYear || []).map(y => y.year);
  const cats = r.byCategory || [];
  const maxCat = Math.max(1, ...cats.map(c => +c.total || 0));
  const yrs = r.byYear || [];
  const maxYr = Math.max(1, ...yrs.map(y => +y.total || 0));
  const brd = sortBoard(r.board || []);
  const top = r.top || [];
  const maxTop = Math.max(1, ...top.map(t => +t.total || 0));
  const medal = i => i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : numAr(i + 1);
  return `<div class="card"><form id="byf" class="row" style="flex-wrap:wrap;gap:8px"><select class="input" style="flex:1;min-width:180px" name="year"><option value="">كل السنوات</option>
      ${years.map(y => `<option ${String(y) === String(r.year) ? 'selected' : ''}>${y}</option>`).join('')}</select><button class="btn">عرض</button>
      <button class="btn sec" type="button" data-act="benRepPrint">🖨️ طباعة تقرير المزايا</button>
      <button class="btn sec" type="button" data-act="benRepXls">⬇️ Excel</button></form></div>
    <div class="tiles" style="grid-template-columns:repeat(3,1fr);margin-bottom:14px">
      <div class="tile"><i>🎁</i><b>${money(r.total)}</b><small>إجمالي المزايا (ج.م)</small></div>
      <div class="tile"><i>👥</i><b>${numAr(r.beneficiaries)}</b><small>عدد المستفيدين</small></div>
      <div class="tile"><i>📊</i><b>${r.beneficiaries ? money((+r.total || 0) / r.beneficiaries) : '٠٫٠٠'}</b><small>متوسط نصيب المستفيد</small></div>
    </div>
    <div class="ben-rep-grid">
      <div class="card" style="margin:0"><h2>📊 التوزيع حسب البند</h2>${cats.map(c => {
        const pct = Math.max(3, Math.round(((+c.total || 0) / maxCat) * 100));
        return `<div class="ben-cat-row"><div style="flex:1;min-width:0">
          <div class="row" style="justify-content:space-between;gap:8px"><b>${KIND_ICON[c.kind] || '•'} ${esc(c.category)} <small class="muted">(${numAr(c.people)} مستفيد)</small></b><b style="white-space:nowrap">${money(c.total)}</b></div>
          <div class="ben-cat-bar"><i style="width:${pct}%"></i></div></div></div>`;
      }).join('') || '<div class="empty">لا بيانات</div>'}</div>
      ${!r.year ? `<div class="card" style="margin:0"><h2>📅 التوزيع حسب السنة</h2>${yrs.map(y => {
        const pct = Math.max(3, Math.round(((+y.total || 0) / maxYr) * 100));
        return `<div class="ben-cat-row"><div style="flex:1;min-width:0">
          <div class="row" style="justify-content:space-between;gap:8px"><b>سنة ${esc(y.year)} <small class="muted">(${numAr(y.people)} مستفيد)</small></b><b style="white-space:nowrap">${money(y.total)}</b></div>
          <div class="ben-cat-bar"><i style="width:${pct}%"></i></div></div></div>`;
      }).join('') || '<div class="empty">لا بيانات</div>'}</div>` : ''}
    </div>
    <div class="card"><h2>🏛️ مزايا أعضاء مجلس الإدارة <small class="muted">(${numAr(brd.length)} عضو · بالترتيب المؤسسي)</small></h2>
      <div class="brd-ben-list">${brd.map(b => `<div class="brd-ben-card" data-person="${b.person_id}">
        <div class="brd-ben-hd">
          <div><b>${esc(b.full_name)}</b><div class="muted" style="font-size:12px">${esc(b.role || 'عضو مجلس إدارة سابق')}</div></div>
          <div class="top-ben-amt">${money(b.total)}<small>ج.م</small></div>
        </div>
        <div class="brd-ben-chips">${Object.entries(b.byKind || {}).map(([k, v]) => `<span>${KIND_ICON[k] || '•'} ${esc(k)}: <b>${Number(v).toLocaleString('ar-EG')}</b></span>`).join('')}</div>
      </div>`).join('') || '<div class="empty">لا شيء</div>'}</div>
    </div>
    <div class="card">
      <div class="row" style="justify-content:space-between;flex-wrap:wrap;gap:8px">
        <h2 style="margin:0">🏆 أعلى 20 مستفيداً من مزايا النقابة</h2>
        
      </div>
      <div class="top-ben-grid">${top.map((t, i) => {
        const pct = Math.max(4, Math.round(((+t.total || 0) / maxTop) * 100));
        return `<div class="top-ben-card ${i < 3 ? 'top3' : ''}" data-person="${t.person_id}">
          <div class="top-rank ${i < 3 ? 'r' + (i + 1) : ''}">${medal(i)}</div>
          <div class="top-ben-info">
            <div class="top-ben-name"><b>${esc(t.full_name)}</b>${t.job_id ? `<span class="m-job-pill">${esc(t.job_id)}</span>` : ''}</div>
            <div class="ben-cat-bar" style="margin-top:6px"><i style="width:${pct}%"></i></div>
          </div>
          <div class="top-ben-amt">${money(t.total)}<small>ج.م</small></div>
        </div>`;
      }).join('') || '<div class="empty">لا بيانات</div>'}</div>
    </div>`;
}


// ───────── جدول البيانات (فرز · فلترة · تصدير Excel · طباعة) — جدول على الكمبيوتر وكروت على الموبايل ─────────
const G = {};
const plain = h => String(h ?? '').replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").trim();
function grid(id, cols, rows, o = {}) {
  const st = (S.grid = S.grid || {})[id] = (S.grid || {})[id] || { q: '', sort: null, dir: 1 };
  G[id] = { cols, rows: rows || [], o };
  return `<div class="card grid" id="g-${id}">
    <div class="gbar">${o.title ? `<h2>${o.title}</h2>` : ''}<span class="sp"></span>
      <input class="input gq" data-gq="${id}" value="${esc(st.q)}" placeholder="${esc(o.ph || '🔎 فلترة النتائج…')}">
      <span class="pill gcount" data-gc="${id}"></span>
      <button class="btn sm sec" data-gx="${id}" title="تصدير Excel">⬇️ Excel</button>
      <button class="btn sm sec gprint" data-gp="${id}" title="طباعة">🖨️</button></div>
    <div class="gtw"><table class="gt"><thead><tr>${cols.map((c, i) => `<th data-gs="${id}:${i}" class="${c.num ? 'n' : ''}">${esc(c.t)}${st.sort === i ? (st.dir > 0 ? ' ▲' : ' ▼') : ''}</th>`).join('')}</tr></thead>
    <tbody data-gb="${id}">${gridRows(id)}</tbody>${o.foot ? `<tfoot>${o.foot}</tfoot>` : ''}</table></div></div>`;
}
const isNameCol = c => /^(الاسم|اسم |المستفيد|صاحب العهدة|العضو$)/.test(c.t || '');
const cellRaw = (c, r) => c.raw ? c.raw(r) : plain(c.v(r));
function gridView(id) {
  const g = G[id], st = S.grid[id], q = st.q.trim().toLowerCase();
  const src = q && g.o.searchRows ? g.o.searchRows : g.rows;
  let rows = src.filter(r => !q || g.cols.some(c => String(cellRaw(c, r)).toLowerCase().includes(q)));
  if (st.sort != null) { const c = g.cols[st.sort];
    rows = rows.slice().sort((a, b) => { const x = cellRaw(c, a), y = cellRaw(c, b);
      return (c.num ? (+x || 0) - (+y || 0) : String(x).localeCompare(String(y), 'ar')) * st.dir; }); }
  return rows;
}
function gridRows(id) {
  const g = G[id], st = S.grid[id], rows = gridView(id), searchingAll = !!(st && st.q.trim() && g.o.searchRows);
  setTimeout(() => { const el = document.querySelector(`[data-gc="${id}"]`); if (el) el.textContent = searchingAll ? rows.length.toLocaleString('ar-EG') + ' نتيجة' : rows.length.toLocaleString('ar-EG') + (rows.length !== g.rows.length ? ' من ' + g.rows.length.toLocaleString('ar-EG') : '') + ' سجل'; });
  return rows.map((r, i) => `<tr ${g.o.attr ? g.o.attr(r) : ''}>${g.cols.map(c => `<td data-l="${esc(c.t)}" class="${c.num ? 'n' : isNameCol(c) ? 'nm' : ''}">${c.v(r, i) ?? ''}</td>`).join('')}</tr>`).join('')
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
  const styles = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="#,##0.00"/></numFmts><fonts count="3"><font><sz val="11"/><name val="Arial"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Arial"/></font><font><b/><sz val="14"/><name val="Arial"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF1F3A5F"/></patternFill></fill></fills><borders count="2"><border/><border><left style="thin"><color rgb="FFBBBBBB"/></left><right style="thin"><color rgb="FFBBBBBB"/></right><top style="thin"><color rgb="FFBBBBBB"/></top><bottom style="thin"><color rgb="FFBBBBBB"/></bottom></border></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="5"><xf fontId="0" borderId="1" applyBorder="1"><alignment horizontal="right" vertical="center"/></xf><xf fontId="1" fillId="2" borderId="1" applyFont="1" applyFill="1" applyBorder="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf><xf fontId="0" borderId="1" applyBorder="1"/><xf numFmtId="164" fontId="0" borderId="1" applyNumberFormat="1" applyBorder="1"><alignment horizontal="right"/></xf><xf fontId="2" applyFont="1"/></cellXfs></styleSheet>`;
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
const BM_GROUPS = [
  { g: 'مبالغ منصرفة من صندوق النقابة', cols: [['وفاة', ['منحة وفاة']], ['زواج', ['منحة زواج']], ['وجبة', ['دعم وجبات / إفطار']], ['مسابقة', ['جائزة مسابقة', 'جوائز نقدية']], ['رحلة', ['دعم رحلة']], ['تذاكر', ['دعم تذاكر']], ['زيارة', ['دعم زيارة']]] },
  { g: 'خدمات خارج الصندوق', cols: [['كتب', ['خصم كتب دراسية', 'دعم كتب خارجية']], ['فودافون', ['دعم فودافون'], 'خطاب'], ['إقرار', ['إقرار ذمة مالية'], 'إقرار']] },
  { g: 'مجلس الإدارة', cols: [['بدلات المجلس', ['بدل جلسات', 'بدل انتقال', 'بدل ضيافة']]] }
];
const BM_KNOWN = new Set(BM_GROUPS.flatMap(g => g.cols.flatMap(c => c[1])));
const BM_FLAT = BM_GROUPS.flatMap(g => g.cols.map(c => ({ g: g.g, t: c[0], cats: c[1], cnt: c[2] || '' }))).concat([{ g: 'أخرى', t: 'أخرى', cats: null, cnt: '' }]);
const bmVal = (r, c) => c.cnt
  ? c.cats.reduce((a, k) => a + (+(r.counts || {})[k] || (Object.prototype.hasOwnProperty.call(r.cats || {}, k) ? 1 : 0)), 0)
  : c.cats ? c.cats.reduce((a, k) => a + (+(r.cats || {})[k] || 0), 0)
    : Object.entries(r.cats || {}).reduce((a, [k, v]) => a + (BM_KNOWN.has(k) ? 0 : +v || 0), 0);
const bmSeg = r => r.state === 'وفاة' ? 'death' : r.state === 'معاش' ? 'pension' : r.union_org === 'نقابة مستقلة' ? 'indep' : r.union_org === 'النقابة العامة' ? 'gen' : 'other';
const BM_SEGS = [['all', 'الكل'], ['gen', 'النقابة العامة'], ['indep', 'النقابة المستقلة'], ['pension', 'المعاشات'], ['death', 'الوفاة']];
const bmF = (v, cnt) => !v ? '<span class="bm-z">·</span>' : cnt ? `<span class="pill ok" style="padding:0 5px;font-size:11px">${v === 1 ? '✓' : '✓ ' + numAr(v)}</span>` : Number(v).toLocaleString('ar-EG', { maximumFractionDigits: 2 });
function bmState() { return S.bm = S.bm || { seg: 'all', q: '', wp: '', min: '', sort: 'total', dir: -1, from: '', to: '' }; }
function bmRows() {
  const st = bmState(), q = st.q.trim().toLowerCase(), data = (S.bmData || []);
  let rows = data.filter(r => (st.seg === 'all' || bmSeg(r) === st.seg) && (!st.wp || r.workplace === st.wp) && (!st.min || r.total >= +st.min)
    && (!q || [r.name, r.job_id, r.workplace].some(v => String(v || '').toLowerCase().includes(q))));
  const k = st.sort, d = st.dir;
  const keyf = r => k === 'total' ? +r.total : k === 'name' ? r.name : k === 'job' ? +r.job_id || 0 : k === 'wp' ? r.workplace || '' : bmVal(r, BM_FLAT[+k.slice(1)]);
  rows = rows.slice().sort((a, b) => { const x = keyf(a), y = keyf(b); return (typeof x === 'string' ? x.localeCompare(y, 'ar') : x - y) * d; });
  return rows;
}
function bmTable(rows) {
  const st = bmState(), th = (key, t, cls = '', rs = '') => `<th class="${cls}" ${rs ? 'rowspan="2"' : ''} data-bms="${key}">${esc(t)}${st.sort === key ? (st.dir > 0 ? ' ▲' : ' ▼') : ''}</th>`;
  const tot = BM_FLAT.map(c => rows.reduce((a, r) => a + bmVal(r, c), 0)), grand = rows.reduce((a, r) => a + (+r.total || 0), 0);
  const gh = BM_GROUPS.map(g => `<th colspan="${g.cols.length}" class="bm-g">${esc(g.g)}</th>`).join('') + `<th class="bm-g">أخرى</th>`;
  return `<table class="bm-t"><thead><tr><th rowspan="2" class="c">م</th>${th('job', 'الرقم', '', 1)}${th('name', 'الاسم', 'bm-name', 1)}${th('wp', 'الجهة / السنترال', '', 1)}<th rowspan="2">الحالة</th>${gh}<th rowspan="2" data-bms="total" class="bm-tot">${'الإجمالي' + (st.sort === 'total' ? (st.dir > 0 ? ' ▲' : ' ▼') : '')}</th></tr>
    <tr>${BM_FLAT.map((c, i) => th('c' + i, c.t, 'n')).join('')}</tr></thead>
    <tbody>${rows.map((r, i) => `<tr data-person="${r.person_id}"><td class="c">${numAr(i + 1)}</td><td>${esc(r.job_id)}</td><td class="bm-name">${esc(r.name)}</td><td>${esc(r.workplace || '')}</td><td><span class="pill ${r.state === 'نشط' ? 'ok' : ''}">${esc(r.state || '')}</span></td>${BM_FLAT.map(c => `<td class="n">${bmF(bmVal(r, c), c.cnt)}</td>`).join('')}<td class="n bm-tot"><b>${bmF(r.total)}</b></td></tr>`).join('') || `<tr><td colspan="${6 + BM_FLAT.length}" class="c">لا نتائج مطابقة</td></tr>`}</tbody>
    <tfoot><tr><td colspan="5"><b>الإجمالي (${numAr(rows.length)} عضو)</b></td>${tot.map((v, i) => `<td class="n"><b>${BM_FLAT[i].cnt ? (v ? numAr(v) + ' ' + BM_FLAT[i].cnt : '<span class="bm-z">·</span>') : bmF(v)}</b></td>`).join('')}<td class="n bm-tot"><b>${bmF(grand)}</b></td></tr></tfoot></table>`;
}
function benMatrixView() {
  const st = bmState(), data = S.bmData || [];
  const segCount = k => data.filter(r => k === 'all' || bmSeg(r) === k).length;
  const wps = [...new Set(data.map(r => r.workplace).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ar'));
  const rows = bmRows(), grand = rows.reduce((a, r) => a + (+r.total || 0), 0);
  return `<div class="card" id="bmwrap">
    <div class="row" style="flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:10px"><h2 style="margin:0;flex:1">📊 كشف الدعم والخدمات المقدمة للعاملين</h2>
      <button class="btn sm sec" data-act="bmXls">⬇️ Excel</button><button class="btn sm gold" data-act="bmPrint">🖨️ طباعة (أفقي A4)</button></div>
    <div class="bm-tabs">${BM_SEGS.map(([k, t]) => `<button type="button" class="bm-tab ${st.seg === k ? 'on' : ''}" data-bmseg="${k}">${t} <small>${numAr(segCount(k))}</small></button>`).join('')}</div>
    <div class="bm-filters">
      <label class="bm-f bm-f2"><span>بحث</span><input class="input" id="bmq" placeholder="الاسم / الرقم الوظيفي / الجهة" value="${esc(st.q)}"></label>
      <label class="bm-f"><span>الجهة</span><select class="input" id="bmwp"><option value="">كل الجهات</option>${wps.map(w => `<option ${w === st.wp ? 'selected' : ''}>${esc(w)}</option>`).join('')}</select></label>
      <label class="bm-f"><span>حد أدنى للإجمالي</span><input class="input" id="bmmin" type="number" min="0" placeholder="0" value="${esc(st.min)}"></label>
      <label class="bm-f"><span>من تاريخ</span><input class="input" id="bmfrom" type="date" value="${esc(st.from)}"></label>
      <label class="bm-f"><span>إلى تاريخ</span><input class="input" id="bmto" type="date" value="${esc(st.to)}"></label>
      <div class="bm-f"><span>&nbsp;</span><button class="btn" data-act="bmApply" type="button">تطبيق الفترة</button></div></div>
    <div class="tiles" style="grid-template-columns:repeat(3,1fr);margin-bottom:10px"><div class="tile"><i>👥</i><b id="bmN">${numAr(rows.length)}</b><small>عدد الأعضاء</small></div>
      <div class="tile"><i>💰</i><b id="bmT">${money(grand)}</b><small>إجمالي الدعم (ج.م)</small></div>
      <div class="tile"><i>📈</i><b id="bmA">${rows.length ? money(grand / rows.length) : '٠٫٠٠'}</b><small>متوسط نصيب العضو</small></div></div>
    <div class="bm-scroll" id="bmbody">${bmTable(rows)}</div></div>`;
}
function benMatrixPrintHTML() {
  const rows = bmRows(), st = bmState(), seg = (BM_SEGS.find(x => x[0] === st.seg) || [])[1];
  const tot = BM_FLAT.map(c => rows.reduce((a, r) => a + bmVal(r, c), 0)), grand = rows.reduce((a, r) => a + (+r.total || 0), 0);
  const f = (v, cnt) => !v ? '·' : cnt ? (v === 1 ? '✓' : '✓ ' + numAr(v)) : Number(v).toLocaleString('ar-EG', { maximumFractionDigits: 2 });
  return erpDoc({
    kind: 'كشف الدعم المجمع', code: 'BEN-MTX', refLbl: 'الفئة', refNo: seg || 'الكل',
    title: 'كشف الدعم والخدمات المقدمة للعاملين', sub: `${seg || ''} — ${numAr(rows.length)} عضو${st.from || st.to ? ` — الفترة ${st.from || '…'} إلى ${st.to || '…'}` : ''}`,
    status: `${numAr(rows.length)} عضو`, statusCls: 'ok',
    body: `<table class="ed-tbl bm-pt"><colgroup><col style="width:3%"><col style="width:5%"><col style="width:21%"><col style="width:9%">${BM_FLAT.map(() => '<col style="width:4.3%">').join('')}<col style="width:8.5%"></colgroup>
      <thead><tr><th rowspan="2">م</th><th rowspan="2">الرقم</th><th rowspan="2">الاسم</th><th rowspan="2">الجهة</th>${BM_GROUPS.map(g => `<th colspan="${g.cols.length}">${esc(g.g)}</th>`).join('')}<th rowspan="2">أخرى</th><th rowspan="2">الإجمالي</th></tr><tr>${BM_GROUPS.flatMap(g => g.cols.map(c => `<th>${esc(c[0])}</th>`)).join('')}</tr></thead>
      <tbody>${rows.map((r, i) => `<tr><td>${numAr(i + 1)}</td><td>${esc(r.job_id)}</td><td class="bm-pn">${esc(r.name)}</td><td class="bm-pn">${esc(r.workplace || '')}</td>${BM_FLAT.map(c => `<td>${f(bmVal(r, c), c.cnt)}</td>`).join('')}<td><b>${f(r.total)}</b></td></tr>`).join('')}</tbody>
      <tfoot><tr><th colspan="4">الإجمالي</th>${tot.map((v, i) => `<th>${BM_FLAT[i].cnt ? (v ? numAr(v) : '·') : f(v)}</th>`).join('')}<th>${f(grand)}</th></tr></tfoot></table>`
  });
}
// ───────── كشف أعضاء الجمعية العمومية (نقابة عامة — نشط فقط) — بلا نصاب ولا حضور ─────────
const GA_COLS = [
  ['job', 'الرقم الوظيفي', '7.5%'],
  ['name', 'الاسم', '27.5%'],
  ['nid', 'الرقم القومي', '13.5%'],
  ['wp', 'السنترال / جهة العمل', '12%'],
  ['grade', 'الدرجة', '9.5%'],
  ['gender', 'النوع', '5.5%'],
  ['ret', 'تاريخ المعاش', '9.5%'],
  ['phone', 'الموبايل', '11%']
];
const gaToday = () => todayEg();
const gaPhones = r => r.phone || '';
const gaState = () => (S.gaSt = S.gaSt || { q: '', wp: '', title: '', grade: '', sort: 'job', dir: 1 });
function gaRows() {
  const st = gaState(), q = st.q.trim().toLowerCase();
  const key = { job: r => +r.job_id || 0, name: r => r.full_name || '', gender: r => r.gender || '', wp: r => r.workplace || '', title: r => r.job_title || '', grade: r => r.grade || '', nid: r => r.national_id || '', ret: r => r.retirement_date || '', phone: r => r.phone || '' }[st.sort] || (r => r.full_name || '');
  // احتياط: من بلغ تاريخ معاشه لا يظهر حتى لو لم تُسجَّل حركته بعد
  return (S.gaData || []).filter(r => !(r.retirement_date && r.retirement_date <= gaToday())).filter(r => (!st.wp || r.workplace === st.wp) && (!st.title || r.job_title === st.title) && (!st.grade || r.grade === st.grade)
    && (!q || [r.full_name, r.job_id, r.workplace, r.phone, r.national_id].some(v => String(v || '').toLowerCase().includes(q))))
    .slice().sort((a, b) => { const x = key(a), y = key(b); return (typeof x === 'string' ? x.localeCompare(y, 'ar') : x - y) * st.dir; });
}
function gaTable(rows) {
  const st = gaState(), arrow = k => st.sort === k ? (st.dir > 0 ? ' ▲' : ' ▼') : '';
  return `<table class="bnk-stmt-tbl ga-tbl"><thead><tr><th class="c" style="width:4%">م</th>${GA_COLS.map(([k, t, w]) => `<th data-gas="${k}" style="width:${w};cursor:pointer">${t}${arrow(k)}</th>`).join('')}</tr></thead>
    <tbody>${rows.map((r, i) => `<tr data-person="${r.id}"><td class="c">${numAr(i + 1)}</td><td class="c">${esc(r.job_id || '—')}</td><td class="nm" title="${esc(r.full_name)}"><b>${esc(r.full_name)}</b>${r.board ? ' <span class="pill warn" style="font-size:10.5px">مجلس</span>' : ''}</td><td class="c"><span class="dt">${esc(r.national_id || '—')}</span></td><td>${esc(r.workplace || '—')}</td><td>${esc(r.grade || '—')}</td><td class="c">${esc(r.gender || '—')}</td><td class="c">${r.retirement_date ? dt(r.retirement_date) : '—'}</td><td class="c"><span class="dt">${esc(gaPhones(r) || '—')}</span></td></tr>`).join('')
      || '<tr><td colspan="9" class="c">لا يوجد أعضاء مطابقون</td></tr>'}</tbody></table>`;
}
function gaRosterView() {
  const st = gaState(), all = S.gaData || [], rows = gaRows();
  const uniq = f => [...new Set(all.map(f).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ar'));
  const sel = (id, lbl, list, v) => `<label class="f"><span>${lbl}</span><select class="input" id="${id}"><option value="">الكل</option>${list.map(x => `<option ${x === v ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></label>`;
  return `<div class="card" id="gawrap">
    <div class="row" style="align-items:center;gap:8px;flex-wrap:wrap">
      <h2 style="margin:0;flex:1;min-width:220px">🏛️ كشف أعضاء الجمعية العمومية</h2>
      <span class="pill ok">نقابة عامة · نشط فقط (بدون المعاش والاستقالة)</span>
      <span class="pill">🗓️ آخر تحديث: <b>${S.gaUpd ? dt(S.gaUpd) : '—'}</b>${can('profile.edit') ? ' <button class="btn sm sec" data-act="gaUpdEdit" title="تعديل" style="padding:0 6px">✏️</button>' : ''}</span>
      <button class="btn sm sec" data-act="gaXls">⬇️ Excel</button><button class="btn sm gold" data-act="gaPrint">🖨️ طباعة A4</button>
    </div>
    <div class="ga-filters">
      <label class="f"><span>بحث</span><input class="input" id="gaq" value="${esc(st.q)}" placeholder="الاسم / الرقم الوظيفي / القومي / السنترال / الموبايل"></label>
      ${sel('gawp', 'السنترال / جهة العمل', uniq(r => r.workplace), st.wp)}${sel('gagrade', 'الدرجة', uniq(r => r.grade), st.grade)}
    </div>
    ${gaStatsHTML(rows)}
    <div class="muted" style="margin:6px 0">المعروض: <b id="gaN">${numAr(rows.length)}</b> من ${numAr(all.length)} عضو · اضغط عنوان أي عمود للفرز</div>
    <div class="bnk-stmt-wrap" id="gabody">${gaTable(rows)}</div>
  </div>`;
}
// بيان عددي للجمعية العمومية (نقابة عامة · نشط): الإجمالي، المجلس، النوع، جهة العمل
function gaStats(rows) {
  const by = f => Object.entries(rows.reduce((a, r) => { const k = f(r) || 'غير محدد'; a[k] = (a[k] || 0) + 1; return a; }, {})).sort((a, b) => b[1] - a[1]);
  return { total: rows.length, board: rows.filter(r => r.board).length, male: rows.filter(r => r.gender === 'ذكر').length,
    female: rows.filter(r => r.gender === 'أنثى').length, nog: rows.filter(r => !r.gender).length, wp: by(r => r.workplace) };
}
function gaStatsHTML(rows) {
  const g = gaStats(rows), kpi = (i, v, l, c = '') => `<div class="kpi ${c}"><i>${i}</i><div><b>${v}</b><small>${l}</small></div></div>`;
  return `<div class="ga-stats">
    <div class="kpis">${kpi('🏛️', numAr(g.total), 'عضو جمعية عمومية (نقابة عامة · نشط)', 'ok')}${kpi('⭐', numAr(g.board), 'منهم أعضاء مجلس الإدارة', 'warn')}${kpi('👨', numAr(g.male), 'ذكور')}${kpi('👩', numAr(g.female), 'إناث' + (g.nog ? ` · ${numAr(g.nog)} بلا نوع` : ''))}</div>
    <details class="ga-wp"><summary>📍 التوزيع حسب السنترال / جهة العمل (${numAr(g.wp.length)} جهة)</summary>
      <div class="ga-wp-grid">${g.wp.map(([w, n]) => `<div><span>${esc(w)}</span><b>${numAr(n)}</b><i style="width:${Math.max(4, Math.round(n / (g.wp[0] ? g.wp[0][1] : 1) * 100))}%"></i></div>`).join('')}</div></details></div>`;
}
function gaPrintHTML() {
  const rows = gaRows(), st = gaState(), g = gaStats(rows);
  const flt = [st.wp && `السنترال: ${st.wp}`, st.grade && `الدرجة: ${st.grade}`, st.q && `بحث: ${st.q}`].filter(Boolean).join(' · ');
  const today = todayEg();
  return erpDoc({
    kind: 'كشف رسمي معتمد', code: 'GA-ROSTER', refLbl: 'عدد الأعضاء', refNo: numAr(rows.length), date: today,
    ctrl: [['التنظيم', 'النقابة العامة'], ['الحالة', 'نشط']],
    title: 'كشف أعضاء الجمعية العمومية', sub: `أعضاء النقابة العامة النشطون حتى ${dt(today)}${S.gaUpd ? ' · آخر تحديث للكشف ' + dt(S.gaUpd) : ''}${flt ? ' — ' + esc(flt) : ''} · مرتب بالرقم الوظيفي`,
    status: `${numAr(rows.length)} عضو`, statusCls: 'ok',
    sigCols: govMinutesSigs,
    body: `<div class="ed-kpi4">
        <div class="ed-kpi"><small>إجمالي أعضاء الجمعية العمومية</small><b>${numAr(g.total)} عضو</b></div>
        <div class="ed-kpi amber"><small>منهم أعضاء مجلس الإدارة</small><b>${numAr(g.board)} عضو</b></div>
        <div class="ed-kpi green"><small>ذكور</small><b>${numAr(g.male)}</b></div>
        <div class="ed-kpi rose"><small>إناث</small><b>${numAr(g.female)}</b></div>
      </div>
      <div class="ed-sec">أولاً: التوزيع حسب السنترال / جهة العمل</div>
      <table class="ed-tbl ga-wp-tbl"><thead><tr>${[0, 1, 2].map(() => '<th>السنترال / جهة العمل</th><th class="c" style="width:52px">العدد</th>').join('')}</tr></thead>
        <tbody>${Array.from({ length: Math.ceil(g.wp.length / 3) }, (_, i) => `<tr>${[0, 1, 2].map(k => { const x = g.wp[i * 3 + k]; return x ? `<td>${esc(x[0])}</td><td class="c"><b>${numAr(x[1])}</b></td>` : '<td></td><td></td>'; }).join('')}</tr>`).join('')}</tbody>
        <tfoot><tr><th colspan="5">الإجمالي</th><th class="c">${numAr(g.total)}</th></tr></tfoot></table>
      <div class="ed-sec">ثانياً: الكشف التفصيلي (${numAr(rows.length)} عضو)</div>
      <table class="ed-tbl ga-print"><thead><tr><th class="c" style="width:4%">م</th><th class="c" style="width:8%">الوظيفي</th><th style="width:30.5%">الاسم</th><th class="c" style="width:15.5%">الرقم القومي</th><th style="width:13.5%">جهة العمل</th><th style="width:11%">الدرجة</th><th class="c" style="width:5%">النوع</th><th class="c" style="width:12.5%">الموبايل</th></tr></thead>
      <tbody>${rows.map((r, i) => `<tr><td class="c">${numAr(i + 1)}</td><td class="c"><span dir="ltr"><b>${esc(r.job_id || '—')}</b></span></td><td class="nm"><b>${esc(r.full_name)}</b>${r.board ? ' <small style="color:#b45309">(مجلس)</small>' : ''}</td><td class="c" style="font-family:monospace;letter-spacing:.2px"><span dir="ltr">${esc(r.national_id || '—')}</span></td><td>${esc(r.workplace || '—')}</td><td>${esc(r.grade || '—')}</td><td class="c">${esc(r.gender || '—')}</td><td class="c" style="font-family:monospace"><span dir="ltr">${esc(r.phone || '—')}</span></td></tr>`).join('')}</tbody>
      <tfoot><tr><th colspan="8">إجمالي أعضاء الجمعية العمومية بالكشف: ${numAr(rows.length)} عضو (ذكور ${numAr(g.male)} · إناث ${numAr(g.female)} · منهم ${numAr(g.board)} أعضاء مجلس)</th></tr></tfoot></table>`
  });
}
function bindGA() {
  const w = $('#gawrap'); if (!w) return; const st = gaState();
  const refresh = () => { const rows = gaRows(); $('#gabody').innerHTML = gaTable(rows); $('#gaN').textContent = numAr(rows.length); const sw = w.querySelector('.ga-stats'); if (sw) sw.outerHTML = gaStatsHTML(rows); head(); };
  const head = () => { w.querySelectorAll('[data-gas]').forEach(h => h.onclick = () => { const k = h.dataset.gas; if (st.sort === k) st.dir = -st.dir; else { st.sort = k; st.dir = 1; } refresh(); });
    w.querySelectorAll('tr[data-person]').forEach(tr => tr.ondblclick = () => { location.hash = '#/person/' + tr.dataset.person; }); };
  $('#gaq').oninput = e => { st.q = e.target.value; refresh(); };
  $('#gawp').onchange = e => { st.wp = e.target.value; refresh(); };
  $('#gagrade').onchange = e => { st.grade = e.target.value; refresh(); };
  w.querySelector('[data-act=gaPrint]').onclick = () => printDoc(gaPrintHTML(), { landscape: false });
  w.querySelector('[data-act=gaXls]').onclick = () => xlsxDownload('general-assembly-roster', 'الجمعية العمومية', ['م', 'الرقم الوظيفي', 'الاسم', 'الرقم القومي', 'السنترال / جهة العمل', 'الدرجة', 'النوع', 'تاريخ المعاش', 'الموبايل', 'عضو مجلس'],
    gaRows().map((r, i) => [i + 1, r.job_id || '', r.full_name, r.national_id || '', r.workplace || '', r.grade || '', r.gender || '', r.retirement_date || '', r.phone || '', r.board ? 'نعم' : '']), 'كشف أعضاء الجمعية العمومية — نقابة عامة نشط');
  head();
}
function bindBM() {
  const w = $('#bmwrap'); if (!w) return; const st = bmState();
  const refresh = () => { const rows = bmRows(), g = rows.reduce((a, r) => a + (+r.total || 0), 0);
    $('#bmbody').innerHTML = bmTable(rows); $('#bmN').textContent = numAr(rows.length); $('#bmT').innerHTML = money(g); $('#bmA').innerHTML = rows.length ? money(g / rows.length) : '٠٫٠٠'; bindHead(); };
  const bindHead = () => { w.querySelectorAll('[data-bms]').forEach(h => h.onclick = () => { const k = h.dataset.bms; if (st.sort === k) st.dir = -st.dir; else { st.sort = k; st.dir = k === 'name' || k === 'wp' ? 1 : -1; } refresh(); });
    w.querySelectorAll('tr[data-person]').forEach(tr => tr.ondblclick = () => { location.hash = '#/person/' + tr.dataset.person; }); };
  w.querySelectorAll('[data-bmseg]').forEach(b => b.onclick = () => { st.seg = b.dataset.bmseg; w.querySelectorAll('[data-bmseg]').forEach(x => x.classList.toggle('on', x === b)); refresh(); });
  $('#bmq').oninput = e => { st.q = e.target.value; refresh(); };
  $('#bmwp').onchange = e => { st.wp = e.target.value; refresh(); };
  $('#bmmin').oninput = e => { st.min = e.target.value; refresh(); };
  $('#bmfrom').onchange = e => { st.from = e.target.value; }; $('#bmto').onchange = e => { st.to = e.target.value; };
  w.querySelector('[data-act=bmApply]').onclick = async () => { const r = await call('BEN_MATRIX', { from: st.from, to: st.to }); if (!r.success) return toast(r.message, true); S.bmData = r.rows; render(); };
  w.querySelector('[data-act=bmPrint]').onclick = () => printDoc(benMatrixPrintHTML(), { landscape: true });
  w.querySelector('[data-act=bmXls]').onclick = () => { const rows = bmRows();
    xlsxDownload('benefits-matrix', 'كشف الدعم المجمع', ['م', 'الرقم', 'الاسم', 'الجهة', 'الحالة', 'النقابة', ...BM_FLAT.map(c => c.g + ' - ' + c.t), 'الإجمالي'],
      rows.map((r, i) => [i + 1, r.job_id, r.name, r.workplace || '', r.state || '', r.union_org || '', ...BM_FLAT.map(c => bmVal(r, c)), +r.total || 0]), 'كشف الدعم والخدمات المقدمة للعاملين'); };
  bindHead();
}
function bindGrids() {
  document.querySelectorAll('[data-gq]').forEach(i => i.oninput = () => { const id = i.dataset.gq; S.grid[id].q = i.value;
    document.querySelector(`[data-gb="${id}"]`).innerHTML = gridRows(id); bindPage(true); });
  document.querySelectorAll('[data-gs]').forEach(th => th.onclick = () => { const [id, i] = th.dataset.gs.split(':'), st = S.grid[id];
    if (st.sort === +i) st.dir = -st.dir; else { st.sort = +i; st.dir = 1; } render(); });
  document.querySelectorAll('[data-gx]').forEach(b => b.onclick = () => { const id = b.dataset.gx, g = G[id];
    xlsxDownload(g.o.file || id, String(g.o.title || id).replace(/^[^\p{L}\p{N}]+/u, ''), ['م', ...g.cols.map(c => c.t)],
      gridView(id).map((r, i) => [i + 1, ...g.cols.map(c => { const v = cellRaw(c, r); return c.num ? (+v || 0) : v; })]), String(g.o.title || '').replace(/^[^\p{L}\p{N}]+/u, '')); });
  document.querySelectorAll('[data-gp]').forEach(b => b.onclick = () => printDoc(gridReportHTML(b.dataset.gp), { landscape: gridPrintCols(b.dataset.gp) > 7 }));
}


// ───────── توزيع مزايا نشاط سابق (migration 136) ─────────
const BD_KINDS = ['دعم', 'منحة', 'جائزة', 'بدل', 'إعفاء', 'خصم', 'ميزة عينية'];
function benDistView() {
  const d = S.bd || {}, ev = d.events || [];
  return `<div class="card row"><button class="btn" data-act="bdNew">➕ توزيع نشاط سابق</button>
      <span class="muted" style="flex:1;font-size:13px">سجّل مزايا رحلات وأنشطة نُفّذت سابقاً: تُضاف لسجل كل عضو في «مزاياي» بتاريخ النشاط الحقيقي، بلا قيود محاسبية.</span></div>
    ${grid('bd', [
      { t: 'التاريخ', v: e => dt(e.date), raw: e => e.date },
      { t: 'النشاط', v: e => `<b>${esc(e.title)}</b>${e.decision ? `<br><small class="muted">${esc(e.decision)}</small>` : ''}`, raw: e => e.title },
      { t: 'البند', v: e => `<span class="pill">${esc(e.kind)}</span> ${esc(e.category)}`, raw: e => e.kind + ' — ' + e.category },
      { t: 'المستفيدون', v: e => numAr(e.n), raw: e => e.n },
      { t: 'الإجمالي', v: e => money(e.total), raw: e => e.total },
      { t: 'الحالة', v: e => e.status === 'معتمد' ? '<span class="pill ok">معتمد</span>' : '<span class="pill bad">ملغى</span>', raw: e => e.status },
    ], ev, { title: '🎁 توزيعات الأنشطة السابقة', file: 'past-events', attr: e => `data-bd="${e.id}"`, empty: 'لا توجد توزيعات بعد — ابدأ بـ «➕ توزيع نشاط سابق»' })}`;
}
function bdForm(ev) {
  const cats = (S.bd && S.bd.categories) || [];
  return `<h3>🎁 ${ev ? 'إضافة مستفيدين: ' + esc(ev.title) : 'توزيع مزايا نشاط سابق'}</h3><form id="bdf">
    ${ev ? '' : `<label class="f"><span>اسم النشاط</span><input class="input" name="title" required maxlength="150" placeholder="مثال: رحلة الإسكندرية — صيف 2024"></label>
    <div class="grid2"><label class="f"><span>النوع</span><select class="input" name="kind">${BD_KINDS.map(k => `<option>${k}</option>`).join('')}</select></label>
      <label class="f"><span>البند</span><input class="input" name="category" required list="bdcats" placeholder="دعم رحلة"><datalist id="bdcats">${cats.map(c => `<option value="${esc(c)}">`).join('')}</datalist></label></div>
    <div class="grid2"><label class="f"><span>تاريخ النشاط</span><input class="input" type="date" name="date" required max="${new Date().toISOString().slice(0, 10)}"></label>
      <label class="f"><span>السند (قرار/كشف) — اختياري</span><input class="input" name="decision" maxlength="120"></label></div>`}
    <label class="f"><span>المبلغ الافتراضي لكل عضو (إن لم يُكتب بجوار الرقم)</span><input class="input" name="amount" type="number" min="0" step="0.01" dir="ltr"></label>
    <label class="f"><span>الكشف: سطر لكل عضو — <b>الرقم الوظيفي</b> ثم المبلغ (اختياري) ثم ملاحظة (اختياري). يمكن اللصق من Excel مباشرة.</span>
      <textarea class="input" name="text" rows="7" dir="ltr" placeholder="12345	300	مع مرافق&#10;12346&#10;12347	150"></textarea></label>
    <div id="bdPrev"></div><div id="ferr"></div>
    <div class="acts"><button class="btn sec" type="button" data-act="bdPreview">🔍 معاينة</button><button class="btn" type="submit" disabled>✔️ اعتماد التوزيع</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`;
}
function bindBdForm(ev) {
  const f = $('#bdf'), sub = f.querySelector('[type=submit]'); let rows = null;
  const val = () => formData(f);
  f.querySelector('[name=text]').oninput = () => { rows = null; sub.disabled = true; $('#bdPrev').innerHTML = ''; };
  f.querySelector('[data-act=bdPreview]').onclick = async () => {
    const d = val(); const r = await call('BEN_DIST_PREVIEW', { text: d.text, amount: d.amount, category: ev ? ev.category : d.category, date: ev ? ev.date : d.date, eventId: ev && ev.id });
    if (!r.success) return toast(r.message, true);
    rows = r.rows; const ok = rows.filter(x => !x.error), bad = rows.length - ok.length, warn = ok.filter(x => x.warn).length;
    const tot = ok.reduce((a, x) => a + +x.amount, 0);
    $('#bdPrev').innerHTML = `<div class="row" style="gap:6px;flex-wrap:wrap;margin:6px 0"><span class="pill ok">${numAr(ok.length)} صالح</span>${bad ? `<span class="pill bad">${numAr(bad)} مرفوض</span>` : ''}${warn ? `<span class="pill warn">${numAr(warn)} للتأكد</span>` : ''}<span class="pill">الإجمالي ${money(tot)}</span></div>
      <div class="gtw" style="max-height:300px;overflow:auto"><table class="pm bd-tbl"><thead><tr><th class="num">#</th><th class="num">الرقم</th><th>الاسم</th><th class="num">المبلغ</th><th>ملاحظة</th></tr></thead><tbody>
      ${rows.map(x => `<tr class="${x.error ? 'old' : ''}"><td class="num">${numAr(x.n)}</td><td class="num">${esc(x.job_id)}</td><td>${esc(x.name || '—')}${x.workplace ? `<br><small class="muted">${esc(x.workplace)}</small>` : ''}</td><td class="num">${x.amount != null ? money(x.amount) : '—'}</td>
        <td>${x.error ? `<span class="pill bad">${esc(x.error)}</span>` : x.warn ? `<span class="pill warn">${esc(x.warn)}</span>` : ''} <small>${esc(x.note || '')}</small></td></tr>`).join('')}</tbody></table></div>
      ${bad ? '<div class="muted" style="font-size:12px">الأسطر المرفوضة لن تُسجّل؛ صحّحها في الكشف وأعد المعاينة إن أردت.</div>' : ''}`;
    sub.disabled = !ok.length;
  };
  f.onsubmit = async e => { e.preventDefault(); if (!rows) return;
    const ok = rows.filter(x => !x.error); const d = val();
    if (!confirm(`اعتماد تسجيل ${ok.length} ميزة في سجلات الأعضاء؟`)) return;
    const r = await call('BEN_DIST_POST', { event: ev ? { id: ev.id } : { title: d.title, kind: d.kind, category: d.category, date: d.date, decision: d.decision },
      rows: ok.map(x => ({ personId: x.personId, amount: x.amount, note: x.note })) });
    if (!r.success) { $('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
    closeModal(); toast(`سُجّلت ${numAr(r.inserted)} ميزة ✓${r.skipped ? ` (تخطّي ${numAr(r.skipped)} مكرر)` : ''}`); render(); };
}
async function openBdEvent(ev) {
  const r = await call('BEN_DIST_ROWS', { id: ev.id }); if (!r.success) return toast(r.message, true);
  openModal(`<h3>🎁 ${esc(ev.title)}</h3><div class="muted">${dt(ev.date)} · ${esc(ev.kind)} — ${esc(ev.category)}${ev.decision ? ' · ' + esc(ev.decision) : ''} · بواسطة ${esc(ev.by || '')}</div>
    <div class="row" style="gap:6px;margin:8px 0"><span class="pill">${numAr(ev.n)} مستفيد</span><span class="pill">${money(ev.total)}</span><span style="flex:1"></span>
      ${ev.status === 'معتمد' ? '<button class="btn sm" data-act="bdMore">➕ إضافة مستفيدين</button><button class="btn sm bad" data-act="bdCancel">إلغاء التوزيع</button>' : '<span class="pill bad">ملغى</span>'}</div>
    <div class="gtw" style="max-height:420px;overflow:auto"><table class="pm bd-tbl"><thead><tr><th class="num">الرقم</th><th>الاسم</th><th>جهة العمل</th><th class="num">المبلغ</th><th>ملاحظة</th></tr></thead><tbody>
    ${r.rows.map(x => `<tr class="${x.status === 'ملغاة' ? 'old' : ''}"><td class="num">${esc(x.job_id || '')}</td><td>${esc(x.name)}</td><td>${esc(x.workplace || '')}</td><td class="num">${money(x.amount)}</td><td>${esc(x.notes || '')}</td></tr>`).join('')}</tbody></table></div>`, m => {
    const more = m.querySelector('[data-act=bdMore]'); if (more) more.onclick = () => openModal(bdForm(ev), () => bindBdForm(ev));
    const c = m.querySelector('[data-act=bdCancel]'); if (c) c.onclick = async () => { const reason = prompt('سبب إلغاء التوزيع كله (يُلغى من سجلات كل المستفيدين):'); if (!reason) return;
      const x = await call('BEN_DIST_CANCEL', { id: ev.id, reason }); if (!x.success) return toast(x.message, true); closeModal(); toast('أُلغي التوزيع'); render(); };
  });
}
