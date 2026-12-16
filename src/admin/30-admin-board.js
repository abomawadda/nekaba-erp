// ───────── الإدارة ─────────
const memF = () => (S.memF = S.memF || { seg: 'all', wp: '' });
// غير العاملين (مطابق للإعداد INACTIVE_MEMBER_STATES على الخادم): لا يظهرون في الكشوف، ولهم «سجل غير العاملين»
const MEM_EXCL = new Set(['معاش', 'وفاة', 'استقالة', 'انتهاء', 'نقل']);
const memVisible = x => !MEM_EXCL.has(x.member_state);
const FORMER_TABS = [['all', 'الكل'], ['معاش', 'معاش'], ['استقالة', 'استقالة'], ['نقل', 'نقل'], ['انتهاء', 'انتهاء'], ['وفاة', 'وفاة'], ['dues', '🔴 متعلقات مالية'], ['board', '🏛️ مجلس سابق']];
function formerView() {
  const all = S.former || [], t = S.formerTab || 'all';
  const fit = x => t === 'all' ? true : t === 'dues' ? !!x.has_dues : t === 'board' ? !!x.was_board : x.member_state === t;
  const cnt = k => all.filter(x => k === 'all' ? true : k === 'dues' ? !!x.has_dues : k === 'board' ? !!x.was_board : x.member_state === k).length;
  return `<a href="#/admin" class="btn sm sec" style="display:inline-block;margin-bottom:10px;text-decoration:none">→ الأعضاء</a>
    <div class="card mem-head"><h2 style="margin:0">🗂️ سجل غير العاملين</h2>
      <div class="muted" style="margin-top:4px">أصحاب المعاش والمستقيلون والمنقولون ومنتهية خدمتهم والمتوفون — لا يظهرون في كشوف الأعضاء والجمعية العمومية والترقيات، ويبقون في الماليات والتاريخ. يدخلون التطبيق للاطلاع فقط (عدا الوفاة).</div>
      <div class="mem-segs" style="margin-top:10px">${FORMER_TABS.map(([k, l]) => `<button class="${t === k ? 'on' : ''}" data-ftab="${k}"><b>${numAr(cnt(k))}</b><span>${l}</span></button>`).join('')}</div></div>
    ${grid('former', [
      { t: 'الرقم الوظيفي', v: x => x.job_id ? `<span class="m-job-pill">${esc(x.job_id)}</span>` : '<span class="muted">—</span>', raw: x => jobSortNum(x.job_id), num: true },
      { t: 'الاسم', v: x => `<div class="m-nm">${esc(x.full_name)}</div>`, raw: x => x.full_name },
      { t: 'الحالة', v: x => `<span class="pill warn">${esc(x.member_state || '—')}</span>`, raw: x => x.member_state || '' },
      { t: 'منذ', v: x => x.state_since ? dt(x.state_since) : '<span class="muted">—</span>', raw: x => x.state_since || '' },
      { t: 'جهة العمل', v: x => esc(x.workplace || '—'), raw: x => x.workplace || '' },
      { t: 'تنبيهات', v: x => [x.has_dues ? '<span class="pill bad">متعلقات مالية</span>' : '', x.was_board ? '<span class="pill">مجلس سابق</span>' : ''].join(' ') || '<span class="muted">—</span>', raw: x => (x.has_dues ? 2 : 0) + (x.was_board ? 1 : 0) },
    ], sortMembers(all.filter(fit)), { title: 'غير العاملين', file: 'former-members', ph: '🔎 بحث ذكي بالاسم أو الرقم الوظيفي…', attr: x => `data-person="${x.id}"`, empty: 'لا يوجد' })}`;
}
const retireDateFromNid = nid => { const r = law148Retire(birthFromNid(nid)); return r ? r.date : ''; };
const legalRetireDate = x => { const r = legalRetireInfo(x); return r ? r.date : ''; };
const isDueLegalRetire = x => {
  if (!x || !['نشط', 'موقوف', 'إجازة بدون أجر'].includes(x.member_state)) return false;
  const rd = legalRetireDate(x);
  return !!(rd && rd <= todayEg());
};
function newPersonForm() {
  const today = todayEg();
  const wps = listOpts('workplace'), jts = listOpts('job_title'), grds = [...new Set([...PROMO_ORD, ...listOpts('grade')])];
  return `<h3>➕ إضافة عضو جديد</h3><form id="npf">
    <div class="form-sec"><div class="form-sec-hd"><span>🏢 ١. البيانات الأساسية والوظيفية</span></div>
      <div class="grid2">
        <label class="f"><span>الاسم الرباعي *</span><input class="input" name="full_name" required placeholder="الاسم الرباعي كاملاً"></label>
        <label class="f"><span>الرقم الوظيفي</span><input class="input" name="job_id" dir="ltr" inputmode="numeric" placeholder="مثال: 115400"></label>
      </div>
      <div class="grid2">
        <label class="f"><span>الرقم القومي (١٤ رقم)</span><input class="input" name="national_id" id="npNid" dir="ltr" maxlength="14" inputmode="numeric" placeholder="يحسب تاريخ المعاش تلقائياً"></label>
        <label class="f"><span>الرقم التأميني</span><input class="input" name="insurance_no" dir="ltr" inputmode="numeric"></label>
      </div>
      <div class="grid2">
        <label class="f"><span>المسمى الوظيفي</span><input class="input" name="job_title" list="npJobT" placeholder="مثال: فني أول / مهندس ثالث"><datalist id="npJobT">${jts.map(x => `<option value="${esc(x)}">`).join('')}</datalist></label>
        <label class="f"><span>جهة العمل</span><select class="input" name="workplace">${options(wps, '')}</select></label>
      </div>
      <div class="grid3">
        <label class="f"><span>الدرجة الوظيفية</span><select class="input" name="grade">${options(grds, '')}</select></label>
        <label class="f"><span>التنظيم النقابي</span><select class="input" name="union_org">${options(ORGS, 'النقابة العامة', false)}</select></label>
        <label class="f"><span>الحالة</span><select class="input" name="member_state">${options(STATES, 'نشط', false)}</select></label>
      </div>
      <div class="grid2">
        <label class="f"><span>تاريخ التعيين</span><input class="input" type="date" name="hire_date"></label>
        <label class="f"><span>تاريخ المعاش القانوني</span><input class="input" type="date" name="retirement_date" id="npRet"></label>
      </div>
    </div>
    <div class="form-sec"><div class="form-sec-hd"><span>📇 ٢. بيانات التواصل (اختياري)</span></div>
      <div class="grid3">
        <label class="f"><span>الموبايل</span><input class="input" name="phone" dir="ltr" inputmode="tel" placeholder="01xxxxxxxxx"></label>
        <label class="f"><span>البريد الإلكتروني</span><input class="input" name="email" dir="ltr" type="email"></label>
        <label class="f"><span>المؤهل</span><select class="input" name="qualification">${options(listOpts('qualification'), '')}</select></label>
      </div>
      <label class="f"><span>العنوان</span><input class="input" name="address"></label>
    </div>
    <div id="ferr"></div>
    <div class="acts"><button class="btn gold" type="submit">💾 إضافة العضو</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`;
}
const MEM_SEGS = [['all', 'الكل', () => true], ['active', 'نشط', x => x.member_state === 'نشط'], ['general', 'النقابة العامة', x => x.member_state === 'نشط' && x.union_org === 'النقابة العامة'],
  ['indep', 'نقابة مستقلة', x => x.member_state === 'نشط' && x.union_org === 'نقابة مستقلة'], ['other', 'حالات أخرى', x => x.member_state !== 'نشط']];
