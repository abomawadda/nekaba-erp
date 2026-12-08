-- 128: لوحة حملة التحديث — نسبة التأكيد/التعديل لكل جهة عمل + نشاط آخر 14 يوماً
select core.patch_function('api.handle_join_admin(text,jsonb,uuid)'::regprocedure,
  $a$JOINADM_LIST' then
    return api.ok(jsonb_build_object($a$,
  $b$JOINADM_LIST' then
    return api.ok(jsonb_build_object(
      'coverage', coalesce((select jsonb_agg(jsonb_build_object('w', w, 'n', n, 'c', c, 'e', e) order by n desc) from (
          select coalesce(nullif(pc.workplace, ''), '—') w, count(*) n, count(p.profile_confirmed_at) c,
                 count(*) filter (where exists (select 1 from core.profile_updates u where u.person_id = p.id)) e
          from core.persons p join core.person_current pc on pc.id = p.id group by 1) z), '[]'),
      'daily', coalesce((select jsonb_agg(jsonb_build_object('d', d, 'n', n) order by d) from (
          select (profile_confirmed_at at time zone 'Africa/Cairo')::date d, count(*) n from core.persons
          where profile_confirmed_at > now() - interval '14 days' group by 1) z), '[]'),$b$);
revoke all on all functions in schema api from public, anon, authenticated;
