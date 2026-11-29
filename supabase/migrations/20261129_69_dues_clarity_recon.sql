-- توضيح بنود الإيرادات (29 نوفمبر، بطلب المستخدم):
-- حصة اللجنة 6 ج من اشتراك العضو تصل ضمن تحويلات النقابة العامة (4101)، و4201 لاشتراكات الأنشطة والرحلات فقط، و4102 لم يُستخدم.
update finance.accounts set name = 'تحويلات النقابة العامة (تشمل حصة اللجنة 6 ج من اشتراك العضو)' where code = '4101';
update finance.accounts set name = 'اشتراكات الأعضاء في الأنشطة والرحلات' where code = '4201';

-- مطابقة سنوية: التحويلات الواردة على 4101 مقابل الحصة المتوقعة (أعضاء النقابة العامة النشطون منتصف السنة × 6 ج × الشهور)
create or replace function api.dues_recon() returns jsonb language sql stable set search_path to 'core','public','extensions','pg_temp' as $$
  with yrs as (select generate_series(coalesce((select min(extract(year from e.entry_date))::int from finance.lines l join finance.entries e on e.id = l.entry_id where l.account = '4101'), extract(year from current_date)::int), extract(year from current_date)::int) y),
  t as (select extract(year from e.entry_date)::int y, sum(l.credit - l.debit) amt, count(distinct e.id) n
        from finance.lines l join finance.entries e on e.id = l.entry_id where l.account = '4101' group by 1),
  r as (select coalesce((core.setting('DUES_SPLIT')->>'local')::numeric, 6) rate)
  select coalesce(jsonb_agg(jsonb_build_object('year', yrs.y, 'transfers', coalesce(t.amt, 0), 'count', coalesce(t.n, 0),
      'members', m.c, 'months', case when yrs.y = extract(year from current_date)::int then extract(month from current_date)::int else 12 end,
      'expected', m.c * r.rate * case when yrs.y = extract(year from current_date)::int then extract(month from current_date)::int else 12 end,
      'rate', r.rate) order by yrs.y desc), '[]'::jsonb)
  from yrs cross join r left join t on t.y = yrs.y
  cross join lateral (select finance.dues_members(make_date(yrs.y, 6, 30)) c) m
$$;
select core.patch_function_re('api.handle_finpol(text,jsonb,uuid)'::regprocedure,
  '''DUES_STATUS''(\s+)then(\s+)return(\s+)api\.ok\(jsonb_build_object\(''status'',\s*api\.dues_status\(\),',
  '''DUES_STATUS''\1then\2return\3api.ok(jsonb_build_object(''status'', api.dues_status(), ''recon'', api.dues_recon(),');
revoke all on all functions in schema api from public, anon, authenticated;

-- بيانات (نُفّذت مرة واحدة): إلغاء خصم الكتب التجريبي 227 ج (XLS2025:BOOKS2:105303) — دفعة BOOKS2 مكررة؛ الحالة «ملغاة» مع السبب، دون حذف.
