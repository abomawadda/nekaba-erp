-- إضافة عدد الخدمات (مثل إقرارات الذمة المالية ذات القيمة 0) إلى مخرجات api.ben_matrix
-- حتى يظهر المستفيدون من خدمات غير نقدية بوضوح في كشف الدعم المجمع دون صفوف تبدو فارغة
create or replace function api.ben_matrix(p jsonb, uid uuid)
returns jsonb language plpgsql stable security definer set search_path to 'core', 'public' as $$
declare v_from date := nullif(p->>'from','')::date; v_to date := nullif(p->>'to','')::date;
begin
  if not core.can(uid,'benefits.view') then return api.err('غير مسموح.'); end if;
  return api.ok(jsonb_build_object('rows', coalesce((
    select jsonb_agg(r order by (r->>'total')::numeric desc, r->>'name') from (
      select jsonb_build_object(
        'person_id', pe.id, 'job_id', pe.job_id, 'name', pe.full_name,
        'workplace', core.state_at(pe.id,'workplace',current_date),
        'union_org', core.state_at(pe.id,'union_org',current_date),
        'state', core.state_at(pe.id,'member_state',current_date),
        'total', x.total, 'cats', x.cats, 'counts', x.counts) r
      from core.persons pe
      join (
        select b.person_id, sum(b.amount) total,
               jsonb_object_agg(b.category, b.amount) cats,
               jsonb_object_agg(b.category, b.cnt) counts
        from (
          select person_id, category, sum(amount) amount,
                 sum(coalesce(nullif(substring(notes from 'تسليم\s+([0-9]+)\s+إقرار'), '')::int, 1)) cnt
          from benefits.all_benefits
          where status='فعّالة' and (v_from is null or benefit_date>=v_from) and (v_to is null or benefit_date<=v_to)
          group by 1,2
        ) b group by 1
      ) x on x.person_id = pe.id
    ) q), '[]'::jsonb)));
end $$;

revoke all on all functions in schema api from public, anon, authenticated;
