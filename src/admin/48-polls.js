// ───────── استطلاعات رأي الأعضاء (migration 194): العضو يصوّت مرة واحدة، والمجلس ينشئ وينشر ويقفل ويطبع النتائج ─────────
// بطاقة الرئيسية: استطلاعات مفتوحة لم يصوّت فيها العضو
function pollHomeCard() {
  const L = (S.homePolls || []).filter(p => p.isOpen && !(p.myVote || []).length); if (!L.length) return '';
  return `<div class="m-sec"><div class="m-sec-hd"><h3>🗳️ رأيك يهمنا</h3><a href="#/polls">الكل</a></div>
    ${L.slice(0, 2).map(p => `<a class="m-note poll-note" href="#/polls"><span>🗳️</span><div><b>${esc(p.title)}</b><small>${p.closeAt ? 'التصويت حتى ' + pollD(p.closeAt) : 'شارك برأيك في ثواني'}</small></div><i>‹</i></a>`).join('')}</div>`;
}
