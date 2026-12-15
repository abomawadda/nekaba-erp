// نصوص الإشعارات من الخادم: الأرقام تُعرض بالأرقام العربية (والنقطة العشرية ٫) — عدا الروابط
const arD = t => String(t ?? '').split(/(https?:\/\/\S+)/).map((x, i) => i % 2 ? x : x.replace(/[0-9]/g, d => '٠١٢٣٤٥٦٧٨٩'[d]).replace(/([٠-٩])\.(?=[٠-٩])/g, '$1٫')).join('');
// ───────── الإشعارات (v2.10.30): شاشة العضو/الإدارة + إرسال وتعديل وإخفاء الإشعارات (migration 199) ─────────
// مجموعة كل نوع: لون الأيقونة والفلتر. الأنواع الجديدة من شاشة الإرسال: إعلان/تنبيه/تذكير/تهنئة/عاجل/منحة/رحلة
const NTF_GRP = { trips: ['رحلات', '#0f766e', '#e6f6f3'], dev: ['أجهزة', '#1d4ed8', '#e8efff'], ann: ['إعلانات', '#b45309', '#fff4e0'], req: ['طلباتي', '#6d28d9', '#f1eafd'], urg: ['عاجل', '#b91c1c', '#fdecec'], joy: ['تهاني', '#be185d', '#fde8f1'] };
const ntfGrp = k => ({ 'رحلة': 'trips', 'activities': 'trips', 'مصيف': 'trips', 'عمرة': 'trips', 'جهاز': 'dev', 'devices': 'dev', 'إعلان': 'ann', 'تنبيه': 'ann', 'تذكير': 'ann', 'عاجل': 'urg', 'تهنئة': 'joy' }[k] || 'req');
const NTF_KINDS = [['إعلان', '📣'], ['تنبيه', '⚠️'], ['تذكير', '⏰'], ['عاجل', '🚨'], ['تهنئة', '💐'], ['منحة', '🎁'], ['رحلة', '🚌']];
const ntfIcon = k => NTF_ICON[k] || (NTF_KINDS.find(x => x[0] === k) || [])[1] || '🔔';
function ntfAgo(d) {
  const t = new Date(d), m = Math.round((Date.now() - t) / 60000);
  if (m < 1) return 'دلوقتي'; if (m < 60) return `من ${numAr(m)} دقيقة`; if (m < 1440) return `من ${numAr(Math.round(m / 60))} ساعة`;
  return `${ymd(t)} · ${hm12(t)}`;
}
function ntfDay(d) {
  const t = new Date(d), a = new Date(); a.setHours(0, 0, 0, 0);
  const diff = Math.floor((a - new Date(t.getFullYear(), t.getMonth(), t.getDate())) / 86400000);
  return diff <= 0 ? 'اليوم' : diff === 1 ? 'أمس' : diff < 7 ? 'هذا الأسبوع' : diff < 31 ? 'هذا الشهر' : 'أقدم';
}
const ntfItem = n => { const gk = ntfGrp(n.kind), g = NTF_GRP[gk];
  return `<a class="nt-it${n.unread ? ' new' : ''}" href="${esc(n.link || '#/home')}">
    <i class="nt-ic g-${gk}">${ntfIcon(n.kind)}</i>
    <span class="nt-tx"><b>${esc(arD(n.title))}</b>${n.body ? `<span class="nt-bd">${esc(arD(n.body))}</span>` : ''}
      <span class="nt-mt"><em class="g-${gk}">${g[0]}</em><span>${ntfAgo(n.at)}</span></span></span>
    ${n.unread ? '<s class="nt-dot" aria-label="جديد"></s>' : '<span class="nt-go" aria-hidden="true">‹</span>'}</a>`; };

