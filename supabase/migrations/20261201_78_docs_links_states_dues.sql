-- (1) حالة «انتهاء» للعضوية — لا تُحتسب في الجمعية العمومية
alter table core.person_movements drop constraint if exists person_movements_member_state_check;
do $$ declare c text; begin
  for c in select conname from pg_constraint where conrelid = 'core.person_movements'::regclass and pg_get_constraintdef(oid) like '%member_state%نشط%' loop
    execute format('alter table core.person_movements drop constraint %I', c); end loop; end $$;
alter table core.person_movements add constraint person_movements_member_state_check check (field <> 'member_state' or to_value in ('نشط','موقوف','إجازة بدون أجر','نقل','معاش','استقالة','وفاة','انتهاء'));

-- (2) المستندات بالروابط (Google Drive / مسار محلي) بدل الرفع على الخادم
alter table core.documents alter column content drop not null, alter column mime drop not null, alter column size_bytes drop not null;
do $$ declare c text; begin
  for c in select conname from pg_constraint where conrelid = 'core.documents'::regclass and contype = 'c' and (pg_get_constraintdef(oid) like '%mime%' or pg_get_constraintdef(oid) like '%size_bytes%') loop
    execute format('alter table core.documents drop constraint %I', c); end loop; end $$;
alter table core.documents add column if not exists storage text not null default 'server' check (storage in ('server','drive','local','link')),
  add column if not exists link_url text;
alter table core.documents add constraint documents_payload_check check (
  (storage = 'server' and content is not null and mime in ('image/jpeg','image/png','image/webp','application/pdf') and size_bytes between 1 and 3145728)
  or (storage <> 'server' and link_url is not null and length(link_url) between 3 and 1000));

select core.patch_function('api.handle_docs(text,jsonb,uuid,uuid)'::regprocedure,
  $a$'size', size_bytes, 'by', uploaded_by, 'at', uploaded_at) order by uploaded_at desc)$a$,
  $b$'size', size_bytes, 'by', uploaded_by, 'at', uploaded_at, 'storage', storage, 'link', link_url) order by uploaded_at desc)$b$);
select core.patch_function('api.handle_docs(text,jsonb,uuid,uuid)'::regprocedure,
  $a$select id, entity_type, entity_id, doc_type, title, mime, size_bytes size, uploaded_by "by", uploaded_at at$a$,
  $b$select id, entity_type, entity_id, doc_type, title, mime, size_bytes size, uploaded_by "by", uploaded_at at, storage, link_url link$b$);
select core.patch_function('api.handle_docs(text,jsonb,uuid,uuid)'::regprocedure,
  $a$  elsif p_action = 'DOC_DELETE' then$a$,
  $b$  elsif p_action = 'DOC_LINK' then
    if not api.doc_can(uid, pid, api.t(p,'entityType'), api.t(p,'entityId'), true) then return api.err('غير مسموح بالإضافة هنا.'); end if;
    if api.t(p,'link') is null then return api.err('أدخل رابط المستند أو مساره.'); end if;
    if (select count(*) from core.documents where entity_type = api.t(p,'entityType') and entity_id = api.t(p,'entityId') and deleted_at is null) >= 60 then
      return api.err('الحد الأقصى 60 مستنداً لكل سجل.'); end if;
    insert into core.documents(entity_type, entity_id, doc_type, title, storage, link_url, uploaded_by)
    values (api.t(p,'entityType'), api.t(p,'entityId'), coalesce(api.t(p,'docType'), 'أخرى'), coalesce(api.t(p,'title'), 'مستند'),
      case when api.t(p,'link') ~* '^https?://(drive|docs)\.google\.com/' then 'drive' when api.t(p,'link') ~* '^https?://' then 'link' else 'local' end,
      api.t(p,'link'), v_user) returning * into d;
    return api.ok(jsonb_build_object('id', d.id));

  elsif p_action = 'DOC_DELETE' then$b$);

