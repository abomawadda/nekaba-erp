-- 1) سجل الأعضاء: إرجاع مؤشر المتعلقات المالية (has_dues) لكل شخص حتى يُعرض المعاش/الوفاة/الاستقالة تلقائياً فقط إن كانت عليه متعلقات مالية مفتوحة
select core.patch_function('api.member_list(jsonb)'::regprocedure,
  $a$'national_id', b.national_id, 'email', b.email,$a$,
  $b$'national_id', b.national_id, 'email', b.email,
        'has_dues', (
          exists (select 1 from finance.lines fl where fl.person_id = b.id
                  and fl.account in ('1103','1201','1202','1203','2201','2202','2301')
                  group by fl.account having sum(fl.debit - fl.credit) <> 0)
          or exists (select 1 from treasury.payment_requests pr where pr.payee_person_id = b.id and pr.status not in ('مصروف','ملغى','مرفوض'))
          or exists (select 1 from activities.bookings bk where bk.person_id = b.id and bk.status = 'بانتظار السداد')
          or exists (select 1 from grants.requests gr where gr.person_id = b.id and gr.status in ('مقدَّم','ناقص مستندات','مستوفى','معتمد'))
          or exists (select 1 from activities.dev_orders dv where dv.person_id = b.id and dv.status not in ('ملغى','مرفوض','مسلّم'))
        ),$b$);

