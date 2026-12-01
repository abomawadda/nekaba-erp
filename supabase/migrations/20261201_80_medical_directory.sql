-- الدليل الطبي «رعايتي» داخل نقابتي: دليل منظم للجهات فقط (لا مطالبات ولا تعاقدات)
-- شبكتان: NiceDeer (الموظفون — nd) و GlobMed (الأسر والمعاشات — gm)
create schema if not exists medical;

create table if not exists medical.providers(
  id bigserial primary key,
  src_id text unique,                       -- معرف المصدر (رعايتي / ملف Excel) لمنع التكرار عند إعادة الاستيراد
  kind text not null check (kind in ('doctor','hospital','lab','radiology','pharmacy','center')),
  name text not null, title text, gender text check (gender in ('m','f')),
  specialty text, rank text, about text, services text, badge text, affiliation text,
  nd boolean not null default false, gm boolean not null default false,
  photo_url text, logo_url text,
  active boolean not null default true, source text, verified_at date,
  updated_at timestamptz not null default now(), updated_by uuid);
create table if not exists medical.sites(
  id bigserial primary key, provider_id bigint not null references medical.providers on delete cascade,
  label text, address text, city text, area text, phones text[] not null default '{}', schedule text, maps_url text, sort int not null default 0);
create index if not exists sites_provider on medical.sites(provider_id);
-- التواصل والتطبيقات والطوارئ والتعليمات وأخبار تحديث الشبكة
create table if not exists medical.links(
  id bigserial primary key, kind text not null check (kind in ('contact','emergency','guide','update')),
  net text not null default 'all' check (net in ('nd','gm','all')),
  title text not null, value text, url text, body text, steps jsonb, tag text,
  sort int not null default 0, active boolean not null default true, created_at timestamptz not null default now());
-- بلاغات الأعضاء عن خطأ في بيانات جهة
create table if not exists medical.reports(
  id bigserial primary key, provider_id bigint references medical.providers on delete cascade, person_id uuid,
  note text not null, status text not null default 'جديد', created_at timestamptz not null default now(), handled_by uuid, handled_at timestamptz);
-- ما يبحث عنه الأعضاء ولا يجدونه (خريطة الفجوات) — بلا أي هوية
create table if not exists medical.misses(term text primary key, n int not null default 1, last_at timestamptz not null default now());
-- سجل تحديثات الشبكة من ملفات Excel
create table if not exists medical.imports(
  id bigserial primary key, net text not null, file text, added int, changed int, removed int, at timestamptz not null default now(), by uuid);

insert into core.permissions(code, module, name) values ('medical.manage','medical','إدارة الدليل الطبي') on conflict do nothing;
insert into core.role_permissions(role, permission) values ('BOARD','medical.manage'), ('SYS_ADMIN','medical.manage') on conflict do nothing;

-- تطبيع عربي للمطابقة
create or replace function medical.norm(t text) returns text language sql immutable as $$
  select btrim(regexp_replace(translate(lower(regexp_replace(coalesce(t,''), '^\s*(د|دكتور|دكتورة|أ\.?د|ا\.?د)\s*[/.]\s*', '')),
    'أإآىةؤئـًٌٍَُِّْ', 'ااايهوي'), '[^0-9a-zء-ي]+', ' ', 'g'))
$$;

create or replace function medical.provider_json(x medical.providers) returns jsonb language sql stable as $$
  select jsonb_strip_nulls(jsonb_build_object('id', x.id, 'k', x.kind, 'n', x.name, 't', x.title, 'g', x.gender, 'sp', x.specialty, 'rk', x.rank,
    'ab', x.about, 'sv', x.services, 'bd', x.badge, 'af', x.affiliation, 'nd', x.nd, 'gm', x.gm, 'ph', x.photo_url, 'lg', x.logo_url,
    'on', x.active, 'vf', x.verified_at, 'src', x.source, 'up', x.updated_at::date,
    's', coalesce((select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('id', s.id, 'l', s.label, 'a', s.address, 'c', s.city, 'ar', s.area,
        'p', to_jsonb(s.phones), 'h', s.schedule, 'm', s.maps_url)) order by s.sort, s.id) from medical.sites s where s.provider_id = x.id), '[]')))
$$;

