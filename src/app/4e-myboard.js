// ───────── وحدة «مجلس الإدارة» لعضو المجلس في تطبيق العضو (BOARD_ME، migration 238) ─────────
// تظهر تلقائياً لصاحب مقعد قائم اليوم (profile.boardRoleToday) بلا أي صلاحية إدارية — قراءة فقط،
// عدا تحديث حالة تنفيذ القرارات المكلّف بها العضو نفسه (BOARD_DEC_EXEC).
const isBoardToday = () => !!(S.me && S.me.profile && S.me.profile.boardRoleToday);
const MB_TABS = [['', '🪪', 'مقعدي'], ['board', '👥', 'المجلس'], ['meetings', '🗓️', 'الاجتماعات'], ['decisions', '⚖️', 'القرارات'], ['money', '💰', 'مستحقاتي'], ['elections', '🗳️', 'الانتخابات']];
const MB_ATT = { 'حاضر': ['ok', '✓ حاضر'], 'غائب': ['bad', '✗ غائب'], 'غائب بعذر': ['warn', '⏸ بعذر'] };
const MB_EX = { 'منفّذ': 'ok', 'قيد التنفيذ': 'warn', 'لم يبدأ': 'bad', 'لا يتطلب تنفيذ': '' };
const MB_ROLE_IC = { 'رئيس المجلس': '⭐', 'الأمين العام': '📜', 'أمين الصندوق': '💰' };
// كالـ kv لكن القيمة HTML جاهز (مُهرَّب مسبقاً)
const mbKv = (k, v) => `<div class="kv"><span>${esc(k)}</span><span>${v || '<span class="muted">—</span>'}</span></div>`;
const mbD = s => s ? dt(String(s).slice(0, 10)) : '—';
const mbToday = () => todayEg();
function mbStats(r) {
  const mine = (r.meetings || []).filter(m => m.status === 'منعقد' && m.mine);
  const pr = mine.filter(m => m.mine === 'حاضر').length;
  return { held: mine.length, pr, ex: mine.filter(m => m.mine === 'غائب بعذر').length, ab: mine.filter(m => m.mine === 'غائب').length,
    rate: mine.length ? Math.round(100 * pr / mine.length) : 0 };
}
const mbNext = r => (r.meetings || []).filter(m => m.status === 'مجدول' && String(m.date) >= mbToday()).sort((a, b) => String(a.date).localeCompare(String(b.date)))[0];
const mbLate = r => (r.meetings || []).filter(m => m.status === 'مجدول' && String(m.date) < mbToday());


function myBoardView(tab) {
  const data = S.myBoard || {};
  const r = can('users.manage') ? data : { ...data, meetings: (data.meetings || []).filter(m => m.status !== 'بانتظار التأكيد') };
  const seat = r.seat || {}, t = r.term || {}, st = mbStats(r), nx = mbNext(r);
  const mineDec = (r.decisions || []).filter(d => d.mine && !['منفّذ', 'لا يتطلب تنفيذ'].includes(d.exec_status));
  const pending = +((S.homeBv || {}).pending || 0);
  const hero = `<div class="card mb-hero"><div class="mb-hd"><span class="mb-ic">${MB_ROLE_IC[seat.role] || '🏛️'}</span>
      <div><b>${esc(seat.role || '')}</b><small>${esc(t.title || '')}</small></div></div>
    <div class="mb-kpis">
      <a href="#/myboard/meetings"><b>${numAr(st.rate)}%</b><small>نسبة حضوري</small></a>
      <a href="#/myboard/decisions"><b>${numAr(mineDec.length)}</b><small>قرارات مكلّف بها</small></a>
      <a href="#/boardvote"><b>${numAr(pending)}</b><small>بنود تنتظر صوتي</small></a>
      <a href="#/myboard/elections"><b>${numAr(+t.days_left || 0)}</b><small>يوماً على نهاية الدورة</small></a>
    </div></div>`;
  const tabs = `<nav class="mb-tabs" aria-label="أقسام مجلس الإدارة">${MB_TABS.map(([k, i, l]) => `<a href="#/myboard${k ? '/' + k : ''}" class="${(tab || '') === k ? 'on' : ''}"><i>${i}</i>${l}</a>`).join('')}</nav>`;
  const body = { '': mbSeat, board: mbBoard, meetings: mbMeetings, decisions: mbDecisions, money: mbMoney, elections: mbElections }[tab || ''] || mbSeat;
  return '<section class="member-board">' + hero + tabs + body(r, st, nx) + '</section>';
}

