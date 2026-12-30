// ───────── الهيكل (ERP: قائمة جانبية قابلة للطي ومجموعات قابلة للطي + درج ذكي على التابلت والموبايل) ─────────
function navModel() {
  const gov = can('governance.view') || can('governance.manage');
  const fin = can('finance.view');
  const pay = fin || can('treasury.payment.request') || can('treasury.payment.approve') || can('treasury.cheque.issue');
  if (isStaff()) return [
    ['الرئيسية', [['#/dash', '📊', 'لوحة القيادة', true], ['#/inbox', '📥', 'صندوق الاعتمادات', true], ['#/calendar', '📅', 'التقويم', true], ['#/notifications', '🔔', 'الإشعارات', true]]],
    ['العضوية', [['#/admin', '👥', 'الأعضاء', can('profile.view')], ['#/memberlists', '📋', 'كشوف الأعضاء', can('profile.view')], ['#/garoster', '🏛️', 'كشف الجمعية العمومية', can('profile.view')], ['#/requests', '📝', 'طلبات التعديل', can('profile.change.approve')], ['#/retireadmin', '🎖️', 'خدمات المعاش والتكريم', can('retire.manage')], ['#/profadmin', '📊', 'جودة ملفات الأعضاء', can('profile.view')], ['#/joinlinks', '🆕', 'تسجيل الأعضاء الجدد', can('profile.edit')], ['#/activations', '🔑', 'طلبات تفعيل الأعضاء', can('profile.edit') || can('profile.change.approve')], ['#/lists', '🗂️', 'القوائم', can('lists.manage')]]],
    ['الحوكمة', [['#/boarddash', '📊', 'لوحة المجلس', gov], ['#/board', '🏛️', 'المجلس', gov], ['#/meetings', '🗓️', 'الاجتماعات', gov], ['#/decisions', '⚖️', 'القرارات', gov], ['#/boardvote', '🗳️', 'التصويت الإلكتروني', gov], ['#/elections', '🗳️', 'الانتخابات والدورات', gov && can('governance.manage')]]],
    ['المالية والخزينة', [['#/finance', '💰', 'المالية', fin], ['#/payreqs', '📝', 'طلبات الصرف والشيكات', pay], ['#/cheques', '🧾', 'الشيكات والعُهد', fin], ['#/settlements', '🧮', 'التسويات والعُهد المفتوحة', fin], ['#/bank', '🏦', 'مطابقة البنك', fin], ['#/chqbooks', '📗', 'دفاتر الشيكات', fin], ['#/bankaccts', '🏛️', 'حسابات النقابة البنكية', fin], ['#/receipts', '📥', 'المقبوضات', fin], ['#/entries', '📒', 'القيود', fin], ['#/trial', '⚖️', 'ميزان المراجعة', fin], ['#/statements', '📑', 'القوائم المالية', fin], ['#/budget', '🎯', 'الموازنة التقديرية', fin], ['#/dues', '🧮', 'حصة الاشتراكات', fin], ['#/policy', '📜', 'اللائحة المالية', fin], ['#/periods', '🔒', 'إقفال الفترات والسنوات', fin], ['#/journal', '✍️', 'عملية مالية / قيد', can('finance.journal')], ['#/parties', '🏢', 'الأطراف الخارجية', fin]]],
    ['الخدمات والمزايا', [['#/trips', '🚌', 'الأنشطة', can('activities.manage')], ['#/summer', '🏖️', 'المصايف', can('summer.manage')], ['#/grantsadmin', '🎁', 'المنح', canGrtAdmin()], ['#/dvbadmin', '📱', 'حجز الأجهزة', can('devices.manage')], ['#/netadmin','📶','إدارة الإنترنت والموبايل',can('telecom.manage')], ['#/devadmin', '🕋', 'عروض العمرة والحج', can('umrah.manage')], ['#/benefits', '🏅', 'المزايا', can('benefits.view')], ['#/benmatrix', '📊', 'كشف الدعم المجمع', can('benefits.view')], ['#/bendist', '🎁', 'توزيع مزايا الأنشطة السابقة', can('benefits.manage')], ['#/guests', '🎟️', 'حسابات وطلبات الفعاليات', can('activities.manage')], ['#/medical', '🩺', 'الدليل الطبي', true], ['#/promotions', '📈', 'الترقيات', can('promo.manage')], ['#/occasions', '🎈', 'المناسبات والتهاني', true]]],
    ['التقارير والاتصال', [['#/reports', '📈', 'التقارير', can('reports.view') || fin], ['#/annual', '📘', 'التقرير السنوي', (can('reports.view') || fin) && fin], ['#/tickets', '💬', 'شكاوى ومقترحات الأعضاء', can('profile.view') || can('profile.change.approve')], ['#/news', '📰', 'الأخبار', can('news.manage')], ['#/ntfadmin', '📣', 'إرسال الإشعارات', can('news.manage')], ['#/polls', '🗳️', 'استطلاعات الرأي', can('polls.manage')], ['#/boardreport', '📊', 'تقرير المجلس الشهري', can('reports.view') || fin || gov]]],
    ['النظام', [['#/users', '🔐', 'المستخدمون والصلاحيات', can('users.manage')], ['#/archive', '🗂️', 'المستندات', can('finance.view') || can('audit.view') || can('governance.view')], ['#/audit', '🛡️', 'سجل التدقيق', can('audit.view')], ['#/usage', '📊', 'تقرير الاستخدام', can('users.manage')], ['#/help', '❓', 'المساعدة', true], ['#/account', '⚙️', 'حسابي', true]]],
  ];
  const sec = sectionPages();
  return [
    ...(sec.length ? [[secTitle(), sec]] : []),
    ['الرئيسية', [['#/home', '🏠', 'الرئيسية', true], ['#/myrequests', '📋', 'طلباتي ومتابعتها', true], ['#/medical', '🩺', 'الرعاية الطبية', true], ['#/occasions', '🎈', 'المناسبات والتهاني', true], ['#/calendar', '📅', 'التقويم', true], ['#/notifications', '🔔', 'الإشعارات', true]]],
    ['خدماتي', [['#/telecom','📶','الإنترنت والموبايل',true], ['#/trips', '🚌', 'الرحلات والفعاليات', true], ['#/mytrips', '🎫', 'حجوزاتي', true], ['#/summer', '🏖️', 'المصايف', true], ['#/grants', '🎁', 'الرعاية الاجتماعية', true], ['#/devices', '📱', 'حجز الأجهزة', true], ['#/umrah', '🕋', 'العمرة والحج', true], ['#/council', '🏛️', 'المجلس', true], ['#/mypromo', '📈', 'الترقيات', true]]],
    ['ملفي', [['#/card', '💳', 'بطاقة العضوية', true], ['#/wallet', '👛', 'محفظة مزاياي', true], ['#/profile', '🪪', 'ملفي وأسرتي', true], ['#/family', '👨‍👩‍👧', 'أسرتي', true], ['#/history', '🕓', 'سجلي مع النقابة', true], ['#/mybenefits', '🤝', 'النقابة جنبك', true]]],
    ['مجلس الإدارة', [['#/myboard', '🏛️', 'مجلس الإدارة', isBoardToday()], ['#/council/inbox', '📥', 'رسائل الأعضاء', isBoardToday()], ['#/boardvote', '🗳️', 'التصويت الإلكتروني', isBoardToday()], ['#/boardreport', '📊', 'التقرير الشهري للمجلس', isBoardToday()]]],
    ['الإدارة', [['#/netadmin','📶','إدارة الإنترنت والموبايل',can('telecom.manage') && !isOfficer()], ['#/board', '🏛️', 'المجلس', gov && S.kind !== 'staff'], ['#/finance', '💰', 'المالية', fin && S.kind !== 'staff'], ['#/reports', '📈', 'التقارير', can('reports.view') && S.kind !== 'staff'], ['#/news', '📰', 'الأخبار', can('news.manage') && S.kind !== 'staff']]],
    ['الدعم والحساب', [['#/more', '☰', 'المزيد', true], ['#/polls', '🗳️', 'استطلاعات الرأي', true], ['#/tickets', '💬', 'الشكاوى والمقترحات', true], ['#/help', '❓', 'المساعدة', true], ['#/account', '⚙️', 'حسابي', true]]],
  ];
}
// صفحات قسم المسئول المختص داخل تطبيق العضو (حسب صلاحياته فقط؛ لا مالية ولا مجلس ولا تقارير عامة)
// «قسمي (مسئول حجز الأجهزة)»: اسم دور المسئول بجوار عنوان القسم
const secTitle = () => { const n = (S.me && S.me.roleNames) || []; return n.length ? `قسمي (${n.join('، ')})` : 'قسمي'; };
function sectionPages() {
  if (!isOfficer()) return [];
  const prof = can('profile.edit');
  return [['#/inbox', '📥', 'مهام قسمي', true],
    ['#/dvbadmin', '📱', 'إدارة حجز الأجهزة', can('devices.manage')], ['#/netadmin','📶','إدارة الإنترنت والموبايل',can('telecom.manage')], ['#/devadmin', '🕋', 'إدارة العمرة والحج', can('umrah.manage')],
    ['#/trips', '🚌', 'إدارة الرحلات والفعاليات', can('activities.manage')], ['#/summer', '🏖️', 'إدارة المصايف', can('summer.manage')],
    ['#/guests', '🎟️', 'حسابات وطلبات الفعاليات', can('activities.manage')], ['#/medical', '🩺', 'إدارة الرعاية الطبية', can('medical.manage')],
    ['#/admin', '👥', 'الأعضاء', prof], ['#/memberlists', '📋', 'كشوف الأعضاء', prof], ['#/requests', '📝', 'طلبات التعديل', can('profile.change.approve')],
    ['#/profadmin', '📊', 'جودة ملفات الأعضاء', prof], ['#/retireadmin', '🎖️', 'خدمات المعاش والتكريم', can('retire.manage')], ['#/joinlinks', '🆕', 'تسجيل الأعضاء الجدد', prof],
    ['#/activations', '🔑', 'طلبات تفعيل الأعضاء', prof || can('profile.change.approve')], ['#/promotions', '📈', 'الترقيات', can('promo.manage')]]
    .filter(n => n[3]).filter((n, i, a) => a.length > 1);   // «مهام قسمي» وحدها لا تكفي لإظهار القسم
}
// المسارات المسموحة للمسئول المختص: صفحات العضو + صفحات قسمه وتفاصيلها
function officerAllowed(h) {
  const member = ['#/telecom', '#/home', '#/services', '#/more', '#/myrequests', '#/medical', '#/occasions', '#/calendar', '#/notifications', '#/trips', '#/trip/', '#/mytrips', '#/checkin/',
    '#/summer', '#/season/', '#/grants', '#/devices', '#/umrah', '#/card', '#/profile', '#/family', '#/history', '#/mybenefits', '#/wallet', '#/tickets', '#/help', '#/account', '#/news', '#/polls', '#/boardreport', '#/myretire', '#/boardvote', '#/myboard', '#/council', '#/mypromo', '#/login'];
  const detail = [['#/actadmin/', can('activities.manage')], ['#/fair/act/', can('activities.manage')], ['#/fair/sum/', can('summer.manage')], ['#/sumadmin/', can('summer.manage')], ['#/person/', can('profile.edit')]];
  return member.some(x => h.startsWith(x)) || sectionPages().some(n => h.startsWith(n[0])) || detail.some(([x, ok]) => ok && h.startsWith(x));
}
const MEMBER_TABS = [['#/home', '🏠', 'الرئيسية'], ['#/services', '🧩', 'الخدمات', ['#/telecom', '#/grants', '#/trips', '#/trip/', '#/summer', '#/devices', '#/umrah', '#/mytrips', '#/council']],
  ['#/medical', '🩺', 'الرعاية الطبية'], ['#/myrequests', '📋', 'طلباتي'], ['#/more', '☰', 'المزيد', ['#/occasions', '#/myboard', '#/card', '#/wallet', '#/profile', '#/family', '#/history', '#/mybenefits', '#/tickets', '#/help', '#/account', '#/notifications', '#/calendar', '#/news', '#/polls', '#/myretire', '#/boardvote']]];
