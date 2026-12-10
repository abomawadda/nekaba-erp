// ───────── حضور الرحلات: المشرف يمسح QR بطاقة العضو ⇒ حضور حجزه، كشف الغائبين، وكشف حضور تلقائي ─────────
// الخادم: ACT_ATT_MINE / ACT_ATT_SHEET / ACT_ATT_SCAN / ACT_ATT_MARK / ACT_ATT_CLOSE (migration 193).
const attD = s => !s ? '' : /^\d{4}-\d\d-\d\d$/.test(s) ? s.replace(/-/g, '/') : ymd(new Date(s));
const attT = s => s ? hm12(new Date(s)) : '';
const attMyPid = () => S.me && S.me.profile && S.me.profile.person ? S.me.profile.person.id : null;
const attIsSup = a => !!a && (a.supervisors || []).some(s => s.person_id === attMyPid());
// بطاقة في صفحة الرحلة لمشرفها (أو لمسئول الأنشطة)
function supCheckinCard(a) {
  if (!a || ['ملغى', 'مسودة'].includes(a.status) || !(attIsSup(a) || (isStaff() && can('activities.manage')))) return '';
  return `<a class="card att-cta" href="#/checkin/${a.id}"><span>📷</span><div><b>تسجيل حضور الرحلة</b><small>${attIsSup(a) ? 'أنت مشرف الرحلة دي — ' : ''}امسح بطاقة كل عضو عند الركوب</small></div><i>‹</i></a>`;
}
// بطاقة رئيسية العضو: الرحلات التي يشرف عليها (من اليوم −3 أيام فما بعد)
function supHomeCard() {
  const L = S.homeSup || []; if (!L.length) return '';
  return `<div class="m-sec"><div class="m-sec-hd"><h3>🧑‍✈️ رحلات بتشرف عليها</h3></div>
    ${L.map(t => `<a class="m-note att-note" href="#/checkin/${t.id}"><span>📷</span><div><b>${esc(t.title)}</b><small>${attD(t.start_date)} · حضر ${numAr(t.present)} من ${numAr(t.people)}${t.rollClosedAt ? ' · التفقد مقفول' : ''}</small></div><i>‹</i></a>`).join('')}</div>`;
}