create or replace function api.handle_medical(p_action text, p jsonb, uid uuid, pid uuid) returns jsonb
language plpgsql security definer set search_path = api, core, medical, public as $f$
#variable_conflict use_column
declare mgr boolean := core.can(uid, 'medical.manage'); v text; x medical.providers; r jsonb; n1 int := 0; n2 int := 0; n3 int := 0; ids bigint[];
begin
  if p_action = 'MED_DATA' then   -- الدليل كله دفعة واحدة (بحث فوري ويعمل بلا إنترنت)، مع رقم إصدار للتخزين
    v := coalesce((select max(updated_at)::text from medical.providers), '') || '|' || (select count(*) from medical.links)::text || '|' || coalesce((select max(created_at)::text from medical.links), '');
    if p->>'ver' = v and not mgr then return api.ok(jsonb_build_object('same', true, 'ver', v)); end if;
    return api.ok(jsonb_build_object('ver', v, 'mgr', mgr,
      'aud', case when pid is not null and core.state_at(pid, 'state') = 'معاش' then 'ret' else 'emp' end,
      'items', coalesce((select jsonb_agg(medical.provider_json(x) order by x.kind, x.name) from medical.providers x where x.active or mgr), '[]'),
      'links', coalesce((select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('id', l.id, 'k', l.kind, 'net', l.net, 't', l.title, 'v', l.value, 'u', l.url,
          'b', l.body, 'st', l.steps, 'tg', l.tag, 'on', l.active, 'at', l.created_at::date, 'o', l.sort)) order by l.kind, l.sort, l.created_at desc)
          from medical.links l where l.active or mgr), '[]')));
  elsif p_action = 'MED_MISS' then
    v := left(medical.norm(p->>'q'), 60);
    if length(v) >= 3 then insert into medical.misses(term) values (v) on conflict (term) do update set n = misses.n + 1, last_at = now(); end if;
    return api.ok();
  elsif p_action = 'MED_REPORT' then
    if coalesce(btrim(p->>'note'),'') = '' then return api.err('اكتب ملاحظتك.'); end if;
    insert into medical.reports(provider_id, person_id, note) values ((p->>'id')::bigint, pid, left(btrim(p->>'note'), 1000));
    return api.ok();
  end if;

  if not mgr then return api.err('غير مسموح.'); end if;

  if p_action = 'MED_SAVE' then
    if coalesce(btrim(p->>'name'),'') = '' then return api.err('اسم الجهة مطلوب.'); end if;
    if (p->>'id') is null then
      insert into medical.providers(kind, name, source) values (p->>'kind', btrim(p->>'name'), 'إدخال يدوي') returning * into x;
    else select * into x from medical.providers where id = (p->>'id')::bigint; end if;
    update medical.providers set kind = coalesce(nullif(p->>'kind',''), kind), name = btrim(p->>'name'), title = nullif(btrim(p->>'title'),''),
      gender = nullif(p->>'gender',''), specialty = nullif(btrim(p->>'specialty'),''), rank = nullif(btrim(p->>'rank'),''),
      about = nullif(btrim(p->>'about'),''), services = nullif(btrim(p->>'services'),''), badge = nullif(btrim(p->>'badge'),''),
      affiliation = nullif(btrim(p->>'affiliation'),''), nd = coalesce((p->>'nd')::boolean, false), gm = coalesce((p->>'gm')::boolean, false),
      photo_url = nullif(btrim(p->>'photo'),''), logo_url = nullif(btrim(p->>'logo'),''), active = coalesce((p->>'active')::boolean, true),
      verified_at = case when (p->>'verify')::boolean then current_date else verified_at end, updated_at = now(), updated_by = uid
    where id = x.id;
    if p ? 'sites' then
      delete from medical.sites where provider_id = x.id;
      insert into medical.sites(provider_id, label, address, city, area, phones, schedule, maps_url, sort)
      select x.id, nullif(btrim(s->>'l'),''), nullif(btrim(s->>'a'),''), nullif(btrim(s->>'c'),''), nullif(btrim(s->>'ar'),''),
        coalesce((select array_agg(btrim(ph)) from jsonb_array_elements_text(coalesce(s->'p','[]')) ph where btrim(ph) <> ''), '{}'),
        nullif(btrim(s->>'h'),''), nullif(btrim(s->>'m'),''), o::int
      from jsonb_array_elements(p->'sites') with ordinality as t(s, o);
    end if;
    select * into x from medical.providers where id = x.id;
    return api.ok(jsonb_build_object('item', medical.provider_json(x)));
  elsif p_action = 'MED_DEL' then
    delete from medical.providers where id = (p->>'id')::bigint;
    return api.ok();
  elsif p_action = 'MED_LINK_SAVE' then
    if coalesce(btrim(p->>'title'),'') = '' then return api.err('العنوان مطلوب.'); end if;
    if (p->>'id') is null then
      insert into medical.links(kind, net, title) values (p->>'kind', coalesce(nullif(p->>'net',''),'all'), btrim(p->>'title')) returning id into n1;
    else n1 := (p->>'id')::int; end if;
    update medical.links set kind = coalesce(nullif(p->>'kind',''), kind), net = coalesce(nullif(p->>'net',''),'all'), title = btrim(p->>'title'),
      value = nullif(btrim(p->>'value'),''), url = nullif(btrim(p->>'url'),''), body = nullif(btrim(p->>'body'),''),
      steps = case when jsonb_typeof(p->'steps') = 'array' and jsonb_array_length(p->'steps') > 0 then p->'steps' end,
      tag = nullif(btrim(p->>'tag'),''), sort = coalesce((p->>'sort')::int, 0), active = coalesce((p->>'active')::boolean, true)
    where id = n1;
    return api.ok();
  elsif p_action = 'MED_LINK_DEL' then
    delete from medical.links where id = (p->>'id')::bigint; return api.ok();
  elsif p_action = 'MED_ADMIN' then
    return api.ok(jsonb_build_object(
      'reports', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'pid', r.provider_id, 'name', x.name, 'note', r.note, 'status', r.status, 'at', r.created_at,
          'by', (select full_name from core.persons where id = r.person_id)) order by r.status = 'تم', r.created_at desc)
          from (select * from medical.reports order by created_at desc limit 200) r left join medical.providers x on x.id = r.provider_id), '[]'),
      'misses', coalesce((select jsonb_agg(jsonb_build_object('t', term, 'n', n, 'at', last_at::date) order by n desc, last_at desc) from (select * from medical.misses order by n desc limit 60) m), '[]'),
      'imports', coalesce((select jsonb_agg(jsonb_build_object('net', net, 'file', file, 'a', added, 'c', changed, 'r', removed, 'at', at,
          'by', (select username from core.users where id = i.by)) order by at desc) from (select * from medical.imports order by at desc limit 30) i), '[]')));
  elsif p_action = 'MED_REPORT_DONE' then
    update medical.reports set status = 'تم', handled_by = uid, handled_at = now() where id = (p->>'id')::bigint; return api.ok();
  elsif p_action in ('MED_IMPORT_PREVIEW', 'MED_IMPORT_APPLY') then
    -- rows: [{key?, kind, name, specialty, address, city, phones, schedule, maps}] لشبكة واحدة؛ المطابقة بالنوع + الاسم المطبّع
    v := p->>'net'; if v not in ('nd','gm') then return api.err('اختر الشبكة.'); end if;
    create temp table if not exists _imp(i int, kind text, name text, nm text, specialty text, address text, city text, phones text[], schedule text, maps text, pid bigint, chg text) on commit drop;
    truncate _imp;
    insert into _imp(i, kind, name, nm, specialty, address, city, phones, schedule, maps)
    select o::int, coalesce(nullif(e->>'kind',''),'doctor'), btrim(e->>'name'), medical.norm(e->>'name'), nullif(btrim(e->>'specialty'),''), nullif(btrim(e->>'address'),''),
      nullif(btrim(e->>'city'),''), coalesce((select array_agg(btrim(ph)) from regexp_split_to_table(coalesce(e->>'phones',''), '\s*[-–,،/]\s*(?=0|1)') ph where btrim(ph) <> ''), '{}'),
      nullif(btrim(e->>'schedule'),''), nullif(btrim(e->>'maps'),'')
    from jsonb_array_elements(coalesce(p->'rows','[]')) with ordinality t(e, o) where coalesce(btrim(e->>'name'),'') <> '';
    update _imp i set pid = (select x.id from medical.providers x where x.kind = i.kind and medical.norm(x.name) = i.nm order by (case when v='nd' then x.nd else x.gm end) desc, x.id limit 1);
    update _imp i set chg = concat_ws('، ',
        case when not (case when v='nd' then x.nd else x.gm end) then 'تُضاف للشبكة' end,
        case when i.specialty is distinct from null and i.specialty is distinct from x.specialty then 'التخصص' end,
        case when i.address is not null and i.address is distinct from s.address then 'العنوان' end,
        case when cardinality(i.phones) > 0 and i.phones is distinct from s.phones then 'الهاتف' end,
        case when i.schedule is not null and i.schedule is distinct from s.schedule then 'المواعيد' end)
      from medical.providers x left join lateral (select * from medical.sites where provider_id = x.id order by sort, id limit 1) s on true
      where x.id = i.pid;
    if p_action = 'MED_IMPORT_PREVIEW' then
      return api.ok(jsonb_build_object(
        'added', coalesce((select jsonb_agg(jsonb_build_object('i', i, 'kind', kind, 'name', name, 'sp', specialty, 'city', city)) from _imp where pid is null), '[]'),
        'changed', coalesce((select jsonb_agg(jsonb_build_object('i', i, 'id', pid, 'kind', kind, 'name', name, 'chg', chg)) from _imp where pid is not null and chg <> ''), '[]'),
        'same', (select count(*) from _imp where pid is not null and coalesce(chg,'') = ''),
        'removed', coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'kind', x.kind, 'name', x.name, 'other', case when v='nd' then x.gm else x.nd end))
          from medical.providers x where (case when v='nd' then x.nd else x.gm end) and x.active and x.id not in (select pid from _imp where pid is not null)), '[]')));
    end if;
    -- الاعتماد: skip = أرقام صفوف أو جهات استبعدها المدير
    for r in select to_jsonb(_imp) from _imp where pid is null and not (coalesce(p->'skipAdd','[]') @> to_jsonb(i)) loop
      insert into medical.providers(src_id, kind, name, specialty, nd, gm, source, verified_at, updated_by)
      values (null, r->>'kind', r->>'name', r->>'specialty', v='nd', v='gm', 'ملف ' || case when v='nd' then 'NiceDeer' else 'GlobMed' end || ' ' || current_date, current_date, uid) returning * into x;
      insert into medical.sites(provider_id, address, city, phones, schedule, maps_url)
      values (x.id, r->>'address', r->>'city', array(select jsonb_array_elements_text(r->'phones')), r->>'schedule', r->>'maps');
      n1 := n1 + 1;
    end loop;
    for r in select to_jsonb(_imp) from _imp where pid is not null and chg <> '' and not (coalesce(p->'skipChg','[]') @> to_jsonb(pid)) loop
      update medical.providers set nd = nd or v='nd', gm = gm or v='gm', specialty = coalesce(r->>'specialty', specialty), verified_at = current_date, updated_at = now(), updated_by = uid
        where id = (r->>'pid')::bigint;
      update medical.sites s set address = coalesce(r->>'address', s.address), city = coalesce(r->>'city', s.city),
        phones = case when jsonb_array_length(r->'phones') > 0 then array(select jsonb_array_elements_text(r->'phones')) else s.phones end,
        schedule = coalesce(r->>'schedule', s.schedule), maps_url = coalesce(r->>'maps', s.maps_url)
        where s.id = (select id from medical.sites where provider_id = (r->>'pid')::bigint order by sort, id limit 1);
      n2 := n2 + 1;
    end loop;
    update medical.providers set verified_at = current_date where id in (select pid from _imp where pid is not null and coalesce(chg,'') = '');
    -- الخارجون من الشبكة: تُزال الشبكة فقط؛ وإن لم تبق له شبكة يُوقف ولا يُحذف
    select array_agg(x.id) into ids from medical.providers x where (case when v='nd' then x.nd else x.gm end) and x.active
      and x.id not in (select pid from _imp where pid is not null) and not (coalesce(p->'skipDel','[]') @> to_jsonb(x.id));
    update medical.providers set nd = case when v='nd' then false else nd end, gm = case when v='gm' then false else gm end, updated_at = now(), updated_by = uid
      where id = any(coalesce(ids,'{}'));
    update medical.providers set active = false where id = any(coalesce(ids,'{}')) and not nd and not gm;
    n3 := coalesce(cardinality(ids), 0);
    insert into medical.imports(net, file, added, changed, removed, by) values (v, left(p->>'file', 200), n1, n2, n3, uid);
    if coalesce((p->>'announce')::boolean, false) and n1 + n2 + n3 > 0 then
      insert into medical.links(kind, net, title, body) values ('update', v, 'تحديث شبكة ' || case when v='nd' then 'NiceDeer' else 'GlobMed' end,
        concat_ws(' · ', case when n1 > 0 then 'إضافة ' || n1 || ' جهة' end, case when n2 > 0 then 'تحديث بيانات ' || n2 end, case when n3 > 0 then 'خروج ' || n3 || ' من الشبكة' end));
    end if;
    return api.ok(jsonb_build_object('added', n1, 'changed', n2, 'removed', n3));
  end if;
  return api.err('إجراء غير معروف.');
