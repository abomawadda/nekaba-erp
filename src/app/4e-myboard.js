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
  const mine = (r.meetings || []).filter(m => m.mine);
  const pr = mine.filter(m => m.mine === 'حاضر').length;
  return { held: mine.length, pr, ex: mine.filter(m => m.mine === 'غائب بعذر').length, ab: mine.filter(m => m.mine === 'غائب').length,
    rate: mine.length ? Math.round(100 * pr / mine.length) : 0 };
}
const mbNext = r => (r.meetings || []).filter(m => m.status === 'مجدول' && String(m.date) >= mbToday()).sort((a, b) => String(a.date).localeCompare(String(b.date)))[0];
const mbLate = r => (r.meetings || []).filter(m => m.status === 'مجدول' && String(m.date) < mbToday());

function myBoardHomeCard() {
  if (!isBoardToday()) return '';
  return `<div class="m-sec"><a class="m-note mb-note" href="#/myboard"><span>🏛️</span><div><b>مجلس الإدارة</b><small>اجتماعاتك وقراراتك وحضورك ومستحقاتك</small></div><i>‹</i></a></div>`;
}

function myBoardView(tab) {
  const r = S.myBoard || {}, seat = r.seat || {}, t = r.term || {}, st = mbStats(r), nx = mbNext(r);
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
  return hero + tabs + body(r, st, nx);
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
  return `<div class="card"><h2>🗓️ اجتماعات الدورة <span class="pill">${numAr(L.length)}</span></h2>
    <div class="muted" style="margin-bottom:6px">حضرت ${numAr(st.pr)} من ${numAr(st.held)} اجتماعاً منذ عضويتي (${numAr(st.rate)}%).</div>
    ${L.map(m => { const a = MB_ATT[m.mine];
      return `<div class="fair-it mb-mt"><span class="fair-rk">${numAr(m.no)}</span>
        <div class="fair-b"><b>${esc(m.title || 'اجتماع')}</b><small>${mbD(m.date)}${m.time ? ' · ' + esc(m.time) : ''} · ${esc(m.kind || '')}${m.status === 'منعقد' ? ` · حضر ${numAr(m.present)} من ${numAr(m.seats)}` : ''}${+m.decisions ? ` · ${numAr(m.decisions)} قرار` : ''}${m.allowance ? ` · بدل ${moneyM(m.allowance)} ج` : ''}</small></div>
        ${m.status !== 'منعقد' ? `<span class="pill ${String(m.date) < mbToday() ? 'bad' : 'info'}">${esc(m.status)}</span>` : a ? `<span class="pill ${a[0]}">${a[1]}</span>` : '<span class="pill">قبل عضويتي</span>'}</div>`; }).join('') || '<div class="empty">لا اجتماعات</div>'}</div>`;
}

function mbDecisions(r) {
  const L = r.decisions || [], f = S.mbDecF || 'all';
  const rows = L.filter(d => f === 'all' || (f === 'mine' && d.mine) || (f === 'open' && !['منفّذ', 'لا يتطلب تنفيذ'].includes(d.exec_status)));
  return `<div class="card"><h2>⚖️ قرارات الدورة <span class="pill">${numAr(L.length)}</span></h2>
    <div class="chips" style="margin-bottom:8px">${[['all', 'الكل'], ['mine', 'المكلّف بها'], ['open', 'لم تُنفّذ بعد']].map(([k, l]) => `<button type="button" class="btn sm ${f === k ? '' : 'sec'}" data-mbdecf="${k}">${l}</button>`).join('')}</div>
    <input class="input" id="mbDecQ" placeholder="🔎 ابحث في نص القرار أو رقمه…" style="margin-bottom:8px">
    <div id="mbDecL">${rows.map(d => `<div class="mb-dec${d.mine ? ' mine' : ''}" data-q="${esc((d.no + ' ' + d.text + ' ' + (d.category || '')).toLowerCase())}">
      <div class="mb-dec-hd"><b>قرار ${esc(d.no)}</b><small class="muted">${mbD(d.date)} · ${esc(d.category || '')}${d.amount != null && +d.amount > 0 ? ' · ' + moneyM(d.amount) + ' ج' : ''}</small>
        <span class="pill ${MB_EX[d.exec_status] || ''}">${esc(d.exec_status || '')}</span></div>
      <div>${esc(d.text)}</div>
      <small class="muted">موافق ${numAr(+d.for || 0)} · غير موافق ${numAr(+d.against || 0)} · ممتنع ${numAr(+d.abstain || 0)}${d.assignee ? ' · التنفيذ: ' + esc(d.assignee) : ''}${d.due_date ? ' · الموعد ' + mbD(d.due_date) : ''}</small>
      ${d.mine ? `<div class="row" style="margin-top:6px;gap:6px"><button type="button" class="btn sm gold" data-mbexec="${d.id}">✏️ تحديث التنفيذ</button>${d.follow_up ? `<small class="muted">${esc(d.follow_up)}</small>` : ''}</div>` : ''}
    </div>`).join('') || '<div class="empty">لا قرارات</div>'}</div></div>`;
}

