-- إحكام عدم قابلية القيود المرحّلة للتعديل (حزمة الفحص الشامل «أ»):
-- 1) لا تُضاف سطور لقيد سابق: السطر يُقبل فقط إن أُنشئ قيده في نفس المعاملة (created_at = now())،
--    وإلا كان إضافة زوج سطور متوازن يغيّر قيداً مرحّلاً بصمت.
-- 2) created_at للقيد يفرضه الخادم (لا يُمرَّر من الدوال) حتى لا يُستغل الشرط السابق.
-- 3) العكس (مرحّل ⇒ معكوس) مسموح فقط إن أُنشئ له قيد عكسي (source='عكس', source_ref=id) في نفس المعاملة.
-- 6) دوال المدير الأربع (تعديل/حذف الشيك والسند) كانت تعطّل الحماية وتعدّل/تحذف القيود: صارت تعكس القيد
--    (بتاريخه إن كانت فترته مفتوحة وإلا بتاريخ اليوم) وتُرحّل قيداً جديداً بالقيم المعدّلة عند تغيّر التاريخ/المبلغ/الحساب.
-- 4) منع TRUNCATE على القيود والسطور.
-- 5) تدقيق finance.lines (كل إدراج يُسجَّل في audit.log).

create or replace function finance.lines_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  if not exists (select 1 from finance.entries where id = new.entry_id and created_at = now()) then
    raise exception 'لا تُضاف سطور لقيد مرحّل سابق — التصحيح بقيد جديد أو عكسي' using errcode = 'check_violation';
  end if;
  return new;
end $$;
create trigger lines_guard before insert on finance.lines for each row execute function finance.lines_guard();

create or replace function finance.entries_stamp() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.created_at := now();
  return new;
end $$;
create trigger entries_stamp before insert on finance.entries for each row execute function finance.entries_stamp();

select core.patch_function('finance.immutable()',
  $a$and (to_jsonb(new) - 'status') = (to_jsonb(old) - 'status') then return new; end if;$a$,
  $b$and (to_jsonb(new) - 'status') = (to_jsonb(old) - 'status')
       and exists (select 1 from finance.entries r where r.source = 'عكس' and r.source_ref = (to_jsonb(old)->>'id')::uuid and r.created_at = now()) then return new; end if;$b$);

create or replace function finance.no_truncate() returns trigger
language plpgsql set search_path = '' as $$
begin
  raise exception 'القيود المرحّلة لا تُحذف' using errcode = 'check_violation';
end $$;
create trigger entries_no_truncate before truncate on finance.entries for each statement execute function finance.no_truncate();
create trigger lines_no_truncate before truncate on finance.lines for each statement execute function finance.no_truncate();

create trigger lines_audit after insert on finance.lines for each row execute function audit.track();

-- عكس بتاريخ القيد إن كانت فترته مفتوحة، وإلا بتاريخ اليوم (لا يعكس قيداً معكوساً أو قيداً عكسياً)
create or replace function finance.reverse_safe(p_entry uuid, p_reason text, p_actor text) returns uuid
language plpgsql set search_path = '' as $$
declare e finance.entries; v_date date;
begin
  select * into e from finance.entries where id = p_entry;
  if e.id is null or e.status <> 'مرحّل' or e.source = 'عكس' then return null; end if;
  v_date := case when exists (select 1 from finance.periods where year = extract(year from e.entry_date)
                  and month = extract(month from e.entry_date) and status = 'مقفولة') then current_date else e.entry_date end;
  return finance.reverse(e.id, v_date, p_reason, p_actor);
end $$;

-- حذف الشيك/السند: عكس القيود بدل حذفها
select core.patch_function_re('treasury.admin_delete_cheque(jsonb,uuid)',
  'alter table finance\.entries disable trigger entries_immutable;.*?alter table finance\.entries enable trigger entries_immutable;',
  $r$perform finance.reverse_safe(x, 'حذف شيك ' || coalesce(c.cheque_no, '') || ': ' || v_reason, p_uid::text) from unnest(v_eids) x;$r$);

select core.patch_function_re('treasury.admin_delete_receipt(jsonb,uuid)',
  'alter table finance\.entries disable trigger entries_immutable;.*?alter table finance\.entries enable trigger entries_immutable;',
  $r$perform finance.reverse_safe(x, 'حذف سند ' || coalesce(r.receipt_no, ''), p_uid::text) from unnest(v_eids) x;$r$);

