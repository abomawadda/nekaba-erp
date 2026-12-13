// ───────── الموجّه ─────────
async function loadLists() { const r = await call('GET_LISTS'); if (r.success) S.lists = r.lists || {}; }
// ───────── التثبيت كتطبيق (PWA) ─────────
let installEvt = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; if (location.hash.startsWith('#/home')) render(); });
// يُتذكَّر التثبيت على الجهاز فلا تظهر بطاقة التثبيت في الرئيسية مرة أخرى (تبقى في «المزيد»)
const markInstalled = () => { try { localStorage.setItem('erp_installed', '1'); } catch (_) { } };
const installed = () => { if (isStandalone()) { markInstalled(); return true; } try { return localStorage.getItem('erp_installed') === '1'; } catch (_) { return false; } };
window.addEventListener('appinstalled', () => { installEvt = null; markInstalled(); toast('اتثبّت التطبيق ✓'); });
const isStandalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent);
function installCard() {
  if (isStandalone()) return '';
  if (installEvt) return `<div class="card row" style="align-items:center"><span style="font-size:28px">📲</span>
    <div style="flex:1"><b>ثبّت المنصة على موبايلك</b><div class="muted">تفتح من أيقونة على الشاشة زي أي تطبيق</div></div>
    <button class="btn sm" data-act="install">تثبيت</button></div>`;
  if (isIOS()) return `<div class="card row" style="align-items:center"><span style="font-size:28px">📲</span>
    <div style="flex:1"><b>ثبّت المنصة على الآيفون</b><div class="muted">من Safari: زر المشاركة ⬆️ ← «إضافة إلى الشاشة الرئيسية»</div></div></div>`;
  return '';
}

// ───────── الأخبار ─────────
const NEWS_ICON = { 'خبر': '📰', 'قرار': '📜', 'موعد': '📅', 'تهنئة': '🎉', 'تعزية': '🕊️' };
function newsItem(n, full) {
  return `<div class="kv" style="display:block${n.active === false ? ';opacity:.5' : ''}"><div class="row"><b style="flex:1">${NEWS_ICON[n.category] || '📰'} ${esc(n.title)}${n.pinned ? ' 📌' : ''}</b>
      <small class="muted">${dt(String(n.published_at).slice(0, 10))}</small></div>
    ${n.body ? `<div style="white-space:pre-line;margin-top:4px">${esc(full ? n.body : n.body.slice(0, 160) + (n.body.length > 160 ? '…' : ''))}</div>` : ''}
    ${full && S.newsManage ? `<div class="row" style="margin-top:6px"><button class="btn sm sec" data-act="newsEdit" data-id="${n.id}">تعديل</button>
      <button class="btn sm ${n.active === false ? '' : 'bad'}" data-act="newsHide" data-id="${n.id}" data-show="${n.active === false ? 1 : 0}">${n.active === false ? 'إظهار' : 'إخفاء'}</button>
      ${n.active === false ? '<span class="pill">مخفي</span>' : ''}${n.expires_at ? `<span class="pill">حتى ${dt(n.expires_at)}</span>` : ''}</div>` : ''}</div>`;
}
function newsView() {
  return `${S.newsManage ? '<div class="card"><button class="btn" data-act="newsNew">+ خبر / إعلان جديد</button></div>' : ''}
    <div class="card">${(S.news || []).filter(n => S.newsManage || n.active).map(n => newsItem(n, true)).join('') || '<div class="empty">لا أخبار</div>'}</div>`;
}
const newsForm = n => { n = n || {}; return `<h3>${n.id ? 'تعديل' : 'خبر جديد'}</h3><form id="nwf">
  <div class="grid2"><label class="f"><span>النوع</span><select class="input" name="category">${options(['خبر', 'قرار', 'موعد', 'تهنئة', 'تعزية'], n.category || 'خبر', false)}</select></label>
    <label class="f"><span>يختفي بعد (اختياري)</span><input class="input" type="date" name="expires_at" value="${esc(n.expires_at || '')}"></label></div>
  <label class="f"><span>العنوان</span><input class="input" name="title" value="${esc(n.title)}" required></label>
  <label class="f"><span>التفاصيل</span><textarea class="input" name="body" rows="5">${esc(n.body)}</textarea></label>
  <label class="row"><input type="checkbox" name="pinned" ${n.pinned ? 'checked' : ''}> تثبيت في الأعلى</label>
  ${n.id ? '' : '<div class="muted">النشر بيبعت إشعار لكل الأعضاء.</div>'}
  <div id="ferr"></div><div class="acts"><button class="btn" type="submit">${n.id ? 'حفظ' : 'نشر'}</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`; };

