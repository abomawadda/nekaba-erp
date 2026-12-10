-- 192: إشعارات Push تصل العضو والتطبيق مقفول (Web Push / VAPID)
-- كل إشعار في core.notifications لعضو له جهاز مشترك (أو إعلان عام) يدخل طابور core.push_queue،
-- ثم تُستدعى الدالة erp-push (pg_net، بعد إتمام المعاملة فقط) لترسله؛ و cron كل 10 دقائق احتياطاً.
-- مفاتيح VAPID تولّدها erp-push أول مرة وتحفظها في core.secrets (لا تمر على المستودع).

create table if not exists core.push_subs (
  id bigserial primary key,
  person_id uuid not null references core.persons(id) on delete cascade,
  user_id uuid references core.users(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  ua text,
  created_at timestamptz not null default now(),
  last_ok timestamptz,
  fails int not null default 0);
create index if not exists push_subs_person on core.push_subs(person_id);

create table if not exists core.push_queue (
  id bigserial primary key,
  notif_id bigint,
  person_id uuid,                       -- null = إعلان عام لكل الأجهزة
  title text not null,
  body text,
  link text,
  created_at timestamptz not null default now(),
  claimed_at timestamptz,
  sent_at timestamptz,
  tries int not null default 0,
  result text);
create index if not exists push_queue_pending on core.push_queue(id) where sent_at is null;

alter table core.push_subs enable row level security;
alter table core.push_queue enable row level security;
revoke all on core.push_subs, core.push_queue from public, anon, authenticated;
revoke all on sequence core.push_subs_id_seq, core.push_queue_id_seq from public, anon, authenticated;

insert into core.secrets(key, value)
select 'push_key', encode(gen_random_bytes(24), 'hex') where not exists (select 1 from core.secrets where key = 'push_key');

-- استدعاء المُرسِل إن وُجد ما ينتظر (لا يفشل أبداً: الإشعار داخل المنظومة أهم من الـ Push)
create or replace function core.push_kick() returns void
language plpgsql security definer set search_path = core, public, pg_temp as $$
begin
  if exists (select 1 from core.push_queue where sent_at is null and tries < 3) then
    perform net.http_post(
      url := 'https://bulfwclnhbwpzqwnxjie.supabase.co/functions/v1/erp-push',
      body := '{}'::jsonb, params := '{}'::jsonb,
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-push-key', (select value from core.secrets where key = 'push_key')),
      timeout_milliseconds := 15000);
  end if;
exception when others then null;
end $$;

create or replace function core.push_enqueue() returns trigger
language plpgsql security definer set search_path = core, public, pg_temp as $$
declare n int;
begin
  begin
    insert into core.push_queue(notif_id, person_id, title, body, link)
    select x.id, x.person_id, x.title, x.body, x.link from nn x
    where x.person_id is null or exists (select 1 from core.push_subs s where s.person_id = x.person_id);
    get diagnostics n = row_count;
    if n > 0 then perform core.push_kick(); end if;
  exception when others then null;
  end;
  return null;
end $$;

create or replace trigger push_enqueue after insert on core.notifications
  referencing new table as nn for each statement execute function core.push_enqueue();

-- واجهة العضو: المفتاح العام، الاشتراك، إلغاؤه، وتجربة
select core.patch_function('api.handle_notifications(text,jsonb,uuid,uuid)'::regprocedure,
$a$  elsif p_action = 'NTF_MINE' then return api.ok(jsonb_build_object('items', api.wf_mine(pid)));$a$,
$a$  elsif p_action = 'NTF_MINE' then return api.ok(jsonb_build_object('items', api.wf_mine(pid)));
  elsif p_action = 'NTF_PUSH_KEY' then
    return api.ok(jsonb_build_object('key', (select value from core.secrets where key = 'vapid_public'),
      'count', (select count(*) from core.push_subs where person_id = pid)));
  elsif p_action = 'NTF_PUSH_SUB' then
    if pid is null then return api.err('إشعارات الموبايل لحسابات الأعضاء فقط.'); end if;
    if coalesce(p->>'endpoint', '') !~ '^https://' or length(p->>'endpoint') > 1000
       or coalesce(p->>'p256dh', '') = '' or coalesce(p->>'auth', '') = '' or length(p->>'p256dh') > 200 or length(p->>'auth') > 100 then
      return api.err('اشتراك غير صالح.');
    end if;
    insert into core.push_subs(person_id, user_id, endpoint, p256dh, auth, ua)
    values (pid, uid, p->>'endpoint', p->>'p256dh', p->>'auth', left(p->>'ua', 200))
    on conflict (endpoint) do update set person_id = excluded.person_id, user_id = excluded.user_id,
      p256dh = excluded.p256dh, auth = excluded.auth, ua = excluded.ua, fails = 0;
    return api.ok(jsonb_build_object('count', (select count(*) from core.push_subs where person_id = pid)));
  elsif p_action = 'NTF_PUSH_UNSUB' then
    delete from core.push_subs where endpoint = p->>'endpoint' and (person_id = pid or user_id = uid);
    return api.ok();
  elsif p_action = 'NTF_PUSH_TEST' then
    if not exists (select 1 from core.push_subs where person_id = pid) then return api.err('فعّل الإشعارات على جهازك الأول.'); end if;
    insert into core.push_queue(person_id, title, body, link)
    values (pid, '🔔 تجربة الإشعارات', 'الإشعارات شغالة على جهازك ✓ هيوصلك كل جديد حتى والتطبيق مقفول.', '#/notifications');
    perform core.push_kick();
    return api.ok();$a$);

select cron.unschedule(jobid) from cron.job where jobname = 'push-kick';
select cron.schedule('push-kick', '*/10 * * * *', $c$select core.push_kick()$c$);

revoke all on function core.push_kick() from public, anon, authenticated;
revoke all on function core.push_enqueue() from public, anon, authenticated;
revoke all on all functions in schema api from public, anon, authenticated;