-- تعديل الشيك: عند تغيّر التاريخ/المبلغ/الحساب ⇒ عكس القيد القديم + قيد جديد، وإلا لا يُمس القيد
select core.patch_function('treasury.admin_edit_cheque(jsonb,uuid)', 'v_has_stl boolean;',
  'v_has_stl boolean; v_e finance.entries; v_new uuid;');
select core.patch_function_re('treasury.admin_edit_cheque(jsonb,uuid)',
  'alter table finance\.entries disable trigger entries_immutable;.*?alter table finance\.entries enable trigger entries_immutable;',
  $r$select * into v_e from finance.entries where id = c.entry_id;
    if v_e.status = 'مرحّل' and (v_e.entry_date <> c.issue_date or exists (select 1 from finance.lines l where l.entry_id = c.entry_id
         and ((l.debit > 0 and (l.debit <> c.amount or (v_acc is not null and l.account <> v_acc))) or (l.credit > 0 and l.credit <> c.amount)))) then
      v_new := finance.post(jsonb_build_object('date', c.issue_date, 'description', v_desc, 'source', v_e.source,
        'source_ref', v_e.source_ref, 'decision_id', v_e.decision_id,
        'lines', (select jsonb_agg(jsonb_build_object('account', case when l.debit > 0 and v_acc is not null then v_acc else l.account end,
          'debit', case when l.debit > 0 then c.amount else 0 end, 'credit', case when l.credit > 0 then c.amount else 0 end,
          'cost_center', l.cost_center, 'person_id', l.person_id, 'party', c.payee_name, 'memo', l.memo)) from finance.lines l where l.entry_id = c.entry_id)), p_uid::text);
      perform finance.reverse_safe(c.entry_id, 'تعديل شيك ' || coalesce(c.cheque_no, ''), p_uid::text);
      update treasury.cheques set entry_id = v_new where id = c.id;
    end if;$r$);

-- تعديل السند: نفس المبدأ، مع نقل ربط المدفوعات/الاشتراكات للقيد الجديد
select core.patch_function('treasury.admin_edit_receipt(jsonb,uuid)', 'v_desc text;',
  'v_desc text; v_e finance.entries; v_new uuid;');
select core.patch_function_re('treasury.admin_edit_receipt(jsonb,uuid)',
  'alter table finance\.entries disable trigger entries_immutable;.*?alter table finance\.entries enable trigger entries_immutable;',
  $r$select * into v_e from finance.entries where id = r.entry_id;
    if v_e.status = 'مرحّل' and (v_e.entry_date <> r.receipt_date or exists (select 1 from finance.lines l where l.entry_id = r.entry_id
         and ((l.debit > 0 and (l.debit <> r.amount or l.account <> case when v_is_fee then r.account else r.cash_account end))
           or (l.credit > 0 and (l.credit <> r.amount or l.account <> case when v_is_fee then r.cash_account else r.account end))))) then
      v_new := finance.post(jsonb_build_object('date', r.receipt_date, 'description', v_desc, 'source', v_e.source,
        'source_ref', v_e.source_ref, 'decision_id', v_e.decision_id,
        'lines', (select jsonb_agg(jsonb_build_object(
          'account', case when l.debit > 0 then (case when v_is_fee then r.account else r.cash_account end) else (case when v_is_fee then r.cash_account else r.account end) end,
          'debit', case when l.debit > 0 then r.amount else 0 end, 'credit', case when l.credit > 0 then r.amount else 0 end,
          'cost_center', l.cost_center, 'person_id', l.person_id,
          'party', case when (v_is_fee and l.debit > 0) or (not v_is_fee and l.credit > 0) then r.party else l.party end, 'memo', l.memo))
          from finance.lines l where l.entry_id = r.entry_id)), p_uid::text);
      perform finance.reverse_safe(r.entry_id, 'تعديل سند ' || coalesce(r.receipt_no, ''), p_uid::text);
      update treasury.receipts set entry_id = v_new where id = r.id;
      update activities.payments set entry_id = v_new where entry_id = r.entry_id;
      update activities.summer_payments set entry_id = v_new where entry_id = r.entry_id;
      update finance.dues_periods set entry_id = v_new where entry_id = r.entry_id;
    end if;$r$);

revoke all on function finance.lines_guard(), finance.entries_stamp(), finance.no_truncate(), finance.reverse_safe(uuid,text,text) from public, anon, authenticated;
revoke all on all functions in schema treasury from public, anon, authenticated;
revoke all on all functions in schema api from public, anon, authenticated;
