#!/usr/bin/env python3
"""فحوصات CI لمنصة النقابة — لا تحتاج اتصالاً بقاعدة البيانات ولا أسراراً.
1) لا بيانات شخصية (رقم قومي 14 رقماً / موبايل مصري) في الملفات المنشورة.
2) migrations الجديدة: كل ما يعرّف/يعدّل دوالاً ينتهي بـ revoke، والتعديل الجراحي عبر core.patch_function[_re] فقط.
3) لا كتابة على منظومة الكتب أو public (CLAUDE.md).
"""
import pathlib, re, subprocess, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
errors = []

# 1) البيانات الشخصية
SAFE = {'01012345678', '01111111111', '28501011234577'}
SAFE_RE = re.compile(r'^(2990000000\d{4}|0100000000\d)$')
PII = re.compile(r'(?<!\d)(?:[23]\d{13}|01[0125]\d{8})(?!\d)')
tracked = subprocess.run(['git', 'ls-files'], cwd=ROOT, capture_output=True, text=True, check=True).stdout.split()
for rel in tracked:
    if not rel.endswith(('.js', '.mjs', '.sql', '.md', '.py', '.html', '.json', '.css')):
        continue
    text = (ROOT / rel).read_text(encoding='utf-8', errors='ignore')
    for n, line in enumerate(text.splitlines(), 1):
        for m in PII.findall(line):
            if m not in SAFE and not SAFE_RE.match(m):
                errors.append(f'{rel}:{n}: رقم يشبه بيانات شخصية ({m[:3]}…) — البيانات الشخصية لا تُرفع للمستودع')

# 4) اختبارات الانحدار محفوظة وتنتهي دائماً بـ raise (rollback) فلا تكتب على البيانات
T = ROOT / 'tests' / 'sql' / 'regression.sql'
if not T.exists():
    errors.append('tests/sql/regression.sql غير موجود')
elif 'raise exception using message' not in T.read_text(encoding='utf-8'):
    errors.append('tests/sql/regression.sql: يجب أن ينتهي بـ raise حتى يُلغى كل ما كتبته الاختبارات')

# 5) الواجهة: web/js/app.js يُجمَّع من src/app/*.js ولا يُعدَّل مباشرة
_b = subprocess.run([sys.executable, str(ROOT / 'tools' / 'build_app.py'), '--check'], capture_output=True, text=True)
if _b.returncode != 0:
    errors.append('web/js/app.js غير مطابق لأجزائه في src/app — عدّل الأجزاء ثم شغّل: python3 tools/build_app.py')
_d = subprocess.run([sys.executable, str(ROOT / 'tools' / 'build_dark.py'), '--check'], capture_output=True, text=True)
if _d.returncode != 0:
    errors.append('web/dark.css غير مطابق لـ web/app.css — شغّل: python3 tools/build_dark.py')

# 2، 3) migrations الجديدة (من 29 نوفمبر 2026؛ ما قبلها مطبّق ومراجَع)
CUTOFF = '20261129'
DEFINES = re.compile(r'create\s+(or\s+replace\s+)?function|patch_function', re.I)
RAW_PATCH = re.compile(r'replace\s*\(\s*\w+\s*,|execute\s+replace\s*\(', re.I)
BOOKS_WRITE = re.compile(r'\b(insert\s+into|update|delete\s+from|alter\s+table|drop\s+\w+|create\s+(or\s+replace\s+)?\w+)\s+(books|public)\.', re.I)
for f in sorted((ROOT / 'supabase' / 'migrations').glob('*.sql')):
    if f.name[:8] < CUTOFF:
        continue
    sql = f.read_text(encoding='utf-8')
    body = re.sub(r'--[^\n]*', '', sql)
    # For patch-only migrations, require a matching revoke for every patched signature.
    if DEFINES.search(body) and not re.search(r'revoke\s+all\s+on\s+all\s+functions', body, re.I):
        compact = re.sub(r'\s+', '', body.lower())
        targets = re.findall(r"core\.patch_function(?:_re)?\('([\w.]+\([\w.,]*\))'::regprocedure,", compact)
        scoped = (targets and len(targets) == len(DEFINES.findall(body))
                  and all(f'revokeallonfunction{fn}frompublic,anon,authenticated;' in compact for fn in targets))
        if not scoped:
            errors.append(f'{f.name}: يلزم سحب صلاحيات public وanon وauthenticated من كل دالة معدّلة')
    if RAW_PATCH.search(body) and 'patch_function' not in body and 'create or replace function core.patch_function' not in body.lower():
        errors.append(f'{f.name}: تعديل جراحي بـ replace() مباشر — استخدم core.patch_function أو core.patch_function_re (ترفض إن غابت المرساة)')
    # استثناء صريح بموافقة المستخدم: علامة «ci:books-write-approved» في الملف نفسه مع السبب (يُسجَّل في سجل القرارات)
    if BOOKS_WRITE.search(body) and 'ci:books-write-approved' not in sql:
        errors.append(f'{f.name}: كتابة على schema books أو public — ممنوع (المنظومات الأخرى قراءة فقط)')

if errors:
    print('✗ فشل فحص CI:'); [print('  - ' + e) for e in errors]; sys.exit(1)
print(f'✓ فحص CI: {len(tracked)} ملفاً بلا بيانات شخصية، وmigrations الجديدة سليمة')
