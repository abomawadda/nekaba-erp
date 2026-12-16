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
  const M = { data: null, ver: '', aud: null, q: '', sp: '', city: '', fav: [], tab: 'qa', page: 0, recent: [], me: null, rt: {} };
  const LS = { get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (_) { return d; } },
    // عند امتلاء مساحة المتصفح: تُفرَّغ ذاكرة العمل دون اتصال للتطبيق ثم تُعاد المحاولة، ولا تُزاحم الجلسة أبداً
    set(k, v) { const t = JSON.stringify(v); try { localStorage.setItem(k, t); } catch (_) { try { Object.keys(localStorage).filter(x => x.startsWith('erp_oc:')).forEach(x => localStorage.removeItem(x)); localStorage.setItem(k, t); } catch (__) { try { localStorage.removeItem(k); } catch (___) { } } } } };
  M.fav = LS.get('med:fav', []); M.recent = LS.get('med:recent', []); M.cmp = LS.get('med:cmp', []);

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
  // «خذني إليه»: مسار القيادة مباشرة من موقعك الحالي (أو رابط الموقع المسجّل إن وُجد)
  const goOf = (p, s) => (s && s.m) || 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent([p.n, s && s.a, s && s.c].filter(Boolean).join(' '));
  // مراكز المدن (تقريبية) لتحديد أقرب مدينة لموقع العضو دون إرسال موقعه لأي خادم
  const GEO = { 'المنصورة': [31.041, 31.378], 'طلخا': [31.054, 31.378], 'ميت غمر': [30.719, 31.263], 'شربين': [31.194, 31.509], 'دكرنس': [31.087, 31.598],
    'السنبلاوين': [30.887, 31.460], 'المنزلة': [31.159, 31.939], 'أجا': [30.942, 31.293], 'بلقاس': [31.214, 31.358], 'المطرية': [31.182, 32.031],
    'منية النصر': [31.132, 31.643], 'صهرجت الصغرى': [30.690, 31.262], 'نبروه': [31.096, 31.302], 'تمي الأمديد': [30.940, 31.530], 'الجمالية': [31.180, 31.860],
    'بني عبيد': [31.020, 31.650], 'ميت سلسيل': [31.170, 31.800], 'الكردي': [31.110, 31.720], 'محلة دمنة': [31.070, 31.470], 'جمصة': [31.440, 31.530] };
  const km = (a, b) => { const r = Math.PI / 180, dl = (b[0] - a[0]) * r, dg = (b[1] - a[1]) * r, x = Math.sin(dl / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(dg / 2) ** 2; return 12742 * Math.asin(Math.sqrt(x)); };
  const dayTag = p => daysKnown(p) ? (openToday(p) ? '<span class="md-net op">● يعمل اليوم</span>' : '<span class="md-net no">مغلق اليوم</span>') : '';
  const netTags = p => `${dayTag(p)}${p.nd ? '<span class="md-net nd">NiceDeer</span>' : ''}${p.gm ? '<span class="md-net gm">GlobMed</span>' : ''}${!p.nd && !p.gm ? '<span class="md-net no">الشبكة غير محددة</span>' : ''}${p.on === false ? '<span class="md-net no">موقوف</span>' : ''}`;
  const title = p => (p.k === 'doctor' ? (p.t || 'د/') + ' ' : '') + p.n;
  // ── تقييمات الأعضاء: [المتوسط، العدد] لكل جهة ──
  const rtOf = p => (M.rt || {})[p.id] || null;
  const rtTag = p => { const r = rtOf(p); return r ? `<span class="md-net rt">★ ${N().numAr((+r[0]).toFixed(1))} <em>(${N().numAr(r[1])})</em></span>` : ''; };
  const myRt = p => +(((M.me || {}).my || {})[p.id] || 0);
  const starsRow = (v, attr) => `<span class="md-stars" ${attr || ''}>${[1, 2, 3, 4, 5].map(i => `<button type="button" data-star="${i}" class="${i <= v ? 'on' : ''}" aria-label="${i} نجوم">★</button>`).join('')}</span>`;
  const sub = p => [p.sp || KN[p.k][2], p.rk && p.rk !== 'طبيب متخصص' ? p.rk : ''].filter(Boolean).join(' · ');
  const shortAddr = a => String(a || '').split(/\s+[-–—]\s+/)[0].slice(0, 42);
  const place = p => { const s = (p.s || [])[0] || {}; const l = s.l && s.l.split(' · ')[0];
    return [l || shortAddr(s.a), s.ar && !String(s.a || '').includes(s.ar) ? s.ar : '', s.c].filter(Boolean).join(' · '); };

  // ── تحميل البيانات (مع نسخة محفوظة للعمل بلا إنترنت) ──
  async function load(force) {
    if (!M.data) { const c = LS.get('med:data', null); if (c) { M.data = c; M.ver = c.ver; } }
    if (!force && M.data && M.at && Date.now() - M.at < 120000) return true;
    const r = await N().call('MED_DATA', { ver: force ? '' : M.ver });
    M.offline = !r.success && !!r.offline;
    if (r.success) {
      M.me = r.me || null; if (r.canDel != null) M.canDel = r.canDel; if (r.rt) M.rt = r.rt;
      if (!r.same) { M.data = r; M.ver = r.ver; if (!r.mgr) LS.set('med:data', { ver: r.ver, items: r.items, links: r.links, aud: r.aud, copay: r.copay }); }
      LS.set('med:sync', Date.now());
      // نسخة الملف الطبي والتقييمات للعمل بلا إنترنت (تُمسح عند تسجيل الخروج)
      LS.set('med:me', { me: M.me, rt: M.rt });
      M.at = Date.now();
    } else if (M.offline && !M.me) { const c = LS.get('med:me', null); if (c) { M.me = c.me; M.rt = c.rt || {}; } }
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
        <div class="md-tags">${rtTag(p)}${netTags(p)}</div></div>
      <div class="md-qa">${ph ? `<a href="tel:${digits(ph)}" data-stop title="اتصال">📞</a>` : ''}<a href="${esc(mapsOf(p, s))}" target="_blank" rel="noopener" data-stop title="الموقع">🗺️</a>
        <button type="button" data-fav="${p.id}" data-stop class="${M.fav.includes(p.id) ? 'on' : ''}" title="حفظ">${M.fav.includes(p.id) ? '★' : '☆'}</button></div></div>`;
  }
  // ── الملف الذكي: مدينة العضو من جهة عمله/منطقته، وشبكته من حالته ──
  const firstName = n => String(n || '').trim().split(/\s+/)[0] || '';
  const greet = () => { const h = new Date().getHours(); return h < 12 ? 'صباح الخير' : h < 18 ? 'نهارك سعيد' : 'مساء الخير'; };
  function myCity() {
    const me = M.me || {}, src = [me.dist, me.wp].filter(Boolean).join(' ');
    const cities = [...new Set((M.data.items || []).flatMap(p => (p.s || []).map(s => s.c)).filter(Boolean))].sort((a, b) => b.length - a.length);
    return cities.find(c => src.includes(c)) || (cities.includes('المنصورة') ? 'المنصورة' : cities[0] || '');
  }
  // ── الطوارئ: الأرقام الرئيسية ومناوبة مستشفيات الطوارئ (sort = يوم الأسبوع 0 الأحد … 6 السبت) ──
  const DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
  const MAIN_EM = { '123': ['🚑', 'r'], '122': ['🛡️', 'b'], '180': ['🔥', 'a'], '121': ['⚡', 'g'], '125': ['💧', 'c'] };
  const EM_ORD = ['123', '122', '180', '121', '125'], emRank = v => { const i = EM_ORD.indexOf(v); return i < 0 ? 99 : i; };
  const mainEm = () => links('emergency').filter(e => e.tg === 'رئيسي').sort((a, b) => emRank(a.v) - emRank(b.v));
  const rota = () => links('rota').sort((a, b) => ((a.o + 1) % 7) - ((b.o + 1) % 7));   // يبدأ بالسبت
  const todayRota = () => links('rota').find(r => +r.o === new Date().getDay());
  const ago = t => { const m = Math.max(0, Math.round((Date.now() - t) / 60000)); return m < 2 ? 'الآن' : m < 60 ? 'منذ ' + N().numAr(m) + ' دقيقة' : m < 1440 ? 'منذ ' + N().numAr(Math.round(m / 60)) + ' ساعة' : 'منذ ' + N().numAr(Math.round(m / 1440)) + ' يوم'; };
  const dayDiff = d => Math.round((Date.parse(d) - Date.parse(new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10))) / 864e5);
  function nextBanner() {
    const x = (M.me || {}).nx; if (!x || !x.d) return ''; const dd = dayDiff(x.d); if (dd > 14) return '';
    return `<a class="md-next" href="#/medical/visits"><span>🗓️</span><div><small>${dd <= 0 ? 'موعد متابعتك اليوم' : dd === 1 ? 'موعد متابعتك غداً' : 'موعد متابعتك بعد ' + N().numAr(dd) + ' أيام'}</small><b>${esc(x.pl || '')}</b>${x.w && x.w !== 'أنا' ? `<small>لـ ${esc(x.w)}</small>` : ''}</div><em>${esc(N().dt ? N().dt(x.d) : x.d)}</em></a>`;
  }
  function rotaBanner() {
    const t = todayRota(); if (!t) return '';
    return `<div class="md-today"><span>🏥</span><div><small>طوارئ اليوم (${DAYS[new Date().getDay()]}) بالمنصورة</small><b>${esc(t.t)}</b></div>${t.v ? `<a href="tel:${digits(t.v)}">📞 اتصال</a>` : ''}<button type="button" class="sec" data-now>ماذا أفعل؟</button></div>`;
  }
  function emergencyBlock() {
    const main = mainEm(), r = rota(), t = todayRota(), rest = links('emergency').filter(e => e.tg !== 'رئيسي');
    return `${main.length ? `<div class="md-h" id="emergency">أرقام الطوارئ الرئيسية</div><div class="md-emain">${main.map(e => { const m = MAIN_EM[e.v] || ['☎️', 'g'];
        return `<a class="md-emc ${m[1]}" href="tel:${digits(e.v)}"><i>${m[0]}</i><em>${esc(e.v)}</em><b>${esc(e.t.replace(/\(.*\)/, '').trim())}</b><small>${esc(e.b || '')}</small><span>📞 اتصل الآن</span>${mgr() ? `<button type="button" class="linkbtn" data-lnk="${e.id}">✏️</button>` : ''}</a>`; }).join('')}</div>` : '<div id="emergency"></div>'}
      ${r.length ? `<div class="md-h md-hl"><span>🏥 جدول مستشفيات الطوارئ بالمنصورة</span>${t ? `<span class="md-tpill">اليوم: ${esc(t.t)}</span>` : ''}</div>
        <div class="md-rota">${r.map(x => { const on = +x.o === new Date().getDay();
          return `<div class="${on ? 'on' : ''}"><b>📅 ${DAYS[+x.o] || ''}</b><span>🏥 ${esc(x.t)}</span>${on ? '<em>✓ اليوم</em>' : `<small>${esc(x.b || 'مناوبة أسبوعية')}</small>`}${x.v ? `<a href="tel:${digits(x.v)}" title="اتصال">📞</a>` : ''}${mgr() ? `<button type="button" class="linkbtn" data-lnk="${x.id}">✏️</button>` : ''}</div>`; }).join('')}</div>
        <div class="md-note">⚠️ <b>تنبيه هام:</b> جدول المناوبات وفق البيانات المتاحة؛ تأكد من المستشفى أو الجهة المختصة قبل التوجه إليها لاحتمال تغيّر المناوبات.</div>` : ''}
      ${mgr() ? `<div class="md-ra"><button type="button" class="btn ghost sm" data-lnknew="emergency">➕ رقم طوارئ</button><button type="button" class="btn ghost sm" data-lnknew="rota">➕ مناوبة يوم</button></div>` : ''}
      ${rest.length ? `<div class="md-h sm">أرقام طوارئ المستشفيات والخدمات</div><div class="md-ems">${rest.map(e => `<a class="md-emr" href="tel:${digits(e.v)}"><span><b>${esc(e.t)}</b><small>${esc(e.b || '')}</small></span><em>${esc(e.v || '')}</em></a>`).join('')}</div>` : ''}`;
  }
  // جهات شبكتي المطابقة لكلمات تخصص: مدينتي أولاً ثم المفتوح اليوم ثم الأعلى تقييماً
  function bySpec(words, kinds) {
    const city = myCity(), W = words.map(w => norm(w));
    return items().filter(p => p[netOf()] && (!kinds || kinds.includes(p.k)) && W.some(w => (' ' + norm([p.sp, p.k === 'center' ? p.n : '', p.sv].filter(Boolean).join(' ')) + ' ').includes(w)))
      .sort((a, b) => ((b.s || []).some(x => x.c === city) ? 1 : 0) - ((a.s || []).some(x => x.c === city) ? 1 : 0) || (openToday(b) ? 1 : 0) - (openToday(a) ? 1 : 0) || bayes(b) - bayes(a));
  }
  // الأمراض المزمنة ⇐ التخصصات المناسبة للمتابعة
  const CHRONIC = { 'سكر': ['باطنه', 'سكر', 'غدد'], 'ضغط': ['باطنه', 'قلب', 'ضغط'], 'أمراض القلب': ['قلب'], 'ربو/حساسية صدر': ['صدر', 'حساسيه'],
    'روماتيزم/مفاصل': ['روماتيزم', 'مفاصل', 'عظام'], 'أورام': ['اورام'], 'كلى': ['كلي', 'مسالك'], 'غدة': ['غدد'], 'كبد': ['كبد', 'باطنه'] };
  const myChronic = () => [].concat((M.me || {}).chronic || []).map(String).filter(c => c && !/لا يوجد|أخرى/.test(c));
  function chronicPicks() {
    const cs = myChronic().filter(c => CHRONIC[c]); if (!cs.length) return null;
    return { label: cs.join(' و'), list: bySpec([...new Set(cs.flatMap(c => CHRONIC[c]))], ['doctor', 'center']) };
  }
  // الأعلى تقييماً: ترتيب بايزي بسيط (متوسط مرجّح بعدد التقييمات) حتى لا يتصدر تقييم واحد
  const bayes = p => { const r = rtOf(p); return r ? (r[0] * r[1] + 3.5 * 3) / (r[1] + 3) : 0; };
  const topRated = list => list.filter(rtOf).sort((a, b) => bayes(b) - bayes(a));
  const KIND_RANK = { hospital: 0, pharmacy: 1, lab: 2, radiology: 3, center: 4, doctor: 5 };
  const nearList = city => items().filter(p => p[netOf()] && (p.s || []).some(s => s.c === city)).sort((a, b) => KIND_RANK[a.k] - KIND_RANK[b.k] || (b.vf ? 1 : 0) - (a.vf ? 1 : 0));
  function medCard() {
    const me = M.me; if (!me) return '';
    const net = netOf(), fam = me.fam;
    return `<a class="md-mc" href="#/medical/me">
      <div class="md-mc-top"><span class="md-mc-av">${esc(firstName(me.name).slice(0, 1))}</span><div><small>${greet()}</small><b>${esc(firstName(me.name))}</b></div><em>بطاقتي الطبية ‹</em></div>
      <div class="md-mc-row"><div><small>الشبكة</small><b>${NETS[net][0]}</b></div><div><small>فصيلة الدم</small><b class="ltr">${esc(me.blood || '—')}</b></div><div><small>الأسرة (GlobMed)</small><b>${fam ? N().numAr(fam.n) + ' فرد' : 'غير مشتركة'}</b></div></div>
    </a>`;
  }
  function homeView() {
    const all = items(), net = netOf(), mine = all.filter(p => p[net]), city = myCity(), near = nearList(city).slice(0, 10);
    const cnt = k => mine.filter(p => p.k === k).length;
    const em = links('emergency'), ups = links('update').slice(0, 3);
    const amb = em.find(e => e.v === '123') || em.find(e => /إسعاف/.test(e.t || '')) || em[0];
    const rec = M.recent.map(id => all.find(p => p.id === id)).filter(Boolean).slice(0, 8);
    const mini = p => `<a class="md-mini" href="#/medical/p/${p.id}">${thumb(p, 46)}<b>${esc(title(p))}</b><small>${rtOf(p) ? '★ ' + N().numAr((+rtOf(p)[0]).toFixed(1)) + ' · ' : ''}${esc(place(p) || sub(p))}</small></a>`;
    const top = topRated(mine).slice(0, 10), cp = chronicPicks();
    return `<div class="md">
      <div class="md-hero">${medCard() || `<small>دليل الرعاية الطبية</small><h2>أين تجد خدمتك الطبية؟</h2>`}
        ${searchBox()}<small class="md-hero-n">${N().numAr(mine.length)} جهة طبية في شبكة ${NETS[net][0]}${city ? ' · ' + esc(city) : ''}</small></div>
      <div class="md-quick">
        ${amb ? `<a href="tel:${digits(amb.v)}" class="em"><i>🚑</i><b>الإسعاف</b><small>${esc(amb.v)}</small></a>` : ''}
        <a href="#/medical/near"><i>📍</i><b>الأقرب إليك</b><small>${esc(city || 'مدينتك')}</small></a>
        <a href="#/medical/cost"><i>💰</i><b>كم سأدفع؟</b><small>نسبة التحمل</small></a>
        <a href="#/medical/visits"><i>🗓️</i><b>زياراتي</b><small>ومصروفاتي</small></a>
        <a href="#/medical/saved"><i>⭐</i><b>المحفوظ</b><small>${N().numAr(M.fav.length)} جهة</small></a>
        <a href="#/medical/info"><i>☎️</i><b>شبكتي</b><small>تواصل وتعليمات</small></a>
      </div>
      ${M.offline ? `<div class="md-off">📡 بدون إنترنت — تتصفح نسخة الدليل المحفوظة على جهازك${LS.get('med:sync', 0) ? ' (محدّثة ' + ago(LS.get('med:sync', 0)) + ')' : ''}. الطوارئ والاتصال يعملان.</div>` : ''}
      ${nextBanner()}
      ${rotaBanner()}
      <button type="button" class="md-where" data-where><i>🧭</i><span><b>أين أذهب؟</b><small>أجب عن سؤالين ونرشدك للتخصص والجهة المناسبة</small></span><em>‹</em></button>
      ${seg()}
      <div class="md-h">التصنيفات</div>
      <div class="md-cats">${KINDS.map(k => `<a href="#/medical/list/${k[0]}" class="md-cat">${icon({ k: k[0] }, 46)}<b>${k[1]}</b><small>${N().numAr(cnt(k[0]))}</small></a>`).join('')}</div>
      ${near.length ? `<div class="md-h md-hl"><span>قريب منك في ${esc(city)}</span><a href="#/medical/near">الكل ‹</a></div><div class="md-rail">${near.map(mini).join('')}</div>` : ''}
      ${cp && cp.list.length ? `<div class="md-h md-hl"><span>🩺 مناسب لمتابعة ${esc(cp.label)}</span></div><div class="md-rail">${cp.list.slice(0, 10).map(mini).join('')}</div>` : ''}
      ${top.length ? `<div class="md-h md-hl"><span>⭐ الأعلى تقييماً من زملائك</span><a href="#/medical/search" data-top>الكل ‹</a></div><div class="md-rail">${top.map(mini).join('')}</div>` : ''}
      ${rec.length ? `<div class="md-h md-hl"><span>شاهدتها مؤخراً</span></div><div class="md-rail">${rec.map(mini).join('')}</div>` : ''}
      ${ups.length ? `<div class="md-h">آخر تحديثات الشبكة</div>${ups.map(u => `<div class="md-up"><b>${esc(u.t)}</b>${u.b ? `<span>${esc(u.b)}</span>` : ''}<small>${esc(u.at || '')}</small></div>`).join('')}` : ''}
      ${mgr() ? `<a class="btn md-admin-btn" href="#/medical/admin">⚙️ إدارة الدليل الطبي</a>` : ''}
      <p class="md-foot">ℹ️ الدليل للإرشاد؛ تأكد من سريان التعاقد بالاتصال بالجهة قبل الزيارة واحمل بطاقة المنظومة.</p>
    </div>`;
  }
  // ── «ملفي الطبي»: بطاقة طبية للطوارئ + التغطية + الأسرة ──
  function meView() {
    const me = M.me;
    if (!me) return `<div class="md"><div class="md-bar"><button type="button" class="md-back" data-back>→</button><b>ملفي الطبي</b></div><div class="m-empty"><span>🩺</span><b>الملف الطبي متاح لحسابات الأعضاء</b></div></div>`;
    const miss = [['blood', 'فصيلة الدم'], ['chronic', 'الأمراض المزمنة'], ['emer', 'رقم للطوارئ']].filter(([k]) => !me[k]);
    const net = me.st === 'معاش' ? 'gm' : 'nd', fam = me.fam;
    const row = (k, v, cls) => `<div class="md-row"><dt>${k}</dt><dd class="${cls || ''}">${v}</dd></div>`;
    const rel = r => ({ 'زوجة': '👩', 'زوج': '👨', 'ابن': '👦', 'ابنة': '👧' }[r] || '👤');
    return `<div class="md md-me">
      <div class="md-bar"><button type="button" class="md-back" data-back>→</button><b>ملفي الطبي</b><a class="btn sm sec" href="#/profile/health" style="text-decoration:none">✏️ تعديل</a></div>
      <div class="md-id">
        <div class="md-id-h"><span>✚</span><b>البطاقة الطبية</b><small>اعرضها لأي جهة طبية أو في الطوارئ</small></div>
        <div class="md-id-top"><div class="md-id-n"><b>${esc(me.name)}</b><small>رقم وظيفي ${esc(me.job || '—')}${me.age ? ' · ' + N().numAr(me.age) + ' سنة' : ''}</small></div><div class="md-qrbox"><div id="mdQR"></div><small>امسح للتحقق</small></div></div>
        <div class="md-id-g"><div class="bl"><small>فصيلة الدم</small><b class="ltr">${esc(me.blood || '—')}</b></div><div><small>الشبكة</small><b>${NETS[net][0]}</b><em>${NETS[net][1]}</em></div><div><small>رقم التأمين</small><b class="ltr">${esc(me.ins || '—')}</b></div></div>
      </div>
      ${miss.length ? `<a class="md-warn" href="#/profile/health"><b>⚠️ أكمل بياناتك الصحية</b><span>${miss.map(m => m[1]).join('، ')} — تفيد في الطوارئ ولا يراها إلا أنت والمسؤول الطبي</span></a>` : ''}
      <dl class="md-box">
        ${row('الأمراض المزمنة', esc(me.chronic || 'لا يوجد / غير مسجّل'))}
        ${row('رقم للطوارئ', me.emer ? `<a class="md-tel" href="tel:${digits(me.emer)}">📞 ${esc(me.emer)}</a>` : 'غير مسجّل')}
        ${row('جهة العمل', esc(me.wp || '—'))}
      </dl>
      <div class="md-rem"><div class="md-rem-h"><b>💊 تذكير صرف العلاج الشهري</b><label class="md-sw"><input type="checkbox" data-remon ${me.rem && me.rem.on ? 'checked' : ''}><span></span></label></div>
        <div class="md-rem-b"${me.rem && me.rem.on ? '' : ' hidden'}><label>يوم الشهر<select data-remday>${Array.from({ length: 28 }, (_, i) => `<option value="${i + 1}" ${me.rem && me.rem.day === i + 1 ? 'selected' : ''}>${N().numAr(i + 1)}</option>`).join('')}</select></label>
          <label>ملاحظة (اختياري)<input data-remnote maxlength="200" value="${esc((me.rem && me.rem.note) || '')}" placeholder="مثال: علاج الضغط والسكر"></label><button type="button" class="btn sm" data-remsave>حفظ التذكير</button></div>
        <small>يصلك إشعار صباح اليوم الذي تختاره كل شهر.</small></div>
      <div class="md-h">التغطية</div>
      <div class="md-cov">
        <div class="md-netc ${net}"><b>${NETS[net][0]}</b><small>${net === 'nd' ? 'تغطيتك كموظف · إلزامي' : 'تغطيتك كصاحب معاش'}</small><span class="md-ok">✓ مشمول</span></div>
        <div class="md-netc gm${fam ? '' : ' off'}"><b>GlobMed</b><small>أسرتك · اختياري</small><span class="${fam ? 'md-ok' : 'md-no'}">${fam ? '✓ ' + N().numAr(fam.n) + ' فرد مشترك' : 'غير مشتركة'}</span></div>
      </div>
      ${(me.kin || []).length ? `<div class="md-h md-hl"><span>بطاقات أسرتي الطبية</span><small class="muted">${fam ? 'مشمولة في GlobMed' : 'غير مشتركة في GlobMed'}</small></div>
        <div class="md-kc">${me.kin.map((k, i) => `<div class="md-kcard${fam ? '' : ' off'}"><div class="md-kc-h"><i>${rel(k.r)}</i><div><b>${esc(k.n)}</b><small>${esc(k.r || 'فرد أسرة')}${k.age != null ? ' · ' + N().numAr(k.age) + ' سنة' : ''}</small></div><span class="md-net ${fam ? 'gm' : 'no'}">${fam ? 'GlobMed ✓' : 'غير مشترك'}</span></div>
          <div class="md-kc-b"><span><small>تابع للعضو</small><b class="md-full">${esc(me.name || '')}${me.job ? ' — ' + esc(me.job) : ''}</b></span><span><small>رقم التأمين</small><b class="ltr">${esc(me.ins || '—')}</b></span></div>
          <div class="md-kc-a"><button type="button" class="linkbtn" data-kinshare="${i}">↗ مشاركة</button><button type="button" class="linkbtn" data-kinvisit="${i}">🗓️ زيارة له</button></div></div>`).join('')}</div>
        ${fam ? '' : '<div class="md-note">ℹ️ أسرتك غير مشتركة في GlobMed — للاشتراك راجع النقابة؛ الأسعار في شبكتك قد لا تنطبق عليهم.</div>'}` : ''}
      ${watchCard()}
      <div class="md-ra" style="margin-top:12px"><button type="button" class="btn" data-meshare>↗ مشاركة البطاقة الطبية</button><a class="btn sec" href="#/medical/near" style="text-decoration:none">📍 الأقرب إليّ</a></div>
    </div>`;
  }
  // متابعة الجديد: جهة جديدة في مدينتي + تغيير جدول مناوبات الطوارئ (إشعار يومي)
  function watchCard() {
    if (!M.me) return '';
    const w = M.me.watch || {}, on = !!(w.news || w.rota), city = w.city || myCity();
    const cities = [...new Set((M.data.items || []).flatMap(p => (p.s || []).map(s => s.c)).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ar'));
    return `<div class="md-rem md-watch"><div class="md-rem-h"><b>🔔 نبّهني بالجديد</b><label class="md-sw"><input type="checkbox" data-won ${on ? 'checked' : ''}><span></span></label></div>
      <div class="md-rem-b"${on ? '' : ' hidden'}><label>مدينتي<select data-wcity>${cities.map(c => `<option ${c === city ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></label>
        <label class="md-chk"><input type="checkbox" data-wnews ${on ? (w.news ? 'checked' : '') : 'checked'}> جهة طبية جديدة في شبكتي بمدينتي</label>
        <label class="md-chk"><input type="checkbox" data-wrota ${on ? (w.rota ? 'checked' : '') : 'checked'}> تغيير جدول مستشفيات الطوارئ</label>
        <button type="button" class="btn sm" data-wsave>حفظ</button></div>
      <small>${on ? `مفعّل${w.news && w.city ? ' لمدينة ' + esc(w.city) : ''} — يصلك إشعار مساءً عند وجود جديد فقط.` : 'إشعار واحد مساءً عند وجود جديد فقط، بلا إزعاج.'}</small></div>`;
  }
  function nearView() {
    const city = M.city || myCity(), all = nearList(city);
    const cities = [...new Set(items().filter(p => p[netOf()]).flatMap(p => (p.s || []).map(s => s.c)).filter(Boolean))];
    const cc = c => items().filter(p => p[netOf()] && (p.s || []).some(s => s.c === c)).length;
    const dist = c => M.geo && GEO[c] ? km(M.geo, GEO[c]) : null;
    cities.sort((a, b) => M.geo ? (dist(a) ?? 999) - (dist(b) ?? 999) : cc(b) - cc(a));
    const by = KINDS.map(k => [k, all.filter(p => p.k === k[0])]).filter(x => x[1].length);
    return `<div class="md">
      <div class="md-bar"><button type="button" class="md-back" data-back>→</button><b>الأقرب إليك</b><small>${N().numAr(all.length)} جهة</small></div>
      ${seg()}
      <div class="md-geo"><button type="button" class="btn sm${M.geo ? ' sec' : ''}" data-geo>📍 ${M.geo ? 'تحديث موقعي' : 'حدّد موقعي تلقائياً'}</button><small>${M.geo ? `الأقرب إليك: <b>${esc(cities[0] || '')}</b>${dist(cities[0]) != null ? ' (~' + N().numAr(Math.round(dist(cities[0]))) + ' كم)' : ''}` : 'يُستخدم موقعك على جهازك فقط لترتيب المدن ولا يُرسل لأحد'}</small></div>
      <div class="md-chips">${cities.map(c => `<button type="button" class="md-chip${c === city ? ' on' : ''}" data-ncity="${esc(c)}">${esc(c)} <em>${dist(c) != null ? N().numAr(Math.round(dist(c))) + ' كم' : N().numAr(cc(c))}</em></button>`).join('')}</div>
      ${by.map(([k, l]) => `<div class="md-h md-hl"><span>${k[1]} (${N().numAr(l.length)})</span><a href="#/medical/list/${k[0]}" data-lcity="${esc(city)}">الكل ‹</a></div><div class="md-list">${l.slice(0, 4).map(p => card(p)).join('')}</div>`).join('') || '<div class="m-empty"><span>📍</span><b>لا توجد جهات في شبكتك بهذه المدينة</b><small>اختر مدينة أخرى</small></div>'}
    </div>`;
  }
  const itemText = p => [p.n, p.sp, p.rk, p.af, p.sv, p.bd, KN[p.k][2], ...(p.s || []).flatMap(s => [s.l, s.a, s.c, s.ar])].filter(Boolean).join(' ');
  // ── البحث الذكي: يفهم المقصود (التخصص بالعامية، نوع الجهة، المدينة) ويتحمّل الأخطاء ويتجاهل الهمزات والتاء المربوطة ──
  const CONCEPTS = [
    ['قلب', 'قسطره', 'قلبيه', 'شرايين'], ['اسنان', 'سنان', 'ضرس', 'تقويم', 'فم'], ['عيون', 'رمد', 'بصريات', 'نظر', 'نظاره', 'شبكيه'],
    ['اطفال', 'طفل', 'حديثي', 'رضع'], ['نساء', 'نسا', 'توليد', 'حمل', 'ولاده'], ['عظام', 'كسر', 'كسور', 'مفاصل', 'فقري', 'ركبه', 'غضروف', 'ظهر'],
    ['جلديه', 'جلد', 'بشره', 'تجميل'], ['انف', 'اذن', 'حنجره', 'سمع', 'لوز', 'جيوب'], ['مسالك', 'كلي', 'بوليه', 'بروستاتا', 'حصوه'],
    ['باطنه', 'معده', 'هضم', 'كبد', 'سكر', 'ضغط', 'قولون'], ['مخ', 'اعصاب', 'صداع', 'جلطه'], ['نفسي', 'نفسيه', 'اكتئاب'],
    ['صدر', 'رئه', 'ربو', 'تنفس', 'كحه'], ['علاج طبيعي', 'تاهيل'], ['اورام', 'سرطان', 'كيماوي'], ['جراحه', 'عمليه', 'عمليات'], ['سمنه', 'تخسيس', 'تغذيه']];
  const KIND_WORDS = [['pharmacy', 'صيدليه', 'صيدليات', 'اجزخانه', 'دوا', 'دواء', 'ادويه'], ['lab', 'معمل', 'معامل', 'تحليل', 'تحاليل', 'مختبر'],
    ['radiology', 'اشعه', 'رنين', 'سونار', 'مقطعيه', 'ايكو', 'دوبلر'], ['hospital', 'مستشفي', 'مستشفيات', 'مستشفه'],
    ['doctor', 'دكتور', 'دكتوره', 'دكاتره', 'طبيب', 'طبيبه', 'اطباء', 'عياده'], ['center', 'مركز', 'مراكز']];
  const STOP = new Set(['عايز', 'عاوز', 'محتاج', 'ابحث', 'عن', 'في', 'من', 'مني', 'قريب', 'قريبه', 'كويس', 'كويسه', 'احسن', 'افضل', 'شاطر', 'اريد', 'لو', 'سمحت', 'فين', 'اين', 'يا', 'او', 'علي', 'الي', 'د', 'دكتورة', 'متخصص', 'تخصص', 'اخصائي']);
  const bare = w => w.replace(/^(و|ب|ل|ف)?ال(?=\S\S\S)/, '');
  function parseQuery(q) {
    let s = ' ' + norm(q) + ' '; const out = { kind: '', groups: [], label: [] };
    CONCEPTS.forEach(c => c.forEach(w => { if (w.includes(' ') && s.includes(' ' + w + ' ')) { out.groups.push(c); out.label.push(c[0]); s = s.replace(' ' + w + ' ', ' '); } }));
    s.trim().split(' ').filter(Boolean).forEach(t => {
      const b = bare(t);
      if (STOP.has(t) || STOP.has(b)) return;
      const kw = KIND_WORDS.find(k => k.includes(b) || k.includes(t));
      if (kw && !out.kind) { out.kind = kw[0]; return; }
      const c = CONCEPTS.find(c => c.includes(b) || c.includes(t));
      if (c) { if (!out.groups.includes(c)) { out.groups.push(c); out.label.push(c[0]); } return; }
      out.groups.push([b.length >= 3 ? b : t]); out.label.push(t);
    });
    return out;
  }
  function smartScore(Q, p, useKind) {
    if (useKind && Q.kind && p.k !== Q.kind) return 0;
    if (!Q.groups.length) return useKind && Q.kind ? 2 : 0;
    const t = itemText(p); let m = 2;
    for (const g of Q.groups) { const sc = Math.max(...g.map(a => N().srchScore(a, t))); if (!sc) return 0; m = Math.min(m, sc); }
    return m;
  }
  // ترتيب الاحتمالات: بالنوع المفهوم ← بدون النوع ← بحث نصي عادي
  function smartRank(all, q) {
    const Q = parseQuery(q); let sc = new Map(), how = 'smart';
    const run = f => { sc = new Map(); all.forEach(p => { const v = f(p); if (v > 0) sc.set(p.id, v); }); return sc.size; };
    if (!run(p => smartScore(Q, p, true)) && (Q.kind ? !run(p => smartScore(Q, p, false)) : true)) { how = 'plain'; run(p => N().srchScore(q, itemText(p))); }
    return { sc, Q, how };
  }
  const openToday = p => (p.s || []).some(s => (s.d || []).includes(new Date().getDay()));
  const daysKnown = p => (p.s || []).some(s => (s.d || []).length);
  function filterList(kind) {
    const net = netOf(), q = M.q.trim(), all = items().filter(p => !kind || p.k === kind);
    const R = q ? smartRank(all, q) : null, sc = R ? R.sc : new Map(all.map(p => [p.id, 2]));
    const f = all.filter(p => sc.get(p.id) > 0 && (!M.sp || p.sp === M.sp) && (!M.city || (p.s || []).some(s => s.c === M.city)) && (!M.open || openToday(p)))
      .sort((a, b) => (M.top ? bayes(b) - bayes(a) : 0) || sc.get(b.id) - sc.get(a.id) || (openToday(b) ? 1 : 0) - (openToday(a) ? 1 : 0));
    return { mine: f.filter(p => p[net] || (mgr() && !p.nd && !p.gm)), other: f.filter(p => !p[net] && (p.nd || p.gm)), base: all, R };
  }
  function understood(R) {
    if (!R || R.how !== 'smart' || (!R.Q.kind && R.Q.groups.every(g => g.length === 1))) return '';
    return `<div class="md-und">🧠 فهمت بحثك: ${[R.Q.kind ? KN[R.Q.kind][1] : '', ...R.Q.label].filter(Boolean).map(x => `<b>${esc(x)}</b>`).join(' · ')}</div>`;
  }
  function listBody(mine, other, R) {
    const P = N(), pg = P.pgClamp(M.page, mine.length), from = pg * P.PG_SIZE;
    return understood(R) + `<div class="md-list" id="g-md">${mine.slice(from, from + P.PG_SIZE).map(p => card(p)).join('') || `<div class="m-empty"><span>🔎</span><b>لا توجد نتائج في شبكتك</b><small>جرّب كلمة أخرى أو غيّر الفلاتر</small></div>`}</div>${P.pagerHTML('md', mine.length, pg)}`
      + (other.length && pg === 0 ? `<div class="md-h sm">خارج شبكتك (${NETS[netOf()][0]}) · ${N().numAr(other.length)}</div><div class="md-list">${other.slice(0, 20).map(p => card(p, true)).join('')}</div>` : '');
  }
  function listView(kind) {
    const { mine, other, base, R } = filterList(kind);
    const sps = [...new Set(base.map(p => p.sp).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ar'));
    const cities = [...new Set(base.flatMap(p => (p.s || []).map(s => s.c)).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ar'));
    const chip = (v, cur, attr, lbl) => `<button type="button" class="md-chip${cur === v ? ' on' : ''}" ${attr}="${esc(v)}">${esc(lbl || v || 'الكل')}</button>`;
    if (M.q.trim() && !mine.length && !other.length) missLog(M.q.trim());
    return `<div class="md">
      <div class="md-bar"><button type="button" class="md-back" data-back>→</button><b>${kind ? KN[kind][1] : 'نتائج البحث'}</b><small data-mdcnt>${N().numAr(mine.length)} نتيجة</small></div>
      ${searchBox()}
      ${seg()}
      ${sps.length > 1 ? `<div class="md-chips">${chip('', M.sp, 'data-sp', 'كل التخصصات')}${sps.map(s => chip(s, M.sp, 'data-sp')).join('')}</div>` : ''}
      ${cities.length > 1 ? `<div class="md-chips">${chip('', M.city, 'data-city', 'كل المدن')}${cities.map(s => chip(s, M.city, 'data-city')).join('')}</div>` : ''}
      <div class="md-chips"><button type="button" class="md-chip md-open${M.open ? ' on' : ''}" data-open>🟢 مفتوح اليوم (${DAYS[new Date().getDay()]})</button><button type="button" class="md-chip${M.top ? ' on' : ''}" data-topsort>⭐ الأعلى تقييماً</button></div>
      <div data-mdres>${listBody(mine, other, R)}</div>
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
      <div class="md-phero"><button type="button" class="md-back" data-back>→</button>${art(p)}<h2>${esc(title(p))}</h2><small>${esc(sub(p))}</small><div class="md-tags">${netTags(p)}${p.bd ? `<span class="md-net bd">${esc(p.bd)}</span>` : ''}</div></div>
      <div class="md-acts">
        ${ph[0] ? `<a href="tel:${digits(ph[0])}"><i>📞</i>اتصال</a>` : '<span class="off"><i>📞</i>اتصال</span>'}
        ${mob ? `<a href="https://wa.me/2${mob}?text=${encodeURIComponent(bookMsg(p, s))}" target="_blank" rel="noopener"><i>💬</i>احجز واتساب</a>` : '<span class="off"><i>💬</i>واتساب</span>'}
        <a href="${esc(goOf(p, s))}" target="_blank" rel="noopener"><i>🧭</i>خذني إليه</a>
        <button type="button" data-share="${p.id}"><i>↗</i>مشاركة</button>
        <button type="button" data-fav="${p.id}" class="${M.fav.includes(p.id) ? 'on' : ''}"><i>${M.fav.includes(p.id) ? '★' : '☆'}</i>${M.fav.includes(p.id) ? 'محفوظ' : 'حفظ'}</button>
      </div>
      ${rateBlock(p)}
      ${(p.s || []).length > 1 ? `<div class="md-h sm">أماكن العمل (${N().numAr(p.s.length)}) — اختر المقر</div><div class="md-sites">${p.s.map((x, i) => `<button type="button" data-site="${i}" class="${i === si ? 'on' : ''}"><b>${esc((x.l || x.c || 'مقر ' + (i + 1)).split(' · ')[0])}</b><small>${esc([x.l && x.l.split(' · ')[1], x.ar || x.c].filter(Boolean).join(' · '))}</small></button>`).join('')}</div>` : ''}
      <dl class="md-box">
        ${row('العنوان', esc([s.a, s.ar && !String(s.a || '').includes(s.ar) ? s.ar : '', s.c && !String(s.a || '').includes(s.c) ? s.c : ''].filter(Boolean).join(' — ')))}
        ${row('المواعيد', s.h ? esc(s.h) : '<span class="muted">غير مسجّلة — اتصل للتأكد قبل الذهاب</span>')}
        ${(s.d || []).length ? row('أيام العمل', `<span class="md-week">${[6, 0, 1, 2, 3, 4, 5].map(d => `<i class="${s.d.includes(d) ? 'on' : ''}${d === new Date().getDay() ? ' td' : ''}">${DAYS[d].replace('ال', '')}</i>`).join('')}</span>`) : ''}
        ${row('أرقام التواصل', ph.map(x => telA(x, 'md-tel')).join(' '))}
        ${row('مكان العمل', esc(s.l))}
      </dl>
      ${p.ab || p.sv || p.af ? `<dl class="md-box">${row('عن الجهة', esc(p.ab))}${row('الخدمات', esc(p.sv))}${row('التبعية', esc(p.af))}</dl>` : ''}
      <dl class="md-box">${row('الشبكة', [p.nd ? 'NiceDeer — منظومة الموظفين' : '', p.gm ? 'GlobMed — الأسر والمعاشات' : ''].filter(Boolean).join('<br>') || 'غير محددة')}
        ${row('حالة البيانات', p.vf ? `<span class="md-vf">✓ تم التأكد ${esc(p.vf)}</span>` : '<span class="md-nvf">لم يُتحقق منها بعد</span>')}${row('المصدر', esc(p.src || ''))}</dl>
      <div class="md-note">ℹ️ تأكد من سريان التعاقد بالاتصال قبل الزيارة، واحمل بطاقة المنظومة وبطاقة الرقم القومي.</div>
      ${Object.keys(spc).length ? `<div class="md-h sm">في نفس المكان</div><div class="md-chips wrap">${Object.entries(spc).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, v]) => `<button type="button" class="md-chip" data-same="${esc(k)}" data-place="${esc(s.l.split(' · ')[0])}">${esc(k)} (${N().numAr(v)})</button>`).join('')}</div>` : ''}
      <div class="md-foot2"><button type="button" class="linkbtn" data-report="${p.id}">⚠️ الإبلاغ عن خطأ في البيانات</button>${mgr() ? `<button type="button" class="btn sm" data-mdedit="${p.id}">✏️ تعديل الجهة</button>` : ''}</div>
    </div>`;
  }
  // كتلة التقييم في صفحة الجهة: متوسط الأعضاء + تقييمك + التعليقات + تسجيل زيارة
  // رسالة حجز جاهزة: اسم العضو وشبكته ورقم التأمين (يراها العضو ويعدّلها قبل الإرسال)
  function bookMsg(p, s) {
    const me = M.me || {}, net = netOf();
    return ['السلام عليكم،', `أرغب في حجز موعد ${p.k === 'doctor' ? 'كشف لدى ' + title(p) : 'لدى ' + title(p)}${s && s.l ? ' (' + s.l.split(' · ')[0] + ')' : ''}.`,
      me.name ? 'الاسم: ' + me.name : '', 'الشبكة: ' + NETS[net][0] + ' — ' + NETS[net][1], me.ins ? 'رقم التأمين: ' + me.ins : '',
      'برجاء إفادتي بأقرب موعد متاح. وشكراً.'].filter(Boolean).join('\n');
  }
  function rateBlock(p) {
    const r = rtOf(p), mine = myRt(p), n = N().numAr, me = !!M.me;
    const full = r ? Math.round(+r[0]) : 0;
    return `<div class="md-rate">
      <div class="md-rate-h">
        <div class="md-rate-avg">${r ? `<b>${n((+r[0]).toFixed(1))}</b><span class="md-st">${'★'.repeat(full)}<i>${'★'.repeat(5 - full)}</i></span><small>${n(r[1])} تقييم من الأعضاء</small>` : '<b class="nil">—</b><small>لا تقييمات بعد<br>كن أول من يقيّم</small>'}</div>
        ${me ? `<div class="md-rate-me"><small>${mine ? 'تقييمك' : 'قيّم تجربتك'}</small>${starsRow(mine, `data-rateid="${p.id}"`)}</div>` : ''}
      </div>
      <div class="md-rate-a">${r ? `<button type="button" class="linkbtn" data-rvw="${p.id}">💬 آراء الأعضاء</button>` : ''}${me ? `<button type="button" class="linkbtn" data-visitadd="${p.id}">🗓️ سجّل زيارتك هنا</button>` : ''}<button type="button" class="linkbtn" data-cmp="${p.id}">${M.cmp.includes(p.id) ? '✓ في المقارنة' : '⚖️ أضف للمقارنة'}</button></div>
      <div data-rvbox></div></div>`;
  }
  // ── المقارنة بين جهتين أو ثلاث ──
  const cmpBar = () => M.cmp.length ? `<div class="md-cmpbar"><a href="#/medical/compare">⚖️ مقارنة <b>${N().numAr(M.cmp.length)}</b> ${M.cmp.length < 2 ? '<small>— أضف جهة أخرى</small>' : '‹'}</a><button type="button" data-cmpclr aria-label="مسح المقارنة">✕</button></div>` : '';
  function compareView() {
    const L = M.cmp.map(id => (M.data.items || []).find(p => p.id === id)).filter(Boolean), n = N().numAr, today = new Date().getDay();
    if (!L.length) return `<div class="md"><div class="md-bar"><button type="button" class="md-back" data-back>→</button><b>المقارنة</b></div><div class="m-empty"><span>⚖️</span><b>لم تختر جهات للمقارنة</b><small>افتح أي جهة واضغط «أضف للمقارنة»</small></div></div>`;
    const site = p => (p.s || [])[0] || {};
    const rows = [
      ['النوع', p => esc(sub(p))],
      ['الشبكة', p => [p.nd ? '<span class="md-net nd">NiceDeer</span>' : '', p.gm ? '<span class="md-net gm">GlobMed</span>' : ''].join(' ') || '—'],
      ['في شبكتي', p => p[netOf()] ? '<b class="ok">✓ نعم</b>' : '<b class="bad">✗ لا</b>'],
      ['التقييم', p => rtOf(p) ? `<span class="md-st">${'★'.repeat(Math.round(rtOf(p)[0]))}</span> ${n((+rtOf(p)[0]).toFixed(1))} <small>(${n(rtOf(p)[1])})</small>` : '<small class="muted">لا تقييم</small>'],
      ['اليوم', p => daysKnown(p) ? (openToday(p) ? '<b class="ok">● يعمل</b>' : '<b class="bad">مغلق</b>') : '<small class="muted">غير معروف</small>'],
      ['أيام العمل', p => { const d = (p.s || []).flatMap(x => x.d || []); return d.length ? [6, 0, 1, 2, 3, 4, 5].filter(x => d.includes(x)).map(x => DAYS[x].replace('ال', '')).join('، ') : '—'; }],
      ['المواعيد', p => esc(site(p).h || '—')],
      ['المكان', p => esc(place(p) || '—') + ((p.s || []).length > 1 ? ` <small>+${n(p.s.length - 1)} مقر</small>` : '')],
      ['المسافة', p => { const c = site(p).c; return M.geo && GEO[c] ? '~' + n(Math.round(km(M.geo, GEO[c]))) + ' كم' : '<small class="muted">حدّد موقعك من «الأقرب»</small>'; }],
      ['البيانات', p => p.vf ? '<span class="md-vf">✓ مؤكدة</span>' : '<span class="md-nvf">لم تُؤكد</span>'],
      ['', p => `<div class="md-cmpa">${firstPhone(p) ? `<a class="btn sm" href="tel:${digits(firstPhone(p))}">📞</a>` : ''}<a class="btn sm sec" href="#/medical/p/${p.id}">فتح</a><button type="button" class="btn sm ghost" data-cmpdel="${p.id}">إزالة</button></div>`]];
    return `<div class="md md-cmp"><div class="md-bar"><button type="button" class="md-back" data-back>→</button><b>المقارنة</b><button type="button" class="btn sm ghost" data-cmpclr>مسح</button></div>
      <div class="md-cmpt" style="--n:${L.length}"><div class="md-cmph"><span></span>${L.map(p => `<a href="#/medical/p/${p.id}">${thumb(p, 44)}<b>${esc(title(p))}</b></a>`).join('')}</div>
        ${rows.map(([k, f]) => `<div class="md-cmpr"><span>${k}</span>${L.map(p => `<div>${f(p)}</div>`).join('')}</div>`).join('')}</div>
      ${L.length < 3 ? '<p class="md-foot">💡 يمكنك مقارنة حتى 3 جهات — افتح جهة أخرى واضغط «أضف للمقارنة».</p>' : ''}</div>`;
  }
  function openRate(p, stars) {
    const n = N(), cur = myRt(p), my = stars || cur || 0;
    n.openModal(`<h3>قيّم ${esc(title(p))}</h3><form id="mdRt" class="form"><div class="md-rate-pick">${starsRow(my)}<small data-sl>${['', 'سيئة', 'مقبولة', 'جيدة', 'جيدة جداً', 'ممتازة'][my] || 'اختر عدد النجوم'}</small></div>
      <label>رأيك (اختياري — يظهر للأعضاء بدون اسمك)<textarea name="note" rows="3" maxlength="300" placeholder="مثال: التعامل محترم والانتظار قصير، والشبكة مقبولة بلا مشاكل"></textarea></label>
      <div class="md-ra"><button class="btn">حفظ التقييم</button>${cur ? '<button type="button" class="btn ghost danger" id="mdRtDel">حذف تقييمي</button>' : ''}</div>
      <small class="muted">التقييم لتجربتك الفعلية مع الجهة؛ تُخفى الآراء المسيئة من الإدارة.</small></form>`, m => {
      let v = my; const L = ['', 'سيئة', 'مقبولة', 'جيدة', 'جيدة جداً', 'ممتازة'];
      m.querySelectorAll('[data-star]').forEach(b => b.onclick = () => { v = +b.dataset.star; m.querySelectorAll('[data-star]').forEach(x => x.classList.toggle('on', +x.dataset.star <= v)); m.querySelector('[data-sl]').textContent = L[v]; });
      const save = async (stars, btn) => { const r = await n.busy(btn, () => n.call('MED_RATE', { id: p.id, stars, note: m.querySelector('[name=note]').value }));
        if (!r.success) return n.toast(r.message, true); M.rt = r.rt || M.rt; M.me = r.me || M.me; n.closeModal(); n.toast(stars ? 'شكراً — وصل تقييمك ✓' : 'حُذف تقييمك'); n.rerender(); };
      const d = m.querySelector('#mdRtDel'); if (d) d.onclick = () => save(null, d);
      m.querySelector('#mdRt').onsubmit = e => { e.preventDefault(); if (!v) return n.toast('اختر عدد النجوم أولاً', true); save(v, e.submitter || e.target.querySelector('.btn')); };
    });
  }
  async function showReviews(id, box) {
    const n = N(); box.innerHTML = '<div class="spin"></div>';
    const r = await n.call('MED_RATINGS', { id }); if (!r.success) { box.innerHTML = ''; return n.toast(r.message, true); }
    const it = r.items || [];
    box.innerHTML = `<div class="md-rvs">${it.map(x => `<div class="${x.h ? 'hid' : ''}"><span class="md-st">${'★'.repeat(x.s)}<i>${'★'.repeat(5 - x.s)}</i></span>${x.mine ? '<em>تقييمك</em>' : ''}${x.h ? '<em class="bad">مخفي</em>' : ''}
      ${x.n ? `<p>${esc(x.n)}</p>` : ''}<small>${x.who ? N().ppName(x.pp, x.who) + ' · ' : ''}${esc(x.at || '')}</small>${x.pp && mgr() ? `<button type="button" class="linkbtn" data-rvhide="${esc(x.pp)}" data-h="${x.h ? 0 : 1}">${x.h ? 'إظهار' : 'إخفاء'}</button>` : ''}</div>`).join('') || '<small class="muted">لا توجد آراء مكتوبة بعد.</small>'}</div>`;
    box.querySelectorAll('[data-rvhide]').forEach(b => b.onclick = async () => { const q = await n.call('MED_RATE_HIDE', { id, pp: b.dataset.rvhide, hide: b.dataset.h === '1' }); if (!q.success) return n.toast(q.message, true); M.at = 0; await load(true); showReviews(id, box); });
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
      ${emergencyBlock()}
    </div>`;
  }
  // ── «كم سأدفع؟»: نسبة التحمل لكل خدمة وحاسبة فورية ──
  const share = (amt, c) => { const v = (+amt || 0) * (+c.p || 0) / 100; return c.cap != null && c.cap !== '' ? Math.min(v, +c.cap) : v; };
  const money2 = v => N().numAr((+v || 0).toFixed(2));
  function costView() {
    const net = netOf(), rows = (M.data.copay || []).filter(c => c.net === net);
    const sel = rows.find(c => c.id === M.cs) || rows.find(c => c.s === 'جميع الخدمات') || rows[0];
    return `<div class="md">
      <div class="md-bar"><button type="button" class="md-back" data-back>→</button><b>كم سأدفع؟</b>${mgr() ? '<button type="button" class="btn sm" data-copnew>➕ خدمة</button>' : ''}</div>
      ${seg()}
      ${sel ? `<div class="md-cost">
        <div class="md-cost-h"><small>نسبة تحمّلك في ${NETS[net][0]}${rows.length > 1 ? ' — ' + esc(sel.s) : ''}</small><b>${N().numAr(+sel.p)}٪</b><span>${sel.cap != null ? 'بحد أقصى ' + money2(sel.cap) + ' جنيه للخدمة' : 'بلا حد أقصى'}</span></div>
        ${rows.length > 1 ? `<label class="md-cl">الخدمة<select data-cs>${rows.map(c => `<option value="${c.id}" ${c.id === sel.id ? 'selected' : ''}>${esc(c.s)}</option>`).join('')}</select></label>` : ''}
        <label class="md-cl">قيمة الفاتورة أو الخدمة (جنيه)<input type="number" inputmode="decimal" min="0" data-camt value="${esc(M.camt || '')}" placeholder="مثال: 1500"></label>
        <div class="md-calc" data-cres>${calcHTML(M.camt, sel)}</div>
      </div>` : '<div class="m-empty"><span>💰</span><b>لم تُحدَّد نسب التحمل بعد</b></div>'}
      <div class="md-h">نسب التحمل حسب الخدمة</div>
      <div class="md-cpl">${rows.map(c => `<div><b>${esc(c.s)}</b><span>${N().numAr(+c.p)}٪${c.cap != null ? ' · حد أقصى ' + money2(c.cap) : ''}</span>${c.n ? `<small>${esc(c.n)}</small>` : ''}${mgr() ? `<button type="button" class="linkbtn" data-copedit="${c.id}">✏️</button>` : ''}</div>`).join('')}</div>
      <p class="md-foot">ℹ️ النسب للإرشاد وفق آخر تحديث من الشبكة؛ قد تختلف بعض الخدمات حسب الموافقة. استفسر من خط شبكتك قبل الإجراءات الكبيرة.</p>
    </div>`;
  }
  function calcHTML(amt, c) {
    if (!c || !(+amt > 0)) return '<small>اكتب قيمة الفاتورة لتعرف ما ستدفعه</small>';
    const sh = share(amt, c), capped = c.cap != null && (+amt) * (+c.p) / 100 > +c.cap;
    return `<div><small>ستدفع أنت</small><b>${money2(sh)}</b></div><div class="ok"><small>تتحمله الشبكة</small><b>${money2(+amt - sh)}</b></div>${capped ? `<em>✓ وصلت للحد الأقصى ${money2(c.cap)} جنيه — لن تدفع أكثر منه</em>` : ''}`;
  }
  function openCopay(c) {
    const n = N(); c = c || { net: netOf(), p: 20, cap: 200 };
    n.openModal(`<h3>${c.id ? 'تعديل نسبة تحمل' : 'نسبة تحمل لخدمة'}</h3><form id="mdC" class="form">
      <div class="grid2"><label>الشبكة<select name="net"><option value="nd" ${c.net === 'nd' ? 'selected' : ''}>NiceDeer — الموظفون</option><option value="gm" ${c.net === 'gm' ? 'selected' : ''}>GlobMed — الأسر والمعاشات</option></select></label>
        <label>الخدمة<input name="service" required value="${esc(c.s || '')}" placeholder="مثال: الكشف، التحاليل، الأشعة، الأدوية"></label></div>
      <div class="grid2"><label>نسبة التحمل ٪<input name="pct" type="number" min="0" max="100" step="0.5" required value="${esc(c.p ?? 20)}"></label><label>الحد الأقصى (جنيه — فارغ = بلا حد)<input name="cap" type="number" min="0" step="0.01" value="${esc(c.cap ?? '')}"></label></div>
      <label>ملاحظة<input name="note" value="${esc(c.n || '')}"></label>
      <div class="md-ra"><button class="btn">حفظ</button>${c.id ? '<button type="button" class="btn danger ghost" id="mdCDel">حذف</button>' : ''}</div></form>`, m => {
      const d = m.querySelector('#mdCDel'); if (d) d.onclick = async () => { if (!confirm('حذف هذه النسبة؟')) return; const r = await n.call('MED_COPAY_DEL', { id: c.id }); if (!r.success) return n.toast(r.message, true); n.closeModal(); await load(true); n.rerender(); };
      m.querySelector('#mdC').onsubmit = async e => { e.preventDefault(); const f = n.formData(e.target); f.id = c.id;
        const r = await n.busy(e.submitter || e.target.querySelector('.btn'), () => n.call('MED_COPAY_SAVE', f)); if (!r.success) return n.toast(r.message, true);
        n.closeModal(); n.toast('تم الحفظ'); await load(true); n.rerender(); };
    });
  }
  // ── «أين أذهب؟»: توجيه عام للتخصص والجهة (ليس تشخيصاً) ──
  const AREAS = [['❤️', 'القلب والضغط', ['قلب'], 'ألم الصدر مع ضيق تنفس أو عرق = طوارئ فوراً'], ['🫁', 'الصدر والتنفس', ['صدر', 'حساسيه']], ['🍽️', 'البطن والهضم والسكر', ['باطنه', 'جهاز هضمي', 'كبد', 'سكر']],
    ['🦴', 'العظام والمفاصل والظهر', ['عظام', 'روماتيزم', 'مفاصل', 'علاج طبيعي']], ['🧴', 'الجلد والشعر', ['جلديه', 'جلد', 'تجميل']], ['👁️', 'العيون والنظر', ['عيون', 'رمد', 'بصريات']],
    ['👂', 'الأنف والأذن والحنجرة', ['انف', 'اذن', 'حنجره']], ['🦷', 'الأسنان', ['اسنان', 'فم']], ['💧', 'الكلى والمسالك', ['مسالك', 'كلي']], ['🧠', 'الصداع والأعصاب', ['مخ', 'اعصاب']],
    ['🧘', 'النفسية والنوم', ['نفسي', 'نفسيه']], ['🤰', 'النساء والحمل', ['نساء', 'توليد']], ['🧪', 'أحتاج تحاليل', null, '', 'lab'], ['🩻', 'أحتاج أشعة', null, '', 'radiology'], ['💊', 'أحتاج دواء', null, '', 'pharmacy']];
  function openWhere() {
    const n = N(); let st = { who: '' };
    const draw = m => {
      const b = m.querySelector('#mdW');
      if (!st.urg) b.innerHTML = `<p class="md-wq">هل توجد علامة خطر الآن؟</p><ul class="md-wred"><li>ألم شديد بالصدر أو ضيق تنفس شديد</li><li>فقدان وعي أو تشنجات أو ضعف مفاجئ بنصف الجسم</li><li>نزيف شديد أو إصابة كبيرة أو حرق شديد</li></ul>
        <div class="md-wbtns"><button type="button" class="btn danger" data-w="urg:y">نعم — حالة طارئة</button><button type="button" class="btn sec" data-w="urg:n">لا — حالة عادية</button></div>`;
      else if (st.urg === 'y') { const t = todayRota(); b.innerHTML = `<div class="md-wem"><b>🚑 اتصل بالإسعاف فوراً</b><a class="btn danger" href="tel:123">📞 123</a>${t ? `<div class="md-today"><span>🏥</span><div><small>طوارئ اليوم بالمنصورة</small><b>${esc(t.t)}</b></div>${t.v ? `<a href="tel:${digits(t.v)}">📞</a>` : ''}</div>` : ''}<small>لا تنتظر الموافقة في الحالات الحرجة — الطوارئ تُستقبل مباشرة.</small></div>`; }
      else if (!st.who) b.innerHTML = `<p class="md-wq">لمن الكشف؟</p><div class="md-wbtns">${[['me', '🙋 لي'], ['child', '🧒 لطفل'], ['preg', '🤰 لسيدة حامل'], ['old', '👴 لكبير سن']].map(x => `<button type="button" class="btn sec" data-w="who:${x[0]}">${x[1]}</button>`).join('')}</div>`;
      else if (st.area == null) b.innerHTML = `<p class="md-wq">ما الذي تحتاجه أو تشكو منه؟</p><div class="md-warea">${AREAS.map((a, i) => `<button type="button" data-w="area:${i}"><i>${a[0]}</i>${a[1]}</button>`).join('')}</div>`;
      else {
        const a = AREAS[st.area], words = st.who === 'child' && a[2] ? ['اطفال', ...(st.area === 7 ? ['اسنان'] : [])] : st.who === 'preg' && a[2] ? ['نساء', 'توليد'] : a[2];
        const list = a[4] ? items().filter(p => p[netOf()] && p.k === a[4]).sort((x, y) => ((y.s || []).some(s => s.c === myCity()) ? 1 : 0) - ((x.s || []).some(s => s.c === myCity()) ? 1 : 0) || (openToday(y) ? 1 : 0) - (openToday(x) ? 1 : 0) || bayes(y) - bayes(x)) : bySpec(words, ['doctor', 'center', 'hospital']);
        const spec = a[4] ? KN[a[4]][1] : (st.who === 'child' && a[2] ? 'طب الأطفال' : st.who === 'preg' && a[2] ? 'النساء والتوليد' : 'تخصص ' + a[1]);
        b.innerHTML = `<div class="md-wres"><small>ننصحك بالتوجه إلى</small><b>${esc(spec)}</b>${a[3] ? `<em>⚠️ ${esc(a[3])}</em>` : ''}</div>
          <div class="md-list">${list.slice(0, 5).map(p => `<a class="md-wp" href="#/medical/p/${p.id}" data-close>${thumb(p, 40)}<span><b>${esc(title(p))}</b><small>${esc(sub(p))} · ${esc(place(p))}</small></span>${rtOf(p) ? `<em>★ ${N().numAr((+rtOf(p)[0]).toFixed(1))}</em>` : openToday(p) ? '<em class="op">● اليوم</em>' : ''}</a>`).join('') || '<div class="muted">لا توجد جهة مطابقة في شبكتك — جرّب البحث أو اتصل بخط الشبكة.</div>'}</div>
          ${list.length > 5 ? `<a class="btn sec sm" href="#/medical/search" data-wall="${esc(words ? words[0] : '')}" data-wk="${a[4] || ''}">عرض كل النتائج (${N().numAr(list.length)})</a>` : ''}
          <p class="md-foot">ℹ️ هذا توجيه عام لاختيار التخصص وليس تشخيصاً طبياً. استشر طبيبك، وعند أي علامة خطر اتصل بالإسعاف 123.</p>`;
      }
      b.querySelectorAll('[data-w]').forEach(x => x.onclick = () => { const [k, v] = x.dataset.w.split(':'); st[k] = k === 'area' ? +v : v; draw(m); });
      b.querySelectorAll('[data-close]').forEach(x => x.addEventListener('click', () => n.closeModal()));
      b.querySelectorAll('[data-wall]').forEach(x => x.addEventListener('click', () => { M.q = x.dataset.wall || (x.dataset.wk ? KN[x.dataset.wk][1] : ''); M.sp = M.city = ''; M.page = 0; n.closeModal(); }));
      const back = m.querySelector('#mdWb'); if (back) back.hidden = !st.urg;
    };
    n.openModal(`<h3>🧭 أين أذهب؟</h3><div id="mdW"></div><div class="md-ra"><button type="button" class="btn ghost sm" id="mdWb" hidden>↺ البداية</button></div>`, m => {
      m.querySelector('#mdWb').onclick = () => { st = { who: '' }; draw(m); }; draw(m); });
  }
  // «ماذا أفعل الآن؟» + مستندات الموافقة
  function openNow() {
    const g = links('guide'), now = g.find(x => x.tg === 'الآن'), docs = g.find(x => x.tg === 'موافقة'), t = todayRota();
    const block = x => x ? `<div class="md-now"><b>${esc(x.t)}</b><ol>${(x.st || []).map(s => `<li>${esc(s)}</li>`).join('')}</ol></div>` : '';
    N().openModal(`<h3>🚨 ماذا أفعل الآن؟</h3>${t ? `<a class="md-today" href="tel:${digits(t.v)}"><span>🏥</span><div><small>طوارئ اليوم</small><b>${esc(t.t)}</b></div><em>📞 اتصال</em></a>` : ''}${block(now)}${block(docs)}
      <div class="md-ra"><a class="btn" href="tel:123" style="text-decoration:none">🚑 الإسعاف 123</a><a class="btn sec" href="#/medical/info" style="text-decoration:none" data-close>☎️ خطوط الشبكة</a></div>`);
  }
  // ── سجل زياراتي ومصروفاتي: سجل شخصي للعضو فقط (للمتابعة، والملخص السنوي يُحسب على الخادم) ──
  const SERVICES = ['كشف', 'استشارة', 'تحاليل', 'أشعة', 'أدوية', 'أسنان', 'علاج طبيعي', 'عملية', 'إقامة بالمستشفى', 'طوارئ'];
  const MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
  function visitsView() {
    const V = M.vis || {}, it = V.items || [], yrs = V.years || [], n = N().numAr, cy = new Date().getFullYear(), y0 = yrs.find(y => +y.y === cy);
    if (!M.me) return `<div class="md"><div class="md-bar"><button type="button" class="md-back" data-back>→</button><b>زياراتي</b></div><div class="m-empty"><span>🗓️</span><b>السجل متاح لحسابات الأعضاء</b></div></div>`;
    const groups = []; it.forEach(v => { const k = String(v.d).slice(0, 7); let g = groups.find(x => x.k === k); if (!g) groups.push(g = { k, l: [] }); g.l.push(v); });
    return `<div class="md md-vis">
      <div class="md-bar"><button type="button" class="md-back" data-back>→</button><b>زياراتي ومصروفاتي</b><button type="button" class="btn sm" data-visitadd>➕ زيارة</button></div>
      <div class="md-vsum"><div><small>زيارات ${n(cy)}</small><b>${n(y0 ? y0.n : 0)}</b></div><div class="pay"><small>دفعتُ في ${n(cy)}</small><b>${money2(y0 ? y0.a : 0)}</b><em>جنيه</em></div></div>
      ${(() => { const up = it.filter(v => v.nx && dayDiff(v.nx) >= 0).sort((a, b) => String(a.nx).localeCompare(String(b.nx)));
        return up.length ? `<div class="md-h sm">🗓️ مواعيد المتابعة القادمة</div><div class="md-ups">${up.map(v => `<div data-visit="${v.id}"><b>${esc(N().dt ? N().dt(v.nx) : v.nx)}</b><span>${esc(v.pl || '')}${v.w && v.w !== 'أنا' ? ' · لـ ' + esc(v.w) : ''}</span><em>${dayDiff(v.nx) === 0 ? 'اليوم' : dayDiff(v.nx) === 1 ? 'غداً' : 'بعد ' + n(dayDiff(v.nx)) + ' يوم'}</em></div>`).join('')}</div>` : ''; })()}
      ${yrs.filter(y => +y.y !== cy).length ? `<div class="md-chips">${yrs.filter(y => +y.y !== cy).map(y => `<span class="md-chip">${n(y.y)}: ${n(y.n)} زيارة · ${money2(y.a)} جنيه</span>`).join('')}</div>` : ''}
      ${groups.map(g => `<div class="md-h sm">${MONTHS[+g.k.slice(5, 7) - 1]} ${n(g.k.slice(0, 4))}</div><div class="md-vl">${g.l.map(v => `<div class="md-vi" data-visit="${v.id}">
          <span class="md-vd"><b>${n(+String(v.d).slice(8, 10))}</b><small>${MONTHS[+String(v.d).slice(5, 7) - 1].slice(0, 3)}</small></span>
          <span class="md-vb"><b>${esc(v.pl || '—')}</b><small>${esc([v.sv, v.w && v.w !== 'أنا' ? 'لـ ' + v.w : ''].filter(Boolean).join(' · '))}</small>${v.n ? `<small class="nt">${esc(v.n)}</small>` : ''}</span>
          <span class="md-va">${v.a != null ? `<b>${money2(v.a)}</b><small>جنيه</small>` : '<small>—</small>'}</span></div>`).join('')}</div>`).join('')
        || '<div class="m-empty"><span>🗓️</span><b>لم تسجّل زيارات بعد</b><small>سجّل زياراتك الطبية وما دفعته لتعرف مصروفاتك السنوية، ويفيدك ذلك عند طلب أي دعم علاجي</small></div>'}
      <p class="md-foot">🔒 سجل شخصي لا يراه غيرك. المبالغ كما تدوّنها أنت للمتابعة فقط.</p>
    </div>`;
  }
  function openVisit(v, pid) {
    const n = N(), net = netOf(), today = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
    v = v || { d: today, pid, w: 'أنا' };
    const prov = v.pid ? (M.data.items || []).find(x => x.id === +v.pid) : null;
    const names = items().filter(x => x[net]).map(x => title(x));
    const who = ['أنا', ...((M.me || {}).kin || []).map(k => k.n + (k.r ? ' (' + k.r + ')' : ''))];
    n.openModal(`<h3>${v.id ? 'تعديل زيارة' : 'تسجيل زيارة'}</h3><form id="mdV" class="form">
      <label>الجهة الطبية<input name="place" list="mdVL" required value="${esc(prov ? title(prov) : v.pl || '')}" placeholder="اكتب اسم الطبيب أو الجهة" autocomplete="off"></label>
      <datalist id="mdVL">${names.slice(0, 600).map(x => `<option value="${esc(x)}">`).join('')}</datalist>
      <div class="grid2"><label>التاريخ<input name="date" type="date" required max="${today}" value="${esc(v.d || today)}"></label>
        <label>المريض<select name="who">${who.map(w => `<option ${String(v.w || 'أنا') === w || (w.startsWith(v.w + ' (')) ? 'selected' : ''}>${esc(w)}</option>`).join('')}</select></label></div>
      <div class="grid2"><label>الخدمة<input name="service" list="mdVS" value="${esc(v.sv || '')}" placeholder="كشف، تحاليل…"></label><label>ما دفعته (جنيه)<input name="amount" type="number" inputmode="decimal" min="0" step="0.01" value="${esc(v.a ?? '')}"></label></div>
      <datalist id="mdVS">${SERVICES.map(x => `<option value="${x}">`).join('')}</datalist>
      <div class="grid2"><label>موعد المتابعة القادم (اختياري)<input name="next" type="date" min="${today}" value="${esc(v.nx || '')}"></label><label>ملاحظة<input name="note" maxlength="300" value="${esc(v.n || '')}" placeholder="مثال: إعادة التحاليل"></label></div>
      <small class="muted">🔔 نذكّرك بإشعار قبل موعد المتابعة بيوم وفي يومه.</small>
      ${v.id ? '' : '<p class="muted" style="margin:0">💡 «كم سأدفع؟» يحسب لك نسبة تحمّلك قبل الدفع.</p>'}
      <div class="md-ra"><button class="btn">حفظ</button>${v.id ? '<button type="button" class="btn ghost danger" id="mdVDel">حذف</button>' : ''}</div></form>`, m => {
      const d = m.querySelector('#mdVDel'); if (d) d.onclick = async () => { if (!confirm('حذف هذه الزيارة من سجلك؟')) return; await n.call('MED_VISIT_DEL', { id: v.id }); n.closeModal(); M.vis = null; n.rerender(); };
      m.querySelector('#mdV').onsubmit = async e => {
        e.preventDefault(); const f = n.formData(e.target), nm = norm(f.place);
        const hit = (prov && title(prov) === f.place) ? prov : items().find(x => norm(title(x)) === nm);
        const payload = { id: v.id, pid: hit ? hit.id : null, place: hit ? null : f.place, date: f.date, who: String(f.who || '').replace(/\s*\(.*\)$/, ''), service: f.service, amount: f.amount, note: f.note, next: f.next || '' };
        const r = await n.busy(e.submitter || e.target.querySelector('.btn'), () => n.call('MED_VISIT_SAVE', payload)); if (!r.success) return n.toast(r.message, true);
        n.closeModal(); M.vis = null; M.at = 0; n.toast(f.next ? 'سُجّلت الزيارة ✓ وسنذكّرك بموعد المتابعة' : 'سُجّلت الزيارة ✓');
        if (!v.id && hit && M.me && !myRt(hit)) setTimeout(() => openRate(hit), 250); else n.rerender();
      };
    });
  }
  function savedView() {
    const f = M.fav.map(id => (M.data.items || []).find(p => p.id === id)).filter(Boolean);
    return `<div class="md"><div class="md-bar"><a href="#/medical" class="md-back">→</a><b>المحفوظ</b><small>على هذا الجهاز</small></div>
      <div class="md-list">${f.map(p => card(p)).join('') || '<div class="m-empty"><span>⭐</span><b>لم تحفظ جهات بعد</b><small>اضغط ☆ بجوار أي جهة لحفظها هنا</small></div>'}</div></div>`;
  }

  // ── الإدارة: لوحة جودة البيانات والبلاغات والفجوات والتحديث والنشاط ──
  const phonesOf = p => (p.s || []).flatMap(s => s.p || []);
  const badPh = x => { const d = digits(x); return !d || /(\d)\1{6}/.test(d) || (/^01/.test(d) ? !/^01[0125]\d{8}$/.test(d) : !/^(0\d{8,9}|1\d{4}|\d{3,5})$/.test(d)); };
  const QA = [
    ['nonet', '❔ بلا شبكة', 'مخفية عن كل الأعضاء حتى تُحدَّد شبكتها', p => !p.nd && !p.gm],
    ['noph', '📵 بلا هاتف', 'زر الاتصال معطّل للعضو', p => !phonesOf(p).some(x => digits(x))],
    ['badph', '⚠️ رقم مشكوك فيه', 'رقم وهمي أو بطول خاطئ أو نص مكان الرقم', p => phonesOf(p).some(badPh)],
    ['nosch', '🕘 بلا مواعيد', 'العضو لا يعرف متى يذهب', p => !(p.s || []).some(s => s.h && !/^يومياً?$/.test(s.h.trim()))],
    ['unver', '🔎 لم يُتحقق منها', 'تحتاج اتصالاً للتأكد ثم «تم التأكد»', p => !p.vf],
    ['old', '📅 بيانات قديمة', 'تم التأكد منها قبل أكثر من 6 أشهر — اتصل للتأكد مجدداً ثم «تم التأكد»', p => !!p.vf && (Date.now() - Date.parse(p.vf)) / 864e5 > 180]];
  QA.unshift(['lowq', '🚩 تحتاج مراجعة', 'تقييمات منخفضة متكررة أو بلاغات مفتوحة متعددة — راجع الجهة وتواصل معها', p => ((M.adm || {}).quality || []).some(q => q.id === p.id)]);
  const VERQ = ['unver', 'old'];
  const LOGF = { name: 'الاسم', kind: 'النوع', specialty: 'التخصص', rank: 'الدرجة', nd: 'NiceDeer', gm: 'GlobMed', active: 'الظهور', verified_at: 'التأكد', photo_url: 'الصورة',
    logo_url: 'الشعار', about: 'النبذة', services: 'الخدمات', badge: 'الشارة', affiliation: 'التبعية', title: 'العنوان', value: 'الرقم', url: 'الرابط', body: 'الوصف', steps: 'الخطوات', sort: 'الترتيب', tag: 'الشارة', gender: 'الرسم' };
  function adminView() {
    const a = M.adm || {}, all = (M.data.items || []).filter(p => p.on !== false), n = N().numAr;
    const st = k => all.filter(p => p[k]).length, ver = all.filter(p => p.vf).length;
    const issues = Object.fromEntries(QA.map(q => [q[0], all.filter(q[3])]));
    const clean = all.filter(p => !QA.filter(q => ['nonet', 'noph', 'badph', 'nosch'].includes(q[0])).some(q => q[3](p))).length, score = all.length ? Math.round(clean / all.length * 100) : 0;
    const tab = (k, l, c, bad) => `<button type="button" data-mtab="${k}" class="${M.tab === k ? 'on' : ''}">${l}${c ? ` <em class="${bad ? '' : 'g'}">${n(c)}</em>` : ''}</button>`;
    const open = (a.reports || []).filter(r => r.status !== 'تم').length;
    let body = '';
    if (M.tab === 'qa') {
      const g = QA.find(q => q[0] === (M.qa || ((a.quality || []).length ? 'lowq' : 'nonet'))) || QA[0], rows = issues[g[0]], P = N(), pg = P.pgClamp(M.qpage, rows.length), from = pg * P.PG_SIZE;
      body = `<div class="md-qa-chips">${QA.map(q => `<button type="button" data-qa="${q[0]}" class="${q[0] === g[0] ? 'on' : ''}${issues[q[0]].length ? '' : ' ok'}"><b>${n(issues[q[0]].length)}</b><span>${q[1]}</span></button>`).join('')}</div>
        <p class="muted" style="margin:6px 0 10px">${g[2]}.${VERQ.includes(g[0]) ? ' اختر الجهات التي اتصلت بها وتأكدت منها ثم اضغط «تم التأكد».' : ' اضغط ✏️ لإصلاح الجهة مباشرة.'}</p>
        ${VERQ.includes(g[0]) && rows.length ? `<div class="md-ra" style="margin-bottom:8px"><label class="md-chk"><input type="checkbox" data-qaall> تحديد الصفحة</label><button type="button" class="btn sm" data-qaver>✓ تم التأكد للمحدد</button></div>` : ''}
        <div class="md-qt">${rows.slice(from, from + P.PG_SIZE).map(p => `<div class="md-qr">${VERQ.includes(g[0]) ? `<input type="checkbox" data-qack="${p.id}">` : ''}${thumb(p, 36)}
          <a href="#/medical/p/${p.id}"><b>${esc(title(p))}</b><small>${esc(KN[p.k][2])}${place(p) ? ' · ' + esc(place(p)) : ''}${g[0] === 'old' ? ' · آخر تأكد ' + esc(p.vf) : ''}${g[0] === 'lowq' ? ' · <span class="bad">' + esc((a.quality || []).filter(q => q.id === p.id).map(q => q.k === 'low_rating' ? n(q.n) + ' تقييم منخفض' : n(q.n) + ' بلاغ مفتوح').join('، ')) + '</span>' : ''}${g[0] === 'badph' ? ' · <span class="bad">' + esc(phonesOf(p).filter(badPh).join('، ')) + '</span>' : ''}</small></a>
          <span class="md-qn">${p.nd ? '<i class="nd">ND</i>' : ''}${p.gm ? '<i class="gm">GM</i>' : ''}</span><button type="button" class="btn sm sec" data-mdedit="${p.id}">✏️</button></div>`).join('') || '<div class="m-empty"><span>✅</span><b>لا توجد مشكلات من هذا النوع</b></div>'}</div>${P.pagerHTML('mdq', rows.length, pg)}`;
    }
    else if (M.tab === 'imp') body = impView() + `<div class="md-h sm">سجل تحديثات الشبكة</div><div class="tbl-wrap"><table class="tbl"><tr><th>التاريخ</th><th>الشبكة</th><th>الملف</th><th>جديد</th><th>تعديل</th><th>خروج</th><th>بواسطة</th></tr>${(a.imports || []).map(i => `<tr><td>${esc(String(i.at).slice(0, 16).replace('T', ' '))}</td><td>${NETS[i.net][0]}</td><td>${esc(i.file || '')}</td><td>${n(i.a)}</td><td>${n(i.c)}</td><td>${n(i.r)}</td><td>${esc(i.by || '')}</td></tr>`).join('') || '<tr><td colspan="7" class="muted">لا توجد تحديثات بعد.</td></tr>'}</table></div>`;
    else if (M.tab === 'rep') body = (a.reports || []).map(r => `<div class="md-up ${r.status === 'تم' ? 'done' : ''}"><b>${esc(r.name || 'جهة محذوفة')}</b><span>${esc(r.note)}</span><small>${esc(r.by || '')} · ${esc(String(r.at).slice(0, 10))} · ${esc(r.status)}</small>
        <div class="md-ra">${r.pid ? `<a href="#/medical/p/${r.pid}">فتح الجهة</a><button type="button" class="btn sm sec" data-mdedit="${r.pid}">✏️ تعديل</button>` : ''}${r.status !== 'تم' ? `<button type="button" class="btn sm" data-repdone="${r.id}">✓ تمت المعالجة</button>` : ''}</div></div>`).join('') || '<div class="m-empty"><span>📭</span><b>لا توجد بلاغات</b><small>بلاغات الأعضاء عن أخطاء البيانات تظهر هنا</small></div>';
    else if (M.tab === 'miss') {
      const ms = a.misses || [], agg = f => Object.entries(ms.reduce((o, m) => { const k = f(m); if (k) o[k] = (o[k] || 0) + m.n; return o; }, {})).sort((x, y) => y[1] - x[1]);
      const bars = (t, rows) => { const mx = Math.max(1, ...rows.map(r => r[1])); return `<div class="md-dem"><b>${t}</b>${rows.slice(0, 8).map(([k, v]) => `<div><span>${esc(k)}</span><i><s style="width:${Math.max(6, v / mx * 100)}%"></s></i><em>${n(v)}</em></div>`).join('') || '<small class="muted">لا يوجد بعد</small>'}</div>`; };
      const byGroup = agg(m => { const g = CONCEPTS.find(c => c.some(w => (' ' + m.t + ' ').includes(' ' + w + ' ') || (' ' + m.t + ' ').includes(' ال' + w + ' '))); return g ? g[0] : ''; });
      body = `<p class="muted">ما يبحث عنه الأعضاء ولا يجدونه — مؤشر لنقص الشبكة وحجة تفاوض مع الشركتين (بلا أي بيانات شخصية).</p>
      <div class="md-dems">${bars('📍 حسب المدينة', agg(m => m.c || 'غير محددة'))}${bars('🏷️ حسب نوع الجهة', agg(m => m.k ? KN[m.k][1] : ''))}${bars('🩺 حسب التخصص', byGroup)}</div>
      <div class="md-h sm">كلمات البحث</div>
      <div class="md-miss">`; }
    if (M.tab === 'miss') body += `${(a.misses || []).map(m => { const mx = Math.max(...(a.misses || []).map(x => x.n)); return `<div><span>${esc(m.t)}${m.c || m.k ? `<small>${esc([m.k ? KN[m.k][2] : '', m.c].filter(Boolean).join(' · '))}</small>` : ''}</span><i><s style="width:${Math.max(6, m.n / mx * 100)}%"></s></i><b>${n(m.n)}</b><small>${esc(m.at)}</small></div>`; }).join('') || '<div class="m-empty"><span>🔎</span><b>لا يوجد بعد</b></div>'}</div>`;
    else if (M.tab === 'rpt') { const R = M.mrep;
      body = `<div class="md-ra"><label class="md-cl" style="margin:0">الشهر<input type="month" data-mrm value="${esc(M.mrm || new Date().toISOString().slice(0, 7))}"></label>${R ? '<button type="button" class="btn sm" data-mrprint>🖨️ طباعة / PDF للمجلس</button>' : ''}</div>
        ${R ? monthHTML(R, false) : '<div class="spin"></div>'}`; }
    else if (M.tab === 'rt') body = `<p class="muted">آخر تقييمات الأعضاء — أخفِ أي رأي مسيء أو غير لائق (يبقى محفوظاً ويمكن إظهاره).</p><div class="md-rvs">${(a.ratings || []).map(x => `<div class="${x.h ? 'hid' : ''}"><a href="#/medical/p/${x.id}"><b>${esc(x.name)}</b></a> <span class="md-st">${'★'.repeat(x.s)}<i>${'★'.repeat(5 - x.s)}</i></span>${x.h ? '<em class="bad">مخفي</em>' : ''}${x.n ? `<p>${esc(x.n)}</p>` : ''}<small>${N().ppName(x.pp, x.who)} · ${esc(x.at)}</small><button type="button" class="linkbtn" data-admhide="${esc(x.pp)}" data-pid="${x.id}" data-h="${x.h ? 0 : 1}">${x.h ? 'إظهار' : 'إخفاء'}</button></div>`).join('') || '<div class="m-empty"><span>⭐</span><b>لا توجد تقييمات بعد</b></div>'}</div>`;
    else if (M.tab === 'ann') { const cities = [...new Set(all.flatMap(p => (p.s || []).map(s => s.c)).filter(Boolean))].sort((x, y) => x.localeCompare(y, 'ar'));
      body = `<p class="muted">إشعار طبي موجّه لأعضاء مدينة بعينها (من منطقة السكن أو جهة العمل أو المتابعين لها) — مثل افتتاح فرع جديد أو تغيير مهم. يصل كإشعار داخل التطبيق.</p>
      <form id="mdAnn" class="form"><div class="grid2"><label>المدينة<select name="city"><option value="">كل الأعضاء</option>${cities.map(c => `<option>${esc(c)}</option>`).join('')}</select></label>
        <label>الفئة<select name="aud"><option value="all">الجميع</option><option value="emp">العاملون (NiceDeer)</option><option value="ret">أصحاب المعاش (GlobMed)</option></select></label></div>
        <details class="md-campf"><summary>🎯 استهداف حملة توعية (اختياري)</summary><div class="grid2">
          <label>النوع<select name="gender"><option value="">الكل</option><option>ذكر</option><option>أنثى</option></select></label>
          <label>مرض مزمن مسجّل<select name="chronic"><option value="">الكل</option>${['سكر', 'ضغط', 'أمراض القلب', 'ربو/حساسية صدر', 'روماتيزم/مفاصل', 'أورام'].map(c => `<option>${c}</option>`).join('')}</select></label>
          <label>السن من<input name="ageMin" type="number" min="0" max="120" inputmode="numeric"></label><label>إلى<input name="ageMax" type="number" min="0" max="120" inputmode="numeric"></label></div>
          <small class="muted">🔒 تظهر لك أعداد المستهدفين فقط، ولا تُكشف أسماء أو بيانات صحية لأحد. مثال: «تذكير بقياس السكر الدوري» لمرضى السكر، أو «الفحص المبكر» لمن تجاوز 45.</small></details>
        <label>العنوان<input name="title" required maxlength="120" placeholder="مثال: افتتاح فرع جديد لمعامل المختبر في طلخا"></label>
        <label>التفاصيل<textarea name="body" rows="3" maxlength="500"></textarea></label>
        <div class="md-ra"><button class="btn">📣 إرسال</button><small class="muted" data-anncnt>…</small></div></form>
      <div class="md-h sm">الإعلانات السابقة · المتابعون للجديد: ${n(a.watchers || 0)}</div>
      ${(a.announces || []).map(x => `<div class="md-up"><b>${esc(x.t)}</b><small>${esc(x.c || 'كل الأعضاء')} · ${{ all: 'الجميع', emp: 'العاملون', ret: 'المعاش' }[x.aud] || ''}${x.f ? ' · 🎯 ' + esc([x.f.gender, x.f.chronic, x.f.ageMin || x.f.ageMax ? 'سن ' + (x.f.ageMin || '0') + '–' + (x.f.ageMax || '∞') : ''].filter(Boolean).join('، ')) : ''} · وصل ${n(x.n)} عضو · ${esc(String(x.at).slice(0, 10))} · ${esc(x.by || '')}</small></div>`).join('') || '<small class="muted">لا توجد إعلانات بعد.</small>'}`; }
    else if (M.tab === 'log') { const ic = { INSERT: '➕', UPDATE: '✏️', DELETE: '🗑️' };
      body = `<div class="md-log">${(a.log || []).map(l => `<div><i>${ic[l.act] || '•'}</i><span><b>${esc(l.n || '—')}</b><small>${l.e === 'links' ? 'تواصل/طوارئ' : 'جهة'}${(l.f || []).length ? ' · ' + esc(l.f.map(f => LOGF[f] || f).join('، ')) : ''}</small></span><small>${esc(l.by || 'النظام')}<br>${esc(String(l.at).slice(0, 16).replace('T', ' '))}</small></div>`).join('') || '<div class="m-empty"><span>🕘</span><b>لا يوجد نشاط مسجّل بعد</b></div>'}</div>`; }
    return `<div class="md md-adm">
      <div class="md-bar"><button type="button" class="md-back" data-back>→</button><b>إدارة الدليل الطبي</b><button type="button" class="btn sm" data-mdnew="doctor">➕ جهة جديدة</button></div>
      <div class="md-dash">
        <div class="md-score"><svg viewBox="0 0 36 36"><circle cx="18" cy="18" r="15.9" fill="none" stroke="#eee6f7" stroke-width="3.2"/><circle cx="18" cy="18" r="15.9" fill="none" stroke="${score >= 80 ? '#1e8a4c' : score >= 60 ? '#e0a440' : '#c0392b'}" stroke-width="3.2" stroke-dasharray="${score} 100" stroke-linecap="round" transform="rotate(-90 18 18)"/></svg><b>${n(score)}٪</b><small>جودة البيانات</small></div>
        <div class="md-kp"><div><b>${n(all.length)}</b><small>جهة ظاهرة</small></div><div class="nd"><b>${n(st('nd'))}</b><small>NiceDeer</small></div><div class="gm"><b>${n(st('gm'))}</b><small>GlobMed</small></div>
          <div><b>${n(all.filter(p => p.nd && p.gm).length)}</b><small>في الشبكتين</small></div><div class="${ver ? '' : 'warn'}"><b>${n(Math.round(ver / Math.max(1, all.length) * 100))}٪</b><small>تم التأكد منها</small></div><div class="${open ? 'warn' : ''}"><b>${n(open)}</b><small>بلاغات مفتوحة</small></div></div>
      </div>
      ${!links('contact').length ? `<div class="md-warn"><b>☎️ صفحة «التواصل والتطبيقات» فارغة</b><span>أضف أرقام خدمة العملاء وروابط تطبيقي NiceDeer وGlobMed من <a href="#/medical/info">صفحة التواصل</a> — الأعضاء يرونها فارغة الآن.</span></div>` : ''}
      <div class="md-tabs">${tab('qa', '🩺 الجودة', issues.nonet.length + issues.noph.length + issues.badph.length, true)}${tab('rep', '⚠️ البلاغات', open, true)}${tab('miss', '🔎 الفجوات', (a.misses || []).length)}${tab('rpt', '📊 تقرير الشهر')}${tab('rt', '⭐ التقييمات', (a.ratings || []).length)}${tab('ann', '📣 إعلان')}${tab('imp', '⬆️ التحديث')}${tab('log', '🕘 النشاط')}</div>
      <div class="md-tb">${body}</div>
      <div class="md-links"><a href="#/medical/info">📞 إدارة التواصل والتعليمات والطوارئ</a></div>
    </div>`;
  }
  // ── تقرير الرعاية الطبية الشهري للمجلس (إجماليات فقط) ──
  function monthHTML(R, doc) {
    const n = N().numAr, pv = R.providers || {}, rt = R.ratings || {}, rp = R.reports || {}, vs = R.visits || {};
    const kv = rows => doc ? `<table class="ed-tbl"><tbody>${rows.map(([k, v]) => `<tr><td>${k}</td><td class="c"><b>${v}</b></td></tr>`).join('')}</tbody></table>` : `<div class="md-box">${rows.map(([k, v]) => `<div class="md-row"><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</div>`;
    const sec = t => doc ? `<div class="ed-sec">${t}</div>` : `<div class="md-h sm">${t}</div>`;
    const lst = (rows, f, empty) => rows.length ? (doc ? `<table class="ed-tbl"><tbody>${rows.map(r => `<tr>${f(r).map((c, i) => `<td${i ? ' class="c"' : ''}>${c}</td>`).join('')}</tr>`).join('')}</tbody></table>` : `<div class="md-box">${rows.map(r => { const c = f(r); return `<div class="md-row"><dt>${c[0]}</dt><dd>${c.slice(1).join(' · ')}</dd></div>`; }).join('')}</div>`) : `<p class="muted">${empty}</p>`;
    return `${sec('أولاً: الشبكة')}${kv([['جهات ظاهرة للأعضاء', n(pv.active || 0)], ['في NiceDeer / GlobMed', n(pv.nd || 0) + ' / ' + n(pv.gm || 0)], ['تم التأكد من بياناتها', n(pv.verified || 0)], ['بيانات قديمة (> 6 أشهر)', n(pv.stale || 0)], ['جهات أُضيفت هذا الشهر', n(R.added || 0)]])}
      ${sec('ثانياً: رضا الأعضاء')}${kv([['تقييمات هذا الشهر', n(rt.n || 0)], ['متوسط التقييم', rt.avg ? n((+rt.avg).toFixed(2)) + ' من 5' : '—'], ['بلاغات جديدة / عولجت / مفتوحة', n(rp.new || 0) + ' / ' + n(rp.done || 0) + ' / ' + n(rp.open || 0)]])}
      ${sec('الأعلى تقييماً')}${lst(R.top || [], r => [esc(r.name), '★ ' + n((+r.avg).toFixed(1)), n(r.n) + ' تقييم'], 'لا توجد جهات بتقييمين أو أكثر بعد.')}
      ${sec('تحتاج متابعة (تقييم 3 فأقل)')}${lst(R.low || [], r => [esc(r.name), '★ ' + n((+r.avg).toFixed(1)), n(r.n) + ' تقييم'], 'لا توجد جهات منخفضة التقييم ✓')}
      ${sec('ثالثاً: فجوات الشبكة (بحث بلا نتيجة)')}${lst(R.misses || [], r => [esc(r.t), esc(r.c || '—'), n(r.n) + ' مرة'], 'لا توجد عمليات بحث فاشلة هذا الشهر.')}
      ${sec('رابعاً: الاستخدام')}${kv([['زيارات سجّلها الأعضاء', n(vs.n || 0) + ' (' + n(vs.members || 0) + ' عضو)'], ['متابعو الجديد', n(R.watchers || 0)], ['إعلانات وحملات مرسلة', n(R.announces || 0)]])}
      ${sec('توزيع الجهات على المدن')}${lst((R.byCity || []).slice(0, 12), r => [esc(r.c), n(r.n) + ' جهة'], '—')}`;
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
      <div class="grid2"><label>المنطقة<input data-k="ar" value="${esc(s.ar || '')}"></label><label>رابط الموقع على الخريطة<input data-k="m" value="${esc(s.m || '')}" dir="ltr"></label></div>
      <div class="md-days"><span>أيام العمل:</span>${[6, 0, 1, 2, 3, 4, 5].map(d => `<label><input type="checkbox" data-day value="${d}" ${(s.d || []).includes(d) ? 'checked' : ''}>${DAYS[d].replace('ال', '')}</label>`).join('')}<small>فارغ = تُستنتج من نص المواعيد</small></div></fieldset>`;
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
      <div class="md-ra"><button class="btn">حفظ</button>${p.id && M.canDel ? `<button type="button" class="btn danger ghost" id="mdDel">حذف نهائي</button>` : ''}</div></form>`;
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
          sites: [...sites.querySelectorAll('[data-sf]')].map(x => { const o = {}; x.querySelectorAll('[data-k]').forEach(i => o[i.dataset.k] = i.value.trim()); o.p = o.p ? o.p.split(/[،,]/).map(s => s.trim()).filter(Boolean) : []; o.d = [...x.querySelectorAll('[data-day]:checked')].map(c => +c.value); return o; }) };
        const r = await n.busy(e.submitter || e.target.querySelector('.btn'), () => n.call('MED_SAVE', payload));
        if (!r.success) return n.toast(r.message, true);
        n.closeModal(); n.toast('تم الحفظ'); await load(true); M.admAt = 0;
        if ((p && p.id) || location.hash.startsWith('#/medical/admin')) n.rerender(); else location.hash = '#/medical/p/' + r.item.id;
      };
    });
  }
  function linkForm(l, kind) {
    l = l || { k: kind, net: 'all' };
    const K = { contact: 'رقم / رابط / تطبيق', guide: 'تعليمات', emergency: 'رقم طوارئ', update: 'خبر تحديث', rota: 'مناوبة طوارئ (يوم)' };
    return `<h3>${l.id ? 'تعديل' : 'إضافة'} ${K[l.k]}</h3><form id="mdL" class="form">
      <div class="grid2"><label>النوع<select name="kind">${Object.entries(K).map(([k, v]) => `<option value="${k}" ${l.k === k ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
        <label>يخص<select name="net"><option value="all">المنظومتين</option><option value="nd" ${l.net === 'nd' ? 'selected' : ''}>NiceDeer</option><option value="gm" ${l.net === 'gm' ? 'selected' : ''}>GlobMed</option></select></label></div>
      <label>العنوان<input name="title" required value="${esc(l.t || '')}" placeholder="مثال: خدمة العملاء 24 ساعة"></label>
      <div class="grid2"><label>الرقم<input name="value" value="${esc(l.v || '')}" dir="ltr"></label><label>الرابط (صفحة/تطبيق/مستند)<input name="url" value="${esc(l.u || '')}" dir="ltr"></label></div>
      <label>وصف مختصر<textarea name="body" rows="2">${esc(l.b || '')}</textarea></label>
      <label>الخطوات (كل خطوة في سطر)<textarea name="steps" rows="4">${esc((l.st || []).join('\n'))}</textarea></label>
      <div class="grid2"><label>شارة${l.k === 'emergency' ? ' («رئيسي» يظهر في الأرقام الرئيسية)' : ''}<input name="tag" value="${esc(l.tg || '')}"></label>${l.k === 'rota' ? `<label>اليوم<select name="sort">${DAYS.map((d, i) => `<option value="${i}" ${+l.o === i ? 'selected' : ''}>${d}</option>`).join('')}</select></label>` : `<label>الترتيب<input name="sort" type="number" value="${l.o || 0}"></label>`}</div>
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
        n.closeModal(); n.toast('تم الحفظ'); await load(true); M.admAt = 0; n.rerender();
      };
    });
  }

  let missT = null, lastMiss = '';
  function missLog(q) {
    clearTimeout(missT);
    missT = setTimeout(() => {
      if (q === lastMiss || q.length < 3) return; lastMiss = q;
      const nq = ' ' + norm(q) + ' ', cities = [...new Set((M.data.items || []).flatMap(p => (p.s || []).map(s => s.c)).filter(Boolean))];
      const city = cities.find(c => nq.includes(' ' + norm(c) + ' ')) || M.city || '';
      N().call('MED_MISS', { q, kind: parseQuery(q).kind || '', city });
    }, 1500);
  }

  // ── التوجيه والربط ──
  async function route(h) {
    M.hops = (M.hops || 0) + 1;
    const ok = await load(false);
    if (!ok) return '<div class="m-empty"><span>📡</span><b>تعذّر تحميل الدليل</b><small>تأكد من الاتصال بالإنترنت ثم أعد المحاولة</small></div>';
    const parts = ('#' + (h.split('#')[1] || '')).split('/');   // #/medical/<sub>/<arg>[#anchor]
    const sub = parts[2] || '', arg = parts[3] || '';
    if (sub === 'list') return listView(arg || '');
    if (sub === 'search') return listView('');
    if (sub === 'p') { const id = +arg; M.recent = [id, ...M.recent.filter(x => x !== id)].slice(0, 12); LS.set('med:recent', M.recent); return provView(arg); }
    if (sub === 'me') return meView();
    if (sub === 'near') return nearView();
    if (sub === 'cost') return costView();
    if (sub.startsWith('info')) return infoView();
    if (sub === 'saved') return savedView();
    if (sub === 'compare') return compareView();
    if (sub === 'visits') { if (!M.vis && M.me) { const r = await N().call('MED_VISITS', {}); M.vis = r.success ? r : { items: [], years: [] }; } return visitsView(); }
    if (sub === 'admin' && mgr()) {
      if (!M.adm || M.admAt < Date.now() - 30000) { const r = await N().call('MED_ADMIN', {}); M.adm = r.success ? r : {}; M.admAt = Date.now(); }
      return adminView();
    }
    return homeView();
  }
  async function routeWrap(h) { const html = await route(h); return /\/(compare|admin)/.test(h) ? html : html + cmpBar(); }
  const titleOf = h => /\/admin/.test(h) ? 'إدارة الدليل الطبي' : /\/me\b/.test(h) ? 'ملفي الطبي' : /\/visits/.test(h) ? 'زياراتي' : 'الرعاية الطبية';
  function bind(root) {
    const n = N(), on = (sel, fn) => root.querySelectorAll(sel).forEach(el => el.addEventListener('click', e => fn(el, e)));
    const redraw = () => n.rerender();
    const bindCards = box => {
      box.querySelectorAll('[data-mdp]').forEach(c => c.addEventListener('click', e => { if (e.target.closest('[data-stop]')) return; M.site = 0; location.hash = '#/medical/p/' + c.dataset.mdp; }));
      box.querySelectorAll('[data-fav]').forEach(b => b.addEventListener('click', e => { e.stopPropagation(); e.preventDefault(); const id = +b.dataset.fav; M.fav = M.fav.includes(id) ? M.fav.filter(x => x !== id) : [id, ...M.fav]; LS.set('med:fav', M.fav); redraw(); }));
    };
    on('[data-aud]', b => { M.aud = b.dataset.aud; M.page = 0; LS.set('med:aud', M.aud); redraw(); });
    on('[data-back]', () => { if (M.hops > 1) history.back(); else location.hash = '#/medical'; });
    on('[data-ncity]', b => { M.city = b.dataset.ncity; redraw(); });
    on('[data-geo]', b => {
      if (!navigator.geolocation) return n.toast('جهازك لا يدعم تحديد الموقع', true);
      b.disabled = true; b.textContent = '⏳ جارٍ تحديد موقعك…';
      navigator.geolocation.getCurrentPosition(pos => {
        M.geo = [pos.coords.latitude, pos.coords.longitude];
        const cs = [...new Set(items().filter(p => p[netOf()]).flatMap(p => (p.s || []).map(s => s.c)).filter(c => GEO[c]))].sort((a, c) => km(M.geo, GEO[a]) - km(M.geo, GEO[c]));
        if (cs[0]) M.city = cs[0]; redraw();
      }, () => { b.disabled = false; b.textContent = '📍 حدّد موقعي تلقائياً'; n.toast('تعذّر تحديد موقعك — اسمح للتطبيق باستخدام الموقع أو اختر مدينتك', true); }, { enableHighAccuracy: false, timeout: 12000, maximumAge: 600000 });
    });
    on('[data-lcity]', (b, e) => { M.city = b.dataset.lcity; M.sp = ''; M.q = ''; M.page = 0; });
    on('[data-meshare]', async () => {
      const me = M.me || {}, t = ['البطاقة الطبية — ' + (me.name || ''), 'فصيلة الدم: ' + (me.blood || 'غير مسجّلة'), me.chronic ? 'أمراض مزمنة: ' + me.chronic : '', me.ins ? 'رقم التأمين: ' + me.ins : '', me.emer ? 'للطوارئ: ' + me.emer : '', 'الشبكة: ' + NETS[me.st === 'معاش' ? 'gm' : 'nd'][0]].filter(Boolean).join('\n');
      try { if (navigator.share) await navigator.share({ title: 'البطاقة الطبية', text: t }); else { await navigator.clipboard.writeText(t); n.toast('تم نسخ البطاقة الطبية'); } } catch (_) { }
    });
    n.bindPager(root, 'md', pg => { M.page = pg; redraw(); });
    on('[data-open]', () => { M.open = !M.open; M.page = 0; redraw(); });
    on('[data-visitadd]', b => openVisit(null, b.dataset.visitadd ? +b.dataset.visitadd : null));
    on('[data-visit]', b => openVisit(((M.vis || {}).items || []).find(v => v.id === +b.dataset.visit)));
    on('[data-cmp]', b => { const id = +b.dataset.cmp; if (M.cmp.includes(id)) M.cmp = M.cmp.filter(x => x !== id); else { if (M.cmp.length >= 3) M.cmp.shift(); M.cmp.push(id); }
      LS.set('med:cmp', M.cmp); n.toast(M.cmp.includes(id) ? (M.cmp.length > 1 ? 'أُضيفت — اضغط «مقارنة» أسفل الشاشة' : 'أُضيفت — اختر جهة أخرى للمقارنة') : 'أُزيلت من المقارنة'); redraw(); });
    on('[data-cmpdel]', b => { M.cmp = M.cmp.filter(x => x !== +b.dataset.cmpdel); LS.set('med:cmp', M.cmp); redraw(); });
    on('[data-cmpclr]', () => { M.cmp = []; LS.set('med:cmp', M.cmp); if (location.hash.includes('/compare')) location.hash = '#/medical'; else redraw(); });
    on('[data-topsort]', () => { M.top = !M.top; M.page = 0; redraw(); });
    on('[data-top]', () => { M.top = true; M.q = ''; M.sp = M.city = ''; M.page = 0; });
    root.querySelectorAll('[data-rateid] [data-star]').forEach(b => b.addEventListener('click', () => openRate(M.data.items.find(x => x.id === +b.closest('[data-rateid]').dataset.rateid), +b.dataset.star)));
    on('[data-rvw]', b => showReviews(+b.dataset.rvw, b.closest('.md-rate').querySelector('[data-rvbox]')));
    on('[data-now]', () => openNow());
    on('[data-where]', () => openWhere());
    on('[data-copnew]', () => openCopay(null));
    on('[data-copedit]', b => openCopay((M.data.copay || []).find(c => c.id === +b.dataset.copedit)));
    root.querySelectorAll('[data-cs]').forEach(x => x.onchange = () => { M.cs = +x.value; redraw(); });
    root.querySelectorAll('[data-camt]').forEach(x => x.oninput = () => { M.camt = x.value; const net = netOf(), rows = (M.data.copay || []).filter(c => c.net === net);
      const sel = rows.find(c => c.id === M.cs) || rows.find(c => c.s === 'جميع الخدمات') || rows[0]; const box = root.querySelector('[data-cres]'); if (box) box.innerHTML = calcHTML(M.camt, sel); });
    const qr = root.querySelector('#mdQR'); if (qr && n.cardQRInto) n.cardQRInto(qr);
    const ron = root.querySelector('[data-remon]');
    const remSave = async (on, btn) => { const r = await (btn ? n.busy(btn, () => n.call('MED_REMIND_SET', { on, day: +(root.querySelector('[data-remday]') || {}).value || 1, note: (root.querySelector('[data-remnote]') || {}).value || '' }))
        : n.call('MED_REMIND_SET', { on, day: +(root.querySelector('[data-remday]') || {}).value || 1, note: (root.querySelector('[data-remnote]') || {}).value || '' }));
      if (!r.success) return n.toast(r.message, true); M.me = r.me || M.me; n.toast(on ? 'تم ضبط التذكير الشهري ✓' : 'أُوقف التذكير'); redraw(); };
    if (ron) ron.onchange = () => { const b = root.querySelector('.md-rem-b'); if (ron.checked) b.hidden = false; else remSave(false); };
    on('[data-remsave]', b => remSave(true, b));
    const won = root.querySelector('[data-won]');
    const wSave = async (news, rota, btn) => { const city = (root.querySelector('[data-wcity]') || {}).value || myCity();
      const r = await (btn ? n.busy(btn, () => n.call('MED_WATCH_SET', { city, news, rota })) : n.call('MED_WATCH_SET', { city, news, rota }));
      if (!r.success) return n.toast(r.message, true); M.me = r.me || M.me; n.toast(news || rota ? 'تم تفعيل التنبيهات ✓' : 'أُوقفت التنبيهات'); redraw(); };
    if (won) won.onchange = () => { const b = won.closest('.md-watch').querySelector('.md-rem-b'); if (won.checked) b.hidden = false; else wSave(false, false); };
    on('[data-wsave]', b => wSave(!!(root.querySelector('[data-wnews]') || {}).checked, !!(root.querySelector('[data-wrota]') || {}).checked, b));
    on('[data-kinvisit]', b => { const k = M.me.kin[+b.dataset.kinvisit]; openVisit({ d: new Date().toISOString().slice(0, 10), w: k.n }); });
    on('[data-kinshare]', async b => {
      const me = M.me || {}, k = me.kin[+b.dataset.kinshare];
      const t = ['البطاقة الطبية — ' + k.n + (k.r ? ' (' + k.r + ')' : ''), k.age != null ? 'السن: ' + k.age + ' سنة' : '', 'تابع للعضو: ' + (me.name || '') + ' — رقم وظيفي ' + (me.job || ''), me.ins ? 'رقم التأمين: ' + me.ins : '', 'الشبكة: ' + (me.fam ? 'GlobMed — مشترك' : 'غير مشترك في GlobMed'), me.emer ? 'للطوارئ: ' + me.emer : ''].filter(Boolean).join('\n');
      try { if (navigator.share) await navigator.share({ title: 'البطاقة الطبية', text: t }); else { await navigator.clipboard.writeText(t); n.toast('تم نسخ البطاقة'); } } catch (_) { }
    });
    root.querySelectorAll('[data-mdsearch]').forEach(f => {
      const i = f.querySelector('input');
      f.onsubmit = e => { e.preventDefault(); M.q = i.value.trim(); M.sp = M.city = ''; M.page = 0; if (location.hash.startsWith('#/medical/list') || location.hash.startsWith('#/medical/search')) redraw(); else location.hash = '#/medical/search'; };
      if (location.hash.startsWith('#/medical/list') || location.hash.startsWith('#/medical/search')) {
        let t;
        i.oninput = () => {
          clearTimeout(t);
          t = setTimeout(() => {
            M.q = i.value; M.page = 0;
            const res = root.querySelector('[data-mdres]');
            if (!res) return redraw();
            const parts = ('#' + (location.hash.split('#')[1] || '')).split('/');
            const kind = parts[2] === 'list' ? (parts[3] || '') : '';
            const { mine, other, R } = filterList(kind);
            if (M.q.trim() && !mine.length && !other.length) missLog(M.q.trim());
            const cnt = root.querySelector('[data-mdcnt]');
            if (cnt) cnt.textContent = `${n.numAr(mine.length)} نتيجة`;
            res.innerHTML = listBody(mine, other, R);
            bindCards(res); n.bindPager(res, 'md', pg => { M.page = pg; redraw(); });
          }, 180);
        };
      }
    });
    on('[data-sp]', b => { M.sp = b.dataset.sp; M.page = 0; redraw(); });
    on('[data-city]', b => { M.city = b.dataset.city; M.page = 0; redraw(); });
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
    const mrm = root.querySelector('[data-mrm]');
    const mrLoad = async () => { const r = await n.call('MED_MONTH', { month: M.mrm || new Date().toISOString().slice(0, 7) }); M.mrep = r.success ? r.report : null; if (!r.success) n.toast(r.message, true); redraw(); };
    if (mrm) { mrm.onchange = () => { M.mrm = mrm.value; M.mrep = null; mrLoad(); }; if (!M.mrep || M.mrep.month !== (M.mrm || new Date().toISOString().slice(0, 7))) mrLoad(); }
    on('[data-mrprint]', () => { const R = M.mrep, lbl = String(R.month).replace('-', '/');
      n.printDoc(n.erpDoc({ kind: 'تقرير الرعاية الطبية الشهري', code: 'MED-M', refLbl: 'الشهر', refNo: lbl, date: n.todayEg(), ctrl: [['الفترة', String(R.from).replace(/-/g, '/') + ' — ' + String(R.to).replace(/-/g, '/')]],
        title: 'تقرير الرعاية الطبية — ' + lbl, sub: 'إجماليات فقط بلا أي بيانات شخصية', body: monthHTML(R, true), style: 'mod' })); });
    on('[data-qa]', b => { M.qa = b.dataset.qa; M.qpage = 0; redraw(); });
    n.bindPager(root, 'mdq', pg => { M.qpage = pg; redraw(); });
    const qall = root.querySelector('[data-qaall]'); if (qall) qall.onchange = () => root.querySelectorAll('[data-qack]').forEach(c => c.checked = qall.checked);
    on('[data-qaver]', async b => {
      const ids = [...root.querySelectorAll('[data-qack]:checked')].map(c => +c.dataset.qack); if (!ids.length) return n.toast('حدد الجهات التي تأكدت منها أولاً', true);
      const r = await n.busy(b, () => n.call('MED_VERIFY', { ids })); if (!r.success) return n.toast(r.message, true);
      n.toast(`تم اعتماد ${n.numAr(r.n)} جهة «تم التأكد» ✓`); await load(true); M.admAt = 0; redraw(); });
    on('[data-admhide]', async b => { const r = await n.call('MED_RATE_HIDE', { id: +b.dataset.pid, pp: b.dataset.admhide, hide: b.dataset.h === '1' }); if (!r.success) return n.toast(r.message, true); M.admAt = 0; await load(true); redraw(); });
    const af = root.querySelector('#mdAnn');
    if (af) {
      let ut; const cnt = root.querySelector('[data-anncnt]'), upd = async () => { const f = n.formData(af); const r = await n.call('MED_ANNOUNCE', { city: f.city, aud: f.aud, gender: f.gender, chronic: f.chronic, ageMin: f.ageMin, ageMax: f.ageMax, dry: true }); if (cnt) cnt.textContent = r.success ? `سيصل إلى ${n.numAr(r.n)} عضو` : r.message; };
      af.querySelectorAll('select').forEach(x => x.onchange = upd); af.querySelectorAll('[name=ageMin],[name=ageMax]').forEach(x => x.oninput = () => { clearTimeout(ut); ut = setTimeout(upd, 400); }); upd();
      af.onsubmit = async e => { e.preventDefault(); const f = n.formData(af);
        if (!confirm(`إرسال الإعلان «${f.title}» إلى ${f.city || 'كل الأعضاء'}؟`)) return;
        const r = await n.busy(e.submitter || af.querySelector('.btn'), () => n.call('MED_ANNOUNCE', f)); if (!r.success) return n.toast(r.message, true);
        n.toast(`أُرسل الإعلان إلى ${n.numAr(r.n)} عضو ✓`); M.admAt = 0; redraw(); };
    }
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
      n.toast(`تم التحديث: ${r.added} جديد، ${r.changed} تعديل، ${r.removed} خروج`); M.imp = null; M.admAt = 0; M.tab = 'imp'; await load(true); redraw();
    });
    const anchor = location.hash.split('#')[2]; if (anchor) { const el = root.querySelector('#' + anchor); if (el) setTimeout(() => el.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50); }
  }
  window.MED = { route: routeWrap, bind, titleOf, icon };
})();