function notificationsView() {
  const r = S.ntf || {}, items = r.items || [], f = S.ntfF || 'all';
  const tasks = isStaff() || isOfficer() ? (r.tasks || []) : [];   // مهام الإدارة لا تظهر في تطبيق العضو
  const unread = items.filter(n => n.unread).length;
  const cnt = g => items.filter(n => ntfGrp(n.kind) === g || (g === 'ann' && ntfGrp(n.kind) === 'urg')).length;
  const chips = [['all', 'الكل', items.length], ['new', 'جديد', unread], ['req', 'طلباتي', cnt('req')], ['trips', 'رحلات', cnt('trips')], ['dev', 'أجهزة', cnt('dev')], ['ann', 'إعلانات', cnt('ann')]].filter(c => c[0] === 'all' || c[2]);
  const shown = items.filter(n => f === 'all' || (f === 'new' ? n.unread : f === 'ann' ? ['ann', 'urg', 'joy'].includes(ntfGrp(n.kind)) : ntfGrp(n.kind) === f));
  const groups = []; shown.forEach(n => { const d = ntfDay(n.at), g = groups.find(x => x[0] === d); g ? g[1].push(n) : groups.push([d, [n]]); });
  const admin = can('news.manage') && isStaff();
  return `<div class="nt-hero"><div><b>${unread ? `عندك ${numAr(unread)} ${unread === 1 ? 'إشعار جديد' : 'إشعارات جديدة'}` : 'كل إشعاراتك مقروءة ✓'}</b><small>آخر ${numAr(items.length)} إشعار خلال ${numAr(60)} يوم</small></div>
      ${admin ? '<a class="btn sm gold" href="#/ntfadmin">📣 إرسال إشعار</a>' : ''}</div>
    ${pushCard(false)}
    ${tasks.length ? `<div class="card nt-tasks"><h2>📌 مهام مستنياك</h2><div class="nt-tg">${tasks.map(t => `<a class="nt-tk ${t.level || ''}" href="${esc(t.link)}"><b>${numAr(t.count)}</b><span>${esc(t.title)}</span></a>`).join('')}</div></div>` : ''}
    ${items.length ? `<div class="nt-chips">${chips.map(c => `<button type="button" data-ntff="${c[0]}" class="${f === c[0] ? 'on' : ''}">${c[1]}${c[2] ? `<small>${numAr(c[2])}</small>` : ''}</button>`).join('')}</div>` : ''}
    ${groups.map(g => `<section class="nt-day"><h3>${g[0]}</h3><div class="nt-list">${g[1].map(ntfItem).join('')}</div></section>`).join('')
      || `<div class="card nt-empty"><i>🔔</i><b>${items.length ? 'مفيش إشعارات هنا' : 'لا إشعارات لسه'}</b><small>${items.length ? 'جرّب «الكل»' : 'أي جديد في طلباتك ورحلاتك وإعلانات النقابة هيظهر هنا'}</small></div>`}`;
}

// ── شاشة الإدارة: إرسال إشعار + المُرسَل (تعديل/إخفاء/نسبة القراءة) ──

