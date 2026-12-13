// ───────── الإدارة ─────────
const birthFromNid = nid => {
  const m = String(nid || '').trim().match(/^([23])(\d{2})(\d{2})(\d{2})\d{7}$/);
  if (!m) return '';
  const yr = (m[1] === '2' ? 1900 : 2000) + (+m[2]);
  return `${yr}-${m[3]}-${m[4]}`;
};
// سن وتاريخ المعاش القانوني وفقاً للمادة 41 من قانون التأمينات الاجتماعية والمعاشات رقم 148 لسنة 2019
const law148Retire = birth => {
  const m = String(birth || '').trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return null;
  const bd = `${m[1]}-${m[2]}-${m[3]}`;
  const age = bd < '1972-07-01' ? 60
    : bd < '1973-07-01' ? 61
    : bd < '1974-07-01' ? 62
    : bd < '1975-07-01' ? 63
    : bd < '1976-07-01' ? 64
    : 65;
  return { date: `${(+m[1]) + age}-${m[2]}-${m[3]}`, age };
};
const legalRetireInfo = x => {
  const bd = (x && x.birth_date) || birthFromNid(x && x.national_id);
  const r = law148Retire(bd);
  if (r) return r;
  return (x && x.retirement_date) ? { date: x.retirement_date, age: null } : null;
};
const exactAgeAr = birth => {
  const m = String(birth || '').trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return '';
  const [ty, tm, td] = todayEg().split('-').map(Number);
  let y = ty - (+m[1]), mo = tm - (+m[2]);
  if (td < (+m[3])) mo--;
  if (mo < 0) { y--; mo += 12; }
  if (y < 0) return '';
  return `${numAr(y)} سنة${mo ? ` و${numAr(mo)} شهر` : ''}`;
};
// ── ما عدّله العضو بنفسه (رابط التحديث أو تطبيقه) — مميَّز للإدارة عند المراجعة ──
// ───────── جودة ملفات الأعضاء (المرحلة 5) ─────────

// ───────── المجلس (الحوكمة) ─────────
// ───────── إدارة العملية الانتخابية ─────────

// ───────── المحرك المؤسسي الموحّد للمستندات والسندات والتقارير الرسمية (ERP Document Engine) ─────────
function tafqeetInt(n) {
  n = Math.floor(Math.abs(n));
  if (!n) return '';
  const ones = ['', 'واحد', 'اثنان', 'ثلاثة', 'أربعة', 'خمسة', 'ستة', 'سبعة', 'ثمانية', 'تسعة', 'عشرة',
    'أحد عشر', 'اثنا عشر', 'ثلاثة عشر', 'أربعة عشر', 'خمسة عشر', 'ستة عشر', 'سبعة عشر', 'ثمانية عشر', 'تسعة عشر'];
  const tens = ['', '', 'عشرون', 'ثلاثون', 'أربعون', 'خمسون', 'ستون', 'سبعون', 'ثمانون', 'تسعون'];
  const hunds = ['', 'مائة', 'مائتان', 'ثلاثمائة', 'أربعمائة', 'خمسمائة', 'ستمائة', 'سبعمائة', 'ثمانمائة', 'تسعمائة'];
  const sub1000 = x => {
    const p = [], h = Math.floor(x / 100), r = x % 100;
    if (h) p.push(hunds[h]);
    if (r > 0 && r < 20) p.push(ones[r]);
    else if (r >= 20) { const o = r % 10, t = Math.floor(r / 10); p.push(o ? ones[o] + ' و' + tens[t] : tens[t]); }
    return p.join(' و');
  };
  const parts = [], mil = Math.floor(n / 1e6), th = Math.floor((n % 1e6) / 1e3), rem = n % 1e3;
  if (mil === 1) parts.push('مليون');
  else if (mil === 2) parts.push('مليونان');
  else if (mil >= 3 && mil <= 10) parts.push(sub1000(mil) + ' ملايين');
  else if (mil > 10) parts.push(sub1000(mil) + ' مليوناً');
  if (th === 1) parts.push('ألف');
  else if (th === 2) parts.push('ألفان');
  else if (th >= 3 && th <= 10) parts.push(sub1000(th) + ' آلاف');
  else if (th > 10) parts.push(sub1000(th) + ' ألفاً');
  if (rem > 0) parts.push(sub1000(rem));
  return parts.join(' و');
}
function tafqeet(amount) {
  const v = Math.abs(+(amount || 0)), egp = Math.floor(v + 1e-6), pt = Math.round((v - egp) * 100);
  if (!egp && !pt) return 'صفر جنيه مصري لا غير';
  const unit = (n, pl, acc, sg) => { const r = n % 100; return r >= 3 && r <= 10 ? pl : r >= 11 ? acc : sg; };
  const parts = [];
  if (egp > 0) parts.push(tafqeetInt(egp) + ' ' + unit(egp, 'جنيهات مصرية', 'جنيهاً مصرياً', 'جنيه مصري'));
  if (pt > 0) parts.push(tafqeetInt(pt) + ' ' + unit(pt, 'قروش', 'قرشاً', 'قرش'));
  return 'فقط وقدره ' + parts.join(' و') + ' لا غير';
}
function getOfficialSigs(sigs) {
  if (sigs && (sigs.treasurer || sigs.secretary || sigs.chair)) return sigs;
  if (S.gov && S.gov.signatories) return S.gov.signatories;
  const seats = boardOnDate();
  const byRole = r => (seats.find(s => s.role === r) || {}).full_name || '';
  return { treasurer: byRole('أمين الصندوق'), secretary: byRole('الأمين العام'), chair: byRole('رئيس المجلس') };
}
function edSigs(customCols, refCode = '', sigsObj = null) {
  const s = getOfficialSigs(sigsObj);
  const cols = customCols || [
    ['أمين الصندوق', s.treasurer],
    ['رئيس اللجنة النقابية', s.chair],
  ];
  const stampTime = new Date().toISOString().slice(0, 16).replace('T', ' ');
  return `<div class="ed-foot">
    <div class="ed-sigs" style="grid-template-columns:repeat(${cols.length},1fr)">
      ${cols.map(([role, name]) => `<div class="ed-sig"><div class="ed-sig-hd">${esc(role)}</div>
        <div class="ed-sig-bd"><div class="ed-sig-nm" data-sigrole="${esc(role)}">${esc(name || '')}</div><div class="ed-sig-ln">التوقيع: ........................</div></div></div>`).join('')}
    </div>
    <div class="ed-sealrow">
      <span>مستند رسمي صادر آلياً من منظومة النقابة (ERP)${refCode ? ' · مرجع: <b>' + esc(refCode) + '</b>' : ''}</span>
      <span class="ed-seal">خاتم اللجنة النقابية المعتمد</span>
      <span>تاريخ الطباعة: ${stampTime}</span>
    </div></div>`;
}
const edMoney = (amt, lbl = 'المبلغ الإجمالي') => `<div class="ed-moneybox">
  <div class="ed-mnum"><small>${esc(plain(lbl))}</small><b>${money(amt)} ج.م</b></div>
  <div class="ed-mwords"><small>المبلغ بالحروف العربية (التفقيط المعتمد)</small><b>${esc(tafqeet(amt))}</b></div></div>`;
