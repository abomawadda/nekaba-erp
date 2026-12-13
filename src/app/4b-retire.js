// ───────── خدمات المعاش (migration 197): العضو قبل معاشه بـ 6 شهور يعرف موعده والمستندات المطلوبة ومزاياه بعد المعاش،
const retD = s => s ? String(s).slice(0, 10).replace(/-/g, '/') : '—';
const retLeft = d => { d = +d || 0; if (d <= 0) return 'النهارده'; if (d < 45) return `${numAr(d)} يوم`; const m = Math.round(d / 30.4); return `${numAr(m)} ${m <= 10 ? 'شهور' : 'شهر'} تقريباً`; };
// كارت الرئيسية: يظهر للعضو النشط داخل فترة الـ 6 شهور فقط
function retHomeCard() {
  const r = S.homeRet; if (!r || !r.window || r.state === 'معاش' || !(+r.days > 0)) return '';
  return `<div class="m-sec"><a class="m-note ret-note" href="#/myretire"><span>🎖️</span><div><b>خدمات المعاش — فاضل ${retLeft(r.days)}</b><small>معاشك يوم ${retD(r.ret_date)} · جهّز مستنداتك واعرف مزاياك بعد المعاش</small></div><i>‹</i></a></div>`;
}
function myRetireView() {
  const r = S.myRet || {}, done = r.docs_done || [], retired = r.state === 'معاش';
  const docs = (r.docs || []).map((d, i) => `<li class="${done.includes(i) ? 'ret-ok' : ''}"><i>${done.includes(i) ? '✓' : '○'}</i><span>${esc(d)}${done.includes(i) ? ' <small>اتسلّم</small>' : ''}</span></li>`).join('');
  const ben = (r.benefits || []).map(b => `<li><i>🌿</i><span>${esc(b)}</span></li>`).join('');
  const head = retired ? `<div class="ret-hero"><span>🎖️</span><div><b>شكراً على سنين عطائك</b><small>أنت دلوقتي عضو معاش في النقابة${r.ret_date ? ' منذ ' + retD(r.ret_date) : ''}</small></div></div>`
    : r.ret_date ? `<div class="ret-hero"><span>🗓️</span><div><small>موعد معاشك بإذن الله</small><b>${retD(r.ret_date)}</b><small>${+r.days > 0 ? 'فاضل ' + retLeft(r.days) : ''}</small></div></div>`
    : `<div class="ret-hero"><span>🗓️</span><div><b>تاريخ المعاش غير مسجّل في ملفك</b><small>كلّم شئون الأعضاء لتحديثه</small></div></div>`;
  const early = !retired && r.ret_date && !r.window ? `<div class="alert">هيوصلك إشعار بالتفاصيل قبل معاشك بـ ${numAr(r.months || 6)} شهور. المعلومات دي للاطلاع من دلوقتي.</div>` : '';
  const fw = r.farewell ? `<div class="card ret-fw"><h3>🎉 دعوة لحفل تكريمك</h3><div>يوم <b>${retD(r.farewell.date)}</b>${r.farewell.place ? ' في <b>' + esc(r.farewell.place) + '</b>' : ''}</div></div>` : '';
  return `<div class="card">${head}${early}</div>${fw}
    ${!retired ? `<div class="card"><h3>📄 المستندات المطلوبة</h3><ul class="ret-list">${docs || '<li><span class="muted">لا يوجد</span></li>'}</ul><small class="muted">سلّم المستندات لشئون الأعضاء في اللجنة النقابية قبل موعد المعاش.</small></div>` : ''}
    <div class="card"><h3>🌿 مزاياك بعد المعاش</h3><ul class="ret-list">${ben || '<li><span class="muted">لا يوجد</span></li>'}</ul></div>`;
}

// ── الإدارة ──
