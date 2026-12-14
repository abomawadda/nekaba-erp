-- 223: فحص سلامة الدفاتر التلقائي اليومي
-- الفحوص: (1) كل قيد متوازن وله سطران على الأقل وقيمته > 0  (2) ميزان المراجعة الكلي = صفر
-- (3) لا قيد أُنشئ في فترة مقفولة بعد إقفالها  (4) بصمة سطور كل سنة مقفولة لم تتغير منذ تسجيلها
-- (5) الترقيم: لا تكرار، ولا فجوات جديدة بعد خط الأساس  (6) السطور على حسابات موجودة وقابلة للترحيل
-- عند أي فشل: إشعار لكل من يملك finance.period.close، وسطر في finance.integrity_runs.

create table if not exists finance.integrity_baseline (
  year      int primary key,
  max_no    int  not null,           -- أعلى رقم قيد عند خط الأساس (الفجوات الأقدم معروفة من الحذف التاريخي)
  lines_md5 text,                    -- بصمة سطور السنة إن كانت مقفولة
  set_at    timestamptz not null default now()
);

create table if not exists finance.integrity_runs (
  id       bigserial primary key,
  run_at   timestamptz not null default now(),
  ok       boolean not null,
  issues   jsonb not null default '[]'::jsonb,
  stats    jsonb not null default '{}'::jsonb
);
revoke all on finance.integrity_baseline, finance.integrity_runs from anon, authenticated;

create or replace function finance.year_lines_md5(p_year int) returns text
language sql stable set search_path to '' as $$
  select md5(coalesce(string_agg(concat_ws('|', e.entry_no, e.entry_date, e.status, l.account,
           l.debit, l.credit, l.cost_center, l.person_id, l.party), ',' order by e.entry_no, l.id), ''))
  from finance.entries e join finance.lines l on l.entry_id = e.id
  where extract(year from e.entry_date) = p_year
$$;

create or replace function finance.integrity_check(p_notify boolean default true) returns jsonb
language plpgsql security definer set search_path to '' as $$
declare iss jsonb := '[]'::jsonb; r record; v numeric; n int; ok boolean; st jsonb; msg text;
begin
  -- (1) قيود غير متوازنة أو ناقصة
  for r in select e.entry_no, coalesce(sum(l.debit),0) d, coalesce(sum(l.credit),0) c, count(l.id) k
           from finance.entries e left join finance.lines l on l.entry_id = e.id
           group by e.id, e.entry_no
           having coalesce(sum(l.debit),0) <> coalesce(sum(l.credit),0) or count(l.id) < 2 or coalesce(sum(l.debit),0) = 0
           limit 50 loop
    iss := iss || jsonb_build_object('check','قيد غير متوازن','ref',r.entry_no,'detail',format('مدين %s دائن %s سطور %s', r.d, r.c, r.k));
  end loop;

  -- (2) ميزان المراجعة الكلي
  select coalesce(sum(debit),0) - coalesce(sum(credit),0) into v from finance.lines;
  if v <> 0 then iss := iss || jsonb_build_object('check','ميزان المراجعة','detail',format('الفرق %s', v)); end if;

  -- (3) قيود أُنشئت في فترة مقفولة بعد إقفالها
  for r in select e.entry_no, e.created_at from finance.entries e
           join finance.periods p on p.year = extract(year from e.entry_date) and p.month = extract(month from e.entry_date)
           where p.status = 'مقفولة' and p.closed_at is not null and e.created_at > p.closed_at limit 50 loop
    iss := iss || jsonb_build_object('check','قيد في فترة مقفولة','ref',r.entry_no,'detail',to_char(r.created_at,'YYYY-MM-DD HH24:MI'));
  end loop;

  -- (4) بصمة السنوات المقفولة (تكشف أي تعديل/حذف لسطر قديم)
  for r in select b.year, b.lines_md5 from finance.integrity_baseline b where b.lines_md5 is not null loop
    if finance.year_lines_md5(r.year) <> r.lines_md5 then
      iss := iss || jsonb_build_object('check','تغيّر في سنة مقفولة','ref',r.year::text,'detail','بصمة السطور لا تطابق المسجّلة عند الإقفال');
    end if;
  end loop;

  -- (5) الترقيم: تكرار + فجوات جديدة بعد خط الأساس
  for r in select entry_no from finance.entries group by 1 having count(*) > 1 loop
    iss := iss || jsonb_build_object('check','رقم قيد مكرر','ref',r.entry_no);
  end loop;
  for r in with s as (select substr(entry_no,5,4)::int y, substr(entry_no,10)::int k from finance.entries where entry_no ~ '^قيد-\d{4}-\d+$'),
                m as (select y, max(k) mx from s group by y)
           select m.y, g k from m left join finance.integrity_baseline b on b.year = m.y,
                generate_series(coalesce(b.max_no,0) + 1, m.mx) g
           where not exists (select 1 from s where s.y = m.y and s.k = g) limit 50 loop
    iss := iss || jsonb_build_object('check','فجوة في الترقيم','ref',format('قيد-%s-%s', r.y, lpad(r.k::text,5,'0')));
  end loop;

  -- (6) حسابات غير موجودة أو غير قابلة للترحيل
  for r in select distinct l.account from finance.lines l left join finance.accounts a on a.code = l.account
           where a.code is null or not a.postable limit 50 loop
    iss := iss || jsonb_build_object('check','حساب غير صالح','ref',r.account);
  end loop;

  -- تسجيل بصمة أي سنة أُقفلت حديثاً (أول مرة فقط)
  for r in select p.year from finance.periods p group by p.year having bool_and(p.status = 'مقفولة') and count(*) = 12 loop
    insert into finance.integrity_baseline(year, max_no, lines_md5)
      values (r.year, coalesce((select max(substr(entry_no,10)::int) from finance.entries where substr(entry_no,5,4) = r.year::text),0), finance.year_lines_md5(r.year))
      on conflict (year) do update set lines_md5 = excluded.lines_md5, set_at = now()
        where finance.integrity_baseline.lines_md5 is null;
  end loop;

  ok := jsonb_array_length(iss) = 0;
  select jsonb_build_object('entries', count(*), 'debit', (select coalesce(sum(debit),0) from finance.lines)) into st from finance.entries;
  insert into finance.integrity_runs(ok, issues, stats) values (ok, iss, st);

  if not ok and p_notify then
    msg := format('%s مشكلة: %s', jsonb_array_length(iss),
             (select string_agg(distinct x->>'check', '، ') from jsonb_array_elements(iss) x));
    for r in select u.person_id from core.users u where u.active and u.person_id is not null
             and core.can(u.id, 'finance.period.close') loop
      perform core.notify(r.person_id, 'finance', '⚠️ فحص سلامة الدفاتر', msg, '#/journal');
    end loop;
  end if;
  return jsonb_build_object('ok', ok, 'issues', iss, 'stats', st);
end $$;
revoke all on all functions in schema finance from public, anon, authenticated;

-- خط الأساس: الفجوات الحالية معروفة (حذف تاريخي موثّق)، وبصمة السنوات المقفولة 2022–2025
insert into finance.integrity_baseline(year, max_no, lines_md5)
select y, mx, case when (select count(*) from finance.periods p where p.year = y and p.status = 'مقفولة') = 12
                   then finance.year_lines_md5(y) end
from (select substr(entry_no,5,4)::int y, max(substr(entry_no,10)::int) mx from finance.entries group by 1) s
on conflict (year) do nothing;

select cron.schedule('ledger-integrity-daily', '41 3 * * *', $c$select finance.integrity_check(true)$c$);
