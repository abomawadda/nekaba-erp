// ───────── «مجلسك» (#/council): يتعرّف العضو على مجلس الإدارة ويتواصل معه داخل التطبيق ─────────
// بطاقة لكل عضو مجلس (المنصب، سنوات الخدمة، نبذة، الملفات التي يتولاها، مواعيد التواجد، سرعة الرد، التقييم)
// + «مين يساعدك؟» يقترح المسئول حسب موضوعك + رسائل خاصة بالرد والتقييم.
// بقرار النقابة (248): تظهر بيانات التواصل الرسمية (الموبايل/الواتساب/البريد) بضغطة للاتصال. صندوق الرسائل وملفه في #/council/inbox.
const CN_TOPIC_IC = { 'الرحلات والأنشطة': '🚌', 'المنح والرعاية الاجتماعية': '🎁', 'الرعاية الطبية': '🩺', 'المصايف': '🏖️', 'حجز الأجهزة': '📱', 'العمرة والحج': '🕋', 'الكتب': '📚', 'الترقيات وشئون العاملين': '📈', 'الاشتراكات والمالية': '💰', 'الشكاوى والمقترحات': '💬', 'أخرى': '✳️' };
const cnInit = n => nameTokens(n || '').slice(0, 2).map(w => w[0]).join(' ');
const cnYears = d => { if (!d) return ''; const y = Math.floor((Date.now() - new Date(d)) / 3.156e10); return y >= 1 ? `${numAr(y)} ${y === 1 ? 'سنة' : y === 2 ? 'سنتين' : y <= 10 ? 'سنوات' : 'سنة'} في المجلس` : 'عضو جديد بالمجلس'; };
const cnSpeed = h => h == null ? '' : +h < 1 ? '⚡ يرد عادة خلال ساعة' : +h <= 24 ? `⚡ يرد عادة خلال ${numAr(Math.ceil(+h))} ساعة` : `يرد عادة خلال ${numAr(Math.ceil(+h / 24))} يوم`;
const cnRoleCls = r => /رئيس/.test(r) ? 'pres' : /الأمين العام|أمين الصندوق|نائب/.test(r) ? 'off' : '';

function councilCard(b, hl) {
  const ports = b.portfolios || [];
  return `<div class="cn-card ${cnRoleCls(b.role)}${hl ? ' hl' : ''}" data-cn="${b.id}">
    <div class="cn-top"><span class="cn-av">${esc(cnInit(b.name))}</span>
      <div class="cn-who"><b>${esc(b.name)}</b><span class="cn-role">${esc(b.role)}</span><small>${cnYears(b.since)}</small></div></div>
    <div class="cn-ct">${b.phone ? `<a href="tel:${esc(String(b.phone).replace(/[^\d+]/g, ''))}"><i>📞</i><span class="mono" dir="ltr">${esc(b.phone)}</span></a>` : ''}${b.email ? `<a href="mailto:${esc(b.email)}"><i>✉️</i><span dir="ltr">${esc(b.email)}</span></a>` : ''}</div>
    ${b.bio ? `<p class="cn-bio">${esc(b.bio)}</p>` : ''}
    ${ports.length ? `<div class="cn-ports">${ports.map(t => `<span>${CN_TOPIC_IC[t] || '•'} ${esc(t)}</span>`).join('')}</div>` : ''}
    <div class="cn-meta">${b.hours ? `<span>🕘 ${esc(b.hours)}</span>` : ''}${cnSpeed(b.replyHrs) ? `<span>${cnSpeed(b.replyHrs)}</span>` : ''}${b.stars ? `<span>⭐ ${numAr(b.stars)}</span>` : ''}</div>
    <div class="cn-acts">${b.phone ? `<a class="btn sm" href="tel:${esc(String(b.phone).replace(/[^\d+]/g, ''))}">📞 اتصال</a>` : ''}
      ${b.wa ? `<a class="btn sm cn-wa" target="_blank" rel="noopener" href="https://wa.me/2${esc(String(b.wa).replace(/\D/g, '').replace(/^2?0/, '0'))}">🟢 واتساب</a>` : ''}
      ${b.accepts && b.id !== S.me.profile.person.id ? `<button type="button" class="btn sm sec" data-cnmsg="${b.id}">💬 رسالة</button>` : ''}</div></div>`;
}

