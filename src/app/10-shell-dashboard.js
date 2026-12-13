// ───────── الهيكل (ERP: قائمة جانبية قابلة للطي ومجموعات قابلة للطي + درج ذكي على التابلت والموبايل) ─────────
function navModel() {
  const gov = can('governance.view') || can('governance.manage');
  const fin = can('finance.view');
  const pay = fin || can('treasury.payment.request') || can('treasury.payment.approve') || can('treasury.cheque.issue');
  if (isStaff()) return [
    ['الرئيسية', [['#/dash', '📊', 'لوحة القيادة', true], ['#/inbox', '📥', 'صندوق الاعتمادات', true], ['#/calendar', '📅', 'التقويم', true], ['#/notifications', '🔔', 'الإشعارات', true]]],
    ['العضوية', [['#/admin', '👥', 'الأعضاء', can('profile.view')], ['#/memberlists', '📋', 'كشوف الأعضاء', can('profile.view')], ['#/garoster', '🏛️', 'كشف الجمعية العمومية', can('profile.view')], ['#/requests', '📝', 'طلبات التعديل', can('profile.change.approve')], ['#/retireadmin', '🎖️', 'خدمات المعاش والتكريم', can('retire.manage')], ['#/profadmin', '📊', 'جودة ملفات الأعضاء', can('profile.view')], ['#/joinlinks', '🆕', 'تسجيل الأعضاء الجدد', can('profile.edit')], ['#/activations', '🔑', 'طلبات تفعيل الأعضاء', can('profile.edit') || can('profile.change.approve')], ['#/lists', '🗂️', 'القوائم', can('lists.manage')]]],
    ['الحوكمة', [['#/board', '🏛️', 'المجلس', gov], ['#/meetings', '🗓️', 'الاجتماعات', gov], ['#/decisions', '⚖️', 'القرارات', gov], ['#/boardvote', '🗳️', 'التصويت الإلكتروني', gov], ['#/elections', '🗳️', 'الانتخابات والدورات', gov && can('governance.manage')]]],
    ['المالية والخزينة', [['#/finance', '💰', 'المالية', fin], ['#/payreqs', '📝', 'طلبات الصرف والشيكات', pay], ['#/cheques', '🧾', 'الشيكات والعُهد', fin], ['#/settlements', '🧮', 'التسويات والعُهد المفتوحة', fin], ['#/bank', '🏦', 'مطابقة البنك', fin], ['#/chqbooks', '📗', 'دفاتر الشيكات', fin], ['#/bankaccts', '🏛️', 'حسابات النقابة البنكية', fin], ['#/receipts', '📥', 'المقبوضات', fin], ['#/entries', '📒', 'القيود', fin], ['#/trial', '⚖️', 'ميزان المراجعة', fin], ['#/statements', '📑', 'القوائم المالية', fin], ['#/budget', '🎯', 'الموازنة التقديرية', fin], ['#/dues', '🧮', 'حصة الاشتراكات', fin], ['#/policy', '📜', 'اللائحة المالية', fin], ['#/periods', '🔒', 'إقفال الفترات والسنوات', fin], ['#/journal', '✍️', 'عملية مالية / قيد', can('finance.journal')], ['#/parties', '🏢', 'الأطراف الخارجية', fin]]],
    ['الخدمات والمزايا', [['#/trips', '🚌', 'الأنشطة', can('activities.manage')], ['#/summer', '🏖️', 'المصايف', can('summer.manage')], ['#/grantsadmin', '🎁', 'المنح', canGrtAdmin()], ['#/dvbadmin', '📱', 'حجز الأجهزة', can('devices.manage')], ['#/devadmin', '🕋', 'عروض العمرة والحج', can('umrah.manage')], ['#/benefits', '🏅', 'المزايا', can('benefits.view')], ['#/benmatrix', '📊', 'كشف الدعم المجمع', can('benefits.view')], ['#/bendist', '🎁', 'توزيع مزايا الأنشطة السابقة', can('benefits.manage')], ['#/guests', '🎟️', 'حسابات وطلبات الفعاليات', can('activities.manage')], ['#/medical', '🩺', 'الدليل الطبي', true], ['#/promotions', '📈', 'الترقيات', can('promo.manage')], ['#/occasions', '🎈', 'المناسبات والتهاني', true]]],
    ['التقارير والاتصال', [['#/reports', '📈', 'التقارير', can('reports.view') || fin], ['#/annual', '📘', 'التقرير السنوي', (can('reports.view') || fin) && fin], ['#/tickets', '💬', 'شكاوى ومقترحات الأعضاء', can('profile.view') || can('profile.change.approve')], ['#/news', '📰', 'الأخبار', can('news.manage')], ['#/ntfadmin', '📣', 'إرسال الإشعارات', can('news.manage')], ['#/polls', '🗳️', 'استطلاعات الرأي', can('polls.manage')], ['#/boardreport', '📊', 'تقرير المجلس الشهري', can('reports.view') || fin || gov]]],
    ['النظام', [['#/users', '🔐', 'المستخدمون والصلاحيات', can('users.manage')], ['#/archive', '🗂️', 'المستندات', can('finance.view') || can('audit.view') || can('governance.view')], ['#/audit', '🛡️', 'سجل التدقيق', can('audit.view')], ['#/help', '❓', 'المساعدة', true], ['#/account', '⚙️', 'حسابي', true]]],
  ];
  const sec = sectionPages();
  return [
    ...(sec.length ? [[secTitle(), sec]] : []),
    ['الرئيسية', [['#/home', '🏠', 'الرئيسية', true], ['#/myrequests', '📋', 'طلباتي ومتابعتها', true], ['#/medical', '🩺', 'الرعاية الطبية', true], ['#/occasions', '🎈', 'المناسبات والتهاني', true], ['#/calendar', '📅', 'التقويم', true], ['#/notifications', '🔔', 'الإشعارات', true]]],
    ['خدماتي', [['#/trips', '🚌', 'الرحلات والفعاليات', true], ['#/mytrips', '🎫', 'حجوزاتي', true], ['#/summer', '🏖️', 'المصايف', true], ['#/grants', '🎁', 'المنح', true], ['#/devices', '📱', 'الأجهزة', true], ['#/umrah', '🕋', 'العمرة والحج', true]]],
    ['ملفي', [['#/card', '💳', 'بطاقة العضوية', true], ['#/wallet', '👛', 'محفظة مزاياي', true], ['#/profile', '🪪', 'ملفي وأسرتي', true], ['#/family', '👨‍👩‍👧', 'أسرتي', true], ['#/history', '🕓', 'سجلي مع النقابة', true], ['#/mybenefits', '🤝', 'النقابة جنبك', true]]],
    ['الإدارة', [['#/board', '🏛️', 'المجلس', gov && S.kind !== 'staff'], ['#/finance', '💰', 'المالية', fin && S.kind !== 'staff'], ['#/reports', '📈', 'التقارير', can('reports.view') && S.kind !== 'staff'], ['#/news', '📰', 'الأخبار', can('news.manage') && S.kind !== 'staff']]],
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
    ['#/dvbadmin', '📱', 'إدارة حجز الأجهزة', can('devices.manage')], ['#/devadmin', '🕋', 'إدارة العمرة والحج', can('umrah.manage')],
    ['#/trips', '🚌', 'إدارة الرحلات والفعاليات', can('activities.manage')], ['#/summer', '🏖️', 'إدارة المصايف', can('summer.manage')],
    ['#/guests', '🎟️', 'حسابات وطلبات الفعاليات', can('activities.manage')], ['#/medical', '🩺', 'إدارة الرعاية الطبية', can('medical.manage')],
    ['#/admin', '👥', 'الأعضاء', prof], ['#/memberlists', '📋', 'كشوف الأعضاء', prof], ['#/requests', '📝', 'طلبات التعديل', can('profile.change.approve')],
    ['#/profadmin', '📊', 'جودة ملفات الأعضاء', prof], ['#/retireadmin', '🎖️', 'خدمات المعاش والتكريم', can('retire.manage')], ['#/joinlinks', '🆕', 'تسجيل الأعضاء الجدد', prof],
    ['#/activations', '🔑', 'طلبات تفعيل الأعضاء', prof || can('profile.change.approve')], ['#/promotions', '📈', 'الترقيات', can('promo.manage')]]
    .filter(n => n[3]).filter((n, i, a) => a.length > 1);   // «مهام قسمي» وحدها لا تكفي لإظهار القسم
}
// المسارات المسموحة للمسئول المختص: صفحات العضو + صفحات قسمه وتفاصيلها
function officerAllowed(h) {
  const member = ['#/home', '#/services', '#/more', '#/myrequests', '#/medical', '#/occasions', '#/calendar', '#/notifications', '#/trips', '#/trip/', '#/mytrips', '#/checkin/',
    '#/summer', '#/season/', '#/grants', '#/devices', '#/umrah', '#/card', '#/profile', '#/family', '#/history', '#/mybenefits', '#/wallet', '#/tickets', '#/help', '#/account', '#/news', '#/polls', '#/boardreport', '#/myretire', '#/boardvote', '#/login'];
  const detail = [['#/actadmin/', can('activities.manage')], ['#/fair/act/', can('activities.manage')], ['#/fair/sum/', can('summer.manage')], ['#/sumadmin/', can('summer.manage')], ['#/person/', can('profile.edit')]];
  return member.some(x => h.startsWith(x)) || sectionPages().some(n => h.startsWith(n[0])) || detail.some(([x, ok]) => ok && h.startsWith(x));
}
const MEMBER_TABS = [['#/home', '🏠', 'الرئيسية'], ['#/services', '🧩', 'الخدمات', ['#/grants', '#/trips', '#/trip/', '#/summer', '#/devices', '#/umrah', '#/mytrips']],
  ['#/medical', '🩺', 'الرعاية الطبية'], ['#/myrequests', '📋', 'طلباتي'], ['#/more', '☰', 'المزيد', ['#/occasions', '#/card', '#/wallet', '#/profile', '#/family', '#/history', '#/mybenefits', '#/tickets', '#/help', '#/account', '#/notifications', '#/calendar', '#/news', '#/polls', '#/myretire', '#/boardvote']]];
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
  const mob = all.filter(n => !['#/garoster', '#/notifications', '#/payreqs', '#/journal', '#/parties', '#/dues', '#/policy', '#/annual', '#/help', '#/archive', '#/calendar', '#/memberlists', '#/card', '#/bank', '#/bankaccts', '#/chqbooks', '#/settlements', '#/myrequests', '#/statements', '#/budget', '#/bendist', '#/users', '#/audit', '#/meetings', '#/decisions', '#/cheques', '#/receipts', '#/entries', '#/trial', '#/mytrips', '#/umrah', '#/mybenefits'].includes(n[0])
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
      <img src="img/logo-union.png" alt=""><div class="t"><small class="crumb"><a href="${isStaff() ? '#/dash' : '#/home'}" style="color:inherit;text-decoration:none">الرئيسية</a>${grp && grp[0] !== 'الرئيسية' ? ' ‹ ' + esc(grp[0]) : ''}</small><b>${esc(title)}</b><small class="nm" title="${esc(name)}">${esc((name || '').split(' ').slice(0, 2).join(' '))}</small></div>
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
const numAr = v => Number(v || 0).toLocaleString('ar-EG');
const jobSortNum = j => { const d = String(j || '').replace(/\D/g, ''); return d ? parseInt(d, 10) : 999999999999; };
const sortMembers = arr => [...(arr || [])].sort((a, b) => (jobSortNum(a.job_id) - jobSortNum(b.job_id)) || String(a.full_name || '').localeCompare(String(b.full_name || ''), 'ar'));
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
const bars = (o, money_ = false) => { const e = Object.entries(o || {}).sort((x, y) => y[1] - x[1]); const mx = Math.max(1, ...e.map(x => +x[1]));
  return e.map(([k, v]) => `<div class="bar"><span>${esc(k)}</span><div><i style="width:${Math.max(2, 100 * v / mx)}%"></i></div><b>${money_ ? money(v) : numAr(v)}</b></div>`).join('') || '<div class="empty">لا بيانات</div>'; };
function dashView() {
  const d = S.dash || {}, r = d.rep || {}, f = d.fin || {}, n = S.ntf || {}, m = r.members || {}, b = r.benefits || {}, rf = r.finance || {};
  const tasks = n.tasks || [], y = new Date().getFullYear();
  const kpi = (i, v, l, href, cls = '') => `<a class="kpi ${cls}" ${href ? `href="${href}"` : ''}><i>${i}</i><div><b>${v}</b><small>${l}</small></div></a>`;
  const qa = [
    ['#/admin', '👤', 'بحث عن عضو', can('profile.view')],
    ['payReqNew', '📝', 'طلب استخراج شيك', can('treasury.payment.request') || can('treasury.cheque.issue')],
    ['grtStaffNew', '🎁', 'طلب استخراج منحة', can('grants.review')],
    ['#/payreqs', '🧾', 'طابور الصرف والشيكات', can('finance.view') || can('treasury.cheque.issue') || can('treasury.payment.approve')],
    ['rcptNew', '📥', 'إيداع / تحصيل', can('treasury.receipt')],
    ['#/meetings', '🗓️', 'الاجتماعات والقرارات', can('governance.view') || can('governance.manage')],
    ['#/trips', '🚌', 'الأنشطة والرحلات', can('activities.manage')],
    ['#/reports', '📈', 'التقارير الشاملة', can('reports.view') || can('finance.view')],
    ['#/benmatrix', '📊', 'كشف الدعم المجمع', can('benefits.view')],
  ].filter(x => x[3]);
  const surplus = +rf.revenue - +rf.expense;
  return mfaNudge() + `<div class="hello"><div><h1>أهلاً${S.me.username ? '، ' + esc(S.me.username) : ''} 👋</h1><div class="muted">ملخص المنظومة لسنة ${y} — ${dt(todayEg())}</div></div></div>
    <div class="kpis">
      ${r.members ? kpi('👥', numAr(m.total), 'عضو مسجّل', '#/admin') : ''}
      ${f.bank !== undefined ? kpi('🏦', money(f.bank), 'رصيد البنك الدفتري', '#/ledger/1102') : ''}
      ${f.custody !== undefined ? kpi('🧾', money(f.custody), `عُهد تحت التسوية (${numAr(f.unsettled)} شيك)`, '#/settlements', +f.custody ? 'warn' : '') : ''}
      ${r.finance ? kpi(surplus >= 0 ? '📈' : '📉', money(surplus), `فائض / (عجز) ${r.year || y}`, '#/reports', surplus >= 0 ? 'ok' : 'bad') : ''}
      ${r.benefits ? kpi('🏅', money(b.total), `مزايا ${r.year || y} لـ ${numAr(b.people)} مستفيد`, '#/benefits') : ''}
      ${kpi('📌', numAr(tasks.reduce((a, t) => a + +t.count, 0)), 'مهام تنتظر إجراءك', '#/inbox', tasks.length ? 'warn' : 'ok')}
    </div>
    <div class="dgrid">
      <div class="card"><h2>📌 صندوق المهام<span class="sp"></span><a class="pill" href="#/inbox" style="text-decoration:none">الكل</a></h2>
        ${tasks.map(t => `<a class="task ${t.level || ''}" href="${esc(t.link)}"><span>${esc(t.title)}</span><span class="pill ${t.level === 'bad' ? 'bad' : 'warn'}">${t.level && +t.count === 1 && /لم تُعمل/.test(t.title) ? '!' : numAr(t.count)}</span><em>←</em></a>`).join('') || '<div class="empty">✅ لا مهام معلّقة — كل شيء تمام</div>'}</div>
      <div class="card"><h2>⚡ إجراءات سريعة</h2><div class="qa qa-dash">${qa.map(([k, i, t]) => k.startsWith('#') ? `<a href="${k}"><i>${i}</i>${t}</a>` : `<button data-act="${k}"><i>${i}</i>${t}</button>`).join('')}</div></div>
      ${r.finance ? `<div class="card"><h2>💰 الأداء المالي ${r.year || y}<span class="sp"></span><a class="pill" href="#/finance" style="text-decoration:none">المالية</a></h2>
        ${bars({ 'الإيرادات': +rf.revenue || 0, 'المصروفات': +rf.expense || 0 }, true)}
        <div style="margin-top:8px">${kvh('الخزينة الآن', money(rf.cash))}${kvh('عُهد تحت التسوية', money(rf.custody))}</div></div>` : ''}
      ${(f.byGroup || []).length ? `<div class="card"><h2>📊 المصروفات حسب المجموعة</h2>${bars(Object.fromEntries(f.byGroup.map(g => [g.name, +g.amount])), true)}</div>` : ''}
      ${r.members ? `<div class="card"><h2>👥 الأعضاء حسب التنظيم</h2>${bars(m.byOrg)}</div><div class="card"><h2>🪪 الأعضاء حسب الحالة</h2>${bars(m.byState)}</div>` : ''}
      ${(b.byCategory || []).length ? `<div class="card"><h2>🏅 المزايا حسب البند</h2>${bars(Object.fromEntries(b.byCategory.map(c => [c.category, +c.total])), true)}</div>` : ''}
      ${(f.openCustody || []).length ? `<div class="card"><h2>🧾 العُهد المفتوحة</h2>${f.openCustody.map(o => kvh(esc(o.party), money(o.balance))).join('')}</div>` : ''}
      ${(r.activities || []).length ? `<div class="card"><h2>🚌 الأنشطة ${r.year || y}</h2>${r.activities.slice(0, 6).map(a => kvh(`${esc(a.title)} <small class="muted">${dt(a.date)}</small>`, numAr(a.people) + ' مشارك')).join('')}</div>` : ''}
      ${(n.items || []).length ? `<div class="card"><h2>🕘 آخر الأحداث</h2>${n.items.slice(0, 6).map(x => `<a class="kv" href="${esc(x.link || '#/notifications')}" style="text-decoration:none;color:inherit"><span>${NTF_ICON[x.kind] || '🔔'} ${esc(x.title)}</span><span class="muted">${dt(String(x.at).slice(0, 10))}</span></a>`).join('')}</div>` : ''}
    </div>`;
}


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
      ${it.amount != null && +it.amount ? `<span>💰 <b>${Number(it.amount).toLocaleString('ar-EG', { maximumFractionDigits: 2 })}</b> ج</span>` : ''}</div>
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
function inboxView() {
  const items = S.inbox || [], f = S.inboxF || '', mods = [...new Set(items.map(x => x.module))];
  const list = items.filter(x => !f || x.module === f);
  return `<div class="kpis">${[['📥', items.length, 'طلب ينتظر إجراءك'], ...mods.map(m => [items.find(x => x.module === m).icon, items.filter(x => x.module === m).length, m])]
      .map(([i, v, l]) => `<div class="kpi"><i>${i}</i><div><b>${numAr(v)}</b><small>${esc(l)}</small></div></div>`).join('')}</div>
    ${mods.length > 1 ? `<div class="subtabs"><button data-wff="" class="${!f ? 'on' : ''}">📂 الكل<span class="st-cnt">${numAr(items.length)}</span></button>${mods.map(m => `<button data-wff="${esc(m)}" class="${f === m ? 'on' : ''}">${esc(m)}<span class="st-cnt">${numAr(items.filter(x => x.module === m).length)}</span></button>`).join('')}</div>` : ''}
    ${list.map(x => wfCard(x, true)).join('') || '<div class="card empty">✅ لا طلبات تنتظر إجراءك — كل شيء تمام</div>'}`;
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
function mfaNudge() {
  if (!S.need2faSetup) return '';
  if (S.mfaBlocked) return '<a class="alert bad sec-nudge" href="#/account">⛔ صلاحياتك المالية/الإدارية <b>موقوفة</b> لأن التحقق بخطوتين غير مفعّل. فعّله الآن من «حسابي ← الأمان» (دقيقة واحدة) لتعود فوراً.</a>';
  const d = S.mfaDeadline ? Math.max(0, Math.ceil((new Date(S.mfaDeadline) - Date.now()) / 864e5)) : 0;
  return `<a class="alert warn sec-nudge" href="#/account">🔐 دورك يتطلب <b>التحقق بخطوتين</b> — فعّله من «حسابي ← الأمان»${d ? `. متبقٍ <b>${numAr(d)} يوم</b> وبعدها تُوقف صلاحيات الدور حتى التفعيل` : ''}.</a>`;
}
const roleName = c => ((S.sys && S.sys.roles) || []).find(r => r.code === c)?.name || c;
const PM_MOD = { core: '👥 الأعضاء والمنظومة', governance: '🏛️ المجلس والقرارات', finance: '📒 الماليات', treasury: '💰 الخزينة', benefits: '🎁 المزايا', activities: '🚌 الأنشطة والرحلات', grants: '🤝 المنح', hr: '🧑‍💼 شئون العاملين', medical: '🩺 الرعاية الطبية', social: '❤️ الخدمات الاجتماعية', reports: '📊 التقارير', audit: '🔎 المراجعة' };
function permMatrixHTML(roles, perms) {
  const v = S.pmView || 'role', rs = roles.filter(r => r.kind !== 'admin'), adm = roles.filter(r => r.kind === 'admin');
  const mods = [...new Set(perms.map(p => p.module))], has = (r, c) => (r.perms || []).find(y => y.code === c);
  const tag = x => x.max != null ? ` <span class="pill warn" title="حد أقصى">حد ${numAr(x.max)}</span>` : '';
  const tabs = `<div class="seg pm-tabs"><button class="btn sm ${v === 'role' ? '' : 'sec'}" data-pmv="role">🎭 حسب الدور</button><button class="btn sm ${v === 'mod' ? '' : 'sec'}" data-pmv="mod">🧩 حسب الصلاحية</button></div>`;
  const byRole = `<div class="pm-roles">${rs.map(r => { const own = mods.map(m => [m, perms.filter(p => p.module === m && has(r, p.code))]).filter(x => x[1].length);
    return `<div class="pm-role"><div class="pm-rh"><b>${esc(r.name)}</b><span class="pill">${numAr(own.reduce((a, x) => a + x[1].length, 0))} صلاحية</span>${r.mfa ? ' 🔐' : ''}</div>
      ${own.length ? own.map(([m, ps]) => `<div class="pm-mod"><small>${PM_MOD[m] || esc(m)}</small><div>${ps.map(p => `<span class="pm-chip">${esc(p.name)}${tag(has(r, p.code))}</span>`).join('')}</div></div>`).join('') : '<div class="muted">صلاحيات العضو فقط</div>'}</div>`; }).join('')}
    ${adm.map(r => `<div class="pm-role adm"><div class="pm-rh"><b>${esc(r.name)}</b><span class="pill bad">كل الصلاحيات</span></div></div>`).join('')}</div>`;
  const byMod = `<div class="pm-mods">${mods.map(m => `<div class="pm-mg"><div class="pm-mt">${PM_MOD[m] || esc(m)}</div>${perms.filter(p => p.module === m).map(p => { const who = rs.filter(r => has(r, p.code));
    return `<div class="pm-pr"><span class="pm-pn">${esc(p.name)}</span><div>${who.map(r => `<span class="pm-chip">${esc(r.name)}${tag(has(r, p.code))}</span>`).join('') || '<span class="muted" style="font-size:12px">مدير النظام فقط</span>'}</div></div>`; }).join('')}</div>`).join('')}</div>`;
  return `<details class="card" ${S.pmOpen ? 'open' : ''} id="pmBox"><summary><b>🧩 مصفوفة الصلاحيات الكاملة</b></summary><div style="margin-top:10px">${tabs}${v === 'role' ? byRole : byMod}</div></details>`;
}
function usersView() {
  const d = S.sys || {}, users = d.users || [], roles = d.roles || [], perms = d.perms || [];
  return `${reviewCard(d)}<div class="card row"><button class="btn" data-act="userNew">+ مستخدم جديد</button><span class="muted" style="flex:1">${numAr(users.filter(u => u.active).length)} مستخدم نشط من ${numAr(users.length)}</span></div>
    ${grid('users', [
      { t: 'اسم المستخدم', v: u => `<b>${esc(u.username)}</b>${u.must_change ? ' <span class="pill warn">كلمة مؤقتة</span>' : ''}`, raw: u => u.username },
      { t: 'العضو المرتبط', v: u => esc(u.person || '—'), raw: u => u.person || '' },
      { t: 'الأدوار', v: u => (u.roles || []).map(r => `<span class="pill ${r === 'SYS_ADMIN' ? 'bad' : 'ok'}">${esc(roleName(r))}</span>`).join(' ') || '<span class="muted">بلا دور</span>', raw: u => (u.roles || []).map(roleName).join('، ') },
      { t: 'الحالة', v: u => u.active ? '<span class="pill ok">نشط</span>' : '<span class="pill bad">موقوف</span>', raw: u => u.active ? 'نشط' : 'موقوف' },
      { t: 'التحقق بخطوتين', v: u => u.totp ? '<span class="pill ok">🔐 مفعّل</span>' : u.mfa_needed ? '<span class="pill bad">مطلوب — غير مفعّل</span>' : '<span class="muted">—</span>', raw: u => u.totp ? 'مفعّل' : u.mfa_needed ? 'مطلوب' : '' },
      { t: 'آخر دخول', v: u => u.last_login ? dt(String(u.last_login).slice(0, 16).replace('T', ' ')) : '<span class="muted">لم يدخل</span>', raw: u => u.last_login || '' },
    ], users, { title: '🔐 المستخدمون', file: 'users', attr: u => `data-user="${esc(u.username)}"`, empty: 'لا مستخدمين' })}
    ${officersCard()}
    ${tempRolesCard(users)}
    <div class="card"><div class="rl-hd"><h2>🎭 الأدوار والمهام <span class="pill">${numAr(roles.length)}</span></h2><button class="btn sm" data-act="roleNew">+ دور جديد</button></div>
      <div class="muted" style="font-size:13px">كل مستخدم عضو موظف يدخل باسم مستخدم وكلمة سر، وتُضاف له مهام الدور فوق صلاحياته كعضو. 🔐 = يتطلب تحققاً بخطوتين.</div>
      <div class="rl-grid">${roles.map(r => `<div class="rl ${r.kind === 'admin' ? 'adm' : ''}"><div class="rl-t"><b>${esc(r.name)}</b>${r.mfa ? '<span class="pill warn" title="يتطلب تحققاً بخطوتين">🔐</span>' : ''}${r.custom ? '<span class="pill">مخصّص</span>' : ''}${r.app === 'section' ? '<span class="pill" title="تطبيق العضو + صفحات القسم فقط">📱 قسم</span>' : ''}</div>
        <small class="muted">${esc(r.description || (r.kind === 'admin' ? 'كل الصلاحيات في المنظومة' : ''))}</small>
        <div class="rl-m"><span>👥 ${numAr(r.users || 0)} مستخدم</span><span>🧩 ${r.kind === 'admin' ? 'الكل' : numAr((r.perms || []).length) + ' صلاحية'}</span></div>
        ${r.kind === 'admin' ? '' : `<div class="rl-a"><button class="btn sm sec" data-role="${esc(r.code)}">✏️ تعديل</button>${r.custom && !+r.users ? `<button class="btn sm bad" data-roledel="${esc(r.code)}">🗑️</button>` : ''}</div>`}</div>`).join('')}</div></div>
    ${permMatrixHTML(roles, perms)}`;
}
// ───────── المرحلة د: المراجعة الدورية + تنبيهات الأمان + ملف المستخدم ─────────
function reviewCard(d) {
  const al = d.alerts || [], unseen = al.filter(a => !a.seen), lr = d.lastReview, age = lr ? Math.floor((Date.now() - new Date(lr.at)) / 864e5) : null, due = age == null || age > 90;
  return `<div class="card rv ${due ? 'due' : ''}"><div class="rl-hd"><h2>🛡️ مراجعة الصلاحيات${unseen.length ? ` <span class="pill bad">${numAr(unseen.length)} تنبيه جديد</span>` : ''}</h2>
      <div class="row" style="gap:6px"><button class="btn sm sec" data-act="reviewPrint">🖨️ تقرير</button><button class="btn sm ${due ? '' : 'sec'}" data-act="reviewDone">✔️ تمت المراجعة</button></div></div>
    <div class="muted" style="font-size:13px">${lr ? `آخر مراجعة ${dt(String(lr.at).slice(0, 10))} بواسطة <b>${esc(lr.by || '')}</b> (منذ ${numAr(age)} يوم).` : 'لم تُسجَّل أي مراجعة بعد.'} ${due ? '<b class="bad-t">المراجعة مستحقة</b> — راجع أدوار كل مستخدم والتكليفات المؤقتة ثم سجّل المراجعة (كل ٣ أشهر).' : 'المراجعة القادمة بعد ' + numAr(90 - age) + ' يوم.'}</div>
    ${al.length ? `<details ${unseen.length ? 'open' : ''}><summary>🔔 تنبيهات الأمان (${numAr(al.length)})</summary><ul class="rv-al">${al.map(a => `<li class="${a.seen ? '' : 'new'}"><b>${esc(a.title)}</b> <small class="muted">${dt(String(a.at).slice(0, 16).replace('T', ' '))}</small><div>${esc(a.body || '')}</div></li>`).join('')}</ul>
      ${unseen.length ? '<button class="btn sm sec" data-act="alertsSeen">تمييز الكل كمقروء</button>' : ''}</details>` : ''}</div>`;
}
function accessReportHTML() {
  const d = S.sys || {}, us = (d.users || []).filter(u => u.active), lr = d.lastReview, al = d.alerts || [];
  const temps = us.flatMap(u => (u.temp || []).map(t => ({ ...t, user: u.username })));
  return erpDoc({
    kind: 'تقرير مراجعة الصلاحيات', code: 'ACCESS-REV', refLbl: 'المستخدمون النشطون', refNo: numAr(us.length), date: todayEg(),
    ctrl: [['آخر مراجعة', lr ? String(lr.at).slice(0, 10) + ' — ' + (lr.by || '') : 'لا توجد']],
    title: 'تقرير مراجعة المستخدمين والصلاحيات', sub: 'يُراجَع كل ٣ أشهر: هل ما زال كل مستخدم يحتاج أدواره؟',
    status: `${numAr(us.filter(u => u.mfa_needed && !u.totp).length)} بلا تحقق بخطوتين`, statusCls: us.some(u => u.mfa_needed && !u.totp) ? 'warn' : 'ok',
    body: `<div class="ed-sec">المستخدمون النشطون وأدوارهم</div>
      <table class="ed-tbl ed-gtbl"><thead><tr><th class="c">م</th><th>المستخدم</th><th>العضو</th><th>الأدوار</th><th class="c">خطوتين</th><th class="c">آخر دخول</th><th class="c">يستمر؟</th></tr></thead><tbody>
      ${us.map((u, i) => `<tr><td class="c">${numAr(i + 1)}</td><td dir="ltr">${esc(u.username)}</td><td>${esc(u.person || '—')}</td><td>${(u.roles || []).map(roleName).map(esc).join('، ') || '—'}</td>
        <td class="c">${u.totp ? '✔' : u.mfa_needed ? '✘ مطلوب' : '—'}</td><td class="c">${u.last_login ? String(u.last_login).slice(0, 10) : 'لم يدخل'}</td><td class="c">☐ نعم ☐ لا</td></tr>`).join('')}</tbody></table>
      ${temps.length ? `<div class="ed-sec">التكليفات المؤقتة</div><table class="ed-tbl"><thead><tr><th>المستخدم</th><th>الدور</th><th>حتى</th><th>ملاحظة</th></tr></thead><tbody>
        ${temps.map(t => `<tr><td dir="ltr">${esc(t.user)}</td><td>${esc(roleName(t.role))}</td><td>${esc(String(t.until || '').slice(0, 10))}</td><td>${esc(t.note || '')}</td></tr>`).join('')}</tbody></table>` : ''}
      ${al.length ? `<div class="ed-sec">آخر تنبيهات الأمان</div><table class="ed-tbl"><tbody>${al.map(a => `<tr><td>${esc(String(a.at).slice(0, 16).replace('T', ' '))}</td><td><b>${esc(a.title)}</b> — ${esc(a.body || '')}</td></tr>`).join('')}</tbody></table>` : ''}`,
  });
}
const LOGIN_FMT = x => `<tr><td>${dt(String(x.at).slice(0, 16).replace('T', ' '))}</td><td>${x.ok ? '<span class="pill ok">نجح</span>' : '<span class="pill bad">فشل</span>'}${x.new_device ? ' <span class="pill warn">جهاز جديد</span>' : ''}</td><td><small>${esc(x.note || '')}</small></td><td><small class="muted" dir="ltr">${esc((x.device || '').replace(/^Mozilla\/5\.0 /, ''))}</small></td></tr>`;
function userDetailHTML(u, x) {
  const pm = (S.sys.perms || []), eff = (x.effective && x.effective.perms) || {}, have = pm.filter(p => p.code in eff);
  const mods = [...new Set(have.map(p => p.module))];
  return `<h3>👤 ${esc(u.username)}${u.person ? ' — ' + esc(u.person) : ''}</h3>
    <div class="row" style="gap:6px;flex-wrap:wrap">${u.active ? '<span class="pill ok">نشط</span>' : '<span class="pill bad">موقوف</span>'}
      ${x.totp ? '<span class="pill ok">🔐 تحقق بخطوتين</span>' : x.mfaNeeded ? `<span class="pill bad">🔐 مطلوب${x.mfaOk ? ' (مهلة)' : ' — الصلاحيات موقوفة'}</span>` : ''}
      <span class="pill">📝 ${numAr(x.actionsCount || 0)} عملية / ٩٠ يوماً</span><span style="flex:1"></span><button class="btn sm" data-act="userEdit">✏️ تعديل</button><button class="btn sm sec" data-act="userReset">🔑 إعادة تعيين</button><button class="btn sm sec" data-act="userDel">🗑️ حذف</button></div>
    <div class="tabs ud-tabs" style="margin-top:10px"><button class="on" data-udt="g">الأدوار</button><button data-udt="e">ما يراه</button><button data-udt="l">الدخول</button><button data-udt="a">النشاط</button></div>
    <div data-udp="g"><table class="pm"><thead><tr><th>الدور</th><th>أُسند بواسطة</th><th>التاريخ</th><th>ينتهي</th></tr></thead><tbody>
      ${(x.grants || []).map(g => `<tr class="${g.live ? '' : 'old'}"><td><b>${esc(g.name)}</b>${g.note ? `<br><small class="muted">${esc(g.note)}</small>` : ''}</td><td>${esc(g.by || '—')}</td><td>${g.at ? dt(String(g.at).slice(0, 10)) : '—'}</td><td>${g.until ? dt(String(g.until).slice(0, 10)) + (g.live ? '' : ' <span class="pill">منتهٍ</span>') : 'دائم'}</td></tr>`).join('') || '<tr><td colspan="4" class="muted">عضو فقط — بلا أدوار إضافية</td></tr>'}</tbody></table></div>
    <div data-udp="e" hidden><div class="muted" style="font-size:13px;margin-bottom:6px">عرض للقراءة فقط لما يستطيع هذا المستخدم فعله الآن (${numAr(have.length)} صلاحية).</div>
      ${mods.map(m => `<div class="ud-mod"><b>${esc(MOD_LBL[m] || m)}</b><div>${have.filter(p => p.module === m).map(p => `<span class="pill ok">${esc(p.name)}${eff[p.code] != null ? ' ≤ ' + numAr(eff[p.code]) : ''}</span>`).join(' ')}</div></div>`).join('') || '<div class="muted">صلاحيات العضو الذاتية فقط.</div>'}</div>
    <div data-udp="l" hidden><div class="gtw"><table class="pm"><tbody>${(x.logins || []).map(LOGIN_FMT).join('') || '<tr><td class="muted">لا دخول مسجّل</td></tr>'}</tbody></table></div></div>
    <div data-udp="a" hidden><div class="gtw"><table class="pm"><tbody>${(x.actions || []).map(a => `<tr><td>${dt(String(a.at).slice(0, 16).replace('T', ' '))}</td><td>${esc((ACT_LBL[a.action] || [a.action])[0])}</td><td>${esc(ENT_LBL[a.entity] || a.entity || '')}</td><td><small class="muted">${esc(a.reason || '')}</small></td></tr>`).join('') || '<tr><td class="muted">لا نشاط مسجّل</td></tr>'}</tbody></table></div></div>`;
}
async function openUserDetail(u) {
  const x = await call('SYS_USER_DETAIL', { username: u.username }); if (!x.success) return toast(x.message, true);
  openModal(userDetailHTML(u, x), m => {
    m.querySelectorAll('[data-udt]').forEach(b => b.onclick = () => { m.querySelectorAll('[data-udt]').forEach(y => y.classList.toggle('on', y === b)); m.querySelectorAll('[data-udp]').forEach(p => p.hidden = p.dataset.udp !== b.dataset.udt); });
    m.querySelector('[data-act=userEdit]').onclick = () => openModal(userForm(u), () => bindUserForm(u));
    m.querySelector('[data-act=userReset]').onclick = async () => {
      const ok = await uiConfirm({ title: 'إعادة تعيين الحساب', msg: `ستُولَّد كلمة مرور مؤقتة جديدة للمستخدم ${u.username} (يُلزم بتغييرها)، ويُفك قفل الدخول، وتُغلق كل جلساته.`, tone: 'warn', okText: 'إعادة التعيين' });
      if (!ok) return;
      const two = x.totp && await uiConfirm({ title: 'التحقق بخطوتين', msg: 'هل فقد المستخدم موبايله أيضاً؟ «نعم» تلغي التحقق بخطوتين ليعيد ربطه.', okText: 'نعم، ألغِه', cancelText: 'لا' });
      const r = await call('SYS_USER_RESET', { userId: u.id, username: u.username, reset2fa: !!two }); if (!r.success) return toast(r.message, true);
      openModal(`<h3>🔑 كلمة المرور المؤقتة</h3><p>بلّغ <b dir="ltr">${esc(u.username)}</b> بها مباشرة (تظهر مرة واحدة فقط):</p>
        <div class="docpath" dir="ltr" style="text-align:center;font-size:22px;letter-spacing:2px;user-select:all">${esc(r.password || '')}</div>
        <div class="acts"><button class="btn" type="button" data-close>تم</button></div>`);
    };
    m.querySelector('[data-act=userDel]').onclick = async () => {
      const reason = await uiPrompt({ title: 'حذف الحساب', msg: `سيُحذف حساب ${u.username} نهائياً (أو يُؤرشف موقوفاً إن كان له أثر في السجلات). لا يمس بيانات العضو المرتبط.`, label: 'سبب الحذف (إجباري)', tone: 'bad', okText: 'حذف' });
      if (!reason) return;
      const r = await call('SYS_USER_DELETE', { userId: u.id, username: u.username, reason }); if (!r.success) return toast(r.message, true);
      closeModal(); toast(r.deleted ? 'حُذف الحساب ✓' : 'أُرشف الحساب موقوفاً (له أثر في السجلات) ✓'); render();
    };
  });
}
// ───────── تحديد المختصين: صلاحيات على الرقم الوظيفي بدون حساب جديد ─────────
function officersCard() {
  const xs = S.officers || [], roles = ((S.sys || {}).roles || []);
  const rn = c => (roles.find(r => r.code === c) || {}).name || c, mfa = c => !!(roles.find(r => r.code === c) || {}).mfa;
  return `<div class="card"><div class="rl-hd"><h2>🧑‍💼 تحديد المختصين <span class="pill">${numAr(xs.length)}</span></h2><div class="row" style="gap:6px"><button class="btn sm sec" data-act="offLog">📜 سجل الإسناد</button><button class="btn sm" data-act="offNew">+ تحديد مختص</button></div></div>
    <div class="muted" style="font-size:13px">تُفعَّل الصلاحيات على <b>الرقم الوظيفي</b> مباشرة بدون إنشاء حساب جديد: يدخل المختص كعادته برقمه الوظيفي فتظهر له لوحة مهامه، ويُنبَّه لتفعيل التحقق بخطوتين. جلسة المختص تنتهي بعد 12 ساعة بلا استخدام (كالإدارة) حمايةً للبيانات.
      <br>🔐 لإلزام دور معيّن بالتحقق بخطوتين: «الأدوار والمهام» ← ✏️ تعديل ← «يتطلب تحققاً بخطوتين»؛ وبدونه تتوقف صلاحيات الدور بعد المهلة.</div>
    ${xs.length ? `<div class="ofl">${xs.map(x => `<div class="ofl-it"><div class="ofl-av">${esc((x.full_name || '؟').trim()[0])}</div>
      <div class="ofl-b"><b>${esc(x.full_name)}</b><small class="muted"><span class="mono">${esc(x.job_id || '')}</span>${x.workplace ? ' · ' + esc(x.workplace) : ''}${x.username ? ' · حساب: <span dir="ltr">' + esc(x.username) + '</span>' : ''}</small>
        <div class="ofl-r">${(x.roles || []).map(c => `<span class="pill ${c === 'SYS_ADMIN' ? 'bad' : 'ok'}">${esc(rn(c))}${mfa(c) ? ' 🔐' : ''}</span>`).join(' ')}</div>
        <small>${x.totp ? '<span class="ok-t">🔐 التحقق بخطوتين مفعّل</span>' : x.mfa_needed ? '<span class="bad-t">⚠️ لم يفعّل التحقق بخطوتين — مطلوب لصفته</span>' : '<span class="muted">التحقق بخطوتين غير مفعّل</span>'}
          · ${x.last_login ? 'آخر دخول ' + dt(String(x.last_login).slice(0, 10)) : 'لم يدخل بعد'}</small></div>
      <button class="btn sm sec" data-offedit="${esc(x.person_id)}">✏️</button></div>`).join('')}</div>` : '<div class="empty">لم يُحدَّد مختصون بعد</div>'}</div>`;
}
function officerForm(x) {
  const roles = ((S.sys || {}).roles || []).filter(r => r.kind !== 'member' && !['MEMBER', 'NON_MEMBER', 'FORMER_MEMBER'].includes(r.code)), has = c => x && (x.roles || []).includes(c);
  return `<div class="dvof-hd"><span>🧑‍💼</span><div><h3>${x ? 'صلاحيات ' + esc(x.full_name) : 'تحديد مختص'}</h3><small>${x ? 'الرقم الوظيفي ' + esc(x.job_id || '') : 'ابحث بالاسم أو الرقم الوظيفي أو القومي'}</small></div></div>
    <form id="ofF">${x ? `<input type="hidden" name="personId" value="${esc(x.person_id)}">` : `
      <label class="f"><span>الموظف *</span><input class="input" id="ofQ" placeholder="🔎 اسم أو رقم وظيفي أو رقم قومي" autocomplete="off"></label>
      <div id="ofRes" class="ofres"></div><input type="hidden" name="personId">`}
      <div class="f"><span class="muted" style="font-size:13px">الصفة / الأدوار</span><div class="rolebox">${roles.map(r => `<label><input type="checkbox" name="role" value="${esc(r.code)}" ${has(r.code) ? 'checked' : ''}><span><b>${esc(r.name)}</b>${r.mfa ? ' 🔐' : ''}${r.description ? `<small class="muted" style="display:block">${esc(r.description)}</small>` : ''}</span></label>`).join('')}</div></div>
      <div id="sodw">${sodWarn((x && x.roles) || [])}</div>
      <label class="f"><span>ملاحظة / سند الإسناد</span><input class="input" name="note" placeholder="مثال: قرار المجلس رقم …"></label>
      <div class="alert">🔐 بعد الحفظ يصل للمختص إشعار بصفته، ويُطلب منه تفعيل التحقق بخطوتين من «حسابي ← الأمان». الأدوار 🔐 تتوقف بدونه بعد المهلة.</div>
      <div id="ferr"></div><div class="acts"><button class="btn" type="submit">💾 حفظ</button>${x ? '<button class="btn bad" type="button" data-offrm>سحب كل الصلاحيات</button>' : ''}<button class="btn sec" type="button" data-close>إلغاء</button></div></form>`;
}
function bindOfficerForm(m, x) {
  const f = m.querySelector('#ofF'), q = f.querySelector('#ofQ');
  f.querySelectorAll('[name=role]').forEach(c => c.onchange = () => { f.querySelector('#sodw').innerHTML = sodWarn([...f.querySelectorAll('[name=role]:checked')].map(i => i.value)); });
  if (q) { let tm; q.oninput = () => { clearTimeout(tm); const v = toEnDigits(q.value.trim()); if (v.length < 2) return f.querySelector('#ofRes').innerHTML = '';
    tm = setTimeout(async () => { const r = await call('SEARCH_PERSONS', { q: v, limit: 8 }); if (!r.success) return;
      f.querySelector('#ofRes').innerHTML = (r.items || []).slice(0, 8).map(p => `<button type="button" data-pid="${p.id}"><b>${esc(p.full_name)}</b><small class="mono">${esc(p.job_id || '')}</small></button>`).join('') || '<div class="muted">لا نتائج</div>';
      f.querySelectorAll('[data-pid]').forEach(b => b.onclick = () => { f.personId.value = b.dataset.pid; f.querySelectorAll('[data-pid]').forEach(y => y.classList.toggle('on', y === b));
        const ex = (S.officers || []).find(o => o.person_id === b.dataset.pid); if (ex) f.querySelectorAll('[name=role]').forEach(c => c.checked = (ex.roles || []).includes(c.value)); }); }, 300); }; setTimeout(() => q.focus(), 50); }
  const save = async (roles, btn) => { if (!f.personId.value) return f.querySelector('#ferr').innerHTML = '<div class="alert bad">اختر الموظف من نتائج البحث.</div>';
    const r = await busy(btn, () => call('SYS_OFFICER_SAVE', { personId: f.personId.value, roles, note: f.note.value.trim() }));
    if (!r.success) return f.querySelector('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`;
    closeModal(); toast(r.changed ? (roles.length ? 'تم تفعيل الصلاحيات على الرقم الوظيفي ✓ — وصل له إشعار' : 'تم سحب الصلاحيات ✓') : 'لا تغيير'); render(); };
  f.onsubmit = e => { e.preventDefault(); save([...f.querySelectorAll('[name=role]:checked')].map(i => i.value), f.querySelector('[type=submit]')); };
  const rm = f.querySelector('[data-offrm]'); if (rm) rm.onclick = async () => { if (await uiConfirm({ title: 'سحب الصلاحيات', msg: `سحب كل الصفات الإدارية من ${x.full_name}؟ سيبقى حسابه كعضو.`, tone: 'bad', okText: 'سحب' })) save([], rm); };
  m.querySelector('[data-close]').onclick = closeModal;
}
// صفتي في المنظومة — تظهر في «حسابي» لمن له دور إداري
function myRolesHTML() {
  const x = S.myRoles; if (!x || !(x.items || []).length) return '';
  const d = x.mfaDeadline ? Math.max(0, Math.ceil((new Date(x.mfaDeadline) - Date.now()) / 864e5)) : 0;
  return `<div class="card myr"><h2>🧑‍💼 صفتي في المنظومة</h2><div class="muted" style="font-size:12.5px;margin:-4px 0 8px">⏱️ جلسة المختص تنتهي بعد 12 ساعة بلا استخدام، فتدخل برقمك الوظيفي من جديد.</div><div class="myr-l">${x.items.map(r => `<div class="myr-it"><b>${esc(r.name)}${r.mfa ? ' 🔐' : ''}</b>${r.description ? `<small>${esc(r.description)}</small>` : ''}<small class="muted">${r.at ? 'منذ ' + dt(String(r.at).slice(0, 10)) : ''}${r.until ? ' · حتى ' + dt(String(r.until).slice(0, 10)) : ''}</small></div>`).join('')}</div>
    ${x.totp ? '<div class="alert ok">🔐 التحقق بخطوتين مفعّل — حسابك محمي.</div>'
      : `<div class="alert ${x.mfaOk ? 'warn' : 'bad'}">🔐 <b>مهم:</b> صفتك تتيح لك بيانات وإجراءات حساسة، لذا يجب تفعيل <b>التحقق بخطوتين</b> من قسم «الأمان» بالأسفل.${x.mfaNeeded ? (x.mfaOk ? ` بدونه تتوقف صلاحياتك بعد ${numAr(d)} يوم.` : ' صلاحياتك الحساسة <b>موقوفة</b> حتى التفعيل.') : ''}</div>`}</div>`;
}
function tempRolesCard(users) {
  const rows = users.flatMap(u => (u.temp || []).map(t => ({ ...t, user: u.username })));
  return `<div class="card"><div class="rl-hd"><h2>⏳ التكليفات المؤقتة والبدلاء <span class="pill">${numAr(rows.length)}</span></h2><button class="btn sm" data-act="tempNew">+ تكليف / بديل</button></div>
    <div class="muted" style="font-size:13px">دور يُسند لمدة محددة (مثلاً بديل أمين الصندوق في إجازته) ويسقط تلقائياً بانتهاء المدة.</div>
    ${rows.length ? `<div class="tr-list">${rows.map(t => { const d = Math.ceil((new Date(t.until) - Date.now()) / 864e5);
      return `<div class="tr-it"><div><b dir="ltr">${esc(t.user)}</b> ← <span class="pill ok">${esc(roleName(t.role))}</span>${t.for ? ` <small class="muted">بدلاً من <b dir="ltr">${esc(t.for)}</b></small>` : ''}
        <small class="muted" style="display:block">حتى ${dt(new Date(new Date(t.until) - 1).toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' }))} · متبقٍ ${numAr(d)} يوم${t.note ? ' · ' + esc(t.note) : ''}</small></div>
        <button class="btn sm bad" data-tempend="${esc(t.user)}|${esc(t.role)}">إنهاء</button></div>`; }).join('')}</div>` : '<div class="muted" style="margin-top:8px">لا توجد تكليفات سارية.</div>'}</div>`;
}
function tempForm() {
  const d = S.sys || {}, us = (d.users || []).filter(u => u.active), rs = (d.roles || []).filter(r => r.kind !== 'admin');
  const tomorrow = new Date(Date.now() + 864e5).toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' });
  return `<h3>⏳ تكليف مؤقت / بديل</h3><form id="tpf">
    <label class="f"><span>المستخدم المكلَّف</span><select class="input" name="username" required><option value="">— اختر —</option>${us.map(u => `<option value="${esc(u.username)}">${esc(u.username)}${u.person ? ' — ' + esc(u.person) : ''}</option>`).join('')}</select></label>
    <label class="f"><span>الدور</span><select class="input" name="role" required><option value="">— اختر —</option>${rs.map(r => `<option value="${esc(r.code)}">${esc(r.name)}${r.mfa ? ' 🔐' : ''}</option>`).join('')}</select></label>
    <label class="f"><span>بدلاً من (اختياري)</span><select class="input" name="actingFor"><option value="">— تكليف إضافي —</option>${us.map(u => `<option value="${esc(u.username)}">${esc(u.username)}${u.person ? ' — ' + esc(u.person) : ''}</option>`).join('')}</select></label>
    <label class="f"><span>ينتهي في نهاية يوم</span><input class="input" type="date" name="until" required min="${tomorrow}"></label>
    <label class="f"><span>السبب / ملاحظة</span><input class="input" name="note" placeholder="مثال: إجازة سنوية لأمين الصندوق"></label>
    <div class="muted" style="font-size:12.5px">الأدوار 🔐 تتطلب أن يفعّل المكلَّف التحقق بخطوتين.</div>
    <div id="ferr"></div><div class="acts"><button class="btn" type="submit">إسناد</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`;
}
function bindTempForm() {
  $('#modal [data-close]').onclick = closeModal;
  $('#tpf').onsubmit = async e => { e.preventDefault(); const f = e.target, d = Object.fromEntries(new FormData(f));
    if (!d.actingFor) delete d.actingFor;
    const r = await busy(f.querySelector('[type=submit]'), () => call('SYS_ROLE_TEMP', d));
    if (!r.success) { $('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
    closeModal(); toast('تم الإسناد ✓'); render(); };
}
// فصل المهام: تنبيه عند جمع صلاحيات متعارضة لنفس المستخدم (التحقق الفعلي على الخادم عند كل عملية)
const SOD = [['treasury.payment.request', 'treasury.payment.approve', 'طلب الصرف واعتماده'], ['treasury.payment.approve', 'treasury.cheque.issue', 'اعتماد الصرف وإصدار الشيك'],
  ['grants.review', 'grants.approve', 'مراجعة المنح واعتمادها'], ['finance.journal', 'finance.period.close', 'تسجيل القيود وإقفال الفترة']];
function sodWarn(codes) {
  const rs = ((S.sys || {}).roles || []).filter(r => codes.includes(r.code));
  if (rs.some(r => r.kind === 'admin')) return '';
  const ps = new Set(rs.flatMap(r => (r.perms || []).map(p => p.code)));
  const hits = SOD.filter(([a, b]) => ps.has(a) && ps.has(b)).map(x => x[2]);
  return hits.length ? `<div class="alert warn">⚖️ تنبيه فصل المهام: هذه الأدوار تجمع ${hits.map(h => '«' + h + '»').join(' و')} لنفس الشخص. المنظومة تمنع نفس الشخص من تنفيذ المرحلتين على نفس المعاملة، لكن يُفضّل توزيعها على أشخاص مختلفين.</div>` : '';
}
const MOD_LBL = { core: '👤 الأعضاء والنظام', audit: '🕵️ التدقيق', governance: '🏛️ المجلس والقرارات', finance: '💰 الحسابات', treasury: '🏦 الخزينة والبنك', benefits: '🎁 المزايا', activities: '🎉 الأنشطة والأجهزة', grants: '🤝 المنح', reports: '📊 التقارير', medical: '🩺 الرعاية الطبية', hr: '🧑‍💼 الموارد البشرية والأجور', social: '💐 المناسبات' };
const ADMIN_ONLY = ['users.manage', 'settings.manage'];
function roleForm(r) {
  const perms = ((S.sys || {}).perms || []).filter(p => !ADMIN_ONLY.includes(p.code)), isNew = !r; r = r || { perms: [] };
  const mods = [...new Set(perms.map(p => p.module))];
  const has = c => (r.perms || []).find(x => x.code === c);
  return `<h3>${isNew ? '➕ دور جديد' : '✏️ تعديل دور: ' + esc(r.name)}</h3><form id="rlf">
    <div class="ja-form"><label class="f"><span>اسم الدور</span><input class="input" name="name" required minlength="3" value="${esc(r.name || '')}" placeholder="مثال: مسئول الرحلات"></label>
    <label class="f"><span>الرمز (إنجليزي)</span><input class="input" name="code" required dir="ltr" pattern="[A-Za-z][A-Za-z0-9_]{2,29}" value="${esc(r.code || '')}" ${isNew ? '' : 'readonly'} placeholder="TRIPS_HEAD"></label>
    <label class="f ja-wide"><span>المهام (وصف مختصر)</span><input class="input" name="description" value="${esc(r.description || '')}"></label></div>
    <label class="rl-mfa"><input type="checkbox" name="mfa" ${r.mfa ? 'checked' : ''}> 🔐 يتطلب تحققاً بخطوتين (للأدوار المالية والإدارية)</label>
    <div class="rl-app"><span>نوع الواجهة</span>
      <label><input type="radio" name="app" value="admin" ${r.app !== 'section' ? 'checked' : ''}><b>🏢 لوحة الإدارة</b><small>للأدوار العامة: المجلس، المالية، الأمانة العامة</small></label>
      <label><input type="radio" name="app" value="section" ${r.app === 'section' ? 'checked' : ''}><b>📱 تطبيق العضو + قسمه</b><small>للمسئول المختص: يرى صفحات قسمه فقط داخل تطبيق العضو</small></label></div>
    <div class="rl-perms">${mods.map(m => `<fieldset><legend>${MOD_LBL[m] || esc(m)}</legend>${perms.filter(p => p.module === m).map(p => { const x = has(p.code), money = /approve|payment|cheque/.test(p.code);
      return `<label class="rl-p"><input type="checkbox" name="perm" value="${esc(p.code)}" ${x ? 'checked' : ''}><span>${esc(p.name)}</span>${money ? `<input class="input rl-max" name="max_${esc(p.code)}" type="number" min="0" inputmode="numeric" placeholder="حد مالي" value="${x && x.max != null ? +x.max : ''}">` : ''}</label>`; }).join('')}</fieldset>`).join('')}</div>
    <div id="ferr"></div><div class="acts"><button class="btn" type="submit">حفظ الدور</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`;
}
function bindRoleForm() {
  $('#modal [data-close]').onclick = closeModal;
  $('#rlf').onsubmit = async e => { e.preventDefault(); const f = e.target;
    const d = { code: f.code.value.trim().toUpperCase(), name: f.name.value.trim(), description: f.description.value.trim(), mfa: f.mfa.checked, app: (f.querySelector('[name=app]:checked') || {}).value || 'admin',
      perms: [...f.querySelectorAll('[name=perm]:checked')].map(i => { const m = f.querySelector(`[name="max_${i.value}"]`); return { code: i.value, max: m && m.value !== '' ? m.value : null }; }) };
    const r = await busy(f.querySelector('[type=submit]'), () => call('SYS_ROLE_SAVE', d));
    if (!r.success) { $('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
    closeModal(); toast('اتحفظ الدور ✓'); render(); };
}
function userForm(u) {
  const roles = (S.sys || {}).roles || [], isNew = !u;
  u = u || { roles: [], active: true };
  return `<h3>${isNew ? 'مستخدم جديد' : 'تعديل ' + esc(u.username)}</h3><form id="uf">
    <label class="f"><span>اسم المستخدم (إنجليزي صغير)</span><input class="input" name="username" value="${esc(u.username || '')}" ${isNew ? '' : 'readonly'} required pattern="[a-z0-9_.]{3,30}" dir="ltr"></label>
    <label class="f"><span>${isNew ? 'كلمة مرور مؤقتة (8+ أحرف) — يُلزم بتغييرها' : 'كلمة مرور جديدة (اتركها فارغة لعدم التغيير)'}</span><input class="input" name="password" type="text" ${isNew ? 'required' : ''} minlength="8" dir="ltr" autocomplete="off"></label>
    <label class="f"><span>ربط بعضو (اختياري) — ابحث بالاسم أو الرقم الوظيفي</span><div class="row"><input class="input" id="upq" style="flex:1" placeholder="${esc(u.person || 'بحث…')}"><button class="btn sm sec" type="button" id="ups">بحث</button></div>
      <select class="input" name="personId" id="upsel" style="margin-top:6px"><option value="${esc(u.person_id || '')}">${esc(u.person || '— بدون ربط —')}</option>${u.person_id ? '<option value="">— إلغاء الربط —</option>' : ''}</select></label>
    <div class="f"><span class="muted" style="font-size:13px">الأدوار</span><div class="rolebox">${roles.map(r => `<label><input type="checkbox" name="role" value="${esc(r.code)}" ${(u.roles || []).includes(r.code) ? 'checked' : ''}><span><b>${esc(r.name)}</b>${r.mfa ? ' 🔐' : ''}<small class="muted" style="display:block">${esc(r.description || (r.kind === 'admin' ? 'كل الصلاحيات' : numAr((r.perms || []).length) + ' صلاحية'))}</small></span></label>`).join('')}</div></div>
    <div id="sodw">${sodWarn(u.roles || [])}</div>
    <label class="f"><input type="checkbox" name="active" ${u.active ? 'checked' : ''}> الحساب نشط</label>
    <div id="ferr"></div><div class="acts"><button class="btn" type="submit">حفظ</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`;
}
function bindUserForm(u) {
  $('#modal [data-close]').onclick = closeModal;
  $('#ups').onclick = async () => { const q = $('#upq').value.trim(); if (!q) return;
    const r = await call('SEARCH_PERSONS', { q }); if (!r.success) return toast(r.message, true);
    $('#upsel').innerHTML = '<option value="">— بدون ربط —</option>' + r.items.slice(0, 30).map(x => `<option value="${x.id}">${esc(x.full_name)} — ${esc(x.job_id || '')}</option>`).join(''); };
  $('#uf').querySelectorAll('[name=role]').forEach(c => c.onchange = () => { $('#sodw').innerHTML = sodWarn([...$('#uf').querySelectorAll('[name=role]:checked')].map(i => i.value)); });
  $('#uf').onsubmit = async e => { e.preventDefault(); const f = e.target;
    const d = { username: f.username.value.trim().toLowerCase(), active: f.active.checked, roles: [...f.querySelectorAll('[name=role]:checked')].map(i => i.value) };
    if (f.password.value) d.password = f.password.value;
    if (f.personId.value !== (u && u.person_id || '')) d.personId = f.personId.value || null;
    const r = await busy(f.querySelector('[type=submit]'), () => call('SYS_USER_SAVE', d));
    if (!r.success) { $('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
    closeModal(); toast('اتحفظ ✓' + (d.password ? ' — بلّغ المستخدم بكلمة المرور المؤقتة' : '')); render(); };
}
const ENT_LBL = { 'core.persons': 'الأشخاص', 'core.person_movements': 'الحركات', 'core.family_members': 'الأسرة', 'core.change_requests': 'طلبات التعديل', 'core.users': 'المستخدمون',
  'core.user_roles': 'أدوار المستخدمين', 'finance.entries': 'القيود', 'finance.budgets': 'الموازنة', 'treasury.cheques': 'الشيكات', 'treasury.receipts': 'المقبوضات', 'benefits.ledger': 'سجل المزايا',
  'governance.decisions': 'القرارات', 'governance.meetings': 'الاجتماعات', 'governance.attendance': 'الحضور', 'governance.candidates': 'المرشحون' };
const ACT_LBL = { INSERT: ['إضافة', 'ok'], UPDATE: ['تعديل', 'warn'], DELETE: ['حذف', 'bad'] };
function auditView() {
  const d = S.audit || {}, f = S.audF || {};
  return `<div class="card"><form id="auf" class="row">
      <select class="input" style="flex:1;min-width:140px" name="entity"><option value="">كل الجداول</option>${(d.entities || []).map(e => `<option value="${esc(e)}" ${f.entity === e ? 'selected' : ''}>${esc(ENT_LBL[e] || e)}</option>`).join('')}</select>
      <select class="input" style="flex:1;min-width:100px" name="action"><option value="">كل العمليات</option>${Object.entries(ACT_LBL).map(([k, [t]]) => `<option value="${k}" ${f.action === k ? 'selected' : ''}>${t}</option>`).join('')}</select>
      <input class="input" style="flex:1;min-width:100px" name="actor" value="${esc(f.actor || '')}" placeholder="المستخدم">
      <input class="input" style="flex:1" type="date" name="from" value="${esc(f.from || '')}"><input class="input" style="flex:1" type="date" name="to" value="${esc(f.to || '')}">
      <button class="btn">عرض</button></form></div>
    ${grid('audit', [
      { t: 'الوقت', v: x => dt(String(x.at).slice(0, 19).replace('T', ' ')), raw: x => x.at },
      { t: 'المستخدم', v: x => `<b>${esc(x.actor || 'SYSTEM')}</b>`, raw: x => x.actor || '' },
      { t: 'العملية', v: x => { const a = ACT_LBL[x.action] || [x.action, '']; return `<span class="pill ${a[1]}">${esc(a[0])}</span>`; }, raw: x => (ACT_LBL[x.action] || [x.action])[0] },
      { t: 'الجدول', v: x => esc(ENT_LBL[x.entity] || x.entity), raw: x => ENT_LBL[x.entity] || x.entity },
      { t: 'الحقول المتغيّرة', v: x => x.action === 'UPDATE' ? esc((x.changed || []).map(k => FIELD_LBL[k] || k).join('، ')) : '<span class="muted">السجل كاملاً</span>', raw: x => (x.changed || []).join(' ') },
      { t: 'السبب', v: x => esc(x.reason || ''), raw: x => x.reason || '' },
    ], d.items, { title: '🛡️ سجل التدقيق', file: 'audit-log', attr: x => `data-aud="${x.id}"`, empty: 'لا سجلات في الفترة' })}`;
}
function auditModal(x) {
  const b = x.before || {}, a = x.after || {}, keys = [...new Set([...Object.keys(b), ...Object.keys(a)])].filter(k => x.action !== 'UPDATE' || JSON.stringify(b[k]) !== JSON.stringify(a[k]));
  const fv = v => v == null ? '<span class="muted">—</span>' : esc(typeof v === 'object' ? JSON.stringify(v) : v);
  return `<h3>${esc((ACT_LBL[x.action] || [x.action])[0])} — ${esc(ENT_LBL[x.entity] || x.entity)}</h3>
    <div class="muted">${dt(String(x.at).slice(0, 19).replace('T', ' '))} · بواسطة <b>${esc(x.actor || 'SYSTEM')}</b> · سجل #${x.id}${x.reason ? ' · السبب: ' + esc(x.reason) : ''}</div>
    <div class="gtw" style="margin-top:10px"><table class="pm"><thead><tr><th>الحقل</th>${x.action !== 'INSERT' ? '<th>قبل</th>' : ''}${x.action !== 'DELETE' ? '<th>بعد</th>' : ''}</tr></thead><tbody>
    ${keys.filter(k => !/password|hash|salt/.test(k)).map(k => `<tr><td><b>${esc(FIELD_LBL[k] || k)}</b></td>${x.action !== 'INSERT' ? `<td class="old">${fv(b[k])}</td>` : ''}${x.action !== 'DELETE' ? `<td class="new">${fv(a[k])}</td>` : ''}</tr>`).join('')}</tbody></table></div>
    <div class="acts"><button class="btn sec" type="button" data-close>إغلاق</button></div>`;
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
function memberListsView() {
  const r = S.mlist || {}, f = S.mlF || {}, fc = r.facets || {};
  const sel = (k, lbl) => `<select class="input" name="${k}" style="flex:1;min-width:130px"><option value="">${lbl}: الكل</option>${Object.entries(fc[k] || {}).sort((a, b) => b[1] - a[1])
    .filter(([v]) => v !== '—').map(([v, n]) => `<option value="${esc(v)}" ${f[k] === v ? 'selected' : ''}>${esc(v)} (${numAr(n)})</option>`).join('')}</select>`;
  const presets = [['', 'كل الأعضاء'], ['pens', '⚠️ معاش بلا تاريخ معاش'], ['phone', '📵 بلا موبايل'], ['nid', '🪪 بلا رقم قومي'], ['gen', '✅ النقابة العامة النشطين']];
  return `<div class="card"><form id="mlf" class="row">${sel('union_org', 'التنظيم')}${sel('member_state', 'الحالة')}${sel('workplace', 'جهة العمل')}${sel('job_title', 'الوظيفة')}${sel('grade', 'الدرجة')}
      <select class="input" name="missing" style="flex:1;min-width:130px"><option value="">كل البيانات</option>${[['phone', 'بلا موبايل'], ['national_id', 'بلا رقم قومي'], ['hire_date', 'بلا تاريخ تعيين'], ['retirement_date', 'معاش بلا تاريخ معاش']].map(([v, t]) => `<option value="${v}" ${f.missing === v ? 'selected' : ''}>${t}</option>`).join('')}</select>
      <button class="btn">تطبيق</button></form>
    <div class="chips" style="margin-top:10px">${presets.map(([k, t]) => `<button class="btn sm sec" data-mlp="${k}">${t}</button>`).join('')}
      <button class="btn sm gold" type="button" data-act="gaRepPrint">🏛️ تقرير وكشف الجمعية العمومية (نقابة عامة)</button></div></div>
    <div class="kpis"><div class="kpi"><i>👥</i><div><b>${numAr(r.total)}</b><small>عضو في الكشف</small></div></div>
      ${Object.entries(r.byState || {}).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, v]) => `<div class="kpi"><i>🪪</i><div><b>${numAr(v)}</b><small>${esc(k)}</small></div></div>`).join('')}</div>
    ${fixBox(r, f)}
    <div class="mlist-wrap">${grid('mlist', [
      { t: 'م', v: (x, i) => `<span class="ml-idx">${numAr((i || 0) + 1)}</span>`, raw: () => 0 },
      { t: 'الوظيفي', v: x => x.job_id ? `<span class="m-job-pill">${esc(x.job_id)}</span>` : '<span class="muted">—</span>', raw: x => jobSortNum(x.job_id), num: true },
      { t: 'الاسم الرباعي', v: x => `<div class="m-nm" title="${esc(x.full_name)}">${esc(x.full_name)}</div>`, raw: x => x.full_name },
      { t: 'الموبايل', v: x => x.phone ? `<span class="dt ml-ph">${esc(x.phone)}</span>` : '<span class="muted">—</span>', raw: x => x.phone || '' },
      { t: 'جهة العمل', v: x => `<span class="ml-wp" title="${esc(x.workplace || '')}">${esc(x.workplace || '—')}</span>`, raw: x => x.workplace || '' },
      { t: 'الوظيفة / الدرجة', v: x => { const j = (x.job_title || '').trim(), g = (x.grade || '').trim(); const showG = g && g !== j; return `<div class="ml-job" title="${esc(j + (showG ? ' — ' + g : ''))}"><b>${esc(j || '—')}</b>${showG ? `<small>${esc(g)}</small>` : ''}</div>`; }, raw: x => x.job_title || '' },
      { t: 'التعيين', v: x => x.hire_date ? dt(x.hire_date) : '<span class="muted">—</span>', raw: x => x.hire_date || '' },
      { t: 'المعاش', v: x => { const rd = legalRetireDate(x); if (!rd) return '<span class="muted">—</span>';
          const d = (new Date(rd) - Date.now()) / 864e5;
          return `<div class="ml-ret">${dt(rd)}${d >= 0 && d <= 365 ? '<small class="ml-soon">خلال سنة</small>' : ''}</div>`; }, raw: x => legalRetireDate(x) || '' },
      { t: 'الحالة', v: x => { const st = x.member_state || '—'; const nonGen = x.union_org && x.union_org !== 'النقابة العامة'; return `<div class="ml-st"><span class="pill ${st === 'نشط' ? 'ok' : ''}">${esc(st)}</span>${nonGen ? `<small class="ml-org">${esc(x.union_org)}</small>` : ''}</div>`; }, raw: x => `${x.member_state || ''} ${x.union_org || ''}` },
    ], sortMembers(r.items), { title: '📋 كشف الأعضاء (مرتب بالرقم الوظيفي تصاعدياً)', file: 'members-list', attr: x => `data-person="${x.id}"`, empty: 'لا أعضاء مطابقين' })}</div>
    <div class="card"><h2>🏢 التوزيع حسب جهة العمل</h2>${bars(r.byWorkplace)}</div>`;
}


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
const ENT_DOC = { cheque: ['🧾 شيك', id => '#/cheque/' + id], payreq: ['📝 طلب صرف', () => '#/payreqs'], receipt: ['📥 مقبوضات', () => '#/receipts'], entry: ['📒 قيد', () => '#/entries'], grant: ['🎁 منحة', () => '#/grantsadmin'],
  meeting: ['🗓️ اجتماع', id => '#/meeting/' + id], decision: ['⚖️ قرار', () => '#/decisions'], person: ['👤 عضو', id => '#/person/' + id], activity: ['🚌 نشاط', id => '#/actadmin/' + id], general: ['🗂️ عام', () => '#/archive'] };
function archiveView() {
  const f = S.arcF || {}, all = S.arc || [];
  const cnt = k => all.filter(d => d.entity_type === k).length, st = k => all.filter(d => (d.storage || 'server') === k).length;
  const hub = `<div class="card"><h2>🗂️ وحدة المستندات</h2>
    <div class="muted" style="margin-bottom:8px">المستندات تُحفظ على <b>Google Drive</b> أو <b>الهارد المحلي</b> وتُربط هنا بالرابط أو المسار — لا تُرفع على الخادم. كل طلب وشيك وقرار وعضو له مكان مستندات خاص داخل شاشته.</div>
    <div class="doc-hub">${Object.entries(ENT_DOC).map(([k, [t]]) => `<button class="doc-fold${f.entityType === k ? ' on' : ''}" data-docfold="${k}"><span>${t.split(' ')[0]}</span><b>${esc(t.split(' ').slice(1).join(' '))}</b><small>${numAr(cnt(k))} مستند</small></button>`).join('')}</div>
    <div class="chips" style="margin-top:8px"><span class="pill">🟢 Drive: ${numAr(st('drive'))}</span><span class="pill">💽 محلي: ${numAr(st('local'))}</span><span class="pill">🔗 روابط: ${numAr(st('link'))}</span><span class="pill">🖼️ على الخادم: ${numAr(st('server'))}</span></div></div>`;
  return hub + `<div class="card"><form id="arcf" class="row"><input class="input" name="q" value="${esc(f.q || '')}" placeholder="بحث في وصف المستند" style="flex:2;min-width:150px">
      <select class="input" name="entityType" style="flex:1;min-width:120px"><option value="">كل السجلات</option>${Object.entries(ENT_DOC).map(([k, [t]]) => `<option value="${k}" ${f.entityType === k ? 'selected' : ''}>${t}</option>`).join('')}</select>
      <select class="input" name="docType" style="flex:1;min-width:120px"><option value="">كل الأنواع</option>${DOC_TYPES.map(t => `<option ${f.docType === t ? 'selected' : ''}>${t}</option>`).join('')}</select>
      <button class="btn">بحث</button></form></div>
    ${docsBox('general', 'archive', '🗂️ مستندات عامة (لوائح، خطابات، عقود…)')}
    ${grid('arc', [
      { t: 'التاريخ', v: d => dt(String(d.at).slice(0, 10)), raw: d => d.at },
      { t: 'المستند', v: d => `${DOC_ICON(d)} <b>${esc(d.title)}</b>`, raw: d => d.title },
      { t: 'مكان الحفظ', v: d => esc(DOC_STORE[d.storage || 'server']), raw: d => d.storage || 'server' },
      { t: 'النوع', v: d => esc(d.doc_type), raw: d => d.doc_type },
      { t: 'مرفق بـ', v: d => `<a href="${(ENT_DOC[d.entity_type] || ['', () => '#'])[1](d.entity_id)}">${(ENT_DOC[d.entity_type] || [d.entity_type])[0]}</a>`, raw: d => (ENT_DOC[d.entity_type] || [d.entity_type])[0] },
      { t: 'رفعه', v: d => esc(d.by || ''), raw: d => d.by || '' },
      { t: 'الحجم', v: d => d.size ? Math.ceil(d.size / 1024) + ' ك.ب' : '—', raw: d => d.size || 0, num: true },
    ], S.arc, { title: '📚 كل المستندات', file: 'archive', attr: d => `data-docopen="${d.id}"`, empty: 'لا مستندات' })}`;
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
function applyPaste(mode) {
  const lines = $('#pasteBox').value.split(/\r?\n/).map(l => l.split(/\t|,|;/).map(x => x.trim())).filter(x => x[0]);
  const byJob = {}; (S.mlist.items || []).forEach(x => { if (x.job_id) byJob[String(x.job_id).trim()] = x; });
  let ok = 0; const miss = [], bad = [];
  lines.forEach(([job, val]) => { job = String(job).replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)); const x = byJob[job];
    if (!x) { if (/\d/.test(job)) miss.push(job); return; }
    const v = mode === 'ret' ? parseAnyDate(val) : String(val || '').replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/\D/g, '').replace(/^1(\d{9})$/, '01$1');
    if (!v || (mode === 'phone' && !/^01\d{9}$/.test(v))) { bad.push(job); return; }
    const inp = document.querySelector(`[data-fix="${x.id}"]`); if (inp) { inp.value = v; inp.classList.add('filled'); ok++; } });
  $('#pasteRes').innerHTML = `<div class="alert ${miss.length || bad.length ? 'warn' : 'ok'}" style="margin-top:6px">اتملى ${ok} صف — راجعهم (باللون الأخضر) واضغط «حفظ المكتوب».
    ${miss.length ? `<br>أرقام وظيفية مش في الكشف (${miss.length}): ${miss.slice(0, 20).map(esc).join('، ')}` : ''}${bad.length ? `<br>قيمة غير مفهومة (${bad.length}): ${bad.slice(0, 20).map(esc).join('، ')}` : ''}</div>`;
}

function fixBox(r, f) {
  const mode = f.missing === 'retirement_date' && can('profile.movement') && can('profile.edit') ? 'ret' : f.missing === 'phone' && can('profile.edit') ? 'phone' : null;
  if (!mode || !(r.items || []).length) return '';
  const rows = r.items.slice(0, 200);
  return `<div class="card fixbox"><h2>✍️ استكمال ${mode === 'ret' ? 'تواريخ المعاش' : 'أرقام الموبايل'} (${numAr(rows.length)})</h2>
    <div class="muted">${mode === 'ret' ? 'اكتب تاريخ المعاش لكل عضو (من كشف شئون العاملين) — المنظومة هتسجّله «نشط» من تعيينه لحد تاريخ المعاش، و«معاش» بعده، فمعاملاته القديمة تتقبل صح. اللي مش عارف تاريخه سيبه فاضي.' : 'اكتب الموبايل للي عندك رقمه وسيب الباقي فاضي.'}</div>
    <div class="gtw" style="margin-top:8px"><table class="bt"><thead><tr><th>الاسم</th><th>الرقم الوظيفي</th><th>${mode === 'ret' ? 'تاريخ التعيين' : 'جهة العمل'}</th><th>${mode === 'ret' ? 'تاريخ المعاش' : 'الموبايل'}</th></tr></thead><tbody>
    ${rows.map(x => `<tr><td class="nm" data-l="الاسم"><b>${esc(x.full_name)}</b></td><td data-l="الرقم">${esc(x.job_id || '')}</td><td data-l="${mode === 'ret' ? 'التعيين' : 'الجهة'}">${mode === 'ret' ? dt(x.hire_date) || '<span class="muted">—</span>' : esc(x.workplace || '—')}</td>
      <td data-l="${mode === 'ret' ? 'المعاش' : 'الموبايل'}"><input class="input fixin" data-fix="${x.id}" ${mode === 'ret' ? `type="date" min="${esc(x.hire_date || '')}" max="${todayEg()}"` : 'inputmode="tel" dir="ltr" placeholder="01xxxxxxxxx"'}></td></tr>`).join('')}</tbody></table></div>
    <details class="paste" style="margin-top:10px"><summary><b>📋 لصق من Excel</b> <span class="muted">— انسخ عمودين: الرقم الوظيفي ثم ${mode === 'ret' ? 'تاريخ المعاش' : 'الموبايل'}</span></summary>
      <textarea class="input" id="pasteBox" rows="5" dir="ltr" placeholder="${mode === 'ret' ? '97117   30/06/2020' : '97117   01012345678'}"></textarea>
      <button class="btn sm" data-act="pasteApply" data-mode="${mode}" style="margin-top:6px">مطابقة وتعبئة الجدول</button><div id="pasteRes"></div></details>
    <div class="row" style="margin-top:10px"><input class="input" id="fixReason" placeholder="مصدر البيانات (مثلاً: كشف شئون العاملين نوفمبر 2026)" style="flex:1;min-width:200px">
      <button class="btn gold" data-act="fixSave" data-mode="${mode}">💾 حفظ المكتوب</button></div><div id="fixres"></div></div>`;
}

// ───────── التقرير السنوي للجمعية العمومية ─────────
function annualGenStats(A) {
  A = A || {};
  const y = A.year || String(new Date().getFullYear());
  const m = (A.rep && A.rep.members) || {};
  const today = todayEg();
  const yEnd = `${y}-12-31`;
  const asOf = yEnd < today ? yEnd : today;
  if (m.general) return m.general;
  const src = A.memAll || S.memAll;
  if (Array.isArray(src) && src.length) {
    const gen = src.filter(x => x.union_org === 'النقابة العامة' && (!x.hire_date || x.hire_date <= asOf));
    const byState = {};
    let male = 0, female = 0, nog = 0;
    gen.forEach(x => {
      const retiredByAsOf = x.retirement_date && x.retirement_date <= asOf;
      const st = x.member_state === 'نشط' && retiredByAsOf ? 'معاش' : (x.member_state || 'غير محدد');
      byState[st] = (byState[st] || 0) + 1;
      if (st === 'نشط') {
        if (x.gender === 'ذكر') male++;
        else if (x.gender === 'أنثى') female++;
        else nog++;
      }
    });
    return { asOf, total: gen.length, ga: { total: male + female + nog, male, female, nog }, byState };
  }
  const st = m.byState || {}, act = +(st['نشط'] || 0);
  const gTot = +((m.byOrg && m.byOrg['النقابة العامة']) || m.total || 0);
  return { asOf, total: gTot, ga: { total: act, male: null, female: null, nog: 0 }, byState: st };
}
function annualMembershipHTML(A) {
  const y = (A && A.year) || new Date().getFullYear();
  const g = annualGenStats(A), ga = g.ga || {}, tot = +g.total || 0;
  const pct = (n, base) => base > 0 ? numAr(Math.round((n / base) * 1000) / 10) + '%' : '٠%';
  const states = Object.entries(g.byState || {}).sort((a, b) => (a[0] === 'نشط' ? -1 : b[0] === 'نشط' ? 1 : b[1] - a[1]));
  const gaTot = +ga.total || 0;
  const hasGender = ga.male != null && ga.female != null;
  const gaTbl = `<table class="ed-tbl ann-ga-tbl">
    <thead><tr><th>الجمعية العمومية (النقابة العامة · نشط)</th><th class="c">ذكور</th><th class="c">إناث</th>${ga.nog ? '<th class="c">غير محدد</th>' : ''}<th class="c">الإجمالي</th></tr></thead>
    <tbody><tr>
      <td><b>أعضاء الجمعية العمومية</b></td>
      <td class="c"><b>${hasGender ? numAr(ga.male) : '—'}</b>${hasGender && gaTot ? ` <small class="muted">(${pct(ga.male, gaTot)})</small>` : ''}</td>
      <td class="c"><b>${hasGender ? numAr(ga.female) : '—'}</b>${hasGender && gaTot ? ` <small class="muted">(${pct(ga.female, gaTot)})</small>` : ''}</td>
      ${ga.nog ? `<td class="c">${numAr(ga.nog)}</td>` : ''}
      <td class="c"><b>${numAr(gaTot)}</b></td>
    </tr></tbody></table>`;
  const stTbl = `<table class="ed-tbl ann-st-tbl">
    <thead><tr><th>حالة العضوية (النقابة العامة)</th><th class="c">العدد</th><th class="c">النسبة</th></tr></thead>
    <tbody>${states.map(([k, v]) => `<tr><td>${k === 'نشط' ? '<b>نشط</b>' : esc(k)}</td><td class="c"><b>${numAr(v)}</b></td><td class="c">${pct(v, tot)}</td></tr>`).join('') || '<tr><td colspan="3" class="c muted">لا بيانات</td></tr>'}</tbody>
    <tfoot><tr><th>إجمالي أعضاء النقابة العامة</th><th class="c">${numAr(tot)}</th><th class="c">١٠٠%</th></tr></tfoot></table>`;
  return `<p>بلغ إجمالي أعضاء <b>النقابة العامة</b> خلال عام <b>${esc(y)}</b> عدد <b>${numAr(tot)}</b> عضواً، منهم <b>${numAr(gaTot)}</b> عضو جمعية عمومية (نشط)${hasGender ? ` (<b>${numAr(ga.male)}</b> ذكور · <b>${numAr(ga.female)}</b> إناث)` : ''}.</p>
    <div class="ann-mem-wrap">${gaTbl}${stTbl}</div>`;
}
function annualView() {
  const A = S.annual || {}, y = A.year, r = A.rep || {}, b = A.ben || {}, f = r.finance || {};
  const meets = (A.meetings || []).filter(x => String(x.meeting_date).startsWith(y)), decs = (A.decisions || []).filter(x => String(x.meeting_date).startsWith(y));
  const byCat = {}; decs.forEach(d => { byCat[d.category || 'أخرى'] = (byCat[d.category || 'أخرى'] || 0) + 1; });
  const years = r.years || [];
  const tbl = (head, rows) => `<table class="ed-tbl"><thead><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.join('') || `<tr><td colspan="${head.length}" class="muted">لا بيانات</td></tr>`}</tbody></table>`;
  return `<div class="card noprint row"><select class="input" id="annY" style="max-width:160px">${years.map(x => `<option ${String(x) === String(y) ? 'selected' : ''}>${x}</option>`).join('')}</select>
      <button class="btn" data-act="annGo">عرض</button><button class="btn gold" data-act="annPrint">🖨️ طباعة / PDF</button>
      </div>
    <div class="annual">
    <div class="ann-cover"><img src="img/logo-union.png" alt=""><div style="font-size:12px;font-weight:700;color:#64748b;margin-top:6px">${ORG_HEAD}</div><h1>${ORG_COMMITTEE}</h1><h2>التقرير السنوي لمجلس الإدارة عن عام ${esc(y)}</h2>
      <div class="muted">مقدَّم إلى الجمعية العمومية الموقرة — أُعد آلياً من منظومة النقابة في ${dt(todayEg())}</div></div>
    <section><h3>أولاً: العضوية</h3>
      ${annualMembershipHTML(A)}</section>
    <section><h3>ثانياً: نشاط مجلس الإدارة</h3>
      <p>عقد المجلس <b>${numAr(meets.length)}</b> اجتماعاً خلال العام، وأصدر <b>${numAr(decs.length)}</b> قراراً.</p>
      <div class="ann2">${tbl(['الاجتماع', 'التاريخ', 'الحضور', 'القرارات'], meets.slice().reverse().map(x => `<tr><td>${esc(x.title)}</td><td>${dt(x.meeting_date)}</td><td class="c">${x.present ? numAr(x.present) + '/' + numAr(x.seats) : '—'}</td><td class="c">${numAr(x.decisions_count)}</td></tr>`))}
        ${tbl(['تصنيف القرارات', 'العدد'], Object.entries(byCat).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<tr><td>${esc(k)}</td><td class="n">${numAr(v)}</td></tr>`))}</div></section>
    <section><h3>ثالثاً: الموقف المالي</h3>
      <p>بلغت الإيرادات <b>${money(f.revenue)}</b> جنيه، والمصروفات <b>${money(f.expense)}</b> جنيه، بـ${+f.revenue - +f.expense >= 0 ? 'فائض' : 'عجز'} قدره <b>${money(Math.abs(+f.revenue - +f.expense))}</b> جنيه.
        ورصيد البنك الدفتري الحالي ${money(f.bank)} جنيه، والعُهد تحت التسوية ${money(f.custody)} جنيه.</p>
      ${fsTables()}</section>
    <section><h3>رابعاً: الخدمات والمزايا المقدَّمة للأعضاء</h3>
      <p>استفاد <b>${numAr(b.beneficiaries)}</b> عضواً من مزايا النقابة بإجمالي <b>${money(b.total)}</b> جنيه.</p>
      <div class="ann2">${tbl(['البند', 'المستفيدون', 'القيمة'], (b.byCategory || []).map(c => `<tr><td>${esc(c.category)}</td><td class="n">${numAr(c.people)}</td><td class="n">${money(c.total)}</td></tr>`))}
        ${tbl(['المنحة', 'المصروف', 'القيمة'], ((r.grants || {}).byType || []).map(g => `<tr><td>${esc(g.type)}</td><td class="n">${numAr(g.paid)}</td><td class="n">${money(g.amount)}</td></tr>`))}</div></section>
    <section><h3>خامساً: الأنشطة والرحلات</h3>
      ${tbl(['النشاط', 'التاريخ', 'المشاركون', 'المحصّل', 'دعم النقابة'], (r.activities || []).map(a => `<tr><td>${esc(a.title)}</td><td>${dt(a.date)}</td><td class="n">${numAr(a.people)}</td><td class="n">${money(a.collected)}</td><td class="n">${money(a.subsidy)}</td></tr>`))}
      ${(r.summer || []).length ? tbl(['المصيف', 'الحالة', 'الطلبات', 'الدعم'], r.summer.map(x => `<tr><td>${esc(x.title)}</td><td>${esc(x.status)}</td><td class="n">${numAr(x.applied)}</td><td class="n">${money(x.subsidy)}</td></tr>`)) : ''}</section>
    ${edSigs(null, 'ANNUAL-' + y)}
    </div>`;
}