-- (3) بيان تحويلات النقابة العامة لكل سنة (قيود حـ/ 4101)
create or replace function api.dues_recon() returns jsonb language sql stable set search_path = core, public, extensions, pg_temp as $f$
  with yrs as (select generate_series(coalesce((select min(extract(year from e.entry_date))::int from finance.lines l join finance.entries e on e.id = l.entry_id where l.account = '4101'), extract(year from current_date)::int), extract(year from current_date)::int) y),
  t as (select extract(year from e.entry_date)::int y, sum(l.credit - l.debit) amt, count(distinct e.id) n,
          jsonb_agg(jsonb_build_object('date', e.entry_date, 'no', e.entry_no, 'desc', e.description, 'source', e.source, 'amount', l.credit - l.debit,
            'receipt', (select r.receipt_no from treasury.receipts r where r.entry_id = e.id limit 1)) order by e.entry_date, e.entry_no) items
        from finance.lines l join finance.entries e on e.id = l.entry_id where l.account = '4101' group by 1),
  r as (select coalesce((core.setting('DUES_SPLIT')->>'local')::numeric, 6) rate)
  select coalesce(jsonb_agg(jsonb_build_object('year', yrs.y, 'transfers', coalesce(t.amt, 0), 'count', coalesce(t.n, 0), 'items', coalesce(t.items, '[]'::jsonb),
      'members', m.c, 'months', case when yrs.y = extract(year from current_date)::int then extract(month from current_date)::int else 12 end,
      'expected', m.c * r.rate * case when yrs.y = extract(year from current_date)::int then extract(month from current_date)::int else 12 end,
      'rate', r.rate) order by yrs.y desc), '[]'::jsonb)
  from yrs cross join r left join t on t.y = yrs.y
  cross join lateral (select finance.dues_members(make_date(yrs.y, 6, 30)) c) m
$f$;

-- (4) منع تسجيل تحويل النقابة العامة مرتين (نفس التاريخ ونفس المبلغ)
create or replace function treasury.dues_dup_guard() returns trigger language plpgsql set search_path = treasury, public as $f$
begin
  if new.kind = 'حصة الاشتراكات' and exists (select 1 from treasury.receipts r where r.kind = 'حصة الاشتراكات' and r.receipt_date = new.receipt_date and r.amount = new.amount and r.id <> new.id) then
    raise exception 'هذا التحويل مسجّل من قبل (نفس التاريخ ونفس المبلغ) — لن يُحتسب مرتين.';
  end if;
  return new;
end $f$;
drop trigger if exists receipts_dues_dup on treasury.receipts;
create trigger receipts_dues_dup before insert on treasury.receipts for each row execute function treasury.dues_dup_guard();

revoke all on all functions in schema api from public, anon, authenticated;

select core.patch_function('api.handle_docs(text,jsonb,uuid,uuid)'::regprocedure,
  $a$return api.ok(jsonb_build_object('mime', d.mime, 'title', d.title, 'data', encode(d.content, 'base64')));$a$,
  $b$return api.ok(jsonb_build_object('mime', d.mime, 'title', d.title, 'data', encode(d.content, 'base64'), 'storage', d.storage, 'link', d.link_url));$b$);
revoke all on all functions in schema api from public, anon, authenticated;

-- الحارس يشمل كل وارد على حـ/ 4101 أياً كان مسمّاه (تحويل النقابة العامة / حصة الاشتراكات)
create or replace function treasury.dues_dup_guard() returns trigger language plpgsql set search_path = treasury, public as $f$
begin
  if (new.account = '4101' or new.kind in ('حصة الاشتراكات','تحويل النقابة العامة')) and exists (select 1 from treasury.receipts r
      where (r.account = '4101' or r.kind in ('حصة الاشتراكات','تحويل النقابة العامة')) and r.receipt_date = new.receipt_date and r.amount = new.amount and r.id <> new.id) then
    raise exception 'هذا التحويل مسجّل من قبل (نفس التاريخ ونفس المبلغ) — لن يُحتسب مرتين.';
  end if;
  return new;
end $f$;
select core.patch_function('api.dues_status()'::regprocedure,
  $a$from treasury.receipts r where r.kind = 'حصة الاشتراكات'), '[]'))$a$,
  $b$from treasury.receipts r where r.kind in ('حصة الاشتراكات','تحويل النقابة العامة') or r.account = '4101'), '[]'))$b$);
