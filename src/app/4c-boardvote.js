// ───────── تصويت المجلس الإلكتروني + محضر تلقائي (migration 198) ─────────
// لأعضاء المجلس الحاليين (boardRoleToday) ولمن له صلاحية الحوكمة. الرئيس/الأمين العام أو governance.manage يدير البنود.
const BV_RES = { 'معتمد': 'ok', 'مرفوض': 'bad', 'مؤجل': 'warn' };
const BV_CH = [['موافق', '✅', 'ok'], ['غير موافق', '❌', 'bad'], ['ممتنع', '⏸️', '']];
const bvDT = s => { if (!s) return '—'; const d = new Date(s); return `${ymd(d)} ${hm12(d)}`; };
const bvD = s => s ? String(s).slice(0, 10).replace(/-/g, '/') : '—';
function bvHomeCard() {
  const r = S.homeBv; if (!r || !(+r.pending > 0)) return '';
  return `<div class="m-sec"><a class="m-note bv-note" href="#/boardvote"><span>🗳️</span><div><b>تصويت المجلس: ${numAr(r.pending)} بند مستني صوتك</b><small>صوّت من الموبايل قبل ما التصويت يقفل</small></div><i>‹</i></a></div>`;
}
function bvListView() {
  const r = S.bvHome || {}, L = r.meetings || [];
  return `<div class="card"><h2>🗳️ التصويت الإلكتروني للمجلس</h2>
      <div class="muted">البند يتعتمد لو صوّت أغلبية أعضاء المجلس (النصاب) والموافقون أكثر من المعترضين، ويتسجّل قراراً برقم الجلسة تلقائياً. أقل من النصاب = مؤجل.</div>
      ${r.canManage ? '<div class="row" style="margin-top:10px"><button class="btn" data-bv="newMeeting">+ جلسة جديدة</button></div>' : ''}</div>
    <div class="card fair-list">${L.map(m => `<a class="fair-it bv-m" href="#/boardvote/${m.id}">
        <span class="fair-rk">${numAr(m.meeting_no)}</span>
        <div class="fair-b"><b>${esc(m.title)}</b><small>${bvD(m.meeting_date)} · ${numAr(m.items)} بند${+m.signed ? ` · ✍️ ${numAr(m.signed)} توقيع` : ''}</small></div>
        ${+m.myPending ? `<span class="pill warn">${numAr(m.myPending)} مستني صوتك</span>` : +m.open ? `<span class="pill info">${numAr(m.open)} مفتوح</span>` : ''}</a>`).join('') || '<div class="empty">لا جلسات حديثة</div>'}</div>`;
}
function bvItemHTML(it, r) {
  const m = r.meeting, mg = r.canManage, n = (m.board || []).length, open = it.status === 'مفتوح';
  const tot = (+it.votes_for || 0) + (+it.votes_against || 0) + (+it.votes_abstain || 0);
  const bar = it.status === 'مغلق' ? `<div class="bv-bar">${[['votes_for', 'ok'], ['votes_against', 'bad'], ['votes_abstain', 'mid']].map(([k, c]) => `<i class="${c}" style="width:${tot ? (+it[k] || 0) * 100 / tot : 0}%"></i>`).join('')}</div>
      <small>موافق <b>${numAr(+it.votes_for || 0)}</b> · غير موافق <b>${numAr(+it.votes_against || 0)}</b> · ممتنع <b>${numAr(+it.votes_abstain || 0)}</b> من ${numAr(+it.seats || n)} مقعد${it.decision_no ? ` · قرار رقم <b dir="ltr">${esc(it.decision_no)}</b>` : ''}</small>` : '';
  const voters = (it.voters || []).length ? `<div class="bv-voters">${it.voters.map(v => `<span class="${v.choice ? (BV_CH.find(c => c[0] === v.choice) || [])[2] || '' : ''}">${esc(v.full_name)}${v.choice ? ' · ' + esc(v.choice) : ' ✓'}</span>`).join('')}</div>` : '';
  return `<div class="bv-it ${open ? 'open' : ''}">
    <div class="bv-hd"><b>${numAr(it.seq)}.</b><span>${esc(it.text)}</span>
      <em class="pill ${it.status === 'مغلق' ? BV_RES[it.result] || '' : open ? 'info' : ''}">${it.status === 'مغلق' ? esc(it.result) : esc(it.status)}</em></div>
    <small class="muted">${esc(it.category)}${it.amount != null && +it.amount > 0 ? ' · ' + money(it.amount) + ' ج' : ''}${open ? ` · يقفل ${bvDT(it.closes_at)} · صوّت ${numAr(+it.voted || 0)} من ${numAr(n)}` : ''}</small>
    ${open && r.isVoter ? `<div class="bv-ch">${BV_CH.map(([c, ic, cls]) => `<button class="btn sm ${it.myChoice === c ? 'on ' + cls : 'sec'}" data-bvcast="${it.id}" data-c="${c}">${ic} ${c}</button>`).join('')}</div>
      ${it.myChoice ? '<small class="muted">تقدر تغيّر صوتك لحد ما البند يقفل.</small>' : ''}` : ''}
    ${bar}${voters}
    ${mg && (open || it.status === 'مسودة') ? `<div class="row" style="gap:6px;margin-top:6px;flex-wrap:wrap">
      ${it.status === 'مسودة' ? `<button class="btn sm sec" data-bvedit="${it.id}">✏️ تعديل</button>` : `<button class="btn sm gold" data-bvclose="${it.id}">🔒 إقفال وفرز</button>`}
      <button class="btn sm sec" data-bvcancel="${it.id}">إلغاء البند</button></div>` : ''}</div>`;
}
function bvMeetingView() {
  const r = S.bvMeet || {}, m = r.meeting || {}, items = m.items || [];
  const drafts = items.filter(i => i.status === 'مسودة').length, live = items.filter(i => ['مسودة', 'مفتوح'].includes(i.status)).length;
  const closed = items.filter(i => i.status === 'مغلق').length, signed = (m.board || []).filter(b => b.signed_at).length;
  return `<a href="#/boardvote" class="btn sm sec" style="display:inline-block;margin-bottom:10px;text-decoration:none">→ الجلسات</a>
  <div class="card"><h2>🗳️ ${esc(m.title || '')}</h2>
    <div class="muted">جلسة رقم ${numAr(m.meeting_no)} · ${bvD(m.meeting_date)}${m.meeting_time ? ' · ' + esc(m.meeting_time) : ''}${m.venue ? ' · ' + esc(m.venue) : ''}</div>
    <div class="row" style="gap:6px;margin-top:10px;flex-wrap:wrap">
      ${r.canManage ? '<button class="btn sm" data-bv="addItem">+ إضافة بند</button>' : ''}
      ${r.canManage && drafts ? `<button class="btn sm gold" data-bv="open">🗳️ فتح التصويت (${numAr(drafts)})</button>` : ''}
      ${closed ? '<button class="btn sm sec" data-bv="minutes">🖨️ المحضر</button>' : ''}
      ${r.isVoter && closed && !live && !m.mySigned ? '<button class="btn sm gold" data-bv="sign">✍️ أوقّع على المحضر</button>' : ''}
      ${m.mySigned ? `<span class="pill ok">✍️ وقّعت ${bvDT(m.mySigned)}</span>` : ''}</div></div>
  <div class="card">${items.map(i => bvItemHTML(i, r)).join('') || `<div class="empty">مفيش بنود${r.canManage ? ' — اضغط «إضافة بند»' : ''}</div>`}</div>
  ${closed ? `<div class="card"><h3>✍️ توقيعات المحضر (${numAr(signed)} من ${numAr((m.board || []).length)})</h3>${(m.board || []).map(b => `<div class="kv"><span><b>${esc(b.full_name)}</b> <small class="muted">· ${esc(b.role)}</small></span>${b.signed_at ? `<span class="pill ok" style="white-space:nowrap">✓ ${bvDT(b.signed_at)}</span>` : '<span class="pill" style="white-space:nowrap">لم يوقّع</span>'}</div>`).join('')}</div>` : ''}`;
}
function bvMinutesHTML() {
  const m = (S.bvMeet || {}).meeting || {}, items = (m.items || []).filter(i => i.status === 'مغلق');
  const att = (m.attendance || []).length ? `<div class="ed-box"><b>الحضور:</b> ${m.attendance.filter(a => a.status === 'حاضر').map(a => esc(a.full_name)).join('، ') || '—'}</div>` : '';
  const body = `<div class="ed-box">انعقد مجلس إدارة اللجنة النقابية — الجلسة رقم (${numAr(m.meeting_no)}) ${esc(m.term_title || '')} بتاريخ ${bvD(m.meeting_date)}${m.venue ? ' بـ' + esc(m.venue) : ''}، وتم التصويت على بنود جدول الأعمال إلكترونياً عبر منصة النقابة، وجاءت النتائج كالآتي:</div>${att}
    ${items.map(i => `<div class="ed-box"><div style="display:flex;justify-content:space-between;gap:8px"><b style="color:#46256b">البند (${numAr(i.seq)}) — [${esc(i.category)}]</b><b>${esc(i.result)}${i.decision_no ? ' · قرار رقم ' + esc(i.decision_no) : ''}</b></div>
      <div>${esc(i.text)}${i.amount != null && +i.amount > 0 ? ` — بمبلغ ${money(i.amount)} ج` : ''}</div>
      <div style="font-size:11.5px;color:#475569;margin-top:4px;border-top:1px dashed #cbd5e1;padding-top:3px">موافق (${numAr(+i.votes_for || 0)}) · غير موافق (${numAr(+i.votes_against || 0)}) · ممتنع (${numAr(+i.votes_abstain || 0)}) من ${numAr(+i.seats || 0)} مقعد · أُقفل ${bvDT(i.closed_at)}
        ${(i.voters || []).length ? '<br>' + i.voters.map(v => `${esc(v.full_name)}: ${esc(v.choice || '')}`).join(' · ') : ''}</div></div>`).join('')}
    <table class="ed-tbl"><thead><tr><th class="c" style="width:30px">م</th><th>عضو المجلس</th><th>الصفة</th><th class="c">التوقيع الإلكتروني</th><th class="c" style="width:90px">التوقيع</th></tr></thead>
      <tbody>${(m.board || []).map((b, k) => `<tr><td class="c">${numAr(k + 1)}</td><td class="nm"><b>${esc(b.full_name)}</b></td><td>${esc(b.role)}</td><td class="c">${b.signed_at ? '✓ ' + bvDT(b.signed_at) : '—'}</td><td></td></tr>`).join('')}</tbody></table>`;
  const sg = (m.board || []).filter(b => b.signed_at).length;
  return erpDoc({ kind: 'محضر اجتماع مجلس الإدارة', code: 'MIN', refLbl: 'رقم الجلسة', refNo: String(m.meeting_no || ''), date: bvD(m.meeting_date), ctrl: [['التصويت', 'إلكتروني']],
    title: 'محضر اجتماع مجلس الإدارة — ' + esc(m.title || ''), body, status: `${numAr(sg)} توقيع إلكتروني`, statusCls: 'ok', style: 'mod' });
}
async function bvLoad(id) {
  if (id) { const r = await call('BVOTE_MEETING', { id }); if (r.success) S.bvMeet = r; return r; }
  const r = await call('BVOTE_HOME'); if (r.success) S.bvHome = r; return r;
}
function bindBoardVote() {
  if (!location.hash.startsWith('#/boardvote')) return;
  const app = $('#app'), mid = (S.bvMeet && S.bvMeet.meeting || {}).id;
  const upd = r => { if (!r.success) return toast(r.message, true), false; S.bvMeet.meeting = r.meeting; S.homeBv = null; S.bvKeep = 1; render(); return true; };
  const itemForm = it => openModal(`<h3>${it ? 'تعديل البند' : 'بند جديد للتصويت'}</h3><form id="bvF">
      <label class="f"><span>نص البند / القرار المقترح</span><textarea class="input" name="text" rows="3" required maxlength="1000">${esc(it ? it.text : '')}</textarea></label>
      <div class="grid2"><label class="f"><span>الفئة</span><select class="input" name="category">${['إداري', 'صرف', 'دعم نشاط', 'منحة', 'إعفاء', 'تكليف', 'موازنة', 'لائحة', 'أخرى'].map(c => `<option ${(it ? it.category : 'إداري') === c ? 'selected' : ''}>${c}</option>`).join('')}</select></label>
        <label class="f"><span>المبلغ إن وُجد (ج)</span><input class="input" name="amount" inputmode="decimal" data-num value="${it && it.amount != null ? esc(it.amount) : ''}"></label></div>
      <div id="ferr"></div><div class="acts"><button class="btn" type="submit">حفظ كمسودة</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`, () => {
    $('#bvF').onsubmit = async e => { e.preventDefault(); const d = formData(e.target);
      const r = await busy(e.target.querySelector('[type=submit]'), () => call('BVOTE_SAVE_ITEM', { id: it && it.id, meetingId: mid, text: d.text, category: d.category, amount: toEnDigits(d.amount || '') }));
      if (!r.success) { $('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
      closeModal(); upd(r); };
  });
  const find = id => ((S.bvMeet || {}).meeting.items || []).find(i => i.id === id);
  app.querySelectorAll('[data-bv]').forEach(b => b.onclick = async () => {
    const k = b.dataset.bv;
    if (k === 'newMeeting') return openModal(`<h3>جلسة جديدة</h3><form id="bvMF">
        <label class="f"><span>العنوان</span><input class="input" name="title" required maxlength="160" value="اجتماع مجلس الإدارة"></label>
        <div class="grid2"><label class="f"><span>التاريخ</span><input class="input" type="date" name="meeting_date" required value="${todayEg()}"></label>
          <label class="f"><span>الوقت (اختياري)</span><input class="input" name="meeting_time" placeholder="6 مساءً"></label></div>
        <div class="grid2"><label class="f"><span>المكان (اختياري)</span><input class="input" name="venue" placeholder="مقر اللجنة النقابية"></label>
          <label class="f"><span>النوع</span><select class="input" name="kind"><option>عادي</option><option>طارئ</option></select></label></div>
        <div id="ferr"></div><div class="acts"><button class="btn" type="submit">إنشاء</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`, () => {
      $('#bvMF').onsubmit = async e => { e.preventDefault(); const d = formData(e.target);
        const r = await busy(e.target.querySelector('[type=submit]'), () => call('BVOTE_NEW_MEETING', { ...d, meeting_date: toEnDigits(d.meeting_date) }));
        if (!r.success) { $('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
        closeModal(); S.meetings = null; location.hash = '#/boardvote/' + r.id; };
    });
    if (k === 'addItem') return itemForm(null);
    if (k === 'minutes') return printDoc(bvMinutesHTML());
    if (k === 'open') return openModal(`<h3>🗳️ فتح التصويت</h3><form id="bvOF"><div class="muted" style="margin-bottom:8px">هيوصل إشعار لكل أعضاء المجلس، ومش هينفع تعدّل البنود بعد الفتح.</div>
        <label class="f"><span>مدة التصويت</span><select class="input" name="hours"><option value="24">يوم</option><option value="48" selected>يومين</option><option value="72">3 أيام</option><option value="168">أسبوع</option></select></label>
        <div class="acts"><button class="btn gold" type="submit">فتح التصويت</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`, () => {
      $('#bvOF').onsubmit = async e => { e.preventDefault(); const d = formData(e.target);
        const r = await busy(e.target.querySelector('[type=submit]'), () => call('BVOTE_OPEN', { meetingId: mid, hours: d.hours }));
        closeModal(); if (upd(r)) toast(`اتفتح التصويت على ${numAr(r.opened)} بند ✓ ووصل إشعار للمجلس`); };
    });
    if (k === 'sign') {
      if (!await uiConfirm({ title: 'التوقيع على المحضر', msg: 'بتأكيدك إن نتائج التصويت في المحضر صحيحة. التوقيع نهائي.', tone: 'warn', okText: 'أوقّع' })) return;
      const r = await busy(b, () => call('BVOTE_SIGN', { meetingId: mid })); if (upd(r)) toast('اتسجّل توقيعك ✓');
    }
  });
  app.querySelectorAll('[data-bvcast]').forEach(b => b.onclick = async () => {
    const r = await busy(b, () => call('BVOTE_CAST', { id: b.dataset.bvcast, choice: b.dataset.c })); if (upd(r)) toast('صوتك اتسجّل ✓');
  });
  app.querySelectorAll('[data-bvedit]').forEach(b => b.onclick = () => itemForm(find(b.dataset.bvedit)));
  app.querySelectorAll('[data-bvclose]').forEach(b => b.onclick = async () => {
    if (!await uiConfirm({ title: 'إقفال البند وفرز الأصوات', msg: 'لو معتمد هيتسجّل قراراً برقم الجلسة تلقائياً، والنتيجة توصل للمجلس.', tone: 'warn', okText: 'إقفال' })) return;
    const r = await busy(b, () => call('BVOTE_CLOSE', { id: b.dataset.bvclose })); if (upd(r)) { S.decisions = null; toast('اتقفل ✓'); }
  });
  app.querySelectorAll('[data-bvcancel]').forEach(b => b.onclick = async () => {
    if (!await uiConfirm({ title: 'إلغاء البند', msg: 'البند هيتشال من جدول الأعمال والتصويت.', tone: 'bad', okText: 'إلغاء البند' })) return;
    upd(await busy(b, () => call('BVOTE_CANCEL', { id: b.dataset.bvcancel })));
  });
}
