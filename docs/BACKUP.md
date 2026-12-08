# النسخ الاحتياطي والاسترجاع

## ما الذي يُنسخ
- **كل ليلة 01:17 (القاهرة)** يشغّل GitHub Actions `.github/workflows/backup.yml`:
  1. يعدّ صفوف كل جداول المنظومة.
  2. يأخذ نسخة `pg_dump` من schemas المنظومة فقط:
     `activities api audit benefits core finance governance grants hr legacy medical social treasury`
     (لا يشمل `books` ولا `public` ولا `auth`/`storage` — منظومة الكتب لها نظامها، والصور/الملفات في Storage لا تُنسخ هنا).
  3. **يسترجعها فعلياً** في قاعدة Postgres 17 مؤقتة ويتأكد أن كل جدول مسترجع لا يقل عن عدد صفوفه في المصدر — فشل هذه الخطوة = النسخة غير صالحة (يصلك بريد فشل من GitHub).
  4. يشفّرها AES-256 بعبارة السر ويرفعها كـ Artifact يُحفظ **30 يوماً**.
- التشغيل يدوياً في أي وقت: Actions → «نسخة احتياطية ليلية» → Run workflow.

## الإعداد (مرة واحدة)
في GitHub: Settings → Secrets and variables → Actions → New repository secret:
| السر | القيمة |
|---|---|
| `SUPABASE_DB_URL` | من Supabase: زر **Connect** → **Session pooler** (ليس Direct — خوادم GitHub لا تدعم IPv6). ضع كلمة مرور قاعدة البيانات مكان `[YOUR-PASSWORD]` |
| `BACKUP_PASSPHRASE` | عبارة سر طويلة تختارها. **احفظها في مكان آمن خارج GitHub** — بدونها لا تُفك أي نسخة |

## الاسترجاع (عند الكارثة)
1. نزّل الملف `erp-YYYY-MM-DD.dump.gpg` من صفحة التشغيل في Actions.
2. فك التشفير:
   `gpg --decrypt -o erp.dump erp-YYYY-MM-DD.dump.gpg`
3. **جرّب أولاً في قاعدة جديدة** (مشروع Supabase جديد أو Postgres محلي):
   `pg_restore -d "<رابط القاعدة الجديدة>" --no-owner --no-acl erp.dump`
4. للاسترجاع فوق المشروع الأصلي: لا تفعل ذلك إلا بعد التأكد من النسخة، ويُفضَّل استرجاع جداول بعينها (`pg_restore -t <جدول> -n <schema>`) بدل الكل.

## ملاحظات
- إن كانت خطة Supabase مدفوعة فلديها نسخ يومية خاصة بها أيضاً (Database → Backups) — هذه النسخة إضافية ومستقلة عنها.
- النسخة تحتوي بيانات شخصية: لا تشاركها، ولا ترفعها خارج Artifacts المستودع الخاص.