function shell(title, body) {
  const me = S.me, p = me && me.profile && me.profile.person;
  const name = p ? p.full_name : (me && me.username) || '';
  const h = location.hash;
  const groups = navModel().map(([g, items]) => [g, items.filter(n => n[3])]).filter(g => g[1].length);
  const all = groups.flatMap(g => g[1]);
  const cur = all.filter(n => h.startsWith(n[0])).sort((x, y) => y[0].length - x[0].length)[0];
  const grp = cur && groups.find(g => g[1].includes(cur));
  const closed = S.navClosed || {};
  const isMini = document.body.classList.contains('side-mini');
  const mob = all.filter(n => !['#/garoster', '#/notifications', '#/payreqs', '#/journal', '#/parties', '#/dues', '#/policy', '#/annual', '#/help', '#/archive', '#/calendar', '#/memberlists', '#/card', '#/bank', '#/bankaccts', '#/chqbooks', '#/settlements', '#/myrequests', '#/statements', '#/budget', '#/bendist', '#/users', '#/audit', '#/usage', '#/meetings', '#/decisions', '#/cheques', '#/receipts', '#/entries', '#/trial', '#/mytrips', '#/umrah', '#/mybenefits'].includes(n[0])
    && !(!isStaff() && ['#/devices', '#/summer', '#/grants', '#/trips'].includes(n[0])));
  return `<div class="erp">
    <div class="side-backdrop" data-act="drawerClose"></div>
    <aside class="side">
      <div class="brand">
        <img src="img/logo-union.png" alt="">
        <div><b>${esc(APP_NAME)}</b><small>${esc(C.ORG_NAME)}</small></div>
        <button type="button" class="side-pin" data-act="sideMini" title="${isMini ? 'توسيع الشريط الجانبي' : 'طي الشريط الجانبي'}">${isMini ? '⇤' : '⇥'}</button>
      </div>
      <div class="side-tools">
        <span style="opacity:.75">القوائم الرئيسية</span>
        <div class="row" style="gap:4px">
          <button type="button" data-act="navFoldAll" title="طي جميع القوائم الرئيسية">⊟ طي الكل</button>
          <button type="button" data-act="navOpenAll" title="فتح جميع القوائم الرئيسية">⊞ فتح الكل</button>
        </div>
      </div>
      ${groups.map(([g, items]) => {
        const shut = !!closed[g];
        return `<div class="sg ${shut ? 'shut' : ''}" data-sgbox="${esc(g)}">
          <button type="button" class="sgt" data-sgt="${esc(g)}"><span>${esc(g)}</span><small class="sg-cnt">${numAr(items.length)}</small><i class="sg-arr">▾</i></button>
          <div class="sg-items">${items.map(n => `<a href="${n[0]}" class="${n === cur ? 'on' : ''}" title="${esc(n[2])}"><i>${n[1]}</i><span class="slbl">${n[2]}</span></a>`).join('')}</div>
        </div>`;
      }).join('')}
      <div class="sfoot"><div class="who" title="${esc(name)}"><span class="av">${esc((name || '؟').trim()[0] || '؟')}</span><div><b>${esc(name)}</b><small>${isStaff() ? 'الإدارة' : 'عضو'}</small></div></div></div>
    </aside>
    <div class="main"><div class="top">
      <button type="button" class="menu-btn" data-act="drawerToggle" title="القائمة الكاملة">☰</button>
      <button type="button" class="rail-btn" data-act="sideMini" title="طي / توسيع الشريط الجانبي">☰</button>
      <img src="img/logo-union.png" alt=""><div class="t"><small class="crumb"${title === 'الرئيسية' ? ' hidden' : ''}><a href="${isStaff() ? '#/dash' : '#/home'}" style="color:inherit;text-decoration:none">الرئيسية</a>${grp && grp[0] !== 'الرئيسية' ? ' ‹ ' + esc(grp[0]) : ''}</small><b>${esc(title)}</b><small class="nm" title="${esc(name)}">${esc(String(name || '').trim())}</small></div>
      ${isStaff() && can('profile.view') ? `<form class="gs" id="gs"><input name="q" placeholder="🔎 بحث عن عضو: اسم، رقم وظيفي، موبايل…" value="${esc(S.q || '')}"></form>` : ''}
      <a href="#/notifications" class="bell" title="الإشعارات">🔔${S.ntfCount ? `<span class="badge">${S.ntfCount > 9 ? '9+' : S.ntfCount}</span>` : ''}</a>
      ${S.kind === 'staff' && hasMemberProfile() && !isOfficer() ? `<button type="button" class="view-sw" data-act="viewSwitch" title="تبديل العرض">${isStaff() ? '👤<span class="vs-t"> تطبيق العضو</span>' : '🏢<span class="vs-t"> لوحة الإدارة</span>'}</button>` : ''}
      ${(() => { const sp = sectionPages(); if (!sp.length) return ''; const inSec = sp.some(n => h.startsWith(n[0])); return `<button type="button" class="view-sw" data-act="secSwitch" title="${inSec ? 'العودة لتطبيق العضو' : esc(secTitle())}">${inSec ? '👤<span class="vs-t"> تطبيق العضو</span>' : '🛠️<span class="vs-t"> قسمي</span>'}</button>`; })()}
      <button type="button" class="theme-btn" data-theme-btn title="المظهر: ${window.nkTheme ? nkTheme.name() : ''} — اضغط للتغيير">${window.nkTheme ? nkTheme.icon() : '🌓'}</button>
      <button data-act="logout" class="lo-btn" title="تسجيل الخروج"><span class="lo-i">${ICO_OUT}</span><span class="lo-t">خروج</span></button></div>
    <div class="wrap">${body}${appFoot()}</div></div></div>
    ${isStaff() ? `<nav class="nav">${(mob.length > 5 ? mob.slice(0, 4) : mob).map(n => `<a href="${n[0]}" class="${h.startsWith(n[0]) ? 'on' : ''}"><i>${n[1]}</i>${n[2]}</a>`).join('')}${mob.length > 5 ? '<button type="button" data-act="drawerToggle"><i>☰</i>الأقسام</button>' : ''}</nav>`
      : `<nav class="nav mnav">${MEMBER_TABS.map(([href, ic, t, alt]) => `<a href="${href}" class="${[href, ...(alt || [])].some(x => h.startsWith(x)) ? 'on' : ''}"><i>${ic}</i><span>${t}</span></a>`).join('')}</nav>`}`;
}