function mbSeat(r, st, nx) {
  const seat = r.seat || {}, t = r.term || {}, c = seat.cand || {}, late = mbLate(r);
  return `${late.length ? `<div class="alert warn">🗓️ ${late.map(m => `الاجتماع رقم ${numAr(m.no)} (${mbD(m.date)})`).join('، ')} فات موعده وما زال «مجدول» — تابع مع الأمين العام تسجيل انعقاده.</div>` : ''}
    ${nx ? `<div class="card mb-next"><h2>🗓️ الاجتماع القادم</h2>
      ${mbKv('الموعد', `${mbD(nx.date)}${nx.time ? ' · ' + esc(nx.time) : ''}`)}${mbKv('المكان', esc(nx.venue || 'لم يُحدد بعد'))}${mbKv('العنوان', esc(nx.title || ''))}
      ${Array.isArray(nx.agenda) && nx.agenda.length ? `<div class="mb-agenda"><b>جدول الأعمال</b><ol>${nx.agenda.map(a => `<li>${esc(typeof a === 'string' ? a : a.text || a.title || '')}</li>`).join('')}</ol></div>` : ''}</div>` : ''}
    <div class="card"><h2>🪪 مقعدي</h2>
      ${mbKv('المنصب', esc(seat.role || ''))}${mbKv('عضو منذ', mbD(seat.from_date))}${mbKv('طريقة الدخول', esc(seat.join_method || ''))}
      ${c.votes != null ? kv('أصواتي في الانتخابات', `${numAr(c.votes)} صوت · الترتيب ${numAr(c.rank)} على مقعد ${esc(c.position || '')}`) : ''}
      ${mbKv('الدورة', `${esc(t.title || '')}<br><small class="muted">من ${mbD(t.start_date)} إلى ${mbD(t.end_date)}</small>`)}</div>
    <div class="card"><h2>📊 حضوري</h2><div class="mb-att">
      <span class="ok"><b>${numAr(st.pr)}</b>حاضر</span><span class="warn"><b>${numAr(st.ex)}</b>بعذر</span><span class="bad"><b>${numAr(st.ab)}</b>غائب</span><span><b>${numAr(st.held)}</b>اجتماعاً</span></div>
      <div class="mb-bar" role="img" aria-label="نسبة الحضور ${st.rate}%"><i style="width:${st.rate}%"></i></div></div>
    <div class="card"><h2>🔗 أدوات المجلس</h2><div class="mb-links">
      <a href="#/boardvote">🗳️ التصويت الإلكتروني</a><a href="#/boardreport">📊 التقرير الشهري للمجلس</a><button type="button" class="btn sm sec" data-act="mbPrint">🖨️ طباعة سجل حضوري ومستحقاتي</button></div></div>`;
}

function mbBoard(r) {
  const b = r.board || [], t = r.term || {}, vac = Math.max(0, (+t.target_seats || 0) - b.length);
  return `<div class="card"><h2>👥 تشكيل المجلس الحالي <span class="pill">${numAr(b.length)} من ${numAr(+t.target_seats || b.length)}</span></h2>
    ${b.map(m => `<div class="fam${m.me ? ' mb-me' : ''}"><div class="av">${MB_ROLE_IC[m.role] || '👤'}</div>
      <div class="nm"><b>${esc(m.full_name)}${m.me ? ' <span class="pill ok">أنا</span>' : ''}</b><span class="muted">${esc(m.role)} · منذ ${mbD(m.from_date)} · ${esc(m.join_method || '')}</span></div></div>`).join('')}
    ${vac ? `<div class="alert warn" style="margin-top:10px">🪑 ${numAr(vac)} مقعد شاغر — يُشغل بقرار تصعيد للاحتياطي التالي حسب نتيجة الانتخابات.</div>` : ''}</div>`;
}