function checkinView() {
  const r = S.att || {}, a = r.activity || {}, sm = r.summary || {}, F = S.attF || 'all', q = (S.attQ || '').trim();
  const st = b => { const p = b.people || []; return p.every(x => x.attended === true) ? 'in' : p.some(x => x.attended === true) ? 'part' : p.some(x => x.attended === false) ? 'out' : 'wait'; };
  const items = (r.items || []).filter(b => (F === 'all' || (F === 'in' ? ['in', 'part'].includes(st(b)) : st(b) === F)) && (!q || (b.name + ' ' + b.jobId).includes(q)));
  const cnt = f => (r.items || []).filter(b => f === 'in' ? ['in', 'part'].includes(st(b)) : st(b) === f).length;
  const pct = sm.people ? Math.round(sm.present * 100 / sm.people) : 0;
  const chip = (k, l, n) => `<button class="att-chip ${F === k ? 'on' : ''}" data-attf="${k}">${l}${n != null ? ` <b>${numAr(n)}</b>` : ''}</button>`;
  const closed = !!a.rollClosedAt;
  return `<div class="card att-hd"><div class="att-ttl"><small>${attD(a.start_date)}${a.location ? ' · ' + esc(a.location) : ''}</small><h2>${esc(a.title || '')}</h2></div>
      <div class="att-ring" style="--p:${pct}"><b>${numAr(pct)}٪</b><small>حضور</small></div>
      <div class="att-kpis"><div><b>${numAr(sm.present || 0)}</b><small>حاضر</small></div><div class="w"><b>${numAr(sm.pending || 0)}</b><small>لسه</small></div><div class="x"><b>${numAr(sm.absent || 0)}</b><small>غائب</small></div><div><b>${numAr(sm.people || 0)}</b><small>الإجمالي</small></div></div>
      ${closed ? `<div class="alert ok" style="margin:10px 0 0">🔒 التفقد مقفول ${attD(a.rollClosedAt)} ${attT(a.rollClosedAt)} — من لم يُسجَّل اعتُبر غائباً</div>` : ''}
      <div class="att-acts">${closed ? '' : '<button class="btn att-scan" data-act="attScan">📷 امسح بطاقة العضو</button>'}
        <form id="attJob" class="att-job"><input class="input" name="code" inputmode="numeric" placeholder="أو اكتب الرقم الوظيفي" autocomplete="off"><button class="btn sec" type="submit">تسجيل</button></form></div>
      <div class="att-tools"><button class="btn sm sec" data-act="attPrint">🖨️ كشف الحضور</button><button class="btn sm sec" data-act="attAbsent">📋 الغائبين</button>
        ${closed ? '' : '<button class="btn sm bad" data-act="attClose">🔒 إقفال التفقد</button>'}</div></div>
    <div class="card"><div class="att-chips">${chip('all', 'الكل', (r.items || []).length)}${chip('wait', 'لسه', cnt('wait'))}${chip('in', 'حضر', cnt('in'))}${chip('out', 'غائب', cnt('out'))}</div>
      <input class="input" id="attQ" placeholder="بحث بالاسم أو الوظيفي" value="${esc(S.attQ || '')}" style="margin:8px 0">
      <div class="att-list">${items.map(b => `<div class="att-bk ${st(b)}"><div class="att-bk-h"><div><b>${esc(b.name || '—')}</b><small><span dir="ltr">${esc(b.jobId || '')}</span>${b.status !== 'مؤكد' ? ` · <em class="warn">${esc(b.status)}</em>` : ''}${+b.due > 0.01 ? ` · <em class="bad">متبقٍ ${money(b.due)} ج</em>` : ''}</small></div>
          ${b.phone ? `<a class="btn sm sec" href="tel:${esc(b.phone)}" title="اتصال">📞</a>` : ''}</div>
        ${(b.people || []).map(p => `<div class="att-p"><span class="att-p-n">${esc(p.name || p.relation)}<small>${esc(p.relation || '')}${p.seat ? ' · كرسي ' + numAr(p.seat) : ''}${p.at ? ' · ' + attT(p.at) : ''}</small></span>
          <span class="att-tg"><button class="${p.attended === true ? 'on in' : ''}" data-attm="${b.bookingId}|${p.seq}|true" title="حاضر">✓</button><button class="${p.attended === false ? 'on out' : ''}" data-attm="${b.bookingId}|${p.seq}|false" title="غائب">✗</button></span></div>`).join('')}</div>`).join('')
        || '<div class="empty">لا يوجد</div>'}</div></div>`;
}

async function attLoad() { const r = await call('ACT_ATT_SHEET', { activityId: S.attId }); if (r.success) S.att = r; return r; }