function mbMoney(r) {
  const A = r.allowances || [], tot = A.reduce((s, x) => s + (+x.total || 0), 0), n = A.reduce((s, x) => s + (+x.count || 0), 0);
  return `<div class="card"><h2>💰 بدلات حضور الجلسات</h2>
    <div class="mb-att"><span class="ok"><b>${moneyM(tot)}</b>ج إجمالي</span><span><b>${numAr(n)}</b>جلسة</span></div>
    <div class="gtw" style="margin-top:10px"><table class="pm"><thead><tr><th>السنة</th><th>الجلسات</th><th>البدل</th></tr></thead>
      <tbody>${A.map(x => `<tr><td>${numAr(x.year)}</td><td>${numAr(x.count)}</td><td>${moneyM(x.total)} ج</td></tr>`).join('') || '<tr><td colspan="3" class="muted">لا بدلات مسجّلة</td></tr>'}</tbody></table></div>
    <p class="muted" style="margin-top:8px">البدل يُحسب للجلسات التي حضرتها وصُرف بدلها بقرار المجلس. أي ملاحظة على المبالغ تُرفع لأمين الصندوق.</p></div>`;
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
  const r = S.myBoard || {}, p = (S.me.profile || {}).person || {}, st = mbStats(r), A = r.allowances || [];
  const mt = (r.meetings || []).filter(m => m.mine).slice().reverse();
  return `<h2 style="text-align:center">سجل عضو مجلس الإدارة</h2>
    <p><b>${esc(p.full_name || '')}</b> — ${esc((r.seat || {}).role || '')} · ${esc((r.term || {}).title || '')}</p>
    <p>حضر ${numAr(st.pr)} · بعذر ${numAr(st.ex)} · غائب ${numAr(st.ab)} من ${numAr(st.held)} اجتماعاً (${numAr(st.rate)}%)</p>
    <table class="pm"><thead><tr><th>رقم</th><th>التاريخ</th><th>الاجتماع</th><th>الحضور</th><th>البدل</th></tr></thead><tbody>
      ${mt.map(m => `<tr><td>${numAr(m.no)}</td><td>${mbD(m.date)}</td><td>${esc(m.title || '')}</td><td>${esc(m.mine)}</td><td>${m.allowance ? moneyM(m.allowance) : '—'}</td></tr>`).join('')}</tbody></table>
    <h3>البدلات حسب السنة</h3><table class="pm"><thead><tr><th>السنة</th><th>الجلسات</th><th>البدل</th></tr></thead><tbody>
      ${A.map(x => `<tr><td>${numAr(x.year)}</td><td>${numAr(x.count)}</td><td>${moneyM(x.total)}</td></tr>`).join('')}</tbody></table>`;
}

function bindMyBoard() {
  if (!location.hash.startsWith('#/myboard')) return;
  const app = $('#app');
  const on = app.querySelector('.mb-tabs a.on'); if (on && on.scrollIntoView) on.scrollIntoView({ inline: 'center', block: 'nearest' });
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
