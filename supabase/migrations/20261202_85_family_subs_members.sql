-- اشتراك الرعاية الطبية للأسرة: عدد الأفراد المشتركين لكل موظف من شيت الرعاية (تحميل بيانات تم مباشرة على القاعدة دون رفع أرقام للمستودع)
alter table medical.family_subs add column if not exists members int;
comment on column medical.family_subs.amount is 'غير مستخدم — المرجع عدد أفراد الأسرة المشتركين (members)';
-- الدرجات خارج جدول hr.ladder (مدير إدارة، محام أول، الأولى) مستبعدة من حركات الترقية بقرار الإدارة.
