#!/usr/bin/env python3
"""يولّد web/dark.css (الوضع الليلي) من web/app.css تلقائياً.

الفكرة: لا نكرر 1900 سطر يدوياً؛ نقرأ كل قاعدة ونحوّل ألوانها الفاتحة إلى درجات داكنة متناسقة
بنفس الصبغة (Hue)، فتبقى هوية النقابة البنفسجية/الذهبية متدرجة في الوضعين:
  • الخلفيات الفاتحة (L ≥ 0.75) ⇒ داكنة بنفس الصبغة وتشبّع مخفّف.
  • النصوص الداكنة (L < 0.55) ⇒ فاتحة بنفس الصبغة (البنفسجي يصبح لافندر).
  • الحدود الفاتحة ⇒ رمادي بنفسجي داكن.
  • الخلفيات الملوّنة المتوسطة (الأزرار، الرأس، التدرجات) تبقى كما هي، ولا نفتّح نص قاعدة خلفيتها ملوّنة.
الناتج كله داخل @media screen فالطباعة تبقى فاتحة دائماً.
التشغيل: python3 tools/build_dark.py   (ci_check يتحقق أن dark.css مطابق لـ app.css)
"""
import colorsys, re, sys, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC, OUT = ROOT / 'web/app.css', ROOT / 'web/dark.css'
P = ':where(:root[data-theme=dark])'   # :where ⇒ بلا وزن انتقائية، فتبقى أولوية القواعد كما في الفاتح

# متغيرات الجذر في الوضع الليلي (يدوية: هي أساس كل ما يستخدم var())
ROOT_VARS = """--bg:#100c17; --card:#1b1526; --ink:#ece6f5; --mute:#a99fba; --line:#332a42;
  --ok:#4ade80; --okbg:#10291b; --bad:#f87171; --badbg:#341417; --warn:#fbbf24; --warnbg:#33260b;
  --sh:0 2px 12px rgba(0,0,0,.45); color-scheme:dark"""
EXTRA = f"""
{P} img[src$=".png"]:not([src*=logo]){{filter:brightness(.92)}}
{P} img[src*="logo-union"]{{background:#fff!important;border-radius:50%;box-shadow:0 0 0 2px rgba(249,178,36,.55),0 4px 16px rgba(0,0,0,.45)}}
{P} ::-webkit-scrollbar{{background:#100c17}} {P} ::-webkit-scrollbar-thumb{{background:#3b3050;border-radius:8px}}
{P} .input::placeholder{{color:#7d7290}}
{P} [style*="background:#fff"],{P} [style*="background: #fff"],{P} [style*="background:white"]{{background:#1b1526!important}}
{P} [style*="color:#0f172a"],{P} [style*="color:#1e293b"],{P} [style*="color:#334155"],{P} [style*="color:#475569"],{P} [style*="color:#46256b"],{P} [style*="color:var(--brand)"]{{color:#d9cdee!important}}
{P} [style*="color:#64748b"]{{color:#a99fba!important}}
"""

COLOR_PROPS = {'color', 'background', 'background-color', 'background-image', 'border', 'border-color', 'border-top',
               'border-bottom', 'border-left', 'border-right', 'border-inline-start', 'border-inline-end', 'border-top-color',
               'border-bottom-color', 'outline', 'outline-color', 'fill', 'stroke', 'caret-color', 'text-decoration-color'}
TEXT_VARS = {'var(--brand)': '#46256b', 'var(--brand2)': '#7c4bb6', 'var(--ink)': None, 'var(--mute)': None}
HEX = re.compile(r'#([0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b')
RGB = re.compile(r'rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*([\d.]+)\s*)?\)')
NAMED = {'white': '#ffffff', '#fff': '#ffffff'}


def hls(h):
    h = h.lstrip('#')
    if len(h) == 3: h = ''.join(c * 2 for c in h)
    r, g, b = (int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))
    return colorsys.rgb_to_hls(r, g, b)


def hexof(h, l, s):
    r, g, b = colorsys.hls_to_rgb(h, max(0, min(1, l)), max(0, min(1, s)))
    return '#%02x%02x%02x' % (round(r * 255), round(g * 255), round(b * 255))


def map_color(c, kind):
    """يرجع اللون الجديد أو None لو لا تغيير."""
    h, l, s = hls(c)
    if s < 0.06 and kind != 'text': h, s = 0.75, 0.3   # الأبيض/الرمادي المحايد ⇒ داكن بصبغة النقابة البنفسجية
    if kind == 'bg':
        if l < 0.75: return None
        return hexof(h, 0.115 + (1 - l) * 0.85, min(s, 0.32) if s > 0.05 else s)
    if kind == 'text':
        if l >= 0.55: return None
        return hexof(h, 0.93 - l * 0.45, min(s, 0.6))
    if kind == 'border':
        if l < 0.7: return None
        return hexof(h, 0.2 + (1 - l) * 0.55, min(s, 0.28))
    return None


def map_rgba(m, kind):
    r, g, b, a = int(m.group(1)), int(m.group(2)), int(m.group(3)), m.group(4)
    if kind == 'bg' and (r, g, b) == (255, 255, 255) and a and float(a) >= 0.6:
        return f'rgba(27,21,38,{a})'
    return None


