#!/usr/bin/env bash
# دوال/متغيرات غير معرّفة في الواجهة (اكتشف chequeVoucherHTML — PR #145). المتغيرات العامة من ملفات js الأخرى مذكورة هنا.
#  1) حزمة العضو web/js/app.js وحدها: أي اسم غير معرّف فيها خطأ — ومنه أي استدعاء لدالة معرّفة في حزمة الإدارة فقط
#     (حزمة الإدارة لا تُحمَّل للأعضاء؛ الوصول إليها عبر ADM.routes / ADM.bind فقط).
#  2) الحزمتان معاً (app.js ثم admin.js كما في المتصفح): لا أسماء غير معرّفة ولا تعريف مكرر بين الحزمتين.
set -euo pipefail
cd "$(dirname "$0")/.."
ESL=(npx -y eslint@8 --no-eslintrc --env browser,es2022 --parser-options=ecmaVersion:2022
  --global qrcode,nkTheme,natidInfo,nkDraftsClear,XLSX,Chart,html2canvas,jspdf,supabase,Reayati,NkSocial,NkMedical)
RULES='{"no-undef":"error","no-dupe-keys":"error","no-unreachable":"error","no-dupe-else-if":"error","use-isnan":"error"}'
if ! "${ESL[@]}" --rule "$RULES" web/js/app.js; then
  echo "✗ حزمة العضو (app.js) تستخدم اسماً غير معرّف فيها — إن كان معرّفاً في src/admin فانقله إلى src/app أو استدعه عبر ADM"; exit 1
fi
cat web/js/app.js web/js/admin.js | "${ESL[@]}" --rule "$RULES" --rule '{"no-redeclare":"error"}' --stdin --stdin-filename bundles.js
echo "✓ لا دوال غير معرّفة، وحزمة العضو لا تعتمد على حزمة الإدارة"