function councilView() {
  const d = S.council || {}, L = d.items || [], mine = d.mine || [], topic = S.cnTopic || '';
  const match = topic ? L.filter(b => (b.portfolios || []).includes(topic)) : [];
  const off = L.filter(b => cnRoleCls(b.role)), rest = L.filter(b => !cnRoleCls(b.role));
  const ago = t => dt(String(t).slice(0, 10));
  return `<div class="tkh cn-hero"><div class="tkh-bg"></div>
      <div class="tkh-top"><span class="tkh-ic">🏛️</span><div><h2>مجلسك</h2><small>تعرّف على مجلس إدارة نقابتك وتواصل معه مباشرة</small></div></div>
      <div class="tkh-ks"><div><b>${numAr(L.length)}</b><small>عضو مجلس</small></div><div><b>${numAr(L.reduce((a, b) => a + (+b.replies || 0), 0))}</b><small>رسالة تم الرد عليها</small></div><div><b>${numAr(mine.length)}</b><small>رسائلك</small></div></div>
      ${d.isBoard ? `<a class="ma-hlink" href="#/council/inbox">📥 صندوق رسائلي كعضو مجلس${+d.unread ? ` (${numAr(d.unread)} بانتظار الرد)` : ''} ‹</a>` : ''}</div>
    <div class="m-sec cn-help"><div class="m-sec-hd"><h3>🧭 مين يساعدك؟</h3></div>
      <div class="cn-topics">${(d.topics || []).map(t => `<button type="button" class="${t === topic ? 'on' : ''}" data-cntopic="${esc(t)}">${CN_TOPIC_IC[t] || ''} ${esc(t)}</button>`).join('')}</div>
      ${topic ? (match.length ? `<div class="cn-grid">${match.map(b => councilCard(b, true)).join('')}</div>`
        : `<div class="muted cn-nomatch">لم يحدد أحد من المجلس هذا الملف بعد — راسل الأمين العام أو أي عضو وسيوجّه رسالتك.</div>`) : '<div class="muted cn-nomatch">اختر موضوعك ونرشّح لك عضو المجلس المسئول عنه.</div>'}</div>
    <div class="m-sec"><div class="m-sec-hd"><h3>هيئة المكتب</h3></div><div class="cn-grid">${off.map(b => councilCard(b)).join('')}</div></div>
    <div class="m-sec"><div class="m-sec-hd"><h3>أعضاء المجلس</h3></div><div class="cn-grid">${rest.map(b => councilCard(b)).join('')}</div></div>
    ${mine.length ? `<div class="m-sec"><div class="m-sec-hd"><h3>✉️ رسائلي للمجلس</h3></div>${mine.map(m => `<div class="cn-msg">
      <div class="cn-mh"><b>إلى ${esc(m.toName)}</b><span>${CN_TOPIC_IC[m.topic] || ''} ${esc(m.topic)} · ${ago(m.at)}</span></div>
      <p>${esc(m.body)}</p>
      ${m.reply ? `<div class="cn-rep"><small>💬 الرد · ${ago(m.repliedAt)}</small><p>${esc(m.reply)}</p>
        <div class="cn-rate">${m.rating ? `قيّمت الرد ${'⭐'.repeat(m.rating)}` : `قيّم الرد: ${[1, 2, 3, 4, 5].map(i => `<button type="button" data-cnrate="${m.id}" data-v="${i}" aria-label="${i} نجوم">☆</button>`).join('')}`}</div></div>`
        : `<div class="cn-wait">${m.read ? '👀 اتقرت — في انتظار الرد' : '📨 اتبعتت'}</div>`}</div>`).join('')}</div>` : ''}`;
}

function councilInboxView() {
  const d = S.cnInbox || {}, L = d.items || [], pf = d.profile || {}, mine = pf.portfolios || [];
  return `<a href="#/council" class="btn sm sec" style="display:inline-block;margin-bottom:10px;text-decoration:none">→ مجلسك</a>
    <div class="m-sec"><div class="m-sec-hd"><h3>🪪 بطاقتي كما يراها الأعضاء</h3></div>
    <form id="cnPf" class="card">
      <label class="muted">نبذة قصيرة عنك (حتى 400 حرف)</label><textarea class="input" name="bio" rows="3" maxlength="400" placeholder="مثال: عضو مجلس منذ 2022، أتابع ملف الرحلات والأنشطة…">${esc(pf.bio || '')}</textarea>
      <label class="muted">الملفات التي تتولاها (يُرشَّح لك العضو حسبها)</label>
      <div class="cn-topics">${(d.topics || []).filter(t => t !== 'أخرى').map(t => `<label class="cn-chk"><input type="checkbox" name="p" value="${esc(t)}" ${mine.includes(t) ? 'checked' : ''}> ${CN_TOPIC_IC[t] || ''} ${esc(t)}</label>`).join('')}</div>
      <label class="muted">مواعيد تواجدك (اختياري)</label><input class="input" name="hours" maxlength="120" value="${esc(pf.office_hours || '')}" placeholder="مثال: الأحد والثلاثاء 10–1 بمقر النقابة">
      <label class="cn-chk"><input type="checkbox" name="accepts" ${pf.accepts_msgs === false ? '' : 'checked'}> أستقبل رسائل الأعضاء</label>
      <div id="cnPfErr"></div><button class="btn">حفظ بطاقتي</button></form></div>
    <div class="m-sec"><div class="m-sec-hd"><h3>📥 رسائل الأعضاء <small>${numAr(L.filter(m => !m.reply).length)} بانتظار الرد</small></h3></div>
    ${L.length ? L.map(m => `<div class="cn-msg${m.reply ? '' : ' new'}"><div class="cn-mh"><b>${esc(m.from)}</b><span>${CN_TOPIC_IC[m.topic] || ''} ${esc(m.topic)} · ${dt(String(m.at).slice(0, 10))}</span></div>
      <p>${esc(m.body)}</p>${m.reply ? `<div class="cn-rep"><small>ردّك${m.rating ? ` · تقييم العضو ${'⭐'.repeat(m.rating)}` : ''}</small><p>${esc(m.reply)}</p></div>`
        : `<form class="cn-rf" data-cnreply="${m.id}"><textarea class="input" name="reply" rows="2" maxlength="1000" placeholder="اكتب ردك…"></textarea><button class="btn sm">إرسال الرد</button></form>`}</div>`).join('')
      : '<div class="m-empty"><span>📭</span><b>لا توجد رسائل بعد</b><small>رسائل الأعضاء لك تظهر هنا ويصلك إشعار بكل رسالة</small></div>'}</div>`;
}