// ───────── لوحة القيادة (الإدارة) ─────────
const numAr = v => Number(v || 0).toLocaleString('ar-EG', { useGrouping: false });   // بلا فواصل آلاف
const jobSortNum = j => { const d = String(j || '').replace(/\D/g, ''); return d ? parseInt(d, 10) : 999999999999; };
const boardRoleRank = (role, jobId, fullName) => {
  let r = String(role || '');
  if (!r && S.gov && S.gov.term && S.gov.term.seats) {
    const seats = S.gov.term.seats;
    const hit = seats.find(s => !s.to_date && ((jobId && String(s.job_id) === String(jobId)) || (fullName && s.full_name === fullName)))
             || seats.find(s => (jobId && String(s.job_id) === String(jobId)) || (fullName && s.full_name === fullName));
    if (hit) r = String(hit.role || '');
  }
  if (/رئيس/.test(r)) return 1;
  if (/الأمين العام|أمين عام/.test(r)) return 2;
  if (/أمين الصندوق/.test(r)) return 3;
  return 10;
};
const sortBoard = arr => [...(arr || [])].sort((a, b) =>
  (boardRoleRank(a.role, a.job_id, a.full_name) - boardRoleRank(b.role, b.job_id, b.full_name))
  || (jobSortNum(a.job_id) - jobSortNum(b.job_id))
  || String(a.full_name || '').localeCompare(String(b.full_name || ''), 'ar'));
const boardOnDate = (dateStr, seats) => {
  const all = seats || (S.gov && S.gov.term && S.gov.term.seats) || [];
  const d = String(dateStr || todayEg()).slice(0, 10);
  return sortBoard(all.filter(s =>
    (!s.from_date || String(s.from_date).slice(0, 10) <= d) &&
    (!s.to_date || String(s.to_date).slice(0, 10) >= d)
  ));
};

