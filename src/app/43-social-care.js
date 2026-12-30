// ───────── الرعاية الاجتماعية (#/grants): منحة الشركة ومنحة النقابة في الزواج والوفاة (migration 274) ─────────
// شرح تفاعلي حسب الحالة ← ثم «طلب النقابة» (GRT_APPLY كما هو) أو «طلب الشركة» (GRT_CO_*: تجهيز ومتابعة فقط، الصرف من الشركة على المرتب).
const Care = (() => {
  const P = {
    ring: 'M12 21a6.5 6.5 0 1 1 0-13 6.5 6.5 0 1 1 0 13M9 2.5h6l2 2.5-5 3-5-3Z', ribbon: 'M7.5 21 15 8.5Q17 3 12 3T9 8.5L16.5 21',
    firm: 'M5 21V4h9v17M14 9h5v12M3 21h18M8 8h.5m3 0h.5M8 12h.5m3 0h.5M8 16h.5m3 0h.5', union: 'M3 10 12 4l9 6M5 10v8m4-8v8m6-8v8m4-8v8M3 21h18',
    print: 'M7 8V3h10v5M5 8h14q2 0 2 2v6h-4v5H7v-5H3v-6q0-2 2-2M7 15h10', mail: 'M3 5h18v14H3zM3 7l9 6 9-6', chat: 'M4 20l1.5-4.5Q3 12 5 8t7-4 8 4 0 9-11.5 2Z',
    check: 'M4 12.5l5 5L20 6.5', doc: 'M6 3h8l4 4v14H6zM14 3v4h4M9 12h6m-6 4h6', send: 'M21 3 3 10l7 3 3 7ZM21 3 10 13', once: 'M12 3 4 6v5q0 7 8 10 8-3 8-10V6ZM10.5 9.5 12.5 8v7',
    clock: 'M12 21a9 9 0 1 1 0-18 9 9 0 1 1 0 18M12 7v5l3 2', pin: 'M12 21Q5 14 5 9.5a7 7 0 1 1 14 0Q19 14 12 21M12 12a2.5 2.5 0 1 1 0-5 2.5 2.5 0 1 1 0 5', call: 'M7 3H4Q2 3 3 8 6 19 17 21q4 1 4-2v-3l-5-2-2 2q-4-2-6-6l2-2Z', pay: 'M3 6h18v12H3zM12 15a3 3 0 1 1 0-6 3 3 0 1 1 0 6M6.5 9v.01M17.5 15v.01' };
  const svg = k => `<svg class="sc-i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${P[k]}"/></svg>`;
  const KIND = {
    MARRIAGE: { t: 'زواج', ic: 'ring', hi: 'ألف مبروك', q: 'مين صاحب المناسبة؟', date: 'تاريخ عقد الزواج', rel: { 'العضو': 'زواجي أنا', 'ابن': 'زواج ابني', 'ابنة': 'زواج ابنتي' } },
    DEATH: { t: 'وفاة', ic: 'ribbon', hi: 'البقاء لله', q: 'صلة المتوفى بك', date: 'تاريخ الوفاة', rel: { 'أب': 'والدي', 'أم': 'والدتي', 'زوج': 'زوجي', 'زوجة': 'زوجتي', 'ابن': 'ابني', 'ابنة': 'ابنتي' } } };
  const PILL = { 'قيد التجهيز': 'warn', 'جاهز للتقديم': 'info', 'مقدَّم للشركة': 'info', 'مصروف': 'ok', 'مرفوض': 'bad', 'ملغى': 'bad' };
  const LIVE = ['قيد التجهيز', 'جاهز للتقديم', 'مقدَّم للشركة'];
  const me = () => ((S.me || {}).profile || {}).person || {};
  const fem = () => me().gender === 'أنثى';
  const cur = () => (S.sc = S.sc || { kind: 'MARRIAGE', rel: 'العضو' });
  const info = () => S.coInfo || {};
  const coType = k => (info().types || []).find(t => t.code === k);
  const unType = k => (S.grtTypes || []).find(t => t.code === k && t.active !== false);
  const amt = v => Number(v || 0).toLocaleString('ar-EG', { useGrouping: false, maximumFractionDigits: 2 });
  const relsOf = k => Object.keys(KIND[k].rel).filter(r => (!coType(k) || coType(k).relations.includes(r)) && !(r === 'زوج' && me().gender === 'ذكر') && !(r === 'زوجة' && fem()));
  const wa = n => { const d = String(n || '').replace(/\D/g, ''); return d.startsWith('20') ? d : '2' + d; };
  const isChild = r => r === 'ابن' || r === 'ابنة', isParent = r => r === 'أب' || r === 'أم';
  // المنح الجارية أولاً، ثم «طلبات سابقة»
  const coItems = () => info().items || [], unItems = () => S.grtMy || [];
  const unLive = g => !['مصروف', 'مرفوض', 'ملغى'].includes(g.status);

  // ── المبالغ والمستندات حسب الحالة المختارة ──
  function union() {
    const { kind, rel } = cur(), t = unType(kind); if (!t || (t.relations && !t.relations.includes(rel))) return null;
    const r = calcGrantRate(t, rel, !!S.grtIsBoard); return { t, amount: r ? +r.amount : 0, ok: S.grtElig !== false };
  }
  const coDocs = (t, rel) => !t ? [] : (t.docs || []).map(d => { const need = !Array.isArray(d.r) || d.r.includes(rel); return { n: d.n, opt: !need, show: need || d.o }; })
    .filter(d => d.show).sort((a, b) => a.opt - b.opt);
  // قائمة واحدة للجهتين: المستند المطلوب من الشركة والنقابة معاً يظهر مرة واحدة بعلامتين
  const cat = n => /مرتب/.test(n) ? 'sheet' : /قسيمة/.test(n) ? 'marr' : /شهادة الوفاة/.test(n) ? 'death' : /ميلاد/.test(n) && /الموظف|العضو/.test(n) ? 'birth'
    : /بطاقة/.test(n) && /الموظف|للعضو/.test(n) ? 'id' : /الأولاد|الابن/.test(n) ? 'kids' : /الزوج/.test(n) ? 'spouse' : n;
  function docsList(un) {
    const { kind, rel } = cur(), rows = coDocs(coType(kind), rel).map(d => ({ n: d.n, opt: d.opt, co: true, c: cat(d.n) }));
    if (un && un.ok) (S.scDocs || []).forEach(n => { const c = cat(n), r = rows.find(x => x.c === c && !x.un); if (r) { r.un = true; if (c === 'kids') r.sub = n; } else rows.push({ n, un: true, c }); });
    return rows.sort((a, b) => (a.opt && !a.un) - (b.opt && !b.un));
  }

  // ── أجزاء الصفحة ──
  function picker() {
    const c = cur(), K = KIND[c.kind];
    return `<div class="sc-seg" role="group" aria-label="نوع الحالة">${Object.keys(KIND).map(k => `<button type="button" data-sckind="${k}" aria-pressed="${c.kind === k}">${svg(KIND[k].ic)}${KIND[k].t}</button>`).join('')}</div>
      <div class="sc-q">${K.q}</div><div class="sc-chips" role="group" aria-label="${K.q}">${relsOf(c.kind).map(r => `<button type="button" data-screl="${r}" aria-pressed="${c.rel === r}">${K.rel[r]}</button>`).join('')}</div>`;
  }
  function hero(un, co) {
    const c = cur(), K = KIND[c.kind], u = un && un.ok ? un.amount : 0, f = co && info().eligible !== false ? +co.amount : 0;
    return `<section class="sc-hero ${c.kind === 'DEATH' ? 'calm' : ''}"><div class="sc-hd"><i>${svg(K.ic)}</i><div><small>الشركة والنقابة معاك</small><h2>${K.hi}</h2></div></div>${picker()}
      <div class="sc-tot" aria-live="polite"><small>إجمالي ما يمكن صرفه عند استيفاء الشروط</small><b>${amt(f + u)} <em>جنيه</em></b>
        ${f && u ? `<div class="sc-bar" aria-hidden="true"><i style="flex:${f}"></i><i style="flex:${Math.max(u, (f + u) * .08)}"></i></div>` : ''}
        <div class="sc-leg">${f ? `<span class="f">الشركة ${amt(f)}</span>` : ''}${u ? `<span class="u">النقابة ${amt(u)}</span>` : ''}</div></div></section>`;
  }
  function two(un, co) {
    const li = (ic, t) => `<li>${svg(ic)}<span>${t}</span></li>`;
    return `<div class="sc-two"><article class="f"><header>${svg('firm')}<b>منحة الشركة</b></header>
        ${co ? `<strong>${amt(co.amount)} <em>جنيه</em></strong><ul>${li('pay', 'تُصرف على المرتب')}${li('once', 'مرة واحدة فقط')}${li('doc', `بطلب لقسم الرعاية الاجتماعية${myOffice() && myOffice().place ? ` — ${esc(myOffice().place)}` : ' بالسنترال'}`)}</ul>` : '<p class="muted">غير متاحة حالياً لهذه الحالة</p>'}</article>
      <article class="u"><header>${svg('union')}<b>منحة النقابة</b></header>
        ${un ? `<strong>${amt(un.amount)} <em>جنيه</em></strong><ul>${li('check', un.ok ? 'عضويتك بالنقابة سارية' : 'لأعضاء النقابة العامة المشتركين فقط')}${un.t.deadline_days ? li('clock', `خلال ${amt(un.t.deadline_days)} يوماً من الواقعة`) : ''}${li('send', 'الطلب والمتابعة من التطبيق')}</ul>` : '<p class="muted">لا تشمل هذه الحالة</p>'}</article></div>`;
  }
  function kinAlert() {
    const { rel } = cur(), k = info().kin || {}, x = isChild(rel) ? k.child : isParent(rel) ? k.parent : null; if (!x) return '';
    return `<div class="sc-note">${svg('once')}<div>حسب بيانات أسرتك، <b>${esc(x.name)}</b> من موظفي الشركة — منحة الشركة تُصرف لأحدكما فقط.</div></div>`;
  }
  const rulesCard = co => !co ? '' : `<details class="sc-acc" open><summary>${svg('once')}<b>شروط صرف منحة الشركة</b></summary>
    <ul class="sc-rules">${(co.rules || []).map(r => `<li>${svg('check')}<span>${esc(r)}</span></li>`).join('')}</ul>${kinAlert()}
    <ol class="sc-steps"><li>املأ الطلب هنا</li><li>اطبعه وجهّز المستندات</li><li>${myOffice() ? 'سلّمه لمسئول منطقتك' : 'سلّمه لقسم الرعاية بالسنترال'}</li><li>تُصرف على المرتب</li></ol></details>`;
  function docsCard(un) {
    const D = docsList(un), both = D.filter(d => d.co && d.un).length; if (!D.length) return '';
    return `<details class="sc-acc" open><summary>${svg('doc')}<b>المستندات المطلوبة</b><span class="sc-cnt">${amt(D.length)}</span></summary>
      ${both ? `<p class="sc-hint">${amt(both)} منها مطلوبة للجهتين — صوّرها نسختين مرة واحدة.</p>` : ''}
      <ul class="sc-docs">${D.map(d => `<li><span>${esc(d.n)}${d.sub ? `<small>للنقابة: ${esc(d.sub)}</small>` : ''}</span><i>${d.co ? `<em class="f">الشركة${d.opt ? ' · إن وُجد' : ''}</em>` : ''}${d.un ? '<em class="u">النقابة</em>' : ''}</i></li>`).join('')}</ul>
      <button type="button" class="btn sm sec" data-act="scShareDocs">${svg('send')} أرسل القائمة لنفسك</button></details>`;
  }
  const areas = c => c.places || [];
  // مكتب التسليم الفعلي: مسئول منطقة الموظف (لا سنترال عمله)
  const office = wp => [...(info().contacts || []), ...((S.coAdm || {}).contacts || [])].find(c => c.active !== false && areas(c).includes(wp));
  const myOffice = () => (info().contacts || []).find(c => c.mine);
  function contactCard(c, msg) {
    const tel = n => String(n || '').replace(/[^\d+]/g, ''), subj = encodeURIComponent('طلب صرف منحة الشركة — الرعاية الاجتماعية'), txt = msg ? encodeURIComponent(msg(c)) : '';
    return `<div class="sc-ct${c.mine ? ' mine' : ''}"><div class="sc-cth"><b>${esc(c.name)}</b>${c.job ? `<small>${esc(c.job)}</small>` : ''}<span class="pill${c.mine ? ' ok' : ''}">${c.mine ? 'مسئول سنترالك · ' : ''}${esc(c.place || (areas(c).length ? areas(c).join('، ') : c.mine ? info().workplace : 'كل السنترالات'))}</span></div>
      ${c.place && areas(c).length ? `<div class="sc-ctl">${svg('firm')}<span>${esc(areas(c).join('، '))}</span></div>` : ''}
      ${c.address ? `<a class="sc-ctl" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(c.address)}">${svg('pin')}<span>${esc(c.address)}</span></a>` : ''}
      ${c.hours ? `<div class="sc-ctl">${svg('clock')}<span>${esc(c.hours)}</span></div>` : ''}${c.email ? `<a class="sc-ctl" href="mailto:${esc(c.email)}?subject=${subj}${txt ? '&body=' + txt : ''}">${svg('mail')}<span dir="ltr">${esc(c.email)}</span></a>` : ''}
      ${c.notes ? `<p class="muted">${esc(c.notes)}</p>` : ''}
      ${c.phone || c.phone2 || c.whatsapp ? `<div class="sc-cta">${[c.phone, c.phone2].filter(Boolean).map(n => `<a class="btn sm sec" href="tel:${esc(tel(n))}">${svg('call')}<bdi dir="ltr">${esc(n)}</bdi></a>`).join('')}${c.whatsapp ? `<a class="btn sm sc-wa" target="_blank" rel="noopener" href="https://wa.me/${wa(c.whatsapp)}${txt ? '?text=' + txt : ''}">${svg('chat')}واتساب</a>` : ''}</div>` : ''}</div>`;
  }
  function contactsCard() {
    const L = info().contacts || [], near = L.some(c => c.mine) ? L.filter(c => c.mine || (!areas(c).length && !c.place)) : L.filter(c => !areas(c).length), far = L.filter(c => !near.includes(c)), top = near.length ? near : far.slice(0, 2), rest = L.filter(c => !top.includes(c));
    return `<details class="sc-acc wide" open><summary>${svg('call')}<b>المسئولون عن الصرف بالشركة</b></summary>
      ${L.length ? `<div class="sc-cts">${top.map(c => contactCard(c)).join('')}</div>${rest.length ? `<details class="sc-more"><summary>باقي المناطق (${amt(rest.length)})</summary><div class="sc-cts">${rest.map(c => contactCard(c)).join('')}</div></details>` : ''}`
        : `<p class="sc-hint">سلّم طلبك لقسم الرعاية الاجتماعية${info().workplace ? ` بسنترال ${esc(info().workplace)}` : ' بالسنترال التابع له'}. أسماء المسئولين وأرقامهم تظهر هنا فور تسجيلها.</p>`}</details>`;
  }
  function applyBtns(un, co) {
    const { kind, rel } = cur(), mineCo = coItems().find(x => LIVE.includes(x.status) && x.type_code === kind && x.subject_relation === rel), canCo = co && info().eligible !== false, canUn = un && un.ok;
    return `<div class="m-sec-hd sc-go"><h3>قدّم طلبك</h3></div><div class="sc-btns">
      <a class="u${canUn ? '' : ' off'}" ${canUn ? 'href="#/grants/union"' : 'aria-disabled="true"'}>${svg('union')}<span><b>تقديم طلب صرف للنقابة</b><small>${canUn ? `${amt(un.amount)} جنيه — تُراجعه النقابة وتصرفه` : un ? 'للمشتركين في النقابة العامة فقط' : 'لا تشمل هذه الحالة'}</small></span><em>‹</em></a>
      <a class="f${canCo ? '' : ' off'}" ${!canCo ? 'aria-disabled="true"' : mineCo && !isChild(rel) ? `href="#/grants" data-scgo="${esc(mineCo.id)}"` : 'href="#/grants/company"'}>${svg('firm')}<span><b>تقديم طلب صرف للشركة</b><small>${canCo ? (mineCo ? `لديك طلب رقم ${esc(mineCo.req_no)} — ${esc(mineCo.status)}` : `${amt(co.amount)} جنيه — نموذج جاهز للطباعة والمتابعة`) : co ? 'للموظفين بالخدمة فقط (تُصرف على المرتب)' : 'غير متاحة حالياً'}</small></span><em>‹</em></a></div>`;
  }

  // ── بطاقة طلب الشركة: خطوات + مستندات تُعلَّم بلمسة + إجراءات ──
  function reqCard(q, admin) {
    const K = KIND[q.type_code], step = { 'قيد التجهيز': 0, 'جاهز للتقديم': 1, 'مقدَّم للشركة': 2, 'مصروف': 3 }[q.status], D = q.docs || [], need = D.filter(d => !d.opt), ready = need.filter(d => d.ready).length;
    const prep = ['قيد التجهيز', 'جاهز للتقديم'].includes(q.status), b = (act, ic, t, cls = 'sec') => `<button type="button" class="btn sm ${cls}" data-scact="${act}" data-id="${q.id}">${svg(ic)}${t}</button>`;
    return `<article class="sc-req" data-screq="${q.id}"><header><i>${svg('firm')}</i><div><b>${esc(q.type_name)}</b><small>رقم ${esc(q.req_no)}</small></div><span class="pill ${PILL[q.status] || ''}">${esc(q.status)}</span></header>
      ${admin && q.person ? `<div class="sc-who"><b>${esc(q.person.full_name)}</b> <small>${esc([q.person.job_id, q.person.workplace, q.person.phone].filter(Boolean).join(' · '))}</small></div>` : ''}
      <div class="sc-meta"><span>${esc(q.subject_relation === 'العضو' ? 'صاحب الطلب' : q.subject_name)}${q.subject_relation === 'العضو' ? '' : ` (${esc(q.subject_relation)})`}</span><span>${dt(q.event_date)}</span><strong>${amt(q.amount)} جنيه</strong></div>
      ${step != null ? `<ol class="sc-line">${['تجهيز المستندات', 'جاهز', 'قُدّم للشركة', 'صُرف على المرتب'].map((t, i) => `<li class="${i < step || step === 3 ? 'ok' : i === step ? 'on' : ''}">${t}${i === 2 && q.submitted_on ? `<small>${dt(q.submitted_on)}</small>` : i === 3 && q.paid_on ? `<small>${dt(q.paid_on)}</small>` : ''}</li>`).join('')}</ol>` : ''}
      ${q.reason ? `<div class="alert ${q.status === 'مرفوض' ? 'bad' : 'warn'}">${q.status === 'مرفوض' ? 'سبب الرفض' : 'السبب'}: ${esc(q.reason)}</div>` : ''}
      ${q.co_job || q.co_name ? `<p class="sc-hint">الموظف الآخر: ${esc([q.co_name, q.co_job && 'رقم ' + q.co_job].filter(Boolean).join(' — '))} — تُصرف لأحدكما فقط.</p>` : ''}
      ${prep ? `<div class="sc-prog"><b>المستندات الجاهزة ${amt(ready)} من ${amt(need.length)}</b><i><s style="width:${need.length ? Math.round(ready * 100 / need.length) : 100}%"></s></i></div>
        <div class="sc-tick">${D.map((d, i) => `<label><input type="checkbox" data-sctick="${q.id}" value="${i}" ${d.ready ? 'checked' : ''}><span>${esc(d.name)}${d.opt ? ' <small>إن وُجد</small>' : ''}</span></label>`).join('')}</div>` : ''}
      ${prep && !admin && myOffice() && myOffice().address ? `<p class="sc-hint">مكان التسليم: <b>${esc(myOffice().address)}</b></p>` : ''}
      <div class="sc-acts">${LIVE.includes(q.status) ? b('print', 'print', 'طباعة الطلب') : ''}${LIVE.includes(q.status) && !admin && (info().contacts || []).length ? b('send', 'chat', 'مراسلة المسئول') : ''}
        ${prep ? b('submit', 'send', admin ? 'قُدّم للشركة' : 'قدّمته للشركة', '') : ''}${q.status === 'مقدَّم للشركة' ? b('paid', 'pay', 'اتصرف على المرتب', '') + b('reject', 'doc', 'اترفض') : ''}
        ${LIVE.includes(q.status) ? `<button type="button" class="linkbtn sc-x" data-scact="cancel" data-id="${q.id}">إلغاء الطلب</button>` : ''}</div></article>`;
  }

  function view() {
    const { kind } = cur(), co = coType(kind), un = union(), live = coItems().filter(x => LIVE.includes(x.status)), liveU = unItems().filter(unLive), old = coItems().filter(x => !LIVE.includes(x.status)), oldU = unItems().filter(g => !unLive(g));
    const other = (S.grtTypes || []).filter(t => t.active !== false && !KIND[t.code]);
    return `<div class="sc">${hero(un, co)}
      ${live.length || liveU.length ? `<div class="m-sec-hd"><h3>طلباتك الجارية</h3><span class="hm-cnt">${amt(live.length + liveU.length)}</span></div>${live.map(q => reqCard(q)).join('')}${liveU.map(g => grantCard(g, false)).join('')}` : ''}
      ${two(un, co)}${rulesCard(co)}${docsCard(un)}${contactsCard()}${applyBtns(un, co)}
      ${other.length && S.grtElig !== false ? `<div class="sc-other"><span>منح أخرى من النقابة:</span>${other.map(t => `<a href="#/grants/union/${esc(t.code)}">${esc(t.name)}</a>`).join('')}</div>` : ''}
      ${old.length || oldU.length ? `<details class="sc-more"><summary>طلبات سابقة (${amt(old.length + oldU.length)})</summary>${old.map(q => reqCard(q)).join('')}${oldU.map(g => grantCard(g, false)).join('')}</details>` : ''}</div>`;
  }

  // ── نموذج طلب الشركة ──
  function form() {
    const { kind, rel } = cur(), K = KIND[kind], co = coType(kind), F = S.scF || {}, kin = info().kin || {}, k = isChild(rel) ? kin.child : isParent(rel) ? kin.parent : null;
    const back = '<a href="#/grants" class="btn sm sec sc-back">→ الرعاية الاجتماعية</a>';
    if (info().eligible === false) return `<div class="sc">${back}<div class="card empty">منحة الشركة تُصرف على المرتب، فهي للموظفين بالخدمة فقط.</div></div>`;
    if (!co) return `<div class="sc">${back}<div class="card empty">منحة الشركة غير متاحة حالياً لهذه الحالة.</div></div>`;
    const fam = (((S.me || {}).profile || {}).family || []).filter(f => f.relation === rel), self = rel === 'العضو', two = isChild(rel) || isParent(rel), D = coDocs(co, rel);
    const qCo = isChild(rel) ? `هل ${fem() ? 'زوجك موظف' : 'زوجتك موظفة'} بالشركة؟` : 'هل لك أخ أو أخت موظف بالشركة؟';
    return `<div class="sc">${back}<section class="sc-hero ${kind === 'DEATH' ? 'calm' : ''}"><div class="sc-hd"><i>${svg('firm')}</i><div><small>طلب صرف للشركة</small><h2>${esc(co.title)}</h2></div><strong>${amt(co.amount)}<em> جنيه</em></strong></div>${picker()}</section>
      <form id="scf" class="card sc-form">
        ${self ? `<div class="sc-self">${svg('check')}<span>صاحب المناسبة: <b>${esc(me().full_name || '')}</b></span></div>`
          : `${fam.length ? `<label class="f"><span>${kind === 'DEATH' ? 'اسم المتوفى' : 'صاحب المناسبة'}</span><select class="input" name="fam">${fam.map(f => `<option value="${esc(f.id)}" ${F.fam === f.id ? 'selected' : ''}>${esc(f.full_name)}</option>`).join('')}<option value="" ${F.fam === '' ? 'selected' : ''}>اسم آخر غير مسجّل في أسرتي</option></select></label>` : ''}
            <label class="f" id="scNm" ${fam.length && F.fam !== '' ? 'hidden' : ''}><span>${kind === 'DEATH' ? 'اسم المتوفى' : 'صاحب المناسبة'} بالكامل (كما في المستند الرسمي)</span><input class="input" name="subject_name" value="${esc(F.subject_name || '')}" autocomplete="off"></label>`}
        ${kind === 'MARRIAGE' ? `<label class="f"><span>اسم الطرف الآخر في عقد الزواج (اختياري — يُكتب في الطلب)</span><input class="input" name="partner_name" value="${esc(F.partner_name || '')}" autocomplete="off"></label>` : ''}
        <label class="f"><span>${K.date}</span><input class="input" type="date" name="event_date" max="${todayEg()}" value="${esc(F.event_date || '')}" required></label>
        ${two ? `<fieldset class="sc-co"><legend>${qCo}</legend>
          ${k ? `<div class="sc-note">${svg('once')}<div>حسب بيانات أسرتك، <b>${esc(k.name)}</b> (رقم ${esc(k.job || '—')}) من موظفي الشركة. تُصرف المنحة لأحدكما فقط.</div></div>`
            : `<div class="sc-yn"><label><input type="radio" name="coq" value="0" ${F.co ? '' : 'checked'}><span>لا</span></label><label><input type="radio" name="coq" value="1" ${F.co ? 'checked' : ''}><span>نعم</span></label></div>`}
          <div id="scCo" ${k || F.co ? '' : 'hidden'}>${k ? '' : `<div class="grid2"><label class="f"><span>رقمه الوظيفي</span><input class="input" name="co_job" inputmode="numeric" dir="ltr" value="${esc(F.co_job || '')}"></label><label class="f"><span>اسمه (لو من محافظة أخرى)</span><input class="input" name="co_name" value="${esc(F.co_name || '')}"></label></div>`}
            <label class="sc-agree"><input type="checkbox" name="agree" ${F.agree ? 'checked' : ''}><span>أقر بأنه لم يتقدم ولن يتقدم لصرف نفس المنحة عن هذه الواقعة.</span></label></div></fieldset>` : ''}
        <details class="sc-more"><summary>هتحتاج ${amt(D.filter(d => !d.opt).length)} مستندات</summary><ul class="sc-docs">${D.map(d => `<li><span>${esc(d.n)}</span>${d.opt ? '<i><em>إن وُجد</em></i>' : ''}</li>`).join('')}</ul></details>
        <div id="ferr"></div><button class="btn block sc-submit" type="submit">إنشاء طلب الشركة</button>
        <p class="sc-hint">الطلب بيتجهّز للطباعة والتوقيع، والتسليم يدوياً ${myOffice() && myOffice().address ? `في: ${esc(myOffice().address)}` : 'لقسم الرعاية الاجتماعية بالسنترال'}.</p></form></div>`;
  }
  // طلب النقابة: نفس النموذج الحالي مع تعبئة الحالة المختارة
  function unionForm(code) {
    const { rel } = cur(), t = code && (S.grtTypes || []).find(x => x.code === code);
    return `<div class="sc"><a href="#/grants" class="btn sm sec sc-back">→ الرعاية الاجتماعية</a>${grantsView(t ? { type: t.code } : { type: cur().kind, rel })}</div>`;
  }

  // ── نموذج A4 للشركة (بلا ترويسة النقابة: مقدَّم من الموظف لجهة عمله) ──
  function printHTML(q) {
    const own = !q.person || q.person.job_id === me().job_id, p = { ...(q.person || {}), ...(own ? me() : {}) }, f = p.gender === 'أنثى', mar = q.type_code === 'MARRIAGE', self = q.subject_relation === 'العضو', wp = (q.person || {}).workplace || p.workplace, of = office(wp), area = of && of.place ? ` — ${esc(of.place)}` : '';
    const what = mar ? (self ? 'زواجي' : `زواج ${q.subject_relation === 'ابن' ? 'ابني' : 'ابنتي'}`) : `وفاة ${KIND.DEATH.rel[q.subject_relation] || esc(q.subject_relation)}`;
    const blank = '<span class="sc-dots"></span>', sig = (t, s) => `<div class="ed-sig"><div class="ed-sig-hd">${t}</div><div class="ed-sig-bd"><div class="ed-sig-nm">${s || ''}</div><div class="ed-sig-ln">التوقيع: ....................</div></div></div>`;
    return `<div class="erp-doc ed-mod compact-a4 sc-a4" data-doctitle="طلب صرف منحة ${mar ? 'زواج' : 'وفاة'} — ${esc(q.req_no)}"><div class="ed-inner"><div class="ed-body">
      <div class="sc-mast"><div><b>طلب صرف منحة ${mar ? 'زواج' : 'وفاة'} على المرتب</b><small>الشركة المصرية للاتصالات — قسم الرعاية الاجتماعية${area}</small></div><div><span>رقم المتابعة</span><b>${esc(q.req_no)}</b><span>${dt(String(q.created_at || '').slice(0, 10))}</span></div></div>
      <div class="ed-box"><b>السيد الأستاذ / مسئول الرعاية الاجتماعية${area}</b><div>تحية طيبة وبعد،،</div><div>مقدمه لسيادتكم ${f ? 'الموظفة' : 'الموظف'} / <b>${esc(p.full_name || '')}</b>، أرجو التفضل بالموافقة على صرف المنحة المقررة من الشركة بمناسبة <b>${what}</b>${self ? '' : ` / <b>${esc(q.subject_name)}</b>`}${mar && q.partner_name ? ` ${self ? 'من' : 'على'} / <b>${esc(q.partner_name)}</b>` : ''} بتاريخ ${dt(q.event_date)}، ومرفق طيه المستندات المبيّنة أدناه. وتفضلوا بقبول فائق الاحترام.</div></div>
      ${edMoney(q.amount, 'قيمة المنحة المقررة')}
      ${edGrid([[6, 'اسم الموظف', `<b>${esc(p.full_name || '')}</b>`], [3, 'الرقم الوظيفي', esc(p.job_id || '') || blank], [3, 'الرقم القومي', own && me().national_id ? `<span dir="ltr">${esc(me().national_id)}</span>` : blank],
        [4, 'الوظيفة', esc(p.job_title || '') || blank], [4, 'جهة العمل', esc(wp || '') || blank], [4, 'رقم الموبايل', p.phone ? `<span dir="ltr">${esc(p.phone)}</span>` : blank],
        [4, 'نوع المنحة', mar ? 'زواج' : 'وفاة'], [4, 'صلة صاحب الواقعة', self ? 'الموظف نفسه' : esc(q.subject_relation)], [4, 'تاريخ الواقعة', dt(q.event_date)]])}
      <div class="ed-sec">المستندات المرفقة</div>
      <table class="ed-tbl"><thead><tr><th class="c" style="width:36px">م</th><th>المستند</th><th class="c" style="width:90px">مرفق</th><th class="c" style="width:150px">مراجعة القسم</th></tr></thead><tbody>${(q.docs || []).map((d, i) => `<tr><td class="c">${numAr(i + 1)}</td><td class="tx"><b>${esc(d.name)}</b>${d.opt ? ' <small>(إن وُجد)</small>' : ''}</td><td class="c">${d.ready ? '☑' : '☐'}</td><td></td></tr>`).join('')}</tbody></table>
      <div class="ed-box gold"><b>إقرار:</b> أقر أنا ${f ? 'الموقّعة' : 'الموقّع'} أدناه بصحة البيانات والمستندات، وبأنه لم يسبق لي صرف هذه المنحة عن نفس الواقعة${isChild(q.subject_relation) || isParent(q.subject_relation)
        ? `، وبأن ${isChild(q.subject_relation) ? (f ? 'زوجي' : 'زوجتي') : 'أياً من أشقائي'}${q.co_name || q.co_job ? ` (${esc([q.co_name, q.co_job && 'رقم وظيفي ' + q.co_job].filter(Boolean).join(' — '))})` : ''} ${isChild(q.subject_relation) ? '— إن كان من العاملين بالشركة —' : 'العاملين بالشركة'} لم يتقدم ولن يتقدم لصرفها` : ''}، وأتحمل المسئولية عن ذلك.</div>
      <div class="ed-sigs" style="grid-template-columns:repeat(3,1fr)">${sig(f ? 'مقدمة الطلب' : 'مقدم الطلب', esc(p.full_name || ''))}${sig('استلام قسم الرعاية الاجتماعية')}${sig('الاعتماد')}</div>
      <div class="sc-stub"><b>إيصال استلام (يُسلَّم للموظف)</b><span>استلمنا طلب رقم ${esc(q.req_no)} من ${esc(p.full_name || '')} بتاريخ ${'....../....../............'}</span><span>اسم المستلم وتوقيعه: ..............................</span></div>
    </div></div></div>`;
  }

  // ── التحميل والمسارات ──
  async function load() {
    if (!S.coAt || Date.now() - S.coAt > 60000 || S.coFor !== (me().id || '')) {
      const [t, m, c] = await Promise.all([call('GRT_TYPES'), call('GRT_MY'), call('GRT_CO_INFO')]);
      S.grtTypes = t.success ? t.items : []; S.grtElig = t.eligibleToday; S.grtIsBoard = !!(t.success && t.isBoardMember); S.grtMy = m.success ? m.items : [];
      S.coInfo = c.success ? c : { types: [], contacts: [], items: [] }; S.coAt = t.success && c.success ? Date.now() : 0; S.coFor = me().id || '';
    }
    const c = cur(); if (!relsOf(c.kind).includes(c.rel)) c.rel = relsOf(c.kind)[0];
    S.scDocs = unType(c.kind) ? await grtReqDocs(c.kind, c.rel) : [];
  }
  async function route(h) { await load(); const [, , page, code] = h.split('/'); return page === 'company' ? form() : page === 'union' ? unionForm(code) : view(); }

  const byId = id => [...coItems(), ...((S.coAdm || {}).items || [])].find(x => x.id === id);
  const put = q => [info(), S.coAdm || {}].forEach(o => { if (o.items) o.items = o.items.map(x => x.id === q.id ? q : x); });
  const message = q => c => [`السلام عليكم ${/^(ال)?[أا]ستاذ|^(ال)?(مهندس|دكتور)|^\S{1,2}\s*\//.test(c.name) ? c.name : 'أ/ ' + c.name}`, `مقدّم الطلب: ${me().full_name || ''} — رقم وظيفي ${me().job_id || ''}`, `الموضوع: طلب صرف ${q.type_name} رقم ${q.req_no}`,
    `الحالة: ${q.subject_relation === 'العضو' ? 'زواج الموظف' : `${q.subject_name} (${q.subject_relation})`} بتاريخ ${fmtDate(q.event_date)}`, q.status === 'جاهز للتقديم' ? 'المستندات كاملة وجاهزة للتسليم.' : '', 'برجاء الإفادة بموعد ومكان التسليم، ولكم جزيل الشكر.'].filter(Boolean).join('\n');
  async function setStatus(b, q, status, extra, msg) {
    const r = await busy(b, () => call('GRT_CO_STATUS', { id: q.id, status, ...extra })); if (!r.success) { toast(r.message, true); return false; }
    put(r.request); toast(msg); softRender(); return true;
  }
  // تاريخ التقديم/الصرف في نافذة صغيرة (اليوم افتراضياً)
  function askDate(q, title, label, min, status, msg) {
    openModal(`<h3>${title}</h3><form id="scd"><label class="f"><span>${label}</span><input class="input" type="date" name="date" min="${esc(min)}" max="${todayEg()}" value="${todayEg()}" required></label>
      <div class="acts"><button class="btn" type="submit">حفظ</button><button class="btn sec" type="button" data-close>رجوع</button></div></form>`, m => {
      m.querySelector('#scd').onsubmit = async e => { e.preventDefault(); if (await setStatus(e.target.querySelector('[type=submit]'), q, status, { date: e.target.date.value }, msg)) closeModal(); }; });
  }
  async function act(b) {
    const q = byId(b.dataset.id), a = b.dataset.scact; if (!q) return;
    if (a === 'print') return printDoc(printHTML(q));
    if (a === 'send') return openModal(`<h3>مراسلة مسئول الصرف</h3><p class="sc-hint">الرسالة بتتكتب تلقائياً ببيانات طلبك — راجعها قبل الإرسال.</p><div class="sc-cts">${(info().contacts || []).map(c => contactCard(c, message(q))).join('')}</div>`);
    if (a === 'submit') {
      const left = (q.docs || []).filter(d => !d.opt && !d.ready).length;
      if (left && !await uiConfirm({ title: 'مستندات غير مكتملة', msg: `فيه ${amt(left)} مستندات لسه ما اتعلّمش عليها إنها جاهزة. تسجّل التقديم رغم كده؟`, tone: 'warn', okText: 'تسجيل التقديم' })) return;
      return askDate(q, 'تسجيل تقديم الطلب للشركة', 'تاريخ تسليم الطلب', q.event_date, 'مقدَّم للشركة', 'اتسجّل التقديم ✓');
    }
    if (a === 'paid') return askDate(q, 'تسجيل الصرف على المرتب', 'تاريخ الصرف', q.submitted_on || q.event_date, 'مصروف', 'اتسجّل الصرف ✓');
    if (a === 'reject') { const reason = await uiPrompt({ title: 'الطلب اترفض؟', msg: 'اكتب سبب الرفض كما ورد من الشركة:', label: 'سبب الرفض', required: true, tone: 'bad', okText: 'تسجيل الرفض' }); if (reason) setStatus(b, q, 'مرفوض', { reason }, 'اتسجّل'); return; }
    if (a === 'cancel' && await uiConfirm({ title: 'إلغاء طلب الشركة', msg: 'هيتلغي الطلب من المتابعة هنا. لو كنت سلّمته للشركة لازم تبلّغهم بنفسك.', tone: 'bad', okText: 'إلغاء الطلب' })) setStatus(b, q, 'ملغى', {}, 'اتلغى الطلب');
  }
  function bind(app) {
    const all = (s, f) => app.querySelectorAll(s).forEach(f), f = app.querySelector('#scf');
    const keep = () => { if (f) { const d = formData(f), r = f.querySelector('[name=coq]:checked'); S.scF = { ...d, co: !!r && r.value === '1' }; } };
    all('[data-sckind]', b => b.onclick = () => { keep(); const c = cur(); if (c.kind === b.dataset.sckind) return; S.sc = { kind: b.dataset.sckind, rel: relsOf(b.dataset.sckind)[0] }; if (S.scF) { S.scF.fam = undefined; S.scF.subject_name = ''; S.scF.agree = false; } softRender(); });
    all('[data-screl]', b => b.onclick = () => { keep(); if (cur().rel === b.dataset.screl) return; cur().rel = b.dataset.screl; if (S.scF) { S.scF.fam = undefined; S.scF.subject_name = ''; S.scF.agree = false; S.scF.co = false; } softRender(); });
    all('[data-scact]', b => b.onclick = () => act(b));
    // طلب جارٍ لنفس الحالة (تُصرف مرة واحدة): الزر يذهب للطلب نفسه بدل نموذج جديد
    all('[data-scgo]', a => a.onclick = e => { e.preventDefault(); const q = app.querySelector(`[data-screq="${a.dataset.scgo}"]`); if (q) q.scrollIntoView({ behavior: 'smooth', block: 'center' }); });
    all('[data-sctick]', c => c.onchange = async () => {
      const id = c.dataset.sctick, ready = [...app.querySelectorAll(`[data-sctick="${id}"]:checked`)].map(x => +x.value), r = await call('GRT_CO_DOCS', { id, ready });
      if (!r.success) { c.checked = !c.checked; return toast(r.message, true); } put(r.request); softRender(); });
    all('[data-act=scShareDocs]', b => b.onclick = async () => {
      const K = KIND[cur().kind], D = docsList(union()), text = [`مستندات منحة ال${K.t} — ${K.rel[cur().rel]}`, ...D.map((d, i) => `${amt(i + 1)}. ${d.n} (${[d.co && 'الشركة' + (d.opt ? ' إن وُجد' : ''), d.un && 'النقابة'].filter(Boolean).join(' + ')})`)].join('\n');
      try { if (navigator.share) await navigator.share({ text }); else { await navigator.clipboard.writeText(text); toast('اتنسخت القائمة ✓'); } } catch (e) { if (e.name !== 'AbortError') toast('تعذّرت المشاركة', true); } });
    if (!f) return;
    const sync = () => { if (f.fam) f.querySelector('#scNm').hidden = f.fam.value !== ''; const r = f.querySelector('[name=coq]:checked'), x = f.querySelector('#scCo'); if (r && x) x.hidden = r.value !== '1'; };
    f.onchange = () => { f.querySelector('#ferr').innerHTML = ''; sync(); }; sync();
    f.onsubmit = async e => { e.preventDefault(); keep();
      const { kind, rel } = cur(), d = S.scF, err = m => { f.querySelector('#ferr').innerHTML = `<div class="alert bad">${esc(m)}</div>`; };
      const p = { type: kind, relation: rel, event_date: d.event_date, partner_name: d.partner_name, co: d.co, agree: !!d.agree };
      if (rel !== 'العضو') { if (d.fam) p.family_member_id = d.fam; else { if (!d.subject_name) return err('اكتب الاسم بالكامل كما في المستند الرسمي.'); p.subject_name = d.subject_name; } }
      if (d.co) { if (!d.co_job && !d.co_name) return err('اكتب الرقم الوظيفي أو اسم الموظف الآخر.'); p.co_job = d.co_job; p.co_name = d.co_name; }
      const r = await busy(f.querySelector('[type=submit]'), () => call('GRT_CO_APPLY', p)); if (!r.success) return err(r.message);
      S.scF = null; S.coAt = 0; toast('اتعمل الطلب ✓ رقم ' + r.request.req_no); location.hash = '#/grants'; };
  }
  return { route, bind, reqCard, svg, KIND, amt, PILL };
})();
