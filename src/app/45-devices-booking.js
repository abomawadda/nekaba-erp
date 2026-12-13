
// ───────── حجز الأجهزة (تنظيم ودعم فقط — لا أثر مالي) ─────────
// مرحلة الحجز (ترتيب بالثانية، الأعداد مخفية عن العضو) ثم مرحلة التأكيد المنفصلة (للمسئولين).
// الأولوية لمن لم يستفد سابقاً: تظهر للمسئول والإدارة فقط.
const DVB_ICON = { mobile: '📱', laptop: '💻', acc: '🎧', gaming: '🎮', cordless: '☎️', router: '📶', mifi: '📡', repeater: '🔁', simrouter: '📲' };
const dvbIcon = (t, types) => ((types || S.dvbTypes || []).find(x => x.code === t) || {}).icon || DVB_ICON[t] || '📦';
const dvbN = v => Number(v || 0).toLocaleString('ar-EG', { maximumFractionDigits: 2, useGrouping: false });
// التواريخ موحّدة بصيغة 2026/12/12 (والوقت 04:46 م)
const ymd = d => { const p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}/${p(d.getMonth() + 1)}/${p(d.getDate())}`; };
const hm12 = d => { const h = d.getHours(), p = n => String(n).padStart(2, '0'); return `${p(h % 12 || 12)}:${p(d.getMinutes())} ${h < 12 ? 'ص' : 'م'}`; };
const dvbTs = v => { if (!v) return ''; const d = new Date(v); return isNaN(d) ? '' : `<span class="dt" dir="ltr">${ymd(d)} ${hm12(d)}</span>`; };

// صورة افتراضية حسب الماركة والنوع (رسم داخلي بألوان الماركة — بلا روابط خارجية ولا شعارات رسمية)
const DVB_BRANDS = {
  'tp-link': ['#0b8f86', '#4acbc0', 'tp-link', '700'], panasonic: ['#0041c0', '#5c8bf0', 'Panasonic', '700'], gigaset: ['#d1004d', '#ff5c91', 'gigaset', '700'],
  alcatel: ['#3d4fe0', '#8e9bff', 'alcatel', '700'], zte: ['#0068b7', '#47a3eb', 'ZTE', '800;letter-spacing:2px'], tenda: ['#e8590c', '#ffa26b', 'Tenda', '700'],
  mercusys: ['#5a2fd6', '#a48bff', 'MERCUSYS', '700;letter-spacing:1px'], 'd-link': ['#0d79b6', '#56b7ea', 'D-Link', '700'], philips: ['#0b5ed7', '#6ea8fe', 'PHILIPS', '700;letter-spacing:2px'],
  microsoft: ['#107c10', '#5fd35f', 'Xbox', '700'], nintendo: ['#e60012', '#ff6b74', 'Nintendo', '700'],
  samsung: ['#1428A0', '#4b6cf7', 'SAMSUNG', '800;letter-spacing:2px'], apple: ['#1d1d1f', '#8e8e93', 'Apple', '600;letter-spacing:.5px'],
  xiaomi: ['#FF6900', '#ffa45c', 'Xiaomi', '700'], redmi: ['#E31B23', '#ff7a7f', 'Redmi', '800'], oppo: ['#1BA784', '#7ee2c4', 'oppo', '700;letter-spacing:2px'],
  realme: ['#d9a900', '#FFC915', 'realme', '800'], vivo: ['#415FFF', '#93a6ff', 'vivo', '700;letter-spacing:1px'], honor: ['#0b1e3f', '#3d78d8', 'HONOR', '700;letter-spacing:3px'],
  huawei: ['#CF0A2C', '#ff6b81', 'HUAWEI', '700;letter-spacing:2px'], infinix: ['#111', '#56d364', 'Infinix', '800'], tecno: ['#0055FF', '#7aa7ff', 'TECNO', '800;letter-spacing:2px'],
  nokia: ['#124191', '#5d85d6', 'NOKIA', '800;letter-spacing:2px'], motorola: ['#001428', '#5C92FA', 'motorola', '600'], lenovo: ['#E2231A', '#ff8a85', 'Lenovo', '700'],
  hp: ['#0096D6', '#7dd3fc', 'hp', '800;font-style:italic'], dell: ['#007DB8', '#6cc4f0', 'DELL', '800;letter-spacing:3px'], asus: ['#00539B', '#5aa0e6', 'ASUS', '800;letter-spacing:2px'],
  acer: ['#4b8a00', '#83B81A', 'acer', '800'], msi: ['#c00', '#ff6b6b', 'MSI', '900'], anker: ['#00A7E1', '#7ddcff', 'ANKER', '800;letter-spacing:2px'],
  jbl: ['#FF3300', '#ff8a66', 'JBL', '900'], sony: ['#111', '#888', 'SONY', '700;letter-spacing:3px'], baseus: ['#222', '#f0b429', 'Baseus', '700'], oraimo: ['#1a8f3c', '#7bd88f', 'oraimo', '800'],
};
function dvbKind(i) {
  const t = [i.product, i.model, (i.specs || {})['النوع'], i.capacity].join(' ').toLowerCase();
  const has = (...w) => w.some(x => t.includes(x));
  const tk = { gaming: 'console', cordless: 'cordless', router: 'router', mifi: 'mifi', repeater: 'repeater', simrouter: 'simrouter' }[i.type_code];
  if (tk) return tk;
  if (i.type_code === 'laptop' || has('laptop', 'لابتوب', 'macbook', 'notebook', 'vivobook', 'ideapad', 'thinkpad', 'aspire', 'inspiron')) return 'laptop';
  if (has('tab', 'تابلت', 'ipad')) return 'tablet';
  if (has('watch', 'ساعة')) return 'watch';
  if (has('باور', 'power', 'mah')) return 'power';
  if (has('كابل', 'cable', 'وصلة', 'وصله')) return 'cable';
  if (has('buds', 'pods', 'ايربود', 'إيربود', 'earbud', 'tws')) return 'buds';
  if (has('شاحن', 'charger', 'adapter', 'رأس')) return 'charger';
  if (has('flip', 'speaker', 'سبيكر', 'مكبر', 'charge ', 'go ')) return 'speaker';
  if (has('سماعة', 'headphone', 'tune', 'headset', 'wh-', 'هيدفون')) return 'head';
  return i.type_code === 'acc' ? 'buds' : 'phone';
}
function dvbArt(i) {
  const k = String(i.brand || '').trim().toLowerCase().split(/\s+/)[0], b = DVB_BRANDS[k] || ['#4a1f80', '#9b5de5', i.brand || '', '700'];
  const [c1, c2, name, fw] = b, kind = dvbKind(i), u = Math.random().toString(36).slice(2, 7), g = 'g' + u, m = 'm' + u, sh = 's' + u;
  const defs = `<defs><linearGradient id="${g}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient>
    <linearGradient id="${m}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f4f4f6"/><stop offset="1" stop-color="#c9cad0"/></linearGradient>
    <radialGradient id="${sh}"><stop offset="0" stop-color="rgba(0,0,0,.28)"/><stop offset="1" stop-color="rgba(0,0,0,0)"/></radialGradient></defs>`;
  const lens = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#0d0d10" stroke="#3a3a40" stroke-width="1.2"/><circle cx="${x - r * .3}" cy="${y - r * .3}" r="${r * .28}" fill="rgba(140,170,255,.55)"/>`;
  const cam = k === 'apple' ? `<rect x="80" y="14" width="30" height="30" rx="8" fill="rgba(255,255,255,.22)"/>${lens(88, 22, 5.5)}${lens(88, 36, 5.5)}${lens(102, 29, 5.5)}`
    : k === 'samsung' ? `${lens(86, 20, 5.5)}${lens(86, 33, 5.5)}${lens(86, 46, 5.5)}<circle cx="97" cy="20" r="1.8" fill="#fff8d0"/>`
    : `<rect x="78" y="13" width="34" height="34" rx="17" fill="rgba(0,0,0,.25)"/>${lens(88, 24, 5)}${lens(102, 24, 5)}${lens(95, 37, 5)}`;
  const art = {
    phone: `<ellipse cx="80" cy="114" rx="52" ry="5" fill="url(#${sh})"/>
      <g transform="rotate(-8 95 60)"><rect x="74" y="6" width="50" height="104" rx="11" fill="url(#${g})" stroke="rgba(0,0,0,.25)"/>${cam}</g>
      <rect x="38" y="12" width="50" height="102" rx="11" fill="#111"/><rect x="40.5" y="14.5" width="45" height="97" rx="9" fill="url(#${g})" opacity=".92"/>
      <path d="M40.5 60c18-10 30 8 45-4v46a9 9 0 0 1-9 9H49.5a9 9 0 0 1-9-9z" fill="rgba(255,255,255,.16)"/><circle cx="63" cy="20" r="2.4" fill="#000"/>
      <text x="63" y="45" text-anchor="middle" font-size="11" font-weight="300" fill="#fff" font-family="system-ui">10:30</text>`,
    tablet: `<ellipse cx="80" cy="112" rx="60" ry="5" fill="url(#${sh})"/><rect x="22" y="14" width="116" height="90" rx="9" fill="#151517"/><rect x="26" y="18" width="108" height="82" rx="5" fill="url(#${g})"/><path d="M26 70c30-18 60 12 108-8v30a8 8 0 0 1-8 8H34a8 8 0 0 1-8-8z" fill="rgba(255,255,255,.15)"/>`,
    laptop: `<ellipse cx="80" cy="112" rx="70" ry="5" fill="url(#${sh})"/><rect x="26" y="14" width="108" height="72" rx="6" fill="#1b1b1e"/><rect x="29.5" y="17.5" width="101" height="65" rx="3" fill="url(#${g})"/>
      <path d="M29.5 60c30-16 60 10 101-6v25a3 3 0 0 1-3 3h-95a3 3 0 0 1-3-3z" fill="rgba(255,255,255,.15)"/><circle cx="80" cy="16" r="1" fill="#444"/>
      <path d="M12 88h136l-6 9a6 6 0 0 1-5 3H23a6 6 0 0 1-5-3z" fill="url(#${m})"/><rect x="68" y="88" width="24" height="3" rx="1.5" fill="#a7a8ae"/>`,
    buds: `<ellipse cx="80" cy="112" rx="46" ry="5" fill="url(#${sh})"/><rect x="44" y="52" width="72" height="56" rx="26" fill="url(#${m})" stroke="#b9bac0"/><path d="M44 74h72" stroke="#a9aab0" stroke-width="1.2"/>
      <circle cx="80" cy="90" r="2" fill="${c1}"/>
      <g><ellipse cx="58" cy="30" rx="13" ry="12" fill="#fafafa" stroke="#cfd0d5"/><rect x="52" y="34" width="9" height="26" rx="4.5" fill="#fafafa" stroke="#cfd0d5"/><ellipse cx="55" cy="28" rx="4" ry="3.5" fill="${c1}" opacity=".85"/></g>
      <g><ellipse cx="102" cy="30" rx="13" ry="12" fill="#fafafa" stroke="#cfd0d5"/><rect x="99" y="34" width="9" height="26" rx="4.5" fill="#fafafa" stroke="#cfd0d5"/><ellipse cx="105" cy="28" rx="4" ry="3.5" fill="${c1}" opacity=".85"/></g>`,
    console: `<ellipse cx="80" cy="114" rx="56" ry="5" fill="url(#${sh})"/><path d="M58 8q-14 0-14 14v80q0 8 8 8h18V8z" fill="#f4f4f6" stroke="#cfd0d6"/><path d="M102 8q14 0 14 14v80q0 8-8 8H90V8z" fill="#f4f4f6" stroke="#cfd0d6"/>
      <rect x="70" y="8" width="20" height="102" rx="3" fill="#18181c"/><rect x="72" y="14" width="16" height="3" rx="1.5" fill="url(#${g})"/>
      <g transform="translate(96 78)"><path d="M4 8q6-8 18-8h16q12 0 18 8l4 16q2 10-8 10q-6 0-10-8H18q-4 8-10 8q-10 0-8-10z" fill="#f4f4f6" stroke="#9a9aa2"/><path d="M22 6h16" stroke="url(#${g})" stroke-width="3" stroke-linecap="round"/><circle cx="14" cy="14" r="3" fill="#2a2a2e"/><circle cx="46" cy="14" r="3" fill="#2a2a2e"/></g>`,
    cordless: `<ellipse cx="80" cy="114" rx="54" ry="5" fill="url(#${sh})"/><path d="M30 110l8-30h84l8 30z" fill="#2a2a2e"/><rect x="40" y="80" width="80" height="10" rx="4" fill="url(#${g})"/>
      <g transform="rotate(-6 80 50)"><rect x="62" y="6" width="36" height="96" rx="12" fill="#25252a" stroke="#45454c"/><rect x="67" y="14" width="26" height="22" rx="3" fill="url(#${g})"/>
      ${[0, 1, 2, 3].map(r => [0, 1, 2].map(c => `<circle cx="${71 + c * 9}" cy="${48 + r * 9}" r="3" fill="#c9cad0"/>`).join('')).join('')}</g>`,
    router: `<ellipse cx="80" cy="114" rx="60" ry="5" fill="url(#${sh})"/>${[30, 58, 102, 130].map((x, n) => `<rect x="${x - 4}" y="${n % 3 ? 14 : 22}" width="8" height="${n % 3 ? 70 : 62}" rx="4" fill="#2a2a2e" transform="rotate(${(n - 1.5) * 6} ${x} 84)"/>`).join('')}
      <path d="M18 84h124l-8 22H26z" fill="url(#${g})"/><path d="M18 84h124l-4 6H22z" fill="rgba(255,255,255,.25)"/>${[0, 1, 2, 3, 4].map(n => `<circle cx="${52 + n * 14}" cy="97" r="2.2" fill="#7CFFB2"/>`).join('')}`,
    mifi: `<ellipse cx="80" cy="112" rx="46" ry="5" fill="url(#${sh})"/><g transform="rotate(-8 80 60)"><rect x="40" y="26" width="80" height="80" rx="18" fill="url(#${g})"/><rect x="54" y="40" width="52" height="30" rx="5" fill="#0d0d10"/>
      <path d="M62 62v-4M68 62v-8M74 62v-12" stroke="#7CFFB2" stroke-width="3" stroke-linecap="round"/><text x="96" y="60" fill="#fff" font-size="10" font-family="sans-serif" text-anchor="middle">4G</text><circle cx="80" cy="88" r="6" fill="rgba(255,255,255,.35)"/></g>
      <path d="M118 18a24 24 0 0 1 18 18M122 8a36 36 0 0 1 26 26" fill="none" stroke="url(#${g})" stroke-width="4" stroke-linecap="round"/>`,
    repeater: `<ellipse cx="80" cy="114" rx="44" ry="5" fill="url(#${sh})"/><rect x="40" y="12" width="8" height="56" rx="4" fill="#2a2a2e" transform="rotate(-10 44 68)"/><rect x="112" y="12" width="8" height="56" rx="4" fill="#2a2a2e" transform="rotate(10 116 68)"/>
      <rect x="44" y="44" width="72" height="66" rx="14" fill="#f4f4f6" stroke="#cfd0d6"/><rect x="52" y="52" width="56" height="50" rx="10" fill="url(#${g})"/><path d="M68 76a16 16 0 0 1 24 0M73 82a9 9 0 0 1 14 0" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"/><circle cx="80" cy="88" r="3" fill="#fff"/>`,
    simrouter: `<ellipse cx="80" cy="114" rx="44" ry="5" fill="url(#${sh})"/><rect x="50" y="6" width="60" height="104" rx="14" fill="#f4f4f6" stroke="#cfd0d6"/><rect x="56" y="12" width="48" height="92" rx="10" fill="url(#${g})"/>
      <path d="M68 50v-6M76 50v-12M84 50v-18M92 50v-24" stroke="#fff" stroke-width="4" stroke-linecap="round"/><text x="80" y="76" fill="#fff" font-size="13" font-weight="700" font-family="sans-serif" text-anchor="middle">4G/5G</text>
      <rect x="66" y="86" width="28" height="10" rx="2" fill="rgba(0,0,0,.3)"/><path d="M90 86l4 4v6" fill="#d8b04a"/>`,
    head: `<ellipse cx="80" cy="114" rx="50" ry="5" fill="url(#${sh})"/><path d="M38 72V60a42 42 0 0 1 84 0v12" fill="none" stroke="#2a2a2e" stroke-width="8" stroke-linecap="round"/>
      <path d="M38 64a42 40 0 0 1 84 0" fill="none" stroke="url(#${g})" stroke-width="3"/>
      <rect x="22" y="64" width="30" height="44" rx="14" fill="url(#${g})"/><rect x="28" y="70" width="18" height="32" rx="9" fill="rgba(0,0,0,.25)"/>
      <rect x="108" y="64" width="30" height="44" rx="14" fill="url(#${g})"/><rect x="114" y="70" width="18" height="32" rx="9" fill="rgba(0,0,0,.25)"/>`,
    power: `<ellipse cx="80" cy="112" rx="50" ry="5" fill="url(#${sh})"/><g transform="rotate(-10 80 60)"><rect x="44" y="14" width="72" height="94" rx="12" fill="url(#${g})"/>
      <rect x="44" y="14" width="72" height="94" rx="12" fill="url(#${m})" opacity=".18"/><rect x="70" y="10" width="20" height="6" rx="3" fill="#222"/><rect x="73" y="11.5" width="14" height="3" rx="1.5" fill="#666"/>
      ${[0, 1, 2, 3].map(n => `<circle cx="${68 + n * 8}" cy="96" r="2.2" fill="${n < 3 ? '#7CFFB2' : 'rgba(255,255,255,.35)'}"/>`).join('')}
      <text x="80" y="62" text-anchor="middle" font-size="13" font-weight="800" fill="rgba(255,255,255,.9)" font-family="system-ui">${esc(String(i.capacity || '').match(/\d+\s*mah/i) ? String(i.capacity).match(/\d+/)[0] : '⚡')}</text></g>`,
    charger: `<ellipse cx="80" cy="112" rx="40" ry="5" fill="url(#${sh})"/><rect x="66" y="6" width="6" height="22" rx="3" fill="#b8b9c0"/><rect x="88" y="6" width="6" height="22" rx="3" fill="#b8b9c0"/>
      <rect x="48" y="24" width="64" height="80" rx="14" fill="url(#${m})" stroke="#c4c5cb"/><rect x="50" y="26" width="60" height="10" rx="5" fill="rgba(255,255,255,.6)"/>
      <rect x="70" y="86" width="20" height="7" rx="3.5" fill="#2b2b30"/><rect x="73" y="88.5" width="14" height="2" rx="1" fill="#777"/><text x="80" y="66" text-anchor="middle" font-size="12" font-weight="800" fill="${c1}" font-family="system-ui">${esc((String(i.capacity || i.product || '').match(/\d+\s*w/i) || ['⚡'])[0].toUpperCase())}</text>`,
    cable: `<ellipse cx="80" cy="112" rx="56" ry="5" fill="url(#${sh})"/><path d="M42 86c-24-6-24-46 4-52 30-6 58 6 70 22s-6 40-34 34-40-26-14-36 46 2 50 18" fill="none" stroke="url(#${g})" stroke-width="5.5" stroke-linecap="round"/>
      <rect x="26" y="80" width="26" height="12" rx="5" fill="url(#${m})" stroke="#bbb" transform="rotate(20 39 86)"/><rect x="14" y="84" width="14" height="6" rx="3" fill="#9b9ca3" transform="rotate(20 39 86)"/>
      <rect x="114" y="68" width="26" height="12" rx="5" fill="url(#${m})" stroke="#bbb" transform="rotate(-30 127 74)"/><rect x="138" y="71" width="12" height="6" rx="3" fill="#9b9ca3" transform="rotate(-30 127 74)"/>`,
    speaker: `<ellipse cx="80" cy="112" rx="60" ry="5" fill="url(#${sh})"/><rect x="22" y="38" width="116" height="62" rx="31" fill="url(#${g})"/><rect x="34" y="44" width="92" height="50" rx="25" fill="rgba(0,0,0,.18)"/>
      ${Array.from({ length: 30 }, (_, n) => `<circle cx="${44 + (n % 10) * 8}" cy="${58 + Math.floor(n / 10) * 10}" r="1.3" fill="rgba(255,255,255,.35)"/>`).join('')}<circle cx="28" cy="69" r="10" fill="rgba(0,0,0,.3)"/><circle cx="132" cy="69" r="10" fill="rgba(0,0,0,.3)"/>`,
    watch: `<ellipse cx="80" cy="114" rx="34" ry="4" fill="url(#${sh})"/><rect x="62" y="4" width="36" height="112" rx="10" fill="url(#${g})"/><rect x="54" y="30" width="52" height="60" rx="14" fill="#141416" stroke="#555"/>
      <rect x="58" y="34" width="44" height="52" rx="11" fill="#000"/><text x="80" y="66" text-anchor="middle" font-size="14" font-weight="300" fill="#fff" font-family="system-ui">10:30</text><rect x="106" y="48" width="4" height="12" rx="2" fill="#777"/>`,
  }[kind];
  return `<div class="dvart" style="--c1:${c1};--c2:${c2}"><svg viewBox="0 0 160 120" aria-hidden="true">${defs}${art}</svg>${name ? `<b class="dvart-b" style="font-weight:${fw}">${esc(name)}</b>` : ''}</div>`;
}
// بديل الصورة عند فشل تحميلها (بلا معالج مضمّن، متوافق مع CSP)
document.addEventListener('error', e => { const t = e.target; if (t && t.tagName === 'IMG' && t.hasAttribute('data-imgfb')) { t.hidden = true; if (t.nextElementSibling) t.nextElementSibling.hidden = false; } }, true);
const dvbImg = i => /^https:\/\//i.test(i.image_url || '') ? `<img src="${esc(i.image_url)}" alt="" loading="lazy" data-imgfb><div class="dvfb" hidden>${dvbArt(i)}</div>` : dvbArt(i);
const DVB_STEPS = ['طلب', 'مؤكد', 'جاهز للاستلام', 'مستلم'];
const DVB_PILL = { 'طلب': 'pv', 'انتظار': 'py', 'مؤكد': 'pg', 'جاهز للاستلام': 'pb', 'مستلم': 'pg', 'ملغى': 'pr' };
const dvbPill = (s, w) => `<span class="dvp ${DVB_PILL[s] || ''}">${s === 'انتظار' && w ? 'انتظار ' + w : esc(s)}</span>`;
const dvbName = i => [i.brand, i.product, i.model].filter(Boolean).map(esc).join(' ');
const dvbPlanTxt = p => !p ? '' : p.months <= 1 ? `نقداً — دفعة واحدة ${dvbN(p.down)}` : `${p.months} شهر · مقدم ${dvbN(p.down)} + ${p.months - 1} × ${dvbN(p.inst)}`;
const dvbPlanShort = p => p.months <= 1 ? 'نقداً' : p.months + ' شهر';
const dvbHasInst = i => (i.plans || []).some(p => p.months > 1);