// ───────── مسارات الاعتماد ─────────
function stepper(it) {
  const st = it.stages || [], fin = +it.idx >= st.length - 1, i = fin ? st.length : +it.idx, closed = +it.idx < 0;   // المكتمل: كل المراحل ✓
  return `<div class="steps ${closed ? 'x' : ''}">${st.map((t, k) => `<div class="stp ${!closed && k < i ? 'done' : ''} ${!closed && k === i ? 'cur' : ''}"><span>${!closed && k < i ? '✓' : numAr(k + 1)}</span><small>${esc(t)}</small></div>`).join('')}</div>`;
}
// بطاقة طلب العضو في «طلباتي»: عنوان مقسوم، مرجع وتاريخ ومبلغ، مراحل، ومن ينتظر
function mReqCard(it) {
  const closed = +it.idx < 0, done = !closed && +it.idx >= (it.stages || []).length - 1;
  const t = String(it.title || '').replace(/^([a-z_0-9]+):/, (m, f) => (FIELD_LBL[f] || f) + ':'), [main, ...rest] = t.split(' — ');
  const tone = closed ? 'bad' : done ? 'ok' : 'warn';
  return `<div class="card mrq ${tone}"><div class="mrq-hd"><span class="mrq-ic">${it.icon || '•'}</span>
      <div class="mrq-t"><small>${esc(it.module)}</small><b>${esc(main)}</b>${rest.length ? `<span>${esc(rest.join(' — '))}</span>` : ''}</div>
      <span class="pill ${tone}">${esc(it.status)}</span></div>
    <div class="mrq-meta">${it.ref ? `<span>🔖 <bdi class="mono" dir="ltr">${esc(it.ref)}</bdi></span>` : ''}<span>📅 ${typeof dvbDate === 'function' ? dvbDate(it.at, true) : dt(String(it.at).slice(0, 10))}</span>
      ${it.amount != null && +it.amount ? `<span>💰 <b>${Number(it.amount).toLocaleString('ar-EG', { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: false })}</b></span>` : ''}</div>
    ${stepper(it)}
    <div class="mrq-ft">${!closed && !done && it.actor ? `<span class="mrq-wait">⏳ عند: <b>${esc(it.actor)}</b></span>` : done ? '<span class="mrq-done">✅ اكتمل الطلب</span>' : ''}
      ${it.note ? `<span class="muted">${esc(it.note)}</span>` : ''}<a class="btn sm sec" href="${esc(it.mylink)}" style="text-decoration:none;margin-inline-start:auto">التفاصيل ‹</a></div></div>`;
}
function wfCard(it, staff) {
  if (!staff) return mReqCard(it);
  const closed = +it.idx < 0, done = !closed && +it.idx >= (it.stages || []).length - 1;
  return `<div class="card wf"><div class="row"><span class="wfi">${it.icon || '•'}</span>
      <div style="flex:1;min-width:0"><b>${esc(String(it.title).replace(/^([a-z_0-9]+):/, (m, f) => (FIELD_LBL[f] || f) + ':'))}</b><div class="muted">${esc(it.module)}${it.ref ? ' · ' + esc(it.ref) : ''}${staff ? ' · ' + esc(it.person) : ''} · ${dt(String(it.at).slice(0, 10))}</div></div>
      ${it.amount != null && +it.amount ? `<b>${money(it.amount)}</b>` : ''}
      <span class="pill ${closed ? 'bad' : done ? 'ok' : 'warn'}">${esc(it.status)}</span></div>
    ${stepper(it)}
    <div class="row wfa">${!closed && !done && it.actor ? `<span class="muted">⏳ عند: <b style="display:inline">${esc(it.actor)}</b></span>` : ''}
      ${it.note ? `<span class="muted">· ${esc(it.note)}</span>` : ''}<span class="sp" style="flex:1"></span>
      ${staff ? `<a class="btn sm sec" href="#/person/${it.person_id}" style="text-decoration:none">ملف العضو</a><a class="btn sm" href="${esc(it.link)}" style="text-decoration:none">اتخاذ إجراء ←</a>`
              : `<a class="btn sm sec" href="${esc(it.mylink)}" style="text-decoration:none">فتح</a>`}</div></div>`;
}
function myReqView() {
  const items = S.myReq || [], open = items.filter(x => +x.idx >= 0 && +x.idx < x.stages.length - 1);
  const doneN = items.filter(x => +x.idx >= x.stages.length - 1).length;
  return `<div class="mrq-hero"><div><h2>📋 طلباتي ومتابعتها</h2><small>كل طلب قدّمته: وصل لفين ومستني مين</small></div>
    <div class="mrq-ks"><div><b>${numAr(open.length)}</b><small>قيد التنفيذ</small></div><div class="ok"><b>${numAr(doneN)}</b><small>مكتمل</small></div><div><b>${numAr(items.length)}</b><small>الإجمالي</small></div></div></div>
    ${open.length ? `<h3 class="sec-h">قيد التنفيذ (${numAr(open.length)})</h3>${open.map(x => wfCard(x, false)).join('')}` : ''}
    ${items.length > open.length ? `<h3 class="sec-h">المنتهية</h3>${items.filter(x => !open.includes(x)).map(x => wfCard(x, false)).join('')}` : ''}
    ${items.length ? '' : '<div class="card empty">لسه ما قدّمتش أي طلب</div>'}`;
}

// ───────── إدارة النظام: المستخدمون والصلاحيات، سجل التدقيق ─────────
// ───────── المرحلة د: المراجعة الدورية + تنبيهات الأمان + ملف المستخدم ─────────
// ───────── تحديد المختصين: صلاحيات على الرقم الوظيفي بدون حساب جديد ─────────
// صفتي في المنظومة — تظهر في «حسابي» لمن له دور إداري
function myRolesHTML() {
  const x = S.myRoles; if (!x || !(x.items || []).length) return '';
  const d = x.mfaDeadline ? Math.max(0, Math.ceil((new Date(x.mfaDeadline) - Date.now()) / 864e5)) : 0;
  return `<div class="card myr"><h2>🧑‍💼 صفتي في المنظومة</h2><div class="muted" style="font-size:12.5px;margin:-4px 0 8px">⏱️ جلسة المختص تنتهي بعد 12 ساعة بلا استخدام، فتدخل برقمك الوظيفي من جديد.</div><div class="myr-l">${x.items.map(r => `<div class="myr-it"><b>${esc(r.name)}${r.mfa ? ' 🔐' : ''}</b>${r.description ? `<small>${esc(r.description)}</small>` : ''}<small class="muted">${r.at ? 'منذ ' + dt(String(r.at).slice(0, 10)) : ''}${r.until ? ' · حتى ' + dt(String(r.until).slice(0, 10)) : ''}</small></div>`).join('')}</div>
    ${x.totp ? '<div class="alert ok">🔐 التحقق بخطوتين مفعّل — حسابك محمي.</div>'
      : `<div class="alert ${x.mfaOk ? 'warn' : 'bad'}">🔐 <b>مهم:</b> صفتك تتيح لك بيانات وإجراءات حساسة، لذا يجب تفعيل <b>التحقق بخطوتين</b> من قسم «الأمان» بالأسفل.${x.mfaNeeded ? (x.mfaOk ? ` بدونه تتوقف صلاحياتك بعد ${numAr(d)} يوم.` : ' صلاحياتك الحساسة <b>موقوفة</b> حتى التفعيل.') : ''}</div>`}</div>`;
}

