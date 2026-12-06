#!/usr/bin/env python3
"""تجميع web/js/app.js من أجزائه في src/app/*.js (بالترتيب الأبجدي للأسماء).
التعديل يكون في src/app ثم: python3 tools/build_app.py — ويُرفع الملفان معاً.
--check: يتأكد أن web/js/app.js مطابق لتجميع الأجزاء (يُستخدم في ci_check)."""
import pathlib, sys
ROOT = pathlib.Path(__file__).resolve().parent.parent
parts = sorted((ROOT / 'src' / 'app').glob('*.js'))
built = ''.join(p.read_text(encoding='utf-8') for p in parts)
target = ROOT / 'web' / 'js' / 'app.js'
if '--check' in sys.argv:
    ok = target.exists() and target.read_text(encoding='utf-8') == built
    print('✓ app.js مطابق لأجزائه' if ok else '✗ app.js غير مطابق لـ src/app — شغّل python3 tools/build_app.py')
    sys.exit(0 if ok else 1)
target.write_text(built, encoding='utf-8')
print(f'✓ جُمِّع web/js/app.js من {len(parts)} أجزاء ({built.count(chr(10)) + 1} سطراً)')
