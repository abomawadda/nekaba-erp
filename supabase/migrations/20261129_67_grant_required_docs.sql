-- المستندات المطلوبة للمنحة ديناميكياً حسب النوع وصلة المستفيد ونوع العضو (مصدر واحد للمدير والعضو والطباعة)
create or replace function grants.required_docs(p_type text, p_rel text, p_gender text)
returns text[] language plpgsql stable set search_path to 'core','public','extensions','pg_temp' as $$
declare d text[] := array['شيت مفردات مرتب حديث للعضو', 'صورة البطاقة الشخصية للعضو'];
        fem boolean := coalesce(p_gender,'') = 'أنثى'; child boolean := coalesce(p_rel,'') in ('ابن','ابنة');
begin
  if p_type = 'DEATH' then
    d := d || 'صورة شهادة الوفاة'::text;
    if p_rel = 'أم' then d := d || 'صورة شهادة ميلاد العضو'::text; end if;
    if p_rel in ('زوج','زوجة') then d := d || 'صورة قسيمة الزواج'::text; end if;
    if fem and child then d := d || 'صورة شهادة ميلاد الابن أو الابنة المتوفى'::text; end if;
  elsif p_type = 'MARRIAGE' then
    d := d || 'صورة قسيمة الزواج للحالة'::text;
    if child then d := d || 'صورة بطاقة الابن أو الابنة المتزوجة'::text; end if;
    if fem and child then d := d || 'صورة شهادة ميلاد الابن أو الابنة'::text; end if;
  else
    d := d || coalesce((select t.docs from grants.types t where t.code = p_type), '{}'::text[]);
  end if;
  return d;
end $$;

-- التقديم يستخدم القائمة الديناميكية بدل قائمة النوع الثابتة
select core.patch_function('grants.apply(uuid,jsonb,text)'::regprocedure,
  $a$from unnest(t.docs) d)$a$,
  $b$from unnest(grants.required_docs(t.code, v_rel, me.gender)) d)$b$);

-- إجراء للواجهة: قائمة المستندات قبل التقديم (العضو لنفسه، أو الموظف لعضو محدد)
select core.patch_function('api.handle_grants(text,jsonb,uuid,uuid)'::regprocedure,
  $a$if p_action = 'GRT_TYPES' then$a$,
  $b$if p_action = 'GRT_REQ_DOCS' then
    return api.ok(jsonb_build_object('docs', to_jsonb(grants.required_docs(p->>'type', coalesce(nullif(p->>'relation',''),'العضو'),
      (select gender from core.persons where id = coalesce((nullif(p->>'person_id',''))::uuid, api.pid_by_job(nullif(trim(p->>'person_job'),'')), pid))))));
  elsif p_action = 'GRT_TYPES' then$b$);

revoke all on all functions in schema api from public, anon, authenticated;
revoke all on all functions in schema grants from public, anon, authenticated;
