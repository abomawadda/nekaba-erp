-- المرحلة 59: كشف الدعم المجمع (صف لكل عضو × أعمدة المزايا) — قراءة فقط
create or replace function api.ben_matrix(p jsonb, uid uuid)
returns jsonb language plpgsql stable security definer set search_path to 'core','public' as $$
declare v_from date := nullif(p->>'from','')::date; v_to date := nullif(p->>'to','')::date;
begin
  if not core.can(uid,'benefits.view') then return api.err('غير مسموح.'); end if;
  return api.ok(jsonb_build_object('rows', coalesce((
    select jsonb_agg(r order by (r->>'total')::numeric desc) from (
      select jsonb_build_object(
        'person_id', pe.id, 'job_id', pe.job_id, 'name', pe.full_name, 'national_id', pe.national_id, 'phone', pe.phone,
        'workplace', core.state_at(pe.id,'workplace',current_date),
        'union_org', core.state_at(pe.id,'union_org',current_date),
        'state', core.state_at(pe.id,'member_state',current_date),
        'total', x.total, 'cats', x.cats) r
      from core.persons pe
      join (select b.person_id, sum(b.amount) total, jsonb_object_agg(b.category, b.s) cats from (
              select person_id, category, sum(amount) amount, sum(amount) s from benefits.all_benefits
              where status='فعّالة' and (v_from is null or benefit_date>=v_from) and (v_to is null or benefit_date<=v_to)
              group by 1,2) b group by 1) x on x.person_id = pe.id
    ) q), '[]'::jsonb)));
end $$;

do $$
declare d text;
begin
  d := pg_get_functiondef('api.handle(text,jsonb,jsonb)'::regprocedure);
  d := replace(d, $a$elsif p_action like 'BEN\_%' then return api.handle_benefits$a$, $a$elsif p_action = 'BEN_MATRIX' then return api.ben_matrix(p, uid);
    elsif p_action like 'BEN\_%' then return api.handle_benefits$a$);
  execute d;
end $$;
