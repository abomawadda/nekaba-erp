// ───────── الاتصال ─────────
// تذييل موحّد: الحقوق ورقم الإصدار (من config.js)
// شعار «نقابتي» المكتوب (خط Reem Kufi معدّل: إشارة اتصالات فوق الألف) — web/img/nekaba-wordmark.svg
const wordmark = () => APP_NAME === 'نقابتي' ? '<img class="nk-wm" src="img/nekaba-wordmark.svg" alt="نقابتي">' : esc(APP_NAME);

// ───────── مفردات ─────────
const ORGS = ['النقابة العامة', 'نقابة مستقلة', 'غير منضم'];
const STATES = ['نشط', 'موقوف', 'إجازة بدون أجر', 'نقل', 'معاش', 'استقالة', 'وفاة', 'انتهاء'];
const dtHTML = s => esc(s);
const purposeLabel = (purpose, notes) => (_dedupParts([purpose, notes].filter(Boolean).join(' — '))[0] || '').slice(0, 70);
const purposeExtra = (purpose, notes) => _dedupParts([purpose, notes].filter(Boolean).join(' — ')).slice(1).join(' — ').slice(0, 75);
const purposeCell = (purpose, notes) => { const m = purposeLabel(purpose, notes), x = purposeExtra(purpose, notes);
  return `<b>${esc(m || '—')}</b>${x ? `<div class="pur-x">${esc(x)}</div>` : ''}`; };
const relIcon = r => ({ 'ابن': '👦', 'ابنة': '👧', 'زوج': '👨', 'زوجة': '👩', 'أب': '👴', 'أم': '👵', 'حفيد': '🧒', 'حفيدة': '🧒' }[r] || '🧑');

// ───────── النوافذ المؤسسية والتقويم العربي المخصص (ERP Modal & Custom Calendar) ─────────
const uiAlert = (msg, o = {}) => uiDialog({ mode: 'alert', ...(typeof msg === 'object' ? msg : { msg, ...o }) });
