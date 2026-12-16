-- 259: الدليل الطبي الاحترافي — بطلب المستخدم 16 ديسمبر
-- (1) رقم إصدار يتغير مع أي تعديل (جهات/مقرات/روابط، شاملاً الحذف) فتتحدث النسخة المحفوظة على أجهزة الأعضاء
-- (2) سجل نشاط (من عدّل/أضاف/حذف وماذا تغيّر) (3) الحذف النهائي لمدير النظام أو المسؤول الطبي فقط
-- (4) بلاغات: تحقق من الجهة وحد 5 يومياً (5) الروابط https فقط (أو شعارات المنصة) (6) «ملفي الطبي» للعضو
-- (7) الاستيراد: مطابقة الفروع بالهاتف/العنوان/المدينة، إعادة تفعيل العائدين، تحديث المقر المطابق لا الأول فقط، (8) اعتماد «تم التأكد» جماعياً

create table if not exists medical.meta(k text primary key, ver bigint not null default 0);
insert into medical.meta(k, ver) values ('data', 1) on conflict do nothing;
create table if not exists medical.log(id bigserial primary key, at timestamptz not null default now(), by uuid, act text not null,
  entity text not null, ent_id bigint, name text, detail jsonb);
create index if not exists log_at on medical.log(at desc);
alter table medical.links add column if not exists updated_at timestamptz not null default now();

create or replace function medical.touch() returns trigger language plpgsql set search_path = medical, pg_temp as $$
begin update medical.meta set ver = ver + 1 where k = 'data'; return null; end $$;
drop trigger if exists touch_providers on medical.providers;
drop trigger if exists touch_sites on medical.sites;
drop trigger if exists touch_links on medical.links;
create trigger touch_providers after insert or update or delete on medical.providers for each statement execute function medical.touch();
create trigger touch_sites after insert or update or delete on medical.sites for each statement execute function medical.touch();
create trigger touch_links after insert or update or delete on medical.links for each statement execute function medical.touch();

create or replace function medical.log_tg() returns trigger language plpgsql set search_path = medical, pg_temp as $$
declare o jsonb := case when tg_op <> 'INSERT' then to_jsonb(old) end; n jsonb := case when tg_op <> 'DELETE' then to_jsonb(new) end; d jsonb;
begin
  if tg_op = 'UPDATE' then
    select jsonb_object_agg(k, jsonb_build_array(o->k, n->k)) into d from jsonb_object_keys(n) k
    where k not in ('updated_at', 'updated_by') and (o->k) is distinct from (n->k);
    if d is null then return null; end if;
  end if;
  insert into medical.log(by, act, entity, ent_id, name, detail)
  values (nullif(current_setting('medical.uid', true), '')::uuid, tg_op, tg_table_name, coalesce(n->>'id', o->>'id')::bigint,
    coalesce(n->>'name', n->>'title', o->>'name', o->>'title'), d);
  return null;
end $$;
drop trigger if exists log_providers on medical.providers;
drop trigger if exists log_links on medical.links;
create trigger log_providers after insert or update or delete on medical.providers for each row execute function medical.log_tg();
create trigger log_links after insert or update or delete on medical.links for each row execute function medical.log_tg();

create or replace function medical.safe_url(t text) returns text language sql immutable set search_path = pg_temp as $$
  select case when btrim(coalesce(t, '')) ~* '^https://[^\s<>"]+$' or btrim(coalesce(t, '')) ~ '^img/medical/[A-Za-z0-9._-]+$' then btrim(t) end
$$;

-- «ملفي الطبي»: ما يحتاجه العضو في موقف طبي (للعضو نفسه فقط)
create or replace function medical.me_json(p_pid uuid) returns jsonb language sql stable set search_path = core, medical, public, pg_temp as $$
  select jsonb_strip_nulls(jsonb_build_object('name', pc.full_name, 'job', pc.job_id, 'wp', pc.workplace, 'st', pc.member_state, 'g', pc.gender,
    'age', extract(year from age(pc.birth_date))::int, 'blood', pc.blood_type, 'chronic', pc.chronic, 'ins', pc.insurance_no,
    'emer', pc.emergency, 'dist', pc.district, 'gov', pc.gov, 'ph', pc.photo_path,
    'fam', (select jsonb_build_object('n', f.members, 'at', f.as_of) from medical.family_subs f where f.person_id = p_pid),
    'kin', (select jsonb_agg(jsonb_build_object('n', split_part(fm.full_name, ' ', 1), 'r', fm.relation, 'g', fm.gender,
        'age', extract(year from age(fm.birth_date))::int) order by fm.birth_date) from core.family_members fm where fm.person_id = p_pid and fm.active)))
  from core.person_current pc where pc.id = p_pid
$$;

