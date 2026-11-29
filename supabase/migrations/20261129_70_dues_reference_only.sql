-- قرار المستخدم (29/11): الـ 6 ج للعضو مرجع استرشادي فقط ولا تدخل الحسابات — الاشتراكات المستقطعة غير ثابتة شهرياً.
-- الأثر المالي والمحاسبي لحصة الاشتراكات يُثبت فقط من تحويلات النقابة العامة الفعلية (4101).
update finance.accounts set name = 'تحويلات النقابة العامة (حصة اللجنة من الاشتراكات ومخصصاتها)' where code = '4101';

-- وارد «حصة الاشتراكات» يُقيد على 4101 لا على المستحق 1204
select core.patch_function('treasury.receive(jsonb,text)'::regprocedure,
  $a$when 'حصة الاشتراكات' then '1204'$a$, $b$when 'حصة الاشتراكات' then '4101'$b$);

-- إيقاف الاستحقاق التقديري (مدين 1204 / دائن 4102)
select core.patch_function_re('api.handle_finpol(text,jsonb,uuid)'::regprocedure,
  '(elsif\s+p_action\s*=\s*''DUES_ACCRUE''\s+then)',
  '\1 return api.err(''الاستحقاق التقديري بـ 6 ج للعضو موقوف بقرار المستخدم (29/11): الأثر المالي لحصة الاشتراكات يُثبت فقط من تحويلات النقابة العامة الفعلية (حـ/ 4101).'');');

-- نوع العضو في بيانات طلب المنحة (لصيغة «العضوة» في الاستمارة)
select core.patch_function_re('api.grant_json(uuid)'::regprocedure,
  '''union_org'',(\s*)union_org,(\s*)''phone'',(\s*)phone\)',
  '''union_org'',\1union_org,\2''phone'',\3phone, ''gender'', (select gender from core.persons where id = r.person_id))');

revoke all on all functions in schema api from public, anon, authenticated;
revoke all on all functions in schema treasury from public, anon, authenticated;

-- بيانات (نُفّذت مرة واحدة): إلغاء خصم الكتب التجريبي 110 ج (XLS2025:BOOKS2:97047) — دفعة BOOKS2 المكررة.
