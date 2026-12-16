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
