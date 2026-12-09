-- حركة «نقل خارج الدقهلية»: جهة العمل ← خارج الدقهلية، والحالة ← موقوف تلقائياً بنفس تاريخ السريان
update core.ref_lists set sort = sort + 1 where list_key = 'movement_kind' and sort >= 4;
insert into core.ref_lists(list_key, value, sort, active) values ('movement_kind', 'نقل خارج الدقهلية', 4, true)
  on conflict do nothing;

create or replace function core.movement_target(p_kind text, out field text, out value text) returns record
language sql immutable as $f$
  select case
    when p_kind in ('إحالة للمعاش','استقالة','وفاة','إيقاف','عودة من إيقاف','إجازة بدون أجر','عودة من إجازة','إنهاء خدمة') then 'member_state'
    when p_kind in ('نقل جهة عمل','انتداب/إعارة','نقل خارج الدقهلية') then 'workplace'
    when p_kind = 'ترقية' then 'grade'
    when p_kind = 'تغيير وظيفة/مسمى' then 'job_title'
    when p_kind in ('انتقال إلى النقابة العامة','انتقال إلى نقابة مستقلة','انسحاب من التنظيم','انضمام للنقابة العامة (أول مرة)') then 'union_org' end,
  case p_kind when 'إحالة للمعاش' then 'معاش' when 'استقالة' then 'استقالة' when 'وفاة' then 'وفاة' when 'إيقاف' then 'موقوف'
    when 'عودة من إيقاف' then 'نشط' when 'إجازة بدون أجر' then 'إجازة بدون أجر' when 'عودة من إجازة' then 'نشط' when 'إنهاء خدمة' then 'استقالة'
    when 'انتقال إلى النقابة العامة' then 'النقابة العامة' when 'انضمام للنقابة العامة (أول مرة)' then 'النقابة العامة'
    when 'انتقال إلى نقابة مستقلة' then 'نقابة مستقلة' when 'انسحاب من التنظيم' then 'غير منضم'
    when 'نقل خارج الدقهلية' then 'خارج الدقهلية' end
$f$;

select core.patch_function('api.handle_persons(text,jsonb,uuid)'::regprocedure,
  $a$      api.t(p,'decisionRef'), (api.t(p,'decisionDate'))::date, api.t(p,'notes'), uid::text);$a$,
  $b$      api.t(p,'decisionRef'), (api.t(p,'decisionDate'))::date, api.t(p,'notes'), uid::text);
    if api.t(p,'kind') = 'نقل خارج الدقهلية' and core.state_at(v_id, 'member_state', (api.t(p,'effectiveDate'))::date) is distinct from 'موقوف' then
      insert into core.person_movements(person_id, kind, field, from_value, to_value, effective_date, decision_ref, decision_date, notes, created_by)
      values (v_id, 'إيقاف', 'member_state', core.state_at(v_id, 'member_state', (api.t(p,'effectiveDate'))::date), 'موقوف',
        (api.t(p,'effectiveDate'))::date, api.t(p,'decisionRef'), (api.t(p,'decisionDate'))::date, 'السبب: نقل خارج الدقهلية', uid::text);
    end if;$b$);

revoke all on all functions in schema api from public, anon, authenticated;
