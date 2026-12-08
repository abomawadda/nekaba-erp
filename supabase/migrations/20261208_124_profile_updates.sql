-- 1) البحث عن عضو يعيد تاريخ التعيين والمعاش والميلاد (لعمود «المعاش» في نتائج البحث).
-- 2) تتبّع ما يعدّله العضو بنفسه (الملف + الأسرة) لتمييزه للإدارة عند المراجعة.
-- 3) SAVE_PERSON (تعديل الإدارة): نفس إصلاح ترتيب gov قبل district (migration 123).

create table if not exists core.profile_updates (
  id bigserial primary key,
  person_id uuid not null references core.persons(id) on delete cascade,
  field text not null,
  old_val jsonb,
  new_val jsonb,
  batch bigint not null default txid_current(),
  at timestamptz not null default now()
);
create index if not exists profile_updates_person_idx on core.profile_updates(person_id, at desc);
alter table core.profile_updates enable row level security;

select core.patch_function('api.handle_persons(text,jsonb,uuid)'::regprocedure,
  $o$select id, job_id, full_name, phone, union_org, member_state, workplace, job_title, grade, email from core.person_current$o$,
  $n$select id, job_id, full_name, phone, union_org, member_state, workplace, job_title, grade, email,
             hire_date, retirement_date, birth_date, national_id from core.person_current$n$);

select core.patch_function('api.handle_persons(text,jsonb,uuid)'::regprocedure,
  $o$jsonb_object_keys(coalesce(p->'fields','{}')) x order by x <> 'university', x loop$o$,
  $n$jsonb_object_keys(coalesce(p->'fields','{}')) x order by x not in ('university','gov'), x loop$n$);

-- الإدارة ترى آخر تحديثات العضو مع ملفه
select core.patch_function('api.handle_persons(text,jsonb,uuid)'::regprocedure,
  $o$jsonb_build_object('profile', v)$o$,
  $n$jsonb_build_object('profile', v, 'updates', api.profile_updates_of((p->>'id')::uuid))$n$);

create or replace function api.profile_updates_of(p_id uuid) returns jsonb language sql stable security definer set search_path = core, public as $$
  select coalesce(jsonb_agg(jsonb_build_object('field', field, 'old', old_val, 'new', new_val, 'at', at) order by at desc), '[]')
  from (select * from core.profile_updates where person_id = p_id and at > now() - interval '90 days' order by at desc limit 60) u;
$$;

-- تسجيل القيم قبل/بعد لكل حقل يعدّله العضو بنفسه
select core.patch_function('api.handle_member_self(text,jsonb,uuid,uuid)'::regprocedure,
  $o$      perform api.set_person_field(pid, k, case when k = 'emergency' then (p->'fields'->k)::text else nullif(trim(p->'fields'->>k),'') end);
    end loop;
    return api.ok(jsonb_build_object('profile', api.profile(pid)));$o$,
  $n$      if nullif(p->>'personId','') is null then
        insert into core.profile_updates(person_id, field, old_val) select pid, k, to_jsonb(x)->k from core.persons x where x.id = pid;
      end if;
      perform api.set_person_field(pid, k, case when k = 'emergency' then (p->'fields'->k)::text else nullif(trim(p->'fields'->>k),'') end);
    end loop;
    update core.profile_updates u set new_val = coalesce(to_jsonb(x)->u.field, 'null'::jsonb)
      from core.persons x where x.id = pid and u.person_id = pid and u.batch = txid_current() and u.new_val is null;
    delete from core.profile_updates where person_id = pid and batch = txid_current()
      and coalesce(nullif(old_val, '""'::jsonb), 'null'::jsonb) = coalesce(nullif(new_val, '""'::jsonb), 'null'::jsonb);
    return api.ok(jsonb_build_object('profile', api.profile(pid)));$n$);

select core.patch_function('api.handle_member_self(text,jsonb,uuid,uuid)'::regprocedure,
  $o$    return api.ok(jsonb_build_object('id', v_id, 'pending',$o$,
  $n$    if p_action = 'SAVE_MY_FAMILY_MEMBER' then
      insert into core.profile_updates(person_id, field, new_val)
      values (pid, 'family', jsonb_build_object('name', api.t(v,'full_name'), 'relation', api.t(v,'relation'), 'op', case when (v->>'id') is null then 'add' else 'edit' end));
    end if;
    return api.ok(jsonb_build_object('id', v_id, 'pending',$n$);

select core.patch_function('api.handle_member_self(text,jsonb,uuid,uuid)'::regprocedure,
  $o$    update core.family_members set active = false where id = (p->>'id')::uuid and person_id = pid and active;$o$,
  $n$    insert into core.profile_updates(person_id, field, new_val)
      select pid, 'family', jsonb_build_object('name', full_name, 'relation', relation, 'op', 'remove')
      from core.family_members where id = (p->>'id')::uuid and person_id = pid and active;
    update core.family_members set active = false where id = (p->>'id')::uuid and person_id = pid and active;$n$);

-- قائمة «أكّدوا بياناتهم» في صفحة الروابط: ما عدّله كل عضو
select core.patch_function('api.handle_join_admin(text,jsonb,uuid)'::regprocedure,
  $o$'at', p3.profile_confirmed_at, 'link', l3.label) x$o$,
  $n$'at', p3.profile_confirmed_at, 'link', l3.label, 'changes', api.profile_updates_of(p3.id)) x$n$);

revoke all on all functions in schema api from public, anon, authenticated;

-- إصلاح: الاسم المستعار x يتعارض مع متغير بنفس الاسم داخل الدالة
select core.patch_function('api.handle_member_self(text,jsonb,uuid,uuid)'::regprocedure,
  $o$select pid, k, to_jsonb(x)->k from core.persons x where x.id = pid;$o$,
  $n$select pid, k, to_jsonb(pp0)->k from core.persons pp0 where pp0.id = pid;$n$);
select core.patch_function('api.handle_member_self(text,jsonb,uuid,uuid)'::regprocedure,
  $o$set new_val = coalesce(to_jsonb(x)->u.field, 'null'::jsonb)
      from core.persons x where x.id = pid$o$,
  $n$set new_val = coalesce(to_jsonb(pp0)->u.field, 'null'::jsonb)
      from core.persons pp0 where pp0.id = pid$n$);
revoke all on all functions in schema api from public, anon, authenticated;
