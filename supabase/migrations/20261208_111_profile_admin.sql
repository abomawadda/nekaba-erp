-- ملف العضو — المرحلة 5: شاشات الإدارة
-- PADM_COMPLETENESS: تقرير اكتمال الملفات (توزيع، نقص كل حقل، متوسط كل جهة عمل، الأقل اكتمالاً) — profile.view
-- PADM_NID_ISSUES: فروق الرقم القومي (غير صالح، ميلاد/نوع مخالف للمستنتج) للأعضاء وأفراد الأسر — profile.view
-- PADM_NID_FIX: تطبيق المستنتج من الرقم القومي على سجل واحد (ميلاد/نوع) — profile.edit، بسبب يُسجَّل في التدقيق

create or replace function api.handle_profile_admin(p_action text, p jsonb, uid uuid)
returns jsonb language plpgsql security definer
set search_path = core, public, extensions, pg_temp as $$
declare info jsonb; v_id uuid;
begin
  if p_action = 'PADM_COMPLETENESS' then
    if not core.can(uid, 'profile.view') then return api.err('غير مسموح.'); end if;
    return api.ok((
      with c as (
        select pc.id, pc.job_id, pc.full_name, pc.workplace, pc.member_state, core.profile_completeness(pc.id) cp
        from core.person_current pc
        where coalesce(api.t(p,'workplace'), pc.workplace) is not distinct from pc.workplace
          and coalesce(pc.member_state,'') not in ('متوفى','انتهاء')),
      m as (select c.id, x->>'field' f, x->>'label' l from c, jsonb_array_elements(c.cp->'missing') x)
      select jsonb_build_object(
        'total', (select count(*) from c),
        'avg', (select round(avg((cp->>'pct')::int)) from c),
        'bands', (select jsonb_build_object(
            'full', count(*) filter (where (cp->>'pct')::int = 100),
            'high', count(*) filter (where (cp->>'pct')::int between 75 and 99),
            'mid',  count(*) filter (where (cp->>'pct')::int between 50 and 74),
            'low',  count(*) filter (where (cp->>'pct')::int < 50)) from c),
        'fields', coalesce((select jsonb_agg(jsonb_build_object('field', f, 'label', l, 'missing', n) order by n desc)
            from (select f, l, count(*) n from m group by f, l) z), '[]'),
        'workplaces', coalesce((select jsonb_agg(jsonb_build_object('workplace', w, 'count', n, 'avg', a) order by a)
            from (select coalesce(workplace,'—') w, count(*) n, round(avg((cp->>'pct')::int)) a from c group by 1) z), '[]'),
        'lowest', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'job_id', job_id, 'full_name', full_name, 'workplace', workplace,
            'pct', (cp->>'pct')::int, 'missing', (select string_agg(x->>'label', '، ') from jsonb_array_elements(cp->'missing') x)) order by (cp->>'pct')::int, job_id)
            from (select * from c order by (cp->>'pct')::int, job_id limit 300) z), '[]'))));

  elsif p_action = 'PADM_NID_ISSUES' then
    if not core.can(uid, 'profile.view') then return api.err('غير مسموح.'); end if;
    return api.ok(jsonb_build_object('items', coalesce((select jsonb_agg(r order by r->>'kind', r->>'job_id') from (
      select jsonb_build_object('kind', 'member', 'id', x.id, 'person_id', x.id, 'job_id', x.job_id, 'full_name', x.full_name,
        'national_id', x.national_id, 'birth_date', x.birth_date, 'gender', x.gender,
        'nid_birth', i->>'birthDate', 'nid_gender', i->>'gender', 'valid', (i->>'valid')::boolean, 'error', i->>'error') r
      from core.persons x, lateral core.natid_info(x.national_id) i
      where x.national_id is not null and (not (i->>'valid')::boolean
        or x.birth_date is distinct from (i->>'birthDate')::date or x.gender is distinct from i->>'gender')
      union all
      select jsonb_build_object('kind', 'family', 'id', f.id, 'person_id', x.id, 'job_id', x.job_id,
        'full_name', f.full_name || ' (' || f.relation || ' ' || x.full_name || ')',
        'national_id', f.national_id, 'birth_date', f.birth_date, 'gender', f.gender,
        'nid_birth', i->>'birthDate', 'nid_gender', i->>'gender', 'valid', (i->>'valid')::boolean, 'error', i->>'error')
      from core.family_members f join core.persons x on x.id = f.person_id, lateral core.natid_info(f.national_id) i
      where f.active and f.national_id is not null and (not (i->>'valid')::boolean
        or f.birth_date is distinct from (i->>'birthDate')::date or f.gender is distinct from i->>'gender')
    ) q), '[]')));

  elsif p_action = 'PADM_NID_FIX' then   -- {kind, id, reason}
    if not core.can(uid, 'profile.edit') then return api.err('غير مسموح.'); end if;
    if api.t(p,'reason') is null then return api.err('السبب مطلوب.'); end if;
    perform set_config('erp.reason', api.t(p,'reason'), true);
    v_id := (p->>'id')::uuid;
    if p->>'kind' = 'family' then
      select core.natid_info(national_id) into info from core.family_members where id = v_id;
    else
      select core.natid_info(national_id) into info from core.persons where id = v_id;
    end if;
    if info is null or not (info->>'valid')::boolean then return api.err('الرقم القومي غير صالح — صحّحه من ملف العضو أولاً.'); end if;
    if p->>'kind' = 'family' then
      update core.family_members set birth_date = (info->>'birthDate')::date, gender = info->>'gender' where id = v_id;
    else
      update core.persons set birth_date = (info->>'birthDate')::date, gender = info->>'gender' where id = v_id;
    end if;
    return api.ok();
  end if;
  return api.err('عملية غير معروفة.');
end $$;

do $$
declare f regprocedure := 'api.handle_core(text,jsonb,jsonb)'::regprocedure;
begin
  if position('api.handle_profile_admin' in pg_get_functiondef(f)) = 0 then
    perform core.patch_function(f, $a$elsif p_action like 'PHOTO\_%' then$a$,
      $b$elsif p_action like 'PADM\_%' then
    return api.handle_profile_admin(p_action, p, uid);
  elsif p_action like 'PHOTO\_%' then$b$);
  end if;
end $$;

revoke all on all functions in schema core, api from public, anon, authenticated;