function mbMeetings(r, st) {
  const L = r.meetings || [];
  return `<div class="card"><h2>🗓️ الاجتماعات المنعقدة <span class="pill">${numAr(L.filter(m => m.status === 'منعقد').length)}</span></h2>
    <div class="muted" style="margin-bottom:6px">حضرت ${numAr(st.pr)} من ${numAr(st.held)} اجتماعاً منذ عضويتي (${numAr(st.rate)}%).</div>
    ${L.map(m => { const a = MB_ATT[m.mine];
      return `<div class="fair-it mb-mt"><span class="fair-rk">${numAr(m.no)}</span>
        <div class="fair-b"><b>${esc(m.title || 'اجتماع')}</b><small>${mbD(m.date)}${m.time ? ' · ' + esc(m.time) : ''} · ${esc(m.kind || '')}${m.status === 'منعقد' ? ` · حضر ${numAr(m.present)} من ${numAr(m.seats)}` : ''}${+m.decisions ? ` · ${numAr(m.decisions)} قرار` : ''}${m.allowance ? ` · بدل ${mbPounds(m.allowance)}` : ''}</small></div>
        ${m.status !== 'منعقد' ? `<span class="pill ${String(m.date) < mbToday() ? 'bad' : 'info'}">${esc(m.status)}</span>` : a ? `<span class="pill ${a[0]}">${a[1]}</span>` : '<span class="pill">قبل عضويتي</span>'}</div>`; }).join('') || '<div class="empty">لا اجتماعات</div>'}</div>`;
}

function mbDecisions(r) {
  const L = r.decisions || [], f = S.mbDecF || 'all';
  const rows = L.filter(d => f === 'all' || (f === 'mine' && d.mine) || (f === 'open' && !['منفّذ', 'لا يتطلب تنفيذ'].includes(d.exec_status)));
  return `<div class="card"><h2>⚖️ قرارات الدورة <span class="pill">${numAr(L.filter(m => m.status === 'منعقد').length)}</span></h2>
    <div class="chips" style="margin-bottom:8px">${[['all', 'الكل'], ['mine', 'المكلّف بها'], ['open', 'لم تُنفّذ بعد']].map(([k, l]) => `<button type="button" class="btn sm ${f === k ? '' : 'sec'}" data-mbdecf="${k}">${l}</button>`).join('')}</div>
    <input class="input" id="mbDecQ" placeholder="🔎 ابحث في نص القرار أو رقمه…" style="margin-bottom:8px">
    <div id="mbDecL">${rows.map(d => `<div class="mb-dec${d.mine ? ' mine' : ''}" data-q="${esc((d.no + ' ' + d.text + ' ' + (d.category || '')).toLowerCase())}">
      <div class="mb-dec-hd"><b>قرار ${esc(d.no)}</b><small class="muted">${mbD(d.date)} · ${esc(d.category || '')}${d.amount != null && +d.amount > 0 ? ' · ' + moneyM(d.amount) : ''}</small>
        <span class="pill ${MB_EX[d.exec_status] || ''}">${esc(d.exec_status || '')}</span></div>
      <div>${esc(d.text)}</div>
      <small class="muted">موافق ${numAr(+d.for || 0)} · غير موافق ${numAr(+d.against || 0)} · ممتنع ${numAr(+d.abstain || 0)}${d.assignee ? ' · التنفيذ: ' + esc(d.assignee) : ''}${d.due_date ? ' · الموعد ' + mbD(d.due_date) : ''}</small>
      ${d.mine ? `<div class="row" style="margin-top:6px;gap:6px"><button type="button" class="btn sm gold" data-mbexec="${d.id}">✏️ تحديث التنفيذ</button>${d.follow_up ? `<small class="muted">${esc(d.follow_up)}</small>` : ''}</div>` : ''}
    </div>`).join('') || '<div class="empty">لا قرارات</div>'}</div></div>`;
}

const mbPounds = amount => numAr(Math.round(Number(amount)));
const mbDueTypes = [['attendance', 'بدل حضور الجلسات'], ['transport', 'بدل الانتقال'], ['hospitality', 'الضيافة']];
function mbSessionLabel(n) {
  if (!n) return 'لا جلسات ببدل';
  if (+n === 1) return 'جلسة واحدة ببدل';
  if (+n === 2) return 'جلستان ببدل';
  return `${numAr(n)} ${n <= 10 ? 'جلسات' : 'جلسة'} ببدل`;
}
function mbDueButton(row, [key, label]) {
  const yearly = row.year != null;
  const amount = mbPounds(row[key]);
  return `<button type="button" class="mb-due" data-due="${key}" data-year="${yearly ? Number(row.year) : ''}"
    aria-haspopup="dialog" aria-label="تفاصيل ${label}، ${yearly ? numAr(row.year) : 'كل السنوات'}، ${amount} جنيه">
    <span>${label}</span><b>${amount}${yearly ? '' : ' جنيه'}</b><i aria-hidden="true">‹</i></button>`;
}

