// ───────── القوائم المالية (عرض وتجميع لأرصدة ميزان المراجعة المحسوبة على الخادم) ─────────
function statementsView() {
  const t = S.trial || {}, items = t.items || [], names = Object.fromEntries((S.accts || []).map(a => [a.code, a.name])), parents = Object.fromEntries((S.accts || []).map(a => [a.code, a.parent]));
  const grp = (type, val) => { const g = {}; items.filter(x => x.type === type).forEach(x => { const k = parents[x.code] || x.code.slice(0, 2), v = val(x);
      if (Math.abs(v) < 0.005) return; (g[k] = g[k] || { name: names[k] || k, total: 0, rows: [] }).total += v; g[k].rows.push([x.code, x.name, v]); });
    return Object.entries(g).sort(); };
  const tot = gs => gs.reduce((a, [, g]) => a + g.total, 0);
  const sec = (title, gs, label) => `<tr class="sh"><td colspan="2">${title}</td></tr>${gs.map(([k, g]) => `<tr class="sg"><td>${esc(k)} — ${esc(g.name)}</td><td class="n">${money(g.total)}</td></tr>
      ${g.rows.map(([c, n, v]) => `<tr class="sr" data-ledger="${c}"><td>${esc(c)} ${esc(n)}</td><td class="n">${money(v)}</td></tr>`).join('')}`).join('') || '<tr><td colspan="2" class="muted">لا حركة</td></tr>'}
    <tr class="st"><td>${label}</td><td class="n">${money(tot(gs))}</td></tr>`;
  const rev = grp('إيرادات', x => +x.credit - +x.debit), exp = grp('مصروفات', x => +x.debit - +x.credit);
  const surplus = tot(rev) - tot(exp);
  const ast = grp('أصول', x => +x.closing), lia = grp('خصوم', x => -x.closing), fnd = grp('أرصدة', x => -x.closing);
  const accum = -items.filter(x => x.type === 'إيرادات' || x.type === 'مصروفات').reduce((a, x) => a + +x.closing, 0);
  const right = tot(lia) + tot(fnd) + accum, ok = Math.abs(tot(ast) - right) < 0.01;
  return finTabs('#/statements') + `<div class="card">${periodForm(S.finP || { from: t.from, to: t.to })}
      <div class="row"><span class="muted" style="flex:1">الفترة من ${dt(t.from)} إلى ${dt(t.to)} — من القيود المرحّلة</span>
        <button class="btn sm gold" data-act="stPrint">🖨️ طباعة الميزانية والحساب الختامي (A4)</button>
        <button class="btn sm sec" data-act="tbPrint">⚖️ طباعة ميزان المراجعة</button></div></div>
    ${fsTables()}`;
}
function fsTables() {
  const t = S.trial || {}, items = t.items || [], names = Object.fromEntries((S.accts || []).map(a => [a.code, a.name])), parents = Object.fromEntries((S.accts || []).map(a => [a.code, a.parent]));
  const grp = (type, val) => { const g = {}; items.filter(x => x.type === type).forEach(x => { const k = parents[x.code] || x.code.slice(0, 2), v = val(x);
      if (Math.abs(v) < 0.005) return; (g[k] = g[k] || { name: names[k] || k, total: 0, rows: [] }).total += v; g[k].rows.push([x.code, x.name, v]); });
    return Object.entries(g).sort(); };
  const tot = gs => gs.reduce((a, [, g]) => a + g.total, 0);
  const sec = (title, gs, label) => `<tr class="sh"><td colspan="2">${title}</td></tr>${gs.map(([k, g]) => `<tr class="sg"><td>${esc(k)} — ${esc(g.name)}</td><td class="n">${money(g.total)}</td></tr>
      ${g.rows.map(([c, n, v]) => `<tr class="sr" data-ledger="${c}"><td>${esc(c)} ${esc(n)}</td><td class="n">${money(v)}</td></tr>`).join('')}`).join('') || '<tr><td colspan="2" class="muted">لا حركة</td></tr>'}
    <tr class="st"><td>${label}</td><td class="n">${money(tot(gs))}</td></tr>`;
  const rev = grp('إيرادات', x => +x.credit - +x.debit), exp = grp('مصروفات', x => +x.debit - +x.credit);
  const surplus = tot(rev) - tot(exp);
  const ast = grp('أصول', x => +x.closing), lia = grp('خصوم', x => -x.closing), fnd = grp('أرصدة', x => -x.closing);
  const accum = -items.filter(x => x.type === 'إيرادات' || x.type === 'مصروفات').reduce((a, x) => a + +x.closing, 0);
  const right = tot(lia) + tot(fnd) + accum, ok = Math.abs(tot(ast) - right) < 0.01;
  return `<div class="dgrid fs">
    <div class="card"><div class="fsh"><b>${esc(C.ORG_NAME)}</b><h2>قائمة الإيرادات والمصروفات</h2><small>عن الفترة من ${dt(t.from)} إلى ${dt(t.to)}</small></div>
      <table class="fst">${sec('الإيرادات', rev, 'إجمالي الإيرادات')}${sec('المصروفات', exp, 'إجمالي المصروفات')}
      <tr class="sf ${surplus >= 0 ? 'ok' : 'bad'}"><td>${surplus >= 0 ? 'فائض الفترة' : 'عجز الفترة'}</td><td class="n">${money(Math.abs(surplus))}</td></tr></table></div>
    <div class="card"><div class="fsh"><b>${esc(C.ORG_NAME)}</b><h2>قائمة المركز المالي</h2><small>في ${dt(t.to)}</small></div>
      <table class="fst">${sec('الأصول', ast, 'إجمالي الأصول')}${sec('الخصوم', lia, 'إجمالي الخصوم')}${sec('الأرصدة والصناديق', fnd, 'إجمالي الأرصدة')}
      <tr class="sg"><td>الفائض (العجز) المتراكم</td><td class="n">${money(accum)}</td></tr>
      <tr class="sf"><td>إجمالي الخصوم والأرصدة والفائض</td><td class="n">${money(right)}</td></tr></table>
      <div class="alert ${ok ? 'ok' : 'bad'}" style="margin-top:10px">${ok ? 'القائمة متوازنة ✓ (الأصول = الخصوم + الأرصدة + الفائض)' : 'القائمة غير متوازنة — راجع الميزان'}</div></div></div>`;
}
function trialView() {
  const t = S.trial || {}, items = t.items || [];
  const sum = k => items.reduce((a, x) => a + Number(x[k] || 0), 0);
  return finTabs('#/trial') + `<div class="card">${periodForm(S.finP || { from: t.from, to: t.to })}
    <div class="row"><span class="muted" style="flex:1">ميزان المراجعة من القيود المرحّلة</span><button class="btn sm gold" type="button" data-act="tbPrint">🖨️ طباعة ميزان المراجعة بالمجاميع والأرصدة (A4)</button></div></div>
  ${grid('trial', [
    { t: 'الكود', v: x => `<b>${esc(x.code)}</b>`, raw: x => x.code },
    { t: 'الحساب', v: x => esc(x.name), raw: x => x.name },
    { t: 'مدين الفترة', v: x => money(x.debit), raw: x => +x.debit || 0, num: true },
    { t: 'دائن الفترة', v: x => money(x.credit), raw: x => +x.credit || 0, num: true },
    { t: 'الرصيد', v: x => `<b>${money(x.closing)}</b>`, raw: x => +x.closing || 0, num: true },
  ], items, { title: '⚖️ ميزان المراجعة', file: 'trial-balance', attr: x => `data-ledger="${x.code}"`, empty: 'لا حركة',
    foot: `<tr><td colspan="2"><b>الإجمالي</b></td><td class="n"><b>${money(sum('debit'))}</b></td><td class="n"><b>${money(sum('credit'))}</b></td><td></td></tr>` })}<div class="card">
    <div class="kv"><span><b>مدين الفترة / دائن الفترة</b></span><span>${money(sum('debit'))} / ${money(sum('credit'))}</span></div>
    <div class="alert ${Math.abs(sum('debit') - sum('credit')) < 0.005 ? 'ok' : 'bad'}" style="margin-top:8px">${Math.abs(sum('debit') - sum('credit')) < 0.005 ? 'الميزان متوازن ✓' : 'الميزان غير متوازن!'}</div></div>`;
}
function parseLedgerRow(x) {
  const raw = String(x.description || '').trim();
  let docNo = '—', who = String(x.party || '').trim(), desc = raw;
  const cm = raw.match(/شيك\s*(\d+)/);
  if (cm) docNo = cm[1];
  else {
    const rm = raw.match(/(قبض|رسوم|إيصال)-\d{4}-\d+/);
    if (rm) docNo = rm[0];
  }
  const parts = raw.replace(/^شيك\s*\d+\s*[—–-]\s*/, '').split(/\s*[—–]\s*/).map(s => s.trim()).filter(Boolean);
  const purposes = ['منحة', 'عهدة', 'مصروف', 'دعم نشاط', 'أخرى'];
  if (cm && parts.length) {
    let idx = 0;
    const purp = purposes.includes(parts[0]) ? parts[idx++] : '';
    if (!who && parts[idx]) who = parts[idx++];
    const rest = parts.slice(idx).join(' — ');
    desc = rest || purp || 'شيك بنكي';
  } else if (/رصيد افتتاحي/.test(raw)) {
    who = who || 'رصيد افتتاحي';
    desc = 'رصيد افتتاحي منقول';
  } else if (/تحويل النقابة العامة|النقابة العامة للاتصالات/.test(raw)) {
    who = who || 'النقابة العامة للاتصالات';
    desc = /اشتراكات/.test(raw) ? 'حصة الاشتراكات' : 'تحويل / إيداع بنكي';
  } else if (/مصاريف بنكية|عمولة بنكية|رسوم بنكية/.test(raw)) {
    who = who || 'البنك';
    desc = 'مصاريف بنكية';
  } else if (/توريد فائض|رد فائض|توريد متبقي/.test(raw)) {
    const cmWho = raw.match(/لعهدة\s+([^—–()]+?)(?:\s*[—–]|\s*$)/);
    if (!who && cmWho) who = cmWho[1].trim();
    who = who || 'توريد للبنك';
    desc = 'توريد فائض عهدة';
  } else if (/^تسوية\s*عهدة/.test(raw)) {
    if (!who && parts.length > 1) who = parts[1];
    desc = 'تسوية عهدة';
  } else if (!who && parts.length > 1) {
    who = parts[0];
    desc = parts.slice(1).join(' — ');
  }
  // اختصار البيان وإزالة التكرارات مع الإبقاء على الصفة الأدق (رعاية زواج ابنة، رعاية وفاة أب...)
  const _mDeath = raw.match(/(?:رعاية|منحة)\s*وفاة(?:\s+(?:أب|اب|أم|ام|زوجة|زوجه|زوج|ابن|ابنة|ابنه|عضو|والد|والدة))?/);
  const _mMar = raw.match(/(?:رعاية|منحة)\s*زواج(?:\s+(?:ابن|ابنة|ابنه|عضو|نفسه|شخصي))?/);
  if (/^تسوية\s*عهدة/.test(raw)) desc = 'تسوية عهدة';
  else if (_mDeath) desc = _mDeath[0].replace(/^منحة/, 'رعاية');
  else if (_mMar) desc = _mMar[0].replace(/^منحة/, 'رعاية');
  else if (/سلفة\s*مؤقتة/.test(desc) || (/عهدة/.test(raw) && !desc)) desc = 'سلفة مؤقتة';
  else if (/مسابقة\s*رمضان/.test(raw)) {
    const ym = raw.match(/20\d{2}/);
    desc = 'جائزة مسابقة رمضان' + (ym ? ' ' + ym[0] : '');
  } else {
    const segs = desc.split(/\s*[—–]\s*/).map(p => p.trim()).filter(Boolean);
    const uniq = [];
    segs.forEach(p => {
      const cleanP = p.replace(/^مصروفات\s*(فعالية|نشاط|رحلة)?\s*/, '').trim();
      const dupIdx = uniq.findIndex(u => u === p || u.includes(p) || p.includes(u) || (cleanP && (u === cleanP || u.includes(cleanP) || cleanP.includes(u))));
      if (dupIdx === -1) uniq.push(p);
      else if (cleanP && cleanP.length < uniq[dupIdx].length && uniq[dupIdx].includes(cleanP)) uniq[dupIdx] = cleanP;
    });
    desc = uniq.join(' — ');
    if (desc.length > 58) desc = desc.slice(0, 56) + '…';
  }
  return { docNo, who: who || '—', desc: desc || '—' };
}
function ledgerDefaultCmp(a, b) {
  const numNo = v => { const n = parseFloat(String(v || '').replace(/[^\d.]/g, '')); return isNaN(n) ? Infinity : n; };
  const sa = a.sort_order != null ? +a.sort_order : Infinity;
  const sb = b.sort_order != null ? +b.sort_order : Infinity;
  if (sa !== sb) return sa - sb;
  return String(a._effDate || '9999').localeCompare(String(b._effDate || '9999'))
    || String(a.issue || '9999').localeCompare(String(b.issue || '9999'))
    || (numNo(a.docNo === '—' ? '' : a.docNo) - numNo(b.docNo === '—' ? '' : b.docNo))
    || String(a.docNo === '—' ? '' : a.docNo || '').localeCompare(String(b.docNo === '—' ? '' : b.docNo || ''))
    || (Number(a.entry_no || 0) - Number(b.entry_no || 0))
    || String(a.who || '').localeCompare(String(b.who || ''), 'ar');
}
function sortLedgerRows(rows) {
  const st = S.ldgSort;
  if (S.ldgReorder || !st) return rows.slice().sort(ledgerDefaultCmp);
  const d = st.dir || 1;
  const num = v => { const n = parseFloat(String(v).replace(/[^\d.]/g, '')); return isNaN(n) ? Infinity : n; };
  const str = v => String(v || ''), emptyLast = (a, b, cmp) => (!a && !b) ? 0 : !a ? 1 : !b ? -1 : cmp(a, b) * d;
  const cDate = (a, b) => emptyLast(str(a.issue), str(b.issue), (x, y) => x.localeCompare(y));
  const cNo = (a, b) => emptyLast(a.docNo === '—' ? '' : a.docNo, b.docNo === '—' ? '' : b.docNo, (x, y) => (num(x) - num(y)) || x.localeCompare(y));
  const cClr = (a, b) => emptyLast(a._effDate === '9999' ? '' : a._effDate, b._effDate === '9999' ? '' : b._effDate, (x, y) => x.localeCompare(y));
  const cWho = (a, b) => str(a.who).localeCompare(str(b.who), 'ar') * d;
  const tie = (a, b) => cClr(a, b) || cDate(a, b) || cNo(a, b) || cWho(a, b);
  const by = { issue: cDate, docNo: cNo, cleared: cClr, who: cWho, desc: (a, b) => str(a.desc).localeCompare(str(b.desc), 'ar') * d,
    debit: (a, b) => ((+a.debit || 0) - (+b.debit || 0)) * d, credit: (a, b) => ((+a.credit || 0) - (+b.credit || 0)) * d, bal: (a, b) => (a._bal - b._bal) * d }[st.key] || cClr;
  return rows.slice().sort((a, b) => by(a, b) || tie(a, b));
}
const LDG_COLS = [['issue', 'تاريخ الإصدار'], ['docNo', 'رقم الشيك'], ['cleared', 'تاريخ الصرف'], ['who', 'الاسم'], ['desc', 'البيان'], ['debit', 'وارد (+)'], ['credit', 'منصرف (−)'], ['bal', 'الرصيد']];
const ldgArrow = k => {
  if (S.ldgReorder) return '';
  if (!S.ldgSort) return (k === 'cleared' && !((S.ledger && S.ledger.items) || []).some(x => x.sort_order != null)) ? ' ▲' : '';
  return S.ldgSort.key === k ? (S.ldgSort.dir > 0 ? ' ▲' : ' ▼') : '';
};
function ledgerPrepared() {
  const l = S.ledger || {};
  const showRev = !!S.ldgShowRev;
  const isBankAcc = !!(l.account && l.account.code === '1102');
  const isUnclearedBankChq = x => isBankAcc && !!(x.cheque_no || x.issue_date) && !x.cleared_date && x.status !== 'معكوس';
  const baseItems = (l.items || []).filter(x => showRev || (x.status !== 'معكوس' && !x.reversal && !/^عكس\s+قيد-/.test(String(x.description || '').trim())));
  const unclearedItems = baseItems.filter(isUnclearedBankChq);
  const unclearedAmt = +unclearedItems.reduce((s, x) => s + (+x.credit || 0), 0).toFixed(2);
  const rawItems = baseItems.filter(x => !isUnclearedBankChq(x));
  let parsed = rawItems.map(x => {
    const p = parseLedgerRow(x);
    const isChq = !!(x.cheque_no || x.issue_date);
    const cleared = x.cleared_date || '';
    const effDate = isChq ? (cleared || '9999') : (x.date || '9999');
    return { ...x, ...p, docNo: x.cheque_no || p.docNo, issue: x.issue_date || x.date, cleared, _effDate: effDate, _yr: String(x.date || '').slice(0, 4) };
  });
  if (S.ldgReorder && Array.isArray(S.ldgOrderIds)) {
    const byId = new Map(parsed.map(x => [String(x.line_id), x]));
    const out = [];
    S.ldgOrderIds.forEach(id => { const x = byId.get(String(id)); if (x) { out.push(x); byId.delete(String(id)); } });
    if (byId.size) [...byId.values()].sort(ledgerDefaultCmp).forEach(x => out.push(x));
    parsed = out;
  } else {
    parsed.sort(ledgerDefaultCmp);
  }
  let bal = Number(l.opening || 0);
  const all = parsed.map(x => {
    bal = +(bal + Number(x.debit || 0) - Number(x.credit || 0)).toFixed(2);
    return { ...x, _bal: bal };
  });
  const yr = S.ldgYear || '';
  const q = String(S.ldgQ || '').trim().toLowerCase();
  const years = [...new Set(all.map(x => x._yr).filter(Boolean))].sort().reverse();
  let openBal = Number(l.opening || 0);
  if (yr) {
    const prev = all.filter(x => x._yr < yr);
    openBal = prev.length ? prev[prev.length - 1]._bal : openBal;
  }
  const chrono = all.filter(x => (!yr || x._yr === yr) && (!q || `${x.date} ${x.docNo} ${x.who} ${x.desc}`.toLowerCase().includes(q)));
  const totIn = +chrono.reduce((s, x) => s + (+x.debit || 0), 0).toFixed(2);
  const totOut = +chrono.reduce((s, x) => s + (+x.credit || 0), 0).toFixed(2);
  let rows = S.ldgReorder ? chrono : sortLedgerRows(chrono);
  const st = S.ldgSort;
  if (!q && (S.ldgReorder || !st || (st.dir === 1 && ['issue', 'cleared', 'docNo'].includes(st.key)))) {
    let rb = openBal;
    rows = rows.map(x => { rb = +(rb + Number(x.debit || 0) - Number(x.credit || 0)).toFixed(2); return { ...x, _bal: rb }; });
  }
  const closeBal = !q ? +(openBal + totIn - totOut).toFixed(2) : (chrono.length ? chrono[chrono.length - 1]._bal : openBal);
  return { l, years, yr, q, showRev, openBal, rows, totIn, totOut, closeBal, unclearedCnt: unclearedItems.length, unclearedAmt };
}
function ledgerBodyHTML(openBal, yr, rows) {
  const re = !!S.ldgReorder;
  return `<tr class="open-row"><td colspan="8">رصيد أول المدة${yr ? ' في ' + yr + '-01-01' : ''}</td><td class="n">${money(openBal)}</td>${re ? '<td></td>' : ''}</tr>`
    + (rows.map((x, i) => `<tr data-entry="${x.entry_id}" class="${x.status === 'معكوس' ? 'rev-row' : ''}">
      <td class="c">${numAr(i + 1)}</td>
      <td class="c" style="white-space:nowrap">${dt(x.issue)}</td>
      <td class="c" style="white-space:nowrap">${x.docNo !== '—' ? `<span class="bnk-chq">${esc(x.docNo)}</span>` : '—'}</td>
      <td class="c" style="white-space:nowrap">${x.cleared ? dt(x.cleared) : '—'}</td>
      <td class="ldg-who" title="${esc(x.who)}"><b>${esc(x.who)}</b>${x.status === 'معكوس' ? ' <span class="pill bad">معكوس</span>' : ''}</td>
      <td class="ldg-desc">${esc(cleanDesc(x.desc, x.who))}</td>
      <td class="n bnk-in" style="white-space:nowrap">${+x.debit ? money(x.debit) : '—'}</td>
      <td class="n bnk-out" style="white-space:nowrap">${+x.credit ? money(x.credit) : '—'}</td>
      <td class="n bnk-bal" style="white-space:nowrap">${money(x._bal)}</td>
      ${re ? `<td class="c" style="white-space:nowrap"><span style="display:inline-flex;gap:3px"><button class="btn sm sec" type="button" data-ldgmv="up:${x.line_id}" title="تحريك لأعلى"${i === 0 ? ' disabled' : ''}>▲</button><button class="btn sm sec" type="button" data-ldgmv="dn:${x.line_id}" title="تحريك لأسفل"${i >= rows.length - 1 ? ' disabled' : ''}>▼</button></span></td>` : ''}
    </tr>`).join('') || `<tr><td colspan="${re ? 10 : 9}" class="c">لا توجد حركات مطابقة</td></tr>`);
}
function ledgerView() {
  const { l, years, yr, q, showRev, openBal, rows, totIn, totOut, closeBal, unclearedCnt, unclearedAmt } = ledgerPrepared();
  const accTitle = l.account ? `${l.account.code} — ${l.account.name}` : 'كشف الحساب';
  const canEdit = can('treasury.cheque.issue') || can('finance.journal');
  const hasManual = (l.items || []).some(x => x.sort_order != null);
  const re = !!S.ldgReorder;
  return `<div class="row" style="margin-bottom:10px;flex-wrap:wrap;gap:6px">
    <a href="#/trial" class="btn sm sec" style="text-decoration:none">→ الميزان</a>
    <span class="sp"></span>
    ${canEdit && !re ? `<button class="btn sm sec" type="button" data-act="ldgReorderOn" title="ترتيب حركات كشف الحساب يدوياً (أعلى / أسفل) لمطابقة كشف البنك الورقي">↕️ ترتيب يدوي${hasManual ? ' ✓' : ''}</button>` : ''}
    <button class="btn sm gold" type="button" data-act="ledgerPrint">🖨️ طباعة كشف الحساب (A4 عمودي)</button>
    <button class="btn sm sec" type="button" data-act="ledgerExcel">⬇️ Excel</button>
    <button class="btn sm sec" type="button" data-act="opsRepOpen">📑 كشف العمليات والشيكات</button>
  </div>
  ${re ? `<div class="card row" style="background:#fffbeb;border:1px solid #f59e0b;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px">
    <span style="flex:1;min-width:200px"><b>↕️ وضع الترتيب اليدوي:</b> استخدم أزرار <b>▲ أعلى</b> و <b>▼ أسفل</b> لترتيب الحركات (إيداعات، شيكات، عمولات) وفق كشف البنك الورقي مع تحديث الرصيد المتحرك تلقائياً، ثم اضغط «تأكيد وحفظ الترتيب».</span>
    <button class="btn sm" type="button" data-act="ldgReorderSave">✓ تأكيد وحفظ الترتيب</button>
    <button class="btn sm sec" type="button" data-act="ldgReorderReset" title="العودة للترتيب التلقائي (تاريخ الصرف ثم تاريخ الشيك ثم رقم الشيك)">↺ الترتيب التلقائي</button>
    <button class="btn sm sec" type="button" data-act="ldgReorderCancel">إلغاء</button>
  </div>` : ''}
  <div class="card">
    <div class="row" style="justify-content:space-between;flex-wrap:wrap;gap:8px;margin-bottom:10px">
      <h2 style="margin:0">🏦 كشف حساب: ${esc(accTitle)}</h2>
      <div class="row" style="gap:6px;flex-wrap:wrap;align-items:center">
        <select class="input" id="ldgYear" style="width:auto;min-width:120px;padding:6px 10px"${re ? ' disabled' : ''}>
          <option value="">كل السنوات</option>
          ${years.map(y => `<option value="${y}" ${y === yr ? 'selected' : ''}>سنة ${y}</option>`).join('')}
        </select>
        <input class="input" id="ldgQ" value="${esc(q)}" placeholder="🔎 بحث بالشيك أو المستفيد أو البيان…" style="width:210px;padding:6px 10px"${re ? ' disabled' : ''}>
        <label style="display:inline-flex;align-items:center;gap:5px;font-size:12.5px;cursor:pointer"><input type="checkbox" id="ldgShowRev" ${showRev ? 'checked' : ''}${re ? ' disabled' : ''}> إظهار المعكوس</label>
        <span class="pill">${numAr(rows.length)} حركة</span>
      </div>
    </div>
    <div class="tiles" style="grid-template-columns:repeat(4,1fr);margin-bottom:12px">
      <div class="tile"><i>🏦</i><b>${money(openBal)}</b><small>رصيد أول المدة</small></div>
      <div class="tile"><i style="color:var(--ok)">⬆️</i><b style="color:var(--ok)">${money(totIn)}</b><small>إجمالي الوارد (+)</small></div>
      <div class="tile"><i style="color:var(--bad)">⬇️</i><b style="color:var(--bad)">${money(totOut)}</b><small>إجمالي المنصرف (−)</small></div>
      <div class="tile"><i>⚖️</i><b>${money(closeBal)}</b><small>الرصيد الختامي</small></div>
    </div>
    ${unclearedCnt ? `<div class="alert warn" style="margin-bottom:10px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px">
      <span>⏳ <b>ملاحظة مطابقة بنكية:</b> يوجد <b>${numAr(unclearedCnt)}</b> شيك صادر لم يُصرف من البنك بعد بقيمة <b>${money(unclearedAmt)} ج.م</b> — مُستبعدة من هذا الكشف البنكي النهائي وتظهر في سجل الشيكات تحت بند «شيكات لم تُصرف».</span>
      <a href="#/cheques" class="btn sm sec" style="text-decoration:none">عرض الشيكات غير المنصرفة ←</a>
    </div>` : ''}
    <div class="bnk-stmt-wrap">
      <table class="bnk-stmt-tbl">
        <thead><tr>
          <th class="c" style="width:3.5%">م</th>
          <th class="c" data-ldgs="issue" style="width:9.5%;cursor:pointer">تاريخ الإصدار${ldgArrow('issue')}</th>
          <th class="c" data-ldgs="docNo" style="width:11%;cursor:pointer">رقم الشيك${ldgArrow('docNo')}</th>
          <th class="c" data-ldgs="cleared" style="width:9.5%;cursor:pointer">تاريخ الصرف${ldgArrow('cleared')}</th>
          <th data-ldgs="who" style="width:23.5%;cursor:pointer">الاسم${ldgArrow('who')}</th>
          <th data-ldgs="desc" style="width:16%;cursor:pointer">البيان${ldgArrow('desc')}</th>
          <th class="n" data-ldgs="debit" style="width:9%;cursor:pointer">وارد (+)${ldgArrow('debit')}</th>
          <th class="n" data-ldgs="credit" style="width:9%;cursor:pointer">منصرف (−)${ldgArrow('credit')}</th>
          <th class="n" data-ldgs="bal" style="width:9%;cursor:pointer">الرصيد${ldgArrow('bal')}</th>
          ${re ? '<th class="c" style="width:7%">ترتيب</th>' : ''}
        </tr></thead>
        <tbody id="ldgBody">${ledgerBodyHTML(openBal, yr, rows)}</tbody>
        <tfoot><tr>
          <th colspan="6">الإجمالي والرصيد الختامي (${numAr(rows.length)} حركة)</th>
          <th class="n bnk-in">${money(totIn)}</th>
          <th class="n bnk-out">${money(totOut)}</th>
          <th class="n bnk-bal">${money(closeBal)}</th>
          ${re ? '<th></th>' : ''}
        </tr></tfoot>
      </table>
    </div>
  </div>`;
}
function shortLedgerDesc(desc, who) {
  const s = cleanDesc(desc, who);
  if (!s || s === '—') return '—';
  const rules = [
    [/رصيد\s*افتتاحي/, 'رصيد افتتاحي'],
    [/زواج/, 'رعاية زواج'],
    [/وفاة/, 'رعاية وفاة'],
    [/علاج|مرض|طبي/, 'رعاية علاج'],
    [/معاش|تقاعد/, 'حفل معاش'],
    [/اشتراكات/, 'اشتراكات رحلة'],
    [/رد\s*عهدة/, 'رد عهدة'],
    [/فائض\s*تسوية/, 'فائض تسوية'],
    [/posline|موقع/i, 'موقع المسابقة'],
    [/مسابقة/, 'مسابقة رمضان'],
    [/إفطار|افطار/, 'إفطار رمضان'],
    [/انتخابات|مشاركة\s*وطنية/, 'مشاركة وطنية'],
    [/فلسطين/, 'مناصرة فلسطين'],
    [/أكتوبر|اكتوبر/, 'نصر أكتوبر'],
    [/شرم/, 'رحلة شرم'],
    [/إسكندرية|اسكندرية/, 'رحلة إسكندرية'],
    [/المتحف/, 'رحلة المتحف'],
    [/الفيوم/, 'رحلة الفيوم'],
    [/رحلة/, 'مصروفات رحلة'],
    [/الكتب|كتب/, 'نقل كتب'],
    [/عزاء/, 'مصاريف عزاء'],
    [/أتوبيس|اتوبيس|رفح/, 'تأجير أتوبيسات'],
    [/إعداد\s*ميزاني|ميزانيات/, 'إعداد ميزانيات'],
    [/سلفة/, 'سلفة مؤقتة'],
    [/شهادة\s*أرصدة/, 'شهادة أرصدة'],
    [/دفتر\s*شيكات|دفاتر\s*شيكات/, 'دفتر شيكات'],
    [/كشف\s*حساب/, 'كشف حساب'],
    [/بريد|مطبوعات/, 'رسوم بريدية'],
    [/رسوم\s*بنكية|عمولات|عمولة|مصاريف\s*بنكية/, 'عمولة بنكية'],
    [/تحويل|النقابة\s*العامة|مستحقات/, 'تحويل نقابة'],
    [/إيداع|ايداع|توريد/, 'إيداع بنكي'],
    [/عهدة/, 'عهدة مؤقتة'],
  ];
  for (const [re, lbl] of rules) { if (re.test(s)) return lbl; }
  const cleaned = s
    .replace(/^(?:بند\s*خاص|مصروف\s*إداري|مخصص\s*لجنة|ميزانية\s*تشغيل|أخرى|مصروفات|صرف)\s*[—–\-:]?\s*/g, '')
    .replace(/[—–\-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const words = (cleaned || s).split(' ').filter(Boolean);
  return words.slice(0, 2).join(' ');
}
function ledgerStatementHTML(periodOpts) {
  const base = ledgerPrepared();
  const l = base.l || {};
  const acc = l.account || {};
  const today = todayEg();
  const mode = (periodOpts && periodOpts.mode) || (base.yr ? 'year' : 'all');
  let pFrom = '', pTo = '', periodLbl = 'كامل الدورة', subLbl = 'كشف الحركة التفصيلي بالرصيد المتحرك عن كامل الفترة', openLbl = 'رصيد أول المدة';
  const qNames = { 1: ['الربع الأول', '01-01', '03-31'], 2: ['الربع الثاني', '04-01', '06-30'], 3: ['الربع الثالث', '07-01', '09-30'], 4: ['الربع الرابع', '10-01', '12-31'] };
  if (mode === 'year') {
    const y = (periodOpts && periodOpts.year) || base.yr || String(new Date().getFullYear());
    pFrom = `${y}-01-01`; pTo = `${y}-12-31`;
    periodLbl = `عام ${y}`;
    subLbl = `كشف الحركة التفصيلي بالرصيد المتحرك عن عام ${y}`;
    openLbl = `رصيد أول المدة في ${fmtDate(pFrom)}`;
  } else if (mode === 'quarter') {
    const y = (periodOpts && periodOpts.year) || base.yr || String(new Date().getFullYear());
    const qn = +(periodOpts && periodOpts.quarter) || 1;
    const [qTitle, d1, d2] = qNames[qn] || qNames[1];
    pFrom = `${y}-${d1}`; pTo = `${y}-${d2}`;
    periodLbl = `${qTitle} ${y}`;
    subLbl = `كشف الحركة التفصيلي بالرصيد المتحرك عن ${qTitle} لعام ${y} (${fmtDate(pFrom)} — ${fmtDate(pTo)})`;
    openLbl = `رصيد أول المدة في ${fmtDate(pFrom)}`;
  } else if (mode === 'range') {
    pFrom = (periodOpts && periodOpts.from) || '';
    pTo = (periodOpts && periodOpts.to) || '';
    periodLbl = pFrom && pTo ? `${fmtDate(pFrom)} — ${fmtDate(pTo)}` : pFrom ? `من ${fmtDate(pFrom)}` : pTo ? `حتى ${fmtDate(pTo)}` : 'كامل الدورة';
    subLbl = `كشف الحركة التفصيلي بالرصيد المتحرك عن الفترة (${periodLbl})`;
    if (pFrom) openLbl = `رصيد أول المدة قبل ${fmtDate(pFrom)}`;
  }

  let openBal = Number(l.opening || 0);
  let rows = base.rows;
  let totIn = base.totIn, totOut = base.totOut, closeBal = base.closeBal;

  if (mode !== 'all' && (pFrom || pTo)) {
    // إعادة الفلترة على كامل الحركات المرتّبة مع احتساب رصيد أول المدة الدقيق قبل بداية الفترة
    const savedYr = S.ldgYear, savedQ = S.ldgQ;
    S.ldgYear = ''; S.ldgQ = '';
    const full = ledgerPrepared();
    S.ldgYear = savedYr; S.ldgQ = savedQ;
    const rowDt = x => (x._effDate && x._effDate !== '9999') ? x._effDate : String(x.date || '');
    openBal = Number(l.opening || 0);
    const filtered = [];
    full.rows.forEach(x => {
      const d = rowDt(x);
      if (pFrom && d && d < pFrom) {
        openBal = +(openBal + Number(x.debit || 0) - Number(x.credit || 0)).toFixed(2);
      } else if ((!pFrom || !d || d >= pFrom) && (!pTo || !d || d <= pTo)) {
        filtered.push(x);
      }
    });
    let rb = openBal;
    rows = filtered.map(x => {
      rb = +(rb + Number(x.debit || 0) - Number(x.credit || 0)).toFixed(2);
      return { ...x, _bal: rb };
    });
    totIn = +rows.reduce((s, x) => s + (+x.debit || 0), 0).toFixed(2);
    totOut = +rows.reduce((s, x) => s + (+x.credit || 0), 0).toFixed(2);
    closeBal = +(openBal + totIn - totOut).toFixed(2);
  }

  return erpDoc({
    kind: 'كشف حساب بنكي مؤسسي', code: 'STMT-' + (acc.code || 'ACC'),
    refLbl: S.bankNo ? 'رقم الحساب البنكي' : 'رقم الحساب', refNo: S.bankNo ? S.bankNo.no : (acc.code || '1102'), date: today,
    ctrl: [...(S.bankNo && S.bankNo.bank ? [['البنك', S.bankNo.bank]] : []), ['الفترة', periodLbl], ['عدد الحركات', `${numAr(rows.length)} حركة`]],
    title: `كشف حساب — ${esc(acc.name || '')} (${esc(acc.code || '')})`,
    sub: subLbl,
    status: `${numAr(rows.length)} حركة`, statusCls: 'ok',
    body: `<div class="ed-kpi4">
        <div class="ed-kpi"><small>رصيد أول المدة</small><b>${money(openBal)} ج.م</b></div>
        <div class="ed-kpi green"><small>إجمالي الوارد (+)</small><b>${money(totIn)} ج.م</b></div>
        <div class="ed-kpi rose"><small>إجمالي المنصرف (−)</small><b>${money(totOut)} ج.م</b></div>
        <div class="ed-kpi amber"><small>الرصيد الختامي</small><b>${money(closeBal)} ج.م</b></div>
      </div>
      <div class="bnk-a4-wrap">
      <table class="ed-tbl bnk-a4">
        <thead><tr>
          <th class="c bnk-seq" style="width:4.5%">م</th>
          <th class="c" style="width:9.5%">الإصدار</th>
          <th class="c" style="width:11.5%">رقم الشيك</th>
          <th class="c" style="width:9.5%">الصرف</th>
          <th style="width:26%">الاسم</th>
          <th style="width:12%">البيان</th>
          <th class="n" style="width:8.5%">وارد (+)</th>
          <th class="n" style="width:8.5%">منصرف (−)</th>
          <th class="n" style="width:10%">الرصيد</th>
        </tr></thead>
        <tbody>
          <tr class="bnk-open"><td colspan="8" style="color:#065f46">${esc(openLbl)}</td><td class="n ed-in">${money(openBal)}</td></tr>
          ${rows.map((x, i) => `<tr${x.status === 'معكوس' ? ' style="background:#fef2f2;color:#991b1b"' : ''}>
            <td class="c bnk-seq">${numAr(i + 1)}</td>
            <td class="c">${dt(x.issue)}</td>
            <td class="c"><span class="dt">${esc(x.docNo)}</span></td>
            <td class="c">${x.cleared ? dt(x.cleared) : '—'}</td>
            <td class="bnk-who"><b>${esc(x.who)}</b>${x.status === 'معكوس' ? ' [معكوس]' : ''}</td>
            <td class="bnk-desc">${esc(shortLedgerDesc(x.desc, x.who))}</td>
            <td class="n ${+x.debit ? 'ed-in' : ''}">${+x.debit ? money(x.debit) : '—'}</td>
            <td class="n ${+x.credit ? 'ed-out' : ''}">${+x.credit ? money(x.credit) : '—'}</td>
            <td class="n ed-bal">${money(x._bal)}</td>
          </tr>`).join('') || '<tr><td colspan="9" class="c">لا توجد حركات خلال الفترة المحددة</td></tr>'}
        </tbody>
        <tfoot><tr>
          <th colspan="6">الإجمالي والرصيد الختامي (${numAr(rows.length)} حركة)</th>
          <th class="n ed-in">${money(totIn)}</th>
          <th class="n ed-out">${money(totOut)}</th>
          <th class="n ed-bal">${money(closeBal)}</th>
        </tr></tfoot>
      </table>
      </div>`
  });
}
function journalDescCell(e) {
  let raw = String(e.description || '').replace(/\s+/g, ' ').trim();
  const tags = [];
  const pull = (re, fmt) => { raw = raw.replace(re, (...m) => { const t = fmt(...m); if (t) tags.push(t); return ' '; }); };
  // استخراج المراجع إلى وسوم أنيقة بدلاً من تكديسها كنص مذكرة
  pull(/عكس\s+(قيد-[\d-]+)\s*:?\s*/g, (_, a) => `عكس ${a}`);
  pull(/\(?(قيد-[\d-]+)\)?/g, (_, a) => a);
  pull(/شيك\s+(\d{4,18})/g, (_, a) => `شيك ${a}`);
  pull(/طلب\s+منحة-([\d-]+)/g, (_, a) => `منحة-${a}`);
  pull(/قبض-([\d-]+)/g, (_, a) => `قبض-${a}`);
  pull(/ACT-([\d-]+)/g, (_, a) => `نشاط ${a}`);
  raw = raw.replace(/^[\s—–\-:،·]+|[\s—–\-:،·]+$/g, '');
  // اختصار صيغ التصحيح والعكس الطويلة
  raw = raw.replace(/^تصحيح طرف\s*:\s*إسناد\s+/i, '').replace(/\s*—\s*رد سداد\s*$/i, '').replace(/^حذف نشاط\s*$/i, 'إلغاء نشاط ورد سداد').replace(/^إلغاء(\s*[—–-]|\s*$)/, 'إلغاء شيك$1');
  const parts = cleanDesc(raw).split(/\s+[—–]\s+/).map(x => x.trim()).filter(Boolean);
  const title = parts.slice(0, 2).join(' — ') || cleanDesc(e.description) || '—';
  const rest = parts.slice(2).join(' · ');
  if (rest) tags.push(rest);
  const uniq = [...new Set(tags)].slice(0, 3);
  return `<div class="jrn-desc"><b class="jrn-t">${esc(title)}</b>${uniq.length ? `<div class="jrn-tags">${uniq.map(t => `<span>${esc(t)}</span>`).join('')}</div>` : ''}</div>`;
}
const jrnSrcPill = src => {
  const m = { 'شيك': 'chq', 'تسوية': 'stl', 'قبض': 'rcpt', 'عكس': 'rev', 'يدوي': 'man' };
  return `<span class="jrn-src ${m[src] || ''}">${esc(src || '—')}</span>`;
};
function entriesView() {
  const all = S.entries || [], sf = (S.entF || {}).src || '';
  const list = sf ? all.filter(e => e.source === sf) : all;
  const srcs = [['', 'الكل'], ['شيك', 'شيكات'], ['تسوية', 'تسويات'], ['قبض', 'مقبوضات'], ['عكس', 'قيود عكسية']];
  const tot = list.filter(e => e.status !== 'معكوس').reduce((a, e) => a + (+e.total || 0), 0);
  return finTabs('#/entries') + `<div class="card jrn-bar">
    <form id="ef" class="row" style="flex:1;min-width:240px">
      <input class="input" style="flex:1" name="q" value="${esc((S.entF || {}).q || '')}" placeholder="🔎 بحث في البيان أو رقم القيد أو الشيك…">
      <button class="btn">بحث</button>
    </form>
    <div class="stl-segs">${srcs.map(([k, l]) => `<button type="button" class="${sf === k ? 'on' : ''}" data-entsrc="${k}">${l}</button>`).join('')}</div>
    <button class="btn sec" type="button" data-act="opsRepOpen">🖨️ كشف العمليات والشيكات</button>
  </div>
  <div class="jrn-wrap">${grid('ent', [
    { t: 'التاريخ', v: e => dt(e.entry_date), raw: e => e.entry_date },
    { t: 'رقم القيد', v: e => `<span class="jrn-no dt">${esc(e.entry_no)}</span>`, raw: e => e.entry_no },
    { t: 'البيان', v: e => journalDescCell(e), raw: e => cleanDesc(e.description) },
    { t: 'المصدر', v: e => jrnSrcPill(e.source), raw: e => e.source },
    { t: 'الحالة', v: e => e.status === 'معكوس' ? '<span class="pill bad">معكوس</span>' : `<span class="pill ok">${esc(e.status || 'مرحّل')}</span>`, raw: e => e.status },
    { t: 'القيمة', v: e => `<b class="jrn-amt">${money(e.total)}</b>`, raw: e => +e.total, num: true },
  ], list, { title: '📒 دفتر اليومية', file: 'journal', attr: e => `data-entry="${e.id}"`, empty: 'لا قيود',
    foot: `<tr><td colspan="5"><b>إجمالي القيود الفعالة (${numAr(list.filter(e => e.status !== 'معكوس').length)} قيد)</b></td><td class="n"><b>${money(tot)}</b></td></tr>` })}</div>`;
}
function entryModal(e) {
  return `<h3>${esc(e.entry_no)} <small class="muted">${dt(e.entry_date)}</small></h3><p>${esc(e.description)}</p>
    ${e.decision ? `<p class="muted">قرار ${esc(e.decision.decision_no)} — ${esc(e.decision.text)}</p>` : ''}
    ${(e.lines || []).map(l => `<div class="kv"><span><b>${esc(l.account)}</b> ${esc(l.name)}${l.party ? '<br><small class="muted">' + esc(l.party) + '</small>' : ''}</span>
      <span>${+l.debit ? 'مدين ' + money(l.debit) : 'دائن ' + money(l.credit)}</span></div>`).join('')}
    ${e.status === 'معكوس' ? '<div class="alert warn">هذا القيد معكوس</div>' : ''}
    ${docsBox('entry', e.id, '📎 مستندات القيد').replace('class="card docbox"', 'class="docbox inl"')}
    <div class="acts">${e.status === 'مرحّل' && e.source === 'شيك' && can('users.manage') ? '<button class="btn gold" data-act="editEntryChq">✏️ تعديل الشيك (المدير)</button>' : ''}
      ${e.status === 'مرحّل' && ['قبض', 'رسوم بنكية', 'إيداع'].includes(e.source) && can('users.manage') ? '<button class="btn gold" data-act="editEntryRcpt">✏️ تعديل السند (المدير)</button><button class="btn bad" data-act="delEntryRcpt">🗑️ حذف السند</button>' : ''}
      ${e.status === 'مرحّل' && can('finance.journal') ? '<button class="btn bad" data-act="revEntry">قيد عكسي</button>' : ''}
      <button class="btn sec" type="button" data-close>إغلاق</button></div>`;
}
function chequeForm(nextNo = '') {
  const today = todayEg();
  const decs = (S.decOpts || []).map(d => `<option value="${d.id}">${esc(d.decision_no)} — ${esc(String(d.text || '').slice(0, 65))}</option>`).join('');
  return `<h3>⚡ إصدار شيك بنكي مباشر</h3>
    
    <form id="chf">
    <div class="form-sec"><div class="form-sec-hd"><span>🧾 بيانات الشيك والمستفيد</span>${nextNo ? `<small class="muted">الرقم المقترح من الدفتر النشط: <b class="dt">${esc(nextNo)}</b></small>` : ''}</div>
      <div class="grid3">
        <label class="f"><span>طبيعة الصرف</span><select class="input" name="purpose" id="chPurpose">${options(PAY_PURPOSES, 'عهدة', false)}</select></label>
        <label class="f"><span>المبلغ (ج.م)</span><input class="input" name="amount" inputmode="decimal" required placeholder="0.00"></label>
        <label class="f"><span>تاريخ الإصدار</span><input class="input" type="date" name="date" value="${today}" required></label>
      </div>
      <div class="grid2">
        <label class="f"><span>المستفيد (الاسم كما يُحرر في الشيك)</span><input class="input" name="payee_name" required list="partyList2" placeholder="اسم العضو أو المورد أو الجهة"><datalist id="partyList2">${(S.partyNames || []).map(n => `<option value="${esc(n)}">`).join('')}</datalist></label>
        <label class="f"><span>رقم الشيك البنكي</span><input class="input" name="cheque_no" inputmode="numeric" dir="ltr" value="${esc(nextNo || '')}" placeholder="من دفتر الشيكات النشط"></label>
      </div>
      <div class="grid2">
        <label class="f"><span>الرقم الوظيفي (اختياري — إن كان عضواً)</span><input class="input" name="person_job" inputmode="numeric" dir="ltr" placeholder="مثال: 97117"></label>
        <label class="f" id="chAcc"><span>بند / حساب المصروف</span><select class="input" name="expense_account">${(S.accounts || []).filter(a => a.postable && a.type === 'مصروفات')
          .map(a => `<option value="${a.code}">${a.code} — ${esc(a.name)}</option>`).join('')}</select></label>
      </div>
    </div>
    <div class="form-sec"><div class="form-sec-hd"><span>⚖️ السند الإداري والبيان</span></div>
      <label class="f"><span>قرار مجلس الإدارة (اختياري — للصرف غير اللائحي أو الاستثنائي فقط)</span><select class="input" name="decision_id"><option value="">— بدون قرار (صرف لائحي / ضمن الصلاحية المعتمدة) —</option>${decs}</select></label>
      <label class="f"><span>البيان التفصيلي للصرف</span><input class="input" name="notes" placeholder="وذلك قيمة…"></label>
    </div>
    <div id="chqCustAlert"></div><div id="polMsg"></div><div id="ferr"></div>
    <div class="acts"><button class="btn gold" type="submit">🧾 إصدار الشيك وترحيل القيد</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`;
}

function payReqForm() {
  const today = todayEg();
  const decs = (S.decOpts || []).map(d => `<option value="${d.id}">${esc(d.decision_no)} — ${esc(String(d.text || '').slice(0, 65))}</option>`).join('');
  const accs = (S.accounts || []).filter(a => a.postable && a.type === 'مصروفات')
    .map(a => `<option value="${a.code}">${a.code} — ${esc(a.name)}</option>`).join('');
  return `<h3>📝 طلب صرف واستخراج شيك بنكي (إذن صرف)</h3>
    <div class="alert" style="margin-bottom:10px;font-size:12.5px">🛡️ <b>الدورة المالية والمحاسبية السليمة:</b> يُسجَّل الطلب للمراجعة والاعتماد مع فصل المهام، <b>ولا يُرحَّل أي قيد محاسبي</b> إلا عند استخراج الشيك الفعلي بعد الاعتماد.</div>
    <form id="prqf">
      <div class="form-sec"><div class="form-sec-hd"><span>👤 الجهة / المستفيد وطبيعة الصرف</span></div>
        <div class="grid3">
          <label class="f"><span>طبيعة الصرف</span><select class="input" name="purpose" id="prqPurpose">${options(PAY_PURPOSES, 'مصروف', false)}</select></label>
          <label class="f"><span>المبلغ المطلوب (ج.م)</span><input class="input" name="amount" inputmode="decimal" required placeholder="0.00"></label>
          <label class="f"><span>تاريخ الطلب</span><input class="input" type="date" name="date" value="${today}" required></label>
        </div>
        <label class="f" id="prqSettleWrap" hidden style="flex-direction:row;align-items:center;gap:8px;margin-top:6px"><input type="checkbox" name="requires_settlement" id="prqSettle"> <span>يُصرف كسلفة / عهدة نشاط تحت التسوية (يُقيد على حساب 1103 لحين تقديم الفواتير)</span></label>
        <div class="grid2" style="margin-top:6px">
          <div class="f"><span>بحث سريع عن عضو (اختياري — بالاسم أو الرقم الوظيفي)</span>
            <div class="mlookup"><input class="input" id="prqMemQ" autocomplete="off" placeholder="🔎 اكتب اسم العضو أو رقمه الوظيفي…"><div class="mlookup-list" id="prqMemList" hidden></div></div>
            <input type="hidden" name="person_id" id="prqPid">
            <div id="prqPicked"></div>
          </div>
          <label class="f"><span>اسم المستفيد كما يُكتب في الشيك (عضو / مورد / جهة)</span>
            <input class="input" name="payee_name" id="prqPayee" required list="partyListReq" placeholder="اسم المستفيد أو الشركة الموردة">
            <datalist id="partyListReq">${(S.partyNames || []).map(n => `<option value="${esc(n)}">`).join('')}</datalist>
          </label>
        </div>
      </div>
      <div class="form-sec"><div class="form-sec-hd"><span>📒 التوجيه المحاسبي والمستندات المؤيدة</span></div>
        <div class="grid2">
          <label class="f" id="prqAcc"><span>بند المصروف بالموازنة ودليل الحسابات</span><select class="input" name="expense_account">${accs}</select></label>
          <label class="f"><span>المستندات المؤيدة المرفقة</span><input class="input" name="supporting_docs" placeholder="مثال: فاتورة ضريبية رقم … / ٣ عروض أسعار / مذكرة عرض"></label>
        </div>
        <label class="f"><span>البيان التفصيلي والغرض من استخراج الشيك</span><textarea class="input" name="description" rows="2" required placeholder="اكتب تفاصيل العملية والغرض من الصرف بوضوح…"></textarea></label>
        <label class="f"><span>قرار مجلس الإدارة (اختياري — للصرف غير اللائحي أو لتجاوز حد الاعتماد المباشر)</span>
          <select class="input" name="decision_id"><option value="">— بدون قرار مجلس (صرف لائحي / ضمن الصلاحية المالية) —</option>${decs}</select></label>
      </div>
      <div id="polMsg"></div><div id="ferr"></div>
      <div class="acts"><button class="btn gold" type="submit">📤 تقديم طلب الصرف للاعتماد</button><button class="btn sec" type="button" data-close>إلغاء</button></div>
    </form>`;
}

function payApproveModalHTML(r) {
  const decs = (S.decOpts || []).map(d => `<option value="${d.id}" ${r.decision_id === d.id ? 'selected' : ''}>${esc(d.decision_no)} — ${esc(String(d.text || '').slice(0, 65))}</option>`).join('');
  return `<h3>✓ اعتماد إذن الصرف (${esc(r.req_no)})</h3>
    <div class="form-sec" style="background:#f8fafc">
      ${kvh('المستفيد', `<b>${esc(r.payee_name)}</b>`)}${kvh('المبلغ المطلوب', `<b style="font-size:16px;color:var(--brand)">${money(r.amount)} ج.م</b>`)}
      ${kvh('التوجيه المحاسبي', r.requires_settlement ? '1103 — عُهد تحت التسوية' : esc((r.expense_account || '') + ' — ' + (r.account_name || '')))}
      ${kvh('البيان', esc(r.description))}${kvh('مقدّم الطلب', esc(r.requested_by_name || '—'))}
    </div>
    <form id="papf">
      <label class="f"><span>ربط بقرار مجلس إدارة (اختياري — مطلوب فقط إن تجاوز المبلغ حد صلاحيتك المباشر)</span>
        <select class="input" name="decision_id"><option value="">— بدون قرار (اعتماد ضمن الصلاحية اللائحية) —</option>${decs}</select></label>
      <label class="f"><span>ملاحظة الاعتماد / التوجيه لأمين الصندوق (اختياري)</span><input class="input" name="note" placeholder="مثال: راجعت الفاتورة الضريبية ويُصرف بشيك…"></label>
      <div id="ferr"></div>
      <div class="acts"><button class="btn" type="submit">✓ اعتماد وإحالة لاستخراج الشيك</button><button class="btn sec" type="button" data-close>إلغاء</button></div>
    </form>`;
}

function issueChequeModalHTML(o) {
  const today = todayEg();
  const decs = o.allowDecision ? (S.decOpts || []).map(d => `<option value="${d.id}" ${o.decision_id === d.id ? 'selected' : ''}>${esc(d.decision_no)} — ${esc(String(d.text || '').slice(0, 60))}</option>`).join('') : '';
  return `<h3>🧾 استخراج وإصدار الشيك البنكي (${esc(o.refNo)})</h3>
    <div class="form-sec" style="background:#fffdf7;border-color:#ead89c">
      ${kvh('يُحرر الشيك لأمر', `<b>${esc(o.payee)}</b>`)}${kvh('صافي مبلغ الشيك', `<b style="font-size:17px;color:var(--brand)">${money(o.amount)} ج.م</b>`)}
      ${kvh('تفقيط المبلغ', `<span style="font-size:12.5px;font-weight:700;color:var(--brand)">${esc(typeof tafqeet === 'function' ? tafqeet(o.amount) : '')}</span>`)}
      ${kvh('القيد الآلي عند الإصدار', `مدين: <b>${esc(o.debitLabel)}</b> ⇐ دائن: <b>1102 البنك (الحساب الجاري)</b>`)}
    </div>
    <form id="ichqf">
      <div class="grid2">
        <label class="f"><span>رقم الشيك البنكي ${o.nextNo ? '<small class="muted">(مقترح تلقائياً من الدفتر)</small>' : ''}</span>
          <input class="input" name="cheque_no" inputmode="numeric" dir="ltr" value="${esc(o.nextNo || '')}" placeholder="رقم الورقة من الدفتر النشط"></label>
        <label class="f"><span>تاريخ تحرير وإصدار الشيك</span>
          <input class="input" type="date" name="date" value="${today}" required></label>
      </div>
      ${o.allowDecision ? `<label class="f"><span>قرار مجلس الإدارة (اختياري)</span><select class="input" name="decision_id"><option value="">— بدون قرار (معتمد لائحياً) —</option>${decs}</select></label>` : ''}
      <div id="ferr"></div>
      <div class="acts"><button class="btn gold" type="submit">🧾 تأكيد إصدار الشيك وترحيل القيد</button><button class="btn sec" type="button" data-close>إلغاء</button></div>
    </form>`;
}

function staffGrantForm() {
  const today = todayEg();
  const types = S.grtTypes || [];
  const decs = (S.decOpts || []).map(d => `<option value="${d.id}">${esc(d.decision_no)} — ${esc(String(d.text || '').slice(0, 60))}</option>`).join('');
  return `<h3>🎁 إنشاء طلب استخراج منحة اجتماعية</h3>
    
    <form id="sgf">
      <div class="form-sec"><div class="form-sec-hd"><span>👤 ١. بيانات العضو والتحقق من الاستحقاق</span></div>
        <div class="f"><span>ابحث بالاسم أو الرقم الوظيفي أو رقم الموبايل</span>
          <div class="mlookup"><input class="input" id="sgMemQ" autocomplete="off" placeholder="🔎 مثال: اسم العضو أو الرقم الوظيفي…"><div class="mlookup-list" id="sgMemList" hidden></div></div>
        </div>
        <input type="hidden" name="personId" id="sgPid"><input type="hidden" name="jobId" id="sgJob">
        <div id="sgPicked"></div>
      </div>
      <div class="form-sec"><div class="form-sec-hd"><span>🎁 ٢. نوع المنحة والواقعة والمستفيد</span><span id="sgRateHint" class="pill gold"></span></div>
        <div class="grid2">
          <label class="f"><span>نوع المنحة الاجتماعية</span><select class="input" name="type" id="sgType">${types.map(t => `<option value="${t.code}">${esc(t.name)}${t.amount ? ' — ' + Number(t.amount).toLocaleString('ar-EG') + ' ج.م' : ''}</option>`).join('')}</select></label>
          <label class="f"><span>تاريخ الواقعة الفعلي</span><input class="input" type="date" name="event_date" id="sgDate" value="${today}" required></label>
        </div>
        <label class="f"><span>المستفيد / صاحب الواقعة</span>
          <select class="input" name="who" id="sgWho">
            <option value="self">العضو نفسه (أو وفاة العضو)</option>
            <option value="other">فرد أسرة (إدخال الاسم والصلة يدوياً)</option>
          </select>
        </label>
        <div class="grid2" id="sgOther" hidden style="margin-top:6px">
          <label class="f"><span>اسم فرد الأسرة رباعياً</span><input class="input" name="subject_name" placeholder="الاسم كما في شهادة الواقعة"></label>
          <label class="f"><span>صلة القرابة بالعضو</span><select class="input" name="subject_relation">${options(['أب', 'أم', 'زوج', 'زوجة', 'ابن', 'ابنة'], 'ابن', false)}</select></label>
        </div>
      </div>
      <div class="form-sec"><div class="form-sec-hd"><span>📎 ٣. مطابقة المسوّغات والسند الإداري</span></div>
        <div id="sgDocsBox" style="margin-bottom:8px"></div>
        <label class="f" style="flex-direction:row;align-items:center;gap:8px;padding:8px 10px;background:#f0fdf4;border:1px solid #bbf7d0;border-radius:10px;cursor:pointer">
          <input type="checkbox" name="staff_verified" id="sgVerified" checked>
          <span><b>تم استلام ومطابقة المستندات المعلَّمة أعلاه</b> (ينتقل الطلب فوراً لحالة «مستوفى» جاهزاً للاعتماد)</span>
        </label>
        <div class="grid2" style="margin-top:8px">
          <label class="f"><span>قرار مجلس الإدارة (اختياري — للاستثناء من المهلة فقط)</span><select class="input" name="decision_id"><option value="">— بدون قرار (صرف لائحي) —</option>${decs}</select></label>
          <label class="f"><span>ملاحظات المراجعة (اختياري)</span><input class="input" name="notes" placeholder="رقم شهادة الواقعة / اسم مستلم الشيك في حالة الوفاة…"></label>
        </div>
      </div>
      ${can('grants.approve') && can('treasury.cheque.issue') ? `<div class="form-sec" style="border-color:#d4af37;background:#fffdf5">
        <div class="form-sec-hd"><span>⚡ ٤. الاعتماد والصرف الفوري بالشيك (خطوة واحدة)</span></div>
        <label class="f" style="flex-direction:row;align-items:center;gap:8px;padding:8px 10px;background:#fef9e7;border:1px solid #f2d194;border-radius:10px;cursor:pointer">
          <input type="checkbox" name="express_pay" id="sgExpress">
          <span><b>اعتماد الطلب وإصدار الشيك وترحيل القيد والميزة فوراً في خطوة واحدة</b></span>
        </label>
        <div id="sgExpressBox" hidden style="margin-top:8px">
          <div class="grid2">
            <label class="f"><span>رقم الشيك البنكي</span><input class="input" name="cheque_no" id="sgChqNo" dir="ltr" placeholder="أدخل رقم الشيك من الدفتر النشط"></label>
            <label class="f"><span>تاريخ الشيك / الصرف</span><input class="input" type="date" name="pay_date" value="${today}"></label>
          </div>
          <div class="grid2" style="margin-top:6px">
            <label class="f"><span>تعديل المبلغ (اختياري — اتركه فارغاً للمبلغ اللائحي التلقائي)</span><input class="input" name="override_amount" inputmode="decimal" placeholder="يُحسب تلقائياً حسب الصلة"></label>
            <label class="f"><span>ملاحظة / موافقة تعديل المبلغ (عند التعديل فقط)</span><input class="input" name="exception_note" placeholder="مثلاً: موافقة مجلس الإدارة"></label>
          </div>
        </div>
      </div>` : ''}
      <div id="ferr"></div>
      <div class="acts"><button class="btn gold" type="submit" id="sgSubmitBtn">📥 تسجيل طلب استخراج المنحة</button><button class="btn sec" type="button" data-close>إلغاء</button></div>
    </form>`;
}
// «1234, 5678:200» ⇒ [{job_id:'1234'},{job_id:'5678',amount:200}] — كل مستفيد يتسجّل له ميزة بنصيبه على الخادم
function parseBens(v) {
  const a = String(v || '').split(/[,،\s]+/).map(x => x.trim()).filter(Boolean)
    .map(x => { const [j, m] = x.split(':'); return m ? { job_id: j, amount: +m } : { job_id: j }; });
  return a.length ? a : undefined;
}
function benForm() {
  return `<h3>تسجيل ميزة مباشرة</h3><form id="bnf">
    <div class="grid2"><label class="f"><span>النوع</span><select class="input" name="kind">${options(Object.keys(KIND_ICON), 'دعم', false)}</select></label>
      <label class="f"><span>القيمة</span><input class="input" name="amount" inputmode="decimal" required></label></div>
    <label class="f"><span>البند</span><input class="input" name="category" placeholder="مثلاً: دعم مبادرة الكتب 2024" required></label>
    <div class="grid2"><label class="f"><span>التاريخ</span><input class="input" type="date" name="date" required></label>
      <label class="f"><span>السند (مستند/كشف)</span><input class="input" name="basis"></label></div>
    <label class="f"><span>قرار المجلس (اختياري)</span><select class="input" name="decision_id"><option value="">—</option>${(S.decAll || []).map(d => `<option value="${d.id}">${esc((d.decision_no || '') + ' ' + (d.title || d.text || '')).slice(0, 80)}</option>`).join('')}</select></label>
    <label class="f"><span>ملاحظات</span><input class="input" name="notes"></label>
    <div id="ferr"></div><div class="acts"><button class="btn" type="submit">تسجيل</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`;
}
function settleCatOptions(cats, selected) {
  const list = (cats && cats.length ? cats.map(x => typeof x === 'string' ? x : x.category) : ['بدل جلسات', 'بدل ضيافة', 'بدل انتقال', 'هدايا', 'جوائز نقدية', 'مشروبات ومأكولات', 'مطبوعات ولافتات', 'إيجار سيارة', 'انتقالات بالباص', 'حجز تذاكر', 'رسوم', 'إقامة بالفندق', 'أدوات مكتبية', 'مشتريات أخرى']);
  return list.map(c => `<option value="${esc(c)}" ${c === selected ? 'selected' : ''}>${esc(c)}</option>`).join('')
    + `<option value="__NEW__">➕ إضافة عنصر جديد للقائمة…</option>`;
}
function settleTransGridHTML(dateStr, existingBens) {
  const board = boardOnDate(dateStr);
  const byJob = {};
  (existingBens || []).forEach(b => { if (b.job_id) byJob[String(b.job_id)] = b.amount || ''; });
  return board.map(m => {
    const j = String(m.job_id || '');
    const on = j && (j in byJob);
    const val = on ? byJob[j] : '';
    return `<div class="stl-trans-item ${on ? 'on' : ''}" data-titem>
      <label><input type="checkbox" data-tchk value="${esc(j)}" ${on ? 'checked' : ''}><span><b>${esc(m.full_name)}</b></span></label>
      <input class="input stl-trans-amt" data-tamt inputmode="decimal" placeholder="ج.م" value="${esc(val)}" ${on ? '' : 'disabled'}>
    </div>`;
  }).join('') || '<div class="muted" style="font-size:12px">لا يوجد أعضاء مجلس إدارة</div>';
}
function settleRowHTML(l = {}, idx = 1, h = {}) {
  const meetings = h.meetings || [], allMeetings = h.all_meetings || meetings, cats = h.categories || [];
  const v = x => esc(x == null ? '' : String(x));
  const bensTxt = b => (b || []).map(x => x.amount ? `${x.job_id}:${x.amount}` : x.job_id).join(', ');
  const selMids = new Set(l.meeting_ids || []);
  const catVal = l.category || 'بدل ضيافة';
  const isAlw = catVal === 'بدل جلسات', isHosp = catVal === 'بدل ضيافة', isTrans = catVal === 'بدل انتقال';
  const mtList = meetings.length
    ? meetings.map(m => `<label class="stl-alw-item">
        <input type="checkbox" data-rmalw value="${m.id}" ${selMids.has(m.id) ? 'checked' : ''}>
        <div style="flex:1"><b>جلسة #${numAr(m.meeting_no)} — ${esc(m.title)}</b> <small class="muted">(${dt(m.meeting_date)} · ${numAr(m.present)} حاضر × ${money(m.rate)} ج)</small></div>
        <b style="color:var(--brand)">${money(m.total)} ج</b>
      </label>`).join('')
    : '<div class="muted" style="font-size:12px">لا توجد جلسات غير مسوّاة حالياً</div>';
  const hospOpts = `<option value="">— اختر الاجتماع المرتبط بالضيافة —</option>`
    + allMeetings.map(m => `<option value="${m.id}">جلسة #${numAr(m.meeting_no)} — ${esc(m.title)} (${dt(m.meeting_date)} · ${numAr(m.present)} حاضراً)</option>`).join('');
  return `<div class="stl-row" data-sl ${selMids.size ? `data-mids="${esc([...selMids].join(','))}"` : ''}>
    <div class="stl-row-hd">
      <span>🧾 بند مصروف #<i data-slnum style="font-style:normal">${numAr(idx)}</i></span>
      <button type="button" class="btn sm bad" data-sldel style="padding:2px 9px;font-size:11.5px">🗑️ حذف</button>
    </div>
    <div class="stl-row-grid">
      <label class="f" style="margin:0"><span>البند المحاسبي</span><select class="input" name="cat" data-prev="${esc(catVal)}">${settleCatOptions(cats, catVal)}</select></label>
      <label class="f" style="margin:0"><span>المبلغ (ج.م)</span><input class="input" name="amt" inputmode="decimal" placeholder="0" value="${v(l.amount)}"></label>
      <label class="f" style="margin:0"><span>تاريخ الفاتورة</span><input class="input" type="date" name="doc_date" value="${v(l.doc_date)}"></label>
      <label class="f" style="margin:0"><span>البيان / رقم الفاتورة</span><input class="input" name="note" placeholder="البيان" value="${v(l.notes)}"></label>
    </div>

    <div class="stl-smart-box" data-alwpanel ${isAlw ? '' : 'hidden'}>
      <div class="stl-smart-ttl"><span>🏛️ الجلسات غير المسوّاة (بدل الجلسات)</span></div>
      ${mtList}
    </div>

    <div class="stl-smart-box hosp" data-hosppanel ${isHosp ? '' : 'hidden'}>
      <div class="stl-smart-ttl"><span>☕ ربط الضيافة بالاجتماع وتقسيمها على الحاضرين</span><span data-hospinfo></span></div>
      <select class="input" data-hospmt>${hospOpts}</select>
    </div>

    <div class="stl-smart-box trans" data-transpanel ${isTrans ? '' : 'hidden'}>
      <div class="stl-smart-ttl"><span>🚗 مستحقو بدل الانتقال من مجلس الإدارة</span><span class="pill ok" data-transsum>٠٫٠٠ ج</span></div>
      <div class="stl-trans-grid" data-transgrid>${settleTransGridHTML(l.doc_date, l.beneficiaries)}</div>
    </div>

    <label class="f" style="margin-top:8px;margin-bottom:0"><span>المستفيدون (أرقام وظيفية أو رقم:مبلغ)</span><input class="input" style="font-size:12.5px" name="bens" dir="ltr" value="${v(bensTxt(l.beneficiaries))}"></label>
  </div>`;
}
function settleForm(c, h = {}, dr = null) {
  const v = x => esc(x == null ? '' : String(x)), d = dr || {};
  const today = todayEg();
  const ids = d.cheque_ids || [];
  const grp = (h.group || []).length ? `<div class="form-sec"><div class="form-sec-hd"><span>🧾 شيكات مجمّعة لنفس صاحب العهدة</span></div>
    ${h.group.map(g => `<label style="display:flex;gap:8px;align-items:center;padding:6px 10px;margin:4px 0;background:#fff;border:1px solid var(--line);border-radius:8px;cursor:pointer"><input type="checkbox" name="grp" value="${g.id}" data-amt="${g.amount}" ${ids.includes(g.id) ? 'checked' : ''}>
      <div style="flex:1"><b>شيك ${esc(g.cheque_no || 'بدون رقم')}</b> — ${dt(g.issue_date)}${g.notes ? ' · <small class="muted">' + esc(g.notes) + '</small>' : ''}</div>
      <b style="color:var(--brand)">${money(g.amount)} ج</b></label>`).join('')}</div>` : '';
  const car = (h.carry || []).length ? `<label class="f"><span>🔄 رصيد مرحّل من تسوية سابقة</span><select class="input" name="carried_from"><option value="" data-amt="0">— لا يوجد —</option>
    ${h.carry.map(x => `<option value="${x.id}" data-amt="${x.amount}" ${d.carried_from === x.id ? 'selected' : ''}>شيك ${esc(x.cheque_no || 'بدون رقم')} — تسوية ${dt(x.settle_date)} — متبقي ${money(x.amount)} ج</option>`).join('')}</select></label>` : '';
  const acts = (h.activities || []).length ? `<label class="f"><span>🚌 ربط بنشاط / رحلة</span><select class="input" name="activity_id" id="stlActSel"><option value="">— بدون ربط —</option>
    ${h.activities.map(a => `<option value="${a.id}" data-paid="${a.paid_bookings || 0}" data-cnt="${a.bookings_count || 0}" ${d.activity_id === a.id ? 'selected' : ''}>${esc(a.title)} (${dt(a.start_date)} · محصّل: ${money(a.paid_bookings || 0)} ج)</option>`).join('')}</select><div id="stlActInfo"></div></label>` : '';
  const initLines = (d.lines || []).length ? sortSettleLines(d.lines) : [{}];
  const linesHtml = initLines.map((l, i) => settleRowHTML(l, i + 1, h)).join('');
  return `<h3>🧮 تسوية عهدة مالية — ${esc(c.payee_name)} <small class="muted">(شيك ${esc(c.cheque_no || 'بدون رقم')})</small></h3>
    ${dr ? '<div class="alert warn">📝 مسودة محفوظة</div>' : ''}
    <div class="stl-kpis">
      <div class="stl-kpi"><small>إجمالي الشيكات</small><b id="stKpiAdv">${money(c.amount)} ج</b></div>
      <div class="stl-kpi amber"><small>مرحّل + اشتراكات</small><b id="stKpiPrev">٠٫٠٠ ج</b></div>
      <div class="stl-kpi green"><small>إجمالي المتاح</small><b id="stKpiAvail">${money(c.amount)} ج</b></div>
      <div class="stl-kpi rose"><small>إجمالي المصروفات</small><b id="stKpiSpent">٠٫٠٠ ج</b></div>
    </div>
    <form id="stf">
      <div class="form-sec">
        <div class="form-sec-hd"><span>📌 ١. بيانات التسوية والمصادر</span></div>
        <div class="grid2">
          <label class="f"><span>تاريخ التسوية</span><input class="input" type="date" name="date" value="${v(d.date || today)}" required></label>
          <label class="f"><span>اشتراكات نقدية مضافة (ج.م)</span><input class="input" name="subscriptions" inputmode="decimal" value="${v(d.subscriptions ?? 0)}"></label>
        </div>
        ${car}${acts}
      </div>
      ${grp}
      <div class="form-sec">
        <div class="form-sec-hd">
          <span>📑 ٢. بنود المصروفات والفواتير</span>
          <div class="row" style="gap:6px">
            <button class="btn sm sec" type="button" id="stlCatNewBtn">+ عنصر جديد للقائمة</button>
            <button class="btn sm gold" type="button" data-act="slAdd">+ إضافة بند مصروف</button>
          </div>
        </div>
        <div id="stlNewCatBox" hidden style="background:#fffdf5;border:1px solid #f2d194;border-radius:10px;padding:10px;margin-bottom:10px">
          <div class="grid2" style="align-items:end">
            <label class="f" style="margin:0"><span>اسم البند الجديد</span><input class="input" id="stlNewCatName" placeholder="مثال: صيانة أجهزة / إيجار قاعة"></label>
            <label class="f" style="margin:0"><span>الحساب المحاسبي</span><select class="input" id="stlNewCatAcc">${(h.expense_accounts || []).map(a => `<option value="${esc(a.code)}" ${a.code === '5501' ? 'selected' : ''}>${esc(a.code)} — ${esc(a.name)}</option>`).join('')}</select></label>
          </div>
          <div class="row" style="margin-top:8px;gap:6px">
            <button class="btn sm gold" type="button" id="stlNewCatSave">💾 حفظ في السيرفر</button>
            <button class="btn sm sec" type="button" id="stlNewCatCancel">إلغاء</button>
          </div>
        </div>
        <div id="sls">${linesHtml}</div>
      </div>
      <div class="form-sec">
        <div class="form-sec-hd"><span>⚖️ ٣. معالجة الفائض / المتبقي</span></div>
        <div class="grid2">
          <label class="f"><span>التصرف في المتبقي</span><select class="input" name="return_mode">${options(['لا يوجد', 'ترحيل', 'توريد للبنك', 'رد للخزينة'], d.return_mode || 'لا يوجد', false)}</select></label>
          <label class="f"><span>المبلغ المردود / المورّد (ج.م)</span><input class="input" name="returned" inputmode="decimal" value="${v(d.returned ?? 0)}"></label>
        </div>
      </div>
      <div class="alert warn" id="stCalc"></div>
      <div id="ferr"></div>
      <div class="acts"><button class="btn gold" type="submit">✓ اعتماد التسوية وترحيل القيد</button><button class="btn sec" type="button" data-act="stlDraft">💾 حفظ كمسودة</button><button class="btn sec" type="button" data-close>إلغاء</button></div>
    </form>`;
}
function receiptForm() {
  return `<h3>إيداع / تحصيل / رسوم بنكية</h3><form id="rcf">
    <div class="grid2"><label class="f"><span>النوع</span><select class="input" name="kind">${options(RCPT_KINDS, 'تحويل النقابة العامة', false)}</select></label>
      <label class="f"><span>المبلغ</span><input class="input" name="amount" inputmode="decimal" required></label></div>
    <div class="grid2"><label class="f"><span>التاريخ</span><input class="input" type="date" name="date" required></label>
      <label class="f"><span>إلى/من</span><select class="input" name="cash_account"><option value="1102">البنك</option><option value="1101">الخزينة</option></select></label></div>
    <label class="f"><span>الطرف</span><input class="input" name="party"></label>
    <label class="f"><span>البيان</span><input class="input" name="notes"></label>
    <div id="ferr"></div><div class="acts"><button class="btn" type="submit">تسجيل</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`;
}

async function loadGov() { const r = await call('GOV_OVERVIEW'); if (r.success) S.gov = r; else toast(r.message, true); }