// ───────── التقويم الموحّد ─────────
const MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
function calEvents() {
  const ev = [], add = (date, icon, title, kind, link) => { if (date) ev.push({ date: String(date).slice(0, 10), icon, title, kind, link }); };
  (S.acts || []).forEach(a => {
    const link = ((isStaff() || isOfficer()) && can('activities.manage') ? '#/actadmin/' : '#/trip/') + a.id;
    const st = new Date(a.start_date), en = new Date(a.end_date || a.start_date);
    for (let d = new Date(st), i = 0; d <= en && i < 31; d.setDate(d.getDate() + 1), i++) add(iso(d), '🚌', a.title, 'act', link);
    if (a.booking_close) add(a.booking_close, '⏰', 'آخر حجز: ' + a.title, 'dead', link);
  });
  (S.seasons || []).forEach(x => { const link = ((isStaff() || isOfficer()) && can('summer.manage') ? '#/sumadmin/' : '#/season/') + x.id;
    add(x.start, '🏖️', x.title, 'sum', link); if (x.apply_close) add(x.apply_close, '⏰', 'آخر تقديم: ' + x.title, 'dead', link); });
  (S.meetings || []).forEach(m => add(m.meeting_date, '🏛️', m.title, 'gov', '#/meeting/' + m.id));
  return ev;
}
function calendarView() {
  const now = new Date(), m = S.calM || new Date(now.getFullYear(), now.getMonth(), 1), ev = calEvents();
  const first = new Date(m.getFullYear(), m.getMonth(), 1), start = new Date(first); start.setDate(1 - ((first.getDay() + 1) % 7)); // الأسبوع يبدأ السبت
  const today = iso(now), days = [];
  for (let i = 0; i < 42; i++) { const d = new Date(start); d.setDate(start.getDate() + i); days.push(d); }
  const by = {}; ev.forEach(e => (by[e.date] = by[e.date] || []).push(e));
  const monthKey = `${m.getFullYear()}-${String(m.getMonth() + 1).padStart(2, '0')}`;
  const upcoming = ev.filter(e => e.date >= today).sort((a, b) => a.date.localeCompare(b.date)).filter((e, i, a) => a.findIndex(x => x.title === e.title && x.kind === e.kind) === i).slice(0, 8);
  return `<div class="card"><div class="row"><button class="btn sm sec" data-cal="-1">→ السابق</button><h2 style="flex:1;justify-content:center;margin:0">${MONTHS[m.getMonth()]} ${m.getFullYear()}</h2>
      <button class="btn sm sec" data-cal="0">اليوم</button><button class="btn sm sec" data-cal="1">التالي ←</button></div>
    <div class="legend"><span class="ev act">🚌 نشاط</span><span class="ev sum">🏖️ مصيف</span>${isStaff() ? '<span class="ev gov">🏛️ اجتماع</span>' : ''}<span class="ev dead">⏰ موعد نهائي</span></div>
    <div class="cal">${['السبت', 'الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة'].map(d => `<div class="cdh">${d}</div>`).join('')}
      ${days.map(d => { const k = iso(d), es = by[k] || [];
        return `<div class="cd ${k.slice(0, 7) !== monthKey ? 'out' : ''} ${k === today ? 'today' : ''}"><span class="dn">${d.getDate()}</span>
          ${es.slice(0, 3).map(e => `<a class="ev ${e.kind}" href="${e.link}" title="${esc(e.title)}">${e.icon} ${esc(e.title)}</a>`).join('')}${es.length > 3 ? `<small class="muted">+${es.length - 3}</small>` : ''}</div>`; }).join('')}</div></div>
    <div class="card"><h2>🗓️ القادم</h2>${upcoming.map(e => `<a class="kv" href="${e.link}" style="text-decoration:none;color:inherit"><span>${e.icon} ${esc(e.title)}</span><span>${dt(e.date)}</span></a>`).join('') || '<div class="empty">لا مواعيد قادمة</div>'}</div>`;
}

// ───────── كشوف الأعضاء ─────────

// ───────── بطاقة العضوية الرقمية ─────────
function memberCard(pr) {
  const p = pr.person, b = (pr.board || []).find(x => !x.to_date), elig = pr.eligibleToday, today = todayEg();
  return `<div class="mcard ${elig ? '' : 'ne'}"><div class="mch"><img src="img/logo-union.png" alt=""><div><b>${esc(C.ORG_NAME)}</b><small>بطاقة عضوية</small></div></div>
    <div class="mcb"><div class="mav">${photoImg(p)}</div><div style="min-width:0">
      <div class="mnm">${esc(p.full_name)}</div><div class="mjob">${esc(p.job_title || '')}${p.workplace ? ' — ' + esc(p.workplace) : ''}</div></div></div>
    <div class="mcg"><div><small>الرقم الوظيفي</small><b class="dt">${esc(p.job_id || '—')}</b></div><div><small>التنظيم</small><b>${esc(p.union_org || '—')}</b></div>
      <div><small>الحالة</small><b>${esc(p.member_state || '—')}</b></div><div><small>${b ? 'الصفة' : 'الدرجة'}</small><b>${esc(b ? b.role : (p.grade || '—'))}</b></div></div>
    <div class="mqr" id="mqr"></div>
    <div class="mcf"><span class="mst">${elig ? '✓ مستحق دعم النقابة' : 'غير مستحق الدعم حالياً'}</span><small>سارية في <span class="dt">${today}</span></small></div></div>`;
}
function cardView(pr, admin) {
  return `<div class="cardwrap">${memberCard(pr)}</div>
    <div class="card row noprint" style="justify-content:center"><button class="btn" data-act="cardPrint">🖨️ طباعة / حفظ PDF</button>${admin && can('profile.edit') ? '<button class="btn bad" data-act="cardReissue">↻ إعادة إصدار (يلغي القديمة)</button>' : ''}${admin ? '' : '<a class="btn sec" href="#/profile" style="text-decoration:none">ملفي</a>'}</div>
    <div class="muted noprint" style="text-align:center">رمز QR يفتح صفحة تحقق تؤكد صحة البطاقة وحالة العضو لحظة المسح. البطاقة تُظهر بياناتك وحالة استحقاقك كما في سجل النقابة اليوم. لو فيه خطأ قدّم «طلب تعديل» من ملفي.</div>`;
}

let qrLib;
function loadQR() { return qrLib || (qrLib = new Promise((ok, no) => { const sc = document.createElement('script');
  sc.src = 'js/qrcode.js'; sc.onload = () => ok(window.qrcode); sc.onerror = no; document.head.appendChild(sc); })); }
async function drawCardQR(personId, reissue) {
  const box = $('#mqr'); if (!box) return;
  const r = await call('SYS_CARD', { ...(personId ? { personId } : {}), ...(reissue ? { reissue: true } : {}) });
  if (!r.success) { box.innerHTML = ''; return toast(r.message, true); }
  try { const Q = await loadQR(); box.innerHTML = '';
    const q = Q(0, 'M'); q.addData(location.origin + '/#/verify/' + r.token); q.make(); box.innerHTML = q.createSvgTag({ cellSize: 3, margin: 0, scalable: true });
  } catch (_) { box.innerHTML = ''; }
}
// رمز QR للتحقق من العضوية داخل أي عنصر (يُستخدم في البطاقة الطبية)
async function cardQRInto(box) {
  if (!box) return; const r = await call('SYS_CARD', {}); if (!r.success) { box.innerHTML = ''; return; }
  try { const Q = await loadQR(); const q = Q(0, 'M'); q.addData(location.origin + '/#/verify/' + r.token); q.make(); box.innerHTML = q.createSvgTag({ cellSize: 3, margin: 0, scalable: true }); } catch (_) { box.innerHTML = ''; }
}
function verifyView(r) {
  const c = r && r.card;
  return `<div class="login"><div class="box" style="max-width:440px">
    <div class="hd"><img src="img/logo-union.png" alt=""><h1>التحقق من بطاقة العضوية</h1><div class="muted">${esc(C.ORG_NAME)}</div></div>
    ${!r ? '<div class="spin"></div>' : !c ? `<div class="alert bad" style="text-align:center;font-size:16px">✗ ${esc(r.message || 'البطاقة غير صحيحة')}</div>`
    : `<div class="alert ${c.eligible ? 'ok' : 'warn'}" style="text-align:center;font-size:16px"><b>✓ بطاقة صحيحة</b><br>${c.eligible ? 'العضو مستحق دعم النقابة اليوم' : 'العضو غير مستحق للدعم حالياً'}</div>
      ${kv('الاسم', c.full_name)}${kv('الرقم الوظيفي', c.job_id)}${kv('التنظيم', c.union_org)}${kv('الحالة', c.member_state)}${kv('جهة العمل', c.workplace)}
      ${c.board_role ? kv('الصفة', c.board_role) : ''}${kv('تاريخ الإصدار', String(c.issued_at).slice(0, 10))}${kv('وقت التحقق', String(c.checked_at).slice(0, 16).replace('T', ' '))}`}
    <a class="btn sec block" href="#/login" style="display:block;text-align:center;text-decoration:none;margin-top:14px">دخول المنصة</a></div></div>`;
}

