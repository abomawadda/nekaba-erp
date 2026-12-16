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
    <div class="alert" style="margin-bottom:10px"><b>${esc(item.name)}</b> ${item.job ? `<span class="m-job-pill" style="margin-inline-start:6px">${esc(item.job)}</span>` : ''}<br><small class="muted">الدرجة الحالية: ${esc(item.grade || '—')}</small></div>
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
            <td><b>${esc(x.name)}</b></td>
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
async function reayatiOpen(key) {
  const R = window.REAYATI || {}, sec = (R.sections || []).find(x => x.key === key);
  if (!sec) return;
  if (!(R.enabled && R.baseUrl)) return toast(`«${sec.title}» — سيتاح بعد ربط المنصة بمنظومة رعايتي.`);
  let url = R.baseUrl.replace(/\/$/, '') + sec.path;
  if (R.mode === 'sso' && typeof R.tokenProvider === 'function') {
    const t = await R.tokenProvider({ call, person: S.me.profile.person }); if (!t) return toast('تعذّر إنشاء رمز الدخول لمنظومة رعايتي.', true);
    url += (url.includes('?') ? '&' : '?') + (R.ssoParam || 'token') + '=' + encodeURIComponent(t);
  }
  if (R.mode === 'iframe') { const w = $('#medFrameWrap'), f = $('#medFrame'); if (w && f) { f.src = url; w.hidden = false; w.scrollIntoView({ behavior: 'smooth' }); return; } }
  open(url, '_blank', 'noopener');
}
function medicalView() {
  const pr = S.me.profile, p = pr.person, fam = pr.family || [], R = window.REAYATI || {};
  const elig = pr.eligibleToday, live = R.enabled && R.baseUrl;
  const cov = fam.reduce((m, f) => (m[f.relation] = (m[f.relation] || 0) + 1, m), {});
  const tiles = (R.sections || []).map(x => `<button type="button" class="qa" data-med="${esc(x.key)}"><span class="qa-ic">${x.icon}</span><b>${esc(x.title)}</b><small>${esc(x.sub || '')}</small>${live ? '' : '<em class="soon">قريباً</em>'}</button>`).join('');
  return `<div class="m-hero med">
      <div class="m-hero-row"><div class="m-av">🩺</div><div style="flex:1"><div class="m-hi">الرعاية الطبية</div><h2>${elig ? 'أنت مشمول بالرعاية' : 'الأهلية غير مؤكدة'}</h2>
        <div class="m-tags"><span class="m-tag ${elig ? 'ok' : ''}">${elig ? '✓ مؤهل' : 'تواصل مع اللجنة'}</span>${p.member_state ? `<span class="m-tag">${esc(p.member_state)}</span>` : ''}<span class="m-tag">${esc(p.union_org || '—')}</span></div></div></div>
    </div>
    <div class="m-sec"><div class="m-sec-hd"><h3>تغطية الأسرة</h3><a href="#/family">إدارة الأسرة</a></div>
      <div class="med-fam"><div><b>${numAr(1 + fam.length)}</b><small>إجمالي المشمولين</small></div><div><b>${numAr(1)}</b><small>العضو</small></div>
        ${Object.entries(cov).map(([k, v]) => `<div><b>${numAr(v)}</b><small>${esc(k)}</small></div>`).join('')}</div>
      ${fam.length ? '' : '<div class="m-empty" style="margin-top:8px"><span>👨‍👩‍👧</span><b>لم تسجّل أفراد أسرتك بعد</b><small>سجّلهم من «أسرتي» لتظهر تغطيتهم هنا</small></div>'}</div>
    <div class="m-sec"><div class="m-sec-hd"><h3>الخدمات الطبية</h3>${live ? '<span class="pill ok">متصل بمنظومة رعايتي</span>' : '<span class="pill">الربط مع منظومة رعايتي قريباً</span>'}</div>
      <div class="qa-grid">${tiles}</div></div>
    ${live && R.mode === 'iframe' ? `<div class="card med-frame-wrap" id="medFrameWrap" hidden><iframe id="medFrame" title="رعايتي" loading="lazy" referrerpolicy="no-referrer"></iframe></div>` : ''}`;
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
      [5, 'الاسم الرباعي', `<b>${esc(p.full_name)}</b>`],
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
      { t: 'الاسم بالقاعدة', v: x => `<b>${esc(x.full_name)}</b>`, raw: x => x.full_name },
      { t: 'الرقم القومي المقدّم', v: x => `<span class="dt">${esc(x.national_id)}</span>`, raw: x => x.national_id },
      { t: 'الموبايل', v: x => `<span class="dt">${esc(x.phone)}</span>`, raw: x => x.phone },
      { t: 'الحالة', v: x => `<span class="pill ${x.status === 'معتمد' ? 'ok' : x.status === 'مرفوض' ? 'bad' : 'warn'}">${esc(x.status)}</span>`, raw: x => x.status },
      { t: 'إجراء', v: x => x.status === 'معلّق' ? `<div class="row" style="gap:4px"><button class="btn sm ok" data-actvok="${x.id}">✓ اعتماد وتفعيل</button><button class="btn sm bad" data-actvno="${x.id}">✕ رفض</button></div>` : esc(x.notes || '—'), raw: () => '' },
    ], items, { title: '📋 سجل طلبات التفعيل', file: 'activation-requests', empty: 'لا توجد طلبات تفعيل معلّقة 👌' })}`;
}
