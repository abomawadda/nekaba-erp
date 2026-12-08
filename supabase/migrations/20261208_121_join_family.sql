-- 121: أفراد الأسرة من صفحة رابط التسجيل
-- JOIN_SUBMIT يقبل family[] (حتى 15 فرداً) ويُدرجهم بنفس تحقق محرر الأسرة (core.family_prepare)،
-- والكل في نفس العملية: أي خطأ في فرد يلغي التسجيل كله برسالة واضحة. JOIN_INFO يُرجع قائمتي relation وedu_stage.

select core.patch_function('api.join_public(text,jsonb)'::regprocedure,
  $a$ph text := core.norm_mobile(f->>'phone'); hd date; v_id uuid; k text; eff date;$a$,
  $b$ph text := core.norm_mobile(f->>'phone'); hd date; v_id uuid; k text; eff date; fm jsonb;$b$);

select core.patch_function('api.join_public(text,jsonb)'::regprocedure,
  $a$  update core.join_links set uses = uses + 1 where token = l.token;$a$,
  $b$  if jsonb_typeof(p->'family') = 'array' then
    if jsonb_array_length(p->'family') > 15 then return api.err('أقصى عدد لأفراد الأسرة 15.'); end if;
    for fm in select value from jsonb_array_elements(p->'family') loop
      if api.t(fm,'full_name') is null or api.t(fm,'relation') is null then
        raise exception 'اكتب اسم وصلة قرابة كل فرد من أفراد الأسرة.'; end if;
      fm := core.family_prepare(fm - 'id', v_id, false);
      insert into core.family_members(person_id, full_name, relation, gender, birth_date, national_id, edu_stage, special_needs)
      values (v_id, api.t(fm,'full_name'), api.t(fm,'relation'), api.t(fm,'gender'), (api.t(fm,'birth_date'))::date,
              api.t(fm,'national_id'), api.t(fm,'edu_stage'), coalesce((fm->>'special_needs')::boolean, false));
    end loop;
  end if;
  update core.join_links set uses = uses + 1 where token = l.token;$b$);

select core.patch_function('api.join_public(text,jsonb)'::regprocedure,
  $a$'emergency_relation','school_type')$a$,
  $b$'emergency_relation','school_type','relation','edu_stage')$b$);

revoke all on all functions in schema api from public, anon, authenticated;