// تنظيف البيان من التكرار والأوصاف العامة: «منحة زواج — رعاية زواج — رعاية زواج ابنة» ← «رعاية زواج ابنة»
function cleanDesc(text, drop = '') {
  const nd = _normAr(drop);
  const parts = _dedupParts(text).filter(p => {
    const np = _normAr(p);
    return !(nd && (np === nd || nd.includes(np)));
  });
  return parts.join(' — ');
}
// ───────── الأرشيف الإلكتروني (مرفقات أي سجل) ─────────
const DOC_TYPES = ['قرار', 'فاتورة', 'إيصال', 'محضر', 'مستند منحة', 'بطاقة/هوية', 'عقد', 'خطاب', 'أخرى'];
const docsBox = (type, id, title = '📎 المستندات المرفقة') => `<div class="card docbox" data-docbox="${type}:${esc(id)}"><h2>${title}</h2><div class="dbody"><div class="spin"></div></div></div>`;
const fileToB64 = blob => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1]); r.onerror = no; r.readAsDataURL(blob); });
async function shrinkImage(file) {
  const img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = URL.createObjectURL(file); });
  const k = Math.min(1, 1600 / Math.max(img.width, img.height)), c = document.createElement('canvas');
  c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(img.src);
  return new Promise(ok => c.toBlob(ok, 'image/jpeg', 0.82));
}
// تحويل رابط Google Drive إلى رابط معاينة داخل المنظومة
function driveEmbed(u) {
  const m = String(u || '').match(/\/d\/([\w-]{10,})/) || String(u || '').match(/[?&]id=([\w-]{10,})/);
  if (!m) return null;
  if (/docs\.google\.com\/(document|spreadsheets|presentation)/.test(u)) return u.replace(/\/(edit|view)[^/]*$/, '') + '/preview';
  if (/drive\.google\.com\/drive\/folders/.test(u)) return `https://drive.google.com/embeddedfolderview?id=${m[1]}#grid`;
  return `https://drive.google.com/file/d/${m[1]}/preview`;
}
const DOC_ICON = d => d.storage === 'drive' ? '🟢' : d.storage === 'local' ? '💽' : d.storage === 'link' ? '🔗' : d.mime === 'application/pdf' ? '📄' : '🖼️';
const DOC_STORE = { drive: 'Google Drive', local: 'على جهاز/هارد محلي', link: 'رابط خارجي', server: 'على الخادم' };
function openLinkDoc(d) {
  if (d.storage === 'local') return openModal(`<h3>💽 ${esc(d.title)}</h3><div class="muted" style="margin-bottom:8px">المستند محفوظ على جهاز أو هارد محلي — المتصفح لا يفتح ملفات الجهاز مباشرة لأسباب أمنية. انسخ المسار والصقه في مستكشف الملفات.</div>
    <div class="docpath" dir="ltr">${esc(d.link)}</div><div class="acts"><button class="btn" data-cp>📋 نسخ المسار</button><button class="btn sec" data-close>إغلاق</button></div>`,
    m => { m.querySelector('[data-cp]').onclick = () => { navigator.clipboard && navigator.clipboard.writeText(d.link); toast('اتنسخ المسار ✓'); }; m.querySelector('[data-close]').onclick = closeModal; });
  const emb = d.storage === 'drive' ? driveEmbed(d.link) : null;
  if (!emb) return window.open(d.link, '_blank', 'noopener');
  openModal(`<h3>🟢 ${esc(d.title)}</h3><iframe src="${esc(emb)}" class="docview" allow="autoplay" referrerpolicy="no-referrer"></iframe>
    <div class="muted" style="font-size:12px;margin-top:6px">لو ظهرت رسالة «تحتاج إذن» اجعل مشاركة الملف في Drive «أي شخص لديه الرابط» أو افتحه بحسابك.</div>
    <div class="acts"><a class="btn" href="${esc(d.link)}" target="_blank" rel="noopener" style="text-decoration:none;text-align:center">↗️ فتح في Google Drive</a><button class="btn sec" data-close>إغلاق</button></div>`,
    m => m.querySelector('[data-close]').onclick = closeModal);
}
async function openDoc(id) {
  const r = await call('DOC_GET', { id }); if (!r.success) return toast(r.message, true);
  if (r.storage && r.storage !== 'server') return openLinkDoc({ title: r.title, storage: r.storage, link: r.link });
  const bin = Uint8Array.from(atob(r.data), ch => ch.charCodeAt(0)), url = URL.createObjectURL(new Blob([bin], { type: r.mime }));
  openModal(`<h3>${esc(r.title)}</h3>${r.mime === 'application/pdf' ? `<iframe src="${url}" class="docview"></iframe>` : `<img src="${url}" class="docimg" alt="">`}
    <div class="acts"><a class="btn" href="${url}" download="${esc(r.title)}${r.mime === 'application/pdf' ? '.pdf' : '.jpg'}" style="text-decoration:none;text-align:center">⬇️ تنزيل</a><button class="btn sec" data-close>إغلاق</button></div>`,
    m => m.querySelector('[data-close]').onclick = () => { URL.revokeObjectURL(url); closeModal(); });
}
async function loadDocBoxes() {
  for (const box of document.querySelectorAll('[data-docbox]')) {
    const [type, id] = box.dataset.docbox.split(/:(.*)/s), body = box.querySelector('.dbody');
    const r = await call('DOC_LIST', { entityType: type, entityId: id });
    if (!r.success) { box.remove(); continue; }
    body.innerHTML = `${r.items.map(d => `<div class="docrow"><span class="dicon">${DOC_ICON(d)}</span>
        <div style="flex:1;min-width:0"><b>${esc(d.title)}</b><div class="muted" style="font-size:12px">${esc(d.doc_type)} · ${d.storage && d.storage !== 'server' ? esc(DOC_STORE[d.storage]) : Math.ceil(d.size / 1024) + ' ك.ب'} · ${esc(d.by || '')} · ${dt(String(d.at).slice(0, 10))}</div></div>
        <button class="btn sm sec" data-docopen="${d.id}">عرض</button>${r.canWrite ? `<button class="btn sm bad" data-docdel="${d.id}">حذف</button>` : ''}</div>`).join('') || '<div class="muted">لا مستندات مرفقة بعد.</div>'}
      ${r.canWrite ? `<div class="row docup"><select class="input" data-doctype style="flex:1;min-width:110px">${DOC_TYPES.map(t => `<option>${t}</option>`).join('')}</select>
        <input class="input" data-doctitle placeholder="وصف المستند (اختياري)" style="flex:2;min-width:140px">
        <label class="btn sm sec">📷 رفع صورة/PDF<input type="file" accept="image/*,application/pdf" data-docfile hidden></label></div>
        <div class="row doclink"><input class="input" data-doclink dir="ltr" placeholder="رابط Google Drive أو مسار الملف على الجهاز (مثل D:\\النقابة\\قرارات\\قرار12.pdf)" style="flex:3;min-width:200px">
        <button class="btn sm" type="button" data-docadd>🔗 إضافة الرابط</button></div>` : ''}`;
    body.querySelectorAll('[data-docopen]').forEach(b => b.onclick = () => { const d = r.items.find(x => x.id === b.dataset.docopen); d && d.storage && d.storage !== 'server' ? openLinkDoc(d) : openDoc(b.dataset.docopen); });
    const la = body.querySelector('[data-docadd]');
    if (la) la.onclick = async () => { const link = body.querySelector('[data-doclink]').value.trim(); if (!link) return toast('الصق رابط Drive أو مسار الملف', true);
      const x = await call('DOC_LINK', { entityType: type, entityId: id, link, docType: body.querySelector('[data-doctype]').value,
        title: body.querySelector('[data-doctitle]').value.trim() || (/^https?:/.test(link) ? 'مستند Google Drive' : link.split(/[\\/]/).pop()) });
      if (!x.success) return toast(x.message, true); toast('اتضاف الرابط ✓'); loadDocBoxes(); };
    body.querySelectorAll('[data-docdel]').forEach(b => b.onclick = async () => {
      const reason = await uiPrompt('أدخل سبب حذف المستند المرفق (يُسجَّل في سجل التدقيق):', { title: '🗑️ حذف مستند من الأرشيف', tone: 'bad', okText: 'تأكيد الحذف', placeholder: 'مثال: رُفع بالخطأ / مستند مكرر' });
      if (!reason) return;
      const x = await call('DOC_DELETE', { id: b.dataset.docdel, reason }); if (!x.success) return toast(x.message, true); toast('اتحذف ✓'); loadDocBoxes(); });
    const fi = body.querySelector('[data-docfile]');
    if (fi) fi.onchange = async () => { const f = fi.files[0]; if (!f) return;
      try {
        let blob = f, mime = f.type;
        if (mime.startsWith('image/')) { blob = await shrinkImage(f); mime = 'image/jpeg'; }
        else if (mime !== 'application/pdf') return toast('صورة أو PDF فقط', true);
        if (blob.size > 3145728) return toast('الملف أكبر من 3 ميجا', true);
        toast('جاري الرفع…');
        const x = await call('DOC_UPLOAD', { entityType: type, entityId: id, mime, data: await fileToB64(blob),
          docType: body.querySelector('[data-doctype]').value, title: body.querySelector('[data-doctitle]').value.trim() || f.name.replace(/\.[^.]+$/, '') });
        if (!x.success) return toast(x.message, true); toast('اترفع ✓'); loadDocBoxes();
      } catch (_) { toast('تعذّر قراءة الملف', true); } };
  }
}

