-- (1) قائمة الأعضاء النشطين الناقصة بياناتهم الأساسية (قومي/موبايل/جهة عمل)
-- (2) قاعدة: لا عضو «نشط» بلا تبعية نقابية مسجلة (تُفحص عند الـcommit) — بلا أثر مالي
create or replace function api.padm_missing_core(s jsonb)
returns jsonb language plpgsql stable security definer set search_path to 'core','public' as $f$
declare uid uuid := api.session_user(s);
begin
  if uid is null or not core.can(uid,'profile.edit') then return api.err('غير مسموح.'); end if;
  return api.ok(jsonb_build_object('items', coalesce((select jsonb_agg(x order by x->>'job_id') from (
    select jsonb_build_object('id', p.id, 'job_id', p.job_id, 'full_name', p.full_name,
      'workplace', core.state_at(p.id,'workplace',current_date), 'union_org', core.state_at(p.id,'union_org',current_date),
      'no_nid', p.national_id is null, 'no_phone', p.phone is null, 'no_wp', core.state_at(p.id,'workplace',current_date) is null) x
    from core.persons p
    where core.state_at(p.id,'member_state',current_date) = 'نشط'
      and (p.national_id is null or p.phone is null or core.state_at(p.id,'workplace',current_date) is null)) t), '[]'::jsonb)));
end $f$;

select core.patch_function('api.handle(text,jsonb,jsonb)'::regprocedure,
  $a$if p_action = 'GA_LASTUPD_GET' then$a$,
  $b$if p_action = 'PADM_MISSING_CORE' then return api.padm_missing_core(s); end if;
  if p_action = 'GA_LASTUPD_GET' then$b$);

create or replace function core.chk_active_has_union() returns trigger language plpgsql set search_path to 'core','public' as $f$
begin
  if new.field = 'member_state' and new.to_value = 'نشط'
     and not exists (select 1 from core.person_movements m where m.person_id = new.person_id and m.field = 'union_org' and m.to_value is not null) then
    raise exception 'لا يمكن تسجيل العضو «نشط» بدون تبعية نقابية (النقابة العامة / نقابة مستقلة / غير منضم).';
  end if;
  return null;
end $f$;
drop trigger if exists active_needs_union on core.person_movements;
create constraint trigger active_needs_union after insert or update on core.person_movements
  deferrable initially deferred for each row execute function core.chk_active_has_union();

revoke all on all functions in schema api from public, anon, authenticated;
