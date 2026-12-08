#!/usr/bin/env bash
# يتأكد أن كل أمر تستدعيه الواجهة call('X') له معالج فعلي في دوال قاعدة البيانات الحيّة.
# (اكتشف هذا الفحص فرع BANK_CHQ_ADMIN_DELETE المفقود — migration 126). يحتاج DB_URL (Session pooler).
set -euo pipefail
: "${DB_URL:?حدد DB_URL}"
# أوامر تُعالَج خارج قاعدة البيانات أو موجودة كتعليقات فقط
SKIP="MED_SSO_TOKEN"
acts=$(grep -ohE "call\('[A-Z0-9_]+'" web/js/*.js | sed "s/call('//;s/'//" | sort -u | grep -vxE "${SKIP// /|}" | paste -sd, -)
q="with a as (select unnest(string_to_array('$acts', ',')) x),
s as (select string_agg(prosrc, ' ') t from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname not in ('pg_catalog','information_schema','books','public'))
select x from a, s where strpos(t, '''' || x || '''') = 0 order by 1"
PSQL=${PSQL:-psql}
missing=$($PSQL "$DB_URL" -Atc "$q")
n=$(echo "$acts" | tr ',' '\n' | wc -l)
if [ -n "$missing" ]; then echo "✗ أوامر في الواجهة بلا معالج على الخادم:"; echo "$missing"; exit 1; fi
echo "✓ كل الأوامر ($n) لها معالج على الخادم"
