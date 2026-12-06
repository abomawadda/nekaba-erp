// ── الدليل الطبي «رعايتي» داخل نقابتي: دليل منظم لجهات شبكتي NiceDeer (الموظفين) و GlobMed (الأسر والمعاشات) ──
// كل البيانات تأتي من الخادم (MED_DATA) وتُحفظ على الجهاز للبحث الفوري والعمل بلا إنترنت. لا عمليات مالية هنا.
(function () {
  'use strict';
  const N = () => window.NKB;
  const esc = v => N().esc(v);
  const KINDS = [
    ['doctor', 'أطباء', 'طبيب'], ['hospital', 'مستشفيات', 'مستشفى'], ['lab', 'معامل', 'معمل'],
    ['radiology', 'أشعة', 'مركز أشعة'], ['pharmacy', 'صيدليات', 'صيدلية'], ['center', 'مراكز متخصصة', 'مركز']];
  const KN = Object.fromEntries(KINDS.map(k => [k[0], k]));
  const NETS = { nd: ['NiceDeer', 'منظومة الموظفين'], gm: ['GlobMed', 'الأسر والمعاشات'] };
  const AUD = [['emp', 'موظف', 'nd'], ['fam', 'أسرة موظف', 'gm'], ['ret', 'معاش', 'gm']];
  const M = { data: null, ver: '', aud: null, q: '', sp: '', city: '', fav: [], tab: 'imp' };
  const LS = { get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (_) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) { } } };
  M.fav = LS.get('med:fav', []);

  // ── التطبيع العربي للبحث ──
  const norm = s => String(s || '').toLowerCase().replace(/^\s*(د|دكتور|دكتورة)\s*[/.]\s*/, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
    .replace(/[ؤ]/g, 'و').replace(/[ئ]/g, 'ي').replace(/[ً-ْـ]/g, '').replace(/[^0-9a-zء-ي]+/g, ' ').trim();
  const netOf = () => (AUD.find(a => a[0] === M.aud) || AUD[0])[2];
  const inNet = p => !!p[netOf()];
  const mgr = () => !!(M.data && M.data.mgr) && N().S.kind === 'staff' && N().S.viewAs !== 'member';   // الإدارة لحسابات الإدارة فقط وليس في «عرض كعضو»
  const visible = p => mgr() || ((p.nd || p.gm) && p.on !== false);

  // ── الرسوم الافتراضية: رموز SVG خفيفة في القوائم، ورسوم كرتونية في صفحة الجهة ──
  const GR = { doctor: ['#8a4fd8', '#7c4bb6'], hospital: ['#6c3fc4', '#46256b'], lab: ['#35b3b9', '#0e7c86'], radiology: ['#4a8bd6', '#1b4f8a'], pharmacy: ['#4cc17e', '#1e8a4c'], center: ['#e0a440', '#b26a00'] };
  const BODY = {
    m: '<circle cx="60" cy="46" r="17" fill="#fff"/><path d="M60 26c-11 0-18 7-18 16 4-6 10-8 18-8s14 2 18 8c0-9-7-16-18-16z" fill="#2a1456" opacity=".35"/><path d="M24 112c2-24 16-36 36-36s34 12 36 36z" fill="#fff"/><path d="M52 77l8 16 8-16" fill="#d9ccf2"/><path d="M44 80c-2 14 2 22 10 24" stroke="#2a1456" stroke-width="3" fill="none" opacity=".55"/><circle cx="55" cy="104" r="4" fill="#2a1456" opacity=".55"/>',
    f: '<path d="M60 24c-16 0-24 11-24 25 0 10 3 20 8 26l-8 6c6 3 14 5 24 5s18-2 24-5l-8-6c5-6 8-16 8-26 0-14-8-25-24-25z" fill="#e9dcff"/><ellipse cx="60" cy="50" rx="13" ry="15" fill="#fff"/><path d="M24 112c2-22 15-32 36-32s34 10 36 32z" fill="#fff"/><path d="M48 78c4 8 8 12 12 12s8-4 12-12" fill="#e9dcff"/><path d="M44 84c-2 12 2 18 10 20" stroke="#2a1456" stroke-width="3" fill="none" opacity=".55"/><circle cx="55" cy="104" r="4" fill="#2a1456" opacity=".55"/>',
    n: '<circle cx="60" cy="44" r="16" fill="#fff"/><path d="M26 108c3-22 16-33 34-33s31 11 34 33z" fill="#fff"/><path d="M42 72c-6 16-2 30 10 32" stroke="#fff" stroke-width="4" fill="none"/><path d="M60 92v-10m-5 5h10" stroke="#7c4bb6" stroke-width="4"/>',
    hospital: '<rect x="26" y="40" width="68" height="62" rx="6" fill="#fff"/><rect x="44" y="22" width="32" height="26" rx="5" fill="#fff"/><path d="M60 27v16M52 35h16" stroke="#6c3fc4" stroke-width="5"/><g fill="#d9ccf2"><rect x="34" y="56" width="10" height="9" rx="2"/><rect x="55" y="56" width="10" height="9" rx="2"/><rect x="76" y="56" width="10" height="9" rx="2"/><rect x="34" y="72" width="10" height="9" rx="2"/><rect x="76" y="72" width="10" height="9" rx="2"/></g><rect x="52" y="84" width="16" height="18" rx="2" fill="#6c3fc4"/>',
    lab: '<path d="M54 24v26l-20 40c-3 7 1 12 8 12h36c7 0 11-5 8-12L66 50V24z" fill="#fff"/><path d="M40 82h40l6 12c1 3-1 6-4 6H38c-3 0-5-3-4-6z" fill="#35b3b9" opacity=".6"/><circle cx="56" cy="74" r="4" fill="#0e7c86"/><circle cx="66" cy="66" r="3" fill="#0e7c86"/><rect x="48" y="20" width="24" height="6" rx="3" fill="#fff"/>',
    radiology: '<rect x="30" y="22" width="60" height="78" rx="8" fill="#fff"/><path d="M60 34v56M60 44h-16M60 44h16M60 56h-18M60 56h18M60 68h-16M60 68h16M60 80h-12M60 80h12" stroke="#4a8bd6" stroke-width="4" stroke-linecap="round"/>',
    pharmacy: '<rect x="24" y="44" width="72" height="22" rx="11" fill="#fff"/><rect x="24" y="44" width="36" height="22" rx="11" fill="#c8f0d8"/><circle cx="60" cy="88" r="16" fill="#fff"/><path d="M60 80v16M52 88h16" stroke="#1e8a4c" stroke-width="5"/><path d="M60 22v14M53 29h14" stroke="#fff" stroke-width="5"/>',
    center: '<path d="M60 22l36 22v56H24V44z" fill="#fff"/><circle cx="60" cy="66" r="16" fill="#e0a440"/><path d="M60 56v20M50 66h20" stroke="#fff" stroke-width="5"/><rect x="34" y="86" width="52" height="6" rx="3" fill="#f3d9a8"/>' };
  const BADGE = [
    [/قلب|قسطر/, '<path d="M0 8C-11 0-9-9-4-9c2 0 3 1 4 3 1-2 2-3 4-3 5 0 7 9-4 17z" fill="#c0392b"/>'],
    [/عيون|رمد|بصري/, '<ellipse rx="10" ry="6" fill="none" stroke="#1b4f8a" stroke-width="2.5"/><circle r="3.5" fill="#1b4f8a"/>'],
    [/اسنان|أسنان|فم/, '<path d="M-8-8c3-2 5 0 8 0s5-2 8 0c3 4 0 9-1 13-1 4-3 4-4 0l-3-5-3 5c-1 4-3 4-4 0-1-4-4-9-1-13z" fill="none" stroke="#0e7c86" stroke-width="2.4"/>'],
    [/عظام|عمود|كسور/, '<path d="M-7 7l14-14" stroke="#b26a00" stroke-width="4" stroke-linecap="round"/><circle cx="-8" cy="5" r="3.2" fill="#b26a00"/><circle cx="-5" cy="8" r="3.2" fill="#b26a00"/><circle cx="8" cy="-5" r="3.2" fill="#b26a00"/><circle cx="5" cy="-8" r="3.2" fill="#b26a00"/>'],
    [/اطفال|أطفال|حديثي/, '<circle r="9" fill="none" stroke="#d9488f" stroke-width="2.4"/><circle cx="-3" cy="-1" r="1.4" fill="#d9488f"/><circle cx="3" cy="-1" r="1.4" fill="#d9488f"/><path d="M-3 4q3 3 6 0" stroke="#d9488f" stroke-width="1.8" fill="none"/>'],
    [/مخ|اعصاب|أعصاب|نفسي/, '<path d="M-2-9c-6 0-9 4-8 8-2 3 0 8 4 8 1 2 4 3 6 1zM2-9c6 0 9 4 8 8 2 3 0 8-4 8-1 2-4 3-6 1z" fill="none" stroke="#7c4bb6" stroke-width="2.2"/>'],
    [/نساء|توليد/, '<circle cy="-3" r="6" fill="none" stroke="#d9488f" stroke-width="2.4"/><path d="M0 3v8M-4 8h8" stroke="#d9488f" stroke-width="2.4"/>'],
    [/انف|أنف|اذن|أذن|سمع/, '<path d="M3-9c-7 0-10 5-10 10 0 4 3 5 3 8 0 2 2 3 4 1M3-9c5 0 7 4 7 8s-4 5-5 8" fill="none" stroke="#1e8a4c" stroke-width="2.3"/>'],
    [/جلد|تجميل/, '<circle r="8" fill="none" stroke="#e5a11b" stroke-width="2.4"/><circle cx="-2" cy="-2" r="2" fill="#e5a11b"/><circle cx="3" cy="3" r="1.5" fill="#e5a11b"/>'],
    [/باطن|هضم|كبد|سكر/, '<path d="M-6-8c8 0 2 8 9 8 4 0 4 8-3 8-6 0-9-4-9-8" fill="none" stroke="#7c4bb6" stroke-width="2.4"/>'],
    [/مسالك|كلى|كلي/, '<path d="M-3-9c-6 0-8 6-6 11s7 8 9 2c1-3-2-4-2-7 0-2 2-6-1-6z" fill="none" stroke="#c0392b" stroke-width="2.3"/>'],
    [/صدر|رئ/, '<path d="M-2-9v8l-6 4c-2 3-1 7 2 6l4-2V-1M2-9v8l6 4c2 3 1 7-2 6l-4-2V-1" fill="none" stroke="#1b4f8a" stroke-width="2.2"/>'],
    [/طبيعي|تأهيل|تاهيل/, '<circle cy="-7" r="3" fill="#b26a00"/><path d="M0-3v7l-5 6M0 4l5 6M-6-1h12" stroke="#b26a00" stroke-width="2.4" fill="none" stroke-linecap="round"/>']];
  let gid = 0;
  function icon(p, size = 52) {
    const k = p.k || 'doctor', g = GR[k] || GR.doctor, id = 'mg' + (++gid);
    const body = k === 'doctor' ? BODY[p.g === 'f' ? 'f' : p.g === 'm' ? 'm' : 'n'] : BODY[k];
    const b = BADGE.find(x => x[0].test((p.sp || '') + ' ' + (k === 'center' ? p.n : '')));
    return `<svg class="md-ic" viewBox="0 0 120 120" width="${size}" height="${size}" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${g[0]}"/><stop offset="1" stop-color="${g[1]}"/></linearGradient></defs><rect width="120" height="120" rx="30" fill="url(#${id})"/><circle cx="96" cy="22" r="40" fill="#fff" opacity=".08"/>${body}${b ? `<circle cx="98" cy="98" r="17" fill="#fff"/><g transform="translate(98 98)">${b[1]}</g>` : ''}</svg>`;
  }
  // الصورة: صورة معتمدة ← شعار ← رمز
  const thumb = (p, size = 52) => p.ph ? `<span class="md-th ph" style="width:${size}px;height:${size}px"><img src="${esc(p.ph)}" alt="" loading="lazy" referrerpolicy="no-referrer"><i title="صورة معتمدة">✓</i></span>`
    : p.lg ? `<span class="md-th lg" style="width:${size}px;height:${size}px"><img src="${esc(p.lg)}" alt="" loading="lazy"></span>` : icon(p, size);
  function art(p) {
    if (p.ph) return `<img class="md-art photo" src="${esc(p.ph)}" alt="" referrerpolicy="no-referrer">`;
    if (p.lg) return `<span class="md-art logo"><img src="${esc(p.lg)}" alt=""></span>`;
    const f = p.k === 'doctor' ? (p.g === 'f' ? 'art-f' : p.g === 'm' ? 'art-m' : '') : p.k === 'pharmacy' ? 'art-pharm' : ['hospital', 'center'].includes(p.k) ? 'art-hosp' : '';
    return f ? `<img class="md-art" src="img/medical/${f}.webp" alt="">` : `<span class="md-art svg">${icon(p, 112)}</span>`;
  }

  // ── الهواتف والروابط ──
  const digits = s => String(s || '').replace(/[^\d]/g, '');
  const isMob = d => /^01[0125]\d{8}$/.test(d);
  const telA = (ph, cls = '') => { const d = digits(ph); return d ? `<a class="${cls}" href="tel:${d}">📞 ${esc(ph)}</a>` : ''; };
  const firstPhone = p => ((p.s || []).flatMap(s => s.p || [])).find(x => digits(x));
  const mapsOf = (p, s) => (s && s.m) || 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent([p.n, s && s.a, s && s.c].filter(Boolean).join(' '));
  const netTags = p => `${p.nd ? '<span class="md-net nd">NiceDeer</span>' : ''}${p.gm ? '<span class="md-net gm">GlobMed</span>' : ''}${!p.nd && !p.gm ? '<span class="md-net no">الشبكة غير محددة</span>' : ''}${p.on === false ? '<span class="md-net no">موقوف</span>' : ''}`;
  const title = p => (p.k === 'doctor' ? (p.t || 'د/') + ' ' : '') + p.n;
  const sub = p => [p.sp || KN[p.k][2], p.rk && p.rk !== 'طبيب متخصص' ? p.rk : ''].filter(Boolean).join(' · ');
  const place = p => { const s = (p.s || [])[0] || {}; return [s.l && s.l.split(' · ')[0], s.ar || s.c].filter(Boolean).join(' · ') || s.a || ''; };

  // ── تحميل البيانات (مع نسخة محفوظة للعمل بلا إنترنت) ──
  async function load(force) {
    if (!M.data) { const c = LS.get('med:data', null); if (c) { M.data = c; M.ver = c.ver; } }
    if (!force && M.data && M.at && Date.now() - M.at < 120000) return true;
    const r = await N().call('MED_DATA', { ver: force ? '' : M.ver });
    if (r.success) {
      if (!r.same) { M.data = r; M.ver = r.ver; if (!r.mgr) LS.set('med:data', { ver: r.ver, items: r.items, links: r.links, aud: r.aud }); }
      M.at = Date.now();
    }
    if (!M.aud) M.aud = LS.get('med:aud', null) || (M.data && M.data.aud) || 'emp';
    return !!M.data;
  }
  const items = () => (M.data.items || []).filter(visible);
  const links = k => (M.data.links || []).filter(l => l.k === k && (l.on !== false || mgr()));

  // ── الشاشات ──
  function seg() {
    return `<div class="md-seg" role="tablist">${AUD.map(a => `<button type="button" data-aud="${a[0]}" class="${M.aud === a[0] ? 'on' : ''}">${a[1]}</button>`).join('')}</div>`;
  }
  function searchBox(ph = 'ابحث عن طبيب، تخصص، مستشفى، معمل، صيدلية…') {
    return `<form class="md-search" data-mdsearch><span>🔍</span><input type="search" name="q" value="${esc(M.q)}" placeholder="${ph}" autocomplete="off" enterkeyhint="search"></form>`;
  }
  function card(p, dim) {
    const ph = firstPhone(p), s = (p.s || [])[0];
    return `<div class="md-card${dim ? ' dim' : ''}" data-mdp="${p.id}">
      ${thumb(p)}
      <div class="md-cb"><b>${esc(title(p))}</b><small>${esc(sub(p))}</small>${place(p) ? `<small class="md-pl">📍 ${esc(place(p))}${(p.s || []).length > 1 ? ` <em>+${(p.s.length - 1)} مقر</em>` : ''}</small>` : ''}
        <div class="md-tags">${netTags(p)}</div></div>
      <div class="md-qa">${ph ? `<a href="tel:${digits(ph)}" data-stop title="اتصال">📞</a>` : ''}<a href="${esc(mapsOf(p, s))}" target="_blank" rel="noopener" data-stop title="الموقع">🗺️</a>
        <button type="button" data-fav="${p.id}" data-stop class="${M.fav.includes(p.id) ? 'on' : ''}" title="حفظ">${M.fav.includes(p.id) ? '★' : '☆'}</button></div></div>`;
  }
  function homeView() {
    const all = items(), net = netOf(), mine = all.filter(p => p[net]);
    const cnt = k => mine.filter(p => p.k === k).length;
    const em = links('emergency'), ups = links('update').slice(0, 3), nn = NETS[net];
    const amb = em.find(e => /^12\d$/.test(e.v || '')) || em[0];
    return `<div class="md">
      <div class="md-hero"><small>دليل الرعاية الطبية</small><h2>أين تجد خدمتك الطبية؟</h2><small>${N().numAr(mine.length)} جهة طبية في شبكتك · الدقهلية</small>${searchBox()}</div>
      ${seg()}
      <div class="md-nets">${['nd', 'gm'].map(k => `<a href="#/medical/info" class="md-netc ${k}${k === net ? '' : ' off'}"><b>${NETS[k][0]}</b><small>${NETS[k][1]}${k === 'nd' ? ' · إلزامي' : ' · اختياري'}</small>${k === net ? '<em>شبكتك المعروضة</em>' : ''}</a>`).join('')}</div>
      <div class="md-h">التصنيفات</div>
      <div class="md-cats">${KINDS.map(k => `<a href="#/medical/list/${k[0]}" class="md-cat">${icon({ k: k[0] }, 46)}<b>${k[1]}</b><small>${N().numAr(cnt(k[0]))}</small></a>`).join('')}</div>
      ${amb ? `<a class="md-em" href="tel:${digits(amb.v)}"><span>🚑 ${esc(amb.t.replace(/\(.*\)/, '').trim() || 'الإسعاف')}</span><b>${esc(amb.v)}</b></a>` : ''}
      <div class="md-tiles">
        <a href="#/medical/info" class="md-tile"><i>📞</i><b>التواصل والتطبيقات</b><small>NiceDeer · GlobMed</small></a>
        <a href="#/medical/info#guides" class="md-tile"><i>📘</i><b>ماذا أفعل؟</b><small>التعليمات والإجراءات</small></a>
        <a href="#/medical/info#emergency" class="md-tile"><i>🚨</i><b>أرقام الطوارئ</b><small>${N().numAr(em.length)} رقماً</small></a>
        <a href="#/medical/saved" class="md-tile"><i>⭐</i><b>المحفوظ</b><small>${N().numAr(M.fav.length)} جهة</small></a>
      </div>
      ${ups.length ? `<div class="md-h">آخر تحديثات الشبكة</div>${ups.map(u => `<div class="md-up"><b>${esc(u.t)}</b>${u.b ? `<span>${esc(u.b)}</span>` : ''}<small>${esc(u.at || '')}</small></div>`).join('')}` : ''}
      ${mgr() ? `<a class="btn md-admin-btn" href="#/medical/admin">⚙️ إدارة الدليل الطبي</a>` : ''}
      <p class="md-foot">ℹ️ الدليل للإرشاد؛ تأكد من سريان التعاقد بالاتصال بالجهة قبل الزيارة واحمل بطاقة المنظومة.</p>
    </div>`;
  }
  function filterList(kind) {
    const net = netOf(), q = norm(M.q), all = items().filter(p => !kind || p.k === kind);
    const match = p => !q || q.split(' ').every(w => norm([p.n, p.sp, p.rk, p.af, p.sv, KN[p.k][2], ...(p.s || []).flatMap(s => [s.l, s.a, s.c, s.ar])].join(' ')).includes(w));
    const f = all.filter(p => match(p) && (!M.sp || p.sp === M.sp) && (!M.city || (p.s || []).some(s => s.c === M.city)));
    return { mine: f.filter(p => p[net] || (mgr() && !p.nd && !p.gm)), other: f.filter(p => !p[net] && (p.nd || p.gm)), base: all };
  }
  function listBody(mine, other) {
    return `<div class="md-list">${mine.slice(0, 150).map(p => card(p)).join('') || `<div class="m-empty"><span>🔎</span><b>لا توجد نتائج في شبكتك</b><small>جرّب كلمة أخرى أو غيّر الفلاتر</small></div>`}</div>`
      + (other.length ? `<div class="md-h sm">خارج شبكتك (${NETS[netOf()][0]}) · ${N().numAr(other.length)}</div><div class="md-list">${other.slice(0, 20).map(p => card(p, true)).join('')}</div>` : '');
  }
  function listView(kind) {
    const { mine, other, base } = filterList(kind);
    const sps = [...new Set(base.map(p => p.sp).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ar'));
    const cities = [...new Set(base.flatMap(p => (p.s || []).map(s => s.c)).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ar'));
    const chip = (v, cur, attr, lbl) => `<button type="button" class="md-chip${cur === v ? ' on' : ''}" ${attr}="${esc(v)}">${esc(lbl || v || 'الكل')}</button>`;
    if (M.q.trim() && !mine.length && !other.length) missLog(M.q.trim());
    return `<div class="md">
      <div class="md-bar"><a href="#/medical" class="md-back">→</a><b>${kind ? KN[kind][1] : 'نتائج البحث'}</b><small data-mdcnt>${N().numAr(mine.length)} نتيجة</small></div>
      ${searchBox()}
      ${seg()}
      ${sps.length > 1 ? `<div class="md-chips">${chip('', M.sp, 'data-sp', 'كل التخصصات')}${sps.map(s => chip(s, M.sp, 'data-sp')).join('')}</div>` : ''}
      ${cities.length > 1 ? `<div class="md-chips">${chip('', M.city, 'data-city', 'كل المدن')}${cities.map(s => chip(s, M.city, 'data-city')).join('')}</div>` : ''}
      <div data-mdres>${listBody(mine, other)}</div>
      ${mgr() ? `<button type="button" class="btn ghost md-admin-btn" data-mdnew="${kind || 'doctor'}">➕ إضافة جهة</button>` : ''}
    </div>`;
  }
  function provView(id) {
    const p = (M.data.items || []).find(x => x.id === +id);
    if (!p) return `<div class="md"><div class="m-empty"><span>🩺</span><b>الجهة غير موجودة</b><a href="#/medical">العودة للدليل</a></div></div>`;
    const si = Math.min(M.site || 0, (p.s || []).length - 1), s = (p.s || [])[si] || {};
    const ph = (s.p || []).filter(x => digits(x)), mob = ph.map(digits).find(isMob);
    const same = s.l ? items().filter(x => x.id !== p.id && (x.s || []).some(y => y.l && y.l.split(' · ')[0] === s.l.split(' · ')[0])) : [];
    const spc = same.reduce((m, x) => (m[x.sp || KN[x.k][2]] = (m[x.sp || KN[x.k][2]] || 0) + 1, m), {});
    const row = (k, v) => v ? `<div class="md-row"><dt>${k}</dt><dd>${v}</dd></div>` : '';
    return `<div class="md md-prov">
      <div class="md-phero"><a href="javascript:history.back()" class="md-back">→</a>${art(p)}<h2>${esc(title(p))}</h2><small>${esc(sub(p))}</small><div class="md-tags">${netTags(p)}${p.bd ? `<span class="md-net bd">${esc(p.bd)}</span>` : ''}</div></div>
      <div class="md-acts">
        ${ph[0] ? `<a href="tel:${digits(ph[0])}"><i>📞</i>اتصال</a>` : '<span class="off"><i>📞</i>اتصال</span>'}
        ${mob ? `<a href="https://wa.me/2${mob}" target="_blank" rel="noopener"><i>💬</i>واتساب</a>` : '<span class="off"><i>💬</i>واتساب</span>'}
        <a href="${esc(mapsOf(p, s))}" target="_blank" rel="noopener"><i>🗺️</i>الاتجاهات</a>
        <button type="button" data-share="${p.id}"><i>↗</i>مشاركة</button>
        <button type="button" data-fav="${p.id}" class="${M.fav.includes(p.id) ? 'on' : ''}"><i>${M.fav.includes(p.id) ? '★' : '☆'}</i>${M.fav.includes(p.id) ? 'محفوظ' : 'حفظ'}</button>
      </div>
      ${(p.s || []).length > 1 ? `<div class="md-h sm">أماكن العمل (${N().numAr(p.s.length)}) — اختر المقر</div><div class="md-sites">${p.s.map((x, i) => `<button type="button" data-site="${i}" class="${i === si ? 'on' : ''}"><b>${esc((x.l || x.c || 'مقر ' + (i + 1)).split(' · ')[0])}</b><small>${esc([x.l && x.l.split(' · ')[1], x.ar || x.c].filter(Boolean).join(' · '))}</small></button>`).join('')}</div>` : ''}
      <dl class="md-box">
        ${row('العنوان', esc([s.a, s.ar && !String(s.a || '').includes(s.ar) ? s.ar : '', s.c && !String(s.a || '').includes(s.c) ? s.c : ''].filter(Boolean).join(' — ')))}
        ${row('المواعيد', esc(s.h))}
        ${row('أرقام التواصل', ph.map(x => telA(x, 'md-tel')).join(' '))}
        ${row('مكان العمل', esc(s.l))}
      </dl>
      ${p.ab || p.sv || p.af ? `<dl class="md-box">${row('عن الجهة', esc(p.ab))}${row('الخدمات', esc(p.sv))}${row('التبعية', esc(p.af))}</dl>` : ''}
      <dl class="md-box">${row('الشبكة', [p.nd ? 'NiceDeer — منظومة الموظفين' : '', p.gm ? 'GlobMed — الأسر والمعاشات' : ''].filter(Boolean).join('<br>') || 'غير محددة')}
        ${row('مصدر البيانات', esc([p.src, p.vf ? 'تم التأكد ' + p.vf : ''].filter(Boolean).join(' · ')))}</dl>
      <div class="md-note">ℹ️ تأكد من سريان التعاقد بالاتصال قبل الزيارة، واحمل بطاقة المنظومة وبطاقة الرقم القومي.</div>
      ${Object.keys(spc).length ? `<div class="md-h sm">في نفس المكان</div><div class="md-chips wrap">${Object.entries(spc).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, v]) => `<button type="button" class="md-chip" data-same="${esc(k)}" data-place="${esc(s.l.split(' · ')[0])}">${esc(k)} (${N().numAr(v)})</button>`).join('')}</div>` : ''}
      <div class="md-foot2"><button type="button" class="linkbtn" data-report="${p.id}">⚠️ الإبلاغ عن خطأ في البيانات</button>${mgr() ? `<button type="button" class="btn sm" data-mdedit="${p.id}">✏️ تعديل الجهة</button>` : ''}</div>
    </div>`;
  }
  function infoView() {
    const net = netOf(), ct = links('contact'), gd = links('guide'), em = links('emergency');
    const netCard = k => { const l = ct.filter(x => x.net === k || x.net === 'all'); return `<div class="md-box md-nb ${k}${k === net ? ' cur' : ''}"><div class="md-nbh"><b>${NETS[k][0]}</b><small>${NETS[k][1]}${k === net ? ' · شبكتك' : ''}</small></div>
      ${l.map(x => `<div class="md-ct"><span>${esc(x.t)}${x.b ? `<small>${esc(x.b)}</small>` : ''}</span>${x.v ? `<a href="tel:${digits(x.v)}">📞 ${esc(x.v)}</a>` : ''}${x.u ? `<a href="${esc(x.u)}" target="_blank" rel="noopener">↗ فتح</a>` : ''}${mgr() ? `<button type="button" class="linkbtn" data-lnk="${x.id}">✏️</button>` : ''}</div>`).join('') || '<div class="md-ct muted">لم تُضف أرقام وروابط هذه المنظومة بعد.</div>'}</div>`; };
    return `<div class="md">
      <div class="md-bar"><a href="#/medical" class="md-back">→</a><b>التواصل والتعليمات</b></div>
      ${seg()}
      <div class="md-h">جهات المنظومتين</div>
      ${[net, net === 'nd' ? 'gm' : 'nd'].map(netCard).join('')}
      ${mgr() ? `<button type="button" class="btn ghost sm" data-lnknew="contact">➕ رقم / رابط / تطبيق</button>` : ''}
      <div class="md-h" id="guides">ماذا أفعل؟ — التعليمات واللوائح</div>
      ${gd.filter(g => g.net === 'all' || g.net === net).map(g => `<details class="md-guide"><summary><b>${esc(g.t)}</b>${g.tg ? `<span class="md-net bd">${esc(g.tg)}</span>` : ''}</summary>${g.b ? `<p>${esc(g.b)}</p>` : ''}${(g.st || []).length ? `<ol>${g.st.map(x => `<li>${esc(x)}</li>`).join('')}</ol>` : ''}${g.u ? `<a href="${esc(g.u)}" target="_blank" rel="noopener">📄 المستند</a>` : ''}${mgr() ? `<button type="button" class="linkbtn" data-lnk="${g.id}">✏️ تعديل</button>` : ''}</details>`).join('') || '<div class="muted">لا توجد تعليمات بعد.</div>'}
      ${mgr() ? `<button type="button" class="btn ghost sm" data-lnknew="guide">➕ تعليمات جديدة</button>` : ''}
      <div class="md-h" id="emergency">أرقام الطوارئ والإسعاف</div>
      <div class="md-ems">${em.map(e => `<a class="md-emr" href="tel:${digits(e.v)}"><span><b>${esc(e.t)}</b><small>${esc(e.b || '')}</small></span><em>${esc(e.v || '')}</em></a>`).join('')}</div>
      ${mgr() ? `<button type="button" class="btn ghost sm" data-lnknew="emergency">➕ رقم طوارئ</button>` : ''}
    </div>`;
  }
  function savedView() {
    const f = M.fav.map(id => (M.data.items || []).find(p => p.id === id)).filter(Boolean);
    return `<div class="md"><div class="md-bar"><a href="#/medical" class="md-back">→</a><b>المحفوظ</b><small>على هذا الجهاز</small></div>
      <div class="md-list">${f.map(p => card(p)).join('') || '<div class="m-empty"><span>⭐</span><b>لم تحفظ جهات بعد</b><small>اضغط ☆ بجوار أي جهة لحفظها هنا</small></div>'}</div></div>`;
  }

  // ── الإدارة ──
  function adminView() {
    const a = M.adm || {}, nonet = (M.data.items || []).filter(p => !p.nd && !p.gm && p.on !== false);
    const st = k => (M.data.items || []).filter(p => p[k] && p.on !== false).length;
    const tab = (k, l, n) => `<button type="button" data-mtab="${k}" class="${M.tab === k ? 'on' : ''}">${l}${n ? ` <em>${N().numAr(n)}</em>` : ''}</button>`;
    const open = (a.reports || []).filter(r => r.status !== 'تم').length;
    let body = '';
    if (M.tab === 'imp') body = impView();
    else if (M.tab === 'rep') body = (a.reports || []).map(r => `<div class="md-up ${r.status === 'تم' ? 'done' : ''}"><b>${esc(r.name || 'جهة محذوفة')}</b><span>${esc(r.note)}</span><small>${esc(r.by || '')} · ${esc(String(r.at).slice(0, 10))} · ${esc(r.status)}</small>
        <div class="md-ra">${r.pid ? `<a href="#/medical/p/${r.pid}">فتح الجهة</a>` : ''}${r.status !== 'تم' ? `<button type="button" class="btn sm" data-repdone="${r.id}">✓ تمت المعالجة</button>` : ''}</div></div>`).join('') || '<div class="muted">لا توجد بلاغات.</div>';
    else if (M.tab === 'miss') body = `<p class="muted">كلمات بحث لم يجد لها الأعضاء نتيجة — مؤشر لنقص الشبكة وحجة تفاوض مع الشركتين (بلا أي بيانات شخصية).</p>
      <table class="tbl"><tr><th>ما بحثوا عنه</th><th>مرات</th><th>آخر مرة</th></tr>${(a.misses || []).map(m => `<tr><td>${esc(m.t)}</td><td>${N().numAr(m.n)}</td><td>${esc(m.at)}</td></tr>`).join('') || '<tr><td colspan="3" class="muted">لا يوجد بعد.</td></tr>'}</table>`;
    else if (M.tab === 'nonet') body = `<p class="muted">جهات منقولة من رعايتي دون تحديد شبكتها؛ لا تظهر للأعضاء حتى تُحدَّد شبكتها أو تُحذف.</p><div class="md-list">${nonet.map(p => card(p)).join('') || '<div class="muted">لا يوجد.</div>'}</div>`;
    else if (M.tab === 'log') body = `<table class="tbl"><tr><th>التاريخ</th><th>الشبكة</th><th>الملف</th><th>جديد</th><th>تعديل</th><th>خروج</th><th>بواسطة</th></tr>${(a.imports || []).map(i => `<tr><td>${esc(String(i.at).slice(0, 16).replace('T', ' '))}</td><td>${NETS[i.net][0]}</td><td>${esc(i.file || '')}</td><td>${i.a}</td><td>${i.c}</td><td>${i.r}</td><td>${esc(i.by || '')}</td></tr>`).join('') || '<tr><td colspan="7" class="muted">لا توجد تحديثات بعد.</td></tr>'}</table>`;
    return `<div class="md md-adm">
      <div class="md-bar"><a href="#/medical" class="md-back">→</a><b>إدارة الدليل الطبي</b><button type="button" class="btn sm" data-mdnew="doctor">➕ جهة جديدة</button></div>
      <div class="md-kp"><div><b>${N().numAr((M.data.items || []).filter(p => p.on !== false).length)}</b><small>إجمالي الجهات</small></div><div class="nd"><b>${N().numAr(st('nd'))}</b><small>NiceDeer</small></div><div class="gm"><b>${N().numAr(st('gm'))}</b><small>GlobMed</small></div><div><b>${N().numAr((M.data.items || []).filter(p => p.nd && p.gm).length)}</b><small>مشتركة بين الشبكتين</small></div></div>
      <div class="md-tabs">${tab('imp', '⬆️ تحديث الشبكة من Excel')}${tab('rep', '⚠️ البلاغات', open)}${tab('miss', '🔎 ما لم يجده الأعضاء', (a.misses || []).length)}${tab('nonet', '❔ بلا شبكة', nonet.length)}${tab('log', '🕘 سجل التحديثات')}</div>
      <div class="md-tb">${body}</div>
      <div class="md-links"><a href="#/medical/info">📞 إدارة التواصل والتعليمات والطوارئ</a></div>
    </div>`;
  }
  // تعرف الأعمدة من عناوين ملف Excel أياً كان ترتيبها
  const COLS = [['name', /اسم|الجهه|الجهة|مقدم|الطبيب/], ['kind', /نوع|تصنيف|فئه|فئة|التخصص العام/], ['specialty', /تخصص/], ['address', /عنوان/],
    ['city', /مدينه|مدينة|المركز الاداري|المحافظه|المنطقه|المنطقة|مركز$/], ['phones', /تليفون|هاتف|موبايل|ارقام|أرقام|تلفون|رقم/], ['schedule', /مواعيد|ميعاد|المواعيد|العمل/], ['maps', /لوكيشن|خريط|موقع|location|map/i]];
  const kindOf = (v, name) => {
    const t = norm(v + ' ' + name);
    if (/صيدلي/.test(t)) return 'pharmacy'; if (/معمل|معامل|تحاليل|مختبر/.test(t)) return 'lab'; if (/اشعه|سكان|رنين/.test(t)) return 'radiology';
    if (/مستشفي|مستشفى/.test(t)) return 'hospital'; if (/مركز|بصريات|علاج طبيعي|غسيل/.test(t)) return 'center'; return 'doctor';
  };
  function impView() {
    const I = M.imp || {};
    if (!I.rows) return `<div class="md-imp">
      <p>ارفع ملف الشبكة كما يصلك من الشركة (Excel). يتعرف النظام على الأعمدة تلقائياً: الاسم، النوع، التخصص، العنوان، المدينة، التليفون، المواعيد، رابط الموقع؛ ثم يعرض لك الفروق قبل أي تعديل.</p>
      <div class="md-seg">${['nd', 'gm'].map(k => `<button type="button" data-impnet="${k}" class="${I.net === k ? 'on' : ''}">${NETS[k][0]} — ${NETS[k][1]}</button>`).join('')}</div>
      <label class="btn md-up-btn${I.net ? '' : ' disabled'}">📂 اختر ملف Excel<input type="file" id="mdFile" accept=".xlsx,.xls,.csv" hidden ${I.net ? '' : 'disabled'}></label>
      ${I.net ? '' : '<p class="muted">اختر الشبكة أولاً.</p>'}</div>`;
    const P = I.prev;
    const head = `<p>الملف: <b>${esc(I.file)}</b> — ${NETS[I.net][0]} — ${N().numAr(I.rows.length)} صف. الأعمدة المعروفة: ${Object.entries(I.map).map(([k, v]) => `<span class="md-net bd">${esc(v)}</span>`).join(' ')}</p>`;
    if (!P) return head + '<div class="spin"></div>';
    const cur = (M.data.items || []).filter(p => p[I.net] && p.on !== false).length, many = P.removed.length > Math.max(10, cur * 0.3);
    const ck = (grp, v) => `<input type="checkbox" ${grp === 'del' && many ? '' : 'checked'} data-impck="${grp}" value="${v}">`;
    return `${head}
      <div class="md-df"><div class="add"><b>+ ${N().numAr(P.added.length)}</b>جهة جديدة</div><div class="chg"><b>✎ ${N().numAr(P.changed.length)}</b>بيانات تغيّرت</div><div class="del"><b>− ${N().numAr(P.removed.length)}</b>خرجت من الشبكة</div><div><b>${N().numAr(P.same)}</b>بلا تغيير</div></div>
      ${many ? `<div class="alert warn">⚠️ الملف لا يحتوي ${N().numAr(P.removed.length)} جهة من أصل ${N().numAr(cur)} في الشبكة الحالية — يبدو أنه ملف جزئي. لذلك لم تُحدَّد «الخارجة من الشبكة» تلقائياً؛ حدّدها يدوياً فقط إن كان الملف كاملاً.</div>` : ''}
      <div class="tbl-wrap"><table class="tbl"><tr><th>اعتماد</th><th></th><th>الجهة</th><th>النوع</th><th>التغيير</th></tr>
        ${P.added.map(x => `<tr><td>${ck('add', x.i)}</td><td class="ok">+</td><td>${esc(x.name)}</td><td>${KN[x.kind] ? KN[x.kind][2] : esc(x.kind)}</td><td>جديد${x.sp ? ' — ' + esc(x.sp) : ''}${x.city ? ' — ' + esc(x.city) : ''}</td></tr>`).join('')}
        ${P.changed.map(x => `<tr><td>${ck('chg', x.id)}</td><td class="warn">✎</td><td>${esc(x.name)}</td><td>${KN[x.kind] ? KN[x.kind][2] : ''}</td><td>${esc(x.chg)}</td></tr>`).join('')}
        ${P.removed.map(x => `<tr><td>${ck('del', x.id)}</td><td class="bad">−</td><td>${esc(x.name)}</td><td>${KN[x.kind] ? KN[x.kind][2] : ''}</td><td>تُزال من ${NETS[I.net][0]}${x.other ? ` (تبقى في ${NETS[I.net === 'nd' ? 'gm' : 'nd'][0]})` : ' وتُوقف'}</td></tr>`).join('')}
      </table></div>
      <label class="md-chk"><input type="checkbox" id="impAnn" checked> نشر خبر «تحديث الشبكة» للأعضاء</label>
      <div class="md-ra"><button type="button" class="btn" data-impapply>✓ اعتماد التحديث</button><button type="button" class="btn ghost" data-impreset>إلغاء</button><small class="muted">يُحفظ سجل بكل تحديث، والجهات الخارجة تُوقف ولا تُحذف.</small></div>`;
  }
  async function readExcel(file) {
    if (!window.XLSX) await new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'js/vendor/xlsx-0.18.5.min.js'; s.onload = ok; s.onerror = () => no(new Error('تعذّر تحميل قارئ Excel')); document.head.appendChild(s); });
    const wb = XLSX.read(await file.arrayBuffer(), { type: 'array' });
    let best = null;
    for (const sn of wb.SheetNames) {   // أول صف عناوين يحتوي «اسم» في أي ورقة
      const aoa = XLSX.utils.sheet_to_json(wb.Sheets[sn], { header: 1, defval: '', raw: false });
      const hi = aoa.findIndex(r => r.some(c => /اسم|الجهة|الجهه/.test(String(c))));
      if (hi >= 0 && (!best || aoa.length > best.aoa.length)) best = { aoa, hi };
    }
    if (!best) throw new Error('لم أجد صف عناوين يحتوي «الاسم».');
    const hdr = best.aoa[best.hi].map(c => String(c).trim()), map = {}, idx = {};
    COLS.forEach(([k, re]) => { const i = hdr.findIndex((h, j) => h && re.test(h) && !Object.values(idx).includes(j)); if (i >= 0) { idx[k] = i; map[k] = hdr[i]; } });
    if (idx.name == null) throw new Error('لم أجد عمود الاسم.');
    const rows = best.aoa.slice(best.hi + 1).map(r => { const o = {}; Object.entries(idx).forEach(([k, i]) => o[k] = String(r[i] ?? '').trim()); return o; })
      .filter(o => o.name).map(o => ({ ...o, kind: kindOf(o.kind || '', o.name) }));
    return { rows, map };
  }

  // ── نماذج التعديل ──
  function editForm(p) {
    p = p || { k: 'doctor', s: [{}], nd: netOf() === 'nd', gm: netOf() === 'gm' };
    const site = (s, i) => `<fieldset class="md-sf" data-sf><legend>مقر ${i + 1} <button type="button" class="linkbtn" data-sfdel>حذف</button></legend>
      <div class="grid2"><label>اسم المكان (مستشفى/عيادة)<input data-k="l" value="${esc(s.l || '')}"></label><label>المدينة<input data-k="c" value="${esc(s.c || '')}"></label></div>
      <label>العنوان<input data-k="a" value="${esc(s.a || '')}"></label>
      <div class="grid2"><label>الأرقام (افصل بفاصلة)<input data-k="p" value="${esc((s.p || []).join('، '))}" dir="ltr"></label><label>المواعيد<input data-k="h" value="${esc(s.h || '')}"></label></div>
      <div class="grid2"><label>المنطقة<input data-k="ar" value="${esc(s.ar || '')}"></label><label>رابط الموقع على الخريطة<input data-k="m" value="${esc(s.m || '')}" dir="ltr"></label></div></fieldset>`;
    return `<h3>${p.id ? 'تعديل جهة' : 'جهة جديدة'}</h3><form id="mdF" class="form">
      <div class="grid2"><label>النوع<select name="kind">${KINDS.map(k => `<option value="${k[0]}" ${p.k === k[0] ? 'selected' : ''}>${k[2]}</option>`).join('')}</select></label>
        <label>الاسم<input name="name" required value="${esc(p.n || '')}"></label></div>
      <div class="grid2"><label>التخصص<input name="specialty" value="${esc(p.sp || '')}"></label><label>الدرجة العلمية<input name="rank" value="${esc(p.rk || '')}"></label></div>
      <div class="grid2"><label>الرسم الافتراضي للطبيب<select name="gender"><option value="">محايد (افتراضي)</option><option value="m" ${p.g === 'm' ? 'selected' : ''}>دكتور</option><option value="f" ${p.g === 'f' ? 'selected' : ''}>دكتورة</option></select></label>
        <label>شارة مميزة<input name="badge" value="${esc(p.bd || '')}" placeholder="مثال: سحب عينات منزلي"></label></div>
      <div class="md-chks"><label class="md-chk"><input type="checkbox" name="nd" ${p.nd ? 'checked' : ''}> شبكة NiceDeer (الموظفين)</label><label class="md-chk"><input type="checkbox" name="gm" ${p.gm ? 'checked' : ''}> شبكة GlobMed (الأسر والمعاشات)</label></div>
      <label>رابط صورة معتمدة (Google Drive أو صفحة الطبيب) — تظهر بعد حفظك لها<input name="photo" value="${esc(p.ph || '')}" dir="ltr" placeholder="https://"></label>
      <label>رابط شعار الجهة<input name="logo" value="${esc(p.lg || '')}" dir="ltr"></label>
      <label>نبذة<textarea name="about" rows="2">${esc(p.ab || '')}</textarea></label>
      <label>الخدمات<textarea name="services" rows="2">${esc(p.sv || '')}</textarea></label>
      <label>التبعية / جهة التعاقد<input name="affiliation" value="${esc(p.af || '')}"></label>
      <div id="mdSites">${(p.s && p.s.length ? p.s : [{}]).map(site).join('')}</div>
      <button type="button" class="btn ghost sm" id="mdAddSite">➕ مقر آخر</button>
      <div class="md-chks"><label class="md-chk"><input type="checkbox" name="active" ${p.on === false ? '' : 'checked'}> ظاهرة للأعضاء</label><label class="md-chk"><input type="checkbox" name="verify"> تم التأكد من البيانات اليوم</label></div>
      <div class="md-ra"><button class="btn">حفظ</button>${p.id ? `<button type="button" class="btn danger ghost" id="mdDel">حذف نهائي</button>` : ''}</div></form>`;
  }
  const driveImg = u => { const m = String(u || '').match(/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?id=)([\w-]+)/); return m ? `https://drive.google.com/thumbnail?id=${m[1]}&sz=w400` : u; };
  function openEdit(p) {
    const n = N();
    n.openModal(editForm(p), m => {
      const sites = m.querySelector('#mdSites');
      const bindDel = () => sites.querySelectorAll('[data-sfdel]').forEach(b => b.onclick = () => { if (sites.children.length > 1) b.closest('[data-sf]').remove(); });
      bindDel();
      m.querySelector('#mdAddSite').onclick = () => { sites.insertAdjacentHTML('beforeend', editForm({ s: [{}] }).match(/<fieldset[\s\S]*?<\/fieldset>/)[0].replace('مقر 1', 'مقر ' + (sites.children.length + 1))); bindDel(); };
      const del = m.querySelector('#mdDel');
      if (del) del.onclick = async () => { if (!confirm('حذف الجهة نهائياً؟ (يمكن بدلاً من ذلك إلغاء «ظاهرة للأعضاء»)')) return; const r = await n.call('MED_DEL', { id: p.id }); if (!r.success) return n.toast(r.message, true); n.closeModal(); await load(true); location.hash = '#/medical'; };
      m.querySelector('#mdF').onsubmit = async e => {
        e.preventDefault(); const f = n.formData(e.target);
        const payload = { ...f, id: p && p.id, photo: driveImg(f.photo), logo: driveImg(f.logo),
          sites: [...sites.querySelectorAll('[data-sf]')].map(x => { const o = {}; x.querySelectorAll('[data-k]').forEach(i => o[i.dataset.k] = i.value.trim()); o.p = o.p ? o.p.split(/[،,]/).map(s => s.trim()).filter(Boolean) : []; return o; }) };
        const r = await n.busy(e.submitter || e.target.querySelector('.btn'), () => n.call('MED_SAVE', payload));
        if (!r.success) return n.toast(r.message, true);
        n.closeModal(); n.toast('تم الحفظ'); await load(true);
        if (p && p.id) n.rerender(); else location.hash = '#/medical/p/' + r.item.id;
      };
    });
  }
  function linkForm(l, kind) {
    l = l || { k: kind, net: 'all' };
    const K = { contact: 'رقم / رابط / تطبيق', guide: 'تعليمات', emergency: 'رقم طوارئ', update: 'خبر تحديث' };
    return `<h3>${l.id ? 'تعديل' : 'إضافة'} ${K[l.k]}</h3><form id="mdL" class="form">
      <div class="grid2"><label>النوع<select name="kind">${Object.entries(K).map(([k, v]) => `<option value="${k}" ${l.k === k ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
        <label>يخص<select name="net"><option value="all">المنظومتين</option><option value="nd" ${l.net === 'nd' ? 'selected' : ''}>NiceDeer</option><option value="gm" ${l.net === 'gm' ? 'selected' : ''}>GlobMed</option></select></label></div>
      <label>العنوان<input name="title" required value="${esc(l.t || '')}" placeholder="مثال: خدمة العملاء 24 ساعة"></label>
      <div class="grid2"><label>الرقم<input name="value" value="${esc(l.v || '')}" dir="ltr"></label><label>الرابط (صفحة/تطبيق/مستند)<input name="url" value="${esc(l.u || '')}" dir="ltr"></label></div>
      <label>وصف مختصر<textarea name="body" rows="2">${esc(l.b || '')}</textarea></label>
      <label>الخطوات (كل خطوة في سطر)<textarea name="steps" rows="4">${esc((l.st || []).join('\n'))}</textarea></label>
      <div class="grid2"><label>شارة<input name="tag" value="${esc(l.tg || '')}"></label><label>الترتيب<input name="sort" type="number" value="${l.o || 0}"></label></div>
      <label class="md-chk"><input type="checkbox" name="active" ${l.on === false ? '' : 'checked'}> ظاهر للأعضاء</label>
      <div class="md-ra"><button class="btn">حفظ</button>${l.id ? '<button type="button" class="btn danger ghost" id="mdLDel">حذف</button>' : ''}</div></form>`;
  }
  function openLink(l, kind) {
    const n = N();
    n.openModal(linkForm(l, kind), m => {
      const d = m.querySelector('#mdLDel'); if (d) d.onclick = async () => { if (!confirm('حذف؟')) return; await n.call('MED_LINK_DEL', { id: l.id }); n.closeModal(); await load(true); n.rerender(); };
      m.querySelector('#mdL').onsubmit = async e => {
        e.preventDefault(); const f = n.formData(e.target); f.id = l && l.id; f.steps = f.steps ? f.steps.split('\n').map(s => s.trim()).filter(Boolean) : [];
        const r = await n.call('MED_LINK_SAVE', f); if (!r.success) return n.toast(r.message, true);
        n.closeModal(); n.toast('تم الحفظ'); await load(true); n.rerender();
      };
    });
  }

  let missT = null, lastMiss = '';
  function missLog(q) { clearTimeout(missT); missT = setTimeout(() => { if (q !== lastMiss && q.length >= 3) { lastMiss = q; N().call('MED_MISS', { q }); } }, 1500); }

  // ── التوجيه والربط ──
  async function route(h) {
    const ok = await load(h.startsWith('#/medical/admin'));
    if (!ok) return '<div class="m-empty"><span>📡</span><b>تعذّر تحميل الدليل</b><small>تأكد من الاتصال بالإنترنت ثم أعد المحاولة</small></div>';
    const parts = ('#' + (h.split('#')[1] || '')).split('/');   // #/medical/<sub>/<arg>[#anchor]
    const sub = parts[2] || '', arg = parts[3] || '';
    if (sub === 'list') return listView(arg || '');
    if (sub === 'search') return listView('');
    if (sub === 'p') return provView(arg);
    if (sub.startsWith('info')) return infoView();
    if (sub === 'saved') return savedView();
    if (sub === 'admin' && mgr()) {
      if (!M.adm || M.admAt < Date.now() - 30000) { const r = await N().call('MED_ADMIN', {}); M.adm = r.success ? r : {}; M.admAt = Date.now(); }
      return adminView();
    }
    return homeView();
  }
  const titleOf = h => /\/admin/.test(h) ? 'إدارة الدليل الطبي' : 'الرعاية الطبية';
  function bind(root) {
    const n = N(), on = (sel, fn) => root.querySelectorAll(sel).forEach(el => el.addEventListener('click', e => fn(el, e)));
    const redraw = () => n.rerender();
    const bindCards = box => {
      box.querySelectorAll('[data-mdp]').forEach(c => c.addEventListener('click', e => { if (e.target.closest('[data-stop]')) return; M.site = 0; location.hash = '#/medical/p/' + c.dataset.mdp; }));
      box.querySelectorAll('[data-fav]').forEach(b => b.addEventListener('click', e => { e.stopPropagation(); e.preventDefault(); const id = +b.dataset.fav; M.fav = M.fav.includes(id) ? M.fav.filter(x => x !== id) : [id, ...M.fav]; LS.set('med:fav', M.fav); redraw(); }));
    };
    on('[data-aud]', b => { M.aud = b.dataset.aud; LS.set('med:aud', M.aud); redraw(); });
    root.querySelectorAll('[data-mdsearch]').forEach(f => {
      const i = f.querySelector('input');
      f.onsubmit = e => { e.preventDefault(); M.q = i.value.trim(); M.sp = M.city = ''; if (location.hash.startsWith('#/medical/list') || location.hash.startsWith('#/medical/search')) redraw(); else location.hash = '#/medical/search'; };
      if (location.hash.startsWith('#/medical/list') || location.hash.startsWith('#/medical/search')) {
        let t;
        i.oninput = () => {
          clearTimeout(t);
          t = setTimeout(() => {
            M.q = i.value;
            const res = root.querySelector('[data-mdres]');
            if (!res) return redraw();
            const parts = ('#' + (location.hash.split('#')[1] || '')).split('/');
            const kind = parts[2] === 'list' ? (parts[3] || '') : '';
            const { mine, other } = filterList(kind);
            if (M.q.trim() && !mine.length && !other.length) missLog(M.q.trim());
            const cnt = root.querySelector('[data-mdcnt]');
            if (cnt) cnt.textContent = `${n.numAr(mine.length)} نتيجة`;
            res.innerHTML = listBody(mine, other);
            bindCards(res);
          }, 180);
        };
      }
    });
    on('[data-sp]', b => { M.sp = b.dataset.sp; redraw(); });
    on('[data-city]', b => { M.city = b.dataset.city; redraw(); });
    bindCards(root);
    on('[data-site]', b => { M.site = +b.dataset.site; redraw(); });
    on('[data-same]', b => { M.q = b.dataset.place; M.sp = b.dataset.same; location.hash = '#/medical/search'; });
    on('[data-share]', async b => {
      const p = M.data.items.find(x => x.id === +b.dataset.share), s = (p.s || [])[M.site || 0] || {};
      const text = [title(p), sub(p), s.a, (s.p || []).join(' - '), s.h, [p.nd ? 'NiceDeer' : '', p.gm ? 'GlobMed' : ''].filter(Boolean).join(' / '), mapsOf(p, s)].filter(Boolean).join('\n');
      try { if (navigator.share) await navigator.share({ title: title(p), text }); else { await navigator.clipboard.writeText(text); n.toast('تم نسخ بيانات الجهة'); } } catch (_) { }
    });
    on('[data-report]', b => n.openModal(`<h3>الإبلاغ عن خطأ في البيانات</h3><form id="mdR" class="form"><label>ما الخطأ؟<textarea name="note" rows="3" required placeholder="مثال: الرقم لا يعمل، أو الطبيب انتقل لعيادة أخرى…"></textarea></label><button class="btn">إرسال</button></form>`, m => {
      m.querySelector('#mdR').onsubmit = async e => { e.preventDefault(); const r = await n.call('MED_REPORT', { id: +b.dataset.report, note: e.target.note.value }); if (!r.success) return n.toast(r.message, true); n.closeModal(); n.toast('شكراً — وصل بلاغك لمسؤول الدليل'); };
    }));
    on('[data-mdedit]', b => openEdit(M.data.items.find(x => x.id === +b.dataset.mdedit)));
    on('[data-mdnew]', b => openEdit({ k: b.dataset.mdnew, s: [{}], nd: netOf() === 'nd', gm: netOf() === 'gm' }));
    on('[data-lnk]', b => openLink(M.data.links.find(x => x.id === +b.dataset.lnk)));
    on('[data-lnknew]', b => openLink(null, b.dataset.lnknew));
    on('[data-mtab]', b => { M.tab = b.dataset.mtab; redraw(); });
    on('[data-repdone]', async b => { await n.call('MED_REPORT_DONE', { id: +b.dataset.repdone }); M.admAt = 0; redraw(); });
    on('[data-impnet]', b => { M.imp = { net: b.dataset.impnet }; redraw(); });
    on('[data-impreset]', () => { M.imp = { net: (M.imp || {}).net }; redraw(); });
    const fi = root.querySelector('#mdFile');
    if (fi) fi.onchange = async () => {
      const file = fi.files[0]; if (!file) return;
      try {
        const { rows, map } = await readExcel(file);
        M.imp = { ...M.imp, file: file.name, rows, map }; redraw();
        const r = await n.call('MED_IMPORT_PREVIEW', { net: M.imp.net, rows });
        if (!r.success) { n.toast(r.message, true); M.imp = { net: M.imp.net }; return redraw(); }
        M.imp.prev = r; redraw();
      } catch (e) { n.toast('تعذّر قراءة الملف: ' + (e.message || e), true); }
    };
    on('[data-impapply]', async b => {
      const un = g => [...root.querySelectorAll(`[data-impck="${g}"]`)].filter(c => !c.checked).map(c => +c.value);
      const r = await n.busy(b, () => n.call('MED_IMPORT_APPLY', { net: M.imp.net, rows: M.imp.rows, file: M.imp.file, skipAdd: un('add'), skipChg: un('chg'), skipDel: un('del'), announce: root.querySelector('#impAnn').checked }));
      if (!r.success) return n.toast(r.message, true);
      n.toast(`تم التحديث: ${r.added} جديد، ${r.changed} تعديل، ${r.removed} خروج`); M.imp = null; M.admAt = 0; M.tab = 'log'; await load(true); redraw();
    });
    const anchor = location.hash.split('#')[2]; if (anchor) { const el = root.querySelector('#' + anchor); if (el) setTimeout(() => el.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50); }
  }
  window.MED = { route, bind, titleOf, icon };
})();
