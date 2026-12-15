-- 255: تقرير المزايا (BEN_REPORT): قائمة كل المستفيدين (للبحث الذكي والصفحات في شاشة «المزايا») — بطلب المستخدم 15 ديسمبر
select core.patch_function('api.handle_benefits(text,jsonb,uuid,uuid)'::regprocedure,
  $a$group by 1,2,3 order by t desc limit 20) tt), '[]')));$a$,
  $b$group by 1,2,3 order by t desc limit 20) tt), '[]'),
      'people', coalesce((select jsonb_agg(jsonb_build_object('person_id', person_id, 'full_name', full_name, 'job_id', job_id, 'workplace', workplace,
          'state', member_state, 'n', n, 'total', t) order by t desc) from (
          select b.person_id, pc.full_name, pc.job_id, pc.workplace, pc.member_state, count(*) n, sum(b.amount) t
          from benefits.all_benefits b join core.person_current pc on pc.id = b.person_id
          where b.status='فعّالة' and (v_year is null or extract(year from b.benefit_date)=v_year) group by 1,2,3,4,5) pp), '[]')));$b$);
revoke all on all functions in schema api from public, anon, authenticated;
