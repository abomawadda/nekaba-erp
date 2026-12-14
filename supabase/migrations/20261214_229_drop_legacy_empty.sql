-- 229: حذف جداول أرشيف بلا قيمة بموافقة المستخدم: legacy.raw (فارغ) و legacy.public_wehub_state_20261128 (سجل واحد من الموقع القديم)
drop table if exists legacy.raw;
drop table if exists legacy.public_wehub_state_20261128;
