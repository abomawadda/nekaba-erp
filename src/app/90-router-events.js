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
  if (S.kind === 'staff') loadAdmin();   // تنزيل حزمة الإدارة بالتوازي مع GET_ME
  const r = await call('GET_ME');
  if (!r.success) return;
  S.me = r;
  if (S.kind === 'guest') { if (location.hash !== '#/events') location.hash = '#/events'; return render(); }
  if (!isStaff() && r.profile && /^(#\/home|#\/login|#?)$/.test(location.hash || '')) homeLoad();   // بيانات الرئيسية بالتوازي مع القوائم
  await Promise.all([loadLists(), isStaff() && (can('governance.view') || can('governance.manage')) ? loadGov() : null]);
  refreshNtf(); pushSync().then(() => { if (location.hash.startsWith('#/home') && S.me && S.me.profile) softRender(); }); if (!S.ntfTimer) S.ntfTimer = setInterval(() => { if (S.token && !document.hidden) refreshNtf(); }, 120000);
  if (isStaff() && r.mustChange) location.hash = '#/account';
  else if (!location.hash || location.hash === '#/login') location.hash = isStaff() ? '#/dash' : '#/home';
  render();
}
// فرع إداري في المُوجّه: يُحمّل حزمة الإدارة أولاً ثم يرسم شاشتها (ADM.routes)
async function admRoute(key, h, app) {
  if (!await loadAdmin()) {
    app.innerHTML = shell('تعذّر التحميل', '<div class="empty">تعذّر تحميل شاشات الإدارة — تحقّق من الاتصال.<div style="margin-top:10px"><button class="btn" data-act="admRetry">إعادة المحاولة</button></div></div>');
    bindPage(); const b = app.querySelector('[data-act=admRetry]'); if (b) b.onclick = () => render();
    return null;
  }
  return ADM.routes[key](h, app);
}
// بيانات الرئيسية: كل ما انتهت صلاحيته يُطلب في دفعة واحدة متوازية (بدل 4–5 دفعات متتالية)
const HOME_TTL = 60000;
const homeStale = () => [S.mySumAt, S.newsAt, S.trackAt].some(t => !t || Date.now() - t > HOME_TTL) || !S.promoAt;
let homeBusy = null;
function homeLoad() {
  if (homeBusy) return homeBusy;
  const pr = S.me.profile, who = pr.person.id, now = Date.now(), old = t => !t || now - t > HOME_TTL || S.homeFor !== who;
  const none = Promise.resolve(null), sum = old(S.mySumAt), news = old(S.newsAt), track = old(S.trackAt), promo = !S.promoAt || S.homeFor !== who;
  const before = JSON.stringify([S.mySum, S.homeNews, S.promo, S.homeTrack, S.homeDvb, S.homeSup, S.homePolls, S.homeRet, S.homeBv]);
  homeBusy = Promise.all([
    sum ? call('BEN_MY') : none, sum ? call('ACT_MY_BOOKINGS') : none,
    news ? call('NEWS_LIST', { limit: 12 }) : none, promo ? call('PROMO_MY') : none,
    track ? call('NTF_MINE') : none, track ? call('DVB_OFFERS') : none, track ? call('ACT_ATT_MINE') : none, track ? call('POLL_LIST') : none,
    track ? call('RET_MINE') : none, track && pr.boardRoleToday ? call('BVOTE_HOME') : none,
  ]).then(([bn, bk, nw, pm, t, dv, sp, pl, rt, bv]) => {
    if (!S.me || !S.me.profile || S.me.profile.person.id !== who) return false;   // خرج/تبدّل الحساب أثناء التحميل
    const at = Date.now();
    if (sum) {
      const total = bn.success ? bn.benefits?.total : null;
      S.mySum = { ben: total != null && total !== '' && Number.isFinite(+total) ? +total : null,
        first: bk.success && Array.isArray(bk.items) && !bk.items.length && !bn.benefits?.items?.length };
      S.mySumAt = at;
    }
    if (news) {
      S.homeNews = nw.success ? (nw.items || []).filter(n => n.active !== false && !['تهنئة','تعزية'].includes(n.category)).slice(0,3) : null;
      S.newsAt = at;
    }
    if (promo) { S.promo = pm.success ? pm : {}; S.promoAt = at; }
    if (track) { S.homeTrack = t.success ? t.items || [] : []; S.homeDvb = dv.success ? dv.items : []; S.homeSup = sp.success ? sp.items : [];
      S.homePolls = pl.success ? pl.items : []; S.homeRet = rt.success ? rt : null; S.homeBv = bv && bv.success ? bv : null; S.trackAt = at; }
    S.homeFor = who;
    return JSON.stringify([S.mySum, S.homeNews, S.promo, S.homeTrack, S.homeDvb, S.homeSup, S.homePolls, S.homeRet, S.homeBv]) !== before;
  }).finally(() => { homeBusy = null; });
  return homeBusy;
}
let renderSeq = 0;
async function render() {
  const app = $('#app'), h = location.hash || '#/login', seq = ++renderSeq;
  if (h.startsWith('#/verify/')) { app.innerHTML = verifyView(null); const r = await call('VERIFY_CARD', { token: h.split('/')[2] }); app.innerHTML = verifyView(r); return; }
  if (h.startsWith('#/join/')) return renderJoin(h.split('/')[2]);
  if (!S.token || !S.me || h === '#/login') { app.innerHTML = loginView(); return bindLogin(); }
  if (S.kind === 'guest') { document.title = APP_NAME; return renderGuest(); }
  // وضع «تحديث البيانات» من الرابط: صفحة الملف والأسرة فقط، بلا قوائم ولا سجلات ولا مستندات
  document.body.classList.toggle('upd-mode', S.kind === 'member' && updActive());
  if (S.kind === 'member' && updActive() && !h.startsWith('#/profile')) { location.hash = '#/profile'; return; }
  // من له دور إداري: حزمة الإدارة قبل الرسم (أزرار الإدارة داخل الشاشات المشتركة تُربط منها)
  if (needsAdmin() && !ADM.ready && !await loadAdmin()) toast('تعذّر تحميل أدوات الإدارة — تحقّق من الاتصال ثم حدّث الصفحة', true);
  let title = APP_NAME, body = '';
  if (!h.startsWith('#/person/')) S.personHash = null;
  document.body.classList.toggle('member-app', !isStaff());
  if (!isStaff() && (h.startsWith('#/dash') || h === '#/')) { location.hash = '#/home'; return; }
  if (isOfficer() && !officerAllowed(h)) { location.hash = '#/home'; return; }
  if (isRetMember() && !retAllowed(h)) { location.hash = '#/home'; return; }
  if (h.startsWith('#/dash')) { const r = await admRoute('dash', h, app); if (!r) return; ({ title, body } = r); }
  else if (h.startsWith('#/users')) { const r = await admRoute('users', h, app); if (!r) return; ({ title, body } = r); }
  else if (h.startsWith('#/audit')) { const r = await admRoute('audit', h, app); if (!r) return; ({ title, body } = r); }
  else if (h.startsWith('#/usage')) { const r = await admRoute('usage', h, app); if (!r) return; ({ title, body } = r); }
  else if (h.startsWith('#/calendar')) {
    title = 'التقويم'; S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>'));
    const gov = isStaff() && (can('governance.view') || can('governance.manage'));
    const [a, sm, mt] = await Promise.all([call('ACT_LIST', { all: true }), call('SUM_LIST'), gov ? call('GOV_LIST_MEETINGS') : null]);
    S.acts = a.success ? a.items : []; S.seasons = sm.success ? sm.items : []; S.meetings = mt && mt.success ? mt.items : (gov ? S.meetings : []);
    body = calendarView();
  }
  else if (h.startsWith('#/memberlists')) { const r = await admRoute('memberlists', h, app); if (!r) return; ({ title, body } = r); }
  else if (h.startsWith('#/annual')) { const r = await admRoute('annual', h, app); if (!r) return; ({ title, body } = r); }
  else if (h.startsWith('#/help')) { title = 'المساعدة'; body = helpView(); }
  else if (h.startsWith('#/archive')) { const r = await admRoute('archive', h, app); if (!r) return; ({ title, body } = r); }
  else if (h.startsWith('#/inbox')) { const r = await admRoute('inbox', h, app); if (!r) return; ({ title, body } = r); }
  else if (h.startsWith('#/myrequests')) {
    title = 'طلباتي'; S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>'));
    const r = await call('NTF_MINE'); if (!r.success) return toast(r.message, true); S.myReq = r.items; body = myReqView();
  }
  else if (h.startsWith('#/tickets')) {
    title = isStaff() ? 'شكاوى ومقترحات الأعضاء' : 'الشكاوى والمقترحات'; S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>'));
    const r = await call('TKT_LIST', { mine: !isStaff() }); if (!r.success) return toast(r.message, true); S.tickets = r; body = ticketsView();
  }
  else if (h.startsWith('#/joinlinks')) { const r = await admRoute('joinlinks', h, app); if (!r) return; ({ title, body } = r); }
  else if (h.startsWith('#/activations')) { const r = await admRoute('activations', h, app); if (!r) return; ({ title, body } = r); }
  else if (h.startsWith('#/home')) {
    title = 'الرئيسية';
    if (S.me.profile) {
      // عرض فوري من آخر بيانات محفوظة ثم تحديث هادئ بالخلفية؛ أول مرة: كل الطلبات دفعة واحدة متوازية
      const who = S.me.profile.person.id, have = S.homeFor === who && S.mySum && S.homeTrack;
      if (!have) { S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>')); await homeLoad(); }
      else if (homeStale()) homeLoad().then(ch => { if (ch && (location.hash || '').startsWith('#/home') && $('#modal').hidden) softRender(); });
    } else if (!S.newsAt || Date.now() - S.newsAt > 60000) { const r = await call('NEWS_LIST', { limit: 3 }); S.homeNews = r.success ? r.items : []; S.newsAt = Date.now(); }
    body = S.me.profile ? homeView() : '<div class="empty">الحساب مش مربوط بملف عضو</div>';
  }
  else if (h === '#/telecom' || h === '#/telecom/gold' || h === '#/telecom/business') { title = 'الإنترنت والموبايل'; const res=await call('DEV_NET_LIST');
    body=res.success&&Array.isArray(res.catalog)?Telecom.view(res.catalog):'<div class="card">تعذر تحميل الباقات. تحقق من الاتصال ثم أعد المحاولة.</div>'; }
  else if (h.startsWith('#/services')) { title = 'الخدمات'; body = servicesView(); }
  else if (h.startsWith('#/more')) { title = 'المزيد'; body = moreView(); }
  else if (h.startsWith('#/occasions')) { title = 'المناسبات والتهاني'; S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>')); body = await window.SOC.route(); }
  else if (h.startsWith('#/promotions')) { const r = await admRoute('promotions', h, app); if (!r) return; ({ title, body } = r); }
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
  else if (h.startsWith('#/family')) { title = 'أسرتي'; body = S.me.profile ? familyView(S.me.profile, false) : '<div class="empty">الحساب مش مربوط بملف عضو</div>'; }
  else if (h.startsWith('#/account')) { title = 'حسابي'; S.sec = null; if (S.kind === 'staff') { const mr = await call('SYS_MY_ROLES'); S.myRoles = mr.success ? mr : null; } body = accountView(); if (isStaff()) setTimeout(loadSec, 0); }
  else if (h.startsWith('#/admin')) { const r = await admRoute('admin', h, app); if (!r) return; ({ title, body } = r); }
  else if (h.startsWith('#/former')) { const r = await admRoute('former', h, app); if (!r) return; ({ title, body } = r); }
  else if (h.startsWith('#/person/')) { const r = await admRoute('person/', h, app); if (!r) return; ({ title, body } = r); }
  else if (h.startsWith('#/requests')) { const r = await admRoute('requests', h, app); if (!r) return; ({ title, body } = r); }
  else if (h.startsWith('#/lists')) { const r = await admRoute('lists', h, app); if (!r) return; ({ title, body } = r); }
  else if (h.startsWith('#/history')) {
    title = 'سجلي مع النقابة'; S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>'));
    if (!S.hist || Date.now() - (S.histAt || 0) > 60000) { const r = await call('MY_HISTORY'); S.hist = r.success ? r.items : []; S.histAt = Date.now(); } body = historyView();
  }
  else if (h.startsWith('#/profadmin')) { const r = await admRoute('profadmin', h, app); if (!r) return; ({ title, body } = r); }
  else if (h.startsWith('#/trips')) {
    if (isStaff() || can('activities.manage')) { const r = await admRoute('trips', h, app); if (!r) return; ({ title, body } = r); }
    else {   // العضو: شاشته في حزمة العضو (مفتوحة للحجز · شاركت فيها · سابقة)
      title = 'الأنشطة والرحلات'; S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>'));
      const [r, bk] = await Promise.all([call('ACT_LIST'), call('ACT_MY_BOOKINGS')]);
      S.acts = r.success ? r.items : []; S.myBk = bk.success ? bk.items : []; body = memberActsView();
    }
  }
  else if (h.startsWith('#/ntfadmin')) { const r = await admRoute('ntfadmin', h, app); if (!r) return; ({ title, body } = r); }
  else if (h.startsWith('#/council')) {
    const ib = h.startsWith('#/council/inbox'); title = ib ? 'رسائل الأعضاء' : 'مجلسك'; S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>'));
    body = await councilLoad(ib); if (body == null) return;
  }
  else if (h.startsWith('#/myboard')) {
    title = 'مجلس الإدارة';
    if (!isBoardToday()) { location.hash = '#/home'; return; }
    const mbWho = S.me.profile.person.id + ':' + S.kind + ':' + can('users.manage');   // الكاش لصاحبه فقط (خروج ودخول حساب آخر في نفس التبويب)
    if (!S.myBoard || S.myBoardFor !== mbWho || Date.now() - (S.myBoardAt || 0) > 60000) {
      S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>'));
      const [r, bv] = await Promise.all([call('BOARD_ME'), S.homeBv ? Promise.resolve({ success: true, ...S.homeBv }) : call('BVOTE_HOME')]);
      if (!r.success) { toast(r.message, true); location.hash = '#/home'; return; }
      S.myBoard = r; S.myBoardAt = Date.now(); S.myBoardFor = mbWho; if (bv.success) S.homeBv = bv;
    }
    body = myBoardView(h.split('/')[2] || '');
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
  else if (h.startsWith('#/retireadmin')) { const r = await admRoute('retireadmin', h, app); if (!r) return; ({ title, body } = r); }
  else if (h.startsWith('#/fair/')) { const r = await admRoute('fair/', h, app); if (!r) return; ({ title, body } = r); }
  else if (h.startsWith('#/boardreport')) { const r = await admRoute('boardreport', h, app); if (!r) return; ({ title, body } = r); }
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
    S.trip = r.activity; S.tripFb = null;
    if (['انتهى', 'مغلق'].includes(S.trip.status) && !S.trip.books) { const f = await call('ACT_FEEDBACK_GET', { activityId: S.trip.id }); S.tripFb = f.success ? f : null; }
    body = supCheckinCard(S.trip) + tripView();
  }
  else if (h.startsWith('#/mytrips')) {
    title = 'حجوزاتي'; S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>'));
    const [r, dv] = await Promise.all([call('ACT_MY_BOOKINGS'), call('DVB_MY')]); S.myBk = r.success ? r.items : []; S.dvbMy = dv.success ? dv.items : []; body = myTripsView();
  }
  else if (h.startsWith('#/actadmin/')) { const r = await admRoute('actadmin/', h, app); if (!r) return; ({ title, body } = r); }
  else if (h.startsWith('#/notifications')) {
    title = 'الإشعارات'; S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>'));
    if (!S.ntfNoFetch) await Promise.all([refreshNtf(), pushState().then(v => S.pushSt = v)]);
    S.ntfNoFetch = 0; body = notificationsView();
    if (+(S.ntf || {}).unread) { await call('NTF_READ'); S.ntf.unread = 0; S.ntfCount = (S.ntf.tasks || []).reduce((a, t) => a + +t.count, 0); }
  }
  else if (h.startsWith('#/reports')) { const r = await admRoute('reports', h, app); if (!r) return; ({ title, body } = r); }
  else if (h==='#/netadmin') { const r=await admRoute('netadmin',h,app);if(!r)return;({title,body}=r); }
  else if (h.startsWith('#/devadmin')) { const r = await admRoute('devadmin', h, app); if (!r) return; ({ title, body } = r); }
  else if (h.startsWith('#/dvbadmin')) { const r = await admRoute('dvbadmin', h, app); if (!r) return; ({ title, body } = r); }
  else if (h.startsWith('#/devices')) {
    title = 'حجز الأجهزة'; S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>'));
    const [o, t] = await Promise.all([call('DVB_OFFERS'), call('DVB_TYPES')]);
    S.dvbOffers = o.success ? o.items : []; S.dvbTypes = t.success ? t.items : []; body = dvbMemberView();
  }
  else if (h.startsWith('#/umrah')) {
    S.devPage = h.startsWith('#/umrah') ? 'umrah' : 'devices';
    title = S.devPage === 'umrah' ? 'العمرة والحج' : 'أجهزة بالتقسيط'; S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>'));
    const [o,mine] = await Promise.all([call('DEV_OFFERS'),call('DEV_PJ_MINE')]);
    S.pjMineError=mine.success?'':(mine.message||'تعذّر تحميل حجوزاتك');
    S.pjMine=mine.success?mine.items:[];
    S.devOffers = o.success ? o.items : []; body = Pilgrimage.mine()+devicesView();
  }
  else if (h.startsWith('#/grantsadmin')) { const r = await admRoute('grantsadmin', h, app); if (!r) return; ({ title, body } = r); }
  else if (h.startsWith('#/grants')) {
    title = 'الدعم النقدي'; S.quiet || (app.innerHTML = shell(title, '<div class="spin"></div>'));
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
  else if (h.startsWith('#/sumadmin/')) { const r = await admRoute('sumadmin/', h, app); if (!r) return; ({ title, body } = r); }
  else if (h.startsWith('#/mypromo')) {
    title = 'الترقيات'; if (!S.promoAt) { const r = await call('PROMO_MY'); S.promo = r.success ? r : {}; S.promoAt = Date.now(); } body = myPromoView();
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
  else if (h.startsWith('#/garoster')) { const r = await admRoute('garoster', h, app); if (!r) return; ({ title, body } = r); }
  else if (h.startsWith('#/benmatrix')) { const r = await admRoute('benmatrix', h, app); if (!r) return; ({ title, body } = r); }
  else if (h.startsWith('#/bendist')) { const r = await admRoute('bendist', h, app); if (!r) return; ({ title, body } = r); }
  else if (h.startsWith('#/benefits')) { const r = await admRoute('benefits', h, app); if (!r) return; ({ title, body } = r); }
  else if (['#/finance', '#/payreqs', '#/cheques', '#/cheque/', '#/receipts', '#/trial', '#/statements', '#/budget', '#/bankaccts', '#/bank', '#/chqbooks', '#/settlements', '#/dues', '#/policy', '#/periods', '#/journal', '#/parties', '#/ledger/', '#/entries'].some(x => h.startsWith(x))) { const r = await admRoute('finance', h, app); if (!r) return; ({ title, body } = r); }
  else if (h.startsWith('#/guests')) { const r = await admRoute('guests', h, app); if (!r) return; ({ title, body } = r); }
  else if (h.startsWith('#/elections')) { const r = await admRoute('elections', h, app); if (!r) return; ({ title, body } = r); }
  else if (h.startsWith('#/board') || h.startsWith('#/meetings') || h.startsWith('#/meeting/') || h.startsWith('#/decisions')) { const r = await admRoute('board', h, app); if (!r) return; ({ title, body } = r); }
  else { location.hash = isStaff() ? '#/dash' : '#/home'; return; }
  if (seq !== renderSeq) return;   // انتقل المستخدم لشاشة أخرى أثناء التحميل: لا نرسم فوقها شاشة قديمة
  closeDP();
  app.innerHTML = shell(title, body);
  bindPage();
  if (h === '#/telecom' || h === '#/telecom/gold' || h === '#/telecom/business') { if(app.querySelector(".net-unit"))Telecom.bind(app); }
  if (h.startsWith('#/medical')) window.MED.bind(app);
  if (h.startsWith('#/occasions') && window.SOC) { window.SOC.bind(app); window.SOC.popup(); }
  enhanceUI(app);
}

// إعادة رسم هادئة: بلا شاشة تحميل وبنفس موضع التمرير (بعد إجراءات داخل الصفحة)
async function softRender() {
  const se = document.scrollingElement || document.documentElement, y = se.scrollTop, inner = [...document.querySelectorAll('.main,.content')].map(e => e.scrollTop);
  S.quiet = true; try { await render(); } finally { S.quiet = false; }
  se.scrollTop = y; document.querySelectorAll('.main,.content').forEach((e, i) => { if (inner[i]) e.scrollTop = inner[i]; });
}
// ───────── الأحداث ─────────
function bindPage(gridOnly) {
   
  const app = $('#app');
  const on = (act, fn) => app.querySelectorAll(`[data-act=${act}]`).forEach(b => b.onclick = () => fn(b));
  on('promoCardSave', () => promoCardPNG());
  if (location.hash.startsWith('#/joinlinks')) { bindJoinAdmin(); S.joinAdm = null; }
  bindUpdBanner();
  bindCheckin();
  bindPolls();
  bindBoardVote();
  bindMyBoard(); bindCouncil();
  bindNtf();
  // الضغط مجدداً على الرئيسية يعيد العضو إلى بداية البطاقة بعد التمرير.
  if (location.hash === '#/home') {
    const home = app.querySelector('.mnav a[href="#/home"]');
    if (home) home.addEventListener('click', scrollPageToTop);
  }
  app.querySelectorAll('[data-act=hmMine]').forEach(b => b.onclick = hmMineSheet);
  { const m = location.hash.match(/^#\/profile\/([a-z]+)/), el = m && document.getElementById('mp-' + m[1]);
    if (el && S.mpScrolled !== location.hash) { S.mpScrolled = location.hash; setTimeout(() => el.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60); } else if (!m) S.mpScrolled = null; }
  app.querySelectorAll('[data-hnews]').forEach(b => {
    const n = S.homeNews[b.dataset.hnews];
    b.onclick = () => openModal(`<h3>أخبار النقابة</h3><article class="hn-detail">${hmNewsMeta(n)}<h2>${esc(n.title)}</h2><p>${esc(n.body || '')}</p></article>`);
  });
  app.querySelectorAll('[data-act=hmAll]').forEach(b => b.onclick = () => { S.hmAll = !S.hmAll; softRender(); });
  if (!gridOnly) bindGrids();
   
   
   
   
   
  app.querySelectorAll('[data-cal]').forEach(b => b.onclick = () => { const k = +b.dataset.cal, n = new Date(), m = S.calM || new Date(n.getFullYear(), n.getMonth(), 1);
    S.calM = k ? new Date(m.getFullYear(), m.getMonth() + k, 1) : new Date(n.getFullYear(), n.getMonth(), 1); render(); });
   
  hydratePhotos();
  if ($('#mqr')) drawCardQR(location.hash.startsWith('#/person/') ? S.person.person.id : null);
   
   
  app.querySelectorAll('[data-grtprint]').forEach(b => b.onclick = () => {
    const g = [...(S.grtList || []), ...(S.grtMy || []), ...((S.payReqs && S.payReqs.approvedGrants) || [])].find(x => x.id === b.dataset.grtprint);
    if (g) printDoc(grantRequestHTML(g));
  });
  app.querySelectorAll('[data-fbstar]').forEach(b => b.onclick = () => { S.fbPick = +b.dataset.fbstar; app.querySelectorAll('[data-fbstar]').forEach(x => x.classList.toggle('on', +x.dataset.fbstar <= S.fbPick)); });
  app.querySelectorAll('[data-act=fbSave]').forEach(b => b.onclick = async () => {
    const rating = S.fbPick || (S.tripFb && S.tripFb.mine && S.tripFb.mine.rating); if (!rating) return toast('اختر عدد النجوم أولاً', true);
    const r = await busy(b, () => call('ACT_FEEDBACK', { activityId: S.trip.id, rating, comment: (app.querySelector('#fbComment') || {}).value || '' }));
    if (!r.success) return toast(r.message, true); S.tripFb = r; S.fbPick = 0; toast('شكراً على تقييمك ⭐'); render(); });
  app.querySelectorAll('[data-act=bkPrint]').forEach(b => b.onclick = () => { const a = S.trip, mb = a && a.myBooking; if (mb) printDoc(bookingHTML(mb, a, (S.me.profile || {}).person || {})); });
  app.querySelectorAll('[data-act=myCrPrint]').forEach(b => b.onclick = () => { const pr = S.me.profile; printDoc(changeReqHTML((pr.requests || []).filter(r => r.status === 'معلّق'), pr.person)); });
  loadDocBoxes();
  const hq = $('#helpq'); if (hq) hq.oninput = () => { S.helpQ = hq.value; const pos = hq.selectionStart; render().then(() => { const n = $('#helpq'); if (n) { n.focus(); n.setSelectionRange(pos, pos); } }); };
  const ha = $('#helpall'); if (ha) ha.onchange = () => { S.helpAll = ha.checked; render(); };
  app.querySelectorAll('[data-grtdocs]').forEach(b => b.onclick = () => { const box = app.querySelector(`[data-grtdocbox="${b.dataset.grtdocs}"]`);
    if (box.innerHTML) { box.innerHTML = ''; return; } box.innerHTML = docsBox('grant', b.dataset.grtdocs, '📎 مستندات الطلب (صور أو PDF)').replace('class="card docbox"', 'class="docbox inl"'); loadDocBoxes(); });
   
  app.querySelectorAll('tr[data-docopen]').forEach(tr => tr.onclick = ev => { if (!ev.target.closest('a')) openDoc(tr.dataset.docopen); });
   
   
  app.querySelectorAll('[data-act=cardPrint]').forEach(b => b.onclick = () => { document.body.dataset.printCard = 1; window.print(); delete document.body.dataset.printCard; });
  app.querySelectorAll('[data-act=logout]').forEach(b => b.onclick = async () => {
    const ok = await uiConfirm({ title: 'تسجيل الخروج', msg: 'هل تود إنهاء الجلسة الحالية وتسجيل الخروج من المنظومة؟', tone: 'info', okText: 'تسجيل الخروج' });
    if (ok) { await pushDisable(true); logout(); }
  });
  on('pushOn', b => busy(b, pushEnable));
  on('pushOff', b => busy(b, () => pushDisable()));
  on('pushHelp', () => toast('افتح إعدادات الموقع في المتصفح (🔒 جنب العنوان) ← الإشعارات ← سماح، وبعدين ارجع هنا'));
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

   
   
   

  app.querySelectorAll('[data-histg]').forEach(b => b.onclick = () => { S.histG = b.dataset.histg; render(); });
   
  on('mpPhoto', () => openModal(photoModal(S.me.profile.person), () => bindPhotoModal(S.me.profile.person)));
  on('mpPdf', () => { const pr = S.me.profile; if (pr) printDoc(myProfileDocHTML(pr)); });
  on('mpShare', async () => { const p = S.me.profile && S.me.profile.person; if (!p) return; const text = myProfileShareText(p);
    try { if (navigator.share) { await navigator.share({ title: 'بيانات العضو — ' + p.full_name, text }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(text); toast('اتنسخت البيانات ✓ الصقها في أي مكان'); } catch { toast('المشاركة غير مدعومة على الجهاز ده', true); } });
  on('crAll', () => { S.crAll = !S.crAll; softRender(); });
  app.querySelectorAll('[data-mpgo]').forEach(b => b.onclick = () => { const el = document.getElementById(b.dataset.mpgo); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); });

   
   

  // ── المجلس ──

  // ── الأنشطة ──
  app.querySelectorAll('[data-trip]').forEach(c => c.onclick = e => { if (e.target.closest('[data-books-sso]')) return; location.hash = '#/trip/' + c.dataset.trip; });
  // شاشة الأنشطة للعضو: إضافة نشاط للتقويم (.ics) وطي/فتح الأنشطة السابقة
  on('maIcs', b => { const a = (S.acts || []).find(x => x.id === b.dataset.id); if (!a) return;
    const url = URL.createObjectURL(new Blob([actIcs(a)], { type: 'text/calendar;charset=utf-8' })), l = document.createElement('a');
    l.href = url; l.download = (a.code || 'nekaba-activity') + '.ics'; document.body.appendChild(l); l.click(); l.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000); toast('افتح الملف لإضافته للتقويم ✓'); });
  on('maPastAll', () => { S.maPastAll = !S.maPastAll; softRender(); });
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
    if (!r.success) return toast(r.message, true); toast(+r.refund ? `اتلغى — هيترد لك ${r.refund}` : 'اتلغى الحجز'); render(); });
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
    sumCall(b, 'SUM_APOLOGIZE_MY', { applicationId: b.dataset.id, reason }, r => +r.refund ? `اتسجل الاعتذار — هيترد لك ${r.refund}` : 'اتسجل الاعتذار');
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
  on('swAccept', b => sumCall(b, 'SUM_SWAP_ACCEPT', { swapId: b.dataset.id, accept: b.dataset.v === '1' }, () => b.dataset.v === '1' ? 'وافقت — بانتظار اعتماد الإدارة' : 'اترفض'));

  // ── المنح ──
  const gaf = $('#gaf');
  if (gaf) {
    const sync = () => {
      const t = (S.grtTypes || []).find(x => x.code === gaf.type.value);
      $('#gother').hidden = gaf.who.value !== 'other';
      const rel = gaf.who.value === 'other' ? gaf.subject_relation.value : (gaf.who.selectedOptions[0]?.dataset.rel || 'العضو');
      const calc = calcGrantRate(t, rel, !!S.grtIsBoard);
      const ab = $('#grtAmtBox');
      if (ab) ab.innerHTML = calc ? `<div class="alert ok" style="margin:0">💰 <b>المبلغ المقرر لهذه الحالة: ${money(calc.amount)}</b></div>` : '';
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
  const grtDo = async (b, action, extra, msg) => { const r = await busy(b, () => call(action, extra)); if (!r.success) return toast(r.message, true); toast(msg); render(); };
  on('grtCancel', async b => {
    const ok = await uiConfirm({ title: 'إلغاء طلب المنحة', msg: 'هل تود إلغاء طلب المنحة المقدّم؟', tone: 'bad', okText: 'إلغاء الطلب' });
    if (ok) grtDo(b, 'GRT_CANCEL_MY', { requestId: b.dataset.id }, 'اتلغى الطلب');
  });

  bindDvb(app, on);
  // ── الأجهزة ──
  if(app.querySelector('.pj')) Pilgrimage.bind(app,Pilgrimage.visible());
  const devDo = async (b, action, extra, msg) => { const r = await busy(b, () => call(action, extra)); if (!r.success) return toast(r.message, true); toast(msg); render(); };
  app.querySelectorAll('form[data-devorder]').forEach(f => f.onsubmit = e => { e.preventDefault();
    devDo(f.querySelector('button'), 'DEV_ORDER', { itemId: f.dataset.devorder, ...formData(f) }, 'اتسجل الحجز ✓ — المسئول هيأكد معاك'); });
  on('pjCancel',async b=>{
    const row=S.pjMine.find(x=>x.id===b.dataset.id);
    if(row&&await uiConfirm('إلغاء طلب حجز '+row.title+'؟'))devDo(b,'DEV_PJ_CANCEL',{bookingId:row.id,offerId:row.offer_id},'تم الإلغاء');
  });
  on('devCancel', async b => {
    const ok = await uiConfirm({ title: 'إلغاء حجز العرض / الجهاز', msg: 'هل تود إلغاء حجزك من هذا العرض؟', tone: 'bad', okText: 'إلغاء الحجز' });
    if (ok) devDo(b, 'DEV_CANCEL_MY', { orderId: b.dataset.id }, 'اتلغى');
  });

  // ── التقارير ومركز التقارير المؤسسية ──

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

  // ── المالية ──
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

  // ── طلبات الصرف واستخراج الشيكات (FIN_PAY_*) ──

  on('benView', b => {
    const x = (S._benItems || [])[+b.dataset.bidx]; if (!x) return;
    if (!isStaff() || location.hash.startsWith('#/mybenefits')) {
      const yr = String(x.date || '').slice(0, 4), t = memBenText(x);
      const sameYr = (S._benItems || []).filter(y => String(y.date || '').slice(0, 4) === yr);
      return openModal(`<h3>${KIND_ICON[x.kind] || '🎁'} ${esc(x.category)}</h3>
        <div class="ben-mv"><b>${money(x.amount)}</b><span>📅 ${dt(x.date)}</span></div>
        <div style="display:grid;gap:6px;margin-top:8px">
          ${t ? kvh('التفاصيل', esc(t)) : ''}
          ${kvh('استفاداتك في ' + esc(yr), `${numAr(sameYr.length)} ميزة بإجمالي ${money(sameYr.reduce((a, y) => a + +y.amount, 0))}`)}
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
        ${kvh('القيمة', `<b style="font-size:17px;color:var(--brand)">${money(x.amount)}</b>`)}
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

  // ── المرحلتان 35 و 36: إقفال الفترات، مستندات بوابة العضو، الشكاوى، وطلبات التفعيل ──
  on('secSwitch', () => { const sp = sectionPages(), h = location.hash || ''; if (!sp.length) return;
    const inSec = sp.some(n => h.startsWith(n[0])), first = sp.find(n => n[0] !== '#/inbox') || sp[0];
    location.hash = inSec ? '#/home' : first[0]; toast(inSec ? 'تطبيق العضو' : secTitle()); });
  on('viewSwitch', () => { if (!isStaff() && S.kind === 'staff' && adminLocked()) { setAdminLock(false); logout(); return toast('للأمان: مرّت ساعة بدون نشاط. سجّل الدخول تاني لفتح لوحة الإدارة.', true); }
    S.viewAs = isStaff() ? 'member' : ''; try { localStorage.setItem('erp_view', S.viewAs); } catch (_) {}
    S.mySumAt = 0; S.trackAt = 0; location.hash = isStaff() ? '#/dash' : '#/home'; render(); toast(isStaff() ? 'لوحة الإدارة' : 'تطبيق العضو'); });
  on('prtMemberCert', () => { if (S.me && S.me.profile) printDoc(memberCertHTML(S.me.profile)); });
  on('walYear', b => { S.walY = b.dataset.y; S.walM = null; softRender(); });
  on('walPt', b => { if (b.dataset.y) S.walY = b.dataset.y, S.walM = null; else S.walM = S.walM === +b.dataset.i ? null : +b.dataset.i; softRender(); });
  on('prtMemberBen', async () => {
    const r = await call('BEN_MY');
    if (!r.success) return toast(r.message, true);
    printDoc(memberBenefitsPrintHTML(S.me.profile, r.benefits));
  });
  const tktf = $('#tktf');
  if (tktf) tktf.onsubmit = async e => {
    e.preventDefault();
    const r = await busy(tktf.querySelector('[type=submit]'), () => call('TKT_CREATE', formData(tktf)));
    if (!r.success) { $('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
    toast(`تم إرسال رسالتك برقم ${r.ticket_no} ✓`); render();
  };

  const pw = $('#pw');
  if (pw) pw.onsubmit = async e => { e.preventDefault();
    const r = await busy(pw.querySelector('button'), () => call('CHANGE_PASSWORD', formData(pw)));
    if (!r.success) { $('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
    toast('اتغيرت كلمة المرور ✓ — وأُغلقت جلساتك على الأجهزة الأخرى'); S.me.mustChange = false; location.hash = '#/admin'; };
  if (ADM.bind.bindPage) ADM.bind.bindPage({ gridOnly, app, on, pr, pid, swapForm, sumCall, grtDo, devDo });   // ربط عناصر الشاشات الإدارية (حزمة الإدارة)
}

// جسر للوحدات المنفصلة (الدليل الطبي js/medical.js)
window.NKB = { ppName, call, esc, toast, numAr, openModal, closeModal, busy, formData, S, rerender: () => render(), srchScore, pagerHTML, bindPager, pgClamp, PG_SIZE, dt, cardQRInto, erpDoc, printDoc, todayEg };
function scrollPageToTop() {
  window.scrollTo(0, 0);
  if (document.scrollingElement) document.scrollingElement.scrollTop = 0;
  document.querySelectorAll('.main,.content').forEach(e => e.scrollTop = 0);
}
window.addEventListener('hashchange', () => {
  document.body.classList.remove('drawer-open');
  closeDP();
  if (dlgState) closeDlg(null);
  if (!$('#modal').hidden) closeModal();
  // الانتقال لتبويب/صفحة أخرى يبدأ من أعلى الصفحة (لا عند تغيير مرشحات نفس الصفحة)
  const base = (location.hash || '').split('?')[0], top = base !== lastRoute; lastRoute = base;
  if (top) scrollPageToTop();
  Promise.resolve(render()).finally(() => { if (top) requestAnimationFrame(scrollPageToTop); });
});
let lastRoute = (location.hash || '').split('?')[0];
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
boot();
window.__erp = { S, call, grantRequestHTML, printDoc, closeModal };   // للاختبار الآلي ومعاينة النماذج