function adminView() {
  const f = memF(), searching = !!(S.q && S.results);
  const all = searching ? (S.results || []) : (S.memAll || []);
  if (!searching && !S.memAll) return '<div class="spin"></div>';
  const visAll = searching ? all : all.filter(memVisible);
  const seg = MEM_SEGS.find(x => x[0] === f.seg) || MEM_SEGS[0];
  const wps = [...new Set(visAll.map(x => x.workplace).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ar'));
  const rows = searching ? all : visAll.filter(x => seg[2](x) && (!f.wp || x.workplace === f.wp));
  const stPill = x => `<span class="pill ${x.member_state === 'نشط' ? 'ok' : x.member_state === 'معاش' ? '' : 'warn'}">${esc(x.member_state || '—')}</span>${MEM_EXCL.has(x.member_state) && x.has_dues ? ' <span class="pill warn">متعلقات مالية</span>' : ''}`;
  const retDue = (S.retDue || []).filter(x => x.due && !x.hold_until).length;
  return `${retDue && !searching ? `<div class="alert warn" style="margin-bottom:10px">👴 <b>${numAr(retDue)}</b> عضو بلغ سن المعاش ولم تُسجَّل إحالته — <a href="#/profadmin/retire">مراجعة المعاش ←</a></div>` : ''}<div class="card mem-head">
      <div class="row" style="align-items:center;gap:8px;flex-wrap:wrap">
        <h2 style="margin:0;flex:1;min-width:200px">👥 سجل الأعضاء</h2>
        ${can('profile.edit') ? '<button class="btn sm gold" type="button" data-act="personNew">+ إضافة عضو جديد</button>' : ''}
        ${can('profile.movement') ? (() => { const dueN = (S.memAll || []).filter(isDueLegalRetire).length; return `<button class="btn sm ${dueN ? 'bad' : 'sec'}" type="button" data-act="syncRetire" title="تحويل الأعضاء الذين بلغوا سن المعاش القانوني إلى حالة معاش تلقائياً">🔄 تحديث المعاش القانوني${dueN ? ` (${numAr(dueN)})` : ''}</button>`; })() : ''}
        ${can('profile.edit') ? '<a class="btn sm" href="#/memberlists" style="text-decoration:none">📋 الكشوف</a>' : ''}
        <a class="btn sm sec" href="#/garoster" style="text-decoration:none">🏛️ الجمعية العمومية</a>
        ${can('profile.view') ? '<a class="btn sm sec" href="#/former" style="text-decoration:none">🗂️ غير العاملين</a>' : ''}
        ${((S.me || {}).roles || []).some(r => r === 'SYS_ADMIN' || r === 'TREASURER') ? `<a class="btn sm sec" href="${esc(C.BOOKS_URL)}" target="_blank" rel="noopener" data-books-sso style="text-decoration:none">📚 إدارة الكتب</a>` : ''}
      </div>
      ${!searching && S.memAll ? gaStatsHTML((S.memAll || []).filter(x => x.union_org === 'النقابة العامة' && x.member_state === 'نشط' && !(x.retirement_date && x.retirement_date <= gaToday()))) : ''}
      ${searching ? `<div class="alert" style="margin:10px 0 0">نتائج البحث عن «<b>${esc(S.q)}</b>»: ${numAr(all.length)} نتيجة <button class="btn sm sec" data-act="memClear" style="margin-inline-start:8px">✕ عرض كل الأعضاء</button></div>`
      : `<div class="mem-segs">${MEM_SEGS.map(([k, t, fn]) => `<button class="${f.seg === k ? 'on' : ''}" data-memseg="${k}"><b>${numAr(visAll.filter(fn).length)}</b><span>${t}</span></button>`).join('')}</div>
      <div class="row" style="margin-top:8px;gap:8px"><select class="input" id="memWp" style="max-width:260px"><option value="">كل جهات العمل</option>${wps.map(w => `<option ${w === f.wp ? 'selected' : ''}>${esc(w)}</option>`).join('')}</select>
        <span class="muted" style="font-size:12.5px">للبحث بالرقم القومي أو الموبايل استخدم مربع البحث أعلى الصفحة.</span></div>`}
    </div>
    ${grid('mem', [
      { t: 'م', v: (x, i) => `<span class="ml-idx">${numAr((i || 0) + 1)}</span>`, raw: () => 0 },
      { t: 'الرقم الوظيفي', v: x => x.job_id ? `<span class="m-job-pill">${esc(x.job_id)}</span>` : '<span class="muted">—</span>', raw: x => jobSortNum(x.job_id), num: true },
      { t: 'الاسم الرباعي', v: x => `<div class="m-nm">${esc(x.full_name)}</div>`, raw: x => x.full_name },
      { t: 'جهة العمل', v: x => esc(x.workplace || '—'), raw: x => x.workplace || '' },
      { t: 'الدرجة', v: x => esc(x.grade || '—'), raw: x => x.grade || '' },
      { t: 'المعاش القانوني', v: x => { const r = legalRetireInfo(x); return r ? `<span title="${r.age ? 'سن ' + r.age + ' — قانون ١٤٨ لسنة ٢٠١٩' : ''}">${dt(r.date)}</span>` : '<span class="muted">—</span>'; }, raw: x => legalRetireDate(x) },
      { t: 'الموبايل', v: x => x.phone ? `<span class="dt">${esc(x.phone)}</span>` : '<span class="muted">—</span>', raw: x => x.phone || '' },
      { t: 'التنظيم', v: x => `<span class="pill ${x.union_org === 'النقابة العامة' ? 'ok' : 'warn'}">${esc(x.union_org || '؟')}</span>`, raw: x => x.union_org || '' },
      { t: 'الحالة', v: x => stPill(x), raw: x => x.member_state || '' },
    ], sortMembers(rows), { title: `${esc(searching ? 'نتائج البحث' : seg[1])}${f.wp && !searching ? ' · ' + esc(f.wp) : ''}`, file: 'members', ph: '🔎 بحث ذكي بالاسم أو الرقم الوظيفي أو الجهة…', attr: x => `data-person="${x.id}"`, empty: 'لا يوجد أعضاء مطابقون', searchRows: searching ? null : sortMembers(S.memAll || []) })}`;
}
const UPD_LBL = { phone: 'الموبايل', phone2: 'موبايل آخر', whatsapp: 'واتساب', email: 'البريد', gov: 'المحافظة', district: 'المركز / المدينة',
  address: 'العنوان', qualification: 'المؤهل', specialization: 'التخصص', university: 'الجامعة', faculty: 'الكلية', school_type: 'نوع المدرسة',
  grad_year: 'سنة التخرج', marital_status: 'الحالة الاجتماعية', blood_type: 'فصيلة الدم', special_needs: 'ذوو الهمم', chronic: 'الأمراض المزمنة',
  emergency: 'جهة الطوارئ', languages: 'اللغات', courses: 'الدورات', family: 'الأسرة' };
const updVal = v => { if (v == null || v === '') return '<span class="muted">فارغ</span>';
  if (Array.isArray(v)) return v.length ? esc(v.map(x => typeof x === 'object' ? (x.lang || x.name || '') + (x.level ? ' (' + x.level + ')' : '') : x).join('، ')) : '<span class="muted">فارغ</span>';
  if (typeof v === 'object') return v.name ? esc([v.name, v.relation, v.phone].filter(Boolean).join(' · ')) : '<span class="muted">فارغ</span>';
  return esc(v); };
function updChangeRow(c) {
  if (c.field === 'family') { const n = c.new || {}, op = { add: ['➕', 'أُضيف'], edit: ['✏️', 'عُدّل'], remove: ['➖', 'حُذف'] }[n.op] || ['✏️', 'عُدّل'];
    return `<li class="upc-${n.op || 'edit'}"><b>${op[0]} الأسرة</b> ${op[1]}: ${esc(n.name || '')}${n.relation ? ` <small class="muted">(${esc(n.relation)})</small>` : ''}</li>`; }
  return `<li><b>${esc(UPD_LBL[c.field] || c.field)}</b> <span class="upc-old">${updVal(c.old)}</span> ← <span class="upc-new">${updVal(c.new)}</span></li>`;
}
function updChangesList(list) {
  const L = list || [], seen = new Set(), last = [];
  L.forEach(c => { const k = c.field === 'family' ? 'f' + JSON.stringify(c.new) : c.field; if (!seen.has(k)) { seen.add(k); last.push(c); } });   // الأحدث لكل حقل
  return `<ul class="upc">${last.map(updChangeRow).join('')}</ul>`;
}
function personView() {
  const pr = S.person; if (!pr) return '<div class="empty">...</div>';
  const p = pr.person, c = pr.completeness, b = S.personBen, fam = pr.family || [], board = (pr.board || []).find(x => !x.to_date);
  const tab = S.ptab || 'data';
  const tabs = [['data', '🏢 البيانات'], ['family', `👨‍👩‍👧 الأسرة (${fam.length})`], ['ben', '🏅 المزايا', !!b], ['career', '🕓 المسيرة'], ['board', '🏛️ المجلس', (pr.board || []).length > 0], ['card', '💳 البطاقة'], ['docs', '📎 المستندات']].filter(t => t[2] !== false);
  const kpi = (i, v, l, t) => `<a class="kpi" ${t ? `data-ptab="${t}"` : ''}><i>${i}</i><div><b>${v}</b><small>${l}</small></div></a>`;
  const body = tab === 'docs' ? docsBox('person', p.id, '📎 مستندات العضو (بطاقة، مؤهل، قرارات…)') : tab === 'card' ? cardView(pr, true) : tab === 'family' ? familyView(pr, true) : tab === 'ben' ? benefitsBody(b, '🏅 ما استفاد به من النقابة', can('benefits.manage')) : tab === 'career' ? profileBody(pr, true, 'career')
    : tab === 'board' ? profileBody(pr, true, 'board') : (() => { const ed = can('profile.edit'), bd = p.birth_date || birthFromNid(p.national_id), U = pr.sec_upd || {};
      return `<div class="mp mp-adm"><div class="mp-grid">
        ${mpCard('personal', p, [['الاسم', p.full_name], ['الرقم القومي', p.national_id, 0, 1], ['تاريخ الميلاد', bd ? dt(bd) : '', 1], ['السن', exactAgeAr(bd), 0], ['النوع', p.gender], ['محافظة الميلاد', p.birth_gov], ['الحالة الاجتماعية', p.marital_status]], ed, U.personal)}
        ${mpCard('contact', p, null, ed, U.contact)}
        ${profileBody(pr, true, 'job')}
        ${mpCard('edu', p, null, ed, U.edu)}
        ${hqCard(p, ed, U.hq)}
        ${mpCard('health', p, null, ed, U.health)}
      </div>${profileBody(pr, true, 'personal')}</div>`; })();
  return `<a href="#/admin" class="btn sm sec" style="display:inline-block;margin-bottom:10px;text-decoration:none">→ الأعضاء</a>
    <div class="mp mp-adm"><div class="mp-hero mp2">
      <div class="mp2-top">
        <span class="mp-av">${mpAvatar(p)}</span>
        <div class="mp-who">${(() => { const n = nameParts(p.full_name); return `<h1 title="${esc(p.full_name)}"><span>${esc(n.first)}</span>${n.rest ? `<small>${esc(n.rest)}</small>` : ''}</h1>`; })()}
          <div class="mp-tags"><span class="mp-id">رقم ${esc(p.job_id || '—')}</span>${p.member_state ? `<span class="pill ${p.member_state === 'نشط' ? 'ok' : 'warn'}">${esc(p.member_state)}</span>` : ''}${p.union_org ? `<span class="pill">${esc(p.union_org)}</span>` : ''}
            <span class="pill ${pr.eligibleToday ? 'ok' : 'warn'}">${pr.eligibleToday ? 'مستحق الدعم' : 'غير مستحق الدعم'}</span>${board ? `<span class="pill ok">🏛️ ${esc(board.role)}</span>` : ''}</div></div>
      </div>
      <div class="mm-meta">${memberMeta(p)}</div>
      ${pr.pcomp ? `<div class="mp2-prog" title="اكتمال الملف"><div><span>اكتمال الملف</span><b>${numAr(pr.pcomp.pct || 0)}٪</b></div><i><s style="width:${Math.max(0, Math.min(100, pr.pcomp.pct || 0))}%"></s></i></div>` : ''}
      <div class="pacts mp-adm-acts">
        ${b && +b.total > 0 ? '<button class="btn sm gold" data-act="prtPersonBen">🖨️ تقرير المزايا</button>' : ''}
        ${(pr.board || []).length ? `<button class="btn sm gold" data-bmrep="${p.id}">🏛️ تقرير عضو المجلس</button>` : ''}</div>
    </div></div>
    <div class="kpis p-kpis">${b ? kpi('🏅', money(b.total), 'إجمالي ما استفاد به', 'ben') : ''}${kpi('👨‍👩‍👧', numAr(fam.length), 'أفراد الأسرة', 'family')}
      ${pr.pcomp ? '' : kpi('📋', c.percent + '%', 'اكتمال الملف' + (c.missing.length ? ' — ناقص ' + c.missing.length : ''), 'data')}${kpi('🕓', numAr((pr.movements || []).length), 'حركة مسجّلة', 'career')}</div>
    ${c.missing.length ? `<div class="alert warn">بيانات ناقصة: ${c.missing.map(esc).join('، ')}</div>` : ''}
    <div class="subtabs">${tabs.map(([k, t]) => `<button data-ptab="${k}" class="${tab === k ? 'on' : ''}">${t}</button>`).join('')}</div>
    ${body}`;
}
// نوع الحركة ⇒ البُعد والقيمة (مطابق لـ core.movement_target على الخادم) + أسباب خاصة بكل نوع
const MV_MAP = {
  'نقل جهة عمل': ['workplace', null, ['بناءً على طلبه', 'لصالح العمل', 'إعادة توزيع/هيكلة', 'ظروف صحية', 'لمّ شمل أسرة']],
  'نقل خارج الدقهلية': ['workplace', 'خارج الدقهلية', ['بناءً على طلبه', 'لصالح العمل', 'إعادة توزيع/هيكلة', 'ظروف صحية', 'لمّ شمل أسرة']],
  'انتداب/إعارة': ['workplace', null, ['انتداب داخلي', 'إعارة لجهة أخرى', 'ندب مؤقت لسد عجز']],
  'ترقية': ['grade', null, ['بالأقدمية', 'بالاختيار', 'حصول على مؤهل أعلى', 'تسوية حالة']],
  'تغيير وظيفة/مسمى': ['job_title', null, ['إعادة تسكين', 'تغيير مسار وظيفي', 'تسوية مؤهل', 'قرار إداري']],
  'إحالة للمعاش': ['member_state', 'معاش', ['بلوغ السن القانونية', 'معاش مبكر بناءً على طلبه', 'عجز/أسباب صحية', 'خروج على المعاش المبكر (برنامج الشركة)']],
  'استقالة': ['member_state', 'استقالة', ['ظروف شخصية/أسرية', 'الالتحاق بعمل آخر', 'السفر/الهجرة', 'أسباب صحية']],
  'إنهاء خدمة': ['member_state', 'استقالة', ['انتهاء العقد', 'فصل تأديبي', 'انقطاع عن العمل', 'حكم قضائي']],
  'وفاة': ['member_state', 'وفاة', ['وفاة طبيعية', 'حادث', 'إصابة عمل']],
  'إيقاف': ['member_state', 'موقوف', ['إيقاف احتياطي لتحقيق', 'جزاء تأديبي', 'حبس احتياطي']],
  'عودة من إيقاف': ['member_state', 'نشط', ['انتهاء مدة الإيقاف', 'حفظ التحقيق', 'براءة']],
  'إجازة بدون أجر': ['member_state', 'إجازة بدون أجر', ['رعاية طفل', 'مرافقة زوج/زوجة', 'عمل بالخارج', 'ظروف خاصة']],
  'عودة من إجازة': ['member_state', 'نشط', ['انتهاء الإجازة', 'قطع الإجازة بطلبه']],
  'انتقال إلى النقابة العامة': ['union_org', 'النقابة العامة', ['بناءً على طلبه']],
  'انضمام للنقابة العامة (أول مرة)': ['union_org', 'النقابة العامة', ['عضوية جديدة']],
  'انتقال إلى نقابة مستقلة': ['union_org', 'نقابة مستقلة', ['بناءً على طلبه']],
  'انسحاب من التنظيم': ['union_org', 'غير منضم', ['بناءً على طلبه', 'إلغاء الاستقطاع']],
};
function movementForm(pr, preset) {
  const p = pr.person;
  return `<h3>تسجيل حركة — ${esc(p.full_name)}</h3><form id="mf">
    <label class="f"><span>نوع الحركة</span><select class="input" name="kind" id="mfKind" required>${options(listOpts('movement_kind'), preset)}</select></label>
    <div id="mfDim"></div>
    <div class="grid2">
      <label class="f"><span>السبب / التفاصيل</span><select class="input" id="mfReason"></select></label>
      <label class="f" id="mfReasonOtherW" style="display:none"><span>سبب آخر</span><input class="input" id="mfReasonOther"></label></div>
    <div class="grid2">
      <label class="f"><span>تاريخ السريان</span><input class="input" type="date" name="effectiveDate" required value="${todayEg()}"></label>
      <label class="f" id="mfRetW"><span>تاريخ العودة المتوقع</span><input class="input" type="date" name="expectedReturn"></label></div>
    <div class="grid2">
      <label class="f"><span>رقم القرار</span><input class="input" name="decisionRef"></label>
      <label class="f"><span>تاريخ القرار</span><input class="input" type="date" name="decisionDate"></label></div>
    <label class="f"><span>ملاحظات</span><input class="input" name="notes"></label>
    <div id="ferr"></div>
    <div class="acts"><button class="btn" type="submit">تسجيل</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`;
}
function bindMovementForm(pr, pid) {
  const p = pr.person;
  $('#modal [data-close]').onclick = closeModal;
  const sync = () => {
    const k = $('#mfKind').value, m = MV_MAP[k];
    if (m && m[1]) $('#mfDim').innerHTML = `<div class="alert" style="margin:4px 0">تغيير <b>${FIELD_LBL[m[0]]}</b>: ${esc(p[m[0]] || '—')} ← <b>${esc(m[1])}</b>${k === 'نقل خارج الدقهلية' ? `<br>و<b>الحالة</b>: ${esc(p.member_state || '—')} ← <b>موقوف</b> تلقائياً` : ''}</div><input type="hidden" name="field" value="${m[0]}"><input type="hidden" name="toValue" value="${esc(m[1])}">`;
    else if (m) $('#mfDim').innerHTML = `<input type="hidden" name="field" value="${m[0]}"><label class="f"><span>${FIELD_LBL[m[0]]} الجديدة (حالياً: ${esc(p[m[0]] || '—')})</span>${toValueInput(m[0])}</label>`;
    else { $('#mfDim').innerHTML = `<label class="f"><span>البُعد اللي بيتغير</span><select class="input" name="field" id="mfField" required>
      ${['workplace', 'job_title', 'grade', 'union_org', 'member_state'].map(f => `<option value="${f}">${FIELD_LBL[f]} (حالياً: ${esc(p[f] || '—')})</option>`).join('')}</select></label><label class="f"><span>القيمة الجديدة</span><span id="mfTo"></span></label>`;
      const s2 = () => ($('#mfTo').innerHTML = toValueInput($('#mfField').value)); s2(); $('#mfField').onchange = s2; }
    const rs = (m ? m[2] : []).concat(['أخرى']);
    $('#mfReason').innerHTML = rs.map(x => `<option>${esc(x)}</option>`).join('');
    $('#mfReasonOtherW').style.display = rs.length === 1 ? '' : 'none';
    $('#mfRetW').style.display = /إيقاف|إجازة|انتداب/.test(k) && !/عودة/.test(k) ? '' : 'none';
  };
  $('#mfKind').onchange = sync; sync();
  $('#mfReason').onchange = () => { $('#mfReasonOtherW').style.display = $('#mfReason').value === 'أخرى' ? '' : 'none'; };
  $('#mf').onsubmit = async e => { e.preventDefault();
    const d = formData(e.target), why = $('#mfReason').value === 'أخرى' ? $('#mfReasonOther').value.trim() : $('#mfReason').value;
    d.notes = [why && 'السبب: ' + why, d.notes].filter(Boolean).join(' — ');
    const r = await busy(e.target.querySelector('[type=submit]'), () => call('ADD_MOVEMENT', { personId: pid, ...d }));
    if (!r.success) { $('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; return; }
    closeModal(); toast('اتسجلت الحركة ✓'); S.person = r.profile; S.memAll = null; S.former = null; S.gaData = null; S.retDue = null; S.paCore = null; render(); };
}
function stateForm(pr) {
  const p = pr.person, opts = Object.entries(MV_MAP).filter(([, m]) => m[0] === 'member_state' && m[1] !== p.member_state);
  return `<h3>تغيير حالة العضو — ${esc(p.full_name)}</h3><div class="muted" style="margin-bottom:8px">الحالة الحالية: <b>${esc(p.member_state || '—')}</b>. يُسجَّل التغيير كحركة بتاريخ سريان لتبقى المسيرة محفوظة.</div>
    <div class="grid2">${opts.map(([k, m]) => `<button class="btn sec" type="button" data-stk="${esc(k)}">${esc(k)} ← ${esc(m[1])}</button>`).join('')}</div>
    <div class="acts"><button class="btn sec" type="button" data-close>إلغاء</button></div>`;
}
function toValueInput(field) {
  const src = { union_org: ORGS, member_state: STATES, grade: listOpts('grade'), workplace: listOpts('workplace'), job_title: listOpts('job_title') }[field] || [];
  return src.length ? `<select class="input" name="toValue" required>${options(src)}</select>`
                    : `<input class="input" name="toValue" required>`;
}
function adminFieldsForm(p) {
  const today = todayEg();
  const wps = [...new Set([...listOpts('workplace'), ...(p.workplace ? [p.workplace] : [])])];
  const jts = listOpts('job_title');
  const grds = [...new Set([...PROMO_ORD, ...listOpts('grade'), ...(p.grade ? [p.grade] : [])])];
  return `<h3>✏️ تعديل شامل لبيانات العضو (الإدارة)</h3><form id="af">
    <div class="form-sec"><div class="form-sec-hd"><span>🏢 ١. البيانات الوظيفية والنقابية</span></div>
      <div class="grid2">
        <label class="f"><span>الاسم الرباعي</span><input class="input" name="full_name" value="${esc(p.full_name)}" required></label>
        <label class="f"><span>الرقم الوظيفي</span><input class="input" name="job_id" dir="ltr" value="${esc(p.job_id)}"></label>
      </div>
      <div class="grid2">
        <label class="f"><span>المسمى الوظيفي (الوظيفة)</span><input class="input" name="job_title" list="dlJobT" value="${esc(p.job_title || '')}" placeholder="مثال: مدير منشأة / فني أول"><datalist id="dlJobT">${jts.map(x => `<option value="${esc(x)}">`).join('')}</datalist></label>
        <label class="f"><span>مكان / جهة العمل</span><select class="input" name="workplace">${options(wps, p.workplace)}</select></label>
      </div>
      <div class="grid3">
        <label class="f"><span>الدرجة الوظيفية</span><select class="input" name="grade">${options(grds, p.grade)}</select></label>
        <label class="f"><span>التنظيم النقابي</span><select class="input" name="union_org">${options(ORGS, p.union_org, false)}</select></label>
        <label class="f"><span>الحالة</span><select class="input" name="member_state">${options(STATES, p.member_state, false)}</select></label>
      </div>
      <div class="grid2">
        <label class="f"><span>تاريخ سريان التعديلات الوظيفية</span><input class="input" type="date" name="mv_date" value="${today}"></label>
        <label class="f"><span>سبب التعديل (اختياري)</span><input class="input" name="reason" placeholder="مثال: تحديث إداري / قرار نقل…"></label>
      </div>
    </div>
    <div class="form-sec"><div class="form-sec-hd"><span>🪪 ٢. البيانات الرسمية والتعيين</span></div>
      <div class="grid3">
        <label class="f"><span>الرقم القومي</span><input class="input" name="national_id" dir="ltr" maxlength="14" value="${esc(p.national_id)}"></label>
        <label class="f"><span>الرقم التأميني</span><input class="input" name="insurance_no" dir="ltr" value="${esc(p.insurance_no)}"></label>
        <label class="f"><span>الاستقطاع الشهري</span><input class="input" name="monthly_dues" dir="ltr" inputmode="decimal" value="${esc(p.monthly_dues)}"></label>
      </div>
      <div class="grid2">
        <label class="f"><span>تاريخ التعيين</span><input class="input" type="date" name="hire_date" value="${esc(p.hire_date)}"></label>
        <label class="f"><span>تاريخ المعاش</span><input class="input" type="date" name="retirement_date" value="${esc(p.retirement_date)}"></label>
      </div>
    </div>
    <div class="form-sec"><div class="form-sec-hd"><span>📇 ٣. البيانات الشخصية والتواصل</span></div>
      <div class="grid3">
        <label class="f"><span>الموبايل</span><input class="input" name="phone" dir="ltr" inputmode="tel" value="${esc(p.phone)}"></label>
        <label class="f"><span>موبايل 2</span><input class="input" name="phone2" dir="ltr" inputmode="tel" value="${esc(p.phone2)}"></label>
        <label class="f"><span>البريد الإلكتروني</span><input class="input" name="email" dir="ltr" type="email" value="${esc(p.email)}"></label>
      </div>
      <div class="grid2">
        <label class="f"><span>العنوان</span><input class="input" name="address" value="${esc(p.address)}"></label>
        <label class="f"><span>المؤهل</span><select class="input" name="qualification">${options(listOpts('qualification'), p.qualification)}</select></label>
      </div>
      <div class="grid3">
        <label class="f"><span>التخصص</span><input class="input" name="specialization" value="${esc(p.specialization)}"></label>
        <label class="f"><span>الحالة الاجتماعية</span><select class="input" name="marital_status">${options(MARITAL, p.marital_status)}</select></label>
        <label class="f"><span>فصيلة الدم</span><select class="input" name="blood_type">${options(['A+','A-','B+','B-','AB+','AB-','O+','O-'], p.blood_type)}</select></label>
      </div>
    </div>
    <div id="ferr"></div>
    <div class="acts"><button class="btn gold" type="submit">💾 حفظ جميع التعديلات</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`;
}
function requestsView() {
  const items = S.requests || [], ph = S.photoReqs || [];
  return `${ph.length ? `<div class="card"><h2>📸 صور شخصية بانتظار الاعتماد <small class="muted">(${numAr(ph.length)})</small></h2>
    <div class="muted" style="margin-bottom:8px">اعتمد الصورة لو كانت واضحة للوجه، حديثة، بخلفية مناسبة. الصورة المعتمدة تظهر في ملف العضو وعلى بطاقة العضوية.</div>
    <div class="ph-grid">${ph.map(x => `<div class="ph-it"><img src="${x.url}" alt=""><b>${x.family_id ? esc(x.family_name || '') + ` <small class="muted">(${esc(x.relation || '')})</small>` : esc(x.full_name)}</b><small class="muted">${x.family_id ? 'أسرة ' + esc(x.full_name) + ' · ' : ''}${esc(x.job_id || '')}${x.has_old ? ' · تغيير صورة' : ' · أول صورة'}</small>
      <div class="row"><button class="btn sm" data-act="phOk" data-id="${x.id}">اعتماد</button><button class="btn sm bad" data-act="phNo" data-id="${x.id}">رفض</button></div></div>`).join('')}</div></div>` : ''}
  <div class="card"><h2>📝 طلبات تعديل البيانات</h2>
    <div class="subtabs">${['معلّق', 'معتمد', 'مرفوض'].map(t => `<button data-crst="${t}" class="${(S.crSt || 'معلّق') === t ? 'on' : ''}">${t}</button>`).join('')}</div>
    ${items.length ? items.map(r => `<div class="card" style="box-shadow:none;border:1px solid var(--line)">
      <b${gridPP(r)}>${esc(r.full_name)}</b> <span class="muted">(${esc(r.job_id || '')})</span>
      <div>${esc(FIELD_LBL[r.field] || r.field)}: <span class="muted">${esc(r.old_value || '—')}</span> ← <b>${esc(r.new_value)}</b></div>
      ${r.reason ? `<div class="muted">السبب: ${esc(r.reason)}</div>` : ''}
      ${r.status !== 'معلّق' ? `<div class="muted" style="font-size:12.5px">${esc(r.status)} · ${dt(String(r.decided_at || '').slice(0, 10))}${r.decision_note ? ' · ' + esc(r.decision_note) : ''}</div>` : ''}
      <div class="row" style="margin-top:8px">${r.status === 'معلّق' ? `<button class="btn sm" data-act="approve" data-id="${r.id}">اعتماد</button>
        <button class="btn sm bad" data-act="reject" data-id="${r.id}">رفض</button>` : ''}<button class="btn sm sec" data-crprint="${r.id}">🖨️ طباعة</button></div></div>`).join('')
      : `<div class="empty">مفيش طلبات ${esc(S.crSt || 'معلّق')}ة 👌</div>`}</div>`;
}

// ───────── جودة ملفات الأعضاء (المرحلة 5) ─────────
function profAdminView() {
  const t = S.paTab || 'comp';
  const tabs = `<div class="subtabs"><button data-patab="comp" class="${t === 'comp' ? 'on' : ''}">📈 اكتمال الملفات</button>${can('profile.edit') ? `<button data-patab="core" class="${t === 'core' ? 'on' : ''}">🧾 بيانات أساسية ناقصة${S.paCore ? ` (${numAr(S.paCore.length)})` : ''}</button>` : ''}<button data-patab="nid" class="${t === 'nid' ? 'on' : ''}">🪪 فروق الرقم القومي${S.paNid ? ` (${numAr(S.paNid.length)})` : ''}</button>${can('profile.movement') ? `<button data-patab="retire" class="${t === 'retire' ? 'on' : ''}">👴 مراجعة المعاش${S.paRet ? ` (${numAr(S.paRet.length)})` : ''}</button>` : ''}</div>`;
  if (t === 'retire') {
    const it = S.paRet || [];
    return `<div class="card"><h2>👴 مراجعة الإحالة للمعاش</h2>${tabs}
      <div class="muted" style="margin:8px 0">أعضاء حالتهم نشط/موقوف/إجازة وبلغوا سن المعاش القانوني أو يبلغونه خلال ٩٠ يوماً. «إحالة» تسجّل حركة «إحالة للمعاش» بتاريخ المعاش القانوني، و«تأجيل» لمد الخدمة بقرار (بسبب وتاريخ، مسجّل في التدقيق).</div>
      ${it.length ? `<div class="tbl-wrap"><table class="bt"><thead><tr><th>الرقم الوظيفي</th><th>الاسم</th><th>جهة العمل</th><th>الحالة</th><th>تاريخ المعاش</th><th></th></tr></thead><tbody>
      ${it.map(x => `<tr><td><a href="#/person/${x.id}">${esc(x.job_id || '—')}</a></td><td data-pp="${esc(x.id)}">${esc(x.full_name)}</td><td>${esc(x.workplace || '—')}</td><td>${esc(x.state)}</td>
        <td><b class="${x.due ? 'bad-t' : ''}">${esc(x.ret_date)}</b>${x.due ? ' <small class="pill bad">مستحق</small>' : ' <small class="pill warn">قريباً</small>'}${x.hold_until ? `<div class="muted" style="font-size:12px">مؤجَّل حتى ${esc(x.hold_until)} · ${esc(x.hold_reason)}</div>` : ''}</td>
        <td class="row" style="gap:4px">${x.due ? `<button class="btn sm" data-act="retOne" data-id="${x.id}" data-nm="${esc(x.full_name)}">إحالة</button>` : ''}
          ${x.hold_until ? `<button class="btn sm sec" data-act="retUnhold" data-id="${x.id}">إلغاء التأجيل</button>` : `<button class="btn sm sec" data-act="retHold" data-id="${x.id}" data-nm="${esc(x.full_name)}">تأجيل</button>`}</td></tr>`).join('')}</tbody></table></div>`
      : '<div class="empty">لا أحد بلغ أو يقترب من سن المعاش 👌</div>'}</div>`;
  }
  if (t === 'core') {
    const it = S.paCore || [], miss = x => [x.no_nid && 'الرقم القومي', x.no_phone && 'الموبايل', x.no_wp && 'جهة العمل'].filter(Boolean);
    return `<div class="card"><h2>🧾 أعضاء نشطون بيانات أساسية ناقصة</h2>${tabs}
      <div class="muted" style="margin:8px 0">بدون الرقم القومي لا يستطيع العضو الدخول ولا استخدام رابط التحديث؛ أكمله هنا. «إكمال» يحفظ ما تُدخله فقط.</div>
      ${it.length ? `<div class="tbl-wrap"><table class="bt"><thead><tr><th>الرقم الوظيفي</th><th>الاسم</th><th>جهة العمل</th><th>الناقص</th><th></th></tr></thead><tbody>
      ${it.map(x => `<tr><td><a href="#/person/${x.id}">${esc(x.job_id || '—')}</a></td><td data-pp="${esc(x.id)}">${esc(x.full_name)}</td><td>${esc(x.workplace || '—')}</td>
        <td>${miss(x).map(m => `<span class="pill bad">${m}</span>`).join(' ')}</td><td><button class="btn sm" data-act="coreFix" data-id="${x.id}">إكمال</button></td></tr>`).join('')}</tbody></table></div>`
      : '<div class="empty">كل الأعضاء النشطين بياناتهم الأساسية مكتملة 👌</div>'}</div>`;
  }
  if (t === 'nid') {
    const it = S.paNid || [];
    return `<div class="card"><h2>🪪 فروق الرقم القومي</h2>${tabs}
      <div class="muted" style="margin:8px 0">سجلات تاريخ ميلادها أو نوعها لا يطابق المستنتج من الرقم القومي، أو رقمها القومي غير صالح. «تطبيق» يعدّل الميلاد والنوع حسب الرقم (لو الخطأ في الرقم نفسه صحّحه من ملف العضو).</div>
      ${it.length ? `<div class="tbl-wrap"><table class="bt"><thead><tr><th>الرقم الوظيفي</th><th>الاسم</th><th>الرقم القومي</th><th>المسجّل</th><th>حسب الرقم</th><th></th></tr></thead><tbody>
      ${it.map(x => `<tr><td><a href="#/person/${x.person_id}">${esc(x.job_id || '—')}</a></td><td data-pp="${esc(x.person_id)}">${esc(x.full_name)}${x.kind === 'family' ? ' <small class="pill">أسرة</small>' : ''}</td><td dir="ltr">${esc(x.national_id)}</td>
        <td>${esc(x.birth_date || '—')} · ${esc(x.gender || '—')}</td>
        <td>${x.valid ? `<b>${esc(x.nid_birth)} · ${esc(x.nid_gender)}</b>` : `<span class="bad-t">${esc(x.error)}</span>`}</td>
        <td>${x.valid && can('profile.edit') ? `<button class="btn sm" data-act="nidFix" data-kind="${x.kind}" data-id="${x.id}">تطبيق</button>` : ''}</td></tr>`).join('')}</tbody></table></div>`
      : '<div class="empty">لا توجد فروق 👌</div>'}</div>`;
  }
  const d = S.paData; if (!d) return '<div class="spin"></div>';
  const b = d.bands || {}, wps = (S.lists.workplace || []).map(x => x.value);
  const bar = (l, v, mx) => `<div class="bar"><span>${esc(l)}</span><div><i style="width:${Math.max(2, 100 * v / (mx || 1))}%"></i></div><b>${numAr(v)}</b></div>`;
  return `<div class="card"><h2>📈 اكتمال ملفات الأعضاء</h2>${tabs}
    <select class="input" id="paw" style="margin:8px 0">${options(wps, S.paWp || '', false).replace('<option', '<option value="">كل جهات العمل</option><option')}</select>
    <div class="kpis">${[['👥', numAr(d.total), 'عضو'], ['📊', numAr(d.avg || 0) + '%', 'متوسط الاكتمال'], ['✅', numAr(b.full || 0), 'مكتمل 100%'], ['🟢', numAr(b.high || 0), '75–99%'], ['🟡', numAr(b.mid || 0), '50–74%'], ['🔴', numAr(b.low || 0), 'أقل من 50%']]
      .map(([i, v, l]) => `<div class="kpi"><i>${i}</i><div><b>${v}</b><small>${l}</small></div></div>`).join('')}</div></div>
  <div class="mp-grid"><div class="card"><h2>🧩 البيانات الناقصة</h2>${(d.fields || []).map(f => bar(f.label, f.missing, d.total)).join('') || '<div class="empty">لا نقص</div>'}</div>
    <div class="card"><h2>🏢 حسب جهة العمل <small class="muted">(متوسط %)</small></h2>${(d.workplaces || []).map(w => bar(w.workplace + ' (' + numAr(w.count) + ')', w.avg, 100)).join('')}</div></div>
  <div class="card"><h2>📋 الأقل اكتمالاً <small class="muted">(أول ${numAr((d.lowest || []).length)})</small></h2>
    <div class="tbl-wrap"><table class="bt"><thead><tr><th>الرقم الوظيفي</th><th>الاسم</th><th>جهة العمل</th><th>%</th><th>الناقص</th></tr></thead><tbody>
    ${(d.lowest || []).map(x => `<tr><td><a href="#/person/${x.id}">${esc(x.job_id)}</a></td><td data-pp="${esc(x.id)}">${esc(x.full_name)}</td><td>${esc(x.workplace || '—')}</td><td><b>${numAr(x.pct)}%</b></td><td class="muted" style="font-size:12px">${esc(x.missing || '')}</td></tr>`).join('')}</tbody></table></div></div>`;
}
const LIST_PARENT = { district: 'governorate', edu_grade: 'edu_stage' };
function listsView() {
  const keys = { workplace: 'جهات العمل', job_title: 'الوظائف', grade: 'الدرجات', qualification: 'المؤهلات', movement_kind: 'أنواع الحركات',
    marital_status: 'الحالة الاجتماعية', blood_type: 'فصائل الدم', chronic: 'الأمراض المزمنة', special_need: 'الاحتياجات الخاصة',
    language: 'اللغات', language_level: 'مستويات اللغة', governorate: 'المحافظات', district: 'المراكز (حسب المحافظة)',
    relation: 'صلة القرابة', emergency_relation: 'صلة جهة الطوارئ', edu_stage: 'المراحل الدراسية', edu_grade: 'الصفوف (حسب المرحلة)',
    edu_track: 'الشعب', school_type: 'أنواع المدارس' };
  const k = S.listKey || 'workplace', par = LIST_PARENT[k], pv = S.listPar || (par && (S.lists[par] || [])[0] || {}).value || '';
  return `<div class="card"><h2>🗂️ القوائم</h2>
    <select class="input" id="lk">${Object.entries(keys).map(([a, b]) => `<option value="${a}" ${a === k ? 'selected' : ''}>${b}</option>`).join('')}</select>
    ${par ? `<select class="input" id="lpar" style="margin-top:8px">${options((S.lists[par] || []).map(x => x.value), pv, false)}</select>` : ''}
    <form id="la" class="row" style="margin-top:10px"><input class="input" style="flex:1" name="value" placeholder="قيمة جديدة" required><button class="btn">إضافة</button></form>
    <div class="list" style="margin-top:10px">${(S.lists[k] || []).filter(x => !par || x.parent === pv).map(x => `<div class="li"><div class="nm">${esc(x.value)}</div>
      <button class="btn sm bad" data-act="hideItem" data-v="${esc(x.value)}">إخفاء</button></div>`).join('') || '<div class="empty">القائمة فاضية</div>'}</div></div>`;
}

// ───────── المجلس (الحوكمة) ─────────
const ROLES = ['رئيس المجلس', 'نائب الرئيس', 'الأمين العام', 'أمين الصندوق', 'عضو مجلس إدارة'];
const DEC_CATS = ['صرف', 'دعم نشاط', 'منحة', 'إعفاء', 'تكليف', 'موازنة', 'لائحة', 'إداري', 'أخرى'];
const govTabs = act => `<div class="subtabs mod-nav-dup">${[['#/boarddash', '📊 لوحة المجلس'], ['#/board', '🏛️ تشكيل المجلس والمقاعد'], ['#/meetings', '🗓️ الجلسات والمحاضر'], ['#/decisions', '⚖️ سجل ومتابعة القرارات'], ['#/elections', '🗳️ الانتخابات والدورات']]
  .map(([h, t]) => `<button data-go="${h}" class="${act === h ? 'on' : ''}">${t}</button>`).join('')}</div>`;
// ───────── 240: لوحة المجلس للإدارة (GOV_BOARD_DASH) ─────────
const dmy = v => v ? String(v).slice(0, 10).split('-').reverse().join('/') : '';
const hhmm = v => v == null ? '' : String(v).replace(/^(\d{1,2}:\d{2}):\d{2}$/, '$1');
const BD_CELL = { 'حاضر': ['✓', 'ok'], 'غائب': ['✗', 'bad'], 'غائب بعذر': ['ع', 'warn'], '—': ['—', 'na'], '?': ['؟', 'na'] };
const bdYr = y => (+y).toLocaleString('ar-EG', { useGrouping: false });
const bdPct = v => v == null ? '—' : numAr(v) + '٪';
function boardDashView() {
  const d = S.bdash || {}, t = d.term || {}, se = d.seats || {}, dec = d.decisions || {}, ex = dec.byExec || {}, mx = d.matrix || {};
  const kpi = (i, v, l, cls = '') => `<div class="kpi ${cls}"><i>${i}</i><div><b>${v}</b><small>${l}</small></div></div>`;
  const vac = Math.max(0, (+se.target || 0) - (+se.current || 0));
  const cur = (d.members || []).filter(m => !m.to_date), old = (d.members || []).filter(m => m.to_date);
  const pctCls = p => p == null ? '' : p >= 90 ? 'ok' : p >= 75 ? 'warn' : 'bad';
  const mem = m => `<tr><td><b${gridPP(m)}>${esc(m.full_name)}</b><small class="muted bd-role">${esc(m.role)}${m.to_date ? ' · حتى ' + dt(m.to_date) : ''}</small></td>
      <td class="n">${numAr(m.present)}/${numAr(m.due)}</td><td class="bd-pc"><div class="bd-bar ${pctCls(m.pct)}"><i style="width:${m.pct || 0}%"></i></div><b>${bdPct(m.pct)}</b></td>
      <td class="n">${numAr(m.excused)}</td><td class="n">${numAr(m.absent)}${m.unrecorded ? ` <small class="pill warn" title="جلسات بلا تسجيل حضور">+${numAr(m.unrecorded)}؟</small>` : ''}</td>
      <td class="n">${m.last_present ? dt(m.last_present) : '—'}</td></tr>`;
  const nx = d.next, late = d.late || [];
  const meet = nx ? `<a class="bd-meet" href="#/meeting/${nx.id}"><b>📅 ${dt(nx.meeting_date)}${nx.meeting_time ? ' · ' + esc(String(nx.meeting_time).slice(0, 5)) : ''}</b>
      <span>${esc(nx.title || 'اجتماع رقم ' + numAr(nx.meeting_no))}${nx.venue ? ' — ' + esc(nx.venue) : ''}</span>${nx.agenda ? `<small class="muted">${esc(String(nx.agenda).slice(0, 220))}</small>` : ''}</a>`
    : `<div class="empty">لا يوجد اجتماع مجدول قادم${d.lastHeld ? ` — آخر اجتماع منعقد ${dt(d.lastHeld.meeting_date)}` : ''}</div>`;
  const lateBox = late.length ? `<div class="alert bad">⚠️ ${late.map(m => `<a href="#/meeting/${m.id}">اجتماع ${numAr(m.meeting_no)} (${dt(m.meeting_date)})</a>`).join('، ')} ما زال «مجدول» وقد فات موعده — سجّل انعقاده وحضوره أو عدّل موعده.</div>` : '';
  const votes = (d.votes || []).map(v => `<a class="bd-vote" href="#/boardvote/${v.meeting_id}"><span>${esc(v.text)}</span><small>${numAr(v.ballots)}/${numAr(v.seats || se.current || 0)} صوّتوا${v.closes_at ? ' · يُغلق ' + dt(String(v.closes_at).slice(0, 10)) : ''}</small></a>`).join('');
  const pend = (d.pending || []).map(x => `<tr class="${x.ov ? 'bd-over' : ''}"><td class="n">${esc(x.decision_no || '—')}</td><td>${esc(x.text)}${x.assignee_name ? `<small class="muted bd-role">👤 ${esc(x.assignee_name)}</small>` : ''}</td>
      <td>${execPill(x.exec_status)}</td><td class="n">${x.due_date ? `<span class="${x.ov ? 'bad-t' : ''}">${dt(x.due_date)}</span>` : '—'}</td></tr>`).join('');
  const yrs = (d.years || []).slice().sort((a, b) => b - a);
  const mm = mx.meetings || [], rows = mx.rows || [];
  const matrix = mm.length ? `<div class="tbl-wrap"><table class="bd-t bd-mx no-mcards"><thead><tr><th>العضو</th>${mm.map(m => `<th class="c" title="${esc(m.date)}">${numAr(m.no)}<small>${esc(String(m.date).slice(5).split('-').reverse().join('/'))}</small></th>`).join('')}<th class="n">حضر</th><th class="n">البدل</th></tr></thead>
      <tbody>${rows.map(r => `<tr><td><b${gridPP(r)}>${esc(r.full_name)}</b><small class="muted bd-role">${esc(r.role)}</small></td>${(r.cells || []).map(c => { const z = BD_CELL[c] || [esc(c), '']; return `<td class="c"><span class="bd-c ${z[1]}" title="${esc(c)}">${z[0]}</span></td>`; }).join('')}
        <td class="n"><b>${numAr(r.present)}</b></td><td class="n">${money(r.allowance)}${+r.allowance > +r.allowancePaid ? `<small class="bd-due" title="لم يُصرف بعد">معلّق ${money(r.allowance - r.allowancePaid)}</small>` : ''}</td></tr>`).join('')}</tbody></table></div>
      <div class="muted bd-leg">✓ حاضر · ع غائب بعذر · ✗ غائب · — ليس عضواً يومها · ؟ لم يُسجَّل · البدل = الحضور × سعر البدل يوم الجلسة (المبلغ المعلّق لم يُصرف بعد)</div>`
    : '<div class="empty">لا توجد اجتماعات منعقدة في هذه السنة</div>';
  return govTabs('#/boarddash') + `<div class="kpis">
      ${kpi('🪑', `${numAr(se.current || 0)}/${numAr(se.target || 0)}`, vac ? `مقاعد مشغولة — <b class="bad-t">${numAr(vac)} شاغر</b>${se.vacantSince ? ' منذ ' + dt(se.vacantSince) : ''}` : 'مقاعد مشغولة — لا شواغر', vac ? 'bad' : 'ok')}
      ${kpi('🗓️', numAr(d.heldCount || 0), 'اجتماعاً منعقداً في الدورة')}
      ${kpi('⏳', numAr(d.pendingCount || 0), `قرار لم يُنفّذ${dec.overdue ? ` — <b class="bad-t">${numAr(dec.overdue)} متأخر</b>` : ''}`, dec.overdue ? 'bad' : d.pendingCount ? 'warn' : 'ok')}
      ${kpi('🗳️', numAr((d.votes || []).length), 'تصويت مفتوح الآن')}</div>
    ${lateBox}
    <div class="bd-grid">
      <div class="card"><h2>📅 الاجتماع القادم<span class="sp"></span><a class="btn sm sec" href="#/meetings">كل الاجتماعات</a></h2>${meet}
        ${votes ? `<h3 class="bd-h3">🗳️ تصويت مفتوح</h3>${votes}` : ''}</div>
      <div class="card"><h2>⚖️ تنفيذ القرارات<span class="sp"></span><a class="btn sm sec" href="#/decisions">المتابعة</a></h2>
        <div class="bd-ex">${EXEC_STATES.map(k => `<a href="#/decisions" data-bdex="${esc(k)}">${execPill(k)}<b>${numAr(ex[k] || 0)}</b></a>`).join('')}</div>
        ${pend ? `<div class="tbl-wrap"><table class="bt"><thead><tr><th class="n">رقم</th><th>القرار</th><th>التنفيذ</th><th class="n">الموعد</th></tr></thead><tbody>${pend}</tbody></table></div>
          ${(d.pendingCount || 0) > (d.pending || []).length ? `<div class="muted bd-leg">و${numAr(d.pendingCount - d.pending.length)} قراراً آخر — افتح المتابعة</div>` : ''}` : '<div class="empty">كل القرارات منفّذة أو لا تتطلب تنفيذاً 👌</div>'}</div></div>
    <div class="card"><h2>👥 حضور الأعضاء في الدورة<span class="sp"></span><small class="muted">${esc(t.title || '')}</small></h2>
      <div class="tbl-wrap"><table class="bd-t bd-att no-mcards"><thead><tr><th>العضو</th><th class="n">حضر</th><th>النسبة</th><th class="n">بعذر</th><th class="n">غياب</th><th class="n">آخر حضور</th></tr></thead>
        <tbody>${cur.map(mem).join('')}${old.length ? `<tr class="bg"><td colspan="6">أعضاء انتهت عضويتهم في الدورة</td></tr>${old.map(mem).join('')}` : ''}</tbody></table></div></div>
    <div class="card"><h2>🧮 مصفوفة الحضور وبدل الجلسات<span class="sp"></span>
        <select class="input bd-yr" id="bdYear" aria-label="السنة">${yrs.map(y => `<option value="${y}" ${y === d.year ? 'selected' : ''}>${bdYr(y)}</option>`).join('')}</select>
        <button class="btn sm sec" type="button" data-act="bdPrint">🖨️ طباعة</button></h2>${matrix}</div>`;
}
function boardMatrixHTML(d) {
  const mx = d.matrix || {}, mm = mx.meetings || [], rows = mx.rows || [];
  const tot = rows.reduce((a, r) => a + (+r.allowance || 0), 0), paid = rows.reduce((a, r) => a + (+r.allowancePaid || 0), 0);
  return erpDoc({
    kind: 'مصفوفة حضور مجلس الإدارة وكشف بدل الجلسات', code: 'BRD-ATT', refLbl: 'السنة', refNo: bdYr(d.year), date: todayEg(),
    ctrl: [['الجلسات المنعقدة', numAr(mm.length)], ['إجمالي البدل', money(tot)]],
    title: `مصفوفة حضور جلسات مجلس الإدارة وبدل الجلسات — سنة ${bdYr(d.year)}`,
    sub: esc((d.term || {}).title || ''), status: paid >= tot ? 'البدلات مصروفة بالكامل' : `غير مصروف: ${money(tot - paid)}`, statusCls: paid >= tot ? 'ok' : 'warn',
    body: `<table class="ed-tbl"><thead><tr><th class="c" style="width:22px">م</th><th>العضو / الصفة</th>${mm.map(m => `<th class="c">${numAr(m.no)}<br><small>${esc(String(m.date).slice(5).split('-').reverse().join('/'))}</small></th>`).join('')}<th class="c">حضر</th><th class="n">البدل</th><th class="n">صُرف</th></tr></thead>
      <tbody>${rows.map((r, i) => `<tr><td class="c">${numAr(i + 1)}</td><td><b${gridPP(r)}>${esc(r.full_name)}</b><br><small>${esc(r.role)}</small></td>${(r.cells || []).map(c => `<td class="c">${(BD_CELL[c] || [esc(c)])[0]}</td>`).join('')}
        <td class="c"><b>${numAr(r.present)}</b></td><td class="n">${money(r.allowance)}</td><td class="n">${money(r.allowancePaid)}</td></tr>`).join('')}</tbody>
      <tfoot><tr><th colspan="${mm.length + 3}">الإجمالي</th><th class="n">${money(tot)}</th><th class="n">${money(paid)}</th></tr></tfoot></table>
      <div style="font-size:11px;margin-top:6px">✓ حاضر · ع غائب بعذر · ✗ غائب · — ليس عضواً يوم الجلسة · ؟ لم يُسجَّل الحضور. البدل = عدد جلسات الحضور × سعر البدل المعتمد يوم كل جلسة.</div>`
  });
}
// 239: حساب صاحب المقعد يُنشأ تلقائياً بصفته (بلا أدوار إدارية) — هنا حالته فقط
const seatAcct = a => !a ? '<small class="pill warn">بلا حساب</small>' : !a.active ? '<small class="pill bad">الحساب موقوف</small>'
  : a.last ? `<small class="pill ok">آخر دخول ${dt(String(a.last).slice(0, 10))}</small>` : '<small class="pill">حساب جاهز — لم يدخل بعد</small>';
function boardView() {
  const g = S.gov, t = g && g.term;
  if (!t) return govTabs('#/board') + `<div class="card empty">لا توجد دورة جارية${g && g.canManage ? '<br><button class="btn" style="margin-top:10px" data-act="termEdit">+ دورة جديدة</button>' : ''}</div>`;
  const cur = sortBoard(t.seats.filter(s => !s.to_date)), old = sortBoard(t.seats.filter(s => s.to_date));
  const seat = s => `<div class="fam"><div class="av">${s.role === 'رئيس المجلس' ? '⭐' : s.role === 'أمين الصندوق' ? '💰' : s.role === 'الأمين العام' ? '📜' : '👤'}</div>
    <div class="nm"><b${gridPP(s)}>${esc(s.full_name)}</b><span class="muted">${esc(s.role)} · من ${dt(s.from_date)}${s.to_date ? ' إلى ' + dt(s.to_date) : ''}
      · ${esc(s.join_method)}${s.workplace ? ' · ' + esc(s.workplace) : ''}${s.end_reason ? ' · ' + esc(s.end_reason) : ''}</span>${s.to_date ? '' : `<div class="seat-acct">${seatAcct(s.account)}</div>`}</div>
    <div class="row" style="gap:6px"><button class="btn sm sec" type="button" data-bmrep="${s.person_id}" title="تقرير العضو">🖨️ تقرير</button>${g.canManage && !s.to_date ? `<button class="btn sm sec" data-act="seatEnd" data-id="${s.id}">إنهاء/تغيير</button>` : ''}</div></div>`;
  return govTabs('#/board') + `<div class="card"><h2>🏛️ ${esc(t.title)}<span class="sp"></span>
      ${g.canManage ? '<button class="btn sm sec" data-act="termEdit">تعديل</button>' : ''}</h2>
    ${kv('المدة', `${dmy(t.start_date)} ← ${t.end_date ? dmy(t.end_date) : '—'}`)}${kv('قرار الاعتماد', t.approval_ref)}${kv('المقاعد المستهدفة', numAr(t.target_seats))}
    ${t.opening_balance != null ? kv('الرصيد الافتتاحي', money(t.opening_balance)) : ''}
    <div class="row" style="margin-top:8px"><span class="pill ok">${numAr(cur.length)} عضواً حالياً</span>
      <span class="pill">${numAr(t.stats.meetings)} اجتماعاً</span><span class="pill">${numAr(t.stats.decisions)} قراراً</span></div></div>
  <div class="card"><h2>👥 المجلس الحالي<span class="sp"></span>${g.canManage ? '<button class="btn sm" data-act="seatAdd">+ مقعد</button>' : ''}</h2>
    ${cur.map(seat).join('') || '<div class="empty">لا مقاعد</div>'}</div>
  ${old.length ? `<div class="card"><h2>📁 مقاعد منتهية</h2>${old.map(seat).join('')}</div>` : ''}
  ${t.candidates.length ? `<div class="card"><h2>🗳️ نتيجة الانتخابات</h2>${t.candidates.map(c => `<div class="kv">
    <span${gridPP(c)}>${esc(c.full_name)} <small class="muted">(${esc(c.position)})</small></span>
    <span>${c.votes ?? '—'} صوت · <span class="pill ${c.result === 'فائز أصلي' ? 'ok' : c.result === 'احتياطي' ? 'warn' : ''}">${esc(c.result || '')}</span></span></div>`).join('')}</div>` : ''}`;
}

// ───────── إدارة العملية الانتخابية ─────────
const CAND_RESULTS = ['فائز أصلي', 'احتياطي', 'لم يفز', 'منسحب'];
const candSort = cs => [...cs].sort((a, b) => (a.position === 'رئيس' ? 0 : 1) - (b.position === 'رئيس' ? 0 : 1)
  || CAND_RESULTS.indexOf(a.result) - CAND_RESULTS.indexOf(b.result) || (b.votes ?? -1) - (a.votes ?? -1) || jobSortNum(a.job_id) - jobSortNum(b.job_id));
function electionsView() {
  const terms = S.elec || [], st = { 'جارية': 'ok', 'مخططة': 'warn', 'منتهية': '' };
  const termCard = t => {
    const open = t.status !== 'منتهية', cs = candSort(t.candidates || []);
    const won = cs.filter(c => c.result === 'فائز أصلي').length, res = cs.filter(c => c.result === 'احتياطي').length;
    return `<div class="card"><h2>🗳️ ${esc(t.title)} <span class="pill ${st[t.status] || ''}">${esc(t.status)}</span></h2>
      <div class="row" style="gap:6px;margin-bottom:8px"><button class="btn sm sec" data-act="elTerm" data-id="${t.id}">✏️ بيانات الدورة</button>
        ${open ? `<button class="btn sm" data-act="elCand" data-term="${t.id}">+ مرشح</button>` : ''}</div>
      <div class="chips"><span class="pill">📅 الانتخاب: ${dt(t.election_date) || '—'}</span><span class="pill">المدة: ${dt(t.start_date)} ← ${dt(t.end_date) || '—'}</span>
        <span class="pill">المقاعد: ${numAr(t.target_seats || 0)}</span><span class="pill ok">فائز ${numAr(won)}</span><span class="pill warn">احتياطي ${numAr(res)}</span><span class="pill">مرشحون ${numAr(cs.length)}</span></div>
      <div style="margin-top:10px">${cs.map((c, i) => `<div class="fam"><div class="av">${c.position === 'رئيس' ? '⭐' : numAr(i + 1)}</div>
        <div class="nm"><b${gridPP(c)}>${esc(c.full_name)}</b><span class="muted"><span class="dt">${esc(c.job_id || '—')}</span> · ${esc(c.workplace || '—')} · على مقعد ${esc(c.position)}</span>
          <div class="chips" style="margin-top:4px"><span class="pill ${c.result === 'فائز أصلي' ? 'ok' : c.result === 'احتياطي' ? 'warn' : c.result ? 'bad' : ''}">${esc(c.result || 'لم تُعلن')}</span>
            <span class="pill">🗳️ ${c.votes != null ? numAr(c.votes) + ' صوت' : '—'}</span>${c.rank != null ? `<span class="pill">الترتيب ${numAr(c.rank)}</span>` : ''}</div></div>
        ${open ? `<div class="row" style="gap:6px;flex-wrap:nowrap"><button class="btn sm sec" data-act="elCand" data-term="${t.id}" data-id="${c.id}">✏️</button><button class="btn sm sec" data-act="elDel" data-id="${c.id}">🗑️</button></div>` : ''}</div>`).join('')
        || '<div class="empty">لا مرشحين بعد</div>'}</div>
      ${!open ? '<div class="muted" style="margin-top:6px">الدورة منتهية — النتائج للعرض فقط.</div>' : ''}</div>`;
  };
  return govTabs('#/elections') + `<div class="card"><h2>🗳️ إدارة العملية الانتخابية<span class="sp"></span><button class="btn sm" data-act="elNewTerm">+ دورة جديدة</button></h2>
      <div class="muted">الدورات الجارية والقادمة (المخططة): تسجيل المرشحين والأصوات وإعلان النتائج وتعديلها. الدورات المنتهية للعرض فقط. لإضافة أنشطة واجتماعات سابقة يجب أن تقع داخل مدة الدورة.</div></div>
    ${terms.map(termCard).join('') || '<div class="card empty">لا دورات</div>'}`;
}
const GST_ST = { 'جديد': ['warn', '⏳ جديد'], 'مقبول': ['warn', '✅ مقبول — بانتظار السداد'], 'مؤكد': ['ok', '🎫 مؤكد'], 'مرفوض': ['bad', '✖️ مرفوض'], 'ملغى': ['', '➖ ملغى'] };
function guestsAdminView() {
  const r = S.gstAdm || {}, rq = r.requests || [], gs = r.guests || [], t = r.totals || {}, f = S.gstF || 'open';
  const shown = rq.filter(x => f === 'all' || (f === 'open' ? ['جديد', 'مقبول', 'مؤكد'].includes(x.status) : x.status === f));
  return `<div class="alert warn">🔒 دفتر مستقل لحجوزات غير الموظفين — <b>لا يُرحَّل لحسابات الصندوق أو النقابة</b> ولا يظهر في القيود أو الميزان أو الميزانية أو أي تقرير مالي. إيصالاته بترقيم مستقل GR-.</div>
    <div class="kpis"><div class="kpi"><i>🎫</i><div><b>${numAr(rq.filter(x => ['مقبول', 'مؤكد'].includes(x.status)).length)}</b><small>حجز قائم</small></div></div>
      <div class="kpi"><i>💵</i><div><b>${money(t.due)}</b><small>المطلوب</small></div></div><div class="kpi"><i>✅</i><div><b>${money(t.paid)}</b><small>المحصّل</small></div></div>
      <div class="kpi"><i>⏳</i><div><b>${money((+t.due || 0) - (+t.paid || 0))}</b><small>المتبقي</small></div></div></div>
    <div class="card"><h2>🎟️ طلبات وحجوزات الفعاليات</h2>
      <div class="chips" style="margin-bottom:8px">${[['open', 'القائمة'], ['جديد', 'جديد'], ['مقبول', 'بانتظار السداد'], ['مؤكد', 'مؤكد'], ['all', 'الكل']].map(([k, l]) => `<button type="button" class="fchip ${f === k ? 'on' : ''}" data-act="gstF" data-f="${k}">${l}</button>`).join('')}</div>
      ${shown.map(x => { const sp = GST_ST[x.status] || ['', x.status], rem = (+x.amount || 0) - (+x.paid || 0);
        return `<div class="gst-rq"><div class="gst-rq-hd"><b>${esc(x.name)}</b><span class="pill ${sp[0]}">${sp[1]}</span></div>
        <div class="muted"><span class="dt">${esc(x.member_no)}</span> · ${esc(GST_CAT[x.category] || '')}${x.org ? ' · ' + esc(x.org) : ''} · <span class="dt">${esc(x.phone)}</span></div>
        <div class="muted">🎟️ ${esc(x.activity)} · ${dt(x.start_date)} · الأفراد ${numAr(1 + (+x.companions || 0))}${x.unit_price != null ? ` · سعر الفرد ${money(x.unit_price)}` : ''}</div>
        ${x.booking_no ? `<div class="gst-pay"><span>الحجز <b class="dt">${esc(x.booking_no)}</b></span><span>المطلوب <b>${money(x.amount)}</b></span><span>المسدد <b>${money(x.paid)}</b></span><span>المتبقي <b class="${rem > 0 ? 'gst-due' : ''}">${money(rem)}</b></span></div>` : ''}
        ${(x.payments || []).length ? `<div class="gst-rc">${x.payments.map(pm => `<span class="pill ${pm.kind === 'رد' ? 'bad' : 'ok'}">${pm.kind === 'رد' ? '↩️' : '🧾'} <span class="dt">${esc(pm.receipt_no)}</span> · ${money(pm.amount)} · ${dt(String(pm.at).slice(0, 10))}</span>`).join('')}</div>` : ''}
        <div class="gst-act">${x.status === 'جديد' ? `<button class="btn sm" data-act="gstDec" data-id="${x.id}" data-st="مقبول" data-amt="${(+x.unit_price || 0) * (1 + (+x.companions || 0))}">قبول وتحويل لحجز</button><button class="btn sm sec" data-act="gstDec" data-id="${x.id}" data-st="مرفوض">رفض</button>` : ''}
          ${['مقبول', 'مؤكد'].includes(x.status) && rem > 0 ? `<button class="btn sm gold" data-act="gstPay" data-id="${x.id}" data-rem="${rem}">🧾 تسجيل سداد</button>` : ''}
          ${['مقبول', 'مؤكد'].includes(x.status) ? `<button class="btn sm sec" data-act="gstCancel" data-id="${x.id}" data-paid="${+x.paid || 0}">إلغاء الحجز</button>` : ''}</div></div>`; }).join('') || '<div class="empty">لا طلبات</div>'}</div>
    <div class="card"><h2>👥 حسابات الفعاليات (${numAr(gs.length)})</h2>
      ${gs.map(x => `<div class="fam"><div class="av">${x.category === 'retiree' ? '🧓' : x.category === 'outsource' ? '🏢' : '🤝'}</div>
        <div class="nm"><b>${esc(x.name)}</b><span class="muted"><span class="dt">${esc(x.member_no)}</span> · ${esc(GST_CAT[x.category] || '')}${x.org ? ' · ' + esc(x.org) : ''} · <span class="dt">${esc(x.phone)}</span></span></div>
        <button class="btn sm sec" data-act="gstTog" data-id="${x.id}">${x.active ? 'إيقاف' : 'تفعيل'}</button></div>`).join('') || '<div class="empty">لا حسابات بعد</div>'}</div>`;
}
function candForm(t, c = {}) {
  return `<h3>${c.id ? 'تعديل مرشح' : 'إضافة مرشح'} — ${esc(t.title)}</h3><form id="cf">
    <div class="grid2"><label class="f"><span>الرقم الوظيفي</span><input class="input" name="jobId" inputmode="numeric" required value="${esc(c.job_id || '')}"></label>
      <label class="f"><span>الترشح على مقعد</span><select class="input" name="position">${options(['عضو', 'رئيس'], c.position || 'عضو', false)}</select></label></div>
    <div class="grid2"><label class="f"><span>تاريخ الترشح</span><input class="input" type="date" name="nomination_date" value="${esc(c.nomination_date || '')}" ${t.election_date ? `max="${esc(t.election_date)}"` : ''}></label>
      <label class="f"><span>النتيجة</span><select class="input" name="result">${options(CAND_RESULTS, c.result || '')}</select></label></div>
    <div class="grid2"><label class="f"><span>عدد الأصوات</span><input class="input" name="votes" inputmode="numeric" value="${esc(c.votes ?? '')}"></label>
      <label class="f"><span>الترتيب</span><input class="input" name="rank" inputmode="numeric" value="${esc(c.rank ?? '')}"></label></div>
    <label class="f"><span>ملاحظات</span><input class="input" name="notes" value="${esc(c.notes || '')}"></label>
    <div id="ferr"></div><div class="acts"><button class="btn" type="submit">حفظ</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`;
}
const EXEC_STATES = ['لم يبدأ', 'قيد التنفيذ', 'منفّذ', 'لا يتطلب تنفيذ'];
const execPill = s => `<span class="pill ${s === 'منفّذ' ? 'ok' : s === 'قيد التنفيذ' ? 'warn' : s === 'لم يبدأ' ? 'bad' : ''}">${esc(s || 'لم يبدأ')}</span>`;

// ───────── المحرك المؤسسي الموحّد للمستندات والسندات والتقارير الرسمية (ERP Document Engine) ─────────
const govMinutesSigs = s => [
  ['أمين الصندوق', s.treasurer],
  ['الأمين العام', s.secretary],
  ['رئيس اللجنة النقابية', s.chair],
];
function meetingMinutesHTML(m) {
  const q = m.seats ? m.present >= Math.floor(m.seats / 2) + 1 : false;
  const attRows = sortBoard(m.attendance.length ? m.attendance : (m.board || []).map(b => ({ ...b, status: '—' })))
    .map((a, i) => `<tr><td class="c">${numAr(i + 1)}</td><td class="nm"><b${gridPP(a)}>${esc(a.full_name)}</b></td><td>${esc(a.role || 'عضو مجلس إدارة')}</td><td class="c">${esc(a.status)}</td><td>${esc(a.notes || '')}</td></tr>`).join('');
  const decHtml = (m.decisions || []).map(d => `<div class="ed-box">
    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:4px">
      <b style="color:#46256b">قرار رقم (${esc(d.decision_no)}) — [${esc(d.category)}]</b>
      <small style="font-weight:700;color:#475569">${d.amount != null && +d.amount > 0 ? 'السقف المالي: ' + money(d.amount) + ' · ' : ''}${esc(d.status)}</small>
    </div>
    <div>${esc(d.text)}</div>
    ${d.votes_for != null ? `<div style="font-size:11.5px;color:#475569;margin-top:4px;border-top:1px dashed #cbd5e1;padding-top:3px">نتيجة التصويت: موافق (${numAr(d.votes_for)}) · معترض (${numAr(d.votes_against ?? 0)}) · ممتنع (${numAr(d.votes_abstain ?? 0)})</div>` : ''}</div>`).join('')
    || '<div class="ed-box">لم تصدر قرارات مسجّلة في هذه الجلسة.</div>';
  return erpDoc({
    kind: 'وثيقة حوكمة رسمية',
    refLbl: 'رقم الجلسة', refNo: `MTG-${m.meeting_no}`, date: m.meeting_date,
    ctrl: [['نوع الجلسة', m.kind]],
    title: 'محضر اجتماع مجلس الإدارة', sub: `${esc(m.title)} — ${esc(m.term_title || '')}`,
    status: m.present ? (q ? 'نصاب قانوني مكتمل' : 'أقل من النصاب') : m.status, statusCls: m.present ? (q ? 'ok' : 'bad') : 'warn',
    sigs: m.signatories, sigCols: govMinutesSigs,
    body: edGrid([
      [3, 'رقم الجلسة', `جلسة رقم (${numAr(m.meeting_no)})`],
      [3, 'تاريخ الانعقاد', dt(m.meeting_date)],
      [3, 'وقت الانعقاد', esc(hhmm(m.meeting_time) || '—')],
      [3, 'النصاب القانوني', m.present ? `${numAr(m.present)} من ${numAr(m.seats)} عضو` : 'غير مسجّل'],
      [12, 'مقر الانعقاد', esc(m.venue || 'مقر اللجنة النقابية')],
    ]) + `<div class="ed-sec">أولاً: إثبات حضور أعضاء مجلس الإدارة</div>
      <table class="ed-tbl"><thead><tr><th style="width:38px" class="c">م</th><th>اسم عضو المجلس</th><th>الصفة بالمجلس</th><th class="c" style="width:95px">حالة الحضور</th><th>ملاحظات</th></tr></thead><tbody>${attRows}</tbody></table>
      ${(m.agenda || []).length ? `<div class="ed-sec">ثانياً: جدول الأعمال المعروض</div><div class="ed-box gold"><ol style="margin:0;padding-inline-start:20px">${m.agenda.map(a => `<li>${esc(a)}</li>`).join('')}</ol></div>` : ''}
      <div class="ed-sec">${(m.agenda || []).length ? 'ثالثاً' : 'ثانياً'}: القرارات الصادرة عن المجلس (${numAr((m.decisions || []).length)})</div>${decHtml}
      ${m.notes ? `<div class="ed-sec">ملاحظات ختامية</div><div class="ed-box">${esc(m.notes)}</div>` : ''}
      <div style="font-size:12px;color:#334155;margin-top:8px">أُقفل المحضر عقب تلاوته والتصديق عليه من السادة الحاضرين في تاريخه وساعته.</div>`
  });
}
function attendanceSheetHTML(m, blank = false) {
  const list = sortBoard(!blank && m.attendance && m.attendance.length ? m.attendance : (m.board || []));
  const rows = list.map((a, i) => `<tr><td class="c">${numAr(i + 1)}</td><td class="nm"><b${gridPP(a)}>${esc(a.full_name)}</b></td><td class="c">${esc(a.job_id || '—')}</td><td>${esc(a.role || 'عضو مجلس إدارة')}</td>
    <td class="c">${blank ? '' : esc(a.status || '')}</td><td style="width:28%"></td></tr>`).join('');
  return erpDoc({
    compact: true,
    kind: blank ? 'نموذج توقيع حي' : 'كشف حضور رسمي',
    refLbl: 'رقم الجلسة', refNo: `ATT-${m.meeting_no}`, date: m.meeting_date,
    title: 'كشف حضور وتوقيع أعضاء مجلس الإدارة', sub: esc(m.title),
    status: blank ? 'نموذج للتوقيع الحي' : `${numAr(m.present || 0)} حاضر من ${numAr(m.seats || list.length)}`, statusCls: blank ? 'warn' : 'ok',
    sigs: m.signatories, sigCols: govMinutesSigs,
    body: edGrid([
      [3, 'رقم الجلسة', numAr(m.meeting_no)], [3, 'التاريخ', dt(m.meeting_date)],
      [3, 'الوقت', esc(hhmm(m.meeting_time) || '—')], [3, 'المقر', esc(m.venue || 'مقر اللجنة')],
    ]) + `<div class="ed-sec">بيان السادة أعضاء مجلس الإدارة والتوقيع بالحضور</div>
      <table class="ed-tbl"><thead><tr><th style="width:34px" class="c">م</th><th>الاسم الرباعي</th><th class="c">الرقم الوظيفي</th><th>الصفة بالمجلس</th><th class="c" style="width:76px">الحالة</th><th>التوقيع الحي بالحضور</th></tr></thead><tbody>${rows}</tbody></table>`
  });
}
function allowanceSheetHTML(m, rateOverride) {
  const alw = m.allowance || {}, rate = +(rateOverride || alw.rate || 75);
  const att = sortBoard((m.attendance || []).filter(a => a.status === 'حاضر'));
  const tot = alw.paid && !rateOverride ? +alw.total : att.length * rate;
  const share = att.length ? +(tot / att.length).toFixed(2) : rate;
  const rows = att.map((a, i) => {
    const amt = i === att.length - 1 ? +(tot - share * (att.length - 1)).toFixed(2) : share;
    return `<tr><td class="c">${numAr(i + 1)}</td><td class="nm"><b${gridPP(a)}>${esc(a.full_name)}</b></td><td class="c">${esc(a.job_id || '—')}</td><td>${esc(a.role || 'عضو مجلس إدارة')}</td>
      <td class="n"><b>${money(amt)}</b></td><td style="width:26%"></td></tr>`;
  }).join('') || '<tr><td colspan="6" class="c">لم يُسجَّل حاضرون لهذه الجلسة بعد</td></tr>';
  return erpDoc({
    compact: true,
    kind: 'كشف صرف مالي',
    refLbl: 'مرجع الكشف', refNo: `ALW-${m.meeting_no}`, date: m.meeting_date,
    ctrl: [['الحساب المحاسبي', '5401 بدلات جلسات']],
    title: 'كشف صرف بدل حضور جلسة مجلس الإدارة', sub: `${esc(m.title)} — المنعقدة بتاريخ ${dt(m.meeting_date)}`,
    status: alw.paid ? `صُرف ضمن شيك ${alw.cheque_no || ''}` : 'معد للصرف والتسوية', statusCls: alw.paid ? 'ok' : 'warn',
    sigs: m.signatories, sigCols: govMinutesSigs,
    body: edMoney(tot, 'إجمالي بدلات الجلسة') + edGrid([
      [4, 'رقم وتاريخ الجلسة', `جلسة (${numAr(m.meeting_no)}) — ${dt(m.meeting_date)}`],
      [4, 'عدد الحاضرين المستحقين', `${numAr(att.length)} عضو مجلس`],
      [4, 'فئة البدل للعضو الحاضر', money(rate)],
    ]) + `<div class="ed-sec">بيان السادة المستحقين وتوقيع الاستلام</div>
      <table class="ed-tbl"><thead><tr><th style="width:32px" class="c">م</th><th>اسم العضو المستحق</th><th class="c" style="width:82px">الرقم الوظيفي</th><th>الصفة بالمجلس</th><th class="n" style="width:82px">المبلغ</th><th>التوقيع بالاستلام</th></tr></thead>
      <tbody>${rows}</tbody>
      <tfoot><tr><th colspan="4">الإجمالي العام للكشف</th><th class="n">${money(tot)}</th><th>${esc(tafqeet(tot))}</th></tr></tfoot></table>
      <div class="ed-box ${alw.paid ? '' : 'gold'}">${alw.paid
        ? `<b>✓ إثبات الصرف المالي:</b> تم صرف وتسوية هذا الكشف ضمن تسوية الشيك رقم (${esc(alw.cheque_no || 'بدون رقم')}) بتاريخ ${dt(alw.settle_date)}، وأُدرج في سجل مزايا السادة الأعضاء.`
        : 'يُعتمد هذا الكشف ويُرفق بأصل التوقيعات ضمن مستندات تسوية العهدة بالخزينة لقيده على حـ/ 5401 (بدلات جلسات المجلس).'}</div>`
  });
}
function decisionExtractHTML(d) {
  const hasCeil = d.amount != null && +d.amount > 0;
  return erpDoc({
    kind: 'مستخرج قرار رسمي',
    refLbl: 'رقم القرار', refNo: d.decision_no, date: d.meeting_date,
    ctrl: [['رقم الجلسة', `جلسة (${numAr(d.meeting_no)})`], ['التصنيف', d.category]],
    title: 'مستخرج رسمي من قرار مجلس الإدارة', sub: esc(d.term_title || 'الدورة النقابية الجارية'),
    status: `${d.status} · ${d.exec_status || 'لم يبدأ'}`, statusCls: d.status === 'معتمد' ? 'ok' : 'bad',
    sigs: d.signatories,
    body: (hasCeil ? edMoney(d.amount, 'السقف المالي المعتمد للقرار') : '') + edGrid([
      [3, 'رقم القرار', `(${esc(d.decision_no)})`],
      [3, 'تاريخ صدور القرار', dt(d.meeting_date)],
      [3, 'الجلسة الصادر عنها', `${esc(d.meeting_title || 'جلسة ' + d.meeting_no)} (${esc(d.meeting_kind || 'عادي')})`],
      [3, 'نتيجة التصويت', d.votes_for != null ? `موافق ${numAr(d.votes_for)} / معترض ${numAr(d.votes_against ?? 0)} / ممتنع ${numAr(d.votes_abstain ?? 0)}` : 'معتمد بالإجماع'],
    ]) + `<div class="ed-sec">منطوق القرار المعتمد</div>
      <div class="ed-box gold" style="font-size:14.5px;padding:14px 16px">
        <div style="font-weight:800;color:#46256b;margin-bottom:6px">بعد الاطلاع على لائحة النظام الأساسي واللائحة المالية، قرّر مجلس إدارة اللجنة النقابية في جلسته رقم (${numAr(d.meeting_no)}) المنعقدة بتاريخ ${dt(d.meeting_date)} ما يلي:</div>
        <div style="font-weight:700;color:#0f172a">${esc(d.text)}</div>
      </div>
      <div class="ed-sec">بيانات التنفيذ والمتابعة المالية</div>` + edGrid([
      [4, 'حالة التنفيذ الحالية', esc(d.exec_status || 'لم يبدأ')],
      [4, 'المسئول عن التنفيذ', esc(d.assignee_display || 'الإدارة المختصة')],
      [4, 'الموعد المستهدف / تاريخ التنفيذ', d.executed_at ? 'نُفّذ في ' + dt(d.executed_at) : d.due_date ? 'مستهدف ' + dt(d.due_date) : '—'],
      [6, 'صافي المنصرف الفعلي المرتبط بالقرار', +d.spent > 0 ? `${money(d.spent)} (${numAr((d.cheques || []).length)} شيك)` : 'لا يوجد منصرف مسجّل بعد'],
      [6, 'ملاحظات المتابعة', esc(d.follow_up || '—')],
    ]) + `<div style="font-size:12px;color:#334155;margin-top:8px">أُعطي هذا المستخرج الرسمي طبق الأصل من سجل قرارات مجلس الإدارة للعمل بموجبه وإرفاقه بالمستندات المالية والإدارية.</div>`
  });
}
function decisionCardHTML(d, showMeet = true) {
  const hasCeil = d.amount != null && +d.amount > 0, spent = +(d.spent || 0);
  const over = hasCeil && spent > +d.amount + 0.005;
  const overdue = d.due_date && d.due_date < todayEg() && ['لم يبدأ', 'قيد التنفيذ'].includes(d.exec_status);
  const pct = hasCeil ? Math.min(100, Math.round((spent / +d.amount) * 100)) : 0;
  const cls = over || overdue ? 'over' : d.exec_status === 'منفّذ' ? 'done' : d.exec_status === 'قيد التنفيذ' ? 'inprog' : '';
  return `<div class="dec-card ${cls}" data-decopen="${d.id}">
    <div class="row" style="align-items:center;gap:6px;margin-bottom:4px">
      <span class="dec-no">قرار ${esc(d.decision_no)}</span>
      <span class="pill">${esc(d.category)}</span>
      ${execPill(d.exec_status)}
      ${overdue ? '<span class="pill bad">⏰ متأخر</span>' : ''}
      ${over ? `<span class="pill bad">⚠️ تجاوز السقف بـ ${money(spent - +d.amount)}</span>` : ''}
      <span class="sp"></span>
      <button class="btn sm sec" type="button" data-decprt="${d.id}" title="طباعة مستخرج القرار">🖨️ مستخرج</button>
    </div>
    <div style="font-weight:700;margin:4px 0">${esc(d.text)}</div>
    <div class="muted" style="font-size:12px;display:flex;flex-wrap:wrap;gap:10px">
      ${showMeet && d.meeting_title ? `<span>🗓️ ${esc(d.meeting_title)} (${dt(d.meeting_date)})</span>` : ''}
      ${d.assignee || d.assignee_display ? `<span>👤 المسئول: <b>${esc(d.assignee || d.assignee_display)}</b></span>` : ''}
      ${d.due_date ? `<span>🎯 الموعد: ${dt(d.due_date)}</span>` : ''}
      ${d.cheques_count ? `<span>🧾 ${numAr(d.cheques_count)} شيك مرتبط</span>` : ''}
      ${d.votes_for != null ? `<span>🗳️ موافق ${numAr(d.votes_for)} / معترض ${numAr(d.votes_against ?? 0)}</span>` : ''}
    </div>
    ${hasCeil || spent > 0 ? `<div class="pbar-wrap">
      <div class="row" style="justify-content:space-between;font-size:12px">
        <span>${spent > 0 || d.cheques_count ? `💰 المنصرف الفعلي: <b>${money(spent)}</b>` : ''}</span>
        <span>${hasCeil ? `السقف المعتمد: <b>${money(d.amount)}</b> (${numAr(pct)}%)` : 'بلا سقف رقمي محدد'}</span>
      </div>
      ${hasCeil && (spent > 0 || d.cheques_count) ? `<div class="pbar ${over ? 'over' : ''}"><i style="width:${pct}%"></i></div>` : ''}
    </div>` : ''}
  </div>`;
}
function decisionModalHTML(d, canManage) {
  const hasCeil = d.amount != null && +d.amount > 0, spent = +(d.spent || 0), over = hasCeil && spent > +d.amount + 0.005;
  const pct = hasCeil ? Math.min(100, Math.round((spent / +d.amount) * 100)) : 0;
  return `<div class="gov-hero" style="margin:-4px 0 12px">
      <div class="gh-meta"><span class="gh-chip gh-gold">قرار رقم ${esc(d.decision_no)}</span>
        <span class="gh-chip">🗓️ ${esc(d.meeting_title)} · ${dt(d.meeting_date)}</span>
        <span class="gh-chip">${esc(d.category)}</span></div>
      <div style="font-size:15px;font-weight:700;line-height:1.7">${esc(d.text)}</div>
      <div class="gh-acts">
        <button class="btn sm gold" type="button" data-act="decModalPrint">🖨️ طباعة مستخرج رسمي للقرار</button>
        <a class="btn sm" href="#/meeting/${d.meeting_id}" style="text-decoration:none">🗓️ فتح الجلسة</a>
      </div></div>
    ${hasCeil || spent > 0 || (d.cheques || []).length ? `<div class="form-sec">
      <div class="form-sec-hd"><span>💰 الموقف المالي والشيكات المرتبطة بالقرار</span>
        ${over ? `<span class="pill bad">تجاوز السقف بـ ${money(spent - +d.amount)}</span>` : hasCeil ? `<span class="pill ok">متبقي من السقف ${money(+d.amount - spent)}</span>` : ''}</div>
      <div class="alw-stats">
        <div class="alw-stat"><small>السقف المعتمد</small><b>${hasCeil ? money(d.amount) : 'غير محدد'}</b></div>
        <div class="alw-stat"><small>صافي المنصرف الفعلي</small><b style="color:${over ? 'var(--bad)' : 'var(--ok)'}">${money(spent)}</b></div>
        <div class="alw-stat"><small>الشيكات المرتبطة</small><b>${numAr((d.cheques || []).length)}</b></div></div>
      ${hasCeil && (spent > 0 || d.cheques_count) ? `<div class="pbar ${over ? 'over' : ''}"><i style="width:${pct}%"></i></div>` : ''}
      ${(d.cheques || []).map(c => `<div class="kv" style="align-items:center">
        <span><a href="#/cheque/${c.id}"><b>شيك ${esc(c.cheque_no || 'بدون رقم')}</b></a> — ${esc(c.payee_name)} <small class="muted">(${dt(c.issue_date)})</small></span>
        <span><b>${money(c.amount)}</b> ${stPill(c.status)}</span></div>`).join('')}
      ${(d.activities || []).map(a => `<div class="kv"><span>🚌 نشاط: <a href="#/actadmin/${a.id}"><b>${esc(a.title)}</b></a> (${dt(a.start_date)})</span><span class="pill">${esc(a.status)}</span></div>`).join('')}
    </div>` : ''}
    ${canManage ? `<form id="dcf" class="form-sec">
      <div class="form-sec-hd"><span>⚙️ متابعة التنفيذ وتحديث بيانات القرار</span></div>
      <input type="hidden" name="exec_status" value="${esc(d.exec_status || 'لم يبدأ')}">
      <div class="muted" style="font-size:12px">حالة التنفيذ (اضغط للاختيار):</div>
      <div class="step-seg">${[['لم يبدأ', '📌 لم يبدأ'], ['قيد التنفيذ', '⚙️ قيد التنفيذ'], ['منفّذ', '✅ منفّذ'], ['لا يتطلب تنفيذ', '➖ لا يتطلب']].map(([v, l]) =>
        `<button type="button" data-step="${v}" class="${(d.exec_status || 'لم يبدأ') === v ? 'on' : ''}">${l}</button>`).join('')}</div>
      <div class="grid2">
        <label class="f"><span>الفئة</span><select class="input" name="category">${options(DEC_CATS, d.category, false)}</select></label>
        <label class="f"><span>سقف المبلغ المعتمد</span><input class="input" name="amount" inputmode="decimal" value="${esc(d.amount ?? '')}" placeholder="اختياري"></label></div>
      <div class="grid2">
        <label class="f"><span>المسئول عن التنفيذ (اسم أو صفة)</span><input class="input" name="assignee_name" value="${esc(d.assignee_name || d.assignee_display || '')}" placeholder="مثلاً: أمين الصندوق / لجنة الرحلات"></label>
        <label class="f"><span>أو الرقم الوظيفي للمسئول</span><input class="input" name="assignee_job" inputmode="numeric" value="${esc(d.assignee_job || '')}" placeholder="اختياري لربطه بملفه"></label></div>
      <div class="grid2">
        <label class="f"><span>الموعد المستهدف للتنفيذ</span><input class="input" type="date" name="due_date" value="${esc(d.due_date || '')}"></label>
        <label class="f"><span>تاريخ تمام التنفيذ</span><input class="input" type="date" name="executed_at" value="${esc(d.executed_at || '')}"></label></div>
      <div class="grid2">
        <label class="f"><span>ملاحظات المتابعة وما تم إنجازه</span><input class="input" name="follow_up" value="${esc(d.follow_up || '')}" placeholder="خطوات التنفيذ، رقم المحضر، أو سبب التأجيل"></label>
        <label class="f"><span>حالة اعتماد القرار</span><select class="input" name="status">${options(['معتمد', 'مرفوض', 'مؤجل', 'ملغى'], d.status || 'معتمد', false)}</select></label></div>
      <div id="ferr"></div>
      <div class="acts"><button class="btn" type="submit">💾 حفظ متابعة القرار</button><button class="btn sec" type="button" data-close>إغلاق</button></div>
    </form>` : `<div class="acts"><button class="btn sec" type="button" data-close>إغلاق</button></div>`}
    ${docsBox('decision', d.id, '📎 مستندات ومرفقات القرار (خطابات، عروض أسعار، محاضر)').replace('class="card docbox"', 'class="docbox inl"')}`;
}
const MEET_PENDING = 'بانتظار التأكيد';
function meetingsView() {
  const all = S.meetings || [], g = S.gov || {}, mf = S.meetF || 'all', rate = S.govRate || g.allowanceRate || 75;
  const withAtt = all.filter(m => m.present > 0), noAtt = all.filter(m => !m.present), unpaid = withAtt.filter(m => !m.allowance_paid);
  const items = mf === 'att' ? withAtt : mf === 'noatt' ? noAtt : mf === 'unpaid' ? unpaid : all;
  const kpi = (i, v, l, cls = '') => `<div class="kpi ${cls}"><i>${i}</i><div><b>${v}</b><small>${l}</small></div></div>`;
  return govTabs('#/meetings') + `<div class="kpis">
      ${kpi('🗓️', numAr(all.length), 'إجمالي الجلسات المسجّلة')}
      ${kpi('✅', numAr(withAtt.length), 'مسجّل حضورها ونصابها', 'ok')}
      ${kpi('📝', numAr(noAtt.length), 'بانتظار تفريغ الحضور', noAtt.length ? 'warn' : 'ok')}
      ${kpi('💼', money(rate), 'فئة بدل الجلسة للعضو')}</div>
    <div class="card"><div class="row" style="align-items:center;gap:8px">
        <b style="font-size:16px">📅 سجل جلسات مجلس الإدارة</b><span class="sp"></span>
        ${g.canManage ? `<button class="btn sm sec" data-act="alwRateSet">⚙️ فئة البدل (${numAr(rate)})</button><button class="btn sm" data-act="meetNew">+ تسجيل جلسة جديدة</button>` : ''}</div>
      <div class="fchips">
        ${[['all', `الكل (${numAr(all.length)})`], ['att', `✓ مسجّل الحضور (${numAr(withAtt.length)})`], ['noatt', `📝 حضور ناقص (${numAr(noAtt.length)})`], ['unpaid', `💰 بدل لم يُصرف (${numAr(unpaid.length)})`]]
          .map(([k, l]) => `<button type="button" class="fchip ${mf === k ? 'on' : ''}" data-mfchip="${k}">${l}</button>`).join('')}
      </div>
      <div class="list">${items.map(m => {
        const q = m.seats ? m.present >= Math.floor(m.seats / 2) + 1 : false;
        return `<div class="li" data-meet="${m.id}" style="align-items:center"><div class="nm">
            <b><span class="dec-no" style="margin-inline-end:6px">#${numAr(m.meeting_no)}</span>${esc(m.title)}</b>
            <span class="muted">${dt(m.meeting_date)} · ${esc(m.kind)}${m.venue ? ' · ' + esc(m.venue) : ''} · ${numAr(m.decisions_count)} قرار</span></div>
          <div class="row" style="gap:4px;justify-content:flex-end">
            ${m.status === MEET_PENDING ? '<span class="pill warn" title="البدل لا يظهر في المزايا والكشوف حتى يؤكد مدير النظام انعقاد الاجتماع">⏳ بانتظار التأكيد</span>' : m.allowance_paid ? `<span class="pill ok" title="صُرف بدل الجلسة">💼 ${money(m.allowance_amount)}</span>` : m.present ? `<span class="pill warn">💼 ${money(m.allowance_amount)} لم يُصرف</span>` : ''}
            <span class="pill ${m.present ? (q ? 'ok' : 'bad') : ''}">${m.present ? `${numAr(m.present)}/${numAr(m.seats)} ${q ? 'نصاب' : 'بلا نصاب'}` : 'حضور غير مسجّل'}</span>
          </div></div>`;
      }).join('') || '<div class="empty">لا اجتماعات مطابقة للفلتر</div>'}</div></div>`;
}
function attSegRows(board, attMap) {
  return board.map(b => {
    const cur = attMap[b.person_id] || 'حاضر';
    return `<div class="att-row" data-attrow="${b.person_id}">
      <div><b${gridPP(b)}>${esc(b.full_name)}</b> <small class="muted">· ${esc(b.role || 'عضو مجلس')}</small></div>
      <input type="hidden" data-att="${b.person_id}" value="${esc(cur)}">
      <div class="att-seg">${[['حاضر', '✓ حاضر'], ['غائب بعذر', '⏳ بعذر'], ['غائب', '✕ غائب']].map(([v, l]) =>
        `<button type="button" data-v="${v}" class="${cur === v ? 'on' : ''}">${l}</button>`).join('')}</div></div>`;
  }).join('');
}
function meetingView() {
  const m = S.meeting, g = S.gov || {}; if (!m) return '';
  const q = m.seats ? m.present >= Math.floor(m.seats / 2) + 1 : false;
  const pct = m.seats ? Math.min(100, Math.round((m.present / m.seats) * 100)) : 0;
  const alw = m.allowance || { rate: 75, present: m.present || 0, total: 0, paid: false };
  const presentList = sortBoard((m.attendance || []).filter(a => a.status === 'حاضر'));
  const attMap = {}; (m.attendance || []).forEach(a => (attMap[a.person_id] = a.status));
  const showQuickAtt = g.canManage && (!m.attendance.length || S.quickAttOpen);
  return `<a href="#/meetings" class="btn sm sec" style="display:inline-block;margin-bottom:10px;text-decoration:none">→ سجل الاجتماعات</a>
  <div class="gov-hero">
    <div class="gh-meta">
      <span class="gh-chip gh-gold">جلسة رقم ${numAr(m.meeting_no)} · ${esc(m.kind)}</span>
      <span class="gh-chip">📅 ${dt(m.meeting_date)}${m.meeting_time ? ' · ' + esc(hhmm(m.meeting_time)) : ''}</span>
      <span class="gh-chip">📍 ${esc(m.venue || 'مقر اللجنة النقابية')}</span>
      <span class="gh-chip${m.status === MEET_PENDING ? ' gh-warn' : ''}">${m.status === MEET_PENDING ? '⏳ ' : ''}${esc(m.status)}</span>
    </div>
    <h2>${esc(m.title)}</h2>
    ${m.status === MEET_PENDING ? `<div class="mt-pend"><div><b>⏳ هذا الاجتماع بانتظار تأكيد الانعقاد من الإدارة</b><small>بدل الجلسة لا يظهر في سجل المزايا ولا في كشوف البدلات حتى يُؤكَّد، ولا تُعتمد تسوية جديدة لبدله قبل التأكيد.</small></div>
      ${isSysAdmin() ? '<button class="btn sm gold" data-act="meetConfirm">✅ تأكيد انعقاد الاجتماع</button>' : '<span class="pill warn">التأكيد لمدير النظام</span>'}</div>` : ''}
    <div style="font-size:13px;opacity:.95">النصاب القانوني: <b>${m.present ? `${numAr(m.present)} حاضرون من ${numAr(m.seats)} (${q ? 'نصاب مكتمل ✓' : 'أقل من النصاب'})` : 'الحضور غير مسجّل بعد'}</b></div>
    <div class="qbar ${!m.present ? 'empty' : q ? '' : 'bad'}"><i style="width:${pct}%"></i></div>
    <div class="gh-acts">
      <button class="btn sm gold" data-act="prtMinutes">🖨️ محضر الاجتماع</button>
      <a class="btn sm" href="#/boardvote/${m.id}" style="text-decoration:none">🗳️ التصويت الإلكتروني</a>
      <button class="btn sm" data-act="prtAttend">🖨️ كشف الحضور والتوقيع</button>
      ${!m.attendance.length ? '<button class="btn sm" data-act="prtAttendBlank">🖨️ كشف توقيع فارغ</button>' : ''}
      ${m.status !== MEET_PENDING ? '<button class="btn sm" data-act="prtAllow">🖨️ كشف صرف البدلات</button>' : ''}
      ${g.canManage ? '<button class="btn sm" data-act="meetEdit">✏️ تعديل شامل</button>' : ''}
    </div>
  </div>

  <div class="alw-card">
    <div class="row" style="align-items:center;gap:8px">
      <b style="font-size:16px;color:var(--brand)">💼 بدل حضور الجلسة</b><span class="sp"></span>
      ${m.status === MEET_PENDING ? '<span class="pill warn">⏳ البدل معلّق حتى تأكيد انعقاد الاجتماع</span>' : alw.paid ? `<span class="pill ok">✓ صُرف البدل${alw.cheque_no ? ' — شيك ' + esc(alw.cheque_no) : ''} (${dt(alw.settle_date)})</span>`
                 : m.present ? '<span class="pill warn">⏳ محسوب وجاهز للصرف في التسوية</span>' : '<span class="pill">سجّل الحضور لحساب البدل</span>'}
    </div>
    <div class="alw-stats">
      <div class="alw-stat"><small>فئة البدل للعضو الحاضر</small><b>${money(alw.rate)}</b></div>
      <div class="alw-stat"><small>الحاضرون المستحقون</small><b>${numAr(m.present || 0)} عضو</b></div>
      <div class="alw-stat"><small>إجمالي بدل الجلسة</small><b>${money(alw.total)}</b></div>
    </div>
    ${presentList.length ? (() => { const abs = sortBoard((m.attendance || []).filter(a => a.status !== 'حاضر')), miss = Math.max(0, (+m.seats || 0) - (m.attendance || []).length);
      return !abs.length && !miss ? `<div class="alw-all">✅ حضر الجميع <small>(${numAr(presentList.length)} ${presentList.length > 10 ? 'عضواً' : 'أعضاء'} — لكل منهم ${money(alw.rate)})</small></div>`
        : `<div class="alw-all part">👥 حضر ${numAr(presentList.length)} من ${numAr(presentList.length + abs.length + miss)} — <span>لم يحضر:</span></div>
          <div class="mchips">${abs.map(a => `<span class="mchip abs"><b${gridPP(a)}>${esc(a.full_name)}</b><small class="muted">${esc(a.role || '')}</small><i>${esc(a.status || 'غائب')}</i></span>`).join('')}${miss ? `<span class="mchip abs"><b>${numAr(miss)} غير مسجّل حضوره</b></span>` : ''}</div>`; })() : ''}
    <div class="row" style="margin-top:10px;gap:8px">
      ${m.status !== MEET_PENDING ? '<button class="btn sm sec" data-act="prtAllow">🖨️ طباعة كشف البدلات للتوقيع</button>' : ''}
      ${alw.paid && alw.cheque_id ? `<a class="btn sm sec" href="#/cheque/${alw.cheque_id}" style="text-decoration:none">🧾 فتح شيك التسوية</a>`
        : !alw.paid && m.present && can('treasury.settlement') ? '<a class="btn sm gold" href="#/settlements" style="text-decoration:none">💰 إدراج البدل في تسوية عهدة</a>' : ''}
    </div>
  </div>

  ${(m.agenda || []).length ? `<div class="card"><h2>📋 جدول الأعمال</h2><ol style="margin:6px 0;padding-inline-start:20px">${m.agenda.map(a => `<li style="margin-bottom:4px">${esc(a)}</li>`).join('')}</ol></div>` : ''}

  <div class="card">
    <div class="row" style="align-items:center;margin-bottom:8px">
      <h2 style="margin:0">⚖️ القرارات الصادرة (${numAr(m.decisions.length)})</h2><span class="sp"></span>
      <small class="muted">اضغط على أي قرار لمتابعة تنفيذه ومرفقاته وشيكاته</small></div>
    ${m.decisions.map(d => decisionCardHTML(d, false)).join('') || '<div class="empty">لا قرارات مسجّلة لهذه الجلسة</div>'}
  </div>

  <div class="card">
    <div class="row" style="align-items:center;margin-bottom:8px">
      <h2 style="margin:0">👥 سجل الحضور (${numAr(m.attendance.length)})</h2><span class="sp"></span>
      ${g.canManage && m.attendance.length ? `<button class="btn sm sec" data-act="toggleQuickAtt">${S.quickAttOpen ? 'إلغاء' : '✏️ تعديل سريع للحضور'}</button>` : ''}
    </div>
    ${showQuickAtt ? `<div class="form-sec" id="qattBox" data-seats="${(m.board || []).length}">
        <div class="form-sec-hd"><span id="qattStat">حدد حالة كل عضو مجلس بنقرة واحدة:</span>
          <button class="btn sm sec" type="button" data-act="attAllPresent">✓ تحديد الكل حاضر</button></div>
        ${attSegRows(sortBoard(m.board || []), attMap)}
        <div class="acts" style="margin-top:8px"><button class="btn" type="button" data-act="saveQuickAtt">💾 حفظ كشف الحضور وحساب البدل</button></div>
      </div>`
      : sortBoard(m.attendance || []).map(a => `<div class="kv"><span><b${gridPP(a)}>${esc(a.full_name)}</b> <small class="muted">· ${esc(a.role || '')}</small></span>
          <span class="pill ${a.status === 'حاضر' ? 'ok' : a.status === 'غائب' ? 'bad' : 'warn'}">${esc(a.status)}</span></div>`).join('') || '<div class="empty">الحضور غير مسجّل</div>'}
  </div>
  ${docsBox('meeting', m.id, '📎 محضر الاجتماع الموقّع ومستنداته')}`;
}
function decisionsView() {
  const items = S.decisions || [], f = S.decF || {}, sm = S.decSummary || {};
  const kpi = (i, v, l, cls = '') => `<div class="kpi ${cls}"><i>${i}</i><div><b>${v}</b><small>${l}</small></div></div>`;
  const chipKey = f.alert ? 'al:' + f.alert : f.exec_status ? 'ex:' + f.exec_status : 'all';
  return govTabs('#/decisions') + `<div class="kpis">
      ${kpi('⚖️', numAr(sm.total || items.length), 'إجمالي القرارات المعتمدة')}
      ${kpi('✅', numAr(sm.executed || 0), 'قرارات منفّذة', 'ok')}
      ${kpi('⏳', numAr((sm.in_progress || 0) + (sm.not_started || 0)), 'قيد التنفيذ أو لم تبدأ', (sm.in_progress || sm.not_started) ? 'warn' : 'ok')}
      ${kpi('💰', money(sm.total_spent || 0), `منصرف فعلي (من سقوف ${money(sm.total_ceiling || 0)})`, (sm.exceeded || 0) > 0 ? 'bad' : 'ok')}</div>
    ${(sm.overdue || 0) > 0 || (sm.exceeded || 0) > 0 ? `<div class="alert bad" style="margin-bottom:12px">
      تنبيه رقابي: ${sm.overdue ? `<b>${numAr(sm.overdue)}</b> قرار متأخر عن موعد تنفيذه` : ''}${sm.overdue && sm.exceeded ? ' · ' : ''}${sm.exceeded ? `<b>${numAr(sm.exceeded)}</b> قرار تجاوز المنصرف عليه سقفه المعتمد` : ''} — اضغط الفلتر بالأسفل للمراجعة.</div>` : ''}
    <div class="card">
      <form id="df" class="row" style="gap:8px">
        <input class="input" style="flex:2;min-width:150px" name="q" value="${esc(f.q || '')}" placeholder="🔎 ابحث في نص القرار، رقمه (مثل 31/3)، أو اسم المسئول…">
        <select class="input" style="flex:1;min-width:120px" name="category"><option value="">كل الفئات</option>${options(DEC_CATS, f.category, false)}</select>
        <button class="btn">بحث</button>
        <button class="btn sec" type="button" data-act="decExecRep">🖨️ تقرير متابعة القرارات</button></form>
      <div class="fchips">
        ${[['all', `الكل (${numAr(sm.total || items.length)})`],
           ['ex:قيد التنفيذ', `⚙️ قيد التنفيذ (${numAr(sm.in_progress || 0)})`],
           ['ex:لم يبدأ', `📌 لم يبدأ (${numAr(sm.not_started || 0)})`],
           ['ex:منفّذ', `✅ منفّذ (${numAr(sm.executed || 0)})`],
           ['al:exceeded', `⚠️ تجاوز السقف (${numAr(sm.exceeded || 0)})`],
           ['al:overdue', `⏰ متأخر (${numAr(sm.overdue || 0)})`],
           ['ex:لا يتطلب تنفيذ', `➖ إجرائي (${numAr(sm.no_exec || 0)})`]]
          .map(([k, l]) => `<button type="button" class="fchip ${chipKey === k ? 'on' : ''}" data-dfchip="${k}">${l}</button>`).join('')}
      </div></div>
    <div>${items.map(d => decisionCardHTML(d, true)).join('') || '<div class="card empty">لا قرارات مطابقة للبحث</div>'}</div>`;
}
function termForm(t = {}) {
  return `<h3>${t.id ? 'تعديل الدورة' : 'دورة جديدة'}</h3><form id="tf">
    <label class="f"><span>اسم الدورة</span><input class="input" name="title" value="${esc(t.title)}" required></label>
    <div class="grid2"><label class="f"><span>رقم الدورة</span><input class="input" name="term_no" inputmode="numeric" value="${esc(t.term_no)}"></label>
      <label class="f"><span>تاريخ الانتخاب</span><input class="input" type="date" name="election_date" value="${esc(t.election_date)}"></label></div>
    <div class="grid2"><label class="f"><span>البداية</span><input class="input" type="date" name="start_date" value="${esc(t.start_date)}" required></label>
      <label class="f"><span>النهاية</span><input class="input" type="date" name="end_date" value="${esc(t.end_date)}"></label></div>
    <div class="grid2"><label class="f"><span>قرار الاعتماد</span><input class="input" name="approval_ref" value="${esc(t.approval_ref)}"></label>
      <label class="f"><span>تاريخ الاعتماد</span><input class="input" type="date" name="approval_date" value="${esc(t.approval_date)}"></label></div>
    <div class="grid2"><label class="f"><span>المقاعد المستهدفة</span><input class="input" name="target_seats" inputmode="numeric" value="${esc(t.target_seats)}"></label>
      <label class="f"><span>الرصيد الافتتاحي</span><input class="input" name="opening_balance" inputmode="decimal" value="${esc(t.opening_balance)}"></label></div>
    <label class="f"><span>الحالة</span><select class="input" name="status">${options(['مخططة', 'جارية', 'منتهية'], t.status || 'جارية', false)}</select></label>
    <div id="ferr"></div><div class="acts"><button class="btn" type="submit">حفظ</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`;
}
function seatAddForm() {
  return `<h3>إضافة مقعد</h3><form id="saf">
    <label class="f"><span>الرقم الوظيفي للعضو</span><input class="input" name="jobId" inputmode="numeric" required></label>
    <label class="f"><span>المنصب</span><select class="input" name="role">${options(ROLES, 'عضو مجلس إدارة', false)}</select></label>
    <div class="grid2"><label class="f"><span>من تاريخ</span><input class="input" type="date" name="fromDate" required></label>
      <label class="f"><span>طريقة الشغل</span><select class="input" name="joinMethod">${options(['انتخاب', 'تصعيد', 'تعيين', 'توزيع مناصب'], 'انتخاب', false)}</select></label></div>
    <label class="f"><span>رقم القرار</span><input class="input" name="decisionRef"></label>
    <div id="ferr"></div><div class="acts"><button class="btn" type="submit">إضافة</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`;
}
function seatEndForm(s) {
  return `<h3>${esc(s.full_name)} — ${esc(s.role)}</h3><form id="sef">
    <div class="grid2"><label class="f"><span>تاريخ الانتهاء</span><input class="input" type="date" name="toDate" required></label>
      <label class="f"><span>رقم القرار</span><input class="input" name="decisionRef"></label></div>
    <label class="f"><span>السبب</span><select class="input" name="reason" required>${options(['إعادة توزيع المناصب', 'استقالة من المجلس', 'معاش', 'وفاة', 'إسقاط عضوية', 'انتهاء الدورة', 'أخرى'])}</select></label>
    <label class="f"><span>يكمل بمنصب جديد؟ (اختياري — يبدأ من اليوم التالي)</span><select class="input" name="newRole">${options(ROLES)}</select></label>
    <div id="ferr"></div><div class="acts"><button class="btn" type="submit">تأكيد</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`;
}
const decRow = (d, i) => `<div class="card" style="box-shadow:none;border:1px solid var(--line);border-inline-start:4px solid var(--brand2);padding:10px;margin-bottom:8px" data-dec>
      <div class="row" style="align-items:center;margin-bottom:6px"><span class="dec-no">قرار #${numAr(i + 1)}</span><span class="sp"></span>
        <select class="input" style="width:auto;padding:4px 8px" name="d_status">${options(['معتمد', 'مرفوض', 'مؤجل', 'ملغى'], d.status || 'معتمد', false)}</select></div>
      <label class="f"><span>منطوق القرار</span><textarea class="input" name="d_text" rows="2" placeholder="اكتب نص القرار بوضوح…">${esc(d.text)}</textarea></label>
      <div class="grid2"><label class="f"><span>الفئة</span><select class="input" name="d_category">${options(DEC_CATS, d.category || 'إداري', false)}</select></label>
        <label class="f"><span>السقف المالي المعتمد (إن وُجد)</span><input class="input" name="d_amount" inputmode="decimal" value="${esc(d.amount)}" placeholder="0.00"></label></div>
      <div class="grid2"><label class="f"><span>التصويت (موافق / معترض / ممتنع)</span><div class="row" style="gap:4px">
        <input class="input" style="flex:1" name="d_for" inputmode="numeric" value="${esc(d.votes_for)}" placeholder="موافق">
        <input class="input" style="flex:1" name="d_against" inputmode="numeric" value="${esc(d.votes_against)}" placeholder="معترض">
        <input class="input" style="flex:1" name="d_abstain" inputmode="numeric" value="${esc(d.votes_abstain)}" placeholder="ممتنع"></div></label>
        <label class="f"><span>حالة التنفيذ</span><select class="input" name="d_exec">${options(EXEC_STATES, d.exec_status || 'لم يبدأ', false)}</select></label></div>
      <div class="grid2"><label class="f"><span>المسئول عن التنفيذ (اختياري)</span><input class="input" name="d_assignee" value="${esc(d.assignee_name || d.assignee_display || '')}" placeholder="مثلاً: أمين الصندوق"></label>
        <label class="f"><span>موعد التنفيذ المستهدف</span><input class="input" type="date" name="d_due" value="${esc(d.due_date || '')}"></label></div></div>`;
function meetingForm(m) {
  const board = sortBoard((m && m.board && m.board.length) ? m.board : boardOnDate(m && m.meeting_date));
  const att = {}; ((m && m.attendance) || []).forEach(a => (att[a.person_id] = a.status));
  const decs = (m && m.decisions && m.decisions.length) ? m.decisions : [{}];
  return `<h3>${m && m.id ? '✏️ تعديل بيانات ومحضر الجلسة' : '🗓️ تسجيل جلسة مجلس إدارة جديدة'}</h3><form id="mtf">
    <div class="form-sec">
      <div class="form-sec-hd"><span>📌 أولاً: بيانات الانعقاد وجدول الأعمال</span></div>
      <label class="f"><span>عنوان الجلسة</span><input class="input" name="title" value="${esc(m && m.title)}" required placeholder="مثلاً: الاجتماع الدوري رقم 32"></label>
      <div class="grid2"><label class="f"><span>تاريخ الانعقاد</span><input class="input" type="date" name="meeting_date" value="${esc(m && m.meeting_date)}" required></label>
        <label class="f"><span>نوع الاجتماع</span><select class="input" name="kind">${options(['عادي', 'طارئ', 'سنوي', 'جمعية عمومية'], (m && m.kind) || 'عادي', false)}</select></label></div>
      <div class="grid2"><label class="f"><span>وقت الانعقاد</span><input class="input" name="meeting_time" value="${esc(m && m.meeting_time)}" placeholder="مثلاً: 5:00 مساءً"></label>
        <label class="f"><span>مقر الانعقاد</span><input class="input" name="venue" value="${esc((m && m.venue) || 'مقر اللجنة النقابية')}"></label></div>
      <label class="f"><span>جدول الأعمال (اكتب كل بند في سطر مستقل)</span><textarea class="input" name="agenda" rows="3" placeholder="1- التصديق على محضر الجلسة السابقة&#10;2- مناقشة طلبات المنح والأنشطة">${esc(((m && m.agenda) || []).join('\n'))}</textarea></label>
    </div>
    <div class="form-sec" data-seats="${board.length}">
      <div class="form-sec-hd"><span id="mtfQuorum">👥 ثانياً: سجل الحضور والنصاب</span>
        <button class="btn sm sec" type="button" data-act="attAllPresent">✓ الكل حاضر</button></div>
      ${attSegRows(board, att)}
    </div>
    <div class="form-sec">
      <div class="form-sec-hd"><span>⚖️ ثالثاً: القرارات الصادرة والتصويت</span>
        <button class="btn sm sec" type="button" data-act="decAdd">+ إضافة قرار</button></div>
      <div id="decs">${decs.map(decRow).join('')}</div>
    </div>
    <div id="ferr"></div><div class="acts"><button class="btn" type="submit">💾 حفظ الجلسة والمحضر</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`;
}
