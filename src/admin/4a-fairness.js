// ───────── العدالة في التوزيع (migration 196): آخر استفادة ترفيهية لكل متقدم قبل توزيع الرحلة/المصيف، والأولوية لمن لم يستفد ─────────
const FAIR_TIER = { never: ['لم يستفد', 'ok', '🟢'], old: ['أكثر من سنة', 'ok', '🟢'], year: ['خلال سنة', 'warn', '🟡'], recent: ['خلال 3 شهور', 'bad', '🔴'] };
const fairD = s => s ? String(s).slice(0, 10).replace(/-/g, '/') : '—';
function fairView() {
  const r = S.fair || {}, sm = r.summary || {}, F = S.fairF || 'all', q = (S.fairQ || '').trim();
  const L = (r.items || []).filter(x => (F === 'all' || x.tier === F) && (!q || (x.name + ' ' + x.jobId).includes(q)));
  const chip = (k, l, n) => `<button class="att-chip ${F === k ? 'on' : ''}" data-fairf="${k}">${l} <b>${numAr(n || 0)}</b></button>`;
  return `<div class="card"><h2>⚖️ العدالة في التوزيع — ${esc(r.title || '')}</h2>
      <div class="muted">مرتبون مقترحاً: من لم يستفد من رحلة/مصيف أولاً، ثم الأقدم استفادة، ثم الأقل عدداً في 3 سنوات، ثم الأسبق تقديماً. الحساب حتى ${fairD(r.refDate)} وبدون البدلات. للعرض فقط — لا يغيّر أي حجز.</div>
      <div class="att-chips fair-chips" style="margin-top:10px">${chip('all', 'الكل', sm.total)}${chip('never', '🟢 لم يستفد', sm.never)}${chip('old', '🟢 أكثر من سنة', sm.old)}${chip('year', '🟡 خلال سنة', sm.year)}${chip('recent', '🔴 خلال 3 شهور', sm.recent)}</div>
      <div class="row" style="margin-top:8px;gap:6px"><input class="input" id="fairQ" placeholder="بحث بالاسم أو الوظيفي" value="${esc(S.fairQ || '')}" style="flex:1"><button class="btn sec" data-act="fairPrint">🖨️ طباعة</button></div></div>
    <div class="card fair-list">${L.map(x => { const t = FAIR_TIER[x.tier] || FAIR_TIER.never; return `<div class="fair-it ${x.tier}">
        <span class="fair-rk">${numAr(x.rank)}</span><div class="fair-b"><b>${esc(x.name || '—')}</b><small><span dir="ltr">${esc(x.jobId || '')}</span>${x.workplace ? ' · ' + esc(x.workplace) : ''} · ${esc(x.refNo || '')} · ${esc(x.status || '')}</small>
        <small>${x.lastFun ? `آخر رحلة/مصيف: <b>${fairD(x.lastFun)}</b>${x.lastLeisureCat ? ' (' + esc(x.lastLeisureCat) + ')' : ''} · ${numAr(x.fun3)} مرة في 3 سنوات` : '<b>لم يستفد من رحلة أو مصيف من قبل</b>'}${x.lastAny ? ` · آخر ميزة: ${fairD(x.lastAny)} ${esc(x.lastAnyCat || '')}` : ''}</small></div>
        <span class="pill ${t[1]}">${t[2]} ${t[0]}</span></div>`; }).join('') || '<div class="empty">لا يوجد</div>'}</div>`;
}
function fairHTML() {
  const r = S.fair || {}, sm = r.summary || {};
  const rows = (r.items || []).map(x => `<tr><td class="c">${numAr(x.rank)}</td><td class="c"><b dir="ltr">${esc(x.jobId || '')}</b></td><td class="nm"><b>${esc(x.name || '')}</b></td><td>${esc(x.workplace || '')}</td>
    <td class="c">${esc(x.refNo || '')}</td><td class="c">${fairD(x.lastFun)}</td><td class="c">${numAr(x.fun3)}</td><td class="c"><b>${(FAIR_TIER[x.tier] || FAIR_TIER.never)[0]}</b></td></tr>`).join('');
  const body = `<div class="ed-kpi4"><div class="ed-kpi"><small>المتقدمون</small><b>${numAr(sm.total || 0)}</b></div><div class="ed-kpi green"><small>لم يستفد</small><b>${numAr(sm.never || 0)}</b></div>
      <div class="ed-kpi amber"><small>استفاد خلال سنة</small><b>${numAr((sm.year || 0) + (sm.recent || 0))}</b></div><div class="ed-kpi"><small>أكثر من سنة</small><b>${numAr(sm.old || 0)}</b></div></div>
    <div class="ed-box" style="font-size:12px">الترتيب المقترح: من لم يستفد من رحلة/مصيف أولاً، ثم الأقدم استفادة، ثم الأقل عدداً في 3 سنوات، ثم الأسبق تقديماً (بدون البدلات).</div>
    <table class="ed-tbl"><thead><tr><th class="c" style="width:30px">م</th><th class="c" style="width:64px">الوظيفي</th><th>الاسم</th><th>جهة العمل</th><th class="c" style="width:70px">الحجز</th><th class="c" style="width:76px">آخر استفادة</th><th class="c" style="width:44px">3 سنوات</th><th class="c" style="width:76px">الفئة</th></tr></thead><tbody>${rows}</tbody></table>`;
  return erpDoc({ kind: 'كشف العدالة في التوزيع', code: 'FAIR', refLbl: 'النشاط', refNo: r.title || '', date: todayEg(), ctrl: [['حتى تاريخ', fairD(r.refDate)]],
    title: 'كشف العدالة في التوزيع — ' + esc(r.title || ''), body, status: `${numAr(sm.never || 0)} لم يستفد`, statusCls: 'ok', style: 'mod' });
}
function bindFair() {
  if (!location.hash.startsWith('#/fair/')) return;
  const app = $('#app');
  app.querySelectorAll('[data-fairf]').forEach(b => b.onclick = () => { S.fairF = b.dataset.fairf; S.fairKeep = 1; render(); });
  const qi = $('#fairQ'); if (qi) qi.oninput = () => { S.fairQ = qi.value; clearTimeout(qi._t); qi._t = setTimeout(() => { S.fairKeep = 1; S.quiet = 1; render().finally(() => { S.quiet = 0; const n = $('#fairQ'); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }); }, 300); };
  app.querySelectorAll('[data-act=fairPrint]').forEach(b => b.onclick = () => printDoc(fairHTML()));
}