end $f$;

select core.patch_function('api.handle(text,jsonb,jsonb)'::regprocedure,
  $a$or p_action like 'GST\_%' or p_action like 'SEC\_%' then$a$, $b$or p_action like 'GST\_%' or p_action like 'SEC\_%' or p_action like 'MED\_%' then$b$);
select core.patch_function('api.handle(text,jsonb,jsonb)'::regprocedure,
  $a$    elsif p_action like 'SEC\_%' then return api.handle_security$a$,
  $b$    elsif p_action like 'MED\_%' then return api.handle_medical(p_action, p, uid, (s->>'pid')::uuid);
    elsif p_action like 'SEC\_%' then return api.handle_security$b$);

revoke all on schema medical from public, anon, authenticated;
revoke all on all functions in schema api from public, anon, authenticated;

-- استيراد/مزامنة بالجملة (نقل رعايتي) — upsert بمعرف المصدر مع استبدال المقار
create or replace function medical.bulk_upsert(items jsonb, uid uuid) returns int language plpgsql security definer set search_path = medical, public as $$
declare e jsonb; pid bigint; n int := 0;
begin
  for e in select * from jsonb_array_elements(items) loop
    insert into medical.providers(src_id, kind, name, title, gender, specialty, rank, affiliation, about, services, badge, nd, gm, logo_url, photo_url, source, updated_by)
    values (e->>'src', e->>'kind', e->>'name', e->>'title', e->>'gender', e->>'specialty', e->>'rank', e->>'affiliation', e->>'about', e->>'services', e->>'badge',
      coalesce((e->>'nd')::boolean,false), coalesce((e->>'gm')::boolean,false), e->>'logo', e->>'photo', e->>'source', uid)
    on conflict (src_id) do update set kind = excluded.kind, name = excluded.name, title = excluded.title, gender = excluded.gender, specialty = excluded.specialty,
      rank = excluded.rank, affiliation = excluded.affiliation, about = excluded.about, services = excluded.services, badge = excluded.badge,
      nd = excluded.nd, gm = excluded.gm, logo_url = excluded.logo_url, source = excluded.source, updated_at = now(), updated_by = uid
    returning id into pid;
    delete from medical.sites where provider_id = pid;
    insert into medical.sites(provider_id, label, address, city, area, phones, schedule, maps_url, sort)
    select pid, s->>'l', s->>'a', s->>'c', s->>'ar', coalesce(array(select jsonb_array_elements_text(s->'p')), '{}'), s->>'h', s->>'m', o::int
    from jsonb_array_elements(coalesce(e->'sites','[]')) with ordinality t(s, o);
    n := n + 1;
  end loop;
  return n;
end $$;
select core.patch_function('api.handle_medical(text,jsonb,uuid,uuid)'::regprocedure,
  $a$  elsif p_action = 'MED_DEL' then$a$,
  $b$  elsif p_action = 'MED_BULK' then
    return api.ok(jsonb_build_object('n', medical.bulk_upsert(coalesce(p->'items','[]'), uid)));
  elsif p_action = 'MED_DEL' then$b$);
revoke all on all functions in schema medical from public, anon, authenticated;
revoke all on all functions in schema api from public, anon, authenticated;

-- إدارة الدليل لحسابات الإدارة فقط (ليس لجلسات الأعضاء حتى لو كان العضو بمجلس الإدارة)
select core.patch_function('api.handle_medical(text,jsonb,uuid,uuid)'::regprocedure, $a$declare mgr boolean := core.can(uid, 'medical.manage');$a$, $b$declare mgr boolean := core.can(uid, 'medical.manage') and exists (select 1 from core.users where id = uid and username is not null);$b$);
revoke all on all functions in schema api from public, anon, authenticated;