// ───────── مركز المساعدة ─────────
const HELP = [
  // للعضو
  { who: 'm', i: '🏠', t: 'أول ما تدخل', l: '#/home', s: ['ادخل برقمك الوظيفي وآخر 4 أرقام من قوميك أو موبايلك المسجّل.', 'صفحة «أنشطتي» فيها ملخصك: استفاداتك، حجوزاتك، طلبات المنح، وأسرتك.', 'لو ملفك ناقص هتظهر لك نسبة الاكتمال — كمّله من «ملفي».'] },
  { who: 'm', i: '🪪', t: 'ملفي وتعديل بياناتي', l: '#/profile', s: ['البيانات الشخصية (موبايل، عنوان…) تعدّلها بنفسك من «تعديل».', 'البيانات الوظيفية والنقابية تتعدّل بـ«طلب تعديل» يراجعه مسئول البيانات.', 'تقدر تطبع طلب التعديل من نفس الصفحة وتتابعه من «طلباتي».'] },
  { who: 'm', i: '👨‍👩‍👧', t: 'أسرتي', l: '#/family', s: ['سجّل زوجتك وأولادك مرة واحدة — هيظهروا لك في الرحلات والمصايف والكتب.', 'تاريخ الميلاد والمرحلة الدراسية مهمين لأسعار الأطفال وكتب المدارس.'] },
  { who: 'm', i: '🎁', t: 'التقديم على منحة', l: '#/grants', s: ['اختار نوع المنحة (زواج، وفاة، مولود…) واكتب تاريخ الواقعة واسم المستفيد.', 'من «📎 المستندات» في الطلب ارفع صور المستندات من موبايلك (قسيمة، شهادة…).', 'تابع الطلب من «طلباتي»: هتشوف وصل لأنهي مرحلة ومستني مين.', 'تقدر تطبع الطلب من «🖨️ طباعة الطلب».'] },
  { who: 'm', i: '🚌', t: 'حجز رحلة أو فعالية', l: '#/trips', s: ['افتح النشاط، اختار مين جاي معاك من أسرتك، واحجز.', 'ادفع قبل انتهاء المهلة وإلا الحجز يسقط ويروح للمنتظرين.', 'بعد التأكيد اطبع «إيصال الحجز» من صفحة النشاط.', 'الإلغاء متاح من نفس الصفحة بنسبة الاسترداد الظاهرة.'] },
  { who: 'm', i: '💳', t: 'بطاقة العضوية', l: '#/card', s: ['بطاقتك الرقمية فيها رمز QR — أي حد يصوّره يتأكد إنها سليمة وإنك مستحق الدعم النهارده.', 'تقدر تطبعها أو تحفظها PDF بمقاس الكارت.'] },
  { who: 'm', i: '📋', t: 'طلباتي ومتابعتها', l: '#/myrequests', s: ['كل طلب قدّمته بخط مراحل: اللي خلص ✓ والمرحلة الحالية ومستني مين.'] },
  // للإدارة
  { who: 's', i: '📊', t: 'لوحة القيادة وصندوق الاعتمادات', l: '#/dash', s: ['لوحة القيادة: مؤشرات الأعضاء والبنك والعُهد والفائض والمزايا، ومهامك.', '«صندوق الاعتمادات» فيه كل طلب مستني إجراء من صلاحيتك أنت — افتحه واضغط «اتخاذ إجراء».', 'البحث عن أي عضو من الشريط العلوي على الكمبيوتر.'] },
  { who: 's', p: 'profile.view', i: '👥', t: 'الأعضاء والكشوف', l: '#/memberlists', s: ['«الأعضاء»: بحث بالاسم أو الرقم الوظيفي أو الموبايل ← ملف العضو 360 بتبويباته.', '«كشوف الأعضاء»: فلتر بالتنظيم والحالة والجهة والبيانات الناقصة ثم «⬇️ Excel».', 'زر «⚠️ معاش بلا تاريخ معاش» يطلّع الكشف اللي محتاج استكمال.'] },
  { who: 's', p: 'treasury.cheque.issue', i: '🧾', t: 'صرف شيك وسند الصرف', l: '#/finance', s: ['من «المالية» ← «+ صرف شيك»: المستفيد والمبلغ والغرض والقرار.', 'لو الغرض «عهدة» أو «دعم نشاط» هيظهر في «التسويات» لحد ما يتسوّى.', 'من شاشة الشيك: «🖨️ سند الصرف» للتوقيعات، و«📎 المستندات» لرفع القرار والفواتير.'] },
  { who: 's', p: 'treasury.cheque.issue', i: '📗', t: 'دفاتر الشيكات', l: '#/chqbooks', s: ['سجّل كل دفتر جديد بأول وآخر رقم — بعدها أي شيك برقم خارج الدفتر يترفض.', 'الورقة اللي اتقطعت أو اتلخبطت سجّلها «تالفة» بالسبب.', 'المنظومة بتنبهك للأرقام المتخطّاة وبتقولك الرقم التالي.'] },
  { who: 's', p: 'finance.view', i: '🏦', t: 'مطابقة كشف البنك', l: '#/bank', s: ['اكتب تاريخ الكشف ورصيده واضغط «احسب المطابقة».', 'علّم الشيكات اللي ظهرت في الكشف كـ«منصرفة» والإيداعات اللي ظهرت كـ«مودعة».', 'الباقي في جدول الشيكات = شيكات مع المستفيدين لسه ما صرفوهاش (المتقادم +6 شهور بالأحمر).', 'لو فيه فرق باقي غالباً مصاريف/فوائد بنكية — سجّلها من «المقبوضات».', 'لما الفرق يبقى صفر: «حفظ» ثم «اعتماد المطابقة».'] },
  { who: 's', p: 'treasury.cheque.issue', i: '✗', t: 'إلغاء شيك لم يُصرف', l: '#/cheques', s: ['افتح الشيك ← «✗ إلغاء الشيك» واكتب السبب.', 'بيتعمل قيد عكسي تلقائياً، ولو كان منحة بترجع «معتمد» لصرف شيك جديد.', 'الشيك المنصرف من البنك أو المسوّى مايتلغيش.'] },
  { who: 's', p: 'finance.view', i: '🧮', t: 'التسويات والعُهد المفتوحة', l: '#/settlements', s: ['كل عهدة/سلفة/رحلة/إفطار لسه ما اتسوّتش، بعمرها (المتأخر +30 و+90 يوم ملوّن).', 'افتح الشيك ← «تسوية العهدة»: تقدر تعلّم شيكات تانية لنفس صاحب العهدة (تسوية مجمّعة)، وتختار رصيد مرحّل سابق يُجلب آلياً، وتحفظ «مسودة» قبل الاعتماد.', 'عند خطأ في تسوية معتمدة: «↩️ استرجاع التسوية» بقيد عكسي وسبب، فترجع الشيكات «صادر» وتُلغى مزاياها.', 'اطبع «تقرير تسوية سلفة عهدة» (مفردة أو مجمّعة) أو «كشف العُهد المفتوحة» للمجلس.'] },
  { who: 's', p: 'treasury.receipt', i: '📥', t: 'المقبوضات وسند القبض', l: '#/receipts', s: ['«+ إيداع / تحصيل»: تحويل النقابة العامة، اشتراكات، رد عهدة، رسوم بنكية…', 'من الجدول «🖨️ سند قبض» لكل إيصال.'] },
  { who: 's', p: 'finance.view', i: '📑', t: 'القوائم المالية والموازنة', l: '#/statements', s: ['«القوائم المالية»: الإيرادات والمصروفات والمركز المالي لأي فترة، مع الطباعة الرسمية A4.', '«الموازنة»: اكتب المقدّر لكل بند واحفظ، وتابع الانحراف ونسبة التنفيذ.'] },
  { who: 's', p: 'grants.review', i: '🎁', t: 'مراجعة المنح', l: '#/grantsadmin', s: ['راجع المستندات (ومرفقاتها في «📎 المستندات») وعلّم المستلم.', 'المستوفى يعتمده المعتمِد، والمعتمد تصرفه الخزينة بشيك.'] },
  { who: 's', p: 'governance.view', i: '🏛️', t: 'المجلس والاجتماعات والقرارات', l: '#/meetings', s: ['سجّل الجلسة وجدول أعمالها، وحدد حضور الأعضاء بنقرة واحدة (أو «✓ الكل حاضر»).', 'المنظومة تحسب «💼 بدل الجلسة» للحاضرين تلقائياً، وتقدر تستورده داخل نافذة تسوية العهدة بضغطة زر فيمنع تكرار الصرف ويغذّي المزايا.', 'تُطبع المحاضر وكشوف الحضور وصرف البدلات بتوقيعات (أمين الصندوق · الأمين العام · رئيس اللجنة النقابية)، بينما سائر التقارير والسندات بتوقيعي (أمين الصندوق · رئيس اللجنة النقابية).', 'من «⚖️ القرارات»: تابع حالة التنفيذ والمسئول والموعد والمنصرف الفعلي مقابل السقف ومرفقات كل قرار.'] },
  { who: 's', p: 'users.manage', i: '🔐', t: 'المستخدمون والصلاحيات', l: '#/users', s: ['«+ مستخدم جديد»: اسم إنجليزي وكلمة مؤقتة (يغيّرها أول دخول) والأدوار.', 'شوف «مصفوفة الصلاحيات» لتعرف كل دور يقدر يعمل إيه وحدوده المالية.', 'لإيقاف موظف: افتح حسابه وشيل علامة «الحساب نشط».'] },
  { who: 's', p: 'audit.view', i: '🛡️', t: 'سجل التدقيق والأرشيف', l: '#/audit', s: ['كل تعديل في المنظومة متسجّل: مين وإمتى وإيه اللي اتغيّر (قبل/بعد).', '«الأرشيف الإلكتروني»: كل المستندات المرفوعة بالبحث والفلترة.'] },
];
function helpView() {
  const q = (S.helpQ || '').trim(), who = isStaff() ? 's' : 'm';
  const items = HELP.filter(h => (h.who === who || (who === 's' && h.who === 'm' && S.helpAll)) && (!h.p || can(h.p)))
    .filter(h => !q || (h.t + h.s.join(' ')).includes(q));
  return `<div class="card"><h2>❓ مركز المساعدة</h2>
      <div class="row" style="margin-top:10px"><input class="input" id="helpq" value="${esc(q)}" placeholder="🔎 ابحث: شيك، منحة، مطابقة، حجز…" style="flex:1">
      ${isStaff() ? `<label class="row" style="gap:6px"><input type="checkbox" id="helpall" ${S.helpAll ? 'checked' : ''}> عرض شرح العضو كمان</label>` : ''}</div></div>
    <div class="dgrid">${items.map(h => `<div class="card help"><h2><a href="${h.l}">${h.i} ${esc(h.t)}</a></h2><ol>${h.s.map(x => `<li>${esc(x)}</li>`).join('')}</ol></div>`).join('') || '<div class="card empty">مفيش نتائج</div>'}</div>
    <div class="card muted">محتاج مساعدة أكتر؟ كلّم مسئول المنظومة في النقابة.</div>`;
}

// ───────── استكمال البيانات بالجملة ─────────
const parseAnyDate = v => { v = String(v || '').trim().replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));
  let m = v.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/); if (m) return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
  m = v.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/); if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  if (/^\d{5}$/.test(v)) { const d = new Date(Date.UTC(1899, 11, 30) + +v * 864e5); return d.toISOString().slice(0, 10); } // رقم تسلسلي من Excel
  return null; };

// ───────── التقرير السنوي للجمعية العمومية ─────────

