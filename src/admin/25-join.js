// ───────── تسجيل الأعضاء الجدد برابط (migration 120) ─────────
function joinAdminView() {
  const J = S.joinAdm || { links: [], pending: [] };
  const wps = (S.lists && S.lists.workplace) || [];
  const act = J.links.filter(l => l.active), conf = J.confirmed || [], ed = conf.filter(p => (p.changes || []).length).length;
  const stat = (ic, n, t, c = '') => `<div class="ja-st ${c}"><i>${ic}</i><b>${numAr(n)}</b><small>${t}</small></div>`;
  return `<div class="ja-stats">${stat('🔗', act.length, 'رابط سارٍ')}${stat('🆕', J.pending.length, 'بانتظار المراجعة', J.pending.length ? 'warn' : '')}${stat('✅', conf.length, 'أكّدوا بياناتهم', 'ok')}${stat('✏️', ed, 'عدّلوا بيانات')}</div>
  ${jaCampaign(J)}
  <div class="ja-top">
  <details class="card ja-new" ${J.links.length ? '' : 'open'}><summary><span>➕ إنشاء رابط جديد</span><small>تسجيل أعضاء جدد أو تحديث بيانات</small></summary>
    <form id="jaF" class="ja-form">
      <div class="ja-kind"><label><input type="radio" name="kind" value="join" checked><span><b>🆕 تسجيل أعضاء جدد</b><small>للمعيّنين الجدد غير المسجّلين</small></span></label>
        <label><input type="radio" name="kind" value="update"><span><b>📝 تحديث البيانات</b><small>للمسجّلين، ويسمح بتسجيل الجديد</small></span></label></div>
      <label class="f ja-wide"><span>اسم الرابط</span><input class="input" name="label" required placeholder="مثال: دفعة تعيين ديسمبر 2026"></label>
      <label class="f ja-wide"><span>جهة العمل المقترحة <small class="muted">(اختياري)</small></span><select class="input" name="workplace">${jOpts(wps.map(x => x.value), '', 'بدون')}</select></label>
      <label class="f"><span>صالح لمدة (يوم)</span><input class="input" name="days" type="number" min="1" max="90" value="14" inputmode="numeric"></label>
      <label class="f"><span>أقصى عدد</span><input class="input" name="maxUses" type="number" min="1" max="1000" value="50" inputmode="numeric"></label>
      <button class="btn block ja-wide" type="submit">إنشاء الرابط</button></form></details>
  <div class="card ja-links"><h3>🔗 الروابط <span class="pill">${numAr(J.links.length)}</span></h3>${J.links.length ? J.links.map(l => { const pct = Math.min(100, Math.round(100 * (+l.uses || 0) / (+l.max_uses || 1)));
    return `<div class="ja-lk ${l.active ? '' : 'off'}"><div class="ja-lk-hd"><b>${esc(l.label)}</b><span class="pill">${l.kind === 'update' ? '📝 تحديث' : '🆕 تسجيل'}</span><span class="pill ${l.active ? 'ok' : 'bad'}">${l.active ? 'سارٍ' : 'منتهٍ'}</span></div>
      <div class="ja-lk-meta"><span>📅 ${l.active ? 'حتى' : 'انتهى'} ${dt(String(l.expires_at).slice(0, 10))}</span>${l.workplace ? `<span>🏢 ${esc(l.workplace)}</span>` : ''}<span>👥 ${l.kind === 'update' ? 'دخل' : 'سُجّل'} ${numAr(l.uses)} / ${numAr(l.max_uses)}</span>${l.kind === 'update' ? `<span>✅ أكّد ${numAr(l.confirmed || 0)}</span>` : ''}</div>
      <div class="ja-bar"><i style="width:${pct}%"></i></div>
      ${l.active ? `<div class="ja-lk-act"><button class="btn sm" data-act="jaCopy" data-t="${l.token}">📋 نسخ</button><button class="btn sm sec" data-act="jaWa" data-t="${l.token}" data-l="${esc(l.label)}" data-k="${l.kind || 'join'}">💬 واتساب</button><button class="btn sm bad" data-act="jaStop" data-t="${l.token}">⏹ إيقاف</button></div>` : ''}</div>`; }).join('') : '<div class="muted">لا توجد روابط بعد.</div>'}</div></div>
  <div class="card"><h3 style="margin-top:0">🆕 مسجّلون بالرابط — للمراجعة <span class="pill">${numAr(J.pending.length)}</span></h3>
    ${J.pending.length ? `<div class="ja-grid">${J.pending.map(p => jaPerson(p, true)).join('')}</div>` : '<div class="muted">لا يوجد مسجّلون بانتظار المراجعة.</div>'}</div>
  <div class="card"><h3 style="margin-top:0">✅ أكّدوا/حدّثوا بياناتهم <span class="pill">${numAr((J.confirmed || []).length)}</span></h3>
    ${(J.confirmed || []).length ? jaConfirmed(J.confirmed) : '<div class="muted">لم يؤكّد أحد بعد.</div>'}</div>`;
}
const jaWhen = v => { if (!v) return ''; const d = new Date(v); if (isNaN(d)) return esc(v);
  const o = { timeZone: 'Africa/Cairo' }, day = new Intl.DateTimeFormat('en-CA', o).format(d), t = d.toLocaleTimeString('ar-EG', { ...o, hour: 'numeric', minute: '2-digit' });
  const lbl = day === todayEg() ? 'اليوم' : day === new Intl.DateTimeFormat('en-CA', o).format(new Date(Date.now() - 864e5)) ? 'أمس' : d.toLocaleDateString('ar-EG', { ...o, day: 'numeric', month: 'short', year: 'numeric' });
  return `<span class="jc-when">${lbl} ${t}</span>`; };