def kind_of(prop):
    if prop == 'color' or prop in ('fill', 'caret-color', 'text-decoration-color'): return 'text'
    if prop.startswith('background'): return 'bg'
    return 'border'


def transform(prop, val, skip_text):
    kind = kind_of(prop)
    if kind == 'text' and skip_text: return None
    v = val
    if kind in ('text', 'border'):
        for k, rv in TEXT_VARS.items():
            if rv and k in v: v = v.replace(k, rv)
    v = re.sub(r'(?<![\w-])white(?![\w-])', '#ffffff', v)
    changed = False

    def rep_hex(m):
        nonlocal changed
        n = map_color(m.group(0), kind)
        if n: changed = True; return n
        return m.group(0)

    def rep_rgb(m):
        nonlocal changed
        n = map_rgba(m, kind)
        if n: changed = True; return n
        return m.group(0)
    v = HEX.sub(rep_hex, v)
    v = RGB.sub(rep_rgb, v)
    return v if changed else None


def is_colored_bg(decls):
    """القاعدة لها خلفية ملوّنة/داكنة لن نغيّرها ⇒ لا نفتّح نصها."""
    for p, v, _ in decls:
        if p in ('background', 'background-color', 'background-image'):
            if 'var(--brand' in v or 'var(--gold' in v or 'var(--ok)' in v or 'var(--bad)' in v: return True
            cols = HEX.findall(v)
            if cols and all(hls('#' + c)[1] < 0.75 for c in cols): return True
    return False


def strip_comments(css):
    return re.sub(r'/\*.*?\*/', '', css, flags=re.S)


def parse(css, i=0):
    """يرجع قائمة عناصر: ('rule', selector, body) أو ('at', prelude, children|None)."""
    out, n = [], len(css)
    while i < n:
        while i < n and css[i] in ' \t\r\n;': i += 1
        if i >= n: break
        if css[i] == '}': return out, i + 1
        j = i
        while j < n and css[j] not in '{;}': j += 1
        head = css[i:j].strip()
        if j >= n or css[j] in ';}':
            i = j + 1 if j < n and css[j] == ';' else j; continue
        if head.startswith('@'):
            name = re.match(r'@[\w-]+', head).group(0).lower()
            if name in ('@media', '@supports', '@layer', '@container'):
                kids, i = parse(css, j + 1); out.append(('at', head, kids)); continue
            depth, k = 1, j + 1
            while k < n and depth:
                depth += {'{': 1, '}': -1}.get(css[k], 0); k += 1
            i = k; continue   # keyframes / font-face / page: تُترك
        k = j + 1
        while k < n and css[k] != '}': k += 1
        out.append(('rule', head, css[j + 1:k])); i = k + 1
    return out, i


def decls_of(body):
    res = []
    for d in body.split(';'):
        if ':' not in d: continue
        p, v = d.split(':', 1); p = p.strip().lower(); v = v.strip()
        imp = v.endswith('!important')
        if imp: v = v[:-10].strip()
        if p: res.append((p, v, imp))
    return res


def prefix(sel):
    parts = []
    for s in sel.split(','):
        s = s.strip()
        if not s: continue
        if s.startswith(':root'): parts.append(':root[data-theme=dark]' + s[5:])
        elif re.match(r'^html\b', s): parts.append(':root[data-theme=dark]' + s[4:])
        else: parts.append(f'{P} {s}')
    return ','.join(parts)


def emit(items):
    out = []
    for it in items:
        if it[0] == 'at':
            pre = it[1]
            if pre.lower().startswith('@media') and 'print' in pre.lower() and 'screen' not in pre.lower(): continue
            inner = emit(it[2])
            if inner: out.append(pre + '{' + ''.join(inner) + '}')
            continue
        _, sel, body = it
        if sel.strip().startswith(':root') and '--brand' in body: continue   # متغيرات الجذر تُكتب يدوياً
        if re.search(r'img\s*$', sel.split(',')[-1].strip()) or 'logo' in sel: continue   # خلفية الشعارات تبقى بيضاء
        if 'background-clip:text' in body.replace(' ', ''): continue   # نص بتدرج لوني
        ds = decls_of(body); skip = is_colored_bg(ds); new = []
        for p, v, imp in ds:
            if p.startswith('--') or p not in COLOR_PROPS: continue
            t = transform(p, v, skip)
            if t: new.append(f'{p}:{t}' + ('!important' if imp else ''))
        if new: out.append(prefix(sel) + '{' + ';'.join(new) + '}\n')
    return out


def build():
    css = strip_comments(SRC.read_text(encoding='utf-8'))
    items, _ = parse(css)
    body = ''.join(emit(items))
    return ('/* مولَّد تلقائياً من app.css بـ tools/build_dark.py — لا تعدّله يدوياً */\n'
            f'@media screen{{\n:root[data-theme=dark]{{{ROOT_VARS}}}\n{body}{EXTRA}}}\n')


if __name__ == '__main__':
    txt = build()
    if '--check' in sys.argv:
        ok = OUT.exists() and OUT.read_text(encoding='utf-8') == txt
        print('✓ dark.css مطابق' if ok else '✗ dark.css غير محدّث — شغّل python3 tools/build_dark.py'); sys.exit(0 if ok else 1)
    OUT.write_text(txt, encoding='utf-8')
    print(f'✓ وُلّد web/dark.css ({txt.count(chr(10))} سطراً)')