async function councilLoad(inbox) {
  if (inbox) { const r = await call('COUNCIL_INBOX'); if (!r.success) { toast(r.message, true); location.hash = '#/council'; return null; } S.cnInbox = r; return councilInboxView(); }
  const r = await call('COUNCIL_LIST'); if (!r.success) { toast(r.message, true); return ''; } S.council = r; return councilView();
}

function cnCompose(id) {
  const d = S.council || {}, b = (d.items || []).find(x => x.id === id); if (!b) return;
  const t0 = S.cnTopic || ((b.portfolios || [])[0]) || '';
  openModal(`<h3>✉️ رسالة إلى ${esc(b.name)}</h3><form id="cnF">
    <div class="muted" style="margin-bottom:6px">${esc(b.role)} — الرسالة خاصة بينك وبينه، ويصلك إشعار بالرد.</div>
    <label class="muted">الموضوع</label><select class="input" name="topic">${(d.topics || []).map(t => `<option ${t === t0 ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>
    <label class="muted">رسالتك</label><textarea class="input" name="body" rows="5" maxlength="1000" required placeholder="اكتب سؤالك أو مقترحك بوضوح…"></textarea>
    <div id="cnErr"></div><div class="acts"><button class="btn">إرسال</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`, () => {
    $('#cnF').onsubmit = async e => { e.preventDefault(); const f = formData(e.target);
      const r = await busy(e.target.querySelector('button'), () => call('COUNCIL_SEND', { to: id, topic: f.topic, body: f.body }));
      if (!r.success) { $('#cnErr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
      closeModal(); toast('✅ وصلت رسالتك — هيوصلك إشعار بالرد'); render(); };
  });
}

function bindCouncil() {
  if (!location.hash.startsWith('#/council')) return;
  const app = $('#app');
  app.querySelectorAll('[data-cntopic]').forEach(b => b.onclick = () => { S.cnTopic = S.cnTopic === b.dataset.cntopic ? '' : b.dataset.cntopic; render(); });
  app.querySelectorAll('[data-cnmsg]').forEach(b => b.onclick = () => cnCompose(b.dataset.cnmsg));
  app.querySelectorAll('[data-cnrate]').forEach(b => b.onclick = async () => { const r = await call('COUNCIL_RATE', { id: b.dataset.cnrate, rating: +b.dataset.v }); if (!r.success) return toast(r.message, true); toast('شكراً لتقييمك ⭐'); render(); });
  app.querySelectorAll('[data-cnreply]').forEach(f => f.onsubmit = async e => { e.preventDefault();
    const r = await busy(f.querySelector('button'), () => call('COUNCIL_REPLY', { id: f.dataset.cnreply, reply: f.reply.value }));
    if (!r.success) return toast(r.message, true); toast('✅ أُرسل الرد وأُبلغ العضو'); render(); });
  const pf = $('#cnPf');
  if (pf) pf.onsubmit = async e => { e.preventDefault();
    const d = { bio: pf.bio.value, hours: pf.hours.value, accepts: pf.accepts.checked, portfolios: [...pf.querySelectorAll('[name=p]:checked')].map(x => x.value) };
    const r = await busy(pf.querySelector('button'), () => call('COUNCIL_PROFILE_SAVE', d));
    if (!r.success) { $('#cnPfErr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; } toast('✅ حُفظت بطاقتك'); };
}
