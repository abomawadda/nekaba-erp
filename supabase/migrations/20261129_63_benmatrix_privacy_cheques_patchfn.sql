-- 1) كشف الدعم المجمّع: إزالة الرقم القومي والموبايل من الاستجابة (الخصوصية تُطبَّق على الخادم لا الواجهة فقط)
create or replace function api.ben_matrix(p jsonb, uid uuid)
returns jsonb language plpgsql stable security definer set search_path to 'core','public' as $$
declare v_from date := nullif(p->>'from','')::date; v_to date := nullif(p->>'to','')::date;
begin
  if not core.can(uid,'benefits.view') then return api.err('غير مسموح.'); end if;
  return api.ok(jsonb_build_object('rows', coalesce((
    select jsonb_agg(r order by (r->>'total')::numeric desc) from (
      select jsonb_build_object(
        'person_id', pe.id, 'job_id', pe.job_id, 'name', pe.full_name,
        'workplace', core.state_at(pe.id,'workplace',current_date),
        'union_org', core.state_at(pe.id,'union_org',current_date),
        'state', core.state_at(pe.id,'member_state',current_date),
        'total', x.total, 'cats', x.cats) r
      from core.persons pe
      join (select b.person_id, sum(b.amount) total, jsonb_object_agg(b.category, b.amount) cats from (
              select person_id, category, sum(amount) amount from benefits.all_benefits
              where status='فعّالة' and (v_from is null or benefit_date>=v_from) and (v_to is null or benefit_date<=v_to)
              group by 1,2) b group by 1) x on x.person_id = pe.id
    ) q), '[]'::jsonb)));
end $$;

-- 2) تصحيح بطلب المستخدم: تاريخ صرف الشيكين 63267394 و63267395 = تاريخ إصدارهما (كان 2026-11-27 بالخطأ)
update treasury.cheques set cleared_date = issue_date
where cheque_no in ('63267394','63267395') and cleared_date = date '2026-11-27';

-- 3) أداة للتعديل الجراحي الآمن: ترفض إن لم توجد المرساة (بدلاً من replace صامت)
create or replace function core.patch_function(p_fn regprocedure, p_anchor text, p_new text)
returns void language plpgsql as $$
declare d text := pg_get_functiondef(p_fn);
begin
  if position(p_anchor in d) = 0 then
    raise exception 'patch_function: المرساة غير موجودة في % — لم يُطبَّق شيء', p_fn;
  end if;
  execute replace(d, p_anchor, p_new);
end $$;

revoke all on all functions in schema api from public, anon, authenticated;
revoke all on all functions in schema core from public, anon, authenticated;
