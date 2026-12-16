-- 261: الرعاية الطبية (2) — بطلب المستخدم 16 ديسمبر
-- (1) نسب التحمل لكل شبكة/خدمة: مبدئياً 20% بحد أقصى 200 جنيه للشبكتين على جميع الخدمات، وتُضاف حدود لكل خدمة لاحقاً من الإدارة
-- (2) أيام العمل لكل مقر (0 الأحد … 6 السبت) مستنتجة من نص المواعيد الحالي، لفلتر «مفتوح اليوم»
-- (3) «ماذا أفعل الآن؟» ومستندات الموافقة كتعليمات قابلة للتعديل (4) تذكير شهري بصرف العلاج للعضو بيوم يختاره

create table if not exists medical.copay(id bigserial primary key, net text not null check (net in ('nd', 'gm')), service text not null,
  pct numeric not null default 20 check (pct between 0 and 100), cap numeric check (cap is null or cap >= 0), note text, sort int not null default 0,
  updated_at timestamptz not null default now());
insert into medical.copay(net, service, pct, cap, note, sort)
select n, 'جميع الخدمات', 20, 200, 'نسبة التحمل الحالية على كل الخدمات حتى تُحدَّد حدود لكل خدمة', 0 from unnest(array['nd', 'gm']) n
where not exists (select 1 from medical.copay);
drop trigger if exists touch_copay on medical.copay;
create trigger touch_copay after insert or update or delete on medical.copay for each statement execute function medical.touch();

alter table medical.sites add column if not exists days smallint[];
create or replace function medical.parse_days(t text) returns smallint[] language plpgsql immutable set search_path = medical, pg_temp as $$
declare s text := medical.norm(t); s2 text := translate(lower(coalesce(t, '')), 'أإآىةًٌٍَُِّْـ', 'ااايه');
  nm text[] := array['الاحد','الاثنين','الثلاثاء','الاربعاء','الخميس','الجمعه','السبت'];
  ord int[] := array[6,0,1,2,3,4,5]; r int[] := '{}'; m text[]; a int; b int; i int; k int; nofri boolean;
begin
  if s = '' then return null; end if;
  nofri := s ~ '(عدا|ماعدا|الا)\s*(يوم\s*)?الجمعه';
  if s ~ 'يومي|24 ساعه|طوال الاسبوع|علي مدار الاسبوع|7 ايام' then return case when nofri then '{0,1,2,3,4,6}' else '{0,1,2,3,4,5,6}' end; end if;
  for m in select regexp_matches(s2, '(الاحد|الاثنين|الثلاثاء|الاربعاء|الخميس|الجمعه|السبت)\s*(?:الي|حتي|ل|-|–)\s*(الاحد|الاثنين|الثلاثاء|الاربعاء|الخميس|الجمعه|السبت)', 'g') loop
    a := array_position(ord, array_position(nm, m[1]) - 1); b := array_position(ord, array_position(nm, m[2]) - 1);
    k := a; loop r := r || ord[k]; exit when k = b; k := k % 7 + 1; end loop;
  end loop;
  for i in 1..7 loop if s ~ nm[i] then r := r || (i - 1); end if; end loop;
  if nofri then r := array_remove(case when cardinality(r) = 0 or r = '{5}' then '{6,0,1,2,3,4}'::int[] else r end, 5); end if;
  if cardinality(r) = 0 then return null; end if;
  return (select array_agg(distinct x order by x)::smallint[] from unnest(r) x);
end $$;
update medical.sites set days = medical.parse_days(schedule) where days is null and schedule is not null;

create or replace function medical.provider_json(x medical.providers) returns jsonb language sql stable set search_path = medical, public, pg_temp as $$
  select jsonb_strip_nulls(jsonb_build_object('id', x.id, 'k', x.kind, 'n', x.name, 't', x.title, 'g', x.gender, 'sp', x.specialty, 'rk', x.rank,
    'ab', x.about, 'sv', x.services, 'bd', x.badge, 'af', x.affiliation, 'nd', x.nd, 'gm', x.gm, 'ph', x.photo_url, 'lg', x.logo_url,
    'on', x.active, 'vf', x.verified_at, 'src', x.source, 'up', x.updated_at::date,
    's', coalesce((select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('id', s.id, 'l', s.label, 'a', s.address, 'c', s.city, 'ar', s.area,
        'p', to_jsonb(s.phones), 'h', s.schedule, 'm', s.maps_url, 'd', to_jsonb(s.days))) order by s.sort, s.id) from medical.sites s where s.provider_id = x.id), '[]')))