function mbDueDetails(key, year) {
  const [, label] = mbDueTypes.find(([k]) => k === key);
  const [summary, ...years] = S.myBoard.duesByYear;
  const rows = year ? years.filter(x => String(x.year) === year) : years;
  const total = year ? rows[0][key] : summary[key];
  const items = rows.flatMap(x => (x.details || []).filter(d => d.type === key));
  const missing = rows.some(x => +x[key] && !Array.isArray(x.details));
  const empty = missing ? 'تعذّر تحميل التفاصيل. حاول مرة أخرى.' : 'لا توجد مبالغ مسجّلة لهذا البدل في الفترة المحددة.';
  openModal(`<h3>${label}</h3><div class="mb-due-sheet">
    <div class="mb-dues-total"><span>${year ? 'سنة ' + numAr(year) : 'كل السنوات'}</span><strong>${mbPounds(total)} جنيه</strong></div>
    ${!missing && items.length ? items.map(d => `<div class="mb-due-item">
      <div><b>${esc(d.description || label)}</b><small>${mbD(d.date)}${d.basis && d.basis !== d.description ? ' · ' + esc(d.basis) : ''}</small></div>
      <strong>${mbPounds(d.amount)} جنيه</strong></div>`).join('') : `<div class="empty">${empty}</div>`}
    <button type="button" class="btn sec" data-close>إغلاق</button></div>`);
}

function mbMoney(r) {
  const [summary, ...years] = r.duesByYear || [];
  if (!summary) return '<div class="card empty">تعذّر تحميل المستحقات</div>';
  return `<div class="card"><h2>إجمالي مستحقاتي</h2>
    <div class="mb-dues-total"><strong>${mbPounds(summary.total)} جنيه</strong><span>${mbSessionLabel(summary.sessions)}</span></div>
    ${mbDueTypes.map(type => mbDueButton(summary, type)).join('')}
    </div>
    ${years.length ? `<div class="card"><h2>المستحقات حسب السنة</h2>
      ${years.map(x => `<section class="mb-dues-year">
        <header><bdi>${numAr(x.year)}</bdi><span>${mbSessionLabel(x.sessions)}</span><b>${mbPounds(x.total)} جنيه</b></header>
        <div>${mbDueTypes.map(type => mbDueButton(x, type)).join('')}</div>
      </section>`).join('')}</div>` : '<div class="card empty">لا مستحقات مسجّلة</div>'}`;
}

function mbDuesPrint(r) {
  const [summary, ...years] = r.duesByYear || [];
  if (!summary) return '<p>تعذّر تحميل المستحقات</p>';
  const row = x => `<tr><td>${x.year == null ? 'الإجمالي' : numAr(x.year)}</td><td>${numAr(x.sessions)}</td>
    ${mbDueTypes.map(([key]) => `<td>${mbPounds(x[key])}</td>`).join('')}<td>${mbPounds(x.total)}</td></tr>`;
  return `<h3>المستحقات حسب السنة</h3><table class="pm"><thead><tr><th>السنة</th><th>جلسات ببدل</th>
    ${mbDueTypes.map(([, label]) => `<th>${label}</th>`).join('')}<th>الإجمالي</th></tr></thead>
    <tbody>${years.map(row).join('')}</tbody><tfoot>${row(summary)}</tfoot></table>`;
}

