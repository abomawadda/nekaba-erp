// حزمة الإدارة (web/js/admin.js) — تُجمَّع من src/admin/*.js بـ tools/build_app.py وتُحمَّل كسولاً من حزمة العضو (loadAdmin).
// تعتمد على كل أسماء حزمة العضو (النطاق العام المشترك)، وتسجّل نفسها في ADM: routes (فروع المُوجّه) وbind (ربط عناصر الشاشات).
'use strict';
// ───────── الاتصال ─────────
// تذييل موحّد: الحقوق ورقم الإصدار (من config.js)
// شعار «نقابتي» المكتوب (خط Reem Kufi معدّل: إشارة اتصالات فوق الألف) — web/img/nekaba-wordmark.svg
const wordmark = () => APP_NAME === 'نقابتي' ? '<img class="nk-wm" src="img/nekaba-wordmark.svg" alt="نقابتي">' : esc(APP_NAME);

// ───────── مفردات ─────────
const ORGS = ['النقابة العامة', 'نقابة مستقلة', 'غير منضم'];
const STATES = ['نشط', 'موقوف', 'إجازة بدون أجر', 'نقل', 'معاش', 'استقالة', 'وفاة', 'انتهاء'];
const dtHTML = s => esc(s);
const purposeLabel = (purpose, notes) => (_dedupParts([purpose, notes].filter(Boolean).join(' — '))[0] || '').slice(0, 70);
const purposeExtra = (purpose, notes) => _dedupParts([purpose, notes].filter(Boolean).join(' — ')).slice(1).join(' — ').slice(0, 75);
const purposeCell = (purpose, notes) => { const m = purposeLabel(purpose, notes), x = purposeExtra(purpose, notes);
  return `<b>${esc(m || '—')}</b>${x ? `<div class="pur-x">${esc(x)}</div>` : ''}`; };
const relIcon = r => ({ 'ابن': '👦', 'ابنة': '👧', 'زوج': '👨', 'زوجة': '👩', 'أب': '👴', 'أم': '👵', 'حفيد': '🧒', 'حفيدة': '🧒' }[r] || '🧑');

// ───────── النوافذ المؤسسية والتقويم العربي المخصص (ERP Modal & Custom Calendar) ─────────
const uiAlert = (msg, o = {}) => uiDialog({ mode: 'alert', ...(typeof msg === 'object' ? msg : { msg, ...o }) });
// ───────── لوحة القيادة (الإدارة) ─────────
const sortMembers = arr => [...(arr || [])].sort((a, b) => (jobSortNum(a.job_id) - jobSortNum(b.job_id)) || String(a.full_name || '').localeCompare(String(b.full_name || ''), 'ar'));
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
    ${pulseCard(d.pulse)}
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

// نبض المنظومة: سلامة الدفاتر + إشغال الأنشطة المفتوحة + المعاشات القريبة (REP_PULSE)
function pulseCard(p) {
  if (!p) return '';
  const it = p.integrity, acts = p.openActs || [], rows = [];
  if (it) rows.push(`<div class="kv"><span>${it.ok ? '✅' : '⚠️'} سلامة الدفاتر</span><span class="${it.ok ? 'muted' : 'bad-t'}">${it.ok ? 'سليمة' : numAr(it.issues) + ' مشكلة: ' + esc((it.checks || []).join('، '))} · آخر فحص ${dt(String(it.at).slice(0, 10))}</span></div>`);
  acts.forEach(a => { const pc = +a.cap ? Math.min(100, Math.round(100 * a.seats / a.cap)) : 0;
    rows.push(`<a class="kv" href="#/actadmin/${esc(a.id)}" style="text-decoration:none;color:inherit"><span>🚌 ${esc(a.title)} <small class="muted">${dt(a.date)}</small></span><span><b class="${pc >= 90 ? 'bad-t' : ''}">${numAr(a.seats)}/${numAr(a.cap)}</b> مقعد (${numAr(pc)}٪)${+a.wait ? ` · ${numAr(a.wait)} انتظار` : ''}${a.close ? ` · يُغلق ${dt(String(a.close).slice(0, 10))}` : ''}</span></a>`); });
  if (p.openActs && !acts.length) rows.push('<div class="kv"><span>🚌 الأنشطة المفتوحة للحجز</span><span class="muted">لا يوجد</span></div>');
  if (p.retire90 != null) rows.push(`<a class="kv" href="#/retireadmin" style="text-decoration:none;color:inherit"><span>🎖️ معاشات خلال 90 يوماً</span><span><b>${numAr(p.retire90)}</b> عضو</span></a>`);
  return rows.length ? `<div class="card pulse"><h2>🩺 نبض المنظومة</h2>${rows.join('')}</div>` : '';
}

// ───────── مسارات الاعتماد ─────────
function inboxView() {
  const items = S.inbox || [], f = S.inboxF || '', mods = [...new Set(items.map(x => x.module))];
  const list = items.filter(x => !f || x.module === f);
  return `<div class="kpis">${[['📥', items.length, 'طلب ينتظر إجراءك'], ...mods.map(m => [items.find(x => x.module === m).icon, items.filter(x => x.module === m).length, m])]
      .map(([i, v, l]) => `<div class="kpi"><i>${i}</i><div><b>${numAr(v)}</b><small>${esc(l)}</small></div></div>`).join('')}</div>
    ${mods.length > 1 ? `<div class="subtabs"><button data-wff="" class="${!f ? 'on' : ''}">📂 الكل<span class="st-cnt">${numAr(items.length)}</span></button>${mods.map(m => `<button data-wff="${esc(m)}" class="${f === m ? 'on' : ''}">${esc(m)}<span class="st-cnt">${numAr(items.filter(x => x.module === m).length)}</span></button>`).join('')}</div>` : ''}
    ${list.map(x => wfCard(x, true)).join('') || '<div class="card empty">✅ لا طلبات تنتظر إجراءك — كل شيء تمام</div>'}`;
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
      <div class="ofl-b"><b${gridPP(x)}>${esc(x.full_name)}</b><small class="muted"><span class="mono">${esc(x.job_id || '')}</span>${x.workplace ? ' · ' + esc(x.workplace) : ''}${x.username ? ' · حساب: <span dir="ltr">' + esc(x.username) + '</span>' : ''}</small>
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
      f.querySelector('#ofRes').innerHTML = (r.items || []).slice(0, 8).map(p => `<button type="button" data-pid="${p.id}"><b${gridPP(p)}>${esc(p.full_name)}</b><small class="mono">${esc(p.job_id || '')}</small></button>`).join('') || '<div class="muted">لا نتائج</div>';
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

// ───────── الأرشيف الإلكتروني (مرفقات أي سجل) ─────────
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

// ───────── استكمال البيانات بالجملة ─────────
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
    ${rows.map(x => `<tr><td class="nm" data-l="الاسم"><b${gridPP(x)}>${esc(x.full_name)}</b></td><td data-l="الرقم">${esc(x.job_id || '')}</td><td data-l="${mode === 'ret' ? 'التعيين' : 'الجهة'}">${mode === 'ret' ? dt(x.hire_date) || '<span class="muted">—</span>' : esc(x.workplace || '—')}</td>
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
      <p>بلغت الإيرادات <b>${money(f.revenue)}</b>، والمصروفات <b>${money(f.expense)}</b>، بـ${+f.revenue - +f.expense >= 0 ? 'فائض' : 'عجز'} قدره <b>${money(Math.abs(+f.revenue - +f.expense))}</b>.
        ورصيد البنك الدفتري الحالي ${money(f.bank)}، والعُهد تحت التسوية ${money(f.custody)}.</p>
      ${fsTables()}</section>
    <section><h3>رابعاً: الخدمات والمزايا المقدَّمة للأعضاء</h3>
      <p>استفاد <b>${numAr(b.beneficiaries)}</b> عضواً من مزايا النقابة بإجمالي <b>${money(b.total)}</b>.</p>
      <div class="ann2">${tbl(['البند', 'المستفيدون', 'القيمة'], (b.byCategory || []).map(c => `<tr><td>${esc(c.category)}</td><td class="n">${numAr(c.people)}</td><td class="n">${money(c.total)}</td></tr>`))}
        ${tbl(['المنحة', 'المصروف', 'القيمة'], ((r.grants || {}).byType || []).map(g => `<tr><td>${esc(g.type)}</td><td class="n">${numAr(g.paid)}</td><td class="n">${money(g.amount)}</td></tr>`))}</div></section>
    <section><h3>خامساً: الأنشطة والرحلات</h3>
      ${tbl(['النشاط', 'التاريخ', 'المشاركون', 'المحصّل', 'دعم النقابة'], (r.activities || []).map(a => `<tr><td>${esc(a.title)}</td><td>${dt(a.date)}</td><td class="n">${numAr(a.people)}</td><td class="n">${money(a.collected)}</td><td class="n">${money(a.subsidy)}</td></tr>`))}
      ${(r.summer || []).length ? tbl(['المصيف', 'الحالة', 'الطلبات', 'الدعم'], r.summer.map(x => `<tr><td>${esc(x.title)}</td><td>${esc(x.status)}</td><td class="n">${numAr(x.applied)}</td><td class="n">${money(x.subsidy)}</td></tr>`)) : ''}</section>
    ${edSigs(null, 'ANNUAL-' + y)}
    </div>`;
}
// ───────── ملخص العضو ─────────
function memberStrip() {
  const s = S.mySum; if (!s) return '';
  const it = (i, v, l, href) => `<a class="kpi" href="${href}"><i>${i}</i><div><b>${v}</b><small>${l}</small></div></a>`;
  return `<div class="kpis">${it('🏅', money(s.ben), 'إجمالي استفاداتك', '#/mybenefits')}${it('🎫', numAr(s.bk), 'حجوزات قائمة', '#/mytrips')}
    ${it('🎁', numAr(s.grt), 'طلبات منح تحت الإجراء', '#/grants')}${it('👨‍👩‍👧', numAr(s.fam), 'أفراد الأسرة', '#/family')}</div>`;
}

// ───────── تطبيق العضو ─────────
const QUICK = ['grants', 'medical', 'books', 'trips', 'mytrips', 'profile'];
const PROMO_ORD = [
  'مهندس أول', 'مهندس ثان', 'مهندس ثالث',
  'أخصائي أول', 'أخصائي ثان', 'أخصائي ثالث',
  'رئيس فنيين', 'فني أول', 'فني ثان', 'فني ثالث', 'فني رابع', 'فني خامس',
  'رئيس كتاب', 'كاتب أول', 'كاتب ثان', 'كاتب ثالث', 'كاتب رابع', 'كاتب خامس',
  'حرفي أول', 'حرفي ثان', 'حرفي ثالث', 'حرفي رابع', 'حرفي خامس',
  'معاون ثالث', 'معاون رابع', 'معاون خامس', 'معاون سادس'
];
const promoGradeRank = g => {
  const i = PROMO_ORD.indexOf(String(g || '').trim());
  if (i !== -1) return i;
  const s = String(g || '');
  if (/مهندس/.test(s)) return 100;
  if (/أخصائي|اخصائي/.test(s)) return 200;
  if (/فني/.test(s)) return 300;
  if (/كاتب|كتاب/.test(s)) return 400;
  if (/حرفي/.test(s)) return 500;
  if (/معاون/.test(s)) return 600;
  return 999;
};
const promoGroupOf = g => {
  const t = String(g || '');
  if (/مهندس/.test(t)) return 'المجموعة الهندسية (مهندسون)';
  if (/أخصائي|اخصائي/.test(t)) return 'مجموعة الأخصائيين';
  if (/فني/.test(t)) return 'المجموعة الفنية';
  if (/كاتب|كتاب/.test(t)) return 'المجموعة المكتبية';
  if (/حرفي/.test(t)) return 'المجموعة الحرفية';
  if (/معاون/.test(t)) return 'مجموعة الخدمة المعاونة';
  return 'مجموعات أخرى';
};
function promoGroupedLines(rows) {
  const grpCnt = {}, subCnt = {};
  rows.forEach(x => {
    const g = promoGroupOf(x.grade), sub = `${x.grade} ← ${x.target}`;
    grpCnt[g] = (grpCnt[g] || 0) + 1;
    subCnt[sub] = (subCnt[sub] || 0) + 1;
  });
  const out = [];
  let curG = '', curSub = '', seq = 0;
  rows.forEach(x => {
    const g = promoGroupOf(x.grade), sub = `${x.grade} ← ${x.target}`;
    if (g !== curG) { curG = g; out.push({ kind: 'grp', title: g, count: grpCnt[g] }); }
    if (sub !== curSub) { curSub = sub; seq = 0; out.push({ kind: 'sub', title: sub, count: subCnt[sub] }); }
    seq++;
    out.push({ kind: 'row', seq, x });
  });
  return out;
}
const promoParseJobs = txt => [...new Set(String(txt || '')
  .replace(/[٠-٩]/g, d => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
  .split(/[\s,،;؛|]+/)
  .map(s => s.trim())
  .filter(Boolean))];
const promoDecShort = x => {
  const no = (x && x.decision_no || '').trim(), dtStr = (x && x.decision_date || '').trim();
  if (no && dtStr) return `رقم ${no} (${fmtDate(dtStr)})`;
  if (no) return `رقم ${no}`;
  if (dtStr) return fmtDate(dtStr);
  return '—';
};
function promoData(mode) {
  const A = S.promoAdm || {}, r = A.round, F = S.promoF || (S.promoF = { ks: [], q: '', tab: 'pending', dec: '' });
  if (!Array.isArray(F.ks)) F.ks = F.k ? [F.k] : [];
  const isApp = (mode || F.tab) === 'approved';
  const activeCutoff = (A.as_of || (r && r.cutoff) || '');
  const raw = isApp ? (A.approved || []) : (A.items || []);
  const norm = raw.map(x => ({
    id: x.id, name: x.name, job: x.job || '', wp: x.wp || '',
    grade: x.grade || '—', since: x.since || '',
    target: isApp ? (x.to_grade || x.next || '—') : (x.next || '—'),
    date: isApp ? (x.effective || (r && r.cutoff) || '') : (x.due || ''),
    decision_no: x.decision_no || '',
    decision_date: x.decision_date || '',
  }));
  norm.sort((a, b) => (promoGradeRank(a.grade) - promoGradeRank(b.grade)) || (promoGradeRank(a.target) - promoGradeRank(b.target)) || String(a.date || a.since || '9999').localeCompare(String(b.date || b.since || '9999')) || (jobSortNum(a.job) - jobSortNum(b.job)) || String(a.name || '').localeCompare(String(b.name || ''), 'ar'));
  const decs = isApp ? [...new Set(norm.map(x => x.decision_no).filter(Boolean))] : [];
  const decF = (isApp && F.dec && decs.includes(F.dec)) ? F.dec : '';
  const afterDec = decF ? norm.filter(x => x.decision_no === decF) : norm;
  const key = x => x.grade + ' ← ' + x.target;
  const by = {};
  afterDec.forEach(x => { const k = key(x); by[k] = (by[k] || 0) + 1; });
  const ks = F.ks.filter(k => k in by);
  const q = (F.q || '').trim();
  const rows = afterDec.filter(x => (!ks.length || ks.includes(key(x))) && (!q || srchHas(q, [x.name, x.job, x.wp, x.grade, x.target, x.decision_no].join(' '))));
  const filterLbl = !ks.length ? 'جميع الفئات' : ks.length === 1 ? ks[0] : `${numAr(ks.length)} فئات (${ks.join(' · ')})`;
  const shortFilterLbl = !ks.length ? '' : ks.length === 1 ? ks[0] : `${numAr(ks.length)} فئات محددة`;
  return { A, r, F, ks, isApp, activeCutoff, decs, decF, norm, by, rows, filterLbl, shortFilterLbl };
}
function promoReportHTML(mode, opts = {}) {
  const { r, ks, isApp, activeCutoff, decF, rows, filterLbl, shortFilterLbl } = promoData(mode);
  const pub = !!opts.publish;
  const ttl = isApp ? 'كشف المرقيين الفعليين (المعتمدون بأمر إداري)' : 'كشف المستحقين للترقية (المستوفون للمدة البينية)';
  const roundTtl = (r && r.title) || 'حركة الترقيات';
  const byG = {};
  rows.forEach(x => { byG[x.target] = (byG[x.target] || 0) + 1; });
  const allG = Object.entries(byG);
  const decSample = decF ? rows.find(x => x.decision_no === decF) : null;
  const decMeta = decF ? `أمر إداري رقم ${decF}${decSample && decSample.decision_date ? ' بتاريخ ' + fmtDate(decSample.decision_date) : ''}` : '';
  const subTxt = pub
    ? (isApp ? `تهنئ اللجنة النقابية السادة الأعضاء المرقيين فعلياً — ألف مبروك وبالتوفيق الدائم${decMeta ? ' · ' + esc(decMeta) : ''}${ks.length ? ' · ' + esc(filterLbl) : ''}`
             : `يُنشر للسادة الأعضاء المستوفين للمدة البينية حتى تاريخ ${dt(activeCutoff)} للمراجعة والاطلاع${ks.length ? ' · ' + esc(filterLbl) : ''}`)
    : `${isApp ? 'السادة الأعضاء الذين صدرت أوامر إدارية فعلية بترقيتهم واعتماد درجاتهم' + (decMeta ? ' — ' + esc(decMeta) : '') : 'الأعضاء المستوفون للمدة البينية حتى تاريخ ' + dt(activeCutoff)}${ks.length ? ' · ' + esc(filterLbl) : ''}`;
  const kpiBlock = pub ? '' : `<div class="pr-pdf-kpis">
        <div class="ed-kpi pr-kpi-tot"><small>${isApp ? 'إجمالي المرقيين الفعليين' : 'إجمالي المستوفين'}</small><b>${numAr(rows.length)} عضو</b></div>
        ${allG.map(([g, n], i) => `<div class="ed-kpi ${['green', 'amber', ''][i % 3]}"><small>إلى درجة ${esc(g)}</small><b>${numAr(n)} عضو</b></div>`).join('')}
      </div>`;
  const colSpan = isApp ? 8 : 7;
  const ctrl = isApp
    ? [['الحركة', roundTtl], ...(decMeta ? [['الأمر الإداري', decMeta]] : [['تاريخ القطع', activeCutoff || '—']]), ['الفئة', shortFilterLbl || 'جميع الفئات']]
    : [['الحركة', roundTtl], ['الاستحقاق حتى', activeCutoff || '—'], ['الفئة', shortFilterLbl || 'جميع الفئات']];
  return erpDoc({
    kind: pub ? (isApp ? 'إعلان ترقيات معتمد' : 'كشف للنشر للأعضاء') : (isApp ? 'كشف المرقيين الفعليين' : 'كشف المستحقين للترقية'),
    code: pub ? 'PROMO-PUB' : (isApp ? 'PROMO-OK' : 'PROMO-DUE'),
    refLbl: 'عدد الأعضاء', refNo: numAr(rows.length), date: activeCutoff || todayEg(),
    ctrl,
    title: `<span class="pr-ttl-l1">${ttl}</span><span class="pr-ttl-l2">${esc(roundTtl)}${decMeta ? ' — ' + esc(decMeta) : ''}</span>`,
    sub: subTxt,
    status: `${numAr(rows.length)} عضو`, statusCls: isApp ? 'ok' : 'warn',
    body: `${kpiBlock}
      <div class="ed-sec">${ttl} — ${esc(filterLbl)} (${numAr(rows.length)} عضو)</div>
      <table class="ed-tbl pr-pdf-tbl" style="table-layout:fixed;width:100%">
        <thead><tr>
          <th class="c" style="width:4%">م</th>
          <th class="c" style="width:9%">الوظيفي</th>
          <th style="width:${isApp ? '26%' : '31.5%'}">الاسم الرباعي</th>
          <th style="width:${isApp ? '12.5%' : '15%'}">جهة العمل</th>
          <th style="width:${isApp ? '11%' : '13%'}">${isApp ? 'الدرجة السابقة' : 'الدرجة الحالية'}</th>
          <th class="c" style="width:${isApp ? '12%' : '13.5%'}">${isApp ? 'الدرجة المعتمدة' : 'الدرجة المستحقة'}</th>
          <th class="c" style="width:${isApp ? '11.5%' : '13.5%'}">${isApp ? 'بدء الدرجة' : 'إتمام المدة'}</th>
          ${isApp ? '<th class="c" style="width:14%">الأمر الإداري</th>' : ''}
        </tr></thead>
        <tbody>${promoGroupedLines(rows).map(ln => ln.kind === 'grp'
          ? `<tr class="ed-grp"><td colspan="${colSpan}"><span>🏛️ ${esc(ln.title)}</span><b>${numAr(ln.count)} عضو</b></td></tr>`
          : ln.kind === 'sub'
          ? `<tr class="ed-subgrp"><td colspan="${colSpan}"><span>▸ ${esc(ln.title)}</span><small>${numAr(ln.count)} عضو</small></td></tr>`
          : `<tr>
          <td class="c">${numAr(ln.seq)}</td>
          <td class="c"><span class="dt" dir="ltr">${esc(ln.x.job || '—')}</span></td>
          <td class="nm"><b>${esc(ln.x.name)}</b></td>
          <td>${esc(ln.x.wp || '—')}</td>
          <td>${esc(ln.x.grade)}</td>
          <td class="c"><span class="ed-type ${isApp ? 'in' : ''}">${esc(ln.x.target)}</span></td>
          <td class="c">${ln.x.date ? dt(ln.x.date) : '—'}</td>
          ${isApp ? `<td class="c" style="font-size:10.5px">${esc(promoDecShort(ln.x))}</td>` : ''}
        </tr>`).join('') || `<tr><td colspan="${colSpan}" class="c">لا توجد بيانات</td></tr>`}</tbody>
      </table>`
  });
}
function exportPromoXLSX(mode) {
  const { r, ks, isApp, activeCutoff, decF, rows, filterLbl } = promoData(mode);
  if (!rows.length) return toast('لا توجد بيانات للتصدير', true);
  const ttl = `${isApp ? 'المرقيون الفعليون (المعتمدون)' : 'المستحقون للترقية حتى ' + fmtDate(activeCutoff)} — ${(r && r.title) || ''}${decF ? ' — أمر إداري ' + decF : ''}${ks.length ? ' — ' + filterLbl : ''}`;
  const hdrs = isApp
    ? ['م', 'الرقم الوظيفي', 'الاسم الرباعي', 'جهة العمل', 'الدرجة السابقة', 'الدرجة المعتمدة', 'تاريخ بدء الدرجة', 'رقم الأمر الإداري', 'تاريخ الأمر الإداري']
    : ['م', 'الرقم الوظيفي', 'الاسم الرباعي', 'جهة العمل', 'الدرجة الحالية', 'تاريخ الدرجة', 'الدرجة المستحقة', 'تاريخ إتمام المدة'];
  const data = isApp
    ? rows.map((x, i) => [i + 1, x.job || '', x.name, x.wp || '', x.grade, x.target, fmtDate(x.date), x.decision_no || '', fmtDate(x.decision_date)])
    : rows.map((x, i) => [i + 1, x.job || '', x.name, x.wp || '', x.grade, fmtDate(x.since), x.target, fmtDate(x.date)]);
  xlsxDownload(isApp ? 'promotions-approved' : 'promotions-waiting', isApp ? 'المرقيون الفعليون' : 'المستحقون للترقية', hdrs, data, ttl);
  toast('تم تنزيل ملف Excel (.xlsx) ✓');
}
async function exportPromoPNG(mode) {
  const { r, ks, isApp, activeCutoff, decF, rows, filterLbl } = promoData(mode);
  if (!rows.length) return toast('لا توجد بيانات للتصدير', true);
  let logoImg = null;
  try {
    logoImg = await new Promise((ok, no) => { const im = new Image(); im.crossOrigin = 'anonymous'; im.onload = () => ok(im); im.onerror = no; im.src = 'img/logo-union.png'; });
  } catch (_) {}
  const lines = promoGroupedLines(rows);
  const PER_PAGE = 25;
  const totalPages = Math.ceil(lines.length / PER_PAGE);
  const W = 1360, PAD = 38, HDR = 156, TH = 44, RH = 39, FTR = 54;
  const cols = isApp ? [
    { t: 'م', w: 50, a: 'center' },
    { t: 'الوظيفي', w: 100, a: 'center' },
    { t: 'الاسم الرباعي', w: 330, a: 'right' },
    { t: 'جهة العمل', w: 170, a: 'right' },
    { t: 'الدرجة السابقة', w: 145, a: 'right' },
    { t: 'المعتمدة', w: 150, a: 'center' },
    { t: 'بدء الدرجة', w: 140, a: 'center' },
    { t: 'الأمر الإداري', w: 199, a: 'center' },
  ] : [
    { t: 'م', w: 56, a: 'center' },
    { t: 'الوظيفي', w: 112, a: 'center' },
    { t: 'الاسم الرباعي', w: 406, a: 'right' },
    { t: 'جهة العمل', w: 205, a: 'right' },
    { t: 'الدرجة الحالية', w: 170, a: 'right' },
    { t: 'الدرجة المستحقة', w: 175, a: 'center' },
    { t: 'إتمام المدة', w: 160, a: 'center' },
  ];
  const baseDate = todayEg();
  const baseName = isApp ? 'promotions-approved' : 'promotions-waiting';
  const ttl = `${isApp ? 'كشف المرقيين الفعليين (المعتمدون)' : 'كشف المستحقين للترقية (المستوفون للمدة البينية)'} — ${(r && r.title) || ''}${decF ? ' · أمر ' + decF : ''}`;

  for (let pg = 0; pg < totalPages; pg++) {
    const slice = lines.slice(pg * PER_PAGE, (pg + 1) * PER_PAGE);
    const H = HDR + TH + slice.length * RH + FTR + PAD;
    const cv = document.createElement('canvas');
    const dpr = 2; cv.width = W * dpr; cv.height = H * dpr;
    const ctx = cv.getContext('2d'); ctx.scale(dpr, dpr);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#46256b'; ctx.fillRect(0, 0, W, 118);
    ctx.fillStyle = '#c99738'; ctx.fillRect(0, 118, W, 5);
    if (logoImg) {
      ctx.save(); ctx.beginPath(); ctx.arc(W - 72, 59, 36, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill(); ctx.clip();
      ctx.drawImage(logoImg, W - 104, 27, 64, 64); ctx.restore();
    }
    ctx.direction = 'rtl'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fde68a'; ctx.font = '700 17px Cairo, Tahoma, Arial'; ctx.textAlign = 'right';
    ctx.fillText(ORG_HEAD, W - 126, 32);
    ctx.fillStyle = '#ffffff'; ctx.font = '800 22px Cairo, Tahoma, Arial';
    ctx.fillText(ORG_COMMITTEE, W - 126, 62);
    ctx.fillStyle = '#e9d5ff'; ctx.font = '700 14.5px Cairo, Tahoma, Arial';
    let subTxt = ttl + (ks.length ? ` · ${filterLbl}` : '');
    while (ctx.measureText(subTxt).width > W - 430 && subTxt.length > 20) subTxt = subTxt.slice(0, -2) + '…';
    ctx.fillText(subTxt, W - 126, 94);
    ctx.fillStyle = 'rgba(255,255,255,0.14)'; ctx.fillRect(PAD, 18, 255, 82);
    ctx.fillStyle = '#ffffff'; ctx.font = '800 18px Cairo, Tahoma, Arial'; ctx.textAlign = 'center';
    ctx.fillText(`${numAr(rows.length)} عضو`, PAD + 127, 40);
    ctx.fillStyle = '#fde68a'; ctx.font = '700 13px Cairo, Tahoma, Arial';
    ctx.direction = 'ltr'; ctx.textAlign = 'center';
    ctx.fillText(`${fmtDate(activeCutoff || '')}  :${isApp ? 'القطع' : 'حتى'}`, PAD + 127, 64);
    ctx.direction = 'rtl';
    ctx.fillStyle = '#e9d5ff'; ctx.font = '700 12.5px Cairo, Tahoma, Arial';
    ctx.fillText(`صفحة ${numAr(pg + 1)} من ${numAr(totalPages)}`, PAD + 127, 86);
    let y = HDR;
    ctx.fillStyle = '#46256b'; ctx.fillRect(PAD, y, W - PAD * 2, TH);
    ctx.fillStyle = '#c99738'; ctx.fillRect(PAD, y + TH - 3, W - PAD * 2, 3);
    ctx.font = '800 14px Cairo, Tahoma, Arial'; ctx.fillStyle = '#ffffff';
    let x = W - PAD;
    for (const c of cols) {
      ctx.textAlign = c.a;
      ctx.fillText(c.t, c.a === 'center' ? x - c.w / 2 : x - 10, y + TH / 2);
      x -= c.w;
    }
    y += TH;
    for (let i = 0; i < slice.length; i++) {
      const ln = slice[i];
      if (ln.kind === 'grp') {
        ctx.fillStyle = '#ede9fe'; ctx.fillRect(PAD, y, W - PAD * 2, RH);
        ctx.fillStyle = '#c99738'; ctx.fillRect(W - PAD - 5, y, 5, RH);
        ctx.strokeStyle = '#c4b5fd'; ctx.lineWidth = 1; ctx.strokeRect(PAD, y, W - PAD * 2, RH);
        ctx.direction = 'rtl'; ctx.font = '800 15px Cairo, Tahoma, Arial'; ctx.fillStyle = '#46256b'; ctx.textAlign = 'right';
        ctx.fillText(`🏛️ ${ln.title}`, W - PAD - 16, y + RH / 2);
        ctx.textAlign = 'left'; ctx.fillText(`${numAr(ln.count)} عضو`, PAD + 14, y + RH / 2);
        y += RH; continue;
      }
      if (ln.kind === 'sub') {
        ctx.fillStyle = '#f8f5ff'; ctx.fillRect(PAD, y, W - PAD * 2, RH);
        ctx.strokeStyle = '#ddd6fe'; ctx.lineWidth = 1; ctx.strokeRect(PAD, y, W - PAD * 2, RH);
        ctx.direction = 'rtl'; ctx.font = '700 14px Cairo, Tahoma, Arial'; ctx.fillStyle = '#5b21b6'; ctx.textAlign = 'right';
        ctx.fillText(`▸ ${ln.title}`, W - PAD - 16, y + RH / 2);
        ctx.fillStyle = '#64748b'; ctx.textAlign = 'left'; ctx.fillText(`${numAr(ln.count)} عضو`, PAD + 14, y + RH / 2);
        y += RH; continue;
      }
      const it = ln.x;
      ctx.fillStyle = ln.seq % 2 === 0 ? '#faf8fe' : '#ffffff';
      ctx.fillRect(PAD, y, W - PAD * 2, RH);
      ctx.strokeStyle = '#e5ddf2'; ctx.lineWidth = 1;
      ctx.strokeRect(PAD, y, W - PAD * 2, RH);
      const vals = isApp
        ? [numAr(ln.seq), it.job || '—', it.name || '', it.wp || '—', it.grade || '—', it.target || '—', fmtDate(it.date) || '—', promoDecShort(it)]
        : [numAr(ln.seq), it.job || '—', it.name || '', it.wp || '—', it.grade || '—', it.target || '—', fmtDate(it.date) || '—'];
      let cx = W - PAD;
      for (let k = 0; k < cols.length; k++) {
        const c = cols[k];
        if (k > 0) { ctx.beginPath(); ctx.moveTo(cx, y); ctx.lineTo(cx, y + RH); ctx.stroke(); }
        ctx.font = (k === 2 || k === 5) ? '700 14px Cairo, Tahoma, Arial' : '600 13px Cairo, Tahoma, Arial';
        ctx.fillStyle = k === 5 ? (isApp ? '#15803d' : '#5b21b6') : k === 0 ? '#64748b' : '#0f172a';
        ctx.direction = (k === 1 || k === 6) ? 'ltr' : 'rtl';
        ctx.textAlign = c.a;
        let txt = String(vals[k]);
        while (ctx.measureText(txt).width > c.w - 14 && txt.length > 4) txt = txt.slice(0, -2) + '…';
        ctx.fillText(txt, c.a === 'center' ? cx - c.w / 2 : cx - 10, y + RH / 2);
        ctx.direction = 'rtl';
        cx -= c.w;
      }
      y += RH;
    }
    ctx.fillStyle = '#64748b'; ctx.font = '600 12.5px Cairo, Tahoma, Arial'; ctx.direction = 'rtl'; ctx.textAlign = 'right';
    ctx.fillText(`${ORG_HEAD} — ${ORG_COMMITTEE} · ${filterLbl}`, W - PAD, y + 28);
    ctx.direction = 'ltr'; ctx.textAlign = 'center';
    ctx.fillText(fmtDate(baseDate), W / 2, y + 28);
    ctx.direction = 'rtl';
    ctx.textAlign = 'left';
    ctx.fillText(`صفحة ${numAr(pg + 1)} / ${numAr(totalPages)}`, PAD, y + 28);

    const a = document.createElement('a');
    a.href = cv.toDataURL('image/png');
    a.download = totalPages > 1 ? `${baseName}-${baseDate}-p${pg + 1}-of-${totalPages}.png` : `${baseName}-${baseDate}.png`;
    a.click();
    if (pg < totalPages - 1) await new Promise(res => setTimeout(res, 260));
  }
  toast(totalPages > 1 ? `تم تنزيل ${numAr(totalPages)} صور PNG (كل صفحة برأسها الكامل) ✓` : 'تم تنزيل صورة الكشف (PNG) ✓');
}
function openPromoSingleModal(item, onDone) {
  const r = S.promoAdm && S.promoAdm.round;
  const last = S.promoLastDec || {};
  const effDef = last.effective || (r && r.cutoff) || todayEg();
  const grds = [...new Set([...PROMO_ORD, ...(item.target ? [item.target] : [])])];
  openModal(`<h3>✅ اعتماد ترقية عضو</h3>
    <div class="alert" style="margin-bottom:10px"><b>${ppName(item.id, item.name)}</b> ${item.job ? `<span class="m-job-pill" style="margin-inline-start:6px">${esc(item.job)}</span>` : ''}<br><small class="muted">الدرجة الحالية: ${esc(item.grade || '—')}</small></div>
    <form id="prOneF" class="form">
      <div class="grid2">
        <label class="f"><span>الدرجة المعتمدة *</span><select class="input" name="to_grade" required>${options(grds, item.target || '', false)}</select></label>
        <label class="f"><span>تاريخ بدء / سريان الدرجة (اعتباراً من) *</span><input class="input" type="date" name="effective" required value="${esc(effDef)}"></label>
      </div>
      <div class="grid2">
        <label class="f"><span>رقم الأمر الإداري (اختياري)</span><input class="input" name="decision_no" placeholder="مثال: 142/2026" value="${esc(last.decision_no || '')}"></label>
        <label class="f"><span>تاريخ الأمر الإداري (اختياري)</span><input class="input" type="date" name="decision_date" value="${esc(last.decision_date || '')}"></label>
      </div>
      <small class="muted" style="display:block;margin:-4px 0 8px">ملاحظة: «تاريخ بدء الدرجة» هو تاريخ سريان الترقية (اعتباراً من) وقد يختلف عن تاريخ صدور الأمر الإداري.</small>
      <div id="ferr"></div>
      <div class="acts"><button class="btn gold" type="submit">✅ اعتماد وتحديث الدرجة</button><button class="btn sec" type="button" data-close>إلغاء</button></div>
    </form>`, () => {
    $('#prOneF').onsubmit = async e => {
      e.preventDefault();
      const fd = formData(e.target);
      S.promoLastDec = { effective: fd.effective, decision_no: fd.decision_no, decision_date: fd.decision_date };
      const res = await busy(e.target.querySelector('[type=submit]'), () => call('PROMO_APPROVE_TOGGLE', {
        person_id: item.id, to_grade: fd.to_grade, effective: fd.effective,
        decision_no: fd.decision_no, decision_date: fd.decision_date, approve: true
      }));
      if (!res.success) { $('#ferr').innerHTML = `<div class="alert bad">${esc(res.message || 'تأكد من تطبيق الترحيل 100 في Supabase')}</div>`; return; }
      closeModal();
      toast('تم اعتماد الترقية وتحديث درجة العضو تلقائياً ✓');
      if (onDone) await onDone();
    };
  });
}
function openPromoBatchModal(onDone) {
  const r = S.promoAdm && S.promoAdm.round;
  const last = S.promoLastDec || {};
  const effDef = last.effective || (r && r.cutoff) || todayEg();
  openModal(`<h3>⚡ اعتماد جماعي للترقيات بالأرقام الوظيفية</h3>
    <form id="prBatF" class="form">
      <div class="form-sec"><div class="form-sec-hd"><span>١. بيانات الأمر الإداري وتاريخ بدء الدرجة</span></div>
        <div class="grid3">
          <label class="f"><span>رقم الأمر الإداري</span><input class="input" name="decision_no" placeholder="مثال: 142/2026" value="${esc(last.decision_no || '')}"></label>
          <label class="f"><span>تاريخ الأمر الإداري</span><input class="input" type="date" name="decision_date" value="${esc(last.decision_date || '')}"></label>
          <label class="f"><span>تاريخ بدء الدرجة (اعتباراً من) *</span><input class="input" type="date" name="effective" required value="${esc(effDef)}"></label>
        </div>
        <label class="f" style="margin-top:6px"><span>الدرجة المعتمدة</span>
          <select class="input" name="to_grade">
            <option value="">✨ تلقائي — الدرجة التالية لكل عضو وفق جدول الترقيات</option>
            ${PROMO_ORD.map(g => `<option value="${esc(g)}">${esc(g)}</option>`).join('')}
          </select>
        </label>
        <small class="muted" style="display:block;margin-top:4px">يمكنك التمييز بين «تاريخ صدور الأمر الإداري» و«تاريخ بدء/سريان الدرجة (اعتباراً من)» بحيث يُسجَّل كل منهما بدقة في الكشف ومسيرة العضو.</small>
      </div>
      <div class="form-sec"><div class="form-sec-hd"><span>٢. الأرقام الوظيفية المراد اعتمادها</span><button type="button" class="btn sm sec" id="prBatPrevBtn">🔍 معاينة الأسماء</button></div>
        <label class="f"><textarea class="input" id="prBatJobs" name="jobs" rows="4" dir="ltr" required placeholder="أدخل الأرقام الوظيفية — كل رقم في سطر أو مفصولة بمسافة أو فاصلة&#10;مثال:&#10;111740&#10;115205&#10;115362"></textarea></label>
        <div id="prBatPrev"></div>
      </div>
      <div id="ferr"></div>
      <div class="acts"><button class="btn gold" type="submit">✅ اعتماد وتحديث الدرجات فوراً</button><button class="btn sec" type="button" data-close>إلغاء</button></div>
    </form>`, () => {
    $('#prBatPrevBtn').onclick = async () => {
      const jobs = promoParseJobs($('#prBatJobs').value);
      if (!jobs.length) return toast('أدخل رقماً وظيفياً واحداً على الأقل للمعاينة', true);
      const res = await busy($('#prBatPrevBtn'), () => call('PROMO_LOOKUP_JOBS', { job_ids: jobs }));
      if (!res.success) { $('#prBatPrev').innerHTML = `<div class="alert bad">${esc(res.message || 'تأكد من تطبيق الترحيل 100 في Supabase')}</div>`; return; }
      const found = res.found || [], nf = res.not_found || [];
      $('#prBatPrev').innerHTML = `
        <div class="alert ${nf.length ? 'warn' : 'ok'}" style="margin-top:8px">
          تم العثور على <b>${numAr(found.length)}</b> عضو${nf.length ? ` · لم يُعثر على <b>${numAr(nf.length)}</b> رقم: <span dir="ltr">${esc(nf.join(', '))}</span>` : ''}
        </div>
        ${found.length ? `<div style="max-height:190px;overflow:auto;margin-top:6px;border:1px solid var(--line);border-radius:8px">
          <table class="pr-tbl" style="font-size:12px"><thead><tr><th class="c">الوظيفي</th><th>الاسم</th><th>الحالية</th><th class="c">التالية</th><th class="c">الحالة</th></tr></thead>
          <tbody>${found.map(x => `<tr>
            <td class="c"><span class="m-job-pill">${esc(x.job)}</span></td>
            <td><b${gridPP({person_id:x.id,job_id:x.job})}>${esc(x.name)}</b></td>
            <td>${esc(x.grade || '—')}</td>
            <td class="c"><span class="pr-pill ${x.next ? 'ok' : ''}">${esc(x.next || 'غير محددة')}</span></td>
            <td class="c">${x.already ? '<span class="pill ok">معتمد سابقاً (سيُحدَّث)</span>' : esc(x.state || '—')}</td>
          </tr>`).join('')}</tbody></table></div>` : ''}`;
    };
    $('#prBatF').onsubmit = async e => {
      e.preventDefault();
      const fd = formData(e.target);
      const jobs = promoParseJobs(fd.jobs);
      if (!jobs.length) { $('#ferr').innerHTML = '<div class="alert bad">أدخل رقماً وظيفياً واحداً على الأقل.</div>'; return; }
      S.promoLastDec = { effective: fd.effective, decision_no: fd.decision_no, decision_date: fd.decision_date };
      const res = await busy(e.target.querySelector('[type=submit]'), () => call('PROMO_BATCH_APPROVE', {
        job_ids: jobs, to_grade: fd.to_grade || '', effective: fd.effective,
        decision_no: fd.decision_no || '', decision_date: fd.decision_date || ''
      }));
      if (!res.success) { $('#ferr').innerHTML = `<div class="alert bad">${esc(res.message || 'تأكد من تطبيق الترحيل 100 في Supabase')}</div>`; return; }
      const nf = res.not_found || [], sk = res.skipped || [];
      if (!nf.length && !sk.length) {
        closeModal();
        toast(`تم اعتماد ${numAr(res.approved || 0)} عضو وتحديث درجاتهم تلقائياً ✓`);
        if (onDone) await onDone(true);
      } else {
        $('#ferr').innerHTML = `<div class="alert ${res.approved ? 'warn' : 'bad'}">
          تم اعتماد <b>${numAr(res.approved || 0)}</b> عضو بنجاح.
          ${nf.length ? `<br>أرقام غير موجودة (${numAr(nf.length)}): <b dir="ltr">${esc(nf.join(', '))}</b>` : ''}
          ${sk.length ? `<br>تم تخطي (${numAr(sk.length)}): ${sk.map(s => `${esc(s.name)} (${esc(s.job)}): ${esc(s.reason)}`).join(' · ')}` : ''}
        </div>`;
        if (res.approved && onDone) await onDone(true);
      }
    };
  });
}
function promoAdminView() {
  const { A, r, F, ks, isApp, activeCutoff, decs, decF, by, rows, shortFilterLbl } = promoData();
  const pendCnt = (A.items || []).length, appCnt = (A.approved || []).length;
  const appIds = new Set((A.approved || []).map(x => x.id));
  const isCustomAsOf = !!(r && activeCutoff && activeCutoff !== r.cutoff);
  return `<div class="card pr-head"><form id="prF" class="form"><div class="pr-hrow">
      <label class="f"><span>اسم الحركة</span><input class="input" name="title" required value="${esc(r ? r.title : 'حركة ترقيات يناير 2027')}"></label>
      <label class="f"><span>تاريخ القطع المحفوظ للحركة</span><input class="input" name="cutoff" type="date" required value="${esc(r ? r.cutoff : '2027-01-01')}"></label>
      <button class="btn" style="align-self:end">${r ? 'حفظ' : 'إنشاء الحركة'}</button></div>
      ${r ? `<label class="md-chk"><input type="checkbox" name="show" ${r.show_due ? 'checked' : ''}> إظهار رسالة «في انتظار الدرجة» للأعضاء المستوفين</label>
      <div class="pr-hrow pr-cg"><label class="f"><span>🎉 تظهر بطاقة التهنئة من</span><input class="input" name="cg_from" type="date" value="${esc(r.congrats_from || '')}"></label>
        <label class="f"><span>⏳ وتختفي بعد</span><input class="input" name="cg_until" type="date" value="${esc(r.congrats_until || '')}"></label></div>
      <small class="muted">اتركهما فارغين لتظهر التهنئة فور الاعتماد ودون انتهاء. اضغط «حفظ» لتطبيق المؤقت.</small>` : ''}</form>
      ${r ? `<div class="row" style="margin-top:10px;padding-top:10px;border-top:1px dashed var(--line);gap:8px;align-items:flex-end;flex-wrap:wrap">
        <label class="f" style="min-width:210px;flex:0 1 240px;margin:0"><span>📅 حساب المستحقين حتى تاريخ محدد</span><input class="input" id="prAsOf" type="date" value="${esc(activeCutoff)}"></label>
        <button type="button" class="btn sm" id="prAsOfBtn">🔍 حساب المدد حتى هذا التاريخ</button>
        ${isCustomAsOf ? `<span class="pill warn">📌 معاينة حتى ${dt(activeCutoff)}</span><button type="button" class="btn sm sec" id="prAsOfReset">↩️ تاريخ الحركة (${dt(r.cutoff)})</button>` : `<span class="muted" style="font-size:12px">يحسب المدد البينية للمستحقين وفق التاريخ المختار دون تعديل تاريخ الحركة المحفوظ.</span>`}
      </div>` : ''}
      ${(A.unknown || []).length ? `<div class="alert warn">درجات خارج جدول الترقيات (مستبعدة من الحركة): ${A.unknown.map(esc).join('، ')}</div>` : ''}</div>
    ${r ? `<div class="card pr-expbar">
      <div class="stl-segs">
        <button type="button" class="${!isApp ? 'on' : ''}" data-prtab="pending">⏳ المستحقون للترقية (${numAr(pendCnt)})</button>
        <button type="button" class="${isApp ? 'on' : ''}" data-prtab="approved">✅ المرقيون الفعليون (${numAr(appCnt)})</button>
      </div>
      <div class="row" style="gap:6px;flex-wrap:wrap;align-items:center">
        <button type="button" class="btn sm gold" id="prBatchBtn">⚡ اعتماد جماعي بالأرقام الوظيفية</button>
        ${shortFilterLbl ? `<span class="pill ok">📌 ${esc(shortFilterLbl)} (${numAr(rows.length)})</span>` : `<span class="pill">الكل (${numAr(rows.length)})</span>`}
        <button type="button" class="btn sm" data-prexp="pdf">🖨️ طباعة ${isApp ? 'كشف المرقيين الفعليين' : 'كشف المستحقين'}</button>
        ${!isApp && appCnt ? `<button type="button" class="btn sm sec" data-prexp="pdf-app" title="طباعة كشف الأعضاء الذين صدرت قرارات ترقيتهم فعلياً">✅ طباعة المرقيين الفعليين (${numAr(appCnt)})</button>` : ''}
        <button type="button" class="btn sm" data-prexp="pub">📢 طباعة للنشر</button>
        <button type="button" class="btn sm sec" data-prexp="xlsx">📊 Excel (.xlsx)</button>
        <button type="button" class="btn sm sec" data-prexp="png">🖼️ صور (PNG)</button>
      </div>
    </div>
    <div class="pr-kpi"><button type="button" class="${!ks.length ? 'on' : ''}" data-prk=""><b>${numAr(Object.values(by).reduce((s, n) => s + n, 0))}</b><small>${isApp ? 'الكل (المرقيون)' : 'الكل (المستوفون)'}</small></button>
      ${Object.entries(by).map(([k, v]) => { const [a, b2] = k.split(' ← '); return `<button type="button" class="${ks.includes(k) ? 'on' : ''}" data-prk="${esc(k)}" title="اضغط للتحديد أو إلغاء التحديد (يمكن اختيار أكثر من فئة)"><b>${numAr(v)}</b><small>${esc(a)} <i>←</i> ${esc(b2)}</small></button>`; }).join('')}</div>
    <div class="card pr-list"><div class="pr-tools">
      <input class="input" id="prQ" type="search" placeholder="🔍 بحث بالاسم أو الرقم الوظيفي أو جهة العمل${isApp ? ' أو رقم الأمر الإداري' : ''}" value="${esc(F.q)}">
      ${isApp && decs.length ? `<select class="input" id="prDecF" style="max-width:220px"><option value="">كل الأوامر الإدارية (${numAr(decs.length)})</option>${decs.map(d => `<option value="${esc(d)}" ${d === decF ? 'selected' : ''}>أمر إداري رقم ${esc(d)}</option>`).join('')}</select>` : ''}
      <span class="muted">${numAr(rows.length)} عضو${ks.length ? ' · يمكنك اختيار أكثر من فئة أو «الكل»' : ''}</span></div>
      <div class="pr-tbl-wrap">
        <table class="pr-tbl">
          <thead><tr>
            <th class="c" style="width:4%">م</th>
            <th class="c" style="width:8%">الوظيفي</th>
            <th style="width:${isApp ? '22%' : '25%'}">الاسم الرباعي</th>
            <th style="width:${isApp ? '11.5%' : '13.5%'}">جهة العمل</th>
            <th style="width:${isApp ? '10.5%' : '11.5%'}">${isApp ? 'الدرجة السابقة' : 'الدرجة الحالية'}</th>
            ${isApp ? '' : '<th class="c" style="width:9.5%">تاريخ الدرجة</th>'}
            <th class="c" style="width:${isApp ? '10.5%' : '11%'}">${isApp ? 'المعتمدة' : 'المستحقة'}</th>
            <th class="c" style="width:9.5%">${isApp ? 'بدء الدرجة' : 'الاستيفاء'}</th>
            ${isApp ? '<th class="c" style="width:13%">الأمر الإداري</th>' : ''}
            <th class="c" style="width:${isApp ? '11%' : '8.5%'}">إجراء</th>
          </tr></thead>
          <tbody>
            ${rows.slice(0, 400).map((x, i) => { const isOk = appIds.has(x.id); return `<tr>
              <td class="c" data-l="م"><span class="ml-idx">${numAr(i + 1)}</span></td>
              <td class="c" data-l="الوظيفي">${x.job ? `<span class="m-job-pill">${esc(x.job)}</span>` : '<span class="muted">—</span>'}</td>
              <td class="pr-td-nm" data-l="الاسم"><a href="#/person/${esc(x.id)}" title="${esc(x.name)}"><b>${esc(x.name)}</b></a></td>
              <td class="pr-td-wp" data-l="جهة العمل" title="${esc(x.wp || '')}">${esc(x.wp || '—')}</td>
              <td class="pr-td-g" data-l="${isApp ? 'الدرجة السابقة' : 'الدرجة الحالية'}">${esc(x.grade)}</td>
              ${isApp ? '' : `<td class="c" data-l="تاريخ الدرجة">${x.since ? dt(x.since) : '<span class="muted">—</span>'}</td>`}
              <td class="c" data-l="${isApp ? 'المعتمدة' : 'المستحقة'}"><span class="pr-pill ${isOk || isApp ? 'ok' : ''}">${esc(x.target)}</span></td>
              <td class="c" data-l="${isApp ? 'بدء الدرجة' : 'الاستيفاء'}">${x.date ? dt(x.date) : '<span class="muted">—</span>'}</td>
              ${isApp ? `<td class="c" data-l="الأمر الإداري" style="font-size:12px">${esc(promoDecShort(x))}</td>` : ''}
              <td class="c pr-td-act" data-l="إجراء">${isOk || isApp
                ? `<button type="button" class="btn sm bad" data-prcancel="${esc(x.id)}" data-prnm="${esc(x.name)}" data-prto="${esc(x.target)}" title="إلغاء الاعتماد وإرجاع الدرجة السابقة">✕ إلغاء الاعتماد</button>`
                : `<button type="button" class="btn sm gold" data-prapp="${esc(x.id)}">✓ اعتماد</button>`}</td>
            </tr>`; }).join('') || `<tr><td colspan="9" class="c"><div class="empty">${isApp ? 'لم يُعتمد أعضاء بعد — يمكنك اعتماد المستحقين فردياً أو عبر «اعتماد جماعي بالأرقام الوظيفية».' : 'لا نتائج.'}</div></td></tr>`}
          </tbody>
        </table>
      </div></div>` : ''}`;
}
function bindPromoFilters() {
  const redraw = () => { const v = $('#prV'); if (!v) return; const ae = document.activeElement && document.activeElement.id; v.innerHTML = promoAdminView(); enhanceUI(v); bindPromoFilters();
    const pf = $('#prF'); if (pf && S.promoSubmit) pf.onsubmit = S.promoSubmit; if (ae === 'prQ') { const n = $('#prQ'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); } };
  const reloadAdm = async (asOfOverride, switchApproved) => {
    const curAsOf = asOfOverride !== undefined ? asOfOverride : (S.promoAdm && S.promoAdm.as_of) || '';
    const adm = await call('PROMO_ADMIN', curAsOf ? { as_of: curAsOf } : {});
    if (adm.success) S.promoAdm = adm;
    S.memAll = null; S.former = null; S.gaData = null; S.person = null;
    if (switchApproved) { S.promoF.tab = 'approved'; S.promoF.ks = []; }
    redraw();
  };
  document.querySelectorAll('[data-prtab]').forEach(b => b.onclick = () => { S.promoF.tab = b.dataset.prtab; S.promoF.ks = []; redraw(); });
  document.querySelectorAll('[data-prk]').forEach(b => b.onclick = () => {
    const k = b.dataset.prk;
    if (!k) S.promoF.ks = [];
    else {
      const ks = Array.isArray(S.promoF.ks) ? S.promoF.ks : [];
      S.promoF.ks = ks.includes(k) ? ks.filter(x => x !== k) : [...ks, k];
    }
    redraw();
  });
  document.querySelectorAll('[data-prexp]').forEach(b => b.onclick = () => {
    const t = b.dataset.prexp, m = S.promoF.tab || 'pending';
    if (t === 'pdf') printDoc(promoReportHTML(m), { landscape: false });
    else if (t === 'pdf-app') printDoc(promoReportHTML('approved'), { landscape: false });
    else if (t === 'pub') printDoc(promoReportHTML(m, { publish: true }), { landscape: false });
    else if (t === 'xlsx') exportPromoXLSX(m);
    else if (t === 'png') exportPromoPNG(m);
  });
  const asBtn = $('#prAsOfBtn');
  if (asBtn) asBtn.onclick = async () => {
    const val = ($('#prAsOf') && $('#prAsOf').value) || '';
    if (!val) return toast('اختر تاريخاً لحساب الاستحقاق', true);
    await busy(asBtn, () => reloadAdm(val, false));
    toast(`تم حساب المستحقين حتى ${fmtDate(val)} ✓`);
  };
  const asReset = $('#prAsOfReset');
  if (asReset) asReset.onclick = async () => {
    await busy(asReset, () => reloadAdm('', false));
  };
  const batchBtn = $('#prBatchBtn');
  if (batchBtn) batchBtn.onclick = () => openPromoBatchModal(sw => reloadAdm(undefined, sw));
  const decSel = $('#prDecF');
  if (decSel) decSel.onchange = () => { S.promoF.dec = decSel.value; S.promoF.ks = []; redraw(); };
  document.querySelectorAll('[data-prapp]').forEach(b => b.onclick = () => {
    const { rows } = promoData('pending');
    const item = rows.find(x => x.id === b.dataset.prapp);
    if (!item) return;
    openPromoSingleModal(item, () => reloadAdm(undefined, false));
  });
  document.querySelectorAll('[data-prcancel]').forEach(b => b.onclick = async () => {
    const ok = await uiConfirm({
      title: 'إلغاء اعتماد الترقية',
      msg: `هل تريد إلغاء اعتماد ترقية «${b.dataset.prnm}» إلى «${b.dataset.prto}» وإرجاع درجته السابقة في المسيرة وكشف الأعضاء؟`,
      tone: 'bad', okText: 'إلغاء الاعتماد'
    });
    if (!ok) return;
    const res = await busy(b, () => call('PROMO_APPROVE_TOGGLE', { person_id: b.dataset.prcancel, to_grade: b.dataset.prto, approve: false }));
    if (!res.success) return toast(res.message || 'تأكد من تطبيق الترحيل 100 في Supabase', true);
    await reloadAdm(undefined, false);
    toast('تم إلغاء الاعتماد وإرجاع الدرجة السابقة ✓');
  });
  const q = $('#prQ'); if (q) { let t; q.oninput = () => { clearTimeout(t); t = setTimeout(() => { S.promoF.q = q.value; redraw(); }, 250); }; }
}
function boardMemberReportHTML(rep) {
  if (!rep || !rep.person) return '';
  const p = rep.person, st = rep.stats || {}, seats = rep.seats || [], mts = rep.meetings || [], ben = rep.benefits || {};
  const today = todayEg();
  const curSeat = seats.find(s => !s.to_date) || seats[seats.length - 1] || {};
  const byKind = Object.entries(ben.byKind || {});
  const items = ben.items || [];
  const seatRows = seats.map((s, i) => `<tr>
    <td class="c">${numAr(i + 1)}</td>
    <td><b>${esc(s.role)}</b></td>
    <td>${esc(s.term_title || '—')}</td>
    <td class="c" style="white-space:nowrap">${dt(s.from_date)}</td>
    <td class="c" style="white-space:nowrap">${s.to_date ? dt(s.to_date) : 'حتى تاريخه'}</td>
    <td class="c">${esc(s.join_method || '—')}${s.end_reason ? ' / ' + esc(s.end_reason) : ''}</td>
  </tr>`).join('') || '<tr><td colspan="6" class="c">—</td></tr>';
  // سجل الحضور المضغوط: شبكة خلايا صغيرة (رقم الجلسة + الشهر + الحالة) بدل صف لكل جلسة، ثم الغيابات فقط بملاحظاتها
  const attCls = x => x === 'حاضر' ? 'in' : x === 'غائب' ? 'out' : /عذر|معتذر/.test(x) ? 'exc' : 'na';
  const attSym = { in: '✓', out: '✕', exc: '⏸', na: '–' };
  const mtGrid = mts.length ? `<div class="ed-att">${mts.map(m => `<span class="${attCls(m.status)}" title="${esc(m.title || '')} — ${esc(m.status)}"><b>${numAr(m.meeting_no)}</b><small>${esc(String(m.meeting_date || '').slice(2, 7).replace('-', '/'))}</small><i>${attSym[attCls(m.status)]}</i></span>`).join('')}</div>
      <div class="ed-att-leg"><span class="in">✓ حاضر ${numAr(st.present_count || 0)}</span><span class="out">✕ غائب ${numAr(st.absent_count || 0)}</span><span class="exc">⏸ بعذر ${numAr(st.excused_count || 0)}</span>${+st.pending_meetings ? `<span class="na">${numAr(st.pending_meetings)} اجتماعاً بانتظار تأكيد الانعقاد — غير محتسبة</span>` : ''}</div>` : '<div class="ed-box">لا توجد جلسات مؤكدة في فترة العضوية</div>';
  const absRows = mts.filter(m => m.status !== 'حاضر');
  const mtAbs = absRows.length ? `<table class="ed-tbl ed-fix"><thead><tr><th class="c" style="width:52px">الجلسة</th><th class="c" style="width:84px">التاريخ</th><th class="c" style="width:76px">الحالة</th><th>عنوان الاجتماع / الملاحظات</th></tr></thead>
      <tbody>${absRows.map(m => `<tr><td class="c"><b>#${numAr(m.meeting_no)}</b></td><td class="c" style="white-space:nowrap">${dt(m.meeting_date)}</td><td class="c"><span class="ed-type ${m.status === 'غائب' ? 'out' : ''}">${esc(m.status)}</span></td><td>${esc(m.title || 'اجتماع مجلس إدارة')}${m.notes ? ' — ' + esc(m.notes) : ''}</td></tr>`).join('')}</tbody></table>` : '';
  const benRows = items.map((x, i) => `<tr>
    <td class="c">${numAr(i + 1)}</td>
    <td class="c" style="white-space:nowrap">${dt(x.date)}</td>
    <td class="c">${esc(x.kind)}</td>
    <td><b>${esc(x.category)}</b></td>
    <td>${esc([x.basis, x.notes].filter(Boolean).join(' — ') || '—')}</td>
    <td class="n" style="white-space:nowrap"><b>${money(x.amount)}</b></td>
  </tr>`).join('') || '<tr><td colspan="6" class="c">لا توجد مبالغ أو مزايا مسجّلة</td></tr>';
  return erpDoc({
    kind: 'تقرير عضو مجلس إدارة شامل', code: 'BRD-MEM',
    refLbl: 'الرقم الوظيفي', refNo: p.job_id || '—', date: today,
    ctrl: [['الصفة', curSeat.role || 'عضو مجلس إدارة'], ['نسبة الحضور', `${st.attendance_pct || 0}%`]],
    title: `تقرير جلسات ومستحقات عضو مجلس الإدارة<span class="ed-t2">${esc(p.full_name)}</span>`,
    sub: `${esc(curSeat.role || 'عضو مجلس إدارة')} · ${esc(p.workplace || '—')}`,
    status: curSeat.to_date ? `انتهت العضوية (${curSeat.end_reason || ''})` : 'عضو مجلس حالي',
    statusCls: curSeat.to_date ? 'warn' : 'ok',
    body: `<div class="ed-kpi4">
        <div class="ed-kpi"><small>الجلسات المؤكدة بفترة العضوية</small><b>${numAr(st.total_meetings || 0)} جلسة</b></div>
        <div class="ed-kpi green"><small>جلسات الحضور (${st.attendance_pct || 0}%)</small><b>${numAr(st.present_count || 0)} جلسة</b></div>
        <div class="ed-kpi rose"><small>غياب (${numAr(st.absent_count || 0)}) · اعتذار (${numAr(st.excused_count || 0)})</small><b>${numAr((+st.absent_count || 0) + (+st.excused_count || 0))} جلسة</b></div>
        <div class="ed-kpi amber"><small>إجمالي المبالغ والمزايا</small><b>${money(ben.total || 0)}</b></div>
      </div>`
    + edGrid([
      [5, 'الاسم الرباعي', `<b${gridPP(p)}>${esc(p.full_name)}</b>`],
      [3, 'الرقم الوظيفي', `<span class="dt">${esc(p.job_id || '—')}</span>`],
      [4, 'جهة العمل', esc(p.workplace || '—')],
      [4, 'الصفة النقابية', esc(curSeat.role || '—')],
      [4, 'الحالة الوظيفية', esc(p.member_state || '—')],
      [4, 'التبعية النقابية', esc(p.union_org || '—')],
    ])
    + `<div class="ed-sec">أولاً: فترات العضوية والمقاعد بمجلس الإدارة</div>
      <table class="ed-tbl"><thead><tr><th class="c" style="width:28px">م</th><th>الصفة</th><th>الدورة</th><th class="c" style="width:84px">من تاريخ</th><th class="c" style="width:84px">إلى تاريخ</th><th class="c">الانضمام / الانتهاء</th></tr></thead>
      <tbody>${seatRows}</tbody></table>`
    + (byKind.length ? `<div class="ed-sec">ثانياً: ملخص المبالغ والمزايا حسب النوع</div>
      <table class="ed-tbl"><thead><tr><th>نوع البدل / الميزة</th><th class="n" style="width:140px">الإجمالي</th></tr></thead>
      <tbody>${byKind.map(([k, v]) => `<tr><td><b>${esc(k)}</b></td><td class="n"><b>${money(v)}</b></td></tr>`).join('')}</tbody>
      <tfoot><tr><th>الإجمالي العام لكافة المبالغ والمزايا</th><th class="n">${money(ben.total || 0)}</th></tr></tfoot></table>` : '')
    + `<div class="ed-sec">ثالثاً: سجل حضور اجتماعات مجلس الإدارة (${numAr(mts.length)} جلسة مؤكدة)</div>${mtGrid}${mtAbs}`
    + `<div class="ed-sec">رابعاً: كشف تفصيلي بكافة المبالغ والبدلات والمزايا المنصرفة (${numAr(items.length)} بند)</div>
      <table class="ed-tbl ed-fix"><thead><tr><th class="c" style="width:30px">م</th><th class="c" style="width:78px">التاريخ</th><th class="c" style="width:46px">النوع</th><th style="width:108px">البند</th><th>السند والبيان</th><th class="n" style="width:78px">المبلغ</th></tr></thead>
      <tbody>${benRows}</tbody>
      <tfoot><tr><th colspan="5">إجمالي المبالغ والمزايا المنصرفة للعضو</th><th class="n">${money(ben.total || 0)}</th></tr></tfoot></table>`
  });
}
function activationsView() {
  const data = S.actvs || { items: [], pendingCount: 0 }, items = data.items || [];
  return `<div class="card row" style="align-items:center">
      <div><h2 style="margin:0">🔑 طلبات تفعيل حسابات الأعضاء (تحديث الرقم القومي)</h2>
      </div>
      <span class="sp"></span><span class="pill ${data.pendingCount ? 'warn' : 'ok'}">${numAr(data.pendingCount || 0)} بانتظار المراجعة</span>
    </div>
    ${grid('actv', [
      { t: 'التاريخ', v: x => dt(x.created_at), raw: x => x.created_at },
      { t: 'الرقم الوظيفي', v: x => `<b>${esc(x.job_id)}</b>`, raw: x => x.job_id },
      { t: 'الاسم بالقاعدة', v: x => `<b${gridPP(x)}>${esc(x.full_name)}</b>`, raw: x => x.full_name },
      { t: 'الرقم القومي المقدّم', v: x => `<span class="dt">${esc(x.national_id)}</span>`, raw: x => x.national_id },
      { t: 'الموبايل', v: x => `<span class="dt">${esc(x.phone)}</span>`, raw: x => x.phone },
      { t: 'الحالة', v: x => `<span class="pill ${x.status === 'معتمد' ? 'ok' : x.status === 'مرفوض' ? 'bad' : 'warn'}">${esc(x.status)}</span>`, raw: x => x.status },
      { t: 'إجراء', v: x => x.status === 'معلّق' ? `<div class="row" style="gap:4px"><button class="btn sm ok" data-actvok="${x.id}">✓ اعتماد وتفعيل</button><button class="btn sm bad" data-actvno="${x.id}">✕ رفض</button></div>` : esc(x.notes || '—'), raw: () => '' },
    ], items, { title: '📋 سجل طلبات التفعيل', file: 'activation-requests', empty: 'لا توجد طلبات تفعيل معلّقة 👌' })}`;
}
// ───────── تسجيل الأعضاء الجدد برابط (migration 120) ─────────
function joinAdminView() {
  const J = S.joinAdm || { links: [], pending: [] };
  const wps = (S.lists && S.lists.workplace) || [];
  const act = J.links.filter(l => l.active), conf = J.confirmed || [], ed = conf.filter(p => (p.changes || []).length).length;
  const stat = (ic, n, t, c = '') => `<div class="ja-st ${c}"><i>${ic}</i><b>${numAr(n)}</b><small>${t}</small></div>`;
  return `<div class="ja-stats">${stat('🔗', act.length, 'رابط سارٍ')}${stat('🆕', J.pending.length, 'بانتظار المراجعة', J.pending.length ? 'warn' : '')}${stat('✅', conf.length, 'أكّدوا بياناتهم', 'ok')}${stat('✏️', ed, 'عدّلوا بيانات')}</div>
  ${jaCampaign(J)}
  <div class="ja-top">
  <details class="card ja-new" ${J.links.length ? '' : 'open'}><summary><span>➕ إنشاء رابط جديد</span><small>تسجيل أعضاء جدد أو تحديث بيانات</small></summary>
    <form id="jaF" class="ja-form">
      <div class="ja-kind"><label><input type="radio" name="kind" value="join" checked><span><b>🆕 تسجيل أعضاء جدد</b><small>للمعيّنين الجدد غير المسجّلين</small></span></label>
        <label><input type="radio" name="kind" value="update"><span><b>📝 تحديث البيانات</b><small>للمسجّلين، ويسمح بتسجيل الجديد</small></span></label></div>
      <label class="f ja-wide"><span>اسم الرابط</span><input class="input" name="label" required placeholder="مثال: دفعة تعيين ديسمبر 2026"></label>
      <label class="f ja-wide"><span>جهة العمل المقترحة <small class="muted">(اختياري)</small></span><select class="input" name="workplace">${jOpts(wps.map(x => x.value), '', 'بدون')}</select></label>
      <label class="f"><span>صالح لمدة (يوم)</span><input class="input" name="days" type="number" min="1" max="90" value="14" inputmode="numeric"></label>
      <label class="f"><span>أقصى عدد</span><input class="input" name="maxUses" type="number" min="1" max="1000" value="50" inputmode="numeric"></label>
      <button class="btn block ja-wide" type="submit">إنشاء الرابط</button></form></details>
  <div class="card ja-links"><h3>🔗 الروابط <span class="pill">${numAr(J.links.length)}</span></h3>${J.links.length ? J.links.map(l => { const pct = Math.min(100, Math.round(100 * (+l.uses || 0) / (+l.max_uses || 1)));
    return `<div class="ja-lk ${l.active ? '' : 'off'}"><div class="ja-lk-hd"><b>${esc(l.label)}</b><span class="pill">${l.kind === 'update' ? '📝 تحديث' : '🆕 تسجيل'}</span><span class="pill ${l.active ? 'ok' : 'bad'}">${l.active ? 'سارٍ' : 'منتهٍ'}</span></div>
      <div class="ja-lk-meta"><span>📅 ${l.active ? 'حتى' : 'انتهى'} ${dt(String(l.expires_at).slice(0, 10))}</span>${l.workplace ? `<span>🏢 ${esc(l.workplace)}</span>` : ''}<span>👥 ${l.kind === 'update' ? 'دخل' : 'سُجّل'} ${numAr(l.uses)} / ${numAr(l.max_uses)}</span>${l.kind === 'update' ? `<span>✅ أكّد ${numAr(l.confirmed || 0)}</span>` : ''}</div>
      <div class="ja-bar"><i style="width:${pct}%"></i></div>
      ${l.active ? `<div class="ja-lk-act"><button class="btn sm" data-act="jaCopy" data-t="${l.token}">📋 نسخ</button><button class="btn sm sec" data-act="jaWa" data-t="${l.token}" data-l="${esc(l.label)}" data-k="${l.kind || 'join'}">💬 واتساب</button><button class="btn sm bad" data-act="jaStop" data-t="${l.token}">⏹ إيقاف</button></div>` : ''}</div>`; }).join('') : '<div class="muted">لا توجد روابط بعد.</div>'}</div></div>
  <div class="card"><h3 style="margin-top:0">🆕 مسجّلون بالرابط — للمراجعة <span class="pill">${numAr(J.pending.length)}</span></h3>
    ${J.pending.length ? `<div class="ja-grid">${J.pending.map(p => jaPerson(p, true)).join('')}</div>` : '<div class="muted">لا يوجد مسجّلون بانتظار المراجعة.</div>'}</div>
  <div class="card"><h3 style="margin-top:0">✅ أكّدوا/حدّثوا بياناتهم <span class="pill">${numAr((J.confirmed || []).length)}</span></h3>
    ${(J.confirmed || []).length ? jaConfirmed(J.confirmed) : '<div class="muted">لم يؤكّد أحد بعد.</div>'}</div>`;
}
const jaWhen = v => { if (!v) return ''; const d = new Date(v); if (isNaN(d)) return esc(v);
  const o = { timeZone: 'Africa/Cairo' }, day = new Intl.DateTimeFormat('en-CA', o).format(d), t = d.toLocaleTimeString('ar-EG', { ...o, hour: 'numeric', minute: '2-digit' });
  const lbl = day === todayEg() ? 'اليوم' : day === new Intl.DateTimeFormat('en-CA', o).format(new Date(Date.now() - 864e5)) ? 'أمس' : d.toLocaleDateString('ar-EG', { ...o, day: 'numeric', month: 'short', year: 'numeric' });
  return `<span class="jc-when">${lbl} ${t}</span>`; };
const jaKey = c => c.field === 'family' ? 'f' + JSON.stringify(c.new) : c.field;
function jaCampaign(J) {
  const cv = J.coverage || []; if (!cv.length) return '';
  const T = cv.reduce((a, r) => ({ n: a.n + r.n, c: a.c + r.c, e: a.e + r.e }), { n: 0, c: 0, e: 0 });
  const pc = (a, b) => b ? Math.round(100 * a / b) : 0, P = pc(T.c, T.n);
  const days = []; for (let i = 13; i >= 0; i--) { const d = new Date(Date.now() - i * 864e5).toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' }); const r = (J.daily || []).find(x => x.d === d); days.push({ d, n: r ? +r.n : 0 }); }
  const mx = Math.max(1, ...days.map(x => x.n));
  const row = r => { const p = pc(r.c, r.n); return `<div class="cp-r"><span class="cp-w">${esc(r.w)}</span><span class="cp-b"><i class="c" style="width:${p}%"></i><i class="e" style="width:${pc(r.e, r.n)}%"></i></span><span class="cp-v"><b>${numAr(p)}٪</b> <small>${numAr(r.c)}/${numAr(r.n)}</small></span></div>`; };
  const srt = [...cv].sort((a, b) => b.n - a.n);
  return `<div class="card cp"><div class="cp-hd"><div class="cp-ring" style="--p:${P}"><b>${numAr(P)}٪</b><small>أكّدوا</small></div>
    <div class="cp-sum"><h3>📊 متابعة حملة التحديث</h3><div>✅ أكّد <b>${numAr(T.c)}</b> من <b>${numAr(T.n)}</b> عضو</div><div>✏️ منهم عدّل <b>${numAr(T.e)}</b> · ⏳ متبقٍ <b>${numAr(T.n - T.c)}</b></div></div>
    <div class="cp-spark" title="التأكيدات آخر ١٤ يوماً">${days.map(x => `<i style="height:${Math.max(4, 100 * x.n / mx)}%" title="${x.d}: ${x.n}"></i>`).join('')}<small>آخر ١٤ يوماً · اليوم ${numAr(days[13].n)}</small></div></div>
    <div class="cp-lg"><span><i class="c"></i> أكّد</span><span><i class="e"></i> عدّل</span></div>
    <div class="cp-list">${srt.slice(0, 8).map(row).join('')}</div>
    ${srt.length > 8 ? `<details class="cp-more"><summary>عرض كل الجهات (${numAr(srt.length)})</summary><div class="cp-list">${srt.slice(8).map(row).join('')}</div></details>` : ''}</div>`;
}
function jaConfirmed(list) {
  const nCh = p => new Set((p.changes || []).map(jaKey)).size, nFam = p => new Set((p.changes || []).filter(c => c.field === 'family').map(jaKey)).size;
  const edited = list.filter(p => nCh(p)).length;
  return `<div class="jc-bar"><input class="input" type="search" id="jcQ" placeholder="🔎 بحث بالاسم أو الرقم الوظيفي">
    <div class="jc-seg" id="jcF"><button class="on" data-f="all">الكل <b>${numAr(list.length)}</b></button><button data-f="ed">عدّلوا <b>${numAr(edited)}</b></button><button data-f="ok">أكّدوا فقط <b>${numAr(list.length - edited)}</b></button></div>
    <button class="btn sm sec" data-act="jcAll">⇕ فتح/طي الكل</button></div>
  <div class="jc-list">${list.map(p => { const n = nameParts(p.full_name), c = nCh(p), f = nFam(p);
    return `<details class="jc" data-k="${c ? 'ed' : 'ok'}" data-s="${esc((p.full_name || '') + ' ' + (p.job_id || ''))}"><summary>
      <span class="ja-av">${esc((n.first || '؟').charAt(0))}</span>
      <span class="jc-nm"><b class="jc-full"${gridPP({person_id:p.id})}>${esc(p.full_name || '—')}</b><span class="jc-row"><small class="jc-sub">🪪 <span dir="ltr">${esc(p.job_id || '—')}</span> · 🕒 ${jaWhen(p.at)}</small>
      <span class="jc-tags">${c ? `${c - f ? `<span class="jc-t ed">✏️ ${numAr(c - f)} بند</span>` : ''}${f ? `<span class="jc-t fam">👪 ${numAr(f)} أسرة</span>` : ''}` : '<span class="jc-t ok">✔️ بلا تعديل</span>'}</span></span></span>
      <span class="jc-go">${c ? 'التفاصيل' : ''}</span></summary>
      <div class="jc-body">${c ? updChangesList(p.changes) : '<div class="muted">أكّد صحة بياناته دون أي تعديل.</div>'}
        <div class="jc-ft"><small class="muted">${p.link ? `🔗 ${esc(p.link)}` : ''}</small><a class="btn sm sec" href="#/person/${p.id}">فتح الملف ←</a></div></div></details>`; }).join('')}</div>
  <div class="muted jc-none" hidden>لا نتائج مطابقة.</div><button class="btn sec jc-more" data-act="jcMore" hidden>عرض المزيد</button>`;
}
function jaPerson(p, pending) {
  const n = nameParts(p.full_name), ago = String(pending ? p.self_reg_at : p.at).slice(0, 10);
  return `<div class="ja-p ${pending ? 'new' : 'ok'}">
    <div class="ja-p-hd"><span class="ja-av">${esc((n.first || '؟').charAt(0))}</span>
      <div style="min-width:0"><a href="#/person/${p.id}" class="ja-nm" title="${esc(p.full_name)}">${esc(n.first)}${n.rest ? ` <small>${esc(n.rest)}</small>` : ''}</a>
        <span class="ja-id">رقم وظيفي <b dir="ltr">${esc(p.job_id || '—')}</b></span></div></div>
    ${pending ? `<div class="ja-p-meta">${p.job_title ? `<span>💼 ${esc(p.job_title)}</span>` : ''}${p.grade ? `<span>🎖️ ${esc(p.grade)}</span>` : ''}
      ${p.workplace ? `<span>🏢 ${esc(p.workplace)}</span>` : ''}${p.hire_date ? `<span>📅 تعيين ${dt(p.hire_date)}</span>` : ''}</div>` : ''}
    ${!pending ? ((p.changes || []).length ? `<details class="ja-ch" open><summary>✏️ عدّل ${numAr(new Set(p.changes.map(c => c.field === 'family' ? 'f' + JSON.stringify(c.new) : c.field)).size)} بند</summary>${updChangesList(p.changes)}</details>` : '<div class="muted" style="font-size:12px">✔️ أكّد دون تعديل</div>') : ''}
    <div class="ja-p-ft"><small class="muted">${pending ? 'سُجّل' : 'أكّد'} ${dt(ago)}${p.link ? ` · 🔗 ${esc(p.link)}` : ''}</small>
      <span class="ja-p-act"><a class="btn sm sec" href="#/person/${p.id}">فتح الملف</a>${pending ? `<button class="btn sm" data-act="jaOk" data-id="${p.id}">✓ تمت المراجعة</button>` : ''}</span></div></div>`;
}
// ───────── الإدارة ─────────
const memF = () => (S.memF = S.memF || { seg: 'all', wp: '' });
// غير العاملين (مطابق للإعداد INACTIVE_MEMBER_STATES على الخادم): لا يظهرون في الكشوف، ولهم «سجل غير العاملين»
const MEM_EXCL = new Set(['معاش', 'وفاة', 'استقالة', 'انتهاء', 'نقل']);
const memVisible = x => !MEM_EXCL.has(x.member_state);
const FORMER_TABS = [['all', 'الكل'], ['معاش', 'معاش'], ['استقالة', 'استقالة'], ['نقل', 'نقل'], ['انتهاء', 'انتهاء'], ['وفاة', 'وفاة'], ['dues', '🔴 متعلقات مالية'], ['board', '🏛️ مجلس سابق']];
function formerView() {
  const all = S.former || [], t = S.formerTab || 'all';
  const fit = x => t === 'all' ? true : t === 'dues' ? !!x.has_dues : t === 'board' ? !!x.was_board : x.member_state === t;
  const cnt = k => all.filter(x => k === 'all' ? true : k === 'dues' ? !!x.has_dues : k === 'board' ? !!x.was_board : x.member_state === k).length;
  return `<a href="#/admin" class="btn sm sec" style="display:inline-block;margin-bottom:10px;text-decoration:none">→ الأعضاء</a>
    <div class="card mem-head"><h2 style="margin:0">🗂️ سجل غير العاملين</h2>
      <div class="muted" style="margin-top:4px">أصحاب المعاش والمستقيلون والمنقولون ومنتهية خدمتهم والمتوفون — لا يظهرون في كشوف الأعضاء والجمعية العمومية والترقيات، ويبقون في الماليات والتاريخ. يدخلون التطبيق للاطلاع فقط (عدا الوفاة).</div>
      <div class="mem-segs" style="margin-top:10px">${FORMER_TABS.map(([k, l]) => `<button class="${t === k ? 'on' : ''}" data-ftab="${k}"><b>${numAr(cnt(k))}</b><span>${l}</span></button>`).join('')}</div></div>
    ${grid('former', [
      { t: 'الرقم الوظيفي', v: x => x.job_id ? `<span class="m-job-pill">${esc(x.job_id)}</span>` : '<span class="muted">—</span>', raw: x => jobSortNum(x.job_id), num: true },
      { t: 'الاسم', v: x => `<div class="m-nm">${esc(x.full_name)}</div>`, raw: x => x.full_name },
      { t: 'الحالة', v: x => `<span class="pill warn">${esc(x.member_state || '—')}</span>`, raw: x => x.member_state || '' },
      { t: 'منذ', v: x => x.state_since ? dt(x.state_since) : '<span class="muted">—</span>', raw: x => x.state_since || '' },
      { t: 'جهة العمل', v: x => esc(x.workplace || '—'), raw: x => x.workplace || '' },
      { t: 'تنبيهات', v: x => [x.has_dues ? '<span class="pill bad">متعلقات مالية</span>' : '', x.was_board ? '<span class="pill">مجلس سابق</span>' : ''].join(' ') || '<span class="muted">—</span>', raw: x => (x.has_dues ? 2 : 0) + (x.was_board ? 1 : 0) },
    ], sortMembers(all.filter(fit)), { title: 'غير العاملين', file: 'former-members', ph: '🔎 بحث ذكي بالاسم أو الرقم الوظيفي…', attr: x => `data-person="${x.id}"`, empty: 'لا يوجد' })}`;
}
const retireDateFromNid = nid => { const r = law148Retire(birthFromNid(nid)); return r ? r.date : ''; };
const legalRetireDate = x => { const r = legalRetireInfo(x); return r ? r.date : ''; };
const isDueLegalRetire = x => {
  if (!x || !['نشط', 'موقوف', 'إجازة بدون أجر'].includes(x.member_state)) return false;
  const rd = legalRetireDate(x);
  return !!(rd && rd <= todayEg());
};
function newPersonForm() {
  const today = todayEg();
  const wps = listOpts('workplace'), jts = listOpts('job_title'), grds = [...new Set([...PROMO_ORD, ...listOpts('grade')])];
  return `<h3>➕ إضافة عضو جديد</h3><form id="npf">
    <div class="form-sec"><div class="form-sec-hd"><span>🏢 ١. البيانات الأساسية والوظيفية</span></div>
      <div class="grid2">
        <label class="f"><span>الاسم الرباعي *</span><input class="input" name="full_name" required placeholder="الاسم الرباعي كاملاً"></label>
        <label class="f"><span>الرقم الوظيفي</span><input class="input" name="job_id" dir="ltr" inputmode="numeric" placeholder="مثال: 115400"></label>
      </div>
      <div class="grid2">
        <label class="f"><span>الرقم القومي (١٤ رقم)</span><input class="input" name="national_id" id="npNid" dir="ltr" maxlength="14" inputmode="numeric" placeholder="يحسب تاريخ المعاش تلقائياً"></label>
        <label class="f"><span>الرقم التأميني</span><input class="input" name="insurance_no" dir="ltr" inputmode="numeric"></label>
      </div>
      <div class="grid2">
        <label class="f"><span>المسمى الوظيفي</span><input class="input" name="job_title" list="npJobT" placeholder="مثال: فني أول / مهندس ثالث"><datalist id="npJobT">${jts.map(x => `<option value="${esc(x)}">`).join('')}</datalist></label>
        <label class="f"><span>جهة العمل</span><select class="input" name="workplace">${options(wps, '')}</select></label>
      </div>
      <div class="grid3">
        <label class="f"><span>الدرجة الوظيفية</span><select class="input" name="grade">${options(grds, '')}</select></label>
        <label class="f"><span>التنظيم النقابي</span><select class="input" name="union_org">${options(ORGS, 'النقابة العامة', false)}</select></label>
        <label class="f"><span>الحالة</span><select class="input" name="member_state">${options(STATES, 'نشط', false)}</select></label>
      </div>
      <div class="grid2">
        <label class="f"><span>تاريخ التعيين</span><input class="input" type="date" name="hire_date"></label>
        <label class="f"><span>تاريخ المعاش القانوني</span><input class="input" type="date" name="retirement_date" id="npRet"></label>
      </div>
    </div>
    <div class="form-sec"><div class="form-sec-hd"><span>📇 ٢. بيانات التواصل (اختياري)</span></div>
      <div class="grid3">
        <label class="f"><span>الموبايل</span><input class="input" name="phone" dir="ltr" inputmode="tel" placeholder="01xxxxxxxxx"></label>
        <label class="f"><span>البريد الإلكتروني</span><input class="input" name="email" dir="ltr" type="email"></label>
        <label class="f"><span>المؤهل</span><select class="input" name="qualification">${options(listOpts('qualification'), '')}</select></label>
      </div>
      <label class="f"><span>العنوان</span><input class="input" name="address"></label>
    </div>
    <div id="ferr"></div>
    <div class="acts"><button class="btn gold" type="submit">💾 إضافة العضو</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`;
}
const MEM_SEGS = [['all', 'الكل', () => true], ['active', 'نشط', x => x.member_state === 'نشط'], ['general', 'النقابة العامة', x => x.member_state === 'نشط' && x.union_org === 'النقابة العامة'],
  ['indep', 'نقابة مستقلة', x => x.member_state === 'نشط' && x.union_org === 'نقابة مستقلة'], ['other', 'حالات أخرى', x => x.member_state !== 'نشط']];
function adminView() {
  const f = memF(), searching = !!(S.q && S.results);
  const all = searching ? (S.results || []) : (S.memAll || []);
  if (!searching && !S.memAll) return '<div class="spin"></div>';
  const visAll = searching ? all : all.filter(memVisible);
  const seg = MEM_SEGS.find(x => x[0] === f.seg) || MEM_SEGS[0];
  const wps = [...new Set(visAll.map(x => x.workplace).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ar'));
  const rows = searching ? all : visAll.filter(x => seg[2](x) && (!f.wp || x.workplace === f.wp));
  const stPill = x => `<span class="pill ${x.member_state === 'نشط' ? 'ok' : x.member_state === 'معاش' ? '' : 'warn'}">${esc(x.member_state || '—')}</span>${MEM_EXCL.has(x.member_state) && x.has_dues ? ' <span class="pill warn">متعلقات مالية</span>' : ''}`;
  const retDue = (S.retDue || []).filter(x => x.due && !x.hold_until).length;
  return `${retDue && !searching ? `<div class="alert warn" style="margin-bottom:10px">👴 <b>${numAr(retDue)}</b> عضو بلغ سن المعاش ولم تُسجَّل إحالته — <a href="#/profadmin/retire">مراجعة المعاش ←</a></div>` : ''}<div class="card mem-head">
      <div class="row" style="align-items:center;gap:8px;flex-wrap:wrap">
        <h2 style="margin:0;flex:1;min-width:200px">👥 سجل الأعضاء</h2>
        ${can('profile.edit') ? '<button class="btn sm gold" type="button" data-act="personNew">+ إضافة عضو جديد</button>' : ''}
        ${can('profile.movement') ? (() => { const dueN = (S.memAll || []).filter(isDueLegalRetire).length; return `<button class="btn sm ${dueN ? 'bad' : 'sec'}" type="button" data-act="syncRetire" title="تحويل الأعضاء الذين بلغوا سن المعاش القانوني إلى حالة معاش تلقائياً">🔄 تحديث المعاش القانوني${dueN ? ` (${numAr(dueN)})` : ''}</button>`; })() : ''}
        ${can('profile.edit') ? '<a class="btn sm" href="#/memberlists" style="text-decoration:none">📋 الكشوف</a>' : ''}
        <a class="btn sm sec" href="#/garoster" style="text-decoration:none">🏛️ الجمعية العمومية</a>
        ${can('profile.view') ? '<a class="btn sm sec" href="#/former" style="text-decoration:none">🗂️ غير العاملين</a>' : ''}
        ${((S.me || {}).roles || []).some(r => r === 'SYS_ADMIN' || r === 'TREASURER') ? `<a class="btn sm sec" href="${esc(C.BOOKS_URL)}" target="_blank" rel="noopener" data-books-sso style="text-decoration:none">📚 إدارة الكتب</a>` : ''}
      </div>
      ${!searching && S.memAll ? gaStatsHTML((S.memAll || []).filter(x => x.union_org === 'النقابة العامة' && x.member_state === 'نشط' && !(x.retirement_date && x.retirement_date <= gaToday()))) : ''}
      ${searching ? `<div class="alert" style="margin:10px 0 0">نتائج البحث عن «<b>${esc(S.q)}</b>»: ${numAr(all.length)} نتيجة <button class="btn sm sec" data-act="memClear" style="margin-inline-start:8px">✕ عرض كل الأعضاء</button></div>`
      : `<div class="mem-segs">${MEM_SEGS.map(([k, t, fn]) => `<button class="${f.seg === k ? 'on' : ''}" data-memseg="${k}"><b>${numAr(visAll.filter(fn).length)}</b><span>${t}</span></button>`).join('')}</div>
      <div class="row" style="margin-top:8px;gap:8px"><select class="input" id="memWp" style="max-width:260px"><option value="">كل جهات العمل</option>${wps.map(w => `<option ${w === f.wp ? 'selected' : ''}>${esc(w)}</option>`).join('')}</select>
        <span class="muted" style="font-size:12.5px">للبحث بالرقم القومي أو الموبايل استخدم مربع البحث أعلى الصفحة.</span></div>`}
    </div>
    ${grid('mem', [
      { t: 'م', v: (x, i) => `<span class="ml-idx">${numAr((i || 0) + 1)}</span>`, raw: () => 0 },
      { t: 'الرقم الوظيفي', v: x => x.job_id ? `<span class="m-job-pill">${esc(x.job_id)}</span>` : '<span class="muted">—</span>', raw: x => jobSortNum(x.job_id), num: true },
      { t: 'الاسم الرباعي', v: x => `<div class="m-nm">${esc(x.full_name)}</div>`, raw: x => x.full_name },
      { t: 'جهة العمل', v: x => esc(x.workplace || '—'), raw: x => x.workplace || '' },
      { t: 'الدرجة', v: x => esc(x.grade || '—'), raw: x => x.grade || '' },
      { t: 'المعاش القانوني', v: x => { const r = legalRetireInfo(x); return r ? `<span title="${r.age ? 'سن ' + r.age + ' — قانون ١٤٨ لسنة ٢٠١٩' : ''}">${dt(r.date)}</span>` : '<span class="muted">—</span>'; }, raw: x => legalRetireDate(x) },
      { t: 'الموبايل', v: x => x.phone ? `<span class="dt">${esc(x.phone)}</span>` : '<span class="muted">—</span>', raw: x => x.phone || '' },
      { t: 'التنظيم', v: x => `<span class="pill ${x.union_org === 'النقابة العامة' ? 'ok' : 'warn'}">${esc(x.union_org || '؟')}</span>`, raw: x => x.union_org || '' },
      { t: 'الحالة', v: x => stPill(x), raw: x => x.member_state || '' },
    ], sortMembers(rows), { title: `${esc(searching ? 'نتائج البحث' : seg[1])}${f.wp && !searching ? ' · ' + esc(f.wp) : ''}`, file: 'members', ph: '🔎 بحث ذكي بالاسم أو الرقم الوظيفي أو الجهة…', attr: x => `data-person="${x.id}"`, empty: 'لا يوجد أعضاء مطابقون', searchRows: searching ? null : sortMembers(S.memAll || []) })}`;
}
const UPD_LBL = { phone: 'الموبايل', phone2: 'موبايل آخر', whatsapp: 'واتساب', email: 'البريد', gov: 'المحافظة', district: 'المركز / المدينة',
  address: 'العنوان', qualification: 'المؤهل', specialization: 'التخصص', university: 'الجامعة', faculty: 'الكلية', school_type: 'نوع المدرسة',
  grad_year: 'سنة التخرج', marital_status: 'الحالة الاجتماعية', blood_type: 'فصيلة الدم', special_needs: 'ذوو الهمم', chronic: 'الأمراض المزمنة',
  emergency: 'جهة الطوارئ', languages: 'اللغات', courses: 'الدورات', family: 'الأسرة' };
const updVal = v => { if (v == null || v === '') return '<span class="muted">فارغ</span>';
  if (Array.isArray(v)) return v.length ? esc(v.map(x => typeof x === 'object' ? (x.lang || x.name || '') + (x.level ? ' (' + x.level + ')' : '') : x).join('، ')) : '<span class="muted">فارغ</span>';
  if (typeof v === 'object') return v.name ? esc([v.name, v.relation, v.phone].filter(Boolean).join(' · ')) : '<span class="muted">فارغ</span>';
  return esc(v); };
function updChangeRow(c) {
  if (c.field === 'family') { const n = c.new || {}, op = { add: ['➕', 'أُضيف'], edit: ['✏️', 'عُدّل'], remove: ['➖', 'حُذف'] }[n.op] || ['✏️', 'عُدّل'];
    return `<li class="upc-${n.op || 'edit'}"><b>${op[0]} الأسرة</b> ${op[1]}: ${esc(n.name || '')}${n.relation ? ` <small class="muted">(${esc(n.relation)})</small>` : ''}</li>`; }
  return `<li><b>${esc(UPD_LBL[c.field] || c.field)}</b> <span class="upc-old">${updVal(c.old)}</span> ← <span class="upc-new">${updVal(c.new)}</span></li>`;
}
function updChangesList(list) {
  const L = list || [], seen = new Set(), last = [];
  L.forEach(c => { const k = c.field === 'family' ? 'f' + JSON.stringify(c.new) : c.field; if (!seen.has(k)) { seen.add(k); last.push(c); } });   // الأحدث لكل حقل
  return `<ul class="upc">${last.map(updChangeRow).join('')}</ul>`;
}
function personView() {
  const pr = S.person; if (!pr) return '<div class="empty">...</div>';
  const p = pr.person, c = pr.completeness, b = S.personBen, fam = pr.family || [], board = (pr.board || []).find(x => !x.to_date);
  const tab = S.ptab || 'data';
  const tabs = [['data', '🏢 البيانات'], ['family', `👨‍👩‍👧 الأسرة (${fam.length})`], ['ben', '🏅 المزايا', !!b], ['career', '🕓 المسيرة'], ['board', '🏛️ المجلس', (pr.board || []).length > 0], ['card', '💳 البطاقة'], ['docs', '📎 المستندات']].filter(t => t[2] !== false);
  const kpi = (i, v, l, t) => `<a class="kpi" ${t ? `data-ptab="${t}"` : ''}><i>${i}</i><div><b>${v}</b><small>${l}</small></div></a>`;
  const body = tab === 'docs' ? docsBox('person', p.id, '📎 مستندات العضو (بطاقة، مؤهل، قرارات…)') : tab === 'card' ? cardView(pr, true) : tab === 'family' ? familyView(pr, true) : tab === 'ben' ? benefitsBody(b, '🏅 ما استفاد به من النقابة', can('benefits.manage')) : tab === 'career' ? profileBody(pr, true, 'career')
    : tab === 'board' ? profileBody(pr, true, 'board') : (() => { const ed = can('profile.edit'), bd = p.birth_date || birthFromNid(p.national_id), U = pr.sec_upd || {};
      return `<div class="mp mp-adm"><div class="mp-grid">
        ${mpCard('personal', p, [['الاسم', p.full_name], ['الرقم القومي', p.national_id, 0, 1], ['تاريخ الميلاد', bd ? dt(bd) : '', 1], ['السن', exactAgeAr(bd), 0], ['النوع', p.gender], ['محافظة الميلاد', p.birth_gov], ['الحالة الاجتماعية', p.marital_status]], ed, U.personal)}
        ${mpCard('contact', p, null, ed, U.contact)}
        ${profileBody(pr, true, 'job')}
        ${mpCard('edu', p, null, ed, U.edu)}
        ${hqCard(p, ed, U.hq)}
        ${mpCard('health', p, null, ed, U.health)}
      </div>${profileBody(pr, true, 'personal')}</div>`; })();
  return `<a href="#/admin" class="btn sm sec" style="display:inline-block;margin-bottom:10px;text-decoration:none">→ الأعضاء</a>
    <div class="mp mp-adm"><div class="mp-hero mp2">
      <div class="mp2-top">
        <span class="mp-av">${mpAvatar(p)}</span>
        <div class="mp-who">${(() => { const n = nameParts(p.full_name); return `<h1 title="${esc(p.full_name)}"><span>${esc(n.first)}</span>${n.rest ? `<small>${esc(n.rest)}</small>` : ''}</h1>`; })()}
          <div class="mp-tags"><span class="mp-id">رقم ${esc(p.job_id || '—')}</span>${p.member_state ? `<span class="pill ${p.member_state === 'نشط' ? 'ok' : 'warn'}">${esc(p.member_state)}</span>` : ''}${p.union_org ? `<span class="pill">${esc(p.union_org)}</span>` : ''}
            <span class="pill ${pr.eligibleToday ? 'ok' : 'warn'}">${pr.eligibleToday ? 'مستحق الدعم' : 'غير مستحق الدعم'}</span>${board ? `<span class="pill ok">🏛️ ${esc(board.role)}</span>` : ''}</div></div>
      </div>
      <div class="mm-meta">${memberMeta(p)}</div>
      ${pr.pcomp ? `<div class="mp2-prog" title="اكتمال الملف"><div><span>اكتمال الملف</span><b>${numAr(pr.pcomp.pct || 0)}٪</b></div><i><s style="width:${Math.max(0, Math.min(100, pr.pcomp.pct || 0))}%"></s></i></div>` : ''}
      <div class="pacts mp-adm-acts">
        ${b && +b.total > 0 ? '<button class="btn sm gold" data-act="prtPersonBen">🖨️ تقرير المزايا</button>' : ''}
        ${(pr.board || []).length ? `<button class="btn sm gold" data-bmrep="${p.id}">🏛️ تقرير عضو المجلس</button>` : ''}</div>
    </div></div>
    <div class="kpis p-kpis">${b ? kpi('🏅', money(b.total), 'إجمالي ما استفاد به', 'ben') : ''}${kpi('👨‍👩‍👧', numAr(fam.length), 'أفراد الأسرة', 'family')}
      ${pr.pcomp ? '' : kpi('📋', c.percent + '%', 'اكتمال الملف' + (c.missing.length ? ' — ناقص ' + c.missing.length : ''), 'data')}${kpi('🕓', numAr((pr.movements || []).length), 'حركة مسجّلة', 'career')}</div>
    ${c.missing.length ? `<div class="alert warn">بيانات ناقصة: ${c.missing.map(esc).join('، ')}</div>` : ''}
    <div class="subtabs">${tabs.map(([k, t]) => `<button data-ptab="${k}" class="${tab === k ? 'on' : ''}">${t}</button>`).join('')}</div>
    ${body}`;
}
// نوع الحركة ⇒ البُعد والقيمة (مطابق لـ core.movement_target على الخادم) + أسباب خاصة بكل نوع
const MV_MAP = {
  'نقل جهة عمل': ['workplace', null, ['بناءً على طلبه', 'لصالح العمل', 'إعادة توزيع/هيكلة', 'ظروف صحية', 'لمّ شمل أسرة']],
  'نقل خارج الدقهلية': ['workplace', 'خارج الدقهلية', ['بناءً على طلبه', 'لصالح العمل', 'إعادة توزيع/هيكلة', 'ظروف صحية', 'لمّ شمل أسرة']],
  'انتداب/إعارة': ['workplace', null, ['انتداب داخلي', 'إعارة لجهة أخرى', 'ندب مؤقت لسد عجز']],
  'ترقية': ['grade', null, ['بالأقدمية', 'بالاختيار', 'حصول على مؤهل أعلى', 'تسوية حالة']],
  'تغيير وظيفة/مسمى': ['job_title', null, ['إعادة تسكين', 'تغيير مسار وظيفي', 'تسوية مؤهل', 'قرار إداري']],
  'إحالة للمعاش': ['member_state', 'معاش', ['بلوغ السن القانونية', 'معاش مبكر بناءً على طلبه', 'عجز/أسباب صحية', 'خروج على المعاش المبكر (برنامج الشركة)']],
  'استقالة': ['member_state', 'استقالة', ['ظروف شخصية/أسرية', 'الالتحاق بعمل آخر', 'السفر/الهجرة', 'أسباب صحية']],
  'إنهاء خدمة': ['member_state', 'استقالة', ['انتهاء العقد', 'فصل تأديبي', 'انقطاع عن العمل', 'حكم قضائي']],
  'وفاة': ['member_state', 'وفاة', ['وفاة طبيعية', 'حادث', 'إصابة عمل']],
  'إيقاف': ['member_state', 'موقوف', ['إيقاف احتياطي لتحقيق', 'جزاء تأديبي', 'حبس احتياطي']],
  'عودة من إيقاف': ['member_state', 'نشط', ['انتهاء مدة الإيقاف', 'حفظ التحقيق', 'براءة']],
  'إجازة بدون أجر': ['member_state', 'إجازة بدون أجر', ['رعاية طفل', 'مرافقة زوج/زوجة', 'عمل بالخارج', 'ظروف خاصة']],
  'عودة من إجازة': ['member_state', 'نشط', ['انتهاء الإجازة', 'قطع الإجازة بطلبه']],
  'انتقال إلى النقابة العامة': ['union_org', 'النقابة العامة', ['بناءً على طلبه']],
  'انضمام للنقابة العامة (أول مرة)': ['union_org', 'النقابة العامة', ['عضوية جديدة']],
  'انتقال إلى نقابة مستقلة': ['union_org', 'نقابة مستقلة', ['بناءً على طلبه']],
  'انسحاب من التنظيم': ['union_org', 'غير منضم', ['بناءً على طلبه', 'إلغاء الاستقطاع']],
};
function movementForm(pr, preset) {
  const p = pr.person;
  return `<h3>تسجيل حركة — ${esc(p.full_name)}</h3><form id="mf">
    <label class="f"><span>نوع الحركة</span><select class="input" name="kind" id="mfKind" required>${options(listOpts('movement_kind'), preset)}</select></label>
    <div id="mfDim"></div>
    <div class="grid2">
      <label class="f"><span>السبب / التفاصيل</span><select class="input" id="mfReason"></select></label>
      <label class="f" id="mfReasonOtherW" style="display:none"><span>سبب آخر</span><input class="input" id="mfReasonOther"></label></div>
    <div class="grid2">
      <label class="f"><span>تاريخ السريان</span><input class="input" type="date" name="effectiveDate" required value="${todayEg()}"></label>
      <label class="f" id="mfRetW"><span>تاريخ العودة المتوقع</span><input class="input" type="date" name="expectedReturn"></label></div>
    <div class="grid2">
      <label class="f"><span>رقم القرار</span><input class="input" name="decisionRef"></label>
      <label class="f"><span>تاريخ القرار</span><input class="input" type="date" name="decisionDate"></label></div>
    <label class="f"><span>ملاحظات</span><input class="input" name="notes"></label>
    <div id="ferr"></div>
    <div class="acts"><button class="btn" type="submit">تسجيل</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`;
}
function bindMovementForm(pr, pid) {
  const p = pr.person;
  $('#modal [data-close]').onclick = closeModal;
  const sync = () => {
    const k = $('#mfKind').value, m = MV_MAP[k];
    if (m && m[1]) $('#mfDim').innerHTML = `<div class="alert" style="margin:4px 0">تغيير <b>${FIELD_LBL[m[0]]}</b>: ${esc(p[m[0]] || '—')} ← <b>${esc(m[1])}</b>${k === 'نقل خارج الدقهلية' ? `<br>و<b>الحالة</b>: ${esc(p.member_state || '—')} ← <b>موقوف</b> تلقائياً` : ''}</div><input type="hidden" name="field" value="${m[0]}"><input type="hidden" name="toValue" value="${esc(m[1])}">`;
    else if (m) $('#mfDim').innerHTML = `<input type="hidden" name="field" value="${m[0]}"><label class="f"><span>${FIELD_LBL[m[0]]} الجديدة (حالياً: ${esc(p[m[0]] || '—')})</span>${toValueInput(m[0])}</label>`;
    else { $('#mfDim').innerHTML = `<label class="f"><span>البُعد اللي بيتغير</span><select class="input" name="field" id="mfField" required>
      ${['workplace', 'job_title', 'grade', 'union_org', 'member_state'].map(f => `<option value="${f}">${FIELD_LBL[f]} (حالياً: ${esc(p[f] || '—')})</option>`).join('')}</select></label><label class="f"><span>القيمة الجديدة</span><span id="mfTo"></span></label>`;
      const s2 = () => ($('#mfTo').innerHTML = toValueInput($('#mfField').value)); s2(); $('#mfField').onchange = s2; }
    const rs = (m ? m[2] : []).concat(['أخرى']);
    $('#mfReason').innerHTML = rs.map(x => `<option>${esc(x)}</option>`).join('');
    $('#mfReasonOtherW').style.display = rs.length === 1 ? '' : 'none';
    $('#mfRetW').style.display = /إيقاف|إجازة|انتداب/.test(k) && !/عودة/.test(k) ? '' : 'none';
  };
  $('#mfKind').onchange = sync; sync();
  $('#mfReason').onchange = () => { $('#mfReasonOtherW').style.display = $('#mfReason').value === 'أخرى' ? '' : 'none'; };
  $('#mf').onsubmit = async e => { e.preventDefault();
    const d = formData(e.target), why = $('#mfReason').value === 'أخرى' ? $('#mfReasonOther').value.trim() : $('#mfReason').value;
    d.notes = [why && 'السبب: ' + why, d.notes].filter(Boolean).join(' — ');
    const r = await busy(e.target.querySelector('[type=submit]'), () => call('ADD_MOVEMENT', { personId: pid, ...d }));
    if (!r.success) { $('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
    closeModal(); toast('اتسجلت الحركة ✓'); S.person = r.profile; S.memAll = null; S.former = null; S.gaData = null; S.retDue = null; S.paCore = null; render(); };
}
function stateForm(pr) {
  const p = pr.person, opts = Object.entries(MV_MAP).filter(([, m]) => m[0] === 'member_state' && m[1] !== p.member_state);
  return `<h3>تغيير حالة العضو — ${esc(p.full_name)}</h3><div class="muted" style="margin-bottom:8px">الحالة الحالية: <b>${esc(p.member_state || '—')}</b>. يُسجَّل التغيير كحركة بتاريخ سريان لتبقى المسيرة محفوظة.</div>
    <div class="grid2">${opts.map(([k, m]) => `<button class="btn sec" type="button" data-stk="${esc(k)}">${esc(k)} ← ${esc(m[1])}</button>`).join('')}</div>
    <div class="acts"><button class="btn sec" type="button" data-close>إلغاء</button></div>`;
}
function toValueInput(field) {
  const src = { union_org: ORGS, member_state: STATES, grade: listOpts('grade'), workplace: listOpts('workplace'), job_title: listOpts('job_title') }[field] || [];
  return src.length ? `<select class="input" name="toValue" required>${options(src)}</select>`
                    : `<input class="input" name="toValue" required>`;
}
function adminFieldsForm(p) {
  const today = todayEg();
  const wps = [...new Set([...listOpts('workplace'), ...(p.workplace ? [p.workplace] : [])])];
  const jts = listOpts('job_title');
  const grds = [...new Set([...PROMO_ORD, ...listOpts('grade'), ...(p.grade ? [p.grade] : [])])];
  return `<h3>✏️ تعديل شامل لبيانات العضو (الإدارة)</h3><form id="af">
    <div class="form-sec"><div class="form-sec-hd"><span>🏢 ١. البيانات الوظيفية والنقابية</span></div>
      <div class="grid2">
        <label class="f"><span>الاسم الرباعي</span><input class="input" name="full_name" value="${esc(p.full_name)}" required></label>
        <label class="f"><span>الرقم الوظيفي</span><input class="input" name="job_id" dir="ltr" value="${esc(p.job_id)}"></label>
      </div>
      <div class="grid2">
        <label class="f"><span>المسمى الوظيفي (الوظيفة)</span><input class="input" name="job_title" list="dlJobT" value="${esc(p.job_title || '')}" placeholder="مثال: مدير منشأة / فني أول"><datalist id="dlJobT">${jts.map(x => `<option value="${esc(x)}">`).join('')}</datalist></label>
        <label class="f"><span>مكان / جهة العمل</span><select class="input" name="workplace">${options(wps, p.workplace)}</select></label>
      </div>
      <div class="grid3">
        <label class="f"><span>الدرجة الوظيفية</span><select class="input" name="grade">${options(grds, p.grade)}</select></label>
        <label class="f"><span>التنظيم النقابي</span><select class="input" name="union_org">${options(ORGS, p.union_org, false)}</select></label>
        <label class="f"><span>الحالة</span><select class="input" name="member_state">${options(STATES, p.member_state, false)}</select></label>
      </div>
      <div class="grid2">
        <label class="f"><span>تاريخ سريان التعديلات الوظيفية</span><input class="input" type="date" name="mv_date" value="${today}"></label>
        <label class="f"><span>سبب التعديل (اختياري)</span><input class="input" name="reason" placeholder="مثال: تحديث إداري / قرار نقل…"></label>
      </div>
    </div>
    <div class="form-sec"><div class="form-sec-hd"><span>🪪 ٢. البيانات الرسمية والتعيين</span></div>
      <div class="grid3">
        <label class="f"><span>الرقم القومي</span><input class="input" name="national_id" dir="ltr" maxlength="14" value="${esc(p.national_id)}"></label>
        <label class="f"><span>الرقم التأميني</span><input class="input" name="insurance_no" dir="ltr" value="${esc(p.insurance_no)}"></label>
        <label class="f"><span>الاستقطاع الشهري</span><input class="input" name="monthly_dues" dir="ltr" inputmode="decimal" value="${esc(p.monthly_dues)}"></label>
      </div>
      <div class="grid2">
        <label class="f"><span>تاريخ التعيين</span><input class="input" type="date" name="hire_date" value="${esc(p.hire_date)}"></label>
        <label class="f"><span>تاريخ المعاش</span><input class="input" type="date" name="retirement_date" value="${esc(p.retirement_date)}"></label>
      </div>
    </div>
    <div class="form-sec"><div class="form-sec-hd"><span>📇 ٣. البيانات الشخصية والتواصل</span></div>
      <div class="grid3">
        <label class="f"><span>الموبايل</span><input class="input" name="phone" dir="ltr" inputmode="tel" value="${esc(p.phone)}"></label>
        <label class="f"><span>موبايل 2</span><input class="input" name="phone2" dir="ltr" inputmode="tel" value="${esc(p.phone2)}"></label>
        <label class="f"><span>البريد الإلكتروني</span><input class="input" name="email" dir="ltr" type="email" value="${esc(p.email)}"></label>
      </div>
      <div class="grid2">
        <label class="f"><span>العنوان</span><input class="input" name="address" value="${esc(p.address)}"></label>
        <label class="f"><span>المؤهل</span><select class="input" name="qualification">${options(listOpts('qualification'), p.qualification)}</select></label>
      </div>
      <div class="grid3">
        <label class="f"><span>التخصص</span><input class="input" name="specialization" value="${esc(p.specialization)}"></label>
        <label class="f"><span>الحالة الاجتماعية</span><select class="input" name="marital_status">${options(MARITAL, p.marital_status)}</select></label>
        <label class="f"><span>فصيلة الدم</span><select class="input" name="blood_type">${options(['A+','A-','B+','B-','AB+','AB-','O+','O-'], p.blood_type)}</select></label>
      </div>
    </div>
    <div id="ferr"></div>
    <div class="acts"><button class="btn gold" type="submit">💾 حفظ جميع التعديلات</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`;
}
function requestsView() {
  const items = S.requests || [], ph = S.photoReqs || [];
  return `${ph.length ? `<div class="card"><h2>📸 صور شخصية بانتظار الاعتماد <small class="muted">(${numAr(ph.length)})</small></h2>
    <div class="muted" style="margin-bottom:8px">اعتمد الصورة لو كانت واضحة للوجه، حديثة، بخلفية مناسبة. الصورة المعتمدة تظهر في ملف العضو وعلى بطاقة العضوية.</div>
    <div class="ph-grid">${ph.map(x => `<div class="ph-it"><img src="${x.url}" alt=""><b>${x.family_id ? esc(x.family_name || '') + ` <small class="muted">(${esc(x.relation || '')})</small>` : esc(x.full_name)}</b><small class="muted">${x.family_id ? 'أسرة ' + esc(x.full_name) + ' · ' : ''}${esc(x.job_id || '')}${x.has_old ? ' · تغيير صورة' : ' · أول صورة'}</small>
      <div class="row"><button class="btn sm" data-act="phOk" data-id="${x.id}">اعتماد</button><button class="btn sm bad" data-act="phNo" data-id="${x.id}">رفض</button></div></div>`).join('')}</div></div>` : ''}
  <div class="card"><h2>📝 طلبات تعديل البيانات</h2>
    <div class="subtabs">${['معلّق', 'معتمد', 'مرفوض'].map(t => `<button data-crst="${t}" class="${(S.crSt || 'معلّق') === t ? 'on' : ''}">${t}</button>`).join('')}</div>
    ${items.length ? items.map(r => `<div class="card" style="box-shadow:none;border:1px solid var(--line)">
      <b${gridPP(r)}>${esc(r.full_name)}</b> <span class="muted">(${esc(r.job_id || '')})</span>
      <div>${esc(FIELD_LBL[r.field] || r.field)}: <span class="muted">${esc(r.old_value || '—')}</span> ← <b>${esc(r.new_value)}</b></div>
      ${r.reason ? `<div class="muted">السبب: ${esc(r.reason)}</div>` : ''}
      ${r.status !== 'معلّق' ? `<div class="muted" style="font-size:12.5px">${esc(r.status)} · ${dt(String(r.decided_at || '').slice(0, 10))}${r.decision_note ? ' · ' + esc(r.decision_note) : ''}</div>` : ''}
      <div class="row" style="margin-top:8px">${r.status === 'معلّق' ? `<button class="btn sm" data-act="approve" data-id="${r.id}">اعتماد</button>
        <button class="btn sm bad" data-act="reject" data-id="${r.id}">رفض</button>` : ''}<button class="btn sm sec" data-crprint="${r.id}">🖨️ طباعة</button></div></div>`).join('')
      : `<div class="empty">مفيش طلبات ${esc(S.crSt || 'معلّق')}ة 👌</div>`}</div>`;
}

// ───────── جودة ملفات الأعضاء (المرحلة 5) ─────────
function profAdminView() {
  const t = S.paTab || 'comp';
  const tabs = `<div class="subtabs"><button data-patab="comp" class="${t === 'comp' ? 'on' : ''}">📈 اكتمال الملفات</button>${can('profile.edit') ? `<button data-patab="core" class="${t === 'core' ? 'on' : ''}">🧾 بيانات أساسية ناقصة${S.paCore ? ` (${numAr(S.paCore.length)})` : ''}</button>` : ''}<button data-patab="nid" class="${t === 'nid' ? 'on' : ''}">🪪 فروق الرقم القومي${S.paNid ? ` (${numAr(S.paNid.length)})` : ''}</button>${can('profile.movement') ? `<button data-patab="retire" class="${t === 'retire' ? 'on' : ''}">👴 مراجعة المعاش${S.paRet ? ` (${numAr(S.paRet.length)})` : ''}</button>` : ''}</div>`;
  if (t === 'retire') {
    const it = S.paRet || [];
    return `<div class="card"><h2>👴 مراجعة الإحالة للمعاش</h2>${tabs}
      <div class="muted" style="margin:8px 0">أعضاء حالتهم نشط/موقوف/إجازة وبلغوا سن المعاش القانوني أو يبلغونه خلال ٩٠ يوماً. «إحالة» تسجّل حركة «إحالة للمعاش» بتاريخ المعاش القانوني، و«تأجيل» لمد الخدمة بقرار (بسبب وتاريخ، مسجّل في التدقيق).</div>
      ${it.length ? `<div class="tbl-wrap"><table class="bt"><thead><tr><th>الرقم الوظيفي</th><th>الاسم</th><th>جهة العمل</th><th>الحالة</th><th>تاريخ المعاش</th><th></th></tr></thead><tbody>
      ${it.map(x => `<tr><td><a href="#/person/${x.id}">${esc(x.job_id || '—')}</a></td><td data-pp="${esc(x.id)}">${esc(x.full_name)}</td><td>${esc(x.workplace || '—')}</td><td>${esc(x.state)}</td>
        <td><b class="${x.due ? 'bad-t' : ''}">${esc(x.ret_date)}</b>${x.due ? ' <small class="pill bad">مستحق</small>' : ' <small class="pill warn">قريباً</small>'}${x.hold_until ? `<div class="muted" style="font-size:12px">مؤجَّل حتى ${esc(x.hold_until)} · ${esc(x.hold_reason)}</div>` : ''}</td>
        <td class="row" style="gap:4px">${x.due ? `<button class="btn sm" data-act="retOne" data-id="${x.id}" data-nm="${esc(x.full_name)}">إحالة</button>` : ''}
          ${x.hold_until ? `<button class="btn sm sec" data-act="retUnhold" data-id="${x.id}">إلغاء التأجيل</button>` : `<button class="btn sm sec" data-act="retHold" data-id="${x.id}" data-nm="${esc(x.full_name)}">تأجيل</button>`}</td></tr>`).join('')}</tbody></table></div>`
      : '<div class="empty">لا أحد بلغ أو يقترب من سن المعاش 👌</div>'}</div>`;
  }
  if (t === 'core') {
    const it = S.paCore || [], miss = x => [x.no_nid && 'الرقم القومي', x.no_phone && 'الموبايل', x.no_wp && 'جهة العمل'].filter(Boolean);
    return `<div class="card"><h2>🧾 أعضاء نشطون بيانات أساسية ناقصة</h2>${tabs}
      <div class="muted" style="margin:8px 0">بدون الرقم القومي لا يستطيع العضو الدخول ولا استخدام رابط التحديث؛ أكمله هنا. «إكمال» يحفظ ما تُدخله فقط.</div>
      ${it.length ? `<div class="tbl-wrap"><table class="bt"><thead><tr><th>الرقم الوظيفي</th><th>الاسم</th><th>جهة العمل</th><th>الناقص</th><th></th></tr></thead><tbody>
      ${it.map(x => `<tr><td><a href="#/person/${x.id}">${esc(x.job_id || '—')}</a></td><td data-pp="${esc(x.id)}">${esc(x.full_name)}</td><td>${esc(x.workplace || '—')}</td>
        <td>${miss(x).map(m => `<span class="pill bad">${m}</span>`).join(' ')}</td><td><button class="btn sm" data-act="coreFix" data-id="${x.id}">إكمال</button></td></tr>`).join('')}</tbody></table></div>`
      : '<div class="empty">كل الأعضاء النشطين بياناتهم الأساسية مكتملة 👌</div>'}</div>`;
  }
  if (t === 'nid') {
    const it = S.paNid || [];
    return `<div class="card"><h2>🪪 فروق الرقم القومي</h2>${tabs}
      <div class="muted" style="margin:8px 0">سجلات تاريخ ميلادها أو نوعها لا يطابق المستنتج من الرقم القومي، أو رقمها القومي غير صالح. «تطبيق» يعدّل الميلاد والنوع حسب الرقم (لو الخطأ في الرقم نفسه صحّحه من ملف العضو).</div>
      ${it.length ? `<div class="tbl-wrap"><table class="bt"><thead><tr><th>الرقم الوظيفي</th><th>الاسم</th><th>الرقم القومي</th><th>المسجّل</th><th>حسب الرقم</th><th></th></tr></thead><tbody>
      ${it.map(x => `<tr><td><a href="#/person/${x.person_id}">${esc(x.job_id || '—')}</a></td><td data-pp="${esc(x.person_id)}">${esc(x.full_name)}${x.kind === 'family' ? ' <small class="pill">أسرة</small>' : ''}</td><td dir="ltr">${esc(x.national_id)}</td>
        <td>${esc(x.birth_date || '—')} · ${esc(x.gender || '—')}</td>
        <td>${x.valid ? `<b>${esc(x.nid_birth)} · ${esc(x.nid_gender)}</b>` : `<span class="bad-t">${esc(x.error)}</span>`}</td>
        <td>${x.valid && can('profile.edit') ? `<button class="btn sm" data-act="nidFix" data-kind="${x.kind}" data-id="${x.id}">تطبيق</button>` : ''}</td></tr>`).join('')}</tbody></table></div>`
      : '<div class="empty">لا توجد فروق 👌</div>'}</div>`;
  }
  const d = S.paData; if (!d) return '<div class="spin"></div>';
  const b = d.bands || {}, wps = (S.lists.workplace || []).map(x => x.value);
  const bar = (l, v, mx) => `<div class="bar"><span>${esc(l)}</span><div><i style="width:${Math.max(2, 100 * v / (mx || 1))}%"></i></div><b>${numAr(v)}</b></div>`;
  return `<div class="card"><h2>📈 اكتمال ملفات الأعضاء</h2>${tabs}
    <select class="input" id="paw" style="margin:8px 0">${options(wps, S.paWp || '', false).replace('<option', '<option value="">كل جهات العمل</option><option')}</select>
    <div class="kpis">${[['👥', numAr(d.total), 'عضو'], ['📊', numAr(d.avg || 0) + '%', 'متوسط الاكتمال'], ['✅', numAr(b.full || 0), 'مكتمل 100%'], ['🟢', numAr(b.high || 0), '75–99%'], ['🟡', numAr(b.mid || 0), '50–74%'], ['🔴', numAr(b.low || 0), 'أقل من 50%']]
      .map(([i, v, l]) => `<div class="kpi"><i>${i}</i><div><b>${v}</b><small>${l}</small></div></div>`).join('')}</div></div>
  <div class="mp-grid"><div class="card"><h2>🧩 البيانات الناقصة</h2>${(d.fields || []).map(f => bar(f.label, f.missing, d.total)).join('') || '<div class="empty">لا نقص</div>'}</div>
    <div class="card"><h2>🏢 حسب جهة العمل <small class="muted">(متوسط %)</small></h2>${(d.workplaces || []).map(w => bar(w.workplace + ' (' + numAr(w.count) + ')', w.avg, 100)).join('')}</div></div>
  <div class="card"><h2>📋 الأقل اكتمالاً <small class="muted">(أول ${numAr((d.lowest || []).length)})</small></h2>
    <div class="tbl-wrap"><table class="bt"><thead><tr><th>الرقم الوظيفي</th><th>الاسم</th><th>جهة العمل</th><th>%</th><th>الناقص</th></tr></thead><tbody>
    ${(d.lowest || []).map(x => `<tr><td><a href="#/person/${x.id}">${esc(x.job_id)}</a></td><td data-pp="${esc(x.id)}">${esc(x.full_name)}</td><td>${esc(x.workplace || '—')}</td><td><b>${numAr(x.pct)}%</b></td><td class="muted" style="font-size:12px">${esc(x.missing || '')}</td></tr>`).join('')}</tbody></table></div></div>`;
}
const LIST_PARENT = { district: 'governorate', edu_grade: 'edu_stage' };
function listsView() {
  const keys = { workplace: 'جهات العمل', job_title: 'الوظائف', grade: 'الدرجات', qualification: 'المؤهلات', movement_kind: 'أنواع الحركات',
    marital_status: 'الحالة الاجتماعية', blood_type: 'فصائل الدم', chronic: 'الأمراض المزمنة', special_need: 'الاحتياجات الخاصة',
    language: 'اللغات', language_level: 'مستويات اللغة', governorate: 'المحافظات', district: 'المراكز (حسب المحافظة)',
    relation: 'صلة القرابة', emergency_relation: 'صلة جهة الطوارئ', edu_stage: 'المراحل الدراسية', edu_grade: 'الصفوف (حسب المرحلة)',
    edu_track: 'الشعب', school_type: 'أنواع المدارس' };
  const k = S.listKey || 'workplace', par = LIST_PARENT[k], pv = S.listPar || (par && (S.lists[par] || [])[0] || {}).value || '';
  return `<div class="card"><h2>🗂️ القوائم</h2>
    <select class="input" id="lk">${Object.entries(keys).map(([a, b]) => `<option value="${a}" ${a === k ? 'selected' : ''}>${b}</option>`).join('')}</select>
    ${par ? `<select class="input" id="lpar" style="margin-top:8px">${options((S.lists[par] || []).map(x => x.value), pv, false)}</select>` : ''}
    <form id="la" class="row" style="margin-top:10px"><input class="input" style="flex:1" name="value" placeholder="قيمة جديدة" required><button class="btn">إضافة</button></form>
    <div class="list" style="margin-top:10px">${(S.lists[k] || []).filter(x => !par || x.parent === pv).map(x => `<div class="li"><div class="nm">${esc(x.value)}</div>
      <button class="btn sm bad" data-act="hideItem" data-v="${esc(x.value)}">إخفاء</button></div>`).join('') || '<div class="empty">القائمة فاضية</div>'}</div></div>`;
}

// ───────── المجلس (الحوكمة) ─────────
const ROLES = ['رئيس المجلس', 'نائب الرئيس', 'الأمين العام', 'أمين الصندوق', 'عضو مجلس إدارة'];
const DEC_CATS = ['صرف', 'دعم نشاط', 'منحة', 'إعفاء', 'تكليف', 'موازنة', 'لائحة', 'إداري', 'أخرى'];
const govTabs = act => `<div class="subtabs mod-nav-dup">${[['#/boarddash', '📊 لوحة المجلس'], ['#/board', '🏛️ تشكيل المجلس والمقاعد'], ['#/meetings', '🗓️ الجلسات والمحاضر'], ['#/decisions', '⚖️ سجل ومتابعة القرارات'], ['#/elections', '🗳️ الانتخابات والدورات']]
  .map(([h, t]) => `<button data-go="${h}" class="${act === h ? 'on' : ''}">${t}</button>`).join('')}</div>`;
// ───────── 240: لوحة المجلس للإدارة (GOV_BOARD_DASH) ─────────
const dmy = v => v ? String(v).slice(0, 10).split('-').reverse().join('/') : '';
const hhmm = v => v == null ? '' : String(v).replace(/^(\d{1,2}:\d{2}):\d{2}$/, '$1');
const BD_CELL = { 'حاضر': ['✓', 'ok'], 'غائب': ['✗', 'bad'], 'غائب بعذر': ['ع', 'warn'], '—': ['—', 'na'], '?': ['؟', 'na'] };
const bdYr = y => (+y).toLocaleString('ar-EG', { useGrouping: false });
const bdPct = v => v == null ? '—' : numAr(v) + '٪';
function boardDashView() {
  const d = S.bdash || {}, t = d.term || {}, se = d.seats || {}, dec = d.decisions || {}, ex = dec.byExec || {}, mx = d.matrix || {};
  const kpi = (i, v, l, cls = '') => `<div class="kpi ${cls}"><i>${i}</i><div><b>${v}</b><small>${l}</small></div></div>`;
  const vac = Math.max(0, (+se.target || 0) - (+se.current || 0));
  const cur = (d.members || []).filter(m => !m.to_date), old = (d.members || []).filter(m => m.to_date);
  const pctCls = p => p == null ? '' : p >= 90 ? 'ok' : p >= 75 ? 'warn' : 'bad';
  const mem = m => `<tr><td><b${gridPP(m)}>${esc(m.full_name)}</b><small class="muted bd-role">${esc(m.role)}${m.to_date ? ' · حتى ' + dt(m.to_date) : ''}</small></td>
      <td class="n">${numAr(m.present)}/${numAr(m.due)}</td><td class="bd-pc"><div class="bd-bar ${pctCls(m.pct)}"><i style="width:${m.pct || 0}%"></i></div><b>${bdPct(m.pct)}</b></td>
      <td class="n">${numAr(m.excused)}</td><td class="n">${numAr(m.absent)}${m.unrecorded ? ` <small class="pill warn" title="جلسات بلا تسجيل حضور">+${numAr(m.unrecorded)}؟</small>` : ''}</td>
      <td class="n">${m.last_present ? dt(m.last_present) : '—'}</td></tr>`;
  const nx = d.next, late = d.late || [];
  const meet = nx ? `<a class="bd-meet" href="#/meeting/${nx.id}"><b>📅 ${dt(nx.meeting_date)}${nx.meeting_time ? ' · ' + esc(String(nx.meeting_time).slice(0, 5)) : ''}</b>
      <span>${esc(nx.title || 'اجتماع رقم ' + numAr(nx.meeting_no))}${nx.venue ? ' — ' + esc(nx.venue) : ''}</span>${nx.agenda ? `<small class="muted">${esc(String(nx.agenda).slice(0, 220))}</small>` : ''}</a>`
    : `<div class="empty">لا يوجد اجتماع مجدول قادم${d.lastHeld ? ` — آخر اجتماع منعقد ${dt(d.lastHeld.meeting_date)}` : ''}</div>`;
  const lateBox = late.length ? `<div class="alert bad">⚠️ ${late.map(m => `<a href="#/meeting/${m.id}">اجتماع ${numAr(m.meeting_no)} (${dt(m.meeting_date)})</a>`).join('، ')} ما زال «مجدول» وقد فات موعده — سجّل انعقاده وحضوره أو عدّل موعده.</div>` : '';
  const votes = (d.votes || []).map(v => `<a class="bd-vote" href="#/boardvote/${v.meeting_id}"><span>${esc(v.text)}</span><small>${numAr(v.ballots)}/${numAr(v.seats || se.current || 0)} صوّتوا${v.closes_at ? ' · يُغلق ' + dt(String(v.closes_at).slice(0, 10)) : ''}</small></a>`).join('');
  const pend = (d.pending || []).map(x => `<tr class="${x.ov ? 'bd-over' : ''}"><td class="n">${esc(x.decision_no || '—')}</td><td>${esc(x.text)}${x.assignee_name ? `<small class="muted bd-role">👤 ${esc(x.assignee_name)}</small>` : ''}</td>
      <td>${execPill(x.exec_status)}</td><td class="n">${x.due_date ? `<span class="${x.ov ? 'bad-t' : ''}">${dt(x.due_date)}</span>` : '—'}</td></tr>`).join('');
  const yrs = (d.years || []).slice().sort((a, b) => b - a);
  const mm = mx.meetings || [], rows = mx.rows || [];
  const matrix = mm.length ? `<div class="tbl-wrap"><table class="bd-t bd-mx no-mcards"><thead><tr><th>العضو</th>${mm.map(m => `<th class="c" title="${esc(m.date)}">${numAr(m.no)}<small>${esc(String(m.date).slice(5).split('-').reverse().join('/'))}</small></th>`).join('')}<th class="n">حضر</th><th class="n">البدل</th></tr></thead>
      <tbody>${rows.map(r => `<tr><td><b${gridPP(r)}>${esc(r.full_name)}</b><small class="muted bd-role">${esc(r.role)}</small></td>${(r.cells || []).map(c => { const z = BD_CELL[c] || [esc(c), '']; return `<td class="c"><span class="bd-c ${z[1]}" title="${esc(c)}">${z[0]}</span></td>`; }).join('')}
        <td class="n"><b>${numAr(r.present)}</b></td><td class="n">${money(r.allowance)}${+r.allowance > +r.allowancePaid ? `<small class="bd-due" title="لم يُصرف بعد">معلّق ${money(r.allowance - r.allowancePaid)}</small>` : ''}</td></tr>`).join('')}</tbody></table></div>
      <div class="muted bd-leg">✓ حاضر · ع غائب بعذر · ✗ غائب · — ليس عضواً يومها · ؟ لم يُسجَّل · البدل = الحضور × سعر البدل يوم الجلسة (المبلغ المعلّق لم يُصرف بعد)</div>`
    : '<div class="empty">لا توجد اجتماعات منعقدة في هذه السنة</div>';
  return govTabs('#/boarddash') + `<div class="kpis">
      ${kpi('🪑', `${numAr(se.current || 0)}/${numAr(se.target || 0)}`, vac ? `مقاعد مشغولة — <b class="bad-t">${numAr(vac)} شاغر</b>${se.vacantSince ? ' منذ ' + dt(se.vacantSince) : ''}` : 'مقاعد مشغولة — لا شواغر', vac ? 'bad' : 'ok')}
      ${kpi('🗓️', numAr(d.heldCount || 0), 'اجتماعاً منعقداً في الدورة')}
      ${kpi('⏳', numAr(d.pendingCount || 0), `قرار لم يُنفّذ${dec.overdue ? ` — <b class="bad-t">${numAr(dec.overdue)} متأخر</b>` : ''}`, dec.overdue ? 'bad' : d.pendingCount ? 'warn' : 'ok')}
      ${kpi('🗳️', numAr((d.votes || []).length), 'تصويت مفتوح الآن')}</div>
    ${lateBox}
    <div class="bd-grid">
      <div class="card"><h2>📅 الاجتماع القادم<span class="sp"></span><a class="btn sm sec" href="#/meetings">كل الاجتماعات</a></h2>${meet}
        ${votes ? `<h3 class="bd-h3">🗳️ تصويت مفتوح</h3>${votes}` : ''}</div>
      <div class="card"><h2>⚖️ تنفيذ القرارات<span class="sp"></span><a class="btn sm sec" href="#/decisions">المتابعة</a></h2>
        <div class="bd-ex">${EXEC_STATES.map(k => `<a href="#/decisions" data-bdex="${esc(k)}">${execPill(k)}<b>${numAr(ex[k] || 0)}</b></a>`).join('')}</div>
        ${pend ? `<div class="tbl-wrap"><table class="bt"><thead><tr><th class="n">رقم</th><th>القرار</th><th>التنفيذ</th><th class="n">الموعد</th></tr></thead><tbody>${pend}</tbody></table></div>
          ${(d.pendingCount || 0) > (d.pending || []).length ? `<div class="muted bd-leg">و${numAr(d.pendingCount - d.pending.length)} قراراً آخر — افتح المتابعة</div>` : ''}` : '<div class="empty">كل القرارات منفّذة أو لا تتطلب تنفيذاً 👌</div>'}</div></div>
    <div class="card"><h2>👥 حضور الأعضاء في الدورة<span class="sp"></span><small class="muted">${esc(t.title || '')}</small></h2>
      <div class="tbl-wrap"><table class="bd-t bd-att no-mcards"><thead><tr><th>العضو</th><th class="n">حضر</th><th>النسبة</th><th class="n">بعذر</th><th class="n">غياب</th><th class="n">آخر حضور</th></tr></thead>
        <tbody>${cur.map(mem).join('')}${old.length ? `<tr class="bg"><td colspan="6">أعضاء انتهت عضويتهم في الدورة</td></tr>${old.map(mem).join('')}` : ''}</tbody></table></div></div>
    <div class="card"><h2>🧮 مصفوفة الحضور وبدل الجلسات<span class="sp"></span>
        <select class="input bd-yr" id="bdYear" aria-label="السنة">${yrs.map(y => `<option value="${y}" ${y === d.year ? 'selected' : ''}>${bdYr(y)}</option>`).join('')}</select>
        <button class="btn sm sec" type="button" data-act="bdPrint">🖨️ طباعة</button></h2>${matrix}</div>`;
}
function boardMatrixHTML(d) {
  const mx = d.matrix || {}, mm = mx.meetings || [], rows = mx.rows || [];
  const tot = rows.reduce((a, r) => a + (+r.allowance || 0), 0), paid = rows.reduce((a, r) => a + (+r.allowancePaid || 0), 0);
  return erpDoc({
    kind: 'مصفوفة حضور مجلس الإدارة وكشف بدل الجلسات', code: 'BRD-ATT', refLbl: 'السنة', refNo: bdYr(d.year), date: todayEg(),
    ctrl: [['الجلسات المنعقدة', numAr(mm.length)], ['إجمالي البدل', money(tot)]],
    title: `مصفوفة حضور جلسات مجلس الإدارة وبدل الجلسات — سنة ${bdYr(d.year)}`,
    sub: esc((d.term || {}).title || ''), status: paid >= tot ? 'البدلات مصروفة بالكامل' : `غير مصروف: ${money(tot - paid)}`, statusCls: paid >= tot ? 'ok' : 'warn',
    body: `<table class="ed-tbl"><thead><tr><th class="c" style="width:22px">م</th><th>العضو / الصفة</th>${mm.map(m => `<th class="c">${numAr(m.no)}<br><small>${esc(String(m.date).slice(5).split('-').reverse().join('/'))}</small></th>`).join('')}<th class="c">حضر</th><th class="n">البدل</th><th class="n">صُرف</th></tr></thead>
      <tbody>${rows.map((r, i) => `<tr><td class="c">${numAr(i + 1)}</td><td><b${gridPP(r)}>${esc(r.full_name)}</b><br><small>${esc(r.role)}</small></td>${(r.cells || []).map(c => `<td class="c">${(BD_CELL[c] || [esc(c)])[0]}</td>`).join('')}
        <td class="c"><b>${numAr(r.present)}</b></td><td class="n">${money(r.allowance)}</td><td class="n">${money(r.allowancePaid)}</td></tr>`).join('')}</tbody>
      <tfoot><tr><th colspan="${mm.length + 3}">الإجمالي</th><th class="n">${money(tot)}</th><th class="n">${money(paid)}</th></tr></tfoot></table>
      <div style="font-size:11px;margin-top:6px">✓ حاضر · ع غائب بعذر · ✗ غائب · — ليس عضواً يوم الجلسة · ؟ لم يُسجَّل الحضور. البدل = عدد جلسات الحضور × سعر البدل المعتمد يوم كل جلسة.</div>`
  });
}
// 239: حساب صاحب المقعد يُنشأ تلقائياً بصفته (بلا أدوار إدارية) — هنا حالته فقط
const seatAcct = a => !a ? '<small class="pill warn">بلا حساب</small>' : !a.active ? '<small class="pill bad">الحساب موقوف</small>'
  : a.last ? `<small class="pill ok">آخر دخول ${dt(String(a.last).slice(0, 10))}</small>` : '<small class="pill">حساب جاهز — لم يدخل بعد</small>';
function boardView() {
  const g = S.gov, t = g && g.term;
  if (!t) return govTabs('#/board') + `<div class="card empty">لا توجد دورة جارية${g && g.canManage ? '<br><button class="btn" style="margin-top:10px" data-act="termEdit">+ دورة جديدة</button>' : ''}</div>`;
  const cur = sortBoard(t.seats.filter(s => !s.to_date)), old = sortBoard(t.seats.filter(s => s.to_date));
  const seat = s => `<div class="fam"><div class="av">${s.role === 'رئيس المجلس' ? '⭐' : s.role === 'أمين الصندوق' ? '💰' : s.role === 'الأمين العام' ? '📜' : '👤'}</div>
    <div class="nm"><b${gridPP(s)}>${esc(s.full_name)}</b><span class="muted">${esc(s.role)} · من ${dt(s.from_date)}${s.to_date ? ' إلى ' + dt(s.to_date) : ''}
      · ${esc(s.join_method)}${s.workplace ? ' · ' + esc(s.workplace) : ''}${s.end_reason ? ' · ' + esc(s.end_reason) : ''}</span>${s.to_date ? '' : `<div class="seat-acct">${seatAcct(s.account)}</div>`}</div>
    <div class="row" style="gap:6px"><button class="btn sm sec" type="button" data-bmrep="${s.person_id}" title="تقرير العضو">🖨️ تقرير</button>${g.canManage && !s.to_date ? `<button class="btn sm sec" data-act="seatEnd" data-id="${s.id}">إنهاء/تغيير</button>` : ''}</div></div>`;
  return govTabs('#/board') + `<div class="card"><h2>🏛️ ${esc(t.title)}<span class="sp"></span>
      ${g.canManage ? '<button class="btn sm sec" data-act="termEdit">تعديل</button>' : ''}</h2>
    ${kv('المدة', `${dmy(t.start_date)} ← ${t.end_date ? dmy(t.end_date) : '—'}`)}${kv('قرار الاعتماد', t.approval_ref)}${kv('المقاعد المستهدفة', numAr(t.target_seats))}
    ${t.opening_balance != null ? kv('الرصيد الافتتاحي', money(t.opening_balance)) : ''}
    <div class="row" style="margin-top:8px"><span class="pill ok">${numAr(cur.length)} عضواً حالياً</span>
      <span class="pill">${numAr(t.stats.meetings)} اجتماعاً</span><span class="pill">${numAr(t.stats.decisions)} قراراً</span></div></div>
  <div class="card"><h2>👥 المجلس الحالي<span class="sp"></span>${g.canManage ? '<button class="btn sm" data-act="seatAdd">+ مقعد</button>' : ''}</h2>
    ${cur.map(seat).join('') || '<div class="empty">لا مقاعد</div>'}</div>
  ${old.length ? `<div class="card"><h2>📁 مقاعد منتهية</h2>${old.map(seat).join('')}</div>` : ''}
  ${t.candidates.length ? `<div class="card"><h2>🗳️ نتيجة الانتخابات</h2>${t.candidates.map(c => `<div class="kv">
    <span${gridPP(c)}>${esc(c.full_name)} <small class="muted">(${esc(c.position)})</small></span>
    <span>${c.votes ?? '—'} صوت · <span class="pill ${c.result === 'فائز أصلي' ? 'ok' : c.result === 'احتياطي' ? 'warn' : ''}">${esc(c.result || '')}</span></span></div>`).join('')}</div>` : ''}`;
}

// ───────── إدارة العملية الانتخابية ─────────
const CAND_RESULTS = ['فائز أصلي', 'احتياطي', 'لم يفز', 'منسحب'];
const candSort = cs => [...cs].sort((a, b) => (a.position === 'رئيس' ? 0 : 1) - (b.position === 'رئيس' ? 0 : 1)
  || CAND_RESULTS.indexOf(a.result) - CAND_RESULTS.indexOf(b.result) || (b.votes ?? -1) - (a.votes ?? -1) || jobSortNum(a.job_id) - jobSortNum(b.job_id));
function electionsView() {
  const terms = S.elec || [], st = { 'جارية': 'ok', 'مخططة': 'warn', 'منتهية': '' };
  const termCard = t => {
    const open = t.status !== 'منتهية', cs = candSort(t.candidates || []);
    const won = cs.filter(c => c.result === 'فائز أصلي').length, res = cs.filter(c => c.result === 'احتياطي').length;
    return `<div class="card"><h2>🗳️ ${esc(t.title)} <span class="pill ${st[t.status] || ''}">${esc(t.status)}</span></h2>
      <div class="row" style="gap:6px;margin-bottom:8px"><button class="btn sm sec" data-act="elTerm" data-id="${t.id}">✏️ بيانات الدورة</button>
        ${open ? `<button class="btn sm" data-act="elCand" data-term="${t.id}">+ مرشح</button>` : ''}</div>
      <div class="chips"><span class="pill">📅 الانتخاب: ${dt(t.election_date) || '—'}</span><span class="pill">المدة: ${dt(t.start_date)} ← ${dt(t.end_date) || '—'}</span>
        <span class="pill">المقاعد: ${numAr(t.target_seats || 0)}</span><span class="pill ok">فائز ${numAr(won)}</span><span class="pill warn">احتياطي ${numAr(res)}</span><span class="pill">مرشحون ${numAr(cs.length)}</span></div>
      <div style="margin-top:10px">${cs.map((c, i) => `<div class="fam"><div class="av">${c.position === 'رئيس' ? '⭐' : numAr(i + 1)}</div>
        <div class="nm"><b${gridPP(c)}>${esc(c.full_name)}</b><span class="muted"><span class="dt">${esc(c.job_id || '—')}</span> · ${esc(c.workplace || '—')} · على مقعد ${esc(c.position)}</span>
          <div class="chips" style="margin-top:4px"><span class="pill ${c.result === 'فائز أصلي' ? 'ok' : c.result === 'احتياطي' ? 'warn' : c.result ? 'bad' : ''}">${esc(c.result || 'لم تُعلن')}</span>
            <span class="pill">🗳️ ${c.votes != null ? numAr(c.votes) + ' صوت' : '—'}</span>${c.rank != null ? `<span class="pill">الترتيب ${numAr(c.rank)}</span>` : ''}</div></div>
        ${open ? `<div class="row" style="gap:6px;flex-wrap:nowrap"><button class="btn sm sec" data-act="elCand" data-term="${t.id}" data-id="${c.id}">✏️</button><button class="btn sm sec" data-act="elDel" data-id="${c.id}">🗑️</button></div>` : ''}</div>`).join('')
        || '<div class="empty">لا مرشحين بعد</div>'}</div>
      ${!open ? '<div class="muted" style="margin-top:6px">الدورة منتهية — النتائج للعرض فقط.</div>' : ''}</div>`;
  };
  return govTabs('#/elections') + `<div class="card"><h2>🗳️ إدارة العملية الانتخابية<span class="sp"></span><button class="btn sm" data-act="elNewTerm">+ دورة جديدة</button></h2>
      <div class="muted">الدورات الجارية والقادمة (المخططة): تسجيل المرشحين والأصوات وإعلان النتائج وتعديلها. الدورات المنتهية للعرض فقط. لإضافة أنشطة واجتماعات سابقة يجب أن تقع داخل مدة الدورة.</div></div>
    ${terms.map(termCard).join('') || '<div class="card empty">لا دورات</div>'}`;
}
const GST_ST = { 'جديد': ['warn', '⏳ جديد'], 'مقبول': ['warn', '✅ مقبول — بانتظار السداد'], 'مؤكد': ['ok', '🎫 مؤكد'], 'مرفوض': ['bad', '✖️ مرفوض'], 'ملغى': ['', '➖ ملغى'] };
function guestsAdminView() {
  const r = S.gstAdm || {}, rq = r.requests || [], gs = r.guests || [], t = r.totals || {}, f = S.gstF || 'open';
  const shown = rq.filter(x => f === 'all' || (f === 'open' ? ['جديد', 'مقبول', 'مؤكد'].includes(x.status) : x.status === f));
  return `<div class="alert warn">🔒 دفتر مستقل لحجوزات غير الموظفين — <b>لا يُرحَّل لحسابات الصندوق أو النقابة</b> ولا يظهر في القيود أو الميزان أو الميزانية أو أي تقرير مالي. إيصالاته بترقيم مستقل GR-.</div>
    <div class="kpis"><div class="kpi"><i>🎫</i><div><b>${numAr(rq.filter(x => ['مقبول', 'مؤكد'].includes(x.status)).length)}</b><small>حجز قائم</small></div></div>
      <div class="kpi"><i>💵</i><div><b>${money(t.due)}</b><small>المطلوب</small></div></div><div class="kpi"><i>✅</i><div><b>${money(t.paid)}</b><small>المحصّل</small></div></div>
      <div class="kpi"><i>⏳</i><div><b>${money((+t.due || 0) - (+t.paid || 0))}</b><small>المتبقي</small></div></div></div>
    <div class="card"><h2>🎟️ طلبات وحجوزات الفعاليات</h2>
      <div class="chips" style="margin-bottom:8px">${[['open', 'القائمة'], ['جديد', 'جديد'], ['مقبول', 'بانتظار السداد'], ['مؤكد', 'مؤكد'], ['all', 'الكل']].map(([k, l]) => `<button type="button" class="fchip ${f === k ? 'on' : ''}" data-act="gstF" data-f="${k}">${l}</button>`).join('')}</div>
      ${shown.map(x => { const sp = GST_ST[x.status] || ['', x.status], rem = (+x.amount || 0) - (+x.paid || 0);
        return `<div class="gst-rq"><div class="gst-rq-hd"><b>${esc(x.name)}</b><span class="pill ${sp[0]}">${sp[1]}</span></div>
        <div class="muted"><span class="dt">${esc(x.member_no)}</span> · ${esc(GST_CAT[x.category] || '')}${x.org ? ' · ' + esc(x.org) : ''} · <span class="dt">${esc(x.phone)}</span></div>
        <div class="muted">🎟️ ${esc(x.activity)} · ${dt(x.start_date)} · الأفراد ${numAr(1 + (+x.companions || 0))}${x.unit_price != null ? ` · سعر الفرد ${money(x.unit_price)}` : ''}</div>
        ${x.booking_no ? `<div class="gst-pay"><span>الحجز <b class="dt">${esc(x.booking_no)}</b></span><span>المطلوب <b>${money(x.amount)}</b></span><span>المسدد <b>${money(x.paid)}</b></span><span>المتبقي <b class="${rem > 0 ? 'gst-due' : ''}">${money(rem)}</b></span></div>` : ''}
        ${(x.payments || []).length ? `<div class="gst-rc">${x.payments.map(pm => `<span class="pill ${pm.kind === 'رد' ? 'bad' : 'ok'}">${pm.kind === 'رد' ? '↩️' : '🧾'} <span class="dt">${esc(pm.receipt_no)}</span> · ${money(pm.amount)} · ${dt(String(pm.at).slice(0, 10))}</span>`).join('')}</div>` : ''}
        <div class="gst-act">${x.status === 'جديد' ? `<button class="btn sm" data-act="gstDec" data-id="${x.id}" data-st="مقبول" data-amt="${(+x.unit_price || 0) * (1 + (+x.companions || 0))}">قبول وتحويل لحجز</button><button class="btn sm sec" data-act="gstDec" data-id="${x.id}" data-st="مرفوض">رفض</button>` : ''}
          ${['مقبول', 'مؤكد'].includes(x.status) && rem > 0 ? `<button class="btn sm gold" data-act="gstPay" data-id="${x.id}" data-rem="${rem}">🧾 تسجيل سداد</button>` : ''}
          ${['مقبول', 'مؤكد'].includes(x.status) ? `<button class="btn sm sec" data-act="gstCancel" data-id="${x.id}" data-paid="${+x.paid || 0}">إلغاء الحجز</button>` : ''}</div></div>`; }).join('') || '<div class="empty">لا طلبات</div>'}</div>
    <div class="card"><h2>👥 حسابات الفعاليات (${numAr(gs.length)})</h2>
      ${gs.map(x => `<div class="fam"><div class="av">${x.category === 'retiree' ? '🧓' : x.category === 'outsource' ? '🏢' : '🤝'}</div>
        <div class="nm"><b>${esc(x.name)}</b><span class="muted"><span class="dt">${esc(x.member_no)}</span> · ${esc(GST_CAT[x.category] || '')}${x.org ? ' · ' + esc(x.org) : ''} · <span class="dt">${esc(x.phone)}</span></span></div>
        <button class="btn sm sec" data-act="gstTog" data-id="${x.id}">${x.active ? 'إيقاف' : 'تفعيل'}</button></div>`).join('') || '<div class="empty">لا حسابات بعد</div>'}</div>`;
}
function candForm(t, c = {}) {
  return `<h3>${c.id ? 'تعديل مرشح' : 'إضافة مرشح'} — ${esc(t.title)}</h3><form id="cf">
    <div class="grid2"><label class="f"><span>الرقم الوظيفي</span><input class="input" name="jobId" inputmode="numeric" required value="${esc(c.job_id || '')}"></label>
      <label class="f"><span>الترشح على مقعد</span><select class="input" name="position">${options(['عضو', 'رئيس'], c.position || 'عضو', false)}</select></label></div>
    <div class="grid2"><label class="f"><span>تاريخ الترشح</span><input class="input" type="date" name="nomination_date" value="${esc(c.nomination_date || '')}" ${t.election_date ? `max="${esc(t.election_date)}"` : ''}></label>
      <label class="f"><span>النتيجة</span><select class="input" name="result">${options(CAND_RESULTS, c.result || '')}</select></label></div>
    <div class="grid2"><label class="f"><span>عدد الأصوات</span><input class="input" name="votes" inputmode="numeric" value="${esc(c.votes ?? '')}"></label>
      <label class="f"><span>الترتيب</span><input class="input" name="rank" inputmode="numeric" value="${esc(c.rank ?? '')}"></label></div>
    <label class="f"><span>ملاحظات</span><input class="input" name="notes" value="${esc(c.notes || '')}"></label>
    <div id="ferr"></div><div class="acts"><button class="btn" type="submit">حفظ</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`;
}
const EXEC_STATES = ['لم يبدأ', 'قيد التنفيذ', 'منفّذ', 'لا يتطلب تنفيذ'];
const execPill = s => `<span class="pill ${s === 'منفّذ' ? 'ok' : s === 'قيد التنفيذ' ? 'warn' : s === 'لم يبدأ' ? 'bad' : ''}">${esc(s || 'لم يبدأ')}</span>`;

// ───────── المحرك المؤسسي الموحّد للمستندات والسندات والتقارير الرسمية (ERP Document Engine) ─────────
const govMinutesSigs = s => [
  ['أمين الصندوق', s.treasurer],
  ['الأمين العام', s.secretary],
  ['رئيس اللجنة النقابية', s.chair],
];
function meetingMinutesHTML(m) {
  const q = m.seats ? m.present >= Math.floor(m.seats / 2) + 1 : false;
  const attRows = sortBoard(m.attendance.length ? m.attendance : (m.board || []).map(b => ({ ...b, status: '—' })))
    .map((a, i) => `<tr><td class="c">${numAr(i + 1)}</td><td class="nm"><b${gridPP(a)}>${esc(a.full_name)}</b></td><td>${esc(a.role || 'عضو مجلس إدارة')}</td><td class="c">${esc(a.status)}</td><td>${esc(a.notes || '')}</td></tr>`).join('');
  const decHtml = (m.decisions || []).map(d => `<div class="ed-box">
    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:4px">
      <b style="color:#46256b">قرار رقم (${esc(d.decision_no)}) — [${esc(d.category)}]</b>
      <small style="font-weight:700;color:#475569">${d.amount != null && +d.amount > 0 ? 'السقف المالي: ' + money(d.amount) + ' · ' : ''}${esc(d.status)}</small>
    </div>
    <div>${esc(d.text)}</div>
    ${d.votes_for != null ? `<div style="font-size:11.5px;color:#475569;margin-top:4px;border-top:1px dashed #cbd5e1;padding-top:3px">نتيجة التصويت: موافق (${numAr(d.votes_for)}) · معترض (${numAr(d.votes_against ?? 0)}) · ممتنع (${numAr(d.votes_abstain ?? 0)})</div>` : ''}</div>`).join('')
    || '<div class="ed-box">لم تصدر قرارات مسجّلة في هذه الجلسة.</div>';
  return erpDoc({
    kind: 'وثيقة حوكمة رسمية',
    refLbl: 'رقم الجلسة', refNo: `MTG-${m.meeting_no}`, date: m.meeting_date,
    ctrl: [['نوع الجلسة', m.kind]],
    title: 'محضر اجتماع مجلس الإدارة', sub: `${esc(m.title)} — ${esc(m.term_title || '')}`,
    status: m.present ? (q ? 'نصاب قانوني مكتمل' : 'أقل من النصاب') : m.status, statusCls: m.present ? (q ? 'ok' : 'bad') : 'warn',
    sigs: m.signatories, sigCols: govMinutesSigs,
    body: edGrid([
      [3, 'رقم الجلسة', `جلسة رقم (${numAr(m.meeting_no)})`],
      [3, 'تاريخ الانعقاد', dt(m.meeting_date)],
      [3, 'وقت الانعقاد', esc(hhmm(m.meeting_time) || '—')],
      [3, 'النصاب القانوني', m.present ? `${numAr(m.present)} من ${numAr(m.seats)} عضو` : 'غير مسجّل'],
      [12, 'مقر الانعقاد', esc(m.venue || 'مقر اللجنة النقابية')],
    ]) + `<div class="ed-sec">أولاً: إثبات حضور أعضاء مجلس الإدارة</div>
      <table class="ed-tbl"><thead><tr><th style="width:38px" class="c">م</th><th>اسم عضو المجلس</th><th>الصفة بالمجلس</th><th class="c" style="width:95px">حالة الحضور</th><th>ملاحظات</th></tr></thead><tbody>${attRows}</tbody></table>
      ${(m.agenda || []).length ? `<div class="ed-sec">ثانياً: جدول الأعمال المعروض</div><div class="ed-box gold"><ol style="margin:0;padding-inline-start:20px">${m.agenda.map(a => `<li>${esc(a)}</li>`).join('')}</ol></div>` : ''}
      <div class="ed-sec">${(m.agenda || []).length ? 'ثالثاً' : 'ثانياً'}: القرارات الصادرة عن المجلس (${numAr((m.decisions || []).length)})</div>${decHtml}
      ${m.notes ? `<div class="ed-sec">ملاحظات ختامية</div><div class="ed-box">${esc(m.notes)}</div>` : ''}
      <div style="font-size:12px;color:#334155;margin-top:8px">أُقفل المحضر عقب تلاوته والتصديق عليه من السادة الحاضرين في تاريخه وساعته.</div>`
  });
}
function attendanceSheetHTML(m, blank = false) {
  const list = sortBoard(!blank && m.attendance && m.attendance.length ? m.attendance : (m.board || []));
  const rows = list.map((a, i) => `<tr><td class="c">${numAr(i + 1)}</td><td class="nm"><b${gridPP(a)}>${esc(a.full_name)}</b></td><td class="c">${esc(a.job_id || '—')}</td><td>${esc(a.role || 'عضو مجلس إدارة')}</td>
    <td class="c">${blank ? '' : esc(a.status || '')}</td><td style="width:28%"></td></tr>`).join('');
  return erpDoc({
    compact: true,
    kind: blank ? 'نموذج توقيع حي' : 'كشف حضور رسمي',
    refLbl: 'رقم الجلسة', refNo: `ATT-${m.meeting_no}`, date: m.meeting_date,
    title: 'كشف حضور وتوقيع أعضاء مجلس الإدارة', sub: esc(m.title),
    status: blank ? 'نموذج للتوقيع الحي' : `${numAr(m.present || 0)} حاضر من ${numAr(m.seats || list.length)}`, statusCls: blank ? 'warn' : 'ok',
    sigs: m.signatories, sigCols: govMinutesSigs,
    body: edGrid([
      [3, 'رقم الجلسة', numAr(m.meeting_no)], [3, 'التاريخ', dt(m.meeting_date)],
      [3, 'الوقت', esc(hhmm(m.meeting_time) || '—')], [3, 'المقر', esc(m.venue || 'مقر اللجنة')],
    ]) + `<div class="ed-sec">بيان السادة أعضاء مجلس الإدارة والتوقيع بالحضور</div>
      <table class="ed-tbl"><thead><tr><th style="width:34px" class="c">م</th><th>الاسم الرباعي</th><th class="c">الرقم الوظيفي</th><th>الصفة بالمجلس</th><th class="c" style="width:76px">الحالة</th><th>التوقيع الحي بالحضور</th></tr></thead><tbody>${rows}</tbody></table>`
  });
}
function allowanceSheetHTML(m, rateOverride) {
  const alw = m.allowance || {}, rate = +(rateOverride || alw.rate || 75);
  const att = sortBoard((m.attendance || []).filter(a => a.status === 'حاضر'));
  const tot = alw.paid && !rateOverride ? +alw.total : att.length * rate;
  const share = att.length ? +(tot / att.length).toFixed(2) : rate;
  const rows = att.map((a, i) => {
    const amt = i === att.length - 1 ? +(tot - share * (att.length - 1)).toFixed(2) : share;
    return `<tr><td class="c">${numAr(i + 1)}</td><td class="nm"><b${gridPP(a)}>${esc(a.full_name)}</b></td><td class="c">${esc(a.job_id || '—')}</td><td>${esc(a.role || 'عضو مجلس إدارة')}</td>
      <td class="n"><b>${money(amt)}</b></td><td style="width:26%"></td></tr>`;
  }).join('') || '<tr><td colspan="6" class="c">لم يُسجَّل حاضرون لهذه الجلسة بعد</td></tr>';
  return erpDoc({
    compact: true,
    kind: 'كشف صرف مالي',
    refLbl: 'مرجع الكشف', refNo: `ALW-${m.meeting_no}`, date: m.meeting_date,
    ctrl: [['الحساب المحاسبي', '5401 بدلات جلسات']],
    title: 'كشف صرف بدل حضور جلسة مجلس الإدارة', sub: `${esc(m.title)} — المنعقدة بتاريخ ${dt(m.meeting_date)}`,
    status: alw.paid ? `صُرف ضمن شيك ${alw.cheque_no || ''}` : 'معد للصرف والتسوية', statusCls: alw.paid ? 'ok' : 'warn',
    sigs: m.signatories, sigCols: govMinutesSigs,
    body: edMoney(tot, 'إجمالي بدلات الجلسة') + edGrid([
      [4, 'رقم وتاريخ الجلسة', `جلسة (${numAr(m.meeting_no)}) — ${dt(m.meeting_date)}`],
      [4, 'عدد الحاضرين المستحقين', `${numAr(att.length)} عضو مجلس`],
      [4, 'فئة البدل للعضو الحاضر', money(rate)],
    ]) + `<div class="ed-sec">بيان السادة المستحقين وتوقيع الاستلام</div>
      <table class="ed-tbl"><thead><tr><th style="width:32px" class="c">م</th><th>اسم العضو المستحق</th><th class="c" style="width:82px">الرقم الوظيفي</th><th>الصفة بالمجلس</th><th class="n" style="width:82px">المبلغ</th><th>التوقيع بالاستلام</th></tr></thead>
      <tbody>${rows}</tbody>
      <tfoot><tr><th colspan="4">الإجمالي العام للكشف</th><th class="n">${money(tot)}</th><th>${esc(tafqeet(tot))}</th></tr></tfoot></table>
      <div class="ed-box ${alw.paid ? '' : 'gold'}">${alw.paid
        ? `<b>✓ إثبات الصرف المالي:</b> تم صرف وتسوية هذا الكشف ضمن تسوية الشيك رقم (${esc(alw.cheque_no || 'بدون رقم')}) بتاريخ ${dt(alw.settle_date)}، وأُدرج في سجل مزايا السادة الأعضاء.`
        : 'يُعتمد هذا الكشف ويُرفق بأصل التوقيعات ضمن مستندات تسوية العهدة بالخزينة لقيده على حـ/ 5401 (بدلات جلسات المجلس).'}</div>`
  });
}
function decisionExtractHTML(d) {
  const hasCeil = d.amount != null && +d.amount > 0;
  return erpDoc({
    kind: 'مستخرج قرار رسمي',
    refLbl: 'رقم القرار', refNo: d.decision_no, date: d.meeting_date,
    ctrl: [['رقم الجلسة', `جلسة (${numAr(d.meeting_no)})`], ['التصنيف', d.category]],
    title: 'مستخرج رسمي من قرار مجلس الإدارة', sub: esc(d.term_title || 'الدورة النقابية الجارية'),
    status: `${d.status} · ${d.exec_status || 'لم يبدأ'}`, statusCls: d.status === 'معتمد' ? 'ok' : 'bad',
    sigs: d.signatories,
    body: (hasCeil ? edMoney(d.amount, 'السقف المالي المعتمد للقرار') : '') + edGrid([
      [3, 'رقم القرار', `(${esc(d.decision_no)})`],
      [3, 'تاريخ صدور القرار', dt(d.meeting_date)],
      [3, 'الجلسة الصادر عنها', `${esc(d.meeting_title || 'جلسة ' + d.meeting_no)} (${esc(d.meeting_kind || 'عادي')})`],
      [3, 'نتيجة التصويت', d.votes_for != null ? `موافق ${numAr(d.votes_for)} / معترض ${numAr(d.votes_against ?? 0)} / ممتنع ${numAr(d.votes_abstain ?? 0)}` : 'معتمد بالإجماع'],
    ]) + `<div class="ed-sec">منطوق القرار المعتمد</div>
      <div class="ed-box gold" style="font-size:14.5px;padding:14px 16px">
        <div style="font-weight:800;color:#46256b;margin-bottom:6px">بعد الاطلاع على لائحة النظام الأساسي واللائحة المالية، قرّر مجلس إدارة اللجنة النقابية في جلسته رقم (${numAr(d.meeting_no)}) المنعقدة بتاريخ ${dt(d.meeting_date)} ما يلي:</div>
        <div style="font-weight:700;color:#0f172a">${esc(d.text)}</div>
      </div>
      <div class="ed-sec">بيانات التنفيذ والمتابعة المالية</div>` + edGrid([
      [4, 'حالة التنفيذ الحالية', esc(d.exec_status || 'لم يبدأ')],
      [4, 'المسئول عن التنفيذ', esc(d.assignee_display || 'الإدارة المختصة')],
      [4, 'الموعد المستهدف / تاريخ التنفيذ', d.executed_at ? 'نُفّذ في ' + dt(d.executed_at) : d.due_date ? 'مستهدف ' + dt(d.due_date) : '—'],
      [6, 'صافي المنصرف الفعلي المرتبط بالقرار', +d.spent > 0 ? `${money(d.spent)} (${numAr((d.cheques || []).length)} شيك)` : 'لا يوجد منصرف مسجّل بعد'],
      [6, 'ملاحظات المتابعة', esc(d.follow_up || '—')],
    ]) + `<div style="font-size:12px;color:#334155;margin-top:8px">أُعطي هذا المستخرج الرسمي طبق الأصل من سجل قرارات مجلس الإدارة للعمل بموجبه وإرفاقه بالمستندات المالية والإدارية.</div>`
  });
}
function decisionCardHTML(d, showMeet = true) {
  const hasCeil = d.amount != null && +d.amount > 0, spent = +(d.spent || 0);
  const over = hasCeil && spent > +d.amount + 0.005;
  const overdue = d.due_date && d.due_date < todayEg() && ['لم يبدأ', 'قيد التنفيذ'].includes(d.exec_status);
  const pct = hasCeil ? Math.min(100, Math.round((spent / +d.amount) * 100)) : 0;
  const cls = over || overdue ? 'over' : d.exec_status === 'منفّذ' ? 'done' : d.exec_status === 'قيد التنفيذ' ? 'inprog' : '';
  return `<div class="dec-card ${cls}" data-decopen="${d.id}">
    <div class="row" style="align-items:center;gap:6px;margin-bottom:4px">
      <span class="dec-no">قرار ${esc(d.decision_no)}</span>
      <span class="pill">${esc(d.category)}</span>
      ${execPill(d.exec_status)}
      ${overdue ? '<span class="pill bad">⏰ متأخر</span>' : ''}
      ${over ? `<span class="pill bad">⚠️ تجاوز السقف بـ ${money(spent - +d.amount)}</span>` : ''}
      <span class="sp"></span>
      <button class="btn sm sec" type="button" data-decprt="${d.id}" title="طباعة مستخرج القرار">🖨️ مستخرج</button>
    </div>
    <div style="font-weight:700;margin:4px 0">${esc(d.text)}</div>
    <div class="muted" style="font-size:12px;display:flex;flex-wrap:wrap;gap:10px">
      ${showMeet && d.meeting_title ? `<span>🗓️ ${esc(d.meeting_title)} (${dt(d.meeting_date)})</span>` : ''}
      ${d.assignee || d.assignee_display ? `<span>👤 المسئول: <b>${esc(d.assignee || d.assignee_display)}</b></span>` : ''}
      ${d.due_date ? `<span>🎯 الموعد: ${dt(d.due_date)}</span>` : ''}
      ${d.cheques_count ? `<span>🧾 ${numAr(d.cheques_count)} شيك مرتبط</span>` : ''}
      ${d.votes_for != null ? `<span>🗳️ موافق ${numAr(d.votes_for)} / معترض ${numAr(d.votes_against ?? 0)}</span>` : ''}
    </div>
    ${hasCeil || spent > 0 ? `<div class="pbar-wrap">
      <div class="row" style="justify-content:space-between;font-size:12px">
        <span>${spent > 0 || d.cheques_count ? `💰 المنصرف الفعلي: <b>${money(spent)}</b>` : ''}</span>
        <span>${hasCeil ? `السقف المعتمد: <b>${money(d.amount)}</b> (${numAr(pct)}%)` : 'بلا سقف رقمي محدد'}</span>
      </div>
      ${hasCeil && (spent > 0 || d.cheques_count) ? `<div class="pbar ${over ? 'over' : ''}"><i style="width:${pct}%"></i></div>` : ''}
    </div>` : ''}
  </div>`;
}
function decisionModalHTML(d, canManage) {
  const hasCeil = d.amount != null && +d.amount > 0, spent = +(d.spent || 0), over = hasCeil && spent > +d.amount + 0.005;
  const pct = hasCeil ? Math.min(100, Math.round((spent / +d.amount) * 100)) : 0;
  return `<div class="gov-hero" style="margin:-4px 0 12px">
      <div class="gh-meta"><span class="gh-chip gh-gold">قرار رقم ${esc(d.decision_no)}</span>
        <span class="gh-chip">🗓️ ${esc(d.meeting_title)} · ${dt(d.meeting_date)}</span>
        <span class="gh-chip">${esc(d.category)}</span></div>
      <div style="font-size:15px;font-weight:700;line-height:1.7">${esc(d.text)}</div>
      <div class="gh-acts">
        <button class="btn sm gold" type="button" data-act="decModalPrint">🖨️ طباعة مستخرج رسمي للقرار</button>
        <a class="btn sm" href="#/meeting/${d.meeting_id}" style="text-decoration:none">🗓️ فتح الجلسة</a>
      </div></div>
    ${hasCeil || spent > 0 || (d.cheques || []).length ? `<div class="form-sec">
      <div class="form-sec-hd"><span>💰 الموقف المالي والشيكات المرتبطة بالقرار</span>
        ${over ? `<span class="pill bad">تجاوز السقف بـ ${money(spent - +d.amount)}</span>` : hasCeil ? `<span class="pill ok">متبقي من السقف ${money(+d.amount - spent)}</span>` : ''}</div>
      <div class="alw-stats">
        <div class="alw-stat"><small>السقف المعتمد</small><b>${hasCeil ? money(d.amount) : 'غير محدد'}</b></div>
        <div class="alw-stat"><small>صافي المنصرف الفعلي</small><b style="color:${over ? 'var(--bad)' : 'var(--ok)'}">${money(spent)}</b></div>
        <div class="alw-stat"><small>الشيكات المرتبطة</small><b>${numAr((d.cheques || []).length)}</b></div></div>
      ${hasCeil && (spent > 0 || d.cheques_count) ? `<div class="pbar ${over ? 'over' : ''}"><i style="width:${pct}%"></i></div>` : ''}
      ${(d.cheques || []).map(c => `<div class="kv" style="align-items:center">
        <span><a href="#/cheque/${c.id}"><b>شيك ${esc(c.cheque_no || 'بدون رقم')}</b></a> — ${esc(c.payee_name)} <small class="muted">(${dt(c.issue_date)})</small></span>
        <span><b>${money(c.amount)}</b> ${stPill(c.status)}</span></div>`).join('')}
      ${(d.activities || []).map(a => `<div class="kv"><span>🚌 نشاط: <a href="#/actadmin/${a.id}"><b>${esc(a.title)}</b></a> (${dt(a.start_date)})</span><span class="pill">${esc(a.status)}</span></div>`).join('')}
    </div>` : ''}
    ${canManage ? `<form id="dcf" class="form-sec">
      <div class="form-sec-hd"><span>⚙️ متابعة التنفيذ وتحديث بيانات القرار</span></div>
      <input type="hidden" name="exec_status" value="${esc(d.exec_status || 'لم يبدأ')}">
      <div class="muted" style="font-size:12px">حالة التنفيذ (اضغط للاختيار):</div>
      <div class="step-seg">${[['لم يبدأ', '📌 لم يبدأ'], ['قيد التنفيذ', '⚙️ قيد التنفيذ'], ['منفّذ', '✅ منفّذ'], ['لا يتطلب تنفيذ', '➖ لا يتطلب']].map(([v, l]) =>
        `<button type="button" data-step="${v}" class="${(d.exec_status || 'لم يبدأ') === v ? 'on' : ''}">${l}</button>`).join('')}</div>
      <div class="grid2">
        <label class="f"><span>الفئة</span><select class="input" name="category">${options(DEC_CATS, d.category, false)}</select></label>
        <label class="f"><span>سقف المبلغ المعتمد</span><input class="input" name="amount" inputmode="decimal" value="${esc(d.amount ?? '')}" placeholder="اختياري"></label></div>
      <div class="grid2">
        <label class="f"><span>المسئول عن التنفيذ (اسم أو صفة)</span><input class="input" name="assignee_name" value="${esc(d.assignee_name || d.assignee_display || '')}" placeholder="مثلاً: أمين الصندوق / لجنة الرحلات"></label>
        <label class="f"><span>أو الرقم الوظيفي للمسئول</span><input class="input" name="assignee_job" inputmode="numeric" value="${esc(d.assignee_job || '')}" placeholder="اختياري لربطه بملفه"></label></div>
      <div class="grid2">
        <label class="f"><span>الموعد المستهدف للتنفيذ</span><input class="input" type="date" name="due_date" value="${esc(d.due_date || '')}"></label>
        <label class="f"><span>تاريخ تمام التنفيذ</span><input class="input" type="date" name="executed_at" value="${esc(d.executed_at || '')}"></label></div>
      <div class="grid2">
        <label class="f"><span>ملاحظات المتابعة وما تم إنجازه</span><input class="input" name="follow_up" value="${esc(d.follow_up || '')}" placeholder="خطوات التنفيذ، رقم المحضر، أو سبب التأجيل"></label>
        <label class="f"><span>حالة اعتماد القرار</span><select class="input" name="status">${options(['معتمد', 'مرفوض', 'مؤجل', 'ملغى'], d.status || 'معتمد', false)}</select></label></div>
      <div id="ferr"></div>
      <div class="acts"><button class="btn" type="submit">💾 حفظ متابعة القرار</button><button class="btn sec" type="button" data-close>إغلاق</button></div>
    </form>` : `<div class="acts"><button class="btn sec" type="button" data-close>إغلاق</button></div>`}
    ${docsBox('decision', d.id, '📎 مستندات ومرفقات القرار (خطابات، عروض أسعار، محاضر)').replace('class="card docbox"', 'class="docbox inl"')}`;
}
const MEET_PENDING = 'بانتظار التأكيد';
function meetingsView() {
  const all = S.meetings || [], g = S.gov || {}, mf = S.meetF || 'all', rate = S.govRate || g.allowanceRate || 75;
  const withAtt = all.filter(m => m.present > 0), noAtt = all.filter(m => !m.present), unpaid = withAtt.filter(m => !m.allowance_paid);
  const items = mf === 'att' ? withAtt : mf === 'noatt' ? noAtt : mf === 'unpaid' ? unpaid : all;
  const kpi = (i, v, l, cls = '') => `<div class="kpi ${cls}"><i>${i}</i><div><b>${v}</b><small>${l}</small></div></div>`;
  return govTabs('#/meetings') + `<div class="kpis">
      ${kpi('🗓️', numAr(all.length), 'إجمالي الجلسات المسجّلة')}
      ${kpi('✅', numAr(withAtt.length), 'مسجّل حضورها ونصابها', 'ok')}
      ${kpi('📝', numAr(noAtt.length), 'بانتظار تفريغ الحضور', noAtt.length ? 'warn' : 'ok')}
      ${kpi('💼', money(rate), 'فئة بدل الجلسة للعضو')}</div>
    <div class="card"><div class="row" style="align-items:center;gap:8px">
        <b style="font-size:16px">📅 سجل جلسات مجلس الإدارة</b><span class="sp"></span>
        ${g.canManage ? `<button class="btn sm sec" data-act="alwRateSet">⚙️ فئة البدل (${numAr(rate)})</button><button class="btn sm" data-act="meetNew">+ تسجيل جلسة جديدة</button>` : ''}</div>
      <div class="fchips">
        ${[['all', `الكل (${numAr(all.length)})`], ['att', `✓ مسجّل الحضور (${numAr(withAtt.length)})`], ['noatt', `📝 حضور ناقص (${numAr(noAtt.length)})`], ['unpaid', `💰 بدل لم يُصرف (${numAr(unpaid.length)})`]]
          .map(([k, l]) => `<button type="button" class="fchip ${mf === k ? 'on' : ''}" data-mfchip="${k}">${l}</button>`).join('')}
      </div>
      <div class="list">${items.map(m => {
        const q = m.seats ? m.present >= Math.floor(m.seats / 2) + 1 : false;
        return `<div class="li" data-meet="${m.id}" style="align-items:center"><div class="nm">
            <b><span class="dec-no" style="margin-inline-end:6px">#${numAr(m.meeting_no)}</span>${esc(m.title)}</b>
            <span class="muted">${dt(m.meeting_date)} · ${esc(m.kind)}${m.venue ? ' · ' + esc(m.venue) : ''} · ${numAr(m.decisions_count)} قرار</span></div>
          <div class="row" style="gap:4px;justify-content:flex-end">
            ${m.status === MEET_PENDING ? '<span class="pill warn" title="البدل لا يظهر في المزايا والكشوف حتى يؤكد مدير النظام انعقاد الاجتماع">⏳ بانتظار التأكيد</span>' : m.allowance_paid ? `<span class="pill ok" title="صُرف بدل الجلسة">💼 ${money(m.allowance_amount)}</span>` : m.present ? `<span class="pill warn">💼 ${money(m.allowance_amount)} لم يُصرف</span>` : ''}
            <span class="pill ${m.present ? (q ? 'ok' : 'bad') : ''}">${m.present ? `${numAr(m.present)}/${numAr(m.seats)} ${q ? 'نصاب' : 'بلا نصاب'}` : 'حضور غير مسجّل'}</span>
          </div></div>`;
      }).join('') || '<div class="empty">لا اجتماعات مطابقة للفلتر</div>'}</div></div>`;
}
function attSegRows(board, attMap) {
  return board.map(b => {
    const cur = attMap[b.person_id] || 'حاضر';
    return `<div class="att-row" data-attrow="${b.person_id}">
      <div><b${gridPP(b)}>${esc(b.full_name)}</b> <small class="muted">· ${esc(b.role || 'عضو مجلس')}</small></div>
      <input type="hidden" data-att="${b.person_id}" value="${esc(cur)}">
      <div class="att-seg">${[['حاضر', '✓ حاضر'], ['غائب بعذر', '⏳ بعذر'], ['غائب', '✕ غائب']].map(([v, l]) =>
        `<button type="button" data-v="${v}" class="${cur === v ? 'on' : ''}">${l}</button>`).join('')}</div></div>`;
  }).join('');
}
function meetingView() {
  const m = S.meeting, g = S.gov || {}; if (!m) return '';
  const q = m.seats ? m.present >= Math.floor(m.seats / 2) + 1 : false;
  const pct = m.seats ? Math.min(100, Math.round((m.present / m.seats) * 100)) : 0;
  const alw = m.allowance || { rate: 75, present: m.present || 0, total: 0, paid: false };
  const presentList = sortBoard((m.attendance || []).filter(a => a.status === 'حاضر'));
  const attMap = {}; (m.attendance || []).forEach(a => (attMap[a.person_id] = a.status));
  const showQuickAtt = g.canManage && (!m.attendance.length || S.quickAttOpen);
  return `<a href="#/meetings" class="btn sm sec" style="display:inline-block;margin-bottom:10px;text-decoration:none">→ سجل الاجتماعات</a>
  <div class="gov-hero">
    <div class="gh-meta">
      <span class="gh-chip gh-gold">جلسة رقم ${numAr(m.meeting_no)} · ${esc(m.kind)}</span>
      <span class="gh-chip">📅 ${dt(m.meeting_date)}${m.meeting_time ? ' · ' + esc(hhmm(m.meeting_time)) : ''}</span>
      <span class="gh-chip">📍 ${esc(m.venue || 'مقر اللجنة النقابية')}</span>
      <span class="gh-chip${m.status === MEET_PENDING ? ' gh-warn' : ''}">${m.status === MEET_PENDING ? '⏳ ' : ''}${esc(m.status)}</span>
    </div>
    <h2>${esc(m.title)}</h2>
    ${m.status === MEET_PENDING ? `<div class="mt-pend"><div><b>⏳ هذا الاجتماع بانتظار تأكيد الانعقاد من الإدارة</b><small>بدل الجلسة لا يظهر في سجل المزايا ولا في كشوف البدلات حتى يُؤكَّد، ولا تُعتمد تسوية جديدة لبدله قبل التأكيد.</small></div>
      ${isSysAdmin() ? '<button class="btn sm gold" data-act="meetConfirm">✅ تأكيد انعقاد الاجتماع</button>' : '<span class="pill warn">التأكيد لمدير النظام</span>'}</div>` : ''}
    <div style="font-size:13px;opacity:.95">النصاب القانوني: <b>${m.present ? `${numAr(m.present)} حاضرون من ${numAr(m.seats)} (${q ? 'نصاب مكتمل ✓' : 'أقل من النصاب'})` : 'الحضور غير مسجّل بعد'}</b></div>
    <div class="qbar ${!m.present ? 'empty' : q ? '' : 'bad'}"><i style="width:${pct}%"></i></div>
    <div class="gh-acts">
      <button class="btn sm gold" data-act="prtMinutes">🖨️ محضر الاجتماع</button>
      <a class="btn sm" href="#/boardvote/${m.id}" style="text-decoration:none">🗳️ التصويت الإلكتروني</a>
      <button class="btn sm" data-act="prtAttend">🖨️ كشف الحضور والتوقيع</button>
      ${!m.attendance.length ? '<button class="btn sm" data-act="prtAttendBlank">🖨️ كشف توقيع فارغ</button>' : ''}
      ${m.status !== MEET_PENDING ? '<button class="btn sm" data-act="prtAllow">🖨️ كشف صرف البدلات</button>' : ''}
      ${g.canManage ? '<button class="btn sm" data-act="meetEdit">✏️ تعديل شامل</button>' : ''}
    </div>
  </div>

  <div class="alw-card">
    <div class="row" style="align-items:center;gap:8px">
      <b style="font-size:16px;color:var(--brand)">💼 بدل حضور الجلسة</b><span class="sp"></span>
      ${m.status === MEET_PENDING ? '<span class="pill warn">⏳ البدل معلّق حتى تأكيد انعقاد الاجتماع</span>' : alw.paid ? `<span class="pill ok">✓ صُرف البدل${alw.cheque_no ? ' — شيك ' + esc(alw.cheque_no) : ''} (${dt(alw.settle_date)})</span>`
                 : m.present ? '<span class="pill warn">⏳ محسوب وجاهز للصرف في التسوية</span>' : '<span class="pill">سجّل الحضور لحساب البدل</span>'}
    </div>
    <div class="alw-stats">
      <div class="alw-stat"><small>فئة البدل للعضو الحاضر</small><b>${money(alw.rate)}</b></div>
      <div class="alw-stat"><small>الحاضرون المستحقون</small><b>${numAr(m.present || 0)} عضو</b></div>
      <div class="alw-stat"><small>إجمالي بدل الجلسة</small><b>${money(alw.total)}</b></div>
    </div>
    ${presentList.length ? (() => { const abs = sortBoard((m.attendance || []).filter(a => a.status !== 'حاضر')), miss = Math.max(0, (+m.seats || 0) - (m.attendance || []).length);
      return !abs.length && !miss ? `<div class="alw-all">✅ حضر الجميع <small>(${numAr(presentList.length)} ${presentList.length > 10 ? 'عضواً' : 'أعضاء'} — لكل منهم ${money(alw.rate)})</small></div>`
        : `<div class="alw-all part">👥 حضر ${numAr(presentList.length)} من ${numAr(presentList.length + abs.length + miss)} — <span>لم يحضر:</span></div>
          <div class="mchips">${abs.map(a => `<span class="mchip abs"><b${gridPP(a)}>${esc(a.full_name)}</b><small class="muted">${esc(a.role || '')}</small><i>${esc(a.status || 'غائب')}</i></span>`).join('')}${miss ? `<span class="mchip abs"><b>${numAr(miss)} غير مسجّل حضوره</b></span>` : ''}</div>`; })() : ''}
    <div class="row" style="margin-top:10px;gap:8px">
      ${m.status !== MEET_PENDING ? '<button class="btn sm sec" data-act="prtAllow">🖨️ طباعة كشف البدلات للتوقيع</button>' : ''}
      ${alw.paid && alw.cheque_id ? `<a class="btn sm sec" href="#/cheque/${alw.cheque_id}" style="text-decoration:none">🧾 فتح شيك التسوية</a>`
        : !alw.paid && m.present && can('treasury.settlement') ? '<a class="btn sm gold" href="#/settlements" style="text-decoration:none">💰 إدراج البدل في تسوية عهدة</a>' : ''}
    </div>
  </div>

  ${(m.agenda || []).length ? `<div class="card"><h2>📋 جدول الأعمال</h2><ol style="margin:6px 0;padding-inline-start:20px">${m.agenda.map(a => `<li style="margin-bottom:4px">${esc(a)}</li>`).join('')}</ol></div>` : ''}

  <div class="card">
    <div class="row" style="align-items:center;margin-bottom:8px">
      <h2 style="margin:0">⚖️ القرارات الصادرة (${numAr(m.decisions.length)})</h2><span class="sp"></span>
      <small class="muted">اضغط على أي قرار لمتابعة تنفيذه ومرفقاته وشيكاته</small></div>
    ${m.decisions.map(d => decisionCardHTML(d, false)).join('') || '<div class="empty">لا قرارات مسجّلة لهذه الجلسة</div>'}
  </div>

  <div class="card">
    <div class="row" style="align-items:center;margin-bottom:8px">
      <h2 style="margin:0">👥 سجل الحضور (${numAr(m.attendance.length)})</h2><span class="sp"></span>
      ${g.canManage && m.attendance.length ? `<button class="btn sm sec" data-act="toggleQuickAtt">${S.quickAttOpen ? 'إلغاء' : '✏️ تعديل سريع للحضور'}</button>` : ''}
    </div>
    ${showQuickAtt ? `<div class="form-sec" id="qattBox" data-seats="${(m.board || []).length}">
        <div class="form-sec-hd"><span id="qattStat">حدد حالة كل عضو مجلس بنقرة واحدة:</span>
          <button class="btn sm sec" type="button" data-act="attAllPresent">✓ تحديد الكل حاضر</button></div>
        ${attSegRows(sortBoard(m.board || []), attMap)}
        <div class="acts" style="margin-top:8px"><button class="btn" type="button" data-act="saveQuickAtt">💾 حفظ كشف الحضور وحساب البدل</button></div>
      </div>`
      : sortBoard(m.attendance || []).map(a => `<div class="kv"><span><b${gridPP(a)}>${esc(a.full_name)}</b> <small class="muted">· ${esc(a.role || '')}</small></span>
          <span class="pill ${a.status === 'حاضر' ? 'ok' : a.status === 'غائب' ? 'bad' : 'warn'}">${esc(a.status)}</span></div>`).join('') || '<div class="empty">الحضور غير مسجّل</div>'}
  </div>
  ${docsBox('meeting', m.id, '📎 محضر الاجتماع الموقّع ومستنداته')}`;
}
function decisionsView() {
  const items = S.decisions || [], f = S.decF || {}, sm = S.decSummary || {};
  const kpi = (i, v, l, cls = '') => `<div class="kpi ${cls}"><i>${i}</i><div><b>${v}</b><small>${l}</small></div></div>`;
  const chipKey = f.alert ? 'al:' + f.alert : f.exec_status ? 'ex:' + f.exec_status : 'all';
  return govTabs('#/decisions') + `<div class="kpis">
      ${kpi('⚖️', numAr(sm.total || items.length), 'إجمالي القرارات المعتمدة')}
      ${kpi('✅', numAr(sm.executed || 0), 'قرارات منفّذة', 'ok')}
      ${kpi('⏳', numAr((sm.in_progress || 0) + (sm.not_started || 0)), 'قيد التنفيذ أو لم تبدأ', (sm.in_progress || sm.not_started) ? 'warn' : 'ok')}
      ${kpi('💰', money(sm.total_spent || 0), `منصرف فعلي (من سقوف ${money(sm.total_ceiling || 0)})`, (sm.exceeded || 0) > 0 ? 'bad' : 'ok')}</div>
    ${(sm.overdue || 0) > 0 || (sm.exceeded || 0) > 0 ? `<div class="alert bad" style="margin-bottom:12px">
      تنبيه رقابي: ${sm.overdue ? `<b>${numAr(sm.overdue)}</b> قرار متأخر عن موعد تنفيذه` : ''}${sm.overdue && sm.exceeded ? ' · ' : ''}${sm.exceeded ? `<b>${numAr(sm.exceeded)}</b> قرار تجاوز المنصرف عليه سقفه المعتمد` : ''} — اضغط الفلتر بالأسفل للمراجعة.</div>` : ''}
    <div class="card">
      <form id="df" class="row" style="gap:8px">
        <input class="input" style="flex:2;min-width:150px" name="q" value="${esc(f.q || '')}" placeholder="🔎 ابحث في نص القرار، رقمه (مثل 31/3)، أو اسم المسئول…">
        <select class="input" style="flex:1;min-width:120px" name="category"><option value="">كل الفئات</option>${options(DEC_CATS, f.category, false)}</select>
        <button class="btn">بحث</button>
        <button class="btn sec" type="button" data-act="decExecRep">🖨️ تقرير متابعة القرارات</button></form>
      <div class="fchips">
        ${[['all', `الكل (${numAr(sm.total || items.length)})`],
           ['ex:قيد التنفيذ', `⚙️ قيد التنفيذ (${numAr(sm.in_progress || 0)})`],
           ['ex:لم يبدأ', `📌 لم يبدأ (${numAr(sm.not_started || 0)})`],
           ['ex:منفّذ', `✅ منفّذ (${numAr(sm.executed || 0)})`],
           ['al:exceeded', `⚠️ تجاوز السقف (${numAr(sm.exceeded || 0)})`],
           ['al:overdue', `⏰ متأخر (${numAr(sm.overdue || 0)})`],
           ['ex:لا يتطلب تنفيذ', `➖ إجرائي (${numAr(sm.no_exec || 0)})`]]
          .map(([k, l]) => `<button type="button" class="fchip ${chipKey === k ? 'on' : ''}" data-dfchip="${k}">${l}</button>`).join('')}
      </div></div>
    <div>${items.map(d => decisionCardHTML(d, true)).join('') || '<div class="card empty">لا قرارات مطابقة للبحث</div>'}</div>`;
}
function termForm(t = {}) {
  return `<h3>${t.id ? 'تعديل الدورة' : 'دورة جديدة'}</h3><form id="tf">
    <label class="f"><span>اسم الدورة</span><input class="input" name="title" value="${esc(t.title)}" required></label>
    <div class="grid2"><label class="f"><span>رقم الدورة</span><input class="input" name="term_no" inputmode="numeric" value="${esc(t.term_no)}"></label>
      <label class="f"><span>تاريخ الانتخاب</span><input class="input" type="date" name="election_date" value="${esc(t.election_date)}"></label></div>
    <div class="grid2"><label class="f"><span>البداية</span><input class="input" type="date" name="start_date" value="${esc(t.start_date)}" required></label>
      <label class="f"><span>النهاية</span><input class="input" type="date" name="end_date" value="${esc(t.end_date)}"></label></div>
    <div class="grid2"><label class="f"><span>قرار الاعتماد</span><input class="input" name="approval_ref" value="${esc(t.approval_ref)}"></label>
      <label class="f"><span>تاريخ الاعتماد</span><input class="input" type="date" name="approval_date" value="${esc(t.approval_date)}"></label></div>
    <div class="grid2"><label class="f"><span>المقاعد المستهدفة</span><input class="input" name="target_seats" inputmode="numeric" value="${esc(t.target_seats)}"></label>
      <label class="f"><span>الرصيد الافتتاحي</span><input class="input" name="opening_balance" inputmode="decimal" value="${esc(t.opening_balance)}"></label></div>
    <label class="f"><span>الحالة</span><select class="input" name="status">${options(['مخططة', 'جارية', 'منتهية'], t.status || 'جارية', false)}</select></label>
    <div id="ferr"></div><div class="acts"><button class="btn" type="submit">حفظ</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`;
}
function seatAddForm() {
  return `<h3>إضافة مقعد</h3><form id="saf">
    <label class="f"><span>الرقم الوظيفي للعضو</span><input class="input" name="jobId" inputmode="numeric" required></label>
    <label class="f"><span>المنصب</span><select class="input" name="role">${options(ROLES, 'عضو مجلس إدارة', false)}</select></label>
    <div class="grid2"><label class="f"><span>من تاريخ</span><input class="input" type="date" name="fromDate" required></label>
      <label class="f"><span>طريقة الشغل</span><select class="input" name="joinMethod">${options(['انتخاب', 'تصعيد', 'تعيين', 'توزيع مناصب'], 'انتخاب', false)}</select></label></div>
    <label class="f"><span>رقم القرار</span><input class="input" name="decisionRef"></label>
    <div id="ferr"></div><div class="acts"><button class="btn" type="submit">إضافة</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`;
}
function seatEndForm(s) {
  return `<h3>${esc(s.full_name)} — ${esc(s.role)}</h3><form id="sef">
    <div class="grid2"><label class="f"><span>تاريخ الانتهاء</span><input class="input" type="date" name="toDate" required></label>
      <label class="f"><span>رقم القرار</span><input class="input" name="decisionRef"></label></div>
    <label class="f"><span>السبب</span><select class="input" name="reason" required>${options(['إعادة توزيع المناصب', 'استقالة من المجلس', 'معاش', 'وفاة', 'إسقاط عضوية', 'انتهاء الدورة', 'أخرى'])}</select></label>
    <label class="f"><span>يكمل بمنصب جديد؟ (اختياري — يبدأ من اليوم التالي)</span><select class="input" name="newRole">${options(ROLES)}</select></label>
    <div id="ferr"></div><div class="acts"><button class="btn" type="submit">تأكيد</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`;
}
const decRow = (d, i) => `<div class="card" style="box-shadow:none;border:1px solid var(--line);border-inline-start:4px solid var(--brand2);padding:10px;margin-bottom:8px" data-dec>
      <div class="row" style="align-items:center;margin-bottom:6px"><span class="dec-no">قرار #${numAr(i + 1)}</span><span class="sp"></span>
        <select class="input" style="width:auto;padding:4px 8px" name="d_status">${options(['معتمد', 'مرفوض', 'مؤجل', 'ملغى'], d.status || 'معتمد', false)}</select></div>
      <label class="f"><span>منطوق القرار</span><textarea class="input" name="d_text" rows="2" placeholder="اكتب نص القرار بوضوح…">${esc(d.text)}</textarea></label>
      <div class="grid2"><label class="f"><span>الفئة</span><select class="input" name="d_category">${options(DEC_CATS, d.category || 'إداري', false)}</select></label>
        <label class="f"><span>السقف المالي المعتمد (إن وُجد)</span><input class="input" name="d_amount" inputmode="decimal" value="${esc(d.amount)}" placeholder="0.00"></label></div>
      <div class="grid2"><label class="f"><span>التصويت (موافق / معترض / ممتنع)</span><div class="row" style="gap:4px">
        <input class="input" style="flex:1" name="d_for" inputmode="numeric" value="${esc(d.votes_for)}" placeholder="موافق">
        <input class="input" style="flex:1" name="d_against" inputmode="numeric" value="${esc(d.votes_against)}" placeholder="معترض">
        <input class="input" style="flex:1" name="d_abstain" inputmode="numeric" value="${esc(d.votes_abstain)}" placeholder="ممتنع"></div></label>
        <label class="f"><span>حالة التنفيذ</span><select class="input" name="d_exec">${options(EXEC_STATES, d.exec_status || 'لم يبدأ', false)}</select></label></div>
      <div class="grid2"><label class="f"><span>المسئول عن التنفيذ (اختياري)</span><input class="input" name="d_assignee" value="${esc(d.assignee_name || d.assignee_display || '')}" placeholder="مثلاً: أمين الصندوق"></label>
        <label class="f"><span>موعد التنفيذ المستهدف</span><input class="input" type="date" name="d_due" value="${esc(d.due_date || '')}"></label></div></div>`;
function meetingForm(m) {
  const board = sortBoard((m && m.board && m.board.length) ? m.board : boardOnDate(m && m.meeting_date));
  const att = {}; ((m && m.attendance) || []).forEach(a => (att[a.person_id] = a.status));
  const decs = (m && m.decisions && m.decisions.length) ? m.decisions : [{}];
  return `<h3>${m && m.id ? '✏️ تعديل بيانات ومحضر الجلسة' : '🗓️ تسجيل جلسة مجلس إدارة جديدة'}</h3><form id="mtf">
    <div class="form-sec">
      <div class="form-sec-hd"><span>📌 أولاً: بيانات الانعقاد وجدول الأعمال</span></div>
      <label class="f"><span>عنوان الجلسة</span><input class="input" name="title" value="${esc(m && m.title)}" required placeholder="مثلاً: الاجتماع الدوري رقم 32"></label>
      <div class="grid2"><label class="f"><span>تاريخ الانعقاد</span><input class="input" type="date" name="meeting_date" value="${esc(m && m.meeting_date)}" required></label>
        <label class="f"><span>نوع الاجتماع</span><select class="input" name="kind">${options(['عادي', 'طارئ', 'سنوي', 'جمعية عمومية'], (m && m.kind) || 'عادي', false)}</select></label></div>
      <div class="grid2"><label class="f"><span>وقت الانعقاد</span><input class="input" name="meeting_time" value="${esc(m && m.meeting_time)}" placeholder="مثلاً: 5:00 مساءً"></label>
        <label class="f"><span>مقر الانعقاد</span><input class="input" name="venue" value="${esc((m && m.venue) || 'مقر اللجنة النقابية')}"></label></div>
      <label class="f"><span>جدول الأعمال (اكتب كل بند في سطر مستقل)</span><textarea class="input" name="agenda" rows="3" placeholder="1- التصديق على محضر الجلسة السابقة&#10;2- مناقشة طلبات المنح والأنشطة">${esc(((m && m.agenda) || []).join('\n'))}</textarea></label>
    </div>
    <div class="form-sec" data-seats="${board.length}">
      <div class="form-sec-hd"><span id="mtfQuorum">👥 ثانياً: سجل الحضور والنصاب</span>
        <button class="btn sm sec" type="button" data-act="attAllPresent">✓ الكل حاضر</button></div>
      ${attSegRows(board, att)}
    </div>
    <div class="form-sec">
      <div class="form-sec-hd"><span>⚖️ ثالثاً: القرارات الصادرة والتصويت</span>
        <button class="btn sm sec" type="button" data-act="decAdd">+ إضافة قرار</button></div>
      <div id="decs">${decs.map(decRow).join('')}</div>
    </div>
    <div id="ferr"></div><div class="acts"><button class="btn" type="submit">💾 حفظ الجلسة والمحضر</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`;
}
// ───────── الأنشطة والرحلات ─────────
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
        ${mgr ? '<button class="btn sm sec" data-act="actBooksTerm">📚 نشاط ترم كتب</button><button class="btn sm" data-act="actNew">+ نشاط جديد</button>' : ''}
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
const ACT_MON = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
function actCard(a) {
  const stCls = st => st === 'الحجز مفتوح' ? 'ok' : st === 'ملغى' ? 'bad' : st === 'مسودة' ? 'warn' : '';
  const past = actIsPast(a), used = Math.max((+a.capacity || 0) - (+a.seatsLeft || 0), 0), d = String(a.start_date || '');
  const pct = +a.capacity ? Math.min(100, Math.round(used / a.capacity * 100)) : 0;
  const pill = a.myStatus ? bkPill(past && a.myStatus !== 'ملغى' ? 'شاركت ✓' : a.myStatus) : `<span class="pill ${stCls(a.status)}">${esc(past ? (a.status === 'مغلق' ? 'تم التنفيذ' : a.status) : a.status)}</span>`;
  return `<div class="card act-card ac2${past ? ' past' : ''}" data-trip="${a.id}">
      <div class="ac2-top"><div class="ac2-day"><b>${+d.slice(8, 10) || ''}</b><span dir="ltr">${d.slice(0, 4)}/${d.slice(5, 7)}</span></div>
        <div class="ac2-ttl"><h3>${esc(a.title)}</h3><small>${['📅 ' + dt(a.start_date), a.location ? '📍 ' + esc(a.location) : '', esc(a.kind || '')].filter(Boolean).join(' · ')}</small></div>${pill}</div>
      <div class="ac2-ft">${past ? `<span class="ac2-chip">👥 ${numAr(used)} مشارك</span>${a.decision && govVis() ? `<span class="ac2-chip">📜 قرار ${esc(a.decision.decision_no)}</span>` : ''}`
        : `${a.memberPrice != null ? `<span class="ac2-chip ok">💳 للعضو من ${moneyM(a.memberPrice)}</span>` : ''}${a.decision && govVis() ? `<span class="ac2-chip">📜 قرار ${esc(a.decision.decision_no)}</span>` : ''}
          <div class="ac2-seat"><div><span>المقاعد المتاحة</span><b>${numAr(a.seatsLeft)} / ${numAr(a.capacity)}</b></div><i><em style="width:${pct}%"></em></i></div>`}<span class="ac2-go">التفاصيل ‹</span></div></div>`;
}
// ملخص تقييمات المشاركين (بلا أسماء)
function fbAdminCard(s) {
  if (!s || !+s.count) return s && ['انتهى', 'مغلق'].includes((S.trip || {}).status) ? '<div class="card"><h2>⭐ تقييم المشاركين</h2><div class="empty">لا تقييمات بعد</div></div>' : '';
  const mx = Math.max(...s.dist, 1);
  return `<div class="card"><h2>⭐ تقييم المشاركين <span class="pill ok">${numAr(s.avg)} / ٥</span><span class="sp"></span><small class="muted">${numAr(s.count)} من ${numAr(s.participants)} مشارك</small></h2>
    <div class="fb-dist">${[5, 4, 3, 2, 1].map(n => `<span>${numAr(n)} ★</span><div><div class="fb-bar" style="width:${Math.round(100 * s.dist[n - 1] / mx)}%"></div></div><span>${numAr(s.dist[n - 1])}</span>`).join('')}</div>
    ${(s.comments || []).length ? `<details style="margin-top:8px"><summary>💬 التعليقات (${numAr(s.comments.length)})</summary>${s.comments.map(c => `<div class="fb-cm"><b>${'★'.repeat(c.rating)}</b> ${esc(c.comment)} <small class="muted">${dt(String(c.at).slice(0, 10))}</small></div>`).join('')}</details>` : ''}</div>`;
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
  const pax = (b, p) => `<span class="act-pax${isMem(p) ? ' m' : isComp(p) ? ' c' : ' f'}${famPh(p) ? ' ph' : ''}"${isMem(p) ? gridPP(b) : ''}>${esc(p.full_name)}<small>${esc(p.relation || '')}${p.seat_no ? ' · كرسي ' + p.seat_no : ''} · ${money(p.price)}${p.notes ? ' · 🎫 ' + esc(p.notes) : ''}</small>${!lock && !isMem(p) && b.status !== 'ملغى' ? `<button type="button" class="act-x" data-act="bkCompDel" data-id="${b.id}" data-seq="${p.seq}" title="حذف">×</button>` : ''}</span>`;
  const tot = items.reduce((t, b) => (t.n += (b.people || []).length, t.req += +b.total || 0, t.paid += +b.paid || 0, t.sub += +b.subsidy || 0, t), { n: 0, req: 0, paid: 0, sub: 0 });
  const rows = items.map((b, i) => `<tr class="act-row" data-act="bkToggle" data-id="${b.id}">
      <td class="c">${i + 1}</td><td><b${gridPP(b.person)}>${esc(b.person.full_name)}</b><div class="muted" style="font-size:11.5px">${esc(b.person.job_id || '')} · <span class="dt">${esc(b.booking_no)}</span></div></td>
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
    <div class="act-sups">${a.supervisors.map(x => `<div class="act-sup"><b${gridPP(x)}>${esc(x.full_name)}</b><small>${esc(x.task)} · إعفاء ${x.self_exempt_pct}%${x.decision_ref ? ' · ' + esc(x.decision_ref) : ''}</small>${lock ? '' : `<button class="act-x" type="button" data-act="actSupDel" data-pid="${x.person_id}" title="إزالة">×</button>`}</div>`).join('')}</div></div>` : ''}
  ${invs.length ? `<div class="card"><h2>🎖️ المدعوون (${invs.length}) <small class="muted">بدون تحمل أو ميزة</small><span class="sp"></span>${lock ? '' : '<button class="btn sm sec" type="button" data-act="actInvAdd">+ مدعو</button>'}</h2>${invs.map(iv => `<div class="kv" style="display:flex;align-items:center;gap:8px"><div style="flex:1"><b${gridPP(iv)}>${esc(iv.full_name)}</b> <span class="pill">${esc(iv.job_title)}</span>${iv.organization ? ` <small class="muted">· ${esc(iv.organization)}</small>` : ''}</div>${lock ? '' : `<button class="btn sm bad" style="padding:2px 8px" type="button" data-act="actInvDel" data-id="${iv.id}">×</button>`}</div>`).join('')}</div>` : ''}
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
    status: 'محصّل ' + money(r.total), statusCls: 'ok',
    sigCols: s => [['المستلم (أمين الصندوق)', s.treasurer || ''], ['رئيس اللجنة النقابية', s.chair]] });
}
const isArchiveAct = a => !!(a && String(a.description || '').includes('[أرشيفي]'));
const stripArchTag = s => String(s || '').replace(/\s*\[أرشيفي\]\s*/g, '').trim();
const ACT_KIND_CFG = {
  'رحلة يوم واحد': {
    icon: '🚌', sec1: 'بيانات الرحلة والموعد', startLbl: 'تاريخ الرحلة', hasEnd: false, locLbl: 'وجهة الرحلة',
    capLbl: 'عدد مقاعد الأتوبيس', showComp: true, showSeat: true, seatLbl: 'مقعد', showCancel: true,
    prTitle: 'جدول أسعار الرحلة', descLbl: 'الوصف', progLbl: 'خط السير والبرنامج',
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
    prTitle: 'جدول أسعار الإقامة والانتقال', descLbl: 'تفاصيل الفندق والوجبات', progLbl: 'برنامج الرحلة اليومي',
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
    prTitle: 'جدول أسعار الوجبات', descLbl: 'قائمة الإفطار والضيافة', progLbl: 'فقرات الحفل',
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
    prTitle: 'جدول أسعار الوحدات', descLbl: 'مواصفات الشاليهات والقرية', progLbl: 'مواعيد التسليم والاستلام',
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
    prTitle: 'جدول مستويات الغرف والأسعار', descLbl: 'فنادق مكة والمدينة والانتقالات', progLbl: 'برنامج الرحلة والمزارات',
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
        <label class="f" style="margin:0"><span>مبلغ شيك الدعم</span><input class="input" name="support_amount" id="acfSupAmt" inputmode="decimal" value="${esc(a.support_amount || '')}" placeholder="0" ${a.no_fund ? 'disabled' : ''}></label>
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
function grantsAdminView() {
  const c = S.grtCounts || {}, f = S.grtF || {};
  const allRates = (S.grtTypes || []).flatMap(t => (t.rates || []).map(r => ({ ...r, type_name: t.name, type_code: t.code })));
  return `${grtAdmTabs('')}<div class="subtabs">${[['', '📂 المفتوحة'], ['مقدَّم', '🆕 جديد'], ['ناقص مستندات', '⚠️ ناقص مستندات'], ['مستوفى', '📋 جاهز للاعتماد'], ['معتمد', '🧾 معتمد للصرف'], ['مصروف', '✅ مصروف'], ['مرفوض', '✕ مرفوض']]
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
        <div class="row" style="gap:8px;align-items:center"><b style="color:var(--brand)">${money(r.amount)}</b>
          <button class="btn sm bad" data-grtdel="${r.id}" title="حذف هذه الفئة">🗑️</button></div>
      </div>`).join('') || '<div class="empty">لا فئات مسجّلة</div>'}
    </div>` : ''}`;
}

// ───────── الأجهزة (خدمة إعلان وحجز فقط — التقسيط والسداد مع المورد) ─────────
function devAdminView() {
  const f = S.devOffer;
  return pjAdmin()+`<div class="card"><button class="btn sec" data-act="devNew">+ عرض بالنظام السابق</button></div>
    ${(S.devOffers || []).filter(o=>!Pilgrimage.read(o)).map(o => `<div class="card" ${f && f.id === o.id ? 'style="outline:2px solid var(--brand)"' : ''}><h2>🛒 ${esc(o.title)}<span class="sp"></span><span class="pill">${esc(o.status)}</span></h2>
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
    <div class="grid2"><label class="f"><span>النوع</span><select class="input" name="category">${options(['عمرة', 'حج'], o.category || 'عمرة', false)}</select></label>
      <label class="f"><span>العنوان</span><input class="input" name="title" value="${esc(o.title)}" required></label></div>
    <div class="grid2"><label class="f"><span>المورد / شركة السياحة</span><input class="input" name="supplier" value="${esc(o.supplier)}" required></label>
      <label class="f"><span>التواصل</span><input class="input" name="contact" value="${esc(o.contact)}"></label></div>
    <label class="f"><span>آخر موعد للحجز</span><input class="input" type="date" name="order_close" value="${esc(o.order_close || '')}"></label>
    <label class="f"><span>تفاصيل/شروط العرض</span><textarea class="input" name="notes" rows="2">${esc(o.notes)}</textarea></label>
    <label class="f"><span>الأصناف/الباقات — سطر لكل واحد: الاسم | السعر | سعر السوق | أقصى شهور تقسيط | الكمية أو المقاعد | التفاصيل</span>
      <textarea class="input" name="items" rows="4" placeholder="ثنائي | 59250 | | 12 | |">${esc(il)}</textarea></label>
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
  const m = r.members, b = r.benefits, f = r.finance, num = v => Number(v || 0).toLocaleString('ar-EG', { useGrouping: false });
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
// المستفيدون من بند واحد (BEN_CAT_PEOPLE): نافذة بقائمة مرتبة بالإجمالي وبحث ذكي، والضغط على الاسم يفتح ملف العضو، وطباعة/PDF رسمية
async function benCatOpen(kind, category) {
  const yr = S.benRep && S.benRep.year || null, key = [yr, kind, category].join('|');
  if (!S.benCat || S.benCat.key !== key) {
    openModal(`<h3>${KIND_ICON[kind] || '📊'} ${esc(category)}</h3><div class="spin"></div>`, null, 'bc-modal');
    const r = await call('BEN_CAT_PEOPLE', { year: yr, kind, category });
    if (!r.success) { closeModal(); return toast(r.message, true); }
    S.benCat = { key, kind, category, year: yr, people: r.people || [], q: '' };
  }
  benCatPaint();
}
function benCatRows() { const c = S.benCat; return srchFilter(c.people, c.q, x => [x.full_name, x.job_id, x.workplace].join(' ')); }
function benCatPaint() {
  const c = S.benCat, all = c.people, tot = all.reduce((t, x) => t + (+x.total || 0), 0);
  PP_BACK = benCatPaint;
  openModal(`<h3>${KIND_ICON[c.kind] || '📊'} ${esc(c.category)}${c.year ? ' — ' + numAr(c.year) : ''}</h3>
    <div class="bc-sum"><div><b>${numAr(all.length)}</b><small>مستفيد</small></div><div><b>${money(tot)}</b><small>الإجمالي</small></div><div><b>${money(all.length ? tot / all.length : 0)}</b><small>متوسط المستفيد</small></div></div>
    <div class="bc-tools"><div class="gsrch"><input class="input" id="bcQ" placeholder="🔎 بحث ذكي بالاسم أو الرقم الوظيفي…" value="${esc(c.q)}"></div>
      <button class="btn gold" type="button" id="bcPrt">🖨️ طباعة / PDF</button><button class="btn sec" type="button" id="bcXls">⬇️ Excel</button></div>
    <div class="bc-list" id="bcList"></div>`, m => {
    const q = m.querySelector('#bcQ'), list = m.querySelector('#bcList');
    const draw = () => { const rows = benCatRows();
      list.innerHTML = rows.length ? rows.map((x, i) => `<div class="bc-row" data-pp="${esc(x.person_id)}"><span class="bc-n">${numAr(i + 1)}</span>
          <div class="bc-nm"><b${gridPP(x)}>${esc(x.full_name)}</b><small><span class="mono">${esc(x.job_id || '—')}</span> · ${esc(x.workplace || '—')} · ${numAr(x.n)} ${+x.n === 1 ? 'مرة' : 'مرات'}</small></div>
          <b class="bc-am">${money(x.total)}</b></div>`).join('')
        : '<div class="empty">لا نتائج مطابقة</div>'; };
    let tm; q.oninput = () => { clearTimeout(tm); tm = setTimeout(() => { c.q = q.value.trim(); draw(); }, 180); };
    m.querySelector('#bcPrt').onclick = () => { PP_BACK = null; printDoc(benCatReportHTML()); };
    m.querySelector('#bcXls').onclick = () => xlsxDownload('benefit-' + c.category, c.category, ['م', 'الاسم', 'الرقم الوظيفي', 'جهة العمل', 'الحالة', 'عدد المرات', 'الإجمالي'],
      benCatRows().map((x, i) => [i + 1, x.full_name, x.job_id || '', x.workplace || '', x.state || '', +x.n || 0, +x.total || 0]), 'المستفيدون من ' + c.category + (c.year ? ' — ' + c.year : ''));
    draw();
  }, 'bc-modal pp-backable');
}
function benCatReportHTML() {
  const c = S.benCat, rows = benCatRows(), tot = rows.reduce((t, x) => t + (+x.total || 0), 0), yrLbl = c.year ? 'سنة ' + c.year : 'شامل كافة السنوات';
  return erpDoc({
    kind: 'كشف المستفيدين من بند', code: 'BEN-CAT', refLbl: 'النطاق الزمني', refNo: c.year || 'ALL',
    title: `كشف المستفيدين من بند «${esc(c.category)}» (${esc(yrLbl)})`,
    sub: c.q ? `نتيجة البحث: ${esc(c.q)}` : 'بيان بأسماء الأعضاء المستفيدين وقيمة ما حصل عليه كل منهم — مرتب بالإجمالي',
    status: `${numAr(rows.length)} مستفيد`, statusCls: 'ok',
    body: edMoney(tot, `إجمالي قيمة بند «${esc(c.category)}» (${esc(yrLbl)})`) + `<table class="ed-tbl"><thead><tr><th class="c" style="width:36px">م</th><th>الاسم</th><th class="c">الرقم الوظيفي</th><th>جهة العمل</th><th class="c">عدد المرات</th><th class="n">الإجمالي</th></tr></thead><tbody>
      ${rows.map((x, i) => `<tr><td class="c">${numAr(i + 1)}</td><td class="nm"><b${gridPP(x)}>${esc(x.full_name)}</b></td><td class="c">${esc(x.job_id || '—')}</td><td>${esc(x.workplace || '—')}</td><td class="c">${numAr(x.n)}</td><td class="n"><b>${money(x.total)}</b></td></tr>`).join('')}
</tbody><tfoot><tr><th colspan="5">الإجمالي (${numAr(rows.length)} مستفيد)</th><th class="n">${money(tot)}</th></tr></tfoot></table>`
  });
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
      <div class="tile"><i>🎁</i><b>${money(r.total)}</b><small>إجمالي المزايا</small></div>
      <div class="tile"><i>👥</i><b>${numAr(r.beneficiaries)}</b><small>عدد المستفيدين</small></div>
      <div class="tile"><i>📊</i><b>${r.beneficiaries ? money((+r.total || 0) / r.beneficiaries) : '٠٫٠٠'}</b><small>متوسط نصيب المستفيد</small></div>
    </div>
    <div class="ben-rep-grid">
      <div class="card" style="margin:0"><h2>📊 التوزيع حسب البند <small class="muted" style="font-size:12px;font-weight:500">· اضغط البند لعرض المستفيدين</small></h2>${cats.map(c => {
        const pct = Math.max(3, Math.round(((+c.total || 0) / maxCat) * 100));
        return `<div class="ben-cat-row ben-cat-go" data-act="benCat" data-k="${esc(c.kind || '')}" data-c="${esc(c.category || '')}" title="عرض المستفيدين من هذا البند"><div style="flex:1;min-width:0">
          <div class="row" style="justify-content:space-between;gap:8px"><b>${KIND_ICON[c.kind] || '•'} ${esc(c.category)} <small class="muted">(${numAr(c.people)} مستفيد)</small></b><b style="white-space:nowrap">${money(c.total)} <span class="ben-cat-ar">‹</span></b></div>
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
          <div><b${gridPP(b)}>${esc(b.full_name)}</b><div class="muted" style="font-size:12px">${esc(b.role || 'عضو مجلس إدارة سابق')}</div></div>
          <div class="top-ben-amt">${money(b.total)}</div>
        </div>
        <div class="brd-ben-chips">${Object.entries(b.byKind || {}).map(([k, v]) => `<span>${KIND_ICON[k] || '•'} ${esc(k)}: <b>${money(v)}</b></span>`).join('')}</div>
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
            <div class="top-ben-name"><b${gridPP(t)}>${esc(t.full_name)}</b>${t.job_id ? `<span class="m-job-pill">${esc(t.job_id)}</span>` : ''}</div>
            <div class="ben-cat-bar" style="margin-top:6px"><i style="width:${pct}%"></i></div>
          </div>
          <div class="top-ben-amt">${money(t.total)}</div>
        </div>`;
      }).join('') || '<div class="empty">لا بيانات</div>'}</div>
    </div>
    ${grid('benppl', [
      { t: 'م', v: (x, i) => `<span class="ml-idx">${numAr((i || 0) + 1)}</span>`, raw: () => 0 },
      { t: 'الرقم الوظيفي', v: x => x.job_id ? `<span class="m-job-pill">${esc(x.job_id)}</span>` : '<span class="muted">—</span>', raw: x => jobSortNum(x.job_id), num: true },
      { t: 'الاسم', v: x => `<div class="m-nm">${esc(x.full_name)}</div>`, raw: x => x.full_name },
      { t: 'جهة العمل', v: x => esc(x.workplace || '—'), raw: x => x.workplace || '' },
      { t: 'الحالة', v: x => `<span class="pill ${x.state === 'نشط' ? 'ok' : ''}">${esc(x.state || '—')}</span>`, raw: x => x.state || '' },
      { t: 'عدد المزايا', v: x => numAr(x.n), raw: x => +x.n || 0, num: true },
      { t: 'الإجمالي', v: x => money(x.total), raw: x => +x.total || 0, num: true },
    ], r.people || [], { title: `👥 كل المستفيدين${r.year ? ' — ' + esc(r.year) : ''} (مرتب بالإجمالي)`, file: 'benefits-people', ph: '🔎 بحث ذكي بالاسم أو الرقم الوظيفي أو الجهة…', attr: x => `data-person="${x.person_id}"`, empty: 'لا مستفيدين' })}`;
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
const bmF = (v, cnt) => !v ? '<span class="bm-z">·</span>' : cnt ? `<span class="pill ok" style="padding:0 5px;font-size:11px">${v === 1 ? '✓' : '✓ ' + numAr(v)}</span>` : Number(v).toLocaleString('ar-EG', { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: false });
function bmState() { return S.bm = S.bm || { seg: 'all', q: '', wp: '', min: '', sort: 'total', dir: -1, from: '', to: '' }; }
function bmRows() {
  const st = bmState(), data = (S.bmData || []);
  let rows = data.filter(r => (st.seg === 'all' || bmSeg(r) === st.seg) && (!st.wp || r.workplace === st.wp) && (!st.min || r.total >= +st.min));
  const k = st.sort, d = st.dir;
  const keyf = r => k === 'total' ? +r.total : k === 'name' ? r.name : k === 'job' ? +r.job_id || 0 : k === 'wp' ? r.workplace || '' : bmVal(r, BM_FLAT[+k.slice(1)]);
  rows = rows.slice().sort((a, b) => { const x = keyf(a), y = keyf(b); return (typeof x === 'string' ? x.localeCompare(y, 'ar') : x - y) * d; });
  return srchFilter(rows, st.q, r => `${r.name} ${r.job_id} ${r.workplace || ''}`);   // بحث ذكي: المطابق أولاً ثم المتشابه
}
function bmTable(rows) {
  const st = bmState(), th = (key, t, cls = '', rs = '') => `<th class="${cls}" ${rs ? 'rowspan="2"' : ''} data-bms="${key}">${esc(t)}${st.sort === key ? (st.dir > 0 ? ' ▲' : ' ▼') : ''}</th>`;
  const tot = BM_FLAT.map(c => rows.reduce((a, r) => a + bmVal(r, c), 0)), grand = rows.reduce((a, r) => a + (+r.total || 0), 0);
  const gh = BM_GROUPS.map(g => `<th colspan="${g.cols.length}" class="bm-g">${esc(g.g)}</th>`).join('') + `<th class="bm-g">أخرى</th>`;
  return `<table class="bm-t"><thead><tr><th rowspan="2" class="c">م</th>${th('job', 'الرقم', '', 1)}${th('name', 'الاسم', 'bm-name', 1)}${th('wp', 'الجهة / السنترال', '', 1)}<th rowspan="2">الحالة</th>${gh}<th rowspan="2" data-bms="total" class="bm-tot">${'الإجمالي' + (st.sort === 'total' ? (st.dir > 0 ? ' ▲' : ' ▼') : '')}</th></tr>
    <tr>${BM_FLAT.map((c, i) => th('c' + i, c.t, 'n')).join('')}</tr></thead>
    <tbody>${bmPage(rows).map((r, i) => `<tr data-person="${r.person_id}"><td class="c">${numAr(bmOff() + i + 1)}</td><td>${esc(r.job_id)}</td><td class="bm-name">${esc(r.name)}</td><td>${esc(r.workplace || '')}</td><td><span class="pill ${r.state === 'نشط' ? 'ok' : ''}">${esc(r.state || '')}</span></td>${BM_FLAT.map(c => `<td class="n">${bmF(bmVal(r, c), c.cnt)}</td>`).join('')}<td class="n bm-tot"><b>${bmF(r.total)}</b></td></tr>`).join('') || `<tr><td colspan="${6 + BM_FLAT.length}" class="c">لا نتائج مطابقة</td></tr>`}</tbody>
    <tfoot><tr><td colspan="5"><b>الإجمالي (${numAr(rows.length)} عضو)</b></td>${tot.map((v, i) => `<td class="n"><b>${BM_FLAT[i].cnt ? (v ? numAr(v) + ' ' + BM_FLAT[i].cnt : '<span class="bm-z">·</span>') : bmF(v)}</b></td>`).join('')}<td class="n bm-tot"><b>${bmF(grand)}</b></td></tr></tfoot></table>${pagerHTML('bm', rows.length, bmState().page)}`;
}
// 50 عضواً في الصفحة (الإجماليات والطباعة وExcel على كل النتائج)
const bmOff = () => (bmState().page || 0) * PG_SIZE;
const bmPage = rows => { const st = bmState(); st.page = pgClamp(st.page, rows.length); return rows.slice(bmOff(), bmOff() + PG_SIZE); };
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
      <label class="bm-f bm-f2"><span>بحث ذكي</span><span class="gsrch" style="max-width:none"><input class="input" id="bmq" type="search" placeholder="الاسم / الرقم الوظيفي / الجهة" value="${esc(st.q)}"><button type="button" class="btn sm" id="bmqb">🔎 بحث</button></span></label>
      <label class="bm-f"><span>الجهة</span><select class="input" id="bmwp"><option value="">كل الجهات</option>${wps.map(w => `<option ${w === st.wp ? 'selected' : ''}>${esc(w)}</option>`).join('')}</select></label>
      <label class="bm-f"><span>حد أدنى للإجمالي</span><input class="input" id="bmmin" type="number" min="0" placeholder="0" value="${esc(st.min)}"></label>
      <label class="bm-f"><span>من تاريخ</span><input class="input" id="bmfrom" type="date" value="${esc(st.from)}"></label>
      <label class="bm-f"><span>إلى تاريخ</span><input class="input" id="bmto" type="date" value="${esc(st.to)}"></label>
      <div class="bm-f"><span>&nbsp;</span><button class="btn" data-act="bmApply" type="button">تطبيق الفترة</button></div></div>
    <div class="tiles" style="grid-template-columns:repeat(3,1fr);margin-bottom:10px"><div class="tile"><i>👥</i><b id="bmN">${numAr(rows.length)}</b><small>عدد الأعضاء</small></div>
      <div class="tile"><i>💰</i><b id="bmT">${money(grand)}</b><small>إجمالي الدعم</small></div>
      <div class="tile"><i>📈</i><b id="bmA">${rows.length ? money(grand / rows.length) : '٠٫٠٠'}</b><small>متوسط نصيب العضو</small></div></div>
    <div class="bm-scroll" id="bmbody">${bmTable(rows)}</div></div>`;
}
function benMatrixPrintHTML() {
  const rows = bmRows(), st = bmState(), seg = (BM_SEGS.find(x => x[0] === st.seg) || [])[1];
  const tot = BM_FLAT.map(c => rows.reduce((a, r) => a + bmVal(r, c), 0)), grand = rows.reduce((a, r) => a + (+r.total || 0), 0);
  const f = (v, cnt) => !v ? '·' : cnt ? (v === 1 ? '✓' : '✓ ' + numAr(v)) : Number(v).toLocaleString('ar-EG', { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: false });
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
  const st = gaState();
  const key = { job: r => +r.job_id || 0, name: r => r.full_name || '', gender: r => r.gender || '', wp: r => r.workplace || '', title: r => r.job_title || '', grade: r => r.grade || '', nid: r => r.national_id || '', ret: r => r.retirement_date || '', phone: r => r.phone || '' }[st.sort] || (r => r.full_name || '');
  // احتياط: من بلغ تاريخ معاشه لا يظهر حتى لو لم تُسجَّل حركته بعد
  const rows = (S.gaData || []).filter(r => !(r.retirement_date && r.retirement_date <= gaToday()))
    .filter(r => (!st.wp || r.workplace === st.wp) && (!st.title || r.job_title === st.title) && (!st.grade || r.grade === st.grade))
    .sort((a, b) => { const x = key(a), y = key(b); return (typeof x === 'string' ? x.localeCompare(y, 'ar') : x - y) * st.dir; });
  // بحث ذكي (همزات/تاءات/ياءات/خطأ حرف): المطابق تماماً أولاً ثم المتشابه
  return srchFilter(rows, st.q, r => `${r.full_name} ${r.job_id || ''} ${r.workplace || ''} ${r.phone || ''} ${r.national_id || ''}`);
}
function gaTable(rows) {
  const st = gaState(), arrow = k => st.sort === k ? (st.dir > 0 ? ' ▲' : ' ▼') : '';
  return `<table class="bnk-stmt-tbl ga-tbl"><thead><tr><th class="c" style="width:4%">م</th>${GA_COLS.map(([k, t, w]) => `<th data-gas="${k}" style="width:${w};cursor:pointer">${t}${arrow(k)}</th>`).join('')}</tr></thead>
    <tbody>${gaPage(rows).map((r, i) => `<tr data-person="${r.id}"><td class="c">${numAr(gaOff() + i + 1)}</td><td class="c">${esc(r.job_id || '—')}</td><td class="nm" title="${esc(r.full_name)}"><b${gridPP(r)}>${esc(r.full_name)}</b>${r.board ? ' <span class="pill warn" style="font-size:10.5px">مجلس</span>' : ''}</td><td class="c"><span class="dt">${esc(r.national_id || '—')}</span></td><td>${esc(r.workplace || '—')}</td><td>${esc(r.grade || '—')}</td><td class="c">${esc(r.gender || '—')}</td><td class="c">${r.retirement_date ? dt(r.retirement_date) : '—'}</td><td class="c"><span class="dt">${esc(gaPhones(r) || '—')}</span></td></tr>`).join('')
      || '<tr><td colspan="9" class="c">لا يوجد أعضاء مطابقون</td></tr>'}</tbody></table>${pagerHTML('ga', rows.length, gaState().page)}`;
}
// 50 عضواً في الصفحة (الإحصاء والطباعة وExcel على كل النتائج)
const gaOff = () => (gaState().page || 0) * PG_SIZE;
const gaPage = rows => { const st = gaState(); st.page = pgClamp(st.page, rows.length); return rows.slice(gaOff(), gaOff() + PG_SIZE); };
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
      <label class="f"><span>بحث ذكي</span><span class="gsrch" style="max-width:none"><input class="input" id="gaq" type="search" value="${esc(st.q)}" placeholder="الاسم / الرقم الوظيفي / القومي / السنترال / الموبايل"><button type="button" class="btn sm" id="gaqb">🔎 بحث</button></span></label>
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
      <tbody>${rows.map((r, i) => `<tr><td class="c">${numAr(i + 1)}</td><td class="c"><span dir="ltr"><b>${esc(r.job_id || '—')}</b></span></td><td class="nm"><b${gridPP(r)}>${esc(r.full_name)}</b>${r.board ? ' <small style="color:#b45309">(مجلس)</small>' : ''}</td><td class="c" style="font-family:monospace;letter-spacing:.2px"><span dir="ltr">${esc(r.national_id || '—')}</span></td><td>${esc(r.workplace || '—')}</td><td>${esc(r.grade || '—')}</td><td class="c">${esc(r.gender || '—')}</td><td class="c" style="font-family:monospace"><span dir="ltr">${esc(r.phone || '—')}</span></td></tr>`).join('')}</tbody>
      <tfoot><tr><th colspan="8">إجمالي أعضاء الجمعية العمومية بالكشف: ${numAr(rows.length)} عضو (ذكور ${numAr(g.male)} · إناث ${numAr(g.female)} · منهم ${numAr(g.board)} أعضاء مجلس)</th></tr></tfoot></table>`
  });
}
function bindGA() {
  const w = $('#gawrap'); if (!w) return; const st = gaState();
  const draw = () => { $('#gabody').innerHTML = gaTable(gaRows()); head(); };
  const refresh = () => { st.page = 0; const rows = gaRows(); $('#gabody').innerHTML = gaTable(rows); $('#gaN').textContent = numAr(rows.length); const sw = w.querySelector('.ga-stats'); if (sw) sw.outerHTML = gaStatsHTML(rows); head(); };
  const head = () => { w.querySelectorAll('[data-gas]').forEach(h => h.onclick = () => { const k = h.dataset.gas; if (st.sort === k) st.dir = -st.dir; else { st.sort = k; st.dir = 1; } refresh(); });
    w.querySelectorAll('tr[data-person]').forEach(tr => tr.ondblclick = () => { location.hash = '#/person/' + tr.dataset.person; });
    bindPager(w, 'ga', p => { st.page = p; draw(); }); };
  const gq = $('#gaq'), ggo = () => { clearTimeout(gq._t); st.q = gq.value; refresh(); };
  gq.oninput = () => { clearTimeout(gq._t); gq._t = setTimeout(ggo, 180); }; gq.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); ggo(); } }; $('#gaqb').onclick = ggo;
  $('#gawp').onchange = e => { st.wp = e.target.value; refresh(); };
  $('#gagrade').onchange = e => { st.grade = e.target.value; refresh(); };
  w.querySelector('[data-act=gaPrint]').onclick = () => printDoc(gaPrintHTML(), { landscape: false });
  w.querySelector('[data-act=gaXls]').onclick = () => xlsxDownload('general-assembly-roster', 'الجمعية العمومية', ['م', 'الرقم الوظيفي', 'الاسم', 'الرقم القومي', 'السنترال / جهة العمل', 'الدرجة', 'النوع', 'تاريخ المعاش', 'الموبايل', 'عضو مجلس'],
    gaRows().map((r, i) => [i + 1, r.job_id || '', r.full_name, r.national_id || '', r.workplace || '', r.grade || '', r.gender || '', r.retirement_date || '', r.phone || '', r.board ? 'نعم' : '']), 'كشف أعضاء الجمعية العمومية — نقابة عامة نشط');
  head();
}
function bindBM() {
  const w = $('#bmwrap'); if (!w) return; const st = bmState();
  const refresh = () => { st.page = 0; const rows = bmRows(), g = rows.reduce((a, r) => a + (+r.total || 0), 0);
    $('#bmbody').innerHTML = bmTable(rows); $('#bmN').textContent = numAr(rows.length); $('#bmT').innerHTML = money(g); $('#bmA').innerHTML = rows.length ? money(g / rows.length) : '٠٫٠٠'; bindHead(); };
  const bindHead = () => { w.querySelectorAll('[data-bms]').forEach(h => h.onclick = () => { const k = h.dataset.bms; if (st.sort === k) st.dir = -st.dir; else { st.sort = k; st.dir = k === 'name' || k === 'wp' ? 1 : -1; } refresh(); });
    w.querySelectorAll('tr[data-person]').forEach(tr => tr.ondblclick = () => { location.hash = '#/person/' + tr.dataset.person; });
    bindPager(w, 'bm', p => { st.page = p; $('#bmbody').innerHTML = bmTable(bmRows()); bindHead(); }); };
  w.querySelectorAll('[data-bmseg]').forEach(b => b.onclick = () => { st.seg = b.dataset.bmseg; w.querySelectorAll('[data-bmseg]').forEach(x => x.classList.toggle('on', x === b)); refresh(); });
  const bq = $('#bmq'), bgo = () => { clearTimeout(bq._t); st.q = bq.value; refresh(); };
  bq.oninput = () => { clearTimeout(bq._t); bq._t = setTimeout(bgo, 180); }; bq.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); bgo(); } }; $('#bmqb').onclick = bgo;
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
    ${r.rows.map(x => `<tr class="${x.status === 'ملغاة' ? 'old' : ''}"><td class="num">${esc(x.job_id || '')}</td><td class="nm"${gridPP(x)}>${esc(x.name)}</td><td>${esc(x.workplace || '')}</td><td class="num">${money(x.amount)}</td><td>${esc(x.notes || '')}</td></tr>`).join('')}</tbody></table></div>`, m => {
    const more = m.querySelector('[data-act=bdMore]'); if (more) more.onclick = () => openModal(bdForm(ev), () => bindBdForm(ev));
    const c = m.querySelector('[data-act=bdCancel]'); if (c) c.onclick = async () => { const reason = prompt('سبب إلغاء التوزيع كله (يُلغى من سجلات كل المستفيدين):'); if (!reason) return;
      const x = await call('BEN_DIST_CANCEL', { id: ev.id, reason }); if (!x.success) return toast(x.message, true); closeModal(); toast('أُلغي التوزيع'); render(); };
  });
}
// ───────── إدارة منحة الشركة (#/grantsadmin/company — migration 274): المسئولون عن الصرف + القواعد + متابعة الطلبات ─────────
const grtAdmTabs = on => `<div class="subtabs">${[['', '🤝 منح النقابة'], ['company', '🏢 منحة الشركة']].map(([k, t]) => `<button type="button" data-goto="#/grantsadmin${k ? '/' + k : ''}" class="${on === k ? 'on' : ''}">${t}</button>`).join('')}</div>`;
const CO_LIVE = ['قيد التجهيز', 'جاهز للتقديم', 'مقدَّم للشركة'];
function companyAdminView() {
  const A = S.coAdm || {}, L = A.items || [], f = S.coF || 'live', sum = xs => xs.reduce((t, x) => t + (+x.amount || 0), 0), paid = L.filter(x => x.status === 'مصروف'), sent = L.filter(x => x.status === 'مقدَّم للشركة'), prep = L.filter(x => ['قيد التجهيز', 'جاهز للتقديم'].includes(x.status));
  const rows = L.filter(x => f === 'all' || (f === 'live' ? CO_LIVE.includes(x.status) : x.status === f)), kpi = (t, n, s) => `<div><small>${t}</small><b>${numAr(n)}</b><em>${s}</em></div>`;
  const C = A.contacts || [], T = A.types || [];
  return `<div class="sc-adm">${grtAdmTabs('company')}
    <div class="sc-kpi">${kpi('قيد التجهيز', prep.length, 'لسه ما اتقدمش')}${kpi('قُدّم للشركة', sent.length, Care.amt(sum(sent)) + ' جنيه')}${kpi('صُرف على المرتب', paid.length, Care.amt(sum(paid)) + ' جنيه')}</div>
    <div class="card"><div class="row" style="align-items:center"><h2 style="margin:0;flex:1">📇 المسئولون عن الصرف وبيانات التواصل</h2><button class="btn sm" type="button" data-coed="">+ إضافة مسئول</button></div>
      <p class="muted" style="margin:6px 0 10px">تظهر للموظف في صفحة الرعاية الاجتماعية، ومسئول منطقته يظهر له أولاً بعد تحديد السنترالات التابعة له.</p>
      ${C.map(c => `<div class="sc-adc${c.active ? '' : ' off'}"><div><b>${esc(c.name)}</b>${c.job ? ` <small>${esc(c.job)}</small>` : ''} <span class="pill">${esc(c.place || ((c.places || []).length ? 'سنترالات محددة' : 'كل السنترالات'))}</span>${c.active ? '' : ' <span class="pill bad">مخفي</span>'}
          <div class="muted">${[c.phone, c.phone2, c.whatsapp && 'واتساب ' + c.whatsapp, c.email].filter(Boolean).map(x => `<bdi>${esc(x)}</bdi>`).join(' · ')}${c.address ? `<br>📍 ${esc(c.address)}` : ''}${c.hours ? ` · 🕘 ${esc(c.hours)}` : ''}<br>🏢 ${(c.places || []).length ? esc(c.places.join('، ')) : 'يظهر لكل الموظفين — لم تُحدَّد سنترالات'}</div></div>
        <button class="btn sm sec" type="button" data-coed="${c.id}">تعديل</button><button class="btn sm bad" type="button" data-codel="${c.id}" aria-label="حذف ${esc(c.name)}">🗑️</button></div>`).join('') || '<div class="empty">لا مسئولين مسجّلين بعد — أضف أول مسئول ليظهر للموظفين.</div>'}</div>
    <div class="card"><h2>⚖️ المبالغ والشروط والمستندات</h2><div class="sc-types">${T.map(t => `<div class="sc-adt"><div class="row" style="align-items:center"><b style="flex:1">${esc(t.title)}</b>${t.active ? '' : '<span class="pill bad">موقوفة</span>'}${A.canEdit ? `<button class="btn sm sec" type="button" data-cotype="${t.code}">تعديل</button>` : ''}</div>
        <strong>${Care.amt(t.amount)} جنيه</strong><ul>${(t.rules || []).map(r => `<li>${esc(r)}</li>`).join('')}</ul><small class="muted">${numAr((t.docs || []).length)} مستندات · آخر تعديل ${dt(String(t.updated_at || '').slice(0, 10))}</small></div>`).join('')}</div></div>
    <div class="card"><h2>📂 طلبات الموظفين للشركة</h2><p class="muted" style="margin:0 0 10px">للمتابعة فقط: الصرف من الشركة على المرتب، ولا يُقيّد في حسابات النقابة.</p>
      <div class="subtabs">${[['live', 'الجارية'], ['مصروف', 'صُرفت'], ['مرفوض', 'مرفوضة'], ['all', 'الكل']].map(([k, t]) => `<button type="button" data-cof="${k}" class="${f === k ? 'on' : ''}">${t}</button>`).join('')}</div>
      <div class="sc-reqs">${rows.map(q => Care.reqCard(q, true)).join('') || '<div class="empty">لا طلبات في هذا التصنيف</div>'}</div></div></div>`;
}
function coContactForm(c) {
  c = c || {}; const P = (S.coAdm || {}).places || [], fld = (n, l, a = '') => `<label class="f"><span>${l}</span><input class="input" name="${n}" value="${esc(c[n] || '')}" ${a}></label>`;
  return `<h3>${c.id ? 'تعديل بيانات مسئول' : 'إضافة مسئول عن الصرف'}</h3><form id="cocf">
    <div class="grid2">${fld('name', 'الاسم *', 'required')}${fld('job', 'الصفة / الوظيفة', 'placeholder="رئيس قسم الرعاية الاجتماعية"')}</div>
    ${fld('place', 'المنطقة', 'placeholder="مثال: الدقهلية الأولى"')}
    <fieldset class="sc-pls"><legend>السنترالات التابعة له</legend><p class="muted">علّم سنترالاته ليظهر لموظفيها أولاً. لو سبتها فاضية يظهر للجميع.</p>
      <div class="sc-rl">${[...new Set([...P, ...(c.places || [])])].map(p => `<label><input type="checkbox" data-cpl value="${esc(p)}" ${(c.places || []).includes(p) ? 'checked' : ''}> ${esc(p)}</label>`).join('')}</div></fieldset>
    <div class="grid2">${fld('phone', 'رقم الهاتف', 'inputmode="tel" dir="ltr"')}${fld('phone2', 'رقم آخر / داخلي', 'inputmode="tel" dir="ltr"')}</div>
    <div class="grid2">${fld('whatsapp', 'واتساب', 'inputmode="tel" dir="ltr"')}${fld('email', 'البريد الإلكتروني', 'type="email" dir="ltr"')}</div>
    ${fld('address', 'العنوان', 'placeholder="المبنى والدور والشارع"')}
    <div class="grid2">${fld('hours', 'مواعيد العمل', 'placeholder="الأحد إلى الخميس ٩ ص — ٢ م"')}${fld('sort', 'ترتيب الظهور', 'type="number" min="0"')}</div>
    ${fld('notes', 'ملاحظات تظهر للموظف')}
    <label class="row" style="margin-bottom:10px"><input type="checkbox" name="active" ${c.active === false ? '' : 'checked'}> ظاهر للموظفين</label>
    <div id="ferr"></div><div class="acts"><button class="btn" type="submit">حفظ</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`;
}
// المستند يكون مطلوباً في كل الحالات، أو في صلات محددة (ولباقي الحالات: مخفي أو «إن وُجد»)
function coDocRow(t, d) {
  d = d || { n: '' }; const all = !Array.isArray(d.r);
  return `<div class="sc-dr"><div class="row"><input class="input" data-dn value="${esc(d.n)}" placeholder="اسم المستند" style="flex:1" aria-label="اسم المستند"><button type="button" class="btn sm bad" data-drdel aria-label="حذف المستند">✕</button></div>
    <label class="row"><input type="checkbox" data-dall ${all ? 'checked' : ''}> مطلوب في كل الحالات</label>
    <div data-drel ${all ? 'hidden' : ''}><div class="sc-rl">${t.relations.map(r => `<label><input type="checkbox" value="${r}" ${!all && d.r.includes(r) ? 'checked' : ''}> ${r === 'العضو' ? 'الموظف نفسه' : r}</label>`).join('')}</div>
      <label class="row"><input type="checkbox" data-dopt ${d.o ? 'checked' : ''}> يظهر لباقي الحالات بعلامة «إن وُجد»</label></div></div>`;
}
const coTypeForm = t => `<h3>تعديل ${esc(t.title)}</h3><form id="cotf">
  <label class="f"><span>المبلغ (جنيه)</span><input class="input" type="number" name="amount" min="1" step="0.01" value="${+t.amount}" required></label>
  <label class="f"><span>شروط الصرف (كل شرط في سطر)</span><textarea class="input" name="rules" rows="5">${esc((t.rules || []).join('\n'))}</textarea></label>
  <b style="font-size:13.5px">المستندات المطلوبة</b><div id="codocs">${(t.docs || []).map(d => coDocRow(t, d)).join('')}</div>
  <button type="button" class="btn sm sec" id="codocadd">+ مستند</button>
  <label class="row" style="margin:12px 0"><input type="checkbox" name="active" ${t.active ? 'checked' : ''}> المنحة متاحة للتقديم</label>
  <p class="muted" style="font-size:12.5px">التعديل يسري على الطلبات الجديدة فقط.</p>
  <div id="ferr"></div><div class="acts"><button class="btn" type="submit">حفظ</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`;
async function companyAdmLoad() { const r = await call('GRT_CO_ADMIN'); if (!r.success) { toast(r.message, true); return false; } S.coAdm = r; return true; }
function bindCompanyAdmin(app) {
  app.querySelectorAll('[data-goto]').forEach(b => b.onclick = () => { location.hash = b.dataset.goto; });
  if (!location.hash.startsWith('#/grantsadmin/company')) return;
  const A = S.coAdm || {}, save = async (form, action, p, ok) => {
    const r = await busy(form.querySelector('[type=submit]'), () => call(action, p)); if (!r.success) { form.querySelector('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
    S.coAt = 0; closeModal(); toast(ok); render(); };
  app.querySelectorAll('[data-cof]').forEach(b => b.onclick = () => { S.coF = b.dataset.cof; softRender(); });
  app.querySelectorAll('[data-coed]').forEach(b => b.onclick = () => { const c = (A.contacts || []).find(x => x.id === b.dataset.coed);
    openModal(coContactForm(c), m => { const f = m.querySelector('#cocf'); f.onsubmit = e => { e.preventDefault(); save(f, 'GRT_CO_CONTACT_SAVE', { ...formData(f), places: [...f.querySelectorAll('[data-cpl]:checked')].map(x => x.value), id: c ? c.id : undefined }, 'اتحفظت البيانات ✓'); }; }); });
  app.querySelectorAll('[data-codel]').forEach(b => b.onclick = async () => { const c = (A.contacts || []).find(x => x.id === b.dataset.codel);
    if (!await uiConfirm({ title: 'حذف مسئول', msg: `حذف بيانات «${c.name}»؟ لو عايز تخفيه مؤقتاً استخدم «تعديل» وشيل علامة «ظاهر للموظفين».`, tone: 'bad', okText: 'حذف' })) return;
    const r = await busy(b, () => call('GRT_CO_CONTACT_DEL', { id: c.id })); if (!r.success) return toast(r.message, true); S.coAt = 0; toast('اتحذف'); render(); });
  app.querySelectorAll('[data-cotype]').forEach(b => b.onclick = () => { const t = (A.types || []).find(x => x.code === b.dataset.cotype);
    openModal(coTypeForm(t), m => {
      const f = m.querySelector('#cotf'), box = m.querySelector('#codocs');
      const wire = () => box.querySelectorAll('.sc-dr').forEach(r => { r.querySelector('[data-drdel]').onclick = () => r.remove(); const a = r.querySelector('[data-dall]'); a.onchange = () => { r.querySelector('[data-drel]').hidden = a.checked; }; });
      m.querySelector('#codocadd').onclick = () => { box.insertAdjacentHTML('beforeend', coDocRow(t)); wire(); box.lastElementChild.querySelector('[data-dn]').focus(); }; wire();
      f.onsubmit = e => { e.preventDefault(); const bad = m2 => { f.querySelector('#ferr').innerHTML = `<div class="alert bad">${esc(m2)}</div>`; };
        const docs = [...box.querySelectorAll('.sc-dr')].map(r => { const all = r.querySelector('[data-dall]').checked; return { n: r.querySelector('[data-dn]').value.trim(), ...(all ? {} : { r: [...r.querySelectorAll('.sc-rl input:checked')].map(x => x.value), o: r.querySelector('[data-dopt]').checked }) }; }).filter(d => d.n);
        if (!docs.length) return bad('أضف مستنداً واحداً على الأقل.');
        const none = docs.find(d => d.r && !d.r.length); if (none) return bad(`اختر الحالات المطلوب فيها «${none.n}» أو علّم «مطلوب في كل الحالات».`);
        save(f, 'GRT_CO_TYPE_SAVE', { type: t.code, amount: f.amount.value, rules: f.rules.value.split('\n').map(x => x.trim()).filter(Boolean), docs, active: f.active.checked }, 'اتحفظت القواعد ✓'); }; }); });
}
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
function dvbResultsHTML(rows) {
  const cards = rows.map(r => `<div class="dvrc ${r.status === 'ملغى' ? 'dvx' : ''}"><div class="dvrc-h">${r.priority ? '<span class="dvpr">⭐</span>' : ''}<b${gridPP(r.person)}>${esc(r.person.full_name)}</b><span class="sp"></span>${dvbPill(r.status, r.wait_pos)}</div>
      <div class="dvrc-g"><span><small>الوظيفي</small><b class="mono">${esc(r.person.job_id || '—')}</b></span><span><small>الجهاز</small><b>${esc(r.item.product)}</b></span>
        <span><small>السعر</small><b>${dvbN(r.item.total_price)}</b></span><span><small>الخطة</small><b>${r.item.plan ? dvbPlanShort(r.item.plan) : '—'}</b></span></div>
      <div class="dvrc-f"><span>🏢 ${esc(r.person.workplace || '—')}</span><span>🕒 ${dvbTs(r.requested_at)}</span></div></div>`).join('');
  return `<div class="dvwrap dv-desk"><table class="dvtb"><thead><tr><th>#</th><th>الرقم الوظيفي</th><th>الاسم</th><th>مكان العمل</th><th>الجهاز</th><th>الخطة</th><th>السعر</th><th>وقت الطلب</th><th>الحالة</th></tr></thead><tbody>
    ${rows.map((r, i) => `<tr class="${r.status === 'ملغى' ? 'dvx' : ''}"><td>${i + 1}</td><td class="mono">${esc(r.person.job_id || '')}</td><td>${r.priority ? '⭐ ' : ''}${esc(r.person.full_name)}</td><td>${esc(r.person.workplace || '')}</td><td>${esc(r.item.product)}</td><td>${r.item.plan ? dvbPlanShort(r.item.plan) : ''}</td><td>${dvbN(r.item.total_price)}</td><td>${dvbTs(r.requested_at)}</td><td>${dvbPill(r.status, r.wait_pos)}</td></tr>`).join('')}</tbody></table></div>
    <div class="dv-mob">${cards || '<div class="empty">لا نتائج</div>'}</div>`;
}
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
  return (S.dvbRep || []).filter(r => (!F.item || r.item.product === F.item) && (!F.wp || r.person.workplace === F.wp) && (!F.pri || r.priority) && (!q || srchHas(q, r.person.full_name + ' ' + r.person.job_id)));
}
function dvbDocHTML(kind) {
  const all = dvbDocRows(), offer = (S.dvbAdm || []).find(o => o.id === S.dvbRepOffer), st = dvbStats(all), meta = DVB_DOCS.find(d => d[0] === kind) || DVB_DOCS[0];
  const scope = offer ? `${esc(offer.title)}${offer.code ? ' (' + esc(offer.code) + ')' : ''} — ${esc(offer.status)}` : 'كل العروض';
  const today = todayEg(), sigs = s => [['مسئول حجز الأجهزة', dvbMe()], ['رئيس اللجنة النقابية', s.chair]];
  const th = a => `<thead><tr>${a.map(x => `<th${x[1] ? ` class="c" style="width:${x[1]}"` : ''}>${x[0]}</th>`).join('')}</tr></thead>`;
  const per = (r, i) => `<td class="c">${numAr(i + 1)}</td><td class="c"><b dir="ltr">${esc(r.person.job_id || '—')}</b></td><td class="nm"><b${gridPP(r.person)}>${esc(r.person.full_name)}</b>${r.priority ? ' <small style="color:#b45309">⭐</small>' : ''}</td><td>${esc(r.person.workplace || '')}</td>`;
  const kpi = (l, v, c = '') => `<div class="ed-kpi ${c}"><small>${l}</small><b>${v}</b></div>`;
  const dist = (t, g, tot) => `<table class="ed-tbl">${th([[t], ['العدد', '70px'], ['النسبة', '70px']])}<tbody>${g.map(([k, v]) => `<tr><td>${esc(k)}</td><td class="c"><b>${numAr(v)}</b></td><td class="c">${numAr(dvbPct(v, tot))}٪</td></tr>`).join('') || '<tr><td colspan="3" class="c">—</td></tr>'}</tbody></table>`;
  const sortRank = a => a.slice().sort((x, y) => String(x.item.product).localeCompare(String(y.item.product), 'ar') || new Date(x.requested_at) - new Date(y.requested_at));
  let body = '', status = '', land = false;
  if (kind === 'summary') {
    land = true;
    body = `<div class="ed-kpi4">${kpi('إجمالي الطلبات', numAr(st.total))}${kpi('أعضاء مستفيدون', numAr(st.members))}${kpi('محجوز فعلياً', numAr(st.booked), 'amber')}${kpi('مستلم', numAr(st.cnt['مستلم']), 'green')}</div>
      <div class="ed-kpi4">${kpi('نسبة التأكيد', numAr(st.rConf) + '٪')}${kpi('نسبة التسليم من المؤكد', numAr(st.rDel) + '٪', 'green')}${kpi('نسبة الإلغاء', numAr(st.rCan) + '٪', 'rose')}${kpi('قائمة الانتظار', numAr(st.cnt['انتظار']), 'amber')}</div>
      <div class="ed-kpi4">${kpi('متوسط زمن التأكيد', dvbDur(st.tConf))}${kpi('متوسط زمن التسليم', dvbDur(st.tDel))}${kpi('قيمة الأجهزة المحجوزة', dvbN(st.value))}${kpi('قيمة المستلم', dvbN(st.delivered), 'green')}</div>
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
    <div class="mut">قيمة الأجهزة المحجوزة: <b>${dvbN(st.value)}</b> · المستلمة: <b>${dvbN(st.delivered)}</b> — للمتابعة فقط، لا أثر مالي على النقابة</div></div>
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
        [3, 'قيمة الجهاز', `${dvbN(it.total_price)}`], [3, 'خطة السداد', pl ? (pl.months <= 1 ? 'نقداً' : numAr(pl.months) + ' شهر') : '—'],
        [3, 'المقدم', pl ? dvbN(pl.down) : '—'], [3, 'القسط الشهري', pl && pl.months > 1 ? dvbN(pl.inst) : '—'],
        [6, 'تاريخ الاستلام', dvbTs(r.delivered_at) || dt(d)], [6, 'ملاحظة', esc(r.delivery_note || '—')]])
      + `<div class="ed-box">أقر أنا الموقّع أدناه باستلام الجهاز المبيّن أعلاه بحالة جيدة ومطابقاً للمواصفات، وأن سداد قيمته يتم مع الشركة وفق الخطة المختارة، ولا يترتب على اللجنة النقابية أي التزام مالي تجاهه.</div>` });
}
function pjPreview(o){
  openModal('<h3>معاينة الإعلان</h3>'+Pilgrimage.view(o,true),()=>Pilgrimage.bind($('#modal'),[o]));
}
function pjEdit(o={}){
  const a=Pilgrimage.read(o)||{pct:25,months:12,prices:[['رباعي أو خماسي',''],['ثلاثي',''],['ثنائي','']]};
  const oldDate=a.depart&&!/^\d{4}-/.test(a.depart)?a.depart:'';
  const field=(key,label,type='text',attrs='required')=>{
    const value=esc(key==='depart'&&oldDate?'':(a[key]??o[key]??''));
    return `<label class="f"><span>${label}</span>${type==='area'?`<textarea class="input" name="${key}" rows="3" ${attrs}>${value}</textarea>`:`<input class="input" name="${key}" type="${type}" value="${value}" ${attrs}>`}</label>`;
  };
  const row=({name='',price=''}={})=>`<div class="pj-edit"><input class="input" aria-label="نوع الإقامة" placeholder="نوع الإقامة" required value="${esc(name)}"><input class="input" type="number" aria-label="سعر الفرد" min="1" step="0.01" max="9999999" placeholder="سعر الفرد" required value="${esc(price)}"><button class="btn sm sec" type="button" aria-label="حذف الفئة" data-del="room">×</button></div>`;
  const hotel=({name='',access='',rooms=[{}]}={})=>`<fieldset class="pj-hed"><div class="pj-toolbar"><b>فندق مكة</b><button class="btn sm sec" type="button" data-del="hotel">حذف الفندق</button></div>
    <div class="grid2"><input class="input" data-k="name" maxlength="80" aria-label="اسم الفندق" placeholder="اسم الفندق" value="${esc(name)}"><input class="input" data-k="access" maxlength="80" aria-label="الوصول للحرم" placeholder="مثال: 900 متر مشي للحرم" value="${esc(access)}"></div>
    <div class="pj-rooms">${rooms.map(row).join('')}</div><button type="button" class="btn sm sec" data-addroom>+ نوع غرفة</button></fieldset>`;
  openModal(`<h3>${o.id?'تعديل الإعلان':'إعلان رحلة جديد'}</h3>
    <form id="pjForm">
      <label class="f"><span>نوع الرحلة</span><select class="input" name="category">${options(['عمرة','حج'],o.category||'عمرة',false)}</select></label>
      ${field('title','عنوان الإعلان')}${field('supplier','الجهة المتعاونة')}${field('summary','نبذة والفئة المستفيدة')}
      ${field('contact','أرقام الحجز مفصولة بمسافات','text','required dir="ltr"')}${field('email','البريد الإلكتروني للتواصل (اختياري)','email','dir="ltr" maxlength="120"')}
      <h4>المواعيد والبرنامج</h4>
      <div class="grid2">${field('depart','تاريخ السفر','date','readonly')}${field('back','العودة','date','readonly')}</div>
      ${field('depart_label','الموعد الهجري كما في الإعلان (اختياري)','text','maxlength="40" placeholder="مثال: 20 شعبان 1448 هـ"')}
      ${oldDate?`<p class="muted">الموعد الحالي ${esc(oldDate)}. اختر التاريخ عند تأكيد السنة.</p>`:''}
      <div class="grid2">${field('order_open','بداية الحجز','date','readonly')}${field('order_close','آخر يوم للحجز','date','readonly')}</div>
      ${field('capacity','إجمالي المقاعد (اختياري)','number','min="1" max="99999"')}
      ${field('days','المدة: عدد الأيام أو وصف (اختياري)','text','maxlength="30" placeholder="مثال: 15 أو شهر كامل"')}
      ${field('flight','الطيران / وسيلة السفر')}${field('route','مسار الرحلة (اختياري)','text','')}
      ${field('madinah','إقامة المدينة','text','')}${field('makkah','تفاصيل إضافية عن إقامة مكة (اختياري)','area','')}
      ${field('includes','السعر يشمل، بند لكل سطر','area')}
      <h4>فنادق مكة وسعر الفرد بالجنيه</h4>
      <p class="muted">أضف كل فندق بأنواع غرفه. لو الرحلة بفندق واحد يمكن ترك اسمه فارغاً.</p>
      <div id="pjPrices">${Pilgrimage.hotels(a).map(hotel).join('')}</div>
      <button type="button" id="pjAdd" class="btn sm sec">+ فندق آخر</button>
      <div class="grid2">${field('pct','نسبة المقدم ٪ (اتركها فارغة إن لم تُحدد)','number','min="0" max="99" step="0.01"')}${field('months','أشهر التقسيط دون فوائد','number','required min="1" max="120"')}</div>
      ${field('terms','الشروط وتنويهات الأسعار','area','')}
      <div role="alert" id="pjError"></div>
      <div class="acts"><button type="submit" class="btn">${o.status==='الطلب مقفول'?'تحديث الإعلان المنشور':'حفظ المسودة'}</button><button type="button" class="btn sec" data-close>إلغاء</button></div>
    </form>`,()=>{
      const list=$('#pjPrices'), form=$('#pjForm');
      form.querySelector('[data-close]').onclick=closeModal;
      const dates=form.elements;
      dates.depart.onchange=dates.back.onchange=()=>{
        if(dates.depart.value&&dates.back.value&&dates.back.value>=dates.depart.value)
          dates.days.value=1+(Date.parse(dates.back.value)-Date.parse(dates.depart.value))/86400000;
      };
      $('#pjAdd').onclick=()=>{list.insertAdjacentHTML('beforeend',hotel({rooms:[{name:'رباعي'},{name:'ثلاثي'},{name:'ثنائي'}]}));list.lastElementChild.querySelector('input').focus();};
      list.onclick=e=>{
        const b=e.target.closest('button'); if(!b)return;
        if(b.dataset.del==='room')b.closest('.pj-edit').remove();
        else if(b.dataset.del==='hotel')b.closest('.pj-hed').remove();
        else b.previousElementSibling.insertAdjacentHTML('beforeend',row());
      };
      form.onsubmit=async e=>{
        e.preventDefault();
        const {title,category,supplier,contact,order_open,order_close,...info}=formData(form);
        const fail=msg=>{$('#pjError').textContent=msg;};
        if(!info.depart)info.depart=oldDate;
        if(!info.depart)return fail('اختر تاريخ السفر من المفكرة.');
        if(info.back&&(info.depart===oldDate||info.back<info.depart))return fail('راجع تاريخ السفر والعودة.');
        if((order_open&&order_close&&order_open>order_close)||(info.depart!==oldDate&&(order_close>info.depart||order_open>info.depart)))return fail('راجع فترة الحجز وتاريخ السفر.');
        info.capacity=info.capacity?Number(info.capacity):null;
        const H=[...list.children].map(f=>({name:f.querySelector('[data-k=name]').value.trim(),access:f.querySelector('[data-k=access]').value.trim(),
          rooms:[...f.querySelectorAll('.pj-edit')].map(x=>[x.children[0].value.trim(),Number(x.children[1].value)])}));
        if(H.length>1&&H.some(h=>!h.name))return fail('اكتب اسم كل فندق.');
        if(H.some(h=>!h.rooms.length))return fail('أضف نوع غرفة واحداً على الأقل لكل فندق.');
        const named=H.length>0&&!!H[0].name;
        const prices=H.flatMap((h,i)=>h.rooms.map(([room,price])=>named?[h.name+' — '+room,price,i,room]:[room,price]));
        if(!prices.length||H.some(h=>h.rooms.some(x=>!x[0]))||new Set(prices.map(x=>x[0])).size!==prices.length)return fail('أضف فئة إقامة واحدة على الأقل بأسماء مختلفة.');
        const nums=contact.replace(/[٠-٩]/g,c=>c.charCodeAt(0)-1632).split(/[\s،,]+/);
        if(nums.some(n=>!/^\+?\d{7,15}$/.test(n)))return fail('راجع أرقام الحجز وافصلها بمسافات.');
        if(!title||!supplier||!info.depart||!info.includes||!info.summary)return fail('راجع بيانات الإعلان المطلوبة.');
        const days=info.days.replace(/[٠-٩]/g,c=>c.charCodeAt(0)-1632);
        const notes=JSON.stringify({...info,pilgrimage:1,prices,...(named?{hotels:H.map(({name,access})=>({name,access}))}:{}),pct:info.pct===''?null:+info.pct,days:/^\d+$/.test(days)?+days:days,months:+info.months});
        const r=await busy(form.querySelector('[type=submit]'),()=>call('DEV_SAVE',{offer:{id:o.id,order_open,order_close,title,category,supplier,contact:nums.join(' '),notes}}));
        if(!r.success)return fail(r.message);
        closeModal();toast('تم حفظ الإعلان');render();
      };
    });
}

const pjPhase=o=>({open:'الحجز مفتوح',ended:'انتهى الحجز',soon:o.pj_open?'خارج فترة الحجز':'لم يُفتح الحجز بعد'})[Pilgrimage.phase(o)];

function pjAdmin(){
  const trips=S.devOffers.filter(Pilgrimage.read);
  const archive=trips.filter(o=>o.status==='منتهٍ');
  const card=o=>{
    const a=Pilgrimage.read(o), archived=o.status==='منتهٍ', draft=o.status==='مسودة';
    const btn=(op,label)=>`<button class="btn sm sec" data-act="pjState" data-op="${op}" data-id="${o.id}">${label}</button>`;
    return `<div class="card pj-record"><div class="pj-toolbar"><b>${esc(o.title)}</b>
      <span class="pill ${archived||draft?'':{open:'ok',ended:'bad',soon:'warn'}[Pilgrimage.phase(o)]}">${archived?'مؤرشفة':draft?'مسودة':pjPhase(o)}</span></div>
      <p>${[Pilgrimage.when(a),Pilgrimage.stay(a),(a.hotels||[]).length>1&&a.hotels.length+' فنادق',a.prices.length+' فئات إقامة',a.pct==null&&'المقدم غير محدد'].filter(Boolean).join(' · ')}</p>
      <div class="pj-tools"><a class="btn sm" href="#/devadmin/${o.id}">كشف الرحلة والحسابات</a>
        <button class="btn sm sec" data-act="pjPreview" data-id="${o.id}">معاينة</button>
        ${archived?btn('restore','استعادة'):`<button class="btn sm sec" data-act="pjEdit" data-id="${o.id}">تعديل</button>
        ${draft?btn('publish','نشر الإعلان'):o.pj_open?btn('close','إنهاء الحجز'):btn('open','فتح الحجز')+btn('archive','أرشفة')+btn('hide','إخفاء')}`}</div></div>`;
  };
  return `<div class="card pj-record"><div class="pj-toolbar"><h2>رحلات العمرة والحج</h2><button class="btn sm" data-act="pjNew">+ رحلة جديدة</button></div>
    <p>احفظ المسودة وراجعها، ثم انشر الإعلان وافتح الحجز. «إنهاء الحجز» يوقف الطلبات الجديدة وتظهر الرحلة للأعضاء «انتهى الحجز»، ويظل التحصيل متاحًا.</p></div>
    ${trips.filter(o=>o.status!=='منتهٍ').map(card).join('')}
    <details class="pj-archive"><summary>الأرشيف (${archive.length})</summary>${archive.map(card).join('')}</details>`;
}
function pjDashboard(o,rows){
  const a=Pilgrimage.read(o), {summary,cash,live,when,stay}=Pilgrimage;
  const active=rows.filter(live), confirmed=rows.filter(b=>b.state==='مؤكد');
  const seats=arr=>arr.reduce((s,b)=>s+b.travelers,0);
  const sum=k=>confirmed.reduce((s,b)=>s+summary(b)[k],0);
  const pct=sum('total')?Math.round(100*sum('paid')/sum('total')):0;
  const metrics=[['طلبات معلقة',active.length-confirmed.length],['حجوزات مؤكدة',confirmed.length],['مسافرون مؤكدون',seats(confirmed)],['مقاعد قيد المراجعة',seats(active)-seats(confirmed)],['المقاعد المتاحة',a.capacity?Math.max(0,a.capacity-seats(active)):'غير محددة'],['الملغي والمرفوض',rows.length-active.length]];
  const refunds=rows.flatMap(b=>b.payments).filter(x=>x.amount<0).reduce((s,x)=>s-Math.round(x.amount*100),0);
  return `<div id="pjDash"><a href="#/devadmin">‹ كل الرحلات</a>
    <div class="pj-banner"><small>${o.status==='منتهٍ'?'الأرشيف':o.status==='مسودة'?'مسودة':pjPhase(o)}</small>
    <h2>${esc(o.title)}</h2><div>${[when(a),stay(a),esc(o.supplier)].filter(Boolean).join(' · ')}</div></div>
    <div class="card pj-record"><h3>حركة الحجز والمقاعد</h3><div class="pj-kpis">${metrics.map(([label,v])=>`<div>${label}<b>${v}</b></div>`).join('')}</div>
    <details><summary>توزيع المسافرين حسب الإقامة</summary>
    ${[...new Set(active.map(b=>b.room))].map(room=>`<p>${esc(room)} · ${seats(confirmed.filter(b=>b.room===room))} مؤكد من ${seats(active.filter(b=>b.room===room))}</p>`).join('')||'لا توجد حجوزات نشطة'}</details></div>
    <section class="card pj-record"><div class="pj-toolbar"><h3>تحصيل الحجوزات المؤكدة</h3><b>${pct}٪</b></div>
      <progress max="100" value="${pct}"></progress>
      <div class="pj-ledger"><span>الإجمالي<b>${cash(sum('total'))}</b></span><span>صافي المسدد<b>${cash(sum('paid'))}</b></span><span>المتبقي<b>${cash(sum('due'))}</b></span></div>
      <p>${confirmed.length&&confirmed.every(b=>summary(b).tbd)?'المقدم لم يُحدد بعد. اكتب نسبته من «تعديل» لتظهر للحاجزين.':`المقدم المطلوب ${cash(sum('down'))} · المتبقي من المقدم ${cash(confirmed.reduce((s,b)=>s+Math.max(0,summary(b).down-summary(b).paid),0))}`}</p>
      <p>إجمالي المقبوض ${cash(sum('paid')+refunds)} · المردود ${cash(refunds)}</p>
    </section>
    <div class="card pj-record"><div class="pj-toolbar"><h3>كشف الحاجزين</h3><small>بحث وتقارير</small></div>
      <input type="search" class="input" id="pjSearch" placeholder="الاسم، الرقم الوظيفي، الهاتف أو الحجز" aria-label="بحث في الحجوزات">
      <select class="input" id="pjFilter" aria-label="تصفية"><option value="">كل الحالات</option>${['مطلوب','مؤكد','مرفوض','ملغى','باقي مبلغ','مكتمل السداد'].map(s=>`<option>${s}</option>`).join('')}</select>
      <div class="pj-exports">
        <select id="pjReportKind" aria-label="نوع التقرير" class="input"><option value="financial">الموقف المالي</option><option value="people">المسافرون والمرافقون</option><option value="payments">حركات السداد والرد</option></select>
        <div class="pj-tools"><button class="btn sm" id="pjPrint">طباعة / PDF</button><button class="btn sm sec" id="pjCSV">تنزيل CSV</button></div>
        <small>التقرير يشمل نتائج البحث والتصفية الحالية.</small>
      </div></div>
    <div id="pjRows"></div></div>`;
}
function pjPay(o,b){
  const q=Pilgrimage.summary(b);
  openModal(`<h3>تسجيل حركة مالية</h3><form id="pjPay" data-nodraft>
    <b>${esc(b.name)} · حجز ${b.ref}</b><p>المسدد ${Pilgrimage.cash(q.paid)} · المتبقي ${Pilgrimage.cash(q.due)}</p>
    <label class="f"><span>نوع الحركة</span><select class="input" name="kind">${options(['مقدم','قسط راتب','دفعة','رد مبلغ'],!q.due?'رد مبلغ':q.paid<q.down||(q.tbd&&!q.paid)?'مقدم':'قسط راتب',false)}</select></label>
    <label class="f"><span>المبلغ بالجنيه</span><input class="input" name="paid" type="number" step="0.01" min="0.01" required></label>
    <label class="f"><span>تاريخ الحركة</span><input class="input" type="date" readonly name="paid_on" min="${esc(b.created_at.slice(0,10))}" max="${todayEg()}" value="${todayEg()}"></label>
    <label class="f"><span>رقم الإيصال أو مرجع كشف الراتب</span><input class="input" name="receipt" maxlength="100" required></label>
    <p>سجّل المبالغ التي سُدّدت أو رُدّت بالفعل. لا يتم خصم من الراتب أو تحويل أموال من هذه الشاشة.</p>
    <div role="alert"></div><div class="acts"><button class="btn" type="submit">تسجيل الحركة</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`,()=>{
    const form=$('#pjPay'), amount=form.elements.paid, kind=form.elements.kind;
    kind.onchange=()=>{
      amount.max=(kind.value==='رد مبلغ'?q.paid:q.due)/100;
      amount.value=kind.value==='مقدم'?(Math.max(0,q.down-q.paid)/100||''):kind.value==='قسط راتب'?Math.min(q.payment,q.due)/100:'';
    };
    kind.onchange();
    form.onsubmit=async e=>{
      e.preventDefault();
      const d=formData(form), fail=m=>{form.querySelector('[role=alert]').textContent=m;};
      if(!d.paid_on||!d.receipt)return fail('حدّد التاريخ ومرجع السداد.');
      if(!await uiConfirm({title:'تأكيد تسجيل الحركة',msg:d.kind+' بمبلغ '+d.paid+' جنيه للحجز '+b.ref+'؟'}))return;
      const r=await busy(form.querySelector('[type=submit]'),()=>call('DEV_PJ_PAY',{offerId:o.id,bookingId:b.id,amount:d.paid,kind:d.kind,receipt:d.receipt,paid_on:d.paid_on}));
      if(!r.success)return fail(r.message);
      closeModal();toast('سُجّلت الحركة');render();
    };
  });
}

function pjBindDash(o,rows){
  const input=$('#pjSearch'),filter=$('#pjFilter'),box=$('#pjRows');
  const {summary,ledger}=Pilgrimage;
  function matches(){
    const q=input.value.trim().replace(/[٠-٩]/g,c=>c.charCodeAt(0)-1632);
    return rows.filter(b=>[b.ref,b.name,b.phone,b.job,b.companions].join(' ').includes(q)&&
      (!filter.value||b.state===filter.value||(b.state==='مؤكد'&&filter.value===(summary(b).due?'باقي مبلغ':'مكتمل السداد'))));
  }
  input.oninput=filter.onchange=()=>{
    const list=matches();
    box.innerHTML=`<p>${list.length?list.length+' حجز':'لا توجد حجوزات مطابقة'}</p>`+list.map(b=>{
      const action=(op,label)=>`<button class="btn sm sec" data-op="${op}">${label}</button>`;
      return `<div class="card pj-record" data-row="${b.id}"><div class="pj-toolbar"><b>${esc(b.name)} · ${esc(b.job)}</b><span class="pill ${b.state==='مؤكد'?'ok':b.state==='مطلوب'?'warn':'bad'}">${esc(b.state)}</span></div>
      <p>حجز ${b.ref} · ${esc(b.room)} · عدد الأفراد ${b.travelers} · <bdi>${esc(b.phone)}</bdi></p>
      ${b.reason?`<p>${esc(b.reason)}</p>`:''}${ledger(b)}
      <div class="pj-tools">${b.state==='مطلوب'?action('مؤكد','تأكيد الحجز')+action('مرفوض','رفض'):b.state==='مؤكد'?action('pay','سداد / رد مبلغ')+(o.status==='منتهٍ'||summary(b).paid?'':action('ملغى','إلغاء الحجز')):''}</div></div>`;
    }).join('');
  };
  input.oninput();
  box.onclick=async e=>{
    const btn=e.target.closest('[data-op]');if(!btn)return;
    const b=rows.find(x=>x.id===btn.closest('[data-row]').dataset.row),op=btn.dataset.op;
    if(op==='pay')return pjPay(o,b);
    let reason='';
    if(op!=='مؤكد'){
      reason=await uiPrompt({title:'حجز '+b.ref,label:'السبب الذي سيظهر للعضو',msg:op==='ملغى'?'إلغاء الحجز':'رفض الطلب'});
      if(!reason)return;
    }else if(!await uiConfirm('تأكيد حجز '+b.name+' لعدد '+b.travelers+'؟ سيصل للعضو إشعار بالتأكيد.'))return;
    const r=await busy(btn,()=>call('DEV_PJ_DECIDE',{offerId:o.id,bookingId:b.id,reason,op}));
    if(!r.success)return toast(r.message,true);
    render();
  };
  function report(){
    const list=matches(),kind=$('#pjReportKind').value;
    const confirmed=list.filter(b=>b.state==='مؤكد');
    const value=c=>(c/100).toFixed(2);
    const total=k=>value(confirmed.reduce((s,b)=>s+summary(b)[k],0));
    if(kind==='payments'){
      const flows=list.flatMap(b=>b.payments.map(x=>[b.ref,b.name,b.job,x.paid_on,x.kind,x.receipt,Number(x.amount).toFixed(2)])).sort((x,y)=>y[3].localeCompare(x[3]));
      const sum=sign=>value(flows.reduce((s,row)=>s+Math.max(0,Math.round(+row[6]*100)*sign),0));
      return {title:'حركات السداد والرد',head:['رقم الحجز','الاسم','الوظيفي','التاريخ','الحركة','المرجع','المبلغ'],data:flows,
        totals:[['المقبوض',sum(1)],['المردود',sum(-1)],['صافي التحصيل',value(flows.reduce((s,x)=>s+Math.round(+x[6]*100),0))]]};
    }
    if(kind==='people')return {title:'كشف المسافرين والمرافقين',head:['الحجز','صاحب الحجز','الوظيفي','التليفون','الإقامة','العدد','المرافقون','الحالة'],
      data:list.map(b=>[b.ref,b.name,b.job,b.phone,b.room,b.travelers,b.companions.split('\n').join('، '),b.state]),
      totals:[['الحجوزات المعروضة',list.length],['المؤكدة',confirmed.length],['مسافرون مؤكدون',confirmed.reduce((s,b)=>s+b.travelers,0)]]};
    return {title:'الموقف المالي للحجوزات',head:['الحجز','الاسم','الوظيفي','الحالة','الأفراد','الإجمالي','المقدم','القسط','الشهور','المسدّد','المتبقي'],
      data:list.map(b=>{const q=summary(b);return [b.ref,b.name,b.job,b.state,b.travelers,value(q.total),q.tbd?'لم يُحدد':value(q.down),value(q.payment),b.months,value(q.paid),value(q.due)];}),
      totals:[['إجمالي المؤكد',total('total')],['المسدد للمؤكد',total('paid')],['متبقي المؤكد',total('due')]]};
  }
  $('#pjPrint').onclick=()=>{
    const {title,head,data,totals}=report();
    const rowsHtml=data.map(row=>`<tr>${row.map(x=>`<td>${esc(x)}</td>`).join('')}</tr>`).join('');
    printDoc(`<div class="pj-print"><div class="pj-ph"><b>اللجنة النقابية باتصالات الدقهلية</b><span>تاريخ الإصدار ${dt(todayEg())}</span></div>
      <h2>${title} · ${esc(o.title)}</h2>
      <p>السفر ${Pilgrimage.when(Pilgrimage.read(o))} · ${esc(filter.value||'كل الحالات')} · ${data.length} سجل ${input.value?' · بحث عن '+esc(input.value):''}</p>
      <div class="pj-pt">${totals.map(([k,v])=>`<div>${k}<strong>${v}</strong></div>`).join('')}</div>
      <table><thead><tr>${head.map(x=>`<th>${x}</th>`).join('')}</tr></thead><tbody>${rowsHtml}</tbody></table>
      <p>المبالغ بالجنيه المصري · للاستخدام الإداري الداخلي</p>
      <div class="pj-ph"><span>إعداد المسؤول</span><span>المراجعة</span><span>اعتماد اللجنة</span></div></div>`,{landscape:true});
  };
  $('#pjCSV').onclick=()=>{
    const {title,head,data}=report();
    const cell=x=>{
      const raw=String(x??'');
      const safe=typeof x==='string'&&/^\s*[=+@-]/.test(raw)&&!/^-[0-9]+\.\d{2}$/.test(raw)?"'"+raw:raw;
      return '"'+safe.replaceAll('"','""')+'"';
    };
    const csv=[head,...data].map(row=>row.map(cell).join(',')).join('\r\n');
    const link=document.createElement('a');
    link.href=URL.createObjectURL(new Blob(['\ufeff'+csv],{type:'text/csv;charset=utf-8'}));
    link.download=title+' - '+todayEg()+'.csv';link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),5000);
  };
}
const NetAdmin=(()=>{
  const types={home:'الإنترنت المنزلي',extra:'سعات إضافية',game:'الألعاب',gold:'WE Gold',Value:'Business Value',Internet:'Business Internet',offer:'العروض'};
  const sections={home:'الإنترنت المنزلي',mobile:'WE Gold',business:'WE Business'};
  const speeds={30:'سوبر',70:'ميجا',100:'ألترا',200:'ماكس'};
  const labels={name:'الاسم',gb:'السعة المنزلية بالجيجا',tier:'الفئة',retail:'سعر الجمهور شامل الضريبة',first:'الخط الأول',second:'الخط الثاني',mobile:'نت الموبايل بالجيجا',minutes:'الدقائق',voucher:'قيمة القسيمة',net:'السعر قبل الضريبة',staff:'سعر الموظف شامل الضريبة',price:'السعر بالجنيه',taxed:'بعد الضرائب',mb:'سعة الموبايل بالميجابايت',units:'الوحدات',section:'مكان العرض',details:'التفاصيل والشروط',start:'تاريخ البداية',end:'تاريخ النهاية'};
  const schema={home:'tier gb retail first second',extra:'gb price',game:'name price',gold:'tier gb mobile minutes voucher net retail staff',Value:'tier mb units minutes price taxed',Internet:'tier mb price taxed',offer:'section name details price start end'};
  const describe=({kind,info:v})=>({
    home:speeds[v.tier]+' · '+v.gb+' جيجا',extra:v.gb+' جيجا إضافية',game:v.name,
    gold:'WE Gold '+v.tier+' · '+v.gb+' جيجا',Value:'Value '+v.tier,Internet:'Internet '+v.tier,offer:v.name
  })[kind];
  const opts=(obj,val)=>Object.entries(obj).map(([k,name])=>`<option value="${esc(k)}" ${String(val)===k?'selected':''}>${esc(name)}</option>`).join('');
  let rows=[],category='home',search='';
  function view(){
    return `<div id="tcAdmin"><div class="pj-banner"><small>إدارة الخدمات</small><h2>الإنترنت والموبايل</h2>
      <div>${rows.filter(x=>x.published).length} منشور · ${rows.filter(x=>!x.published).length} غير منشور</div>
      <div class="pj-tools"><button class="btn" id="tcAdd">+ باقة جديدة</button><button class="btn" id="tcPromo">+ عرض جديد</button></div></div>
      <div class="pj-toolbar"><select class="input" id="tcKind" aria-label="نوع الباقة">${opts(types,category)}</select>
        <input type="search" id="tcSearch" class="input" aria-label="بحث" placeholder="بحث في الفئة" value="${esc(search)}"></div>
      <div id="tcList"></div></div>`;
  }
  function draw(){
    const amount=n=>Number(n).toFixed(2);
    const list=rows.filter(x=>x.kind===category&&describe(x).toLowerCase().includes(search.toLowerCase())).sort((a,b)=>(a.info.tier-b.info.tier)||(a.info.gb-b.info.gb));
    $('#tcList').innerHTML=list.map(r=>{
      const v=r.info, price=v.first||v.taxed||v.staff||v.price||v.net;
      const state=!r.published?'غير منشور':v.start>todayEg()?'مجدول':v.end&&v.end<todayEg()?'انتهى':'منشور';
      return `<article class="card pj-record" data-tc="${esc(r.id)}"><div class="pj-toolbar"><b>${esc(describe(r))}</b><span class="pill ${state==='منشور'?'ok':''}">${state}</span></div>
        <p>${r.kind==='offer'?esc(sections[v.section])+' · '+esc(v.details):r.kind==='home'?'الجمهور '+amount(v.retail)+' · الخط الثاني '+amount(v.second):r.kind==='gold'?v.mobile+' جيجا موبايل · '+v.minutes+' دقيقة':v.mb?v.mb+' ميجابايت · بعد الخصم '+amount(v.price):types[r.kind]}</p>
        ${r.kind==='offer'?`<p>${v.start?'من '+dt(v.start):''} ${v.end?'حتى '+dt(v.end):''}</p>`:''}
        <div class="pj-toolbar"><b>${price?amount(price)+' جنيه':''} <small>${r.kind==='home'?'للخط الأول':v.staff?'للموظف':v.net?'قبل الضريبة':''}</small></b>
        <div><button class="btn sm sec" data-edit>تعديل</button> <button class="btn sm" data-toggle>${r.published?'إخفاء':'نشر'}</button></div></div></article>`;
    }).join('')||'<div class="card">لا توجد نتائج في هذه الفئة.</div>';
  }
  async function save(btn,r,info,published){
    const res=await busy(btn,()=>call('DEV_NET_SAVE',{id:r.id,rev:r.rev,kind:r.kind,info,published}));
    if(!res.success)return toast(res.message,true);
    category=r.kind;search='';closeModal();toast(published?'تم الحفظ والنشر':'تم الحفظ دون نشر');render();
  }
  function edit(r){
    const v=r.info||{};
    openModal(`<h3>${r.id?'تعديل':r.kind==='offer'?'إضافة عرض':'إضافة باقة'}</h3>
      <form id="tcForm" data-nodraft>
        <label class="f">النوع<select class="input" id="tcType" ${r.id?'disabled':''}>${opts(types,r.kind)}</select></label>
        <div id="tcFields"></div>
        <label class="pj-toolbar"><span>نشر للأعضاء</span><input type="checkbox" id="tcPublish" ${r.published?'checked':''}></label>
        <div class="acts"><button type="submit" class="btn">حفظ</button><button type="button" class="btn sec" data-close>إلغاء</button></div>
      </form>`,()=>{
      const form=$('#tcForm'), type=$('#tcType'), fields=$('#tcFields');
      function populate(){
        const k=type.value;
        const keys=schema[k].split(' ');
        fields.innerHTML=keys.map(key=>{
          const val=v[key]??'', date=['start','end'].includes(key), text=key==='name';
          const select=key==='section'?sections:key==='tier'&&k==='home'?speeds:key==='tier'&&k==='gold'?Object.fromEntries([300,600,890,1200,1500,2300].map(t=>[t,t])):null;
          const label=key==='tier'&&k==='home'?'السرعة':key==='price'&&['Value','Internet'].includes(k)?'بعد الخصم وقبل الضرائب':key==='minutes'&&k==='Value'?'دقائق داخل الشركة (0 لغير المتاح)':labels[key];
          const common=`class="input" name="${key}" ${date?'readonly':k==='offer'&&key==='price'?'':'required'}`;
          return `<label class="f"><span>${label}</span>${select?`<select ${common}>${opts(select,val)}</select>`:key==='details'?`<textarea ${common} rows="4" maxlength="1500">${esc(val)}</textarea>`:`<input ${common} type="${date?'date':text?'text':'number'}" value="${esc(val)}" ${text?'maxlength="90"':date?'':'min="0" step="0.01"'}>`}</label>`;
        }).join('');
        if(k==='gold'){
          const t=fields.querySelector('[name=tier]');
          t.onchange=()=>{for(const key of ['staff','retail']){
            const input=fields.querySelector('[name='+key+']');input.readOnly=t.value==='300';
            if(input.readOnly)input.value='0';else if(input.value==='0')input.value='';
          }};
          t.onchange();
        }
        enhanceUI(fields);
      }
      type.onchange=populate;populate();
      form.onsubmit=e=>{
        e.preventDefault();
        const info=formData(fields);
        for(const key of Object.keys(info))if(!['name','details','section','start','end'].includes(key))info[key]=info[key]===''?null:Number(info[key]);
        save(form.querySelector('[type=submit]'),{...r,kind:type.value},info,$('#tcPublish').checked);
      };
    });
  }
  function bind(){
    if(!$('#tcAdmin'))return;
    $('#tcKind').onchange=e=>{category=e.target.value;search=$('#tcSearch').value='';draw();};
    $('#tcSearch').oninput=e=>{search=e.target.value;draw();};
    $('#tcAdd').onclick=()=>edit({kind:category==='offer'?'home':category});
    $('#tcPromo').onclick=()=>edit({kind:'offer'});
    $('#tcList').onclick=async e=>{
      const btn=e.target.closest('button');if(!btn)return;
      const r=rows.find(x=>x.id===btn.closest('[data-tc]').dataset.tc);
      if(btn.hasAttribute('data-edit'))return edit(r);
      if(await uiConfirm(btn.textContent+' '+describe(r)+'؟'))save(btn,r,r.info,!r.published);
    };
    draw();
  }
  ADM.routes.netadmin=async()=>{
    const title='إدارة الإنترنت والموبايل';
    if(!can('telecom.manage'))return {title,body:'غير مسموح'};
    const res=await call('DEV_NET_ADMIN');
    rows=res.catalog||[];
    return {title,body:res.success?view():esc(res.message)};
  };
  return {bind};
})();
// ───────── استطلاعات رأي الأعضاء (migration 194): العضو يصوّت مرة واحدة، والمجلس ينشئ وينشر ويقفل ويطبع النتائج ─────────
// بطاقة الرئيسية: استطلاعات مفتوحة لم يصوّت فيها العضو
function pollHomeCard() {
  const L = (S.homePolls || []).filter(p => p.isOpen && !(p.myVote || []).length); if (!L.length) return '';
  return `<div class="m-sec"><div class="m-sec-hd"><h3>🗳️ رأيك يهمنا</h3><a href="#/polls">الكل</a></div>
    ${L.slice(0, 2).map(p => `<a class="m-note poll-note" href="#/polls"><span>🗳️</span><div><b>${esc(p.title)}</b><small>${p.closeAt ? 'التصويت حتى ' + pollD(p.closeAt) : 'شارك برأيك في ثواني'}</small></div><i>‹</i></a>`).join('')}</div>`;
}
// ───────── تقرير المجلس الشهري (migration 195): لقطة شهرية تلقائية أول كل شهر + طباعة PDF ─────────
const brMonthNow = () => todayEg().slice(0, 7);
const brPrevMonth = m => { const [y, mo] = m.split('-').map(Number), d = new Date(y, mo - 2, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };
const brLbl = m => String(m || '').replace('-', '/');
const brDelta = (cur, prev, inv) => { cur = +cur || 0; prev = +prev || 0; if (!prev) return ''; const d = Math.round((cur - prev) * 100 / Math.abs(prev)); return d ? `<small class="${(d > 0) !== !!inv ? 'up' : 'dn'}">${d > 0 ? '▲' : '▼'} ${numAr(Math.abs(d))}٪ عن الشهر السابق</small>` : '<small>بدون تغيير</small>'; };
const canBoardRep = () => (isStaff() && (can('reports.view') || can('finance.view') || can('governance.view'))) || !!(S.me && S.me.profile && S.me.profile.boardRoleToday);
const brCurrentOnly = () => isBoardToday() && (!isStaff() || !can('users.manage'));
function boardRepView() {
  const r = S.brep || {}, f = r.finance || {}, b = r.benefits || {}, a = r.activities || {}, dv = r.devices || {}, g = r.grants || {}, mb = r.members || {};
  const late = r.late || [], lateN = late.reduce((s, x) => s + (+x.n || 0), 0);
  const kpi = (l, v, sub, c = '') => `<div class="br-kpi ${c}"><small>${l}</small><b>${v}</b>${sub || ''}</div>`;
  return `<div class="card br-hd"><div><small>تقرير المجلس الشهري</small><h2>شهر ${brLbl(r.month)}</h2>
      <span class="muted">${S.brepLive ? '● الشهر الجاري — أرقام حية حتى الآن' : 'لقطة محفوظة ' + (r.generatedAt ? ymd(new Date(r.generatedAt)) : '')}</span></div>
    <div class="br-tools">${brCurrentOnly() ? '' : `<input class="input" type="month" id="brM" value="${esc(r.month || '')}" max="${brMonthNow()}">`}
      <button class="btn" data-act="brPrint">🖨️ PDF</button>${S.brepLive ? '' : '<button class="btn sec" data-act="brRefresh" title="إعادة الحساب من القيود الحالية">↻ تحديث</button>'}</div></div>
  <div class="br-grid">
    ${kpi('الإيرادات', money(f.revenue), brDelta(f.revenue, f.prevRevenue), 'ok')}
    ${kpi('المصروفات', money(f.expense), brDelta(f.expense, f.prevExpense, true), 'bad')}
    ${kpi('الصافي', money((+f.revenue || 0) - (+f.expense || 0)), '', (+f.revenue || 0) >= (+f.expense || 0) ? 'ok' : 'bad')}
    ${kpi('المزايا للأعضاء', money(b.total), `<small>${numAr(b.people || 0)} مستفيد</small>`)}
    ${kpi('رصيد الدفاتر (تقديري)', money((+f.bank || 0) + (+f.cash || 0)), `<small>بنك ${money(f.bank)} · خزينة ${money(f.cash)} · عهد ${money(f.custody)}</small>`)}
    ${kpi('طلبات متأخرة', numAr(lateN), '', lateN ? 'bad' : 'ok')}
  </div>
  <div class="card"><h2>💰 الإيرادات والمصروفات حسب الحساب</h2>${(f.byAccount || []).map(x => `<div class="kv"><span>${esc(x.name)} <small class="muted">${esc(x.type)}</small></span><b class="${x.type === 'إيرادات' ? 'ok' : ''}">${money(x.amount)}</b></div>`).join('') || '<div class="empty">لا قيود في الشهر</div>'}</div>
  <div class="card"><h2>🤝 المزايا حسب النوع</h2>${(b.byCategory || []).map(x => `<div class="kv"><span>${esc(x.category)} <small class="muted">${numAr(x.people)} مستفيد</small></span><b>${money(x.total)}</b></div>`).join('') || '<div class="empty">لا مزايا مسجّلة</div>'}</div>
  <div class="card"><h2>🚌 الأنشطة والحجوزات</h2>
    <div class="kv"><span>حجوزات جديدة</span><b>${numAr(a.newBookings || 0)}</b></div><div class="kv"><span>إلغاءات</span><b>${numAr(a.cancelled || 0)}</b></div>
    ${(a.list || []).map(x => `<div class="kv"><span>${esc(x.title)} <small class="muted">${esc(String(x.date || '').replace(/-/g, '/'))}</small></span><b>${numAr(x.people)} مشترك${+x.present ? ' · حضر ' + numAr(x.present) : ''}</b></div>${+x.subsidy || +x.paid || +x.ratings ? `<div class="kv" style="font-size:13px"><span class="muted">↳ دعم النقابة ${money(x.subsidy)} · محصّل ${money(x.paid)}</span><span>${+x.ratings ? '⭐ ' + numAr(x.rating) + ' <small class="muted">(' + numAr(x.ratings) + ')</small>' : ''}</span></div>` : ''}`).join('')}
    ${(a.list || []).some(x => +x.subsidy) ? `<div class="kv"><span><b>إجمالي دعم النقابة للأنشطة</b></span><b>${money((a.list || []).reduce((t, x) => t + (+x.subsidy || 0), 0))}</b></div>` : ''}</div>
  <div class="card"><h2>📱 الأجهزة والمنح والعضوية</h2>
    <div class="kv"><span>طلبات أجهزة جديدة</span><b>${numAr(dv.requests || 0)}</b></div><div class="kv"><span>أجهزة سُلّمت</span><b>${numAr(dv.delivered || 0)}</b></div>
    <div class="kv"><span>طلبات منح مقدَّمة</span><b>${numAr(g.submitted || 0)}</b></div><div class="kv"><span>منح صُرفت</span><b>${numAr(g.paid || 0)} (${money(g.paidAmount)})</b></div><div class="kv"><span>منح مرفوضة</span><b>${numAr(g.rejected || 0)}</b></div>
    <div class="kv"><span>معيّنون جدد</span><b>${numAr(mb.new || 0)}</b></div><div class="kv"><span>بلغوا المعاش</span><b>${numAr(mb.retired || 0)}</b></div><div class="kv"><span>شكاوى ومقترحات</span><b>${numAr(mb.tickets || 0)}</b></div></div>
  <div class="card"><h2>⏰ الطلبات المتأخرة</h2>${late.map(x => `<div class="kv"><span>${esc(x.k)}</span><b class="${+x.n ? 'bad' : 'ok'}">${+x.n ? numAr(x.n) : '✓ لا يوجد'}</b></div>`).join('')}</div>`;
}
function boardRepHTML() {
  const r = S.brep || {}, f = r.finance || {}, b = r.benefits || {}, a = r.activities || {}, dv = r.devices || {}, g = r.grants || {}, mb = r.members || {};
  const th = x => `<thead><tr>${x.map(c => `<th${c[1] ? ` class="c" style="width:${c[1]}"` : ''}>${c[0]}</th>`).join('')}</tr></thead>`;
  const kpi = (l, v, c = '') => `<div class="ed-kpi ${c}"><small>${l}</small><b>${v}</b></div>`;
  const pct = (c, p) => { c = +c || 0; p = +p || 0; return p ? (c >= p ? '+' : '−') + numAr(Math.abs(Math.round((c - p) * 100 / p))) + '٪' : '—'; };
  const body = `<div class="ed-kpi4">${kpi('الإيرادات', money(f.revenue), 'green')}${kpi('المصروفات', money(f.expense), 'rose')}${kpi('الصافي', money((+f.revenue || 0) - (+f.expense || 0)))}${kpi('المزايا', money(b.total), 'amber')}</div>
    <div class="ed-sec">أولاً: الموقف المالي</div>
    <table class="ed-tbl">${th([['البند'], ['هذا الشهر', '110px'], ['الشهر السابق', '110px'], ['التغير', '70px']])}<tbody>
      <tr><td>الإيرادات</td><td class="c"><b>${money(f.revenue)}</b></td><td class="c">${money(f.prevRevenue)}</td><td class="c">${pct(f.revenue, f.prevRevenue)}</td></tr>
      <tr><td>المصروفات</td><td class="c"><b>${money(f.expense)}</b></td><td class="c">${money(f.prevExpense)}</td><td class="c">${pct(f.expense, f.prevExpense)}</td></tr>
      <tr><td>المزايا المقدَّمة للأعضاء</td><td class="c"><b>${money(b.total)}</b></td><td class="c">${money(b.prevTotal)}</td><td class="c">${pct(b.total, b.prevTotal)}</td></tr></tbody></table>
    <table class="ed-tbl">${th([['الحساب'], ['النوع', '80px'], ['المبلغ', '110px']])}<tbody>${(f.byAccount || []).map(x => `<tr><td>${esc(x.code)} — ${esc(x.name)}</td><td class="c">${esc(x.type)}</td><td class="c">${money(x.amount)}</td></tr>`).join('') || '<tr><td colspan="3" class="c">لا قيود في الشهر</td></tr>'}</tbody></table>
    <table class="ed-tbl">${th([['رصيد الدفاتر (تقديري) في آخر الشهر'], ['المبلغ', '110px']])}<tbody><tr><td>البنك (1102)</td><td class="c">${money(f.bank)}</td></tr><tr><td>الخزينة (1101)</td><td class="c">${money(f.cash)}</td></tr><tr><td>العُهد (1103)</td><td class="c">${money(f.custody)}</td></tr></tbody></table>
    <div class="ed-sec">ثانياً: المزايا حسب النوع</div>
    <table class="ed-tbl">${th([['النوع'], ['المستفيدون', '80px'], ['المبلغ', '110px']])}<tbody>${(b.byCategory || []).map(x => `<tr><td>${esc(x.category)}</td><td class="c">${numAr(x.people)}</td><td class="c">${money(x.total)}</td></tr>`).join('') || '<tr><td colspan="3" class="c">لا يوجد</td></tr>'}</tbody></table>
    <div class="ed-sec">ثالثاً: الأنشطة والحجوزات والأجهزة والمنح</div>
    <table class="ed-tbl">${th([['النشاط'], ['التاريخ', '72px'], ['المشتركون', '62px'], ['الحضور', '52px'], ['دعم النقابة', '80px'], ['المحصّل', '80px'], ['التقييم', '52px']])}<tbody>${(a.list || []).map(x => `<tr><td>${esc(x.title)}</td><td class="c">${esc(String(x.date || '').replace(/-/g, '/'))}</td><td class="c">${numAr(x.people)}</td><td class="c">${+x.present ? numAr(x.present) : '—'}</td><td class="c">${money(x.subsidy)}</td><td class="c">${money(x.paid)}</td><td class="c">${+x.ratings ? numAr(x.rating) + '/٥' : '—'}</td></tr>`).join('') || '<tr><td colspan="7" class="c">لا أنشطة في الشهر</td></tr>'}
      ${(a.list || []).length > 1 ? `<tr><td colspan="4"><b>الإجمالي</b></td><td class="c"><b>${money((a.list || []).reduce((t, x) => t + (+x.subsidy || 0), 0))}</b></td><td class="c"><b>${money((a.list || []).reduce((t, x) => t + (+x.paid || 0), 0))}</b></td><td></td></tr>` : ''}</tbody></table>
    <table class="ed-tbl">${th([['المؤشر'], ['العدد', '110px']])}<tbody>
      <tr><td>حجوزات أنشطة جديدة / إلغاءات</td><td class="c">${numAr(a.newBookings || 0)} / ${numAr(a.cancelled || 0)}</td></tr>
      <tr><td>طلبات أجهزة جديدة / سُلّمت</td><td class="c">${numAr(dv.requests || 0)} / ${numAr(dv.delivered || 0)}</td></tr>
      <tr><td>طلبات منح مقدَّمة / مصروفة / مرفوضة</td><td class="c">${numAr(g.submitted || 0)} / ${numAr(g.paid || 0)} / ${numAr(g.rejected || 0)}</td></tr>
      <tr><td>قيمة المنح المصروفة</td><td class="c">${money(g.paidAmount)}</td></tr>
      <tr><td>معيّنون جدد / بلغوا المعاش / شكاوى ومقترحات</td><td class="c">${numAr(mb.new || 0)} / ${numAr(mb.retired || 0)} / ${numAr(mb.tickets || 0)}</td></tr></tbody></table>
    <div class="ed-sec">رابعاً: الطلبات المتأخرة</div>
    <table class="ed-tbl">${th([['البند'], ['العدد', '80px']])}<tbody>${(r.late || []).map(x => `<tr><td>${esc(x.k)}</td><td class="c"><b>${+x.n ? numAr(x.n) : '—'}</b></td></tr>`).join('')}</tbody></table>`;
  return erpDoc({ kind: 'تقرير المجلس الشهري', code: 'BRD-M', refLbl: 'الشهر', refNo: brLbl(r.month), date: todayEg(),
    ctrl: [['الفترة', `${String(r.from || '').replace(/-/g, '/')} — ${String(r.to || '').replace(/-/g, '/')}`], ['عدد القيود', numAr(f.entries || 0)]],
    title: 'تقرير المجلس الشهري — ' + brLbl(r.month), sub: S.brepLive ? 'الشهر الجاري (حتى تاريخ الطباعة)' : 'لقطة الشهر المحفوظة', body, style: 'mod' });
}
async function brLoad(month, refresh) {
  if (brCurrentOnly()) { month = brMonthNow(); refresh = false; }
  const r = await call('REP_BOARD_MONTH', { month, refresh: !!refresh, asMember: brCurrentOnly() }); if (!r.success) { toast(r.message, true); return false; }
  S.brep = r.report; S.brepLive = r.live; return true;
}
function bindBoardRep() {
  if (!location.hash.startsWith('#/boardreport')) return;
  const app = $('#app'), m = $('#brM');
  if (m) m.onchange = () => { if (m.value) location.hash = '#/boardreport/' + m.value; };
  app.querySelectorAll('[data-act=brPrint]').forEach(b => b.onclick = () => printDoc(boardRepHTML()));
  app.querySelectorAll('[data-act=brRefresh]').forEach(b => b.onclick = async () => { if (await busy(b, () => brLoad(S.brep.month, true))) { toast('اتحدّث ✓'); render(); } });
}
// ───────── العدالة في التوزيع (migration 196): آخر استفادة ترفيهية لكل متقدم قبل توزيع الرحلة/المصيف، والأولوية لمن لم يستفد ─────────
const FAIR_TIER = { never: ['لم يستفد', 'ok', '🟢'], old: ['أكثر من سنة', 'ok', '🟢'], year: ['خلال سنة', 'warn', '🟡'], recent: ['خلال 3 شهور', 'bad', '🔴'] };
const fairD = s => s ? String(s).slice(0, 10).replace(/-/g, '/') : '—';
function fairView() {
  const r = S.fair || {}, sm = r.summary || {}, F = S.fairF || 'all', q = (S.fairQ || '').trim();
  const L = (r.items || []).filter(x => (F === 'all' || x.tier === F) && (!q || srchHas(q, x.name + ' ' + x.jobId)));
  const chip = (k, l, n) => `<button class="att-chip ${F === k ? 'on' : ''}" data-fairf="${k}">${l} <b>${numAr(n || 0)}</b></button>`;
  return `<div class="card"><h2>⚖️ العدالة في التوزيع — ${esc(r.title || '')}</h2>
      <div class="muted">مرتبون مقترحاً: من لم يستفد من رحلة/مصيف أولاً، ثم الأقدم استفادة، ثم الأقل عدداً في 3 سنوات، ثم الأسبق تقديماً. الحساب حتى ${fairD(r.refDate)} وبدون البدلات. للعرض فقط — لا يغيّر أي حجز.</div>
      <div class="att-chips fair-chips" style="margin-top:10px">${chip('all', 'الكل', sm.total)}${chip('never', '🟢 لم يستفد', sm.never)}${chip('old', '🟢 أكثر من سنة', sm.old)}${chip('year', '🟡 خلال سنة', sm.year)}${chip('recent', '🔴 خلال 3 شهور', sm.recent)}</div>
      <div class="row" style="margin-top:8px;gap:6px"><input class="input" id="fairQ" placeholder="بحث بالاسم أو الوظيفي" value="${esc(S.fairQ || '')}" style="flex:1"><button class="btn sec" data-act="fairPrint">🖨️ طباعة</button></div></div>
    <div class="card fair-list">${L.map(x => { const t = FAIR_TIER[x.tier] || FAIR_TIER.never; return `<div class="fair-it ${x.tier}">
        <span class="fair-rk">${numAr(x.rank)}</span><div class="fair-b"><b>${esc(x.name || '—')}</b><small><span dir="ltr">${esc(x.jobId || '')}</span>${x.workplace ? ' · ' + esc(x.workplace) : ''} · ${esc(x.refNo || '')} · ${esc(x.status || '')}</small>
        <small>${x.lastFun ? `آخر رحلة/مصيف: <b>${fairD(x.lastFun)}</b>${x.lastLeisureCat ? ' (' + esc(x.lastLeisureCat) + ')' : ''} · ${numAr(x.fun3)} مرة في 3 سنوات` : '<b>لم يستفد من رحلة أو مصيف من قبل</b>'}${x.lastAny ? ` · آخر ميزة: ${fairD(x.lastAny)} ${esc(x.lastAnyCat || '')}` : ''}</small></div>
        <span class="pill ${t[1]}">${t[2]} ${t[0]}</span></div>`; }).join('') || '<div class="empty">لا يوجد</div>'}</div>`;
}
function fairHTML() {
  const r = S.fair || {}, sm = r.summary || {};
  const rows = (r.items || []).map(x => `<tr><td class="c">${numAr(x.rank)}</td><td class="c"><b dir="ltr">${esc(x.jobId || '')}</b></td><td class="nm"><b>${esc(x.name || '')}</b></td><td>${esc(x.workplace || '')}</td>
    <td class="c">${esc(x.refNo || '')}</td><td class="c">${fairD(x.lastFun)}</td><td class="c">${numAr(x.fun3)}</td><td class="c"><b>${(FAIR_TIER[x.tier] || FAIR_TIER.never)[0]}</b></td></tr>`).join('');
  const body = `<div class="ed-kpi4"><div class="ed-kpi"><small>المتقدمون</small><b>${numAr(sm.total || 0)}</b></div><div class="ed-kpi green"><small>لم يستفد</small><b>${numAr(sm.never || 0)}</b></div>
      <div class="ed-kpi amber"><small>استفاد خلال سنة</small><b>${numAr((sm.year || 0) + (sm.recent || 0))}</b></div><div class="ed-kpi"><small>أكثر من سنة</small><b>${numAr(sm.old || 0)}</b></div></div>
    <div class="ed-box" style="font-size:12px">الترتيب المقترح: من لم يستفد من رحلة/مصيف أولاً، ثم الأقدم استفادة، ثم الأقل عدداً في 3 سنوات، ثم الأسبق تقديماً (بدون البدلات).</div>
    <table class="ed-tbl"><thead><tr><th class="c" style="width:30px">م</th><th class="c" style="width:64px">الوظيفي</th><th>الاسم</th><th>جهة العمل</th><th class="c" style="width:70px">الحجز</th><th class="c" style="width:76px">آخر استفادة</th><th class="c" style="width:44px">3 سنوات</th><th class="c" style="width:76px">الفئة</th></tr></thead><tbody>${rows}</tbody></table>`;
  return erpDoc({ kind: 'كشف العدالة في التوزيع', code: 'FAIR', refLbl: 'النشاط', refNo: r.title || '', date: todayEg(), ctrl: [['حتى تاريخ', fairD(r.refDate)]],
    title: 'كشف العدالة في التوزيع — ' + esc(r.title || ''), body, status: `${numAr(sm.never || 0)} لم يستفد`, statusCls: 'ok', style: 'mod' });
}
function bindFair() {
  if (!location.hash.startsWith('#/fair/')) return;
  const app = $('#app');
  app.querySelectorAll('[data-fairf]').forEach(b => b.onclick = () => { S.fairF = b.dataset.fairf; S.fairKeep = 1; render(); });
  const qi = $('#fairQ'); if (qi) qi.oninput = () => { S.fairQ = qi.value; clearTimeout(qi._t); qi._t = setTimeout(() => { S.fairKeep = 1; S.quiet = 1; render().finally(() => { S.quiet = 0; const n = $('#fairQ'); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }); }, 300); };
  app.querySelectorAll('[data-act=fairPrint]').forEach(b => b.onclick = () => printDoc(fairHTML()));
}
// ───────── خدمات المعاش (migration 197): العضو قبل معاشه بـ 6 شهور يعرف موعده والمستندات المطلوبة ومزاياه بعد المعاش،
//           والإدارة (retire.manage) تتابع «مهمة التكريم» لكل محال: مطلوب ← مُجدول ← تم / لا يلزم ─────────
const RET_ST = { 'مطلوب': 'warn', 'مُجدول': 'info', 'تم': 'ok', 'لا يلزم': '' };
function retireAdminView() {
  const r = S.retA || {}, F = S.retF || 'open', items = r.items || [];
  const L = items.filter(x => F === 'all' || (F === 'open' ? ['مطلوب', 'مُجدول'].includes(x.status) : x.status === F));
  const n = k => items.filter(x => k === 'open' ? ['مطلوب', 'مُجدول'].includes(x.status) : x.status === k).length;
  const chip = (k, l, c) => `<button class="att-chip ${F === k ? 'on' : ''}" data-retf="${k}">${l} <b>${numAr(c)}</b></button>`;
  const cfg = r.config || {};
  return `<div class="card"><h2>🎖️ خدمات المعاش والتكريم</h2>
      <div class="muted">كل عضو باقي على معاشه ${numAr(cfg.months || 6)} شهور أو أقل يوصله إشعار بالمستندات والمزايا، ويتفتح له هنا مهمة تكريم.</div>
      <div class="att-chips" style="margin-top:10px">${chip('open', 'مفتوحة', n('open'))}${chip('مطلوب', 'لم يُجدول', n('مطلوب'))}${chip('مُجدول', 'مُجدول', n('مُجدول'))}${chip('تم', 'تم التكريم', n('تم'))}${chip('all', 'الكل', items.length)}</div>
      <div class="row" style="margin-top:8px;gap:6px;flex-wrap:wrap"><button class="btn sec" data-act="retPrint">🖨️ كشف التكريم</button><button class="btn sec" data-act="retCfg">⚙️ المستندات والمزايا</button></div></div>
    <div class="card fair-list">${L.map(x => `<div class="fair-it ret-it">
        <span class="fair-rk">${+x.days > 0 ? numAr(Math.ceil(x.days / 30.4)) + '<small>ش</small>' : '✓'}</span>
        <div class="fair-b"><b>${esc(x.full_name || '—')}</b><small><span dir="ltr">${esc(x.job_id || '')}</span>${x.workplace ? ' · ' + esc(x.workplace) : ''}${x.job_title ? ' · ' + esc(x.job_title) : ''}</small>
          <small>المعاش: <b>${retD(x.ret_date)}</b>${+x.days > 0 ? ' (بعد ' + retLeft(x.days) + ')' : ''}${x.farewell_date ? ` · التكريم: <b>${retD(x.farewell_date)}</b>${x.place ? ' ' + esc(x.place) : ''}` : ''} · المستندات ${numAr((x.docs_done || []).length)}/${numAr((cfg.docs || []).length)}</small>
          ${x.notes ? `<small class="muted">📝 ${esc(x.notes)}</small>` : ''}</div>
        <div class="ret-acts"><span class="pill ${RET_ST[x.status] || ''}">${esc(x.status)}</span><button class="btn sm sec" data-retedit="${x.personId}">تحديث</button></div></div>`).join('') || '<div class="empty">لا يوجد</div>'}</div>
    ${(r.upcoming || []).length ? `<div class="card"><h3>⏳ بعدهم (خلال الـ 6 شهور اللي بعد كده)</h3><div class="fair-list">${r.upcoming.map(x => `<div class="fair-it"><div class="fair-b"><b${gridPP(x)}>${esc(x.full_name)}</b><small><span dir="ltr">${esc(x.job_id || '')}</span>${x.workplace ? ' · ' + esc(x.workplace) : ''} · المعاش ${retD(x.ret_date)}</small></div></div>`).join('')}</div></div>` : ''}`;
}
function retireHTML() {
  const r = S.retA || {}, L = (r.items || []).filter(x => x.status !== 'لا يلزم');
  const rows = L.map((x, i) => `<tr><td class="c">${numAr(i + 1)}</td><td class="c"><b dir="ltr">${esc(x.job_id || '')}</b></td><td class="nm"><b>${esc(x.full_name || '')}</b></td><td>${esc(x.workplace || '')}</td>
    <td class="c">${retD(x.ret_date)}</td><td class="c">${retD(x.farewell_date)}</td><td>${esc(x.place || '')}</td><td class="c"><b>${esc(x.status)}</b></td></tr>`).join('');
  const body = `<table class="ed-tbl"><thead><tr><th class="c" style="width:30px">م</th><th class="c" style="width:64px">الوظيفي</th><th>الاسم</th><th>جهة العمل</th><th class="c" style="width:76px">تاريخ المعاش</th><th class="c" style="width:76px">موعد التكريم</th><th>المكان</th><th class="c" style="width:64px">الحالة</th></tr></thead><tbody>${rows}</tbody></table>`;
  return erpDoc({ kind: 'كشف تكريم المحالين للمعاش', code: 'RETIRE', refLbl: 'العدد', refNo: numAr(L.length), date: todayEg(), title: 'كشف تكريم المحالين للمعاش', body,
    status: `${numAr(L.filter(x => x.status === 'تم').length)} تم`, statusCls: 'ok', style: 'mod', sigCols: () => [['شئون الأعضاء', ''], ['الأمين العام', ''], ['رئيس اللجنة', '']] });
}
async function retLoad() { const r = await call('RET_LIST'); if (r.success) S.retA = r; return r; }
function bindRetire() {
  const h = location.hash, app = $('#app');
  if (!h.startsWith('#/retireadmin')) return;
  app.querySelectorAll('[data-retf]').forEach(b => b.onclick = () => { S.retF = b.dataset.retf; S.retKeep = 1; render(); });
  app.querySelectorAll('[data-act=retPrint]').forEach(b => b.onclick = () => printDoc(retireHTML()));
  app.querySelectorAll('[data-act=retCfg]').forEach(b => b.onclick = () => {
    const c = (S.retA || {}).config || {};
    openModal(`<h3>⚙️ المستندات والمزايا</h3><form id="retCfgF">
      <label class="f"><span>التنبيه قبل المعاش بـ (شهور)</span><input class="input" name="months" type="number" min="1" max="24" value="${+c.months || 6}"></label>
      <label class="f"><span>المستندات المطلوبة (كل مستند في سطر)</span><textarea class="input" name="docs" rows="5">${esc((c.docs || []).join('\n'))}</textarea></label>
      <label class="f"><span>مزايا ما بعد المعاش (كل ميزة في سطر)</span><textarea class="input" name="benefits" rows="5">${esc((c.benefits || []).join('\n'))}</textarea></label>
      <div id="ferr"></div><div class="acts"><button class="btn" type="submit">حفظ</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`, () => {
      $('#retCfgF').onsubmit = async e => { e.preventDefault(); const d = formData(e.target), lines = s => String(s || '').split('\n').map(x => x.trim()).filter(Boolean);
        const r = await busy(e.target.querySelector('[type=submit]'), () => call('RET_CONFIG', { months: d.months, docs: lines(d.docs), benefits: lines(d.benefits) }));
        if (!r.success) { $('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
        closeModal(); toast('اتحفظ ✓'); render(); };
    });
  });
  app.querySelectorAll('[data-retedit]').forEach(b => b.onclick = () => {
    const x = ((S.retA || {}).items || []).find(i => i.personId === b.dataset.retedit); if (!x) return;
    const docs = ((S.retA || {}).config || {}).docs || [], done = x.docs_done || [];
    openModal(`<h3>🎖️ ${esc(x.full_name)}</h3><form id="retF">
      <div class="muted" style="margin-bottom:8px">المعاش ${retD(x.ret_date)}${x.phone ? ` · <a href="tel:${esc(x.phone)}" dir="ltr">${esc(x.phone)}</a>` : ''}</div>
      <label class="f"><span>الحالة</span><select class="input" name="status">${Object.keys(RET_ST).map(s => `<option ${x.status === s ? 'selected' : ''}>${s}</option>`).join('')}</select></label>
      <div class="grid2"><label class="f"><span>موعد التكريم</span><input class="input" type="date" name="farewell_date" value="${esc(x.farewell_date || '')}"></label>
        <label class="f"><span>المكان</span><input class="input" name="place" value="${esc(x.place || '')}" maxlength="120" placeholder="مقر النقابة"></label></div>
      ${docs.length ? `<div class="f"><span>المستندات المستلمة</span>${docs.map((d, i) => `<label class="row" style="gap:6px;align-items:center;margin:4px 0"><input type="checkbox" data-doc="${i}" ${done.includes(i) ? 'checked' : ''}> ${esc(d)}</label>`).join('')}</div>` : ''}
      <label class="f"><span>ملاحظات (هدية، شهادة، ...)</span><textarea class="input" name="notes" rows="2">${esc(x.notes || '')}</textarea></label>
      <label class="row" style="gap:6px;align-items:center"><input type="checkbox" name="notify" ${x.status === 'مُجدول' ? '' : 'checked'}> ابعت للعضو دعوة بموعد التكريم (لو الحالة مُجدول)</label>
      <div id="ferr"></div><div class="acts"><button class="btn" type="submit">حفظ</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`, m => {
      $('#retF').onsubmit = async e => { e.preventDefault(); const d = formData(e.target);
        const dd = [...m.querySelectorAll('[data-doc]')].filter(i => i.checked).map(i => +i.dataset.doc);
        const r = await busy(e.target.querySelector('[type=submit]'), () => call('RET_SAVE', { personId: x.personId, status: d.status, farewell_date: toEnDigits(d.farewell_date || ''), place: d.place, notes: d.notes, docs_done: dd, notify: d.notify && d.status === 'مُجدول' ? 'true' : '' }));
        if (!r.success) { $('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
        S.retA.items = S.retA.items.map(i => i.personId === x.personId ? r.item : i);
        closeModal(); toast(d.notify && d.status === 'مُجدول' ? 'اتحفظ ✓ ووصلت الدعوة للعضو' : 'اتحفظ ✓'); S.retKeep = 1; render(); };
    });
  });
}
// ───────── الإشعارات (v2.10.30): شاشة العضو/الإدارة + إرسال وتعديل وإخفاء الإشعارات (migration 199) ─────────
const NTF_LINKS = [['', 'بدون (صفحة الإشعارات)'], ['#/news', 'أخبار النقابة'], ['#/trips', 'الرحلات والفعاليات'], ['#/mytrips', 'رحلاتي'], ['#/grants', 'المنح'], ['#/card', 'بطاقتي'], ['#/wallet', 'محفظة مزاياي'], ['#/medical', 'الرعاية الطبية'], ['#/occasions', 'المناسبات والتهاني'], ['#/polls', 'استطلاعات الرأي'], ['#/calendar', 'التقويم'], ['#/profile', 'بياناتي']];
function ntfAdminView() {
  const d = S.ntfAdm || { items: [] }, e = S.ntfEdit || null, sel = S.ntfSel || [], aud = e ? e.audience : (S.ntfAud || 'all');
  const k = e ? e.kind : (S.ntfKind || 'إعلان');
  const sent = d.items.length, reach = d.items.filter(x => x.active).reduce((a, x) => a + (+x.read || 0), 0);
  const form = `<form id="ntfF" class="card nt-form" autocomplete="off">
    <h2>${e ? '✏️ تعديل إشعار' : '📣 إشعار جديد'}</h2>
    ${e ? '<div class="alert">التعديل بيغيّر النص جوه المنصة عند كل المستلمين. الإشعار الفوري اللي وصل على الموبايل مش بيتغير.</div>' : ''}
    <div class="nt-kinds" role="radiogroup" aria-label="نوع الإشعار">${NTF_KINDS.map(x => `<label class="${k === x[0] ? 'on' : ''}"><input type="radio" name="kind" value="${x[0]}" ${k === x[0] ? 'checked' : ''}><i>${x[1]}</i>${x[0]}</label>`).join('')}</div>
    <label class="f"><span>العنوان <small class="muted" id="ntT">${(e ? e.title : '').length}/120</small></span><input class="input" name="title" maxlength="120" required value="${esc(e ? e.title : '')}" placeholder="مثال: بدء الحجز لمصيف 2027"></label>
    <label class="f"><span>نص الإشعار <small class="muted" id="ntB">${(e && e.body || '').length}/500</small></span><textarea class="input" name="body" rows="3" maxlength="500" placeholder="التفاصيل باختصار…">${esc(e && e.body || '')}</textarea></label>
    <label class="f"><span>يفتح عند الضغط عليه</span><select class="input" name="link">${NTF_LINKS.map(l => `<option value="${l[0]}" ${(e ? e.link || '' : '') === l[0] ? 'selected' : ''}>${l[1]}</option>`).join('')}</select></label>
    ${e ? `<div class="nt-aud-ro">المستلمون: <b>${e.audience === 'all' ? 'كل الأعضاء' : `${e.segment ? esc(e.segment) + ' · ' : ''}${numAr(e.total)} عضو`}</b></div>` : `
    <div class="f"><span class="nt-lbl">المستلمون</span><div class="nt-seg"><button type="button" data-ntaud="all" class="${aud === 'all' ? 'on' : ''}">👥 كل الأعضاء <small>${d.members || 0}</small></button><button type="button" data-ntaud="persons" class="${aud === 'persons' ? 'on' : ''}">🎯 أعضاء محددين${sel.length ? ` <small>${sel.length}</small>` : ''}</button><button type="button" data-ntaud="segment" class="${aud === 'segment' ? 'on' : ''}">🧩 حسب الاهتمام</button></div></div>
    ${aud === 'segment' ? `<div class="nt-segs">${S.ntfSegs ? S.ntfSegs.map(g => `<button type="button" data-ntseg="${g.key}" class="${S.ntfSeg === g.key ? 'on' : ''}" ${g.count ? '' : 'disabled'}><b>${esc(g.label)}</b><small>${esc(g.hint)}</small><em>${g.count} عضو</em></button>`).join('') : '<small class="muted">جارِ حساب الشرائح…</small>'}</div>` : ''}
    ${aud === 'persons' ? `<div class="nt-pick"><input class="input" id="ntQ" placeholder="ابحث بالاسم أو الرقم الوظيفي…" inputmode="search"><div id="ntRes" class="nt-res"></div>
      <div class="nt-sel">${sel.map(p => `<span>${esc(p.name)}<button type="button" data-ntrm="${p.id}" aria-label="إزالة">×</button></span>`).join('') || '<small class="muted">لسه ما اخترتش حد</small>'}</div></div>` : ''}`}
    <div class="nt-prev"><small>معاينة على الموبايل</small><div class="nt-phone"><i>🔔</i><div><b id="ntPT">${esc(e ? e.title : 'عنوان الإشعار')}</b><span id="ntPB">${esc(e && e.body || 'نص الإشعار هيظهر هنا')}</span></div><em>نقابتي · دلوقتي</em></div></div>
    <div id="ferr"></div>
    <div class="acts"><button class="btn gold" type="submit">${e ? '💾 حفظ التعديل' : '📤 إرسال الآن'}</button>${e ? '<button class="btn sec" type="button" data-act="ntfCancel">إلغاء</button>' : ''}</div></form>`;
  const list = d.items.map(x => { const gk = ntfGrp(x.kind), pct = x.total ? Math.round(100 * x.read / x.total) : 0, at = new Date(x.at);
    return `<div class="nt-sent${x.active ? '' : ' off'}"><i class="nt-ic g-${gk}">${ntfIcon(x.kind)}</i>
      <div class="nt-sx"><b>${esc(x.title)}</b>${x.body ? `<span class="nt-bd">${esc(x.body)}</span>` : ''}
        <span class="nt-mt"><em class="g-${gk}">${esc(x.kind)}</em><span>${x.audience === 'all' ? '👥 كل الأعضاء' : x.segment ? `🧩 ${esc(x.segment)} · ${numAr(x.total)} عضو` : `🎯 ${numAr(x.total)} عضو${(x.names || []).length ? ': ' + esc(x.names.slice(0, 3).join('، ')) + (x.total > 3 ? '…' : '') : ''}`}</span><span>${ymd(at)} · ${hm12(at)}</span>${x.by ? `<span>✍️ ${esc(x.by)}</span>` : ''}${x.updatedAt && x.active ? '<span>معدّل</span>' : ''}${x.active ? '' : '<span class="pill bad">مخفي</span>'}</span>
        <div class="nt-bar" title="قرأه ${x.read} من ${numAr(x.total)}"><s style="width:${pct}%"></s></div><small class="muted">قرأه ${x.read} من ${numAr(x.total)} (${pct}%)</small></div>
      <div class="nt-sa"><button class="btn sm sec" data-ntedit="${x.id}">✏️ تعديل</button><button class="btn sm ${x.active ? 'sec' : ''}" data-nthide="${x.id}" data-show="${x.active ? '' : '1'}">${x.active ? '🙈 إخفاء' : '👁️ إظهار'}</button></div></div>`; }).join('');
  return `<div class="nt-stats"><div><b>${d.members || 0}</b><small>عضو له حساب</small></div><div><b>${d.pushSubs || 0}</b><small>مفعّل إشعارات الموبايل</small></div><div><b>${sent}</b><small>إشعار مُرسل</small></div><div><b>${reach}</b><small>قراءة</small></div></div>
    <div class="nt-adm">${form}<div class="card"><h2>📬 الإشعارات المرسلة</h2>${list || '<div class="empty">لسه ما اتبعتش إشعارات من هنا. أخبار النقابة الجديدة بتوصل الأعضاء كإشعار تلقائياً.</div>'}</div></div>`;
}
// ───────── تقرير الاستخدام (REP_USAGE — مدير النظام فقط) ─────────
// انتشار الحسابات بين الأعضاء، الدخول اليومي، نشاط الأعضاء، استخدام الوحدات (عمليات الكتابة)، جهات العمل، ومستخدمو الإدارة.
const USG_MOD = { core: 'الأعضاء والملفات', activities: 'الأنشطة والحجوزات', finance: 'المالية والقيود', treasury: 'الخزينة والشيكات',
  governance: 'المجلس والقرارات', benefits: 'سجل المزايا', grants: 'المنح' };
const usgPct = (a, b) => b ? Math.round(100 * a / b) : 0;
function usageView() {
  const r = S.usage || {}, m = r.members || {}, s = r.staff || {}, l = r.logins || {}, a = r.memberActions || {}, n = r.days || 30;
  const kpi = (i, v, t, sub = '') => `<div class="kpi"><i>${i}</i><div><b>${v}</b><small>${t}${sub ? `<br><span class="muted">${sub}</span>` : ''}</small></div></div>`;
  const days = r.daily || [], mx = Math.max(1, ...days.map(d => d.member + d.staff));
  const bars = `<div class="usg-bars" role="img" aria-label="الدخول اليومي">${days.map(d => `<span title="${esc(fmtDate(d.d))}: أعضاء ${d.member} · إدارة ${d.staff}${d.failed ? ' · فاشل ' + d.failed : ''}">
      <i class="m" style="height:${(100 * d.member / mx).toFixed(1)}%"></i><i class="s" style="height:${(100 * d.staff / mx).toFixed(1)}%"></i></span>`).join('')}</div>
    <div class="usg-leg"><span><i class="m"></i>أعضاء</span><span><i class="s"></i>الإدارة</span><span class="muted">آخر ${numAr(n)} يوماً</span></div>`;
  const acts = [['🎫', 'حجز نشاط', a.bookings], ['🎁', 'طلب منحة', a.grants], ['✏️', 'طلب تعديل بيانات', a.changes], ['🪪', 'عضو حدّث ملفه', a.profileUpdates],
    ['💬', 'شكوى/مقترح', a.tickets], ['⭐', 'تقييم نشاط', a.ratings], ['🗳️', 'صوت في استطلاع', a.votes]];
  return `<div class="card"><form id="usgF" class="row" style="align-items:center">
      <b style="flex:1">📊 استخدام المنصة</b>
      <select class="input" name="days" style="max-width:160px">${[7, 30, 90, 180].map(d => `<option value="${d}" ${+n === d ? 'selected' : ''}>آخر ${numAr(d)} يوماً</option>`).join('')}</select>
    </form>
    <p class="muted" style="margin:6px 0 0">الدخول يُحسب من آخر دخول لكل حساب؛ سجل الدخول التفصيلي للأعضاء بدأ 14 ديسمبر 2026. الاستخدام = عمليات الحفظ فقط (التصفح لا يُسجَّل).</p></div>
    <div class="kpis">
      ${kpi('👥', numAr(m.accounts), 'عضو له حساب', `${numAr(usgPct(m.accounts, m.total))}% من ${numAr(m.total)} عضو`)}
      ${kpi('✅', numAr(m.activePeriod), `دخل خلال ${numAr(n)} يوماً`, `${numAr(usgPct(m.activePeriod, m.total))}% من الأعضاء`)}
      ${kpi('📅', numAr(m.active7), 'دخل هذا الأسبوع')}
      ${kpi('🔔', numAr(m.push), 'فعّل الإشعارات')}
      ${kpi('🛡️', `${numAr(s.activePeriod)} / ${numAr(s.total)}`, 'حسابات إدارة نشطة')}
      ${kpi('🔑', numAr(l.ok), 'عملية دخول', `${numAr(l.failed)} فاشلة · ${numAr(l.newDevices)} جهاز جديد`)}
    </div>
    <div class="card"><h2>الدخول اليومي</h2>${bars}</div>
    <div class="card"><h2>ماذا فعل الأعضاء خلال الفترة</h2><div class="kpis">${acts.map(([i, t, v]) => kpi(i, numAr(v), t)).join('')}</div></div>
    ${grid('usgMod', [
      { t: 'الوحدة', v: x => esc(USG_MOD[x.module] || x.module), raw: x => USG_MOD[x.module] || x.module },
      { t: 'عمليات الحفظ', v: x => numAr(x.writes), raw: x => x.writes, num: 1 },
      { t: 'مستخدمون', v: x => numAr(x.users), raw: x => x.users, num: 1 },
    ], r.modules, { title: '🧩 استخدام الوحدات', file: 'usage-modules', empty: 'لا عمليات في الفترة' })}
    ${grid('usgWp', [
      { t: 'جهة العمل', v: x => esc(x.workplace), raw: x => x.workplace },
      { t: 'الأعضاء', v: x => numAr(x.members), raw: x => x.members, num: 1 },
      { t: 'لهم حساب', v: x => numAr(x.accounts), raw: x => x.accounts, num: 1 },
      { t: `دخلوا (${n} يوماً)`, v: x => numAr(x.activePeriod), raw: x => x.activePeriod, num: 1 },
      { t: 'نسبة الانتشار', v: x => { const p = usgPct(x.accounts, x.members); return `<span class="pill ${p >= 50 ? 'ok' : p >= 20 ? 'warn' : 'bad'}">${numAr(p)}%</span>`; }, raw: x => usgPct(x.accounts, x.members), num: 1 },
    ], r.byWorkplace, { title: '🏢 حسب جهة العمل', file: 'usage-workplaces', empty: 'لا بيانات' })}
    ${grid('usgStf', [
      { t: 'الحساب', v: x => `<b>${esc(x.username || '')}</b>`, raw: x => x.username || '' },
      { t: 'الاسم', v: x => esc(x.name || '—'), raw: x => x.name || '' },
      { t: 'الأدوار', v: x => esc((x.roles || []).join('، ')), raw: x => (x.roles || []).join('، ') },
      { t: 'آخر دخول', v: x => x.lastLogin ? dt(String(x.lastLogin).slice(0, 16).replace('T', ' ')) : '<span class="muted">لم يدخل</span>', raw: x => x.lastLogin || '' },
      { t: 'مرات الدخول', v: x => numAr(x.logins), raw: x => x.logins, num: 1 },
      { t: 'عمليات الحفظ', v: x => numAr(x.writes), raw: x => x.writes, num: 1 },
    ], r.staffUsers, { title: '🛡️ حسابات الإدارة', file: 'usage-staff', empty: 'لا حسابات' })}`;
}
function bindUsage() {
  const f = $('#usgF'); if (!f) return;
  f.days.onchange = () => { S.usgDays = +f.days.value; render(); };
}
// h.startsWith('#/usage')
ADM.routes['usage'] = async (h, app) => {
  const title = 'تقرير الاستخدام'; S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>'));
  const r = await call('REP_USAGE', { days: S.usgDays || 30 }); if (!r.success) { toast(r.message, true); return null; }
  S.usage = r.report;
  return { title, body: usageView() };
};
// ───────── المالية والخزينة (بوابة التنقّل المؤسسية الموحّدة + دورة طلبات الصرف والشيكات) ─────────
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
            <b style="font-size:16px;color:var(--brand)">${money(g.amount)}</b>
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
            <b style="font-size:18px;color:var(--brand)">${money(r.amount)}</b>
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
    ${kvh('السند', c.decision ? '⚖️ قرار ' + esc(c.decision.decision_no + ' — ' + c.decision.text) : c.basis === 'اللائحة المالية' ? '📜 اللائحة المالية (منح الزواج والوفاة والعهد والسلف)' : esc(c.basis || '—'))}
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
function duesReportHTML(d, recon) {
  d = d || {}; const sp = d.split || { local: 6 }, R = recon || [], all = R.reduce((x, r) => x + +r.transfers, 0);
  const rows = R.map((x, i) => `<tr><td class="c">${numAr(i + 1)}</td><td class="c"><b>${esc(x.year)}</b></td><td class="c">${numAr(x.count)}</td><td class="n"><b>${money(x.transfers)}</b></td><td class="c">${numAr(x.members)}</td><td class="n">${money(x.expected)}</td></tr>`).join('')
    || '<tr><td colspan="6" class="c">لا توجد تحويلات مسجّلة</td></tr>';
  return erpDoc({
    kind: 'تقرير إيرادات', code: 'DUES',
    refLbl: 'الحساب', refNo: '4101 — تحويلات النقابة العامة',
    title: 'بيان تحويلات النقابة العامة (حصة اللجنة من الاشتراكات)', sub: 'الأثر المالي من التحويلات الفعلية فقط — المرجع الاسترشادي غير محاسبي',
    body: edMoney(all, 'إجمالي التحويلات الواردة المسجّلة (حـ/ 4101)') + `<div class="ed-sec">التحويلات حسب السنة</div>
      <table class="ed-tbl"><thead><tr><th class="c" style="width:32px">م</th><th class="c">السنة</th><th class="c">عدد التحويلات</th><th class="n">المحوَّل فعلاً</th><th class="c">أعضاء النقابة العامة النشطون</th><th class="n">مرجع استرشادي (${numAr(sp.local)})</th></tr></thead>
      <tbody>${rows}</tbody><tfoot><tr><th colspan="3">الإجمالي</th><th class="n">${money(all)}</th><th colspan="2"></th></tr></tfoot></table>
      <div class="ed-box" style="font-size:12px">الاشتراكات المستقطعة من المرتبات غير ثابتة شهرياً؛ المرجع (${numAr(sp.local)} × الأعضاء × الشهور) للاسترشاد والمتابعة مع النقابة العامة فقط ولا يُقيد محاسبياً.</div>`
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
      <table class="ed-tbl"><thead><tr><th class="c" style="width:36px">م</th><th>تاريخ الصرف</th><th class="c">رقم الشيك</th><th>صاحب العهدة</th><th>الغرض والبيان</th><th class="c">العمر</th><th class="n">المبلغ</th></tr></thead>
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
      <table class="ed-tbl"><thead><tr><th class="c" style="width:36px">م</th><th>التاريخ</th><th class="c">المستند / الشيك</th><th>البيان التفصيلي</th><th class="c">الحالة</th><th class="n">المبلغ</th></tr></thead>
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
      [3, 'إجمالي الإيرادات المحققة', `<b>${money(revTot)}</b>`],
      [3, 'إجمالي المصروفات والأعباء', `<b>${money(expTot)}</b>`],
      [3, surplus >= 0 ? 'صافي فائض الفترة' : 'صافي عجز الفترة', `<b style="color:${surplus >= 0 ? '#166534' : '#991b1b'}">${money(Math.abs(surplus))}</b>`],
      [3, 'نقدية بالبنك والخزينة (1101+1102)', `<b>${money(accVal('1101') + accVal('1102'))}</b>`],
    ]) + `<div class="ed-sec">أولاً: الحساب الختامي — قائمة الإيرادات والمصروفات (${dt(t.from)} ← ${dt(t.to)})</div>
      <table class="ed-tbl"><thead><tr><th class="c" style="width:76px">رقم الحساب</th><th>بيان الحساب / المجموعة المحاسبية</th><th class="n" style="width:140px">المبلغ</th><th class="c" style="width:72px">الوزن %</th></tr></thead>
      <tbody>
        <tr style="background:#eee8f7;font-weight:800;color:#46256b"><td colspan="2">١. الإيرادات المحققة خلال الفترة</td><td class="n">${money(revTot)}</td><td class="c">١٠٠٪</td></tr>
        ${renderSec(rev, revTot, 'لا توجد إيرادات مسجّلة في الفترة')}
        <tr style="background:#eee8f7;font-weight:800;color:#46256b"><td colspan="2">٢. المصروفات والمنح والأنشطة خلال الفترة</td><td class="n">${money(expTot)}</td><td class="c">١٠٠٪</td></tr>
        ${renderSec(exp, expTot, 'لا توجد مصروفات مسجّلة في الفترة')}
      </tbody>
      <tfoot><tr><th colspan="2">${surplus >= 0 ? 'صافي فائض الإيرادات عن المصروفات المرحّل لقائمة المركز المالي' : 'صافي عجز الفترة المرحّل لقائمة المركز المالي'}</th><th class="n">${money(Math.abs(surplus))}</th><th class="c">${revTot > 0 ? pct(Math.abs(surplus), revTot) : '—'}</th></tr></tfoot></table>
      <div class="ed-sec">ثانياً: الميزانية العمومية (قائمة المركز المالي) كما في ${dt(t.to)}</div>
      <table class="ed-tbl"><thead><tr><th class="c" style="width:76px">رقم الحساب</th><th>بيان الأصول والخصوم وصافي الأرصدة والصناديق</th><th class="n" style="width:140px">الرصيد</th><th class="c" style="width:72px">الوزن %</th></tr></thead>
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
      [4, 'إجمالي حركة الفترة (مدين / دائن)', `<b>${money(mvDr)} / ${money(mvCr)}</b>`],
      [4, 'إجمالي الأرصدة الختامية (مدين / دائن)', `<b>${money(clDr)} / ${money(clCr)}</b>`],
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
      [4, 'إجمالي الإيرادات (مقدّر / فعلي)', `${money(rv.bt)} / <b>${money(rv.at)}</b>`],
      [4, 'إجمالي المصروفات (مقدّر / فعلي)', `${money(ex.bt)} / <b>${money(ex.at)}</b>`],
      [4, 'صافي الفائض أو العجز (مقدّر / فعلي)', `${money(estSurplus)} / <b>${money(actSurplus)}</b>`],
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
      [3, 'إجمالي الإيرادات', `<b>${money(f.revenue)}</b>`],
      [3, 'إجمالي المصروفات', `<b>${money(f.expense)}</b>`],
      [3, 'رصيد البنك الدفتري الحالي', `<b>${money(f.bank)}</b>`],
      [4, 'صافي الفائض / (العجز)', `<b>${money(+f.revenue - +f.expense)}</b>`],
      [4, 'إجمالي المزايا الممنوحة للأعضاء', `<b>${money(b.total)} (${numAr(b.people)} مستفيد)</b>`],
      [4, 'عُهد تحت التسوية حالياً', `<b>${money(f.custody)}</b>`],
    ]) + `<div class="ed-sec">أولاً: هيكل العضوية حسب التنظيم النقابي والحالة</div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
        <table class="ed-tbl"><thead><tr><th>التنظيم النقابي</th><th class="n">العدد</th></tr></thead><tbody>${orgRows}</tbody></table>
        <table class="ed-tbl"><thead><tr><th>حالة العضوية</th><th class="n">العدد</th></tr></thead><tbody>${memRows}</tbody></table>
      </div>
      <div class="ed-sec">ثانياً: بيان الإيرادات والمصروفات حسب الحساب</div>
      <table class="ed-tbl"><thead><tr><th class="c" style="width:68px">الكود</th><th>اسم الحساب</th><th class="c" style="width:90px">النوع</th><th class="n">المبلغ</th></tr></thead><tbody>${accRows}</tbody></table>
      <div class="ed-sec">ثالثاً: المزايا والمنح والخدمات الاجتماعية</div>
      <table class="ed-tbl"><thead><tr><th>بند الميزة / المنحة</th><th class="c">عدد المستفيدين</th><th class="n">الإجمالي</th></tr></thead><tbody>${benRows}</tbody></table>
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
      [3, 'إجمالي الإيرادات السنوية', `<b>${money(f.revenue)}</b>`],
      [3, 'إجمالي المصروفات السنوية', `<b>${money(f.expense)}</b>`],
      [3, surplus >= 0 ? 'فائض العام' : 'عجز العام', `<b>${money(Math.abs(surplus))}</b>`],
      [4, 'رصيد البنك الدفتري الحالي', `<b>${money(f.bank)}</b>`],
      [4, 'العُهد المفتوحة تحت التسوية', `<b>${money(f.custody)}</b>`],
      [4, 'إجمالي المزايا والمنح للأعضاء', `<b>${money(b.total)} (${numAr(b.beneficiaries || b.people || 0)} مستفيد)</b>`],
    ]) + `<div class="ed-sec">أولاً: العضوية — النقابة العامة والجمعية العمومية</div>
      ${annualMembershipHTML(A)}
      <div class="ed-sec">ثانياً: نشاط مجلس الإدارة والاجتماعات والقرارات (${numAr(meets.length)} جلسة · ${numAr(decs.length)} قرار)</div>
      <table class="ed-tbl"><thead><tr><th class="c" style="width:36px">م</th><th>عنوان الجلسة</th><th class="c">التاريخ</th><th class="c">الحضور</th><th class="c">القرارات</th></tr></thead><tbody>${meetRows}</tbody></table>
      <div class="ed-sec">ثالثاً: ملخص الحساب الختامي للإيرادات والمصروفات</div>
      <table class="ed-tbl"><thead><tr><th class="c" style="width:68px">الكود</th><th>الحساب</th><th class="c" style="width:90px">الطبيعة</th><th class="n">المبلغ</th></tr></thead><tbody>${accRows}</tbody></table>
      <div class="ed-sec">رابعاً: المزايا والمنح والخدمات الاجتماعية المؤداة للأعضاء</div>
      <table class="ed-tbl"><thead><tr><th>بند الخدمة / الميزة</th><th class="c">عدد المستفيدين</th><th class="n">الإجمالي</th></tr></thead><tbody>${benRows}</tbody></table>`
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
      dispTxt = `توريد ورد مبلغ (${money(ret)}) بطريقة (${esc(st.return_mode || 'رد نقدي للخزينة')})` + (Math.abs(rem) > 0.005 ? ` · ومتبقي (${money(rem)})` : ' — رصيد العهدة مقفل بالكامل ✓');
    } else if (st.return_mode === 'ترحيل' || rem > 0.005) {
      dispTxt = `ترحيل الفائض المتبقي وقدره (${money(unspent)}) كرصيد مرحّل للعهدة التالية لنفس صاحب العهدة` + (st.carried_to_info ? ` (استُخدم في تسوية شيك ${esc(st.carried_to_info.cheque_no || '')} بتاريخ ${dt(st.carried_to_info.settle_date)})` : ' (جاهز للترحيل الآلي)');
    }
  } else if (unspent < -0.005) {
    dispTxt = `زيادة منصرف عن المتاح بمبلغ (${money(Math.abs(unspent))}) — ${st.decision ? 'معتمدة بقرار رقم ' + esc(st.decision.decision_no) : 'تُعالج وفق الاعتماد المالي'}`;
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
        <div class="ed-kpi"><small>${isGrp ? 'إجمالي الشيكات المجمّعة' : 'قيمة شيك العهدة'}</small><b>${money(adv)}</b></div>
        <div class="ed-kpi amber"><small>رصيد مرحّل من قبل${subs ? ' + اشتراكات' : ''}</small><b>${money(prev + subs)}</b></div>
        <div class="ed-kpi green"><small>إجمالي ميزانية التسوية</small><b>${money(avail)}</b></div>
        <div class="ed-kpi rose"><small>المنصرف الفعلي بالفواتير</small><b>${money(spent)}</b></div>
      </div>`
    + edGrid([
      [4, 'رقم قيد اليومية المرحّل', st.entry_no ? `<span class="dt"><b>${esc(st.entry_no)}</b></span>` : 'مسودة (قبل الترحيل)'],
      [5, 'قرار مجلس الإدارة المرتبط', st.decision ? `قرار (${esc(st.decision.decision_no)}) — ${esc(st.decision.text)}` : 'صرف وتسوية وفق اللائحة المالية'],
      [3, 'مُعد التسوية بالمنظومة', esc(st.created_by_name || 'الإدارة المالية')],
    ])
    + `<div class="ed-sec">أولاً: تفاصيل الشيكات ${isGrp ? 'المجمّعة' : 'المسوّاة'} (${numAr(chqs.length)} شيك)</div>
      <table class="ed-tbl">
        <thead><tr><th class="c" style="width:32px">م</th><th class="c" style="width:105px">رقم الشيك</th><th class="c" style="width:95px">تاريخ الإصدار</th><th>الغرض والبيان عند الصرف</th><th class="c" style="width:155px">حالة الشيك</th><th class="n" style="width:100px">المبلغ</th></tr></thead>
        <tbody>${chqRows}</tbody>
        <tfoot><tr><th colspan="5">إجمالي قيمة الشيكات المشمولة في التسوية (حـ/ 1103 عُهد تحت التسوية)</th><th class="n">${money(adv)}</th></tr></tfoot>
      </table>`
    + `<div class="ed-sec">ثانياً: بيان الفواتير والمصروفات المدرجة (${numAr(lines.length)} بند)</div>
      <table class="ed-tbl">
        <thead><tr><th class="c" style="width:30px">م</th><th class="c" style="width:76px">التاريخ</th><th style="width:165px">التصنيف المحاسبي</th><th>البيان والملاحظات والمستفيدون</th><th class="n" style="width:96px">المبلغ</th></tr></thead>
        <tbody>${lineRows}</tbody>
        <tfoot><tr><th colspan="4">إجمالي مبلغ الفواتير والمصروفات الفعلية المعتمدة</th><th class="n">${money(spent)}</th></tr></tfoot>
      </table>`
    + (byAcc.length > 1 ? `<div class="ed-sec">ثالثاً: ملخص التوزيع المحاسبي على حسابات المصروفات</div>
      <table class="ed-tbl"><thead><tr><th class="c" style="width:90px">كود الحساب</th><th>اسم الحساب بدليل الحسابات</th><th class="c" style="width:90px">عدد البنود</th><th class="n" style="width:135px">الإجمالي المحمّل</th></tr></thead>
      <tbody>${accRows}</tbody></table>` : '')
    + `<div class="ed-sec">${byAcc.length > 1 ? 'رابعاً' : 'ثالثاً'}: الموقف المالي النهائي للسلفة وبيان المبالغ المتبقية</div>
      <table class="ed-tbl">
        <tbody>
          <tr><td>(+) إجمالي الشيكات المنصرفة كعهدة</td><td class="n" style="width:160px"><b>${money(adv)}</b></td></tr>
          ${prev ? `<tr><td>(+) رصيد فائض مرحّل من عهدة سابقة${st.carried_from_info ? ` (شيك رقم ${esc(st.carried_from_info.cheque_no || '—')} بتاريخ ${dt(st.carried_from_info.settle_date)})` : ''}</td><td class="n"><b>${money(prev)}</b></td></tr>` : ''}
          ${subs ? `<tr><td>(+) اشتراكات وتحصيلات نقدية مضافة على العهدة (حـ/ 4201)</td><td class="n"><b>${money(subs)}</b></td></tr>` : ''}
          <tr style="background:#ecfdf5;font-weight:800"><td>(=) إجمالي ميزانية التسوية المتاحة تحت يد صاحب العهدة</td><td class="n ed-in">${money(avail)}</td></tr>
          <tr><td>(−) يُخصم: إجمالي المصروفات الفعلية المسوّاة بالمستندات</td><td class="n ed-out">${money(spent)}</td></tr>
          <tr style="background:#fffbeb;font-weight:800"><td>(=) الفائض / الرصيد قبل التوريد أو الترحيل</td><td class="n">${money(unspent)}</td></tr>
          ${ret ? `<tr><td>(−) المبلغ المورّد / المردود فعلياً (${esc(st.return_mode || 'رد نقدي')})</td><td class="n">${money(ret)}</td></tr>` : ''}
        </tbody>
        <tfoot>
          <tr><th>صافي الرصيد المتبقي بذمة صاحب العهدة بعد التسوية</th><th class="n">${money(rem)}</th></tr>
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
        <b>${money(rep.opening)}</b>
      </div>
      <div class="ed-kpi4">
        <div class="ed-kpi"><small>رصيد أول المدة</small><b>${money(rep.opening)}</b></div>
        <div class="ed-kpi green"><small>إجمالي الوارد والإيداعات (+)</small><b>+ ${money(rep.total_debit)}</b></div>
        <div class="ed-kpi rose"><small>إجمالي المنصرف والشيكات (−)</small><b>− ${money(rep.total_credit)}</b></div>
        <div class="ed-kpi amber"><small>الرصيد الدفتري الختامي</small><b>${money(rep.closing)}</b></div>
      </div>`
    + edGrid([
      [4, 'شيكات صادرة لم تُصرف من البنك حتى تاريخه', `<b>${money(rep.uncleared_cheques_total)} (${numAr(rep.uncleared_cheques_count)} شيك)</b>`],
      [4, 'إيداعات بالطريق لم تظهر بالبنك', `<b>${money(rep.uncleared_deposits_total)}</b>`],
      [4, 'الرصيد المتوقع بكشف البنك', `<b>${money(rep.expected_bank_balance)}</b>`],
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
    + `<div class="ed-sec">ثانياً: سجل الشيكات البنكية الصادرة خلال الفترة (${numAr(cs.total_count || 0)} شيك — الصحيح منها ${numAr(cs.valid_count || 0)} بقيمة ${money(cs.valid_amount)})</div>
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
            <th class="n" style="width:84px">المبلغ</th>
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
        <div class="ed-kpi green"><small>شيكات صحيحة (${numAr(validChqs.length)})</small><b>${money(validTot)}</b></div>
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
          <th class="n" style="width:10%">المبلغ</th>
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
        <div class="ed-kpi amber"><small>متبقي (${numAr(tRem)}) · معلّق (${numAr(tOut)})</small><b>${money(tOutAmt)}</b></div>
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
    <td class="nm"><b${gridPP(m)}>${esc(m.full_name)}</b></td>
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
      <td class="tp-nm"><b${gridPP(g)}>${esc(g.full_name)}</b> <small class="muted">${esc(g.member_no || '')}${g.org ? ' — ' + esc(g.org) : ''}</small></td>
      <td class="c">${numAr(1 + (+g.companions || 0))}</td><td class="c"><span class="dt">${esc(g.phone || '—')}</span></td>
      ${bus ? '<td class="c tp-chk">☐ ذ &nbsp; ☐ ع</td>' : `<td class="n">${money(g.amount)}</td><td class="n">${money(g.paid)}</td>`}</tr>`).join('')}</tbody></table>` : '';
  const invSecHTML = invs.length ? `<div class="ed-sec">المدعوون للحفل بدون تحمل مالي أو ميزة (${numAr(invs.length)} مدعو)</div>
    <table class="ed-tbl"><thead><tr><th class="c" style="width:32px">م</th><th>اسم المدعو</th><th>الصفة الوظيفية</th><th>الجهة</th><th class="c" style="width:95px">الموبايل</th><th>ملاحظات</th></tr></thead>
    <tbody>${invs.map((iv, i) => `<tr><td class="c">${numAr(i + 1)}</td><td class="nm"><b${gridPP(iv)}>${esc(iv.full_name)}</b></td><td>${esc(iv.job_title)}</td><td>${esc(iv.organization || '—')}</td><td class="c"><span class="dt">${esc(iv.phone || '—')}</span></td><td>${esc(iv.notes || 'بدون تحمل أو ميزة')}</td></tr>`).join('')}</tbody></table>` : '';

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
      <td class="tp-nm">${main ? '' : `<span class="tp-br">${last ? '└' : '├'}</span>`}<b${gridPP(p)}>${esc(p.full_name)}</b>${main && g.b.person?.job_id ? ` <small class="muted">(${esc(g.b.person.job_id)})</small>` : ''}${main && k > 1 ? ` <span class="tp-cnt">+${numAr(k - 1)}</span>` : ''}</td>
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
    status: totRest > 0.01 ? `متبقي للتحصيل ${money(totRest)}` : 'مكتمل التحصيل ✓',
    statusCls: totRest > 0.01 ? 'warn' : 'ok',
    body: edMoney(mode === 'unpaid' ? totRest : (totPaid > 0 ? totPaid : totDirect), mode === 'unpaid' ? 'إجمالي المبالغ المتبقية المطلوب تحصيلها قبل الرحلة' : (totPaid > 0 ? 'إجمالي الاشتراكات المحصّلة فعلياً بإيصالات رسمية' : 'إجمالي المبالغ المحصّلة من الأعضاء (خارج الصندوق — بدون ترحيل للخزينة)')) + edGrid([
      [3, 'السعة / المقاعد المحجوزة', `${numAr(a.capacity)} / <b>${numAr(sum?.used ?? sum?.seats_used ?? confirmed.reduce((x, b) => x + (b.people || []).length, 0) + invs.length + gstN)} مقعد</b>`],
      [3, 'إجمالي الاشتراكات المطلوبة', `<b>${money(totReq)}</b>`],
      [3, totDirect > 0 ? 'تحصيل مباشر (خارج الصندوق)' : 'المحصّل الفعلي / المتبقي', totDirect > 0 ? `<b style="color:#166534">${money(totDirect)}</b>` : `<b style="color:#166534">${money(totPaid)}</b> / <b style="color:#b91c1c">${money(totRest)}</b>`],
      [3, 'إجمالي دعم اللجنة النقابية', `<b>${money(totSub)}</b>`],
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
        <tr><td>الرصيد الدفتري لحساب البنك بالدفاتر المحاسبية (حـ/ 1102) في ${dt(r.date)}</td><td class="n" style="width:165px"><b>${money(r.book_balance)}</b></td></tr>
        <tr><td>(+) يُضاف: شيكات صادرة للمستفيدين ولم تُقدّم للصرف بالبنك بعد (${numAr((r.cheques || []).length)} شيك)</td><td class="n">+ ${money(r.outstanding_cheques)}</td></tr>
        <tr><td>(−) يُخصم: إيداعات وتحصيلات بالطريق لم تظهر بكشف البنك بعد (${numAr((r.deposits || []).length)} إيصال)</td><td class="n">− ${money(r.deposits_in_transit)}</td></tr>
        <tr style="background:#f3eefa;font-weight:800"><td>(=) الرصيد المتوقع ظهوره في كشف حساب البنك</td><td class="n">${money(r.adjusted)}</td></tr>
        ${r.stmt_balance != null ? `<tr><td>الرصيد الفعلي الوارد في كشف حساب البنك المرفق</td><td class="n"><b>${money(r.stmt_balance)}</b></td></tr>
        <tr style="background:${Math.abs(diff) < 0.01 ? '#f0fdf4' : '#fef2f2'};font-weight:800"><td>الفرق بين الكشف البنكي والرصيد المعدّل</td><td class="n">${money(diff)}</td></tr>` : ''}
      </tbody></table>
      <div class="ed-sec">ثانياً: بيان الشيكات الصادرة ولم تُصرف من البنك حتى ${dt(r.date)}</div>
      <table class="ed-tbl"><thead><tr><th class="c" style="width:36px">م</th><th class="c">تاريخ الإصدار</th><th class="c">رقم الشيك</th><th>اسم المستفيد</th><th class="c">الحالة</th><th class="n">المبلغ</th></tr></thead><tbody>${chqRows}</tbody></table>
      <div class="ed-sec">ثالثاً: بيان الإيداعات بالطريق التي لم تظهر بالكشف البنكي</div>
      <table class="ed-tbl"><thead><tr><th class="c" style="width:36px">م</th><th class="c">تاريخ الإيصال</th><th class="c">رقم الإيصال</th><th>البيان والجهة</th><th class="n">المبلغ</th></tr></thead><tbody>${depRows}</tbody></table>`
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
      [3, 'إجمالي السقوف المعتمدة', `<b>${money(totCeiling)}</b>`],
      [3, 'إجمالي المنصرف الفعلي عليها', `<b>${money(totSpent)}</b>`],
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
      [4, 'منح مصروفة فعلياً', `<b>${numAr(paid.length)} منحة (${money(totPaid)})</b>`],
      [4, 'منح معتمدة بانتظار الشيك', `<b>${numAr(approved.length)} منحة (${money(totApp)})</b>`],
      [4, 'طلبات قيد الاستيفاء والمراجعة', `<b>${numAr(list.filter(g => ['مقدَّم', 'تحت المراجعة'].includes(g.status)).length)} طلب</b>`],
    ]) + `<div class="ed-sec">أولاً: الملخص الإحصائي للمنح المنصرفة حسب النوع</div>
      <table class="ed-tbl"><thead><tr><th class="c" style="width:36px">م</th><th>نوع المنحة الاجتماعية</th><th class="c" style="width:120px">العدد المنصرف</th><th class="n" style="width:150px">إجمالي المنصرف</th></tr></thead><tbody>${sumRows}</tbody></table>
      <div class="ed-sec">ثانياً: السجل التفصيلي لطلبات المنح الاجتماعية (${numAr(list.length)} طلب)</div>
      <table class="ed-tbl"><thead><tr><th class="c" style="width:32px">م</th><th class="c" style="width:94px">رقم الطلب</th><th>اسم العضو</th><th>نوع المنحة والصلة</th><th class="c" style="width:76px">تاريخ الواقعة</th><th class="c" style="width:72px">الحالة</th><th class="c" style="width:86px">رقم الشيك</th><th class="n" style="width:88px">المبلغ</th></tr></thead><tbody>${rows}</tbody></table>`
  });
}
function benefitsSummaryReportHTML(r = S.benRep) {
  if (!r) return '';
  const yrLbl = r.year ? `سنة ${r.year}` : 'شامل كافة السنوات';
  const catRows = (r.byCategory || []).map((c, i) => `<tr><td class="c">${numAr(i + 1)}</td><td><b>${esc(c.category)}</b></td><td class="c">${esc(c.kind || '—')}</td><td class="c">${numAr(c.people)}</td><td class="n"><b>${money(c.total)}</b></td></tr>`).join('') || '<tr><td colspan="5" class="c">لا توجد مزايا مسجّلة</td></tr>';
  const brdRows = (r.board || []).map((b, i) => `<tr><td class="c">${numAr(i + 1)}</td><td class="nm"><b${gridPP(b)}>${esc(b.full_name)}</b></td><td>${b.role ? esc(b.role) : '<span class="muted">عضو مجلس إدارة سابق</span>'}</td><td>${Object.entries(b.byKind || {}).map(([k, v]) => `${esc(k)}: ${money(v)}`).join(' · ')}</td><td class="n"><b>${money(b.total)}</b></td></tr>`).join('') || '<tr><td colspan="5" class="c">لا توجد مزايا مسجّلة لأعضاء المجلس</td></tr>';
  return erpDoc({
    kind: 'تقرير عدالة توزيع المزايا', code: 'BEN-REP',
    refLbl: 'النطاق الزمني', refNo: r.year || 'ALL',
    title: `تقرير عدالة توزيع المزايا والدعم والمنح النقابية (${esc(yrLbl)})`,
    sub: 'بيان إحصائي وشفاف لإجمالي المزايا الممنوحة للأعضاء وإفصاح مزايا السادة أعضاء مجلس الإدارة',
    status: `${numAr(r.beneficiaries || 0)} عضو مستفيد`, statusCls: 'ok',
    body: edMoney(r.total, `إجمالي قيمة المزايا والمنح والدعم المقدّم للأعضاء (${esc(yrLbl)})`) + edGrid([
      [4, 'إجمالي عدد المستفيدين', `<b>${numAr(r.beneficiaries || 0)} عضو</b>`],
      [4, 'متوسط نصيب المستفيد', `<b>${money((+r.total || 0) / Math.max(1, +r.beneficiaries || 1))}</b>`],
      [4, 'النطاق الزمني للتقرير', `<b>${esc(yrLbl)}</b>`],
    ]) + `<div class="ed-sec">أولاً: توزيع المزايا والدعم حسب البند ونوع الخدمة</div>
      <table class="ed-tbl"><thead><tr><th class="c" style="width:36px">م</th><th>بند الميزة / الخدمة</th><th class="c">التصنيف</th><th class="c">عدد المستفيدين</th><th class="n">إجمالي القيمة</th></tr></thead><tbody>${catRows}</tbody></table>
      <div class="ed-sec">ثانياً: بيان الإفصاح والشفافية لما تقاضاه أو استفاد به أعضاء مجلس الإدارة خلال عضويتهم</div>
      <table class="ed-tbl"><thead><tr><th class="c" style="width:36px">م</th><th>اسم عضو المجلس</th><th>الصفة بالمجلس</th><th>تفصيل النوع</th><th class="n">الإجمالي</th></tr></thead><tbody>${brdRows}</tbody></table>`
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
      [3, 'الاشتراكات المحصّلة', `<b>${money((m || {}).collected || 0)}</b>`],
      [3, 'دعم اللجنة النقابية', `<b>${money((m || {}).subsidy || 0)}</b>`],
      [3, 'التأمينات المحصّلة', `<b>${money((m || {}).deposits_held || 0)}</b>`],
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
          ? `<span class="stl-badge blue">توريد ${money(s.returned)} · ${esc(s.return_mode)}</span>`
          : s.return_mode === 'ترحيل'
            ? `<span class="stl-badge amber">ترحيل ${money(unspent)}</span>`
            : Math.abs(unspent) <= 0.005 ? '<span class="stl-badge ok">متوازن ✓</span>' : `<span class="stl-badge">${money(unspent)}</span>`;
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
            <div class="stl-metric"><small>العهدة</small><b>${money(s.advance)}</b></div>
            ${extraIn > 0.005 ? `<div class="stl-metric amber"><small>مرحّل / اشتراكات</small><b>+${money(extraIn)}</b></div>` : ''}
            <div class="stl-metric spent"><small>المنصرف الفعلي</small><b>${money(spent)}</b></div>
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
      <div class="muted">الأثر المالي والمحاسبي يُثبت <b>فقط</b> من تحويلات النقابة العامة الفعلية على حـ/ 4101. مبلغ ${numAr(sp.local)} للعضو شهرياً <b>مرجع استرشادي فقط</b> — الاشتراكات المستقطعة غير ثابتة شهرياً وتختلف.</div></div>
    <div class="kpis">${kpi('📥', money(cur.transfers || 0), `تحويلات ${esc(cur.year || '')} الواردة`, 'ok')}${kpi('🧾', numAr(cur.count || 0), 'عدد تحويلات السنة')}${kpi('Σ', money(all), 'إجمالي التحويلات المسجّلة')}${kpi('👥', numAr(d.membersNow), 'أعضاء النقابة العامة النشطون الآن')}</div>
    ${ed ? `<div class="card row"><button class="btn sec" data-act="duesRcpt">📥 تسجيل تحويل وارد من النقابة العامة</button></div>` : ''}
    ${(S.duesRecon || []).length ? `<div class="card"><h2>📊 تحويلات النقابة العامة حسب السنة (مع مرجع استرشادي)</h2>
      <div class="muted" style="margin-bottom:8px">المرجع = الأعضاء النشطون منتصف السنة × ${numAr(sp.local)} × الشهور — للاسترشاد فقط ولا يدخل في أي قيد أو تقرير مالي.</div>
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
          <div class="kpi ok"><i>📈</i><div><b>${money(y.revenues)}</b><small>إجمالي إيرادات ${numAr(y.year)}</small></div></div>
          <div class="kpi warn"><i>📉</i><div><b>${money(y.expenses)}</b><small>إجمالي مصروفات ${numAr(y.year)}</small></div></div>
          <div class="kpi ${net >= 0 ? 'ok' : 'bad'}"><i>⚖️</i><div><b>${money(net)}</b><small>${net >= 0 ? 'صافي الفائض القابل للترحيل (3201)' : 'صافي العجز المرحّل (3201)'}</small></div></div>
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
// ───────── القوائم المالية (عرض وتجميع لأرصدة ميزان المراجعة المحسوبة على الخادم) ─────────
function statementsView() {
  const t = S.trial || {}, items = t.items || [], names = Object.fromEntries((S.accts || []).map(a => [a.code, a.name])), parents = Object.fromEntries((S.accts || []).map(a => [a.code, a.parent]));
  const grp = (type, val) => { const g = {}; items.filter(x => x.type === type).forEach(x => { const k = parents[x.code] || x.code.slice(0, 2), v = val(x);
      if (Math.abs(v) < 0.005) return; (g[k] = g[k] || { name: names[k] || k, total: 0, rows: [] }).total += v; g[k].rows.push([x.code, x.name, v]); });
    return Object.entries(g).sort(); };
  const tot = gs => gs.reduce((a, [, g]) => a + g.total, 0);
  const sec = (title, gs, label) => `<tr class="sh"><td colspan="2">${title}</td></tr>${gs.map(([k, g]) => `<tr class="sg"><td>${esc(k)} — ${esc(g.name)}</td><td class="n">${money(g.total)}</td></tr>
      ${g.rows.map(([c, n, v]) => `<tr class="sr" data-ledger="${c}"><td>${esc(c)} ${esc(n)}</td><td class="n">${money(v)}</td></tr>`).join('')}`).join('') || '<tr><td colspan="2" class="muted">لا حركة</td></tr>'}
    <tr class="st"><td>${label}</td><td class="n">${money(tot(gs))}</td></tr>`;
  const rev = grp('إيرادات', x => +x.credit - +x.debit), exp = grp('مصروفات', x => +x.debit - +x.credit);
  const surplus = tot(rev) - tot(exp);
  const ast = grp('أصول', x => +x.closing), lia = grp('خصوم', x => -x.closing), fnd = grp('أرصدة', x => -x.closing);
  const accum = -items.filter(x => x.type === 'إيرادات' || x.type === 'مصروفات').reduce((a, x) => a + +x.closing, 0);
  const right = tot(lia) + tot(fnd) + accum, ok = Math.abs(tot(ast) - right) < 0.01;
  return finTabs('#/statements') + `<div class="card">${periodForm(S.finP || { from: t.from, to: t.to })}
      <div class="row"><span class="muted" style="flex:1">الفترة من ${dt(t.from)} إلى ${dt(t.to)} — من القيود المرحّلة</span>
        <button class="btn sm gold" data-act="stPrint">🖨️ طباعة الميزانية والحساب الختامي (A4)</button>
        <button class="btn sm sec" data-act="tbPrint">⚖️ طباعة ميزان المراجعة</button></div></div>
    ${fsTables()}`;
}
function fsTables() {
  const t = S.trial || {}, items = t.items || [], names = Object.fromEntries((S.accts || []).map(a => [a.code, a.name])), parents = Object.fromEntries((S.accts || []).map(a => [a.code, a.parent]));
  const grp = (type, val) => { const g = {}; items.filter(x => x.type === type).forEach(x => { const k = parents[x.code] || x.code.slice(0, 2), v = val(x);
      if (Math.abs(v) < 0.005) return; (g[k] = g[k] || { name: names[k] || k, total: 0, rows: [] }).total += v; g[k].rows.push([x.code, x.name, v]); });
    return Object.entries(g).sort(); };
  const tot = gs => gs.reduce((a, [, g]) => a + g.total, 0);
  const sec = (title, gs, label) => `<tr class="sh"><td colspan="2">${title}</td></tr>${gs.map(([k, g]) => `<tr class="sg"><td>${esc(k)} — ${esc(g.name)}</td><td class="n">${money(g.total)}</td></tr>
      ${g.rows.map(([c, n, v]) => `<tr class="sr" data-ledger="${c}"><td>${esc(c)} ${esc(n)}</td><td class="n">${money(v)}</td></tr>`).join('')}`).join('') || '<tr><td colspan="2" class="muted">لا حركة</td></tr>'}
    <tr class="st"><td>${label}</td><td class="n">${money(tot(gs))}</td></tr>`;
  const rev = grp('إيرادات', x => +x.credit - +x.debit), exp = grp('مصروفات', x => +x.debit - +x.credit);
  const surplus = tot(rev) - tot(exp);
  const ast = grp('أصول', x => +x.closing), lia = grp('خصوم', x => -x.closing), fnd = grp('أرصدة', x => -x.closing);
  const accum = -items.filter(x => x.type === 'إيرادات' || x.type === 'مصروفات').reduce((a, x) => a + +x.closing, 0);
  const right = tot(lia) + tot(fnd) + accum, ok = Math.abs(tot(ast) - right) < 0.01;
  return `<div class="dgrid fs">
    <div class="card"><div class="fsh"><b>${esc(C.ORG_NAME)}</b><h2>قائمة الإيرادات والمصروفات</h2><small>عن الفترة من ${dt(t.from)} إلى ${dt(t.to)}</small></div>
      <table class="fst">${sec('الإيرادات', rev, 'إجمالي الإيرادات')}${sec('المصروفات', exp, 'إجمالي المصروفات')}
      <tr class="sf ${surplus >= 0 ? 'ok' : 'bad'}"><td>${surplus >= 0 ? 'فائض الفترة' : 'عجز الفترة'}</td><td class="n">${money(Math.abs(surplus))}</td></tr></table></div>
    <div class="card"><div class="fsh"><b>${esc(C.ORG_NAME)}</b><h2>قائمة المركز المالي</h2><small>في ${dt(t.to)}</small></div>
      <table class="fst">${sec('الأصول', ast, 'إجمالي الأصول')}${sec('الخصوم', lia, 'إجمالي الخصوم')}${sec('الأرصدة والصناديق', fnd, 'إجمالي الأرصدة')}
      <tr class="sg"><td>الفائض (العجز) المتراكم</td><td class="n">${money(accum)}</td></tr>
      <tr class="sf"><td>إجمالي الخصوم والأرصدة والفائض</td><td class="n">${money(right)}</td></tr></table>
      <div class="alert ${ok ? 'ok' : 'bad'}" style="margin-top:10px">${ok ? 'القائمة متوازنة ✓ (الأصول = الخصوم + الأرصدة + الفائض)' : 'القائمة غير متوازنة — راجع الميزان'}</div></div></div>`;
}
function trialView() {
  const t = S.trial || {}, items = t.items || [];
  const sum = k => items.reduce((a, x) => a + Number(x[k] || 0), 0);
  return finTabs('#/trial') + `<div class="card">${periodForm(S.finP || { from: t.from, to: t.to })}
    <div class="row"><span class="muted" style="flex:1">ميزان المراجعة من القيود المرحّلة</span><button class="btn sm gold" type="button" data-act="tbPrint">🖨️ طباعة ميزان المراجعة بالمجاميع والأرصدة (A4)</button></div></div>
  ${grid('trial', [
    { t: 'الكود', v: x => `<b>${esc(x.code)}</b>`, raw: x => x.code },
    { t: 'الحساب', v: x => esc(x.name), raw: x => x.name },
    { t: 'مدين الفترة', v: x => money(x.debit), raw: x => +x.debit || 0, num: true },
    { t: 'دائن الفترة', v: x => money(x.credit), raw: x => +x.credit || 0, num: true },
    { t: 'الرصيد', v: x => `<b>${money(x.closing)}</b>`, raw: x => +x.closing || 0, num: true },
  ], items, { title: '⚖️ ميزان المراجعة', file: 'trial-balance', attr: x => `data-ledger="${x.code}"`, empty: 'لا حركة',
    foot: `<tr><td colspan="2"><b>الإجمالي</b></td><td class="n"><b>${money(sum('debit'))}</b></td><td class="n"><b>${money(sum('credit'))}</b></td><td></td></tr>` })}<div class="card">
    <div class="kv"><span><b>مدين الفترة / دائن الفترة</b></span><span>${money(sum('debit'))} / ${money(sum('credit'))}</span></div>
    <div class="alert ${Math.abs(sum('debit') - sum('credit')) < 0.005 ? 'ok' : 'bad'}" style="margin-top:8px">${Math.abs(sum('debit') - sum('credit')) < 0.005 ? 'الميزان متوازن ✓' : 'الميزان غير متوازن!'}</div></div>`;
}
function parseLedgerRow(x) {
  const raw = String(x.description || '').trim();
  let docNo = '—', who = String(x.party || '').trim(), desc = raw;
  const cm = raw.match(/شيك\s*(\d+)/);
  if (cm) docNo = cm[1];
  else {
    const rm = raw.match(/(قبض|رسوم|إيصال)-\d{4}-\d+/);
    if (rm) docNo = rm[0];
  }
  const parts = raw.replace(/^شيك\s*\d+\s*[—–-]\s*/, '').split(/\s*[—–]\s*/).map(s => s.trim()).filter(Boolean);
  const purposes = ['منحة', 'عهدة', 'مصروف', 'دعم نشاط', 'أخرى'];
  if (cm && parts.length) {
    let idx = 0;
    const purp = purposes.includes(parts[0]) ? parts[idx++] : '';
    if (!who && parts[idx]) who = parts[idx++];
    const rest = parts.slice(idx).join(' — ');
    desc = rest || purp || 'شيك بنكي';
  } else if (/رصيد افتتاحي/.test(raw)) {
    who = who || 'رصيد افتتاحي';
    desc = 'رصيد افتتاحي منقول';
  } else if (/تحويل النقابة العامة|النقابة العامة للاتصالات/.test(raw)) {
    who = who || 'النقابة العامة للاتصالات';
    desc = /اشتراكات/.test(raw) ? 'حصة الاشتراكات' : 'تحويل / إيداع بنكي';
  } else if (/مصاريف بنكية|عمولة بنكية|رسوم بنكية/.test(raw)) {
    who = who || 'البنك';
    desc = 'مصاريف بنكية';
  } else if (/توريد فائض|رد فائض|توريد متبقي/.test(raw)) {
    const cmWho = raw.match(/لعهدة\s+([^—–()]+?)(?:\s*[—–]|\s*$)/);
    if (!who && cmWho) who = cmWho[1].trim();
    who = who || 'توريد للبنك';
    desc = 'توريد فائض عهدة';
  } else if (/^تسوية\s*عهدة/.test(raw)) {
    if (!who && parts.length > 1) who = parts[1];
    desc = 'تسوية عهدة';
  } else if (!who && parts.length > 1) {
    who = parts[0];
    desc = parts.slice(1).join(' — ');
  }
  // اختصار البيان وإزالة التكرارات مع الإبقاء على الصفة الأدق (رعاية زواج ابنة، رعاية وفاة أب...)
  const _mDeath = raw.match(/(?:رعاية|منحة)\s*وفاة(?:\s+(?:أب|اب|أم|ام|زوجة|زوجه|زوج|ابن|ابنة|ابنه|عضو|والد|والدة))?/);
  const _mMar = raw.match(/(?:رعاية|منحة)\s*زواج(?:\s+(?:ابن|ابنة|ابنه|عضو|نفسه|شخصي))?/);
  if (/^تسوية\s*عهدة/.test(raw)) desc = 'تسوية عهدة';
  else if (_mDeath) desc = _mDeath[0].replace(/^منحة/, 'رعاية');
  else if (_mMar) desc = _mMar[0].replace(/^منحة/, 'رعاية');
  else if (/سلفة\s*مؤقتة/.test(desc) || (/عهدة/.test(raw) && !desc)) desc = 'سلفة مؤقتة';
  else if (/مسابقة\s*رمضان/.test(raw)) {
    const ym = raw.match(/20\d{2}/);
    desc = 'جائزة مسابقة رمضان' + (ym ? ' ' + ym[0] : '');
  } else {
    const segs = desc.split(/\s*[—–]\s*/).map(p => p.trim()).filter(Boolean);
    const uniq = [];
    segs.forEach(p => {
      const cleanP = p.replace(/^مصروفات\s*(فعالية|نشاط|رحلة)?\s*/, '').trim();
      const dupIdx = uniq.findIndex(u => u === p || u.includes(p) || p.includes(u) || (cleanP && (u === cleanP || u.includes(cleanP) || cleanP.includes(u))));
      if (dupIdx === -1) uniq.push(p);
      else if (cleanP && cleanP.length < uniq[dupIdx].length && uniq[dupIdx].includes(cleanP)) uniq[dupIdx] = cleanP;
    });
    desc = uniq.join(' — ');
    if (desc.length > 58) desc = desc.slice(0, 56) + '…';
  }
  return { docNo, who: who || '—', desc: desc || '—' };
}
function ledgerDefaultCmp(a, b) {
  const numNo = v => { const n = parseFloat(String(v || '').replace(/[^\d.]/g, '')); return isNaN(n) ? Infinity : n; };
  const sa = a.sort_order != null ? +a.sort_order : Infinity;
  const sb = b.sort_order != null ? +b.sort_order : Infinity;
  if (sa !== sb) return sa - sb;
  return String(a._effDate || '9999').localeCompare(String(b._effDate || '9999'))
    || String(a.issue || '9999').localeCompare(String(b.issue || '9999'))
    || (numNo(a.docNo === '—' ? '' : a.docNo) - numNo(b.docNo === '—' ? '' : b.docNo))
    || String(a.docNo === '—' ? '' : a.docNo || '').localeCompare(String(b.docNo === '—' ? '' : b.docNo || ''))
    || (Number(a.entry_no || 0) - Number(b.entry_no || 0))
    || String(a.who || '').localeCompare(String(b.who || ''), 'ar');
}
function sortLedgerRows(rows) {
  const st = S.ldgSort;
  if (S.ldgReorder || !st) return rows.slice().sort(ledgerDefaultCmp);
  const d = st.dir || 1;
  const num = v => { const n = parseFloat(String(v).replace(/[^\d.]/g, '')); return isNaN(n) ? Infinity : n; };
  const str = v => String(v || ''), emptyLast = (a, b, cmp) => (!a && !b) ? 0 : !a ? 1 : !b ? -1 : cmp(a, b) * d;
  const cDate = (a, b) => emptyLast(str(a.issue), str(b.issue), (x, y) => x.localeCompare(y));
  const cNo = (a, b) => emptyLast(a.docNo === '—' ? '' : a.docNo, b.docNo === '—' ? '' : b.docNo, (x, y) => (num(x) - num(y)) || x.localeCompare(y));
  const cClr = (a, b) => emptyLast(a._effDate === '9999' ? '' : a._effDate, b._effDate === '9999' ? '' : b._effDate, (x, y) => x.localeCompare(y));
  const cWho = (a, b) => str(a.who).localeCompare(str(b.who), 'ar') * d;
  const tie = (a, b) => cClr(a, b) || cDate(a, b) || cNo(a, b) || cWho(a, b);
  const by = { issue: cDate, docNo: cNo, cleared: cClr, who: cWho, desc: (a, b) => str(a.desc).localeCompare(str(b.desc), 'ar') * d,
    debit: (a, b) => ((+a.debit || 0) - (+b.debit || 0)) * d, credit: (a, b) => ((+a.credit || 0) - (+b.credit || 0)) * d, bal: (a, b) => (a._bal - b._bal) * d }[st.key] || cClr;
  return rows.slice().sort((a, b) => by(a, b) || tie(a, b));
}
const LDG_COLS = [['issue', 'تاريخ الإصدار'], ['docNo', 'رقم الشيك'], ['cleared', 'تاريخ الصرف'], ['who', 'الاسم'], ['desc', 'البيان'], ['debit', 'وارد (+)'], ['credit', 'منصرف (−)'], ['bal', 'الرصيد']];
const ldgArrow = k => {
  if (S.ldgReorder) return '';
  if (!S.ldgSort) return (k === 'cleared' && !((S.ledger && S.ledger.items) || []).some(x => x.sort_order != null)) ? ' ▲' : '';
  return S.ldgSort.key === k ? (S.ldgSort.dir > 0 ? ' ▲' : ' ▼') : '';
};
function ledgerPrepared() {
  const l = S.ledger || {};
  const showRev = !!S.ldgShowRev;
  const isBankAcc = !!(l.account && l.account.code === '1102');
  const isUnclearedBankChq = x => isBankAcc && !!(x.cheque_no || x.issue_date) && !x.cleared_date && x.status !== 'معكوس';
  const baseItems = (l.items || []).filter(x => showRev || (x.status !== 'معكوس' && !x.reversal && !/^عكس\s+قيد-/.test(String(x.description || '').trim())));
  const unclearedItems = baseItems.filter(isUnclearedBankChq);
  const unclearedAmt = +unclearedItems.reduce((s, x) => s + (+x.credit || 0), 0).toFixed(2);
  const rawItems = baseItems.filter(x => !isUnclearedBankChq(x));
  let parsed = rawItems.map(x => {
    const p = parseLedgerRow(x);
    const isChq = !!(x.cheque_no || x.issue_date);
    const cleared = x.cleared_date || '';
    const effDate = isChq ? (cleared || '9999') : (x.date || '9999');
    return { ...x, ...p, docNo: x.cheque_no || p.docNo, issue: x.issue_date || x.date, cleared, _effDate: effDate, _yr: String(x.date || '').slice(0, 4) };
  });
  if (S.ldgReorder && Array.isArray(S.ldgOrderIds)) {
    const byId = new Map(parsed.map(x => [String(x.line_id), x]));
    const out = [];
    S.ldgOrderIds.forEach(id => { const x = byId.get(String(id)); if (x) { out.push(x); byId.delete(String(id)); } });
    if (byId.size) [...byId.values()].sort(ledgerDefaultCmp).forEach(x => out.push(x));
    parsed = out;
  } else {
    parsed.sort(ledgerDefaultCmp);
  }
  let bal = Number(l.opening || 0);
  const all = parsed.map(x => {
    bal = +(bal + Number(x.debit || 0) - Number(x.credit || 0)).toFixed(2);
    return { ...x, _bal: bal };
  });
  const yr = S.ldgYear || '';
  const q = String(S.ldgQ || '').trim().toLowerCase();
  const years = [...new Set(all.map(x => x._yr).filter(Boolean))].sort().reverse();
  let openBal = Number(l.opening || 0);
  if (yr) {
    const prev = all.filter(x => x._yr < yr);
    openBal = prev.length ? prev[prev.length - 1]._bal : openBal;
  }
  const chrono = all.filter(x => (!yr || x._yr === yr) && (!q || `${x.date} ${x.docNo} ${x.who} ${x.desc}`.toLowerCase().includes(q)));
  const totIn = +chrono.reduce((s, x) => s + (+x.debit || 0), 0).toFixed(2);
  const totOut = +chrono.reduce((s, x) => s + (+x.credit || 0), 0).toFixed(2);
  let rows = S.ldgReorder ? chrono : sortLedgerRows(chrono);
  const st = S.ldgSort;
  if (!q && (S.ldgReorder || !st || (st.dir === 1 && ['issue', 'cleared', 'docNo'].includes(st.key)))) {
    let rb = openBal;
    rows = rows.map(x => { rb = +(rb + Number(x.debit || 0) - Number(x.credit || 0)).toFixed(2); return { ...x, _bal: rb }; });
  }
  const closeBal = !q ? +(openBal + totIn - totOut).toFixed(2) : (chrono.length ? chrono[chrono.length - 1]._bal : openBal);
  return { l, years, yr, q, showRev, openBal, rows, totIn, totOut, closeBal, unclearedCnt: unclearedItems.length, unclearedAmt };
}
function ledgerBodyHTML(openBal, yr, rows) {
  const re = !!S.ldgReorder;
  return `<tr class="open-row"><td colspan="8">رصيد أول المدة${yr ? ' في ' + yr + '-01-01' : ''}</td><td class="n">${money(openBal)}</td>${re ? '<td></td>' : ''}</tr>`
    + (rows.map((x, i) => `<tr data-entry="${x.entry_id}" class="${x.status === 'معكوس' ? 'rev-row' : ''}">
      <td class="c">${numAr(i + 1)}</td>
      <td class="c" style="white-space:nowrap">${dt(x.issue)}</td>
      <td class="c" style="white-space:nowrap">${x.docNo !== '—' ? `<span class="bnk-chq">${esc(x.docNo)}</span>` : '—'}</td>
      <td class="c" style="white-space:nowrap">${x.cleared ? dt(x.cleared) : '—'}</td>
      <td class="ldg-who" title="${esc(x.who)}"><b>${esc(x.who)}</b>${x.status === 'معكوس' ? ' <span class="pill bad">معكوس</span>' : ''}</td>
      <td class="ldg-desc">${esc(cleanDesc(x.desc, x.who))}</td>
      <td class="n bnk-in" style="white-space:nowrap">${+x.debit ? money(x.debit) : '—'}</td>
      <td class="n bnk-out" style="white-space:nowrap">${+x.credit ? money(x.credit) : '—'}</td>
      <td class="n bnk-bal" style="white-space:nowrap">${money(x._bal)}</td>
      ${re ? `<td class="c" style="white-space:nowrap"><span style="display:inline-flex;gap:3px"><button class="btn sm sec" type="button" data-ldgmv="up:${x.line_id}" title="تحريك لأعلى"${i === 0 ? ' disabled' : ''}>▲</button><button class="btn sm sec" type="button" data-ldgmv="dn:${x.line_id}" title="تحريك لأسفل"${i >= rows.length - 1 ? ' disabled' : ''}>▼</button></span></td>` : ''}
    </tr>`).join('') || `<tr><td colspan="${re ? 10 : 9}" class="c">لا توجد حركات مطابقة</td></tr>`);
}
function ledgerView() {
  const { l, years, yr, q, showRev, openBal, rows, totIn, totOut, closeBal, unclearedCnt, unclearedAmt } = ledgerPrepared();
  const accTitle = l.account ? `${l.account.code} — ${l.account.name}` : 'كشف الحساب';
  const canEdit = can('treasury.cheque.issue') || can('finance.journal');
  const hasManual = (l.items || []).some(x => x.sort_order != null);
  const re = !!S.ldgReorder;
  return `<div class="row" style="margin-bottom:10px;flex-wrap:wrap;gap:6px">
    <a href="#/trial" class="btn sm sec" style="text-decoration:none">→ الميزان</a>
    <span class="sp"></span>
    ${canEdit && !re ? `<button class="btn sm sec" type="button" data-act="ldgReorderOn" title="ترتيب حركات كشف الحساب يدوياً (أعلى / أسفل) لمطابقة كشف البنك الورقي">↕️ ترتيب يدوي${hasManual ? ' ✓' : ''}</button>` : ''}
    <button class="btn sm gold" type="button" data-act="ledgerPrint">🖨️ طباعة كشف الحساب (A4 عمودي)</button>
    <button class="btn sm sec" type="button" data-act="ledgerExcel">⬇️ Excel</button>
    <button class="btn sm sec" type="button" data-act="opsRepOpen">📑 كشف العمليات والشيكات</button>
  </div>
  ${re ? `<div class="card row" style="background:#fffbeb;border:1px solid #f59e0b;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px">
    <span style="flex:1;min-width:200px"><b>↕️ وضع الترتيب اليدوي:</b> استخدم أزرار <b>▲ أعلى</b> و <b>▼ أسفل</b> لترتيب الحركات (إيداعات، شيكات، عمولات) وفق كشف البنك الورقي مع تحديث الرصيد المتحرك تلقائياً، ثم اضغط «تأكيد وحفظ الترتيب».</span>
    <button class="btn sm" type="button" data-act="ldgReorderSave">✓ تأكيد وحفظ الترتيب</button>
    <button class="btn sm sec" type="button" data-act="ldgReorderReset" title="العودة للترتيب التلقائي (تاريخ الصرف ثم تاريخ الشيك ثم رقم الشيك)">↺ الترتيب التلقائي</button>
    <button class="btn sm sec" type="button" data-act="ldgReorderCancel">إلغاء</button>
  </div>` : ''}
  <div class="card">
    <div class="row" style="justify-content:space-between;flex-wrap:wrap;gap:8px;margin-bottom:10px">
      <h2 style="margin:0">🏦 كشف حساب: ${esc(accTitle)}</h2>
      <div class="row" style="gap:6px;flex-wrap:wrap;align-items:center">
        <select class="input" id="ldgYear" style="width:auto;min-width:120px;padding:6px 10px"${re ? ' disabled' : ''}>
          <option value="">كل السنوات</option>
          ${years.map(y => `<option value="${y}" ${y === yr ? 'selected' : ''}>سنة ${y}</option>`).join('')}
        </select>
        <input class="input" id="ldgQ" value="${esc(q)}" placeholder="🔎 بحث بالشيك أو المستفيد أو البيان…" style="width:210px;padding:6px 10px"${re ? ' disabled' : ''}>
        <label style="display:inline-flex;align-items:center;gap:5px;font-size:12.5px;cursor:pointer"><input type="checkbox" id="ldgShowRev" ${showRev ? 'checked' : ''}${re ? ' disabled' : ''}> إظهار المعكوس</label>
        <span class="pill">${numAr(rows.length)} حركة</span>
      </div>
    </div>
    <div class="tiles" style="grid-template-columns:repeat(4,1fr);margin-bottom:12px">
      <div class="tile"><i>🏦</i><b>${money(openBal)}</b><small>رصيد أول المدة</small></div>
      <div class="tile"><i style="color:var(--ok)">⬆️</i><b style="color:var(--ok)">${money(totIn)}</b><small>إجمالي الوارد (+)</small></div>
      <div class="tile"><i style="color:var(--bad)">⬇️</i><b style="color:var(--bad)">${money(totOut)}</b><small>إجمالي المنصرف (−)</small></div>
      <div class="tile"><i>⚖️</i><b>${money(closeBal)}</b><small>الرصيد الختامي</small></div>
    </div>
    ${unclearedCnt ? `<div class="alert warn" style="margin-bottom:10px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px">
      <span>⏳ <b>ملاحظة مطابقة بنكية:</b> يوجد <b>${numAr(unclearedCnt)}</b> شيك صادر لم يُصرف من البنك بعد بقيمة <b>${money(unclearedAmt)}</b> — مُستبعدة من هذا الكشف البنكي النهائي وتظهر في سجل الشيكات تحت بند «شيكات لم تُصرف».</span>
      <a href="#/cheques" class="btn sm sec" style="text-decoration:none">عرض الشيكات غير المنصرفة ←</a>
    </div>` : ''}
    <div class="bnk-stmt-wrap">
      <table class="bnk-stmt-tbl">
        <thead><tr>
          <th class="c" style="width:3.5%">م</th>
          <th class="c" data-ldgs="issue" style="width:9.5%;cursor:pointer">تاريخ الإصدار${ldgArrow('issue')}</th>
          <th class="c" data-ldgs="docNo" style="width:11%;cursor:pointer">رقم الشيك${ldgArrow('docNo')}</th>
          <th class="c" data-ldgs="cleared" style="width:9.5%;cursor:pointer">تاريخ الصرف${ldgArrow('cleared')}</th>
          <th data-ldgs="who" style="width:23.5%;cursor:pointer">الاسم${ldgArrow('who')}</th>
          <th data-ldgs="desc" style="width:16%;cursor:pointer">البيان${ldgArrow('desc')}</th>
          <th class="n" data-ldgs="debit" style="width:9%;cursor:pointer">وارد (+)${ldgArrow('debit')}</th>
          <th class="n" data-ldgs="credit" style="width:9%;cursor:pointer">منصرف (−)${ldgArrow('credit')}</th>
          <th class="n" data-ldgs="bal" style="width:9%;cursor:pointer">الرصيد${ldgArrow('bal')}</th>
          ${re ? '<th class="c" style="width:7%">ترتيب</th>' : ''}
        </tr></thead>
        <tbody id="ldgBody">${ledgerBodyHTML(openBal, yr, rows)}</tbody>
        <tfoot><tr>
          <th colspan="6">الإجمالي والرصيد الختامي (${numAr(rows.length)} حركة)</th>
          <th class="n bnk-in">${money(totIn)}</th>
          <th class="n bnk-out">${money(totOut)}</th>
          <th class="n bnk-bal">${money(closeBal)}</th>
          ${re ? '<th></th>' : ''}
        </tr></tfoot>
      </table>
    </div>
  </div>`;
}
function shortLedgerDesc(desc, who) {
  const s = cleanDesc(desc, who);
  if (!s || s === '—') return '—';
  const rules = [
    [/رصيد\s*افتتاحي/, 'رصيد افتتاحي'],
    [/زواج/, 'رعاية زواج'],
    [/وفاة/, 'رعاية وفاة'],
    [/علاج|مرض|طبي/, 'رعاية علاج'],
    [/معاش|تقاعد/, 'حفل معاش'],
    [/اشتراكات/, 'اشتراكات رحلة'],
    [/رد\s*عهدة/, 'رد عهدة'],
    [/فائض\s*تسوية/, 'فائض تسوية'],
    [/posline|موقع/i, 'موقع المسابقة'],
    [/مسابقة/, 'مسابقة رمضان'],
    [/إفطار|افطار/, 'إفطار رمضان'],
    [/انتخابات|مشاركة\s*وطنية/, 'مشاركة وطنية'],
    [/فلسطين/, 'مناصرة فلسطين'],
    [/أكتوبر|اكتوبر/, 'نصر أكتوبر'],
    [/شرم/, 'رحلة شرم'],
    [/إسكندرية|اسكندرية/, 'رحلة إسكندرية'],
    [/المتحف/, 'رحلة المتحف'],
    [/الفيوم/, 'رحلة الفيوم'],
    [/رحلة/, 'مصروفات رحلة'],
    [/الكتب|كتب/, 'نقل كتب'],
    [/عزاء/, 'مصاريف عزاء'],
    [/أتوبيس|اتوبيس|رفح/, 'تأجير أتوبيسات'],
    [/إعداد\s*ميزاني|ميزانيات/, 'إعداد ميزانيات'],
    [/سلفة/, 'سلفة مؤقتة'],
    [/شهادة\s*أرصدة/, 'شهادة أرصدة'],
    [/دفتر\s*شيكات|دفاتر\s*شيكات/, 'دفتر شيكات'],
    [/كشف\s*حساب/, 'كشف حساب'],
    [/بريد|مطبوعات/, 'رسوم بريدية'],
    [/رسوم\s*بنكية|عمولات|عمولة|مصاريف\s*بنكية/, 'عمولة بنكية'],
    [/تحويل|النقابة\s*العامة|مستحقات/, 'تحويل نقابة'],
    [/إيداع|ايداع|توريد/, 'إيداع بنكي'],
    [/عهدة/, 'عهدة مؤقتة'],
  ];
  for (const [re, lbl] of rules) { if (re.test(s)) return lbl; }
  const cleaned = s
    .replace(/^(?:بند\s*خاص|مصروف\s*إداري|مخصص\s*لجنة|ميزانية\s*تشغيل|أخرى|مصروفات|صرف)\s*[—–\-:]?\s*/g, '')
    .replace(/[—–\-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const words = (cleaned || s).split(' ').filter(Boolean);
  return words.slice(0, 2).join(' ');
}
function ledgerStatementHTML(periodOpts) {
  const base = ledgerPrepared();
  const l = base.l || {};
  const acc = l.account || {};
  const today = todayEg();
  const mode = (periodOpts && periodOpts.mode) || (base.yr ? 'year' : 'all');
  let pFrom = '', pTo = '', periodLbl = 'كامل الدورة', subLbl = 'كشف الحركة التفصيلي بالرصيد المتحرك عن كامل الفترة', openLbl = 'رصيد أول المدة';
  const qNames = { 1: ['الربع الأول', '01-01', '03-31'], 2: ['الربع الثاني', '04-01', '06-30'], 3: ['الربع الثالث', '07-01', '09-30'], 4: ['الربع الرابع', '10-01', '12-31'] };
  if (mode === 'year') {
    const y = (periodOpts && periodOpts.year) || base.yr || String(new Date().getFullYear());
    pFrom = `${y}-01-01`; pTo = `${y}-12-31`;
    periodLbl = `عام ${y}`;
    subLbl = `كشف الحركة التفصيلي بالرصيد المتحرك عن عام ${y}`;
    openLbl = `رصيد أول المدة في ${fmtDate(pFrom)}`;
  } else if (mode === 'quarter') {
    const y = (periodOpts && periodOpts.year) || base.yr || String(new Date().getFullYear());
    const qn = +(periodOpts && periodOpts.quarter) || 1;
    const [qTitle, d1, d2] = qNames[qn] || qNames[1];
    pFrom = `${y}-${d1}`; pTo = `${y}-${d2}`;
    periodLbl = `${qTitle} ${y}`;
    subLbl = `كشف الحركة التفصيلي بالرصيد المتحرك عن ${qTitle} لعام ${y} (${fmtDate(pFrom)} — ${fmtDate(pTo)})`;
    openLbl = `رصيد أول المدة في ${fmtDate(pFrom)}`;
  } else if (mode === 'range') {
    pFrom = (periodOpts && periodOpts.from) || '';
    pTo = (periodOpts && periodOpts.to) || '';
    periodLbl = pFrom && pTo ? `${fmtDate(pFrom)} — ${fmtDate(pTo)}` : pFrom ? `من ${fmtDate(pFrom)}` : pTo ? `حتى ${fmtDate(pTo)}` : 'كامل الدورة';
    subLbl = `كشف الحركة التفصيلي بالرصيد المتحرك عن الفترة (${periodLbl})`;
    if (pFrom) openLbl = `رصيد أول المدة قبل ${fmtDate(pFrom)}`;
  }

  let openBal = Number(l.opening || 0);
  let rows = base.rows;
  let totIn = base.totIn, totOut = base.totOut, closeBal = base.closeBal;

  if (mode !== 'all' && (pFrom || pTo)) {
    // إعادة الفلترة على كامل الحركات المرتّبة مع احتساب رصيد أول المدة الدقيق قبل بداية الفترة
    const savedYr = S.ldgYear, savedQ = S.ldgQ;
    S.ldgYear = ''; S.ldgQ = '';
    const full = ledgerPrepared();
    S.ldgYear = savedYr; S.ldgQ = savedQ;
    const rowDt = x => (x._effDate && x._effDate !== '9999') ? x._effDate : String(x.date || '');
    openBal = Number(l.opening || 0);
    const filtered = [];
    full.rows.forEach(x => {
      const d = rowDt(x);
      if (pFrom && d && d < pFrom) {
        openBal = +(openBal + Number(x.debit || 0) - Number(x.credit || 0)).toFixed(2);
      } else if ((!pFrom || !d || d >= pFrom) && (!pTo || !d || d <= pTo)) {
        filtered.push(x);
      }
    });
    let rb = openBal;
    rows = filtered.map(x => {
      rb = +(rb + Number(x.debit || 0) - Number(x.credit || 0)).toFixed(2);
      return { ...x, _bal: rb };
    });
    totIn = +rows.reduce((s, x) => s + (+x.debit || 0), 0).toFixed(2);
    totOut = +rows.reduce((s, x) => s + (+x.credit || 0), 0).toFixed(2);
    closeBal = +(openBal + totIn - totOut).toFixed(2);
  }

  return erpDoc({
    kind: 'كشف حساب بنكي مؤسسي', code: 'STMT-' + (acc.code || 'ACC'),
    refLbl: S.bankNo ? 'رقم الحساب البنكي' : 'رقم الحساب', refNo: S.bankNo ? S.bankNo.no : (acc.code || '1102'), date: today,
    ctrl: [...(S.bankNo && S.bankNo.bank ? [['البنك', S.bankNo.bank]] : []), ['الفترة', periodLbl], ['عدد الحركات', `${numAr(rows.length)} حركة`]],
    title: `كشف حساب — ${esc(acc.name || '')} (${esc(acc.code || '')})`,
    sub: subLbl,
    status: `${numAr(rows.length)} حركة`, statusCls: 'ok',
    body: `<div class="ed-kpi4">
        <div class="ed-kpi"><small>رصيد أول المدة</small><b>${money(openBal)}</b></div>
        <div class="ed-kpi green"><small>إجمالي الوارد (+)</small><b>${money(totIn)}</b></div>
        <div class="ed-kpi rose"><small>إجمالي المنصرف (−)</small><b>${money(totOut)}</b></div>
        <div class="ed-kpi amber"><small>الرصيد الختامي</small><b>${money(closeBal)}</b></div>
      </div>
      <div class="bnk-a4-wrap">
      <table class="ed-tbl bnk-a4">
        <thead><tr>
          <th class="c bnk-seq" style="width:4.5%">م</th>
          <th class="c" style="width:9.5%">الإصدار</th>
          <th class="c" style="width:11.5%">رقم الشيك</th>
          <th class="c" style="width:9.5%">الصرف</th>
          <th style="width:26%">الاسم</th>
          <th style="width:12%">البيان</th>
          <th class="n" style="width:8.5%">وارد (+)</th>
          <th class="n" style="width:8.5%">منصرف (−)</th>
          <th class="n" style="width:10%">الرصيد</th>
        </tr></thead>
        <tbody>
          <tr class="bnk-open"><td colspan="8" style="color:#065f46">${esc(openLbl)}</td><td class="n ed-in">${money(openBal)}</td></tr>
          ${rows.map((x, i) => `<tr${x.status === 'معكوس' ? ' style="background:#fef2f2;color:#991b1b"' : ''}>
            <td class="c bnk-seq">${numAr(i + 1)}</td>
            <td class="c">${dt(x.issue)}</td>
            <td class="c"><span class="dt">${esc(x.docNo)}</span></td>
            <td class="c">${x.cleared ? dt(x.cleared) : '—'}</td>
            <td class="bnk-who"><b>${esc(x.who)}</b>${x.status === 'معكوس' ? ' [معكوس]' : ''}</td>
            <td class="bnk-desc">${esc(shortLedgerDesc(x.desc, x.who))}</td>
            <td class="n ${+x.debit ? 'ed-in' : ''}">${+x.debit ? money(x.debit) : '—'}</td>
            <td class="n ${+x.credit ? 'ed-out' : ''}">${+x.credit ? money(x.credit) : '—'}</td>
            <td class="n ed-bal">${money(x._bal)}</td>
          </tr>`).join('') || '<tr><td colspan="9" class="c">لا توجد حركات خلال الفترة المحددة</td></tr>'}
        </tbody>
        <tfoot><tr>
          <th colspan="6">الإجمالي والرصيد الختامي (${numAr(rows.length)} حركة)</th>
          <th class="n ed-in">${money(totIn)}</th>
          <th class="n ed-out">${money(totOut)}</th>
          <th class="n ed-bal">${money(closeBal)}</th>
        </tr></tfoot>
      </table>
      </div>`
  });
}
function journalDescCell(e) {
  let raw = String(e.description || '').replace(/\s+/g, ' ').trim();
  const tags = [];
  const pull = (re, fmt) => { raw = raw.replace(re, (...m) => { const t = fmt(...m); if (t) tags.push(t); return ' '; }); };
  // استخراج المراجع إلى وسوم أنيقة بدلاً من تكديسها كنص مذكرة
  pull(/عكس\s+(قيد-[\d-]+)\s*:?\s*/g, (_, a) => `عكس ${a}`);
  pull(/\(?(قيد-[\d-]+)\)?/g, (_, a) => a);
  pull(/شيك\s+(\d{4,18})/g, (_, a) => `شيك ${a}`);
  pull(/طلب\s+منحة-([\d-]+)/g, (_, a) => `منحة-${a}`);
  pull(/قبض-([\d-]+)/g, (_, a) => `قبض-${a}`);
  pull(/ACT-([\d-]+)/g, (_, a) => `نشاط ${a}`);
  raw = raw.replace(/^[\s—–\-:،·]+|[\s—–\-:،·]+$/g, '');
  // اختصار صيغ التصحيح والعكس الطويلة
  raw = raw.replace(/^تصحيح طرف\s*:\s*إسناد\s+/i, '').replace(/\s*—\s*رد سداد\s*$/i, '').replace(/^حذف نشاط\s*$/i, 'إلغاء نشاط ورد سداد').replace(/^إلغاء(\s*[—–-]|\s*$)/, 'إلغاء شيك$1');
  const parts = cleanDesc(raw).split(/\s+[—–]\s+/).map(x => x.trim()).filter(Boolean);
  const title = parts.slice(0, 2).join(' — ') || cleanDesc(e.description) || '—';
  const rest = parts.slice(2).join(' · ');
  if (rest) tags.push(rest);
  const uniq = [...new Set(tags)].slice(0, 3);
  return `<div class="jrn-desc"><b class="jrn-t">${esc(title)}</b>${uniq.length ? `<div class="jrn-tags">${uniq.map(t => `<span>${esc(t)}</span>`).join('')}</div>` : ''}</div>`;
}
const jrnSrcPill = src => {
  const m = { 'شيك': 'chq', 'تسوية': 'stl', 'قبض': 'rcpt', 'عكس': 'rev', 'يدوي': 'man' };
  return `<span class="jrn-src ${m[src] || ''}">${esc(src || '—')}</span>`;
};
function entriesView() {
  const all = S.entries || [], sf = (S.entF || {}).src || '';
  const list = sf ? all.filter(e => e.source === sf) : all;
  const srcs = [['', 'الكل'], ['شيك', 'شيكات'], ['تسوية', 'تسويات'], ['قبض', 'مقبوضات'], ['عكس', 'قيود عكسية']];
  const tot = list.filter(e => e.status !== 'معكوس').reduce((a, e) => a + (+e.total || 0), 0);
  return finTabs('#/entries') + `<div class="card jrn-bar">
    <form id="ef" class="row" style="flex:1;min-width:240px">
      <input class="input" style="flex:1" name="q" value="${esc((S.entF || {}).q || '')}" placeholder="🔎 بحث في البيان أو رقم القيد أو الشيك…">
      <button class="btn">بحث</button>
    </form>
    <div class="stl-segs">${srcs.map(([k, l]) => `<button type="button" class="${sf === k ? 'on' : ''}" data-entsrc="${k}">${l}</button>`).join('')}</div>
    <button class="btn sec" type="button" data-act="opsRepOpen">🖨️ كشف العمليات والشيكات</button>
  </div>
  <div class="jrn-wrap">${grid('ent', [
    { t: 'التاريخ', v: e => dt(e.entry_date), raw: e => e.entry_date },
    { t: 'رقم القيد', v: e => `<span class="jrn-no dt">${esc(e.entry_no)}</span>`, raw: e => e.entry_no },
    { t: 'البيان', v: e => journalDescCell(e), raw: e => cleanDesc(e.description) },
    { t: 'المصدر', v: e => jrnSrcPill(e.source), raw: e => e.source },
    { t: 'الحالة', v: e => e.status === 'معكوس' ? '<span class="pill bad">معكوس</span>' : `<span class="pill ok">${esc(e.status || 'مرحّل')}</span>`, raw: e => e.status },
    { t: 'القيمة', v: e => `<b class="jrn-amt">${money(e.total)}</b>`, raw: e => +e.total, num: true },
  ], list, { title: '📒 دفتر اليومية', file: 'journal', attr: e => `data-entry="${e.id}"`, empty: 'لا قيود',
    foot: `<tr><td colspan="5"><b>إجمالي القيود الفعالة (${numAr(list.filter(e => e.status !== 'معكوس').length)} قيد)</b></td><td class="n"><b>${money(tot)}</b></td></tr>` })}</div>`;
}
function entryModal(e) {
  return `<h3>${esc(e.entry_no)} <small class="muted">${dt(e.entry_date)}</small></h3><p>${esc(e.description)}</p>
    ${e.decision ? `<p class="muted">قرار ${esc(e.decision.decision_no)} — ${esc(e.decision.text)}</p>` : ''}
    ${(e.lines || []).map(l => `<div class="kv"><span><b>${esc(l.account)}</b> ${esc(l.name)}${l.party ? '<br><small class="muted">' + esc(l.party) + '</small>' : ''}</span>
      <span>${+l.debit ? 'مدين ' + money(l.debit) : 'دائن ' + money(l.credit)}</span></div>`).join('')}
    ${e.status === 'معكوس' ? '<div class="alert warn">هذا القيد معكوس</div>' : ''}
    ${docsBox('entry', e.id, '📎 مستندات القيد').replace('class="card docbox"', 'class="docbox inl"')}
    <div class="acts">${e.status === 'مرحّل' && e.source === 'شيك' && can('users.manage') ? '<button class="btn gold" data-act="editEntryChq">✏️ تعديل الشيك (المدير)</button>' : ''}
      ${e.status === 'مرحّل' && ['قبض', 'رسوم بنكية', 'إيداع'].includes(e.source) && can('users.manage') ? '<button class="btn gold" data-act="editEntryRcpt">✏️ تعديل السند (المدير)</button><button class="btn bad" data-act="delEntryRcpt">🗑️ حذف السند</button>' : ''}
      ${e.status === 'مرحّل' && can('finance.journal') ? '<button class="btn bad" data-act="revEntry">قيد عكسي</button>' : ''}
      <button class="btn sec" type="button" data-close>إغلاق</button></div>`;
}
function chequeForm(nextNo = '') {
  const today = todayEg();
  const decs = (S.decOpts || []).map(d => `<option value="${d.id}">${esc(d.decision_no)} — ${esc(String(d.text || '').slice(0, 65))}</option>`).join('');
  return `<h3>⚡ إصدار شيك بنكي مباشر</h3>
    
    <form id="chf">
    <div class="form-sec"><div class="form-sec-hd"><span>🧾 بيانات الشيك والمستفيد</span>${nextNo ? `<small class="muted">الرقم المقترح من الدفتر النشط: <b class="dt">${esc(nextNo)}</b></small>` : ''}</div>
      <div class="grid3">
        <label class="f"><span>طبيعة الصرف</span><select class="input" name="purpose" id="chPurpose">${options(PAY_PURPOSES, 'عهدة', false)}</select></label>
        <label class="f"><span>المبلغ</span><input class="input" name="amount" inputmode="decimal" required placeholder="0.00"></label>
        <label class="f"><span>تاريخ الإصدار</span><input class="input" type="date" name="date" value="${today}" required></label>
      </div>
      <div class="grid2">
        <label class="f"><span>المستفيد (الاسم كما يُحرر في الشيك)</span><input class="input" name="payee_name" required list="partyList2" placeholder="اسم العضو أو المورد أو الجهة"><datalist id="partyList2">${(S.partyNames || []).map(n => `<option value="${esc(n)}">`).join('')}</datalist></label>
        <label class="f"><span>رقم الشيك البنكي</span><input class="input" name="cheque_no" inputmode="numeric" dir="ltr" value="${esc(nextNo || '')}" placeholder="من دفتر الشيكات النشط"></label>
      </div>
      <div class="grid2">
        <label class="f"><span>الرقم الوظيفي (اختياري — إن كان عضواً)</span><input class="input" name="person_job" inputmode="numeric" dir="ltr" placeholder="مثال: 97117"></label>
        <label class="f" id="chAcc"><span>بند / حساب المصروف</span><select class="input" name="expense_account">${(S.accounts || []).filter(a => a.postable && a.type === 'مصروفات')
          .map(a => `<option value="${a.code}">${a.code} — ${esc(a.name)}</option>`).join('')}</select></label>
      </div>
    </div>
    <div class="form-sec"><div class="form-sec-hd"><span>⚖️ السند الإداري والبيان</span></div>
      <label class="f"><span>قرار مجلس الإدارة (اختياري — للصرف غير اللائحي أو الاستثنائي فقط)</span><select class="input" name="decision_id"><option value="">— بدون قرار (صرف لائحي / ضمن الصلاحية المعتمدة) —</option>${decs}</select></label>
      <label class="f"><span>البيان التفصيلي للصرف</span><input class="input" name="notes" placeholder="وذلك قيمة…"></label>
    </div>
    <div id="chqCustAlert"></div><div id="polMsg"></div><div id="ferr"></div>
    <div class="acts"><button class="btn gold" type="submit">🧾 إصدار الشيك وترحيل القيد</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`;
}
function payReqForm() {
  const today = todayEg();
  const decs = (S.decOpts || []).map(d => `<option value="${d.id}">${esc(d.decision_no)} — ${esc(String(d.text || '').slice(0, 65))}</option>`).join('');
  const accs = (S.accounts || []).filter(a => a.postable && a.type === 'مصروفات')
    .map(a => `<option value="${a.code}">${a.code} — ${esc(a.name)}</option>`).join('');
  return `<h3>📝 طلب صرف واستخراج شيك بنكي (إذن صرف)</h3>
    <div class="alert" style="margin-bottom:10px;font-size:12.5px">🛡️ <b>الدورة المالية والمحاسبية السليمة:</b> يُسجَّل الطلب للمراجعة والاعتماد مع فصل المهام، <b>ولا يُرحَّل أي قيد محاسبي</b> إلا عند استخراج الشيك الفعلي بعد الاعتماد.</div>
    <form id="prqf">
      <div class="form-sec"><div class="form-sec-hd"><span>👤 الجهة / المستفيد وطبيعة الصرف</span></div>
        <div class="grid3">
          <label class="f"><span>طبيعة الصرف</span><select class="input" name="purpose" id="prqPurpose">${options(PAY_PURPOSES, 'مصروف', false)}</select></label>
          <label class="f"><span>المبلغ المطلوب</span><input class="input" name="amount" inputmode="decimal" required placeholder="0.00"></label>
          <label class="f"><span>تاريخ الطلب</span><input class="input" type="date" name="date" value="${today}" required></label>
        </div>
        <label class="f" id="prqSettleWrap" hidden style="flex-direction:row;align-items:center;gap:8px;margin-top:6px"><input type="checkbox" name="requires_settlement" id="prqSettle"> <span>يُصرف كسلفة / عهدة نشاط تحت التسوية (يُقيد على حساب 1103 لحين تقديم الفواتير)</span></label>
        <div class="grid2" style="margin-top:6px">
          <div class="f"><span>بحث سريع عن عضو (اختياري — بالاسم أو الرقم الوظيفي)</span>
            <div class="mlookup"><input class="input" id="prqMemQ" autocomplete="off" placeholder="🔎 اكتب اسم العضو أو رقمه الوظيفي…"><div class="mlookup-list" id="prqMemList" hidden></div></div>
            <input type="hidden" name="person_id" id="prqPid">
            <div id="prqPicked"></div>
          </div>
          <label class="f"><span>اسم المستفيد كما يُكتب في الشيك (عضو / مورد / جهة)</span>
            <input class="input" name="payee_name" id="prqPayee" required list="partyListReq" placeholder="اسم المستفيد أو الشركة الموردة">
            <datalist id="partyListReq">${(S.partyNames || []).map(n => `<option value="${esc(n)}">`).join('')}</datalist>
          </label>
        </div>
      </div>
      <div class="form-sec"><div class="form-sec-hd"><span>📒 التوجيه المحاسبي والمستندات المؤيدة</span></div>
        <div class="grid2">
          <label class="f" id="prqAcc"><span>بند المصروف بالموازنة ودليل الحسابات</span><select class="input" name="expense_account">${accs}</select></label>
          <label class="f"><span>المستندات المؤيدة المرفقة</span><input class="input" name="supporting_docs" placeholder="مثال: فاتورة ضريبية رقم … / ٣ عروض أسعار / مذكرة عرض"></label>
        </div>
        <label class="f"><span>البيان التفصيلي والغرض من استخراج الشيك</span><textarea class="input" name="description" rows="2" required placeholder="اكتب تفاصيل العملية والغرض من الصرف بوضوح…"></textarea></label>
        <label class="f"><span>قرار مجلس الإدارة (اختياري — للصرف غير اللائحي أو لتجاوز حد الاعتماد المباشر)</span>
          <select class="input" name="decision_id"><option value="">— بدون قرار مجلس (صرف لائحي / ضمن الصلاحية المالية) —</option>${decs}</select></label>
      </div>
      <div id="polMsg"></div><div id="ferr"></div>
      <div class="acts"><button class="btn gold" type="submit">📤 تقديم طلب الصرف للاعتماد</button><button class="btn sec" type="button" data-close>إلغاء</button></div>
    </form>`;
}
function payApproveModalHTML(r) {
  const decs = (S.decOpts || []).map(d => `<option value="${d.id}" ${r.decision_id === d.id ? 'selected' : ''}>${esc(d.decision_no)} — ${esc(String(d.text || '').slice(0, 65))}</option>`).join('');
  return `<h3>✓ اعتماد إذن الصرف (${esc(r.req_no)})</h3>
    <div class="form-sec" style="background:#f8fafc">
      ${kvh('المستفيد', `<b>${esc(r.payee_name)}</b>`)}${kvh('المبلغ المطلوب', `<b style="font-size:16px;color:var(--brand)">${money(r.amount)}</b>`)}
      ${kvh('التوجيه المحاسبي', r.requires_settlement ? '1103 — عُهد تحت التسوية' : esc((r.expense_account || '') + ' — ' + (r.account_name || '')))}
      ${kvh('البيان', esc(r.description))}${kvh('مقدّم الطلب', esc(r.requested_by_name || '—'))}
    </div>
    <form id="papf">
      <label class="f"><span>ربط بقرار مجلس إدارة (اختياري — مطلوب فقط إن تجاوز المبلغ حد صلاحيتك المباشر)</span>
        <select class="input" name="decision_id"><option value="">— بدون قرار (اعتماد ضمن الصلاحية اللائحية) —</option>${decs}</select></label>
      <label class="f"><span>ملاحظة الاعتماد / التوجيه لأمين الصندوق (اختياري)</span><input class="input" name="note" placeholder="مثال: راجعت الفاتورة الضريبية ويُصرف بشيك…"></label>
      <div id="ferr"></div>
      <div class="acts"><button class="btn" type="submit">✓ اعتماد وإحالة لاستخراج الشيك</button><button class="btn sec" type="button" data-close>إلغاء</button></div>
    </form>`;
}
function issueChequeModalHTML(o) {
  const today = todayEg();
  const decs = o.allowDecision ? (S.decOpts || []).map(d => `<option value="${d.id}" ${o.decision_id === d.id ? 'selected' : ''}>${esc(d.decision_no)} — ${esc(String(d.text || '').slice(0, 60))}</option>`).join('') : '';
  return `<h3>🧾 استخراج وإصدار الشيك البنكي (${esc(o.refNo)})</h3>
    <div class="form-sec" style="background:#fffdf7;border-color:#ead89c">
      ${kvh('يُحرر الشيك لأمر', `<b>${esc(o.payee)}</b>`)}${kvh('صافي مبلغ الشيك', `<b style="font-size:17px;color:var(--brand)">${money(o.amount)}</b>`)}
      ${kvh('تفقيط المبلغ', `<span style="font-size:12.5px;font-weight:700;color:var(--brand)">${esc(typeof tafqeet === 'function' ? tafqeet(o.amount) : '')}</span>`)}
      ${kvh('القيد الآلي عند الإصدار', `مدين: <b>${esc(o.debitLabel)}</b> ⇐ دائن: <b>1102 البنك (الحساب الجاري)</b>`)}
    </div>
    <form id="ichqf">
      <div class="grid2">
        <label class="f"><span>رقم الشيك البنكي ${o.nextNo ? '<small class="muted">(مقترح تلقائياً من الدفتر)</small>' : ''}</span>
          <input class="input" name="cheque_no" inputmode="numeric" dir="ltr" value="${esc(o.nextNo || '')}" placeholder="رقم الورقة من الدفتر النشط"></label>
        <label class="f"><span>تاريخ تحرير وإصدار الشيك</span>
          <input class="input" type="date" name="date" value="${today}" required></label>
      </div>
      ${o.allowDecision ? `<label class="f"><span>قرار مجلس الإدارة (اختياري)</span><select class="input" name="decision_id"><option value="">— بدون قرار (معتمد لائحياً) —</option>${decs}</select></label>` : ''}
      <div id="ferr"></div>
      <div class="acts"><button class="btn gold" type="submit">🧾 تأكيد إصدار الشيك وترحيل القيد</button><button class="btn sec" type="button" data-close>إلغاء</button></div>
    </form>`;
}
function staffGrantForm() {
  const today = todayEg();
  const types = S.grtTypes || [];
  const decs = (S.decOpts || []).map(d => `<option value="${d.id}">${esc(d.decision_no)} — ${esc(String(d.text || '').slice(0, 60))}</option>`).join('');
  return `<h3>🎁 إنشاء طلب استخراج منحة اجتماعية</h3>
    
    <form id="sgf">
      <div class="form-sec"><div class="form-sec-hd"><span>👤 ١. بيانات العضو والتحقق من الاستحقاق</span></div>
        <div class="f"><span>ابحث بالاسم أو الرقم الوظيفي أو رقم الموبايل</span>
          <div class="mlookup"><input class="input" id="sgMemQ" autocomplete="off" placeholder="🔎 مثال: اسم العضو أو الرقم الوظيفي…"><div class="mlookup-list" id="sgMemList" hidden></div></div>
        </div>
        <input type="hidden" name="personId" id="sgPid"><input type="hidden" name="jobId" id="sgJob">
        <div id="sgPicked"></div>
      </div>
      <div class="form-sec"><div class="form-sec-hd"><span>🎁 ٢. نوع المنحة والواقعة والمستفيد</span><span id="sgRateHint" class="pill gold"></span></div>
        <div class="grid2">
          <label class="f"><span>نوع المنحة الاجتماعية</span><select class="input" name="type" id="sgType">${types.map(t => `<option value="${t.code}">${esc(t.name)}${t.amount ? ' — ' + Number(t.amount).toLocaleString('ar-EG', { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: false }) : ''}</option>`).join('')}</select></label>
          <label class="f"><span>تاريخ الواقعة الفعلي</span><input class="input" type="date" name="event_date" id="sgDate" value="${today}" required></label>
        </div>
        <label class="f"><span>المستفيد / صاحب الواقعة</span>
          <select class="input" name="who" id="sgWho">
            <option value="self">العضو نفسه (أو وفاة العضو)</option>
            <option value="other">فرد أسرة (إدخال الاسم والصلة يدوياً)</option>
          </select>
        </label>
        <div class="grid2" id="sgOther" hidden style="margin-top:6px">
          <label class="f"><span>اسم فرد الأسرة رباعياً</span><input class="input" name="subject_name" placeholder="الاسم كما في شهادة الواقعة"></label>
          <label class="f"><span>صلة القرابة بالعضو</span><select class="input" name="subject_relation">${options(['أب', 'أم', 'زوج', 'زوجة', 'ابن', 'ابنة'], 'ابن', false)}</select></label>
        </div>
      </div>
      <div class="form-sec"><div class="form-sec-hd"><span>📎 ٣. مطابقة المسوّغات والسند الإداري</span></div>
        <div id="sgDocsBox" style="margin-bottom:8px"></div>
        <label class="f" style="flex-direction:row;align-items:center;gap:8px;padding:8px 10px;background:#f0fdf4;border:1px solid #bbf7d0;border-radius:10px;cursor:pointer">
          <input type="checkbox" name="staff_verified" id="sgVerified" checked>
          <span><b>تم استلام ومطابقة المستندات المعلَّمة أعلاه</b> (ينتقل الطلب فوراً لحالة «مستوفى» جاهزاً للاعتماد)</span>
        </label>
        <div class="grid2" style="margin-top:8px">
          <label class="f"><span>قرار مجلس الإدارة (اختياري — للاستثناء من المهلة فقط)</span><select class="input" name="decision_id"><option value="">— بدون قرار (صرف لائحي) —</option>${decs}</select></label>
          <label class="f"><span>ملاحظات المراجعة (اختياري)</span><input class="input" name="notes" placeholder="رقم شهادة الواقعة / اسم مستلم الشيك في حالة الوفاة…"></label>
        </div>
      </div>
      ${can('grants.approve') && can('treasury.cheque.issue') ? `<div class="form-sec" style="border-color:#d4af37;background:#fffdf5">
        <div class="form-sec-hd"><span>⚡ ٤. الاعتماد والصرف الفوري بالشيك (خطوة واحدة)</span></div>
        <label class="f" style="flex-direction:row;align-items:center;gap:8px;padding:8px 10px;background:#fef9e7;border:1px solid #f2d194;border-radius:10px;cursor:pointer">
          <input type="checkbox" name="express_pay" id="sgExpress">
          <span><b>اعتماد الطلب وإصدار الشيك وترحيل القيد والميزة فوراً في خطوة واحدة</b></span>
        </label>
        <div id="sgExpressBox" hidden style="margin-top:8px">
          <div class="grid2">
            <label class="f"><span>رقم الشيك البنكي</span><input class="input" name="cheque_no" id="sgChqNo" dir="ltr" placeholder="أدخل رقم الشيك من الدفتر النشط"></label>
            <label class="f"><span>تاريخ الشيك / الصرف</span><input class="input" type="date" name="pay_date" value="${today}"></label>
          </div>
          <div class="grid2" style="margin-top:6px">
            <label class="f"><span>تعديل المبلغ (اختياري — اتركه فارغاً للمبلغ اللائحي التلقائي)</span><input class="input" name="override_amount" inputmode="decimal" placeholder="يُحسب تلقائياً حسب الصلة"></label>
            <label class="f"><span>ملاحظة / موافقة تعديل المبلغ (عند التعديل فقط)</span><input class="input" name="exception_note" placeholder="مثلاً: موافقة مجلس الإدارة"></label>
          </div>
        </div>
      </div>` : ''}
      <div id="ferr"></div>
      <div class="acts"><button class="btn gold" type="submit" id="sgSubmitBtn">📥 تسجيل طلب استخراج المنحة</button><button class="btn sec" type="button" data-close>إلغاء</button></div>
    </form>`;
}
// «1234, 5678:200» ⇒ [{job_id:'1234'},{job_id:'5678',amount:200}] — كل مستفيد يتسجّل له ميزة بنصيبه على الخادم
function parseBens(v) {
  const a = String(v || '').split(/[,،\s]+/).map(x => x.trim()).filter(Boolean)
    .map(x => { const [j, m] = x.split(':'); return m ? { job_id: j, amount: +m } : { job_id: j }; });
  return a.length ? a : undefined;
}
function benForm() {
  return `<h3>تسجيل ميزة مباشرة</h3><form id="bnf">
    <div class="grid2"><label class="f"><span>النوع</span><select class="input" name="kind">${options(Object.keys(KIND_ICON), 'دعم', false)}</select></label>
      <label class="f"><span>القيمة</span><input class="input" name="amount" inputmode="decimal" required></label></div>
    <label class="f"><span>البند</span><input class="input" name="category" placeholder="مثلاً: دعم مبادرة الكتب 2024" required></label>
    <div class="grid2"><label class="f"><span>التاريخ</span><input class="input" type="date" name="date" required></label>
      <label class="f"><span>السند (مستند/كشف)</span><input class="input" name="basis"></label></div>
    <label class="f"><span>قرار المجلس (اختياري)</span><select class="input" name="decision_id"><option value="">—</option>${(S.decAll || []).map(d => `<option value="${d.id}">${esc((d.decision_no || '') + ' ' + (d.title || d.text || '')).slice(0, 80)}</option>`).join('')}</select></label>
    <label class="f"><span>ملاحظات</span><input class="input" name="notes"></label>
    <div id="ferr"></div><div class="acts"><button class="btn" type="submit">تسجيل</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`;
}
function settleCatOptions(cats, selected) {
  const list = (cats && cats.length ? cats.map(x => typeof x === 'string' ? x : x.category) : ['بدل جلسات', 'بدل ضيافة', 'بدل انتقال', 'هدايا', 'جوائز نقدية', 'مشروبات ومأكولات', 'مطبوعات ولافتات', 'إيجار سيارة', 'انتقالات بالباص', 'حجز تذاكر', 'رسوم', 'إقامة بالفندق', 'أدوات مكتبية', 'مشتريات أخرى']);
  return list.map(c => `<option value="${esc(c)}" ${c === selected ? 'selected' : ''}>${esc(c)}</option>`).join('')
    + `<option value="__NEW__">➕ إضافة عنصر جديد للقائمة…</option>`;
}
function settleTransGridHTML(dateStr, existingBens) {
  const board = boardOnDate(dateStr);
  const byJob = {};
  (existingBens || []).forEach(b => { if (b.job_id) byJob[String(b.job_id)] = b.amount || ''; });
  return board.map(m => {
    const j = String(m.job_id || '');
    const on = j && (j in byJob);
    const val = on ? byJob[j] : '';
    return `<div class="stl-trans-item ${on ? 'on' : ''}" data-titem>
      <label><input type="checkbox" data-tchk value="${esc(j)}" ${on ? 'checked' : ''}><span><b${gridPP(m)}>${esc(m.full_name)}</b></span></label>
      <input class="input stl-trans-amt" data-tamt inputmode="decimal" placeholder="0.00" value="${esc(val)}" ${on ? '' : 'disabled'}>
    </div>`;
  }).join('') || '<div class="muted" style="font-size:12px">لا يوجد أعضاء مجلس إدارة</div>';
}
function settleRowHTML(l = {}, idx = 1, h = {}) {
  const meetings = h.meetings || [], allMeetings = h.all_meetings || meetings, cats = h.categories || [];
  const v = x => esc(x == null ? '' : String(x));
  const bensTxt = b => (b || []).map(x => x.amount ? `${x.job_id}:${x.amount}` : x.job_id).join(', ');
  const selMids = new Set(l.meeting_ids || []);
  const catVal = l.category || 'بدل ضيافة';
  const isAlw = catVal === 'بدل جلسات', isHosp = catVal === 'بدل ضيافة', isTrans = catVal === 'بدل انتقال';
  const mtList = meetings.length
    ? meetings.map(m => `<label class="stl-alw-item">
        <input type="checkbox" data-rmalw value="${m.id}" ${selMids.has(m.id) ? 'checked' : ''}>
        <div style="flex:1"><b>جلسة #${numAr(m.meeting_no)} — ${esc(m.title)}</b> <small class="muted">(${dt(m.meeting_date)} · ${numAr(m.present)} حاضر × ${money(m.rate)})</small></div>
        <b style="color:var(--brand)">${money(m.total)}</b>
      </label>`).join('')
    : '<div class="muted" style="font-size:12px">لا توجد جلسات غير مسوّاة حالياً</div>';
  const hospOpts = `<option value="">— اختر الاجتماع المرتبط بالضيافة —</option>`
    + allMeetings.map(m => `<option value="${m.id}">جلسة #${numAr(m.meeting_no)} — ${esc(m.title)} (${dt(m.meeting_date)} · ${numAr(m.present)} حاضراً)</option>`).join('');
  return `<div class="stl-row" data-sl ${selMids.size ? `data-mids="${esc([...selMids].join(','))}"` : ''}>
    <div class="stl-row-hd">
      <span>🧾 بند مصروف #<i data-slnum style="font-style:normal">${numAr(idx)}</i></span>
      <button type="button" class="btn sm bad" data-sldel style="padding:2px 9px;font-size:11.5px">🗑️ حذف</button>
    </div>
    <div class="stl-row-grid">
      <label class="f" style="margin:0"><span>البند المحاسبي</span><select class="input" name="cat" data-prev="${esc(catVal)}">${settleCatOptions(cats, catVal)}</select></label>
      <label class="f" style="margin:0"><span>المبلغ</span><input class="input" name="amt" inputmode="decimal" placeholder="0" value="${v(l.amount)}"></label>
      <label class="f" style="margin:0"><span>تاريخ الفاتورة</span><input class="input" type="date" name="doc_date" value="${v(l.doc_date)}"></label>
      <label class="f" style="margin:0"><span>البيان / رقم الفاتورة</span><input class="input" name="note" placeholder="البيان" value="${v(l.notes)}"></label>
    </div>

    <div class="stl-smart-box" data-alwpanel ${isAlw ? '' : 'hidden'}>
      <div class="stl-smart-ttl"><span>🏛️ الجلسات غير المسوّاة (بدل الجلسات)</span></div>
      ${mtList}
    </div>

    <div class="stl-smart-box hosp" data-hosppanel ${isHosp ? '' : 'hidden'}>
      <div class="stl-smart-ttl"><span>☕ ربط الضيافة بالاجتماع وتقسيمها على الحاضرين</span><span data-hospinfo></span></div>
      <select class="input" data-hospmt>${hospOpts}</select>
    </div>

    <div class="stl-smart-box trans" data-transpanel ${isTrans ? '' : 'hidden'}>
      <div class="stl-smart-ttl"><span>🚗 مستحقو بدل الانتقال من مجلس الإدارة</span><span class="pill ok" data-transsum>٠٫٠٠</span></div>
      <div class="stl-trans-grid" data-transgrid>${settleTransGridHTML(l.doc_date, l.beneficiaries)}</div>
    </div>

    <label class="f" style="margin-top:8px;margin-bottom:0"><span>المستفيدون (أرقام وظيفية أو رقم:مبلغ)</span><input class="input" style="font-size:12.5px" name="bens" dir="ltr" value="${v(bensTxt(l.beneficiaries))}"></label>
  </div>`;
}
function settleForm(c, h = {}, dr = null) {
  const v = x => esc(x == null ? '' : String(x)), d = dr || {};
  const today = todayEg();
  const ids = d.cheque_ids || [];
  const grp = (h.group || []).length ? `<div class="form-sec"><div class="form-sec-hd"><span>🧾 شيكات مجمّعة لنفس صاحب العهدة</span></div>
    ${h.group.map(g => `<label style="display:flex;gap:8px;align-items:center;padding:6px 10px;margin:4px 0;background:#fff;border:1px solid var(--line);border-radius:8px;cursor:pointer"><input type="checkbox" name="grp" value="${g.id}" data-amt="${g.amount}" ${ids.includes(g.id) ? 'checked' : ''}>
      <div style="flex:1"><b>شيك ${esc(g.cheque_no || 'بدون رقم')}</b> — ${dt(g.issue_date)}${g.notes ? ' · <small class="muted">' + esc(g.notes) + '</small>' : ''}</div>
      <b style="color:var(--brand)">${money(g.amount)}</b></label>`).join('')}</div>` : '';
  const car = (h.carry || []).length ? `<label class="f"><span>🔄 رصيد مرحّل من تسوية سابقة</span><select class="input" name="carried_from"><option value="" data-amt="0">— لا يوجد —</option>
    ${h.carry.map(x => `<option value="${x.id}" data-amt="${x.amount}" ${d.carried_from === x.id ? 'selected' : ''}>شيك ${esc(x.cheque_no || 'بدون رقم')} — تسوية ${dt(x.settle_date)} — متبقي ${money(x.amount)}</option>`).join('')}</select></label>` : '';
  const acts = (h.activities || []).length ? `<label class="f"><span>🚌 ربط بنشاط / رحلة</span><select class="input" name="activity_id" id="stlActSel"><option value="">— بدون ربط —</option>
    ${h.activities.map(a => `<option value="${a.id}" data-paid="${a.paid_bookings || 0}" data-cnt="${a.bookings_count || 0}" ${d.activity_id === a.id ? 'selected' : ''}>${esc(a.title)} (${dt(a.start_date)} · محصّل: ${money(a.paid_bookings || 0)})</option>`).join('')}</select><div id="stlActInfo"></div></label>` : '';
  const initLines = (d.lines || []).length ? sortSettleLines(d.lines) : [{}];
  const linesHtml = initLines.map((l, i) => settleRowHTML(l, i + 1, h)).join('');
  return `<h3>🧮 تسوية عهدة مالية — ${esc(c.payee_name)} <small class="muted">(شيك ${esc(c.cheque_no || 'بدون رقم')})</small></h3>
    ${dr ? '<div class="alert warn">📝 مسودة محفوظة</div>' : ''}
    <div class="stl-kpis">
      <div class="stl-kpi"><small>إجمالي الشيكات</small><b id="stKpiAdv">${money(c.amount)}</b></div>
      <div class="stl-kpi amber"><small>مرحّل + اشتراكات</small><b id="stKpiPrev">٠٫٠٠</b></div>
      <div class="stl-kpi green"><small>إجمالي المتاح</small><b id="stKpiAvail">${money(c.amount)}</b></div>
      <div class="stl-kpi rose"><small>إجمالي المصروفات</small><b id="stKpiSpent">٠٫٠٠</b></div>
    </div>
    <form id="stf">
      <div class="form-sec">
        <div class="form-sec-hd"><span>📌 ١. بيانات التسوية والمصادر</span></div>
        <div class="grid2">
          <label class="f"><span>تاريخ التسوية</span><input class="input" type="date" name="date" value="${v(d.date || today)}" required></label>
          <label class="f"><span>اشتراكات نقدية مضافة</span><input class="input" name="subscriptions" inputmode="decimal" value="${v(d.subscriptions ?? 0)}"></label>
        </div>
        ${car}${acts}
      </div>
      ${grp}
      <div class="form-sec">
        <div class="form-sec-hd">
          <span>📑 ٢. بنود المصروفات والفواتير</span>
          <div class="row" style="gap:6px">
            <button class="btn sm sec" type="button" id="stlCatNewBtn">+ عنصر جديد للقائمة</button>
            <button class="btn sm gold" type="button" data-act="slAdd">+ إضافة بند مصروف</button>
          </div>
        </div>
        <div id="stlNewCatBox" hidden style="background:#fffdf5;border:1px solid #f2d194;border-radius:10px;padding:10px;margin-bottom:10px">
          <div class="grid2" style="align-items:end">
            <label class="f" style="margin:0"><span>اسم البند الجديد</span><input class="input" id="stlNewCatName" placeholder="مثال: صيانة أجهزة / إيجار قاعة"></label>
            <label class="f" style="margin:0"><span>الحساب المحاسبي</span><select class="input" id="stlNewCatAcc">${(h.expense_accounts || []).map(a => `<option value="${esc(a.code)}" ${a.code === '5501' ? 'selected' : ''}>${esc(a.code)} — ${esc(a.name)}</option>`).join('')}</select></label>
          </div>
          <div class="row" style="margin-top:8px;gap:6px">
            <button class="btn sm gold" type="button" id="stlNewCatSave">💾 حفظ في السيرفر</button>
            <button class="btn sm sec" type="button" id="stlNewCatCancel">إلغاء</button>
          </div>
        </div>
        <div id="sls">${linesHtml}</div>
      </div>
      <div class="form-sec">
        <div class="form-sec-hd"><span>⚖️ ٣. معالجة الفائض / المتبقي</span></div>
        <div class="grid2">
          <label class="f"><span>التصرف في المتبقي</span><select class="input" name="return_mode">${options(['لا يوجد', 'ترحيل', 'توريد للبنك', 'رد للخزينة'], d.return_mode || 'لا يوجد', false)}</select></label>
          <label class="f"><span>المبلغ المردود / المورّد</span><input class="input" name="returned" inputmode="decimal" value="${v(d.returned ?? 0)}"></label>
        </div>
      </div>
      <div class="alert warn" id="stCalc"></div>
      <div id="ferr"></div>
      <div class="acts"><button class="btn gold" type="submit">✓ اعتماد التسوية وترحيل القيد</button><button class="btn sec" type="button" data-act="stlDraft">💾 حفظ كمسودة</button><button class="btn sec" type="button" data-close>إلغاء</button></div>
    </form>`;
}
function receiptForm() {
  return `<h3>إيداع / تحصيل / رسوم بنكية</h3><form id="rcf">
    <div class="grid2"><label class="f"><span>النوع</span><select class="input" name="kind">${options(RCPT_KINDS, 'تحويل النقابة العامة', false)}</select></label>
      <label class="f"><span>المبلغ</span><input class="input" name="amount" inputmode="decimal" required></label></div>
    <div class="grid2"><label class="f"><span>التاريخ</span><input class="input" type="date" name="date" required></label>
      <label class="f"><span>إلى/من</span><select class="input" name="cash_account"><option value="1102">البنك</option><option value="1101">الخزينة</option></select></label></div>
    <label class="f"><span>الطرف</span><input class="input" name="party"></label>
    <label class="f"><span>البيان</span><input class="input" name="notes"></label>
    <div id="ferr"></div><div class="acts"><button class="btn" type="submit">تسجيل</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`;
}
// ───────── الإشعارات ─────────
// البحث العام يبدأ دائماً من نتائج نظيفة: فلتر الجدول القديم كان يخفي العضو الموجود
function memGridReset() { if (S.grid && S.grid.mem) { S.grid.mem.q = ''; S.grid.mem.page = 0; } }
function openBacct(a) {
  openModal(bacctForm(a), () => {
    $('#modal [data-close]').onclick = closeModal;
    const del = $('#modal [data-bacctdel]'); if (del) del.onclick = async () => {
      if (!await uiConfirm({ title: 'حذف الحساب البنكي', msg: `حذف ${a.bank_name} — ${a.account_no} من السجل؟ (لا يؤثر على القيود)`, tone: 'bad', okText: 'حذف' })) return;
      const r = await call('BANK_ACCT_DELETE', { id: a.id }); if (!r.success) return toast(r.message, true); S.baccts = r.items; closeModal(); toast('حُذف ✓'); render(); };
    $('#baf').onsubmit = async e => { e.preventDefault();
      const r = await busy(e.target.querySelector('[type=submit]'), () => call('BANK_ACCT_SAVE', { ...(a && a.id ? { id: a.id } : {}), ...formData(e.target) }));
      if (!r.success) { $('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
      S.baccts = r.items; closeModal(); toast('اتحفظ ✓'); render(); };
  });
}
// ───────── bindPage: ربط عناصر الشاشات الإدارية (يُستدعى من bindPage في حزمة العضو) ─────────
ADM.bind.bindPage = function ({ gridOnly, app, on, pr, pid, swapForm, sumCall, grtDo, devDo }) {
  bindPromoFilters();
  const prF = $('#prF');
  if (prF) prF.onsubmit = S.promoSubmit = async e => { e.preventDefault(); const f = formData(e.target); if (S.promoAdm.round) f.id = S.promoAdm.round.id;
    const r = await call('PROMO_ROUND_SAVE', f); if (!r.success) return toast(r.message, true); toast('تم الحفظ'); render(); };
  bindBoardRep();
  bindCompanyAdmin(app);
  bindFair();
  bindRetire();
  bindUsage();
  if (!gridOnly) { bindBM(); bindGA(); }
  app.querySelectorAll('[data-fgrp]').forEach(b => b.onclick = () => {
    if (b.dataset.fgrp === 'all') S.finAll = !S.finAll;
    else { S.finAll = false; S.finGrp = b.dataset.fgrp; }
    render();
  });
  const byr = $('#byr');
  if (byr) byr.onsubmit = e => { e.preventDefault(); S.budYear = formData(byr).year; render(); };
  app.querySelectorAll('[data-act=budPrint]').forEach(b => b.onclick = () => printDoc(budgetReportHTML()));
  app.querySelectorAll('[data-act=budSave]').forEach(b => b.onclick = async () => {
    const items = [...app.querySelectorAll('[data-bacc]')].map(i => ({ account: i.dataset.bacc, amount: i.value === '' ? 0 : +i.value }))
      .filter(x => { const o = (S.bud.items || []).find(y => y.code === x.account); return o && +o.budget !== x.amount; });
    if (!items.length) return toast('مفيش تغييرات');
    const r = await busy(b, () => call('REP_BUDGET_SAVE', { year: S.bud.year, items }));
    if (!r.success) { $('#buderr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
    S.bud = r.report; toast(`اتحفظ ${r.saved} بند ✓`); render(); });
  app.querySelectorAll('[data-act=stPrint]').forEach(b => b.onclick = () => printDoc(financialStatementsReportHTML()));
  app.querySelectorAll('[data-act=tbPrint]').forEach(b => b.onclick = () => printDoc(trialBalanceReportHTML()));
  on('ledgerPrint', async () => {
    // اختيار الفترة ورقم الحساب البنكي أعلى كشف الحساب المطبوع
    if (!S.baccts) { const r = await call('BANK_ACCTS'); if (r.success) S.baccts = r.items; }
    const list = S.baccts || [], cur = S.bankNo || {};
    const { years, yr } = ledgerPrepared();
    const curYr = yr || years[0] || String(new Date().getFullYear());
    const pCur = S.ldgPrintP || { mode: yr ? 'year' : 'all', year: curYr, quarter: 1, from: curYr + '-01-01', to: todayEg() };
    openModal(`<h3>🖨️ إعدادات طباعة كشف الحساب (A4 عمودي)</h3>
      <label class="f"><span>نطاق الفترة المطلوبة</span>
        <select class="input" id="bnMode">
          <option value="all" ${pCur.mode === 'all' ? 'selected' : ''}>📅 كامل الفترة (كل الحركات)</option>
          <option value="year" ${pCur.mode === 'year' ? 'selected' : ''}>📆 سنة محددة</option>
          <option value="quarter" ${pCur.mode === 'quarter' ? 'selected' : ''}>📊 فترة ربع سنوية (ربع أول / ثان / ثالث / رابع)</option>
          <option value="range" ${pCur.mode === 'range' ? 'selected' : ''}>🗓️ من تاريخ إلى تاريخ</option>
        </select>
      </label>
      <div class="row" id="bnYrRow" style="gap:6px">
        <label class="f" style="flex:1"><span>السنة</span>
          <select class="input" id="bnYr">${(years.length ? years : [curYr]).map(y => `<option value="${y}" ${String(pCur.year || curYr) === String(y) ? 'selected' : ''}>سنة ${y}</option>`).join('')}</select>
        </label>
        <label class="f" id="bnQBox" style="flex:1.4"><span>الربع السنوي</span>
          <select class="input" id="bnQ">
            <option value="1" ${+pCur.quarter === 1 ? 'selected' : ''}>الربع الأول (يناير – مارس)</option>
            <option value="2" ${+pCur.quarter === 2 ? 'selected' : ''}>الربع الثاني (أبريل – يونيو)</option>
            <option value="3" ${+pCur.quarter === 3 ? 'selected' : ''}>الربع الثالث (يوليو – سبتمبر)</option>
            <option value="4" ${+pCur.quarter === 4 ? 'selected' : ''}>الربع الرابع (أكتوبر – ديسمبر)</option>
          </select>
        </label>
      </div>
      <div class="row" id="bnRngRow" style="gap:6px">
        <label class="f" style="flex:1"><span>من تاريخ</span><input class="input" type="date" id="bnFrom" value="${esc(pCur.from || curYr + '-01-01')}"></label>
        <label class="f" style="flex:1"><span>إلى تاريخ</span><input class="input" type="date" id="bnTo" value="${esc(pCur.to || todayEg())}"></label>
      </div>
      <hr style="border:0;border-top:1px dashed var(--line);margin:10px 0">
      <label class="f"><span>رقم الحساب البنكي أعلى الكشف</span><select class="input" id="bnSel"><option value="">— بدون رقم بنكي —</option>
        ${list.map((a, i) => `<option value="${i}" ${cur.no === a.account_no ? 'selected' : ''}>${esc(a.bank_name)}${a.branch ? ' — ' + esc(a.branch) : ''} · ${esc(a.account_no)}</option>`).join('')}<option value="m" ${cur.no && !list.some(a => a.account_no === cur.no) ? 'selected' : ''}>✍️ إدخال يدوي</option></select></label>
      <div class="row" id="bnMan" style="gap:6px"><input class="input" id="bnBank" placeholder="اسم البنك / الفرع" value="${esc(cur.bank || '')}" style="flex:1"><input class="input" id="bnNo" dir="ltr" placeholder="رقم الحساب" value="${esc(cur.no || '')}" style="flex:1"></div>
      <div class="acts"><button class="btn gold" id="bnGo">🖨️ معاينة الطباعة</button><button class="btn sec" data-close>إلغاء</button></div>`, m => {
      const sel = m.querySelector('#bnSel'), man = m.querySelector('#bnMan');
      const modeEl = m.querySelector('#bnMode'), yrRow = m.querySelector('#bnYrRow'), qBox = m.querySelector('#bnQBox'), rngRow = m.querySelector('#bnRngRow');
      const sync = () => {
        man.style.display = sel.value === 'm' ? '' : 'none';
        const md = modeEl.value;
        yrRow.style.display = (md === 'year' || md === 'quarter') ? '' : 'none';
        qBox.style.display = md === 'quarter' ? '' : 'none';
        rngRow.style.display = md === 'range' ? '' : 'none';
      };
      sel.onchange = sync; modeEl.onchange = sync; sync();
      m.querySelector('[data-close]').onclick = closeModal;
      m.querySelector('#bnGo').onclick = () => {
        const md = modeEl.value;
        const fromV = m.querySelector('#bnFrom').value, toV = m.querySelector('#bnTo').value;
        if (md === 'range' && fromV && toV && fromV > toV) return toast('تاريخ البداية أكبر من تاريخ النهاية', true);
        const v = sel.value, a = list[+v];
        S.bankNo = v === '' ? null : v === 'm' ? (m.querySelector('#bnNo').value.trim() ? { no: m.querySelector('#bnNo').value.trim(), bank: m.querySelector('#bnBank').value.trim() } : null)
          : { no: a.account_no, bank: a.bank_name + (a.branch ? ' — ' + a.branch : '') };
        S.ldgPrintP = { mode: md, year: m.querySelector('#bnYr').value, quarter: +m.querySelector('#bnQ').value || 1, from: fromV, to: toV };
        closeModal(); printDoc(ledgerStatementHTML(S.ldgPrintP));
      };
    });
  });
  on('ledgerExcel', () => {
    const { l, rows } = ledgerPrepared();
    const acc = (l.account && l.account.code) || 'ledger';
    xlsxDownload('statement-' + acc, 'كشف حساب ' + acc, ['تاريخ الإصدار', 'رقم الشيك', 'تاريخ الصرف', 'الاسم', 'البيان', 'وارد (+)', 'منصرف (-)', 'الرصيد'],
      rows.map(x => [x.issue, x.docNo, x.cleared || '', x.who, x.desc, +x.debit || 0, +x.credit || 0, +(+x._bal || 0).toFixed(2)]), 'كشف حساب ' + acc);
  });
  const paintLdg = () => { app.innerHTML = shell('المالية', ledgerView()); bindPage(); enhanceUI(app); };
  on('ldgReorderOn', () => {
    if (S.ldgYear || String(S.ldgQ || '').trim()) return toast('الرجاء اختيار «كل السنوات» وإلغاء البحث أولاً قبل الترتيب اليدوي', true);
    const { rows } = ledgerPrepared();
    if (!rows.length) return;
    S.ldgSort = null;
    S.ldgOrderIds = rows.map(x => String(x.line_id));
    S.ldgReorder = true;
    paintLdg();
  });
  on('ldgReorderCancel', () => { S.ldgReorder = false; S.ldgOrderIds = null; paintLdg(); });
  on('ldgReorderSave', async b => {
    const acc = S.ledger && S.ledger.account && S.ledger.account.code;
    if (!acc || !S.ldgOrderIds || !S.ldgOrderIds.length) return;
    const r = await busy(b, () => call('FIN_LEDGER_REORDER', { account: acc, line_ids: S.ldgOrderIds }));
    if (!r.success) return toast(r.message || 'تعذر حفظ الترتيب', true);
    const pos = new Map(S.ldgOrderIds.map((id, i) => [String(id), i + 1]));
    ((S.ledger && S.ledger.items) || []).forEach(x => { if (pos.has(String(x.line_id))) x.sort_order = pos.get(String(x.line_id)); });
    S.ldgReorder = false; S.ldgOrderIds = null; S.ldgSort = null;
    toast('تم تأكيد وحفظ الترتيب اليدوي ✓');
    paintLdg();
  });
  on('ldgReorderReset', async b => {
    const acc = S.ledger && S.ledger.account && S.ledger.account.code;
    if (!acc) return;
    const ok = await uiConfirm({
      title: 'إعادة الترتيب التلقائي',
      msg: 'سيتم إلغاء الترتيب اليدوي المحفوظ لهذا الحساب والعودة للترتيب التلقائي (تاريخ الصرف ثم تاريخ الشيك ثم رقم الشيك). هل تود المتابعة؟',
      okText: 'إعادة الترتيب التلقائي'
    });
    if (!ok) return;
    const r = await busy(b, () => call('FIN_LEDGER_REORDER', { account: acc, reset: true }));
    if (!r.success) return toast(r.message || 'تعذر إعادة الترتيب', true);
    ((S.ledger && S.ledger.items) || []).forEach(x => { x.sort_order = null; });
    S.ldgReorder = false; S.ldgOrderIds = null; S.ldgSort = null;
    toast('تمت العودة للترتيب التلقائي ✓');
    paintLdg();
  });
  app.querySelectorAll('[data-ldgmv]').forEach(b => b.onclick = ev => {
    ev.stopPropagation();
    if (!S.ldgReorder || !Array.isArray(S.ldgOrderIds)) return;
    const [dir, id] = b.dataset.ldgmv.split(':');
    const i1 = S.ldgOrderIds.indexOf(String(id));
    const i2 = dir === 'up' ? i1 - 1 : i1 + 1;
    if (i1 < 0 || i2 < 0 || i2 >= S.ldgOrderIds.length) return;
    [S.ldgOrderIds[i1], S.ldgOrderIds[i2]] = [S.ldgOrderIds[i2], S.ldgOrderIds[i1]];
    const { openBal, yr, rows } = ledgerPrepared();
    const tb = $('#ldgBody');
    if (tb) { tb.innerHTML = ledgerBodyHTML(openBal, yr, rows); bindPage(true); }
  });
  app.querySelectorAll('[data-ldgs]').forEach(h => h.onclick = () => { if (S.ldgReorder) return;
    const k = h.dataset.ldgs, c = S.ldgSort || { key: 'cleared', dir: 1 };
    S.ldgSort = (S.ldgSort && c.key === k) ? { key: k, dir: -c.dir } : { key: k, dir: 1 }; paintLdg(); });
  const lyr = $('#ldgYear');
  if (lyr) lyr.onchange = () => { S.ldgYear = lyr.value; paintLdg(); };
  const lq = $('#ldgQ');
  if (lq) { let lt; lq.oninput = () => { clearTimeout(lt); lt = setTimeout(() => { S.ldgQ = lq.value; const pos = lq.selectionStart; paintLdg(); const nq = $('#ldgQ'); if (nq) { nq.focus(); try { nq.setSelectionRange(pos, pos); } catch (_) { } } }, 180); }; }
  const lsr = $('#ldgShowRev');
  if (lsr) lsr.onchange = () => { S.ldgShowRev = lsr.checked; paintLdg(); };
  app.querySelectorAll('[data-act=bankRepPrint]').forEach(b => b.onclick = () => printDoc(bankReconReportHTML()));
  app.querySelectorAll('[data-act=userNew]').forEach(b => b.onclick = () => openModal(userForm(null), () => bindUserForm(null)));
  app.querySelectorAll('[data-act=offLog]').forEach(b => b.onclick = async () => { const r = await busy(b, () => call('SYS_GRANT_LOG', { days: 365 })); if (!r.success) return toast(r.message, true);
    const A = { INSERT: ['إسناد', 'ok'], DELETE: ['سحب', 'bad'], UPDATE: ['تعديل', 'warn'] }, ts = v => v ? dt(String(v).slice(0, 16).replace('T', ' ')) : '';
    openModal(`<h3>📜 سجل إسناد الصفات <small class="muted">(آخر سنة · ${numAr(r.items.length)} حركة)</small></h3>
      <div class="gtw"><table class="pm"><thead><tr><th>التاريخ</th><th>الحركة</th><th>الشخص</th><th>الصفة</th><th>بواسطة</th></tr></thead><tbody>
      ${r.items.map(x => `<tr><td>${ts(x.at)}</td><td><span class="pill ${(A[x.action] || ['', ''])[1]}">${(A[x.action] || [x.action])[0]}</span></td>
        <td><b>${esc(x.full_name || '—')}</b>${x.job_id ? `<br><small class="mono">${esc(x.job_id)}</small>` : ''}</td>
        <td>${esc(x.role)}${x.mfa ? ' 🔐' : ''}${x.until ? `<br><small class="muted">مؤقت حتى ${ts(x.until)}</small>` : ''}${x.note ? `<br><small class="muted">${esc(x.note)}</small>` : ''}</td>
        <td>${esc(x.by || x.actor || 'النظام')}</td></tr>`).join('') || '<tr><td colspan="5" class="muted">لا حركات</td></tr>'}</tbody></table></div>
      <div class="acts"><button class="btn sec" type="button" data-glp>🖨️ طباعة</button><button class="btn sec" type="button" data-close>إغلاق</button></div>`, m => {
      m.querySelector('[data-glp]').onclick = () => { const w = window.open('', '_blank'); if (!w) return toast('اسمح بالنوافذ المنبثقة للطباعة', true);
        w.document.write(`<html dir="rtl"><head><meta charset="utf-8"><title>سجل إسناد الصفات</title><style>body{font-family:system-ui;padding:16px}table{border-collapse:collapse;width:100%;font-size:13px}td,th{border:1px solid #999;padding:5px;text-align:right}</style></head><body><h2>سجل إسناد الصفات الإدارية</h2>${m.querySelector('table').outerHTML}</body></html>`);
        w.document.close(); w.print(); }; }, 'lg'); });
  app.querySelectorAll('[data-act=offNew]').forEach(b => b.onclick = () => openModal(officerForm(null), m => bindOfficerForm(m, null)));
  app.querySelectorAll('[data-offedit]').forEach(b => b.onclick = () => { const x = (S.officers || []).find(o => o.person_id === b.dataset.offedit); openModal(officerForm(x), m => bindOfficerForm(m, x)); });
  app.querySelectorAll('[data-act=tempNew]').forEach(b => b.onclick = () => openModal(tempForm(), bindTempForm));
  app.querySelectorAll('[data-tempend]').forEach(b => b.onclick = async () => { const [username, role] = b.dataset.tempend.split('|');
    if (!confirm('إنهاء هذا التكليف الآن؟')) return; const r = await call('SYS_ROLE_TEMP_END', { username, role }); if (!r.success) return toast(r.message, true); toast('انتهى التكليف ✓'); render(); });
  app.querySelectorAll('[data-act=roleNew]').forEach(b => b.onclick = () => openModal(roleForm(null), bindRoleForm));
  app.querySelectorAll('[data-role]').forEach(b => b.onclick = () => { const r = S.sys.roles.find(x => x.code === b.dataset.role); openModal(roleForm(r), bindRoleForm); });
  app.querySelectorAll('[data-pmv]').forEach(b => b.onclick = () => { S.pmView = b.dataset.pmv; S.pmOpen = true; render(); });
  { const pb = app.querySelector('#pmBox'); if (pb) pb.ontoggle = () => { S.pmOpen = pb.open; }; }
  app.querySelectorAll('[data-roledel]').forEach(b => b.onclick = async () => { if (!confirm('حذف هذا الدور المخصّص؟')) return;
    const r = await call('SYS_ROLE_DELETE', { code: b.dataset.roledel }); if (!r.success) return toast(r.message, true); toast('حُذف ✓'); render(); });
  app.querySelectorAll('[data-user]').forEach(tr => tr.onclick = () => { const u = S.sys.users.find(x => x.username === tr.dataset.user); openUserDetail(u); });
  app.querySelectorAll('[data-act=reviewDone]').forEach(b => b.onclick = async () => { const note = prompt('ملاحظة المراجعة (اختياري):', '') ; if (note === null) return;
    const r = await call('SYS_REVIEW_DONE', { note }); if (!r.success) return toast(r.message, true); toast('سُجّلت المراجعة ✓'); render(); });
  app.querySelectorAll('[data-act=bdNew]').forEach(b => b.onclick = () => openModal(bdForm(null), () => bindBdForm(null)));
  app.querySelectorAll('[data-bd]').forEach(tr => tr.onclick = () => openBdEvent(S.bd.events.find(e => String(e.id) === tr.dataset.bd)));
  app.querySelectorAll('[data-act=reviewPrint]').forEach(b => b.onclick = () => printDoc(accessReportHTML(), { landscape: true }));
  app.querySelectorAll('[data-act=alertsSeen]').forEach(b => b.onclick = async () => { const r = await call('SYS_ALERTS_SEEN'); if (!r.success) return toast(r.message, true); render(); });
  const auf = $('#auf');
  if (auf) auf.onsubmit = e => { e.preventDefault(); S.audF = Object.fromEntries(Object.entries(formData(auf)).filter(([, v]) => v)); render(); };
  app.querySelectorAll('tr[data-aud]').forEach(tr => tr.onclick = async () => { const r = await call('SYS_AUDIT_GET', { id: +tr.dataset.aud });
    if (!r.success || !r.item) return toast(r.message || 'غير موجود', true); openModal(auditModal(r.item), m => m.querySelector('[data-close]').onclick = closeModal); });
  const mlf = $('#mlf');
  if (mlf) mlf.onsubmit = e => { e.preventDefault(); S.mlF = Object.fromEntries(Object.entries(formData(mlf)).filter(([, v]) => v)); render(); };
  app.querySelectorAll('[data-mlp]').forEach(b => b.onclick = () => { S.mlF = ({ '': {}, pens: { member_state: 'معاش', missing: 'retirement_date' }, phone: { missing: 'phone' },
    nid: { missing: 'national_id' }, gen: { union_org: 'النقابة العامة', member_state: 'نشط' } })[b.dataset.mlp]; render(); });
  app.querySelectorAll('[data-act=cardReissue]').forEach(b => b.onclick = async () => {
    const ok = await uiConfirm({ title: 'إعادة إصدار بطاقة العضوية', msg: 'سيتم إلغاء البطاقة السابقة ورمز QR الخاص بها فوراً وإصدار بطاقة جديدة. هل تود المتابعة؟', tone: 'warn', okText: 'إصدار بطاقة جديدة' });
    if (ok) drawCardQR(S.person.person.id, true).then(() => toast('اتصدرت بطاقة جديدة ✓'));
  });
  const bankf = $('#bankf');
  if (bankf) bankf.onsubmit = e => { e.preventDefault(); S.bankF = Object.fromEntries(Object.entries(formData(bankf)).filter(([, v]) => v !== '')); render(); };
  app.querySelectorAll('[data-all]').forEach(c => c.onchange = () => app.querySelectorAll(`[data-clr=${c.dataset.all}]`).forEach(x => x.checked = c.checked));
  app.querySelectorAll('[data-chqgo]').forEach(b => b.onclick = () => { location.hash = '#/cheque/' + b.dataset.chqgo; });
  app.querySelectorAll('[data-act=clrSel]').forEach(b => b.onclick = async () => { const kind = b.dataset.kind, ids = [...app.querySelectorAll(`[data-clr=${kind}]:checked`)].map(x => x.value);
    if (!ids.length) return toast('حدّد من الجدول الأول', true);
    const r = await busy(b, () => call('BANK_CLEAR', { kind, ids, date: ($('#clrDate') || {}).value || (S.bankF || {}).date || todayEg() }));
    if (!r.success) return toast(r.message, true); toast(`اتأكد ${r.updated} ✓`); render(); });
  app.querySelectorAll('[data-act=stmtMatch]').forEach(b => b.onclick = matchStatement);
  app.querySelectorAll('[data-act=clrUpto]').forEach(b => b.onclick = async () => { const d = $('#uptoDate').value; if (!d) return toast('حدد التاريخ', true);
    const ok = await uiConfirm({ title: 'تأكيد جماعي للصرف البنكي', msg: `سيتم تأكيد صرف جميع الشيكات والإيداعات الصادرة حتى تاريخ ${d}. هل أنت متأكد؟`, tone: 'warn', okText: 'تأكيد الصرف الجماعي' });
    if (!ok) return;
    const r = await busy(b, () => call('BANK_CLEAR_UPTO', { upto: d })); if (!r.success) return toast(r.message, true); toast(`اتأكد ${r.updated} شيك ✓`); render(); });
  app.querySelectorAll('[data-act=reconSave],[data-act=reconApprove]').forEach(b => b.onclick = async () => { const f = S.bankF || {};
    const r = await busy(b, () => call('BANK_RECON_SAVE', { date: f.date || S.recon.date, stmtBalance: f.stmtBalance, approve: b.dataset.act === 'reconApprove' }));
    if (!r.success) return toast(r.message, true); toast(b.dataset.act === 'reconApprove' ? 'اتعتمدت المطابقة ✓' : 'اتحفظت ✓'); render(); });
  const cbf = $('#cbf');
  if (cbf) cbf.onsubmit = async e => { e.preventDefault(); const r = await busy(cbf.querySelector('button'), () => call('BANK_BOOK_SAVE', formData(cbf)));
    if (!r.success) { $('#cberr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; } toast('اتسجّل الدفتر ✓'); render(); };
  app.querySelectorAll('[data-spoil]').forEach(b => b.onclick = async () => { const id = b.dataset.spoil;
    const r = await busy(b, () => call('BANK_SPOIL', { bookId: id, chequeNo: app.querySelector(`[data-spno="${id}"]`).value.trim(), reason: app.querySelector(`[data-spr="${id}"]`).value.trim(), kind: (app.querySelector(`[data-spk="${id}"]`) || {}).value }));
    if (!r.success) return toast(r.message, true); toast('اتسجّلت ✓'); render(); });
  app.querySelectorAll('[data-bookclose]').forEach(b => b.onclick = async () => { const bk = S.books.find(x => x.id === b.dataset.bookclose);
    const ok = await uiConfirm({ title: 'إقفال دفتر الشيكات', msg: `هل تريد إقفال الدفتر (${bk.first_no} ← ${bk.last_no}) واعتباره منتهياً؟`, tone: 'warn', okText: 'إقفال الدفتر' });
    if (!ok) return;
    const r = await call('BANK_BOOK_SAVE', { id: bk.id, bookNo: bk.book_no, firstNo: bk.first_no, lastNo: bk.last_no, status: 'منتهي', notes: bk.notes }); if (!r.success) return toast(r.message, true); render(); });
  app.querySelectorAll('[data-bookopen]').forEach(b => b.onclick = () => { S.bookOpen = S.bookOpen === b.dataset.bookopen ? null : b.dataset.bookopen; render(); });
  app.querySelectorAll('[data-bookact]').forEach(b => b.onclick = async () => { const bk = S.books.find(x => x.id === b.dataset.bookact);
    const r = await busy(b, () => call('BANK_BOOK_SAVE', { id: bk.id, bookNo: bk.book_no, firstNo: bk.first_no, lastNo: bk.last_no, status: 'نشط', notes: bk.notes })); if (!r.success) return toast(r.message, true); toast('الدفتر نشط ✓'); render(); });
  on('bacctNew', () => openBacct(null));
  app.querySelectorAll('[data-bacct]').forEach(b => b.onclick = () => openBacct((S.baccts || []).find(x => x.id === b.dataset.bacct)));
  on('bacctPrint', () => printDoc(bankAcctsReportHTML(), { landscape: true }));
  app.querySelectorAll('[data-bookdel]').forEach(b => b.onclick = async () => { const bk = S.books.find(x => x.id === b.dataset.bookdel); if (!bk) return;
    const ok = await uiConfirm({ title: 'حذف دفتر الشيكات', msg: `سيُحذف الدفتر ${bk.book_no || ''} (${bk.first_no} ← ${bk.last_no}) نهائياً مع أي أوراق تالفة مسجّلة عليه. الحذف مسموح فقط إن لم يصدر منه أي شيك.`, tone: 'bad', okText: 'حذف الدفتر' });
    if (!ok) return;
    const r = await busy(b, () => call('BANK_BOOK_DELETE', { id: bk.id })); if (!r.success) return toast(r.message, true); toast('حُذف الدفتر ✓'); render(); });
  app.querySelectorAll('[data-bookrep]').forEach(b => b.onclick = async () => {
    const bk = (S.books || []).find(x => x.id === b.dataset.bookrep); if (!bk) return;
    const r = await busy(b, () => call('FIN_CHEQUES', { from: '2000-01-01', to: '2100-12-31' }));
    if (!r.success) return toast(r.message, true);
    printDoc(chqBookReportHTML(bk, r.items || []), { landscape: true });
  });
  on('allBooksRep', async b => {
    const r = await busy(b, () => call('FIN_CHEQUES', { from: '2000-01-01', to: '2100-12-31' }));
    if (!r.success) return toast(r.message, true);
    printDoc(allChqBooksReportHTML(S.books || [], r.items || []), { landscape: true });
  });
  app.querySelectorAll('[data-bookedit]').forEach(b => b.onclick = () => {
    const bk = S.books.find(x => x.id === b.dataset.bookedit); if (!bk) return;
    openModal(`<h3>✏️ تعديل بيانات دفتر الشيكات</h3><form id="bkef">
      <div class="grid2">
        <label class="f"><span>رقم / اسم الدفتر</span><input class="input" name="bookNo" value="${esc(bk.book_no || '')}"></label>
        <label class="f"><span>الحالة</span><select class="input" name="status">${options(['جديد', 'نشط', 'منتهي'], bk.status || 'نشط', false)}</select></label>
      </div>
      <div class="grid2">
        <label class="f"><span>أول رقم شيك</span><input class="input" name="firstNo" dir="ltr" inputmode="numeric" required value="${esc(bk.first_no)}"></label>
        <label class="f"><span>آخر رقم شيك</span><input class="input" name="lastNo" dir="ltr" inputmode="numeric" required value="${esc(bk.last_no)}"></label>
      </div>
      <div class="grid2">
        <label class="f"><span>تاريخ الاستلام</span><input class="input" type="date" name="receivedDate" value="${esc(bk.received_date || '')}"></label>
        <label class="f"><span>ملاحظات</span><input class="input" name="notes" value="${esc(bk.notes || '')}"></label>
      </div>
      <div id="ferr"></div><div class="acts"><button class="btn gold" type="submit">💾 حفظ التعديل</button><button class="btn sec" type="button" data-close>إلغاء</button></div>
    </form>`, () => {
      $('#modal [data-close]').onclick = closeModal;
      $('#bkef').onsubmit = async e => { e.preventDefault();
        const r = await busy(e.target.querySelector('[type=submit]'), () => call('BANK_BOOK_SAVE', { id: bk.id, ...formData(e.target) }));
        if (!r.success) { $('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
        closeModal(); toast('تم تعديل الدفتر ✓'); render();
      };
    });
  });
  app.querySelectorAll('[data-act=chqClear]').forEach(b => b.onclick = async () => { const c = S.cheque;
    let d = '';
    if (c.cleared_date) {
      const ok = await uiConfirm({ title: 'إلغاء تأكيد الصرف البنكي', msg: 'سيتم إعادة الشيك إلى حالة «لم يُصرف من البنك بعد» في مذكرة التسوية. هل تود المتابعة؟', tone: 'warn', okText: 'إلغاء التأكيد' });
      if (!ok) return;
    } else {
      d = await uiPrompt({ title: 'تأكيد صرف الشيك من البنك', msg: `حدد تاريخ ظهور الشيك رقم (${c.cheque_no || 'بدون رقم'}) في كشف حساب البنك:`, label: 'تاريخ الصرف البنكي', kind: 'date', value: todayEg(), okText: 'تأكيد الصرف' });
      if (d === null) return;
    }
    const r = await call('BANK_CLEAR', { kind: 'cheque', ids: [c.id], date: d }); if (!r.success || !r.updated) return toast(r.message || 'التاريخ قبل تاريخ الإصدار', true);
    toast('اتحدّث ✓'); render(); });
  app.querySelectorAll('[data-act=chqAdminDel]').forEach(b => b.onclick = async () => {
    const c = S.cheque; if (!c) return;
    const reason = await uiPrompt({
      title: `حذف الشيك (${c.cheque_no || 'بدون رقم'}) نهائياً`,
      msg: `⚠️ الحذف النهائي للحالات الاستثنائية فقط (شيك مُسجَّل مرتين أو لم يصدر أصلاً). لو الشيك صدر فعلاً ثم أُلغي استخدم «إلغاء الشيك» بقيد عكسي بدلاً من الحذف.\n\nسيُحذف الشيك بقيمة ${money(c.amount)} وقيده وسطوره، وتُحفظ نسخة كاملة منه في سجل التدقيق مع السبب. غير مسموح في الفترات المقفولة.`,
      label: 'سبب الحذف (إجباري — 10 أحرف على الأقل)', tone: 'bad', okText: 'حذف نهائي'
    });
    if (!reason) return;
    if (reason.trim().length < 10) return toast('اكتب السبب بوضوح (10 أحرف على الأقل).', true);
    const r = await busy(b, () => call('BANK_CHQ_ADMIN_DELETE', { id: c.id, reason: reason.trim() }));
    if (!r.success) return toast(r.message || 'تعذر الحذف', true);
    toast('تم حذف الشيك وقيده نهائياً ✓'); location.hash = '#/cheques'; render();
  });
  app.querySelectorAll('[data-act=chqVoid]').forEach(b => b.onclick = async () => {
    const reason = await uiPrompt({
      title: 'إلغاء الشيك البنكي وأثره المالي والإداري',
      msg: 'سيتم تنفيذ الآتي تلقائياً: (1) إنشاء قيد محاسبي عكسي يعيد المبلغ لرصيد البنك ويعكس المصروف/العهدة، (2) إلغاء أي ميزة مسجلة للعضو عن هذا الشيك، (3) إعادة طلب المنحة أو طلب الصرف المرتبط به لحالة «معتمد» لإصدار شيك بديل، (4) تسجيل الشيك كملغى في دفتر الشيكات.',
      label: 'سبب الإلغاء (إجباري للتدقيق)', placeholder: 'مثال: خطأ في بيانات المستفيد / تلف الورقة…', tone: 'bad', okText: 'تأكيد إلغاء الشيك'
    });
    if (!reason) return;
    const r = await busy(b, () => call('BANK_VOID', { id: S.cheque.id, reason })); if (!r.success) return toast(r.message, true); toast('تم إلغاء الشيك وتنفيذ القيد العكسي والآثار الإدارية ✓'); render(); });
  app.querySelectorAll('[data-rcptv]').forEach(b => b.onclick = ev => { ev.stopPropagation(); const r = (S.receipts || []).find(x => x.id === b.dataset.rcptv); if (r) printDoc(receiptVoucherHTML(r)); });
  const openReceiptEditModal = async r => {
    if (!r) return;
    if (!(S.accounts || []).length) { const ar = await call('FIN_ACCOUNTS'); if (ar.success) S.accounts = ar.items || ar.accounts || []; }
    const accs = (S.accounts || []).filter(a => a.postable);
    const kinds = ['تحويل النقابة العامة', 'اشتراكات', 'رد عهدة', 'إيرادات أخرى', 'رسوم بنكية'];
    openModal(`<h3>✏️ تعديل ${r.kind === 'رسوم بنكية' ? 'إشعار الخصم' : 'سند القبض'} (${esc(r.receipt_no)}) <span class="pill ok">صلاحية المدير</span></h3>
      <form id="rcptEdF">
        <div class="grid2">
          <label class="f"><span>التاريخ</span><input class="input" type="date" name="receipt_date" required value="${esc(r.receipt_date || '')}"></label>
          <label class="f"><span>المبلغ</span><input class="input" name="amount" inputmode="decimal" dir="ltr" required value="${esc(r.amount || '')}"></label>
        </div>
        <div class="grid2">
          <label class="f"><span>النوع</span><select class="input" name="kind">${options(kinds, r.kind, false)}</select></label>
          <label class="f"><span>الجهة / الطرف</span><input class="input" name="party" value="${esc(r.party || '')}" placeholder="اسم العضو أو الجهة"></label>
        </div>
        <div class="grid2">
          <label class="f"><span>حساب البنك / الخزينة</span><select class="input" name="cash_account">
            ${accs.filter(a => ['1101', '1102'].includes(a.code) || a.code === r.cash_account).map(a => `<option value="${esc(a.code)}" ${a.code === (r.cash_account || '1102') ? 'selected' : ''}>${esc(a.code)} — ${esc(a.name)}</option>`).join('')}
          </select></label>
          <label class="f"><span>الحساب المقابل</span><select class="input" name="account">
            ${accs.map(a => `<option value="${esc(a.code)}" ${a.code === r.account ? 'selected' : ''}>${esc(a.code)} — ${esc(a.name)}</option>`).join('')}
          </select></label>
        </div>
        <label class="f"><span>البيان / الملاحظات</span><input class="input" name="notes" value="${esc(r.notes || '')}" placeholder="البيان التفصيلي"></label>
        <div class="acts"><button class="btn gold" type="submit">💾 حفظ التعديل وتحديث القيد</button><button class="btn sec" type="button" data-close>إلغاء</button></div>
      </form>`);
    $('#rcptEdF').onsubmit = async ev => {
      ev.preventDefault();
      const d = Object.fromEntries(new FormData(ev.target));
      const res = await call('BANK_RCPT_ADMIN_EDIT', { id: r.id, ...d });
      if (!res.success) return toast(res.message || 'تعذر الحفظ — تأكد من تطبيق الترحيل 93 في Supabase', true);
      closeModal(); toast('تم تعديل السند وتحديث القيد المرتبط ✓'); render();
    };
  };
  const confirmDeleteReceipt = async r => {
    if (!r) return;
    const ok = await uiConfirm({
      title: `حذف ${r.kind === 'رسوم بنكية' ? 'إشعار الخصم' : 'سند القبض'} (${r.receipt_no}) نهائياً`,
      msg: `سيتم حذف السند بقيمة ${money(r.amount)} وحذف القيد المحاسبي المرتبط به بالكامل وإزالة أثره من دفتر اليومية وميزان المراجعة. هل تود المتابعة؟`,
      tone: 'bad', okText: 'حذف نهائي'
    });
    if (!ok) return;
    const res = await call('BANK_RCPT_ADMIN_DELETE', { id: r.id });
    if (!res.success) return toast(res.message || 'تعذر الحذف — تأكد من تطبيق الترحيل 93 في Supabase', true);
    closeModal(); toast('تم حذف السند والقيد وإزالة أثرهما من الميزان ✓'); render();
  };
  app.querySelectorAll('[data-rcpted]').forEach(b => b.onclick = ev => { ev.stopPropagation(); const r = (S.receipts || []).find(x => x.id === b.dataset.rcpted); openReceiptEditModal(r); });
  app.querySelectorAll('[data-rcptdel]').forEach(b => b.onclick = ev => { ev.stopPropagation(); const r = (S.receipts || []).find(x => x.id === b.dataset.rcptdel); confirmDeleteReceipt(r); });
  app.querySelectorAll('[data-act=advPrint]').forEach(b => b.onclick = () => printDoc(openAdvancesReportHTML(S.openAdv || [])));
  app.querySelectorAll('[data-crprint]').forEach(b => b.onclick = () => { const r = (S.requests || []).find(x => x.id === b.dataset.crprint); if (r) printDoc(changeReqHTML([r], { full_name: r.full_name, job_id: r.job_id })); });
  app.querySelectorAll('[data-act=annGo]').forEach(b => b.onclick = () => { S.annY = $('#annY').value; render(); });
  app.querySelectorAll('[data-act=annPrint]').forEach(b => b.onclick = () => printDoc(annualReportHTML()));
  app.querySelectorAll('[data-act=pasteApply]').forEach(b => b.onclick = () => applyPaste(b.dataset.mode));
  app.querySelectorAll('[data-act=fixSave]').forEach(b => b.onclick = async () => {
    const items = [...app.querySelectorAll('[data-fix]')].filter(i => i.value.trim()).map(i => ({ personId: i.dataset.fix, v: i.value.trim() }));
    const reason = $('#fixReason').value.trim(); if (!items.length) return toast('مفيش حاجة مكتوبة', true); if (!reason) return toast('اكتب مصدر البيانات', true);
    const okConfirm = await uiConfirm({ title: 'حفظ التحديثات الجماعية', msg: `سيتم حفظ وتحديث ${numAr(items.length)} سجل عضو، مع تسجيل كل تعديل في سجل التدقيق الرسمي.`, tone: 'warn', okText: 'حفظ واعتماد' });
    if (!okConfirm) return;
    let ok = 0, bad = [];
    await busy(b, async () => {
      if (b.dataset.mode === 'ret') {
        const r = await call('SYS_BULK_RETIRE', { reason, items: items.map(x => ({ personId: x.personId, date: x.v })) });
        if (!r.success) return toast(r.message, true); ok = r.fixed; bad = r.skipped || [];
      } else for (const x of items) {
        if (!/^01\d{9}$/.test(x.v.replace(/\s/g, ''))) { bad.push({ personId: x.personId, why: 'رقم غير صحيح' }); continue; }
        const r = await call('SAVE_PERSON', { id: x.personId, fields: { phone: x.v.replace(/\s/g, '') }, reason }); if (r.success) ok++; else bad.push({ personId: x.personId, why: r.message });
      }
    });
    const nm = id => ((S.mlist.items || []).find(x => x.id === id) || {}).full_name || id;
    toast(`اتحفظ ${ok} ✓`); const res = $('#fixres');
    if (bad.length) { res.innerHTML = `<div class="alert warn" style="margin-top:8px">ما اتحفظش (${bad.length}):<br>${bad.map(x => `${esc(nm(x.personId))} — ${esc(x.why)}`).join('<br>')}</div>`; }
    else render(); });
  app.querySelectorAll('[data-docfold]').forEach(b => b.onclick = () => { const k = b.dataset.docfold; S.arcF = { ...(S.arcF || {}) }; if (S.arcF.entityType === k) delete S.arcF.entityType; else S.arcF.entityType = k; render(); });
  const arcf = $('#arcf');
  if (arcf) arcf.onsubmit = e => { e.preventDefault(); S.arcF = Object.fromEntries(Object.entries(formData(arcf)).filter(([, v]) => v)); render(); };
  const duesf = $('#duesf');
  if (duesf) duesf.onsubmit = async e => { e.preventDefault(); const d = formData(duesf); d.from = d.from + '-01';
    const ok = await uiConfirm({ title: 'إثبات استحقاق حصة الاشتراكات', msg: `سيتم إثبات استحقاق ${d.months} شهر بدءاً من ${d.from} وترحيل قيد محاسبي آلي. هل تود المتابعة؟`, tone: 'info', okText: 'إثبات وترحيل القيد' });
    if (!ok) return;
    const r = await busy(duesf.querySelector('button'), () => call('DUES_ACCRUE', d)); if (!r.success) { $('#duesErr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
    toast('اتثبت الاستحقاق بقيد ✓'); render(); };
  app.querySelectorAll('[data-pol]').forEach(tr => tr.onclick = () => { const x = S.pol.find(i => i.account === tr.dataset.pol);
    openModal(policyForm(x), m => { m.querySelector('[data-close]').onclick = closeModal;
      $('#polf').onsubmit = async e => { e.preventDefault(); const f = e.target, d = formData(f); d.account = x.account;
        const r = await busy(f.querySelector('[type=submit]'), () => call('POL_SAVE', d)); if (!r.success) { $('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
        closeModal(); toast('اتحفظ البند ✓'); render(); }; }); });
  app.querySelectorAll('[data-jtpl]').forEach(b => b.onclick = () => { S.jTpl = b.dataset.jtpl; render(); });
  const jf = $('#jf');
  if (jf) {
    if (!S.partyNames) call('POL_PARTIES').then(r => { S.partyNames = r.success ? r.items.filter(x => x.active).map(x => x.name) : []; const dl = $('#partyList'); if (dl) dl.innerHTML = S.partyNames.map(n => `<option value="${esc(n)}">`).join(''); });
    const bal = () => { const b = $('#jbal'); if (!b) return; const ls = journalLines(jf), d = ls.reduce((a, l) => a + (+l.debit || 0), 0), c = ls.reduce((a, l) => a + (+l.credit || 0), 0);
      b.className = 'alert ' + (Math.abs(d - c) < 0.005 && d > 0 ? 'ok' : 'warn'); b.textContent = `مدين ${d.toLocaleString('ar-EG', { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: false })} — دائن ${c.toLocaleString('ar-EG', { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: false })} ${Math.abs(d - c) < 0.005 && d > 0 ? '✓ متوازن' : '(غير متوازن)'}`; };
    jf.addEventListener('input', bal); bal();
    const addBtn = jf.querySelector('[data-act=jlAdd]'); if (addBtn) addBtn.onclick = () => { $('#jls').insertAdjacentHTML('beforeend', $('#jls .jl').outerHTML); $('#jls .jl:last-child').querySelectorAll('input').forEach(i => i.value = ''); };
    jf.onsubmit = async e => { e.preventDefault(); const lines = journalLines(jf);
      const ok = await uiConfirm({ title: 'ترحيل قيد يومية محاسبي', msg: 'سيتم تسجيل القيد وترحيله نهائياً بالدفاتر. القيود المرحّلة لا تُعدَّل ويتم تصحيحها بقيد عكسي فقط.', tone: 'warn', okText: 'تسجيل وترحيل' });
      if (!ok) return;
      const r = await busy(jf.querySelector('[type=submit]'), () => call('FIN_JOURNAL', { date: jf.date.value, description: jf.description.value.trim(), decision_id: jf.decision_id.value || null, lines }));
      if (!r.success) { $('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
      toast('اتسجّل القيد ✓ — ارفع المستند من شاشة القيود'); jf.reset(); location.hash = '#/entries'; };
  }
  app.querySelectorAll('[data-act=partyNew],[data-party]').forEach(b => b.onclick = () => { const x = b.dataset.party ? S.parties.find(p => p.id === b.dataset.party) : null;
    openModal(partyForm(x), m => { m.querySelector('[data-close]').onclick = closeModal;
      const st = m.querySelector('[data-act=partyStmt]'); if (st) st.onclick = async () => { const r = await call('POL_PARTY_STATEMENT', { name: x.name }); if (!r.success) return toast(r.message, true);
        printDoc(partyStatementHTML(x, r.items)); };
      $('#ptf').onsubmit = async e => { e.preventDefault(); const d = formData(e.target); if (x) d.id = x.id;
        const r = await busy(e.target.querySelector('[type=submit]'), () => call('POL_PARTY_SAVE', d)); if (!r.success) { $('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
        closeModal(); S.partyNames = null; toast('اتحفظ ✓'); render(); }; }); });
  app.querySelectorAll('[data-act=voucher]').forEach(b => b.onclick = () => printDoc(voucherHTML(S.cheque)));
  app.querySelectorAll('[data-act=chqMemberReq]').forEach(b => b.onclick = async () => {
    const c = S.cheque; if (!c) return;
    await busy(b, async () => {
      try {
        const gr = await call('GRT_LIST', { q: c.payee_name || '' });
        const g = ((gr && gr.items) || []).find(x => x.cheque_id === c.id || (c.cheque_no && x.cheque && String(x.cheque.cheque_no) === String(c.cheque_no)));
        if (g) { printDoc(grantRequestHTML(g)); return; }
      } catch (_) {}
      try {
        const pr = await call('FIN_PAY_LIST', { q: c.payee_name || '' });
        const r = ((pr && pr.items) || []).find(x => x.cheque && (x.cheque.id === c.id || (c.cheque_no && String(x.cheque.cheque_no) === String(c.cheque_no))));
        if (r) { printDoc(paymentRequestHTML(r)); return; }
      } catch (_) {}
      printDoc(memberChequeRequestHTML(c));
    });
  });
  const openChequeEditModal = async c => {
    if (!c) return;
    const isAdmin = can('users.manage');
    let curAcc = c.requires_settlement ? '1103' : '';
    if (isAdmin) {
      if (!(S.accounts || []).length) { const ar = await call('FIN_ACCOUNTS'); if (ar.success) S.accounts = ar.items || ar.accounts || []; }
      if (c.entry_id) {
        const er = await call('FIN_ENTRY', { id: c.entry_id });
        const dl = er.success && er.entry && (er.entry.lines || []).find(l => +l.debit > 0);
        if (dl && dl.account) curAcc = dl.account;
      }
    }
    const accOpts = (S.accounts || []).filter(a => a.postable && (a.code === '1103' || a.type === 'مصروفات' || a.code === curAcc));
    openModal(`<h3>✏️ تعديل بيانات الشيك (${esc(c.cheque_no || 'بدون رقم')})${isAdmin ? ' <span class="pill ok">صلاحية المدير</span>' : ''}</h3>
      <form id="chqEdF">
        <div class="grid2">
          <label class="f"><span>رقم الشيك</span><input class="input" name="cheque_no" dir="ltr" value="${esc(c.cheque_no || '')}"></label>
          <label class="f"><span>المستفيد</span><input class="input" name="payee_name" required value="${esc(c.payee_name || '')}"></label>
        </div>
        <div class="grid2">
          <label class="f"><span>تاريخ الإصدار</span><input class="input" type="date" name="issue_date" required value="${esc(c.issue_date || '')}"></label>
          <label class="f"><span>تاريخ الصرف البنكي</span><input class="input" type="date" name="cleared_date" value="${esc(c.cleared_date || '')}"></label>
        </div>
        <div class="grid2">
          <label class="f"><span>الغرض</span><select class="input" name="purpose">${options(PURPOSES, c.purpose, false)}</select></label>
          <label class="f"><span>البيان</span><input class="input" name="notes" value="${esc(c.notes || '')}" placeholder="مثال: رعاية زواج ابنة / سلفة مؤقتة…"></label>
        </div>
        ${isAdmin ? `<div class="form-sec" style="margin-top:8px;background:#faf8ff;border:1px solid #ddd6fe;border-radius:10px;padding:10px">
          <div class="form-sec-hd" style="margin-bottom:6px"><span>🔐 التعديل المحاسبي (صلاحية المدير — يُحدّث القيد المرتبط تلقائياً)</span></div>
          <div class="grid2">
            <label class="f"><span>المبلغ</span><input class="input" name="amount" inputmode="decimal" dir="ltr" required value="${esc(c.amount || '')}"></label>
            <label class="f"><span>الحساب المدين (عهدة أو مصروف)</span><select class="input" name="debit_account">
              <option value="">— بدون تغيير —</option>
              ${accOpts.map(a => `<option value="${esc(a.code)}" ${a.code === curAcc ? 'selected' : ''}>${esc(a.code)} — ${esc(a.name)}</option>`).join('')}
            </select></label>
          </div>
        </div>` : ''}
        <div class="acts"><button class="btn gold" type="submit">💾 حفظ التعديلات</button><button class="btn sec" type="button" data-close>إلغاء</button></div>
      </form>`);
    $('#chqEdF').onsubmit = async ev => {
      ev.preventDefault();
      const d = Object.fromEntries(new FormData(ev.target));
      let r = await call(isAdmin ? 'BANK_CHQ_ADMIN_EDIT' : 'BANK_CHQ_EDIT', { id: c.id, ...d });
      if (!r.success && isAdmin && /غير معروفة/.test(r.message || '')) {
        r = await call('BANK_CHQ_EDIT', { id: c.id, ...d });
      }
      if (!r.success) return toast(r.message || 'تعذر حفظ التعديل — تأكد من تطبيق الترحيل 91 في Supabase', true);
      closeModal(); toast('تم تعديل الشيك وتحديث القيد بنجاح ✓'); render();
    };
  };
  app.querySelectorAll('[data-act=chqEdit]').forEach(b => b.onclick = () => openChequeEditModal(S.cheque));
  app.querySelectorAll('[data-wff]').forEach(b => b.onclick = () => { S.inboxF = b.dataset.wff; render(); });
  app.querySelectorAll('[data-ptab]').forEach(b => b.onclick = () => { S.ptab = b.dataset.ptab; render(); });
  on('movement', () => openModal(movementForm(pr), () => bindMovementForm(pr, pid)));
  on('stateEdit', () => openModal(stateForm(pr), () => {
    $('#modal [data-close]').onclick = closeModal;
    document.querySelectorAll('#modal [data-stk]').forEach(b => b.onclick = () => { const k = b.dataset.stk; closeModal(); setTimeout(() => openModal(movementForm(pr, k), () => bindMovementForm(pr, pid)), 50); });
  }));
  app.querySelectorAll('[data-mvdel]').forEach(b => b.onclick = async () => {
    const ok = await uiConfirm({ title: 'حذف حركة من المسيرة', msg: 'سيتم حذف هذه الحركة من مسيرة العضو وإعادة احتساب الوضع الحالي تلقائياً. هل تود المتابعة؟', tone: 'bad', okText: 'حذف الحركة' });
    if (!ok) return;
    const r = await busy(b, () => call('DELETE_MOVEMENT', { id: b.dataset.mvdel }));
    if (!r.success) return toast(r.message || 'تأكد من تطبيق الترحيل 96 في Supabase', true);
    S.person = r.profile; S.memAll = null; S.former = null; S.gaData = null; S.promoAdm = null;
    toast('تم حذف الحركة وتحديث البيانات ✓'); render();
  });
  on('personDel', async b => {
    const ok = await uiConfirm({ title: 'حذف العضو نهائياً', msg: `سيُحذف ملف «${pr.person.full_name}» ومسيرته وأسرته نهائياً. يُرفض الحذف إن كان عليه أي معاملات مالية أو مزايا أو حجوزات — وفي هذه الحالة غيّر حالته بدلاً من الحذف.`, tone: 'bad', okText: 'حذف نهائي' });
    if (!ok) return;
    const r = await busy(b, () => call('PERSON_DELETE', { id: pid })); if (!r.success) return uiConfirm({ title: 'تعذّر الحذف', msg: r.message, tone: 'warn', okText: 'حسناً' });
    toast('حُذف العضو ✓'); S.memAll = null; S.former = null; S.gaData = null; location.hash = '#/admin'; });
  on('editAdmin', async () => {
    if (!S.lists || !S.lists.workplace || !S.lists.grade) {
      const lr = await call('GET_LISTS');
      if (lr.success && lr.lists) S.lists = lr.lists;
    }
    openModal(adminFieldsForm(pr.person), () => {
    $('#af').onsubmit = async e => {
      e.preventDefault();
      $('#ferr').innerHTML = '';
      const d = formData(e.target), p0 = pr.person;
      const reason = (d.reason || '').trim() || 'تحديث إداري';
      const todayISO = todayEg();
      let mvDate = (d.mv_date || '').trim() || todayISO;
      if (typeof parseAnyDate === 'function') { const pd = parseAnyDate(mvDate); if (pd) mvDate = pd; }
      delete d.reason; delete d.mv_date;

      const mvFields = ['job_title', 'workplace', 'grade', 'union_org', 'member_state'];
      const mvChanges = [];
      mvFields.forEach(k => {
        const nv = String(d[k] ?? '').trim(), ov = String(p0[k] ?? '').trim();
        if (nv && nv !== ov) mvChanges.push([k, nv]);
        delete d[k];
      });

      const allowed = ['full_name','job_id','national_id','insurance_no','hire_date','retirement_date','monthly_dues','phone','phone2','email','address','qualification','specialization','marital_status','blood_type','special_needs'];
      const changedD = {};
      allowed.forEach(k => {
        if (!(k in d)) return;
        let nv = String(d[k] ?? '').trim();
        if ((k === 'hire_date' || k === 'retirement_date') && nv && typeof parseAnyDate === 'function') {
          const pd = parseAnyDate(nv); if (pd) nv = pd;
        }
        const ov = String(p0[k] ?? '').trim();
        if (nv !== ov) changedD[k] = nv;
      });

      for (const k of ['phone', 'phone2']) if (changedD[k] && !/^01\d{9}$/.test(changedD[k])) {
        const msg = `${FIELD_LBL[k]} لازم 11 رقم ويبدأ بـ 01`;
        $('#ferr').innerHTML = `<div class="alert bad">${msg}</div>`; toast(msg, true); return;
      }
      if (!Object.keys(changedD).length && !mvChanges.length) {
        toast('لم يتم تغيير أي بيان'); closeModal(); return;
      }

      const btn = e.target.querySelector('[type=submit]');
      await busy(btn, async () => {
        if (Object.keys(changedD).length) {
          const r = await call('SAVE_PERSON', { id: pid, fields: changedD, reason });
          if (!r.success) { $('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; toast(r.message, true); return; }
        }
        for (const [field, toValue] of mvChanges) {
          const kind = field === 'workplace' ? 'نقل' : field === 'grade' ? 'ترقية' : field === 'job_title' ? 'تكليف' : 'أخرى';
          const mr = await call('ADD_MOVEMENT', { personId: pid, field, toValue, effectiveDate: mvDate, kind, notes: reason });
          if (!mr.success) { const msg = `في ${FIELD_LBL[field] || field}: ${mr.message}`; $('#ferr').innerHTML = `<div class="alert bad">${esc(msg)}</div>`; toast(msg, true); return; }
        }
        // إعادة جلب الملف من الخادم للتأكد من ثبات التعديلات
        const fresh = await call('GET_PERSON', { id: pid });
        if (fresh.success && fresh.profile) S.person = fresh.profile;
        S.memAll = null; S.former = null; S.gaData = null; S.promoAdm = null;
        closeModal(); toast('تم حفظ جميع التعديلات وتأكيدها ✓'); render();
      });
    };
  }, 'lg'); });
  const gs = $('#gs');
  if (gs) gs.onsubmit = async e => { e.preventDefault(); S.q = formData(gs).q; if (!S.q) return; memGridReset();
    const r = await call('SEARCH_PERSONS', { q: S.q }); S.results = r.success ? r.items : []; if (!r.success) toast(r.message, true);
    if (location.hash.startsWith('#/admin')) render(); else location.hash = '#/admin'; };
  app.querySelectorAll('[data-actst]').forEach(b => b.onclick = () => { (S.actF = S.actF || {}).st = b.dataset.actst; render(); });
  const actq = $('#actq');
  if (actq) actq.oninput = () => { S.actF.q = actq.value; const pos = actq.selectionStart; render().then?.(() => { const n = $('#actq'); if (n) { n.focus(); n.setSelectionRange(pos, pos); } }); };
  const actyr = $('#actyr');
  if (actyr) actyr.onchange = () => { S.actF.yr = actyr.value; render(); };
  app.querySelectorAll('[data-memseg]').forEach(b => b.onclick = () => { memF().seg = b.dataset.memseg; gridPage0(); render(); });
  app.querySelectorAll('[data-ftab]').forEach(b => b.onclick = () => { S.formerTab = b.dataset.ftab; gridPage0(); render(); });
  const memWp = $('#memWp');
  if (memWp) memWp.onchange = () => { memF().wp = memWp.value; gridPage0(); render(); };
  on('memClear', () => { S.q = ''; S.results = null; memGridReset(); render(); });
  on('personNew', async () => {
    if (!S.lists || !S.lists.workplace || !S.lists.grade) {
      const lr = await call('GET_LISTS'); if (lr.success && lr.lists) S.lists = lr.lists;
    }
    openModal(newPersonForm(), () => {
      const nid = $('#npNid'), ret = $('#npRet');
      if (nid && ret) nid.oninput = () => { const rd = retireDateFromNid(nid.value); if (rd && !ret.value) ret.value = rd; };
      $('#npf').onsubmit = async e => {
        e.preventDefault();
        $('#ferr').innerHTML = '';
        const d = formData(e.target);
        if (d.phone && !/^01\d{9}$/.test(d.phone)) { $('#ferr').innerHTML = '<div class="alert bad">الموبايل لازم 11 رقم ويبدأ بـ 01</div>'; return; }
        if (d.national_id && !/^[23]\d{13}$/.test(d.national_id)) { $('#ferr').innerHTML = '<div class="alert bad">الرقم القومي لازم 14 رقم ويبدأ بـ 2 أو 3</div>'; return; }
        const mvFields = ['union_org', 'member_state', 'workplace', 'job_title', 'grade'];
        const mvs = [];
        mvFields.forEach(k => { if (d[k]) mvs.push([k, d[k]]); delete d[k]; });
        const allowed = ['full_name','job_id','national_id','insurance_no','hire_date','retirement_date','phone','email','address','qualification'];
        const fields = {};
        allowed.forEach(k => {
          let v = (d[k] || '').trim();
          if ((k === 'hire_date' || k === 'retirement_date') && v && typeof parseAnyDate === 'function') { const pd = parseAnyDate(v); if (pd) v = pd; }
          if (v) fields[k] = v;
        });
        if (!fields.retirement_date && fields.national_id) { const rd = retireDateFromNid(fields.national_id); if (rd) fields.retirement_date = rd; }
        const mvDate = fields.hire_date || todayEg();
        const btn = e.target.querySelector('[type=submit]');
        await busy(btn, async () => {
          const r = await call('SAVE_PERSON', { id: null, fields });
          if (!r.success || !r.profile) { $('#ferr').innerHTML = `<div class="alert bad">${esc(r.message || 'تعذر إضافة العضو')}</div>`; return; }
          const newId = r.profile.person.id;
          for (const [field, toValue] of mvs) {
            await call('ADD_MOVEMENT', { personId: newId, field, toValue, effectiveDate: mvDate, kind: 'افتتاحي', notes: 'إضافة عضو جديد' });
          }
          S.memAll = null; S.former = null; S.gaData = null; S.promoAdm = null; S.person = null;
          closeModal(); toast('تمت إضافة العضو بنجاح ✓');
          location.hash = '#/person/' + newId;
        });
      };
    }, 'lg');
  });
  on('actRetired', async b => {
    const r = await busy(b, () => call('ACT_RETIRED_SET', { activityId: S.trip.id, value: !S.trip.open_to_retired }));
    if (!r.success) return toast(r.message, true);
    S.trip = r.activity; toast(S.trip.open_to_retired ? 'تم فتح النشاط لأصحاب المعاش ✓' : 'تم إغلاق النشاط أمام أصحاب المعاش ✓'); render();
  });
  on('syncRetire', async b => {
    const due = (S.memAll || []).filter(isDueLegalRetire);
    if (!due.length) return toast('جميع الأعضاء محدثون — لا يوجد عضو نشط بلغ سن المعاش القانوني ✓');
    const preview = due.slice(0, 12).map(x => `• ${x.full_name} (${x.job_id || '—'}) — ${fmtDate(legalRetireDate(x))}`).join('\n');
    const ok = await uiConfirm({
      title: `تحويل ${numAr(due.length)} عضو إلى «معاش»`,
      msg: `الأعضاء التالية أسماؤهم بلغوا تاريخ المعاش القانوني وما زالت حالتهم «نشط» — سيتم تحويلهم إلى «معاش» تلقائياً وإلغاء حالة «نشط»:\n${preview}${due.length > 12 ? `\n… وعدد ${numAr(due.length - 12)} آخرين` : ''}`,
      tone: 'warn', okText: `تحويل الكل إلى معاش (${numAr(due.length)})`
    });
    if (!ok) return;
    const r = await busy(b, () => call('RETIRE_SYNC', {}));
    if (!r.success) return toast(r.message, true);
    const done = +r.updated || 0;
    S.memAll = null; S.former = null; S.gaData = null; S.promoAdm = null;
    toast(`تم تحويل ${numAr(done)} عضو إلى «معاش» وإلغاء حالة «نشط» ✓`);
    render();
  });
  const qs = $('#qs');
  if (qs) qs.onsubmit = async e => { e.preventDefault(); S.q = formData(qs).q; memGridReset();
    const r = await busy(qs.querySelector('button'), () => call('SEARCH_PERSONS', { q: S.q }));
    S.results = r.success ? r.items : []; if (!r.success) toast(r.message, true); render(); };
  app.querySelectorAll('[data-person]').forEach(li => li.onclick = () => { location.hash = '#/person/' + li.dataset.person; });
  on('approve', async b => { const r = await busy(b, () => call('DECIDE_CHANGE_REQUEST', { id: b.dataset.id, approve: true }));
    toast(r.success ? 'اتعتمد ✓' : r.message, !r.success); render(); });
  on('phOk', async b => { const r = await busy(b, () => call('PHOTO_DECIDE', { id: b.dataset.id, approve: true })); toast(r.success ? 'اتعتمدت ✓' : r.message, !r.success); render(); });
  on('phNo', async b => {
    const note = await uiPrompt({ title: 'رفض الصورة الشخصية', msg: 'السبب يظهر للعضو عشان يرفع صورة مناسبة:', label: 'سبب الرفض', tone: 'bad', okText: 'رفض' });
    if (!note) return; const r = await busy(b, () => call('PHOTO_DECIDE', { id: b.dataset.id, approve: false, note })); toast(r.success ? 'اترفضت' : r.message, !r.success); render(); });
  app.querySelectorAll('[data-crst]').forEach(b => b.onclick = () => { S.crSt = b.dataset.crst; render(); });
  app.querySelectorAll('[data-patab]').forEach(b => b.onclick = () => { S.paTab = b.dataset.patab; render(); });
  const paw = $('#paw');
  if (paw) paw.onchange = () => { S.paWp = paw.value; S.paData = null; render(); };
  on('retOne', async b => {
    const ok = await uiConfirm({ title: 'إحالة للمعاش', msg: `تسجيل حركة «إحالة للمعاش» للعضو ${b.dataset.nm} بتاريخ المعاش القانوني؟`, tone: 'warn', okText: 'إحالة' });
    if (!ok) return; const r = await busy(b, () => call('PADM_RETIRE_ONE', { personId: b.dataset.id }));
    toast(r.success ? 'اتسجلت الإحالة ✓' : r.message, !r.success); if (r.success) { S.paRet = null; S.retDue = null; S.memAll = null; render(); } });
  on('retHold', async b => {
    const until = await uiPrompt({ title: 'تأجيل الإحالة للمعاش', msg: `مد خدمة ${b.dataset.nm} حتى تاريخ (yyyy-mm-dd):`, label: 'حتى تاريخ', okText: 'التالي' });
    if (!until) return;
    const reason = await uiPrompt({ title: 'سبب التأجيل', msg: 'اكتب السبب ورقم القرار (يُسجَّل في التدقيق):', label: 'السبب', okText: 'تأجيل' });
    if (!reason) return; const r = await busy(b, () => call('PADM_RETIRE_HOLD', { personId: b.dataset.id, until: until.trim(), reason }));
    toast(r.success ? 'اتأجل ✓' : r.message, !r.success); if (r.success) { S.paRet = null; S.retDue = null; render(); } });
  on('coreFix', b => { const x = (S.paCore || []).find(y => y.id === b.dataset.id); if (!x) return;
    openModal(`<h3>🧾 إكمال بيانات ${esc(x.full_name)}</h3><form id="cfF">
      ${x.no_nid ? '<label class="f"><span>الرقم القومي</span><input class="input" name="national_id" inputmode="numeric" maxlength="14" dir="ltr"></label>' : ''}
      ${x.no_phone ? '<label class="f"><span>الموبايل</span><input class="input" name="phone" inputmode="tel" dir="ltr" placeholder="01xxxxxxxxx"></label>' : ''}
      ${x.no_wp ? `<label class="f"><span>جهة العمل</span><select class="input" name="workplace">${options(listOpts('workplace'), '')}</select></label>` : ''}
      <div id="ferr"></div><div class="acts"><button class="btn gold" type="submit">💾 حفظ</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`, () => {
      $('#cfF').onsubmit = async e => { e.preventDefault(); const d = formData(e.target), fields = {};
        if (d.national_id) { fields.national_id = d.national_id.trim(); const rd = retireDateFromNid(fields.national_id); if (rd) fields.retirement_date = rd; }
        if (d.phone) fields.phone = d.phone.trim();
        const bad = m => { $('#ferr').innerHTML = `<div class="alert bad">${esc(m)}</div>`; };
        const r = await busy(e.target.querySelector('[type=submit]'), async () => {
          if (Object.keys(fields).length) { const a = await call('SAVE_PERSON', { id: x.id, fields }); if (!a.success) return a; }
          if (d.workplace) return call('ADD_MOVEMENT', { personId: x.id, field: 'workplace', toValue: d.workplace, effectiveDate: todayEg(), kind: 'افتتاحي', notes: 'إكمال بيانات أساسية' });
          return { success: true }; });
        if (!r || !r.success) return bad((r && r.message) || 'تعذر الحفظ');
        closeModal(); toast('اتحفظ ✓'); S.paCore = null; S.memAll = null; S.gaData = null; render(); };
    }); });
  on('retUnhold', async b => { const r = await busy(b, () => call('PADM_RETIRE_HOLD', { personId: b.dataset.id }));
    toast(r.success ? 'اتلغى التأجيل ✓' : r.message, !r.success); if (r.success) { S.paRet = null; S.retDue = null; render(); } });
  on('nidFix', async b => {
    const reason = await uiPrompt({ title: 'تطبيق بيانات الرقم القومي', msg: 'هيتعدّل تاريخ الميلاد والنوع ليطابقوا الرقم القومي. اكتب السبب للتدقيق:', label: 'السبب', okText: 'تطبيق' });
    if (!reason) return; const r = await busy(b, () => call('PADM_NID_FIX', { kind: b.dataset.kind, id: b.dataset.id, reason }));
    toast(r.success ? 'اتصحح ✓' : r.message, !r.success); if (r.success) { S.paNid = null; render(); } });
  on('reject', async b => {
    const note = await uiPrompt({ title: 'رفض طلب تعديل البيانات', msg: 'أدخل سبب رفض الطلب ليظهر للعضو في ملفه:', label: 'سبب الرفض (إجباري)', tone: 'bad', okText: 'تأكيد الرفض' });
    if (!note) return;
    const r = await busy(b, () => call('DECIDE_CHANGE_REQUEST', { id: b.dataset.id, approve: false, note }));
    toast(r.success ? 'اترفض' : r.message, !r.success); render(); });
  const lk = $('#lk');
  if (lk) lk.onchange = () => { S.listKey = lk.value; S.listPar = ''; render(); };
  const lpar = $('#lpar');
  if (lpar) lpar.onchange = () => { S.listPar = lpar.value; render(); };
  const la = $('#la');
  if (la) la.onsubmit = async e => { e.preventDefault();
    const r = await call('SAVE_LIST_ITEM', { listKey: S.listKey || 'workplace', value: formData(la).value, ...(lpar ? { parent: lpar.value, sort: (S.lists[S.listKey] || []).length + 1 } : {}) });
    if (!r.success) return toast(r.message, true); await loadLists(); render(); };
  on('hideItem', async b => {
    const ok = await uiConfirm({ title: 'إخفاء عنصر من القائمة', msg: `هل تريد إخفاء «${b.dataset.v}» من خيارات الإدخال الجديدة؟`, tone: 'warn', okText: 'إخفاء العنصر' });
    if (!ok) return;
    const r = await call('SAVE_LIST_ITEM', { listKey: S.listKey || 'workplace', value: b.dataset.v, active: false, ...(lpar ? { parent: lpar.value } : {}) });
    if (!r.success) return toast(r.message, true); await loadLists(); render(); });
  app.querySelectorAll('[data-go]').forEach(b => b.onclick = () => { S.finAll = false; S.finGrp = null; location.hash = b.dataset.go; });
  app.querySelectorAll('[data-meet]').forEach(li => li.onclick = () => { location.hash = '#/meeting/' + li.dataset.meet; });
  const govDone = r => { S.gov = { ...S.gov, term: r.term || S.gov.term }; closeModal(); toast('اتحفظ ✓'); render(); };
  const govForm = (html, formId, build, action, after) => openModal(html, () => {
    $('#modal [data-close]').onclick = closeModal;
    $(formId).onsubmit = async e => { e.preventDefault();
      const r = await busy(e.target.querySelector('[type=submit]'), () => call(action, build(e.target)));
      if (!r.success) { $('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
      after(r); };
  });
  on('termEdit', () => govForm(termForm(S.gov && S.gov.term || {}), '#tf',
    f => ({ term: { ...formData(f), id: S.gov && S.gov.term ? S.gov.term.id : undefined } }), 'GOV_SAVE_TERM', r => { S.gov = null; closeModal(); toast('اتحفظ ✓'); render(); }));
  on('bdPrint', () => S.bdash && printDoc(boardMatrixHTML(S.bdash), { landscape: true }));
  { const y = app.querySelector('#bdYear'); if (y) y.onchange = () => { S.bdashYear = +y.value; render(); }; }
  app.querySelectorAll('[data-bdex]').forEach(a => a.onclick = () => { S.decF = { ...(S.decF || {}), exec_status: a.dataset.bdex }; delete S.decF.alert; S.decisions = null; });
  on('seatAdd', () => govForm(seatAddForm(), '#saf', f => ({ termId: S.gov.term.id, ...formData(f) }), 'GOV_ADD_SEAT', govDone));
  on('seatEnd', b => { const s = S.gov.term.seats.find(x => x.id === b.dataset.id);
    govForm(seatEndForm(s), '#sef', f => ({ seatId: s.id, ...formData(f) }), 'GOV_END_SEAT', govDone); });
  on('gstF', b => { S.gstF = b.dataset.f; render(); });
  on('gstDec', async b => {
    let amount;
    if (b.dataset.st === 'مقبول') { amount = await uiPrompt({ title: 'قبول وتحويل لحجز', label: 'إجمالي المطلوب من الضيف — سعر غير الأعضاء', kind: 'amount', value: b.dataset.amt }); if (amount == null) return; amount = toEnDigits(String(amount)).replace(/,/g, ''); }
    else if (!await uiConfirm({ title: 'رفض الطلب', msg: 'رفض طلب الاشتراك؟', tone: 'bad', okText: 'رفض' })) return;
    const r = await call('GST_ADM_DECIDE', { id: b.dataset.id, status: b.dataset.st, amount }); if (!r.success) return toast(r.message, true);
    toast(r.booking_no ? `تم الحجز ${r.booking_no} ✓` : 'تم'); render(); });
  on('gstPay', async b => {
    const v = await uiPrompt({ title: '🧾 تسجيل سداد (دفتر مستقل — لا يُرحَّل للمالية)', label: 'المبلغ المحصّل', kind: 'amount', value: b.dataset.rem }); if (v == null) return;
    const r = await call('GST_ADM_PAY', { id: b.dataset.id, amount: toEnDigits(String(v)).replace(/,/g, '') }); if (!r.success) return toast(r.message, true);
    toast(`إيصال ${r.receipt_no} ✓`); render(); });
  on('gstCancel', async b => {
    if (!await uiConfirm({ title: 'إلغاء الحجز', msg: +b.dataset.paid ? `سيُسجَّل رد ${money(b.dataset.paid)} للضيف (في الدفتر المستقل فقط). متابعة؟` : 'إلغاء الحجز وتحرير المقاعد؟', tone: 'bad', okText: 'إلغاء الحجز' })) return;
    const r = await call('GST_ADM_CANCEL', { id: b.dataset.id }); if (!r.success) return toast(r.message, true); toast('أُلغي الحجز'); render(); });
  on('gstTog', async b => { const r = await call('GST_ADM_TOGGLE', { id: b.dataset.id }); if (!r.success) return toast(r.message, true); render(); });
  const elDone = () => { S.gov = null; closeModal(); toast('اتحفظ ✓'); render(); };
  on('elNewTerm', () => govForm(termForm({ status: 'مخططة' }), '#tf', f => ({ term: formData(f) }), 'GOV_SAVE_TERM', elDone));
  on('elTerm', b => { const t = S.elec.find(x => x.id === b.dataset.id);
    govForm(termForm(t), '#tf', f => ({ term: { ...formData(f), id: t.id } }), 'GOV_SAVE_TERM', elDone); });
  on('elCand', b => { const t = S.elec.find(x => x.id === b.dataset.term), c = (t.candidates || []).find(x => x.id === b.dataset.id) || {};
    govForm(candForm(t, c), '#cf', f => ({ termId: t.id, id: c.id, ...formData(f) }), 'ELEC_SAVE_CAND', elDone); });
  on('elDel', async b => {
    if (!await uiConfirm({ title: 'حذف مرشح', msg: 'حذف هذا المرشح من الدورة؟', tone: 'bad', okText: 'حذف' })) return;
    const r = await call('ELEC_DEL_CAND', { id: b.dataset.id }); if (!r.success) return toast(r.message, true); toast('حُذف ✓'); render();
  });
  const bindAttBox = (root, statEl) => {
    if (!root) return;
    const seats = +(root.dataset.seats || 0);
    const upd = () => {
      const pres = [...root.querySelectorAll('[data-att]')].filter(i => i.value === 'حاضر').length;
      const q = seats ? pres >= Math.floor(seats / 2) + 1 : false;
      if (statEl) statEl.innerHTML = `👥 الحضور: <b>${numAr(pres)}</b> من <b>${numAr(seats)}</b> — ${q ? '<span style="color:var(--ok)">نصاب مكتمل ✓</span>' : '<span style="color:var(--bad)">أقل من النصاب</span>'}`;
    };
    root.querySelectorAll('.att-seg button').forEach(b => b.onclick = () => {
      const r = b.closest('[data-attrow]'); r.querySelector('[data-att]').value = b.dataset.v;
      r.querySelectorAll('.att-seg button').forEach(x => x.classList.toggle('on', x === b)); upd();
    });
    const allBtn = root.querySelector('[data-act=attAllPresent]');
    if (allBtn) allBtn.onclick = () => {
      root.querySelectorAll('[data-attrow]').forEach(r => {
        r.querySelector('[data-att]').value = 'حاضر';
        r.querySelectorAll('.att-seg button').forEach(x => x.classList.toggle('on', x.dataset.v === 'حاضر'));
      }); upd();
    };
    upd();
  };
  bindAttBox($('#qattBox'), $('#qattStat'));
  on('toggleQuickAtt', () => { S.quickAttOpen = !S.quickAttOpen; render(); });
  on('saveQuickAtt', async b => {
    const box = $('#qattBox'); if (!box) return;
    const attendance = [...box.querySelectorAll('[data-att]')].map(i => ({ person_id: i.dataset.att, status: i.value }));
    const r = await busy(b, () => call('GOV_SAVE_ATTENDANCE', { meetingId: S.meeting.id, attendance }));
    if (!r.success) return toast(r.message, true);
    S.meeting = r.meeting; S.meetings = null; S.quickAttOpen = false; toast('اتحفظ كشف الحضور واتحسب البدل ✓'); render();
  });
  on('alwRateSet', async () => {
    const cur = S.govRate || (S.gov && S.gov.allowanceRate) || 75;
    const v = await uiPrompt({ title: 'تحديد فئة بدل حضور الجلسات', msg: 'أدخل قيمة بدل حضور جلسة مجلس الإدارة للعضو الحاضر (بالجنيه):', label: 'فئة بدل الجلسة', kind: 'amount', value: String(cur), okText: 'حفظ الفئة' });
    if (!v) return;
    const r = await call('GOV_SET_ALLOWANCE_RATE', { rate: v });
    if (!r.success) return toast(r.message, true);
    S.govRate = r.rate; S.meetings = null; S.meeting = null; toast('اتحدثت فئة البدل ✓'); render();
  });
  app.querySelectorAll('[data-mfchip]').forEach(b => b.onclick = () => { S.meetF = b.dataset.mfchip; render(); });
  on('prtMinutes', () => S.meeting && printDoc(meetingMinutesHTML(S.meeting)));
  on('prtAttend', () => S.meeting && printDoc(attendanceSheetHTML(S.meeting, false)));
  on('prtAttendBlank', () => S.meeting && printDoc(attendanceSheetHTML(S.meeting, true)));
  on('prtAllow', () => { if (!S.meeting) return; if (S.meeting.status === MEET_PENDING) return toast('كشف البدلات متاح بعد تأكيد انعقاد الاجتماع', true); printDoc(allowanceSheetHTML(S.meeting)); });
  on('decExecRep', () => printDoc(decisionsExecReportHTML()));
  const meetBuild = (f, id) => ({ termId: S.gov.term.id, meeting: { ...formData(f), id,
    agenda: f.agenda.value.split('\n').map(x => x.trim()).filter(Boolean),
    attendance: [...f.querySelectorAll('[data-att]')].map(s => ({ person_id: s.dataset.att, status: s.value })),
    decisions: [...f.querySelectorAll('[data-dec]')].map(d => ({ text: d.querySelector('[name=d_text]').value.trim(),
      category: d.querySelector('[name=d_category]').value, amount: d.querySelector('[name=d_amount]').value.trim(),
      votes_for: d.querySelector('[name=d_for]').value.trim(), votes_against: d.querySelector('[name=d_against]').value.trim(),
      votes_abstain: d.querySelector('[name=d_abstain]').value.trim(), status: d.querySelector('[name=d_status]').value,
      exec_status: d.querySelector('[name=d_exec]').value, assignee_name: d.querySelector('[name=d_assignee]').value.trim(),
      due_date: d.querySelector('[name=d_due]').value })).filter(d => d.text) } });
  const meetAfter = r => { S.meeting = r.meeting; S.meetings = null; S.decisions = null; S.gov = null; closeModal(); toast('اتحفظ ✓');
    location.hash = '#/meeting/' + r.meeting.id; render(); };
  const bindMeetModal = () => {
    bindAttBox($('#mtf [data-seats]'), $('#mtfQuorum'));
    const b = $('#modal [data-act=decAdd]'); if (b) b.onclick = () => {
      const box = $('#decs'), n = box.querySelectorAll('[data-dec]').length, tmp = document.createElement('div');
      tmp.innerHTML = decRow({}, n); box.appendChild(tmp.firstElementChild); enhanceUI(box); };
  };
  on('meetNew', () => { govForm(meetingForm(null), '#mtf', f => meetBuild(f), 'GOV_SAVE_MEETING', meetAfter); bindMeetModal(); });
  on('meetEdit', () => { govForm(meetingForm(S.meeting), '#mtf', f => meetBuild(f, S.meeting.id), 'GOV_SAVE_MEETING', meetAfter); bindMeetModal(); });
  const reloadDecs = async () => {
    const r = await call('GOV_LIST_DECISIONS', S.decF || {});
    if (r.success) { S.decisions = r.items; S.decSummary = r.summary || {}; }
  };
  const df = $('#df');
  if (df) df.onsubmit = async e => { e.preventDefault(); S.decF = { ...(S.decF || {}), ...formData(df) };
    await busy(df.querySelector('button'), reloadDecs); render(); };
  app.querySelectorAll('[data-dfchip]').forEach(b => b.onclick = async () => {
    const k = b.dataset.dfchip, base = { q: (S.decF || {}).q || '', category: (S.decF || {}).category || '' };
    if (k.startsWith('ex:')) base.exec_status = k.slice(3);
    else if (k.startsWith('al:')) base.alert = k.slice(3);
    S.decF = base; await reloadDecs(); render();
  });
  app.querySelectorAll('[data-decprt]').forEach(b => b.onclick = async ev => {
    ev.stopPropagation();
    const r = await busy(b, () => call('GOV_GET_DECISION', { id: b.dataset.decprt }));
    if (!r.success) return toast(r.message, true);
    printDoc(decisionExtractHTML(r.decision));
  });
  app.querySelectorAll('[data-decopen]').forEach(el => el.onclick = async () => {
    const r = await call('GOV_GET_DECISION', { id: el.dataset.decopen });
    if (!r.success) return toast(r.message, true);
    const d = r.decision;
    openModal(decisionModalHTML(d, r.canManage), m => {
      m.querySelectorAll('[data-close]').forEach(x => (x.onclick = closeModal));
      const prt = m.querySelector('[data-act=decModalPrint]');
      if (prt) prt.onclick = () => printDoc(decisionExtractHTML(d));
      m.querySelectorAll('[data-step]').forEach(sb => sb.onclick = () => {
        m.querySelector('[name=exec_status]').value = sb.dataset.step;
        m.querySelectorAll('[data-step]').forEach(x => x.classList.toggle('on', x === sb));
      });
      const dcf = m.querySelector('#dcf');
      if (dcf) dcf.onsubmit = async e => {
        e.preventDefault();
        const s = await busy(dcf.querySelector('[type=submit]'), () => call('GOV_SAVE_DECISION', { id: d.id, ...formData(dcf) }));
        if (!s.success) { m.querySelector('#ferr').innerHTML = `<div class="alert bad">${esc(s.message)}</div>`; return; }
        S.decisions = null; if (S.meeting && S.meeting.id === d.meeting_id) S.meeting = null;
        closeModal(); toast('اتحفظت متابعة القرار ✓'); render();
      };
      loadDocBoxes();
    });
  });
  const loadDecs = async () => { if (!S.decOpts) { const r = await call('GOV_LIST_DECISIONS'); S.decOpts = r.success ? r.items.filter(d => ['صرف', 'دعم نشاط', 'منحة', 'إعفاء'].includes(d.category)) : []; } };
  const actFormOpen = async a => { await loadDecs();
    openModal(activityForm(a), m => {
      m.querySelector('[data-close]').onclick = closeModal;
      const nf = m.querySelector('#acfNoFund'), sa = m.querySelector('#acfSupAmt'), kindSel = m.querySelector('#acfKind');
      let pricesDirty = !!(a && a.id);
      if (nf && sa) nf.onchange = () => { sa.disabled = nf.checked; if (nf.checked) sa.value = ''; };
      const bindDel = () => {
        m.querySelectorAll('[data-prdel]').forEach(b => b.onclick = () => { if (m.querySelectorAll('[data-pr]').length > 1) { b.closest('tr').remove(); pricesDirty = true; } });
        m.querySelectorAll('[data-poldel]').forEach(b => b.onclick = () => { if (m.querySelectorAll('[data-pol]').length > 1) b.closest('tr').remove(); });
        m.querySelectorAll('#acfPrBody input, #acfPrBody select').forEach(el => { el.oninput = () => { pricesDirty = true; }; });
      };
      const syncKindUI = (resetPrices) => {
        const k = kindSel ? kindSel.value : 'رحلة يوم واحد';
        const cfg = ACT_KIND_CFG[k] || ACT_KIND_CFG['رحلة يوم واحد'];
        const setTxt = (sel, txt) => { const el = m.querySelector(sel); if (el) el.textContent = txt; };
        if (!a || !a.id) setTxt('#acfTitle', `${cfg.icon} إنشاء ${k}`);
        setTxt('#acfSec1', `📌 ١. ${cfg.sec1}`);
        setTxt('#acfStartLbl', cfg.startLbl);
        setTxt('#acfEndLbl', cfg.endLbl || 'تاريخ العودة');
        setTxt('#acfLocLbl', cfg.locLbl);
        setTxt('#acfCapLbl', cfg.capLbl);
        setTxt('#acfPrTitle', `🎫 ٣. ${cfg.prTitle}`);
        setTxt('#acfSeatTh', cfg.seatLbl);
        setTxt('#acfDescLbl', cfg.descLbl);
        setTxt('#acfProgLbl', cfg.progLbl);
        const ew = m.querySelector('#acfEndWrap'); if (ew) { ew.hidden = !cfg.hasEnd; if (!cfg.hasEnd) { const ei = ew.querySelector('input'); if (ei) ei.value = ''; } }
        const cw = m.querySelector('#acfCompWrap'); if (cw) cw.hidden = !cfg.showComp;
        const cs = m.querySelector('#acfCancelSec'); if (cs) cs.hidden = !cfg.showCancel;
        if (resetPrices && !pricesDirty) {
          m.querySelector('#acfPrBody').innerHTML = cfg.prices.map(p => actPriceRowHTML(p, cfg.showSeat)).join('');
          bindDel();
        }
        m.querySelectorAll('[data-seatcol]').forEach(el => { el.hidden = !cfg.showSeat; });
      };
      bindDel();
      if (kindSel) kindSel.onchange = () => syncKindUI(true);
      const addPr = m.querySelector('#acfAddPr');
      if (addPr) addPr.onclick = () => {
        const cfg = ACT_KIND_CFG[kindSel ? kindSel.value : 'رحلة يوم واحد'] || ACT_KIND_CFG['رحلة يوم واحد'];
        m.querySelector('#acfPrBody').insertAdjacentHTML('beforeend', actPriceRowHTML({ applies_to: 'المرافق', takes_seat: true }, cfg.showSeat));
        pricesDirty = true; bindDel();
      };
      const addPol = m.querySelector('#acfAddPol');
      if (addPol) addPol.onclick = () => { m.querySelector('#acfPolBody').insertAdjacentHTML('beforeend', actPolRowHTML({ days_before: 0, refund_pct: 0 })); bindDel(); };
      m.querySelector('#acf').onsubmit = async e => { e.preventDefault(); const f = e.target, d = formData(f);
        const cfg = ACT_KIND_CFG[d.kind] || ACT_KIND_CFG['رحلة يوم واحد'];
        const isArch = !!(f.archive_only && f.archive_only.checked);
        const cleanD = stripArchTag(d.description || '');
        const act = { ...d, id: a && a.id, description: isArch ? (cleanD ? cleanD + ' [أرشيفي]' : '[أرشيفي]') : cleanD, end_date: cfg.hasEnd ? (d.end_date || null) : null, no_fund: !!(f.no_fund && f.no_fund.checked), support_amount: (f.no_fund && f.no_fund.checked) ? 0 : (d.support_amount || 0),
          program: f.program.value.split('\n').map(x => x.trim()).filter(Boolean).map(x => { const m2 = x.split(' - '); return m2.length > 1 ? { time: m2[0], text: m2.slice(1).join(' - ') } : { text: x }; }),
          cancel_policy: cfg.showCancel ? [...f.querySelectorAll('[data-pol]')].map(r => ({ days_before: +r.querySelector('[name=days]').value || 0, refund_pct: +r.querySelector('[name=pct]').value || 0 })) : [] };
        delete act.archive_only; delete act.label; delete act.applies_to; delete act.max_age; delete act.full_price; delete act.member_price; delete act.takes_seat; delete act.days; delete act.pct;
        if (!a || !(S.actBk || []).some(b => b.status !== 'ملغى')) act.prices = [...f.querySelectorAll('[data-pr]')].map(r => ({ label: r.querySelector('[name=label]').value,
          applies_to: r.querySelector('[name=applies_to]').value, max_age: r.querySelector('[name=max_age]').value, full_price: r.querySelector('[name=full_price]').value,
          member_price: r.querySelector('[name=member_price]').value, takes_seat: r.querySelector('[name=takes_seat]').checked })).filter(p => p.label && p.full_price !== '');
        if (act.prices) {
          act.prices.forEach(x => { if (String(x.member_price).trim() === '') x.member_price = x.full_price; });
          const bad = act.prices.find(x => +x.member_price > +x.full_price);
          if (bad) { m.querySelector('#ferr').innerHTML = `<div class="alert bad">في بند «${esc(bad.label)}»: سعر العضو (${esc(bad.member_price)}) أكبر من السعر الكامل (${esc(bad.full_price)}). اجعل سعر العضو أقل من أو يساوي السعر الكامل.</div>`; return; }
        }
        const r = await busy(f.querySelector('[type=submit]'), () => call('ACT_SAVE', { activity: act }));
        if (!r.success) { m.querySelector('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
        closeModal(); toast('اتحفظ ✓'); location.hash = '#/actadmin/' + r.activity.id; render(); };
    }, 'lg'); };
  on('actNew', () => actFormOpen(null));
  // مبادرة الكتب: نشاط واحد لترم من أترام منصة الكتب (مراحله تظهر تحته تلقائياً)
  on('actBooksTerm', async () => {
    const r = await call('ACT_BOOKS_TERMS'); if (!r.success) return toast(r.message, true);
    const free = r.items.filter(t => !t.activity), used = r.items.filter(t => t.activity);
    openModal(`<h3>📚 نشاط ترم كتب</h3>
      ${used.map(t => `<div class="muted" style="font-size:12.5px;margin-bottom:4px">✓ ${esc(t.year)} — ${esc(t.termName)}: <a href="#/actadmin/${t.activity.id}" data-close>${esc(t.activity.title)}</a></div>`).join('')}
      ${free.length ? `<form id="bktf" style="margin-top:8px"><label class="f"><span>الترم في منصة الكتب</span><select class="input" name="term">${free.map(t => `<option value="${esc(t.term)}" data-sug="${esc(t.suggested)}">${esc(t.year)} — ${esc(t.termName)} (${numAr(+t.phases)} مرحلة)</option>`).join('')}</select></label>
        <label class="f"><span>اسم النشاط</span><input class="input" name="title" value="${esc(free[0].suggested)}" required></label>
        <div class="muted" style="font-size:12px">كل مراحل الترم في منصة الكتب تظهر تحت هذا النشاط تلقائياً، ويصل الأعضاء إشعار عند فتح كل مرحلة. الحجز والسداد من منصة الكتب.</div>
        <div id="ferr"></div><button class="btn block" type="submit" style="margin-top:10px">إنشاء النشاط</button></form>`
      : '<div class="alert">كل الأترام الموجودة في منصة الكتب لها نشاط بالفعل.</div>'}`, m => {
      const f = m.querySelector('#bktf'); if (!f) return;
      const term = f.querySelector('[name=term]'), title = f.querySelector('[name=title]');
      term.onchange = () => { title.value = term.selectedOptions[0].dataset.sug || ''; };
      f.onsubmit = async e => { e.preventDefault();
        const x = await busy(f.querySelector('[type=submit]'), () => call('ACT_BOOKS_TERM_CREATE', { term: term.value, title: title.value.trim() }));
        if (!x.success) { m.querySelector('#ferr').innerHTML = `<div class="alert bad">${esc(x.message)}</div>`; return; }
        closeModal(); toast('اتعمل النشاط ✓'); location.hash = '#/actadmin/' + x.activity.id; };
    });
  });
  on('actEdit', () => actFormOpen(S.trip));
  on('actBulkBen', () => {
    const a = S.trip; if (!a) return;
    const existingPids = new Set((S.actBk || []).filter(b => b.status !== 'ملغى').map(b => b.person_id));
    const selected = []; // [{ id, full_name, job_id, direct_paid, companions: [{ full_name, relation, national_id, phone }] }]
    let lastResults = [], searchTimer = null;

    openModal(`<h3>📋 تسجيل كشف الأعضاء ومزاياهم — ${esc(a.title)}</h3><form id="abkf">
      <div class="f">
        <span>🔍 البحث عن عضو (برقم العضو أو أي جزء من الاسم) والضغط لإضافته</span>
        <div class="row" style="gap:6px">
          <input class="input" id="abkQ" style="flex:1" placeholder="اكتب رقم العضو أو أي جزء من الاسم…" autocomplete="off">
          <button class="btn sm sec" type="button" id="abkQBtn">بحث</button>
        </div>
        <div id="abkRes" style="margin-top:6px;max-height:190px;overflow-y:auto;border-radius:10px"></div>
      </div>

      <div class="grid2">
        <label class="f"><span>💵 المبلغ المحصّل من العضو — خارج الصندوق</span>
          <input class="input" name="direct_paid" id="abkDefDir" inputmode="decimal" value="0" placeholder="مثال: 200">
          <small class="muted">يُسجَّل بكشف النشاط فقط ولا يظهر في حركة الصندوق أو الاشتراكات أو الإيرادات</small></label>
        <label class="f"><span>قيمة الميزة لكل عضو (اختياري)</span>
          <input class="input" name="amount" inputmode="decimal" value="${a.no_fund ? '0' : ''}" ${a.no_fund ? 'readonly' : ''} placeholder="0 أو مثال: 100"></label>
      </div>
      <div class="grid2">
        <label class="f"><span>بند الميزة في سجل العضو</span><input class="input" name="category" value="دعم ${esc(a.kind)}"></label>
        <label class="f"><span>ملاحظات إضافية (اختياري)</span><input class="input" name="notes" placeholder="مثلاً: كشف المشاركين في ${esc(a.title)}"></label>
      </div>

      <div class="f">
        <div class="row" style="align-items:center"><span id="abkSelHdr">👥 قائمة المشتركين المختارين (0)</span><span class="sp"></span><small class="muted">يمكنك تعديل المبلغ المحصّل وإضافة مرافقين لكل عضو</small></div>
        <div id="abkSel" style="margin-top:6px;display:flex;flex-direction:column;gap:8px"></div>
      </div>

      <details style="margin:6px 0 10px">
        <summary class="muted" style="cursor:pointer;font-size:13px">أو لصق أرقام وظيفية دفعة واحدة (اختياري)</summary>
        <textarea class="input" name="jobs" rows="3" dir="ltr" style="margin-top:6px" placeholder="مثال:\n97117\n103625\n68669"></textarea>
      </details>

      <div id="ferr"></div>
      <div class="acts"><button class="btn gold" type="submit">حفظ الكشف وتسجيل المشاركين</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`, m => {
      m.querySelector('[data-close]').onclick = closeModal;
      const qInp = m.querySelector('#abkQ'), resBox = m.querySelector('#abkRes'), selBox = m.querySelector('#abkSel'), selHdr = m.querySelector('#abkSelHdr'), defDirInp = m.querySelector('#abkDefDir');

      const renderSelected = () => {
        selHdr.textContent = `👥 قائمة المشتركين المختارين (${selected.length})`;
        if (!selected.length) {
          selBox.innerHTML = '<div class="muted" style="padding:10px;border:1px dashed var(--line);border-radius:10px;text-align:center">لم يتم اختيار أعضاء بعد — ابحث بالأعلى واضغط على العضو لإضافته</div>';
          return;
        }
        selBox.innerHTML = selected.map((item, idx) => `<div style="border:1px solid var(--line);border-radius:10px;padding:8px 10px;background:var(--bg2,rgba(0,0,0,.02))" data-sidx="${idx}">
          <div class="row" style="align-items:center;gap:6px;flex-wrap:wrap">
            <b style="flex:1">${ppName(item.id, item.full_name)} <small class="muted">(${esc(item.job_id || '—')})</small></b>
            <label style="display:inline-flex;align-items:center;gap:4px;font-size:12px"><span>محصّل:</span>
              <input class="input" style="width:92px;padding:4px 6px" inputmode="decimal" data-sdir="${idx}" value="${esc(item.direct_paid)}">
            </label>
            <button class="btn sm sec" type="button" data-scomp="${idx}">+ مرافق</button>
            <button class="btn sm bad" type="button" data-sdel="${idx}" style="padding:2px 8px">×</button>
          </div>
          ${item.companions.length ? `<div style="margin-top:6px;display:flex;flex-direction:column;gap:5px">${item.companions.map((c, ci) => `<div class="row" style="gap:5px;flex-wrap:wrap">
            <input class="input" style="flex:2;min-width:120px;padding:4px 6px" placeholder="اسم المرافق *" data-cf="${idx}:${ci}:full_name" value="${esc(c.full_name)}">
            <input class="input" style="flex:1;min-width:75px;padding:4px 6px" placeholder="الصلة" data-cf="${idx}:${ci}:relation" value="${esc(c.relation)}">
            <input class="input" style="flex:1.2;min-width:115px;padding:4px 6px" dir="ltr" inputmode="numeric" placeholder="الرقم القومي (اختياري)" data-cf="${idx}:${ci}:national_id" value="${esc(c.national_id)}">
            <input class="input" style="flex:1.1;min-width:105px;padding:4px 6px" dir="ltr" inputmode="tel" placeholder="الموبايل (اختياري)" data-cf="${idx}:${ci}:phone" value="${esc(c.phone)}">
            <button class="btn sm sec" type="button" data-cdel="${idx}:${ci}" style="padding:2px 7px">×</button>
          </div>`).join('')}</div>` : ''}
        </div>`).join('');

        selBox.querySelectorAll('[data-sdir]').forEach(el => { el.oninput = () => { selected[+el.dataset.sdir].direct_paid = el.value; }; });
        selBox.querySelectorAll('[data-sdel]').forEach(el => { el.onclick = () => { selected.splice(+el.dataset.sdel, 1); renderSelected(); renderResults(); }; });
        selBox.querySelectorAll('[data-scomp]').forEach(el => { el.onclick = () => {
          selected[+el.dataset.scomp].companions.push({ full_name: '', relation: 'مرافق', national_id: '', phone: '' });
          renderSelected();
        }; });
        selBox.querySelectorAll('[data-cf]').forEach(el => { el.oninput = () => {
          const [i, ci, k] = el.dataset.cf.split(':');
          selected[+i].companions[+ci][k] = el.value;
        }; });
        selBox.querySelectorAll('[data-cdel]').forEach(el => { el.onclick = () => {
          const [i, ci] = el.dataset.cdel.split(':');
          selected[+i].companions.splice(+ci, 1); renderSelected();
        }; });
      };

      const renderResults = () => {
        if (!lastResults.length) { resBox.innerHTML = ''; return; }
        const selIds = new Set(selected.map(x => x.id));
        resBox.innerHTML = `<div style="border:1px solid var(--line);border-radius:10px;overflow:hidden">${lastResults.map((p, i) => {
          const added = selIds.has(p.id), booked = existingPids.has(p.id);
          return `<div data-pick="${i}" style="display:flex;align-items:center;gap:8px;padding:7px 10px;border-bottom:1px solid var(--line);cursor:pointer;background:${added ? 'rgba(22,163,74,.08)' : 'transparent'}">
            <div style="flex:1"><b${gridPP(p)}>${esc(p.full_name)}</b> <small class="muted" dir="ltr">${esc(p.job_id || '')}</small>${p.workplace ? ` <small class="muted">· ${esc(p.workplace)}</small>` : ''}</div>
            ${added ? '<span class="pill ok">✓ مضاف</span>' : booked ? '<span class="pill warn">مسجّل سابقاً (+ تحديث)</span>' : '<span class="btn sm sec">+ إضافة</span>'}
          </div>`;
        }).join('')}</div>`;
        resBox.querySelectorAll('[data-pick]').forEach(row => {
          row.onclick = () => {
            const p = lastResults[+row.dataset.pick];
            if (!p || selected.some(x => x.id === p.id)) return;
            selected.push({ id: p.id, full_name: p.full_name, job_id: p.job_id, direct_paid: defDirInp.value || '0', companions: [] });
            renderSelected(); renderResults();
          };
        });
      };

      const doSearch = async () => {
        const q = qInp.value.trim();
        if (!q) { lastResults = []; renderResults(); return; }
        resBox.innerHTML = '<div class="muted" style="padding:8px;text-align:center">جاري البحث…</div>';
        const r = await call('SEARCH_PERSONS', { q, limit: 20 });
        if (!r.success) { resBox.innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
        lastResults = r.items || [];
        if (!lastResults.length) { resBox.innerHTML = '<div class="muted" style="padding:8px;text-align:center">لا توجد نتائج مطابقة</div>'; return; }
        renderResults();
      };

      qInp.oninput = () => { clearTimeout(searchTimer); searchTimer = setTimeout(doSearch, 250); };
      qInp.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); clearTimeout(searchTimer); doSearch(); } };
      m.querySelector('#abkQBtn').onclick = () => { clearTimeout(searchTimer); doSearch(); };
      renderSelected();

      m.querySelector('#abkf').onsubmit = async e => {
        e.preventDefault(); const f = e.target;
        const job_ids = (f.jobs?.value || '').split(/[\s,،;]+/).map(s => s.trim()).filter(Boolean);
        const members = selected.map(s => ({
          person_id: s.id,
          job_id: s.job_id,
          direct_paid: s.direct_paid === '' ? 0 : +s.direct_paid || 0,
          companions: s.companions.filter(c => c.full_name.trim()).map(c => ({
            full_name: c.full_name.trim(),
            relation: c.relation.trim() || 'مرافق',
            national_id: c.national_id.trim(),
            phone: c.phone.trim()
          }))
        }));
        if (!members.length && !job_ids.length) {
          m.querySelector('#ferr').innerHTML = '<div class="alert bad">اختر عضواً واحداً على الأقل من البحث أو أدخل رقماً وظيفياً.</div>';
          return;
        }
        const r = await busy(f.querySelector('[type=submit]'), () => call('ACT_BULK_BENEFITS', {
          activityId: a.id, members, job_ids,
          direct_paid: f.direct_paid.value || 0,
          amount: f.amount.value || 0,
          category: f.category.value,
          notes: f.notes.value
        }));
        if (!r.success) { m.querySelector('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
        const res = r.result || {};
        const parts = [`${res.added || 0} مشارك`];
        if (res.companions) parts.push(`${res.companions} مرافق`);
        if (res.benefits) parts.push(`${res.benefits} ميزة`);
        const miss = (res.missing || []).length ? ` · أرقام غير موجودة: ${res.missing.join(', ')}` : '';
        closeModal(); toast(`تم تسجيل ${parts.join(' و')} ✓${miss}`); render();
      };
    }, 'lg');
  });
  on('actDelete', async b => {
    const a = S.trip; if (!a) return;
    const ok = await uiConfirm({ title: 'حذف النشاط / الرحلة نهائياً', msg: `سيتم حذف «${a.title}» وجميع حجوزاته ومزاياه، وردّ كل المبالغ المحصّلة له من الخزينة بقيود عكسية موثّقة (القيود الأصلية لا تُحذف). لا يُحذف إن كان عليه شيكات صرف أو تسويات معتمدة.`, tone: 'bad', okText: 'حذف النشاط نهائياً' });
    if (!ok) return;
    const r = await busy(b, () => call('ACT_DELETE', { activityId: a.id }));
    if (!r.success) return toast(r.message, true);
    toast(`تم حذف النشاط ✓${+((r.result || r).refunded || 0) ? ' · رُدّ ' + money((r.result || r).refunded) + ' من الخزينة' : ''}`); location.hash = '#/trips'; render();
  });
  on('actRepFull', () => printDoc(tripManifestReportHTML(S.trip, S.actBk, S.actSum, 'full')));
  on('actRepBus', () => printDoc(tripManifestReportHTML(S.trip, S.actBk, S.actSum, 'bus')));
  on('actRepUnpaid', () => printDoc(tripManifestReportHTML(S.trip, S.actBk, S.actSum, 'unpaid')));
  const actDo = async (b, action, extra, msg) => { const r = await busy(b, () => call(action, { activityId: S.trip.id, ...extra }));
    if (!r.success) return toast(r.message, true); toast(msg(r)); render(); };
  on('actStatus', async b => {
    if (b.dataset.s === 'مغلق' && !(await uiConfirm({ title: 'إغلاق النشاط نهائياً', msg: 'بعد الإغلاق تتعطل كل أدوات التعديل والحجز، ولا يعيد تفعيلها إلا مدير المنظومة. هل تود المتابعة؟', tone: 'warn', okText: 'إغلاق النشاط' }))) return;
    actDo(b, 'ACT_SET_STATUS', { status: b.dataset.s }, () => 'اتغيرت الحالة ✓');
  });
  on('famAutoAll', async b => { if (!await uiConfirm({ title: 'ربط تلقائي', msg: 'ربط مقاعد «فرد أسرة» في كل الحجوزات بأفراد الأسرة المسجّلين في ملفات الأعضاء (الزوج/الزوجة أولاً ثم الأبناء بالأكبر)؟ الأسماء فقط — بلا أي أثر مالي.', okText: 'ربط' })) return;
    const r = await busy(b, () => call('ACT_FAM_AUTO_ALL', { activityId: S.trip.id })); if (!r.success) return toast(r.message, true);
    toast(`تم ربط ${r.linked} مقعد ✓`); S.trip = null; render(); });
  on('actUnlock', () => { S.actUnlock = S.actUnlock === S.trip.id ? null : S.trip.id; render(); });
  on('bkToggle', b => { const d = document.getElementById('bkd-' + b.dataset.id); if (d) { d.hidden = !d.hidden; b.classList.toggle('open', !d.hidden); } });
  on('actSeats', b => actDo(b, 'ACT_ASSIGN_SEATS', {}, r => `اتوزعت ${r.seats} كرسي بالأسبقية ✓`));
  on('actClose', async b => {
    const ok = await uiConfirm({ title: 'إقفال النشاط وترحيل المزايا', msg: 'سيتم إقفال النشاط وتسجيل دعم فرق السعر وحصة كل عضو من شيك دعم النشاط (مع استبعاد الإشراف والإعفاء) وإعفاءات المشرفين في سجل المزايا. هل تود المتابعة؟', tone: 'warn', okText: 'إقفال النشاط' });
    if (ok) actDo(b, 'ACT_CLOSE', {}, r => {
      const res = r.result || {};
      const parts = [`${res.benefits || 0} ميزة فرق سعر`];
      if (res.pool_benefits) parts.push(`${res.pool_benefits} حصة من شيك الدعم (${res.pool_share}/عضو)`);
      parts.push(`${res.supervisors || 0} إعفاء مشرف`);
      return `اتقفل ✓ — ${parts.join(' · ')}`;
    });
  });
  on('actCancelAll', async b => {
    const ok = await uiConfirm({ title: 'إلغاء النشاط بالكامل', msg: 'سيتم إلغاء النشاط ورد كامل المبالغ المسدّدة لجميع الحاجزين. هل أنت متأكد؟', tone: 'bad', okText: 'إلغاء النشاط ورد المدفوع' });
    if (ok) actDo(b, 'ACT_SET_STATUS', { status: 'ملغى' }, () => 'اتلغى النشاط واترد المدفوع');
  });
  on('actSup', async () => {
    const a = S.trip; if (!a) return;
    let board = a.boardMembers || [];
    if (!board.length) {
      const g = S.gov?.term?.seats?.length ? S.gov : await call('GOV_OVERVIEW');
      if (g?.success) S.gov = g;
      board = (S.gov?.term?.seats || []).filter(s => !s.to_date).map(s => ({ person_id: s.person_id, full_name: s.full_name, job_id: s.job_id, role: s.role }));
    }
    const curSups = a.supervisors || [];
    const curIds = new Set(curSups.map(x => x.person_id));
    const boardIds = new Set(board.map(x => x.person_id));
    const extraSups = curSups.filter(x => !boardIds.has(x.person_id)).map(x => ({ person_id: x.person_id, full_name: x.full_name, job_id: x.job_id, role: 'مشرف حالي' }));
    const allOpts = [...board, ...extraSups];
    const defTask = (curSups[0] && curSups[0].task) || 'مشرف نشاط';
    const defPct = curSups[0] ? curSups[0].self_exempt_pct : (a.no_fund ? 0 : 100);

    openModal(`<h3>🧑‍✈️ إشراف النشاط — اختيار من مجلس الإدارة</h3><form id="supf">
      <div class="f">
        <div class="row" style="align-items:center"><span>اختر مشرفاً أو أكثر من أعضاء مجلس الإدارة</span><span class="sp"></span><small class="pill" id="supCnt">المختارون: ${curIds.size}</small></div>
        <div class="rolebox" style="max-height:260px;overflow-y:auto;margin-top:6px">
          ${allOpts.length ? allOpts.map(bm => `<label style="display:flex;align-items:center;gap:8px;padding:6px 4px">
            <input type="checkbox" name="sup_pid" value="${bm.person_id}" ${curIds.has(bm.person_id) ? 'checked' : ''}>
            <span style="flex:1"><b${gridPP(bm)}>${esc(bm.full_name)}</b> <small class="muted">(${esc(bm.role || 'عضو مجلس إدارة')}${bm.job_id ? ' · ' + esc(bm.job_id) : ''})</small></span>
          </label>`).join('') : '<div class="muted">لا توجد بيانات لمجلس الإدارة حالياً.</div>'}
        </div>
      </div>
      <div class="grid2">
        <label class="f"><span>المهمة المكلّف بها</span><input class="input" name="task" value="${esc(defTask)}"></label>
        <label class="f"><span>نسبة الإعفاء من الاشتراك (%)</span><input class="input" name="pct" type="number" min="0" max="100" value="${defPct}"></label>
      </div>
      <div id="ferr"></div>
      <div class="acts"><button class="btn" type="submit">حفظ المشرفين</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`, m => {
      m.querySelector('[data-close]').onclick = closeModal;
      const syncCnt = () => { m.querySelector('#supCnt').textContent = `المختارون: ${m.querySelectorAll('[name=sup_pid]:checked').length}`; };
      m.querySelectorAll('[name=sup_pid]').forEach(cb => { cb.onchange = syncCnt; });
      m.querySelector('#supf').onsubmit = async e => {
        e.preventDefault();
        const f = e.target;
        const personIds = [...f.querySelectorAll('[name=sup_pid]:checked')].map(c => c.value);
        const r = await busy(f.querySelector('[type=submit]'), () => call('ACT_SUPERVISORS_SET', {
          activityId: a.id, personIds, task: f.task.value.trim() || 'مشرف نشاط', self_exempt_pct: +f.pct.value || 0
        }));
        if (!r.success) { m.querySelector('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
        closeModal(); toast(`تم تحديث الإشراف (${personIds.length} مشرف) ✓`); render();
      };
    });
  });
  on('actSupDel', async b => {
    const ok = await uiConfirm({ title: 'إزالة مشرف', msg: 'هل تريد إزالة هذا المشرف من إشراف النشاط؟', tone: 'warn', okText: 'إزالة' });
    if (!ok) return;
    actDo(b, 'ACT_SUPERVISOR', { personId: b.dataset.pid, remove: true }, () => 'تمت إزالة المشرف ✓');
  });
  on('bkDirectPay', async b => {
    const amt = await uiPrompt({
      title: 'تسجيل مبلغ محصّل من العضو (خارج الصندوق)',
      msg: 'يُسجَّل هذا المبلغ في كشف النشاط فقط للمتابعة ولا يظهر نهائياً في حركة الصندوق أو الاشتراكات أو الإيرادات:',
      label: 'المبلغ المحصّل من العضو',
      kind: 'amount',
      value: b.dataset.val || '0',
      okText: 'حفظ المبلغ'
    });
    if (amt === null) return;
    const r = await busy(b, () => call('ACT_DIRECT_PAID', { bookingId: b.dataset.id, direct_paid: amt || 0 }));
    if (!r.success) return toast(r.message, true);
    toast('تم حفظ المبلغ المحصّل (خارج الصندوق) ✓'); render();
  });
  on('bkCompAdd', b => {
    openModal(`<h3>👥 إضافة مرافق للعضو</h3><form id="compf">
      <div class="grid2">
        <label class="f"><span>اسم المرافق *</span><input class="input" name="full_name" required placeholder="الاسم الكامل للمرافق"></label>
        <label class="f"><span>الصلة (اختياري)</span><input class="input" name="relation" value="مرافق" placeholder="مرافق / زوجة / ابن..."></label>
      </div>
      <div class="grid2">
        <label class="f"><span>الرقم القومي (اختياري)</span><input class="input" name="national_id" inputmode="numeric" dir="ltr" placeholder="اختياري"></label>
        <label class="f"><span>رقم الموبايل (اختياري)</span><input class="input" name="phone" inputmode="tel" dir="ltr" placeholder="اختياري"></label>
      </div>
      <label class="f"><span>السن (اختياري)</span><input class="input" name="age" inputmode="numeric" placeholder="اختياري"></label>
      <div id="ferr"></div>
      <div class="acts"><button class="btn" type="submit">إضافة المرافق</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`, m => {
      m.querySelector('[data-close]').onclick = closeModal;
      m.querySelector('#compf').onsubmit = async e => {
        e.preventDefault();
        const d = formData(e.target);
        const r = await busy(e.target.querySelector('[type=submit]'), () => call('ACT_COMPANION_ADD', { bookingId: b.dataset.id, ...d }));
        if (!r.success) { m.querySelector('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
        closeModal(); toast('تمت إضافة المرافق ✓'); render();
      };
    });
  });
  on('bkCompDel', async b => {
    const ok = await uiConfirm({ title: 'حذف مرافق', msg: 'هل تريد حذف هذا المرافق من الحجز؟', tone: 'bad', okText: 'حذف' });
    if (!ok) return;
    const r = await busy(b, () => call('ACT_COMPANION_DEL', { bookingId: b.dataset.id, seq: +b.dataset.seq }));
    if (!r.success) return toast(r.message, true);
    toast('تم حذف المرافق ✓'); render();
  });
  on('actInvAdd', () => {
    const a = S.trip; if (!a) return;
    openModal(`<h3>🎖️ إضافة مدعو للحفل — ${esc(a.title)}</h3><form id="invf">
      <div class="alert ok" style="margin-bottom:10px">يُسجَّل المدعو ضمن كشف الحفل بـ <b>0</b> بدون أي تحمل مالي أو ميزة في سجل المزايا.</div>
      <div class="grid2">
        <label class="f"><span>اسم المدعو *</span><input class="input" name="full_name" required placeholder="الاسم الكامل للمدعو"></label>
        <label class="f"><span>الصفة الوظيفية / المنصب *</span><input class="input" name="job_title" required placeholder="مثال: مدير عام القطاع / رئيس النقابة العامة"></label>
      </div>
      <div class="grid2">
        <label class="f"><span>الجهة (اختياري)</span><input class="input" name="organization" placeholder="اختياري"></label>
        <label class="f"><span>رقم الموبايل (اختياري)</span><input class="input" name="phone" inputmode="tel" dir="ltr" placeholder="اختياري"></label>
      </div>
      <label class="f"><span>ملاحظات (اختياري)</span><input class="input" name="notes" placeholder="اختياري"></label>
      <div id="ferr"></div>
      <div class="acts"><button class="btn" type="submit">إضافة المدعو</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`, m => {
      m.querySelector('[data-close]').onclick = closeModal;
      m.querySelector('#invf').onsubmit = async e => {
        e.preventDefault();
        const d = formData(e.target);
        const r = await busy(e.target.querySelector('[type=submit]'), () => call('ACT_INVITEE_SAVE', { activityId: a.id, ...d }));
        if (!r.success) { m.querySelector('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
        closeModal(); toast('تمت إضافة المدعو للحفل ✓'); render();
      };
    });
  });
  on('actInvDel', async b => {
    const ok = await uiConfirm({ title: 'حذف مدعو من الحفل', msg: 'هل تريد حذف هذا المدعو من كشف الحفل؟', tone: 'bad', okText: 'حذف' });
    if (!ok) return;
    actDo(b, 'ACT_INVITEE_DEL', { id: b.dataset.id }, () => 'تم حذف المدعو ✓');
  });
  on('actPayBatch', () => {
    const a = S.trip, due = (S.actBk || []).filter(bkDue);
    openModal(`<h3>🧾 تحصيل مجمّع — إيصال قبض واحد</h3>
      <p class="muted">اختر الحجوزات وعدّل المبلغ عند الحاجة؛ يصدر إيصال قبض مرقّم واحد بأسماء الأعضاء وقيد واحد بالصندوق.</p>
      <div class="pb-list" style="max-height:55vh;overflow:auto">${due.map(b => `<label class="row" style="gap:8px;align-items:center;margin:4px 0">
        <input type="checkbox" data-pb="${b.id}"><span style="flex:1"><b${gridPP(b.person)}>${esc(b.person.full_name)}</b> <small class="muted">${esc(b.person.job_id || '')} · ${esc(b.booking_no)}</small></span>
        <input type="number" step="0.01" min="0" style="width:100px" data-pba="${b.id}" value="${(+b.total - +b.paid).toFixed(2)}"></label>`).join('')}</div>
      <div class="row" style="gap:6px;margin-top:8px"><button class="btn sm sec" type="button" data-pball>تحديد الكل</button><b style="flex:1;text-align:center" id="pbTot">0</b>
      <button class="btn gold" type="button" data-pbgo>تحصيل وإصدار الإيصال</button></div>`, m => {
      const sel = () => [...m.querySelectorAll('[data-pb]:checked')].map(c => ({ bookingId: c.dataset.pb, amount: +m.querySelector(`[data-pba="${c.dataset.pb}"]`).value }));
      const upd = () => { m.querySelector('#pbTot').textContent = money(sel().reduce((t, x) => t + x.amount, 0)); };
      m.querySelectorAll('input').forEach(i => i.oninput = i.onchange = upd);
      m.querySelector('[data-pball]').onclick = () => { m.querySelectorAll('[data-pb]').forEach(c => c.checked = true); upd(); };
      m.querySelector('[data-pbgo]').onclick = async e => {
        const items = sel(); if (!items.length) return toast('اختر حجزاً واحداً على الأقل', true);
        const ok = await uiConfirm({ title: 'تأكيد التحصيل المجمّع', msg: `تحصيل ${money(items.reduce((t, x) => t + x.amount, 0))} من ${items.length} حجز بإيصال واحد؟`, okText: 'تحصيل' });
        if (!ok) return;
        const r = await busy(e.target, () => call('ACT_PAY_BATCH', { activityId: a.id, items }));
        if (!r.success) return toast(r.message, true);
        const byId = Object.fromEntries(due.map(b => [b.id, b]));
        const rows = items.map(x => ({ name: byId[x.bookingId].person.full_name, job: byId[x.bookingId].person.job_id, no: byId[x.bookingId].booking_no, amount: x.amount }));
        closeModal(); toast('اتحصّل — إيصال ' + r.receipt_no); await render(); printDoc(batchReceiptHTML(a, r, rows));
      };
    });
  });
  on('bkPay', async b => {
    const amt = await uiPrompt({ title: 'تحصيل اشتراك حجز رحلة', msg: 'أدخل المبلغ المحصّل من العضو لإصدار سند قبض رسمي:', label: 'المبلغ المحصّل', kind: 'amount', value: b.dataset.rest, okText: 'تحصيل وإصدار إيصال' });
    if (!amt) return;
    busy(b, () => call('ACT_PAY', { bookingId: b.dataset.id, amount: amt })).then(r => { if (!r.success) return toast(r.message, true); toast('اتحصّل — إيصال ' + r.receipt_no); render(); });
  });
  on('bkCancel', async b => {
    const reason = await uiPrompt({ title: 'إلغاء حجز عضو بالنشاط', msg: 'أدخل سبب إلغاء الحجز لحساب المردود وفق لائحة النشاط:', label: 'سبب الإلغاء (إجباري)', tone: 'bad', okText: 'تأكيد الإلغاء' });
    if (!reason) return;
    busy(b, () => call('ACT_CANCEL', { bookingId: b.dataset.id, reason })).then(r => { if (!r.success) return toast(r.message, true); toast(+r.refund ? 'اتلغى — مردود ' + r.refund : 'اتلغى'); render(); });
  });
  on('sumSwapAdm', b => swapForm(b.dataset.id, true));
  on('swDecide', b => sumCall(b, 'SUM_SWAP_DECIDE', { swapId: b.dataset.id, approve: b.dataset.v === '1' }, () => b.dataset.v === '1' ? 'اتنفذ التبديل ✓' : 'اترفض'));
  const sumFormOpen = async s => { await loadDecs();
    openModal(seasonForm(s), () => {
      $('#modal [data-close]').onclick = closeModal;
      $('#ssf').onsubmit = async e => { e.preventDefault(); const f = e.target, d = formData(f);
        const season = { id: s && s.id, title: d.title, year: d.year, method: d.method, lookback_years: d.lookback_years, max_prefs: d.max_prefs,
          hold_hours: d.hold_hours, decision_id: d.decision_id, apply_close: d.apply_close ? d.apply_close + 'T23:59:59' : '',
          cancel_policy: [...f.querySelectorAll('[data-pol]')].map(r => ({ days_before: +r.querySelector('[name=days]').value || 0, refund_pct: +r.querySelector('[name=pct]').value || 0 })) };
        const rows = t => t.split('\n').map(x => x.split('|').map(y => y.trim())).filter(x => x[0]);
        if (!f.batches.readOnly) season.batches = rows(f.batches.value).map(x => ({ name: x[0], start_date: x[1], end_date: x[2] }));
        else season.batches = s.batches.map(b => ({ id: b.id, name: b.name, start_date: b.start_date, end_date: b.end_date }));
        const res = {};
        rows(f.units.value).forEach(x => { const k = x[0]; const old = s && s.resorts.find(r => r.name === k);
          res[k] = res[k] || { id: old && old.id, name: k, owner_party: x[1], location: old && old.location, units: [] };
          res[k].units.push({ code: x[2], unit_type: x[3] || 'شقة', beds: x[4], full_price: x[5], member_price: x[6], deposit: x[7] || 0, owner_cost: x[8] || 0 }); });
        season.resorts = Object.values(res);
        const r = await busy(f.querySelector('[type=submit]'), () => call('SUM_SAVE', { season }));
        if (!r.success) { $('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
        closeModal(); toast('اتحفظ ✓'); location.hash = '#/sumadmin/' + r.season.id; render(); };
    }); };
  on('sumNew', () => sumFormOpen(null));
  on('sumEdit', () => sumFormOpen(S.season));
  on('sumRepPrint', () => printDoc(summerManifestReportHTML()));
  const sid = () => ({ seasonId: S.season.id });
  on('sumStatus', b => sumCall(b, 'SUM_SET_STATUS', { ...sid(), status: b.dataset.s }, () => 'اتغيرت الحالة ✓'));
  on('sumAlloc', async b => { let seed = '';
    if (S.season.method !== 'أسبقية') {
      seed = await uiPrompt({ title: 'إجراء القرعة العلنية وتوزيع الوحدات', msg: 'أدخل البذرة المعلنة للقرعة (تُنشر مع النتيجة ليتحقق منها أي عضو). يُجرى التوزيع مرة واحدة ولا يُعاد.', label: 'البذرة المعلنة للقرعة', value: S.season.lottery_seed || '', tone: 'warn', okText: 'تنفيذ القرعة والتوزيع' });
      if (!seed) return;
    } else {
      const ok = await uiConfirm({ title: 'توزيع وحدات المصيف بالأسبقية', msg: 'التوزيع يُجرى مرة واحدة ولا يُعاد. هل أنت متأكد من المتابعة؟', tone: 'warn', okText: 'تنفيذ التوزيع' });
      if (!ok) return;
    }
    sumCall(b, 'SUM_ALLOCATE', { ...sid(), seed }, r => `اتوزّع ✓ ${r.result.accepted} مقبول و${r.result.reserve} احتياطي`); });
  on('sumClose', async b => {
    const ok = await uiConfirm({ title: 'إقفال موسم المصيف', msg: 'سيتم تسجيل دعم النقابة في سجل المزايا وقيد مستحقات ملاك الوحدات محاسبياً. هل تود المتابعة؟', tone: 'warn', okText: 'إقفال الموسم' });
    if (ok) sumCall(b, 'SUM_CLOSE', sid(), r => `اتقفل ✓ — ${r.result.benefits} ميزة دعم و${r.result.owner_entries} قيد استحقاق`);
  });
  on('sumCancelAll', async b => {
    const ok = await uiConfirm({ title: 'إلغاء موسم المصيف بالكامل', msg: 'سيتم إلغاء الموسم ورد كافة المبالغ المحصّلة بالكامل. هل أنت متأكد؟', tone: 'bad', okText: 'إلغاء الموسم' });
    if (ok) sumCall(b, 'SUM_SET_STATUS', { ...sid(), status: 'ملغى' }, () => 'اتلغى الموسم');
  });
  on('sumPay', async b => {
    const amt = await uiPrompt({ title: 'تحصيل اشتراك المصيف', msg: 'أدخل المبلغ المحصّل لإصدار سند قبض رسمي:', label: 'المبلغ المحصّل', kind: 'amount', value: b.dataset.rest, okText: 'تحصيل وإصدار إيصال' });
    if (!amt) return;
    sumCall(b, 'SUM_PAY', { applicationId: b.dataset.id, amount: amt }, r => 'اتحصّل — إيصال ' + r.receipt_no);
  });
  on('sumApol', async b => {
    const reason = await uiPrompt({ title: 'تسجيل اعتذار عضو عن المصيف', msg: 'أدخل سبب الاعتذار لحساب المردود وتصعيد الاحتياطي:', label: 'سبب الاعتذار (إجباري)', tone: 'warn', okText: 'تسجيل الاعتذار' });
    if (!reason) return;
    sumCall(b, 'SUM_APOLOGIZE', { applicationId: b.dataset.id, reason }, r => +r.refund ? 'اتسجل — مردود ' + r.refund : 'اتسجل الاعتذار');
  });
  on('sumHand', b => { const k = b.dataset.k;
    openModal(`<h3>محضر ${k} الوحدة</h3><form id="hof"><label class="f"><span>حالة الوحدة</span><textarea class="input" name="condition" rows="2" placeholder="سليمة / ملاحظات العفش والأجهزة"></textarea></label>
      ${k === 'استلام' ? '<label class="f"><span>قيمة التلفيات (تُخصم من التأمين)</span><input class="input" name="damages" inputmode="decimal" value="0"></label>' : '<div class="muted">هيتحصّل التأمين بإيصال ويُرد عند الاستلام.</div>'}
      <label class="f"><span>ملاحظات</span><input class="input" name="notes"></label>
      <div id="ferr"></div><div class="acts"><button class="btn" type="submit">تسجيل</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`, () => {
      $('#modal [data-close]').onclick = closeModal;
      $('#hof').onsubmit = async e => { e.preventDefault();
        const r = await busy(e.target.querySelector('[type=submit]'), () => call('SUM_HANDOVER', { applicationId: b.dataset.id, kind: k, ...formData(e.target) }));
        if (!r.success) { $('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
        closeModal(); const x = r.result;
        toast(k === 'تسليم' ? (+x.deposit ? `اتسلّمت — تأمين ${x.deposit} إيصال ${x.receipt_no}` : 'اتسلّمت ✓') : `اتسلّمت — خصم ${x.deducted} ورد ${x.returned}${+x.uncovered ? ' · غير مغطى ' + x.uncovered : ''}`); render(); };
    }); });
  on('grtRepPrint', () => printDoc(grantsRegisterReportHTML(S.grtList)));
  app.querySelectorAll('form[data-docs]').forEach(f => f.onsubmit = e => { e.preventDefault();
    const g = S.grtList.find(x => x.id === f.dataset.docs);
    const docs = g.docs.map((d, i) => ({ ...d, received: f.querySelector(`[name=d${i}]`).checked }));
    grtDo(f.querySelector('button'), 'GRT_REVIEW', { requestId: g.id, docs }, 'اتحفظت المراجعة ✓'); });
  on('grtApprove', async b => { await loadDecs();
    openModal(`<h3>اعتماد المنحة</h3><form id="gdf"><label class="f"><span>المبلغ</span><input class="input" name="amount" inputmode="decimal" value="${esc(b.dataset.amt)}"></label>
      <label class="f"><span>استثناء: موافقة رئيس المجلس (لو المبلغ غير المقرر)</span><input class="input" name="exception_note" placeholder="مثلاً: موافقة رئيس المجلس بتاريخ …"></label>
      <label class="f"><span>أو قرار المجلس</span><select class="input" name="decision_id"><option value="">—</option>${(S.decOpts || []).map(d => `<option value="${d.id}">${esc(d.decision_no)} — ${esc(d.text.slice(0, 50))}</option>`).join('')}</select></label>
      <div id="ferr"></div><div class="acts"><button class="btn" type="submit">اعتماد</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`, () => {
      $('#modal [data-close]').onclick = closeModal;
      $('#gdf').onsubmit = async e => { e.preventDefault();
        const r = await busy(e.target.querySelector('[type=submit]'), () => call('GRT_DECIDE', { requestId: b.dataset.id, approve: true, ...formData(e.target) }));
        if (!r.success) { $('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
        closeModal(); toast('اتعتمد ✓ — جاهز للصرف من أمين الصندوق'); render(); }; }); });
  on('grtReject', async b => {
    const reason = await uiPrompt({ title: 'رفض طلب المنحة الاجتماعية', msg: 'أدخل سبب رفض الطلب ليُثبت في سجل العضو:', label: 'سبب الرفض (إجباري)', tone: 'bad', okText: 'تأكيد الرفض' });
    if (!reason) return;
    grtDo(b, 'GRT_DECIDE', { requestId: b.dataset.id, approve: false, reason }, 'اترفض');
  });
  const openGrantChequeModal = async gid => {
    const g = [...(S.grtList || []), ...((S.payReqs && S.payReqs.approvedGrants) || [])].find(x => x.id === gid);
    if (!g) return;
    let nextNo = S.payReqs && S.payReqs.nextChequeNo;
    if (!nextNo) { const nx = await call('FIN_NEXT_CHEQUE'); if (nx.success) nextNo = nx.next_no; }
    openModal(issueChequeModalHTML({
      refNo: g.req_no, payee: g.person?.full_name || g.subject_name || '—', amount: g.amount,
      debitLabel: `${g.expense_account || '5200'} — ${g.type_name}`, nextNo, allowDecision: false
    }), m => {
      m.querySelector('[data-close]').onclick = closeModal;
      m.querySelector('#ichqf').onsubmit = async e => {
        e.preventDefault();
        const d = formData(e.target);
        const r = await busy(e.target.querySelector('[type=submit]'), () => call('GRT_PAY', { requestId: g.id, cheque_no: d.cheque_no, date: d.date }));
        if (!r.success) { m.querySelector('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
        closeModal();
        const cid = r.request && r.request.cheque && r.request.cheque.id;
        toast('اتستخرج الشيك واترحّل القيد واتسجّل في المزايا ✓');
        if (cid) location.hash = '#/cheque/' + cid; else render();
      };
    });
  };
  on('grtPay', b => openGrantChequeModal(b.dataset.id));
  app.querySelectorAll('[data-grtissue]').forEach(b => b.onclick = () => openGrantChequeModal(b.dataset.grtissue));
  const openStaffGrantModal = async () => {
    if (!S.grtTypes) { const r = await call('GRT_TYPES'); if (r.success) S.grtTypes = r.items; }
    await loadDecs();
    openModal(staffGrantForm(), m => {
      m.querySelector('[data-close]').onclick = closeModal;
      const f = m.querySelector('#sgf'), qIn = m.querySelector('#sgMemQ'), lst = m.querySelector('#sgMemList');
      const pidIn = m.querySelector('#sgPid'), jobIn = m.querySelector('#sgJob'), picked = m.querySelector('#sgPicked');
      const whoSel = m.querySelector('#sgWho'), otherBox = m.querySelector('#sgOther');
      const typeSel = m.querySelector('#sgType'), docsBoxEl = m.querySelector('#sgDocsBox'), rateHint = m.querySelector('#sgRateHint');
      let curMem = null, tmr = null;
      const renderMemCard = mem => {
        curMem = mem;
        if (!mem) { pidIn.value = ''; jobIn.value = ''; picked.innerHTML = ''; return; }
        pidIn.value = mem.id; jobIn.value = mem.job_id || '';
        picked.innerHTML = `<div class="mpicked">
          <div><b>👤 ${ppName(mem.id, mem.full_name)}</b> <small class="muted">(${esc(mem.job_id || 'بدون رقم وظيفي')})</small>
            <div class="muted">${esc(mem.workplace || '—')} · ${esc(mem.union_org || '—')} · ${esc(mem.member_state || '—')}</div></div>
          <span class="pill ${mem.eligible ? 'ok' : 'bad'}">${mem.eligible ? '✓ مستحق للمنح' : '⚠️ غير مستحق حالياً'}</span>
        </div>`;
        const famOpts = (mem.family || []).map(fm => `<option value="${fm.id}" data-rel="${esc(fm.relation)}">${esc(fm.full_name)} (${esc(fm.relation)})</option>`).join('');
        whoSel.innerHTML = `<option value="self">العضو نفسه / وفاة العضو (${esc(mem.full_name)})</option>${famOpts}<option value="other">فرد أسرة آخر (إدخال يدوي)</option>`;
        syncGrantUI();
      };
      const syncGrantUI = () => {
        const t = (S.grtTypes || []).find(x => x.code === typeSel.value);
        otherBox.hidden = whoSel.value !== 'other';
        let rel = 'العضو';
        if (whoSel.value === 'other') rel = f.subject_relation.value;
        else if (whoSel.value !== 'self') rel = whoSel.selectedOptions[0]?.dataset.rel || '';
        let amt = t ? t.amount : null;
        if (t && Array.isArray(t.rates) && t.rates.length) {
          const rMatch = t.rates.find(rt => rt.relation === rel) || t.rates.find(rt => !rt.relation);
          if (rMatch) amt = rMatch.amount;
        }
        rateHint.textContent = amt ? `الفئة المقررة: ${Number(amt).toLocaleString('ar-EG', { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: false })}` : 'يحدده المجلس';
        if (!t) { docsBoxEl.innerHTML = ''; return; }
        grtReqDocs(t.code, rel, pidIn.value).then(docs => {
          docsBoxEl.innerHTML = `<div class="grt-guide"><b>📋 تعليمات المستندات المطلوبة${t.deadline_days ? ` <small>(خلال ${numAr(t.deadline_days)} يوماً من الواقعة)</small>` : ''}</b>
            <div class="muted" style="font-size:12px;margin:2px 0 4px">ألغِ علامة أي مستند لم يُستلم بعد:</div>
            ${docs.map(dn => `<label class="row" style="gap:8px;padding:4px 0;cursor:pointer"><input type="checkbox" data-sgdoc="${esc(dn)}" checked> <span>${esc(dn)}</span></label>`).join('')}</div>`;
        });
      };
      qIn.oninput = () => {
        clearTimeout(tmr);
        const q = qIn.value.trim();
        if (q.length < 2) { lst.hidden = true; return; }
        tmr = setTimeout(async () => {
          const r = await call('FIN_MEMBER_LOOKUP', { q, date: f.event_date.value });
          const items = (r.success && r.items) || [];
          if (!items.length) { lst.innerHTML = '<div class="mlookup-item"><small>لا يوجد عضو مطابق</small></div>'; lst.hidden = false; return; }
          lst.innerHTML = items.map((x, idx) => `<div class="mlookup-item" data-midx="${idx}">
            <b${gridPP(x)}>${esc(x.full_name)}</b> <span class="pill ${x.eligible ? 'ok' : 'warn'}" style="float:left">${x.eligible ? 'مستحق' : esc(x.union_org || 'غير مستحق')}</span>
            <small>رقم وظيفي: ${esc(x.job_id || '—')} · ${esc(x.workplace || '—')} · أسرة مسجّلة: ${numAr((x.family || []).length)}</small>
          </div>`).join('');
          lst.hidden = false;
          lst.querySelectorAll('[data-midx]').forEach(el => el.onclick = () => {
            const pickedMem = items[+el.dataset.midx];
            qIn.value = pickedMem.full_name;
            lst.hidden = true;
            renderMemCard(pickedMem);
          });
        }, 220);
      };
      f.event_date.addEventListener('change', async () => {
        if (curMem && curMem.job_id) {
          const r = await call('FIN_MEMBER_LOOKUP', { q: curMem.job_id, date: f.event_date.value });
          const hit = (r.items || []).find(x => x.id === curMem.id);
          if (hit) renderMemCard(hit);
        }
      });
      typeSel.onchange = syncGrantUI;
      whoSel.onchange = syncGrantUI;
      f.subject_relation.onchange = syncGrantUI;
      const expChk = m.querySelector('#sgExpress'), expBox = m.querySelector('#sgExpressBox'), subBtn = m.querySelector('#sgSubmitBtn'), chqNoIn = m.querySelector('#sgChqNo');
      if (expChk && expBox) {
        expChk.onchange = async () => {
          expBox.hidden = !expChk.checked;
          if (subBtn) subBtn.textContent = expChk.checked ? '⚡ إنشاء واعتماد وإصدار الشيك الآن' : '📥 تسجيل طلب استخراج المنحة';
          if (expChk.checked && chqNoIn && !chqNoIn.value) {
            const br = await call('BANK_BOOKS');
            const actBk = br.success && (br.items || []).find(b => b.status === 'نشط' && b.next_no);
            if (actBk) chqNoIn.value = actBk.next_no;
          }
        };
      }
      syncGrantUI();
      f.onsubmit = async e => {
        e.preventDefault();
        if (!pidIn.value && !qIn.value.trim()) {
          m.querySelector('#ferr').innerHTML = '<div class="alert bad">اختر العضو أولاً من مربع البحث بالاسم أو الرقم الوظيفي.</div>';
          return;
        }
        const d = formData(f);
        const isExp = !!(expChk && expChk.checked);
        if (isExp && !String(d.cheque_no || '').trim()) {
          m.querySelector('#ferr').innerHTML = '<div class="alert bad">أدخل رقم الشيك البنكي لإتمام الصرف الفوري.</div>';
          return;
        }
        const docs = [...f.querySelectorAll('[data-sgdoc]')].map(ch => ({ name: ch.dataset.sgdoc, received: ch.checked }));
        const payload = {
          personId: pidIn.value || undefined,
          jobId: !pidIn.value ? qIn.value.trim() : undefined,
          type: d.type,
          event_date: d.event_date,
          decision_id: d.decision_id || undefined,
          notes: d.notes || undefined,
          staff_verified: isExp ? true : f.staff_verified.checked,
          docs
        };
        if (d.who === 'self') payload.subject_relation = 'العضو';
        else if (d.who === 'other') { payload.subject_name = d.subject_name; payload.subject_relation = d.subject_relation; }
        else payload.family_member_id = d.who;

        const btn = f.querySelector('[type=submit]');
        const r = await busy(btn, async () => {
          if (!isExp) return call('GRT_APPLY', payload);
          // الصرف الفوري: عملية واحدة على الخادم (إنشاء ← اعتماد ← شيك) تُرجع كل شيء إن فشلت أي خطوة
          const xp = { ...payload, cheque_no: d.cheque_no, pay_date: d.pay_date || undefined };
          if (String(d.override_amount || '').trim()) { xp.amount = d.override_amount; xp.exception_note = d.exception_note || 'موافقة الإدارة'; }
          const rx = await call('GRT_EXPRESS', xp);
          if (!rx.success) return rx;
          return { success: true, express: true, request: rx.request, cheque_id: rx.cheque_id || (rx.request && rx.request.cheque_id) };
        });
        if (!r.success) { m.querySelector('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }

        if (r.express) {
          const g = r.request, cid = r.cheque_id || (g && g.cheque && g.cheque.id);
          toast(`تم الإنشاء والاعتماد وصرف الشيك بنجاح ✓`);
          openModal(`<h3>✅ تم إنشاء واعتماد وصرف المنحة بنجاح</h3>
            <div class="alert ok" style="margin-bottom:10px">رقم الطلب: <b>${esc(g.req_no)}</b> · القيمة المصروفة: <b>${money(g.amount)}</b> · تم ترحيل القيد المحاسبي وتسجيل الميزة في سجل العضو تلقائياً.</div>
            <div style="display:grid;gap:8px">
              <button class="btn gold block" type="button" id="sgPrtReq">🖨️ طباعة طلب المنحة (استمارة العضو للتوقيع)</button>
              ${cid ? '<button class="btn block" type="button" id="sgPrtVch">🖨️ طباعة سند صرف الشيك المالي</button>' : ''}
              ${cid ? `<a class="btn sec block" href="#/cheque/${cid}" id="sgOpenChq" style="text-align:center;text-decoration:none">🧾 فتح صفحة الشيك</a>` : ''}
            </div>
            <div class="acts"><button class="btn sec" type="button" data-close>إغلاق</button></div>`, sm => {
            sm.querySelector('[data-close]').onclick = () => { closeModal(); render(); };
            const pr = sm.querySelector('#sgPrtReq');
            if (pr) pr.onclick = () => printDoc(grantRequestHTML(g));
            const pv = sm.querySelector('#sgPrtVch');
            if (pv && cid) pv.onclick = async () => {
              const cr = await busy(pv, () => call('FIN_CHEQUE', { id: cid }));
              if (!cr.success || !cr.cheque) return toast(cr.message || 'تعذر تحميل الشيك', true);
              printDoc(voucherHTML(cr.cheque));
            };
            const oc = sm.querySelector('#sgOpenChq');
            if (oc) oc.onclick = () => closeModal();
          });
          return;
        }

        closeModal();
        toast(`اتسجّل طلب المنحة ${r.request.req_no} (${r.request.status}) ✓`);
        if (location.hash.startsWith('#/grantsadmin') || location.hash.startsWith('#/payreqs')) render();
        else location.hash = '#/grantsadmin';
      };
    }, 'lg');
  };
  on('grtStaffNew', openStaffGrantModal);
  on('grtProxy', openStaffGrantModal);
  on('grtRate', async b => { await loadDecs();
    const today = todayEg();
    openModal(`<h3>⚙️ إضافة / تعديل فئة ومبلغ منحة</h3><form id="grf">
      <div class="grid2">
        <label class="f"><span>نوع المنحة</span><select class="input" name="type">${(S.grtTypes || []).map(t => `<option value="${t.code}">${esc(t.name)}</option>`).join('')}</select></label>
        <label class="f"><span>المبلغ</span><input class="input" name="amount" inputmode="decimal" required placeholder="مثال: 500 أو 1000"></label>
      </div>
      <div class="grid2">
        <label class="f"><span>الفئة / صلة القرابة</span><select class="input" name="relation"><option value="">الكل (الدرجة الأولى / الافتراضي)</option>${options(['العضو', 'زوج', 'زوجة', 'أب', 'أم', 'ابن', 'ابنة', 'عضو مجلس إدارة'], '', false)}</select></label>
        <label class="f"><span>يسري من تاريخ</span><input class="input" type="date" name="valid_from" value="${today}"></label>
      </div>
      <div class="grid2">
        <label class="f"><span>قرار المجلس (اختياري)</span><select class="input" name="decision_id"><option value="">— لائحي —</option>${(S.decOpts || []).map(d => `<option value="${d.id}">${esc(d.decision_no)}</option>`).join('')}</select></label>
        <label class="f"><span>ملاحظات / سند اللائحة</span><input class="input" name="notes" placeholder="مثال: لائحة الدورة الحالية"></label>
      </div>
      <div id="ferr"></div><div class="acts"><button class="btn gold" type="submit">💾 حفظ الفئة</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`, () => {
      $('#modal [data-close]').onclick = closeModal;
      $('#grf').onsubmit = async e => { e.preventDefault();
        const r = await busy(e.target.querySelector('[type=submit]'), () => call('GRT_SET_RATE', formData(e.target)));
        if (!r.success) { $('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
        closeModal(); toast('تم حفظ فئة المنحة ✓'); render(); }; }); });
  app.querySelectorAll('[data-grtdel]').forEach(b => b.onclick = async () => {
    const ok = await uiConfirm({ title: 'حذف فئة منحة', msg: 'هل تريد حذف هذه الفئة من جدول اللائحة؟ (لا يؤثر على المنح المصروفة سابقاً).', tone: 'bad', okText: 'حذف الفئة' });
    if (!ok) return;
    const r = await busy(b, () => call('GRT_DEL_RATE', { id: b.dataset.grtdel }));
    if (!r.success) return toast(r.message, true);
    toast('تم حذف الفئة ✓'); render();
  });
  const reloadOrders = async () => { if (S.devOffer) { const r = await call('DEV_ORDERS', { offerId: S.devOffer.id }); S.devOrders = r.success ? r.items : []; } };
  on('devOrders', async b => { S.devOffer = S.devOffers.find(o => o.id === b.dataset.id); await reloadOrders(); render(); });
  const devFormOpen = o => openModal(devOfferForm(o), () => {
    $('#modal [data-close]').onclick = closeModal;
    $('#dof').onsubmit = async e => { e.preventDefault(); const d = formData(e.target);
      const items = d.items.split('\n').map(x => x.split('|').map(y => y.trim())).filter(x => x[0]).map(x => ({ name: x[0], offer_price: x[1], market_price: x[2],
        max_months: x[3], stock: x[4], notes: x[5] }));
      const r = await busy(e.target.querySelector('[type=submit]'), () => call('DEV_SAVE', { offer: { ...d, id: o && o.id, items } }));
      if (!r.success) { $('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
      closeModal(); toast('اتحفظ ✓'); render(); }; });
  if($('#pjDash'))pjBindDash(S.pjTrip,S.pjRows);
  on('pjState', async b=>{
    if(!await uiConfirm(b.textContent+' — '+S.devOffers.find(o=>o.id===b.dataset.id).title+'؟'))return;
    await devDo(b,'DEV_PJ_STATE',{offerId:b.dataset.id,op:b.dataset.op},'تم تحديث حالة الرحلة');
  });
  NetAdmin.bind();
  on('pjNew',()=>pjEdit());
  on('pjEdit',b=>pjEdit(S.devOffers.find(o=>o.id===b.dataset.id)));
  on('pjPreview',b=>pjPreview(S.devOffers.find(o=>o.id===b.dataset.id)));
  on('devNew', () => devFormOpen(null));
  on('devEdit', b => devFormOpen(S.devOffers.find(o => o.id === b.dataset.id)));
  on('devStatus', b => devDo(b, 'DEV_SET_STATUS', { offerId: b.dataset.id, status: b.dataset.s }, 'اتغيرت الحالة ✓'));
  on('devDecide', async b => { let reason = '';
    if (b.dataset.s === 'مرفوض') {
      reason = await uiPrompt({ title: 'رفض طلب حجز جهاز / عرض', msg: 'أدخل سبب رفض الطلب:', label: 'سبب الرفض (إجباري)', tone: 'bad', okText: 'تأكيد الرفض' });
      if (!reason) return;
    }
    const r = await busy(b, () => call('DEV_DECIDE', { orderId: b.dataset.id, status: b.dataset.s, reason }));
    if (!r.success) return toast(r.message, true); toast('اتحدّث ✓'); await reloadOrders(); render(); });
  const repf = $('#repf');
  if (repf) repf.onsubmit = e => { e.preventDefault(); S.repYear = repf.year.value; render(); };
  on('repPrint', () => printDoc(comprehensiveReportHTML()));
  const printSettlementById = async id => {
    const [r] = await Promise.all([
      call('REP_SETTLEMENT', { id }),
      !S.gov?.term?.seats?.length ? call('GOV_OVERVIEW').then(g => { if (g.success) S.gov = g; }) : null,
    ]);
    if (!r.success || !r.settlement) return toast(r.message || 'تعذر تحميل بيانات التسوية', true);
    printDoc(settlementReportHTML(r.settlement));
  };
  app.querySelectorAll('[data-stlprt]').forEach(b => b.onclick = ev => { ev.stopPropagation(); printSettlementById(b.dataset.stlprt); });
  on('stlRepPick', async b => {
    const r = await busy(b, () => call('REP_SETTLEMENT', {}));
    if (!r.success) return toast(r.message, true);
    const list = r.items || [];
    if (!list.length) return uiAlert({ title: 'لا توجد تسويات مسجّلة', msg: 'لم تُسجّل أي تسوية سلفة أو عهدة حتى الآن. يمكنك إنشاء تسوية جديدة من شاشة التسويات والعُهد المفتوحة.', tone: 'warn' });
    openModal(`<h3>🧾 طباعة تقرير وكشف تسوية سلفة عهدة</h3>
      
      <form id="stlrpf">
        <label class="f"><span>سجل التسويات المسجّلة (${numAr(list.length)})</span>
          <select class="input" name="id">${list.map(s => `<option value="${s.id}">${dt(s.settle_date)} — ${esc(s.payee_name || '—')} — ${s.cheques_count > 1 ? `مجمّعة (${numAr(s.cheques_count)} شيكات: ${esc(s.cheques_nos)})` : `شيك ${esc(s.cheques_nos)}`} — مصروف ${money(s.spent)} [${esc(s.status)}]</option>`).join('')}</select>
        </label>
        <div class="acts"><button class="btn gold" type="submit">🖨️ عرض وطباعة كشف التسوية (A4)</button><button class="btn sec" type="button" data-close>إلغاء</button></div>
      </form>`, m => {
      m.querySelector('[data-close]').onclick = closeModal;
      m.querySelector('#stlrpf').onsubmit = async e => {
        e.preventDefault();
        const id = e.target.id.value;
        await busy(e.target.querySelector('[type=submit]'), () => printSettlementById(id));
      };
    });
  });
  on('opsRepOpen', () => {
    const yr = (S.rep && S.rep.year) || new Date().getFullYear();
    const defFrom = (S.finP && S.finP.from) || `${yr}-01-01`;
    const defTo = (S.finP && S.finP.to) || todayEg();
    const defAcc = location.hash.startsWith('#/ledger/1101') ? '1101' : '1102';
    openModal(`<h3>🏦 استخراج كشف حساب العمليات والشيكات</h3>
      
      <form id="opsrf">
        <label class="f"><span>نطاق الحساب المالي</span>
          <select class="input" name="account">
            <option value="1102" ${defAcc === '1102' ? 'selected' : ''}>1102 — البنك (الحساب الجاري للجنة النقابية)</option>
            <option value="1101" ${defAcc === '1101' ? 'selected' : ''}>1101 — خزينة اللجنة النقابية (النقدية بالصندوق)</option>
            <option value="ALL">مجمّع — البنك والخزينة معاً (1101 + 1102)</option>
          </select>
        </label>
        <div class="grid2">
          <label class="f"><span>من تاريخ</span><input class="input" type="date" name="from" value="${esc(defFrom)}" required></label>
          <label class="f"><span>إلى تاريخ</span><input class="input" type="date" name="to" value="${esc(defTo)}" required></label>
        </div>
        <div id="ferr"></div>
        <div class="acts"><button class="btn gold" type="submit">🖨️ استخراج الكشف الرسمي (A4)</button><button class="btn sec" type="button" data-close>إلغاء</button></div>
      </form>`, m => {
      m.querySelector('[data-close]').onclick = closeModal;
      m.querySelector('#opsrf').onsubmit = async e => {
        e.preventDefault();
        const d = formData(e.target);
        const r = await busy(e.target.querySelector('[type=submit]'), () => call('REP_OPS_STATEMENT', d));
        if (!r.success) { m.querySelector('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
        printDoc(operationsAndChequesReportHTML(r.report), { landscape: true });
      };
    });
  });
  on('gaUpdEdit', () => openModal(`<h3>🗓️ آخر تحديث لكشف الجمعية العمومية</h3><form id="gauf"><label class="f"><span>التاريخ</span><input class="input" type="date" name="date" value="${esc(S.gaUpd || todayEg())}" required></label><div id="ferr"></div>
    <div class="acts"><button class="btn gold" type="submit">💾 حفظ</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`, () => {
    $('#gauf').onsubmit = async e => { e.preventDefault();
      const r = await busy(e.target.querySelector('[type=submit]'), () => call('GA_LASTUPD_SET', { date: e.target.date.value }));
      if (!r.success) { $('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
      S.gaUpd = r.date; closeModal(); toast('اتحفظ ✓'); render(); };
  }));
  on('gaRepPrint', async b => {
    const r = await busy(b, () => call('REP_MEMBERS', { union_org: 'النقابة العامة', member_state: 'نشط' })); if (!r.success) return toast(r.message, true);
    const lu = await call('GA_LASTUPD_GET'); S.gaUpd = lu.success ? lu.date : null;
    S.gaData = (r.report && r.report.items) || []; printDoc(gaPrintHTML(), { landscape: false });
  });
  on('hubPackLog', async b => {
    const r = await busy(b, () => call('REP_PACK_LIST'));
    if (!r.success) return toast(r.message, true);
    const nm = k => (PACK_SECTIONS.find(x => x[0] === k) || [k, k])[1];
    const items = r.items || [];
    openModal(`<h3>🗂️ سجل حزم التقارير الصادرة</h3>
      <div class="gtw"><table class="bt"><thead><tr><th>رقم الحزمة</th><th>الجهة</th><th>المرسل إليها</th><th>السنة</th><th>الأقسام</th><th>أصدرها</th><th>تاريخ الإصدار</th></tr></thead><tbody>
      ${items.map(x => `<tr><td><b class="dt">${esc(x.pack_no)}</b></td><td>${esc(x.audience)}</td><td>${esc(x.addressee || '—')}</td><td class="c">${esc(x.year || '—')}</td>
        <td style="white-space:normal;font-size:12px">${PACK_SECTIONS.filter(([k]) => (x.sections || []).includes(k)).map(([k]) => esc(nm(k))).join('، ')}</td><td>${esc(x.issued_by || '')}</td><td>${dt(String(x.issued_at || '').slice(0, 10))}</td></tr>`).join('')
        || '<tr><td colspan="7" class="c">لم تصدر أي حزمة بعد</td></tr>'}</tbody></table></div>
      <div class="acts"><button class="btn sec" type="button" data-close>إغلاق</button></div>`, m => { m.querySelector('[data-close]').onclick = closeModal; });
  });
  on('hubPack', () => {
    const yr = (S.rep && S.rep.year) || new Date().getFullYear();
    const aud = Object.keys(PACK_PRESETS);
    openModal(`<h3>📦 حزمة التقارير حسب الجهة</h3>
      <form id="packf">
        <div class="grid2">
          <label class="f"><span>الجهة</span><select class="input" name="audience" id="packAud">${aud.map(a => `<option>${esc(a)}</option>`).join('')}<option>مخصص</option></select></label>
          <label class="f"><span>السنة المالية</span><input class="input" name="year" inputmode="numeric" value="${esc(yr)}" required></label>
        </div>
        <label class="f"><span>اسم الجهة المرسل إليها (اختياري)</span><input class="input" name="addressee" placeholder="مثال: مديرية القوى العاملة بالدقهلية"></label>
        <div class="f"><span>الأقسام</span><div class="pack-secs">${PACK_SECTIONS.map(([k, t]) => `<label><input type="checkbox" name="sec" value="${k}"> ${esc(t)}</label>`).join('')}</div></div>
        <label class="f"><span>ملاحظات الغلاف (اختياري)</span><input class="input" name="notes"></label>
        <div id="ferr"></div>
        <div class="acts"><button class="btn gold" type="submit">🖨️ إصدار الحزمة</button><button class="btn sec" type="button" data-close>إلغاء</button></div>
      </form>`, m => {
      const f = m.querySelector('#packf');
      const apply = () => { const pre = PACK_PRESETS[f.audience.value]; if (pre) f.querySelectorAll('[name=sec]').forEach(c => { c.checked = pre.includes(c.value); }); };
      f.audience.onchange = apply; apply();
      m.querySelector('[data-close]').onclick = closeModal;
      f.onsubmit = async e => {
        e.preventDefault();
        const secs = [...f.querySelectorAll('[name=sec]:checked')].map(c => c.value);
        const err = msg => { m.querySelector('#ferr').innerHTML = `<div class="alert bad">${esc(msg)}</div>`; };
        if (!secs.length) return err('اختر قسماً واحداً على الأقل.');
        const btn = f.querySelector('[type=submit]');
        const html = await busy(btn, async () => {
          const iss = await call('REP_PACK_ISSUE', { audience: f.audience.value, year: f.year.value, addressee: f.addressee.value, notes: f.notes.value, sections: secs });
          if (!iss.success) { err(iss.message); return null; }
          try { return await buildReportPack({ ...iss, audience: f.audience.value, year: +f.year.value, addressee: f.addressee.value, notes: f.notes.value, order: secs }); }
          catch (x) { err('تعذّر تجهيز قسم: ' + x.message); return null; }
        });
        if (html) { closeModal(); printDoc(html); }
      };
    });
  });
  on('hubFsPrint', async b => {
    const yr = (S.rep && S.rep.year) || new Date().getFullYear();
    const [t, a] = await busy(b, () => Promise.all([
      call('FIN_TRIAL_BALANCE', { from: `${yr}-01-01`, to: S.rep && S.rep.year ? `${yr}-12-31` : todayEg() }),
      S.accts ? null : call('FIN_ACCOUNTS')
    ]));
    if (!t.success) return toast(t.message, true);
    S.trial = t; if (a && a.success) S.accts = a.items;
    printDoc(financialStatementsReportHTML(t));
  });
  on('hubTbPrint', async b => {
    const yr = (S.rep && S.rep.year) || new Date().getFullYear();
    const t = await busy(b, () => call('FIN_TRIAL_BALANCE', { from: `${yr}-01-01`, to: S.rep && S.rep.year ? `${yr}-12-31` : todayEg() }));
    if (!t.success) return toast(t.message, true);
    S.trial = t; printDoc(trialBalanceReportHTML(t));
  });
  on('hubBudPrint', async b => {
    const yr = (S.rep && S.rep.year) || new Date().getFullYear();
    const r = await busy(b, () => call('REP_BUDGET', { year: String(yr) }));
    if (!r.success) return toast(r.message, true);
    S.bud = r.report; printDoc(budgetReportHTML(r.report));
  });
  on('hubBankPrint', async b => {
    const r = await busy(b, () => call('BANK_RECON', {}));
    if (!r.success) return toast(r.message, true);
    S.recon = r.recon; printDoc(bankReconReportHTML(r.recon));
  });
  on('hubTripPick', async b => {
    const r = await busy(b, () => call('ACT_LIST', { all: true }));
    if (!r.success) return toast(r.message, true);
    const acts = r.items || [];
    if (!acts.length) return uiAlert({ title: 'لا توجد رحلات أو أنشطة مسجّلة', msg: 'لم يُسجّل أي نشاط أو رحلة بعد. يمكنك إضافة رحلة جديدة من قسم الأنشطة والرحلات.', tone: 'warn' });
    openModal(`<h3>🚌 استخراج كشوف حجز الرحلات والمشتركين والدفع</h3>
      
      <form id="trprpf">
        <label class="f"><span>الرحلة / النشاط (${numAr(acts.length)})</span>
          <select class="input" name="id">${acts.map(a => `<option value="${a.id}">${esc(a.title)} — ${dt(a.start_date)} (${esc(a.status)})</option>`).join('')}</select>
        </label>
        <label class="f"><span>نوع الكشف المطلوب</span>
          <select class="input" name="mode">
            <option value="full">🎫 الكشف الشامل للمشتركين والتحصيل المالي وأرقام الإيصالات</option>
            <option value="bus">🚌 كشف تسكين مقاعد الأتوبيس وتفقد المشرف (ذهاباً وعودةً)</option>
            <option value="unpaid">⚠️ كشف متابعة تحصيل المبالغ المتأخرة قبل الرحلة</option>
          </select>
        </label>
        <div id="ferr"></div>
        <div class="acts"><button class="btn gold" type="submit">🖨️ عرض وطباعة الكشف (A4)</button><button class="btn sec" type="button" data-close>إلغاء</button></div>
      </form>`, m => {
      m.querySelector('[data-close]').onclick = closeModal;
      m.querySelector('#trprpf').onsubmit = async e => {
        e.preventDefault();
        const d = formData(e.target);
        const [ga, bk] = await busy(e.target.querySelector('[type=submit]'), () => Promise.all([
          call('ACT_GET', { id: d.id }),
          call('ACT_BOOKINGS', { activityId: d.id })
        ]));
        if (!ga.success || !bk.success) { m.querySelector('#ferr').innerHTML = `<div class="alert bad">${esc((!ga.success ? ga.message : bk.message) || 'تعذر التحميل')}</div>`; return; }
        printDoc(tripManifestReportHTML(ga.activity, bk.items, bk.summary, d.mode));
      };
    });
  });
  on('hubGrtPrint', async b => {
    const r = await busy(b, () => call('GRT_LIST', {}));
    if (!r.success) return toast(r.message, true);
    S.grtList = r.items; printDoc(grantsRegisterReportHTML(r.items));
  });
  on('hubDecPrint', async b => {
    const r = await busy(b, () => call('GOV_LIST_DECISIONS', {}));
    if (!r.success) return toast(r.message, true);
    S.decisions = r.items; S.decSummary = r.summary || {}; printDoc(decisionsExecReportHTML(r.items, r.summary));
  });
  on('hubBenPrint', async b => {
    const r = await busy(b, () => call('BEN_REPORT', { year: (S.rep && S.rep.year) || undefined }));
    if (!r.success) return toast(r.message, true);
    S.benRep = r.report; printDoc(benefitsSummaryReportHTML(r.report));
  });
  on('hubAdvPrint', async b => {
    const r = await busy(b, () => call('FIN_SETTLEMENTS'));
    if (!r.success) return toast(r.message, true);
    S.openAdv = r.open; printDoc(openAdvancesReportHTML(r.open || []));
  });
  const byf = $('#byf');
  if (byf) byf.onsubmit = e => { e.preventDefault(); S.benYear = formData(byf).year; gridPage0(); render(); };
  on('benRepPrint', () => printDoc(benefitsSummaryReportHTML()));
  on('benCat', b => benCatOpen(b.dataset.k, b.dataset.c));
  on('meetConfirm', async b => {
    const m = S.meeting; if (!m || !confirm(`تأكيد انعقاد الاجتماع رقم ${m.meeting_no} (${fmtDate(m.meeting_date)})؟\nسيظهر بدل الجلسة بعدها في سجل المزايا وكشوف البدلات.`)) return;
    const r = await busy(b, () => call('GOV_CONFIRM_MEETING', { id: m.id })); if (!r.success) return toast(r.message, true);
    S.meeting = r.meeting || S.meeting; S.gov = null; toast(`تم تأكيد انعقاد الاجتماع ✓${+r.activated ? ' — فُعّل بدل ' + numAr(r.activated) + ' عضو في سجل المزايا' : ''}`); render(); });
  on('benRepXls', () => { const r = S.benRep || {};
    xlsxDownload('benefits-report', 'تقرير المزايا', ['البند', 'النوع', 'عدد المستفيدين', 'الإجمالي'],
      (r.byCategory || []).map(c => [c.category, c.kind, +c.people || 0, +c.total || 0]), 'تقرير مزايا النقابة' + (r.year ? ' — ' + r.year : '')); });
  const paintChqs = () => { app.innerHTML = shell('المالية', chequesView()); bindPage(); enhanceUI(app); };
  on('chqReorderOn', () => {
    const f = S.chqF || {};
    if (f.q || f.purpose || f.status) return toast('الرجاء إلغاء البحث/الفلتر أولاً (عرض كل الشيكات) قبل الترتيب اليدوي', true);
    if (S.grid && S.grid.chq) { S.grid.chq.sort = null; S.grid.chq.q = ''; }
    S.chqOrderIds = sortCheques(S.cheques).map(c => c.id);
    S.chqReorder = true;
    paintChqs();
  });
  on('chqReorderCancel', () => { S.chqReorder = false; S.chqOrderIds = null; paintChqs(); });
  on('chqReorderSave', async b => {
    if (!S.chqOrderIds || !S.chqOrderIds.length) return;
    const r = await busy(b, () => call('BANK_CHQ_REORDER', { ids: S.chqOrderIds }));
    if (!r.success) return toast(r.message || 'تعذر حفظ الترتيب', true);
    const pos = new Map(S.chqOrderIds.map((id, i) => [id, i + 1]));
    (S.cheques || []).forEach(c => { if (pos.has(c.id)) c.sort_order = pos.get(c.id); });
    S.chqReorder = false; S.chqOrderIds = null;
    toast('تم تأكيد وحفظ الترتيب اليدوي ✓');
    paintChqs();
  });
  on('chqReorderReset', async b => {
    const ok = await uiConfirm({
      title: 'إعادة الترتيب التلقائي',
      msg: 'سيتم إلغاء الترتيب اليدوي المحفوظ والعودة للترتيب التلقائي (تاريخ الصرف ثم تاريخ الشيك ثم رقم الشيك). هل تود المتابعة؟',
      okText: 'إعادة الترتيب التلقائي'
    });
    if (!ok) return;
    const r = await busy(b, () => call('BANK_CHQ_REORDER', { reset: true }));
    if (!r.success) return toast(r.message || 'تعذر إعادة الترتيب', true);
    (S.cheques || []).forEach(c => { c.sort_order = null; });
    S.chqReorder = false; S.chqOrderIds = null;
    toast('تمت العودة للترتيب التلقائي ✓');
    paintChqs();
  });
  app.querySelectorAll('[data-chq]').forEach(li => li.onclick = () => { if (S.chqReorder) return; location.hash = '#/cheque/' + li.dataset.chq; });
  // إجراءات سريعة على الشيك من نفس الجدول: تعديل تاريخ الصرف · لم يُصرف · إلغاء الشيك
  app.querySelectorAll('[data-chqq]').forEach(b => b.onclick = ev => { ev.stopPropagation();
    const c = (S.cheques || []).find(x => x.id === b.dataset.chqq); if (!c) return;
    const canVoid = can('treasury.cheque.issue') && c.status === 'صادر';
    openModal(`<h3>⚙️ شيك ${esc(c.cheque_no || 'بدون رقم')} — ${esc(c.payee_name)}</h3>
      <div class="muted" style="margin-bottom:8px">صادر ${dt(c.issue_date)} · ${money(c.amount)} · ${c.cleared_date ? 'منصرف ' + dt(c.cleared_date) : 'لم يُصرف بعد'}</div>
      <label class="f"><span>تاريخ الصرف من البنك</span><input class="input" type="date" id="cqDate" value="${esc(c.cleared_date || todayEg())}" min="${esc(c.issue_date)}"></label>
      <div class="acts" style="flex-wrap:wrap">
        <button class="btn" id="cqSave">💾 ${c.cleared_date ? 'تعديل تاريخ الصرف' : 'تأكيد الصرف بهذا التاريخ'}</button>
        ${can('users.manage') || can('treasury.cheque.issue') ? '<button class="btn gold" id="cqFullEd">✏️ تعديل الشيك</button>' : ''}
        ${c.cleared_date ? '<button class="btn sec" id="cqUn">↩️ لم يُصرف</button>' : ''}
        ${canVoid ? '<button class="btn bad" id="cqVoid">✗ إلغاء الشيك</button>' : ''}
        <button class="btn sec" data-close>إغلاق</button></div>
      ${canVoid && c.cleared_date ? '<div class="muted" style="font-size:12px;margin-top:6px">لإلغاء شيك منصرف: اضغط «لم يُصرف» أولاً.</div>' : ''}`, m => {
      const done = (msg, patch) => { Object.assign(c, patch); closeModal(); toast(msg); render(); };
      m.querySelector('[data-close]').onclick = closeModal;
      m.querySelector('#cqSave').onclick = async () => { const d = m.querySelector('#cqDate').value; if (!d) return toast('حدد التاريخ', true);
        const r = await call('BANK_CLEAR', { kind: 'cheque', ids: [c.id], date: d }); if (!r.success || !r.updated) return toast(r.message || 'تاريخ الصرف قبل تاريخ الإصدار', true); done('اتحفظ تاريخ الصرف ✓', { cleared_date: d }); };
      const fe = m.querySelector('#cqFullEd'); if (fe) fe.onclick = () => openChequeEditModal(c);
      const un = m.querySelector('#cqUn'); if (un) un.onclick = async () => {
        const r = await call('BANK_CLEAR', { kind: 'cheque', ids: [c.id], date: '' }); if (!r.success) return toast(r.message, true); done('اتعلّم «لم يُصرف» ✓', { cleared_date: null }); };
      const vd = m.querySelector('#cqVoid'); if (vd) vd.onclick = async () => {
        if (c.cleared_date) return toast('الشيك منصرف — اضغط «لم يُصرف» أولاً', true);
        const reason = await uiPrompt({ title: 'إلغاء الشيك', msg: 'سيُنشأ قيد عكسي يعيد المبلغ للبنك، وتُلغى أي ميزة عنه، ويعود الطلب المرتبط «معتمد».', label: 'سبب الإلغاء', tone: 'bad', okText: 'تأكيد الإلغاء' });
        if (!reason) return;
        const r = await call('BANK_VOID', { id: c.id, reason }); if (!r.success) return toast(r.message, true); done('اتلغى الشيك ✓', { status: 'ملغى' }); };
    });
  });
  app.querySelectorAll('[data-ledger]').forEach(li => li.onclick = () => { location.hash = '#/ledger/' + li.dataset.ledger; });
  app.querySelectorAll('[data-entry]').forEach(li => li.onclick = async ev => { ev.stopPropagation();
    if (S.ldgReorder) return;
    const r = await call('FIN_ENTRY', { id: li.dataset.entry }); if (!r.success || !r.entry) return toast(r.message || 'غير موجود', true);
    openModal(entryModal(r.entry), () => { loadDocBoxes();
      $('#modal [data-close]').onclick = closeModal;
      const ec = $('#modal [data-act=editEntryChq]');
      if (ec) ec.onclick = async () => {
        const cr = await call('BANK_CHQ_BY_ENTRY', { entry_id: r.entry.id });
        if (!cr.success || !cr.cheque) return toast(cr.message || 'تأكد من تطبيق الترحيل 91 في Supabase', true);
        openChequeEditModal(cr.cheque);
      };
      const erEd = $('#modal [data-act=editEntryRcpt]');
      if (erEd) erEd.onclick = async () => {
        const rr = await call('BANK_RCPT_BY_ENTRY', { entry_id: r.entry.id });
        if (!rr.success || !rr.receipt) return toast(rr.message || 'لا يوجد سند مرتبط بهذا القيد (أو لم يُطبّق الترحيل 93)', true);
        openReceiptEditModal(rr.receipt);
      };
      const erDel = $('#modal [data-act=delEntryRcpt]');
      if (erDel) erDel.onclick = async () => {
        const rr = await call('BANK_RCPT_BY_ENTRY', { entry_id: r.entry.id });
        if (!rr.success || !rr.receipt) return toast(rr.message || 'لا يوجد سند مرتبط بهذا القيد (أو لم يُطبّق الترحيل 93)', true);
        confirmDeleteReceipt(rr.receipt);
      };
      const rv = $('#modal [data-act=revEntry]');
      if (rv) rv.onclick = async () => {
        const reason = await uiPrompt({ title: 'إنشاء قيد عكسي للقيد المحاسبي', msg: `سيتم إنشاء قيد عكسي لإلغاء أثر القيد رقم (${r.entry.entry_no}) مع حفظ القيدين في سجل التدقيق:`, label: 'سبب القيد العكسي (إجباري)', tone: 'bad', okText: 'إنشاء القيد العكسي' });
        if (!reason) return;
        const x = await busy(rv, () => call('FIN_REVERSE', { id: r.entry.id, reason }));
        if (!x.success) return toast(x.message, true); closeModal(); toast('اتعمل قيد عكسي ✓'); render(); };
    }); });
  const pf = $('#pf');
  if (pf) pf.onsubmit = e => { e.preventDefault(); S.finP = formData(pf); render(); };
  const cf = $('#cf');
  if (cf) cf.onsubmit = e => { e.preventDefault(); S.chqF = formData(cf); render(); };
  app.querySelectorAll('[data-entsrc]').forEach(b => b.onclick = () => { S.entF = { ...(S.entF || {}), src: b.dataset.entsrc }; render(); });
  const ef = $('#ef');
  if (ef) ef.onsubmit = e => { e.preventDefault(); S.entF = formData(ef); render(); };
  const finForm = (html, id, build, action, msg, after, cls = '') => openModal(html, () => {
    $('#modal [data-close]').onclick = closeModal;
    $(id).onsubmit = async e => { e.preventDefault();
      const r = await busy(e.target.querySelector('[type=submit]'), () => call(action, build(e.target)));
      if (!r.success) { $('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
      closeModal(); toast(msg); after ? after(r) : render(); };
  }, cls);
  const ensureFinMeta = async () => {
    await Promise.all([
      !S.accounts ? call('FIN_ACCOUNTS').then(r => { S.accounts = r.success ? r.items : []; }) : null,
      !S.partyNames ? call('POL_PARTIES').then(r => { S.partyNames = r.success ? r.items.filter(x => x.active).map(x => x.name) : []; }) : null,
      !S.decOpts ? call('GOV_LIST_DECISIONS').then(r => { S.decOpts = r.success ? r.items.filter(d => ['صرف', 'دعم نشاط', 'منحة', 'إعفاء'].includes(d.category)) : []; }) : null,
    ]);
  };
  on('chqNew', async () => {
    const [, nx] = await Promise.all([ensureFinMeta(), call('FIN_NEXT_CHEQUE')]);
    finForm(chequeForm(nx && nx.success ? nx.next_no : ''), '#chf', f => formData(f), 'FIN_ISSUE_CHEQUE', 'اتصرف الشيك واترحّل القيد ✓', r => { location.hash = '#/cheque/' + r.id; }, 'lg');
    const f = $('#chf'), chk = async () => {
      if (!f || !f.isConnected) return;
      const d = formData(f), pm = f.querySelector('#polMsg');
      if (!d.expense_account || !+d.amount || f.purpose.value === 'عهدة') { if (pm) pm.innerHTML = ''; return; }
      const r = await call('POL_CHECK', { account: d.expense_account, amount: +d.amount, date: d.date, hasDecision: !!d.decision_id });
      if (pm && pm.isConnected) pm.innerHTML = r.success && r.message ? `<div class="alert warn">📜 ${esc(r.message)}</div>` : '';
    };
    ['amount', 'expense_account', 'decision_id', 'date', 'purpose'].forEach(n => { if (f[n]) f[n].addEventListener('change', chk); });
    const sync = () => { if ($('#chAcc')) $('#chAcc').style.display = $('#chPurpose').value === 'عهدة' ? 'none' : ''; chkCust(); };
    const chkCust = async () => {
      if (!f || !f.isConnected) return;
      const box = f.querySelector('#chqCustAlert');
      const nm = (f.payee_name && f.payee_name.value || '').trim();
      if (!box || f.purpose.value !== 'عهدة' || nm.length < 3) { if (box) box.innerHTML = ''; return; }
      const r = await call('FIN_CUSTODIAN_ALERT', { name: nm });
      if (!box.isConnected) return;
      if (r.success && r.count > 0) {
        box.innerHTML = `<div class="alert ${r.overdue_count > 0 ? 'bad' : 'warn'}" style="margin-bottom:8px">⚠️ <b>تنبيه عُهد مفتوحة على «${esc(nm)}»:</b> يوجد لديه <b>${numAr(r.count)}</b> عهدة مفتوحة بإجمالي <b>${money(r.total)}</b>${r.overdue_count > 0 ? ` — منها <b>${numAr(r.overdue_count)} عهدة متأخرة (+30 يوم) بقيمة ${money(r.overdue_total)}</b>` : ''}. يُنصح بتسوية العهدة السابقة أو تجميعها.</div>`;
      } else box.innerHTML = '';
    };
    if (f.payee_name) f.payee_name.addEventListener('blur', chkCust);
    sync(); $('#chPurpose').onchange = sync;
  });
  app.querySelectorAll('[data-payf]').forEach(b => b.onclick = () => { S.payF = { ...(S.payF || {}), status: b.dataset.payf || undefined }; render(); });
  const prf = $('#prf');
  if (prf) prf.onsubmit = e => { e.preventDefault(); S.payF = { ...(S.payF || {}), q: formData(prf).q || undefined }; render(); };
  on('payReqNew', async () => {
    await ensureFinMeta();
    openModal(payReqForm(), m => {
      m.querySelector('[data-close]').onclick = closeModal;
      const f = m.querySelector('#prqf'), purp = m.querySelector('#prqPurpose'), stlWrap = m.querySelector('#prqSettleWrap'), stlCb = m.querySelector('#prqSettle'), accWrap = m.querySelector('#prqAcc');
      const qIn = m.querySelector('#prqMemQ'), lst = m.querySelector('#prqMemList'), pidIn = m.querySelector('#prqPid'), payeeIn = m.querySelector('#prqPayee'), picked = m.querySelector('#prqPicked');
      let tmr = null;
      const syncCustody = () => {
        stlWrap.hidden = purp.value !== 'دعم نشاط';
        if (purp.value !== 'دعم نشاط') stlCb.checked = false;
        const isCustody = purp.value === 'عهدة' || (purp.value === 'دعم نشاط' && stlCb.checked);
        accWrap.style.display = isCustody ? 'none' : '';
        chkPol();
      };
      const chkPol = async () => {
        if (!f.isConnected) return;
        const d = formData(f), pm = m.querySelector('#polMsg');
        const isCustody = purp.value === 'عهدة' || (purp.value === 'دعم نشاط' && stlCb.checked);
        if (isCustody || !d.expense_account || !+d.amount) { if (pm) pm.innerHTML = ''; return; }
        const r = await call('POL_CHECK', { account: d.expense_account, amount: +d.amount, date: d.date, hasDecision: !!d.decision_id });
        if (pm && pm.isConnected) pm.innerHTML = r.success && r.message ? `<div class="alert warn">📜 ${esc(r.message)}</div>` : '';
      };
      purp.onchange = syncCustody;
      stlCb.onchange = syncCustody;
      ['amount', 'expense_account', 'decision_id', 'date'].forEach(n => { if (f[n]) f[n].addEventListener('change', chkPol); });
      syncCustody();
      qIn.oninput = () => {
        clearTimeout(tmr);
        const q = qIn.value.trim();
        if (q.length < 2) { lst.hidden = true; return; }
        tmr = setTimeout(async () => {
          const r = await call('FIN_MEMBER_LOOKUP', { q });
          const items = (r.success && r.items) || [];
          if (!items.length) { lst.innerHTML = '<div class="mlookup-item"><small>لا يوجد عضو مطابق</small></div>'; lst.hidden = false; return; }
          lst.innerHTML = items.map((x, idx) => `<div class="mlookup-item" data-pidx="${idx}">
            <b${gridPP(x)}>${esc(x.full_name)}</b><small>رقم وظيفي: ${esc(x.job_id || '—')} · ${esc(x.workplace || '—')}</small></div>`).join('');
          lst.hidden = false;
          lst.querySelectorAll('[data-pidx]').forEach(el => el.onclick = () => {
            const mem = items[+el.dataset.pidx];
            pidIn.value = mem.id;
            payeeIn.value = mem.full_name;
            qIn.value = '';
            lst.hidden = true;
            picked.innerHTML = `<div class="mpicked"><div><b>👤 ${ppName(mem.id, mem.full_name)}</b> <small class="muted">(${esc(mem.job_id || '—')})</small></div>
              <button type="button" class="btn sm sec" id="prqClearMem">✕ إلغاء الربط</button></div>`;
            m.querySelector('#prqClearMem').onclick = () => { pidIn.value = ''; picked.innerHTML = ''; };
          });
        }, 220);
      };
      f.onsubmit = async e => {
        e.preventDefault();
        const r = await busy(f.querySelector('[type=submit]'), () => call('FIN_PAY_CREATE', formData(f)));
        if (!r.success) { m.querySelector('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
        closeModal();
        toast(`اتسجّل طلب الصرف ${r.request.req_no} بانتظار الاعتماد ✓`);
        if (location.hash.startsWith('#/payreqs')) render(); else location.hash = '#/payreqs';
      };
    }, 'lg');
  });
  const findPayReq = id => ((S.payReqs && S.payReqs.items) || []).find(x => x.id === id);
  app.querySelectorAll('[data-payprt]').forEach(b => b.onclick = () => { const r = findPayReq(b.dataset.payprt); if (r) printDoc(paymentRequestHTML(r)); });
  app.querySelectorAll('[data-paydocs]').forEach(b => b.onclick = () => {
    const box = app.querySelector(`[data-paydocbox="${b.dataset.paydocs}"]`);
    if (box.innerHTML) { box.innerHTML = ''; return; }
    box.innerHTML = docsBox('payreq', b.dataset.paydocs, '📎 الفواتير وعروض الأسعار والمستندات المؤيدة').replace('class="card docbox"', 'class="docbox inl"');
    loadDocBoxes();
  });
  app.querySelectorAll('[data-paycan]').forEach(b => b.onclick = async () => {
    const ok = await uiConfirm({ title: 'إلغاء طلب الصرف', msg: 'هل تود إلغاء طلب الصرف قبل اعتماده؟', tone: 'bad', okText: 'إلغاء الطلب' });
    if (!ok) return;
    const r = await busy(b, () => call('FIN_PAY_CANCEL', { id: b.dataset.paycan }));
    if (!r.success) return toast(r.message, true);
    toast('اتلغى طلب الصرف'); render();
  });
  app.querySelectorAll('[data-payrej]').forEach(b => b.onclick = () => {
    const req = findPayReq(b.dataset.payrej); if (!req) return;
    openModal(`<h3>✕ رفض طلب الصرف (${esc(req.req_no)})</h3>
      <form id="prjf"><label class="f"><span>سبب الرفض (إجباري — يُثبت في سجل الطلب)</span><textarea class="input" name="reason" rows="2" required placeholder="مثال: عدم استيفاء عروض الأسعار / تجاوز البند…"></textarea></label>
      <div id="ferr"></div><div class="acts"><button class="btn bad" type="submit">تأكيد الرفض</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`, m => {
      m.querySelector('[data-close]').onclick = closeModal;
      m.querySelector('#prjf').onsubmit = async e => {
        e.preventDefault();
        const r = await busy(e.target.querySelector('[type=submit]'), () => call('FIN_PAY_DECIDE', { id: req.id, approve: false, reason: formData(e.target).reason }));
        if (!r.success) { m.querySelector('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
        closeModal(); toast('اترفض الطلب'); render();
      };
    });
  });
  app.querySelectorAll('[data-payapp]').forEach(b => b.onclick = async () => {
    const req = findPayReq(b.dataset.payapp); if (!req) return;
    await ensureFinMeta();
    openModal(payApproveModalHTML(req), m => {
      m.querySelector('[data-close]').onclick = closeModal;
      m.querySelector('#papf').onsubmit = async e => {
        e.preventDefault();
        const d = formData(e.target);
        const r = await busy(e.target.querySelector('[type=submit]'), () => call('FIN_PAY_DECIDE', { id: req.id, approve: true, decision_id: d.decision_id || undefined, note: d.note || undefined }));
        if (!r.success) { m.querySelector('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
        closeModal(); toast('اتعتمد إذن الصرف ✓ — جاهز لاستخراج الشيك'); render();
      };
    });
  });
  app.querySelectorAll('[data-payissue]').forEach(b => b.onclick = async () => {
    const req = findPayReq(b.dataset.payissue); if (!req) return;
    await ensureFinMeta();
    let nextNo = S.payReqs && S.payReqs.nextChequeNo;
    if (!nextNo) { const nx = await call('FIN_NEXT_CHEQUE'); if (nx.success) nextNo = nx.next_no; }
    openModal(issueChequeModalHTML({
      refNo: req.req_no, payee: req.payee_name, amount: req.amount,
      debitLabel: req.requires_settlement ? '1103 — عُهد تحت التسوية' : `${req.expense_account || ''} — ${req.account_name || ''}`,
      nextNo, allowDecision: !req.decision_id, decision_id: req.decision_id
    }), m => {
      m.querySelector('[data-close]').onclick = closeModal;
      m.querySelector('#ichqf').onsubmit = async e => {
        e.preventDefault();
        const d = formData(e.target);
        const r = await busy(e.target.querySelector('[type=submit]'), () => call('FIN_PAY_ISSUE', { id: req.id, cheque_no: d.cheque_no, date: d.date, decision_id: d.decision_id || undefined }));
        if (!r.success) { m.querySelector('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
        closeModal(); toast('اتستخرج الشيك واترحّل القيد المحاسبي آلياً ✓');
        location.hash = '#/cheque/' + r.cheque_id;
      };
    });
  });
  const refreshMemberBen = async () => {
    if (S.person && S.person.person) {
      const b = await call('BEN_PERSON', { personId: S.person.person.id });
      if (b.success) S.personBen = b.benefits;
    } else {
      const b = await call('BEN_MY');
      if (b.success) S.myBen = b.benefits;
    }
    render();
  };
  on('benAdd', async () => {
    if (!S.decAll) { const r = await call('GOV_LIST_DECISIONS'); S.decAll = r.success ? r.items : []; }
    const pid = S.person.person.id;
    finForm(benForm(), '#bnf', f => ({ ...formData(f), person_id: pid }), 'BEN_ADD', 'اتسجّلت الميزة ✓', refreshMemberBen);
  });
  on('benEdit', b => {
    const x = (S._benItems || [])[+b.dataset.bidx]; if (!x || !S.person?.person) return;
    const pid = S.person.person.id;
    openModal(`<h3>✏️ تعديل ميزة العضو</h3><form id="bnef">
      <div class="grid2">
        <label class="f"><span>القيمة</span><input class="input" name="amount" inputmode="decimal" value="${esc(x.amount)}" required></label>
        <label class="f"><span>التاريخ</span><input class="input" type="date" name="date" value="${esc(String(x.date || '').slice(0, 10))}" required></label>
      </div>
      <div class="grid2">
        <label class="f"><span>نوع الميزة</span><select class="input" name="kind">${options(['منحة', 'دعم', 'إعفاء', 'خصم', 'بدل', 'جائزة', 'ميزة عينية'], x.kind, false)}</select></label>
        <label class="f"><span>البند</span><input class="input" name="category" value="${esc(x.category)}" required></label>
      </div>
      <label class="f"><span>السند / رقم الشيك أو الكشف</span><input class="input" name="basis" value="${esc(x.basis || '')}"></label>
      <label class="f"><span>الملاحظات</span><textarea class="input" name="notes" rows="2">${esc(x.notes || '')}</textarea></label>
      <div id="ferr"></div>
      <div class="acts"><button class="btn gold" type="submit">حفظ التعديل</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`, m => {
      m.querySelector('[data-close]').onclick = closeModal;
      m.querySelector('#bnef').onsubmit = async e => {
        e.preventDefault(); const f = e.target, d = formData(f);
        const r = await busy(f.querySelector('[type=submit]'), () => call('BEN_UPDATE', {
          person_id: pid, ref: x.ref, source: x.source,
          amount: d.amount, date: d.date, kind: d.kind, category: d.category, basis: d.basis, notes: d.notes
        }));
        if (!r.success) { m.querySelector('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
        closeModal(); toast('تم تعديل الميزة بنجاح ✓'); refreshMemberBen();
      };
    });
  });
  on('benCancel', async b => {
    const x = (S._benItems || [])[+b.dataset.bidx];
    const ref = x ? x.ref : b.dataset.ref;
    const source = x ? x.source : undefined;
    const pid = S.person && S.person.person ? S.person.person.id : undefined;
    const reason = await uiPrompt({ title: 'حذف / إلغاء ميزة من سجل العضو', msg: `أدخل سبب حذف ميزة «${x ? x.category : ''}» (${x ? x.amount : ''}) من سجل العضو:`, label: 'سبب الحذف (إجباري للتوثيق)', tone: 'bad', okText: 'تأكيد الحذف' });
    if (!reason) return;
    const r = await call('BEN_CANCEL', { person_id: pid, ref, source, reason });
    if (!r.success) return toast(r.message, true);
    toast('تم حذف الميزة من سجل العضو ✓'); refreshMemberBen();
  });
  app.querySelectorAll('[data-duesyr]').forEach(r => r.onclick = () => { const y = +r.dataset.duesyr; S.duesYr = S.duesYr === y ? null : y;
    app.querySelectorAll('[data-duesdet]').forEach(d => { d.hidden = +d.dataset.duesdet !== S.duesYr; });
    app.querySelectorAll('[data-duesyr]').forEach(t => { const a = t.querySelector('.dues-ar'); if (a) a.textContent = +t.dataset.duesyr === S.duesYr ? '▾' : '▸'; }); });
  on('duesRcpt', () => { finForm(receiptForm(), '#rcf', f => formData(f), 'FIN_RECEIPT', 'اتسجّل الوارد واترحّل القيد ✓', () => render());
    const k = $('#modal [name=kind]'); if (k) k.value = 'حصة الاشتراكات'; const pt = $('#modal [name=party]'); if (pt) pt.value = 'النقابة العامة'; });
  on('rcptNew', () => finForm(receiptForm(), '#rcf', f => formData(f), 'FIN_RECEIPT', 'اتسجّل واترحّل القيد ✓',
    r => { toast('رقم الإيصال: ' + r.receipt_no); location.hash = '#/receipts'; render(); }));
  const openSettle = async cid => {
    let c = S.cheque && S.cheque.id === cid ? S.cheque : null;
    if (!c) { const x = await call('FIN_CHEQUE', { id: cid }); if (!x.success) return toast(x.message, true); c = x.cheque; }
    const st = c.settlement;
    const [h, actsRes] = await Promise.all([
      call('FIN_SETTLE_HELP', { cheque_id: c.id }),
      call('FIN_SETTLE_ACTIVITIES'),
      !S.gov?.term?.seats?.length ? call('GOV_OVERVIEW').then(g => { if (g.success) S.gov = g; }) : null,
    ]);
    if (!h.success) return toast(h.message, true);
    h.activities = actsRes && actsRes.success ? actsRes.items : [];
    const dr = st && st.status === 'مسودة' ? st.draft : null;
    const build = f => ({ cheque_id: c.id, date: f.date.value, subscriptions: f.subscriptions.value, returned: f.returned.value,
      return_mode: f.return_mode.value, cheque_ids: [...f.querySelectorAll('[name=grp]:checked')].map(i => i.value),
      carried_from: f.carried_from ? f.carried_from.value : '',
      activity_id: f.activity_id ? f.activity_id.value : '',
      lines: sortSettleLines([...f.querySelectorAll('[data-sl]')].map(r => ({ category: r.querySelector('[name=cat]').value,
        amount: r.querySelector('[name=amt]').value.trim(),
        doc_date: (r.querySelector('[name=doc_date]')?.value || '').trim() || undefined,
        notes: r.querySelector('[name=note]').value.trim(),
        meeting_ids: r.dataset.mids ? r.dataset.mids.split(',').filter(Boolean) : undefined,
        beneficiaries: parseBens(r.querySelector('[name=bens]').value) })).filter(l => +l.amount > 0)) });

    openModal(settleForm(c, h, dr), m => {
      m.querySelector('[data-close]').onclick = closeModal;
      const f = m.querySelector('#stf');
      let pendingCatSel = null;
      const newCatBox = m.querySelector('#stlNewCatBox'), newCatName = m.querySelector('#stlNewCatName'), newCatAcc = m.querySelector('#stlNewCatAcc');
      const openNewCat = sel => {
        pendingCatSel = sel || null;
        if (newCatBox) { newCatBox.hidden = false; if (newCatName) { newCatName.value = ''; newCatName.focus(); } }
      };
      const catNewBtn = m.querySelector('#stlCatNewBtn');
      if (catNewBtn) catNewBtn.onclick = () => openNewCat(null);
      const catCancelBtn = m.querySelector('#stlNewCatCancel');
      if (catCancelBtn) catCancelBtn.onclick = () => { if (newCatBox) newCatBox.hidden = true; pendingCatSel = null; };
      const catSaveBtn = m.querySelector('#stlNewCatSave');
      if (catSaveBtn) catSaveBtn.onclick = async () => {
        const nm = (newCatName && newCatName.value || '').trim();
        if (!nm) return toast('أدخل اسم البند الجديد', true);
        const r = await busy(catSaveBtn, () => call('FIN_CAT_ADD', { category: nm, account: newCatAcc ? newCatAcc.value : '5501' }));
        if (!r.success) return toast(r.message, true);
        h.categories = r.categories || h.categories;
        f.querySelectorAll('[name=cat]').forEach(sel => {
          const cur = sel === pendingCatSel ? r.category : sel.value;
          sel.innerHTML = settleCatOptions(h.categories, cur);
          sel.dataset.prev = cur;
        });
        if (pendingCatSel) pendingCatSel.dispatchEvent(new Event('change'));
        if (newCatBox) newCatBox.hidden = true;
        pendingCatSel = null;
        toast(`تم حفظ «${r.category}» في القائمة ✓`);
      };

      const getNums = () => {
        const spent = [...f.querySelectorAll('[name=amt]')].reduce((a, i) => a + (+i.value || 0), 0);
        const grp = [...f.querySelectorAll('[name=grp]:checked')].reduce((a, i) => a + (+i.dataset.amt || 0), 0);
        const prev = f.carried_from ? +(f.carried_from.selectedOptions[0]?.dataset.amt || 0) : 0;
        const subs = +f.subscriptions.value || 0;
        const adv = +c.amount + grp, avail = adv + prev + subs, ret = +f.returned.value || 0;
        const unspent = +(avail - spent).toFixed(2), left = +(unspent - ret).toFixed(2);
        return { adv, prev, subs, avail, spent, ret, unspent, left };
      };
      const calc = () => {
        const n = getNums();
        if ($('#stKpiAdv')) $('#stKpiAdv').innerHTML = `${money(n.adv)}`;
        if ($('#stKpiPrev')) $('#stKpiPrev').innerHTML = `${money(n.prev + n.subs)}`;
        if ($('#stKpiAvail')) $('#stKpiAvail').innerHTML = `${money(n.avail)}`;
        if ($('#stKpiSpent')) $('#stKpiSpent').innerHTML = `${money(n.spent)}`;
        const box = $('#stCalc');
        if (!box) return;
        const isCarry = f.return_mode.value === 'ترحيل' && n.unspent > 0.005;
        if (Math.abs(n.left) <= 0.005 || isCarry) {
          box.className = 'alert ok';
          box.innerHTML = isCarry
            ? `✓ <b>متوازن مع ترحيل فائض (${money(n.unspent)})</b>`
            : `✓ <b>التسوية متوازنة بالكامل</b> (${money(n.avail)})`;
        } else if (n.left > 0.005) {
          box.className = 'alert warn';
          box.innerHTML = `⚖️ <b>فائض متبقي: ${money(n.left)}</b>`;
        } else {
          box.className = 'alert bad';
          box.innerHTML = `⚠️ <b>زيادة منصرف (عجز): ${money(Math.abs(n.left))}</b>`;
        }
      };
      const renumber = () => {
        [...f.querySelectorAll('[data-sl]')].forEach((r, i) => {
          const el = r.querySelector('[data-slnum]'); if (el) el.textContent = numAr(i + 1);
        });
      };
      const bindRow = row => {
        const cat = row.querySelector('[name=cat]'), amtIn = row.querySelector('[name=amt]'), dateIn = row.querySelector('[name=doc_date]');
        const noteIn = row.querySelector('[name=note]'), bensIn = row.querySelector('[name=bens]');
        const alwPanel = row.querySelector('[data-alwpanel]'), hospPanel = row.querySelector('[data-hosppanel]'), transPanel = row.querySelector('[data-transpanel]');
        const hospSel = row.querySelector('[data-hospmt]'), hospInfo = row.querySelector('[data-hospinfo]');
        const transGrid = row.querySelector('[data-transgrid]'), transSum = row.querySelector('[data-transsum]');

        const syncHosp = () => {
          if (!hospSel || !hospInfo) return;
          const mt = (h.all_meetings || h.meetings || []).find(x => x.id === hospSel.value);
          if (!mt) { hospInfo.innerHTML = ''; return; }
          const atts = (mt.attendees || []).filter(a => a.job_id);
          const tot = +amtIn.value || 0;
          const share = atts.length && tot > 0 ? (tot / atts.length) : 0;
          hospInfo.innerHTML = `<span class="stl-hosp-pill">👥 ${numAr(atts.length)} حاضراً${share > 0 ? ` × ${money(share)}/عضو` : ''}</span>`;
          if (mt.meeting_date && dateIn) dateIn.value = mt.meeting_date;
          if (!noteIn.value || noteIn.value.startsWith('بدل ضيافة اجتماع')) noteIn.value = `بدل ضيافة اجتماع ${mt.meeting_no}`;
          bensIn.value = atts.map(a => a.job_id).join(', ');
        };

        const bindTransItems = () => {
          if (!transGrid) return;
          const syncTrans = () => {
            const pairs = []; let sum = 0;
            transGrid.querySelectorAll('[data-titem]').forEach(it => {
              const ch = it.querySelector('[data-tchk]'), ai = it.querySelector('[data-tamt]');
              it.classList.toggle('on', ch.checked);
              ai.disabled = !ch.checked;
              if (ch.checked) {
                const v = +ai.value || 0;
                sum += v;
                if (v > 0) pairs.push(`${ch.value}:${v}`);
              }
            });
            if (transSum) transSum.innerHTML = `${money(sum)}`;
            if (cat.value === 'بدل انتقال' && sum > 0) {
              amtIn.value = String(+sum.toFixed(2));
              bensIn.value = pairs.join(', ');
              calc();
            }
          };
          transGrid.querySelectorAll('[data-tchk]').forEach(ch => ch.onchange = () => {
            const ai = ch.closest('[data-titem]').querySelector('[data-tamt]');
            if (ch.checked && !ai.value) ai.focus();
            syncTrans();
          });
          transGrid.querySelectorAll('[data-tamt]').forEach(ai => ai.oninput = syncTrans);
          syncTrans();
        };
        bindTransItems();

        const syncCat = () => {
          if (cat.value === '__NEW__') {
            cat.value = cat.dataset.prev || 'بدل ضيافة';
            openNewCat(cat);
            return;
          }
          cat.dataset.prev = cat.value;
          if (alwPanel) alwPanel.hidden = cat.value !== 'بدل جلسات';
          if (hospPanel) hospPanel.hidden = cat.value !== 'بدل ضيافة';
          if (transPanel) transPanel.hidden = cat.value !== 'بدل انتقال';
        };
        cat.onchange = () => { syncCat(); calc(); };
        syncCat();

        if (hospSel) hospSel.onchange = () => { syncHosp(); calc(); };
        amtIn.addEventListener('input', () => { if (cat.value === 'بدل ضيافة' && hospSel && hospSel.value) syncHosp(); });
        if (dateIn) dateIn.onchange = () => {
          if (cat.value === 'بدل انتقال' && transGrid) {
            transGrid.innerHTML = settleTransGridHTML(dateIn.value, parseBens(bensIn.value));
            bindTransItems();
          }
        };

        row.querySelectorAll('[data-rmalw]').forEach(ch => ch.onchange = () => {
          const picked = [...row.querySelectorAll('[data-rmalw]:checked')]
            .map(x => (h.meetings || []).find(mt => mt.id === x.value)).filter(Boolean);
          if (!picked.length) { row.removeAttribute('data-mids'); calc(); return; }
          const byJob = {}; let tot = 0;
          picked.forEach(mt => {
            tot += +mt.total;
            (mt.attendees || []).forEach(a => { if (a.job_id) byJob[a.job_id] = +(+(byJob[a.job_id] || 0) + +mt.rate).toFixed(2); });
          });
          row.dataset.mids = picked.map(mt => mt.id).join(',');
          amtIn.value = String(tot);
          if (picked.length === 1 && dateIn) dateIn.value = picked[0].meeting_date || '';
          noteIn.value = 'بدل جلسات اجتماع ' + picked.map(mt => mt.meeting_no).join(' + ');
          bensIn.value = Object.entries(byJob).map(([j, amt]) => `${j}:${amt}`).join(', ');
          calc();
        });
        const delBtn = row.querySelector('[data-sldel]');
        if (delBtn) delBtn.onclick = () => {
          if (f.querySelectorAll('[data-sl]').length <= 1) {
            row.removeAttribute('data-mids');
            row.querySelectorAll('input').forEach(i => { if (i.type === 'checkbox') i.checked = false; else i.value = ''; });
          } else { row.remove(); renumber(); }
          calc();
        };
      };
      f.querySelectorAll('[data-sl]').forEach(bindRow);

      m.querySelector('[data-act=slAdd]').onclick = () => {
        const box = $('#sls'), t = document.createElement('div');
        t.innerHTML = settleRowHTML({}, box.children.length + 1, h);
        const nr = t.firstElementChild;
        box.appendChild(nr); enhanceUI(nr); bindRow(nr); renumber(); calc();
      };

      const actSel = $('#stlActSel');
      if (actSel) {
        const syncAct = () => {
          const opt = actSel.selectedOptions[0], box = $('#stlActInfo');
          if (!box) return;
          const pd = +(opt && opt.dataset.paid || 0), cnt = +(opt && opt.dataset.cnt || 0);
          box.innerHTML = actSel.value
            ? `<div class="alert ${pd > 0 ? 'warn' : ''}" style="margin-top:6px;font-size:12.5px">🚌 محصّل بإيصالات للنشاط: <b>${money(pd)}</b> (${numAr(cnt)} حجز)</div>`
            : '';
        };
        actSel.onchange = syncAct; syncAct();
      }

      m.querySelector('[data-act=stlDraft]').onclick = async e => {
        const r = await busy(e.target, () => call('FIN_SETTLE', { ...build(f), draft: true }));
        if (!r.success) { $('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
        closeModal(); toast('اتحفظت المسودة ✓'); render();
      };

      const pickSurplusAction = amt => new Promise(resolve => {
        const dlg = $('#dlg');
        dlg.innerHTML = `<div class="dlg-box warn">
          <div class="dlg-hd"><span class="dlg-ic">💡</span><h4>يوجد مبلغ متبقي لم يُحدَّد التصرف فيه (${money(amt)})</h4></div>
          <div class="dlg-bd">
            <p><b>التفقيط:</b> ${esc(tafqeet(amt))}</p>
            <p class="muted" style="font-size:13px">كيف تم التصرف في هذا الفائض بالدفاتر؟ اختر الإجراء لإتمام اعتماد التسوية فوراً:</p>
            <div class="stl-surplus-opts">
              <button type="button" class="stl-surplus-btn" data-spact="ترحيل"><i>🔄</i><div><b>ترحيل المتبقي (${money(amt)}) للعهدة التالية</b><small>يظهر تلقائياً في التسوية القادمة لنفس صاحب العهدة</small></div></button>
              <button type="button" class="stl-surplus-btn" data-spact="توريد للبنك"><i>🏦</i><div><b>إيداع / توريد المتبقي (${money(amt)}) في البنك</b><small>يُقفل العهدة ويُثبت الإيداع في حـ/ 1102 البنك</small></div></button>
              <button type="button" class="stl-surplus-btn" data-spact="رد للخزينة"><i>💵</i><div><b>رد المتبقي (${money(amt)}) نقداً للخزينة</b><small>يُقفل العهدة ويُثبت الرد النقدي في حـ/ 1101 الخزينة</small></div></button>
            </div>
          </div>
          <div class="dlg-ft"><button type="button" class="btn sec" id="spCancel">العودة لتعديل الفواتير</button></div>
        </div>`;
        dlg.hidden = false;
        dlg.querySelector('#spCancel').onclick = () => { dlg.hidden = true; resolve(null); };
        dlg.querySelectorAll('[data-spact]').forEach(b => b.onclick = () => { dlg.hidden = true; resolve(b.dataset.spact); });
      });

      f.onsubmit = async e => {
        e.preventDefault();
        const n = getNums();
        if (n.left > 0.005 && f.return_mode.value === 'لا يوجد' && n.ret === 0) {
          const mode = await pickSurplusAction(n.left);
          if (!mode) return;
          f.return_mode.value = mode;
          f.returned.value = mode === 'ترحيل' ? '0' : String(n.left);
          calc();
        }
        const r = await busy(f.querySelector('[type=submit]'), () => call('FIN_SETTLE', build(f)));
        if (!r.success) { $('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
        closeModal(); toast('اتسوّت العهدة واترحّل القيد ✓'); S.meetings = null; S.meeting = null; render();
      };

      f.addEventListener('input', calc); f.addEventListener('change', calc); calc();
    }, 'lg');
  };
  const delDraft = async id => {
    const ok = await uiConfirm({ title: 'حذف مسودة التسوية', msg: 'سيتم حذف المسودة المحفوظة نهائياً مع بقاء الشيكات مفتوحة للتسوية لاحقاً. هل تود المتابعة؟', tone: 'bad', okText: 'حذف المسودة' });
    if (!ok) return;
    const r = await call('FIN_SETTLE_DRAFT_DELETE', { id });
    if (!r.success) return toast(r.message, true); toast('اتمسحت المسودة ✓'); render();
  };
  const revSettle = async id => {
    const reason = await uiPrompt({ title: 'استرجاع التسوية بقيد محاسبي عكسي', msg: 'سيتم إنشاء قيد عكسي آلي وإلغاء المزايا المرتبطة وإعادة الشيكات لحالة «صادر» مفتوحة للتسوية من جديد:', label: 'سبب الاسترجاع (إجباري للتدقيق)', tone: 'bad', okText: 'استرجاع التسوية بقيد عكسي' });
    if (!reason) return;
    const r = await call('FIN_SETTLE_REVERSE', { id, reason });
    if (!r.success) return toast(r.message, true); toast('اتسترجعت التسوية بقيد عكسي ✓'); render();
  };
  on('settleNew', () => openSettle(S.cheque.id));
  on('stlPick', () => {
    const opts = (S.openAdv || []).filter(c => c.status === 'صادر');
    if (opts.length === 1) return openSettle(opts[0].id);
    openModal(`<h3>اختر شيك العهدة الأساسي</h3>
      <form id="stpk"><label class="f"><span>شيك العهدة</span><select class="input" name="cid">${opts.map(c => `<option value="${c.id}">شيك ${esc(c.cheque_no || 'بدون رقم')} — ${esc(c.payee_name)} — ${money(c.amount)}${c.notes ? ' (' + esc(c.notes).slice(0, 40) + ')' : ''}</option>`).join('')}</select></label>
      <div class="acts"><button class="btn" type="submit">متابعة للتسوية</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`, () => {
      $('#modal [data-close]').onclick = closeModal;
      $('#stpk').onsubmit = e => { e.preventDefault(); const cid = e.target.cid.value; closeModal(); openSettle(cid); };
    });
  });
  app.querySelectorAll('[data-stopen]').forEach(b => b.onclick = ev => { ev.stopPropagation(); openSettle(b.dataset.stopen); });
  app.querySelectorAll('[data-stddel]').forEach(b => b.onclick = ev => { ev.stopPropagation(); delDraft(b.dataset.stddel); });
  app.querySelectorAll('[data-strev]').forEach(b => b.onclick = ev => { ev.stopPropagation(); revSettle(b.dataset.strev); });
  const shq = $('#stlHistQ'), sseg = $('#stlSegs');
  const applyStlFilter = () => {
    const q = (shq ? shq.value : '').trim().toLowerCase();
    const seg = sseg ? (sseg.querySelector('.on')?.dataset.stlseg || 'all') : 'all';
    app.querySelectorAll('[data-stlh]').forEach(el => {
      const okQ = !q || el.dataset.stlh.includes(q);
      const okS = seg === 'all' || (el.dataset.stlsegs || '').split(' ').includes(seg);
      el.hidden = !(okQ && okS);
    });
  };
  if (shq) shq.oninput = applyStlFilter;
  if (sseg) sseg.querySelectorAll('button').forEach(b => b.onclick = () => {
    sseg.querySelectorAll('button').forEach(x => x.classList.remove('on')); b.classList.add('on'); applyStlFilter();
  });
  on('stlDraftDel', () => delDraft(S.cheque.settlement.id));
  on('stlReverse', () => revSettle(S.cheque.settlement.id));
  on('prtPersonBen', () => {
    if (S.person && S.personBen) printDoc(memberBenefitsPrintHTML(S.person, S.personBen));
  });
  app.querySelectorAll('[data-bmrep]').forEach(b => b.onclick = async () => {
    const r = await busy(b, () => call('GOV_BOARD_MEMBER_REPORT', { personId: b.dataset.bmrep }));
    if (!r.success || !r.report) return toast(r.message || 'تعذر تحميل التقرير', true);
    printDoc(boardMemberReportHTML(r.report));
  });
  app.querySelectorAll('[data-tktrpl]').forEach(b => b.onclick = async () => {
    const reply = await uiPrompt({ title: 'الرد على رسالة العضو', msg: 'سيتم حفظ الرد وإرسال إشعار فوري في بوابة العضو:', label: 'نص الرد الرسمي', okText: 'إرسال الرد' });
    if (!reply) return;
    const r = await busy(b, () => call('TKT_REPLY', { id: b.dataset.tktrpl, reply, status: 'تم الرد' }));
    if (!r.success) return toast(r.message, true);
    toast('تم إرسال الرد وإشعار العضو ✓'); render();
  });
  app.querySelectorAll('[data-actvok]').forEach(b => b.onclick = async () => {
    const ok = await uiConfirm({ title: 'اعتماد تفعيل حساب العضو', msg: 'سيتم تحديث الرقم القومي والموبايل في ملف العضو وتفعيل دخوله الفوري لبوابة العضو. هل تود المتابعة؟', tone: 'ok', okText: 'اعتماد وتفعيل' });
    if (!ok) return;
    const r = await busy(b, () => call('ACTV_DECIDE', { id: b.dataset.actvok, approve: true }));
    if (!r.success) return toast(r.message, true);
    toast('تم تفعيل حساب العضو ✓'); render();
  });
  app.querySelectorAll('[data-actvno]').forEach(b => b.onclick = async () => {
    const notes = await uiPrompt({ title: 'رفض طلب التفعيل', msg: 'اذكر سبب الرفض للتدقيق:', label: 'سبب الرفض', tone: 'bad', okText: 'رفض الطلب' });
    if (!notes) return;
    const r = await busy(b, () => call('ACTV_DECIDE', { id: b.dataset.actvno, approve: false, notes }));
    if (!r.success) return toast(r.message, true);
    toast('تم رفض الطلب ✓'); render();
  });
  app.querySelectorAll('[data-ptog]').forEach(b => b.onclick = async () => {
    const [year, month] = b.dataset.ptog.split('-').map(Number), st = b.dataset.pst;
    const ok = await uiConfirm({
      title: st === 'مقفولة' ? `إقفال شهر ${month} / ${year}` : `إعادة فتح شهر ${month} / ${year}`,
      msg: st === 'مقفولة' ? 'لن يُسمح بإدخال أو تعديل أي قيود بتاريخ داخل هذا الشهر بعد إقفاله.' : 'إعادة فتح فترة مقفولة تُسجل في سجل التدقيق. هل أنت متأكد؟',
      tone: 'warn', okText: st === 'مقفولة' ? 'إقفال الشهر' : 'إعادة الفتح'
    });
    if (!ok) return;
    const r = await busy(b, () => call('FIN_PERIOD_TOGGLE', { year, month, status: st }));
    if (!r.success) return toast(r.message, true);
    toast(st === 'مقفولة' ? 'تم إقفال الشهر ✓' : 'تم إعادة فتح الشهر ✓'); render();
  });
  app.querySelectorAll('[data-yrclose]').forEach(b => b.onclick = async () => {
    const year = +b.dataset.yrclose;
    const ok = await uiConfirm({
      title: `إقفال السنة المالية ${year}`,
      msg: `سيتم إنشاء قيد إقفال سنوي آلي بتاريخ ${year}-12-31 يُقفل كافة الإيرادات والمصروفات ويُرحّل صافي الفائض/العجز إلى حـ/ 3201، مع إقفال الأشهر الـ 12 بالكامل. هل أنت متأكد؟`,
      tone: 'warn', okText: `تأكيد إقفال سنة ${year}`
    });
    if (!ok) return;
    const r = await busy(b, () => call('FIN_YEAR_CLOSE', { year }));
    if (!r.success) return toast(r.message, true);
    toast(`تم إقفال السنة المالية ${year} بنجاح ✓`); render();
  });
};
// h.startsWith('#/dash')
ADM.routes['dash'] = async (h, app) => {
  let title = APP_NAME, body = '';
    title = 'لوحة القيادة'; S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>'));
    const want = can('reports.view') || can('finance.view');
    const [rep, fin, pulse] = await Promise.all([want ? call('REP_OVERVIEW', { year: String(new Date().getFullYear()) }) : null,
      can('finance.view') ? call('FIN_SUMMARY', {}) : null, refreshNtf(),
      want || can('activities.manage') || can('profile.view') ? call('REP_PULSE', {}) : null]);
    S.dash = { rep: rep && rep.success ? rep.report : null, fin: fin && fin.success ? fin : null, pulse: pulse && pulse.success ? pulse : null }; body = dashView();
  return { title, body };
};
// h.startsWith('#/users')
ADM.routes['users'] = async (h, app) => {
  let title = APP_NAME, body = '';
    title = 'المستخدمون والصلاحيات'; S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>'));
    const [r, of] = await Promise.all([call('SYS_USERS'), call('SYS_OFFICERS')]); if (!r.success) return toast(r.message, true); S.sys = r; S.officers = of.success ? of.items : []; body = usersView();
  return { title, body };
};
// h.startsWith('#/audit')
ADM.routes['audit'] = async (h, app) => {
  let title = APP_NAME, body = '';
    title = 'سجل التدقيق'; S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>'));
    const r = await call('SYS_AUDIT', S.audF || {}); if (!r.success) return toast(r.message, true); S.audit = r; body = auditView();
  return { title, body };
};
// h.startsWith('#/memberlists')
ADM.routes['memberlists'] = async (h, app) => {
  let title = APP_NAME, body = '';
    title = 'كشوف الأعضاء'; S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>'));
    const r = await call('REP_MEMBERS', S.mlF || {}); if (!r.success) return toast(r.message, true); S.mlist = r.report; body = memberListsView();
  return { title, body };
};
// h.startsWith('#/annual')
ADM.routes['annual'] = async (h, app) => {
  let title = APP_NAME, body = '';
    title = 'التقرير السنوي'; S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>'));
    const y = S.annY || String(new Date().getFullYear() - (new Date().getMonth() < 2 ? 1 : 0));
    const gov = can('governance.view') || can('governance.manage');
    const [rep, tb, ac, bn, mt, dc, ml] = await Promise.all([call('REP_OVERVIEW', { year: y }), call('FIN_TRIAL_BALANCE', { from: y + '-01-01', to: y + '-12-31' }),
      S.accts ? null : call('FIN_ACCOUNTS'), can('benefits.view') ? call('BEN_REPORT', { year: y }) : null, gov ? call('GOV_LIST_MEETINGS') : null, gov ? call('GOV_LIST_DECISIONS', {}) : null,
      !S.memAll && can('profile.view') ? call('REP_MEMBERS', {}) : null]);
    if (!rep.success) return toast(rep.message, true); if (ac && ac.success) S.accts = ac.items; S.trial = tb.success ? tb : {};
    if (ml && ml.success && ml.report && ml.report.items) S.memAll = ml.report.items;
    S.annual = { year: y, rep: rep.report, memAll: S.memAll || null, ben: bn && bn.success ? bn : {}, meetings: mt && mt.success ? mt.items : [], decisions: dc && dc.success ? dc.items : [] };
    body = annualView();
  return { title, body };
};
// h.startsWith('#/archive')
ADM.routes['archive'] = async (h, app) => {
  let title = APP_NAME, body = '';
    title = 'المستندات'; S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>'));
    const r = await call('DOC_SEARCH', S.arcF || {}); if (!r.success) return toast(r.message, true); S.arc = r.items; body = archiveView();
  return { title, body };
};
// h.startsWith('#/inbox')
ADM.routes['inbox'] = async (h, app) => {
  let title = APP_NAME, body = '';
    title = 'صندوق الاعتمادات'; S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>'));
    const r = await call('NTF_INBOX'); if (!r.success) return toast(r.message, true); S.inbox = r.items; body = inboxView();
  return { title, body };
};
// h.startsWith('#/joinlinks')
ADM.routes['joinlinks'] = async (h, app) => {
  let title = APP_NAME, body = '';
    title = 'تسجيل الأعضاء الجدد'; S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>'));
    if (!S.joinAdm) { const r = await call('JOINADM_LIST'); if (!r.success) return toast(r.message, true); S.joinAdm = r; }
    body = joinAdminView();
  return { title, body };
};
// h.startsWith('#/activations')
ADM.routes['activations'] = async (h, app) => {
  let title = APP_NAME, body = '';
    title = 'طلبات تفعيل الأعضاء'; S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>'));
    const r = await call('ACTV_LIST', {}); if (!r.success) return toast(r.message, true); S.actvs = r; body = activationsView();
  return { title, body };
};
// h.startsWith('#/promotions')
ADM.routes['promotions'] = async (h, app) => {
  let title = APP_NAME, body = '';
    title = 'الترقيات'; S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>'));
    const r = await call('PROMO_ADMIN'); if (!r.success) return toast(r.message, true); S.promoAdm = r; body = `<div id="prV">${promoAdminView()}</div>`;
  return { title, body };
};
// h.startsWith('#/admin')
ADM.routes['admin'] = async (h, app) => {
  let title = APP_NAME, body = ''; title = 'الأعضاء';
    if (!S.memAll) { S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>')); const r = await call('REP_MEMBERS', {}); if (!r.success) return toast(r.message, true); S.memAll = (r.report && r.report.items) || []; }
    if (!S.retDue && can('profile.movement')) { const q = await call('PADM_RETIRE_QUEUE'); S.retDue = q.success ? q.items : []; }
    body = adminView();
  return { title, body };
};
// h.startsWith('#/former')
ADM.routes['former'] = async (h, app) => {
  let title = APP_NAME, body = ''; title = 'سجل غير العاملين';
    if (!S.former) { S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>')); const r = await call('REP_MEMBERS', { scope: 'former' }); if (!r.success) return toast(r.message, true); S.former = (r.report && r.report.items) || []; }
    body = formerView();
  return { title, body };
};
// h.startsWith('#/person/')
ADM.routes['person/'] = async (h, app) => {
  let title = APP_NAME, body = '';
    title = 'ملف عضو'; const id = h.split('/')[2];
    // يُعاد الجلب من الخادم عند كل فتح للملف (لتظهر تعديلات العضو أو غيره)، ويُحتفظ به فقط أثناء إعادة الرسم داخل نفس الشاشة
    const entered = S.personHash !== h; S.personHash = h;
    if (!S.person || S.person.person.id !== id || entered) {
      S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>'));
      const r = await call('GET_PERSON', { id }); if (!r.success) return toast(r.message, true);
      const keepTab = S.person && S.person.person.id === id ? S.ptab : 'data';
      S.person = r.profile; S.personUpd = r.updates || []; S.personBen = null; S.ptab = keepTab || 'data';
      if (can('benefits.view')) { const b = await call('BEN_PERSON', { personId: id }); S.personBen = b.success ? b.benefits : null; }
    }
    body = personView();
  return { title, body };
};
// h.startsWith('#/requests')
ADM.routes['requests'] = async (h, app) => {
  let title = APP_NAME, body = '';
    title = 'طلبات التعديل'; S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>'));
    const [r, pq] = await Promise.all([call('LIST_CHANGE_REQUESTS', { status: S.crSt || 'معلّق' }), call('PHOTO_PENDING')]); S.requests = r.success ? r.items : []; S.photoReqs = pq.success ? pq.items : []; body = requestsView();
  return { title, body };
};
// h.startsWith('#/lists')
ADM.routes['lists'] = async (h, app) => {
  let title = APP_NAME, body = ''; title = 'القوائم'; body = listsView();
  return { title, body };
};
// h.startsWith('#/profadmin')
ADM.routes['profadmin'] = async (h, app) => {
  let title = APP_NAME, body = '';
    title = 'جودة ملفات الأعضاء'; S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>'));
    if ((S.paTab || 'comp') === 'comp' && !S.paData) { const r = await call('PADM_COMPLETENESS', S.paWp ? { workplace: S.paWp } : {}); S.paData = r.success ? r : { total: 0, bands: {} }; }
    if (h === '#/profadmin/retire') S.paTab = 'retire';
    if (S.paTab === 'retire' && !S.paRet) { const r = await call('PADM_RETIRE_QUEUE'); S.paRet = r.success ? r.items : []; }
    if (S.paTab === 'core' && !S.paCore) { const r = await call('PADM_MISSING_CORE'); S.paCore = r.success ? r.items : []; }
    if (S.paTab === 'nid' && !S.paNid) { const r = await call('PADM_NID_ISSUES'); S.paNid = r.success ? r.items : []; }
    body = profAdminView();
  return { title, body };
};
// h.startsWith('#/trips')
ADM.routes['trips'] = async (h, app) => {
  let title = APP_NAME, body = '';
    title = 'الرحلات والفعاليات'; S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>'));
    const r = await call('ACT_LIST'); S.acts = r.success ? r.items : []; body = tripsView();
  return { title, body };
};
// h.startsWith('#/ntfadmin')
ADM.routes['ntfadmin'] = async (h, app) => {
  let title = APP_NAME, body = '';
    title = 'إرسال الإشعارات'; if (!can('news.manage')) { location.hash = isStaff() ? '#/dash' : '#/home'; return; }
    if (!S.ntfKeep || !S.ntfAdm) { S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>'));
      const r = await call('NTF_ADM_LIST'); if (!r.success) { toast(r.message, true); location.hash = '#/notifications'; return; } S.ntfAdm = r; }
    S.ntfKeep = 0; body = ntfAdminView();
  return { title, body };
};
// h.startsWith('#/retireadmin')
ADM.routes['retireadmin'] = async (h, app) => {
  let title = APP_NAME, body = '';
    title = 'خدمات المعاش والتكريم';
    if (!S.retKeep || !S.retA) { S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>')); const r = await retLoad(); if (!r.success) { toast(r.message, true); location.hash = isStaff() ? '#/dash' : '#/home'; return; } }
    S.retKeep = 0; body = retireAdminView();
  return { title, body };
};
// h.startsWith('#/fair/')
ADM.routes['fair/'] = async (h, app) => {
  let title = APP_NAME, body = '';
    title = 'العدالة في التوزيع'; const [, , kind, id] = h.split('/');
    if (!S.fairKeep || !S.fair || S.fairId !== id) {
      S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>'));
      const r = await call('BEN_FAIR', kind === 'sum' ? { seasonId: id } : { activityId: id }); if (!r.success) return toast(r.message, true);
      S.fair = r; if (S.fairId !== id) { S.fairF = 'all'; S.fairQ = ''; } S.fairId = id;
    }
    S.fairKeep = 0; body = fairView();
  return { title, body };
};
// h.startsWith('#/boardreport')
ADM.routes['boardreport'] = async (h, app) => {
  let title = APP_NAME, body = '';
    title = 'تقرير المجلس الشهري'; S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>'));
    const mo = brCurrentOnly() ? brMonthNow() : /^\d{4}-\d{2}$/.test(h.split('/')[2] || '') ? h.split('/')[2] : brPrevMonth(brMonthNow());
    if (!await brLoad(mo)) { location.hash = isStaff() ? '#/dash' : '#/home'; return; }
    body = `<section class="monthly-report">${boardRepView()}</section>`;
  return { title, body };
};
// h.startsWith('#/actadmin/')
ADM.routes['actadmin/'] = async (h, app) => {
  let title = APP_NAME, body = '';
    title = 'إدارة النشاط'; S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>'));
    const id = h.split('/')[2];
    const [g, b, fb] = await Promise.all([call('ACT_GET', { activityId: id }), call('ACT_BOOKINGS', { activityId: id }), call('ACT_FEEDBACK_GET', { activityId: id })]);
    if (!g.success) return toast(g.message, true); if (!b.success) return toast(b.message, true);
    S.trip = g.activity; S.actBk = b.items; S.actSum = b.summary; S.actFb = fb.success ? fb.summary : null;
    body = S.trip.books ? booksTripView(S.trip) : actAdminView() + fbAdminCard(S.actFb);
  return { title, body };
};
// h.startsWith('#/reports')
ADM.routes['reports'] = async (h, app) => {
  let title = APP_NAME, body = '';
    title = 'التقارير الشاملة'; S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>'));
    if (S.repYear === undefined) S.repYear = String(new Date().getFullYear());
    const r = await call('REP_OVERVIEW', { year: S.repYear }); if (!r.success) return toast(r.message, true);
    S.rep = r.report; body = reportsView();
  return { title, body };
};
// h.startsWith('#/devadmin')
ADM.routes['devadmin'] = async (h, app) => {
  let title = APP_NAME, body = '';
    if(!can('umrah.manage'))return {title:'العمرة والحج',body:'غير مسموح'};
    title = 'إدارة العمرة والحج'; S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>'));
    const o = await call('DEV_OFFERS'); S.devOffers = o.success ? o.items.filter(x=>['عمرة','حج'].includes(x.category)) : [];
    if (S.devOffer) { const r = await call('DEV_ORDERS', { offerId: S.devOffer.id }); S.devOrders = r.success ? r.items : []; }
    const trip=S.devOffers.find(x=>x.id===h.split('/')[2]&&Pilgrimage.read(x));
    if(trip){
      const r=await call('DEV_PJ_REPORT',{offerId:trip.id});
      S.pjTrip=trip; S.pjRows=r.success?r.items:[];
      body=r.success?pjDashboard(trip,r.items):esc(r.message);
    }else body = devAdminView();
  return { title, body };
};
// h.startsWith('#/dvbadmin')
ADM.routes['dvbadmin'] = async (h, app) => {
  let title = APP_NAME, body = '';
    title = 'حجز الأجهزة — المسئولين'; S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>'));
    if (!S.dvbNoFetch) {   // إعادة رسم محلية فورية بعد إجراء (بلا جلب) ثم تحديث هادئ في الخلفية
    const [a, t, pr, c, rq] = await Promise.all([call('DVB_ADMIN'), call('DVB_TYPES'), call('DVB_PRIORITY'), call('DVB_CATALOG'), S.dvbOffer ? call('DVB_REQUESTS', { offerId: S.dvbOffer.id }) : null]);
    S.dvbAdm = a.success ? a.items : []; S.dvbIsAdmin = a.success && a.isAdmin; S.dvbTypes = t.success ? t.items : []; S.dvbPrio = pr.success ? pr.items : [];
    S.dvbCat = c.success ? c.items : [];
    if (S.dvbOffer) S.dvbReqs = rq && rq.success ? rq.items : [];
    if (S.dvbTab === 'reports') { const r = await call('DVB_REQUESTS', { offerId: S.dvbRepOffer || '' }); S.dvbRep = r.success ? r.items : []; }
    if (S.dvbTab === 'limits' && S.dvbIsAdmin) { const l = await call('DVB_LIMITS'); S.dvbLimits = l.success ? l.items : []; }
    }
    body = dvbAdminView();
  return { title, body };
};
// h.startsWith('#/grantsadmin')
ADM.routes['grantsadmin'] = async (h, app) => {
  let title = APP_NAME, body = '';
    title = 'طلبات المنح'; S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>'));
    if (h.startsWith('#/grantsadmin/company')) { if (!await companyAdmLoad()) return; return { title: 'منحة الشركة', body: companyAdminView() }; }
    const [t, l] = await Promise.all([call('GRT_TYPES'), call('GRT_LIST', S.grtF || {})]);
    if (!l.success) return toast(l.message, true);
    S.grtTypes = t.success ? t.items : []; S.grtList = l.items; S.grtCounts = l.counts || {}; body = grantsAdminView();
  return { title, body };
};
// h.startsWith('#/sumadmin/')
ADM.routes['sumadmin/'] = async (h, app) => {
  let title = APP_NAME, body = '';
    title = 'إدارة المصيف'; S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>'));
    const id = h.split('/')[2];
    const [g, b] = await Promise.all([call('SUM_GET', { seasonId: id }), call('SUM_APPS', { seasonId: id })]);
    if (!g.success) return toast(g.message, true); if (!b.success) return toast(b.message, true);
    S.season = g.season; S.sumApps = b.items; S.sumSum = b.summary; S.sumSwaps = b.swaps; body = sumAdminView();
  return { title, body };
};
// h.startsWith('#/garoster')
ADM.routes['garoster'] = async (h, app) => {
  let title = APP_NAME, body = '';
    title = 'كشف الجمعية العمومية'; S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>'));
    const [r, lu] = await Promise.all([call('REP_MEMBERS', { union_org: 'النقابة العامة', member_state: 'نشط' }), call('GA_LASTUPD_GET')]); if (!r.success) return toast(r.message, true);
    S.gaUpd = lu.success ? lu.date : null;
    S.gaData = (r.report && r.report.items) || []; body = gaRosterView();
  return { title, body };
};
// h.startsWith('#/benmatrix')
ADM.routes['benmatrix'] = async (h, app) => {
  let title = APP_NAME, body = '';
    title = 'كشف الدعم المجمع'; S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>'));
    const r = await call('BEN_MATRIX', {}); if (!r.success) return toast(r.message, true);
    S.bmData = r.rows; body = benMatrixView();
  return { title, body };
};
// h.startsWith('#/bendist')
ADM.routes['bendist'] = async (h, app) => {
  let title = APP_NAME, body = '';
    title = 'توزيع مزايا الأنشطة السابقة'; S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>'));
    const r = await call('BEN_DIST_LIST', {}); if (!r.success) return toast(r.message, true);
    S.bd = r; body = benDistView();
  return { title, body };
};
// h.startsWith('#/benefits')
ADM.routes['benefits'] = async (h, app) => {
  let title = APP_NAME, body = '';
    title = 'سجل المزايا'; S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>'));
    const r = await call('BEN_REPORT', { year: S.benYear || '' }); if (!r.success) return toast(r.message, true);
    S.benRep = r; body = benefitsReportView();
  return { title, body };
};
// ['#/finance', '#/payreqs', '#/cheques', '#/cheque/', '#/receipts', '#/trial', '#/statements', '#/budget', '#/bankaccts', '#/bank', '#/chqbooks', '#/settlements', '#/dues', '#/policy', '#/periods', '#/journal', '#/parties', '#/ledger/', '#/entries'].some(x => h.startsWith(x))
ADM.routes['finance'] = async (h, app) => {
  let title = APP_NAME, body = '';
    title = h.startsWith('#/payreqs') ? 'طلبات الصرف والشيكات' : h.startsWith('#/periods') ? 'إقفال الفترات والسنوات' : 'المالية';
    S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>'));
    const P = S.finP || {};
    if (h.startsWith('#/finance')) { const r = await call('FIN_SUMMARY', P); if (!r.success) return toast(r.message, true); S.fin = r; body = finSummaryView(); }
    else if (h.startsWith('#/payreqs')) { const r = await call('FIN_PAY_LIST', S.payF || {}); if (!r.success) return toast(r.message, true); S.payReqs = r; body = payReqsView(); }
    else if (h.startsWith('#/cheques')) { S.chqReorder = false; S.chqOrderIds = null; const r = await call('FIN_CHEQUES', { from: '2000-01-01', ...(S.chqF || {}) }); S.cheques = r.success ? r.items : []; body = chequesView(); }
    else if (h.startsWith('#/cheque/')) { const r = await call('FIN_CHEQUE', { id: h.split('/')[2] }); if (!r.success) return toast(r.message, true); S.cheque = r.cheque; body = chequeView(); }
    else if (h.startsWith('#/receipts')) { const r = await call('FIN_RECEIPTS', { from: '2000-01-01', ...P }); S.receipts = r.success ? r.items : []; body = receiptsView(); }
    else if (h.startsWith('#/journal')) {
      if (!S.accounts) { const r = await call('FIN_ACCOUNTS'); S.accounts = r.success ? r.items : []; }
      if (!S.allDecs) { const r = await call('GOV_LIST_DECISIONS'); S.allDecs = r.success ? r.items : []; }
      body = journalView();
    }
    else if (h.startsWith('#/parties')) {
      const r = await call('POL_PARTIES'); if (!r.success) return toast(r.message, true); S.parties = r.items; S.partiesEdit = r.canEdit; body = partiesView();
    }
    else if (h.startsWith('#/dues')) {
      const r = await call('DUES_STATUS'); if (!r.success) return toast(r.message, true); S.dues = r.status; S.duesRecon = r.recon || []; S.duesEdit = r.canEdit; body = duesView();
    }
    else if (h.startsWith('#/policy')) {
      const r = await call('POL_LIST'); if (!r.success) return toast(r.message, true); S.pol = r.items; S.polEdit = r.canEdit; body = policyView();
    }
    else if (h.startsWith('#/periods')) {
      const r = await call('FIN_PERIODS_LIST'); if (!r.success) return toast(r.message, true); S.periods = r; body = periodsView();
    }
    else if (h.startsWith('#/settlements')) {
      const r = await call('FIN_SETTLEMENTS'); if (!r.success) return toast(r.message, true);
      S.openAdv = r.open; S.stlDrafts = r.drafts; S.stlCarries = r.carries; S.stlItems = r.items; body = settlementsView();
    }
    else if (h.startsWith('#/bank') && !h.startsWith('#/bankaccts')) {
      const f = S.bankF || {}; const r = await call('BANK_RECON', f); if (!r.success) return toast(r.message, true); S.recon = r.recon; body = bankView();
    }
    else if (h.startsWith('#/bankaccts')) {
      const r = await call('BANK_ACCTS'); if (!r.success) return toast(r.message, true); S.baccts = r.items; S.bacctsEdit = r.canEdit; body = bankAcctsView();
    }
    else if (h.startsWith('#/chqbooks')) {
      const r = await call('BANK_BOOKS'); if (!r.success) return toast(r.message, true); S.books = r.items; body = booksView();
    }
    else if (h.startsWith('#/budget')) {
      const r = await call('REP_BUDGET', { year: S.budYear || String(new Date().getFullYear()) }); if (!r.success) return toast(r.message, true);
      S.bud = r.report; S.budEdit = r.canEdit; body = budgetView();
    }
    else if (h.startsWith('#/statements')) {
      const [t, a] = await Promise.all([call('FIN_TRIAL_BALANCE', { from: (P.from || new Date().getFullYear() + '-01-01'), to: P.to || todayEg() }), S.accts ? null : call('FIN_ACCOUNTS')]);
      if (!t.success) return toast(t.message, true); S.trial = t; if (a && a.success) S.accts = a.items; body = statementsView();
    }
    else if (h.startsWith('#/trial')) { const r = await call('FIN_TRIAL_BALANCE', { from: '2000-01-01', ...P }); S.trial = r.success ? r : {}; body = trialView(); }
    else if (h.startsWith('#/ledger/')) { const acc = h.split('/')[2]; S.ldgReorder = false; S.ldgOrderIds = null; if (S.ldgAcc !== acc) { S.ldgAcc = acc; S.ldgSort = null; } const r = await call('FIN_LEDGER', { account: acc, from: '2000-01-01', ...P }); S.ledger = r.success ? r : {}; body = ledgerView(); }
    else { const r = await call('FIN_ENTRIES', { from: '2000-01-01', ...(S.entF || {}) }); S.entries = r.success ? r.items : []; body = entriesView(); }
  return { title, body };
};
// h.startsWith('#/guests')
ADM.routes['guests'] = async (h, app) => {
  let title = APP_NAME, body = '';
    title = 'حسابات وطلبات الفعاليات'; S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>'));
    const r = await call('GST_ADM_LIST'); if (!r.success) return toast(r.message, true); S.gstAdm = r; body = guestsAdminView();
  return { title, body };
};
// h.startsWith('#/elections')
ADM.routes['elections'] = async (h, app) => {
  let title = APP_NAME, body = '';
    title = 'الانتخابات والدورات'; S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>'));
    const r = await call('ELEC_TERMS'); if (!r.success) return toast(r.message, true);
    S.elec = r.items; body = electionsView();
  return { title, body };
};
// h.startsWith('#/board') || h.startsWith('#/meetings') || h.startsWith('#/meeting/') || h.startsWith('#/decisions')
ADM.routes['board'] = async (h, app) => {
  let title = APP_NAME, body = '';
    title = h.startsWith('#/meetings') ? 'الاجتماعات' : h.startsWith('#/meeting/') ? 'محضر الاجتماع' : h.startsWith('#/decisions') ? 'القرارات' : 'المجلس';
    if (!S.gov) { S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>')); await loadGov(); }
    if (h.startsWith('#/boarddash')) {
      title = 'لوحة المجلس';
      if (!S.bdash || S.bdashYear !== S.bdash.year || Date.now() - (S.bdashAt || 0) > 60000) {
        S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>'));
        const r = await call('GOV_BOARD_DASH', S.bdashYear ? { year: S.bdashYear } : {}); if (!r.success) return toast(r.message, true);
        S.bdash = r.dash; S.bdashYear = r.dash.year; S.bdashAt = Date.now();
      }
      body = boardDashView();
    } else if (h.startsWith('#/board')) body = boardView();
    else if (h.startsWith('#/meetings')) {
      if (!S.meetings) { const r = await call('GOV_LIST_MEETINGS'); S.meetings = r.success ? r.items : []; if (r.success) S.govRate = r.allowanceRate; }
      body = meetingsView();
    } else if (h.startsWith('#/meeting/')) {
      const id = h.split('/')[2];
      if (!S.meeting || S.meeting.id !== id) {
        S.quickAttOpen = false;
        S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>'));
        const r = await call('GOV_GET_MEETING', { id }); if (!r.success) return toast(r.message, true); S.meeting = r.meeting;
      }
      body = meetingView();
    } else {
      if (!S.decisions) { const r = await call('GOV_LIST_DECISIONS', S.decF || {}); S.decisions = r.success ? r.items : []; S.decSummary = r.success ? r.summary : {}; }
      body = decisionsView();
    }
  return { title, body };
};
// ───────── تسجيل حزمة الإدارة (آخر ملف) ─────────
ADM.ready = true;
