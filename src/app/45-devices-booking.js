
// ───────── حجز الأجهزة (تنظيم ودعم فقط — لا أثر مالي) ─────────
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
const dvbName = i => [i.brand, i.product, i.model].filter(Boolean).map(esc).join(' ');
const dvbPlanTxt = p => !p ? '' : p.months <= 1 ? `نقداً — دفعة واحدة ${dvbN(p.down)}` : `${p.months} شهر · مقدم ${dvbN(p.down)} + ${p.months - 1} × ${dvbN(p.inst)}`;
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
      ${dvbHasInst(i) ? `<div class="dvbk-inst">أو قسط من <strong>${dvbN(dvbMinInst(i))}</strong> ج/شهر</div>` : ''}
      <span class="dva ${dvbSold(i) ? 'so' : i.available ? 'ok' : 'wt'}">${dvbSold(i) ? '⛔ انتهى الحجز — نفدت الكمية المتاحة' : i.available ? '● متاح للحجز' : '⏳ اكتمل العدد المتاح — سيُسجَّل طلبك في قائمة الانتظار بترتيبك'}</span></div>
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
      <div class="dvqty"><button type="button" data-q="-1">−</button><b id="dvbQty">1</b><button type="button" data-q="1">+</button></div>
        <div class="mut dvqty-h">الحد الأقصى ${dvbN(Math.max(1, (i.offer.myLimit || 2) - (i.offer.myCount || 0)))} ${mine ? 'إضافية' : 'أجهزة'} لكل عضو في هذا العرض</div>
      <div class="dvbk-t">${dvbHasInst(i) ? 'اختر طريقة السداد' : 'طريقة السداد'}</div>
      <div class="dvplans">${(i.plans || []).map((p, k) => `<label class="dvpl2"><input type="radio" name="months" value="${p.months}" ${k === 0 ? 'checked' : ''}>
        <div>${p.months > 1 ? `<b>${p.months} شهر</b><span>مقدم ${dvbN(p.down)} ج</span><span>+ ${p.months - 1} قسط × <b>${dvbN(p.inst)}</b> ج</span>` : `<b>💵 نقداً</b><span>دفعة واحدة <b>${dvbN(p.down)}</b> ج — بدون تقسيط</span>`}</div></label>`).join('')}</div>
      <div class="dvterms"><b>📋 شروط الخدمة</b><ul>${DVB_TERMS.map(t => `<li>${t}</li>`).join('')}</ul>
        <label class="dvagree"><input type="checkbox" data-term="all"><span>قرأت الشروط وأوافق عليها</span></label></div>
      <div id="ferr"></div>
      <div class="dvbk-bar"><div class="dvbk-sum" id="dvbSum"></div><button class="btn gold dvbk-go" type="submit" disabled>${i.available ? 'تأكيد الحجز' : 'التسجيل في قائمة الانتظار'}</button>
        <small class="mut">الترتيب حسب وقت التأكيد بالثانية · يمكنك الإلغاء قبل الاستلام</small></div></form>`}</div>`;
}

// ─── لوحة المسئول والإدارة ───

function bindDvb(app, on) {
  // بعد إجراء على طلب: تحديث الصف محلياً فوراً بنفس الموضع، ثم مزامنة هادئة للأعداد والترتيب
  const refresh = async x => {
    const rq = x && x.request, l = S.dvbReqs || [], k = rq ? l.findIndex(z => z.id === rq.id) : -1;
    if (k >= 0 && location.hash.startsWith('#/dvbadmin')) { l[k] = { ...l[k], ...rq, person: rq.person || l[k].person }; S.dvbNoFetch = true;
      try { await softRender(); } finally { S.dvbNoFetch = false; } }
    return softRender(); };
  const reload = async () => { softRender(); };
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
        if (!r.success) return toast(r.message, true); i.notifyMe = on; (i.offer.items.find(x => x.id === i.id) || {}).notifyMe = on;
        toast(on ? 'تم — سيصلك إشعار عند عرض هذا الجهاز من جديد 🔔' : 'تم إلغاء التنبيه'); closeModal(); view(c); };
      const mb = m.querySelector('[data-act=dvbMore]'); if (mb) mb.onclick = () => { S.dvbMore = true; closeModal(); view(c); };
      const f = m.querySelector('#dvbBk'); if (!f) return;
      const qb = f.querySelector('#dvbQty'), mx = dvbLim(i);
      const sumBox = f.querySelector('#dvbSum'), sum = () => { const mo = +(f.querySelector('[name=months]:checked') || {}).value || 1, p = (i.plans || []).find(x => +x.months === mo) || {}, n = +qb.textContent || 1;
        sumBox.innerHTML = mo > 1 ? `<b>${dvbN(p.down * n)} ج</b> مقدم <span>+ ${mo - 1} قسط × ${dvbN(p.inst * n)} ج</span>` : `<b>${dvbN(p.down * n)} ج</b> نقداً`; };
      f.querySelectorAll('[name=months]').forEach(x => x.onchange = sum);
      f.querySelectorAll('[data-q]').forEach(b => b.onclick = () => { qb.textContent = Math.min(mx, Math.max(1, +qb.textContent + +b.dataset.q)); sum(); }); sum();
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
  on('dvbCancel', async b => { if (await uiConfirm({ title: 'إلغاء طلب الجهاز', msg: 'هل تريد إلغاء طلبك؟ سيُعطى مكانك لمن يليك في الترتيب.', tone: 'bad', okText: 'إلغاء الطلب' }))
    run(b, 'DVB_CANCEL_MY', { id: b.dataset.id }, 'تم الإلغاء'); });
  on('dvbAck', async b => { const ok = b.dataset.ok === '1';
    if (!ok && !await uiConfirm({ title: 'الاعتذار عن الطلب', msg: 'سيُلغى طلبك، وتحتفظ بأولويتك في العرض القادم.', tone: 'bad', okText: 'تأكيد الاعتذار' })) return;
    run(b, 'DVB_PRICE_ACK', { id: b.dataset.id, accept: ok }, ok ? 'تم تسجيل موافقتك ✓' : 'تم إلغاء الطلب'); });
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
   
  const setQty = async (b, id, qty) => { const r = await busy(b, () => call('DVB_SET_QTY', { id, qty })); if (!r.success) return toast(r.message, true); toast('تم تحديث الكمية ✓'); softRender(); };
  on('dvbQty', b => { const it = (S.dvbAdm || []).flatMap(o => o.items).find(x => x.id === b.dataset.id); if (it) setQty(b, it.id, it.quantity + Number(b.dataset.d)); });
   
  void reload;
  if (ADM.bind.bindDvb) ADM.bind.bindDvb({ app, on, refresh, run, setQty });   // ربط عناصر الشاشات الإدارية (حزمة الإدارة)
}
