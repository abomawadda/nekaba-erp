// ── المناسبات والتهاني: عيد الميلاد وذكرى التعيين (تلقائية) + الوفاة/الزواج/المواليد (باعتماد) + التهنئة والمواساة ──
(function () {
  'use strict';
  const N = () => window.NKB, esc = v => N().esc(v), num = v => N().numAr(v);
  const KIND = { death: ['🕊️', 'وفاة', 'مواساة', '🤲'], wedding: ['💍', 'زفاف', 'تهنئة', '🎉'], birth: ['👶', 'مولود', 'تهنئة', '🎉'], promo: ['📈', 'ترقية', 'تهنئة', '👏'], other: ['📣', 'مناسبة', 'تفاعل', '❤️'] };
  const DEATH_FIELDS = ['صلاة الجنازة', 'موعد الجنازة', 'مكان الدفن', 'مكان العزاء', 'موعد العزاء', 'للتواصل'];
  const RELS = ['الزميل نفسه', 'والد الزميل', 'والدة الزميل', 'زوج الزميلة', 'زوجة الزميل', 'نجل الزميل', 'كريمة الزميل', 'شقيق الزميل', 'شقيقة الزميل'];
  const M = { home: null, at: 0, feed: null };
  const ord = n => n >= 3 && n <= 10 ? 'أعوام' : 'عاماً';
  const first = s => String(s || '').trim().split(/\s+/)[0] || '';
  const short = s => String(s || '').trim().split(/\s+/).slice(0, 3).join(' ');
  const MILE = [5, 10, 15, 20, 25, 30, 35, 40];

  async function loadHome(force) {
    if (!force && M.home && Date.now() - M.at < 60000) return M.home;
    const r = await N().call('SOC_HOME', {}); if (r.success) { M.home = r; M.at = Date.now(); }
    return M.home;
  }

  // ── بطاقات العضو نفسه ──
  function bdayCard(me) {
    return `<div class="oc-bday"><div class="oc-confetti" aria-hidden="true">${'<i></i>'.repeat(14)}</div>
      <small class="oc-k">عيد ميلاد سعيد</small><h3 class="oc-h">كل سنة وأنت طيب</h3><div class="oc-name">${esc(short(me.name))}</div>
      <p>أسرة النقابة تهنئك بيوم ميلادك، متمنين لك عاماً مليئاً بالصحة والسعادة والنجاح</p>
      <div class="oc-btns"><button type="button" data-ocard="bday">🖼️ بطاقتي</button><button type="button" data-ocshare="bday">↗ مشاركة</button>${me.greets ? `<button type="button" data-ocmine>💌 ${num(me.greets)} تهنئة من الزملاء</button>` : ''}</div></div>`;
  }
  function annivCard(me) {
    const y = me.anniv, mile = MILE.includes(y);
    return `<div class="oc-anniv${mile ? ' mile' : ''}"><div class="oc-medal"><b>${num(y)}</b><small>${ord(y)}</small></div>
      <div><small class="oc-k">ذكرى التعيين${mile ? ' · محطة مميزة' : ''}</small><h3 class="oc-h">${num(y)} ${ord(y)} من العطاء</h3>
      <p>في مثل هذا اليوم ${esc(fmtD(me.hire))} بدأت رحلتك مع WE — شكراً لعطائك وإخلاصك</p>
      <div class="oc-btns"><button type="button" data-ocert>🏆 شهادة التقدير</button><button type="button" data-ocshare="anniv">↗ مشاركة</button></div></div></div>`;
  }
  const fmtD = d => { try { return new Date(d).toLocaleDateString('ar-EG', { day: 'numeric', month: 'long', year: 'numeric' }); } catch (_) { return d; } };

  function mateCard(x) {
    return `<div class="oc-mate ${x.k}"><span class="oc-av">${x.k === 'bday' ? '🎂' : '🏅'}</span>
      <div class="oc-mi"><b>${esc(short(x.name))}</b><small>${x.k === 'anniv' ? `${num(x.yrs)} ${ord(x.yrs)} في WE` : 'عيد ميلاد'}${x.wp ? ' · ' + esc(x.wp) : ''}</small></div>
      <button type="button" class="${x.mine ? 'done' : ''}" data-greet="${x.k}|${x.id}" ${x.mine ? 'disabled' : ''} aria-label="هنّئ">${x.mine ? '✓ هنّأته' : (x.k === 'bday' ? '🎉 هنّئ' : '👏 هنّئ')}${x.n ? `<em>${num(x.n)}</em>` : ''}</button></div>`;
  }
  function feedItem(e, full) {
    const K = KIND[e.k] || KIND.other, d = Array.isArray(e.d) ? e.d.filter(x => x && x.v) : [];
    const head = e.k === 'death' ? `${e.rel && e.rel !== 'الزميل نفسه' ? esc(e.rel) + ' ' : ''}${e.name ? esc(short(e.name)) : ''}` : esc(e.name ? short(e.name) : '');
    const title = e.t || (e.k === 'death' ? `انتقل إلى رحمة الله ${e.sub ? esc(e.sub) : ''}` : e.k === 'wedding' ? `زفاف ${e.sub ? esc(e.sub) : head}` : e.k === 'birth' ? `مولود جديد ${e.sub ? '«' + esc(e.sub) + '»' : ''}` : '');
    return `<article class="oc-ev ${e.k}${e.status === 'pending' ? ' pend' : ''}">
      <div class="oc-evh"><span class="oc-evi">${K[0]}</span><div><b>${esc(title)}</b><small>${e.k === 'death' && e.rel ? esc(e.rel) + (e.name ? ' / ' + esc(short(e.name)) : '') : head}${e.wp ? ' · ' + esc(e.wp) : ''} · ${esc(fmtD(e.date))}</small></div>${e.status === 'pending' ? '<span class="pill warn">بانتظار الاعتماد</span>' : ''}</div>
      ${e.b ? `<p>${esc(e.b)}</p>` : ''}
      ${full && d.length ? `<dl class="oc-det">${d.map(x => `<div><dt>${esc(x.k)}</dt><dd>${esc(x.v)}</dd></div>`).join('')}</dl>` : ''}
      <div class="oc-evf"><button type="button" class="${e.mine ? 'done' : ''}" data-react="${e.id}" ${e.mine ? 'disabled' : ''}>${K[3]} ${K[2]}${e.n ? ` <em>${num(e.n)}</em>` : ''}</button>
        <button type="button" data-wall="${e.id}">💬 الرسائل</button>
        <button type="button" data-evcard="${e.id}">🖼️ ${e.k === 'death' ? 'بطاقة النعي' : 'البطاقة'}</button>
        ${!full ? `<a href="#/occasions">التفاصيل</a>` : ''}
        ${full && M.feed && M.feed.mgr ? `${e.status === 'pending' ? `<button type="button" data-evst="published|${e.id}">✓ نشر</button><button type="button" data-evst="rejected|${e.id}">رفض</button>` : ''}<button type="button" data-evedit="${e.id}">✏️</button><button type="button" data-evst="delete|${e.id}">🗑</button>` : ''}</div></article>`;
  }

  // ── كتلة الرئيسية: مناسبة العضو نفسه مثبّتة أعلى الصفحة طوال اليوم + مناسبات الزملاء تحت بياناته ──
  function pinnedHTML() {
    const me = (M.home && M.home.me) || {};
    return (me.bday || me.anniv) ? `<div class="oc-pin">${me.bday ? bdayCard(me) : ''}${me.anniv ? annivCard(me) : ''}</div>` : '';
  }
  function popup() {
    const me = (M.home && M.home.me) || {}; if (!me.bday && !me.anniv) return;
    const key = 'oc-pop-' + (M.home.today || new Date().toISOString().slice(0, 10));
    try { if (localStorage.getItem(key)) return; localStorage.setItem(key, '1'); } catch (_) { }
    setTimeout(() => N().openModal(`<div class="oc-pop">${me.bday ? bdayCard(me) : ''}${me.anniv ? annivCard(me) : ''}
      <button type="button" class="btn" data-close>شكراً ❤️</button><small class="muted">تظل التهنئة مثبّتة أعلى الرئيسية طوال اليوم</small></div>`,
      m => m.querySelector('[data-close]').onclick = () => N().closeModal()), 400);
  }
  function homeHTML() {
    const H = M.home; if (!H) return '';
    const mates = H.mates || [], feed = H.feed || [];
    if (!mates.length && !feed.length) return '';
    // مطوية افتراضياً: العنوان وعدد المناسبات فقط، وتُفتح باللمس (وتبقى مفتوحة طوال الجلسة)
    const cnt = mates.length + feed.length;
    return `<details class="oc-home oc-fold"${M.homeOpen ? ' open' : ''}><summary class="oc-home-hd"><h3>🎈 المناسبات والتهاني <span class="oc-cnt">${num(cnt)}</span></h3><span class="oc-tg">${mates.length ? `${num(mates.length)} اليوم` : 'عرض'}</span></summary>
      ${mates.length ? `<div class="oc-sub">مناسبات الزملاء اليوم <span>${num(mates.length)}</span></div><div class="oc-mates wrap oc-home-list">${mates.slice(0, 6).map(mateCard).join('')}</div>${mates.length > 6 ? `<a class="oc-more" href="#/occasions">و${num(mates.length - 6)} زملاء آخرون — عرض الكل ‹</a>` : ''}` : ''}
      ${feed.length ? `${mates.length ? '<div class="oc-sub">آخر المناسبات</div>' : ''}${feed.slice(0, 2).map(e => feedItem(e)).join('')}` : ''}<a class="oc-more" href="#/occasions">كل المناسبات والتهاني ‹</a></details>`;
  }

  // ── صفحة المناسبات ──
  async function route() {
    const [h, f] = await Promise.all([loadHome(true), N().call('SOC_FEED', {})]);
    M.feed = f.success ? f : { items: [] };
    const me = (h && h.me) || {}, mates = (h && h.mates) || [], items = M.feed.items || [];
    return `<div class="oc-page">
      <div class="oc-hero"><div><small>المناسبات والتهاني</small><h2>نشارك زملاءنا أفراحهم وأحزانهم</h2></div>
        <div class="oc-hb"><button type="button" class="btn" data-evnew>➕ ${M.feed.mgr ? 'نشر مناسبة' : 'طلب نشر مناسبة'}</button>${M.feed.mgr ? '<button type="button" class="btn ghost" data-modtab>🛡️ الإشراف</button>' : ''}</div></div>
      ${me.bday ? bdayCard(me) : ''}${me.anniv ? annivCard(me) : ''}
      <div class="m-sec"><div class="m-sec-hd"><h3>🎈 مناسبات اليوم</h3><span class="muted">${num(mates.length)}</span></div>
        ${mates.length ? `<div class="oc-mates wrap">${mates.map(mateCard).join('')}</div>` : '<div class="muted">لا توجد أعياد ميلاد أو ذكرى تعيين اليوم.</div>'}</div>
      <div class="m-sec"><div class="m-sec-hd"><h3>آخر المناسبات</h3></div>${items.map(e => feedItem(e, true)).join('') || '<div class="muted">لا توجد مناسبات منشورة بعد.</div>'}</div>
      ${h && h.me ? `<label class="oc-priv"><input type="checkbox" data-hide ${me.hidden ? 'checked' : ''}> لا تُظهر عيد ميلادي وذكرى تعييني لزملائي</label>` : ''}
    </div>`;
  }

  // ── النماذج ──
  const FORM = {
    death: { rels: RELS, subj: 'اسم المتوفى', date: 'تاريخ الوفاة', det: DEATH_FIELDS, style: true, hint: 'موعد الجنازة ومكان الدفن والعزاء — أضف أو احذف ما يناسب' },
    wedding: { rels: ['الزميل نفسه', 'الزميلة نفسها', 'نجل الزميل', 'كريمة الزميل', 'شقيق الزميل', 'شقيقة الزميل'], subj: 'اسم العروسين', ph: 'مثال: أحمد ومريم', date: 'تاريخ الزفاف', det: ['مكان الحفل', 'موعد الحفل'], hint: 'مكان وموعد الحفل (اختياري)' },
    birth: { rels: ['رُزق الزميل', 'رُزقت الزميلة'], subj: 'اسم المولود', date: 'تاريخ الولادة', det: [], sex: true },
    other: { subj: null, date: 'التاريخ', det: [], title: true, hint: 'أي تفاصيل إضافية' } };
  const drow = x => `<div class="oc-drow"><input data-dk value="${esc(x.k)}" placeholder="البند"><input data-dv value="${esc(x.v)}" placeholder="التفاصيل"><button type="button" class="linkbtn" data-ddel>✕</button></div>`;
  function dynHTML(k, e) {
    const F = FORM[k] || FORM.other, same = e.k === k, det = same && Array.isArray(e.d) && e.d.length ? e.d : F.det.map(x => ({ k: x, v: '' }));
    const sex = same ? ((e.d || []).find(x => x.k === 'النوع') || {}).v : '';
    return `${F.rels ? `<div class="grid2"><label>صاحب المناسبة<select name="relation">${F.rels.map(r => `<option ${same && e.rel === r ? 'selected' : ''}>${r}</option>`).join('')}</select></label>
        <label>${F.subj}<input name="subject" ${F.ph ? `placeholder="${F.ph}"` : ''} value="${esc(same ? e.sub || '' : '')}" ${k === 'other' ? '' : 'required'}></label></div>` : ''}
      ${F.sex ? `<div class="oc-kinds sm"><label><input type="radio" name="sex" value="ولد" ${sex !== 'بنت' ? 'checked' : ''}><span>👦 ولد</span></label><label><input type="radio" name="sex" value="بنت" ${sex === 'بنت' ? 'checked' : ''}><span>👧 بنت</span></label></div>` : ''}
      ${F.title ? `<label>عنوان المناسبة<input name="title" required value="${esc(same ? e.t || '' : '')}" placeholder="مثال: حصول نجل الزميل على الدكتوراه"></label>` : ''}
      ${M.feed && M.feed.mgr ? `<label>⏳ تظهر على الرئيسية حتى (اختياري)<input type="date" name="until" value="${esc(e.until || '')}"><small class="muted">بعد هذا التاريخ تختفي البطاقة من الرئيسية تلقائياً؛ فارغ = بلا انتهاء.</small></label>` : ''}
      <div class="grid2"><label>${F.date}<input type="date" name="date" value="${esc(e.date || new Date().toISOString().slice(0, 10))}"></label>
        ${F.style ? `<label>صيغة بطاقة النعي<select name="style"><option value="islamic" ${e.st !== 'neutral' ? 'selected' : ''}>إسلامية (آية قرآنية)</option><option value="neutral" ${e.st === 'neutral' ? 'selected' : ''}>عامة محايدة</option></select></label>` : ''}</div>
      <label>${k === 'death' ? 'كلمة النعي (اختياري)' : 'رسالة قصيرة (اختياري)'}<textarea name="body" rows="2">${esc(same ? e.b || '' : '')}</textarea></label>
      ${F.hint ? `<div class="oc-dh"><b>التفاصيل</b><small>${F.hint}</small></div><div id="ocDet">${det.filter(x => x.k !== 'النوع').map(drow).join('')}</div><button type="button" class="btn ghost sm" id="ocAddD">➕ بند</button>` : '<div id="ocDet"></div>'}`;
  }
  function evForm(e) {
    const mgr = M.feed && M.feed.mgr;
    return `<h3>${e.id ? 'تعديل مناسبة' : mgr ? 'نشر مناسبة' : 'إبلاغ عن مناسبة'}</h3><form id="ocF" class="form">
      <div class="oc-kinds">${Object.entries(KIND).filter(([k]) => k !== 'promo').map(([k, v]) => `<label><input type="radio" name="kind" value="${k}" ${e.k === k ? 'checked' : ''}><span>${v[0]} ${v[1]}</span></label>`).join('')}</div>
      ${mgr ? `<label>الزميل صاحب المناسبة<input id="ocFind" placeholder="ابحث بالاسم أو الرقم الوظيفي" value="${esc(e.name || '')}" autocomplete="off"><input type="hidden" name="person" value="${esc(e.person || '')}"><div id="ocFindR" class="oc-find"></div></label>` : '<p class="muted">باسمك كصاحب المناسبة، وتُنشر بعد مراجعة الإدارة.</p>'}
      <div id="ocDyn">${dynHTML(e.k, e)}</div>
      <div class="md-ra"><button class="btn">${mgr ? 'نشر' : 'إرسال للمراجعة'}</button></div></form>`;
  }
  function openForm(e) {
    const n = N(); e = e || { k: 'death', st: 'islamic' };
    n.openModal(evForm(e), m => {
      const dyn = m.querySelector('#ocDyn');
      const wire = () => { const det = m.querySelector('#ocDet'), bindDel = () => det.querySelectorAll('[data-ddel]').forEach(b => b.onclick = () => b.parentElement.remove());
        bindDel(); const add = m.querySelector('#ocAddD'); if (add) add.onclick = () => { det.insertAdjacentHTML('beforeend', drow({ k: '', v: '' })); bindDel(); }; };
      wire();
      m.querySelectorAll('[name=kind]').forEach(r => r.onchange = () => { dyn.innerHTML = dynHTML(r.value, e); wire(); });
      const fi = m.querySelector('#ocFind');
      if (fi) { let t; fi.oninput = () => { clearTimeout(t); t = setTimeout(async () => { if (fi.value.trim().length < 2) return; const r = await n.call('SOC_FIND', { q: fi.value });
        m.querySelector('#ocFindR').innerHTML = (r.items || []).map(x => `<button type="button" data-pick="${x.id}" data-nm="${esc(x.name)}">${esc(x.name)} <small>${esc(x.wp || '')}</small></button>`).join('');
        m.querySelectorAll('[data-pick]').forEach(b => b.onclick = () => { m.querySelector('[name=person]').value = b.dataset.pick; fi.value = b.dataset.nm; m.querySelector('#ocFindR').innerHTML = ''; }); }, 300); }; }
      m.querySelector('#ocF').onsubmit = async ev => {
        ev.preventDefault(); const f = n.formData(ev.target); f.kind = (m.querySelector('[name=kind]:checked') || {}).value; if (e.id) f.id = e.id;
        f.details = [...m.querySelectorAll('#ocDet .oc-drow')].map(r => ({ k: r.querySelector('[data-dk]').value.trim(), v: r.querySelector('[data-dv]').value.trim() })).filter(x => x.k && x.v);
        if (f.sex) { f.details.unshift({ k: 'النوع', v: f.sex }); delete f.sex; }
        if (f.kind !== 'death') f.style = 'islamic';
        const r = await n.call('SOC_SAVE', f); if (!r.success) return n.toast(r.message, true);
        n.closeModal(); n.toast(r.pending ? 'وصل طلبك وسيُنشر بعد المراجعة' : 'تم النشر'); M.at = 0; n.rerender();
      };
    });
  }

  // ── البطاقات القابلة للطباعة/الحفظ ──
  const FONTS = '<link href="https://fonts.googleapis.com/css2?family=Alexandria:wght@500;700;800&family=El+Messiri:wght@500;700&family=Amiri:wght@400;700&family=Cairo:wght@400;600;800&display=swap" rel="stylesheet">';
  function sheet(html, landscape) {
    const w = window.open('', '_blank'); if (!w) return N().toast('اسمح بالنوافذ المنبثقة لعرض البطاقة', true);
    w.document.write(`<!doctype html><html dir="rtl" lang="ar"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>بطاقة</title><base href="${location.origin}${location.pathname.replace(/[^/]*$/, '')}">${FONTS}
      <link rel="stylesheet" href="app.css"><style>@page{size:A4 ${landscape ? 'landscape' : 'portrait'};margin:0}body{margin:0;background:#eee;display:grid;place-items:center;min-height:100vh}
      .bar{position:fixed;top:10px;left:10px;display:flex;gap:8px;z-index:5}.bar button{font:700 14px Cairo;border:0;border-radius:10px;padding:8px 16px;background:#46256b;color:#fff;cursor:pointer}@media print{.bar{display:none}body{background:#fff}}</style></head>
      <body><div class="bar"><button onclick="print()">🖨️ طباعة / حفظ PDF</button><button onclick="close()">إغلاق</button></div>${html}</body></html>`);
    w.document.close();
  }
  const ORG = () => (window.ERP_CONFIG || {}).ORG_NAME || 'النقابة العامة بالدقهلية';
  const signs = s => `<div class="cd-signs"><div><small>أمين الصندوق</small><b>${esc((s || {}).treasurer || '')}</b></div><div><small>رئيس اللجنة النقابية</small><b>${esc((s || {}).chair || '')}</b></div></div>`;
  function certHTML(me, s) {
    const y = me.anniv;
    return `<div class="cd-cert"><div class="cd-corner tl"></div><div class="cd-corner tr"></div><div class="cd-corner bl"></div><div class="cd-corner br"></div>
      <header><img src="img/logo-union.png" alt=""><div><b>${esc(ORG())}</b><small>للعاملين بالشركة المصرية للاتصالات WE</small></div></header>
      <div class="cd-ttl">شهادة شكر وتقدير</div>
      <p class="cd-lead">تتشرف ${esc(ORG())} بأن تتقدم بخالص الشكر والتقدير إلى</p>
      <div class="cd-nm">${esc(me.name)}</div>
      <p class="cd-sub">${esc(me.job || '')}${me.wp ? ' — ' + esc(me.wp) : ''}</p>
      <p class="cd-lead">تقديراً لمسيرة عطاء وإخلاص امتدت</p>
      <div class="cd-yrs"><b>${num(y)}</b><span>${ord(y)}</span></div>
      <p class="cd-since">منذ ${esc(fmtD(me.hire))} · مع خالص التمنيات بدوام التوفيق والسداد</p>
      ${signs(s)}<div class="cd-seal"><b>${num(y)}</b><small>${ord(y)}</small></div><div class="cd-date">${esc(fmtD(new Date()))}</div></div>`;
  }
  function bdayHTML(me, s) {
    return `<div class="cd-bday"><div class="oc-confetti" aria-hidden="true">${'<i></i>'.repeat(24)}</div><img src="img/logo-union.png" alt="" class="cd-lg">
      <small>${esc(ORG())}</small><h1>عيد ميلاد سعيد</h1><div class="cd-nm">${esc(me.name)}</div>
      <p>كل عام وأنت بخير، أسرة النقابة تتمنى لك عاماً جديداً مليئاً بالصحة والسعادة والنجاح</p>${signs(s)}</div>`;
  }
  function obitHTML(e, s) {
    const d = (Array.isArray(e.d) ? e.d : []).filter(x => x && x.v), isl = e.st !== 'neutral';
    return `<div class="cd-obit${isl ? '' : ' neutral'}"><div class="cd-ob-in">
      ${isl ? '<div class="cd-ayah">﴿ يَا أَيَّتُهَا النَّفْسُ الْمُطْمَئِنَّةُ ۝ ارْجِعِي إِلَىٰ رَبِّكِ رَاضِيَةً مَّرْضِيَّةً ۝ فَادْخُلِي فِي عِبَادِي ۝ وَادْخُلِي جَنَّتِي ﴾</div>' : '<div class="cd-ayah">بقلوب يعتصرها الألم</div>'}
      <div class="cd-ob-k">${isl ? 'بقلوب مؤمنة بقضاء الله وقدره' : 'ببالغ الحزن والأسى'}</div>
      <p>${esc(ORG())} تنعى</p>
      <div class="cd-ob-nm">${isl ? 'المغفور له بإذن الله' : 'الفقيد'} ${esc(e.sub || '')}</div>
      ${e.rel && e.rel !== 'الزميل نفسه' ? `<p class="cd-ob-rel">${esc(e.rel)}: <b>${esc(e.name || '')}</b>${e.job ? ' — ' + esc(e.job) : ''}${e.wp ? ' — ' + esc(e.wp) : ''}</p>` : e.name ? `<p class="cd-ob-rel">الزميل/ <b>${esc(e.name)}</b>${e.wp ? ' — ' + esc(e.wp) : ''}</p>` : ''}
      <p class="cd-ob-pray">${isl ? 'سائلين المولى عز وجل أن يتغمده بواسع رحمته ويسكنه فسيح جناته، وأن يلهم أهله وذويه الصبر والسلوان' : 'خالص العزاء وصادق المواساة لأسرة الفقيد، ونسأل لهم الصبر والسلوان'}</p>
      ${d.length ? `<div class="cd-ob-det">${d.map(x => `<div><small>${esc(x.k)}</small><b>${esc(x.v)}</b></div>`).join('')}</div>` : ''}
      <div class="cd-ob-ft">${isl ? 'إنا لله وإنا إليه راجعون' : 'خالص العزاء'}</div>${signs(s)}</div></div>`;
  }
  function joyHTML(e, s) {
    const K = KIND[e.k] || KIND.other;
    return `<div class="cd-bday joy ${e.k}"><div class="oc-confetti" aria-hidden="true">${'<i></i>'.repeat(24)}</div><img src="img/logo-union.png" alt="" class="cd-lg">
      <small>${esc(ORG())}</small><h1>${K[0]} ${e.k === 'wedding' ? 'ألف مبروك' : e.k === 'birth' ? 'مبروك المولود' : esc(e.t || 'مبروك')}</h1>
      <div class="cd-nm">${esc(e.name || e.sub || '')}</div>${e.sub && e.name ? `<p>${e.k === 'birth' ? 'بقدوم «' + esc(e.sub) + '»' : esc(e.sub)}</p>` : ''}
      <p>${e.k === 'wedding' ? 'بارك الله لكما وبارك عليكما وجمع بينكما في خير' : 'جعله الله من الذرية الصالحة وقرة عين لوالديه'}</p>${signs(s)}</div>`;
  }

  // ── رسالة مع التهنئة/المواساة: اقتراحات جاهزة أو نص قصير ──
  const PRESET = {
    bday: ['كل سنة وأنت طيب 🎂', 'عقبال 100 سنة بالصحة والسعادة', 'سنة سعيدة مليانة نجاح', 'ربنا يجعلها سنة خير عليك'],
    anniv: ['ألف مبروك ومزيد من العطاء 👏', 'شكراً على مشوارك المشرّف', 'ربنا يبارك في صحتك ومجهودك', 'قدوة لكل زملائك'],
    joy: ['ألف مبروك 🎉', 'بالرفاء والبنين', 'ربنا يتمم بخير', 'يتربى في عزكم'],
    death: ['البقاء لله', 'إنا لله وإنا إليه راجعون', 'الله يرحمه ويغفر له ويصبّركم', 'خالص العزاء والمواساة'] };
  function sendSheet(kind, send, done) {
    const n = N(), dth = kind === 'death';
    n.openModal(`<h3>${dth ? '🤲 مواساة' : '💐 تهنئة'}</h3><div class="oc-sheet">
      <p class="muted">${dth ? 'اختر عبارة أو اكتب دعاءك' : 'اختر عبارة أو اكتب تهنئتك'} — اختياري</p>
      <div class="oc-presets">${PRESET[kind].map(x => `<button type="button" data-pre>${esc(x)}</button>`).join('')}</div>
      <textarea id="ocMsg" rows="2" maxlength="200" placeholder="${dth ? 'اكتب دعاءً للفقيد…' : 'اكتب رسالة قصيرة…'}"></textarea><small class="oc-cnt"><span id="ocCnt">0</span>/200</small>
      <div class="md-ra"><button type="button" class="btn" id="ocSend">${dth ? 'أرسل المواساة' : 'أرسل التهنئة'}</button><button type="button" class="btn ghost" id="ocQuick">${dth ? 'مواساة بدون رسالة' : 'تهنئة بدون رسالة'}</button></div>
      <p class="oc-note">🔒 تظهر رسالتك باسمك لصاحب المناسبة، ويمكنه إخفاؤها. يُمنع نشر الروابط وأرقام الهواتف.</p></div>`, m => {
      const ta = m.querySelector('#ocMsg'), cnt = m.querySelector('#ocCnt');
      ta.oninput = () => cnt.textContent = ta.value.length;
      m.querySelectorAll('[data-pre]').forEach(b => b.onclick = () => { ta.value = b.textContent; ta.oninput(); m.querySelectorAll('[data-pre]').forEach(x => x.classList.toggle('on', x === b)); });
      const go = async msg => { const r = await send({ msg }); if (!r.success) return n.toast(r.message, true); n.closeModal(); n.toast(dth ? 'وصلت مواساتك 🤲' : 'وصلت تهنئتك 💐'); M.at = 0; done(r); };
      m.querySelector('#ocSend').onclick = () => go(ta.value.trim());
      m.querySelector('#ocQuick').onclick = () => go('');
    });
  }
  const ini = s => String(s || '؟').trim().split(/\s+/).slice(0, 2).map(w => w[0]).join(' ');
  async function openWall(q) {
    const n = N(), r = await n.call('SOC_WALL', q); if (!r.success) return n.toast(r.message, true);
    const it = r.items || [], ev = q.id;
    const row = x => `<div class="oc-msg${x.hidden ? ' hid' : ''}"><span class="oc-ini">${esc(ini(x.who))}</span><div><b>${esc(short(x.who))}</b><small>${esc(x.wp || '')} · ${esc(new Date(x.at).toLocaleDateString('ar-EG', { day: 'numeric', month: 'short' }))}</small>${x.msg ? `<p>${esc(x.msg)}</p>` : `<p class="muted">${x.k === 'anniv' ? '👏 هنّأك بذكرى تعيينك' : '🎉 هنّأك'}</p>`}</div>
      <span class="oc-ma">${r.owner || (M.feed && M.feed.mgr) ? `<button type="button" data-mh="${esc(x.ref)}" title="إخفاء">${x.hidden ? '↺' : '🙈'}</button>` : ''}${!x.mine && !r.owner ? `<button type="button" data-mf="${esc(x.ref)}" title="إبلاغ">⚑</button>` : ''}</span></div>`;
    n.openModal(`<h3>${ev ? '💬 رسائل الزملاء' : '💌 تهاني الزملاء لك'}</h3>
      ${r.private && !r.owner ? '<p class="muted">صاحب المناسبة جعل رسائل التهنئة خاصة به.</p>' : ''}
      <div class="oc-wall">${it.map(row).join('') || '<p class="muted">لا توجد رسائل بعد.</p>'}</div>
      ${r.owner && !ev ? `<label class="oc-priv"><input type="checkbox" id="ocPriv" ${r.private ? 'checked' : ''}> اجعل رسائل التهنئة لي خاصة (لا يراها غيري)</label>` : ''}`, m => {
      m.querySelectorAll('[data-mh]').forEach(b => b.onclick = async () => { const hid = b.textContent === '↺'; await n.call(hid ? 'SOC_MSG_SHOW' : 'SOC_MSG_HIDE', { ref: b.dataset.mh, target: q.target }); openWall(q); });
      m.querySelectorAll('[data-mf]').forEach(b => b.onclick = async () => { if (!confirm('الإبلاغ عن هذه الرسالة؟ ستُخفى حتى تراجعها الإدارة.')) return; await n.call('SOC_MSG_FLAG', { ref: b.dataset.mf, target: q.target }); n.toast('شكراً، وصل البلاغ'); openWall(q); });
      const pv = m.querySelector('#ocPriv'); if (pv) pv.onchange = async () => { await n.call('SOC_PRIVATE', { on: pv.checked }); n.toast(pv.checked ? 'أصبحت رسائلك خاصة' : 'رسائلك ظاهرة لزملائك'); };
    });
  }
  async function openMod() {
    const n = N(), r = await n.call('SOC_MOD', {}); if (!r.success) return n.toast(r.message, true);
    const st = r.stats || {};
    n.openModal(`<h3>🛡️ إشراف المناسبات</h3>
      <div class="oc-stats"><div><b>${num(st.greets)}</b><small>تهنئة هذا الشهر</small></div><div><b>${num(st.reacts)}</b><small>تهنئة/مواساة على المناسبات</small></div><div><b>${num(st.pending)}</b><small>بانتظار الاعتماد</small></div></div>
      <h4>الرسائل المبلّغ عنها</h4><div class="oc-wall">${(r.flagged || []).map(x => `<div class="oc-msg${x.hidden ? ' hid' : ''}"><span class="oc-ini">${esc(ini(x.who))}</span><div><b>${esc(short(x.who))} ← ${esc(short(x.to))}</b><p>${esc(x.msg || '—')}</p></div>
        <span class="oc-ma"><button type="button" data-ms="${esc(x.ref)}|${esc(x.target || '')}|${x.hidden ? 1 : 0}">${x.hidden ? 'إظهار' : 'إخفاء'}</button><button type="button" data-mu="${esc(x.from)}">إيقاف الكاتب</button></span></div>`).join('') || '<p class="muted">لا توجد بلاغات.</p>'}</div>
      <h4>الموقوفون عن الكتابة</h4>${(r.muted || []).map(x => `<div class="oc-msg"><div><b>${esc(x.name)}</b></div><span class="oc-ma"><button type="button" data-um="${esc(x.id)}">إلغاء الإيقاف</button></span></div>`).join('') || '<p class="muted">لا أحد.</p>'}`, m => {
      m.querySelectorAll('[data-ms]').forEach(b => b.onclick = async () => { const [ref, tg, h] = b.dataset.ms.split('|'); await n.call(h === '1' ? 'SOC_MSG_SHOW' : 'SOC_MSG_HIDE', { ref, target: tg }); openMod(); });
      m.querySelectorAll('[data-mu]').forEach(b => b.onclick = async () => { await n.call('SOC_MUTE', { id: b.dataset.mu, on: true }); n.toast('تم إيقافه عن الكتابة'); openMod(); });
      m.querySelectorAll('[data-um]').forEach(b => b.onclick = async () => { await n.call('SOC_MUTE', { id: b.dataset.um, on: false }); openMod(); });
    });
  }

  function bind(root) {
    const n = N(), on = (sel, fn) => root.querySelectorAll(sel).forEach(el => el.addEventListener('click', e => fn(el, e)));
    const findEv = id => ((M.feed && M.feed.items) || []).concat((M.home && M.home.feed) || []).find(x => x.id === +id);
    const sg = () => (M.home && M.home.signers) || (M.feed && M.feed.signers) || {};
    on('[data-greet]', b => { const [k, id] = b.dataset.greet.split('|'); sendSheet(k === 'bday' ? 'bday' : 'anniv', p => n.call('SOC_GREET', { kind: k, target: id, ...p }), r => { b.classList.add('done'); b.innerHTML = `✓ هنّأته <em>${num(r.n)}</em>`; }); });
    on('[data-react]', b => { const e = findEv(b.dataset.react); sendSheet(e && e.k === 'death' ? 'death' : 'joy', p => n.call('SOC_REACT', { id: +b.dataset.react, ...p }), r => { b.classList.add('done'); b.innerHTML = `✓ ${e && e.k === 'death' ? 'واسيت' : 'هنّأت'} <em>${num(r.n)}</em>`; }); });
    on('[data-wall]', b => openWall(b.dataset.wall ? { id: +b.dataset.wall } : {}));
    on('[data-ocert]', () => sheet(certHTML(M.home.me, sg()), true));
    on('[data-ocard]', () => sheet(bdayHTML(M.home.me, sg())));
    on('[data-ocshare]', async b => { const me = M.home.me, t = b.dataset.ocshare === 'bday' ? `🎂 كل سنة وأنا طيب! تهنئة من ${ORG()} — تطبيق نقابتي` : `🏅 ${me.anniv} ${ord(me.anniv)} من العطاء في WE — شهادة تقدير من ${ORG()}`;
      try { if (navigator.share) await navigator.share({ text: t }); else { await navigator.clipboard.writeText(t); n.toast('تم النسخ'); } } catch (_) { } });
    on('[data-ocmine]', () => openWall({}));
    on('[data-evcard]', b => { const e = findEv(b.dataset.evcard); if (e) sheet(e.k === 'death' ? obitHTML(e, sg()) : joyHTML(e, sg())); });
    on('[data-evnew]', () => openForm(null));
    on('[data-evedit]', b => openForm(findEv(b.dataset.evedit)));
    on('[data-evst]', async b => { const [st, id] = b.dataset.evst.split('|'); if (st === 'delete' && !confirm('حذف المناسبة؟')) return;
      const r = await n.call('SOC_STATUS', { id: +id, status: st }); if (!r.success) return n.toast(r.message, true); M.at = 0; n.rerender(); });
    on('[data-modtab]', () => openMod());
    root.querySelectorAll('details.oc-fold').forEach(d => d.addEventListener('toggle', () => { M.homeOpen = d.open; }));
    root.querySelectorAll('[data-hide]').forEach(c => c.onchange = async () => { await n.call('SOC_HIDE', { hide: c.checked }); n.toast(c.checked ? 'لن تظهر مناسباتك للزملاء' : 'ستظهر مناسباتك للزملاء'); M.at = 0; });
  }
  window.SOC = { loadHome, homeHTML, pinnedHTML, popup, route, bind, cards: { certHTML, bdayHTML, obitHTML, joyHTML, bdayCard, annivCard } };
})();
