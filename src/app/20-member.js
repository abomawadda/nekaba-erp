// ───────── ملخص العضو ─────────

// ───────── بوابة العضو المؤسسية (المرحلة 36) ─────────
// ───────── تطبيق العضو ─────────
const MEMBER_SERVICES = [
  { i: '📶', b: 'الإنترنت والموبايل', s: 'الإنترنت المنزلي وWE Gold وWE Business', href: '#/telecom', key: 'telecom' },
  { i: '🎁', b: 'الرعاية الاجتماعية', s: 'زواج ووفاة — من الشركة والنقابة', href: '#/grants', key: 'grants' },
  { i: '🩺', b: 'الرعاية الطبية', s: 'الدليل الطبي وبطاقتك الطبية والأقرب إليك', href: '#/medical', key: 'medical' },
  { i: '🚌', b: 'الأنشطة والرحلات', s: 'احجز لك ولأسرتك', href: '#/trips', key: 'trips' },
  { i: '🎫', b: 'حجوزاتي', s: 'متابعة الحجز والسداد', href: '#/mytrips', key: 'mytrips' },
  { i: '🏖️', b: 'المصايف', s: 'قدّم على المصيف وتابع الفوج', href: '#/summer', key: 'summer' },
  { i: '📱', b: 'حجز الأجهزة', s: 'موبايلات وأجهزة بالتقسيط', href: '#/devices', key: 'devices' },
  { i: '🏛️', b: 'مجلسك', s: 'تعرّف على مجلس الإدارة وراسله', href: '#/council', key: 'council' },
  { i: '🕋', b: 'العمرة والحج', s: 'البرامج والأسعار وحساب القسط', href: '#/umrah', key: 'umrah' },
  { i: '📚', b: 'حجز الكتب', s: 'الكتب الخارجية للأولاد بالتقسيط', href: C.BOOKS_URL, ext: true, sso: true, key: 'books' },
];
const svcTile = t => `<a class="qa" href="${esc(t.href)}" ${t.ext ? 'target="_blank" rel="noopener"' : ''}${t.sso ? ' data-books-sso' : ''}><span class="qa-ic">${t.i}</span><b>${esc(t.b)}</b>${t.s ? `<small>${esc(t.s)}</small>` : ''}</a>`;
function trackItem(x) {
  const st = x.stages || [], idx = Math.max(0, +x.idx || 0), pct = st.length > 1 ? Math.round((idx / (st.length - 1)) * 100) : 100;
  return `<a class="trk" href="${esc(x.mylink || '#/myrequests')}"><div class="trk-hd"><span class="trk-ic">${x.icon || '📄'}</span><div style="flex:1;min-width:0"><b>${esc(x.module || x.title || 'طلب')}</b>
      <small class="muted">${[x.ref, x.actor ? 'عند: ' + x.actor : ''].filter(Boolean).map(esc).join(' · ')}</small></div><span class="pill ${pct >= 100 ? 'ok' : 'warn'}">${esc(x.status || st[idx] || '')}</span></div>
    <div class="trk-bar"><i style="width:${pct}%"></i></div>
    <div class="trk-steps">${st.map((t, k) => `<span class="${k < idx ? 'done' : k === idx ? 'cur' : ''}">${esc(t)}</span>`).join('')}</div></a>`;
}
// ── الترقيات: المستوفون للمدة البينية (في الانتظار) + المعتمدون للدرجات (بعد الاعتماد) + تصدير PDF / PNG (مقسّمة لصفحات) / XLSX ──
// ── بطاقة تهنئة العضو عند اعتماد ترقيته (تظهر في الرئيسية + حفظها صورة للمشاركة) ──
function promoCongratsCard(p, pm) {
  const w = pm.won, name = nameTokens(p.full_name).join(' ');
  const meta = [w.eff ? `<span><i>سريان الدرجة</i><b>${dt(w.eff)}</b></span>` : '',
    w.dec_no ? `<span><i>الأمر الإداري</i><b>رقم ${esc(w.dec_no)}</b></span>` : '',
    w.dec_date ? `<span><i>تاريخ الأمر</i><b>${dt(w.dec_date)}</b></span>` : ''].join('');
  return `<div class="pcg" role="region" aria-label="تهنئة بالترقية">
    <div class="pcg-conf" aria-hidden="true">${Array.from({ length: 14 }, (_, i) => `<i style="--i:${i}"></i>`).join('')}</div>
    <div class="pcg-top"><img src="img/logo-union.png" alt=""><small>${esc(C.ORG_NAME)}</small></div>
    <div class="pcg-k">ألف مبروك</div>
    <h3 class="pcg-name${name.length > 24 ? ' long' : ''}">${esc(name)}</h3>
    <p class="pcg-msg">تتقدّم النقابة بخالص التهنئة بمناسبة صدور قرار ترقيتك إلى</p>
    <div class="pcg-grade"><span>الدرجة</span>${esc(w.to)}</div>
    ${meta ? `<div class="pcg-meta">${meta}</div>` : ''}
    <p class="pcg-wish">متمنّين لك دوام التوفيق والمزيد من النجاح</p>
    <div class="pcg-foot"><small>${esc((pm.round && pm.round.title) || 'حركة الترقيات')}</small>
      <button class="btn sm" data-act="promoCardSave">📥 حفظ البطاقة صورة</button></div>
  </div>`;
}
async function promoCardPNG() {
  const pm = S.promo || {}, w = pm.won; if (!w) return;
  const p = S.me.profile.person, name = nameTokens(p.full_name).join(' ');
  try { await Promise.all(['700 60px "Readex Pro"', '600 30px "IBM Plex Sans Arabic"'].map(f => document.fonts.load(f))); await document.fonts.ready; } catch (e) {}
  const W = 1080, H = 1350, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const c = cv.getContext('2d'); c.direction = 'rtl'; c.textAlign = 'center';
  const g = c.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#2e1650'); g.addColorStop(.55, '#46256b'); g.addColorStop(1, '#7c4bb6');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  const cols = ['#f9b224', '#ffd76a', '#ffffff', '#c9a7ff', '#ff8fb1'];
  for (let i = 0; i < 90; i++) { const x = (i * 137.5) % W, y = (i * 89.3) % (H * .42); c.save(); c.translate(x, y); c.rotate(i); c.globalAlpha = .55; c.fillStyle = cols[i % 5]; c.fillRect(-7, -3, 14, 6); c.restore(); }
  c.strokeStyle = '#f9b224'; c.lineWidth = 6; c.strokeRect(40, 40, W - 80, H - 80); c.lineWidth = 1.5; c.strokeRect(58, 58, W - 116, H - 116);
  const logo = await new Promise(r => { const im = new Image(); im.onload = () => r(im); im.onerror = () => r(null); im.src = 'img/logo-union.png'; });
  if (logo) { c.save(); c.beginPath(); c.arc(W / 2, 200, 82, 0, 7); c.fillStyle = '#fff'; c.fill(); c.clip(); c.drawImage(logo, W / 2 - 70, 130, 140, 140); c.restore(); }
  const T = (t, y, font, col) => { c.font = font; c.fillStyle = col; c.fillText(t, W / 2, y); };
  T(C.ORG_NAME, 330, '500 34px "IBM Plex Sans Arabic", Cairo', '#e9dcff');
  T('ألف مبروك', 470, '700 104px "Readex Pro", Cairo', '#f9b224');
  { let fs = 64; c.font = `700 ${fs}px "Readex Pro", Cairo`; while (fs > 34 && c.measureText(name).width > W - 200) { fs -= 2; c.font = `700 ${fs}px "Readex Pro", Cairo`; } T(name, 590, c.font, '#fff'); }   // الاسم كاملاً مع تصغير الخط ليتسع
  T('تتقدّم النقابة بخالص التهنئة بمناسبة صدور قرار ترقيتك إلى', 680, '500 34px "IBM Plex Sans Arabic", Cairo', '#e9dcff');
  c.fillStyle = 'rgba(249,178,36,.14)'; c.strokeStyle = '#f9b224'; c.lineWidth = 3;
  c.beginPath(); c.roundRect(170, 720, W - 340, 150, 36); c.fill(); c.stroke();
  T('الدرجة', 770, '500 30px "IBM Plex Sans Arabic", Cairo', '#ffd76a'); T(w.to, 840, '700 62px "Readex Pro", Cairo', '#fff');
  const meta = [w.eff && 'اعتباراً من ' + fmtDate(w.eff), w.dec_no && 'أمر إداري رقم ' + w.dec_no, w.dec_date && 'بتاريخ ' + fmtDate(w.dec_date)].filter(Boolean).join('  ·  ');
  if (meta) T(meta, 950, '500 32px "IBM Plex Sans Arabic", Cairo', '#fff');
  T('متمنّين لك دوام التوفيق والمزيد من النجاح', 1060, '600 38px "IBM Plex Sans Arabic", Cairo', '#ffd76a');
  T((pm.round && pm.round.title) || 'حركة الترقيات', 1200, '400 28px "IBM Plex Sans Arabic", Cairo', '#cdb8ee');
  cv.toBlob(async b => {
    const file = new File([b], 'promotion-congrats.png', { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file], title: 'ألف مبروك الترقية' }); return; } catch (e) { if (e.name === 'AbortError') return; } }
    const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }, 'image/png');
}
// اختصارات الرئيسية، مع إبقاء قائمة الخدمات الكاملة مستقلة.
const HOME_QUICK = [
  ['hall','المجلس','#/council','تعرّف على مجلس الإدارة وراسله'],
  ['gift','الرعاية الاجتماعية','#/grants','زواج ووفاة — من الشركة والنقابة'],
  ['heart','الرعاية الطبية','#/medical','الدليل وبطاقتك الطبية'],
  ['bus','الرحلات','#/trips','احجز لك ولأسرتك'],
  ['wifi','الإنترنت والموبايل','#/telecom','الإنترنت المنزلي وWE Gold وWE Business'],
  ['phone','حجز الأجهزة','#/devices','موبايلات وأجهزة بالتقسيط'],
  ['book','حجز الكتب','#','كتب الأولاد بالتقسيط'],
  ['rise','الترقيات','#/mypromo','درجتك وحركة الترقيات']
];
function hmQuickA([icon, label, href, hint]) {
  const text = `<i class="hq-${icon}">${uiIcon(icon)}</i><span>${label}<small>${hint}</small></span>`;
  return `<a href="${href}"${icon === 'book' ? ' data-books-sso' : ''}>${text}</a>`;
}
const hmN = v => Number(v || 0).toLocaleString('ar-EG', { useGrouping: false });
// قائمة «بياناتي» من الرئيسية: بطاقتي + أقسام ملفي + أسرتي
function hmMineSheet() {
  const c = (S.me.profile || {}).pcomp || {}, row = (h, i, t, sub) => `<a class="hm-mr" href="${h}" data-close><i>${i}</i><span><b>${t}</b>${sub ? `<small>${sub}</small>` : ''}</span><em>‹</em></a>`;
  openModal(`<h3>🪪 بياناتي</h3>
    <div class="hm-ml">${row('#/card', '💳', 'بطاقتي', 'بطاقة العضوية الرقمية برمز QR')}</div>
    <div class="hm-mh">بياناتي${c.pct != null ? ` <small>اكتمال الملف ${hmN(c.pct)}%</small>` : ''}</div>
    <div class="hm-ml">${row('#/profile/personal', '👤', 'البيانات الشخصية')}${row('#/profile/contact', '📞', 'التواصل والعنوان')}${row('#/profile/job', '💼', 'بيانات العمل')}${row('#/profile/edu', '🎓', 'المؤهلات والخبرات')}${row('#/profile/hq', '🏅', 'المؤهلات الأعلى')}${row('#/profile/health', '🩺', 'الصحة والطوارئ')}</div>
    <div class="hm-ml">${row('#/family', '👨‍👩‍👧', 'أسرتي', `${hmN(((S.me.profile || {}).family || []).length)} من أفراد الأسرة`)}</div>`, null, 'hm-sheet');
}
// عنصر «خلي بالك»: رابط، أو زر إجراء (تفعيل الإشعارات / التثبيت)
const hmWItem = w => { const in_ = `<i>${w[1]}</i><span><b>${esc(w[2])}</b>${w[3] ? `<small>${esc(w[3])}</small>` : ''}</span><em>‹</em>`;
  return w[5] ? `<button type="button" class="hm-w ${w[0]}" data-act="${w[5]}">${in_}</button>` : `<a class="hm-w ${w[0]}" href="${esc(w[4])}">${in_}</a>`; };
