#!/usr/bin/env bash
# يشغّل tests/sql/regression.sql على قاعدة البيانات الحيّة. الكتلة تنتهي دائماً بـ raise ⇒ لا يُحفظ شيء.
# يحتاج DB_URL (Session pooler لمشروع mynekaba). يخرج بـ 0 فقط إن ظهرت «نجحت كل الاختبارات».
set -uo pipefail
: "${DB_URL:?حدد DB_URL}"
PSQL=${PSQL:-psql}
# مهلة للحماية من الأقفال: لا يتجاوز الاختبار دقيقتين ولا ينتظر قفلاً أكثر من 10 ثوانٍ
out=$(PGOPTIONS="-c statement_timeout=120000 -c lock_timeout=10000" \
  $PSQL "$DB_URL" -X -q -v ON_ERROR_STOP=0 -f "$(dirname "$0")/../tests/sql/regression.sql" 2>&1)
echo "$out"
if echo "$out" | grep -q 'نجحت كل الاختبارات'; then exit 0; fi
[ -n "${GITHUB_ACTIONS:-}" ] && echo "::error::فشلت اختبارات الانحدار"
exit 1
