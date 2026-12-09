-- بند «آخر تحديث» لكشف الجمعية العمومية: تاريخ يُدخَل يدوياً ويُحفظ في core.settings — بلا أثر مالي
insert into core.settings(key, year, value, description)
values ('GA_LAST_UPDATE', 0, '{"date":"2026-12-01"}'::jsonb, 'تاريخ آخر تحديث لكشف الجمعية العمومية (يُدخل يدوياً)')
on conflict do nothing;

create or replace function api.ga_last_update(s jsonb, p jsonb, p_set boolean)
returns jsonb language plpgsql security definer set search_path to 'core','public' as $f$
declare uid uuid := api.session_user(s); v_d date;
begin
  if uid is null then return api.err('سجّل الدخول أولاً.'); end if;
  if p_set then
    if not core.can(uid,'profile.edit') then return api.err('ليس لديك صلاحية.'); end if;
    begin v_d := (api.t(p,'date'))::date; exception when others then v_d := null; end;
    if v_d is null then return api.err('أدخل تاريخاً صحيحاً.'); end if;
    insert into core.settings(key, year, value, description, updated_by, updated_at)
    values ('GA_LAST_UPDATE', 0, jsonb_build_object('date', v_d), 'تاريخ آخر تحديث لكشف الجمعية العمومية (يُدخل يدوياً)', uid::text, now())
    on conflict (key, year) do update set value = excluded.value, updated_by = excluded.updated_by, updated_at = now();
  end if;
  return api.ok(jsonb_build_object('date', core.setting('GA_LAST_UPDATE', 0)->>'date'));
end $f$;

select core.patch_function('api.handle(text,jsonb,jsonb)'::regprocedure,
  $a$if p_action = 'VERIFY_CARD' then return api.verify_card(p); end if;$a$,
  $b$if p_action = 'VERIFY_CARD' then return api.verify_card(p); end if;
  if p_action = 'GA_LASTUPD_GET' then return api.ga_last_update(s, p, false); end if;
  if p_action = 'GA_LASTUPD_SET' then return api.ga_last_update(s, p, true); end if;$b$);

revoke all on all functions in schema api from public, anon, authenticated;