function bindNtf() {
  const app = $('#app'), h = location.hash;
  if (h.startsWith('#/notifications')) app.querySelectorAll('[data-ntff]').forEach(b => b.onclick = () => { S.ntfF = b.dataset.ntff; S.ntfNoFetch = 1; softRender(); });
  if (!h.startsWith('#/ntfadmin')) return;
  const f = app.querySelector('#ntfF'); if (!f) return;
  const re = () => { S.ntfKeep = 1; render(); };
  const keep = () => { S.ntfDraft = { title: f.title.value, body: f.body.value, link: f.link.value }; };
  if (S.ntfDraft && !S.ntfEdit) { f.title.value = S.ntfDraft.title; f.body.value = S.ntfDraft.body; f.link.value = S.ntfDraft.link; }
  const prev = () => { $('#ntPT').textContent = f.title.value.trim() || 'عنوان الإشعار'; $('#ntPB').textContent = f.body.value.trim() || 'نص الإشعار هيظهر هنا';
    $('#ntT').textContent = f.title.value.length + '/120'; $('#ntB').textContent = f.body.value.length + '/500'; };
  f.title.oninput = f.body.oninput = prev; prev();
  f.querySelectorAll('[name=kind]').forEach(r => r.onchange = () => { f.querySelectorAll('.nt-kinds label').forEach(l => l.classList.toggle('on', l.contains(r) && r.checked)); if (!S.ntfEdit) S.ntfKind = r.value; else S.ntfEdit.kind = r.value; });
  f.querySelectorAll('[data-ntaud]').forEach(b => b.onclick = () => { keep(); S.ntfAud = b.dataset.ntaud; re(); });
  if (S.ntfAud === 'segment' && !S.ntfSegs && !S.ntfSegsL) { S.ntfSegsL = 1; call('NTF_ADM_SEGMENTS').then(r => { S.ntfSegsL = 0; if (!r.success) return toast(r.message, true); S.ntfSegs = r.items; keep(); re(); }); }
  f.querySelectorAll('[data-ntseg]').forEach(b => b.onclick = () => { keep(); S.ntfSeg = b.dataset.ntseg; re(); });
  f.querySelectorAll('[data-ntrm]').forEach(b => b.onclick = () => { keep(); S.ntfSel = (S.ntfSel || []).filter(p => p.id !== b.dataset.ntrm); re(); });
  const q = f.querySelector('#ntQ');
  if (q) { let tm; q.oninput = () => { clearTimeout(tm); const v = toEnDigits(q.value.trim()); const box = f.querySelector('#ntRes'); if (v.length < 2) return box.innerHTML = '';
    tm = setTimeout(async () => { const r = await call('SEARCH_PERSONS', { q: v, limit: 8 }); if (!r.success) return;
      const have = new Set((S.ntfSel || []).map(p => p.id));
      box.innerHTML = (r.items || []).slice(0, 8).map(p => `<button type="button" data-ntadd="${p.id}" data-nm="${esc(p.full_name)}" ${have.has(p.id) ? 'disabled' : ''}><b>${esc(p.full_name)}</b><small class="mono">${esc(p.job_id || '')}</small></button>`).join('') || '<div class="muted">لا نتائج</div>';
      box.querySelectorAll('[data-ntadd]').forEach(b => b.onclick = () => { keep(); S.ntfSel = [...(S.ntfSel || []), { id: b.dataset.ntadd, name: b.dataset.nm }]; re(); setTimeout(() => { const nq = $('#ntQ'); if (nq) nq.focus(); }, 30); }); }, 280); }; }
  const on = (a, fn) => app.querySelectorAll(`[data-act=${a}]`).forEach(b => b.onclick = () => fn(b));
  on('ntfCancel', () => { S.ntfEdit = null; S.ntfDraft = null; re(); });
  app.querySelectorAll('[data-ntedit]').forEach(b => b.onclick = () => { S.ntfEdit = { ...(S.ntfAdm.items.find(x => x.id === b.dataset.ntedit) || {}) }; S.ntfDraft = null; re(); window.scrollTo({ top: 0, behavior: 'smooth' }); });
  app.querySelectorAll('[data-nthide]').forEach(b => b.onclick = async () => {
    const show = !!b.dataset.show;
    if (!show && !(await uiConfirm({ title: 'إخفاء الإشعار', msg: 'هيختفي من شاشة الإشعارات عند كل المستلمين. تقدر ترجّعه في أي وقت.', okText: 'إخفاء' }))) return;
    const r = await busy(b, () => call('NTF_ADM_HIDE', { id: b.dataset.nthide, show })); if (!r.success) return toast(r.message, true);
    S.ntfAdm.items = S.ntfAdm.items.map(x => x.id === r.item.id ? r.item : x); toast(show ? 'رجع الإشعار للأعضاء ✓' : 'اتخفى الإشعار ✓'); re(); });
  f.onsubmit = async ev => { ev.preventDefault();
    const e = S.ntfEdit, data = { id: e ? e.id : undefined, kind: f.querySelector('[name=kind]:checked').value, title: f.title.value.trim(), body: f.body.value.trim(), link: f.link.value, audience: e ? e.audience : (S.ntfAud || 'all'), persons: (S.ntfSel || []).map(p => p.id), segment: S.ntfSeg };
    const err = m => (f.querySelector('#ferr').innerHTML = `<div class="alert bad">${esc(m)}</div>`);
    if (!data.title) return err('اكتب عنوان الإشعار.');
    if (!e && data.audience === 'persons' && !data.persons.length) return err('اختار عضو واحد على الأقل.');
    const sg = (S.ntfSegs || []).find(g => g.key === data.segment);
    if (!e && data.audience === 'segment' && !sg) return err('اختار الشريحة اللي هيوصلها الإشعار.');
    if (!e && !(await uiConfirm({ title: 'إرسال الإشعار', msg: data.audience === 'all' ? `هيوصل لكل الأعضاء (${S.ntfAdm.members}) في المنصة، وكإشعار فوري للي مفعّلين الإشعارات على موبايلاتهم.` : data.audience === 'segment' ? `هيوصل لـ ${sg.count} عضو (${sg.label}) فقط.` : `هيوصل لـ ${data.persons.length} عضو.`, okText: 'إرسال' }))) return;
    const r = await busy(f.querySelector('[type=submit]'), () => call('NTF_ADM_SAVE', { ntf: data })); if (!r.success) return err(r.message);
    S.ntfAdm.items = e ? S.ntfAdm.items.map(x => x.id === r.item.id ? r.item : x) : [r.item, ...S.ntfAdm.items];
    toast(e ? 'اتحفظ التعديل ✓' : 'اتبعت الإشعار ✓'); S.ntfEdit = null; S.ntfDraft = null; S.ntfSel = []; S.ntfAud = 'all'; S.ntfSeg = ''; S.ntfSegs = null; re(); };
}