const jaKey = c => c.field === 'family' ? 'f' + JSON.stringify(c.new) : c.field;
function jaCampaign(J) {
  const cv = J.coverage || []; if (!cv.length) return '';
  const T = cv.reduce((a, r) => ({ n: a.n + r.n, c: a.c + r.c, e: a.e + r.e }), { n: 0, c: 0, e: 0 });
  const pc = (a, b) => b ? Math.round(100 * a / b) : 0, P = pc(T.c, T.n);
  const days = []; for (let i = 13; i >= 0; i--) { const d = new Date(Date.now() - i * 864e5).toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' }); const r = (J.daily || []).find(x => x.d === d); days.push({ d, n: r ? +r.n : 0 }); }
  const mx = Math.max(1, ...days.map(x => x.n));
  const row = r => { const p = pc(r.c, r.n); return `<div class="cp-r"><span class="cp-w">${esc(r.w)}</span><span class="cp-b"><i class="c" style="width:${p}%"></i><i class="e" style="width:${pc(r.e, r.n)}%"></i></span><span class="cp-v"><b>${numAr(p)}٪</b> <small>${numAr(r.c)}/${numAr(r.n)}</small></span></div>`; };
  const srt = [...cv].sort((a, b) => b.n - a.n);
  return `<div class="card cp"><div class="cp-hd"><div class="cp-ring" style="--p:${P}"><b>${numAr(P)}٪</b><small>أكّدوا</small></div>
    <div class="cp-sum"><h3>📊 متابعة حملة التحديث</h3><div>✅ أكّد <b>${numAr(T.c)}</b> من <b>${numAr(T.n)}</b> عضو</div><div>✏️ منهم عدّل <b>${numAr(T.e)}</b> · ⏳ متبقٍ <b>${numAr(T.n - T.c)}</b></div></div>
    <div class="cp-spark" title="التأكيدات آخر ١٤ يوماً">${days.map(x => `<i style="height:${Math.max(4, 100 * x.n / mx)}%" title="${x.d}: ${x.n}"></i>`).join('')}<small>آخر ١٤ يوماً · اليوم ${numAr(days[13].n)}</small></div></div>
    <div class="cp-lg"><span><i class="c"></i> أكّد</span><span><i class="e"></i> عدّل</span></div>
    <div class="cp-list">${srt.slice(0, 8).map(row).join('')}</div>
    ${srt.length > 8 ? `<details class="cp-more"><summary>عرض كل الجهات (${numAr(srt.length)})</summary><div class="cp-list">${srt.slice(8).map(row).join('')}</div></details>` : ''}</div>`;
}
function jaConfirmed(list) {
  const nCh = p => new Set((p.changes || []).map(jaKey)).size, nFam = p => new Set((p.changes || []).filter(c => c.field === 'family').map(jaKey)).size;
  const edited = list.filter(p => nCh(p)).length;
  return `<div class="jc-bar"><input class="input" type="search" id="jcQ" placeholder="🔎 بحث بالاسم أو الرقم الوظيفي">
    <div class="jc-seg" id="jcF"><button class="on" data-f="all">الكل <b>${numAr(list.length)}</b></button><button data-f="ed">عدّلوا <b>${numAr(edited)}</b></button><button data-f="ok">أكّدوا فقط <b>${numAr(list.length - edited)}</b></button></div>
    <button class="btn sm sec" data-act="jcAll">⇕ فتح/طي الكل</button></div>
  <div class="jc-list">${list.map(p => { const n = nameParts(p.full_name), c = nCh(p), f = nFam(p);
    return `<details class="jc" data-k="${c ? 'ed' : 'ok'}" data-s="${esc((p.full_name || '') + ' ' + (p.job_id || ''))}"><summary>
      <span class="ja-av">${esc((n.first || '؟').charAt(0))}</span>
      <span class="jc-nm"><b class="jc-full"${gridPP({person_id:p.id})}>${esc(p.full_name || '—')}</b><span class="jc-row"><small class="jc-sub">🪪 <span dir="ltr">${esc(p.job_id || '—')}</span> · 🕒 ${jaWhen(p.at)}</small>
      <span class="jc-tags">${c ? `${c - f ? `<span class="jc-t ed">✏️ ${numAr(c - f)} بند</span>` : ''}${f ? `<span class="jc-t fam">👪 ${numAr(f)} أسرة</span>` : ''}` : '<span class="jc-t ok">✔️ بلا تعديل</span>'}</span></span></span>
      <span class="jc-go">${c ? 'التفاصيل' : ''}</span></summary>
      <div class="jc-body">${c ? updChangesList(p.changes) : '<div class="muted">أكّد صحة بياناته دون أي تعديل.</div>'}
        <div class="jc-ft"><small class="muted">${p.link ? `🔗 ${esc(p.link)}` : ''}</small><a class="btn sm sec" href="#/person/${p.id}">فتح الملف ←</a></div></div></details>`; }).join('')}</div>
  <div class="muted jc-none" hidden>لا نتائج مطابقة.</div><button class="btn sec jc-more" data-act="jcMore" hidden>عرض المزيد</button>`;
}
function jaPerson(p, pending) {
  const n = nameParts(p.full_name), ago = String(pending ? p.self_reg_at : p.at).slice(0, 10);
  return `<div class="ja-p ${pending ? 'new' : 'ok'}">
    <div class="ja-p-hd"><span class="ja-av">${esc((n.first || '؟').charAt(0))}</span>
      <div style="min-width:0"><a href="#/person/${p.id}" class="ja-nm" title="${esc(p.full_name)}">${esc(n.first)}${n.rest ? ` <small>${esc(n.rest)}</small>` : ''}</a>
        <span class="ja-id">رقم وظيفي <b dir="ltr">${esc(p.job_id || '—')}</b></span></div></div>
    ${pending ? `<div class="ja-p-meta">${p.job_title ? `<span>💼 ${esc(p.job_title)}</span>` : ''}${p.grade ? `<span>🎖️ ${esc(p.grade)}</span>` : ''}
      ${p.workplace ? `<span>🏢 ${esc(p.workplace)}</span>` : ''}${p.hire_date ? `<span>📅 تعيين ${dt(p.hire_date)}</span>` : ''}</div>` : ''}
    ${!pending ? ((p.changes || []).length ? `<details class="ja-ch" open><summary>✏️ عدّل ${numAr(new Set(p.changes.map(c => c.field === 'family' ? 'f' + JSON.stringify(c.new) : c.field)).size)} بند</summary>${updChangesList(p.changes)}</details>` : '<div class="muted" style="font-size:12px">✔️ أكّد دون تعديل</div>') : ''}
    <div class="ja-p-ft"><small class="muted">${pending ? 'سُجّل' : 'أكّد'} ${dt(ago)}${p.link ? ` · 🔗 ${esc(p.link)}` : ''}</small>
      <span class="ja-p-act"><a class="btn sm sec" href="#/person/${p.id}">فتح الملف</a>${pending ? `<button class="btn sm" data-act="jaOk" data-id="${p.id}">✓ تمت المراجعة</button>` : ''}</span></div></div>`;
}