function mbElections(r) {
  const t = r.term || {}, C = r.candidates || [];
  const res = { 'فائز أصلي': 'ok', 'احتياطي': 'warn', 'لم يفز': '', 'منسحب': 'bad' };
  return `<div class="card"><h2>🗳️ ${esc(t.title || 'الدورة')}</h2>
      ${mbKv('تاريخ الانتخاب', mbD(t.election_date))}${mbKv('مدة الدورة', `${mbD(t.start_date)} ← ${mbD(t.end_date)}`)}${mbKv('المقاعد', numAr(+t.target_seats || 0))}
      ${mbKv('المتبقي', `${numAr(+t.days_left || 0)} يوماً`)}</div>
    <div class="card"><h2>📋 نتيجة الانتخابات</h2>${C.map((c, i) => `<div class="fair-it${c.me ? ' mb-me' : ''}"><span class="fair-rk">${c.position === 'رئيس' ? '⭐' : numAr(c.rank ?? i + 1)}</span>
      <div class="fair-b"><b>${esc(c.full_name)}${c.me ? ' <span class="pill ok">أنا</span>' : ''}</b><small>على مقعد ${esc(c.position)}${c.votes != null ? ' · ' + numAr(c.votes) + ' صوت' : ''}</small></div>
      <span class="pill ${res[c.result] || ''}">${esc(c.result || '')}</span></div>`).join('') || '<div class="empty">لا نتائج مسجّلة</div>'}</div>`;
}

function mbPrintHTML() {
  const r = S.myBoard || {}, p = (S.me.profile || {}).person || {}, st = mbStats(r);
  const mt = (r.meetings || []).filter(m => m.status === 'منعقد' && m.mine).slice().reverse();
  return `<h2 style="text-align:center">سجل عضو مجلس الإدارة</h2>
    <p><b>${esc(p.full_name || '')}</b> — ${esc((r.seat || {}).role || '')} · ${esc((r.term || {}).title || '')}</p>
    <p>حضر ${numAr(st.pr)} · بعذر ${numAr(st.ex)} · غائب ${numAr(st.ab)} من ${numAr(st.held)} اجتماعاً (${numAr(st.rate)}%)</p>
    <table class="pm"><thead><tr><th>رقم</th><th>التاريخ</th><th>الاجتماع</th><th>الحضور</th><th>البدل</th></tr></thead><tbody>
      ${mt.map(m => `<tr><td>${numAr(m.no)}</td><td>${mbD(m.date)}</td><td>${esc(m.title || '')}</td><td>${esc(m.mine)}</td><td>${m.allowance ? mbPounds(m.allowance) : '—'}</td></tr>`).join('')}</tbody></table>
    ${mbDuesPrint(r)}`;
}

function bindMyBoard() {
  if (!location.hash.startsWith('#/myboard')) return;
  const app = $('#app');
  app.querySelectorAll('[data-due]').forEach(b => b.onclick = () => mbDueDetails(b.dataset.due, b.dataset.year));
  app.querySelectorAll('[data-mbdecf]').forEach(b => b.onclick = () => { S.mbDecF = b.dataset.mbdecf; render(); });
  const q = $('#mbDecQ');
  if (q) q.oninput = () => { const v = q.value.trim().toLowerCase(); app.querySelectorAll('#mbDecL .mb-dec').forEach(x => { x.hidden = !!v && !x.dataset.q.includes(v); }); };
  const pb = app.querySelector('[data-act=mbPrint]'); if (pb) pb.onclick = () => printDoc(mbPrintHTML());
  app.querySelectorAll('[data-mbexec]').forEach(b => b.onclick = () => {
    const d = ((S.myBoard || {}).decisions || []).find(x => x.id === b.dataset.mbexec); if (!d) return;
    openModal(`<h3>تحديث تنفيذ القرار ${esc(d.no)}</h3><form id="mbExF">
      <label class="muted">حالة التنفيذ</label><select class="input" name="exec_status">${['لم يبدأ', 'قيد التنفيذ', 'منفّذ'].map(s => `<option ${d.exec_status === s ? 'selected' : ''}>${s}</option>`).join('')}</select>
      <label class="muted">ملاحظة المتابعة</label><textarea class="input" name="follow_up" rows="3">${esc(d.follow_up || '')}</textarea>
      <div id="mbExErr"></div><div class="acts"><button class="btn">حفظ</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`, () => {
      $('#mbExF').onsubmit = async e => {
        e.preventDefault(); const f = formData(e.target);
        const r = await busy(e.target.querySelector('.btn'), () => call('BOARD_DEC_EXEC', { id: d.id, exec_status: f.exec_status, follow_up: f.follow_up }));
        if (!r.success) { $('#mbExErr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
        closeModal(); toast('تم تحديث حالة التنفيذ ✓'); S.myBoard = null; render();
      };
    });
  });
}
