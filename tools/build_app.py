#!/usr/bin/env python3
"""تجميع حزمتي الواجهة من أجزائهما (بالترتيب الأبجدي للأسماء):
  • web/js/app.js   ← src/app/*.js    (حزمة العضو: الأساس والشاشات المشتركة؛ تُحمَّل دائماً)
  • web/js/admin.js ← src/admin/*.js  (حزمة الإدارة: تُحمَّل كسولاً عبر loadAdmin لمن له دور إداري أو عند فتح شاشة إدارية)
الحزمتان تتشاركان النطاق العام؛ admin.js يعتمد على أسماء app.js، والعكس ممنوع إلا عبر ADM (يفحصه tools/lint_undef.sh).
بصمة admin.js تُكتب في app.js مكان '__ADMIN_VER__' (js/admin.js?v=…) فلا تجتمع حزمة عضو جديدة مع حزمة إدارة قديمة.
التعديل يكون في src/app أو src/admin ثم: python3 tools/build_app.py — وتُرفع الملفات معاً.
--check: يتأكد أن الحزمتين مطابقتان لتجميع الأجزاء (يُستخدم في ci_check)."""
import hashlib, pathlib, sys
ROOT = pathlib.Path(__file__).resolve().parent.parent
PLACEHOLDER = "'__ADMIN_VER__'"


def bundle(sub):
    parts = sorted((ROOT / 'src' / sub).glob('*.js'))
    return parts, ''.join(p.read_text(encoding='utf-8') for p in parts)


aparts, admin = bundle('admin')
mparts, member = bundle('app')
if member.count(PLACEHOLDER) != 1:
    sys.exit('✗ src/app يجب أن يحوي ' + PLACEHOLDER + ' مرة واحدة (ADMIN_VER في 00-core.js)')
ver = hashlib.sha256(admin.encode('utf-8')).hexdigest()[:12]
member = member.replace(PLACEHOLDER, f"'{ver}'")
out = {ROOT / 'web' / 'js' / 'app.js': member, ROOT / 'web' / 'js' / 'admin.js': admin}
if '--check' in sys.argv:
    bad = [p.name for p, t in out.items() if not p.exists() or p.read_text(encoding='utf-8') != t]
    print('✓ app.js وadmin.js مطابقان لأجزائهما' if not bad else f'✗ {", ".join(bad)} غير مطابق لـ src — شغّل python3 tools/build_app.py')
    sys.exit(1 if bad else 0)
for p, t in out.items():
    p.write_text(t, encoding='utf-8')
print(f'✓ جُمِّع web/js/app.js من {len(mparts)} أجزاء ({len(member.encode()) // 1024} KB) '
      f'وweb/js/admin.js من {len(aparts)} أجزاء ({len(admin.encode()) // 1024} KB، v={ver})')