// ───────── الإشعارات ─────────
const NTF_ICON = { 'رحلة': '🚌', 'activities': '🚌', 'مصيف': '🏖️', 'منحة': '🎁', 'جهاز': '📱', 'devices': '📱', 'عمرة': '🕋', 'بيانات': '🪪', 'طلب تعديل': '🪪', 'إعلان': '📣', 'تهنئة': '💐', 'system': '🛡️', 'تنبيه': '⚠️', 'تذكير': '⏰', 'عاجل': '🚨' };
async function refreshNtf() {
  const r = await call('NTF_LIST'); if (!r.success) return;
  const n = (+r.unread || 0) + (r.tasks || []).reduce((a, t) => a + +t.count, 0);
  S.ntf = r; if (n !== S.ntfCount) { S.ntfCount = n; const b = document.querySelector('.top .bell'); if (b) b.outerHTML = `<a href="#/notifications" class="bell" title="الإشعارات">🔔${n ? `<span class="badge">${n > 9 ? '9+' : n}</span>` : ''}</a>`; }
}
// ── إشعارات Push: تصل العضو والتطبيق مقفول (الاشتراك لكل جهاز، والإرسال من الخادم erp-push) ──
const pushOK = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const b64u = s => { const b = atob((s + '='.repeat((4 - s.length % 4) % 4)).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(b, c => c.charCodeAt(0)); };
async function pushSub() { try { return await (await navigator.serviceWorker.ready).pushManager.getSubscription(); } catch (_) { return null; } }
// الحالة: na غير مدعوم · ios يلزم التثبيت أولاً · denied مرفوض · off · on
async function pushState() {
  if (!S.me || !S.me.profile) return 'staff';
  if (!pushOK()) return isIOS() && !isStandalone() ? 'ios' : 'na';
  if (Notification.permission === 'denied') return 'denied';
  return Notification.permission === 'granted' && await pushSub() ? 'on' : 'off';
}
const pushPayload = sub => { const j = sub.toJSON(); return { endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth, ua: navigator.userAgent.slice(0, 200) }; };
async function pushEnable() {
  if (!pushOK()) return toast(isIOS() && !isStandalone() ? 'على الآيفون: ثبّت المنصة على الشاشة الرئيسية الأول (من Safari) وافتحها من أيقونتها، وبعدين فعّل الإشعارات' : 'المتصفح ده مش بيدعم الإشعارات — جرّب Chrome', true);
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') { S.pushSt = await pushState(); render(); return toast('لازم توافق على الإشعارات من نافذة المتصفح', true); }
  const k = await call('NTF_PUSH_KEY'); if (!k.success || !k.key) return toast(k.message || 'الخدمة غير جاهزة حالياً', true);
  try {
    const reg = await navigator.serviceWorker.ready;
    let sub = await reg.pushManager.getSubscription();
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64u(k.key) });
    const r = await call('NTF_PUSH_SUB', pushPayload(sub)); if (!r.success) return toast(r.message, true);
    S.pushSt = 'on'; toast('تمام ✓ الإشعارات هتوصلك على الجهاز ده حتى والتطبيق مقفول'); render();
  } catch (e) { toast('تعذّر تفعيل الإشعارات على الجهاز ده', true); }
}
async function pushDisable(silent) {
  const sub = await pushSub(); if (!sub) return;
  if (S.token) await call('NTF_PUSH_UNSUB', { endpoint: sub.endpoint }).catch(() => {});
  try { await sub.unsubscribe(); } catch (_) {}
  S.pushSt = 'off'; if (!silent) { toast('اتوقفت الإشعارات على الجهاز ده'); render(); }
}
// بعد الدخول: يربط اشتراك الجهاز (إن وُجد) بالعضو الحالي — مرة واحدة لكل جلسة
async function pushSync() {
  S.pushSt = await pushState();
  if (S.pushSt === 'on' && !S.pushSynced) { const sub = await pushSub(); if (sub) { S.pushSynced = 1; call('NTF_PUSH_SUB', pushPayload(sub)); } }
}
function pushCard(home) {
  const st = S.pushSt; if (!st || st === 'on' && home || st === 'na' && home) return '';
  if (home) { try { if (localStorage.getItem('nk_push_skip') === '1') return ''; } catch (_) {} }
  const box = (ic, t, sub, btns) => `<div class="card push-card"><span class="pc-ic">${ic}</span><div class="pc-tx"><b>${t}</b><small>${sub}</small></div>${btns ? `<div class="pc-bt">${btns}</div>` : ''}</div>`;
  if (st === 'on') return box('🔔', 'الإشعارات مفعّلة على الجهاز ده', 'هيوصلك تذكير الرحلة وجاهزية الجهاز والمنح حتى والتطبيق مقفول', '<button class="btn sm sec" data-act="pushTest">تجربة</button><button class="btn sm sec" data-act="pushOff">إيقاف</button>');
  if (st === 'ios') return box('📲', 'فعّل الإشعارات على الآيفون', 'من Safari: زر المشاركة ⬆️ ← «إضافة إلى الشاشة الرئيسية»، وافتح المنصة من أيقونتها وارجع هنا');
  if (st === 'denied') return box('🔕', 'الإشعارات مقفولة من المتصفح', 'افتح إعدادات الموقع في المتصفح (🔒 جنب العنوان) ← الإشعارات ← سماح، وبعدين ارجع هنا');
  if (st === 'staff') return '';   // حساب إدارة غير مربوط بملف عضو: الإشعارات الفورية لحسابات الأعضاء
  if (st === 'na') return box('ℹ️', 'إشعارات الموبايل', 'المتصفح الحالي مش بيدعمها (غالباً فاتح الرابط من جوه واتساب أو فيسبوك) — افتح المنصة في Chrome أو ثبّتها على الشاشة الرئيسية');
  return box('🔔', 'خلّي الإشعارات توصلك على الموبايل', 'تذكير الرحلة، جهازك جاهز، ردّ المنحة… حتى والتطبيق مقفول', `<button class="btn sm" data-act="pushOn">تفعيل</button>${home ? '<button class="btn sm sec" data-act="pushSkip">لاحقاً</button>' : ''}`);
}
async function boot() {
  if (location.hash.startsWith('#/verify/') || location.hash.startsWith('#/join/')) return render();
  if (!S.token) { location.hash = '#/login'; return render(); }
  const r = await call('GET_ME');
  if (!r.success) return;
  S.me = r;
  if (S.kind === 'guest') { if (location.hash !== '#/events') location.hash = '#/events'; return render(); }
  await Promise.all([loadLists(), isStaff() && (can('governance.view') || can('governance.manage')) ? loadGov() : null]);
  refreshNtf(); pushSync(); if (!S.ntfTimer) S.ntfTimer = setInterval(() => { if (S.token && !document.hidden) refreshNtf(); }, 120000);
  if (isStaff() && r.mustChange) location.hash = '#/account';
  else if (!location.hash || location.hash === '#/login') location.hash = isStaff() ? '#/dash' : '#/home';
  render();
}
// البحث العام يبدأ دائماً من نتائج نظيفة: فلتر الجدول القديم كان يخفي العضو الموجود
function memGridReset() { if (S.grid && S.grid.mem) S.grid.mem.q = ''; }
async function render() {
  const app = $('#app'), h = location.hash || '#/login';
  if (h.startsWith('#/verify/')) { app.innerHTML = verifyView(null); const r = await call('VERIFY_CARD', { token: h.split('/')[2] }); app.innerHTML = verifyView(r); return; }
  if (h.startsWith('#/join/')) return renderJoin(h.split('/')[2]);
  if (!S.token || !S.me || h === '#/login') { app.innerHTML = loginView(); return bindLogin(); }
  if (S.kind === 'guest') { document.title = APP_NAME; return renderGuest(); }
  // وضع «تحديث البيانات» من الرابط: صفحة الملف والأسرة فقط، بلا قوائم ولا سجلات ولا مستندات
  document.body.classList.toggle('upd-mode', S.kind === 'member' && updActive());
  if (S.kind === 'member' && updActive() && !h.startsWith('#/profile')) { location.hash = '#/profile'; return; }
  let title = APP_NAME, body = '';
  if (!h.startsWith('#/person/')) S.personHash = null;
  document.body.classList.toggle('member-app', !isStaff());
  if (!isStaff() && (h.startsWith('#/dash') || h === '#/')) { location.hash = '#/home'; return; }
  if (isOfficer() && !officerAllowed(h)) { location.hash = '#/home'; return; }
  if (h.startsWith('#/dash')) {
    title = 'لوحة القيادة'; S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>'));
    const want = can('reports.view') || can('finance.view');
    const [rep, fin] = await Promise.all([want ? call('REP_OVERVIEW', { year: String(new Date().getFullYear()) }) : null,
      can('finance.view') ? call('FIN_SUMMARY', {}) : null, refreshNtf()]);
    S.dash = { rep: rep && rep.success ? rep.report : null, fin: fin && fin.success ? fin : null }; body = dashView();
  }
  else if (h.startsWith('#/users')) {
    title = 'المستخدمون والصلاحيات'; S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>'));
    const [r, of] = await Promise.all([call('SYS_USERS'), call('SYS_OFFICERS')]); if (!r.success) return toast(r.message, true); S.sys = r; S.officers = of.success ? of.items : []; body = usersView();
  }
  else if (h.startsWith('#/audit')) {
    title = 'سجل التدقيق'; S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>'));
    const r = await call('SYS_AUDIT', S.audF || {}); if (!r.success) return toast(r.message, true); S.audit = r; body = auditView();
  }
  else if (h.startsWith('#/calendar')) {
    title = 'التقويم'; S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>'));
    const gov = isStaff() && (can('governance.view') || can('governance.manage'));
    const [a, sm, mt] = await Promise.all([call('ACT_LIST', { all: true }), call('SUM_LIST'), gov ? call('GOV_LIST_MEETINGS') : null]);
    S.acts = a.success ? a.items : []; S.seasons = sm.success ? sm.items : []; S.meetings = mt && mt.success ? mt.items : (gov ? S.meetings : []);
    body = calendarView();
  }
  else if (h.startsWith('#/memberlists')) {
    title = 'كشوف الأعضاء'; S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>'));
    const r = await call('REP_MEMBERS', S.mlF || {}); if (!r.success) return toast(r.message, true); S.mlist = r.report; body = memberListsView();
  }
  else if (h.startsWith('#/annual')) {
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
  }
  else if (h.startsWith('#/help')) { title = 'المساعدة'; body = helpView(); }
  else if (h.startsWith('#/archive')) {
    title = 'المستندات'; S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>'));
    const r = await call('DOC_SEARCH', S.arcF || {}); if (!r.success) return toast(r.message, true); S.arc = r.items; body = archiveView();
  }
  else if (h.startsWith('#/inbox')) {
    title = 'صندوق الاعتمادات'; S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>'));
    const r = await call('NTF_INBOX'); if (!r.success) return toast(r.message, true); S.inbox = r.items; body = inboxView();
  }
  else if (h.startsWith('#/myrequests')) {
    title = 'طلباتي'; S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>'));
    const r = await call('NTF_MINE'); if (!r.success) return toast(r.message, true); S.myReq = r.items; body = myReqView();
  }
  else if (h.startsWith('#/tickets')) {
    title = isStaff() ? 'شكاوى ومقترحات الأعضاء' : 'الشكاوى والمقترحات'; S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>'));
    const r = await call('TKT_LIST', { mine: !isStaff() }); if (!r.success) return toast(r.message, true); S.tickets = r; body = ticketsView();
  }
  else if (h.startsWith('#/joinlinks')) {
    title = 'تسجيل الأعضاء الجدد'; S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>'));
    if (!S.joinAdm) { const r = await call('JOINADM_LIST'); if (!r.success) return toast(r.message, true); S.joinAdm = r; }
    body = joinAdminView();
  }
  else if (h.startsWith('#/activations')) {
    title = 'طلبات تفعيل الأعضاء'; S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>'));
    const r = await call('ACTV_LIST', {}); if (!r.success) return toast(r.message, true); S.actvs = r; body = activationsView();
  }
  else if (h.startsWith('#/home')) {
    title = 'الرئيسية';
    if (S.me.profile && (!S.mySumAt || Date.now() - S.mySumAt > 60000)) {
      const [bn, bk, gr] = await Promise.all([call('BEN_MY'), call('ACT_MY_BOOKINGS'), call('GRT_MY')]);
      const open = st => !/ملغ|مرفوض|منته|مصروف|مقفل|معتذر/.test(st || '');
      S.mySum = { ben: bn.success ? bn.benefits.total : 0, bk: bk.success ? bk.items.filter(x => open(x.status)).length : 0,
        grt: gr.success ? gr.items.filter(x => open(x.status)).length : 0, fam: (S.me.profile.family || []).length }; S.mySumAt = Date.now();
    }
    if (!S.newsAt || Date.now() - S.newsAt > 60000) { const r = await call('NEWS_LIST', { limit: 3 }); S.homeNews = r.success ? r.items : []; S.newsAt = Date.now(); }
    if (window.SOC) await window.SOC.loadHome();
    if (S.me.profile && !S.promoAt) { const r = await call('PROMO_MY'); S.promo = r.success ? r : {}; S.promoAt = Date.now(); }
    if (S.me.profile && (!S.trackAt || Date.now() - S.trackAt > 60000)) { const [t, dv, sp, pl, rt, bv] = await Promise.all([call('NTF_MINE'), call('DVB_OFFERS'), call('ACT_ATT_MINE'), call('POLL_LIST'), call('RET_MINE'), S.me.profile.boardRoleToday ? call('BVOTE_HOME') : Promise.resolve({})]); S.homeTrack = t.success ? t.items || [] : []; S.homeDvb = dv.success ? dv.items : []; S.homeSup = sp.success ? sp.items : []; S.homePolls = pl.success ? pl.items : []; S.homeRet = rt.success ? rt : null; S.homeBv = bv.success ? bv : null; S.trackAt = Date.now(); }
    body = S.me.profile ? homeView() : '<div class="empty">الحساب مش مربوط بملف عضو</div>';
  }
  else if (h.startsWith('#/services')) { title = 'الخدمات'; body = servicesView(); }
  else if (h.startsWith('#/more')) { title = 'المزيد'; body = moreView(); }
  else if (h.startsWith('#/occasions')) { title = 'المناسبات والتهاني'; S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>')); body = await window.SOC.route(); }
  else if (h.startsWith('#/promotions')) {
    title = 'الترقيات'; S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>'));
    const r = await call('PROMO_ADMIN'); if (!r.success) return toast(r.message, true); S.promoAdm = r; body = `<div id="prV">${promoAdminView()}</div>`;
  }
  else if (h.startsWith('#/medical')) {
    title = window.MED.titleOf(h); if (!S.medOnce) { S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>')); S.medOnce = 1; }
    body = await window.MED.route(h);
  }
  else if (h.startsWith('#/news')) {
    title = 'أخبار النقابة'; S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>'));
    const r = await call('NEWS_LIST', { all: true, limit: 50 }); S.news = r.success ? r.items : []; S.newsManage = r.canManage; body = newsView();
  }
  else if (h.startsWith('#/card')) { title = 'بطاقة العضوية'; body = S.me.profile ? cardView(S.me.profile, false) : '<div class="empty">الحساب مش مربوط بملف عضو</div>'; }
  else if (h.startsWith('#/profile')) { title = 'ملفي'; body = S.me.profile ? updBanner() + myProfileView(S.me.profile) : '<div class="empty">الحساب مش مربوط بملف عضو</div>'; }
  else if (h.startsWith('#/family')) { title = 'أسرتي'; body = familyView(S.me.profile, false); }
  else if (h.startsWith('#/account')) { title = 'حسابي'; S.sec = null; if (S.kind === 'staff') { const mr = await call('SYS_MY_ROLES'); S.myRoles = mr.success ? mr : null; } body = accountView(); if (isStaff()) setTimeout(loadSec, 0); }
  else if (h.startsWith('#/admin')) { title = 'الأعضاء';
    if (!S.memAll) { S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>')); const r = await call('REP_MEMBERS', {}); if (!r.success) return toast(r.message, true); S.memAll = (r.report && r.report.items) || []; }
    if (!S.retDue && can('profile.movement')) { const q = await call('PADM_RETIRE_QUEUE'); S.retDue = q.success ? q.items : []; }
    body = adminView(); }
  else if (h.startsWith('#/former')) { title = 'سجل غير العاملين';
    if (!S.former) { S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>')); const r = await call('REP_MEMBERS', { scope: 'former' }); if (!r.success) return toast(r.message, true); S.former = (r.report && r.report.items) || []; }
    body = formerView(); }
  else if (h.startsWith('#/person/')) {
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
  }
  else if (h.startsWith('#/requests')) {
    title = 'طلبات التعديل'; S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>'));
    const [r, pq] = await Promise.all([call('LIST_CHANGE_REQUESTS', { status: S.crSt || 'معلّق' }), call('PHOTO_PENDING')]); S.requests = r.success ? r.items : []; S.photoReqs = pq.success ? pq.items : []; body = requestsView();
  }
  else if (h.startsWith('#/lists')) { title = 'القوائم'; body = listsView(); }
  else if (h.startsWith('#/history')) {
    title = 'سجلي مع النقابة'; S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>'));
    if (!S.hist || Date.now() - (S.histAt || 0) > 60000) { const r = await call('MY_HISTORY'); S.hist = r.success ? r.items : []; S.histAt = Date.now(); } body = historyView();
  }
  else if (h.startsWith('#/profadmin')) {
    title = 'جودة ملفات الأعضاء'; S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>'));
    if ((S.paTab || 'comp') === 'comp' && !S.paData) { const r = await call('PADM_COMPLETENESS', S.paWp ? { workplace: S.paWp } : {}); S.paData = r.success ? r : { total: 0, bands: {} }; }
    if (h === '#/profadmin/retire') S.paTab = 'retire';
    if (S.paTab === 'retire' && !S.paRet) { const r = await call('PADM_RETIRE_QUEUE'); S.paRet = r.success ? r.items : []; }
    if (S.paTab === 'core' && !S.paCore) { const r = await call('PADM_MISSING_CORE'); S.paCore = r.success ? r.items : []; }
    if (S.paTab === 'nid' && !S.paNid) { const r = await call('PADM_NID_ISSUES'); S.paNid = r.success ? r.items : []; }
    body = profAdminView();
  }
  else if (h.startsWith('#/trips')) {
    title = 'الرحلات والفعاليات'; S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>'));
    const r = await call('ACT_LIST'); S.acts = r.success ? r.items : []; body = tripsView();
  }
  else if (h.startsWith('#/ntfadmin')) {
    title = 'إرسال الإشعارات'; if (!can('news.manage')) { location.hash = isStaff() ? '#/dash' : '#/home'; return; }
    if (!S.ntfKeep || !S.ntfAdm) { S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>'));
      const r = await call('NTF_ADM_LIST'); if (!r.success) { toast(r.message, true); location.hash = '#/notifications'; return; } S.ntfAdm = r; }
    S.ntfKeep = 0; body = ntfAdminView();
  }
  else if (h.startsWith('#/boardvote')) {
    title = 'التصويت الإلكتروني للمجلس'; const id = h.split('/')[2] || '';
    if (!S.bvKeep || (id && (!S.bvMeet || S.bvMeet.meeting.id !== id))) {
      S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>'));
      const r = await bvLoad(id); if (!r.success) { toast(r.message, true); location.hash = isStaff() ? '#/dash' : '#/home'; return; }
    }
    S.bvKeep = 0; body = id ? bvMeetingView() : bvListView();
  }
  else if (h.startsWith('#/myretire')) {
    title = 'خدمات المعاش'; S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>'));
    const r = await call('RET_MINE'); if (!r.success) { toast(r.message, true); location.hash = '#/home'; return; }
    S.myRet = r; S.homeRet = r; body = myRetireView();
  }
  else if (h.startsWith('#/retireadmin')) {
    title = 'خدمات المعاش والتكريم';
    if (!S.retKeep || !S.retA) { S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>')); const r = await retLoad(); if (!r.success) { toast(r.message, true); location.hash = isStaff() ? '#/dash' : '#/home'; return; } }
    S.retKeep = 0; body = retireAdminView();
  }
  else if (h.startsWith('#/fair/')) {
    title = 'العدالة في التوزيع'; const [, , kind, id] = h.split('/');
    if (!S.fairKeep || !S.fair || S.fairId !== id) {
      S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>'));
      const r = await call('BEN_FAIR', kind === 'sum' ? { seasonId: id } : { activityId: id }); if (!r.success) return toast(r.message, true);
      S.fair = r; if (S.fairId !== id) { S.fairF = 'all'; S.fairQ = ''; } S.fairId = id;
    }
    S.fairKeep = 0; body = fairView();
  }
  else if (h.startsWith('#/boardreport')) {
    title = 'تقرير المجلس الشهري'; S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>'));
    const mo = /^\d{4}-\d{2}$/.test(h.split('/')[2] || '') ? h.split('/')[2] : brPrevMonth(brMonthNow());
    if (!await brLoad(mo)) { location.hash = isStaff() ? '#/dash' : '#/home'; return; }
    body = boardRepView();
  }
  else if (h.startsWith('#/polls')) {
    title = 'استطلاعات الرأي'; S.quiet || S.pollNoFetch || (app.innerHTML = shell(title, '<div class="spin"></div>'));
    if (!S.pollNoFetch) { const r = await call('POLL_LIST'); if (!r.success) return toast(r.message, true); S.polls = r.items; S.pollMg = r.canManage; S.pollElig = r.eligible; }
    S.pollNoFetch = 0; body = pollsView();
  }
  else if (h.startsWith('#/checkin/')) {
    title = 'تسجيل حضور الرحلة'; S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>'));
    const id = h.split('/')[2]; if (S.attId !== id) { S.attId = id; S.attF = 'all'; S.attQ = ''; S.att = null; }
    if (!S.quiet || !S.att) { const r = await attLoad(); if (!r.success) { toast(r.message, true); location.hash = '#/home'; return; } }
    body = checkinView();
  }
  else if (h.startsWith('#/trip/')) {
    title = 'الرحلة'; S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>'));
    const r = await call('ACT_GET', { activityId: h.split('/')[2] }); if (!r.success) return toast(r.message, true);
    S.trip = r.activity; body = supCheckinCard(S.trip) + tripView();
  }
  else if (h.startsWith('#/mytrips')) {
    title = 'حجوزاتي'; S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>'));
    const [r, dv] = await Promise.all([call('ACT_MY_BOOKINGS'), call('DVB_MY')]); S.myBk = r.success ? r.items : []; S.dvbMy = dv.success ? dv.items : []; body = myTripsView();
  }
  else if (h.startsWith('#/actadmin/')) {
    title = 'إدارة النشاط'; S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>'));
    const id = h.split('/')[2];
    const [g, b] = await Promise.all([call('ACT_GET', { activityId: id }), call('ACT_BOOKINGS', { activityId: id })]);
    if (!g.success) return toast(g.message, true); if (!b.success) return toast(b.message, true);
    S.trip = g.activity; S.actBk = b.items; S.actSum = b.summary; body = actAdminView();
  }
  else if (h.startsWith('#/notifications')) {
    title = 'الإشعارات'; S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>'));
    if (!S.ntfNoFetch) await Promise.all([refreshNtf(), pushState().then(v => S.pushSt = v)]);
    S.ntfNoFetch = 0; body = notificationsView();
    if (+(S.ntf || {}).unread) { await call('NTF_READ'); S.ntf.unread = 0; S.ntfCount = (S.ntf.tasks || []).reduce((a, t) => a + +t.count, 0); }
  }
  else if (h.startsWith('#/reports')) {
    title = 'التقارير الشاملة'; S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>'));
    if (S.repYear === undefined) S.repYear = String(new Date().getFullYear());
    const r = await call('REP_OVERVIEW', { year: S.repYear }); if (!r.success) return toast(r.message, true);
    S.rep = r.report; body = reportsView();
  }
  else if (h.startsWith('#/devadmin')) {
    title = 'عروض الأجهزة والعمرة'; S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>'));
    const o = await call('DEV_OFFERS'); S.devOffers = o.success ? o.items : [];
    if (S.devOffer) { const r = await call('DEV_ORDERS', { offerId: S.devOffer.id }); S.devOrders = r.success ? r.items : []; }
    body = devAdminView();
  }
  else if (h.startsWith('#/dvbadmin')) {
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
  }
  else if (h.startsWith('#/devices')) {
    title = 'حجز الأجهزة'; S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>'));
    const [o, t] = await Promise.all([call('DVB_OFFERS'), call('DVB_TYPES')]);
    S.dvbOffers = o.success ? o.items : []; S.dvbTypes = t.success ? t.items : []; body = dvbMemberView();
  }
  else if (h.startsWith('#/umrah')) {
    S.devPage = h.startsWith('#/umrah') ? 'umrah' : 'devices';
    title = S.devPage === 'umrah' ? 'العمرة والحج' : 'أجهزة بالتقسيط'; S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>'));
    const o = await call('DEV_OFFERS');
    S.devOffers = o.success ? o.items : []; body = devicesView();
  }
  else if (h.startsWith('#/grantsadmin')) {
    title = 'طلبات المنح'; S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>'));
    const [t, l] = await Promise.all([call('GRT_TYPES'), call('GRT_LIST', S.grtF || {})]);
    if (!l.success) return toast(l.message, true);
    S.grtTypes = t.success ? t.items : []; S.grtList = l.items; S.grtCounts = l.counts || {}; body = grantsAdminView();
  }
  else if (h.startsWith('#/grants')) {
    title = 'الرعاية الاجتماعية'; S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>'));
    const [t, m] = await Promise.all([call('GRT_TYPES'), call('GRT_MY')]);
    S.grtTypes = t.success ? t.items : []; S.grtElig = t.eligibleToday; S.grtIsBoard = !!(t.success && t.isBoardMember); S.grtMy = m.success ? m.items : []; body = grantsView();
  }
  else if (h.startsWith('#/summer')) {
    title = 'المصايف'; S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>'));
    const r = await call('SUM_LIST'); S.seasons = r.success ? r.items : []; body = summerListView();
  }
  else if (h.startsWith('#/season/')) {
    title = 'المصيف'; S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>'));
    const r = await call('SUM_GET', { seasonId: h.split('/')[2] }); if (!r.success) return toast(r.message, true);
    S.season = r.season; body = seasonView();
  }
  else if (h.startsWith('#/sumadmin/')) {
    title = 'إدارة المصيف'; S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>'));
    const id = h.split('/')[2];
    const [g, b] = await Promise.all([call('SUM_GET', { seasonId: id }), call('SUM_APPS', { seasonId: id })]);
    if (!g.success) return toast(g.message, true); if (!b.success) return toast(b.message, true);
    S.season = g.season; S.sumApps = b.items; S.sumSum = b.summary; S.sumSwaps = b.swaps; body = sumAdminView();
  }
  else if (h.startsWith('#/wallet')) {
    title = 'محفظة مزاياي'; S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>'));
    const r = await call('BEN_MY'); if (!r.success) return toast(r.message, true); S.wallet = r.benefits; body = walletView();
  }
  else if (h.startsWith('#/mybenefits')) {
    title = 'النقابة جنبك'; S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>'));
    const r = await call('BEN_MY'); if (!r.success) return toast(r.message, true);
    body = benefitsBody(r.benefits, '🎁 كل ما استفدت به من النقابة');
  }
  else if (h.startsWith('#/garoster')) {
    title = 'كشف الجمعية العمومية'; S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>'));
    const [r, lu] = await Promise.all([call('REP_MEMBERS', { union_org: 'النقابة العامة', member_state: 'نشط' }), call('GA_LASTUPD_GET')]); if (!r.success) return toast(r.message, true);
    S.gaUpd = lu.success ? lu.date : null;
    S.gaData = (r.report && r.report.items) || []; body = gaRosterView();
  }
  else if (h.startsWith('#/benmatrix')) {
    title = 'كشف الدعم المجمع'; S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>'));
    const r = await call('BEN_MATRIX', {}); if (!r.success) return toast(r.message, true);
    S.bmData = r.rows; body = benMatrixView();
  }
  else if (h.startsWith('#/bendist')) {
    title = 'توزيع مزايا الأنشطة السابقة'; S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>'));
    const r = await call('BEN_DIST_LIST', {}); if (!r.success) return toast(r.message, true);
    S.bd = r; body = benDistView();
  }
  else if (h.startsWith('#/benefits')) {
    title = 'سجل المزايا'; S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>'));
    const r = await call('BEN_REPORT', { year: S.benYear || '' }); if (!r.success) return toast(r.message, true);
    S.benRep = r; body = benefitsReportView();
  }
  else if (['#/finance', '#/payreqs', '#/cheques', '#/cheque/', '#/receipts', '#/trial', '#/statements', '#/budget', '#/bankaccts', '#/bank', '#/chqbooks', '#/settlements', '#/dues', '#/policy', '#/periods', '#/journal', '#/parties', '#/ledger/', '#/entries'].some(x => h.startsWith(x))) {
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
  }
  else if (h.startsWith('#/guests')) {
    title = 'حسابات وطلبات الفعاليات'; S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>'));
    const r = await call('GST_ADM_LIST'); if (!r.success) return toast(r.message, true); S.gstAdm = r; body = guestsAdminView();
  }
  else if (h.startsWith('#/elections')) {
    title = 'الانتخابات والدورات'; S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>'));
    const r = await call('ELEC_TERMS'); if (!r.success) return toast(r.message, true);
    S.elec = r.items; body = electionsView();
  }
  else if (h.startsWith('#/board') || h.startsWith('#/meetings') || h.startsWith('#/meeting/') || h.startsWith('#/decisions')) {
    title = h.startsWith('#/meetings') ? 'الاجتماعات' : h.startsWith('#/meeting/') ? 'محضر الاجتماع' : h.startsWith('#/decisions') ? 'القرارات' : 'المجلس';
    if (!S.gov) { S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>')); await loadGov(); }
    if (h.startsWith('#/board')) body = boardView();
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
  }
  else { location.hash = isStaff() ? '#/dash' : '#/home'; return; }
  closeDP();
  app.innerHTML = shell(title, body);
  bindPage();
  if (h.startsWith('#/medical')) window.MED.bind(app);
  if ((h.startsWith('#/home') || h.startsWith('#/occasions')) && window.SOC) { window.SOC.bind(app); if (h.startsWith('#/home') && window.SOC.popup) window.SOC.popup(); }
  enhanceUI(app);
}

// إعادة رسم هادئة: بلا شاشة تحميل وبنفس موضع التمرير (بعد إجراءات داخل الصفحة)
async function softRender() {
  const se = document.scrollingElement || document.documentElement, y = se.scrollTop, inner = [...document.querySelectorAll('.main,.content')].map(e => e.scrollTop);
  S.quiet = true; try { await render(); } finally { S.quiet = false; }
  se.scrollTop = y; document.querySelectorAll('.main,.content').forEach((e, i) => { if (inner[i]) e.scrollTop = inner[i]; });
}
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
// ───────── الأحداث ─────────
function bindPage(gridOnly) {
  bindPromoFilters();
  const prF = $('#prF'); if (prF) prF.onsubmit = S.promoSubmit = async e => { e.preventDefault(); const f = formData(e.target); if (S.promoAdm.round) f.id = S.promoAdm.round.id;
    const r = await call('PROMO_ROUND_SAVE', f); if (!r.success) return toast(r.message, true); toast('تم الحفظ'); render(); };
  const app = $('#app');
  const on = (act, fn) => app.querySelectorAll(`[data-act=${act}]`).forEach(b => b.onclick = () => fn(b));
  on('promoCardSave', () => promoCardPNG());
  if (location.hash.startsWith('#/joinlinks')) { bindJoinAdmin(); S.joinAdm = null; }
  bindUpdBanner();
  bindCheckin();
  bindPolls();
  bindBoardRep();
  bindFair();
  bindRetire();
  bindBoardVote();
  bindNtf();
  app.querySelectorAll('[data-act=hmMine]').forEach(b => b.onclick = hmMineSheet);
  { const m = location.hash.match(/^#\/profile\/([a-z]+)/), el = m && document.getElementById('mp-' + m[1]);
    if (el && S.mpScrolled !== location.hash) { S.mpScrolled = location.hash; setTimeout(() => el.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60); } else if (!m) S.mpScrolled = null; }
  app.querySelectorAll('[data-act=hmAll]').forEach(b => b.onclick = () => { S.hmAll = !S.hmAll; softRender(); });
  if (!gridOnly) bindGrids();
  if (!gridOnly) { bindBM(); bindGA(); }
  app.querySelectorAll('[data-fgrp]').forEach(b => b.onclick = () => {
    if (b.dataset.fgrp === 'all') S.finAll = !S.finAll;
    else { S.finAll = false; S.finGrp = b.dataset.fgrp; }
    render();
  });
  const byr = $('#byr'); if (byr) byr.onsubmit = e => { e.preventDefault(); S.budYear = formData(byr).year; render(); };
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
  const lyr = $('#ldgYear'); if (lyr) lyr.onchange = () => { S.ldgYear = lyr.value; paintLdg(); };
  const lq = $('#ldgQ'); if (lq) { let lt; lq.oninput = () => { clearTimeout(lt); lt = setTimeout(() => { S.ldgQ = lq.value; const pos = lq.selectionStart; paintLdg(); const nq = $('#ldgQ'); if (nq) { nq.focus(); try { nq.setSelectionRange(pos, pos); } catch (_) { } } }, 180); }; }
  const lsr = $('#ldgShowRev'); if (lsr) lsr.onchange = () => { S.ldgShowRev = lsr.checked; paintLdg(); };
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
  const auf = $('#auf'); if (auf) auf.onsubmit = e => { e.preventDefault(); S.audF = Object.fromEntries(Object.entries(formData(auf)).filter(([, v]) => v)); render(); };
  app.querySelectorAll('[data-aud]').forEach(tr => tr.onclick = async () => { const r = await call('SYS_AUDIT_GET', { id: +tr.dataset.aud });
    if (!r.success || !r.item) return toast(r.message || 'غير موجود', true); openModal(auditModal(r.item), m => m.querySelector('[data-close]').onclick = closeModal); });
  app.querySelectorAll('[data-cal]').forEach(b => b.onclick = () => { const k = +b.dataset.cal, n = new Date(), m = S.calM || new Date(n.getFullYear(), n.getMonth(), 1);
    S.calM = k ? new Date(m.getFullYear(), m.getMonth() + k, 1) : new Date(n.getFullYear(), n.getMonth(), 1); render(); });
  const mlf = $('#mlf'); if (mlf) mlf.onsubmit = e => { e.preventDefault(); S.mlF = Object.fromEntries(Object.entries(formData(mlf)).filter(([, v]) => v)); render(); };
  app.querySelectorAll('[data-mlp]').forEach(b => b.onclick = () => { S.mlF = ({ '': {}, pens: { member_state: 'معاش', missing: 'retirement_date' }, phone: { missing: 'phone' },
    nid: { missing: 'national_id' }, gen: { union_org: 'النقابة العامة', member_state: 'نشط' } })[b.dataset.mlp]; render(); });
  hydratePhotos();
  if ($('#mqr')) drawCardQR(location.hash.startsWith('#/person/') ? S.person.person.id : null);
  app.querySelectorAll('[data-act=cardReissue]').forEach(b => b.onclick = async () => {
    const ok = await uiConfirm({ title: 'إعادة إصدار بطاقة العضوية', msg: 'سيتم إلغاء البطاقة السابقة ورمز QR الخاص بها فوراً وإصدار بطاقة جديدة. هل تود المتابعة؟', tone: 'warn', okText: 'إصدار بطاقة جديدة' });
    if (ok) drawCardQR(S.person.person.id, true).then(() => toast('اتصدرت بطاقة جديدة ✓'));
  });
  const bankf = $('#bankf'); if (bankf) bankf.onsubmit = e => { e.preventDefault(); S.bankF = Object.fromEntries(Object.entries(formData(bankf)).filter(([, v]) => v !== '')); render(); };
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
  const cbf = $('#cbf'); if (cbf) cbf.onsubmit = async e => { e.preventDefault(); const r = await busy(cbf.querySelector('button'), () => call('BANK_BOOK_SAVE', formData(cbf)));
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
      msg: `⚠️ الحذف النهائي للحالات الاستثنائية فقط (شيك مُسجَّل مرتين أو لم يصدر أصلاً). لو الشيك صدر فعلاً ثم أُلغي استخدم «إلغاء الشيك» بقيد عكسي بدلاً من الحذف.\n\nسيُحذف الشيك بقيمة ${money(c.amount)} ج وقيده وسطوره، وتُحفظ نسخة كاملة منه في سجل التدقيق مع السبب. غير مسموح في الفترات المقفولة.`,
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
          <label class="f"><span>المبلغ (ج.م)</span><input class="input" name="amount" inputmode="decimal" dir="ltr" required value="${esc(r.amount || '')}"></label>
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
      msg: `سيتم حذف السند بقيمة ${money(r.amount)} ج وحذف القيد المحاسبي المرتبط به بالكامل وإزالة أثره من دفتر اليومية وميزان المراجعة. هل تود المتابعة؟`,
      tone: 'bad', okText: 'حذف نهائي'
    });
    if (!ok) return;
    const res = await call('BANK_RCPT_ADMIN_DELETE', { id: r.id });
    if (!res.success) return toast(res.message || 'تعذر الحذف — تأكد من تطبيق الترحيل 93 في Supabase', true);
    closeModal(); toast('تم حذف السند والقيد وإزالة أثرهما من الميزان ✓'); render();
  };
  app.querySelectorAll('[data-rcpted]').forEach(b => b.onclick = ev => { ev.stopPropagation(); const r = (S.receipts || []).find(x => x.id === b.dataset.rcpted); openReceiptEditModal(r); });
  app.querySelectorAll('[data-rcptdel]').forEach(b => b.onclick = ev => { ev.stopPropagation(); const r = (S.receipts || []).find(x => x.id === b.dataset.rcptdel); confirmDeleteReceipt(r); });
  app.querySelectorAll('[data-grtprint]').forEach(b => b.onclick = () => {
    const g = [...(S.grtList || []), ...(S.grtMy || []), ...((S.payReqs && S.payReqs.approvedGrants) || [])].find(x => x.id === b.dataset.grtprint);
    if (g) printDoc(grantRequestHTML(g));
  });
  app.querySelectorAll('[data-act=advPrint]').forEach(b => b.onclick = () => printDoc(openAdvancesReportHTML(S.openAdv || [])));
  app.querySelectorAll('[data-act=bkPrint]').forEach(b => b.onclick = () => { const a = S.trip, mb = a && a.myBooking; if (mb) printDoc(bookingHTML(mb, a, (S.me.profile || {}).person || {})); });
  app.querySelectorAll('[data-crprint]').forEach(b => b.onclick = () => { const r = (S.requests || []).find(x => x.id === b.dataset.crprint); if (r) printDoc(changeReqHTML([r], { full_name: r.full_name, job_id: r.job_id })); });
  app.querySelectorAll('[data-act=myCrPrint]').forEach(b => b.onclick = () => { const pr = S.me.profile; printDoc(changeReqHTML((pr.requests || []).filter(r => r.status === 'معلّق'), pr.person)); });
  loadDocBoxes();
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
  const hq = $('#helpq'); if (hq) hq.oninput = () => { S.helpQ = hq.value; const pos = hq.selectionStart; render().then(() => { const n = $('#helpq'); if (n) { n.focus(); n.setSelectionRange(pos, pos); } }); };
  const ha = $('#helpall'); if (ha) ha.onchange = () => { S.helpAll = ha.checked; render(); };
  app.querySelectorAll('[data-grtdocs]').forEach(b => b.onclick = () => { const box = app.querySelector(`[data-grtdocbox="${b.dataset.grtdocs}"]`);
    if (box.innerHTML) { box.innerHTML = ''; return; } box.innerHTML = docsBox('grant', b.dataset.grtdocs, '📎 مستندات الطلب (صور أو PDF)').replace('class="card docbox"', 'class="docbox inl"'); loadDocBoxes(); });
  app.querySelectorAll('[data-docfold]').forEach(b => b.onclick = () => { const k = b.dataset.docfold; S.arcF = { ...(S.arcF || {}) }; if (S.arcF.entityType === k) delete S.arcF.entityType; else S.arcF.entityType = k; render(); });
  const arcf = $('#arcf'); if (arcf) arcf.onsubmit = e => { e.preventDefault(); S.arcF = Object.fromEntries(Object.entries(formData(arcf)).filter(([, v]) => v)); render(); };
  app.querySelectorAll('tr[data-docopen]').forEach(tr => tr.onclick = ev => { if (!ev.target.closest('a')) openDoc(tr.dataset.docopen); });
  const duesf = $('#duesf'); if (duesf) duesf.onsubmit = async e => { e.preventDefault(); const d = formData(duesf); d.from = d.from + '-01';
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
  const jf = $('#jf'); if (jf) {
    if (!S.partyNames) call('POL_PARTIES').then(r => { S.partyNames = r.success ? r.items.filter(x => x.active).map(x => x.name) : []; const dl = $('#partyList'); if (dl) dl.innerHTML = S.partyNames.map(n => `<option value="${esc(n)}">`).join(''); });
    const bal = () => { const b = $('#jbal'); if (!b) return; const ls = journalLines(jf), d = ls.reduce((a, l) => a + (+l.debit || 0), 0), c = ls.reduce((a, l) => a + (+l.credit || 0), 0);
      b.className = 'alert ' + (Math.abs(d - c) < 0.005 && d > 0 ? 'ok' : 'warn'); b.textContent = `مدين ${d.toLocaleString('ar-EG')} — دائن ${c.toLocaleString('ar-EG')} ${Math.abs(d - c) < 0.005 && d > 0 ? '✓ متوازن' : '(غير متوازن)'}`; };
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
            <label class="f"><span>المبلغ (ج.م)</span><input class="input" name="amount" inputmode="decimal" dir="ltr" required value="${esc(c.amount || '')}"></label>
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
  app.querySelectorAll('[data-act=cardPrint]').forEach(b => b.onclick = () => { document.body.dataset.printCard = 1; window.print(); delete document.body.dataset.printCard; });
  app.querySelectorAll('[data-wff]').forEach(b => b.onclick = () => { S.inboxF = b.dataset.wff; render(); });
  app.querySelectorAll('[data-ptab]').forEach(b => b.onclick = () => { S.ptab = b.dataset.ptab; render(); });
  app.querySelectorAll('[data-act=logout]').forEach(b => b.onclick = async () => {
    const ok = await uiConfirm({ title: 'تسجيل الخروج', msg: 'هل تود إنهاء الجلسة الحالية وتسجيل الخروج من المنظومة؟', tone: 'info', okText: 'تسجيل الخروج' });
    if (ok) { await pushDisable(true); logout(); }
  });
  on('pushOn', b => busy(b, pushEnable));
  on('pushOff', b => busy(b, () => pushDisable()));
  on('pushSkip', () => { try { localStorage.setItem('nk_push_skip', '1'); } catch (_) {} render(); });
  on('pushTest', b => busy(b, () => call('NTF_PUSH_TEST')).then(r => toast(r.success ? 'اتبعت إشعار تجربة — هيظهر خلال ثواني' : r.message, !r.success)));
  const admin = location.hash.startsWith('#/person/');
  const pr = admin ? S.person : S.me.profile;
  const pid = admin ? S.person.person.id : null;

  on('editSelf', () => openModal(selfForm(pr.person), () => bindSelfForm(pid)));
  on('hqAdd', () => openModal(hqForm(null), () => bindHqForm(null, pid)));
  app.querySelectorAll('[data-hq]').forEach(b => b.onclick = () => { const h = (pr.person.higher_quals || []).find(x => x.id === b.dataset.hq); openModal(hqForm(h), () => bindHqForm(h, pid)); });
  app.querySelectorAll('[data-hqdel]').forEach(b => b.onclick = async () => { if (!confirm('حذف هذا المؤهل؟')) return;
    const r = await call('HQ_DELETE', { id: b.dataset.hqdel, personId: pid || undefined }); if (!r.success) return toast(r.message, true);
    if (pid) S.person = r.profile; else S.me.profile = r.profile; render(); });
  on('mpEdit', b => { const k = b.dataset.sec; openModal(mpForm(k, pr.person), () => bindMpForm(k, pr.person, pid)); });
  on('addFam', b => { const m0 = b.dataset.rel ? { relation: b.dataset.rel } : {}; openModal(famForm(m0), () => bindFamForm({}, pid)); });
  on('famPhoto', b => { const m = pr.family.find(x => x.id === b.dataset.id); if (m) openModal(photoModal(pr.person, m), () => bindPhotoModal(pr.person, m)); });
  on('editFam', b => { const m = pr.family.find(x => x.id === b.dataset.id); openModal(famForm(m, !pid, !pid), () => bindFamForm(m, pid)); });
  on('request', () => openModal(requestForm(pr.person), () => {
    $('#modal [data-close]').onclick = closeModal;
    $('#rf').onsubmit = async e => { e.preventDefault();
      const r = await busy(e.target.querySelector('[type=submit]'), () => call('REQUEST_CHANGE', formData(e.target)));
      if (!r.success) { $('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
      closeModal(); toast('اتبعت الطلب للمسؤول ✓'); const me = await call('GET_ME'); if (me.success) S.me = me; render(); };
  }));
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
  const actq = $('#actq'); if (actq) actq.oninput = () => { S.actF.q = actq.value; const pos = actq.selectionStart; render().then?.(() => { const n = $('#actq'); if (n) { n.focus(); n.setSelectionRange(pos, pos); } }); };
  const actyr = $('#actyr'); if (actyr) actyr.onchange = () => { S.actF.yr = actyr.value; render(); };
  app.querySelectorAll('[data-memseg]').forEach(b => b.onclick = () => { memF().seg = b.dataset.memseg; render(); });
  app.querySelectorAll('[data-ftab]').forEach(b => b.onclick = () => { S.formerTab = b.dataset.ftab; render(); });
  const memWp = $('#memWp'); if (memWp) memWp.onchange = () => { memF().wp = memWp.value; render(); };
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
  app.querySelectorAll('[data-histg]').forEach(b => b.onclick = () => { S.histG = b.dataset.histg; render(); });
  app.querySelectorAll('[data-crst]').forEach(b => b.onclick = () => { S.crSt = b.dataset.crst; render(); });
  app.querySelectorAll('[data-patab]').forEach(b => b.onclick = () => { S.paTab = b.dataset.patab; render(); });
  const paw = $('#paw'); if (paw) paw.onchange = () => { S.paWp = paw.value; S.paData = null; render(); };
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
  on('mpPhoto', () => openModal(photoModal(S.me.profile.person), () => bindPhotoModal(S.me.profile.person)));
  on('mpPdf', () => { const pr = S.me.profile; if (pr) printDoc(myProfileDocHTML(pr)); });
  on('mpShare', async () => { const p = S.me.profile && S.me.profile.person; if (!p) return; const text = myProfileShareText(p);
    try { if (navigator.share) { await navigator.share({ title: 'بيانات العضو — ' + p.full_name, text }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(text); toast('اتنسخت البيانات ✓ الصقها في أي مكان'); } catch { toast('المشاركة غير مدعومة على الجهاز ده', true); } });
  on('crAll', () => { S.crAll = !S.crAll; softRender(); });
  app.querySelectorAll('[data-mpgo]').forEach(b => b.onclick = () => { const el = document.getElementById(b.dataset.mpgo); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); });
  on('reject', async b => {
    const note = await uiPrompt({ title: 'رفض طلب تعديل البيانات', msg: 'أدخل سبب رفض الطلب ليظهر للعضو في ملفه:', label: 'سبب الرفض (إجباري)', tone: 'bad', okText: 'تأكيد الرفض' });
    if (!note) return;
    const r = await busy(b, () => call('DECIDE_CHANGE_REQUEST', { id: b.dataset.id, approve: false, note }));
    toast(r.success ? 'اترفض' : r.message, !r.success); render(); });

  const lk = $('#lk'); if (lk) lk.onchange = () => { S.listKey = lk.value; S.listPar = ''; render(); };
  const lpar = $('#lpar'); if (lpar) lpar.onchange = () => { S.listPar = lpar.value; render(); };
  const la = $('#la');
  if (la) la.onsubmit = async e => { e.preventDefault();
    const r = await call('SAVE_LIST_ITEM', { listKey: S.listKey || 'workplace', value: formData(la).value, ...(lpar ? { parent: lpar.value, sort: (S.lists[S.listKey] || []).length + 1 } : {}) });
    if (!r.success) return toast(r.message, true); await loadLists(); render(); };
  on('hideItem', async b => {
    const ok = await uiConfirm({ title: 'إخفاء عنصر من القائمة', msg: `هل تريد إخفاء «${b.dataset.v}» من خيارات الإدخال الجديدة؟`, tone: 'warn', okText: 'إخفاء العنصر' });
    if (!ok) return;
    const r = await call('SAVE_LIST_ITEM', { listKey: S.listKey || 'workplace', value: b.dataset.v, active: false, ...(lpar ? { parent: lpar.value } : {}) });
    if (!r.success) return toast(r.message, true); await loadLists(); render(); });

  // ── المجلس ──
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
  on('seatAdd', () => govForm(seatAddForm(), '#saf', f => ({ termId: S.gov.term.id, ...formData(f) }), 'GOV_ADD_SEAT', govDone));
  on('seatEnd', b => { const s = S.gov.term.seats.find(x => x.id === b.dataset.id);
    govForm(seatEndForm(s), '#sef', f => ({ seatId: s.id, ...formData(f) }), 'GOV_END_SEAT', govDone); });
  on('gstF', b => { S.gstF = b.dataset.f; render(); });
  on('gstDec', async b => {
    let amount;
    if (b.dataset.st === 'مقبول') { amount = await uiPrompt({ title: 'قبول وتحويل لحجز', label: 'إجمالي المطلوب من الضيف (ج) — سعر غير الأعضاء', kind: 'amount', value: b.dataset.amt }); if (amount == null) return; amount = toEnDigits(String(amount)).replace(/,/g, ''); }
    else if (!await uiConfirm({ title: 'رفض الطلب', msg: 'رفض طلب الاشتراك؟', tone: 'bad', okText: 'رفض' })) return;
    const r = await call('GST_ADM_DECIDE', { id: b.dataset.id, status: b.dataset.st, amount }); if (!r.success) return toast(r.message, true);
    toast(r.booking_no ? `تم الحجز ${r.booking_no} ✓` : 'تم'); render(); });
  on('gstPay', async b => {
    const v = await uiPrompt({ title: '🧾 تسجيل سداد (دفتر مستقل — لا يُرحَّل للمالية)', label: 'المبلغ المحصّل (ج)', kind: 'amount', value: b.dataset.rem }); if (v == null) return;
    const r = await call('GST_ADM_PAY', { id: b.dataset.id, amount: toEnDigits(String(v)).replace(/,/g, '') }); if (!r.success) return toast(r.message, true);
    toast(`إيصال ${r.receipt_no} ✓`); render(); });
  on('gstCancel', async b => {
    if (!await uiConfirm({ title: 'إلغاء الحجز', msg: +b.dataset.paid ? `سيُسجَّل رد ${money(b.dataset.paid)} ج للضيف (في الدفتر المستقل فقط). متابعة؟` : 'إلغاء الحجز وتحرير المقاعد؟', tone: 'bad', okText: 'إلغاء الحجز' })) return;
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
    const v = await uiPrompt({ title: 'تحديد فئة بدل حضور الجلسات', msg: 'أدخل قيمة بدل حضور جلسة مجلس الإدارة للعضو الحاضر (بالجنيه):', label: 'فئة بدل الجلسة (ج.م)', kind: 'amount', value: String(cur), okText: 'حفظ الفئة' });
    if (!v) return;
    const r = await call('GOV_SET_ALLOWANCE_RATE', { rate: v });
    if (!r.success) return toast(r.message, true);
    S.govRate = r.rate; S.meetings = null; S.meeting = null; toast('اتحدثت فئة البدل ✓'); render();
  });
  app.querySelectorAll('[data-mfchip]').forEach(b => b.onclick = () => { S.meetF = b.dataset.mfchip; render(); });
  on('prtMinutes', () => S.meeting && printDoc(meetingMinutesHTML(S.meeting)));
  on('prtAttend', () => S.meeting && printDoc(attendanceSheetHTML(S.meeting, false)));
  on('prtAttendBlank', () => S.meeting && printDoc(attendanceSheetHTML(S.meeting, true)));
  on('prtAllow', () => S.meeting && printDoc(allowanceSheetHTML(S.meeting)));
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

  // ── الأنشطة ──
  app.querySelectorAll('[data-trip]').forEach(c => c.onclick = () => { location.hash = '#/trip/' + c.dataset.trip; });
  const compRow = () => `<div data-comp style="margin:6px 0;padding:8px;border:1px dashed var(--line);border-radius:10px">
    <div class="row" style="gap:6px"><input class="input" style="flex:2" name="c_name" placeholder="اسم المرافق">
      <input class="input" style="flex:1" name="c_rel" placeholder="صلته"><input class="input" style="flex:1" name="c_age" inputmode="numeric" placeholder="السن"></div>
    <div class="row" style="gap:6px;margin-top:6px"><input class="input" style="flex:1" name="c_nid" inputmode="numeric" dir="ltr" placeholder="الرقم القومي (اختياري)">
      <input class="input" style="flex:1" name="c_phone" inputmode="tel" dir="ltr" placeholder="رقم الموبايل (اختياري)"></div></div>`;
  on('compAdd', () => { const box = $('#comps'); if (box.querySelectorAll('[data-comp]').length >= S.trip.max_companions) return toast('وصلت للحد الأقصى للمرافقين', true);
    box.insertAdjacentHTML('beforeend', compRow()); });
  const bkf = $('#bkf');
  if (bkf) bkf.onsubmit = async e => { e.preventDefault();
    const people = [...bkf.querySelectorAll('[name=fam]:checked')].map(c => ({ family_member_id: c.value }))
      .concat([...bkf.querySelectorAll('[data-comp]')].map(r => ({ full_name: r.querySelector('[name=c_name]').value.trim(),
        relation: r.querySelector('[name=c_rel]').value.trim() || 'مرافق', age: r.querySelector('[name=c_age]').value.trim(),
        national_id: r.querySelector('[name=c_nid]')?.value.trim() || '', phone: r.querySelector('[name=c_phone]')?.value.trim() || '' })).filter(x => x.full_name));
    const r = await busy(bkf.querySelector('[type=submit]'), () => call('ACT_BOOK', { activityId: S.trip.id, people }));
    if (!r.success) { $('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
    toast(r.booking.status === 'قائمة انتظار' ? 'المقاعد اكتملت — اتسجلت في قائمة الانتظار' : 'اتحجز ✓ ادفع خلال المهلة علشان يتأكد'); render(); };
  on('myCancel', async b => {
    const ok = await uiConfirm({ title: 'إلغاء حجز النشاط', msg: 'هل أنت متأكد من رغبتك في إلغاء حجزك في هذا النشاط وفق لائحة الاسترداد المعلنة؟', tone: 'bad', okText: 'تأكيد إلغاء الحجز' });
    if (!ok) return;
    const r = await busy(b, () => call('ACT_CANCEL_MY', { bookingId: b.dataset.id }));
    if (!r.success) return toast(r.message, true); toast(+r.refund ? `اتلغى — هيترد لك ${r.refund} ج` : 'اتلغى الحجز'); render(); });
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
        <label class="f"><span>💵 المبلغ المحصّل من العضو (ج.م) — خارج الصندوق</span>
          <input class="input" name="direct_paid" id="abkDefDir" inputmode="decimal" value="0" placeholder="مثال: 200">
          <small class="muted">يُسجَّل بكشف النشاط فقط ولا يظهر في حركة الصندوق أو الاشتراكات أو الإيرادات</small></label>
        <label class="f"><span>قيمة الميزة لكل عضو (ج.م — اختياري)</span>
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
            <b style="flex:1">${esc(item.full_name)} <small class="muted">(${esc(item.job_id || '—')})</small></b>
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
            <div style="flex:1"><b>${esc(p.full_name)}</b> <small class="muted" dir="ltr">${esc(p.job_id || '')}</small>${p.workplace ? ` <small class="muted">· ${esc(p.workplace)}</small>` : ''}</div>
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
    toast(`تم حذف النشاط ✓${+((r.result || r).refunded || 0) ? ' · رُدّ ' + money((r.result || r).refunded) + ' ج من الخزينة' : ''}`); location.hash = '#/trips'; render();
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
  // ربط مقاعد «فرد أسرة N» بأفراد الأسرة المسجّلين (أسماء فقط — بلا أي أثر مالي)
  on('famLink', async b => {
    const r = await call('ACT_FAM_OPTIONS', { bookingId: b.dataset.id }); if (!r.success) return toast(r.message, true);
    const fam = r.family || [], seats = r.seats || [], mine = !location.hash.startsWith('#/actadmin');
    const opt = s0 => `<option value="">— غير مربوط —</option>${fam.map(f => `<option value="${f.id}"${f.id === s0.fid ? ' selected' : ''}>${esc(f.full_name)} · ${esc(f.relation)}${f.birth_date ? ' · ' + esc(String(f.birth_date).slice(0, 4)) : ''}</option>`).join('')}`;
    openModal(`<h3>👨‍👩‍👧 ربط أفراد الأسرة بالحجز</h3>
      <p class="muted" style="margin:0 0 8px">اختر لكل مقعد فرد الأسرة المسجّل. الربط يغيّر الأسماء فقط ولا يمس السعر أو الدعم.</p>
      ${fam.length ? '' : `<div class="alert warn">لا يوجد أفراد أسرة مسجّلون${mine ? ' في ملفك — أضفهم من «ملفي ← أسرتي» ثم ارجع هنا.' : ' في ملف العضو بعد. عند تحديث العضو لبياناته يمكن ربطهم.'}</div>`}
      <form id="flf" class="flk">${seats.map(s0 => `<label class="flk-r${s0.fid ? ' on' : ''}"><span class="flk-n">مقعد ${numAr(s0.seq)}<small>${esc(s0.fid ? s0.relation : s0.full_name)}</small></span>
        <select class="input" name="s${s0.seq}" data-seq="${s0.seq}">${opt(s0)}</select></label>`).join('')}
      <div id="ferr"></div><div class="acts"><button class="btn" type="submit">حفظ الربط</button>${fam.length ? '<button class="btn sec" type="button" id="flAuto">⚡ ربط تلقائي</button>' : ''}<button class="btn sec" type="button" data-close>إغلاق</button></div></form>`, m => {
      const fm = m.querySelector('form'), sels = [...fm.querySelectorAll('select')];
      sels.forEach(x => x.onchange = () => { if (x.value) sels.forEach(y => { if (y !== x && y.value === x.value) y.value = ''; });
        sels.forEach(y => y.closest('.flk-r').classList.toggle('on', !!y.value)); });
      const done = async n => { closeModal(); toast(n ? `تم ربط ${n} ✓` : 'لا تغيير'); S.myBk = null; S.trip = null; render(); };
      const au = m.querySelector('#flAuto'); if (au) au.onclick = async () => { const x = await busy(au, () => call('ACT_FAM_LINK', { bookingId: b.dataset.id, auto: true }));
        if (!x.success) return m.querySelector('#ferr').innerHTML = `<div class="alert bad">${esc(x.message)}</div>`; done(x.linked); };
      fm.onsubmit = async e => { e.preventDefault();
        const links = sels.map(x => ({ seq: +x.dataset.seq, fid: x.value })).filter(l => (seats.find(s0 => s0.seq === l.seq) || {}).fid !== (l.fid || null) && !(!l.fid && !(seats.find(s0 => s0.seq === l.seq) || {}).fid));
        const x = await busy(fm.querySelector('[type=submit]'), () => call('ACT_FAM_LINK', { bookingId: b.dataset.id, links }));
        if (!x.success) return m.querySelector('#ferr').innerHTML = `<div class="alert bad">${esc(x.message)}</div>`; done(x.linked); }; });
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
      if (res.pool_benefits) parts.push(`${res.pool_benefits} حصة من شيك الدعم (${res.pool_share} ج/عضو)`);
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
            <span style="flex:1"><b>${esc(bm.full_name)}</b> <small class="muted">(${esc(bm.role || 'عضو مجلس إدارة')}${bm.job_id ? ' · ' + esc(bm.job_id) : ''})</small></span>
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
      label: 'المبلغ المحصّل من العضو (ج.م)',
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
      <div class="alert ok" style="margin-bottom:10px">يُسجَّل المدعو ضمن كشف الحفل بـ <b>0 ج.م</b> بدون أي تحمل مالي أو ميزة في سجل المزايا.</div>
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
        <input type="checkbox" data-pb="${b.id}"><span style="flex:1"><b>${esc(b.person.full_name)}</b> <small class="muted">${esc(b.person.job_id || '')} · ${esc(b.booking_no)}</small></span>
        <input type="number" step="0.01" min="0" style="width:100px" data-pba="${b.id}" value="${(+b.total - +b.paid).toFixed(2)}"></label>`).join('')}</div>
      <div class="row" style="gap:6px;margin-top:8px"><button class="btn sm sec" type="button" data-pball>تحديد الكل</button><b style="flex:1;text-align:center" id="pbTot">0</b>
      <button class="btn gold" type="button" data-pbgo>تحصيل وإصدار الإيصال</button></div>`, m => {
      const sel = () => [...m.querySelectorAll('[data-pb]:checked')].map(c => ({ bookingId: c.dataset.pb, amount: +m.querySelector(`[data-pba="${c.dataset.pb}"]`).value }));
      const upd = () => { m.querySelector('#pbTot').textContent = money(sel().reduce((t, x) => t + x.amount, 0)); };
      m.querySelectorAll('input').forEach(i => i.oninput = i.onchange = upd);
      m.querySelector('[data-pball]').onclick = () => { m.querySelectorAll('[data-pb]').forEach(c => c.checked = true); upd(); };
      m.querySelector('[data-pbgo]').onclick = async e => {
        const items = sel(); if (!items.length) return toast('اختر حجزاً واحداً على الأقل', true);
        const ok = await uiConfirm({ title: 'تأكيد التحصيل المجمّع', msg: `تحصيل ${money(items.reduce((t, x) => t + x.amount, 0))} ج.م من ${items.length} حجز بإيصال واحد؟`, okText: 'تحصيل' });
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
    const amt = await uiPrompt({ title: 'تحصيل اشتراك حجز رحلة', msg: 'أدخل المبلغ المحصّل من العضو لإصدار سند قبض رسمي:', label: 'المبلغ المحصّل (ج.م)', kind: 'amount', value: b.dataset.rest, okText: 'تحصيل وإصدار إيصال' });
    if (!amt) return;
    busy(b, () => call('ACT_PAY', { bookingId: b.dataset.id, amount: amt })).then(r => { if (!r.success) return toast(r.message, true); toast('اتحصّل — إيصال ' + r.receipt_no); render(); });
  });
  on('bkCancel', async b => {
    const reason = await uiPrompt({ title: 'إلغاء حجز عضو بالنشاط', msg: 'أدخل سبب إلغاء الحجز لحساب المردود وفق لائحة النشاط:', label: 'سبب الإلغاء (إجباري)', tone: 'bad', okText: 'تأكيد الإلغاء' });
    if (!reason) return;
    busy(b, () => call('ACT_CANCEL', { bookingId: b.dataset.id, reason })).then(r => { if (!r.success) return toast(r.message, true); toast(+r.refund ? 'اتلغى — مردود ' + r.refund : 'اتلغى'); render(); });
  });

  // ── المصايف ──
  app.querySelectorAll('[data-season]').forEach(c => c.onclick = () => { location.hash = '#/season/' + c.dataset.season; });
  const sumCall = async (b, action, extra, msg) => { const r = await busy(b, () => call(action, extra));
    if (!r.success) { toast(r.message, true); return null; } if (msg) toast(msg(r)); render(); return r; };
  const saf = $('#saf');
  if (saf) saf.onsubmit = async e => { e.preventDefault();
    const prefs = [...saf.querySelectorAll('[data-pref]')].map(r => ({ batch_id: r.querySelector('[name=batch_id]').value,
      resort_id: r.querySelector('[name=resort_id]').value, unit_type: r.querySelector('[name=unit_type]').value })).filter(p => p.batch_id);
    const fam = [...saf.querySelectorAll('[name=fam]:checked')].map(c => c.value);
    const r = await busy(saf.querySelector('[type=submit]'), () => call('SUM_APPLY', { seasonId: S.season.id, prefs, family_member_ids: fam }));
    if (!r.success) { $('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
    toast('اتقدّم الطلب ✓ رقم ' + r.application.app_no); render(); };
  on('sumWithdraw', async b => {
    const ok = await uiConfirm({ title: 'سحب طلب المصيف', msg: 'هل تريد سحب طلبك من موسم المصيف قبل إجراء التخصيص؟', tone: 'warn', okText: 'سحب الطلب' });
    if (ok) sumCall(b, 'SUM_WITHDRAW', { applicationId: b.dataset.id }, () => 'اتسحب الطلب');
  });
  on('sumApolMy', async b => {
    const reason = await uiPrompt({ title: 'الاعتذار عن تخصيص المصيف', msg: 'أدخل سبب الاعتذار (اختياري) وسيُحسب الاسترداد حسب اللائحة:', label: 'سبب الاعتذار', required: false, tone: 'warn', okText: 'تسجيل الاعتذار' });
    if (reason === null) return;
    sumCall(b, 'SUM_APOLOGIZE_MY', { applicationId: b.dataset.id, reason }, r => +r.refund ? `اتسجل الاعتذار — هيترد لك ${r.refund} ج` : 'اتسجل الاعتذار');
  });
  const swapForm = (id, admin) => {
    const s = S.season, units = s.resorts.flatMap(r => r.units.filter(u => u.active).map(u => ({ ...u, resort: r.name })));
    openModal(`<h3>طلب تبديل</h3><form id="swf">
      <label class="f"><span>النوع</span><select class="input" name="kind">${options(['تبديل فوج', 'تبديل وحدة', 'تبادل'], 'تبديل فوج', false)}</select></label>
      <label class="f"><span>الفوج المطلوب</span><select class="input" name="batch_id"><option value="">نفس الفوج</option>${s.batches.map(b => `<option value="${b.id}">${esc(b.name)}</option>`).join('')}</select></label>
      <label class="f"><span>الوحدة المطلوبة (اختياري)</span><select class="input" name="unit_id"><option value="">أي وحدة مناسبة</option>${units.map(u => `<option value="${u.id}">${esc(u.resort)} ${esc(u.code)} (${u.beds})</option>`).join('')}</select></label>
      <label class="f"><span>للتبادل: رقم طلب العضو الآخر (لازم يوافق)</span><input class="input" name="withAppNo" placeholder="مصيف-2027-00012"></label>
      <label class="f"><span>السبب</span><input class="input" name="reason"></label>
      <div id="ferr"></div><div class="acts"><button class="btn" type="submit">إرسال</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`, () => {
      $('#modal [data-close]').onclick = closeModal;
      $('#swf').onsubmit = async e => { e.preventDefault(); const d = formData(e.target);
        const r = await busy(e.target.querySelector('[type=submit]'), () => call(admin ? 'SUM_SWAP_REQUEST' : 'SUM_SWAP_REQUEST_MY', { applicationId: id, ...d }));
        if (!r.success) { $('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
        closeModal(); toast(d.kind === 'تبادل' ? 'اتبعت للعضو الآخر للموافقة ثم الإدارة' : 'اتبعت للإدارة للاعتماد'); render(); };
    }); };
  on('sumSwapMy', b => swapForm(b.dataset.id, false));
  on('sumSwapAdm', b => swapForm(b.dataset.id, true));
  on('swAccept', b => sumCall(b, 'SUM_SWAP_ACCEPT', { swapId: b.dataset.id, accept: b.dataset.v === '1' }, () => b.dataset.v === '1' ? 'وافقت — بانتظار اعتماد الإدارة' : 'اترفض'));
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
    const amt = await uiPrompt({ title: 'تحصيل اشتراك المصيف', msg: 'أدخل المبلغ المحصّل لإصدار سند قبض رسمي:', label: 'المبلغ المحصّل (ج.م)', kind: 'amount', value: b.dataset.rest, okText: 'تحصيل وإصدار إيصال' });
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

  // ── المنح ──
  const gaf = $('#gaf');
  if (gaf) {
    const sync = () => {
      const t = (S.grtTypes || []).find(x => x.code === gaf.type.value);
      $('#gother').hidden = gaf.who.value !== 'other';
      const rel = gaf.who.value === 'other' ? gaf.subject_relation.value : (gaf.who.selectedOptions[0]?.dataset.rel || 'العضو');
      const calc = calcGrantRate(t, rel, !!S.grtIsBoard);
      const ab = $('#grtAmtBox');
      if (ab) ab.innerHTML = calc ? `<div class="alert ok" style="margin:0">💰 <b>المبلغ المقرر لهذه الحالة: ${money(calc.amount)} ج.م</b></div>` : '';
      if (t) grtReqDocs(t.code, rel).then(docs => { const g = $('#gdocs'); if (g) g.innerHTML = grtDocsGuideHTML(docs, t.deadline_days); });
    };
    gaf.onchange = sync; sync();
    gaf.onsubmit = async e => { e.preventDefault(); const d = formData(gaf);
      const p = { type: d.type, event_date: d.event_date, notes: d.notes };
      if (d.who === 'other') Object.assign(p, { subject_name: d.subject_name, subject_relation: d.subject_relation });
      else if (d.who !== 'self') p.family_member_id = d.who;
      const r = await busy(gaf.querySelector('[type=submit]'), () => call('GRT_APPLY', p));
      if (!r.success) { $('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
      toast('اتقدّم الطلب ✓ رقم ' + r.request.req_no); render(); };
  }
  app.querySelectorAll('[data-gst]').forEach(b => b.onclick = () => { S.grtF = { status: b.dataset.gst || undefined }; render(); });
  on('grtRepPrint', () => printDoc(grantsRegisterReportHTML(S.grtList)));
  const grtDo = async (b, action, extra, msg) => { const r = await busy(b, () => call(action, extra)); if (!r.success) return toast(r.message, true); toast(msg); render(); };
  on('grtCancel', async b => {
    const ok = await uiConfirm({ title: 'إلغاء طلب المنحة', msg: 'هل تود إلغاء طلب المنحة المقدّم؟', tone: 'bad', okText: 'إلغاء الطلب' });
    if (ok) grtDo(b, 'GRT_CANCEL_MY', { requestId: b.dataset.id }, 'اتلغى الطلب');
  });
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
          <div><b>👤 ${esc(mem.full_name)}</b> <small class="muted">(${esc(mem.job_id || 'بدون رقم وظيفي')})</small>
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
        rateHint.textContent = amt ? `الفئة المقررة: ${Number(amt).toLocaleString('ar-EG')} ج.م` : 'يحدده المجلس';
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
            <b>${esc(x.full_name)}</b> <span class="pill ${x.eligible ? 'ok' : 'warn'}" style="float:left">${x.eligible ? 'مستحق' : esc(x.union_org || 'غير مستحق')}</span>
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
            <div class="alert ok" style="margin-bottom:10px">رقم الطلب: <b>${esc(g.req_no)}</b> · القيمة المصروفة: <b>${money(g.amount)} ج.م</b> · تم ترحيل القيد المحاسبي وتسجيل الميزة في سجل العضو تلقائياً.</div>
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
        <label class="f"><span>المبلغ (ج.م)</span><input class="input" name="amount" inputmode="decimal" required placeholder="مثال: 500 أو 1000"></label>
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

  bindDvb(app, on);
  // ── الأجهزة ──
  const devDo = async (b, action, extra, msg) => { const r = await busy(b, () => call(action, extra)); if (!r.success) return toast(r.message, true); toast(msg); render(); };
  app.querySelectorAll('form[data-devorder]').forEach(f => f.onsubmit = e => { e.preventDefault();
    devDo(f.querySelector('button'), 'DEV_ORDER', { itemId: f.dataset.devorder, ...formData(f) }, 'اتسجل الحجز ✓ — المسئول هيأكد معاك'); });
  on('devCancel', async b => {
    const ok = await uiConfirm({ title: 'إلغاء حجز العرض / الجهاز', msg: 'هل تود إلغاء حجزك من هذا العرض؟', tone: 'bad', okText: 'إلغاء الحجز' });
    if (ok) devDo(b, 'DEV_CANCEL_MY', { orderId: b.dataset.id }, 'اتلغى');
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

  // ── التقارير ومركز التقارير المؤسسية ──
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

  on('install', async () => {
    if (!installEvt) return toast(isIOS() ? 'من Safari: زر المشاركة ⬆️ ← «إضافة إلى الشاشة الرئيسية»' : installed() ? 'المنصة مثبّتة على هذا الجهاز ✓ افتحها من أيقونتها' : 'افتح قائمة المتصفح ⋮ ← «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية»');
    installEvt.prompt(); const ch = await installEvt.userChoice; installEvt = null; if (ch && ch.outcome === 'accepted') markInstalled(); render(); });
  // ── الأخبار ──
  const newsOpen = n => openModal(newsForm(n), () => {
    $('#modal [data-close]').onclick = closeModal;
    $('#nwf').onsubmit = async e => { e.preventDefault();
      const r = await busy(e.target.querySelector('[type=submit]'), () => call('NEWS_SAVE', { news: { ...formData(e.target), id: n && n.id } }));
      if (!r.success) { $('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
      closeModal(); S.newsAt = 0; toast(n ? 'اتحفظ ✓' : 'اتنشر ✓ ووصل إشعار للأعضاء'); render(); }; });
  on('newsNew', () => newsOpen(null));
  on('newsEdit', b => newsOpen(S.news.find(x => x.id === b.dataset.id)));
  on('newsHide', b => busy(b, () => call('NEWS_HIDE', { id: b.dataset.id, show: b.dataset.show === '1' })).then(r => { if (!r.success) return toast(r.message, true); S.newsAt = 0; render(); }));

  // ── المزايا ──
  const byf = $('#byf');
  if (byf) byf.onsubmit = e => { e.preventDefault(); S.benYear = formData(byf).year; render(); };
  on('benRepPrint', () => printDoc(benefitsSummaryReportHTML()));
  on('benRepXls', () => { const r = S.benRep || {};
    xlsxDownload('benefits-report', 'تقرير المزايا', ['البند', 'النوع', 'عدد المستفيدين', 'الإجمالي (ج.م)'],
      (r.byCategory || []).map(c => [c.category, c.kind, +c.people || 0, +c.total || 0]), 'تقرير مزايا النقابة' + (r.year ? ' — ' + r.year : '')); });

  // ── المالية ──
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
  app.querySelectorAll('[data-chqmv]').forEach(b => b.onclick = ev => {
    ev.stopPropagation();
    if (!S.chqReorder || !Array.isArray(S.chqOrderIds)) return;
    const [dir, id] = b.dataset.chqmv.split(':');
    const vis = gridView('chq').map(c => c.id);
    const vi = vis.indexOf(id), tvi = dir === 'up' ? vi - 1 : vi + 1;
    if (vi < 0 || tvi < 0 || tvi >= vis.length) return;
    const i1 = S.chqOrderIds.indexOf(vis[vi]), i2 = S.chqOrderIds.indexOf(vis[tvi]);
    if (i1 < 0 || i2 < 0) return;
    [S.chqOrderIds[i1], S.chqOrderIds[i2]] = [S.chqOrderIds[i2], S.chqOrderIds[i1]];
    if (G.chq) {
      G.chq.rows = orderedCheques();
      const tb = document.querySelector('[data-gb="chq"]');
      if (tb) { tb.innerHTML = gridRows('chq'); bindPage(true); }
    }
  });
  app.querySelectorAll('[data-chq]').forEach(li => li.onclick = () => { if (S.chqReorder) return; location.hash = '#/cheque/' + li.dataset.chq; });
  // إجراءات سريعة على الشيك من نفس الجدول: تعديل تاريخ الصرف · لم يُصرف · إلغاء الشيك
  app.querySelectorAll('[data-chqq]').forEach(b => b.onclick = ev => { ev.stopPropagation();
    const c = (S.cheques || []).find(x => x.id === b.dataset.chqq); if (!c) return;
    const canVoid = can('treasury.cheque.issue') && c.status === 'صادر';
    openModal(`<h3>⚙️ شيك ${esc(c.cheque_no || 'بدون رقم')} — ${esc(c.payee_name)}</h3>
      <div class="muted" style="margin-bottom:8px">صادر ${dt(c.issue_date)} · ${money(c.amount)} ج · ${c.cleared_date ? 'منصرف ' + dt(c.cleared_date) : 'لم يُصرف بعد'}</div>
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
        box.innerHTML = `<div class="alert ${r.overdue_count > 0 ? 'bad' : 'warn'}" style="margin-bottom:8px">⚠️ <b>تنبيه عُهد مفتوحة على «${esc(nm)}»:</b> يوجد لديه <b>${numAr(r.count)}</b> عهدة مفتوحة بإجمالي <b>${money(r.total)} ج</b>${r.overdue_count > 0 ? ` — منها <b>${numAr(r.overdue_count)} عهدة متأخرة (+30 يوم) بقيمة ${money(r.overdue_total)} ج</b>` : ''}. يُنصح بتسوية العهدة السابقة أو تجميعها.</div>`;
      } else box.innerHTML = '';
    };
    if (f.payee_name) f.payee_name.addEventListener('blur', chkCust);
    sync(); $('#chPurpose').onchange = sync;
  });

  // ── طلبات الصرف واستخراج الشيكات (FIN_PAY_*) ──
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
            <b>${esc(x.full_name)}</b><small>رقم وظيفي: ${esc(x.job_id || '—')} · ${esc(x.workplace || '—')}</small></div>`).join('');
          lst.hidden = false;
          lst.querySelectorAll('[data-pidx]').forEach(el => el.onclick = () => {
            const mem = items[+el.dataset.pidx];
            pidIn.value = mem.id;
            payeeIn.value = mem.full_name;
            qIn.value = '';
            lst.hidden = true;
            picked.innerHTML = `<div class="mpicked"><div><b>👤 ${esc(mem.full_name)}</b> <small class="muted">(${esc(mem.job_id || '—')})</small></div>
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
  on('benView', b => {
    const x = (S._benItems || [])[+b.dataset.bidx]; if (!x) return;
    if (!isStaff() || location.hash.startsWith('#/mybenefits')) {
      const yr = String(x.date || '').slice(0, 4), t = memBenText(x);
      const sameYr = (S._benItems || []).filter(y => String(y.date || '').slice(0, 4) === yr);
      return openModal(`<h3>${KIND_ICON[x.kind] || '🎁'} ${esc(x.category)}</h3>
        <div class="ben-mv"><b>${money(x.amount)} <small>ج.م</small></b><span>📅 ${dt(x.date)}</span></div>
        <div style="display:grid;gap:6px;margin-top:8px">
          ${t ? kvh('التفاصيل', esc(t)) : ''}
          ${kvh('استفاداتك في ' + esc(yr), `${numAr(sameYr.length)} ميزة بإجمالي ${money(sameYr.reduce((a, y) => a + +y.amount, 0))} ج`)}
          ${kvh('ترتيبها بين استفاداتك', `رقم ${numAr((S._benItems || []).length - (S._benItems || []).indexOf(x))} من ${numAr((S._benItems || []).length)}`)}
        </div>
        <div class="muted" style="font-size:12.5px;margin-top:10px">لأي استفسار عن هذه الميزة تواصل مع اللجنة النقابية من «الشكاوى والمقترحات».</div>
        <div class="acts"><a class="btn sec" href="#/tickets" style="text-decoration:none;text-align:center">💬 استفسار</a><button class="btn sec" type="button" data-close>إغلاق</button></div>`, m => {
        m.querySelector('[data-close]').onclick = closeModal; m.querySelector('a').onclick = closeModal; });
    }
    openModal(`<h3>${KIND_ICON[x.kind] || '🎁'} تفاصيل الميزة الكاملة</h3>
      <div style="display:grid;gap:6px">
        ${kvh('البند', `<b>${esc(x.category)}</b>`)}
        ${kvh('نوع الميزة', `<span class="pill">${esc(x.kind)}</span>`)}
        ${kvh('القيمة', `<b style="font-size:17px;color:var(--brand)">${money(x.amount)} ج.م</b>`)}
        ${kvh('التاريخ', dt(x.date))}
        ${kvh('المصدر', esc(x.source === 'MyNekaba' ? 'سجل سابق (مستورد في Supabase)' : x.source))}
        ${x.basis ? kvh('السند / المرجع', esc(x.basis)) : ''}
        ${x.ref ? kvh('الكود المرجعي', `<span class="dt">${esc(x.ref)}</span>`) : ''}
        ${x.board_role ? kvh('الصفة وقت الصرف', esc(x.board_role)) : ''}
        ${x.union_org ? kvh('التبعية النقابية', esc(x.union_org)) : ''}
        ${x.notes ? kvh('الملاحظات والتفاصيل', esc(x.notes)) : ''}
      </div>
      <div class="acts"><button class="btn sec" type="button" data-close>إغلاق</button></div>`, m => {
      m.querySelector('[data-close]').onclick = closeModal;
    });
  });
  on('benEdit', b => {
    const x = (S._benItems || [])[+b.dataset.bidx]; if (!x || !S.person?.person) return;
    const pid = S.person.person.id;
    openModal(`<h3>✏️ تعديل ميزة العضو</h3><form id="bnef">
      <div class="grid2">
        <label class="f"><span>القيمة (ج.م)</span><input class="input" name="amount" inputmode="decimal" value="${esc(x.amount)}" required></label>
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
    const reason = await uiPrompt({ title: 'حذف / إلغاء ميزة من سجل العضو', msg: `أدخل سبب حذف ميزة «${x ? x.category : ''}» (${x ? x.amount + ' ج' : ''}) من سجل العضو:`, label: 'سبب الحذف (إجباري للتوثيق)', tone: 'bad', okText: 'تأكيد الحذف' });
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
        if ($('#stKpiAdv')) $('#stKpiAdv').innerHTML = `${money(n.adv)} ج`;
        if ($('#stKpiPrev')) $('#stKpiPrev').innerHTML = `${money(n.prev + n.subs)} ج`;
        if ($('#stKpiAvail')) $('#stKpiAvail').innerHTML = `${money(n.avail)} ج`;
        if ($('#stKpiSpent')) $('#stKpiSpent').innerHTML = `${money(n.spent)} ج`;
        const box = $('#stCalc');
        if (!box) return;
        const isCarry = f.return_mode.value === 'ترحيل' && n.unspent > 0.005;
        if (Math.abs(n.left) <= 0.005 || isCarry) {
          box.className = 'alert ok';
          box.innerHTML = isCarry
            ? `✓ <b>متوازن مع ترحيل فائض (${money(n.unspent)} ج)</b>`
            : `✓ <b>التسوية متوازنة بالكامل</b> (${money(n.avail)} ج)`;
        } else if (n.left > 0.005) {
          box.className = 'alert warn';
          box.innerHTML = `⚖️ <b>فائض متبقي: ${money(n.left)} ج</b>`;
        } else {
          box.className = 'alert bad';
          box.innerHTML = `⚠️ <b>زيادة منصرف (عجز): ${money(Math.abs(n.left))} ج</b>`;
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
          hospInfo.innerHTML = `<span class="stl-hosp-pill">👥 ${numAr(atts.length)} حاضراً${share > 0 ? ` × ${money(share)} ج/عضو` : ''}</span>`;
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
            if (transSum) transSum.innerHTML = `${money(sum)} ج`;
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
            ? `<div class="alert ${pd > 0 ? 'warn' : ''}" style="margin-top:6px;font-size:12.5px">🚌 محصّل بإيصالات للنشاط: <b>${money(pd)} ج</b> (${numAr(cnt)} حجز)</div>`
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
          <div class="dlg-hd"><span class="dlg-ic">💡</span><h4>يوجد مبلغ متبقي لم يُحدَّد التصرف فيه (${money(amt)} ج.م)</h4></div>
          <div class="dlg-bd">
            <p><b>التفقيط:</b> ${esc(tafqeet(amt))}</p>
            <p class="muted" style="font-size:13px">كيف تم التصرف في هذا الفائض بالدفاتر؟ اختر الإجراء لإتمام اعتماد التسوية فوراً:</p>
            <div class="stl-surplus-opts">
              <button type="button" class="stl-surplus-btn" data-spact="ترحيل"><i>🔄</i><div><b>ترحيل المتبقي (${money(amt)} ج) للعهدة التالية</b><small>يظهر تلقائياً في التسوية القادمة لنفس صاحب العهدة</small></div></button>
              <button type="button" class="stl-surplus-btn" data-spact="توريد للبنك"><i>🏦</i><div><b>إيداع / توريد المتبقي (${money(amt)} ج) في البنك</b><small>يُقفل العهدة ويُثبت الإيداع في حـ/ 1102 البنك</small></div></button>
              <button type="button" class="stl-surplus-btn" data-spact="رد للخزينة"><i>💵</i><div><b>رد المتبقي (${money(amt)} ج) نقداً للخزينة</b><small>يُقفل العهدة ويُثبت الرد النقدي في حـ/ 1101 الخزينة</small></div></button>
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

  // ── المرحلتان 35 و 36: إقفال الفترات، مستندات بوابة العضو، الشكاوى، وطلبات التفعيل ──
  on('secSwitch', () => { const sp = sectionPages(), h = location.hash || ''; if (!sp.length) return;
    const inSec = sp.some(n => h.startsWith(n[0])), first = sp.find(n => n[0] !== '#/inbox') || sp[0];
    location.hash = inSec ? '#/home' : first[0]; toast(inSec ? 'تطبيق العضو' : secTitle()); });
  on('viewSwitch', () => { if (!isStaff() && S.kind === 'staff' && adminLocked()) { setAdminLock(false); logout(); return toast('للأمان: مرّت ساعة بدون نشاط. سجّل الدخول تاني لفتح لوحة الإدارة.', true); }
    S.viewAs = isStaff() ? 'member' : ''; try { localStorage.setItem('erp_view', S.viewAs); } catch (_) {}
    S.mySumAt = 0; S.trackAt = 0; location.hash = isStaff() ? '#/dash' : '#/home'; render(); toast(isStaff() ? 'لوحة الإدارة' : 'تطبيق العضو'); });
  app.querySelectorAll('[data-med]').forEach(b => b.onclick = () => reayatiOpen(b.dataset.med));
  on('prtMemberCert', () => { if (S.me && S.me.profile) printDoc(memberCertHTML(S.me.profile)); });
  on('walYear', b => { S.walY = b.dataset.y; softRender(); });
  on('prtMemberBen', async () => {
    const r = await call('BEN_MY');
    if (!r.success) return toast(r.message, true);
    printDoc(memberBenefitsPrintHTML(S.me.profile, r.benefits));
  });
  on('prtPersonBen', () => {
    if (S.person && S.personBen) printDoc(memberBenefitsPrintHTML(S.person, S.personBen));
  });
  app.querySelectorAll('[data-bmrep]').forEach(b => b.onclick = async () => {
    const r = await busy(b, () => call('GOV_BOARD_MEMBER_REPORT', { personId: b.dataset.bmrep }));
    if (!r.success || !r.report) return toast(r.message || 'تعذر تحميل التقرير', true);
    printDoc(boardMemberReportHTML(r.report));
  });
  const tktf = $('#tktf');
  if (tktf) tktf.onsubmit = async e => {
    e.preventDefault();
    const r = await busy(tktf.querySelector('[type=submit]'), () => call('TKT_CREATE', formData(tktf)));
    if (!r.success) { $('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
    toast(`تم إرسال رسالتك برقم ${r.ticket_no} ✓`); render();
  };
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

  const pw = $('#pw');
  if (pw) pw.onsubmit = async e => { e.preventDefault();
    const r = await busy(pw.querySelector('button'), () => call('CHANGE_PASSWORD', formData(pw)));
    if (!r.success) { $('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
    toast('اتغيرت كلمة المرور ✓ — وأُغلقت جلساتك على الأجهزة الأخرى'); S.me.mustChange = false; location.hash = '#/admin'; };
}

// جسر للوحدات المنفصلة (الدليل الطبي js/medical.js)
window.NKB = { call, esc, toast, numAr, openModal, closeModal, busy, formData, S, rerender: () => render() };
window.addEventListener('hashchange', () => {
  document.body.classList.remove('drawer-open');
  closeDP();
  if (dlgState) closeDlg(null);
  if (!$('#modal').hidden) closeModal();
  // الانتقال لتبويب/صفحة أخرى يبدأ من أعلى الصفحة (لا عند تغيير مرشحات نفس الصفحة)
  const base = (location.hash || '').split('?')[0], top = base !== lastRoute; lastRoute = base;
  const toTop = () => { window.scrollTo(0, 0); document.scrollingElement && (document.scrollingElement.scrollTop = 0); document.querySelectorAll('.main,.content').forEach(e => e.scrollTop = 0); };
  if (top) toTop();
  Promise.resolve(render()).finally(() => { if (top) requestAnimationFrame(toTop); });
});
let lastRoute = (location.hash || '').split('?')[0];
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
boot();
window.__erp = { S, call, grantRequestHTML, printDoc, closeModal };   // للاختبار الآلي ومعاينة النماذج
})();