$$;

-- تعليمات «ماذا أفعل الآن؟» ومستندات الموافقة (عامة وقابلة للتعديل من الإدارة؛ لا تعليمات طبية)
insert into medical.links(kind, net, title, body, steps, tag, sort)
select * from (values
  ('guide', 'all', 'ماذا أفعل الآن في حالة طارئة؟', 'خطوات سريعة عند الحالات العاجلة', '["في الحالات الحرجة اتصل بالإسعاف 123 فوراً","توجّه لمستشفى طوارئ اليوم أو أقرب مستشفى متعاقد مع شبكتك","احمل بطاقة المنظومة وبطاقة الرقم القومي","اتصل بخط الرعاية الطبية لشبكتك (16133 للموظفين · 19104 للأسر) لإبلاغهم وطلب الموافقة"]'::jsonb, 'الآن', -2),
  ('guide', 'all', 'مستندات طلب الموافقة الطبية', 'جهّزها قبل الاتصال بالشبكة أو التوجه للجهة', '["تقرير أو روشتة الطبيب المعالج موضحاً بها التشخيص والإجراء المطلوب","صورة بطاقة الرقم القومي","بطاقة المنظومة الطبية (أو رقم التأمين)","نتائج التحاليل أو الأشعة السابقة إن وجدت"]'::jsonb, 'موافقة', -1)
) v(kind, net, title, body, steps, tag, sort)
where not exists (select 1 from medical.links l where l.kind = 'guide' and l.tag = v.tag);

-- تذكير شهري بصرف العلاج
create table if not exists medical.reminders(person_id uuid primary key references core.persons(id) on delete cascade,
  day int not null check (day between 1 and 28), note text, active boolean not null default true, last_sent date, updated_at timestamptz not null default now());
create or replace function medical.remind_run() returns int language plpgsql security definer set search_path = medical, core, public, pg_temp as $$
declare d date := (now() at time zone 'Africa/Cairo')::date; r record; n int := 0;
begin
  for r in select * from medical.reminders where active and day = extract(day from d)::int and last_sent is distinct from d loop
    perform core.notify(r.person_id, 'طبي', '💊 تذكير: موعد صرف علاجك الشهري', coalesce(nullif(r.note, ''), 'لا تنسَ صرف علاجك الشهري من الصيدلية المتعاقدة'), '#/medical/me');
    update medical.reminders set last_sent = d where person_id = r.person_id; n := n + 1;
  end loop;
  return n;
end $$;
select cron.unschedule('medical-remind') where exists (select 1 from cron.job where jobname = 'medical-remind');
select cron.schedule('medical-remind', '7 7 * * *', 'select medical.remind_run()');

create or replace function medical.me_json(p_pid uuid) returns jsonb language sql stable set search_path = core, medical, public, pg_temp as $$
  select jsonb_strip_nulls(jsonb_build_object('name', pc.full_name, 'job', pc.job_id, 'wp', pc.workplace, 'st', pc.member_state, 'g', pc.gender,
    'age', extract(year from age(pc.birth_date))::int, 'blood', pc.blood_type, 'chronic', pc.chronic, 'ins', pc.insurance_no,
    'emer', pc.emergency, 'dist', pc.district, 'gov', pc.gov, 'ph', pc.photo_path,
    'fam', (select jsonb_build_object('n', f.members, 'at', f.as_of) from medical.family_subs f where f.person_id = p_pid),
    'rem', (select jsonb_build_object('day', r.day, 'note', r.note, 'on', r.active) from medical.reminders r where r.person_id = p_pid),
    'kin', (select jsonb_agg(jsonb_build_object('n', split_part(fm.full_name, ' ', 1), 'r', fm.relation, 'g', fm.gender,
        'age', extract(year from age(fm.birth_date))::int) order by fm.birth_date) from core.family_members fm where fm.person_id = p_pid and fm.active)))
  from core.person_current pc where pc.id = p_pid
$$;

