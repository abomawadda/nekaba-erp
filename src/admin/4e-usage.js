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
