// ───────── نافذة ملف العضو المنبثقة ─────────
// الضغط على اسم أي عضو في أي مكان (رابط #/person/، صف أو بطاقة [data-person]، خلية اسم في جدول grid) يفتح ملخص ملفه
// في نافذة منبثقة بدل مغادرة الشاشة، ومنها «فتح الملف الكامل». لمن يملك صلاحية عرض الملفات فقط؛ غيره يبقى السلوك كما هو.
let ppSeq = 0, PP_BACK = null;   // PP_BACK: دالة لإعادة فتح النافذة السابقة (قائمة) عند الفتح من داخلها
const ppCan = () => isStaff() && can('profile.view');
// الربط بالعضو نفسه دون تخمين هويته من اسمه أو رقم المناسبة.
function ppName(id, name) {
  const label = esc(name || '');
  return label && id && ppCan()
    ? `<a class="pp-name" aria-haspopup="dialog" href="#/person/${esc(id)}">${label}</a>`
    : label;
}
async function personPop(id, jid, back) {
  if (!ppCan()) return;
  const seq = ++ppSeq;
  const current = $('#modal'), focus = document.activeElement;
  const previous = !current.hidden && !current.classList.contains('pp-modal') ?
    { nodes: [...current.childNodes], cls: current.className, click: current.onclick, scroll: current.querySelector('.m-body')?.scrollTop || 0 } : null;
  openModal('<h3>بطاقة العضو</h3><div class="pp"><div class="spin"></div></div>', null, 'pp-modal');
  current.ppRestore = () => {
    ++ppSeq;
    if (previous && ppCan()) {
      current.replaceChildren(...previous.nodes); current.hidden = false; current.className = previous.cls;
      current.onclick = previous.click;
      const body = current.querySelector('.m-body'); if (body) body.scrollTop = previous.scroll;
    }
    if (focus && focus.isConnected) focus.focus({preventScroll:true});
  };
  const box = () => ppCan() && seq === ppSeq && !$('#modal').hidden ? $('#modal .pp') : null;
  const fail = m => { const b = box(); if (b) b.innerHTML = `<div class="empty">${esc(m || 'تعذّر تحميل الملف')}</div>`; };
  if (!id && jid) {
    const s = await call('SEARCH_PERSONS', { q: String(jid), limit: 5 });
    const x = s.success && (s.items || []).find(i => String(i.job_id) === String(jid));
    if (!x) return fail('لم يُعثر على العضو برقم ' + jid);
    if (!box()) return;
    id = x.id;
  }
  const [r, b] = await Promise.all([call('GET_PERSON', { id }), can('benefits.view') ? call('BEN_PERSON', { personId: id }) : null]);
  if (!box()) return;
  if (!r.success) return fail(r.message);
  box().innerHTML = personPopBody(r.profile, b && b.success ? b.benefits : null) + (back ? '<button class="btn sec pp-back" type="button">→ رجوع للقائمة</button>' : '');
  box().querySelector('.pp-full').onclick = () => { current.ppRestore = null; closeModal(); };
  const bk = box().querySelector('.pp-back'); if (bk) bk.onclick = () => back();
}
function personPopBody(pr, ben) {
  const p = pr.person || {}, board = (pr.board || []).find(x => !x.to_date), n = nameParts(p.full_name || '');
  const bd = p.birth_date || (typeof birthFromNid === 'function' ? birthFromNid(p.national_id) : null);
  const ph = /^\+?[\d -]{10,16}$/.test(p.phone || '') ? p.phone.replace(/\D/g,'') : '', wa = ph ? (ph.startsWith('0') ? '2' + ph : ph) : '';
  const bi = ben ? (ben.items || []) : [], btot = bi.reduce((t, x) => t + (+x.amount || 0), 0);
  const row = (i, l, v) => v ? `<div><i>${i}</i><small>${l}</small><b>${v}</b></div>` : '';
  const contact = (i, label, value) => `<div class="pp-contact"><i>${i}</i><small>${label}</small><b><bdi dir="ltr">${esc(value || 'غير مسجّل')}</bdi></b></div>`;
  return `<div class="pp-hero"><span class="pp-av">${mpAvatar(p)}</span><div class="pp-who"><h2 title="${esc(p.full_name)}">${esc(n.first)}${n.rest ? ` <small>${esc(n.rest)}</small>` : ''}</h2>
      <div class="pp-tags"><span class="pp-id">رقم ${esc(p.job_id || '—')}</span>${p.member_state ? `<span class="pill ${p.member_state === 'نشط' ? 'ok' : 'warn'}">${esc(p.member_state)}</span>` : ''}
        <span class="pill ${pr.eligibleToday ? 'ok' : 'warn'}">${pr.eligibleToday ? 'مستحق الدعم' : 'غير مستحق الدعم'}</span>${board ? `<span class="pill ok">🏛️ ${esc(board.role)}</span>` : ''}</div></div></div>
    <div class="pp-grid">
      ${contact('🪪','الرقم القومي',p.national_id)}
      ${contact('📱','الموبايل',p.phone)}
      ${contact('✉️','البريد الإلكتروني',p.email)}
      ${row('🏢', 'جهة العمل', esc(p.workplace || ''))}${row('💼', 'الوظيفة', esc(p.job_title || ''))}${row('🎖️', 'الدرجة', esc(p.grade || ''))}
      ${row('📅', 'تاريخ التعيين', p.hire_date ? dt(p.hire_date) : '')}${row('🎂', 'السن', bd && typeof exactAgeAr === 'function' ? esc(exactAgeAr(bd)) : '')}
      ${row('🏛️', 'النقابة', esc(p.union_org || ''))}
      ${row('👨‍👩‍👧', 'الأسرة', numAr((pr.family || []).length) + ' فرد')}
    </div>
    ${ben ? `<div class="pp-ben"><div><small>🏅 ما استفاد به من النقابة</small><b>${moneyM(btot)}</b></div><span>${numAr(bi.length)} ميزة</span></div>` : ''}
    <div class="pp-act"><a class="btn pp-full" href="#/person/${esc(p.id)}" data-close>فتح الملف الكامل</a>
      ${ph ? `<a class="btn sec" href="tel:${esc(ph)}">اتصال</a><a class="btn sec" href="https://wa.me/${esc(wa)}" target="_blank" rel="noopener">واتساب</a>` : ''}</div>`;
}
// اعتراض الضغط (مرحلة الالتقاط) قبل معالجات التنقل الموجودة
document.addEventListener('click', e => {
  if (e.button || e.ctrlKey || e.metaKey || e.shiftKey || !ppCan()) return;
  const t = e.target;
  if (!t.closest || t.closest('.pp-full, [data-nopop]')) return;
  let id = null, jid = null;
  const a = t.closest('a[href^="#/person/"]');
  if (a) id = a.getAttribute('href').split('/')[2];
  else {
    if (t.closest('input, select, textarea, a, .pgr')) return;
    const td = t.closest('[data-pp], [data-ppj]');
    // داخل صف اختيار، الاسم الصريح وحده يفتح البطاقة وتظل أدوات الاختيار مستقلة.
    const control = t.closest('button,label');
    if (control && (!td || td === control || !control.contains(td))) return;
    const el = t.closest('[data-person]');
    if (td) { id = td.dataset.pp || (el && el.dataset.person) || null; jid = id ? null : td.dataset.ppj || null; }
    else if (el && !t.closest('[data-act]')) id = el.dataset.person;
  }
  if (!id && !jid) return;

  e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
  personPop(id, jid, t.closest('#modal.pp-backable') ? PP_BACK : null);
}, true);