-- الإجراءات: نسب التحمل في MED_DATA، وتحريرها للإدارة، وتذكير العضو، وأيام العمل في حفظ الجهة
select core.patch_function('api.handle_medical(text,jsonb,uuid,uuid)'::regprocedure,
  $a$    return api.ok(jsonb_build_object('ver', v, 'mgr', mgr, 'me', medical.me_json(pid),$a$,
  $b$    return api.ok(jsonb_build_object('ver', v, 'mgr', mgr, 'me', medical.me_json(pid),
      'copay', coalesce((select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('id', c.id, 'net', c.net, 's', c.service, 'p', c.pct, 'cap', c.cap, 'n', c.note)) order by c.net, c.sort, c.id) from medical.copay c), '[]'),$b$);
select core.patch_function('api.handle_medical(text,jsonb,uuid,uuid)'::regprocedure,
  $a$  elsif p_action = 'MED_REPORT' then$a$,
  $b$  elsif p_action = 'MED_REMIND_SET' then
    if pid is null then return api.err('التذكير متاح لحسابات الأعضاء.'); end if;
    if coalesce((p->>'on')::boolean, true) and coalesce((p->>'day')::int, 0) not between 1 and 28 then return api.err('اختر يوماً من 1 إلى 28.'); end if;
    insert into medical.reminders(person_id, day, note, active) values (pid, coalesce((p->>'day')::int, 1), left(nullif(btrim(p->>'note'), ''), 200), coalesce((p->>'on')::boolean, true))
    on conflict (person_id) do update set day = excluded.day, note = excluded.note, active = excluded.active, updated_at = now(),
      last_sent = case when medical.reminders.day <> excluded.day then null else medical.reminders.last_sent end;
    return api.ok(jsonb_build_object('me', medical.me_json(pid)));
  elsif p_action = 'MED_REPORT' then$b$);
select core.patch_function('api.handle_medical(text,jsonb,uuid,uuid)'::regprocedure,
  $a$  elsif p_action = 'MED_VERIFY' then$a$,
  $b$  elsif p_action = 'MED_COPAY_SAVE' then
    if (p->>'net') not in ('nd', 'gm') or coalesce(btrim(p->>'service'), '') = '' then return api.err('اختر الشبكة واكتب اسم الخدمة.'); end if;
    if coalesce((p->>'pct')::numeric, -1) not between 0 and 100 then return api.err('النسبة بين 0 و100.'); end if;
    if (p->>'id') is null then
      insert into medical.copay(net, service, pct, cap, note, sort) values (p->>'net', btrim(p->>'service'), (p->>'pct')::numeric,
        nullif(p->>'cap', '')::numeric, nullif(btrim(p->>'note'), ''), coalesce((p->>'sort')::int, 0));
    else
      update medical.copay set net = p->>'net', service = btrim(p->>'service'), pct = (p->>'pct')::numeric, cap = nullif(p->>'cap', '')::numeric,
        note = nullif(btrim(p->>'note'), ''), sort = coalesce((p->>'sort')::int, sort), updated_at = now() where id = (p->>'id')::bigint;
    end if;
    return api.ok();
  elsif p_action = 'MED_COPAY_DEL' then
    delete from medical.copay where id = (p->>'id')::bigint; return api.ok();
  elsif p_action = 'MED_VERIFY' then$b$);
select core.patch_function('api.handle_medical(text,jsonb,uuid,uuid)'::regprocedure,
  $a$      insert into medical.sites(provider_id, label, address, city, area, phones, schedule, maps_url, sort)
      select x.id,$a$,
  $b$      insert into medical.sites(provider_id, label, address, city, area, phones, schedule, maps_url, sort, days)
      select x.id,$b$);
select core.patch_function('api.handle_medical(text,jsonb,uuid,uuid)'::regprocedure,
  $a$nullif(btrim(s->>'h'),''), medical.safe_url(s->>'m'), o::int
      from jsonb_array_elements(p->'sites') with ordinality as t(s, o);$a$,
  $b$nullif(btrim(s->>'h'),''), medical.safe_url(s->>'m'), o::int,
        case when jsonb_typeof(s->'d') = 'array' and jsonb_array_length(s->'d') > 0
          then (select array_agg(distinct (v)::smallint order by (v)::smallint) from jsonb_array_elements_text(s->'d') v where v ~ '^[0-6]$')
          else medical.parse_days(s->>'h') end
      from jsonb_array_elements(p->'sites') with ordinality as t(s, o);$b$);

revoke all on all functions in schema medical from public, anon, authenticated;
revoke all on all functions in schema api from public, anon, authenticated;