// ── الماسح: BarcodeDetector إن وُجد (أندرويد/كروم)، وإلا jsQR (الآيفون) يُحمَّل عند الحاجة فقط ──
let attStream = null, attTimer = 0, attBusy = false, attLast = '';
function attLoadJsQR() {
  if (window.jsQR) return Promise.resolve();
  return new Promise((ok, bad) => { const s = document.createElement('script'); s.src = '/js/vendor/jsQR-1.4.0.min.js'; s.onload = ok; s.onerror = bad; document.head.appendChild(s); });
}
function attStop() { clearInterval(attTimer); attTimer = 0; if (attStream) attStream.getTracks().forEach(t => t.stop()); attStream = null; }
async function attOpenScanner() {
  openModal(`<h3>📷 امسح QR بطاقة العضو</h3><div class="att-cam"><video id="attV" playsinline muted></video><i class="att-frame"></i></div>
    <div id="attRes" class="att-res"><small class="muted">وجّه الكاميرا لرمز QR في بطاقة العضو الرقمية أو المطبوعة</small></div>
    <div class="acts"><button class="btn sec" type="button" data-close>إنهاء المسح</button></div>`, () => {
    $('#modal [data-close]').onclick = () => { attStop(); closeModal(); render(); };
  });
  const v = $('#attV');
  try { attStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false }); }
  catch (_) { $('#attRes').innerHTML = '<div class="alert bad">تعذّر فتح الكاميرا — اسمح للمتصفح باستخدامها، أو اكتب الرقم الوظيفي</div>'; return; }
  v.srcObject = attStream; await v.play().catch(() => {});
  let detect;
  if ('BarcodeDetector' in window) { const bd = new window.BarcodeDetector({ formats: ['qr_code'] }); detect = async () => { const c = await bd.detect(v); return c[0] && c[0].rawValue; }; }
  else {
    try { await attLoadJsQR(); } catch (_) { $('#attRes').innerHTML = '<div class="alert bad">تعذّر تحميل قارئ QR — اكتب الرقم الوظيفي</div>'; return; }
    const cv = document.createElement('canvas'), cx = cv.getContext('2d', { willReadFrequently: true });
    detect = async () => { if (!v.videoWidth) return null; const w = Math.min(640, v.videoWidth), h = Math.round(v.videoHeight * w / v.videoWidth); cv.width = w; cv.height = h; cx.drawImage(v, 0, 0, w, h);
      const r = window.jsQR(cx.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: 'dontInvert' }); return r && r.data; };
  }
  attTimer = setInterval(async () => {
    if (attBusy || !attStream) return;
    let code; try { code = await detect(); } catch (_) { return; }
    if (!code || code === attLast) return;
    attLast = code; setTimeout(() => { if (attLast === code) attLast = ''; }, 4000);   // نفس البطاقة لا تُقرأ مرتين متتاليتين
    attBusy = true; try { await attSubmit(code, true); } finally { attBusy = false; }
  }, 350);
}
async function attSubmit(code, inScanner) {
  const r = await call('ACT_ATT_SCAN', { activityId: S.attId, code });
  const box = inScanner ? $('#attRes') : null;
  try { navigator.vibrate && navigator.vibrate(r.success && !r.already ? 120 : [60, 60, 60]); } catch (_) {}
  const msg = !r.success ? `<div class="alert bad">✗ ${esc(r.message)}</div>`
    : r.already ? `<div class="alert warn">↺ <b>${esc(r.name)}</b> اتسجّل حضوره قبل كده${r.at ? ' الساعة ' + attT(r.at) : ''}</div>`
    : `<div class="alert ok">✓ <b>${esc(r.name)}</b> — حضر${(r.people || []).length > 1 ? ` (${numAr(r.people.length)} أفراد: ${r.people.map(p => esc((p.name || '').split(' ')[0] || p.relation)).join('، ')})` : ''}${r.status !== 'مؤكد' ? ` · <b>${esc(r.status)}</b>` : ''}</div>`;
  if (box) box.innerHTML = msg; else toast(r.success ? (r.already ? 'متسجّل قبل كده: ' + r.name : '✓ حضر: ' + r.name) : r.message, !r.success);
  if (r.success) { await attLoad(); if (!inScanner) render(); }
  return r;
}