const hmGreet = () => { const h = new Date().getHours(); return h < 12 ? 'صباح الخير' : h < 17 ? 'نهارك سعيد' : 'مساء الخير'; };
function hmWaiting(pr) {
  const L = [], c = pr.pcomp || pr.completeness || {}, of = S.homeDvb || [], bv = S.homeBv, rt = S.homeRet, pm = S.promo || {};
  if (bv && +bv.pending > 0) L.push(['r', '🗳️', `تصويت المجلس: ${hmN(bv.pending)} بند مستني صوتك`, 'صوّت قبل ما التصويت يقفل', '#/boardvote']);
  of.forEach(f => (f.mine || []).forEach(m => { if (m.status === 'جاهز للاستلام') L.push(['b', '📦', 'جهازك جاهز للاستلام', dvbName(m.item), '#/mytrips']); }));
  const unread = +(S.ntf || {}).unread || 0; if (unread) L.push(['v', '🔔', `${hmN(unread)} ${unread === 1 ? 'إشعار جديد' : 'إشعارات جديدة'}`, 'اضغط للعرض', '#/notifications']);
  (S.homePolls || []).filter(p => p.isOpen && !(p.myVote || []).length).slice(0, 1).forEach(p => L.push(['g', '🗳️', 'استطلاع مفتوح', p.title, '#/polls']));
  of.filter(f => f.status === 'مفتوح للحجز').slice(0, 1).forEach(f => L.push(['y', '🛍️', 'حجز الأجهزة مفتوح', f.title, '#/devices']));
  if (rt && rt.window && rt.state !== 'معاش' && +rt.days > 0) L.push(['y', '🎖️', `خدمات المعاش — فاضل ${retLeft(rt.days)}`, `معاشك يوم ${retD(rt.ret_date)} · جهّز مستنداتك`, '#/myretire']);
  if (!pm.won && pm.me) L.push(['g', '📈', `مستوفٍ لدرجة «${pm.me.next}»`, 'في انتظار صدور قرار حركة الترقيات', '#/mypromo']);
  const pct = c.pct ?? c.percent;
  if (pct != null && pct < 100) L.push(['r', '🪪', `أكمل ملفك (${hmN(pct)}%)`, (c.missing || []).slice(0, 2).map(m => m.label || m).join('، '), '#/profile']);
  // تفعيل الإشعارات والتثبيت على الهاتف: يظهران في «خلي بالك» حتى يتمّا على هذا الجهاز
  const ps = S.pushSt;
  if (ps === 'off') L.push(['b', '🔔', 'فعّل الإشعارات على هاتفك', 'تذكير الرحلة وجاهزية الجهاز وردّ المنحة حتى والتطبيق مقفول', '', 'pushOn']);
  else if (ps === 'denied') L.push(['r', '🔕', 'الإشعارات مقفولة من المتصفح', 'اضغط لمعرفة طريقة تفعيلها', '', 'pushHelp']);
  else if (ps === 'ios') L.push(['b', '🔔', 'فعّل الإشعارات على الآيفون', 'ثبّت التطبيق على الشاشة الرئيسية أولاً ثم فعّلها', '', 'install']);
  if (!installed()) L.push(['g', '📲', 'ثبّت التطبيق على هاتفك', 'يفتح من أيقونة على الشاشة زي أي تطبيق', '', 'install']);
  return L;
}
// «أدواتك»: اختصارات الأدوار (عضو مجلس / مشرف رحلة / مسئول قسم) في شريط واحد بدل بطاقات متكدسة
function hmTools() {
  const T = [];
  if (isBoardToday()) T.push(['#/myboard', '🏛️', 'مجلس الإدارة', 'اجتماعاتك وقراراتك']);
  if (S.me.profile && S.me.profile.boardRoleToday) T.push(['#/boardreport', '📊', 'التقرير الشهري', 'للمجلس']);
  (S.homeSup || []).forEach(t => T.push([`#/checkin/${t.id}`, '📷', 'تفقد الحضور', `${t.title} · ${numAr(t.present)}/${numAr(t.people)}`]));
  const tasks = ((S.ntf || {}).tasks || []).reduce((a, t) => a + +t.count, 0);
  sectionPages().forEach(n => T.push([n[0], n[1], n[2], n[0] === '#/inbox' && tasks ? `${numAr(tasks)} مهمة تنتظرك` : 'إدارة القسم']));
  if (!T.length) return '';
  return `<div class="m-sec"><div class="m-sec-hd"><h3>أدواتك</h3>${sectionPages().length ? `<small class="muted">${esc(secTitle())}</small>` : ''}</div>
    <div class="hm-tools">${T.map(t => `<a href="${esc(t[0])}"><i>${t[1]}</i><span><b>${esc(t[2])}</b><small>${esc(t[3])}</small></span></a>`).join('')}</div></div>`;
}
function hmNewsDate(n) {
  const d = new Date(n.published_at);
  return !n.published_at || isNaN(d) ? '' : d.toLocaleDateString('ar-EG', {day:'numeric', month:'long', year:'numeric', timeZone:'Africa/Cairo'});
}
function hmNewsMeta(n) {
  return `<span class="hn-meta"><strong>${esc(n.category || 'خبر')}</strong>${n.pinned ? '<small>مثبّت</small>' : ''}<time>${hmNewsDate(n)}</time></span>`;
}
function hmNews() {
  const items = S.homeNews || [];
  const empty = S.homeNews == null ? 'تعذّر تحميل الأخبار الآن' : 'هنا هتلاقي آخر أخبار النقابة ومواعيد الفعاليات';
  return `<section class="m-sec hn"><div class="m-sec-hd"><h3>أخبار النقابة</h3><a href="#/news">كل الأخبار ‹</a></div>
    <div class="hn-list">${items.map((n,i) => `<button type="button" data-hnews="${i}" aria-haspopup="dialog">
      <span class="hn-copy">${hmNewsMeta(n)}<b>${esc(n.title)}</b>${!i && n.body ? `<span class="hn-body">${esc(n.body)}</span>` : ''}</span>
      <i>${uiIcon(!i ? 'news' : 'left')}</i></button>`).join('') ||
      `<a class="hn-empty" href="#/news">${uiIcon('news')}<span>${empty}</span></a>`}</div></section>`;
}
function hmBenefit(ms) {
  if (ms?.ben === 0) {
    const note = ms.first ? 'لسه ما شاركتش في فعالياتنا؟' : 'فيه دايمًا فرصة جديدة للاستفادة';
    return `<a class="hm-ben hm-invite" href="#/trips">${uiIcon('cal')}<span>${note}<small>تنورنا في الأنشطة القادمة 💛</small></span><em>شوف المتاح ‹</em></a>`;
  }
  const amount = ms?.ben == null ? '' : `<b><bdi>${ms.ben.toLocaleString('ar-EG',{maximumFractionDigits:2})}</bdi> <small>جنيه</small></b>`;
  return `<a class="hm-ben" href="#/wallet">${uiIcon('gift')}<span>شوف استفادتك من النقابة</span>${amount}<em>‹</em></a>`;
}
const hmDate = () => { try { return new Date().toLocaleDateString('ar-EG', { weekday: 'long', day: 'numeric', month: 'long' }); } catch (_) { return ''; } };
function homeView() {
  const pr = S.me.profile, p = pr.person;
  const open = (S.homeTrack || []).filter(x => !/^#\/(tickets|summer|occasions|wallet)\b/.test(x.mylink || "") && +x.idx >= 0 && +x.idx < (x.stages || []).length - 1);
  const pm = S.promo || {};
  const bd = (pr.board || []).find(x => !x.to_date), W = hmWaiting(pr).filter(w => !isRetMember() || !/^#\/(polls|devices|mypromo|telecom|grants)/.test(w[4] || ''));
  return `<div class="hm-hd hm2">
      <div class="hm-top"><a class="hm-av" href="#/profile" aria-label="ملفي">${photoImg(p)}</a>
        <div class="hm-hi"><small>${hmGreet()} 👋</small><span class="hm-date">${esc(hmDate())}</span></div>
        <div class="hm-side"><div class="hm-btns"><a class="hm-card" href="#/card" aria-label="بطاقتي"><i>💳</i><small>بطاقتي</small></a><button type="button" class="hm-card" data-act="hmMine" aria-label="بياناتي"><i>🪪</i><small>بياناتي</small></button></div>
          ${p.member_state ? `<span class="hm-st${/نشط|عامل/.test(p.member_state) ? ' ok' : ''}">● ${esc(p.member_state)}</span>` : ''}</div></div>
      <div class="hm-id"><b class="hm-nm${String(p.full_name || '').length > 30 ? ' long' : ''}">${esc(String(p.full_name || '').trim())}</b>
        <div class="hm-tags">
          <span class="hm-number">رقم <bdi>${esc(p.job_id || '—')}</bdi></span>
          ${typeof pr.eligibleToday === 'boolean'
            ? `<b class="${pr.eligibleToday ? 'eligible' : 'ineligible'}">${pr.eligibleToday ? 'مستحق للدعم' : 'غير مستحق للدعم'}</b>`
            : '<b>الاستحقاق غير متاح</b>'}
          ${bd ? `<span class="gold">⭐ ${esc(bd.role)}</span>` : ''}
        </div>
        <div class="hm-job">
          ${p.workplace ? `<span title="جهة العمل">${uiIcon('pin')}${esc(p.workplace)}</span>` : ''}
          ${p.grade ? `<span title="الدرجة الوظيفية">${uiIcon('case')}${esc(p.grade)}</span>` : ''}
          <span class="hm-union" title="نوع النقابة">${uiIcon('hall')}${esc(p.union_org || 'نوع النقابة غير مسجّل')}</span>
        </div>
        ${hmBenefit(S.mySum)}</div></div>
    ${pm.won ? promoCongratsCard(p, pm) : ''}
    <div class="m-sec"><div class="m-sec-hd"><h3>خلي بالك</h3>${W.length ? `<span class="hm-cnt">${hmN(W.length)}</span>` : ''}</div>
      ${W.length ? `<div class="hm-wait${S.hmAll ? '' : ' cap'}">${W.map(hmWItem).join('')}</div>${W.length > 2 ? `<button type="button" class="hm-more" data-act="hmAll" aria-expanded="${!!S.hmAll}">${S.hmAll ? 'عرض أقل' : `عرض باقي التنبيهات (${hmN(W.length - 2)})`}</button>` : ''}`
        : '<div class="hm-ok"><i>✓</i><span><b>لا توجد تنبيهات حالياً</b><small>أول ما يجد جديد هيظهر هنا</small></span></div>'}</div>
    ${hmTools()}
    <div class="m-sec"><div class="m-sec-hd"><h3>الخدمات</h3><a href="#/services">الكل ‹</a></div><div class="hm-quick">${(isRetMember() ? RET_QUICK : HOME_QUICK).map(hmQuickA).join('')}</div></div>
    <a class="pj-entry" href="#/umrah"><b>العمرة والحج</b><span>البرامج والأسعار وحساب القسط ‹</span></a>
    ${hmNews()}
    ${open.length ? `<div class="m-sec"><div class="m-sec-hd"><h3>طلباتك الجارية <span class="hm-cnt">${hmN(open.length)}</span></h3><a href="#/myrequests">الكل ‹</a></div>${open.slice(0, 2).map(trackItem).join('')}</div>` : ''}`;
}
// صفحة «الترقيات» للعضو: درجته الحالية + موقفه من الحركة المعلنة (لا يظهر إلا ما يخصه)
function myPromoView() {
  const pr = S.me.profile, p = pr.person, pm = S.promo || {};
  const gp = (pr.periods || []).find(x => x.field === 'grade' && !x.to_date);
  const st = pm.won ? promoCongratsCard(p, pm)
    : pm.me ? `<div class="promo-box">⏳ <div><b>أنت مستوفٍ للمدة البينية لدرجة «${esc(pm.me.next)}»</b><small>${esc(pm.round.title)} — في انتظار صدور قرار الحركة</small></div></div>`
    : `<div class="m-empty"><span>📈</span><b>لا توجد حركة ترقيات تخصك حالياً</b><small>أول ما تكون مستوفياً لدرجة جديدة أو يصدر قرار بترقيتك هيظهر هنا</small></div>`;
  return `<div class="m-sec"><div class="m-sec-hd"><h3>درجتي الحالية</h3></div>
      <div class="card"><div class="ma-kv"><span>الدرجة</span><b>${esc(p.grade || '—')}</b></div>${gp ? `<div class="ma-kv"><span>منذ</span><b>${dt(gp.from_date)}</b></div>` : ''}</div></div>
    <div class="m-sec"><div class="m-sec-hd"><h3>موقفي من الترقيات</h3></div>${st}</div>`;
}
function servicesView() {
  return `<div class="m-sec"><div class="m-sec-hd"><h3>الخدمات النقابية</h3></div><div class="qa-grid qa-full">${(isRetMember() ? [...MEMBER_SERVICES.filter(t => RET_SVC.includes(t.key)), ...RET_EXTRA] : MEMBER_SERVICES).map(svcTile).join('')}</div></div>`;
}
function moreView() {
  const row = (href, ic, t, sub, act) => act ? `<button type="button" class="m-row" data-act="${act}"><span>${ic}</span><div><b>${t}</b>${sub ? `<small>${sub}</small>` : ''}</div><i>‹</i></button>`
    : `<a class="m-row" href="${href}"><span>${ic}</span><div><b>${t}</b>${sub ? `<small>${sub}</small>` : ''}</div><i>‹</i></a>`;
  const sec = sectionPages();
  return `${sec.length ? `<div class="m-list"><div class="m-list-hd">🛠️ ${esc(secTitle())}</div>${sec.map(n => row(n[0], n[1], n[2])).join('')}</div>` : ''}<div class="m-list"><div class="m-list-hd">حسابي</div>
      ${row('#/wallet', '👛', 'محفظة مزاياي', 'كل ما قدمته لك النقابة على مر السنين')}${row('#/card', '💳', 'بطاقة العضوية الرقمية', 'اعرضها أو اطبعها برمز QR')}${row('#/profile', '🪪', 'ملفي الشخصي')}${row('#/family', '👨‍👩‍👧', 'أسرتي')}${row('#/mybenefits', '🤝', 'النقابة جنبك', 'كل ما قدمته لك النقابة')}</div>
    <div class="m-list"><div class="m-list-hd">المستندات</div>
      ${row('', '📜', 'إفادة عضوية نقابية', 'معاينة وطباعة بـ QR', 'prtMemberCert')}${row('', '🧾', 'كشف المزايا المعتمد', 'المنح والدعم والتوفير', 'prtMemberBen')}</div>
    <div class="m-list"><div class="m-list-hd">التواصل والدعم</div>
      ${isBoardToday() ? row('#/myboard', '🏛️', 'مجلس الإدارة', 'اجتماعاتك وقراراتك وحضورك ومستحقاتك') : ''}${row('#/occasions', '🎈', 'المناسبات والتهاني', 'أفراح الزملاء وأحزانهم')}${row('#/notifications', '🔔', 'الإشعارات')}${row('#/calendar', '📅', 'التقويم')}${isRetMember() ? '' : row('#/polls', '🗳️', 'استطلاعات الرأي', 'شارك برأيك في قرارات النقابة')}${isRetMember() || (S.homeRet && S.homeRet.window) ? row('#/myretire', '🎖️', 'خدمات المعاش', 'موعد معاشك والمستندات ومزاياك بعد المعاش') : ''}${S.me.profile && S.me.profile.boardRoleToday ? row('#/boardreport', '📊', 'تقرير المجلس الشهري', 'لأعضاء المجلس: الإيرادات والمصروفات والمزايا') + row('#/boardvote', '🗳️', 'التصويت الإلكتروني للمجلس', 'صوّت على بنود الجلسة ووقّع المحضر') : ''}${row('#/news', '📰', 'أخبار النقابة')}${row('#/tickets', '💬', 'الشكاوى والمقترحات', 'تواصل مع اللجنة النقابية')}${row('#/help', '❓', 'المساعدة')}</div>
    <div class="m-list">${isStandalone() ? '' : row('', '📲', 'تثبيت المنصة على الموبايل', installed() ? 'مثبّتة على هذا الجهاز ✓' : 'افتحها من أيقونة زي أي تطبيق', 'install')}${row('#/account', '⚙️', 'إعدادات الحساب')}${S.kind === 'staff' && !isOfficer() ? row('', '🏢', 'العودة للوحة الإدارة', '', 'viewSwitch') : ''}${row('', ICO_OUT, 'تسجيل الخروج', '', 'logout')}</div>`;
}
function memberCertHTML(pr) {
  const p = (pr && pr.person) || {};
  const today = todayEg();
  const elig = pr && pr.eligibleToday;
  return erpDoc({
    compact: true,
    kind: 'إفادة عضوية رسمية', code: 'CERT',
    refLbl: 'الرقم الوظيفي', refNo: p.job_id || '—', date: today,
    ctrl: [['التنظيم النقابي', p.union_org || '—'], ['حالة العضوية', p.member_state || '—']],
    title: 'إفادة قيد وعضوية نقابية رسمية',
    sub: 'صادرة آلياً من سجل العضوية المعتمد باللجنة النقابية',
    status: elig ? 'عضوية سارية — مستحق الدعم' : (p.member_state || 'مقيّد'),
    statusCls: elig ? 'ok' : 'warn',
    body: `<div class="ed-box gold" style="font-size:14px;line-height:2;padding:14px 16px">
        تشهد <b>${esc(C.ORG_NAME)}</b> بأن السيد/ <b>${esc(p.full_name || '—')}</b>، الحامل للرقم الوظيفي (<b>${esc(p.job_id || '—')}</b>)،
        ${p.national_id ? `والرقم القومي (<b>${esc(p.national_id)}</b>)،` : ''}
        مقيّد بسجلات اللجنة النقابية وفق البيانات الموضحة أدناه، وقد أُعطيت له هذه الإفادة بناءً على طلبه لتقديمها لمن يهمه الأمر دون أدنى مسئولية مالية على اللجنة.
      </div>`
      + edGrid([
        [6, 'الاسم الرباعي', `<b>${esc(p.full_name || '—')}</b>`],
        [3, 'الرقم الوظيفي', `<b>${esc(p.job_id || '—')}</b>`],
        [3, 'الرقم القومي', esc(p.national_id || '—')],
        [6, 'جهة العمل الحالية', esc(p.workplace || '—')],
        [3, 'الوظيفة / الدرجة', esc([p.job_title, p.grade].filter(Boolean).join(' — ') || '—')],
        [3, 'تاريخ التعيين', p.hire_date ? dt(p.hire_date) : '—'],
        [4, 'التنظيم النقابي', `<b>${esc(p.union_org || '—')}</b>`],
        [4, 'حالة القيد الحالية', `<b>${esc(p.member_state || '—')}</b>`],
        [4, 'الاستحقاق للدعم النقابي', elig ? '<b class="ed-in">مستحق للدعم والمنح ✓</b>' : 'غير مستحق حالياً'],
      ])
      + `<div class="ed-box">يُمكن التحقق من صحة وسريان هذه الإفادة عبر مسح رمز الاستجابة السريعة (QR) المطبوع بأعلى المستند أو مراجعة إدارة العضوية باللجنة.</div>`
  });
}

// ترتيب منطقي للاستفادات: التاريخ ثم رقم الشيك/المستند ثم الوصف بترتيب رقمي طبيعي («اجتماع 30» قبل «اجتماع 31»)
const _natColl = new Intl.Collator('ar', { numeric: true, sensitivity: 'base' });
function sortBenefits(items, dir) {
  const k = dir === 'asc' ? 1 : -1;
  const d = x => String(x.benefit_date || x.date || '');
  const chq = x => String(x.basis || '').replace(/[^0-9]/g, '');
  const txt = x => [x.category, x.description, x.notes].filter(Boolean).join(' ');
  return [...(items || [])].sort((a, b) =>
    k * (d(a).localeCompare(d(b)) || _natColl.compare(chq(a), chq(b))) || _natColl.compare(txt(a), txt(b)));   // داخل نفس التاريخ: ترتيب أبجدي ثابت (جلسات ثم ضيافة)
}

function memberBenefitsPrintHTML(pr, ben) {
  const p = (pr && pr.person) || {}, items = sortBenefits((ben && ben.items) || [], 'asc');
  const tot = +((ben && ben.total) || 0);
  const rows = items.map((x, i) => `<tr>
    <td class="c">${numAr(i + 1)}</td>
    <td class="c" style="white-space:nowrap">${dt(x.benefit_date || x.date)}</td>
    <td><b>${esc(x.category || x.kind || '—')}</b></td>
    <td class="tx">${esc((isStaff() ? cleanDesc([x.basis, x.description, x.notes].filter(Boolean).join(' — '), x.category) : memBenText(x)) || '—')}</td>
    <td class="n"><b>${money(x.amount)}</b></td>
  </tr>`).join('') || '<tr><td colspan="5" class="c">لا توجد استفادات مسجّلة حتى تاريخه</td></tr>';
  return erpDoc({
    kind: 'كشف استفادات عضو', code: 'BEN-MEM',
    refLbl: 'الرقم الوظيفي', refNo: p.job_id || '—',
    title: 'كشف بيان الاستفادات والمزايا النقابية للعضو',
    sub: `${esc(p.full_name || '—')} — ${esc(p.workplace || 'اللجنة النقابية')}`,
    status: `${numAr(items.length)} بند استفادة`, statusCls: 'ok',
    body: edMoney(tot, 'إجمالي ما استفاد به العضو من المنح والدعم والتوفير')
      + edGrid([
        [6, 'اسم العضو', `<b>${esc(p.full_name || '—')}</b>`],
        [3, 'الرقم الوظيفي', esc(p.job_id || '—')],
        [3, 'جهة العمل', esc(p.workplace || '—')],
      ])
      + `<div class="ed-sec">بيان الاستفادات المسجّلة بسجل المزايا (${numAr(items.length)} بند)</div>
        <table class="ed-tbl"><thead><tr><th class="c" style="width:32px">م</th><th class="c" style="width:82px">التاريخ</th><th style="width:140px">نوع الاستفادة</th><th>البيان والتفاصيل</th><th class="n" style="width:100px">القيمة</th></tr></thead>
        <tbody>${rows}</tbody>
        <tfoot><tr><th colspan="4">الإجمالي العام للاستفادات</th><th class="n">${money(tot)}</th></tr></tfoot></table>`
  });
}

function ticketsView() {
  const data = S.tickets || { staff: false, items: [] }, items = data.items || [], staff = !!data.staff;
  const stCls = s => s === 'تم الرد' ? 'replied' : s === 'مغلق' ? 'closed' : '';
  const stPillT = s => `<span class="pill ${s === 'تم الرد' ? 'ok' : s === 'مغلق' ? '' : 'warn'}">${esc(s)}</span>`;
  return `${!staff ? `<div class="card"><h2>💬 إرسال شكوى أو مقترح أو استفسار للجنة النقابية</h2>
      <form id="tktf">
        <div class="grid2">
          <label class="f"><span>التصنيف</span><select class="input" name="category">${options(['استفسار', 'شكوى', 'مقترح تطوير', 'طلب إفادة / مستند', 'مشكلة في البيانات'], 'استفسار', false)}</select></label>
          <label class="f"><span>عنوان الرسالة</span><input class="input" name="subject" required placeholder="ملخص قصير للموضوع…"></label>
        </div>
        <label class="f"><span>التفاصيل</span><textarea class="input" name="body" rows="3" required placeholder="اكتب التفاصيل كاملة ليتمكن مجلس الإدارة من خدمتك بسرعة…"></textarea></label>
        <div id="ferr"></div>
        <div class="acts"><button class="btn gold" type="submit">📨 إرسال للجنة النقابية</button></div>
      </form></div>` : `<div class="card row" style="align-items:center">
      <div><h2 style="margin:0">💬 صندوق شكاوى ومقترحات الأعضاء</h2><div class="muted">الرد على أي رسالة يُرسل إشعاراً فورياً في بوابة العضو.</div></div>
      <span class="sp"></span>
      <span class="pill ${data.openCount ? 'warn' : 'ok'}">${numAr(data.openCount || 0)} رسالة مفتوحة</span>
    </div>`}
    <div class="card"><h2>${staff ? `📋 جميع الرسائل الواردة (${numAr(items.length)})` : `📋 رسائلي السابقة ومتابعة الردود (${numAr(items.length)})`}</h2>
      ${items.map(t => `<div class="tkt-card ${stCls(t.status)}">
        <div class="row" style="align-items:center;gap:8px">
          <span class="pill">${esc(t.ticket_no)}</span>
          <span class="pill">${esc(t.category)}</span>
          <b>${esc(t.subject)}</b>
          <span class="sp"></span>
          ${stPillT(t.status)}
        </div>
        ${staff ? `<div class="muted" style="font-size:12.5px;margin-top:4px">👤 <b>${esc(t.full_name)}</b> (${esc(t.job_id || '—')})${t.workplace ? ' · ' + esc(t.workplace) : ''} · ${dt(t.created_at)}</div>`
                : `<div class="muted" style="font-size:12px;margin-top:4px">تاريخ الإرسال: ${dt(t.created_at)}</div>`}
        <div style="margin-top:6px;line-height:1.7">${esc(t.body)}</div>
        ${t.reply ? `<div class="tkt-reply"><b>✓ رد الإدارة (${esc(t.replied_by || 'اللجنة النقابية')} — ${dt(t.replied_at)}):</b><div style="margin-top:3px">${esc(t.reply)}</div></div>` : ''}
        ${staff && (can('profile.change.approve') || can('governance.manage') || can('users.manage')) ? `<div class="row" style="margin-top:8px"><button class="btn sm ${t.reply ? 'sec' : 'gold'}" data-tktrpl="${t.id}">${t.reply ? '✏️ تحديث الرد' : '↩️ الرد على العضو'}</button></div>` : ''}
      </div>`).join('') || '<div class="empty">لا توجد رسائل مسجّلة حتى الآن</div>'}
    </div>`;
}

// ───────── ملفي (تصميم الملف المتكامل — المرحلة 2) ─────────
// الأقسام القابلة للتعديل من العضو: كل حقل قائمة منسدلة من core.ref_lists إلا النصوص الضرورية
const MP_SECS = {
  personal: { i: '👤', t: 'البيانات الشخصية', f: [['marital_status', 'الحالة الاجتماعية', 'sel', 'marital_status']] },
  contact: { i: '📞', t: 'التواصل والعنوان', f: [['phone', 'الموبايل', 'tel'], ['phone2', 'موبايل إضافي', 'tel'], ['whatsapp', 'واتساب', 'tel'],
    ['email', 'البريد الإلكتروني', 'email'], ['gov', 'المحافظة', 'sel', 'governorate'], ['district', 'المركز / المدينة', 'dist'], ['address', 'العنوان التفصيلي', 'text']] },
  edu: { i: '🎓', t: 'المؤهلات والخبرات', f: [['qualification', 'المؤهل', 'sel', 'qualification'], ['specialization', 'التخصص', 'text'],
    ['school_type', 'نوع المدرسة', 'stype'], ['university', 'الجامعة / المعهد', 'uni'], ['faculty', 'الكلية / القسم', 'fac'], ['grad_year', 'سنة التخرج', 'year'], ['languages', 'اللغات', 'langs'], ['courses', 'الدورات التدريبية', 'courses']] },
  health: { i: '🩺', t: 'الصحة والطوارئ', f: [['blood_type', 'فصيلة الدم', 'sel', 'blood_type'], ['chronic', 'الأمراض المزمنة', 'multi', 'chronic'],
    ['special_needs', 'الاحتياجات الخاصة', 'sel', 'special_need'], ['emergency', 'جهة اتصال للطوارئ', 'emerg']] }
};
// ── الصورة الشخصية: المعتمدة من الخادم (PHOTO_GET) وإلا صورة افتراضية حسب النوع والسن ──
const avSrc = (gender, bd, rel) => { const a = exactAgeYears(bd), f = gender === 'أنثى' || ['ابنة', 'زوجة', 'أم', 'أخت', 'حفيدة'].includes(rel);
  const kid = a != null ? a < 16 : ['ابن', 'ابنة', 'حفيد', 'حفيدة'].includes(rel); return 'img/av/' + (kid ? (f ? 'girl' : 'boy') : a != null && a >= 55 ? (f ? 'oldwoman' : 'oldman') : (f ? 'woman' : 'man')) + '.webp'; };
S.photos = S.photos || {};
const photoImg = (p, cls = '') => { const bd = p.birth_date || birthFromNid(p.national_id), d = avSrc(p.gender, bd);
  return `<img class="ph ${cls}" alt="" src="${S.photos[p.id] || d}"${p.has_photo && !S.photos[p.id] ? ` data-photo="${p.id}"` : ''}>`; };
async function hydratePhotos() {
  const own = S.me && S.me.profile && S.me.profile.person && S.me.profile.person.id;
  const ims = [...document.querySelectorAll('img[data-photo]')], ids = [...new Set(ims.map(i => i.dataset.photo))];
  for (const id of ids) {
    if (!S.photos[id]) { const r = await call('PHOTO_GET', id === own ? {} : { personId: id }); if (r.success && r.url) S.photos[id] = r.url; }
    ims.filter(i => i.dataset.photo === id).forEach(i => { if (S.photos[id]) i.src = S.photos[id]; i.removeAttribute('data-photo'); });
  }
  // صور أفراد الأسرة المعتمدة
  const fims = [...document.querySelectorAll('img[data-fphoto]')], fids = [...new Set(fims.map(i => i.dataset.fphoto))];
  for (const id of fids) { const k = 'f:' + id;
    if (!S.photos[k]) { const r = await call('PHOTO_GET', { familyId: id }); if (r.success && r.url) S.photos[k] = r.url; }
    fims.filter(i => i.dataset.fphoto === id).forEach(i => { if (S.photos[k]) i.src = S.photos[k]; i.removeAttribute('data-fphoto'); });
  }
}
const mpAvatar = p => photoImg(p);
const exactAgeYears = d => { if (!d) return null; const b = new Date(d), n = new Date(); let a = n.getFullYear() - b.getFullYear();
  if (n.getMonth() < b.getMonth() || (n.getMonth() === b.getMonth() && n.getDate() < b.getDate())) a--; return a; };
const mpVal = (p, k) => { const v = p[k];
  if (k === 'languages') return (v || []).map(x => `${x.lang}${x.level ? ' (' + x.level + ')' : ''}`).join('، ');
  if (k === 'courses') return (v || []).map(x => `${x.name}${x.year ? ' — ' + x.year : ''}`).join('، ');
  if (k === 'chronic') return (v || []).join('، ');
  if (k === 'emergency') { const e = v || {}; return e.name ? `${e.name}${e.relation ? ' (' + e.relation + ')' : ''}${e.phone ? ' — ' + e.phone : ''}` : ''; }
  return v == null ? '' : String(v); };
const mpFilled = (p, k) => { const v = p[k]; return Array.isArray(v) ? v.length > 0 : k === 'emergency' ? !!(v && v.phone) : v != null && v !== ''; };
// نوع المدرسة للمؤهلات المدرسية فقط، والجامعة/الكلية للمؤهل فوق المتوسط فأعلى
const mpApplies = (p, k) => k === 'school_type' ? QUAL_SCHOOL.includes(p.qualification)
  : k === 'university' || k === 'faculty' ? QUAL_UNI.includes(p.qualification) || !!p.university : true;
// ── «آخر تحديث» لكل قسم (من سجل التدقيق على الخادم: profile.sec_upd) وتنبيه إن مر عليه أكثر من سنة ──
const MP_STALE_DAYS = 365;
const mpUpd = at => { if (!at) return '';
  const d = String(at).slice(0, 10), old = (Date.now() - new Date(at)) / 864e5 > MP_STALE_DAYS;
  return `<div class="mp-upd${old ? ' old' : ''}">${old ? '⚠️ آخر تحديث' : '🕓 آخر تحديث'} ${dt(d)}${old ? ' · مر عليها أكثر من سنة، راجعها' : ''}</div>`; };
// القيمة المكررة: الواتساب = الموبايل ⇒ علامة بدل تكرار الرقم
const mpRow = (p, k, l) => k === 'whatsapp' && p.whatsapp && p.whatsapp === p.phone ? [l, '<span class="mp-same">✓ نفس رقم الموبايل</span>', 1]
  : [l, mpVal(p, k), 0, /phone|whatsapp|email/.test(k)];
function mpCard(key, p, rows, editable = true, upd = null) {
  const S0 = MP_SECS[key] || {}, fs = (S0.f || []).filter(x => mpApplies(p, x[0])), done = fs.filter(x => mpFilled(p, x[0])).length;
  const pct = fs.length ? Math.round(100 * done / fs.length) : 100;
  return `<section class="card mp-sec" id="mp-${key}"><div class="mp-sh"><span class="mp-ic">${S0.i || ''}</span><h2>${esc(S0.t || '')}</h2>
    ${fs.length && pct < 100 ? `<span class="mp-pct">${hmN(pct)}%</span>` : ''}<span class="sp"></span>
    ${editable && fs.length ? `<button class="btn sm sec mp-edb" data-act="mpEdit" data-sec="${key}">✏️ تعديل</button>` : ''}</div>
    ${pfTiles(rows || fs.map(([k, l]) => mpRow(p, k, l)))}${mpUpd(upd)}</section>`;
}
// ── المؤهلات الأعلى (دبلوم دراسات عليا / ماجستير / دكتوراه) — منفصلة عن المؤهل الأساسي ──
const HQ_DEG = ['دبلوم دراسات عليا', 'ماجستير', 'دكتوراه'], HQ_GRADES = ['امتياز', 'امتياز مع مرتبة الشرف', 'جيد جداً', 'جيد', 'مقبول', 'مرتبة الشرف الأولى', 'مرتبة الشرف الثانية'];
const HQ_IC = { 'دكتوراه': '🎓', 'ماجستير': '📜', 'دبلوم دراسات عليا': '📘' };
function hqCard(p, editable = true, upd = null) {
  const L = p.higher_quals || [];
  return `<section class="card mp-sec hq" id="mp-hq"><div class="mp-sh"><span class="mp-ic">🏅</span><h2>المؤهلات الأعلى</h2><span class="sp"></span>
    ${editable ? '<button class="btn sm sec mp-edb" data-act="hqAdd" title="إضافة مؤهل أعلى">➕ إضافة</button>' : ''}</div>
    ${L.length ? `<div class="hq-list">${L.map(h => { const miss = !h.university;
      return `<div class="hq-it${miss ? ' miss' : ''}"><div class="hq-t"><b>${HQ_IC[h.degree] || ''} ${esc(h.degree)}${h.track ? ` <span class="pill">${esc(h.track)}</span>` : ''}</b>
        ${editable ? `<span class="sp"></span><button class="btn sm sec" data-hq="${h.id}">✏️</button><button class="btn sm sec" data-hqdel="${h.id}">🗑️</button>` : ''}</div>
        ${miss ? '<div class="alert warn" style="margin:6px 0 0">⚠️ نُقل من «المؤهل الأساسي» — أكمل الجامعة والتفاصيل.</div>' : ''}
        <div class="hq-d">${[h.university, h.faculty, h.specialization].filter(Boolean).map(esc).join(' · ')}</div>
        ${h.thesis ? `<div class="hq-d">📖 الرسالة: <b>${esc(h.thesis)}</b></div>` : ''}
        ${h.awarded_on || h.grade ? `<div class="hq-d muted">${h.awarded_on ? '📅 ' + dt(h.awarded_on) : ''}${h.awarded_on && h.grade ? ' · ' : ''}${h.grade ? 'التقدير: ' + esc(h.grade) : ''}</div>` : ''}</div>`; }).join('')}</div>`
      : `<div class="muted" style="font-size:13px">لا توجد مؤهلات أعلى. حاصل على دبلوم دراسات عليا أو ماجستير أو دكتوراه؟ أضفه هنا ولا تغيّر «المؤهل الأساسي».</div>`}${mpUpd(upd)}</section>`;
}
function hqForm(h) {
  h = h || {}; const deg = h.degree || '';
  return `<h3>🏅 ${h.id ? 'تعديل مؤهل أعلى' : 'إضافة مؤهل أعلى'}</h3><form id="hqf">
    <label class="f"><span>الدرجة</span><select class="input" name="degree" required><option value="">— اختر —</option>${HQ_DEG.map(x => `<option${x === deg ? ' selected' : ''}>${x}</option>`).join('')}</select></label>
    <div class="f" data-hq="pg"><span>النوع</span><div class="row" style="gap:14px">${['أكاديمي', 'مهني'].map(x => `<label class="row" style="gap:4px"><input type="radio" name="track" value="${x}"${h.track === x ? ' checked' : ''}> ${x}</label>`).join('')}</div></div>
    <label class="f"><span>الجامعة</span>${uniSelect(h.university || '')}</label>
    <label class="f"><span>الكلية</span><span id="hqFac">${facSelect(h.university || '', h.faculty || '')}</span></label>
    <label class="f"><span>التخصص</span><input class="input" name="specialization" value="${esc(h.specialization || '')}" maxlength="150"></label>
    <label class="f" data-hq="pg"><span>عنوان الرسالة</span><textarea class="input" name="thesis" rows="2" maxlength="500">${esc(h.thesis || '')}</textarea></label>
    <div class="grid2"><label class="f"><span>تاريخ الحصول عليه</span><input class="input" type="date" name="awarded_on" value="${esc(h.awarded_on || '')}" max="${new Date().toISOString().slice(0, 10)}"></label>
      <label class="f"><span>التقدير</span><select class="input" name="grade"><option value="">—</option>${[...new Set([h.grade, ...HQ_GRADES].filter(Boolean))].map(x => `<option${x === h.grade ? ' selected' : ''}>${esc(x)}</option>`).join('')}</select></label></div>
    <div id="ferr"></div><div class="acts"><button class="btn" type="submit">حفظ</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`;
}
function bindHqForm(h, personId) {
  const f = $('#hqf'), deg = f.querySelector('[name=degree]'), uni = f.querySelector('[name=university]');
  const sync = () => f.querySelectorAll('[data-hq=pg]').forEach(x => { x.hidden = !deg.value || deg.value === 'دبلوم دراسات عليا'; });
  deg.onchange = sync; sync();
  uni.onchange = () => { $('#hqFac').innerHTML = facSelect(uni.value, ''); };
  f.onsubmit = async e => { e.preventDefault(); const d = formData(f);
    const r = await call('HQ_SAVE', { ...d, id: h && h.id, personId: personId || undefined });
    if (!r.success) { $('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
    closeModal(); if (personId) S.person = r.profile; else S.me.profile = r.profile; toast('حُفظ المؤهل ✓'); render(); };
}
// ── بيانات الهوية الوظيفية الموحّدة (الرئيسية والملف): الوظيفة · الدرجة · جهة العمل بنفس الترتيب والأيقونات ──
const memberMeta = p => [['💼', 'الوظيفة', p.job_title, ' wide'], ['🎖️', 'الدرجة', p.grade, ''], ['🏢', 'جهة العمل', p.workplace, '']].filter(x => x[2])
  .map(([i, l, v, w]) => `<span class="mm-chip${w}" title="${l}: ${esc(v)}"><i>${i}</i><span><small>${l}</small><b>${esc(v)}</b></span></span>`).join('');
const NAME_PRE = /^(عبد|عبدال|ابو|أبو|أبي|ابي|أم|ام|بو)$/, NAME_SUF = /^(الدين|الله|الإسلام|الاسلام|الحق|العرب|النبي|الرسول|الدولة)$/;
const nameTokens = n => {
  const w = String(n || '').trim().split(/\s+/).filter(Boolean), out = [];
  for (let i = 0; i < w.length; i++) {
    let t = w[i];
    while (NAME_PRE.test(t.split(' ').pop()) && i + 1 < w.length) t += ' ' + w[++i];
    if (out.length && NAME_SUF.test(t) && !NAME_PRE.test(out[out.length - 1].split(' ')[0])) out[out.length - 1] += ' ' + t; else out.push(t);
  }
  return out;
};
const nameParts = n => { const w = nameTokens(n); return { first: w.slice(0, 3).join(' '), rest: w.slice(3).join(' ') }; };
// مدة بالسنين والشهور بين تاريخين (YYYY-MM-DD) — أرقام لاتينية
const ymSpan = (from, to) => { const a = String(from).slice(0, 10).split('-').map(Number), b = String(to).slice(0, 10).split('-').map(Number);
  if (a.length < 3 || b.length < 3 || a.some(isNaN) || b.some(isNaN)) return null;
  let y = b[0] - a[0], m = b[1] - a[1]; if (b[2] < a[2]) m--; if (m < 0) { y--; m += 12; } return y < 0 ? null : { y, m }; };
const ymTxt = o => { if (!o) return ''; const y = o.y, m = o.m;
  const ys = y === 2 ? 'سنتين' : y ? y + (y >= 3 && y <= 10 ? ' سنوات' : ' سنة') : '', ms = m === 2 ? 'شهرين' : m ? m + (m >= 3 && m <= 10 ? ' شهور' : ' شهر') : '';
  return [ys, ms].filter(Boolean).join(' و') || 'أقل من شهر'; };
// عداد الخدمة والمعاش: [القيمة، الوصف]
function mpService(p) {
  const today = todayEg(), r = legalRetireInfo(p), out = [], rd = r && r.date;
  if (p.hire_date && p.hire_date <= today) { const s = ymSpan(p.hire_date, rd && rd < today ? rd : today); if (s) out.push(['🕰️', ymTxt(s), 'مدة الخدمة']); }
  if (rd) out.push(rd > today ? ['⏳', ymTxt(ymSpan(today, rd)), `حتى المعاش (${rd.slice(0, 4)})`] : ['🌅', 'بلغ سن المعاش', fmtDate(rd)]);
  return out;
}
const MP_NAV = [['personal', '👤', 'شخصي'], ['contact', '📞', 'تواصل'], ['job', '💼', 'وظيفي'], ['edu', '🎓', 'مؤهلات'], ['hq', '🏅', 'أعلى'],
  ['health', '🩺', 'صحة'], ['fam', '👨‍👩‍👧', 'أسرتي'], ['docs', '📎', 'مستنداتي'], ['career', '🕓', 'مسيرتي']];
function myProfileView(pr) {
  const p = pr.person, c = pr.pcomp || { pct: 0, missing: [] }, bd = p.birth_date || birthFromNid(p.national_id), U = pr.sec_upd || {};
  const st = p.member_state || '', pct = Math.max(0, Math.min(100, c.pct || 0)), svc = mpService(p), upd = updActive();
  const secOf = f => Object.keys(MP_SECS).find(k => MP_SECS[k].f.some(x => x[0] === f)) || '';
  const nav = MP_NAV.filter(([k]) => !(upd && ['docs', 'career'].includes(k)));
  return `<div class="mp">
  <div class="mp-hero mp2">
    <div class="mp2-top">
      <button class="mp-av" data-act="mpPhoto" title="الصورة الشخصية">${mpAvatar(p)}<i class="mp-cam">📷</i>${p.photo_status === 'معلّقة' ? '<i class="mp-phst">⏳</i>' : ''}</button>
      <div class="mp-who">${(() => { const n = nameTokens(p.full_name).join(' '); return `<h1 class="mp-nmf${n.length > 28 ? ' long' : ''}"><span>${esc(n)}</span></h1>`; })()}
        <div class="mp-tags"><span class="mp-id">رقم ${esc(p.job_id || '—')}</span>${st ? `<span class="pill ${st === 'نشط' ? 'ok' : 'warn'}">${esc(st)}</span>` : ''}${p.union_org ? `<span class="pill">${esc(p.union_org)}</span>` : ''}${pct === 100 ? '<span class="pill ok mp-full">✓ ملف مكتمل</span>' : ''}</div></div>
    </div>
    <div class="mm-meta">${memberMeta(p)}</div>
    ${svc.length && !upd ? `<div class="mp2-svc">${svc.map(([i, v, l]) => `<div><i>${i}</i><span><b>${esc(v)}</b><small>${esc(l)}</small></span></div>`).join('')}</div>` : ''}
    ${pct < 100 ? `<div class="mp2-prog" title="اكتمال الملف"><div><span>اكتمال الملف</span><b>${hmN(pct)}%</b></div><i><s style="width:${pct}%"></s></i></div>` : ''}
    ${upd ? '' : `<div class="mp2-acts"><a class="mp2-btn" href="#/card"><i>💳</i>الكارنيه الرقمي</a><button class="mp2-btn" data-act="mpPdf"><i>📄</i>تحميل PDF</button><button class="mp2-btn" data-act="mpShare"><i>📤</i>مشاركة</button></div>`}
  </div>
  <nav class="mp-nav" aria-label="أقسام الملف">${nav.map(([k, i, t]) => `<button type="button" data-mpgo="mp-${k}"><i>${i}</i>${t}</button>`).join('')}</nav>
  ${c.missing && c.missing.length ? `<div class="card mp-miss"><b>أكمل ملفك:</b> ${c.missing.map(m => secOf(m.field) ? `<button class="chip" data-act="mpEdit" data-sec="${secOf(m.field)}">+ ${esc(m.label)}</button>` : `<span class="chip">${esc(m.label)}</span>`).join('')}</div>` : ''}
  <div class="mp-grid">
  ${mpCard('personal', p, [['الرقم القومي', p.national_id, 0, 1], ['تاريخ الميلاد', bd ? dt(bd) : '', 1], ['السن', toEnDigits(exactAgeAr(bd)), 0],
    ['النوع', p.gender], ['محافظة الميلاد', p.birth_gov], ['الحالة الاجتماعية', p.marital_status]], true, U.personal)}
  ${mpCard('contact', p, null, true, U.contact)}
  ${profileBody(pr, false, 'job').replace('<div class="card pf-inst">', '<div class="card pf-inst mp-sec" id="mp-job">')}
  ${mpCard('edu', p, null, true, U.edu)}
  ${hqCard(p, true, U.hq)}
  ${mpCard('health', p, null, true, U.health)}
  </div>
  <div class="mp-note muted">🔒 بياناتك الصحية لا يراها إلا المسؤول المختص. الاسم والرقم القومي وتاريخ الميلاد تُستنتج من الرقم القومي ولا تُعدَّل إلا بطلب.</div>
  ${familyView(pr, false, true)}
  ${upd ? `<div class="card upd-bn upd-end"><b>هل راجعت كل بياناتك وبيانات أسرتك؟</b><p class="muted" style="margin:6px 0 10px">كل تعديل تحفظه يُسجَّل فوراً. اضغط للتأكيد وإنهاء التحديث.</p><button class="btn" data-act="updOk">✅ بياناتي صحيحة ومحدّثة</button></div>` : `<div class="mp-sec" id="mp-docs">${docsBox('person', p.id, '📎 مستنداتي <small class="muted" style="font-weight:400">(صورة البطاقة، المؤهلات والشهادات، القرارات…)</small>')}</div>
  ${profileBody(pr, false, 'board')}<div class="mp-sec" id="mp-career">${profileBody(pr, false, 'career')}</div>
  <a class="card mp-hist-link" href="#/history"><span>🕓</span><div><b>سجلي مع النقابة</b><small>كل ما قدمته لك النقابة ومعاملاتك معها على خط زمني واحد</small></div><i>‹</i></a>`}
  </div>`;
}
// ── ملفي كمستند A4 (طباعة / حفظ PDF) — بلا البيانات الصحية ──
function myProfileDocHTML(pr) {
  const p = pr.person, bd = p.birth_date || birthFromNid(p.national_id), r = legalRetireInfo(p), v = x => x ? esc(x) : '—';
  const sec = (t, rows) => `<div class="ed-sec">${t}</div>` + edGrid(rows);
  const hq = (p.higher_quals || []).map(h => [12, h.degree, esc([h.university, h.faculty, h.specialization, h.awarded_on ? fmtDate(h.awarded_on) : '', h.grade].filter(Boolean).join(' · '))]);
  const fam = (pr.family || []);
  return erpDoc({ kind: 'بيان بيانات عضو', code: 'PRF', refLbl: 'الرقم الوظيفي', refNo: p.job_id || '—',
    title: 'بيان بيانات العضو', sub: 'صورة من ملف العضو المسجّل لدى اللجنة النقابية',
    status: p.member_state || '', statusCls: p.member_state === 'نشط' ? 'ok' : 'warn',
    body: sec('البيانات الشخصية', [[6, 'الاسم', `<b>${v(p.full_name)}</b>`], [3, 'الرقم القومي', `<span class="dt">${v(p.national_id)}</span>`], [3, 'تاريخ الميلاد', `<span class="dt">${bd ? fmtDate(bd) : '—'}</span>`],
        [3, 'النوع', v(p.gender)], [3, 'الحالة الاجتماعية', v(p.marital_status)], [3, 'محافظة الميلاد', v(p.birth_gov)], [3, 'السن', v(toEnDigits(exactAgeAr(bd)))]])
      + sec('التواصل والعنوان', [[4, 'الموبايل', `<span class="dt">${v(p.phone)}</span>`], [4, 'موبايل إضافي', `<span class="dt">${v(p.phone2)}</span>`], [4, 'البريد الإلكتروني', `<span class="dt">${v(p.email)}</span>`],
        [12, 'العنوان', v([p.address, p.district, p.gov].filter(Boolean).join(' — '))]])
      + sec('البيانات الوظيفية والنقابية', [[6, 'المسمى الوظيفي', v(p.job_title)], [6, 'جهة العمل', v(p.workplace)], [4, 'الدرجة الوظيفية', v(p.grade)], [4, 'التنظيم النقابي', v(p.union_org)],
        [4, 'الرقم التأميني', `<span class="dt">${v(p.insurance_no)}</span>`], [4, 'تاريخ التعيين', `<span class="dt">${p.hire_date ? fmtDate(p.hire_date) : '—'}</span>`],
        [4, 'تاريخ المعاش القانوني', `<span class="dt">${r ? fmtDate(r.date) : '—'}</span>`], [4, 'مدة الخدمة', v(p.hire_date ? ymTxt(ymSpan(p.hire_date, todayEg())) : '')]])
      + sec('المؤهلات', [[6, 'المؤهل', v(p.qualification)], [6, 'التخصص', v(p.specialization)], [6, 'الجامعة / المعهد', v(p.university)], [3, 'الكلية', v(p.faculty)], [3, 'سنة التخرج', v(p.grad_year && String(p.grad_year))],
        ...hq, [12, 'اللغات', v(mpVal(p, 'languages'))], [12, 'الدورات التدريبية', v(mpVal(p, 'courses'))]])
      + (fam.length ? `<div class="ed-sec">الأسرة (${fam.length})</div><table class="ed-tbl"><thead><tr><th class="c" style="width:32px">م</th><th>الاسم</th><th>الصلة</th><th class="c">تاريخ الميلاد</th></tr></thead><tbody>${fam.map((f, i) =>
        `<tr><td class="c">${i + 1}</td><td>${v(f.full_name)}</td><td>${v(f.relation)}</td><td class="c"><span class="dt">${f.birth_date ? fmtDate(f.birth_date) : '—'}</span></td></tr>`).join('')}</tbody></table>` : '') });
}
// نص مختصر للمشاركة (بلا رقم قومي ولا موبايل)
const myProfileShareText = p => [`${p.full_name}`, `رقم العضوية: ${p.job_id || '—'}`, p.job_title && `الوظيفة: ${p.job_title}`, p.grade && `الدرجة: ${p.grade}`,
  p.workplace && `جهة العمل: ${p.workplace}`, p.union_org && `التنظيم: ${p.union_org}`, `الحالة: ${p.member_state || '—'}`].filter(Boolean).join('\n');
const yearOpts = () => { const y = new Date().getFullYear(), a = []; for (let i = y; i >= 1960; i--) a.push(String(i)); return a; };
function mpField([k, l, t, list], p) {
  const v = p[k], sel = (opts, val, name = k) => `<select class="input" name="${name}"><option value="">— اختر —</option>${opts.map(o => `<option${o === val ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select>`;
  if (k === 'qualification') return `<label class="f"><span>${l} (الأساسي)</span>${sel(listOpts(list).filter(o => !HQ_DEG.includes(o)), v || '')}<small class="muted">حاصل على دبلوم دراسات عليا أو ماجستير أو دكتوراه؟ اترك المؤهل الأساسي كما هو وأضفه من «➕ إضافة مؤهلات أعلى».</small></label>`;
  if (t === 'sel') return `<label class="f"><span>${l}</span>${sel(listOpts(list), v || '')}</label>`;
  if (t === 'year') return `<label class="f"><span>${l}</span>${sel(yearOpts(), v ? String(v) : '')}</label>`;
  if (t === 'stype') { const o = listOpts('school_type'); if (v && !o.includes(v)) o.push(v); return `<label class="f" data-q="school"><span>${l}</span>${sel(o, v || '')}</label>`; }
  if (t === 'uni') return `<label class="f" data-q="uni"><span>${l}</span>${uniSelect(v)}</label>`;
  if (t === 'fac') return `<label class="f" data-q="uni"><span>${l}</span><span id="mpFac">${facSelect(p.university, v)}</span></label>`;
  if (t === 'dist') return `<label class="f"><span>${l}</span><span id="mpDist">${mpDistInput(p.gov, v)}</span></label>`;
  if (t === 'multi') return `<div class="f"><span>${l}</span><div class="mp-chk">${listOpts(list).map(o => `<label><input type="checkbox" name="${k}" value="${esc(o)}"${(v || []).includes(o) ? ' checked' : ''}> ${esc(o)}</label>`).join('')}</div></div>`;
  if (t === 'langs') return `<div class="f"><span>${l}</span><div class="mp-rows" data-rows="languages">${(v && v.length ? v : [{}]).map(x => mpLangRow(x)).join('')}</div><button type="button" class="btn sm sec" data-add="languages">+ لغة</button></div>`;
  if (t === 'courses') return `<div class="f"><span>${l}</span><div class="mp-rows" data-rows="courses">${(v && v.length ? v : [{}]).map(x => mpCourseRow(x)).join('')}</div><button type="button" class="btn sm sec" data-add="courses">+ دورة</button></div>`;
  if (t === 'emerg') { const e = v || {}; return `<div class="f"><span>${l}</span><div class="grid2">
      <label class="f"><span>الاسم</span><input class="input" name="em_name" value="${esc(e.name)}"></label>
      <label class="f"><span>صلة القرابة</span>${sel(listOpts('emergency_relation'), e.relation || '', 'em_relation')}</label></div>
      <label class="f"><span>موبايله</span><input class="input" name="em_phone" inputmode="tel" dir="ltr" value="${esc(e.phone)}" placeholder="01xxxxxxxxx"></label></div>`; }
  return `<label class="f"><span>${l}</span><input class="input" name="${k}" ${t === 'tel' ? 'inputmode="tel" dir="ltr" placeholder="01xxxxxxxxx"' : t === 'email' ? 'type="email" dir="ltr"' : ''} value="${esc(v)}"></label>`;
}
// الجامعات مجمّعة حسب النوع، والكليات حسب الجامعة المختارة
const uniSelect = (v, name = 'university') => { const L = S.lists.university || [], g = [...new Set(L.map(x => x.parent))];
  const known = L.some(x => x.value === v);
  return `<select class="input" name="${name}"><option value="">— اختر الجامعة / المعهد —</option>${v && !known ? `<option selected>${esc(v)}</option>` : ''}${g.map(c => `<optgroup label="${esc(c)}">${L.filter(x => x.parent === c).map(x => `<option${x.value === v ? ' selected' : ''}>${esc(x.value)}</option>`).join('')}</optgroup>`).join('')}</select>`; };
const facSelect = (uni, v, name = 'faculty') => { const o = (S.lists.faculty || []).filter(x => x.parent === uni).map(x => x.value);
  if (v && !o.includes(v)) o.unshift(v);
  return `<select class="input" name="${name}"${uni ? '' : ' disabled'}><option value="">${uni ? '— اختر الكلية / القسم —' : 'اختر الجامعة أولاً'}</option>${o.map(x => `<option${x === v ? ' selected' : ''}>${esc(x)}</option>`).join('')}</select>`; };
// المؤهل ⇒ ما يظهر: جامعة/كلية للمؤهل فوق المتوسط فأعلى، ونوع المدرسة للمؤهلات المدرسية
const QUAL_UNI = ['مؤهل فوق متوسط', 'عالي (بكالوريوس/ليسانس)', 'دبلوم دراسات عليا', 'ماجستير', 'دكتوراه'];
const QUAL_SCHOOL = ['إعدادية', 'مؤهل متوسط', 'دبلوم متوسط'];
const mpDistInput = (gov, v) => { const o = (S.lists.district || []).filter(x => x.parent === gov).map(x => x.value);
  return o.length ? `<select class="input" name="district"><option value="">— اختر —</option>${o.map(x => `<option${x === v ? ' selected' : ''}>${esc(x)}</option>`).join('')}</select>`
    : `<input class="input" name="district" value="${esc(v)}" placeholder="${gov ? 'اكتب المركز / المدينة' : 'اختر المحافظة أولاً'}"${gov ? '' : ' disabled'}>`; };
const mpLangRow = x => `<div class="mp-row"><select class="input" data-f="lang"><option value="">— اللغة —</option>${listOpts('language').map(o => `<option${o === x.lang ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select>
  <select class="input" data-f="level"><option value="">— المستوى —</option>${listOpts('language_level').map(o => `<option${o === x.level ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select><button type="button" class="btn sm bad" data-rm>✕</button></div>`;
const mpCourseRow = x => `<div class="mp-row"><input class="input" data-f="name" placeholder="اسم الدورة" value="${esc(x.name)}">
  <select class="input" data-f="year"><option value="">— السنة —</option>${yearOpts().map(o => `<option${o === String(x.year || '') ? ' selected' : ''}>${o}</option>`).join('')}</select><button type="button" class="btn sm bad" data-rm>✕</button></div>`;
function mpForm(key, p) {
  const S0 = MP_SECS[key];
  return `<h3>${S0.i} ${esc(S0.t)}</h3><form id="mpf">${S0.f.map(f => mpField(f, p)).join('')}<div id="ferr"></div>
    <div class="acts"><button class="btn" type="submit">حفظ</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`;
}
function bindMpForm(key, p, personId) {
  const f = $('#mpf'); $('#modal [data-close]').onclick = closeModal;
  const gov = f.querySelector('[name=gov]'); if (gov) gov.onchange = () => { $('#mpDist').innerHTML = mpDistInput(gov.value, ''); };
  const uni = f.querySelector('[name=university]'); if (uni) uni.onchange = () => { $('#mpFac').innerHTML = facSelect(uni.value, ''); };
  const q = f.querySelector('[name=qualification]');
  const qsync = () => { if (!q) return; const v = q.value;
    f.querySelectorAll('[data-q=uni]').forEach(x => { x.hidden = !(QUAL_UNI.includes(v) || (!v && uni && uni.value)); });
    f.querySelectorAll('[data-q=school]').forEach(x => { x.hidden = !QUAL_SCHOOL.includes(v); }); };
  if (q) { q.onchange = qsync; qsync(); }
  f.addEventListener('click', e => {
    if (e.target.dataset.rm != null) { const rows = e.target.closest('.mp-rows'); e.target.closest('.mp-row').remove(); if (!rows.children.length) rows.insertAdjacentHTML('beforeend', rows.dataset.rows === 'languages' ? mpLangRow({}) : mpCourseRow({})); }
    const a = e.target.dataset.add; if (a) f.querySelector(`[data-rows=${a}]`).insertAdjacentHTML('beforeend', a === 'languages' ? mpLangRow({}) : mpCourseRow({}));
  });
  f.onsubmit = async e => {
    e.preventDefault(); const err = m => { $('#ferr').innerHTML = `<div class="alert bad">${esc(m)}</div>`; };
    const fields = {};
    for (const [k, , t] of MP_SECS[key].f) {
      if (t === 'multi') { let v = [...f.querySelectorAll(`[name=${k}]:checked`)].map(x => x.value); if (v.includes('لا يوجد') && v.length > 1) v = v.filter(x => x !== 'لا يوجد'); fields[k] = v; }
      else if (t === 'langs' || t === 'courses') {
        const rows = [...f.querySelectorAll(`[data-rows=${k}] .mp-row`)].map(r => Object.fromEntries([...r.querySelectorAll('[data-f]')].map(x => [x.dataset.f, x.value.trim()])))
          .filter(r => t === 'langs' ? r.lang : r.name);
        if (t === 'langs' && rows.some(r => !r.level)) return err('اختر مستوى كل لغة.');
        fields[k] = rows;
      } else if (t === 'emerg') {
        const n = f.em_name.value.trim(), r = f.em_relation.value, ph = toEnDigits(f.em_phone.value.trim());
        if ((n || ph) && !(n && r && /^01\d{9}$/.test(ph))) return err('جهة الطوارئ: الاسم وصلة القرابة وموبايل صحيح (11 رقماً).');
        fields.emergency = n ? { name: n, relation: r, phone: ph } : {};
      } else {
        const el = f.querySelector(`[name=${k}]`); if (!el) continue; let v = el.closest('[data-q]')?.hidden ? '' : el.value.trim();
        if (t === 'tel') { v = toEnDigits(v); if (v && !/^01\d{9}$/.test(v)) return err(`${MP_SECS[key].f.find(x => x[0] === k)[1]}: 11 رقماً ويبدأ بـ 01`); }
        fields[k] = v;
      }
    }
    const r = await busy(f.querySelector('[type=submit]'), () => call('UPDATE_MY_PROFILE', personId ? { fields, personId } : { fields }));
    if (!r.success) return err(r.message);
    closeModal(); toast(updActive() ? '✓ تم حفظ التعديل في ملفك. أكمل المراجعة ثم اضغط «بياناتي صحيحة» في آخر الصفحة.' : 'اتحفظ ✓');
    if (personId) { if (r.profile) S.person = r.profile; S.memAll = null; S.former = null; S.gaData = null; render(); return; }
    const me = await call('GET_ME'); if (me.success) S.me = me; render();
  };
}

// ───────── ملفي ─────────
const kv = (k, v) => `<div class="kv"><span>${esc(k)}</span><span>${v == null || v === '' ? '<span class="muted">—</span>' : esc(v)}</span></div>`;
// متابعة طلبات تعديل البيانات الوظيفية (للعضو): كل الطلبات بحالتها وتاريخها وسبب الرفض
const CR_ST = { 'معلّق': ['warn', '⏳ قيد المراجعة'], 'معتمد': ['ok', '✓ اتقبل واتعدّل'], 'مرفوض': ['bad', '✕ اترفض'] };
function crTrack(reqs) {
  const L = (reqs || []).filter(r => (r.entity || 'person') !== 'family').slice(0, S.crAll ? 50 : 4), all = (reqs || []).filter(r => (r.entity || 'person') !== 'family').length;
  if (!L.length) return '';
  const pend = L.some(r => r.status === 'معلّق');
  return `<div class="cr-trk"><div class="cr-trk-h"><b>📨 طلبات التعديل</b><span class="sp"></span>${pend ? '<button class="btn sm sec" data-act="myCrPrint">🖨️ طباعة الطلب</button>' : ''}</div>
    ${L.map(r => { const [cls, lbl] = CR_ST[r.status] || ['', r.status]; return `<div class="cr-it ${cls}"><div class="cr-it-t"><b>${esc(FIELD_LBL[r.field] || r.field)}</b><span class="pill ${cls}">${lbl}</span></div>
      <div class="cr-it-v">${r.old_value ? `<s>${esc(r.old_value)}</s> ← ` : ''}<b>${esc(r.new_value || '')}</b></div>
      <div class="cr-it-m">📅 قُدّم ${dt(String(r.created_at).slice(0, 10))}${r.decided_at ? ` · ${r.status === 'مرفوض' ? 'اترفض' : 'اتقرر'} ${dt(String(r.decided_at).slice(0, 10))}` : ''}</div>
      ${r.decision_note ? `<div class="cr-it-n">💬 ${esc(r.decision_note)}</div>` : ''}</div>`; }).join('')}
    ${all > 4 ? `<button class="btn sm sec" data-act="crAll" style="width:100%">${S.crAll ? 'عرض أقل' : `كل الطلبات (${all})`}</button>` : ''}</div>`;
}
function profileBody(pr, admin, part) {
  const p = pr.person, c = pr.completeness, em = p.emergency || {};
  const reqPending = (pr.requests || []).filter(r => r.status === 'معلّق');
  const P = {}; P.head = `
  <div class="card"><h2>${esc(p.full_name)}<span class="sp"></span>
      <span class="pill ${pr.eligibleToday ? 'ok' : 'warn'}">${pr.eligibleToday ? 'مستحق الدعم' : 'غير مستحق الدعم'}</span></h2>
    <div class="muted">الرقم الوظيفي ${esc(p.job_id || '—')}</div>
    <div class="prog"><div style="width:${c.percent}%"></div></div>
    <div class="row"><b>الملف مكتمل ${c.percent}%</b></div>
    ${c.missing.length ? `<div class="chips" style="margin-top:6px">${c.missing.map(m => `<span class="chip">${esc(m)}</span>`).join('')}</div>` : ''}
  </div>`; P.job = `
  <div class="card pf-inst">
    <div class="pf-inst-hd">
      <h2>البيانات الوظيفية والنقابية</h2>
      <div class="pf-inst-acts">
        ${admin && can('profile.edit') ? '<button class="btn sm gold" data-act="editAdmin">تعديل البيانات</button>' : ''}
        ${admin ? (can('profile.movement') ? '<button class="btn sm sec" data-act="movement">+ حركة</button><button class="btn sm sec" data-act="stateEdit">تغيير الحالة</button>' : '')
                : '<button class="btn sm sec" data-act="request">طلب تعديل</button>'}
        ${admin && can('profile.edit') ? '<button class="btn sm bad" data-act="personDel" title="حذف العضو">حذف</button>' : ''}
      </div>
    </div>
    ${pfTiles([
      ['التنظيم النقابي', p.union_org ? `<span class="pill ${p.union_org === 'النقابة العامة' ? 'ok' : 'warn'}">${esc(p.union_org)}</span>` : '', 1],
      ['الحالة', p.member_state ? `<span class="pill ${p.member_state === 'نشط' ? 'ok' : 'warn'}">${esc(p.member_state)}</span>` : '', 1],
      ['المسمى الوظيفي', p.job_title],
      ['جهة العمل', p.workplace],
      ['الدرجة الوظيفية', p.grade],
      ...(admin ? [['الرقم القومي', p.national_id, 0, 1]] : []),
      ['الرقم التأميني', p.insurance_no, 0, 1],
      ['تاريخ التعيين', p.hire_date ? dt(p.hire_date) : '', 1],
      ...(() => { const r = updActive() ? null : legalRetireInfo(p); return r ? [['تاريخ المعاش القانوني', `${dt(r.date)}${r.age ? ` <small class="muted">(سن ${r.age} — قانون 148)</small>` : ''}`, 1]] : []; })(),
      ...(p.monthly_dues != null && !updActive() ? [['الاستقطاع الشهري', p.monthly_dues]] : [])
    ])}
    ${admin ? (reqPending.length ? `<div class="alert warn" style="margin-top:10px">طلبات تعديل تحت المراجعة: ${reqPending.map(r => esc(FIELD_LBL[r.field] || r.field) + ' ← ' + esc(r.new_value)).join(' · ')}</div>` : '')
      : crTrack(pr.requests)}
    ${admin ? '' : mpUpd((pr.sec_upd || {}).job)}
  </div>`; P.personal = `
  <div class="card pf-inst">
    <div class="pf-inst-hd">
      <h2>${admin ? "البيانات الشخصية والتواصل" : "بياناتي الشخصية"}</h2>
      <div class="pf-inst-acts">${(!admin || can('profile.edit')) ? '<button class="btn sm sec" data-act="editSelf">تعديل</button>' : ''}</div>
    </div>
    ${pfTiles([
      ['الموبايل', p.phone, 0, 1],
      ['موبايل إضافي', p.phone2, 0, 1],
      ['البريد الإلكتروني', p.email, 0, 1],
      ['العنوان', p.address],
      ['المؤهل الدراسي', p.qualification],
      ['التخصص', p.specialization],
      ['الحالة الاجتماعية', p.marital_status],
      ['النوع', p.gender],
      ['تاريخ الميلاد', (p.birth_date || birthFromNid(p.national_id)) ? dt(p.birth_date || birthFromNid(p.national_id)) : '', 1],
      ['السن الحالي', exactAgeAr(p.birth_date || birthFromNid(p.national_id)), 0],
      ['فصيلة الدم', p.blood_type],
      ...(em.name ? [['جهة اتصال للطوارئ', `${em.name}${em.relation ? ' (' + em.relation + ')' : ''}${em.phone ? ' — ' + em.phone : ''}`]] : [])
    ])}
  </div>`; P.board = `
  ${(pr.board || []).length ? `<div class="card"><h2>🏛️ ${admin ? 'عضوية المجلس' : 'عضويتي في المجلس'}</h2>
    <div class="tl">${pr.board.map(b => `<div class="it"><b>${esc(b.role)}</b>
      <div class="muted">${esc(b.term)} · من ${dt(b.from_date)}${b.to_date ? ' إلى ' + dt(b.to_date) : ' — حتى الآن'} · ${esc(b.join_method)}</div></div>`).join('')}</div></div>` : ''}`;
  P.career = `<div class="card"><h2>🕓 ${admin ? 'المسيرة الوظيفية' : 'مسيرتي'}</h2>${movementsHTML(pr, admin)}</div>`;
  return part ? P[part] : P.head + P.job + P.personal + P.board + P.career;
}
// بطاقات بيانات احترافية: [أيقونة، العنوان، القيمة، html؟، أرقام LTR؟، عرض كامل؟]
function pfTiles(items) {
  // القيمة الطويلة (أكثر من ~18 حرفاً) تأخذ عرض السطر كله في تخطيط الموبايل (العنوان فوق القيمة بعمودين)
  const wide = v => { const t = String(v || '').replace(/<[^>]+>/g, ''); return t.length > 18 || t.includes('@'); };
  return `<table class="pf-tbl"><tbody>${items.map(([l, v, html, ltr]) => `<tr${wide(v) ? ' class="w"' : ''}>
    <th>${esc(l)}</th>
    <td${ltr ? ' class="pf-ltr"' : ''}>${v ? (html ? v : esc(v)) : '<span class="pf-na">—</span>'}</td>
  </tr>`).join('')}</tbody></table>`;
}
const MV_ICON = { member_state: '🔖', union_org: '🏛️', workplace: '📍', job_title: '💼', grade: '🎖️' };
function movementsHTML(pr, admin = false) {
  const all = pr.movements || [];
  if (!all.length) return '<div class="empty">لا توجد حركات مسجّلة</div>';
  const hire = (pr.person || {}).hire_date, PH = '2000-01-01';
  const realDate = x => x.effective_date && x.effective_date !== PH ? x.effective_date : null;
  const ORDER = ['job_title', 'grade', 'workplace', 'union_org', 'member_state'];
  const fields = [...new Set(all.map(x => x.field))].sort((a, b) => (ORDER.indexOf(a) + 1 || 99) - (ORDER.indexOf(b) + 1 || 99));
  const days = d => d ? Math.max(0, Math.round((Date.now() - new Date(d)) / 864e5)) : null;
  return `<div class="cr2">${fields.map(f => {
    // ترتيب زمني تصاعدي ثم دمج القيم المتكررة المتتالية (بيانات الاستيراد كثيراً ما تكرر نفس القيمة)
    const seq = all.filter(x => x.field === f).sort((a, b) => String(a.effective_date).localeCompare(String(b.effective_date)) || String(a.created_at).localeCompare(String(b.created_at)));
    const steps = []; seq.forEach(x => { const last = steps[steps.length - 1];
      if (last && String(last.to_value).trim() === String(x.to_value).trim()) { if (!realDate(last) && realDate(x)) Object.assign(last, { effective_date: x.effective_date }); last.ids.push(x.id); return; }
      steps.push({ ...x, ids: [x.id] }); });
    const cur = steps[steps.length - 1], since = realDate(cur) || (steps.length === 1 ? hire : null), d = days(since);
    const prev = steps.slice(0, -1).reverse();
    const kind = x => /افتتاحي|استيراد/.test(x.kind || '') ? '' : x.kind;
    const del = x => admin && can('users.manage') ? x.ids.filter(Boolean).map(id => `<button type="button" class="cr2-del" data-mvdel="${esc(id)}" title="حذف هذه الحركة (المدير)">🗑️</button>`).join('') : '';
    return `<div class="cr2-f"><div class="cr2-hd"><span class="cr2-i">${MV_ICON[f] || '•'}</span><small>${esc(FIELD_LBL[f] || f)}</small>${kind(cur) ? `<span class="pill">${esc(kind(cur))}</span>` : ''}${del(cur)}</div>
      <div class="cr2-v">${esc(cur.to_value || '—')}</div>
      <div class="cr2-m">${since ? `<span>📅 منذ ${dt(since)}</span>` : ''}${d != null ? `<span>⏳ ${durTxt(d).replace('مدة ', '')}</span>` : ''}${cur.decision_ref ? `<span>📄 قرار ${esc(cur.decision_ref)}</span>` : ''}</div>
      ${prev.length ? `<details class="cr2-prev"><summary>السابق (${numAr(prev.length)})</summary>${prev.map(x => `<div class="cr2-p"><b>${esc(x.to_value || '—')}</b><small>${realDate(x) ? dt(x.effective_date) : 'قبل ذلك'}${kind(x) ? ' · ' + esc(kind(x)) : ''}${x.decision_ref ? ' · قرار ' + esc(x.decision_ref) : ''}</small>${del(x)}</div>`).join('')}</details>` : ''}</div>`;
  }).join('')}</div>`;
}
const durTxt = d => { const y = Math.floor(d / 365), mo = Math.floor((d % 365) / 30);
  return 'مدة ' + ([y ? y + ' سنة' : '', mo ? mo + ' شهر' : ''].filter(Boolean).join(' و') || d + ' يوم'); };

function selfForm(p) {
  const em = p.emergency || {};
  return `<h3>تعديل بياناتي الشخصية</h3><form id="sf">
    <div class="grid2">
      <label class="f"><span>الموبايل (واتساب)</span><input class="input" name="phone" inputmode="tel" value="${esc(p.phone)}" placeholder="01xxxxxxxxx"></label>
      <label class="f"><span>موبايل 2</span><input class="input" name="phone2" inputmode="tel" value="${esc(p.phone2)}"></label></div>
    <label class="f"><span>البريد الإلكتروني</span><input class="input" name="email" type="email" value="${esc(p.email)}"></label>
    <label class="f"><span>العنوان</span><input class="input" name="address" value="${esc(p.address)}"></label>
    <div class="grid2">
      <label class="f"><span>المؤهل</span><select class="input" name="qualification">${options(listOpts('qualification'), p.qualification)}</select></label>
      <label class="f"><span>الحالة الاجتماعية</span><select class="input" name="marital_status">${options(MARITAL, p.marital_status)}</select></label></div>
    <label class="f"><span>التخصص / طبيعة العمل</span><input class="input" name="specialization" value="${esc(p.specialization)}"></label>
    <div class="grid2">
      <label class="f"><span>فصيلة الدم</span><select class="input" name="blood_type">${options(['A+','A-','B+','B-','AB+','AB-','O+','O-'], p.blood_type)}</select></label>
      <label class="f"><span>احتياجات خاصة / أمراض مزمنة</span><input class="input" name="special_needs" value="${esc(p.special_needs)}" placeholder="اختياري — يفيد في الرحلات"></label></div>
    <b>للطوارئ</b>
    <div class="grid2">
      <label class="f"><span>الاسم</span><input class="input" name="em_name" value="${esc(em.name)}"></label>
      <label class="f"><span>صلته</span><input class="input" name="em_relation" value="${esc(em.relation)}"></label></div>
    <label class="f"><span>موبايله</span><input class="input" name="em_phone" inputmode="tel" value="${esc(em.phone)}"></label>
    <div id="ferr"></div>
    <div class="acts"><button class="btn" type="submit">حفظ</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`;
}
function bindSelfForm(personId) {
  $('#modal [data-close]').onclick = closeModal;
  $('#sf').onsubmit = async e => {
    e.preventDefault();
    const d = formData(e.target);
    const fields = { phone: d.phone, phone2: d.phone2, email: d.email, address: d.address, qualification: d.qualification,
      marital_status: d.marital_status, specialization: d.specialization, blood_type: d.blood_type, special_needs: d.special_needs,
      emergency: d.em_name || d.em_phone ? { name: d.em_name, relation: d.em_relation, phone: d.em_phone } : null };
    for (const k of ['phone', 'phone2']) if (fields[k] && !/^01\d{9}$/.test(fields[k])) {
      $('#ferr').innerHTML = `<div class="alert bad">${FIELD_LBL[k]} لازم 11 رقم ويبدأ بـ 01</div>`; return; }
    if (fields.emergency === null) delete fields.emergency;
    const r = await busy(e.target.querySelector('[type=submit]'), () => personId
      ? call('SAVE_PERSON', { id: personId, fields }) : call('UPDATE_MY_PROFILE', { fields }));
    if (!r.success) { $('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
    closeModal(); toast('اتحفظ ✓');
    if (personId) { S.person = r.profile; } else { S.me.profile = r.profile; }
    render();
  };
}

function requestForm(p) {
  const fields = ['workplace', 'job_title', 'grade', 'union_org', 'member_state', 'full_name', 'national_id', 'insurance_no', 'hire_date'];
  return `<h3>طلب تعديل بيان</h3><form id="rf">
    <label class="f"><span>البيان</span><select class="input" name="field" required>${fields.map(f => `<option value="${f}">${FIELD_LBL[f]}</option>`).join('')}</select></label>
    <label class="f"><span>القيمة الجديدة</span><input class="input" name="newValue" required></label>
    <label class="f"><span>السبب / المستند</span><input class="input" name="reason" placeholder="مثلاً: قرار نقل رقم ..."></label>
    <div id="ferr"></div>
    <div class="acts"><button class="btn" type="submit">إرسال الطلب</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`;
}

// ───────── سجلي مع النقابة (المرحلة 6) ─────────
const HIST_G = [['', 'الكل'], ['ben', '🤝 الدعم'], ['act', '🎫 الأنشطة'], ['grant', '🎁 المنح'], ['job', '🏢 الوظيفة'], ['board', '🏛️ المجلس'], ['req', '📝 الطلبات'], ['fam', '👨‍👩‍👧 الأسرة']];
function historyView() {
  const all = (S.hist || []).filter((x, i, a) => !(x.g === 'job' && /استيراد|افتتاحي/.test(x.t || '')) && a.findIndex(y => y.t === x.t && y.date === x.date && (y.s || '') === (x.s || '')) === i), g = S.histG || '';
  const it = g ? all.filter(x => x.g === g) : all, sum = it.reduce((a, x) => a + (+x.amount || 0), 0);
  const years = [...new Set(it.map(x => String(x.date).slice(0, 4)))];
  return `<div class="card"><h2>🕓 سجلي مع النقابة</h2>
    <div class="hist-f">${HIST_G.filter(([k]) => !k || all.some(x => x.g === k)).map(([k, l]) => `<button class="chip ${g === k ? 'on' : ''}" data-histg="${k}">${l}</button>`).join('')}</div>
    <div class="muted" style="margin:6px 0 10px">${numAr(it.length)} حدث${sum ? ` · إجمالي المبالغ ${money(sum)}` : ''}</div>
    ${it.length ? years.map(y => `<div class="hist-y">${y.replace(/\d/g, c => "٠١٢٣٤٥٦٧٨٩"[c])}</div><div class="hist">${it.filter(x => String(x.date).startsWith(y)).map(x => `<div class="hist-it">
      <i>${x.i}</i><div><b>${esc(x.t)}</b>${x.s ? `<small>${esc(x.s)}</small>` : ''}</div>
      <div class="hist-m">${x.amount ? `<b>${money(x.amount)}</b>` : ''}<small>${dt(x.date)}</small></div></div>`).join('')}</div>`).join('')
      : '<div class="empty">لا يوجد شيء مسجّل بعد</div>'}</div>`;
}

// ───────── الصورة الشخصية: رفع وقص مربع في المتصفح ⇒ JPEG صغير ⇒ اعتماد المسؤول ─────────
function photoModal(p, fm) {
  const st = fm ? fm.photo_status : p.photo_status;
  return `<h3>📷 ${fm ? 'صورة ' + esc(nameTokens(fm.full_name).join(' ')) : 'الصورة الشخصية'}</h3>
    ${st === 'معلّقة' ? '<div class="alert warn">⏳ صورتك الجديدة بانتظار اعتماد النقابة. لحد ما تتعتمد هتفضل الصورة الحالية.</div>' : ''}
    ${st === 'مرفوضة' ? `<div class="alert bad">الصورة الأخيرة اترفضت${p.photo_note ? ': ' + esc(p.photo_note) : ''}. ارفع صورة تانية.</div>` : ''}
    <div class="ph-crop" id="phc"><div class="ph-hint">${fm ? famImg(fm) : photoImg(p)}</div></div>
    <div id="phz" hidden><label class="f"><span>تكبير</span><input type="range" id="phzr" min="1" max="3" step="0.01" value="1"></label>
      <div class="muted" style="font-size:12px;margin-top:-6px">اسحب الصورة وكبّرها لحد ما الوجه والكتفين يملوا الدائرة.</div></div>
    <div class="muted" style="font-size:12.5px;margin:8px 0">صورة حديثة وواضحة للوجه، بخلفية فاتحة. ${fm ? 'هتظهر في «أسرتي» بعد اعتماد النقابة.' : 'هتظهر في ملفك وعلى بطاقة العضوية بعد اعتماد النقابة.'}</div>
    <input type="file" id="phf" accept="image/*" hidden>
    <div id="ferr"></div>
    <div class="acts"><button class="btn" type="button" id="phpick">📁 اختيار صورة</button><button class="btn" type="button" id="phsave" hidden>إرسال للاعتماد</button>
      ${(fm ? fm.photo_path : p.has_photo) || st === 'معلّقة' ? '<button class="btn bad" type="button" id="phdel">حذف الصورة</button>' : ''}<button class="btn sec" type="button" data-close>إغلاق</button></div>`;
}
function bindPhotoModal(p, fm) {
  const fx = fm ? { familyId: fm.id } : {}, key = fm ? 'f:' + fm.id : p.id;
  $('#modal [data-close]').onclick = closeModal; hydratePhotos();
  const box = $('#phc'), SZ = 280, OUT = 480; let img, z = 1, x = 0, y = 0, base = 1, cv;
  const draw = () => { const c = cv.getContext('2d'), k = base * z, w = img.width * k, h = img.height * k;
    x = Math.min(0, Math.max(SZ - w, x)); y = Math.min(0, Math.max(SZ - h, y)); c.fillStyle = '#fff'; c.fillRect(0, 0, SZ, SZ); c.drawImage(img, x, y, w, h); };
  $('#phpick').onclick = () => $('#phf').click();
  $('#phf').onchange = () => { const f = $('#phf').files[0]; if (!f) return;
    if (!/^image\//.test(f.type)) return $('#ferr').innerHTML = '<div class="alert bad">اختار ملف صورة.</div>';
    const u = URL.createObjectURL(f); img = new Image(); img.onload = () => {
      if (img.width < 200 || img.height < 200) { $('#ferr').innerHTML = '<div class="alert bad">الصورة صغيرة جداً — اختار صورة أوضح.</div>'; return; }
      $('#ferr').innerHTML = ''; base = SZ / Math.min(img.width, img.height); z = 1; $('#phzr').value = 1;
      x = (SZ - img.width * base) / 2; y = (SZ - img.height * base) * (img.height > img.width ? 0.22 : 0.5);   // الصورة الطولية: الوجه عادةً في الثلث العلوي
      box.innerHTML = `<canvas width="${SZ}" height="${SZ}"></canvas><div class="ph-ring"></div>`; cv = box.querySelector('canvas'); draw();
      $('#phz').hidden = false; $('#phsave').hidden = false;
      let drag = null; cv.onpointerdown = e => { drag = [e.clientX - x, e.clientY - y]; cv.setPointerCapture(e.pointerId); };
      cv.onpointermove = e => { if (drag) { x = e.clientX - drag[0]; y = e.clientY - drag[1]; draw(); } }; cv.onpointerup = () => drag = null;
    }; img.src = u; };
  $('#phzr').oninput = e => { const nz = +e.target.value, c = SZ / 2; x = c - (c - x) * nz / z; y = c - (c - y) * nz / z; z = nz; draw(); };
  $('#phsave').onclick = async () => {
    const o = document.createElement('canvas'); o.width = o.height = OUT; const c = o.getContext('2d'), k = OUT / SZ;
    c.fillStyle = '#fff'; c.fillRect(0, 0, OUT, OUT); c.drawImage(img, x * k, y * k, img.width * base * z * k, img.height * base * z * k);
    let q = 0.86, data; do { data = o.toDataURL('image/jpeg', q).split(',')[1]; q -= 0.1; } while (data.length * 0.75 > 380000 && q > 0.3);
    const r = await busy($('#phsave'), () => call('PHOTO_UPLOAD', { data, ...fx }));
    if (!r.success) { $('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
    S.me.profile = r.profile; closeModal(); toast('اتبعتت للنقابة للاعتماد ✓'); render(); };
  const del = $('#phdel'); if (del) del.onclick = async () => {
    if (!(await uiConfirm('هتتشال صورتك من الملف والبطاقة وترجع الصورة الافتراضية. متأكد؟', { title: 'حذف الصورة', tone: 'bad', okText: 'حذف' }))) return;
    const r = await busy(del, () => call('PHOTO_REMOVE', fx)); if (!r.success) return toast(r.message, true);
    delete S.photos[key]; S.me.profile = r.profile; closeModal(); toast('اتشالت'); render(); };
}

// ───────── الأسرة ─────────
// الصف المقترح من تاريخ الميلاد: السن في 1 أكتوبر من العام الدراسي الحالي (اقتراح فقط — العضو يختار)
function suggestGrade(bd) {
  if (!bd) return null;
  const b = new Date(bd), n = new Date(), y = n.getMonth() >= 8 ? n.getFullYear() : n.getFullYear() - 1, ref = new Date(y, 9, 1);
  let a = ref.getFullYear() - b.getFullYear(); if (ref < new Date(ref.getFullYear(), b.getMonth(), b.getDate())) a--;
  const T = { 4: ['رياض أطفال', 'كي جي 1'], 5: ['رياض أطفال', 'كي جي 2'], 6: ['ابتدائي', '1 ابتدائي'], 7: ['ابتدائي', '2 ابتدائي'], 8: ['ابتدائي', '3 ابتدائي'],
    9: ['ابتدائي', '4 ابتدائي'], 10: ['ابتدائي', '5 ابتدائي'], 11: ['ابتدائي', '6 ابتدائي'], 12: ['إعدادي', '1 إعدادي'], 13: ['إعدادي', '2 إعدادي'],
    14: ['إعدادي', '3 إعدادي'], 15: ['ثانوي', '1 ثانوي'], 16: ['ثانوي', '2 ثانوي'], 17: ['ثانوي', '3 ثانوي'], 18: ['جامعي', 'الفرقة الأولى'],
    19: ['جامعي', 'الفرقة الثانية'], 20: ['جامعي', 'الفرقة الثالثة'], 21: ['جامعي', 'الفرقة الرابعة'] };
  return a < 4 ? { stage: 'لم يلتحق', grade: '' } : T[a] ? { stage: T[a][0], grade: T[a][1] } : null;
}
const KIDS = ['ابن', 'ابنة', 'حفيد', 'حفيدة'];
// مسارات الأسرة: لكل مسار لون وأيقونة وزر إضافة بصلة القرابة جاهزة
const FAM_TRK = [
  { k: 'sp', t: 'الزوج / الزوجة', i: '💍', rel: ['زوج', 'زوجة'], add: g => g === 'أنثى' ? 'زوج' : 'زوجة' },
  { k: 'kid', t: 'الأبناء', i: '🧒', rel: ['ابن', 'ابنة'], add: () => 'ابن' },
  { k: 'par', t: 'الوالدان', i: '🏡', rel: ['أب', 'أم'], add: () => 'أب' },
  { k: 'oth', t: 'أقارب آخرون', i: '👪', rel: null, add: () => 'أخ' }];
// صورة فرد الأسرة: المعتمدة (PHOTO_GET familyId) وإلا الافتراضية حسب النوع والسن
const famImg = m => { const k = 'f:' + m.id, d = avSrc(m.gender, m.birth_date, m.relation);
  return `<img class="ph" alt="" src="${S.photos[k] || d}"${m.photo_path && !S.photos[k] ? ` data-fphoto="${m.id}"` : ''}>`; };
const famCnt = (n, one, two, many) => n === 1 ? one : n === 2 ? two : `${n} ${many}`;
const famKidsTxt = l => { const b = l.filter(m => ['ابن', 'حفيد'].includes(m.relation)).length, g = l.length - b;
  return [b && famCnt(b, 'ولد', 'ولدان', 'أولاد'), g && famCnt(g, 'بنت', 'بنتان', 'بنات')].filter(Boolean).join(' و'); };
// أيام حتى عيد الميلاد القادم (0 = اليوم)
const famBdayIn = bd => { if (!bd) return null; const b = new Date(bd), n = new Date(); n.setHours(0, 0, 0, 0);
  let x = new Date(n.getFullYear(), b.getMonth(), b.getDate()); if (x < n) x = new Date(n.getFullYear() + 1, b.getMonth(), b.getDate()); return Math.round((x - n) / 864e5); };
// مرحلة العام الدراسي القادم (للتنبيه بالانتقال: ابتدائي ← إعدادي …)
const famNextStage = bd => { if (!bd) return null; const d = new Date(bd); d.setFullYear(d.getFullYear() - 1); return suggestGrade(d.toISOString().slice(0, 10)); };
const STAGE_TXT = { 'ابتدائي': 'المرحلة الابتدائية', 'إعدادي': 'المرحلة الإعدادية', 'ثانوي': 'المرحلة الثانوية', 'جامعي': 'الجامعة' };
function familyView(pr, admin, embed) {
  const f = (pr.family || []).filter(m => m.active !== false), pend = pr.fam_pending || [], edit = !admin || can('profile.edit');
  const g = (pr.person || {}).gender, inTrk = (t, m) => t.rel ? t.rel.includes(m.relation) : !FAM_TRK.some(x => x.rel && x.rel.includes(m.relation));
  const card = m => {
    const kid = KIDS.includes(m.relation), sg = kid && m.birth_date ? suggestGrade(m.birth_date) : null;
    const off = sg && sg.grade && m.edu_grade && sg.grade !== m.edu_grade && sg.stage !== 'جامعي';
    const req = [['الرقم القومي', m.national_id], ['تاريخ الميلاد', m.birth_date], ...(kid ? [['المرحلة الدراسية', m.edu_stage], ['نوع المدرسة', m.school_type]] : []), ['الصورة', m.photo_path || m.photo_status === 'معلّقة']];
    const miss = req.filter(x => !x[1]).map(x => x[0]), pct = Math.round(100 * (req.length - miss.length) / req.length);
    const chip = (i, v, c = '') => v ? `<span class="fc ${c}">${i ? i + ' ' : ''}${v}</span>` : '';
    const nm = String(m.full_name || '').trim().split(/\s+/), age = exactAgeYears(m.birth_date);
    const edu = kid ? [m.edu_grade || m.edu_stage, m.school_type].filter(Boolean).map(esc).join(' · ') : '';
    const bd = famBdayIn(m.birth_date), nx = kid && sg ? famNextStage(m.birth_date) : null;
    const stageUp = nx && sg && nx.stage !== sg.stage && STAGE_TXT[nx.stage] && sg.stage !== 'لم يلتحق';
    const pendPh = m.photo_status === 'معلّقة', canPh = !admin;
    const notes = [
      bd != null && bd <= 7 ? `<a class="fmn bday" href="#/occasions">🎂 ${bd === 0 ? 'عيد ميلاده النهارده! 🎉' : bd === 1 ? 'عيد ميلاده بكرة' : `عيد ميلاده بعد ${bd} أيام`}</a>` : '',
      stageUp ? `<div class="fmn up">🎓 ينتقل إلى ${STAGE_TXT[nx.stage]} العام الدراسي القادم — حدّث بياناته الدراسية</div>` : '',
      off ? `<div class="fmn up">💡 حسب السن غالباً «${esc(sg.grade)}»</div>` : '',
      pend.includes(m.id) ? '<div class="fmn wait">⏳ طلب تعديل قيد المراجعة</div>' : ''].join('');
    return `<div class="fmc">
      <${canPh ? `button type="button" data-act="famPhoto" data-id="${m.id}" title="صورة ${esc(nm[0] || '')}"` : 'div'} class="fmc-av">${famImg(m)}${pendPh ? '<i class="fmc-pend" title="بانتظار الاعتماد">⏳</i>' : canPh ? '<i class="fmc-cam">📷</i>' : ''}</${canPh ? 'button' : 'div'}>
      <div class="fmc-b"><b class="fmc-n">${esc(nm.slice(0, 2).join(' '))}</b>${nm.length > 2 ? `<small class="fmc-n2">${esc(nm.slice(2).join(' '))}</small>` : ''}
        <div class="fmc-c">${chip('', esc(m.relation), 'rel')}${age != null ? chip('🎂', age + ' سنة') : ''}${edu ? chip('🎒', edu) : ''}${m.edu_track ? chip('📚', esc(m.edu_track)) : ''}
          ${m.university ? chip('🎓', esc(m.university + (m.faculty ? ' — ' + m.faculty : ''))) : ''}${m.special_needs ? chip('♿', 'ذوي الهمم') : ''}
          ${+m.acts_year ? chip('🚌', `شارك في ${famCnt(+m.acts_year, 'نشاط', 'نشاطين', 'أنشطة')} السنة دي`, 'act') : ''}</div>
        <div class="fmc-pct ${pct === 100 ? 'full' : pct >= 60 ? 'mid' : 'low'}" title="${miss.length ? 'ناقص: ' + esc(miss.join('، ')) : 'البيانات مكتملة'}"><s style="width:${pct}%"></s><span>${pct === 100 ? '✓ البيانات مكتملة' : `البيانات ${pct}% · ناقص: ${esc(miss.join('، '))}`}</span></div>
        ${notes}</div>
      ${edit ? `<button class="fmc-ed" data-act="editFam" data-id="${m.id}" title="تعديل" aria-label="تعديل"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/></svg></button>` : ''}</div>`;
  };
  const trk = t => { const l = f.filter(m => inTrk(t, m)); if (!l.length && (t.k === 'oth' || t.k === 'par')) return '';
    const sub = t.k === 'kid' && l.length ? famKidsTxt(l) : l.length > 1 ? String(l.length) : '';
    return `<div class="ftrk ftrk-${t.k}"><div class="ftrk-h"><i>${t.i}</i><b>${t.t}</b>${sub ? `<small>${sub}</small>` : ''}<span class="sp"></span>
      ${edit && !(t.k === 'sp' && l.length && g !== 'ذكر') ? `<button class="fadd" data-act="addFam" data-rel="${t.add(g)}">+ إضافة</button>` : ''}</div>
      ${l.length ? l.map(card).join('') : `<div class="ftrk-e">${t.k === 'sp' ? 'لم تُسجَّل بعد' : 'لا يوجد أبناء مسجّلون'}</div>`}</div>`; };
  // شريط الملخص: صور الأسرة متراكبة + عدد الأفراد وتوزيعهم
  const relCnt = {}; f.forEach(m => { relCnt[m.relation] = (relCnt[m.relation] || 0) + 1; });
  const sumTxt = Object.entries(relCnt).map(([r, n]) => n > 1 ? `${n} ${r === 'ابن' ? 'أولاد' : r === 'ابنة' ? 'بنات' : r}` : r === 'ابن' ? 'ولد' : r === 'ابنة' ? 'بنت' : r).join(' · ');
  const strip = f.length ? `<div class="fsum"><div class="fsum-av">${f.slice(0, 5).map(famImg).join('')}</div><div><b>${famCnt(f.length, 'فرد واحد', 'فردان', 'أفراد')}</b><small>${esc(sumTxt)}</small></div></div>` : '';
  return `<div class="card fam2 ${embed ? 'mp-sec' : ''}" ${embed ? 'id="mp-fam"' : ''}><h2>👨‍👩‍👧 ${admin ? 'الأسرة' : 'أسرتي'}<span class="sp"></span>
      ${edit ? '<button class="btn sm" data-act="addFam">+ إضافة فرد</button>' : ''}</h2>
    ${strip}
    ${!admin && !embed ? '<div class="muted fam-tip">اكتب الرقم القومي لكل فرد — هنستنتج منه تاريخ الميلاد والنوع، ونقترح الصف الدراسي للأبناء. اضغط صورة أي فرد لرفع صورته.</div>' : ''}
    ${FAM_TRK.map(trk).join('')}</div>`;
}
function famGradeOpts(stage, sel) {
  const l = (S.lists.edu_grade || []).filter(x => x.parent === stage).map(x => x.value);
  if (sel && !l.includes(sel)) l.unshift(sel);
  return options(l, sel);
}
const FAM_UNI_STAGES = ['جامعي', 'خريج'];
function famForm(m = {}, canDel = true, self = false) {
  const lock = self && m.id && m.national_id, kid = !m.relation || KIDS.includes(m.relation);
  const rel = listOpts('relation', RELATIONS); if (m.relation && !rel.includes(m.relation)) rel.push(m.relation);
  const st = listOpts('school_type'); if (m.school_type && !st.includes(m.school_type)) st.push(m.school_type);
  return `<h3>${m.id ? 'تعديل' : 'إضافة'} فرد من الأسرة</h3><form id="ff">
    ${lock ? '<div class="alert warn">🔒 تغيير الاسم أو الرقم القومي أو صلة القرابة يُرسَل كطلب تعديل للنقابة. باقي البيانات تتحفظ فوراً.</div>' : ''}
    <label class="f"><span>الرقم القومي</span><input class="input" name="national_id" inputmode="numeric" maxlength="14" dir="ltr" value="${esc(m.national_id)}" placeholder="14 رقم"></label>
    <div id="fnid" class="nid-box"></div>
    <label class="f"><span>الاسم رباعي</span><input class="input" name="full_name" value="${esc(m.full_name)}" required></label>
    <div class="grid2">
      <label class="f"><span>صلة القرابة</span><select class="input" name="relation" required>${options(rel, m.relation)}</select></label>
      <label class="f"><span>النوع</span><select class="input" name="gender">${options(['ذكر', 'أنثى'], m.gender)}</select></label></div>
    <label class="f"><span>تاريخ الميلاد</span><input class="input" type="date" name="birth_date" value="${esc(m.birth_date)}"></label>
    <div id="fedu" ${kid ? '' : 'hidden'}><b>🎒 الدراسة</b>
      <div class="grid2">
        <label class="f"><span>المرحلة</span><select class="input" name="edu_stage">${options(listOpts('edu_stage'), m.edu_stage)}</select></label>
        <label class="f"><span>الصف</span><select class="input" name="edu_grade">${famGradeOpts(m.edu_stage, m.edu_grade)}</select></label></div>
      <div id="fsug"></div>
      <div class="grid2" id="fsch">
        <label class="f"><span>نوع المدرسة</span><select class="input" name="school_type">${options(st, m.school_type)}</select></label>
        <label class="f" id="ftrk"><span>الشعبة</span><select class="input" name="edu_track">${options(listOpts('edu_track'), m.edu_track)}</select></label></div>
      <div id="funi">
        <label class="f"><span>الجامعة / المعهد</span>${uniSelect(m.university)}</label>
        <label class="f"><span>الكلية / القسم</span><span id="ffac">${facSelect(m.university, m.faculty)}</span></label></div></div>
    <label class="f row"><input type="checkbox" name="special_needs" ${m.special_needs ? 'checked' : ''}> من ذوي الهمم</label>
    ${lock ? '<label class="f"><span>سبب التعديل (لو غيّرت الاسم أو الرقم)</span><input class="input" name="reason" placeholder="مثال: تصحيح خطأ في الاسم"></label>' : ''}
    <div id="ferr"></div>
    <div class="acts"><button class="btn" type="submit">حفظ</button>
      ${m.id && canDel ? '<button class="btn bad" type="button" data-act="delFam">حذف</button>' : ''}
      <button class="btn sec" type="button" data-close>إلغاء</button></div></form>`;
}
function bindFamForm(m, personId) {
  $('#modal [data-close]').onclick = closeModal;
  const f = $('#ff'), el = n => f.elements[n];
  const after = r => { closeModal(); if (personId) S.person = r.profile; else S.me.profile = r.profile; render(); };
  const sync = () => {   // إظهار الدراسة للأبناء، والشعبة للثانوي، واقتراح الصف من السن
    const kid = KIDS.includes(el('relation').value) || !el('relation').value;
    $('#fedu').hidden = !kid;
    const stg = el('edu_stage').value, uniStage = FAM_UNI_STAGES.includes(stg), noSch = ['', 'لم يلتحق', 'لا ينطبق'].includes(stg);
    $('#funi').hidden = !uniStage; $('#fsch').hidden = uniStage || noSch;
    $('#ftrk').hidden = stg !== 'ثانوي';
    const sg = kid && suggestGrade(el('birth_date').value);
    $('#fsug').innerHTML = sg && (sg.stage !== el('edu_stage').value || (sg.grade && sg.grade !== el('edu_grade').value))
      ? `<button type="button" class="chip" id="fsugb">💡 المقترح حسب السن: ${esc(sg.grade || sg.stage)} — اضغط للاختيار</button>` : '';
    const b = $('#fsugb'); if (b) b.onclick = () => { el('edu_stage').value = sg.stage; el('edu_grade').innerHTML = famGradeOpts(sg.stage, sg.grade); el('edu_grade').value = sg.grade; sync(); };
  };
  const nid = () => {
    const v = el('national_id').value.replace(/[٠-٩]/g, c => '٠١٢٣٤٥٦٧٨٩'.indexOf(c)).replace(/\D/g, '');
    if (v !== el('national_id').value) el('national_id').value = v;
    const box = $('#fnid');
    if (!v) { box.innerHTML = ''; el('birth_date').readOnly = false; el('gender').disabled = false; return; }
    if (v.length < 14) { box.innerHTML = `<small class="muted">${numAr(v.length)} / ١٤</small>`; return; }
    const i = natidInfo(v);
    if (!i.valid) { box.innerHTML = `<small class="bad-t">⚠️ ${esc(i.error)}</small>`; return; }
    el('birth_date').value = i.birthDate; el('birth_date').readOnly = true; el('gender').value = i.gender; el('gender').disabled = true;
    box.innerHTML = `<small class="ok-t">✓ ${esc(i.gender)} · مواليد ${esc(i.birthDate)} (${numAr(i.age)} سنة) · ${esc(i.govName)}</small>`;
    sync();
  };
  el('national_id').oninput = nid; el('relation').onchange = sync; el('birth_date').onchange = sync;
  el('edu_stage').onchange = () => { el('edu_grade').innerHTML = famGradeOpts(el('edu_stage').value, ''); sync(); };
  el('edu_grade').onchange = sync;
  el('university').onchange = () => { $('#ffac').innerHTML = facSelect(el('university').value, ''); };
  nid(); sync();
  const del = $('#modal [data-act=delFam]');
  if (del) del.onclick = async () => {
    if (!(await uiConfirm(`هل تريد إزالة «${m.full_name}» من أفراد الأسرة الحاليين؟ ستظل البيانات التاريخية محفوظة في السجل.`, { title: '🗑️ حذف فرد من الأسرة', tone: 'bad', okText: 'حذف من الأسرة' }))) return;
    const r = await busy(del, () => call('REMOVE_MY_FAMILY_MEMBER', { id: m.id }));
    if (!r.success) return toast(r.message, true); toast('اتشال'); after(r);
  };
  f.onsubmit = async e => {
    e.preventDefault();
    el('gender').disabled = false; const d = formData(f); nid(); if (m.id) d.id = m.id;
    if (d.national_id && !natidInfo(d.national_id).valid) { $('#ferr').innerHTML = `<div class="alert bad">${esc(natidInfo(d.national_id).error)}</div>`; return; }
    d.faculty = el('faculty').value;   // قد يكون معطّلاً فلا يُلتقط
    if ($('#fedu').hidden) { d.edu_stage = d.edu_grade = d.school_type = d.edu_track = d.university = d.faculty = ''; }
    else {
      if (d.edu_stage !== 'ثانوي') d.edu_track = '';
      if ($('#funi').hidden) d.university = d.faculty = '';
      if ($('#fsch').hidden) d.school_type = d.edu_track = '';
    }
    const r = await busy(f.querySelector('[type=submit]'), () => personId
      ? call('SAVE_FAMILY_MEMBER', { personId, member: d }) : call('SAVE_MY_FAMILY_MEMBER', { member: d }));
    if (!r.success) { $('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
    toast(r.pending ? 'اتحفظ ✓ — وتغيير الاسم/الرقم القومي اتبعت للنقابة للمراجعة' : 'اتحفظ ✓'); after(r);
  };
}

// ───────── حسابي ─────────
function accountView() {
  return `${S.kind === 'staff' ? myRolesHTML() : ''}<div class="card"><h2>⚙️ حسابي</h2>
      ${isStaff() && S.me.username ? `${S.me.mustChange ? '<div class="alert warn">لازم تغيّر كلمة المرور المؤقتة دلوقتي.</div>' : ''}
      <form id="pw"><label class="f"><span>كلمة المرور الحالية</span><input class="input" type="password" name="oldPassword" required></label>
        <label class="f"><span>كلمة المرور الجديدة (8 أحرف على الأقل)</span><input class="input" type="password" name="newPassword" minlength="8" required></label>
        <div id="ferr"></div><button class="btn" type="submit">تغيير كلمة المرور</button></form>`
      : ''}
      ${isStaff() ? secView() : ''}
      <a class="btn sec block" href="#/help" style="margin-top:14px;display:block;text-align:center;text-decoration:none">❓ مركز المساعدة</a>
      <button class="btn bad block" style="margin-top:10px" data-act="logout">تسجيل الخروج</button></div>`;
}

// ───────── الأمان: التحقق بخطوتين (TOTP مجاني) · الجلسات · سجل الدخول ─────────
function secView() {
  const x = S.sec;
  if (!x) return '<div class="sec-box"><div class="spin"></div></div>';
  const dev = d => { const u = String(d || ''); return /iPhone|iPad/.test(u) ? '📱 iPhone' : /Android/.test(u) ? '📱 Android' : /Windows/.test(u) ? '💻 Windows' : /Mac OS/.test(u) ? '💻 Mac' : u ? '🖥️ جهاز' : '—'; };
  const row = l => `<tr class="${l.ok ? '' : 'bad-row'}"><td>${esc(String(l.at).slice(0, 16).replace('T', ' '))}</td>${l.account !== undefined ? `<td dir="ltr">${esc(l.account || '')}</td>` : ''}<td>${l.ok ? '✅' : '❌'} ${esc(l.note || '')}${l.new ? ' <span class="pill warn">جهاز جديد</span>' : ''}</td><td>${dev(l.device)}</td><td dir="ltr">${esc(l.ip || '')}</td></tr>`;
  return `<div class="sec-box">
    <h2>🛡️ الأمان</h2>
    <div class="sec-2fa ${x.totp ? 'on' : ''}"><div><b>🔐 التحقق بخطوتين</b><small>${x.totp ? 'مفعّل — يُطلب رمز من تطبيق المصادقة عند كل دخول.' : 'غير مفعّل' + (x.recommended ? ' — <b style="color:var(--bad)">مطلوب لحسابك لأنه يملك صلاحيات مالية/إدارية</b>' : '')}</small>
      <small class="muted">مجاني: Google Authenticator أو Microsoft Authenticator أو Aegis (بدون رسائل SMS).</small></div>
      ${x.totp ? '<button class="btn sm sec" data-sec="off">إيقاف</button>' : '<button class="btn sm gold" data-sec="setup">تفعيل الآن</button>'}</div>
    <div id="secSetup"></div>
    <div class="row" style="gap:6px;margin:10px 0"><button class="btn sm sec" data-sec="others">${ICO_OUT} خروج من كل الأجهزة الأخرى</button></div>
    <h3 class="sec-h">🕓 آخر عمليات دخولك</h3>
    <div class="gtw"><table class="bt sec-log"><thead><tr><th>الوقت</th><th>الحدث</th><th>الجهاز</th><th>IP</th></tr></thead><tbody>${(x.mine || []).map(row).join('') || '<tr><td colspan="4" class="muted">لا يوجد بعد</td></tr>'}</tbody></table></div>
    ${x.users2fa ? `<h3 class="sec-h">👥 التحقق بخطوتين لحسابات الإدارة</h3><div class="gtw"><table class="bt"><thead><tr><th>المستخدم</th><th>الحالة</th><th>آخر دخول</th><th></th></tr></thead><tbody>
      ${x.users2fa.map(u => `<tr><td><span dir="ltr">${esc(u.username || '')}</span>${u.name ? `<small class="muted" style="display:block">${esc(u.name)}</small>` : ''}</td><td>${u.totp ? '<span class="pill ok">مفعّل</span>' : '<span class="pill warn">غير مفعّل</span>'}</td><td>${u.last ? esc(String(u.last).slice(0, 16).replace('T', ' ')) : '—'}</td>
        <td>${u.totp ? `<button class="btn sm sec" data-secreset="${esc(u.username)}" data-uid="${esc(u.id)}" title="لمن فقد موبايله">إعادة ضبط</button>` : `<button class="btn sm${u.need ? ' gold' : ' sec'}" data-secqr="${esc(u.id)}" data-lbl="${esc(u.name || u.username || '')}" title="اعرض الرمز ليمسحه المستخدم من موبايله">🔗 ربط بـ QR</button>`}</td></tr>`).join('')}</tbody></table></div>` : ''}
    ${x.all ? `<details class="sec-all"><summary>📜 سجل دخول كل الحسابات (آخر 200)</summary><div class="gtw"><table class="bt sec-log"><thead><tr><th>الوقت</th><th>الحساب</th><th>الحدث</th><th>الجهاز</th><th>IP</th></tr></thead><tbody>${x.all.map(row).join('')}</tbody></table></div></details>` : ''}
  </div>`;
}
async function loadSec() {
  const r = await call('SEC_STATUS'); if (!r.success) return;
  S.sec = r; const box = document.querySelector('.sec-box'); if (box) { box.outerHTML = secView(); bindSec(); }
}
function bindSec() {
  const go = async (a, p = {}) => { const r = await call(a, p); if (!r.success) { toast(r.message, true); return null; } return r; };
  document.querySelectorAll('[data-sec=setup]').forEach(b => b.onclick = async () => {
    const r = await go('SEC_2FA_SETUP'); if (!r) return;
    const box = $('#secSetup');
    box.innerHTML = `<div class="sec-setup"><ol><li>ثبّت تطبيق مصادقة مجاني على موبايلك (Google Authenticator / Microsoft Authenticator / Aegis).</li>
      <li>امسح الرمز التالي من التطبيق، أو أدخل المفتاح يدوياً.</li><li>اكتب الرمز المكوّن من 6 أرقام الظاهر في التطبيق ثم «تأكيد».</li></ol>
      <div class="sec-qr" id="secQr"></div><div class="docpath" dir="ltr" style="text-align:center;letter-spacing:2px">${esc(r.secret.replace(/(.{4})/g, '$1 ').trim())}</div>
      <div class="row" style="gap:6px;margin-top:8px"><input class="input" id="secCode" inputmode="numeric" maxlength="6" dir="ltr" placeholder="123456" style="flex:1"><button class="btn" id="secOk">تأكيد وتفعيل</button></div></div>`;
    loadQR().then(Q => { try { const q = Q(0, 'M'); q.addData(r.uri); q.make(); $('#secQr').innerHTML = q.createSvgTag({ cellSize: 4, margin: 2, scalable: true }); } catch (_) {} }).catch(() => {});
    $('#secOk').onclick = async () => { const x = await go('SEC_2FA_ENABLE', { code: toEnDigits($('#secCode').value.trim()) }); if (!x) return;
      toast('✅ تفعّل التحقق بخطوتين — وأُغلقت جلساتك على الأجهزة الأخرى'); S.need2faSetup = false; S.mfaBlocked = false; loadSec(); };
  });
  document.querySelectorAll('[data-sec=off]').forEach(b => b.onclick = async () => {
    const code = await uiPrompt({ title: 'إيقاف التحقق بخطوتين', msg: 'غير مستحسن لحسابات المالية والإدارة. أدخل رمزاً حالياً من التطبيق للتأكيد.', label: 'رمز التحقق', tone: 'bad', okText: 'إيقاف' });
    if (!code) return; if (await go('SEC_2FA_DISABLE', { code: toEnDigits(code) })) { toast('أُوقف التحقق بخطوتين'); loadSec(); } });
  document.querySelectorAll('[data-sec=others]').forEach(b => b.onclick = async () => {
    if (!await uiConfirm({ title: 'خروج من كل الأجهزة الأخرى', msg: 'ستُغلق كل جلساتك المفتوحة على الأجهزة الأخرى، ويبقى هذا الجهاز متصلاً.', okText: 'تنفيذ' })) return;
    if (await go('SEC_LOGOUT_ALL')) { toast('✅ أُغلقت الجلسات الأخرى'); loadSec(); } });
  document.querySelectorAll('[data-secreset]').forEach(b => b.onclick = async () => {
    if (!await uiConfirm({ title: 'إعادة ضبط التحقق بخطوتين', msg: `سيُلغى التحقق بخطوتين للمستخدم ${b.dataset.secreset} وتُغلق جلساته، ويعيد تفعيله من حسابه. استخدمها فقط لمن فقد موبايله بعد التأكد من هويته.`, tone: 'warn', okText: 'إعادة الضبط' })) return;
    if (await go('SEC_2FA_RESET', b.dataset.uid ? { userId: b.dataset.uid } : { username: b.dataset.secreset })) { toast('تمت إعادة الضبط'); loadSec(); } });
  // ربط حضوري: المدير يعرض رمز QR على شاشته، والمستخدم يمسحه بتطبيق المصادقة ثم يملي الرمز المكوّن من 6 أرقام
  document.querySelectorAll('[data-secqr]').forEach(b => b.onclick = async () => {
    const r = await go('SEC_2FA_ADMIN_SETUP', { userId: b.dataset.secqr }); if (!r) return;
    openModal(`<h3>🔗 ربط التحقق بخطوتين — ${esc(b.dataset.lbl)}</h3>
      <ol class="muted" style="font-size:13px"><li>يثبّت المستخدم Google Authenticator أو Microsoft Authenticator على موبايله.</li><li>يمسح الرمز التالي من التطبيق.</li><li>يملي عليك الرمز المكوّن من 6 أرقام، فتكتبه هنا.</li></ol>
      <div class="sec-qr" id="admQr"></div><div class="docpath" dir="ltr" style="text-align:center;letter-spacing:2px">${esc(r.secret.replace(/(.{4})/g, '$1 ').trim())}</div>
      <div class="row" style="gap:6px;margin-top:8px"><input class="input" id="admCode" inputmode="numeric" maxlength="6" dir="ltr" placeholder="123456" style="flex:1"><button class="btn" id="admOk">تأكيد الربط</button></div>`, m => {
      loadQR().then(Q => { try { const q = Q(0, 'M'); q.addData(r.uri); q.make(); m.querySelector('#admQr').innerHTML = q.createSvgTag({ cellSize: 4, margin: 2, scalable: true }); } catch (_) {} }).catch(() => {});
      m.querySelector('#admOk').onclick = async e => {
        const x = await busy(e.target, () => go('SEC_2FA_ADMIN_ENABLE', { userId: b.dataset.secqr, code: toEnDigits(m.querySelector('#admCode').value.trim()) })); if (!x) return;
        closeModal(); toast('✅ تم ربط التحقق بخطوتين — سيُطلب الرمز من المستخدم عند دخوله القادم'); loadSec();
      };
    });
  });
}