function dvbPriceBox(m) {
  const pv = m.price_prev; if (!pv || ['ملغى', 'مستلم'].includes(m.status)) return '';
  const pl = m.item.plan, row = (t, x) => `<div class="dvpc-r"><small>${t}</small><b>${dvbN(x.total)}</b><span>${dvbPlanTxt(x)}</span></div>`;
  const now = { total: m.item.total_price, months: pl.months, down: pl.down, inst: pl.inst };
  if (m.price_ack === 'pending') return `<div class="dvpc"><b>⚠️ تحديث في سعر الجهاز من الشركة</b><div class="dvpc-g">${row('السعر السابق', pv)}${row('السعر الجديد', now)}</div>
    <div class="mut">لن يُستكمل التأكيد أو التسليم قبل موافقتك. إن لم يناسبك السعر يمكنك الاعتذار دون أي التزام.</div>
    <div class="row"><button class="btn sm" data-act="dvbAck" data-ok="1" data-id="${m.id}">موافق على السعر الجديد</button><button class="btn sm sec" data-act="dvbAck" data-ok="0" data-id="${m.id}">أعتذر عن الطلب</button></div></div>`;
  if (Number(now.total) < Number(pv.total)) return `<div class="dvm-note">🎉 انخفض سعر جهازك من ${dvbN(pv.total)} إلى ${dvbN(now.total)}</div>`;
  return '';
}
// «حجوزاتي» في تطبيق العضو: الأجهزة المحجوزة (الجارية ثم المستلمة) — من DVB_MY
function dvbMyTripsHTML() {
  const l = (S.dvbMy || []).map(m => ({ ...m, ot: m.ot || m.offer_title })), act = l.filter(m => !['ملغى', 'مستلم'].includes(m.status)), got = l.filter(m => m.status === 'مستلم');
  if (!l.length) return '';
  return `<div class="act-sec"><h3>📱 الأجهزة المحجوزة <small>${numAr(act.length + got.length)}</small><a href="#/devices" class="btn sm sec" style="margin-inline-start:auto;text-decoration:none">عروض الأجهزة</a></h3>
    ${act.map(dvbMineCard).join('')}${got.length ? `<details class="dvx-got"${act.length ? '' : ' open'}><summary>✅ أجهزة استلمتها <i>${numAr(got.length)}</i></summary>${got.map(dvbMineCard).join('')}</details>` : ''}
    ${act.length || got.length ? '' : '<div class="tk-empty"><i>📱</i><b>لا توجد أجهزة محجوزة حالياً</b></div>'}</div>`;
}
// بطاقة حجز الأجهزة في رئيسية العضو: طلباتي الجارية أو العرض المفتوح
function dvbHomeCard() {
  const of = S.homeDvb; if (!of) return '';
  const open = of.filter(f => f.status === 'مفتوح للحجز'), mine = of.flatMap(f => (f.mine || []).filter(m => !['ملغى', 'مستلم'].includes(m.status)).map(m => ({ ...m, ot: f.title })));
  const lbl = { 'طلب': 'طلبك مسجّل', 'مؤكد': 'تم تأكيد حجزك ✅', 'جاهز للاستلام': 'جاهز للاستلام 📦', 'انتظار': 'في قائمة الانتظار' };
  return `<div class="m-sec"><div class="m-sec-hd"><h3>📱 حجز الأجهزة</h3><a href="#/devices">${open.length ? 'تصفّح العروض' : 'الأجهزة'}</a></div>
    ${mine.slice(0, 3).map(m => `<a class="m-note" href="#/mytrips"><span>${dvbIcon(m.item.type_code)}</span><div><b>${dvbName(m.item)}</b><small>${lbl[m.status] || esc(m.status)} · ترتيبك #${m.rank}${m.ot ? ' · ' + esc(m.ot) : ''}</small></div><i>‹</i></a>`).join('')}
    ${open.length ? open.map(f => `<a class="m-note" href="#/devices"><span>🛍️</span><div><b>${esc(f.title)} — الحجز مفتوح</b><small>${numAr((f.items || []).length)} جهاز متاح بالتقسيط${f.close_at ? ' · الحجز حتى ' + esc(String(f.close_at).slice(0, 10)) : ''}</small></div><i>‹</i></a>`).join('')
      : mine.length ? '' : '<a class="m-note" href="#/devices"><span>📱</span><div><b>لا يوجد عرض مفتوح الآن</b><small>نبلغك فور فتح الحجز على عروض الأجهزة</small></div><i>‹</i></a>'}</div>`;
}
// تاريخ موحّد: 2026/12/10 ومعه الوقت
const dvbDate = (v, short) => { if (!v) return ''; const d = new Date(v); if (isNaN(d)) return '';
  return `<span class="dvx-dt"><bdi dir="ltr">${ymd(d)}</bdi>${short ? '' : `<bdi class="dvx-tm" dir="ltr">${hm12(d)}</bdi>`}</span>`; };
const DVX_ST = { 'طلب': ['📝', 'طلبك مسجّل', 'في انتظار تأكيد الحجز بعد غلق العرض', 'v'], 'مؤكد': ['✅', 'تم تأكيد حجزك', 'الشركة تجهّز جهازك الآن', 'g'],
  'جاهز للاستلام': ['📦', 'جاهز للاستلام', 'توجّه للاستلام ومعك بطاقة الرقم القومي', 'b'], 'مستلم': ['🎉', 'تم الاستلام', 'مبروك الجهاز الجديد', 'g'],
  'انتظار': ['⏳', 'في قائمة الانتظار', 'نبلغك فوراً إذا أصبح جهاز متاحاً حسب ترتيبك', 'y'], 'ملغى': ['✖', 'ملغى', '', 'r'] };
function dvbMineCard(m) {
  const it = m.item || {}, pl = it.plan || {}, st = DVX_ST[m.status] || ['•', m.status, '', 'v'], k = DVB_STEPS.indexOf(m.status);
  const art = `<div class="dvx-im">${dvbImg({ ...it, image_url: it.image_url })}</div>`;
  const head = `<div class="dvx-hd">${art}<div class="dvx-ttl"><small>${esc(it.brand || '')}${m.ot ? ' · ' + esc(m.ot) : ''}</small><b>${esc(it.product || '')}</b>
      <div class="dvx-tags">${it.capacity ? `<span>${esc(it.capacity)}</span>` : ''}${m.req_no ? `<span class="mono" dir="ltr">${esc(m.req_no)}</span>` : ''}</div></div>
    ${m.status === 'ملغى' ? '' : `<div class="dvx-rk"><small>${m.status === 'انتظار' ? 'في الانتظار' : 'ترتيبك'}</small><b><bdi dir="ltr">#${numAr(m.status === 'انتظار' && m.wait_pos ? m.wait_pos : m.rank)}</bdi></b></div>`}</div>`;
  if (m.status === 'ملغى') return `<div class="dvx off">${head}<div class="dvx-st r"><i>${st[0]}</i><div><b>الطلب ملغى</b>${m.cancel_reason ? `<small>${esc(m.cancel_reason)}</small>` : ''}</div></div></div>`;
  const inst = +pl.months > 1, cells = [['💰', 'إجمالي السعر', `${dvbN(it.total_price)} <i>ج</i>`],
    inst ? ['🗓️', 'نظام السداد', `${numAr(pl.months)} شهر`] : ['💵', 'نظام السداد', 'نقداً'],
    ...(inst ? [['⬇️', 'المقدم', `${dvbN(pl.down)} <i>ج</i>`], ['🔁', 'القسط الشهري', `${dvbN(pl.inst)} <i>ج</i> <small>× ${numAr(pl.months - 1)}</small>`]] : [])];
  const dates = [m.requested_at, m.confirmed_at, m.ready_at, m.delivered_at], lbl = ['تم الطلب', 'تم التأكيد', 'جاهز للاستلام', 'استُلم'];
  const steps = m.status === 'انتظار' ? '' : `<div class="dvx-flow">${lbl.map((t, i) => `<div class="${i < k ? 'done' : i === k ? 'cur' : ''}"><i>${i <= k ? '✓' : numAr(i + 1)}</i><b>${t}</b>${i <= k && dates[i] ? `<small>${dvbDate(dates[i], true)}</small>` : ''}</div>`).join('')}</div>`;
  return `<div class="dvx ${st[3]}">${head}
    <div class="dvx-st ${st[3]}"><i>${st[0]}</i><div><b>${st[1]}</b><small>${st[2]}</small></div></div>
    ${steps}
    <div class="dvx-g">${cells.map(([ic, t, v]) => `<div><small>${ic} ${t}</small><b>${v}</b></div>`).join('')}</div>
    <div class="dvx-when"><span>🕒 تاريخ الحجز</span>${dvbDate(m.requested_at)}</div>
    ${m.status === 'مستلم' ? `<div class="dvx-when ok"><span>📦 تاريخ الاستلام</span>${dvbDate(m.delivered_at)}</div>${m.imei ? `<div class="dvx-when"><span>🔢 IMEI</span><bdi class="mono">${esc(m.imei)}</bdi></div>` : ''}` : ''}
    ${dvbPriceBox(m)}
    ${['طلب', 'مؤكد'].includes(m.status) ? `<div class="dvx-ac"><button class="btn sm sec" data-act="dvbCancel" data-id="${m.id}">إلغاء الطلب</button></div>` : ''}
    ${m.status === 'انتظار' ? `<div class="dvx-ac"><button class="btn sm sec" data-act="dvbCancel" data-id="${m.id}">انسحاب من القائمة</button></div>` : ''}</div>`;
}
const DVB_TERMS = [
  'هذه الخدمة مقدَّمة من النقابة <b>للتنظيم والتيسير فقط</b>، لتسهيل حصول الأعضاء على الأجهزة بمرونة.',
  'النقابة <b>ليست طرفاً</b> في البيع أو التسعير أو التسليم والتسلّم أو الضمان أو الصيانة.',
  'كل ما يتعلق بالجهاز (السعر، الأقساط، الاستقطاع، الاستلام، الضمان، الاستبدال) يُرجع فيه إلى <b>الشركة</b> مباشرة.',
  'الأسعار قابلة للتغيير من الشركة حتى الاستلام، وسيُطلب رأيك قبل أي زيادة.',
];
const dvbDisclaimer = () => `<div class="dvd"><div class="dvd-i">ℹ️</div><div><b>تنويه هام</b><div>خدمة حجز الأجهزة مقدَّمة من النقابة لتسهيل حصول الأعضاء على الأجهزة بكل مرونة فقط. النقابة لا علاقة لها بالتسليم والتسلّم أو التسعير أو الضمانات، وكل ما يتعلق بالجهاز يُرجع فيه إلى الشركة.</div></div></div>`;
const dvbAllItems = () => (S.dvbOffers || []).filter(f => f.status === 'مفتوح للحجز').flatMap(f => f.items.map(i => ({ ...i, offer: f })));
const dvbSold = i => !!(i.offer && i.offer.until_stock && !i.available);
const dvbLim = i => Math.max(0, Math.min((i.offer.myLimit || 2) - (i.offer.myCount || 0), i.offer.until_stock && i.left != null ? +i.left : 99));
const dvbMinInst = i => Math.min(...(i.plans || []).filter(p => p.months > 1).map(p => p.inst));
function dvbCard(i) {
  const mine = i.offer.mine.find(m => m.item_id === i.id && m.status !== 'ملغى'), pl = i.plans || [], lp = pl[pl.length - 1];
  return `<div class="dvc2" data-act="dvbView" data-id="${i.id}">
    <div class="dvc2-im">${dvbImg(i)}
      <em class="${mine ? 'mn' : dvbSold(i) ? 'so' : i.available ? 'ok' : 'wt'}">${!mine && dvbSold(i) ? '⛔ انتهى الحجز' : mine ? (mine.status === 'انتظار' ? '⏳ في الانتظار' : '✓ طلبك مسجّل') + ((n => n > 1 ? ' ×' + n : '')(i.offer.mine.filter(m => m.item_id === i.id && m.status !== 'ملغى').length)) : i.available ? 'متاح للحجز' : 'قائمة انتظار'}</em></div>
    <div class="dvc2-b"><small>${esc(i.brand || '')}</small><b>${esc(i.product)}</b>${i.capacity ? `<span class="dvc2-c">${esc(i.capacity)}</span>` : ''}
      <div class="dvc2-p"><strong>${dvbN(i.total_price)}</strong> <i>ج</i></div>
      ${dvbHasInst(i) ? `<div class="dvc2-q">أو <b>${dvbN(dvbMinInst(i))}</b> ج/شهر · حتى ${lp.months} شهر</div>` : '<div class="dvc2-q cash">💵 نقداً — بدون تقسيط</div>'}</div></div>`;
}
function dvbGridHTML() {
  const F = S.dvbF || {}, q = (F.q || '').trim().toLowerCase();
  let l = dvbAllItems().filter(i => (!F.type || i.type_code === F.type) && (!F.av || i.available)
    && (!q || [i.brand, i.product, i.model, i.capacity, ...Object.values(i.specs || {})].join(' ').toLowerCase().includes(q)));
  const so = F.sort || '';
  if (so === 'lo') l.sort((a, b) => a.total_price - b.total_price); else if (so === 'hi') l.sort((a, b) => b.total_price - a.total_price);
  else if (so === 'inst') l.sort((a, b) => (dvbHasInst(a) ? dvbMinInst(a) : a.total_price) - (dvbHasInst(b) ? dvbMinInst(b) : b.total_price));
  return l.length ? l.map(dvbCard).join('') : '<div class="dvempty">🔍 لا توجد أجهزة مطابقة — جرّب تصفية أخرى</div>';
}
function dvbMemberView() {
  const F = S.dvbF || {}, all = dvbAllItems(), open = (S.dvbOffers || []).filter(f => f.status === 'مفتوح للحجز');
  const types = (S.dvbTypes || []).filter(t => all.some(i => i.type_code === t.code));
  const mine = (S.dvbOffers || []).flatMap(f => f.mine.filter(m => m.status !== 'ملغى').map(m => ({ ...m, ot: f.title })));
  return `<div class="dvhero"><div class="dvhero-t"><small>متجر الأعضاء</small><h2>حجز الأجهزة</h2>
      <p>${open.length ? open.map(f => esc(f.title) + (f.until_stock && f.items.length && f.items.every(i => !i.available) ? ' · ⛔ انتهى الحجز بنفاد المخزون — تابعنا للعرض القادم' : (f.close_at ? ` · الحجز حتى ${dvbTs(f.close_at)}` : '') + (f.until_stock ? ' · 📦 حتى نفاد المخزون' : ''))).join('<br>') : 'لا يوجد عرض مفتوح حالياً'}</p></div><div class="dvhero-e">📱💻🎧</div></div>
  ${dvbDisclaimer()}
  ${mine.length ? `<div class="dvsec"><h3>🧾 طلباتي (${mine.length})</h3>${mine.map(dvbMineCard).join('')}</div>` : ''}
  ${all.length ? `<div class="dvbar2"><input class="input" id="dvbQ" placeholder="🔍 ابحث: موبايل، سامسونج، 256GB…" value="${esc(F.q || '')}">
    <div class="dvchips"><button class="${!F.type ? 'on' : ''}" data-dvf="type" data-v="">الكل <i>${all.length}</i></button>${types.map(t => `<button class="${F.type === t.code ? 'on' : ''}" data-dvf="type" data-v="${t.code}">${t.icon} ${esc(t.name.split(' ')[0])} <i>${all.filter(i => i.type_code === t.code).length}</i></button>`).join('')}</div>
    <div class="row"><select class="input" id="dvbSort"><option value="">الترتيب: الافتراضي</option><option value="lo" ${F.sort === 'lo' ? 'selected' : ''}>السعر: الأقل أولاً</option><option value="hi" ${F.sort === 'hi' ? 'selected' : ''}>السعر: الأعلى أولاً</option><option value="inst" ${F.sort === 'inst' ? 'selected' : ''}>أقل قسط شهري</option></select>
      <label class="chk" style="white-space:nowrap"><input type="checkbox" id="dvbAv" ${F.av ? 'checked' : ''}> المتاح فقط</label></div></div>
    <div class="dvgrid" id="dvbGrid">${dvbGridHTML()}</div>` : `<div class="dvempty">📦 لا توجد عروض أجهزة مفتوحة الآن — سنبلغك فور فتح الحجز</div>`}`;
}
function dvbBookingHTML(i) {
  const mineAll = i.offer.mine.filter(m => m.item_id === i.id && m.status !== 'ملغى'), mine = mineAll[0], specs = Object.entries(i.specs || {}).filter(([, v]) => v);
  return `<h3>${esc([i.brand, i.product].filter(Boolean).join(' '))}</h3><div class="dvbk">
    <div class="dvbk-im">${dvbImg(i)}</div>
    <div class="dvbk-h"><small>${esc(i.brand || '')}${i.model ? ' · ' + esc(i.model) : ''}</small><b>${esc(i.product)}</b>
      <div class="dvbk-p">${dvbN(i.total_price)} <i>ج</i></div>
      <span class="dva ${dvbSold(i) ? 'so' : i.available ? 'ok' : 'wt'}">${dvbSold(i) ? '⛔ انتهى الحجز — نفدت الكمية المتاحة' : i.available ? '● متاح للحجز' + (i.offer.until_stock && i.left != null ? ` · المتبقي ${dvbN(i.left)}` : '') : '⏳ اكتمل العدد المتاح — سيُسجَّل طلبك في قائمة الانتظار بترتيبك'}</span></div>
    <table class="dvspec">${i.capacity ? `<tr><th>السعة</th><td>${esc(i.capacity)}</td></tr>` : ''}${specs.map(([k, v]) => `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`).join('')}</table>
    ${i.notes ? `<div class="dvm-note">${esc(i.notes)}</div>` : ''}
    ${mineAll.length ? `<div class="dvbk-t">🧾 حجوزاتي لهذا الجهاز (${mineAll.length})</div>${mineAll.map(dvbMineCard).join('')}` : ''}
    ${dvbSold(i) ? `<div class="dvso"><b>⛔ انتهى الحجز لهذا الجهاز</b><span>نفدت الكمية المتاحة في هذا العرض. يمكنك حجزه في المرة القادمة إذا عُرض من جديد.</span>
      <button type="button" class="btn sm ${i.notifyMe ? 'sec' : 'gold'}" data-act="dvbNtf" data-on="${i.notifyMe ? '' : 1}">${i.notifyMe ? '✓ سننبهك عند عرضه — إلغاء التنبيه' : '🔔 نبّهني عند عرضه من جديد'}</button></div>`
    : mine && !S.dvbMore ? (dvbLim(i) ? `<button class="btn sec dvbk-more" data-act="dvbMore" style="width:100%;margin-top:8px">➕ احجز جهازاً إضافياً من نفس النوع</button>
      <div class="mut" style="text-align:center;margin-top:4px">الجهاز الإضافي يأخذ ترتيبه حسب وقت حجزه الآن — بعد من حجزوا قبله</div>` : `<div class="mut" style="text-align:center;margin-top:8px">وصلت للحد الأقصى (${i.offer.myLimit || 2} جهاز) في هذا العرض</div>`)
    : !dvbLim(i) ? `<div class="alert bad" style="margin-top:8px">وصلت للحد الأقصى (${i.offer.myLimit || 2} جهاز) في هذا العرض</div>`
    : `<form id="dvbBk" data-again="${mine ? 1 : ''}">${mine ? `<div class="alert" style="margin:8px 0">⏱️ حجز إضافي: يُرتَّب حسب وقت تأكيده الآن، أي بعد حجوزات الأعضاء السابقة لهذا الجهاز.</div>` : ''}
      <div class="dvbk-t">العدد المطلوب</div>
      <div class="dvqty"><button type="button" data-q="-1">−</button><b id="dvbQty">1</b><button type="button" data-q="1">+</button>
        <span class="mut">يمكنك حجز حتى ${dvbLim(i)} ${mine ? 'إضافية' : ''} في هذا العرض</span></div>
      <div class="dvbk-t">${dvbHasInst(i) ? 'اختر طريقة السداد' : 'طريقة السداد'}</div>
      <div class="dvplans">${(i.plans || []).map((p, k) => `<label class="dvpl2"><input type="radio" name="months" value="${p.months}" ${k === 0 ? 'checked' : ''}>
        <div>${p.months > 1 ? `<b>${p.months} شهر</b><span>مقدم ${dvbN(p.down)} ج</span><span>+ ${p.months - 1} قسط × <b>${dvbN(p.inst)}</b> ج</span>` : `<b>💵 نقداً</b><span>دفعة واحدة <b>${dvbN(p.down)}</b> ج — بدون تقسيط</span>`}</div></label>`).join('')}</div>
      <div class="dvterms"><b>📋 قبل تأكيد الحجز، أقرّ بما يلي:</b>${DVB_TERMS.map((t, k) => `<label class="chk"><input type="checkbox" data-term="${k}"> <span>${t}</span></label>`).join('')}</div>
      <div id="ferr"></div><button class="btn dvbk-go" type="submit" disabled>${i.available ? 'تأكيد الحجز' : 'تأكيد التسجيل في قائمة الانتظار'}</button>
      <div class="mut" style="text-align:center;margin-top:6px">الترتيب حسب وقت تأكيد الحجز بالثانية · يمكنك الإلغاء قبل الاستلام</div></form>`}</div>`;
}

// ─── لوحة المسئول والإدارة ───
function dvbKpis(items) {
  const s = k => items.reduce((a, i) => a + Number(i[k] || 0), 0), q = s('quantity');
  return `<div class="dvk"><div><b>${q}</b><small>محجوز باسم المسئولين</small></div><div class="g"><b>${s('confirmed')}</b><small>مؤكد/محوّل</small></div>
    <div class="y"><b>${s('waiting')}</b><small>قائمة انتظار</small></div><div class="r"><b>${Math.max(q - s('booked'), 0)}</b><small>متبقٍ متاح</small></div></div>
    <div class="dvbar"><i style="width:${q ? Math.min(100, Math.round(s('confirmed') * 100 / q)) : 0}%"></i></div>`;
}
// رسائل واتساب جاهزة حسب حالة الطلب (تُفتح في واتساب للمراجعة قبل الإرسال)
const dvbWa = (ph, txt) => { let n = String(ph || '').replace(/\D/g, ''); if (n.startsWith('0')) n = '2' + n; else if (!n.startsWith('20')) n = '20' + n; return esc(`https://wa.me/${n}?text=${encodeURIComponent(txt)}`); };
function dvbWaText(r) {
  const nm = (r.person.full_name || '').split(' ')[0], dev = [r.item.brand, r.item.product, r.item.capacity].filter(Boolean).join(' '), pl = r.item.plan ? dvbPlanTxt(r.item.plan) : '';
  const sig = `\n\nمسئول حجز الأجهزة — ${ORG_COMMITTEE}`, hi = `الأستاذ/ ${nm}، السلام عليكم ورحمة الله.\n`;
  if (r.price_ack === 'pending') return hi + `تم تحديث سعر جهاز ${dev} إلى ${dvbN(r.item.total_price)} ج. برجاء فتح «حجز الأجهزة» في تطبيق النقابة للموافقة أو الاعتذار حتى نكمل إجراءات طلبك.` + sig;
  return hi + ({
    'طلب': `بخصوص حجزك جهاز ${dev} (${pl}) — ترتيبك #${r.rank}.\nبرجاء تأكيد رغبتك في استكمال الطلب بالرد بـ «تأكيد» أو «اعتذار» حتى نرفع الطلبية للشركة.`,
    'مؤكد': `تم تأكيد طلبك لجهاز ${dev} (${pl}) ورفعه للشركة. سنبلغك فور وصول الجهاز وتحديد موعد الاستلام.`,
    'جاهز للاستلام': `جهازك ${dev} وصل وجاهز للاستلام ✅\nبرجاء الحضور لمقر اللجنة النقابية ومعك بطاقة الرقم القومي للتوقيع على كشف التسليم.`,
    'مستلم': `نشكرك على ثقتك؛ تم تسليمك جهاز ${dev}. نتمنى لك استخداماً موفقاً، ولأي ملاحظة نحن في خدمتك.`,
    'انتظار': `طلبك لجهاز ${dev} في قائمة الانتظار برقم ${r.wait_pos || ''}. سنبلغك فور توفر جهاز لك.`,
    'ملغى': `نعتذر، تم إلغاء طلب جهاز ${dev}${r.cancel_reason ? ' — ' + r.cancel_reason : ''}.${['supply', 'price'].includes(r.cancel_kind) ? '\nتحتفظ بأولويتك في العرض القادم.' : ''}`,
  }[r.status] || `بخصوص طلبك لجهاز ${dev}.`) + sig;
}
const dvbWaPrio = x => `الأستاذ/ ${(x.person.full_name || '').split(' ')[0]}، السلام عليكم ورحمة الله.\nلديك أولوية في عرض الأجهزة القادم لأنك لم تحصل على جهاز في العروض السابقة. هل ترغب في حجز جهاز؟ أخبرنا بالنوع المطلوب لنسجله لك قبل فتح الحجز للجميع.\n\nمسئول حجز الأجهزة — ${ORG_COMMITTEE}`;
function dvbReqRow(r) {
  const p = r.person, ph = p.whatsapp || p.phone, act = (to, t, c = '') => `<button class="btn sm ${c}" data-act="dvbAct" data-to="${to}" data-id="${r.id}">${t}</button>`;
  const dlv = `<button class="btn sm gold" data-act="dvbDeliver" data-id="${r.id}">استلم</button>`;
  const acts = (S.dvbOffer.status === 'مرحلة التأكيد' ? (r.status === 'طلب' ? act('مؤكد', '✔ تأكيد') : r.status === 'مؤكد' ? act('جاهز للاستلام', 'جاهز') + dlv : r.status === 'جاهز للاستلام' ? dlv : '') : '')
    + (r.status === 'مستلم' ? `<button class="btn sm sec" data-act="dvbReceipt" data-id="${r.id}">🧾 إيصال</button><button class="btn sm sec" data-act="dvbImei" data-id="${r.id}">${r.imei ? '✏️ IMEI' : '+ IMEI'}</button>` : '')
    + (r.status === 'انتظار' ? `<button class="btn sm" data-act="dvbPromote" data-id="${r.id}">⬆ ترحيل</button>` : '')
    + (r.status === 'مستلم' && S.dvbIsAdmin ? act('ملغى', 'إلغاء / إرجاع', 'sec') : '')
    + (!['ملغى', 'مستلم'].includes(r.status) ? `<button class="btn sm sec" data-act="dvbReprice" data-id="${r.id}">💲 السعر</button>` + act('ملغى', 'إلغاء', 'sec') : '');
  const pa = r.price_ack === 'pending' ? `<div class="dvp py" style="display:inline-block;margin-top:3px">⏳ بانتظار موافقة العضو على السعر: ${dvbN(r.price_prev.total)} ← ${dvbN(r.item.total_price)}</div>`
    : r.item.current_price != null && Number(r.item.current_price) !== Number(r.item.total_price) && !['ملغى', 'مستلم'].includes(r.status) ? `<div class="mut">سعر الطلب ${dvbN(r.item.total_price)} — السعر الحالي للجهاز ${dvbN(r.item.current_price)}</div>` : '';
  return `<div class="dvr ${r.status === 'ملغى' ? 'dvx' : ''} ${r.priority ? 'pri' : ''}"><div class="dvr-k">${r.status === 'ملغى' ? '—' : '#' + r.rank}</div>
    <div class="dvr-b"><div class="dvr-h">${r.priority ? '<span class="dvpr" title="لم يستفد سابقاً">⭐</span>' : ''}<b>${esc(p.full_name)}</b><span class="sp"></span>${dvbPill(r.status, r.wait_pos)}</div>
      <div class="dvr-l"><span class="mono">${esc(p.job_id || '')}</span><button class="cp" data-act="dvbCopy" data-t="${esc(p.job_id || '')}" title="نسخ">📋</button>
        <span class="mut">${esc(p.workplace || '')}${p.job_title ? ' · ' + esc(p.job_title) : ''}</span></div>
      <div class="dvr-l">🕒 ${dvbTs(r.requested_at)} · ${esc(r.item.product)} · <span class="mut">${dvbPlanTxt(r.item.plan)}</span></div>
      <div class="dvr-l">💰 <b>${dvbN(r.item.total_price)}</b></div>${pa}
      ${r.status === 'مستلم' ? `<div class="dvr-l">📦 استلم ${dvbTs(r.delivered_at)}${r.imei ? ` · IMEI <b class="mono" dir="ltr">${esc(r.imei)}</b>` : ''}${r.delivered_by ? ` · سلّمه ${esc(r.delivered_by)}` : ''}</div>` : ''}
      ${r.status === 'جاهز للاستلام' && r.ready_at ? `<div class="mut">جاهز منذ ${dvbTs(r.ready_at)}${r.reminded_at ? ' · أُرسل تذكير' : ''}</div>` : ''}
      ${r.by_officer ? '<div class="mut">سجّله المسئول</div>' : ''}${r.cancel_reason ? `<div class="mut">سبب الإلغاء: ${esc(r.cancel_reason)}</div>` : ''}
      <div class="dvr-f"><div class="dvc">${p.phone ? `<a href="tel:${esc(p.phone)}">📞 <span dir="ltr">${esc(p.phone)}</span></a>` : ''}${ph ? `<a href="${dvbWa(ph, dvbWaText(r))}" target="_blank" rel="noopener" title="رسالة جاهزة حسب حالة الطلب">💬 واتساب</a>` : ''}</div><span class="sp"></span>${acts}</div></div></div>`;
}
function dvbPriorityList() {
  const l = S.dvbPrio || [];
  return `<div class="card"><h2>⭐ أعضاء لم يتمكنوا من الحصول على جهاز سابقاً (${l.length})</h2>
    <div class="alert warn">هؤلاء لهم أولوية العدالة: تواصل معهم <b>قبل نشر العرض</b> — إن طلب أحدهم جهازاً (أو أي جهاز آخر) سجّل الحجز باسمه من «حجز لعضو». هذه القائمة لا تظهر للأعضاء.</div>
    ${l.map(x => `<div class="dvpl"><div style="flex:1"><b>${esc(x.person.full_name)}</b> <span class="mono">${esc(x.person.job_id || '')}</span>
        <div class="mut">${esc(x.person.workplace || '')}${x.last ? ` · آخر طلب: ${esc(x.last.product)} (${esc(x.last.offer)}) ${dvbTs(x.last.requested_at)}` : ''}</div>
        <div class="dvc">${x.person.phone ? `<a href="tel:${esc(x.person.phone)}">📞 <span dir="ltr">${esc(x.person.phone)}</span></a>` : ''}${x.person.whatsapp || x.person.phone ? `<a href="${dvbWa(x.person.whatsapp || x.person.phone, dvbWaPrio(x))}" target="_blank" rel="noopener">💬 واتساب</a>` : ''}</div>
        ${x.contact ? `<div class="mut">آخر تواصل: <b>${esc(x.contact.outcome)}</b>${x.contact.note ? ' — ' + esc(x.contact.note) : ''} · ${dvbTs(x.contact.at)}</div>` : ''}</div>
      <div class="dva2">${x.booked ? '<span class="dvp pg">محجوز له ✓</span>' : `<button class="btn sm" data-act="dvbProxy" data-job="${esc(x.person.job_id || '')}">حجز له</button>`}
        <button class="btn sm sec" data-act="dvbContact" data-pid="${x.person.id}">تسجيل تواصل</button></div></div>`).join('') || '<div class="empty">لا يوجد أعضاء لهم أولوية حالياً</div>'}</div>`;
}
function dvbAdminView() {
  const offers = S.dvbAdm || [], f = S.dvbOffer && offers.find(o => o.id === S.dvbOffer.id);
  if (f) S.dvbOffer = f;
  const tab = S.dvbTab || 'offers';
  const tl = [['offers', '🛒', 'العروض'], ['stock', '📦', 'المخزون'], ['reports', '📊', 'التقارير'], ['prio', '⭐', 'الأولوية', (S.dvbPrio || []).filter(x => !x.booked).length], ['types', '🗂️', 'الأنواع'], ...(S.dvbIsAdmin ? [['limits', '🔢', 'الحدود']] : [])];
  const tabs = `<div class="dvt dvt-main" style="--n:${tl.length > 5 ? 3 : tl.length}">${tl
    .map(([k, i, t, n]) => `<button class="${tab === k ? 'on' : ''}" data-act="dvbTab" data-t="${k}"><i>${i}</i><span>${t}</span>${n ? `<em>${numAr(n)}</em>` : ''}</button>`).join('')}</div>`;
  if (tab === 'prio') return tabs + dvbPriorityList();
  if (tab === 'reports') return tabs + dvbReportsView();
  if (tab === 'stock') return tabs + dvbStockView();
  if (tab === 'types') return tabs + `<div class="card"><h2>🗂️ أنواع الأجهزة<span class="sp"></span><button class="btn sm" data-act="dvbType">+ نوع جديد</button></h2>
      ${(S.dvbTypes || []).map(t => `<div class="kv"><span>${t.icon} <b>${esc(t.name)}</b><div class="mut">المواصفات: ${(t.spec_fields || []).map(esc).join('، ')}</div></span><button class="btn sm sec" data-act="dvbType" data-code="${t.code}">تعديل</button></div>`).join('')}</div>`;
  if (tab === 'limits') return tabs + `<div class="card"><h2>🔢 رفع الحد الأقصى لعضو (الإدارة فقط)</h2><div class="mut">الحد الافتراضي جهازان لكل عضو في العرض الواحد.</div>
      <form id="dvbLim" class="row" style="margin-top:8px"><input class="input" name="jobId" placeholder="الرقم الوظيفي" required style="flex:1"><input class="input" name="max" inputmode="numeric" placeholder="الحد" style="width:70px" required>
        <input class="input" name="reason" placeholder="السبب" style="flex:2"><button class="btn">حفظ</button></form>
      ${(S.dvbLimits || []).map(l => `<div class="kv"><span><b>${esc(l.full_name)}</b> <span class="mono">${esc(l.job_id)}</span><div class="mut">${esc(l.reason || '')}</div></span><b>${l.max} أجهزة</b></div>`).join('')}</div>`;
  return tabs + `<div class="card"><button class="btn" data-act="dvbOffer">+ عرض جديد</button></div>
    ${offers.map(o => `<div class="card dvoa ${f && f.id === o.id ? 'sel' : ''}"><h2>🛒 ${esc(o.title)}<span class="sp"></span><span class="dvs ${o.status === 'مفتوح للحجز' ? 'ok' : o.status === 'مرحلة التأكيد' ? 'y' : ''}">${esc(o.status)}</span></h2>
      <div class="mut">${o.code ? `<bdi>${esc(o.code)}</bdi> · ` : ''}${numAr(o.items.length)} جهاز${o.close_at ? ` · غلق الحجز <bdi>${dvbTs(o.close_at)}</bdi>` : ''}</div>
      ${dvbFlowHTML(o)}${dvbKpis(o.items)}
      <div class="row" style="margin-top:8px;flex-wrap:wrap"><button class="btn sm" data-act="dvbOpen" data-id="${o.id}">الطلبات والأجهزة</button>
        <button class="btn sm sec" data-act="dvbOffer" data-id="${o.id}">تعديل</button>
        <button class="btn sm sec" data-act="dvbPriceLog" data-id="${o.id}">سجل الأسعار</button>
        ${o.status === 'مسودة' ? `<button class="btn sm gold" data-act="dvbStatus" data-s="مفتوح للحجز" data-id="${o.id}">نشر وفتح الحجز</button>` : ''}
        ${o.status === 'مفتوح للحجز' ? `<button class="btn sm gold" data-act="dvbStatus" data-s="مرحلة التأكيد" data-id="${o.id}">غلق الحجز وبدء التأكيد</button>` : ''}
        ${o.status === 'مرحلة التأكيد' ? `<button class="btn sm sec" data-act="dvbOfferDoc" data-k="calls" data-id="${o.id}">📞 كشف الاتصالات</button><button class="btn sm sec" data-act="dvbOfferDoc" data-k="vendor" data-id="${o.id}">🏭 طلبية الشركة</button><button class="btn sm sec" data-act="dvbOfferDoc" data-k="delivery" data-id="${o.id}">✍️ كشف التسليم</button><button class="btn sm sec" data-act="dvbStatus" data-s="منتهٍ" data-id="${o.id}">إقفال العرض</button>` : ''}
        ${o.status === 'منتهٍ' ? `<button class="btn sm sec" data-act="dvbOfferDoc" data-k="summary" data-id="${o.id}">📊 التقرير الختامي</button>` : ''}</div></div>`).join('')}
    ${f ? dvbOfferDetail(f) : ''}`;
}
function dvbRepRows() {
  const F = S.dvbRF || {}, q = (F.q || '').trim();
  return (S.dvbRep || []).filter(r => (!F.item || r.item.product === F.item) && (!F.st || r.status === F.st) && (!F.wp || r.person.workplace === F.wp)
    && (!F.pri || r.priority) && (!F.pa || r.price_ack === 'pending') && (!q || (r.person.full_name + ' ' + r.person.job_id).includes(q)));
}
function dvbStockView() {
  const F = S.dvbSF || {}, offers = (S.dvbAdm || []).filter(o => F.offer ? o.id === F.offer : o.status !== 'منتهٍ');
  const rows = offers.flatMap(o => o.items.map(i => ({ ...i, o }))).filter(i => (!F.type || i.type_code === F.type) && (!F.q || [i.brand, i.product, i.model].join(' ').toLowerCase().includes(F.q.toLowerCase())));
  const left = i => Math.max(0, i.quantity - i.booked), tot = k => rows.reduce((a, i) => a + Number(typeof k === 'function' ? k(i) : i[k] || 0), 0);
  const low = rows.filter(i => i.active !== false && left(i) === 0);
  return `<div class="card"><h2>📦 مخزون الأجهزة<span class="sp"></span>${offers.length === 1 || F.offer ? `<button class="btn sm" data-act="dvbItem" data-offer="${(offers[0] || {}).id || ''}">+ إدخال جهاز</button>` : ''}</h2>
    <div class="mut">الكمية = ما حجزه المسئولون باسمهم على نظام الشركة. المتبقي = الكمية − المحجوز للأعضاء.</div>
    <div class="dvrep-f" style="margin-top:8px"><select class="input" data-dvsf="offer"><option value="">العروض الجارية</option>${(S.dvbAdm || []).map(o => `<option value="${o.id}" ${F.offer === o.id ? 'selected' : ''}>${esc(o.title)} — ${esc(o.status)}</option>`).join('')}</select>
      <select class="input" data-dvsf="type"><option value="">كل الأنواع</option>${(S.dvbTypes || []).map(t => `<option value="${t.code}" ${F.type === t.code ? 'selected' : ''}>${t.icon} ${esc(t.name)}</option>`).join('')}</select>
      <input class="input" data-dvsf="q" placeholder="🔍 بحث" value="${esc(F.q || '')}"></div>
    <div class="dvk" style="grid-template-columns:repeat(5,1fr)"><div><b>${rows.length}</b><small>صنف</small></div><div><b>${tot('quantity')}</b><small>الكمية</small></div><div class="g"><b>${tot('booked')}</b><small>محجوز</small></div><div class="y"><b>${tot('waiting')}</b><small>انتظار</small></div><div class="r"><b>${tot(left)}</b><small>متبقٍ</small></div></div>
    ${low.length ? `<div class="alert warn" style="margin-top:8px">⚠️ نفدت كمية ${low.length} صنف: ${low.map(i => esc(i.product)).join('، ')} — زِد الكمية إن حجزت الشركة أجهزة إضافية (يُصعَّد المنتظرون تلقائياً)</div>` : ''}</div>
  ${offers.length ? '' : '<div class="card empty">لا توجد عروض — أنشئ عرضاً من تبويب العروض</div>'}
  ${offers.map(o => { const its = rows.filter(i => i.o.id === o.id); return `<div class="card"><h2>🛒 ${esc(o.title)}<span class="sp"></span><span class="dvs ${o.status === 'مفتوح للحجز' ? 'ok' : ''}">${esc(o.status)}</span> <button class="btn sm" data-act="dvbItem" data-offer="${o.id}">+ جهاز</button></h2>
    ${its.map(i => { const l = left(i), pct = i.quantity ? Math.min(100, Math.round(i.booked * 100 / i.quantity)) : 0; return `<div class="dvst ${i.active === false ? 'dvx' : ''}">
      <div class="dvst-im">${dvbImg(i)}</div>
      <div class="dvst-b"><div class="dvr-h"><small class="mut">${esc(i.brand || '')}</small><span class="sp"></span>${i.active === false ? '<span class="dvp">مخفي</span>' : ''}<span class="dvp ${l ? 'pg' : 'pr'}">${l ? 'متبقٍ ' + l : 'نفد'}</span></div>
        <b>${esc([i.product, i.model].filter(Boolean).join(' '))}</b> <small class="mut">${esc(i.capacity || '')}</small>
        <div class="dvst-m"><b>${dvbN(i.total_price)}</b> ج · ${(i.plansCalc || []).map(dvbPlanShort).join(' / ')}</div>
        <div class="dvbar"><i style="width:${pct}%;background:${pct >= 100 ? '#c0392b' : '#22a06b'}"></i></div>
        <div class="dvst-n"><span>محجوز <b>${i.booked}</b></span><span>مؤكد <b>${i.confirmed}</b></span><span>مستلم <b>${i.delivered}</b></span><span>انتظار <b>${i.waiting}</b></span></div>
        <div class="dvr-f"><div class="dvqty"><button data-act="dvbQty" data-id="${i.id}" data-d="-1" ${i.quantity <= i.booked ? 'disabled' : ''}>−</button><b>${i.quantity}</b><button data-act="dvbQty" data-id="${i.id}" data-d="1">+</button></div>
          <button class="btn sm sec" data-act="dvbQtySet" data-id="${i.id}" data-q="${i.quantity}">تحديد</button><span class="sp"></span>
          <button class="btn sm sec" data-act="dvbItem" data-offer="${o.id}" data-id="${i.id}" data-copy="1" title="نسخ كصنف جديد">⧉</button>
          <button class="btn sm sec" data-act="dvbItem" data-offer="${o.id}" data-id="${i.id}">تعديل</button></div></div></div>`; }).join('') || '<div class="empty">لا أجهزة — اضغط «+ جهاز»</div>'}</div>`; }).join('')}`;
}
function dvbOfferDetail(f) {
  const it = S.dvbItem, rq0 = (S.dvbReqs || []).filter(r => !it || r.item_id === it), rs = S.dvbReqSt || '';
  const reqs = rq0.filter(r => !rs || (rs === 'سعر' ? r.price_ack === 'pending' : r.status === rs));
  const stc = [['', 'الكل', rq0.length], ['طلب', 'ينتظر التأكيد'], ['مؤكد', 'مؤكد'], ['جاهز للاستلام', 'جاهز'], ['مستلم', 'مستلم'], ['انتظار', 'انتظار'], ['ملغى', 'ملغى'], ['سعر', 'موافقة سعر', rq0.filter(r => r.price_ack === 'pending').length]]
    .map(([k, t, n]) => [k, t, n ?? rq0.filter(r => r.status === k).length]).filter(x => !x[0] || x[2] || x[0] === rs);
  const prioNotBooked = (S.dvbPrio || []).filter(x => !x.booked).length;
  return `<div class="card"><h2>📦 أجهزة العرض: ${esc(f.title)}<span class="sp"></span><button class="btn sm" data-act="dvbItem" data-offer="${f.id}">+ جهاز</button></h2>
    <div class="mut" style="margin:-4px 0 8px">الترحيل من الانتظار: <b>${f.auto_escalate === false ? '✋ يدوي بيد المسئول' : '⚡ تلقائي'}</b> — يُغيَّر من «تعديل العرض».</div>
    ${f.status === 'مسودة' && prioNotBooked ? `<div class="alert warn">⭐ يوجد ${prioNotBooked} عضو لم يستفد سابقاً ويحق له الأولوية — تواصل معهم قبل النشر <button class="btn sm" data-act="dvbTab" data-t="prio">عرض القائمة</button></div>` : ''}
    ${f.items.map(i => `<div class="dvr ${i.active ? '' : 'dvx'}"><div class="dvr-k">${dvbIcon(i.type_code)}</div><div class="dvr-b">
      <div class="dvr-h"><b>${esc([i.brand, i.product, i.model].filter(Boolean).join(' '))}</b><span class="sp"></span><b>${dvbN(i.total_price)}</b></div>
      <div class="mut">${esc(i.capacity || '')}${i.active === false ? ' · مخفي' : ''}</div>
      ${(i.plansCalc || []).map(p => `<div class="mut">• ${dvbPlanTxt(p)}</div>`).join('')}
      <div class="dvk sm"><div><b>${i.quantity}</b><small>الكمية</small></div><div><b>${i.booked}</b><small>محجوز</small></div><div class="g"><b>${i.confirmed}</b><small>مؤكد</small></div><div class="y"><b>${i.waiting}</b><small>انتظار</small></div></div>
      <div class="dvr-f"><span class="sp"></span><button class="btn sm sec" data-act="dvbItem" data-offer="${f.id}" data-id="${i.id}">تعديل</button></div></div></div>`).join('') || '<div class="empty">أضف أجهزة العرض</div>'}</div>
  <div class="card"><h2>📋 الطلبات بالترتيب الزمني (${reqs.length})<span class="sp"></span><button class="btn sm" data-act="dvbProxy">+ حجز لعضو</button></h2>
    <div class="dvt sm"><button class="${!it ? 'on' : ''}" data-act="dvbItemF" data-id="">الكل</button>${f.items.map(i => `<button class="${it === i.id ? 'on' : ''}" data-act="dvbItemF" data-id="${i.id}">${dvbIcon(i.type_code)} ${esc(i.product)}</button>`).join('')}</div>
    <div class="dvsc">${stc.map(([k, t, n]) => `<button class="${rs === k ? 'on' : ''}" data-act="dvbReqSt" data-s="${k}">${t} <b>${numAr(n)}</b></button>`).join('')}</div>
    ${f.status === 'مفتوح للحجز' ? '<div class="alert">الحجز مفتوح — التأكيد والاستلام يبدأ بعد «غلق الحجز وبدء التأكيد».</div>' : ''}
    ${reqs.map(dvbReqRow).join('') || '<div class="empty">لا طلبات بعد</div>'}
    <div class="mut" style="margin-top:6px">⭐ = لم يستفد في عرض سابق (يظهر لكم فقط) · 📋 نسخ الرقم الوظيفي لإدخاله على نظام الشركة · ${f.auto_escalate === false ? 'الترحيل من الانتظار يدوي بزر «⬆ ترحيل»' : 'الإلغاء يرحّل أول المنتظرين تلقائياً ويُبلغه'}</div></div>`;
}
function dvbOfferForm(o) {
  o = o || {}; const pad = n => String(n).padStart(2, '0');
  const dt = v => { if (!v) return ['', '']; const d = new Date(v); return [`${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`, `${pad(d.getHours())}:${pad(Math.floor(d.getMinutes() / 30) * 30)}`]; };
  const slots = [...Array(48)].map((_, k) => { const h = Math.floor(k / 2), m = k % 2 ? 30 : 0, h12 = h % 12 || 12;
    return [`${pad(h)}:${pad(m)}`, `${h12}:${pad(m)} ${h < 12 ? 'صباحاً' : 'مساءً'}`]; });
  const tsel = (n, v, def) => `<select class="input dvof-t" name="${n}">${slots.map(([k, l]) => `<option value="${k}" ${(v || def) === k ? 'selected' : ''}>${l}</option>`).join('')}</select>`;
  const [od, ot] = dt(o.open_at), [cd, ct] = dt(o.close_at);
  return `<div class="dvof-hd"><span>${o.id ? '✏️' : '🛍️'}</span><div><h3>${o.id ? 'تعديل العرض' : 'عرض أجهزة جديد'}</h3><small>${o.id ? esc(o.code || '') + (o.status ? ' · ' + esc(o.status) : '') : 'حدّد العنوان وفترة الحجز ثم أضف الأجهزة'}</small></div></div>
  <form id="dvbOf" class="dvof">
    <div class="dvof-s"><div class="dvof-l">📝 بيانات العرض</div>
      <label class="f"><span>عنوان العرض *</span><input class="input" name="title" value="${esc(o.title || '')}" required placeholder="مثال: عرض موبايلات ديسمبر 2026"></label></div>
    <div class="dvof-s"><div class="dvof-l">🗓️ فترة الحجز</div>
      <div class="dvof-g">
        <div class="dvof-c"><b>▶ بداية الحجز</b><input class="input" type="date" name="open_d" value="${od}">${tsel('open_t', ot, '09:00')}</div>
        <div class="dvof-c"><b>⏹ نهاية الحجز</b><input class="input" type="date" name="close_d" value="${cd}">${tsel('close_t', ct, '15:00')}</div></div>
      <div class="dvof-q"><span class="mut">مدة سريعة:</span>${[[3, '3 أيام'], [7, 'أسبوع'], [14, 'أسبوعان'], [30, 'شهر']].map(([n, l]) => `<button type="button" data-dur="${n}">${l}</button>`).join('')}</div>
      <label class="dvof-sw" style="margin-top:10px"><input type="checkbox" name="until_stock" ${o.until_stock ? 'checked' : ''}><i></i><span><b>📦 الحجز حتى نفاد المخزون</b><small>يتوقف حجز كل جهاز تلقائياً عند اكتمال كميته (بدون قائمة انتظار)، ويظهر للعضو «انتهى الحجز». تاريخ النهاية يصبح اختيارياً.</small></span></label>
      <div class="dvof-sum" id="dvofSum"></div></div>
    <div class="dvof-s"><div class="dvof-l">⚙️ الإعدادات</div>
      <label class="dvof-sw"><input type="checkbox" name="auto_escalate" ${o.auto_escalate === false ? '' : 'checked'}><i></i><span><b>ترحيل تلقائي من قائمة الانتظار</b><small>عند إلغاء طلب يُرحَّل أول المنتظرين فوراً. ألغِ التحديد ليكون الترحيل يدوياً بيد المسئول.</small></span></label></div>
    <div class="dvof-s"><div class="dvof-l">📋 تفاصيل وشروط العرض <small class="mut">(تظهر للأعضاء)</small></div>
      <textarea class="input" name="notes" rows="3" placeholder="مثال: الاستلام من مقر المنطقة بعد التأكيد · التقسيط بالاستقطاع عبر الشركة">${esc(o.notes || '')}</textarea></div>
    <div id="ferr"></div><div class="acts"><button class="btn" type="submit">💾 حفظ العرض</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`;
}
function dvbOfferBind(f) {
  const pad = n => String(n).padStart(2, '0'), iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const at = k => { const d = f.elements[k + '_d'].value; return d ? new Date(d + 'T' + f.elements[k + '_t'].value) : null; };
  const sum = () => { const a = at('open'), b = at('close'), el = f.querySelector('#dvofSum'), fm = d => ymd(d) + ' ' + hm12(d);
    const us = f.elements.until_stock && f.elements.until_stock.checked, ust = us ? '<div class="dvof-d">📦 يتوقف حجز كل جهاز تلقائياً عند نفاد كميته</div>' : '';
    if (!a && !b) return el.innerHTML = (us ? '' : '<span class="mut">بدون تحديد: يُفتح ويُغلق الحجز يدوياً من لوحة العرض.</span>') + ust;
    if (a && b && b <= a) return el.innerHTML = '<span class="bad">⚠️ نهاية الحجز يجب أن تكون بعد بدايته</span>';
    const h = a && b ? (b - a) / 36e5 : 0;
    el.innerHTML = (a ? `<div>يبدأ <b>${fm(a)}</b></div>` : '') + (b ? `<div>ينتهي <b>${fm(b)}</b></div>` : '') + (h ? `<div class="dvof-d">⏱️ مدة الحجز ${h >= 24 ? Math.floor(h / 24) + ' يوم' + (h % 24 ? ' و' + Math.round(h % 24) + ' ساعة' : '') : Math.round(h) + ' ساعة'}</div>` : '') + ust; };
  f.addEventListener('change', sum); f.addEventListener('input', sum);
  f.querySelectorAll('[data-dur]').forEach(b => b.onclick = () => { let a = at('open'); if (!a) { a = new Date(); f.elements.open_d.value = iso(a); f.elements.open_t.value = pad(a.getHours() + (a.getMinutes() > 30 ? 1 : 0)) + ':00'; a = at('open'); }
    const e = new Date(a.getTime() + b.dataset.dur * 864e5); f.elements.close_d.value = iso(e); f.elements.close_t.value = f.elements.open_t.value; sum(); });
  sum();
  return () => { const a = at('open'), b = at('close'); if (a && b && b <= a) throw new Error('نهاية الحجز يجب أن تكون بعد بدايته');
    return { open_at: a ? a.toISOString() : '', close_at: b ? b.toISOString() : '' }; };
}
function dvbItemForm(i, offerId) {
  i = i || { type_code: 'mobile', plans: [{ months: 12 }], specs: {} };
  const types = S.dvbTypes || [], t = types.find(x => x.code === i.type_code) || types[0] || { spec_fields: [] };
  const plans = (i.plans || []).map(p => `${p.months}${p.down ? ' | ' + p.down : ''}`).join('\n');
  const off = (S.dvbAdm || []).find(o => o.id === offerId);
  return `<h3>${i.id ? 'تعديل جهاز' : '➕ إدخال جهاز للمخزون'}</h3><form id="dvbIf" class="dvif" data-offer="${offerId}" data-id="${i.id || ''}">
   <div class="dvif-main">
    <div class="dvif-s"><div class="dvif-h"><span>1</span> بيانات الجهاز ${off ? `<small class="mut">· ${esc(off.title)}</small>` : ''}</div>
      <div class="dvtypes">${types.map(x => `<label><input type="radio" name="type_code" value="${x.code}" ${x.code === i.type_code ? 'checked' : ''}><span>${x.icon}<small>${esc(x.name.split(' ')[0])}</small></span></label>`).join('')}</div>
      <div class="grid2"><label class="f"><span>الشركة المصنعة</span>${dvbCombo('name="brand"', 'brand', i.type_code, i.brand)}</label>
        <label class="f"><span>اسم المنتج *</span>${dvbCombo('name="product"', 'product', i.brand, i.product)}</label></div>
      <div class="grid2"><label class="f"><span>الطراز / الموديل</span>${dvbCombo('name="model"', 'model', i.product, i.model)}</label>
        <label class="f"><span>السعة</span>${dvbCombo('name="capacity"', 'capacity', i.type_code, i.capacity)}</label></div></div>
    <div class="dvif-s"><div class="dvif-h"><span>2</span> المواصفات <small class="mut">(حسب النوع — اترك الفارغ)</small></div><div class="grid2" id="dvbSpecs">${dvbSpecInputs(t, i.specs)}</div></div>
    <div class="dvif-s"><div class="dvif-h"><span>3</span> السعر وخطط التقسيط</div>
      <div class="grid2"><label class="f"><span>قيمة الجهاز كاملة *</span><input class="input" name="total_price" inputmode="decimal" value="${esc(i.total_price ?? '')}" required></label>
        <label class="f"><span>الكمية المحجوزة باسم المسئولين</span><input class="input" name="quantity" inputmode="numeric" value="${esc(i.quantity ?? '')}"></label></div>
      <div class="dvpay"><label><input type="radio" name="paymode" value="inst" ${!i.id || (i.plans || []).some(p => p.months > 1) ? 'checked' : ''}><span>📆 بالتقسيط</span></label><label><input type="radio" name="paymode" value="cash" ${i.id && !(i.plans || []).some(p => p.months > 1) ? 'checked' : ''}><span>💵 نقداً فقط</span></label></div>
      <div class="dvinst"><div class="dvplh"><span>مدة التقسيط</span><span>المقدم (ج)</span><span>القسط الشهري</span><span></span></div>
        <div id="dvbPlans">${((i.plans || []).filter(p => p.months > 1).length ? i.plans.filter(p => p.months > 1) : [{ months: 12 }]).map(dvbPlanRow).join('')}</div>
        <button type="button" class="btn sm sec" data-addplan>+ إضافة خطة</button>
        <div class="mut" style="margin:6px 0">المقدم يُحتسب قسطاً من ضمن المدة: القسط = (القيمة − المقدم) ÷ (الشهور − 1). اترك المقدم فارغاً لأقساط متساوية.</div></div>
      <div id="dvbCalc" class="dvcalc"></div>
      ${i.id ? `<fieldset class="dvsp" id="dvbApply" hidden><legend>💲 تغيّر السعر — طبّق السعر الجديد على:</legend>
        <label class="chk"><input type="radio" name="applyTo" value="new" checked> الطلبات الجديدة فقط (الطلبات القائمة تحتفظ بسعرها)</label>
        <label class="chk"><input type="radio" name="applyTo" value="open"> كل الطلبات غير المستلمة — الزيادة تحتاج موافقة كل عضو، والتخفيض يُطبَّق تلقائياً</label>
        <input class="input" name="priceNote" placeholder="سبب التغيير (يصل للأعضاء)"></fieldset>` : ''}</div>
    <div class="dvif-s"><div class="dvif-h"><span>4</span> العرض للأعضاء</div>
      <label class="f"><span>رابط صورة المنتج</span><input class="input" name="image_url" value="${esc(i.image_url || '')}" dir="ltr" placeholder="https://…"></label>
      <label class="f"><span>ملاحظة تظهر للعضو</span><input class="input" name="notes" value="${esc(i.notes || '')}" placeholder="مثال: الضمان من الشركة لمدة عام"></label>
      ${i.id ? `<label class="chk"><input type="checkbox" name="active" ${i.active !== false ? 'checked' : ''}> ظاهر للأعضاء</label>` : ''}</div>
   </div>
   <div class="dvif-pv"><div class="dvif-h">👁️ معاينة كما يراها العضو</div><div id="dvbPv"></div></div>
   <div id="ferr"></div><div class="acts"><button class="btn" type="submit">💾 حفظ في المخزون</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`;
}
const DVB_MONTHS = [3, 4, 5, 6, 8, 9, 10, 12, 15, 18, 20, 24, 30, 36, 48];
const dvbPlanRow = p => `<div class="dvplr"><select class="input" data-pm>${DVB_MONTHS.map(m => `<option value="${m}" ${m === +p.months ? 'selected' : ''}>${m} شهر</option>`).join('')}</select>
  <input class="input" data-pd inputmode="decimal" placeholder="بدون" value="${p.down ?? ''}"><b data-pi>—</b><button type="button" class="dvplx" data-rmplan title="حذف">✕</button></div>`;
// قائمة منسدلة مرنة: اختيار من الكتالوج أو «➕ إضافة جديد» — القيمة الجديدة تُحفظ في الكتالوج عند حفظ الجهاز
const dvbCbOpts = (kind, parent, val) => { const l = (S.dvbCat || []).filter(c => c.k === kind && c.p === (parent || '')).map(c => c.v);
  if (val && !l.includes(val)) l.unshift(val);
  return `<option value="">— اختر —</option>${l.map(v => `<option ${v === val ? 'selected' : ''}>${esc(v)}</option>`).join('')}<option value="__new">➕ إضافة جديد…</option>`; };
const dvbCombo = (attr, kind, parent, val) => `<div class="dvcb" data-k="${esc(kind)}"><select class="input">${dvbCbOpts(kind, parent, val || '')}</select>
  <input class="input dvcb-n" hidden placeholder="اكتب القيمة الجديدة"><input type="hidden" ${attr} value="${esc(val || '')}"></div>`;
const dvbSpecInputs = (t, sp) => (t.spec_fields || []).map(k => `<label class="f"><span>${esc(k)}</span>${dvbCombo(`data-spec="${esc(k)}"`, 'spec:' + k, t.code, (sp || {})[k] || '')}</label>`).join('');
const dvbParsePlans = s => String(s || '').split('\n').map(l => l.split('|').map(x => x.trim())).filter(x => +x[0] > 0).map(x => ({ months: +x[0], down: x[1] ? +x[1] : '' }));
function dvbCalc(total, plans) {
  return plans.map(p => { const d = p.down === '' ? total / p.months : p.down, inst = p.months > 1 ? (total - d) / (p.months - 1) : 0;
    return p.months <= 1 ? `<div>💵 نقداً: دفعة واحدة <b>${dvbN(total)}</b></div>` : `<div>${p.months} شهر: مقدم <b>${dvbN(d)}</b> + ${p.months - 1} قسط × <b>${dvbN(inst)}</b></div>`; }).join('');
}

function bindDvb(app, on) {
  // بعد إجراء على طلب: تحديث الصف محلياً فوراً بنفس الموضع، ثم مزامنة هادئة للأعداد والترتيب
  const refresh = async x => {
    const rq = x && x.request, l = S.dvbReqs || [], k = rq ? l.findIndex(z => z.id === rq.id) : -1;
    if (k >= 0 && location.hash.startsWith('#/dvbadmin')) { l[k] = { ...l[k], ...rq, person: rq.person || l[k].person }; S.dvbNoFetch = true;
      try { await softRender(); } finally { S.dvbNoFetch = false; } }
    return softRender(); };
  const reload = async () => { softRender(); };
  const repaint = async () => { S.dvbNoFetch = true; try { await softRender(); } finally { S.dvbNoFetch = false; } };
  const run = async (b, action, extra, msg) => { const r = await busy(b, () => call(action, extra)); if (!r.success) { toast(r.message, true); return false; } toast(msg); refresh(r); return true; };
  const grid = () => { const g = $('#dvbGrid'); if (g) { g.innerHTML = dvbGridHTML(); cards(); } };
  S.dvbF = S.dvbF || {};
  const q = $('#dvbQ'); if (q) q.oninput = () => { S.dvbF.q = q.value; grid(); };
  const so = $('#dvbSort'); if (so) so.onchange = () => { S.dvbF.sort = so.value; grid(); };
  const av = $('#dvbAv'); if (av) av.onchange = () => { S.dvbF.av = av.checked; grid(); };
  app.querySelectorAll('[data-dvf]').forEach(b => b.onclick = () => { S.dvbF[b.dataset.dvf] = b.dataset.v;
    app.querySelectorAll('[data-dvf]').forEach(x => x.classList.toggle('on', x === b)); grid(); });
  const view = c => {
    const i = dvbAllItems().find(x => x.id === c.dataset.id); if (!i) return;
    openModal(dvbBookingHTML(i), m => { const nb = m.querySelector('[data-act=dvbNtf]');
      if (nb) nb.onclick = async () => { const on = !!nb.dataset.on, r = await busy(nb, () => call('DVB_NOTIFY_ME', { itemId: i.id, off: !on }));
        if (!r.success) return toast(r.message, true); i.notifyMe = on; const src = dvbAllItems().find(x => x.id === i.id); if (src) (i.offer.items.find(x => x.id === i.id) || {}).notifyMe = on;
        toast(on ? 'تم — سيصلك إشعار عند عرض هذا الجهاز من جديد 🔔' : 'تم إلغاء التنبيه'); closeModal(); view(c); };
      const mb = m.querySelector('[data-act=dvbMore]'); if (mb) mb.onclick = () => { S.dvbMore = true; closeModal(); view(c); };
      const f = m.querySelector('#dvbBk'); if (!f) return;
      const qb = f.querySelector('#dvbQty'), mx = dvbLim(i);
      f.querySelectorAll('[data-q]').forEach(b => b.onclick = () => { qb.textContent = Math.min(mx, Math.max(1, +qb.textContent + +b.dataset.q)); });
      const go = f.querySelector('.dvbk-go'), terms = [...f.querySelectorAll('[data-term]')];
      terms.forEach(t => t.onchange = () => { go.disabled = !terms.every(x => x.checked); });
      f.onsubmit = async ev => { ev.preventDefault(); if (!terms.every(x => x.checked)) return;
        const qty = +f.querySelector('#dvbQty').textContent || 1;
        const r = await busy(go, () => call('DVB_REQUEST', { itemId: i.id, months: f.querySelector('[name=months]:checked').value, agree: true, qty, again: !!f.dataset.again }));
        if (!r.success) return m.querySelector('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`;
        const rs = r.requests && r.requests.length ? r.requests : [r.request], ranks = rs.map(x => '#' + x.rank).join('، ');
        S.dvbMore = false; closeModal(); toast(rs.some(x => x.status === 'انتظار') ? `تم تسجيل ${rs.length > 1 ? rs.length + ' أجهزة' : 'طلبك'} — ترتيبك ${ranks} (يشمل قائمة انتظار)` : `تم تأكيد حجز ${rs.length > 1 ? rs.length + ' أجهزة' : 'جهازك'} ✓ — ترتيبك ${ranks}`); softRender(); }; }, 'dvbm');};
  S.dvbMore = false;
  const cards = () => app.querySelectorAll('[data-act=dvbView]').forEach(c => c.onclick = () => view(c)); cards();
  app.querySelectorAll('form[data-dvbreq]').forEach(f => f.onsubmit = async e => { e.preventDefault();
    const b = f.querySelector('button'), r = await busy(b, () => call('DVB_REQUEST', { itemId: f.dataset.dvbreq, ...formData(f) }));
    if (!r.success) return toast(r.message, true);
    toast(r.request.status === 'انتظار' ? `تم تسجيلك في قائمة الانتظار — ترتيبك #${r.request.rank}` : `تم تسجيل طلبك ✓ — ترتيبك #${r.request.rank}`); softRender(); });
  on('dvbCancel', async b => { if (await uiConfirm({ title: 'إلغاء طلب الجهاز', msg: 'هل تريد إلغاء طلبك؟ سيُعطى مكانك لمن يليك في الترتيب.', tone: 'bad', okText: 'إلغاء الطلب' }))
    run(b, 'DVB_CANCEL_MY', { id: b.dataset.id }, 'تم الإلغاء'); });
  on('dvbTab', b => { S.dvbTab = b.dataset.t; render(); });
  on('dvbOpen', b => { S.dvbOffer = { id: b.dataset.id }; S.dvbItem = null; S.dvbReqSt = ''; render(); });
  const reqOf = id => (S.dvbReqs || []).find(x => x.id === id);
  on('dvbDeliver', b => { const r = reqOf(b.dataset.id); if (!r) return;
    openModal(`<h3>📦 تسليم الجهاز</h3><form><div class="dpx-sum"><b>${esc(r.person.full_name)}</b> <span class="mut">(${esc(r.person.job_id || '')})</span><div>📱 ${dvbName(r.item)} ${esc(r.item.capacity || '')}</div><div>💳 ${r.item.plan ? dvbPlanTxt(r.item.plan) : ''}</div></div>
      <label class="f"><span>IMEI / الرقم التسلسلي <small class="mut">(اختياري)</small></span><input class="input mono" name="imei" dir="ltr" inputmode="text" maxlength="20" placeholder="مثال: 356789104512345" autocomplete="off"></label>
      <label class="f"><span>ملاحظة الاستلام <small class="mut">(اختياري)</small></span><input class="input" name="note" placeholder="مثال: استلمه بنفسه ومعه البطاقة"></label>
      <label class="chk"><input type="checkbox" name="print" checked> طباعة إيصال الاستلام بعد التسجيل</label>
      <div id="ferr"></div><div class="acts"><button class="btn gold" type="submit">تأكيد التسليم</button><button class="btn sec" type="button" data-close>رجوع</button></div></form>`, m => {
      const fm = m.querySelector('form');
      fm.onsubmit = async e => { e.preventDefault(); const imei = toEnDigits(fm.imei.value.trim()).replace(/\s+/g, '');
        const x = await busy(fm.querySelector('[type=submit]'), () => call('DVB_ACT', { id: r.id, to: 'مستلم', imei, note: fm.note.value.trim() }));
        if (!x.success) return m.querySelector('#ferr').innerHTML = `<div class="alert bad">${esc(x.message)}</div>`;
        const pr = fm.print.checked; closeModal(); toast('تم التسليم ✓ — أُرسل إشعار للعضو');
        if (pr && x.request) { const rr = { ...r, ...x.request, person: x.request.person || r.person }; printDoc(dvbReceiptHTML(rr), { landscape: false }); }
        refresh(x); }; }); });
  on('dvbImei', async b => { const r = reqOf(b.dataset.id); if (!r) return;
    const v = await uiPrompt({ title: 'IMEI / الرقم التسلسلي', msg: `${r.person.full_name} — ${r.item.product}. اتركه فارغاً لحذفه.`, label: 'IMEI', value: r.imei || '', okText: 'حفظ', required: false });
    if (v == null) return; const x = await busy(b, () => call('DVB_SET_IMEI', { id: r.id, imei: toEnDigits(String(v).trim()).replace(/\s+/g, '') }));
    if (!x.success) return toast(x.message, true); toast('تم الحفظ ✓'); refresh(x); });
  on('dvbReceipt', b => { const r = reqOf(b.dataset.id); if (r) printDoc(dvbReceiptHTML(r), { landscape: false }); });
  on('dvbReqSt', b => { S.dvbReqSt = b.dataset.s || ''; repaint(); });
  on('dvbItemF', b => { S.dvbItem = b.dataset.id || null; repaint(); });
  on('dvbCopy', async b => { try { await navigator.clipboard.writeText(b.dataset.t); toast('نُسخ ' + b.dataset.t); } catch (_) { prompt('الرقم الوظيفي:', b.dataset.t); } });
  on('dvbStatus', async b => {
    const s = b.dataset.s, msg = s === 'مفتوح للحجز' ? 'سيظهر العرض للأعضاء ويبدأ الحجز. هل تواصلت مع أعضاء الأولوية؟' : s === 'مرحلة التأكيد' ? 'سيُغلق الحجز أمام الأعضاء وتبدأ مرحلة التأكيد.' : 'إنهاء العرض نهائياً؟ المنتظرون سيُدرجون في قائمة الأولوية للعرض التالي.';
    if (await uiConfirm({ title: s, msg, okText: 'تأكيد' })) run(b, 'DVB_SET_STATUS', { offerId: b.dataset.id, status: s }, 'تم ✓'); });
  on('dvbAct', b => { if (b.dataset.to !== 'ملغى') return run(b, 'DVB_ACT', { id: b.dataset.id, to: b.dataset.to }, 'تم ✓ — أُرسل إشعار للعضو');
    openModal(`<h3>إلغاء الطلب</h3><form><label class="f"><span>نوع الإلغاء</span><select class="input" name="kind">
        <option value="member">اعتذار العضو / عدم الرد</option><option value="supply">نفاد أو سحب الجهاز من الشركة (يحتفظ العضو بالأولوية)</option>
        <option value="price">تغيّر السعر ولم يناسب العضو (يحتفظ بالأولوية)</option><option value="other">سبب آخر</option></select></label>
      <label class="f"><span>السبب (يصل للعضو)</span><input class="input" name="reason" required></label>
      <div class="mut">${S.dvbOffer && S.dvbOffer.auto_escalate === false ? 'الترحيل في هذا العرض يدوي: رحّل من قائمة الانتظار بزر «⬆ ترحيل».' : 'سيُرحَّل أول المنتظرين تلقائياً.'}</div><div class="acts"><button class="btn bad" type="submit">إلغاء الطلب</button><button class="btn sec" type="button" data-close>رجوع</button></div></form>`, m => {
      m.querySelector('form').onsubmit = async e => { e.preventDefault(); const r = await call('DVB_ACT', { id: b.dataset.id, to: 'ملغى', ...formData(e.target) });
        if (!r.success) return toast(r.message, true); closeModal(); toast('تم الإلغاء ✓'); refresh(r); }; }); });
  on('dvbPromote', b => {
    const rq = (S.dvbReqs || []).find(x => x.id === b.dataset.id) || {}, it = ((S.dvbOffer && S.dvbOffer.items) || []).find(x => x.id === rq.item_id) || {};
    const free = Math.max(0, Number(it.quantity || 0) - Number(it.booked || 0));
    const from = (S.dvbReqs || []).filter(x => x.item_id === rq.item_id && ['طلب', 'مؤكد', 'جاهز للاستلام'].includes(x.status));
    openModal(`<h3>⬆ ترحيل من قائمة الانتظار</h3><form>
      <div class="alert ${free ? 'ok' : 'warn'}">${free ? `يوجد <b>${free}</b> مكان شاغر — سيُرحَّل الطلب عليه.` : 'لا يوجد مكان شاغر: الترحيل ينقل المكان من حجز قائم — يُلغى الحجز السابق ويُرحَّل هذا الطلب، ويبقى العدد كما هو.'}</div>
      ${free ? '' : `<label class="f"><span>الحجز الذي يُنقل منه المكان (سيُلغى)</span><select class="input" name="fromId" required><option value="">— اختر —</option>
        ${from.map(x => `<option value="${x.id}">#${x.rank} ${esc(x.person.full_name)} — ${esc(x.status)}</option>`).join('')}</select></label>
      <label class="f"><span>نوع الإلغاء</span><select class="input" name="kind"><option value="member">اعتذار العضو / عدم الرد</option><option value="other">سبب آخر</option></select></label>
      <label class="f"><span>سبب إلغاء الحجز السابق (يصل لصاحبه)</span><input class="input" name="reason" required></label>`}
      <label class="f"><span>ملاحظة الترحيل (اختياري)</span><input class="input" name="note" placeholder="مثال: تم التواصل وأكد رغبته"></label>
      <div id="ferr"></div><div class="acts"><button class="btn" type="submit">ترحيل</button><button class="btn sec" type="button" data-close>رجوع</button></div></form>`, m => {
      m.querySelector('form').onsubmit = async e => { e.preventDefault(); const d = formData(e.target);
        const r = await busy(e.target.querySelector('[type=submit]'), () => call('DVB_PROMOTE', { id: b.dataset.id, ...d }));
        if (!r.success) return m.querySelector('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`; closeModal(); toast('تم الترحيل ✓ — أُرسل إشعار للعضو'); refresh(r); }; }); });
  on('dvbAck', async b => { const ok = b.dataset.ok === '1';
    if (!ok && !await uiConfirm({ title: 'الاعتذار عن الطلب', msg: 'سيُلغى طلبك، وتحتفظ بأولويتك في العرض القادم.', tone: 'bad', okText: 'تأكيد الاعتذار' })) return;
    run(b, 'DVB_PRICE_ACK', { id: b.dataset.id, accept: ok }, ok ? 'تم تسجيل موافقتك ✓' : 'تم إلغاء الطلب'); });
  on('dvbReprice', b => { const r = (S.dvbReqs || []).find(x => x.id === b.dataset.id); if (!r) return; const pl = r.item.plan;
    openModal(`<h3>تعديل سعر طلب: ${esc(r.person.full_name)}</h3><form><div class="mut">الحالي: ${dvbN(r.item.total_price)} · ${dvbPlanTxt(pl)}${r.item.current_price != null ? ' — سعر الجهاز الآن ' + dvbN(r.item.current_price) : ''}</div>
      <div class="grid2"><label class="f"><span>قيمة الجهاز</span><input class="input" name="total" inputmode="decimal" value="${r.item.current_price ?? r.item.total_price}" required></label>
        <label class="f"><span>عدد الشهور</span><input class="input" name="months" inputmode="numeric" value="${pl.months}" required></label></div>
      <label class="f"><span>المقدم (فارغ = قسط متساوٍ)</span><input class="input" name="down" inputmode="decimal" value="${pl.down ?? ''}"></label>
      <div id="dvbCalc" class="dvcalc"></div>
      <label class="f"><span>السبب (يصل للعضو)</span><input class="input" name="note" placeholder="تحديث سعر الشركة قبل الاستلام"></label>
      <div class="mut">الزيادة أو تغيير الخطة يحتاج موافقة العضو قبل التسليم، والتخفيض يُطبَّق تلقائياً.</div>
      <div class="acts"><button class="btn" type="submit">حفظ</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`, m => {
      const fm = m.querySelector('form'), upd = () => { const t = +fm.total.value || 0, mo = +fm.months.value || 0; m.querySelector('#dvbCalc').innerHTML = t && mo ? dvbCalc(t, [{ months: mo, down: fm.down.value === '' ? '' : +fm.down.value }]) : ''; };
      fm.oninput = upd; upd();
      fm.onsubmit = async e => { e.preventDefault(); const r2 = await call('DVB_REPRICE', { id: r.id, ...formData(fm) });
        if (!r2.success) return toast(r2.message, true); closeModal(); toast('تم ✓ — أُبلغ العضو'); softRender(); }; }); });
  on('dvbPriceLog', async b => { const r = await call('DVB_PRICE_LOG', { offerId: b.dataset.id }); if (!r.success) return toast(r.message, true);
    const f = x => x ? (x.total != null ? dvbN(x.total) : '') + (x.months ? ` · ${x.months} شهر` : '') : '';
    openModal(`<h3>سجل الأسعار</h3>${r.items.map(l => `<div class="kv" style="display:block"><b>${esc(l.kind)}</b> — ${esc(l.product)}${l.person ? ' · ' + esc(l.person) : ''}
      <div class="mut">${dvbTs(l.at)}${l.old ? ' · ' + f(l.old) + ' ← ' + f(l.new) : ''}${l.note ? ' · ' + esc(l.note) : ''}</div></div>`).join('') || '<div class="empty">لا تغييرات</div>'}
      <div class="acts"><button class="btn sec" type="button" data-close>إغلاق</button></div>`); });
  on('dvbProxy', async b => {
    const f = S.dvbOffer && (S.dvbAdm || []).find(o => o.id === S.dvbOffer.id);
    const offers = (S.dvbAdm || []).filter(o => ['مسودة', 'مفتوح للحجز'].includes(o.status));
    const items = (f && ['مسودة', 'مفتوح للحجز'].includes(f.status) ? [f] : offers).flatMap(o => o.items.filter(i => i.active).map(i => ({ ...i, ot: o.title })));
    if (!items.length) return toast('لا توجد أجهزة في عرض مسودة أو مفتوح', true);
    const pxItem = i => { const left = (+i.quantity || 0) - (+i.booked || 0), pl = (i.plansCalc || [])[0];
      return `<label class="dpx-dev"><input type="radio" name="itemId" value="${i.id}">
        <span class="dpx-img">${dvbImg(i)}</span>
        <span class="dpx-dt"><b>${esc(i.brand ? i.brand + ' ' : '')}${esc(i.product)}</b><small>${esc([i.model, i.capacity].filter(Boolean).join(' · '))}</small>
          <small class="mut">${esc(i.ot)}</small>
          <span class="dpx-tags"><span class="pill">${dvbN(i.total_price)} ج</span>${left > 0 ? `<span class="pill ok">متاح ${numAr(left)} من ${numAr(i.quantity)}</span>` : `<span class="pill warn">مكتمل — قائمة انتظار</span>`}${pl ? (mx => `<span class="pill">${mx <= 1 ? 'نقداً فقط' : 'تقسيط حتى ' + numAr(mx) + ' شهر'}</span>`)(Math.max(...(i.plansCalc || []).map(x => +x.months))) : ''}</span></span></label>`; };
    openModal(`<h3>📲 حجز جهاز لعضو</h3><form id="dvbPx" class="dpx">
      <div class="dpx-step"><i>١</i><b>العضو</b></div>
      <div id="dpxWho"><div class="dpx-q"><input class="input" id="dpxQ" placeholder="ابحث بالاسم أو الرقم الوظيفي أو الرقم القومي" autocomplete="off" value="${esc(b.dataset.job || '')}"><span>🔍</span></div><div id="dpxRes" class="dpx-res"></div></div>
      <div class="dpx-step"><i>٢</i><b>الجهاز</b><small class="mut">${numAr(items.length)} جهاز</small></div>
      ${items.length > 6 ? '<input class="input dpx-flt" id="dpxF" placeholder="تصفية الأجهزة…">' : ''}
      <div class="dpx-devs">${items.map(pxItem).join('')}</div>
      <div class="dpx-step"><i>٣</i><b>خطة التقسيط</b></div>
      <div id="dpxPlans" class="dpx-plans"><div class="mut">اختر الجهاز أولاً</div></div>
      <div class="dpx-step"><i>٤</i><b>العدد</b></div>
      <div class="dvqty"><button type="button" data-q="-1">−</button><b id="dpxQty">1</b><button type="button" data-q="1">+</button><span class="mut">كل جهاز طلب مستقل بترتيبه حسب وقت الحجز</span></div>
      <label class="f"><span>ملاحظة</span><input class="input" name="notes" placeholder="مثال: تم التواصل هاتفياً"></label>
      <div id="dpxSum" class="dpx-sum" hidden></div>
      <div id="ferr"></div><div class="acts"><button class="btn" type="submit">تسجيل الحجز</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`, m => {
      const fm = m.querySelector('form'), q = m.querySelector('#dpxQ'), res = m.querySelector('#dpxRes'), who = m.querySelector('#dpxWho');
      let person = null, tm = 0;
      const card = x => `<span class="av">${esc((x.full_name || '؟').trim()[0])}</span><span class="dpx-pi"><b>${esc(x.full_name)}</b><small>رقم ${esc(x.job_id || '—')}${x.workplace ? ' · ' + esc(x.workplace) : ''}</small>
        <span class="dpx-tags">${x.member_state ? `<span class="pill ${x.member_state === 'نشط' ? 'ok' : 'warn'}">${esc(x.member_state)}</span>` : ''}${x.union_org ? `<span class="pill">${esc(x.union_org)}</span>` : ''}${x.phone ? `<span class="pill" dir="ltr">${esc(x.phone)}</span>` : ''}</span></span>`;
      const sum = () => { const it = items.find(i => i.id === (fm.querySelector('[name=itemId]:checked') || {}).value), mo = (fm.querySelector('[name=months]:checked') || {}).value;
        const pl = it && (it.plansCalc || []).find(p => String(p.months) === mo), box = m.querySelector('#dpxSum');
        box.hidden = !(person && it && pl); if (box.hidden) return;
        box.innerHTML = `<b>ملخص الحجز</b><div>👤 ${esc(person.full_name)} <span class="mut">(${esc(person.job_id)})</span></div><div>📱 ${esc(it.product)} ${esc(it.capacity || '')}</div><div>💳 ${dvbPlanTxt(pl)}</div>${+fm.querySelector('#dpxQty').textContent > 1 ? `<div>🔢 العدد: <b>${fm.querySelector('#dpxQty').textContent}</b> أجهزة</div>` : ''}`; };
      const pick = x => { person = x; who.innerHTML = `<div class="dpx-sel">${card(x)}<button type="button" class="btn sm sec" id="dpxCh">تغيير</button></div>`;
        who.querySelector('#dpxCh').onclick = () => { person = null; who.innerHTML = `<div class="dpx-q"><input class="input" id="dpxQ" placeholder="ابحث بالاسم أو الرقم الوظيفي أو الرقم القومي" autocomplete="off"><span>🔍</span></div><div id="dpxRes" class="dpx-res"></div>`; wireQ(); sum(); };
        sum(); };
      const search = async (v, auto) => { const t = (v || '').trim(); const box = who.querySelector('#dpxRes'); if (!box) return;
        if (t.length < 2) { box.innerHTML = ''; return; }
        box.innerHTML = '<div class="mut dpx-ld">جاري البحث…</div>';
        const r = await call('DVB_PERSON_SEARCH', { q: t }); if (!who.querySelector('#dpxRes')) return;
        const L = r.success ? r.items || [] : [];
        if (auto && L.length === 1) return pick(L[0]);
        box.innerHTML = L.length ? L.map((x, k) => `<button type="button" class="dpx-it" data-k="${k}">${card(x)}</button>`).join('') : `<div class="mut dpx-ld">${r.success ? 'لا نتائج' : esc(r.message)}</div>`;
        box.querySelectorAll('[data-k]').forEach(bt => bt.onclick = () => pick(L[+bt.dataset.k])); };
      const wireQ = () => { const qi = who.querySelector('#dpxQ'); qi.oninput = () => { clearTimeout(tm); tm = setTimeout(() => search(qi.value), 280); };
        qi.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); clearTimeout(tm); search(qi.value); } }; qi.focus(); };
      wireQ(); if (q.value) search(q.value, true);
      fm.querySelectorAll('[data-q]').forEach(b => b.onclick = () => { const qb = fm.querySelector('#dpxQty'); qb.textContent = Math.min(10, Math.max(1, +qb.textContent + +b.dataset.q)); sum(); });
      fm.querySelectorAll('[name=itemId]').forEach(r => r.onchange = () => { const it = items.find(i => i.id === r.value);
        m.querySelector('#dpxPlans').innerHTML = (it.plansCalc || []).map((p, k) => `<label class="dpx-pl"><input type="radio" name="months" value="${p.months}"${k === 0 ? ' checked' : ''}><span><b>${p.months <= 1 ? 'نقداً' : numAr(p.months) + ' شهر'}</b><small>${p.months <= 1 ? 'دفعة واحدة ' + dvbN(p.down) : dvbPlanTxt(p).replace(/^\d+ شهر · /, '')}</small></span></label>`).join('');
        m.querySelectorAll('[name=months]').forEach(x => x.onchange = sum); sum(); });
      const flt = m.querySelector('#dpxF'); if (flt) flt.oninput = () => { const t = _normAr(flt.value); m.querySelectorAll(".dpx-dev").forEach(d => { d.hidden = t && !_normAr(d.textContent).includes(t); }); };
      fm.onsubmit = async e => { e.preventDefault(); const err = m.querySelector('#ferr');
        const itemId = (fm.querySelector('[name=itemId]:checked') || {}).value, months = (fm.querySelector('[name=months]:checked') || {}).value;
        if (!person) return err.innerHTML = '<div class="alert bad">اختر العضو من نتائج البحث.</div>';
        if (!itemId || !months) return err.innerHTML = '<div class="alert bad">اختر الجهاز وخطة التقسيط.</div>';
        const r = await busy(fm.querySelector('[type=submit]'), () => call('DVB_REQUEST', { personId: person.id, itemId, months, notes: fm.notes.value, qty: +fm.querySelector('#dpxQty').textContent || 1 }));
        if (!r.success) return err.innerHTML = `<div class="alert bad">${esc(r.message)}</div>`;
        const rs = r.requests && r.requests.length ? r.requests : [r.request];
        closeModal(); toast(`تم الحجز لـ ${person.full_name} — ${rs.length > 1 ? rs.length + ' أجهزة · ترتيب ' : 'ترتيبه '}${rs.map(x => '#' + x.rank).join('، ')}`); softRender(); }; }, 'lg'); });
  on('dvbContact', b => openModal(`<h3>تسجيل نتيجة التواصل</h3><form><label class="f"><span>النتيجة</span><select class="input" name="outcome">${options(['يريد جهازاً — تم الحجز له', 'يريد جهازاً آخر', 'لا يرغب حالياً', 'لم يرد'], '', false)}</select></label>
      <label class="f"><span>ملاحظة</span><input class="input" name="note"></label><div class="acts"><button class="btn" type="submit">حفظ</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`, m => {
      m.querySelector('form').onsubmit = async e => { e.preventDefault(); const r = await call('DVB_CONTACT', { personId: b.dataset.pid, offerId: S.dvbOffer && S.dvbOffer.id, ...formData(e.target) });
        if (!r.success) return toast(r.message, true); closeModal(); toast('تم الحفظ ✓'); softRender(); }; }));
  on('dvbOffer', b => { const o = (S.dvbAdm || []).find(x => x.id === b.dataset.id);
    openModal(dvbOfferForm(o), m => { const get = dvbOfferBind(m.querySelector('form')); m.querySelector('form').onsubmit = async e => { e.preventDefault(); const d = formData(e.target);
      try { Object.assign(d, get()); } catch (x) { return m.querySelector('#ferr').innerHTML = `<div class="alert bad">${esc(x.message)}</div>`; }
      ['open_d', 'open_t', 'close_d', 'close_t'].forEach(k => delete d[k]); d.auto_escalate = e.target.auto_escalate.checked; d.until_stock = e.target.until_stock.checked;
      const r = await busy(e.target.querySelector('[type=submit]'), () => call('DVB_SAVE_OFFER', { offer: { ...d, id: o && o.id } }));
      if (!r.success) return m.querySelector('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`;
      S.dvbOffer = { id: r.id }; closeModal(); toast('تم الحفظ ✓'); softRender(); }; }); });
  on('dvbItem', b => { const f = (S.dvbAdm || []).find(o => o.id === b.dataset.offer); let i = f && f.items.find(x => x.id === b.dataset.id);
    if (!f) return toast('اختر العرض أولاً', true);
    if (i && b.dataset.copy) i = { ...i, id: null, quantity: '', model: '', capacity: '' };
    openModal(dvbItemForm(i, b.dataset.offer), m => { const fm = m.querySelector('form');
      const tval = () => (fm.querySelector('[name=type_code]:checked') || {}).value || 'mobile';
      const cbWire = () => m.querySelectorAll('.dvcb').forEach(w => { if (w.dataset.w) return; w.dataset.w = 1;
        const sel = w.querySelector('select'), nw = w.querySelector('.dvcb-n'), h = w.querySelector('[type=hidden]');
        sel.onchange = () => { const isNew = sel.value === '__new'; nw.hidden = !isNew; h.value = isNew ? nw.value.trim() : sel.value; if (isNew) nw.focus(); cascade(h); fm.dispatchEvent(new Event('input')); };
        nw.oninput = () => { h.value = nw.value.trim(); }; nw.onchange = () => cascade(h); });
      const refill = (name, parent) => { const w = fm.querySelector(`[name=${name}]`).closest('.dvcb'), h = w.querySelector('[type=hidden]');
        w.querySelector('select').innerHTML = dvbCbOpts(w.dataset.k, parent, ''); w.querySelector('.dvcb-n').hidden = true; h.value = ''; };
      const cascade = h => { if (h.name === 'brand') { refill('product', h.value); refill('model', ''); } else if (h.name === 'product') refill('model', h.value); };
      const pv = () => { const t = +fm.total_price.value || 0, pl = readPlans().map(p => { const d = p.down === '' ? t / p.months : p.down; return { months: p.months, down: d, inst: p.months > 1 ? (t - d) / (p.months - 1) : 0 }; });
        m.querySelector('#dvbPv').innerHTML = dvbCard({ id: 'pv', type_code: tval(), brand: fm.brand.value, product: fm.product.value || 'اسم المنتج', capacity: fm.capacity.value, image_url: fm.image_url.value, total_price: t, plans: pl, available: true, offer: { mine: [] } }); };
      fm.addEventListener('input', pv); fm.addEventListener('change', pv);
      fm.querySelectorAll('[name=type_code]').forEach(x => x.onchange = () => { const t = (S.dvbTypes || []).find(y => y.code === tval()); m.querySelector('#dvbSpecs').innerHTML = dvbSpecInputs(t || {}, {}); refill('brand', tval()); refill('capacity', tval()); refill('product', ''); refill('model', ''); cbWire(); pv(); });
      cbWire();
      const readPlans = () => fm.querySelector('[name=paymode]:checked').value === 'cash' ? [{ months: 1, down: '' }]
        : [...m.querySelectorAll('.dvplr')].map(r => ({ months: +r.querySelector('[data-pm]').value, down: r.querySelector('[data-pd]').value.trim() === '' ? '' : +r.querySelector('[data-pd]').value }));
      const sig = () => fm.total_price.value + '|' + JSON.stringify(readPlans()); const p0 = sig();
      const upd = () => { const t = +fm.total_price.value || 0, pl = readPlans(); m.querySelector('#dvbCalc').innerHTML = t && pl.length ? dvbCalc(t, pl) : '';
        const ap = m.querySelector('#dvbApply'); if (ap) ap.hidden = sig() === p0;
        const t2 = +fm.total_price.value || 0; m.querySelectorAll('.dvplr').forEach(r => { const mo = +r.querySelector('[data-pm]').value, dv = r.querySelector('[data-pd]').value.trim(), d = dv === '' ? t2 / mo : +dv;
          r.querySelector('[data-pi]').textContent = t2 ? dvbN(Math.round((t2 - d) / (mo - 1) * 100) / 100) + ' ج' : '—'; r.querySelector('[data-pd]').classList.toggle('bad', d > t2); }); };
      fm.addEventListener('input', () => upd()); fm.addEventListener('change', () => upd());
      const pm = () => { m.querySelector('.dvinst').hidden = fm.querySelector('[name=paymode]:checked').value === 'cash'; upd(); pv(); };
      fm.querySelectorAll('[name=paymode]').forEach(x => x.onchange = pm);
      const wire = () => m.querySelectorAll('[data-rmplan]').forEach(x => x.onclick = () => { if (m.querySelectorAll('.dvplr').length > 1) x.parentNode.remove(); upd(); pv(); });
      m.querySelector('[data-addplan]').onclick = () => { m.querySelector('#dvbPlans').insertAdjacentHTML('beforeend', dvbPlanRow({ months: 24 })); wire(); upd(); pv(); }; wire();
      fm.total_price.oninput = upd; pm();
      fm.onsubmit = async e => { e.preventDefault();
        const d = Object.fromEntries(['product', 'brand', 'model', 'capacity', 'total_price', 'quantity', 'image_url', 'notes'].map(k => [k, fm[k].value.trim()]));
        d.type_code = tval();
        d.specs = Object.fromEntries([...fm.querySelectorAll('[data-spec]')].map(x => [x.dataset.spec, x.value.trim()]).filter(x => x[1]));
        d.plans = readPlans(); d.offer_id = fm.dataset.offer; d.id = fm.dataset.id || null;
        if (fm.active) d.active = fm.active.checked;
        const ap = m.querySelector('#dvbApply'), applyTo = ap && !ap.hidden ? fm.querySelector('[name=applyTo]:checked').value : 'new';
        if (applyTo === 'open' && !await uiConfirm({ title: 'تطبيق السعر على الطلبات القائمة', msg: 'سيُعاد تسعير كل الطلبات غير المستلمة ويُبلَّغ أصحابها؛ من زاد سعره لن يُسلَّم قبل موافقته.', okText: 'تطبيق' })) return;
        const r = await busy(fm.querySelector('[type=submit]'), () => call('DVB_SAVE_ITEM', { item: d, applyTo, priceNote: ap ? fm.priceNote.value.trim() : '' }));
        if (!r.success) return m.querySelector('#ferr').innerHTML = `<div class="alert bad">${esc(r.message)}</div>`;
        closeModal(); toast('تم الحفظ ✓'); softRender(); }; }); });
  on('dvbType', b => { const t = (S.dvbTypes || []).find(x => x.code === b.dataset.code) || {};
    openModal(`<h3>${t.code ? 'تعديل نوع' : 'نوع أجهزة جديد'}</h3><form><div class="grid2"><label class="f"><span>الاسم</span><input class="input" name="name" value="${esc(t.name || '')}" required></label>
      <label class="f"><span>أيقونة</span><input class="input" name="icon" value="${esc(t.icon || '📦')}"></label></div>
      <label class="f"><span>حقول المواصفات (مفصولة بفاصلة)</span><input class="input" name="spec" value="${esc((t.spec_fields || []).join('، '))}" placeholder="الرام، التخزين، اللون"></label>
      <div class="acts"><button class="btn" type="submit">حفظ</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`, m => {
      m.querySelector('form').onsubmit = async e => { e.preventDefault(); const d = formData(e.target);
        const r = await call('DVB_SAVE_TYPE', { code: t.code, name: d.name, icon: d.icon, spec_fields: d.spec.split(/[،,]/).map(x => x.trim()).filter(Boolean) });
        if (!r.success) return toast(r.message, true); closeModal(); toast('تم ✓'); softRender(); }; }); });
  app.querySelectorAll('[data-dvrf]').forEach(el => { const k = el.dataset.dvrf, ev = el.tagName === 'INPUT' && el.type !== 'checkbox' ? 'onchange' : 'onchange';
    el[ev] = () => { S.dvbRF = S.dvbRF || {}; S.dvbRF[k] = el.type === 'checkbox' ? el.checked : el.value; S.dvbRepKeep = 1; softRender(); }; });
  app.querySelectorAll('[data-dvst]').forEach(el => el.onclick = () => { S.dvbRF = S.dvbRF || {}; S.dvbRF.st = el.dataset.dvst; S.dvbRepKeep = 1; softRender(); });
  const ro = $('#dvbRO'); if (ro) ro.onchange = () => { S.dvbRepOffer = ro.value; S.dvbRF = {}; softRender(); };
  on('dvbCsv', () => { const rows = dvbRepRows(), c = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const csv = '﻿' + [['الرقم الوظيفي', 'الاسم', 'مكان العمل', 'الهاتف', 'العرض', 'الجهاز', 'الشهور', 'المقدم', 'القسط', 'السعر', 'وقت الطلب', 'الحالة', 'سبب الإلغاء'].map(c).join(',')]
      .concat(rows.map(r => [r.person.job_id, r.person.full_name, r.person.workplace, r.person.phone, r.offer_title, r.item.product, r.item.plan && r.item.plan.months, r.item.plan && r.item.plan.down, r.item.plan && r.item.plan.inst, r.item.total_price, new Date(r.requested_at).toLocaleString('en-GB'), r.status, r.cancel_reason].map(c).join(','))).join('\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })); a.download = 'حجز-الأجهزة.csv'; a.click(); });
  on('dvbOfferDoc', async b => { const r = await busy(b, () => call('DVB_REQUESTS', { offerId: b.dataset.id })); if (!r.success) return toast(r.message, true);
    const keep = [S.dvbRep, S.dvbRepOffer, S.dvbRF]; S.dvbRep = r.items || []; S.dvbRepOffer = b.dataset.id; S.dvbRF = {};
    const d = dvbDocHTML(b.dataset.k); [S.dvbRep, S.dvbRepOffer, S.dvbRF] = keep; printDoc(d.html, { landscape: d.land }); });
  on('dvbDoc', b => { const d = dvbDocHTML(b.dataset.k); printDoc(d.html, { landscape: d.land }); });
  app.querySelectorAll('[data-dvsf]').forEach(el => el.onchange = () => { S.dvbSF = S.dvbSF || {}; S.dvbSF[el.dataset.dvsf] = el.value; repaint(); });
  const setQty = async (b, id, qty) => { const r = await busy(b, () => call('DVB_SET_QTY', { id, qty })); if (!r.success) return toast(r.message, true); toast('تم تحديث الكمية ✓'); softRender(); };
  on('dvbQty', b => { const it = (S.dvbAdm || []).flatMap(o => o.items).find(x => x.id === b.dataset.id); if (it) setQty(b, it.id, it.quantity + Number(b.dataset.d)); });
  on('dvbQtySet', async b => { const v = await uiPrompt({ title: 'تحديد الكمية', msg: 'الكمية المحجوزة باسم المسئولين على نظام الشركة:', label: 'الكمية', okText: 'حفظ' }); if (v != null && v !== '') setQty(b, b.dataset.id, parseInt(v, 10)); });
  const lim = $('#dvbLim'); if (lim) lim.onsubmit = async e => { e.preventDefault(); const r = await call('DVB_SET_LIMIT', formData(lim)); if (!r.success) return toast(r.message, true); toast('تم ✓'); softRender(); };
  void reload;
}
