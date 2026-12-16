-- 256: المزايا التجميعية — المستفيدون من بند معيّن (BEN_CAT_PEOPLE) لعرضهم وطباعتهم PDF — بطلب المستخدم 15 ديسمبر
select core.patch_function('api.handle_benefits(text,jsonb,uuid,uuid)'::regprocedure,
  $a$  elsif p_action = 'BEN_REPORT' then$a$,
  $b$  elsif p_action = 'BEN_CAT_PEOPLE' then
    return api.ok(jsonb_build_object('year', v_year, 'kind', p->>'kind', 'category', p->>'category',
      'people', coalesce((select jsonb_agg(jsonb_build_object('person_id', person_id, 'full_name', full_name, 'job_id', job_id, 'workplace', workplace,
          'state', member_state, 'n', n, 'total', t, 'last', d) order by t desc, full_name) from (
          select b.person_id, pc.full_name, pc.job_id, pc.workplace, pc.member_state, count(*) n, sum(b.amount) t, max(b.benefit_date) d
          from benefits.all_benefits b join core.person_current pc on pc.id = b.person_id
          where b.status='فعّالة' and (v_year is null or extract(year from b.benefit_date)=v_year)
            and b.category is not distinct from nullif(p->>'category','') and (nullif(p->>'kind','') is null or b.kind = p->>'kind')
          group by 1,2,3,4,5) pp), '[]')));
  elsif p_action = 'BEN_REPORT' then$b$);
revoke all on all functions in schema api from public, anon, authenticated;
