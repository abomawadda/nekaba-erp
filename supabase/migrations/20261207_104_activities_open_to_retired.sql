-- خيار «مفتوحة لأصحاب المعاش» لكل نشاط: صاحب المعاش يحجز بنفسه ويحصل على سعر العضو (الدعم) في هذا النشاط فقط.
-- باقي غير العاملين (استقالة/نقل/انتهاء/وفاة) لا يحجزون بأنفسهم؛ الحجز بالنيابة من الإدارة يبقى بالسعر الكامل.
alter table activities.activities add column if not exists open_to_retired boolean not null default false;

create or replace function activities.retired_allowed(p_activity uuid, p_person uuid)
returns boolean language sql stable set search_path to 'core', 'public' as $$
  select coalesce((select a.open_to_retired from activities.activities a where a.id = p_activity), false)
     and core.state_at(p_person, 'member_state') = 'معاش'
$$;

do $$
begin
  -- الحجز الذاتي لصاحب المعاش في النشاط المفتوح لهم
  if position('activities.retired_allowed' in pg_get_functiondef('api.handle_activities(text,jsonb,uuid,uuid)'::regprocedure)) = 0 then
    perform core.patch_function('api.handle_activities(text,jsonb,uuid,uuid)'::regprocedure,
      $a$elsif not core.can(uid,'activities.book.self') then return api.err('غير مسموح.'); end if;$a$,
      $b$elsif not (core.can(uid,'activities.book.self') or activities.retired_allowed(v_act, pid)) then return api.err('هذا النشاط غير متاح لك.'); end if;$b$);
    perform core.patch_function('api.handle_activities(text,jsonb,uuid,uuid)'::regprocedure,
      $a$  if p_action = 'ACT_SAVE' then$a$,
      $b$  if p_action = 'ACT_RETIRED_SET' then
    update activities.activities set open_to_retired = coalesce((p->>'value')::boolean, false) where id = v_act;
    return api.ok(jsonb_build_object('activity', api.activity_json(v_act, pid)));
  end if;
  if p_action = 'ACT_SAVE' then$b$);
  end if;

  -- سعر العضو (الدعم) لصاحب المعاش في النشاط المفتوح لهم
  if position('activities.retired_allowed' in pg_get_functiondef('activities.book(uuid,jsonb,text)'::regprocedure)) = 0 then
    perform core.patch_function('activities.book(uuid,jsonb,text)'::regprocedure,
      $a$v_elig := core.is_union_beneficiary(p_person, a.start_date);$a$,
      $b$v_elig := core.is_union_beneficiary(p_person, a.start_date) or activities.retired_allowed(a.id, p_person);$b$);
  end if;
  if position('activities.retired_allowed' in pg_get_functiondef('api.activity_json'::regproc)) = 0 then
    perform core.patch_function('api.activity_json'::regproc,
      $a$then core.is_union_beneficiary(p_person, a.start_date) end,$a$,
      $b$then (core.is_union_beneficiary(p_person, a.start_date) or activities.retired_allowed(a.id, p_person)) end,$b$);
  end if;
end $$;

revoke all on all functions in schema core, api, activities from public, anon, authenticated;