-- 2) التقرير السنوي: إضافة بيان النقابة العامة خلال فترة التقرير (بعدد ذكور وإناث الجمعية العمومية وتوزيع الحالات)
create or replace function api.report_overview(p_year int) returns jsonb language sql stable as $$
  with yr as (
    select coalesce(make_date(p_year,1,1), '1900-01-01'::date) d1,
           coalesce(make_date(p_year,12,31), '2999-12-31'::date) d2,
           least(coalesce(make_date(p_year,12,31), current_date), current_date) as_of
  ),
  gen_at as (
    select p.id, p.gender, p.retirement_date,
           coalesce(core.state_at(p.id, 'union_org', yr.as_of), core.state_at(p.id, 'union_org')) as uo,
           coalesce(core.state_at(p.id, 'member_state', yr.as_of), core.state_at(p.id, 'member_state')) as raw_st,
           yr.as_of
    from core.persons p, yr
    where p.hire_date is null or p.hire_date <= yr.as_of
  ),
  gen_only as (
    select id, gender,
           case when raw_st = 'نشط' and retirement_date is not null and retirement_date <= as_of then 'معاش'
                else coalesce(raw_st, 'غير محدد') end as st
    from gen_at
    where uo = 'النقابة العامة'
  )
  select jsonb_build_object(
    'year', p_year,
    'members', jsonb_build_object(
      'total', (select count(*) from core.person_current),
      'byOrg', (select jsonb_object_agg(coalesce(union_org,'غير محدد'), n) from (select union_org, count(*) n from core.person_current group by 1) q),
      'byState', (select jsonb_object_agg(coalesce(member_state,'غير محدد'), n) from (select member_state, count(*) n from core.person_current group by 1) q),
      'general', jsonb_build_object(
        'asOf', (select as_of from yr),
        'total', (select count(*) from gen_only),
        'ga', jsonb_build_object(
          'total', (select count(*) from gen_only where st = 'نشط'),
          'male', (select count(*) from gen_only where st = 'نشط' and gender = 'ذكر'),
          'female', (select count(*) from gen_only where st = 'نشط' and gender = 'أنثى'),
          'nog', (select count(*) from gen_only where st = 'نشط' and (gender is null or gender not in ('ذكر','أنثى')))
        ),
        'byState', coalesce((select jsonb_object_agg(st, n) from (select st, count(*) n from gen_only group by 1) q), '{}'::jsonb)
      )),
    'benefits', jsonb_build_object(
      'total', (select coalesce(sum(amount),0) from benefits.ledger, yr where status = 'فعّالة' and benefit_date between d1 and d2),
      'people', (select count(distinct person_id) from benefits.ledger, yr where status = 'فعّالة' and benefit_date between d1 and d2),
      'byCategory', coalesce((select jsonb_agg(jsonb_build_object('category', category, 'total', t, 'people', n) order by t desc)
        from (select category, sum(amount) t, count(distinct person_id) n from benefits.ledger, yr where status = 'فعّالة' and benefit_date between d1 and d2 group by 1) q), '[]')),
    'activities', coalesce((select jsonb_agg(jsonb_build_object('code', a.code, 'title', a.title, 'kind', a.kind, 'date', a.start_date, 'status', a.status,
        'people', (select count(*) from activities.booking_people bp join activities.bookings b on b.id = bp.booking_id where b.activity_id = a.id and b.status in ('مؤكد','منتهٍ')),
        'collected', (activities.summary(a.id)->>'collected')::numeric, 'subsidy', (activities.summary(a.id)->>'subsidy')::numeric,
        'expenses', (activities.summary(a.id)->>'expenses')::numeric) order by a.start_date desc)
      from activities.activities a, yr where a.start_date between d1 and d2 and a.status <> 'ملغى'), '[]'),
    'summer', coalesce((select jsonb_agg(jsonb_build_object('code', s.code, 'title', s.title, 'status', s.status) || activities.sum_summary(s.id) order by s.year desc)
      from activities.summer_seasons s where p_year is null or s.year = p_year), '[]'),
    'grants', jsonb_build_object(
      'byType', coalesce((select jsonb_agg(jsonb_build_object('type', t.name, 'paid', q.paid, 'amount', q.amt, 'open', q.open) order by t.sort)
        from grants.types t join (select type_code, count(*) filter (where status = 'مصروف') paid, coalesce(sum(amount) filter (where status = 'مصروف'),0) amt,
               count(*) filter (where status in ('مقدَّم','ناقص مستندات','مستوفى','معتمد')) open
             from grants.requests, yr where event_date between d1 and d2 group by 1) q on q.type_code = t.code), '[]')),
    'devices', jsonb_build_object('offers', (select count(*) from activities.dev_offers, yr where created_at::date between d1 and d2),
      'bookings', (select count(*) from activities.dev_orders, yr where created_at::date between d1 and d2 and status not in ('ملغى','مرفوض')),
      'delivered', (select count(*) from activities.dev_orders, yr where created_at::date between d1 and d2 and status = 'مسلّم')),
    'finance', jsonb_build_object(
      'revenue', (select coalesce(sum(l.credit - l.debit),0) from finance.lines l join finance.entries e on e.id = l.entry_id join finance.accounts ac on ac.code = l.account, yr
                  where ac.type = 'إيرادات' and e.entry_date between d1 and d2),
      'expense', (select coalesce(sum(l.debit - l.credit),0) from finance.lines l join finance.entries e on e.id = l.entry_id join finance.accounts ac on ac.code = l.account, yr
                  where ac.type = 'مصروفات' and e.entry_date between d1 and d2),
      'byAccount', coalesce((select jsonb_agg(jsonb_build_object('code', code, 'name', name, 'type', type, 'amount', amt) order by type, abs(amt) desc)
        from (select ac.code, ac.name, ac.type, sum(case when ac.type = 'إيرادات' then l.credit - l.debit else l.debit - l.credit end) amt
              from finance.lines l join finance.entries e on e.id = l.entry_id join finance.accounts ac on ac.code = l.account, yr
              where ac.type in ('إيرادات','مصروفات') and e.entry_date between d1 and d2 group by 1,2,3 having sum(l.debit - l.credit) <> 0) q), '[]'),
      'bank', (select coalesce(sum(debit - credit),0) from finance.lines where account = '1102'),
      'cash', (select coalesce(sum(debit - credit),0) from finance.lines where account = '1101'),
      'custody', (select coalesce(sum(debit - credit),0) from finance.lines where account = '1103')),
    'years', (select jsonb_agg(y order by y desc) from (select distinct extract(year from entry_date)::int y from finance.entries
              union select distinct extract(year from benefit_date)::int from benefits.ledger) q))
$$;

revoke all on all functions in schema api from public, anon, authenticated;
