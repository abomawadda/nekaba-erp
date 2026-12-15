// ───────── الإشعارات (v2.10.30): شاشة العضو/الإدارة + إرسال وتعديل وإخفاء الإشعارات (migration 199) ─────────
const NTF_LINKS = [['', 'بدون (صفحة الإشعارات)'], ['#/news', 'أخبار النقابة'], ['#/trips', 'الرحلات والفعاليات'], ['#/mytrips', 'رحلاتي'], ['#/grants', 'المنح'], ['#/card', 'بطاقتي'], ['#/wallet', 'محفظة مزاياي'], ['#/medical', 'الرعاية الطبية'], ['#/occasions', 'المناسبات والتهاني'], ['#/polls', 'استطلاعات الرأي'], ['#/calendar', 'التقويم'], ['#/profile', 'بياناتي']];
function ntfAdminView() {
  const d = S.ntfAdm || { items: [] }, e = S.ntfEdit || null, sel = S.ntfSel || [], aud = e ? e.audience : (S.ntfAud || 'all');
  const k = e ? e.kind : (S.ntfKind || 'إعلان');
  const sent = d.items.length, reach = d.items.filter(x => x.active).reduce((a, x) => a + (+x.read || 0), 0);
  const form = `<form id="ntfF" class="card nt-form" autocomplete="off">
    <h2>${e ? '✏️ تعديل إشعار' : '📣 إشعار جديد'}</h2>
    ${e ? '<div class="alert">التعديل بيغيّر النص جوه المنصة عند كل المستلمين. الإشعار الفوري اللي وصل على الموبايل مش بيتغير.</div>' : ''}
    <div class="nt-kinds" role="radiogroup" aria-label="نوع الإشعار">${NTF_KINDS.map(x => `<label class="${k === x[0] ? 'on' : ''}"><input type="radio" name="kind" value="${x[0]}" ${k === x[0] ? 'checked' : ''}><i>${x[1]}</i>${x[0]}</label>`).join('')}</div>
    <label class="f"><span>العنوان <small class="muted" id="ntT">${(e ? e.title : '').length}/120</small></span><input class="input" name="title" maxlength="120" required value="${esc(e ? e.title : '')}" placeholder="مثال: بدء الحجز لمصيف 2027"></label>
    <label class="f"><span>نص الإشعار <small class="muted" id="ntB">${(e && e.body || '').length}/500</small></span><textarea class="input" name="body" rows="3" maxlength="500" placeholder="التفاصيل باختصار…">${esc(e && e.body || '')}</textarea></label>
    <label class="f"><span>يفتح عند الضغط عليه</span><select class="input" name="link">${NTF_LINKS.map(l => `<option value="${l[0]}" ${(e ? e.link || '' : '') === l[0] ? 'selected' : ''}>${l[1]}</option>`).join('')}</select></label>
    ${e ? `<div class="nt-aud-ro">المستلمون: <b>${e.audience === 'all' ? 'كل الأعضاء' : `${e.segment ? esc(e.segment) + ' · ' : ''}${numAr(e.total)} عضو`}</b></div>` : `
    <div class="f"><span class="nt-lbl">المستلمون</span><div class="nt-seg"><button type="button" data-ntaud="all" class="${aud === 'all' ? 'on' : ''}">👥 كل الأعضاء <small>${d.members || 0}</small></button><button type="button" data-ntaud="persons" class="${aud === 'persons' ? 'on' : ''}">🎯 أعضاء محددين${sel.length ? ` <small>${sel.length}</small>` : ''}</button><button type="button" data-ntaud="segment" class="${aud === 'segment' ? 'on' : ''}">🧩 حسب الاهتمام</button></div></div>
    ${aud === 'segment' ? `<div class="nt-segs">${S.ntfSegs ? S.ntfSegs.map(g => `<button type="button" data-ntseg="${g.key}" class="${S.ntfSeg === g.key ? 'on' : ''}" ${g.count ? '' : 'disabled'}><b>${esc(g.label)}</b><small>${esc(g.hint)}</small><em>${g.count} عضو</em></button>`).join('') : '<small class="muted">جارِ حساب الشرائح…</small>'}</div>` : ''}
    ${aud === 'persons' ? `<div class="nt-pick"><input class="input" id="ntQ" placeholder="ابحث بالاسم أو الرقم الوظيفي…" inputmode="search"><div id="ntRes" class="nt-res"></div>
      <div class="nt-sel">${sel.map(p => `<span>${esc(p.name)}<button type="button" data-ntrm="${p.id}" aria-label="إزالة">×</button></span>`).join('') || '<small class="muted">لسه ما اخترتش حد</small>'}</div></div>` : ''}`}
    <div class="nt-prev"><small>معاينة على الموبايل</small><div class="nt-phone"><i>🔔</i><div><b id="ntPT">${esc(e ? e.title : 'عنوان الإشعار')}</b><span id="ntPB">${esc(e && e.body || 'نص الإشعار هيظهر هنا')}</span></div><em>نقابتي · دلوقتي</em></div></div>
    <div id="ferr"></div>
    <div class="acts"><button class="btn gold" type="submit">${e ? '💾 حفظ التعديل' : '📤 إرسال الآن'}</button>${e ? '<button class="btn sec" type="button" data-act="ntfCancel">إلغاء</button>' : ''}</div></form>`;
  const list = d.items.map(x => { const gk = ntfGrp(x.kind), pct = x.total ? Math.round(100 * x.read / x.total) : 0, at = new Date(x.at);
    return `<div class="nt-sent${x.active ? '' : ' off'}"><i class="nt-ic g-${gk}">${ntfIcon(x.kind)}</i>
      <div class="nt-sx"><b>${esc(x.title)}</b>${x.body ? `<span class="nt-bd">${esc(x.body)}</span>` : ''}
        <span class="nt-mt"><em class="g-${gk}">${esc(x.kind)}</em><span>${x.audience === 'all' ? '👥 كل الأعضاء' : x.segment ? `🧩 ${esc(x.segment)} · ${numAr(x.total)} عضو` : `🎯 ${numAr(x.total)} عضو${(x.names || []).length ? ': ' + esc(x.names.slice(0, 3).join('، ')) + (x.total > 3 ? '…' : '') : ''}`}</span><span>${ymd(at)} · ${hm12(at)}</span>${x.by ? `<span>✍️ ${esc(x.by)}</span>` : ''}${x.updatedAt && x.active ? '<span>معدّل</span>' : ''}${x.active ? '' : '<span class="pill bad">مخفي</span>'}</span>
        <div class="nt-bar" title="قرأه ${x.read} من ${numAr(x.total)}"><s style="width:${pct}%"></s></div><small class="muted">قرأه ${x.read} من ${numAr(x.total)} (${pct}%)</small></div>
      <div class="nt-sa"><button class="btn sm sec" data-ntedit="${x.id}">✏️ تعديل</button><button class="btn sm ${x.active ? 'sec' : ''}" data-nthide="${x.id}" data-show="${x.active ? '' : '1'}">${x.active ? '🙈 إخفاء' : '👁️ إظهار'}</button></div></div>`; }).join('');
  return `<div class="nt-stats"><div><b>${d.members || 0}</b><small>عضو له حساب</small></div><div><b>${d.pushSubs || 0}</b><small>مفعّل إشعارات الموبايل</small></div><div><b>${sent}</b><small>إشعار مُرسل</small></div><div><b>${reach}</b><small>قراءة</small></div></div>
    <div class="nt-adm">${form}<div class="card"><h2>📬 الإشعارات المرسلة</h2>${list || '<div class="empty">لسه ما اتبعتش إشعارات من هنا. أخبار النقابة الجديدة بتوصل الأعضاء كإشعار تلقائياً.</div>'}</div></div>`;
}
