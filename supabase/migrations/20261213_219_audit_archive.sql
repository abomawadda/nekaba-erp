-- 219: سياسة أرشفة سجل التدقيق audit.log (بند الهندسة (و)-4 من فحص 10 ديسمبر)
-- السياسة: يبقى في audit.log آخر 24 شهراً (السنة الجارية + السنة المقفلة السابقة للمراجعة)،
-- وما هو أقدم يُنقل شهرياً إلى audit.log_archive. الأرشيف دائم: لا يُعدَّل ولا يُحذف ولا يُفرَّغ.
-- كل نقل يُسجَّل في audit.archive_runs ببصمة md5 للصفوف المنقولة (مطابقة المصدر والأرشيف قبل الحذف).
-- القرّاء (شاشة سجل التدقيق، تاريخ أدوار المسئولين، «آخر تحديث» لأقسام الملف) يقرؤون من audit.log_all.

create table if not exists audit.log_archive (
  id bigint primary key, at timestamptz not null, actor text, action text, entity text, entity_id text,
  before jsonb, after jsonb, reason text, archived_at timestamptz not null default now());
create index if not exists log_archive_at_idx on audit.log_archive (at);
create index if not exists log_archive_entity_idx on audit.log_archive (entity, entity_id);

create table if not exists audit.archive_runs (
  id bigserial primary key, run_at timestamptz not null default now(), cutoff timestamptz not null,
  rows_moved int not null, first_id bigint, last_id bigint, checksum text, actor text not null default current_user);

alter table audit.log_archive enable row level security;
alter table audit.archive_runs enable row level security;
revoke all on audit.log_archive, audit.archive_runs from public, anon, authenticated;

-- العرض الموحّد للقراءة
create or replace view audit.log_all as
  select id, at, actor, action, entity, entity_id, before, after, reason from audit.log
  union all
  select id, at, actor, action, entity, entity_id, before, after, reason from audit.log_archive;
revoke all on audit.log_all from public, anon, authenticated;

-- الحماية: الحذف من audit.log مسموح فقط أثناء الأرشفة ولصف موجود فعلاً في الأرشيف؛ الأرشيف نفسه لا يُمس أبداً
select core.patch_function('audit.block_change()',
$a$begin raise exception 'سجل التدقيق لا يُعدَّل ولا يُحذف'; end$a$,
$b$begin
  if tg_op = 'DELETE' and tg_table_name = 'log' and current_setting('audit.archiving', true) = 'on' then
    if exists (select 1 from audit.log_archive a where a.id = old.id) then return old; end if;
  end if;
  raise exception 'سجل التدقيق لا يُعدَّل ولا يُحذف';
end$b$);

drop trigger if exists log_archive_immutable on audit.log_archive;
create trigger log_archive_immutable before update or delete on audit.log_archive for each row execute function audit.block_change();
drop trigger if exists log_no_truncate on audit.log;
create trigger log_no_truncate before truncate on audit.log for each statement execute function audit.block_change();
drop trigger if exists log_archive_no_truncate on audit.log_archive;
create trigger log_archive_no_truncate before truncate on audit.log_archive for each statement execute function audit.block_change();
drop trigger if exists archive_runs_immutable on audit.archive_runs;
create trigger archive_runs_immutable before update or delete on audit.archive_runs for each row execute function audit.block_change();

create or replace function audit.archive(p_keep_months int default 24) returns jsonb
language plpgsql security definer set search_path to 'audit','core','public','extensions','pg_temp' as $$
declare v_cut timestamptz; v_n int; v_src text; v_dst text; v_first bigint; v_last bigint; v_del int;
begin
  if p_keep_months is null or p_keep_months < 12 then raise exception 'مدة الإبقاء لا تقل عن 12 شهراً'; end if;
  v_cut := date_trunc('month', now() at time zone 'Africa/Cairo') at time zone 'Africa/Cairo' - make_interval(months => p_keep_months);
  select count(*), min(id), max(id), md5(coalesce(string_agg(to_jsonb(l)::text, '|' order by id), ''))
    into v_n, v_first, v_last, v_src from audit.log l where at < v_cut;
  if v_n = 0 then return jsonb_build_object('moved', 0, 'cutoff', v_cut); end if;

  insert into audit.log_archive(id, at, actor, action, entity, entity_id, before, after, reason)
    select id, at, actor, action, entity, entity_id, before, after, reason from audit.log where at < v_cut;
  select md5(coalesce(string_agg(to_jsonb(q)::text, '|' order by id), '')) into v_dst
    from (select id, at, actor, action, entity, entity_id, before, after, reason from audit.log_archive where id between v_first and v_last and at < v_cut) q;
  if v_dst is distinct from v_src then raise exception 'أرشفة سجل التدقيق: بصمة الأرشيف لا تطابق المصدر — أُلغيت العملية'; end if;

  perform set_config('audit.archiving', 'on', true);
  delete from audit.log where at < v_cut;
  get diagnostics v_del = row_count;
  perform set_config('audit.archiving', 'off', true);
  if v_del <> v_n then raise exception 'أرشفة سجل التدقيق: حُذف % من % — أُلغيت العملية', v_del, v_n; end if;

  insert into audit.archive_runs(cutoff, rows_moved, first_id, last_id, checksum) values (v_cut, v_n, v_first, v_last, v_src);
  return jsonb_build_object('moved', v_n, 'cutoff', v_cut, 'checksum', v_src);
end $$;
revoke all on function audit.archive(int) from public, anon, authenticated;

-- القرّاء ⇒ العرض الموحّد
select core.patch_function('api.handle_system(text,jsonb,uuid)',
$a$        from audit.log l
        where (api.t(p,'entity')$a$,
$b$        from audit.log_all l
        where (api.t(p,'entity')$b$);
select core.patch_function('api.handle_system(text,jsonb,uuid)',
$a$(select to_jsonb(l) from audit.log l where l.id = (p->>'id')::bigint)$a$,
$b$(select to_jsonb(l) from audit.log_all l where l.id = (p->>'id')::bigint)$b$);
select core.patch_function('api.handle_system(text,jsonb,uuid)',
$a$(select distinct entity e from audit.log) q$a$,
$b$(select distinct entity e from audit.log_all) q$b$);
select core.patch_function('api.sys_officers(text,jsonb,uuid)',
$a$      from audit.log l
      join core.roles r$a$,
$b$      from audit.log_all l
      join core.roles r$b$);
select core.patch_function('core.profile_sec_updated(uuid)',
$a$lg as (select l.at, l.before, l.after from audit.log l$a$,
$b$lg as (select l.at, l.before, l.after from audit.log_all l$b$);
select core.patch_function('core.profile_sec_updated(uuid)',
$a$select 'hq' sec, max(l.at) at from audit.log l$a$,
$b$select 'hq' sec, max(l.at) at from audit.log_all l$b$);

-- الجدولة: أول كل شهر 02:23 UTC (04:23 القاهرة)
select cron.unschedule(jobid) from cron.job where jobname = 'audit-archive-monthly';
select cron.schedule('audit-archive-monthly', '23 2 1 * *', $$select audit.archive(24)$$);

revoke all on all functions in schema api, core, audit from public, anon, authenticated;
