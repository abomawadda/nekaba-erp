-- 122: رابط «تحديث البيانات» الشامل للأعضاء المسجّلين (وغير المسجّلين)
-- الرابط من نوع update: العضو يتحقق بالرقم الوظيفي + الرقم القومي كاملاً (لا يلزم موبايل مسجّل)، فيدخل فوراً
-- إلى ملفه بمسار موجَّه (البيانات ثم الأسرة)، ويحدّث أو يضيف أو يؤكد «بياناتي صحيحة» بلا تعديل.
-- غير المسجّل يكمل من نفس الرابط كعضو جديد (JOIN_SUBMIT يقبل الرابطين).

alter table core.join_links add column if not exists kind text not null default 'join';
alter table core.join_links drop constraint if exists join_links_kind_check;
alter table core.join_links add constraint join_links_kind_check check (kind in ('join','update'));
alter table core.persons add column if not exists profile_confirmed_at timestamptz;
alter table core.persons add column if not exists profile_confirm_link text references core.join_links(token);

-- الدخول بالرابط: الحد من المحاولات (5 خطأ ⇒ قفل 15 دقيقة) في erp-api تحت مفتاح الرقم الوظيفي
create or replace function api.login_link(p jsonb) returns jsonb
language plpgsql security definer set search_path = core, public, extensions, pg_temp as $f$
declare l core.join_links := api.join_link_ok(api.t(p,'token'));
  v_job text := regexp_replace(translate(coalesce(p->>'jobId',''), '٠١٢٣٤٥٦٧٨٩', '0123456789'), '\s', '', 'g');
  v_nid text := regexp_replace(translate(coalesce(p->>'nationalId',''), '٠١٢٣٤٥٦٧٨٩', '0123456789'), '\D', '', 'g');
  per core.persons; u core.users;
begin
  if l.token is null or l.kind <> 'update' then return api.err('الرابط غير صالح أو انتهت صلاحيته. اطلب رابطاً جديداً من اللجنة النقابية.'); end if;
  if v_job = '' or v_nid !~ '^\d{14}$' then return api.err('اكتب الرقم الوظيفي والرقم القومي كاملاً (14 رقماً).'); end if;
  select * into per from core.persons where job_id = v_job;
  if per.id is null then return api.err('الرقم الوظيفي غير مسجّل — اختر «لست مسجّلاً؟ سجّل كعضو جديد».') || '{"notFound":true}'; end if;
  if per.national_id is distinct from v_nid then return api.err('الرقم القومي لا يطابق المسجّل لهذا الرقم الوظيفي. كلّم اللجنة النقابية.'); end if;
  if core.state_at(per.id,'member_state') in ('وفاة') then return api.err('هذا الحساب غير متاح.'); end if;
  insert into core.users(person_id, must_change) values (per.id, false)
    on conflict (person_id) where person_id is not null do update set last_login = now()
    returning * into u;
  if not u.active then return api.err('الحساب موقوف. كلّم المسؤول.'); end if;
  perform api.sync_member_role(u.id, per.id);
  update core.users set last_login = now() where id = u.id;
  update core.join_links set uses = uses + 1 where token = l.token;
  update core.persons set profile_confirm_link = l.token where id = per.id;
  return api.ok(jsonb_build_object('session', jsonb_build_object('uid', u.id, 'pid', per.id, 'kind', 'member'), 'name', per.full_name) || api.perms(u.id));
end $f$;

-- معلومات الرابط تشمل نوعه
select core.patch_function('api.join_public(text,jsonb)'::regprocedure,
  $a$return api.ok(jsonb_build_object('label', l.label, 'workplace', l.workplace,$a$,
  $b$return api.ok(jsonb_build_object('label', l.label, 'workplace', l.workplace, 'kind', l.kind,$b$);

-- الإدارة: نوع الرابط، ومن أكّد/حدّث بياناته
select core.patch_function('api.handle_join_admin(text,jsonb,uuid)'::regprocedure,
  $a$    insert into core.join_links(token, label, workplace, expires_at, max_uses, created_by)
      values (tok, api.t(p,'label'), api.t(p,'workplace'),$a$,
  $b$    insert into core.join_links(token, label, workplace, expires_at, max_uses, created_by, kind)
      values (tok, api.t(p,'label'), api.t(p,'workplace'),$b$);
select core.patch_function('api.handle_join_admin(text,jsonb,uuid)'::regprocedure,
  $a$least(greatest(coalesce(nullif(p->>'maxUses','')::int, 50), 1), 1000), uid::text);$a$,
  $b$least(greatest(coalesce(nullif(p->>'maxUses','')::int, 50), 1), 1000), uid::text,
              case when p->>'kind' = 'update' then 'update' else 'join' end);$b$);
select core.patch_function('api.handle_join_admin(text,jsonb,uuid)'::regprocedure,
  $a$'max_uses', max_uses, 'uses', uses,$a$,
  $b$'max_uses', max_uses, 'uses', uses, 'kind', kind,
          'confirmed', (select count(*) from core.persons where profile_confirm_link = token and profile_confirmed_at is not null),$b$);
select core.patch_function('api.handle_join_admin(text,jsonb,uuid)'::regprocedure,
  $a$        where p2.self_reg_at is not null and not coalesce(p2.self_reg_reviewed, false)), '[]')));$a$,
  $b$        where p2.self_reg_at is not null and not coalesce(p2.self_reg_reviewed, false)), '[]'),
      'confirmed', coalesce((select jsonb_agg(x order by x->>'at' desc) from (
          select jsonb_build_object('id', p3.id, 'full_name', p3.full_name, 'job_id', p3.job_id, 'at', p3.profile_confirmed_at, 'link', l3.label) x
          from core.persons p3 join core.join_links l3 on l3.token = p3.profile_confirm_link
          where p3.profile_confirmed_at is not null order by p3.profile_confirmed_at desc limit 200) y), '[]')));$b$);

-- العضو يؤكد مراجعة بياناته (بعد التعديل أو بدونه)
create or replace function api.profile_confirm(s jsonb) returns jsonb
language plpgsql security definer set search_path = core, public as $f$
declare uid uuid := api.session_user(s); pid uuid := (s->>'pid')::uuid;
begin
  if uid is null or pid is null then return api.err('انتهت الجلسة. سجّل الدخول مرة أخرى.') || '{"expired":true}'; end if;
  update core.persons set profile_confirmed_at = now() where id = pid;
  return api.ok('{}');
end $f$;

select core.patch_function('api.handle(text,jsonb,jsonb)'::regprocedure,
  $a$if p_action = 'VERIFY_CARD' then return api.verify_card(p); end if;$a$,
  $b$if p_action = 'VERIFY_CARD' then return api.verify_card(p); end if;
  if p_action = 'LOGIN_LINK' then return api.login_link(p); end if;
  if p_action = 'PROFILE_CONFIRM' then return api.profile_confirm(s); end if;$b$);

revoke all on all functions in schema api from public, anon, authenticated;
