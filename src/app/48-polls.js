// ───────── استطلاعات رأي الأعضاء (migration 194): العضو يصوّت مرة واحدة، والمجلس ينشئ وينشر ويقفل ويطبع النتائج ─────────
const pollD = s => s ? ymd(new Date(s)) + ' ' + hm12(new Date(s)) : '';
const pollLocal = s => { if (!s) return ''; const d = new Date(s), p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`; };
const pollPill = p => p.status === 'مسودة' ? '<span class="pill">مسودة</span>' : p.ended ? '<span class="pill">انتهى</span>' : p.isOpen ? '<span class="pill ok">مفتوح للتصويت</span>' : '<span class="pill warn">لم يبدأ</span>';
// بطاقة الرئيسية: استطلاعات مفتوحة لم يصوّت فيها العضو
function pollHomeCard() {
  const L = (S.homePolls || []).filter(p => p.isOpen && !(p.myVote || []).length); if (!L.length) return '';
  return `<div class="m-sec"><div class="m-sec-hd"><h3>🗳️ رأيك يهمنا</h3><a href="#/polls">الكل</a></div>
    ${L.slice(0, 2).map(p => `<a class="m-note poll-note" href="#/polls"><span>🗳️</span><div><b>${esc(p.title)}</b><small>${p.closeAt ? 'التصويت حتى ' + pollD(p.closeAt) : 'شارك برأيك في ثواني'}</small></div><i>‹</i></a>`).join('')}</div>`;
}
function pollBars(p) {
  const mine = p.myVote || [], mx = Math.max(0, ...(p.options || []).map(o => +o.votes || 0));
  return `<div class="poll-res">${(p.options || []).map(o => `<div class="poll-bar ${mine.includes(o.id) ? 'pb-mine' : ''} ${+o.votes && +o.votes === mx ? 'pb-top' : ''}">
      <div class="pb-l"><span>${esc(o.label)}${mine.includes(o.id) ? ' <small>✓ اختيارك</small>' : ''}</span><b>${numAr(+o.pct || 0)}٪</b></div>
      <div class="pb-t"><i style="width:${Math.max(+o.pct || 0, 1)}%"></i></div></div>`).join('')}
    <small class="muted">${numAr(+p.voters || 0)} صوت${p.multi ? ' · يمكن اختيار أكثر من إجابة فالمجموع قد يتجاوز ١٠٠٪' : ''}</small></div>`;
}
function pollCard(p, mg) {
  const voted = (p.myVote || []).length > 0, canVote = p.isOpen && !voted && S.me && S.me.profile;
  const part = mg && S.pollElig ? Math.round((+p.voters || 0) * 100 / S.pollElig) : null;
  return `<article class="card poll" data-poll="${p.id}"><div class="poll-h"><h3>${esc(p.title)}</h3>${pollPill(p)}</div>
    ${p.description ? `<p class="poll-d">${esc(p.description)}</p>` : ''}
    <div class="poll-meta">${p.closeAt ? `<span>⏳ حتى ${pollD(p.closeAt)}</span>` : ''}${p.openAt && !p.isOpen && !p.ended ? `<span>🕒 يبدأ ${pollD(p.openAt)}</span>` : ''}${p.multi ? '<span>☑️ أكثر من اختيار</span>' : ''}
      ${mg && part != null && p.status !== 'مسودة' ? `<span>👥 المشاركة ${numAr(+p.voters || 0)} من ${numAr(S.pollElig)} (${numAr(part)}٪)</span>` : ''}</div>
    ${canVote ? `<form class="poll-f" data-pollf="${p.id}">${(p.options || []).map(o => `<label class="poll-opt"><input type="${p.multi ? 'checkbox' : 'radio'}" name="opt" value="${o.id}"><span>${esc(o.label)}</span></label>`).join('')}
        <button class="btn block" type="submit">صوّت</button><small class="muted">الصوت سري ونهائي</small></form>`
      : p.showResults ? pollBars(p)
      : voted ? '<div class="alert ok">✓ صوتك اتسجّل — النتيجة تظهر بعد إقفال الاستطلاع</div>'
      : `<ul class="poll-ol">${(p.options || []).map(o => `<li>${esc(o.label)}</li>`).join('')}</ul>`}
    ${mg ? `<div class="poll-acts">${p.status === 'مسودة' ? `<button class="btn sm" data-pollact="pub" data-id="${p.id}">📣 نشر للأعضاء</button>` : ''}
        ${['مسودة', 'منشور'].includes(p.status) && !+p.voters ? `<button class="btn sm sec" data-pollact="edit" data-id="${p.id}">✏️ تعديل</button>` : ''}
        ${p.status === 'منشور' ? `<button class="btn sm gold" data-pollact="close" data-id="${p.id}">🔒 إقفال</button>` : ''}
        ${p.status !== 'مسودة' ? `<button class="btn sm sec" data-pollact="print" data-id="${p.id}">🖨️ النتائج</button>` : ''}
        ${!+p.voters ? `<button class="btn sm bad" data-pollact="cancel" data-id="${p.id}">إلغاء</button>` : ''}
        ${(p.byWorkplace || []).length ? `<details class="poll-wp"><summary>المشاركة حسب جهة العمل</summary>${p.byWorkplace.map(w => `<div class="kv"><span>${esc(w.k)}</span><b>${numAr(w.n)}</b></div>`).join('')}</details>` : ''}</div>` : ''}
  </article>`;
}
function pollsView() {
  const L = S.polls || [], mg = S.pollMg;
  const open = L.filter(p => p.isOpen), other = L.filter(p => !p.isOpen);
  return `${mg ? '<div class="card row" style="align-items:center"><div style="flex:1"><b>استطلاعات رأي الأعضاء</b><div class="muted">انشر سؤال واعرف رأي الأعضاء بالنسب — التصويت سري</div></div><button class="btn" data-pollact="new">+ استطلاع جديد</button></div>' : ''}
    ${open.map(p => pollCard(p, mg)).join('')}
    ${other.length ? `<div class="m-sec-hd" style="margin:14px 4px 6px"><h3>${mg ? 'المسودات والسابقة' : 'استطلاعات سابقة'}</h3></div>${other.map(p => pollCard(p, mg)).join('')}` : ''}
    ${L.length ? '' : '<div class="card m-empty"><span>🗳️</span><b>لا توجد استطلاعات حالياً</b><small>أي استطلاع جديد هيوصلك إشعار بيه</small></div>'}`;
}
const pollForm = p => { p = p || {}; return `<h3>${p.id ? 'تعديل الاستطلاع' : 'استطلاع رأي جديد'}</h3><form id="pollF">
  <label class="f"><span>السؤال</span><input class="input" name="title" value="${esc(p.title || '')}" required maxlength="200" placeholder="مثال: تحب الرحلة الجاية تكون فين؟"></label>
  <label class="f"><span>تفاصيل (اختياري)</span><textarea class="input" name="description" rows="2">${esc(p.description || '')}</textarea></label>
  <label class="f"><span>الاختيارات (كل اختيار في سطر)</span><textarea class="input" name="options" rows="5" required placeholder="الإسكندرية&#10;الفيوم&#10;الأقصر وأسوان">${esc((p.options || []).map(o => o.label).join('\n'))}</textarea></label>
  <div class="grid2"><label class="f"><span>يبدأ (اختياري)</span><input class="input" type="datetime-local" name="open_at" value="${pollLocal(p.openAt)}"></label>
    <label class="f"><span>ينتهي (اختياري)</span><input class="input" type="datetime-local" name="close_at" value="${pollLocal(p.closeAt)}"></label></div>
  <div class="grid2"><label class="f"><span>النتيجة تظهر للعضو</span><select class="input" name="results_mode"><option value="after_vote" ${p.resultsMode !== 'after_close' ? 'selected' : ''}>بعد ما يصوّت</option><option value="after_close" ${p.resultsMode === 'after_close' ? 'selected' : ''}>بعد إقفال الاستطلاع</option></select></label>
    <label class="row" style="align-items:center;gap:6px;margin-top:22px"><input type="checkbox" name="multi" ${p.multi ? 'checked' : ''}> يسمح بأكثر من اختيار</label></div>
  <div id="ferr"></div><div class="acts"><button class="btn" type="submit">حفظ كمسودة</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`; };

function pollResultsHTML(p) {
  const rows = (p.options || []).map((o, i) => `<tr><td class="c">${numAr(i + 1)}</td><td class="nm"><b>${esc(o.label)}</b></td><td class="c"><b>${numAr(+o.votes || 0)}</b></td><td class="c">${numAr(+o.pct || 0)}٪</td>
    <td><div style="height:10px;background:#ede7f6;border-radius:6px"><div style="height:10px;width:${+o.pct || 0}%;background:#5b2a86;border-radius:6px"></div></div></td></tr>`).join('');
  const part = S.pollElig ? Math.round((+p.voters || 0) * 100 / S.pollElig) : 0;
  const body = `<div class="ed-kpi4"><div class="ed-kpi"><small>عدد المصوّتين</small><b>${numAr(+p.voters || 0)}</b></div><div class="ed-kpi green"><small>نسبة المشاركة</small><b>${numAr(part)}٪</b></div>
      <div class="ed-kpi"><small>الأعضاء المستحقون</small><b>${numAr(S.pollElig || 0)}</b></div><div class="ed-kpi amber"><small>نوع الاختيار</small><b>${p.multi ? 'متعدد' : 'واحد'}</b></div></div>
    ${p.description ? `<div class="ed-box">${esc(p.description)}</div>` : ''}
    <div class="ed-sec">النتائج</div><table class="ed-tbl"><thead><tr><th class="c" style="width:30px">م</th><th>الاختيار</th><th class="c" style="width:70px">الأصوات</th><th class="c" style="width:60px">النسبة</th><th style="width:30%"></th></tr></thead><tbody>${rows}</tbody></table>
    ${(p.byWorkplace || []).length ? `<div class="ed-sec">المشاركة حسب جهة العمل</div><table class="ed-tbl"><thead><tr><th>جهة العمل</th><th class="c" style="width:80px">المصوّتون</th></tr></thead><tbody>${p.byWorkplace.map(w => `<tr><td>${esc(w.k)}</td><td class="c">${numAr(w.n)}</td></tr>`).join('')}</tbody></table>` : ''}
    <div class="ed-box" style="font-size:12px">التصويت سري: النظام لا يعرض من صوّت لأي اختيار.</div>`;
  return erpDoc({ kind: 'نتيجة استطلاع', code: 'POLL', refLbl: 'الحالة', refNo: p.ended ? 'مقفول' : 'جارٍ', date: todayEg(),
    ctrl: [['النشر', p.publishedAt ? ymd(new Date(p.publishedAt)) : '—'], ['الإقفال', p.closedAt || p.closeAt ? ymd(new Date(p.closedAt || p.closeAt)) : '—']],
    title: 'نتيجة استطلاع رأي الأعضاء', sub: esc(p.title), body, status: `${numAr(+p.voters || 0)} صوت`, statusCls: 'ok', style: 'mod' });
}

function bindPolls() {
  if (!location.hash.startsWith('#/polls')) return;
  const app = $('#app'), find = id => (S.polls || []).find(x => x.id === id);
  app.querySelectorAll('[data-pollf]').forEach(f => f.onsubmit = async e => {
    e.preventDefault(); const opts = [...f.querySelectorAll('input[name=opt]:checked')].map(i => i.value);
    if (!opts.length) return toast('اختار إجابة الأول', true);
    const r = await busy(f.querySelector('[type=submit]'), () => call('POLL_VOTE', { id: f.dataset.pollf, options: opts }));
    if (!r.success) return toast(r.message, true);
    S.polls = (S.polls || []).map(x => x.id === r.poll.id ? r.poll : x); S.homePolls = null; toast('شكراً ✓ صوتك اتسجّل'); S.pollNoFetch = 1; render();
  });
  const edit = p => openModal(pollForm(p), () => {
    $('#modal [data-close]').onclick = closeModal;
    $('#pollF').onsubmit = async e => { e.preventDefault(); const d = formData(e.target), iso = v => v ? new Date(v).toISOString() : '';
      const r = await busy(e.target.querySelector('[type=submit]'), () => call('POLL_SAVE', { id: p && p.id, title: d.title, description: d.description,
        options: String(d.options || '').split('\n').map(s => s.trim()).filter(Boolean), multi: !!e.target.multi.checked, results_mode: d.results_mode, open_at: iso(d.open_at), close_at: iso(d.close_at) }));
      if (!r.success) { $('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
      closeModal(); toast(p && p.status === 'منشور' ? 'اتحفظ ✓' : 'اتحفظ كمسودة ✓ — اضغط «نشر» لما تكون جاهز'); render(); };
  });
  app.querySelectorAll('[data-pollact]').forEach(b => b.onclick = async () => {
    const k = b.dataset.pollact, p = find(b.dataset.id);
    if (k === 'new') return edit(null);
    if (k === 'edit') return edit(p);
    if (k === 'print') return printDoc(pollResultsHTML(p));
    const conf = { pub: ['نشر الاستطلاع', 'هيوصل إشعار لكل الأعضاء ومش هينفع تغيّر الاختيارات بعد أول صوت.', 'نشر'], close: ['إقفال الاستطلاع', 'التصويت هيقف والنتيجة النهائية تظهر للأعضاء.', 'إقفال'], cancel: ['إلغاء الاستطلاع', 'الاستطلاع هيختفي من عند الأعضاء.', 'إلغاء الاستطلاع'] }[k];
    if (!conf || !await uiConfirm({ title: conf[0], msg: conf[1], tone: k === 'cancel' ? 'bad' : 'warn', okText: conf[2] })) return;
    const r = await busy(b, () => call({ pub: 'POLL_PUBLISH', close: 'POLL_CLOSE', cancel: 'POLL_CANCEL' }[k], { id: p.id }));
    if (!r.success) return toast(r.message, true); toast(k === 'pub' ? 'اتنشر ✓ ووصل إشعار للأعضاء' : 'تم ✓'); render();
  });
}