function attSheetHTML(onlyAbsent) {
  const r = S.att || {}, a = r.activity || {}, sm = r.summary || {};
  const th = x => `<thead><tr>${x.map(c => `<th${c[1] ? ` class="c" style="width:${c[1]}"` : ''}>${c[0]}</th>`).join('')}</tr></thead>`;
  const rows = []; (r.items || []).forEach(b => (b.people || []).forEach(p => rows.push({ b, p })));
  const list = onlyAbsent ? rows.filter(x => x.p.attended !== true) : rows;
  const stTxt = p => p.attended === true ? 'حاضر' : p.attended === false ? 'غائب' : 'لم يُسجَّل';
  const body = `<div class="ed-kpi4"><div class="ed-kpi"><small>المسجّلون</small><b>${numAr(sm.people || 0)}</b></div><div class="ed-kpi green"><small>حاضر</small><b>${numAr(sm.present || 0)}</b></div>
      <div class="ed-kpi rose"><small>غائب</small><b>${numAr(sm.absent || 0)}</b></div><div class="ed-kpi amber"><small>لم يُسجَّل</small><b>${numAr(sm.pending || 0)}</b></div></div>
    <table class="ed-tbl">${th([['م', '30px'], ['الوظيفي', '70px'], ['صاحب الحجز'], ['الفرد'], ['الصلة', '70px'], ['كرسي', '44px'], ['الحالة', '70px'], ['الوقت', '64px'], ...(onlyAbsent ? [['الهاتف', '96px']] : [])])}
    <tbody>${list.map((x, i) => `<tr><td class="c">${numAr(i + 1)}</td><td class="c"><b dir="ltr">${esc(x.b.jobId || '')}</b></td><td class="nm"><b>${esc(x.b.name || '')}</b></td>
      <td>${esc(x.p.name || '')}</td><td class="c">${esc(x.p.relation || '')}</td><td class="c">${x.p.seat ? numAr(x.p.seat) : '—'}</td><td class="c"><b>${stTxt(x.p)}</b></td>
      <td class="c">${x.p.at ? attT(x.p.at) : '—'}</td>${onlyAbsent ? `<td class="c" dir="ltr">${esc(x.b.phone || '')}</td>` : ''}</tr>`).join('') || `<tr><td colspan="${onlyAbsent ? 9 : 8}" class="c">لا يوجد</td></tr>`}</tbody></table>`;
  const sup = (a.supervisors || []).join('، ');
  return erpDoc({ kind: 'كشف حضور', code: 'ATT', refLbl: 'النشاط', refNo: a.code || 'رحلة', date: todayEg(),
    ctrl: [['تاريخ الرحلة', a.start_date || '—'], ['التفقد', a.rollClosedAt ? 'مقفول' : 'مفتوح']],
    title: (onlyAbsent ? 'كشف الغائبين — ' : 'كشف حضور — ') + esc(a.title || ''), sub: esc(a.location || ''), body,
    status: `${numAr(sm.present || 0)} حاضر من ${numAr(sm.people || 0)}`, statusCls: 'ok', style: 'mod',
    sigCols: s => [['مشرف الرحلة', sup], ['رئيس اللجنة النقابية', s.chair]] });
}

function bindCheckin() {
  if (!location.hash.startsWith('#/checkin/')) return;
  const app = $('#app');
  app.querySelectorAll('[data-attf]').forEach(b => b.onclick = () => { S.attF = b.dataset.attf; render(); });
  const qi = $('#attQ'); if (qi) qi.oninput = () => { S.attQ = qi.value; clearTimeout(qi._t); qi._t = setTimeout(() => { S.quiet = 1; render().finally(() => { S.quiet = 0; const n = $('#attQ'); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }); }, 300); };
  const f = $('#attJob'); if (f) f.onsubmit = async e => { e.preventDefault(); const c = toEnDigits(f.code.value.trim()); if (!c) return; await busy(f.querySelector('button'), () => attSubmit(c, false)); };
  app.querySelectorAll('[data-attm]').forEach(b => b.onclick = async () => {
    const [bookingId, seq, v] = b.dataset.attm.split('|'), cur = b.classList.contains('on');
    const r = await busy(b, () => call('ACT_ATT_MARK', { activityId: S.attId, bookingId, seq: +seq, attended: cur ? null : v === 'true' }));
    if (!r.success) return toast(r.message, true); await attLoad(); S.quiet = 1; render().finally(() => { S.quiet = 0; });
  });
  const on = (k, fn) => app.querySelectorAll(`[data-act=${k}]`).forEach(b => b.onclick = () => fn(b));
  on('attScan', () => { if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return toast('الكاميرا غير متاحة في المتصفح ده — اكتب الرقم الوظيفي', true); attOpenScanner(); });
  on('attPrint', () => printDoc(attSheetHTML(false)));
  on('attAbsent', () => printDoc(attSheetHTML(true)));
  on('attClose', async b => {
    const sm = (S.att || {}).summary || {};
    const ok = await uiConfirm({ title: 'إقفال التفقد', msg: `${numAr(sm.pending || 0)} فرد لسه ما اتسجّلش — هيتسجّلوا «غائب». الغائب لا يُحتسب له دعم الرحلة عند إقفال النشاط. متأكد؟`, tone: 'warn', okText: 'إقفال التفقد' });
    if (!ok) return;
    const r = await busy(b, () => call('ACT_ATT_CLOSE', { activityId: S.attId })); if (!r.success) return toast(r.message, true);
    S.att = r; toast(`اتقفل التفقد ✓ ${numAr(r.absent)} غائب`); render();
  });
}
