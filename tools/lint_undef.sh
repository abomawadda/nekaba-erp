#!/usr/bin/env bash
# دوال/متغيرات غير معرّفة في app.js (اكتشف chequeVoucherHTML — PR #145). المتغيرات العامة من ملفات js الأخرى مذكورة هنا.
set -euo pipefail
npx -y eslint@8 --no-eslintrc --env browser,es2022 --parser-options=ecmaVersion:2022 \
  --rule '{"no-undef":"error","no-dupe-keys":"error","no-unreachable":"error","no-dupe-else-if":"error","use-isnan":"error"}' \
  --global qrcode,nkTheme,natidInfo,nkDraftsClear,XLSX,Chart,html2canvas,jspdf,supabase,Reayati,NkSocial,NkMedical \
  web/js/app.js
echo "✓ لا دوال غير معرّفة"