const edGrid = cells => `<div class="ed-grid">${cells.map(([sp, lbl, val]) =>
  `<div class="ed-f s${sp}"><span class="ed-fl">${esc(plain(lbl))}</span><div class="ed-fv">${val || '—'}</div></div>`).join('')}</div>`;

function erpDoc(o) {
  const refNo = String(o.refNo || '—'), docDate = o.date || todayEg();
  const qrPayload = o.qrData || `NEKABA-ERP|${o.code || 'DOC'}|${encodeURI(refNo).slice(0, 48)}|${docDate}`;
  const ctrlRows = [[o.refLbl || 'رقم المستند', refNo], ['التاريخ', docDate], ...(o.ctrl || [])];
  const sigCols = o.sigCols ? o.sigCols(getOfficialSigs(o.sigs)) : null;
  // نمطان: (أ) كلاسيكي بإطار مزدوج للمستندات الرسمية القصيرة · (ب) حديث مسطّح للكشوف والتقارير الطويلة
  const style = o.style || (((o.body || '').match(/<tr/g) || []).length > 14 ? 'mod' : 'cls');
  return `<div class="erp-doc ed-${style}${o.compact ? ' compact-a4' : ''}" data-doctitle="${esc(plain(o.title))}">
    <div class="ed-crown"></div>${style === 'cls' ? '<i class="ed-cn c1"></i><i class="ed-cn c2"></i><i class="ed-cn c3"></i><i class="ed-cn c4"></i>' : ''}
    <div class="ed-inner">
      <img class="ed-wm" src="img/logo-union.png" alt="">
      <div class="ed-body">
        <div class="ed-mast">
          <div class="ed-org">
            <div class="ed-sub">${ORG_HEAD}</div>
            <div class="ed-name">${ORG_COMMITTEE}</div>
            <div class="ed-org-qr">
              <div class="ed-qr" data-dqr="${esc(qrPayload)}"></div>
              <div class="ed-org-qr-t"><b>توثيق إلكتروني</b><span>امسح الرمز للتحقق</span></div>
            </div>
          </div>
          <div class="ed-crest">
            <div class="ed-crest-ring"><img src="img/logo-union.png" alt=""></div>
            <span class="ed-kind">${esc(plain(o.kind || 'مستند رسمي معتمد'))}</span>
          </div>
          <div class="ed-ctrl">
            <div class="ed-ctrl-rows">${ctrlRows.map(([k, v]) => { const pv = fmtDate(plain(v || '—')); const isCode = /^[\d/\-A-Z]+$/i.test(pv) && /\d/.test(pv); return `<div class="ed-ctrl-r"><span>${esc(plain(k))}</span><b${isCode ? ' class="dt" dir="ltr"' : ''}>${esc(pv)}</b></div>`; }).join('')}</div>
          </div>
        </div>
        <div class="ed-banner">
          <div><h1>${o.title}</h1>${o.sub ? `<small>${o.sub}</small>` : ''}</div>
          ${o.status ? `<span class="ed-st ${o.statusCls || ''}">${esc(plain(o.status))}</span>` : ''}
        </div>
        ${o.body || ''}
        ${edSigs(sigCols, refNo, o.sigs)}
      </div>
    </div></div>`;
}