select core.patch_function('api.handle_medical(text,jsonb,uuid,uuid)'::regprocedure,
  $a$begin
  if p_action = 'MED_DATA' then$a$,
  $b$begin
  perform set_config('medical.uid', coalesce(uid::text, ''), true);
  if p_action = 'MED_DATA' then$b$);
select core.patch_function('api.handle_medical(text,jsonb,uuid,uuid)'::regprocedure,
  $a$    v := coalesce((select max(updated_at)::text from medical.providers), '') || '|' || (select count(*) from medical.links)::text || '|' || coalesce((select max(created_at)::text from medical.links), '');$a$,
  $b$    v := 'v' || coalesce((select ver from medical.meta where k = 'data'), 0);$b$);
select core.patch_function('api.handle_medical(text,jsonb,uuid,uuid)'::regprocedure,
  $a$return api.ok(jsonb_build_object('same', true, 'ver', v)); end if;$a$,
  $b$return api.ok(jsonb_build_object('same', true, 'ver', v, 'me', medical.me_json(pid))); end if;$b$);
select core.patch_function('api.handle_medical(text,jsonb,uuid,uuid)'::regprocedure,
  $a$    return api.ok(jsonb_build_object('ver', v, 'mgr', mgr,$a$,
  $b$    return api.ok(jsonb_build_object('ver', v, 'mgr', mgr, 'me', medical.me_json(pid),
      'canDel', core.is_admin(uid) or exists (select 1 from core.user_roles ur where ur.user_id = uid and ur.role = 'MEDICAL_OFFICER' and (ur.expires_at is null or ur.expires_at > now())),$b$);
select core.patch_function('api.handle_medical(text,jsonb,uuid,uuid)'::regprocedure,
  $a$    insert into medical.reports(provider_id, person_id, note) values ((p->>'id')::bigint, pid, left(btrim(p->>'note'), 1000));$a$,
  $b$    if not exists (select 1 from medical.providers where id = (p->>'id')::bigint) then return api.err('الجهة غير موجودة.'); end if;
    if (select count(*) from medical.reports where person_id is not distinct from pid and created_at > now() - interval '1 day') >= 5 then
      return api.err('وصلنا بلاغاتك اليوم — شكراً لك، يمكنك الإبلاغ مجدداً غداً.'); end if;
    insert into medical.reports(provider_id, person_id, note) values ((p->>'id')::bigint, pid, left(btrim(p->>'note'), 1000));$b$);
select core.patch_function('api.handle_medical(text,jsonb,uuid,uuid)'::regprocedure,
  $a$  elsif p_action = 'MED_DEL' then
    delete from medical.providers where id = (p->>'id')::bigint;$a$,
  $b$  elsif p_action = 'MED_DEL' then
    if not (core.is_admin(uid) or exists (select 1 from core.user_roles ur where ur.user_id = uid and ur.role = 'MEDICAL_OFFICER' and (ur.expires_at is null or ur.expires_at > now()))) then
      return api.err('الحذف النهائي لمدير النظام أو المسؤول الطبي — يمكنك إيقاف الجهة (إلغاء «ظاهرة للأعضاء») بدلاً من حذفها.'); end if;
    delete from medical.providers where id = (p->>'id')::bigint;$b$);
select core.patch_function('api.handle_medical(text,jsonb,uuid,uuid)'::regprocedure,
  $a$photo_url = nullif(btrim(p->>'photo'),''), logo_url = nullif(btrim(p->>'logo'),'')$a$,
  $b$photo_url = medical.safe_url(p->>'photo'), logo_url = medical.safe_url(p->>'logo')$b$);
select core.patch_function('api.handle_medical(text,jsonb,uuid,uuid)'::regprocedure,
  $a$nullif(btrim(s->>'h'),''), nullif(btrim(s->>'m'),''), o::int$a$,
  $b$nullif(btrim(s->>'h'),''), medical.safe_url(s->>'m'), o::int$b$);
select core.patch_function('api.handle_medical(text,jsonb,uuid,uuid)'::regprocedure,
  $a$url = nullif(btrim(p->>'url'),'')$a$,
  $b$url = medical.safe_url(p->>'url')$b$);
select core.patch_function('api.handle_medical(text,jsonb,uuid,uuid)'::regprocedure,
  $a$sort = coalesce((p->>'sort')::int, 0), active = coalesce((p->>'active')::boolean, true)
    where id = n1;$a$,
  $b$sort = coalesce((p->>'sort')::int, 0), active = coalesce((p->>'active')::boolean, true), updated_at = now()
    where id = n1;$b$);
-- سجل النشاط في لوحة الإدارة + اعتماد «تم التأكد» جماعياً
select core.patch_function('api.handle_medical(text,jsonb,uuid,uuid)'::regprocedure,
  $a$      'imports', coalesce($a$,
  $b$      'log', coalesce((select jsonb_agg(jsonb_build_object('at', l.at, 'act', l.act, 'e', l.entity, 'id', l.ent_id, 'n', l.name,
          'f', (select jsonb_agg(k) from jsonb_object_keys(coalesce(l.detail, '{}')) k), 'by', (select username from core.users where id = l.by)) order by l.at desc)
          from (select * from medical.log order by at desc limit 120) l), '[]'),
      'imports', coalesce($b$);
select core.patch_function('api.handle_medical(text,jsonb,uuid,uuid)'::regprocedure,
  $a$  elsif p_action = 'MED_REPORT_DONE' then$a$,
  $b$  elsif p_action = 'MED_VERIFY' then
    update medical.providers set verified_at = current_date, updated_at = now(), updated_by = uid
    where id in (select (jsonb_array_elements_text(coalesce(p->'ids', '[]')))::bigint);
    get diagnostics n1 = row_count;
    return api.ok(jsonb_build_object('n', n1));
  elsif p_action = 'MED_REPORT_DONE' then$b$);
-- الاستيراد: المقر المطابق، مطابقة الفروع، إعادة التفعيل
select core.patch_function('api.handle_medical(text,jsonb,uuid,uuid)'::regprocedure,
  $a$pid bigint, chg text) on commit drop;$a$,
  $b$pid bigint, chg text, sid bigint) on commit drop;$b$);
select core.patch_function('api.handle_medical(text,jsonb,uuid,uuid)'::regprocedure,
  $a$    update _imp i set pid = (select x.id from medical.providers x where x.kind = i.kind and medical.norm(x.name) = i.nm order by (case when v='nd' then x.nd else x.gm end) desc, x.id limit 1);$a$,
  $b$    -- مطابقة الجهة ومقرها: نفس النوع والاسم، ثم الأقرب بالهاتف (4) فالعنوان (3) فالمدينة (1)؛ إن تعددت الجهات بنفس الاسم (فروع سلسلة) يلزم تطابق فعلي
    update _imp i set pid = b.id, sid = b.sid from (
      select i2.i, c.id, c.sid from _imp i2 cross join lateral (
        select x.id, s.id sid,
          (case when s.phones && i2.phones then 4 else 0 end) + (case when medical.norm(s.address) = medical.norm(i2.address) then 3 else 0 end)
            + (case when s.city = i2.city then 1 else 0 end) sc
        from medical.providers x left join medical.sites s on s.provider_id = x.id
        where x.kind = i2.kind and medical.norm(x.name) = i2.nm
        order by 3 desc, (case when v='nd' then x.nd else x.gm end) desc, x.id, s.sort, s.id limit 1) c
      where c.sc > 0 or (select count(*) from medical.providers y where y.kind = i2.kind and medical.norm(y.name) = i2.nm) = 1) b
    where b.i = i.i;
    -- لا يُطابَق صفّان على نفس المقر: الأول يبقى والباقي يُعامل كفرع جديد
    update _imp i set pid = null, sid = null where i.sid is not null and exists (select 1 from _imp j where j.sid = i.sid and j.i < i.i);$b$);
select core.patch_function('api.handle_medical(text,jsonb,uuid,uuid)'::regprocedure,
  $a$        case when not (case when v='nd' then x.nd else x.gm end) then 'تُضاف للشبكة' end,$a$,
  $b$        case when not (case when v='nd' then x.nd else x.gm end) then 'تُضاف للشبكة' end,
        case when not x.active then 'إعادة تفعيل' end,$b$);
select core.patch_function('api.handle_medical(text,jsonb,uuid,uuid)'::regprocedure,
  $a$      from medical.providers x left join lateral (select * from medical.sites where provider_id = x.id order by sort, id limit 1) s on true
      where x.id = i.pid;$a$,
  $b$      from medical.providers x left join medical.sites s on s.provider_id = x.id
      where x.id = i.pid and (s.id is null or s.id = coalesce(i.sid, (select y.id from medical.sites y where y.provider_id = x.id order by y.sort, y.id limit 1)));$b$);
select core.patch_function('api.handle_medical(text,jsonb,uuid,uuid)'::regprocedure,
  $a$      update medical.providers set nd = nd or v='nd', gm = gm or v='gm', specialty$a$,
  $b$      update medical.providers set active = true, nd = nd or v='nd', gm = gm or v='gm', specialty$b$);
select core.patch_function('api.handle_medical(text,jsonb,uuid,uuid)'::regprocedure,
  $a$        where s.id = (select id from medical.sites where provider_id = (r->>'pid')::bigint order by sort, id limit 1);$a$,
  $b$        where s.id = coalesce((r->>'sid')::bigint, (select id from medical.sites where provider_id = (r->>'pid')::bigint order by sort, id limit 1));$b$);

revoke all on all functions in schema medical from public, anon, authenticated;
revoke all on all functions in schema api from public, anon, authenticated;
