-- 30 نوفمبر: إصلاحات دفاتر الشيكات + سجل الحسابات البنكية + حذف عضو + ربط نوع الحركة بالبُعد + بيانات كشف الجمعية العمومية

-- 1) حذف الدفتر كان يفشل: الاسم المستعار c يتعارض مع متغير الدالة c (treasury.cheques)
select core.patch_function('api.handle_bank(text,jsonb,uuid)'::regprocedure,
  $a$select count(*) into n from treasury.cheques c where c.bank_account = bk.bank_account and c.cheque_no ~ '^\d{1,18}$'
        and c.cheque_no::numeric between bk.first_no and bk.last_no;$a$,
  $b$select count(*) into n from treasury.cheques ch where ch.bank_account = bk.bank_account and ch.cheque_no ~ '^\d{1,18}$'
        and ch.cheque_no::numeric between bk.first_no and bk.last_no;$b$);

-- 2) حالة «جديد» (دفتر تحت اليد لم يُستخدم) + نوع الورقة: تالفة أو ملغاة
alter table treasury.cheque_books drop constraint if exists cheque_books_status_check;
alter table treasury.cheque_books add constraint cheque_books_status_check check (status in ('جديد','نشط','منتهي','ملغى'));
alter table treasury.cheque_spoiled add column if not exists kind text not null default 'تالف';
alter table treasury.cheque_spoiled drop constraint if exists cheque_spoiled_kind_check;
alter table treasury.cheque_spoiled add constraint cheque_spoiled_kind_check check (kind in ('تالف','ملغى'));

-- أول شيك من دفتر «جديد» ينشّطه تلقائياً
create or replace function treasury.check_cheque_no() returns trigger language plpgsql as $$
begin
  if new.cheque_no is null or new.legacy_ref is not null then return new; end if;
  if exists (select 1 from treasury.cheque_spoiled where cheque_no = new.cheque_no) then
    raise exception 'رقم الشيك % مسجّل كورقة تالفة/ملغاة', new.cheque_no using errcode = 'check_violation'; end if;
  if exists (select 1 from treasury.cheque_books where bank_account = new.bank_account and status <> 'ملغى')
     and not exists (select 1 from treasury.cheque_books b where b.bank_account = new.bank_account and b.status in ('نشط','جديد')
                     and new.cheque_no ~ '^\d{1,18}$' and new.cheque_no::bigint between b.first_no and b.last_no) then
    raise exception 'رقم الشيك % خارج دفاتر الشيكات النشطة — سجّل الدفتر أولاً', new.cheque_no using errcode = 'check_violation'; end if;
  update treasury.cheque_books set status = 'نشط' where bank_account = new.bank_account and status = 'جديد'
    and new.cheque_no ~ '^\d{1,18}$' and new.cheque_no::bigint between first_no and last_no;
  return new;
end $$;

select core.patch_function('api.handle_bank(text,jsonb,uuid)'::regprocedure,
  $a$received_date, notes, created_by)$a$, $b$received_date, notes, created_by, status)$b$);
select core.patch_function('api.handle_bank(text,jsonb,uuid)'::regprocedure,
  $a$coalesce((api.t(p,'receivedDate'))::date, current_date), api.t(p,'notes'), v_user);$a$,
  $b$coalesce((api.t(p,'receivedDate'))::date, current_date), api.t(p,'notes'), v_user, case when api.t(p,'status') in ('جديد','نشط') then api.t(p,'status') else 'نشط' end);$b$);
select core.patch_function('api.handle_bank(text,jsonb,uuid)'::regprocedure,
  $a$insert into treasury.cheque_spoiled(book_id, cheque_no, spoil_date, reason, created_by)
    values (b.id, api.t(p,'chequeNo'), coalesce((api.t(p,'date'))::date, current_date), api.t(p,'reason'), v_user);$a$,
  $b$insert into treasury.cheque_spoiled(book_id, cheque_no, spoil_date, reason, created_by, kind)
    values (b.id, api.t(p,'chequeNo'), coalesce((api.t(p,'date'))::date, current_date), api.t(p,'reason'), v_user,
            case when api.t(p,'kind') = 'ملغى' then 'ملغى' else 'تالف' end);$b$);

-- الدفاتر من الأقدم للأحدث + نوع كل ورقة + عدد التالف والملغى منفصلين
select core.patch_function('api.bank_books(text)'::regprocedure,
  $a$jsonb_build_object('cheque_no', s.cheque_no, 'date', s.spoil_date, 'reason', s.reason)$a$,
  $b$jsonb_build_object('cheque_no', s.cheque_no, 'date', s.spoil_date, 'reason', s.reason, 'kind', s.kind)$b$);
select core.patch_function('api.bank_books(text)'::regprocedure,
  $a$cross join lateral (select count(*) n from treasury.cheque_spoiled s where s.book_id = b.id) sp$a$,
  $b$cross join lateral (select count(*) n, count(*) filter (where s.kind = 'تالف') nt, count(*) filter (where s.kind = 'ملغى') nc from treasury.cheque_spoiled s where s.book_id = b.id) sp$b$);
select core.patch_function('api.bank_books(text)'::regprocedure,
  $a$'spoiled', sp.n,$a$,
  $b$'spoiled', sp.n, 'spoiled_t', sp.nt, 'cancelled', sp.nc,$b$);
select core.patch_function('api.bank_books(text)'::regprocedure,
  $a$order by b.status, b.first_no desc)$a$, $b$order by b.received_date, b.first_no)$b$);

-- 3) سجل حسابات النقابة البنكية: البنك، الفرع، رقم الحساب، الرصيد اليدوي من آخر كشف وتاريخه (للمراجعة مقابل الرصيد الدفتري)
create table if not exists treasury.org_accounts (
  id             uuid primary key default gen_random_uuid(),
  bank_name      text not null,
  branch         text,
  account_no     text not null,
  iban           text,
  account_type   text,
  currency       text not null default 'ج.م',
  gl_account     text references finance.accounts(code),
  manual_balance numeric(14,2),
  balance_date   date,
  notes          text,
  active         boolean not null default true,
  updated_by     text,
  updated_at     timestamptz not null default now(),
  created_at     timestamptz not null default now()
);
alter table treasury.org_accounts enable row level security;
revoke all on treasury.org_accounts from public, anon, authenticated;
drop trigger if exists org_accounts_audit on treasury.org_accounts;
create trigger org_accounts_audit after insert or update or delete on treasury.org_accounts for each row execute function audit.track();

create or replace function api.org_accounts_json() returns jsonb language sql stable set search_path to 'core','public' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'bank_name', a.bank_name, 'branch', a.branch, 'account_no', a.account_no, 'iban', a.iban,
      'account_type', a.account_type, 'currency', a.currency, 'gl_account', a.gl_account,
      'gl_name', (select name from finance.accounts where code = a.gl_account),
      'manual_balance', a.manual_balance, 'balance_date', a.balance_date, 'notes', a.notes, 'active', a.active,
      'updated_by', a.updated_by, 'updated_at', a.updated_at,
      'book_balance', case when a.gl_account is null then null else (select coalesce(sum(l.debit - l.credit), 0) from finance.lines l join finance.entries e on e.id = l.entry_id
                       where l.account = a.gl_account and e.entry_date <= coalesce(a.balance_date, current_date)) end)
    order by a.active desc, a.bank_name, a.account_no), '[]'::jsonb)
  from treasury.org_accounts a
$$;

select core.patch_function('api.handle_bank(text,jsonb,uuid)'::regprocedure,
  $a$elsif p_action = 'BANK_RECON' then$a$,
  $b$elsif p_action = 'BANK_ACCTS' then
    return api.ok(jsonb_build_object('items', api.org_accounts_json(), 'canEdit', core.can(uid,'treasury.cheque.issue')));
  elsif p_action = 'BANK_RECON' then$b$);
select core.patch_function('api.handle_bank(text,jsonb,uuid)'::regprocedure,
  $a$elsif p_action = 'BANK_VOID' then$a$,
  $b$elsif p_action = 'BANK_ACCT_SAVE' then
    if api.t(p,'bankName') is null or api.t(p,'accountNo') is null then return api.err('اسم البنك ورقم الحساب مطلوبان.'); end if;
    if api.t(p,'glAccount') is not null and not exists (select 1 from finance.accounts where code = api.t(p,'glAccount')) then return api.err('حساب الأستاذ غير موجود.'); end if;
    if api.t(p,'manualBalance') is not null and api.t(p,'balanceDate') is null then return api.err('حدد تاريخ الرصيد اليدوي (تاريخ كشف الحساب).'); end if;
    if api.t(p,'id') is null then
      insert into treasury.org_accounts(bank_name, branch, account_no, iban, account_type, currency, gl_account, manual_balance, balance_date, notes, active, updated_by)
      values (api.t(p,'bankName'), api.t(p,'branch'), api.t(p,'accountNo'), api.t(p,'iban'), api.t(p,'accountType'), coalesce(api.t(p,'currency'),'ج.م'),
        api.t(p,'glAccount'), (api.t(p,'manualBalance'))::numeric, (api.t(p,'balanceDate'))::date, api.t(p,'notes'), coalesce((api.t(p,'active'))::boolean, true), v_user);
    else
      update treasury.org_accounts set bank_name = api.t(p,'bankName'), branch = api.t(p,'branch'), account_no = api.t(p,'accountNo'), iban = api.t(p,'iban'),
        account_type = api.t(p,'accountType'), currency = coalesce(api.t(p,'currency'),'ج.م'), gl_account = api.t(p,'glAccount'),
        manual_balance = (api.t(p,'manualBalance'))::numeric, balance_date = (api.t(p,'balanceDate'))::date, notes = api.t(p,'notes'),
        active = coalesce((api.t(p,'active'))::boolean, active), updated_by = v_user, updated_at = now()
      where id = (api.t(p,'id'))::uuid;
    end if;
    return api.ok(jsonb_build_object('items', api.org_accounts_json()));
  elsif p_action = 'BANK_ACCT_DELETE' then
    delete from treasury.org_accounts where id = (api.t(p,'id'))::uuid;
    return api.ok(jsonb_build_object('items', api.org_accounts_json()));
  elsif p_action = 'BANK_VOID' then$b$);

-- 4) نوع الحركة يحدد البُعد والقيمة (كانت الاستقالة تُسجَّل على «جهة العمل» فيبقى العضو نشطاً)
create or replace function core.movement_target(p_kind text, out field text, out value text) language sql immutable as $$
  select case
    when p_kind in ('إحالة للمعاش','استقالة','وفاة','إيقاف','عودة من إيقاف','إجازة بدون أجر','عودة من إجازة','إنهاء خدمة') then 'member_state'
    when p_kind in ('نقل جهة عمل','انتداب/إعارة') then 'workplace'
    when p_kind = 'ترقية' then 'grade'
    when p_kind = 'تغيير وظيفة/مسمى' then 'job_title'
    when p_kind in ('انتقال إلى النقابة العامة','انتقال إلى نقابة مستقلة','انسحاب من التنظيم','انضمام للنقابة العامة (أول مرة)') then 'union_org' end,
  case p_kind when 'إحالة للمعاش' then 'معاش' when 'استقالة' then 'استقالة' when 'وفاة' then 'وفاة' when 'إيقاف' then 'موقوف'
    when 'عودة من إيقاف' then 'نشط' when 'إجازة بدون أجر' then 'إجازة بدون أجر' when 'عودة من إجازة' then 'نشط' when 'إنهاء خدمة' then 'استقالة'
    when 'انتقال إلى النقابة العامة' then 'النقابة العامة' when 'انضمام للنقابة العامة (أول مرة)' then 'النقابة العامة'
    when 'انتقال إلى نقابة مستقلة' then 'نقابة مستقلة' when 'انسحاب من التنظيم' then 'غير منضم' end
$$;
select core.patch_function('api.handle_core(text,jsonb,jsonb)'::regprocedure,
  $a$v_id := (p->>'personId')::uuid; k := api.t(p,'field');$a$,
  $b$v_id := (p->>'personId')::uuid; k := coalesce((core.movement_target(api.t(p,'kind'))).field, api.t(p,'field'));
    if (core.movement_target(api.t(p,'kind'))).value is not null then p := p || jsonb_build_object('toValue', (core.movement_target(api.t(p,'kind'))).value); end if;
    if k is null then return api.err('حدد البُعد الذي تغيّره الحركة.'); end if;$b$);

-- 5) حذف عضو/موظف: فقط إن لم تكن عليه أي معاملات (مالية، مزايا، حجوزات، منح، حوكمة، حساب مستخدم)
select core.patch_function('api.handle_core(text,jsonb,jsonb)'::regprocedure,
  $a$elsif p_action = 'LIST_CHANGE_REQUESTS' then$a$,
  $b$elsif p_action = 'PERSON_DELETE' then
    if not (core.is_admin(uid) or core.can(uid,'profile.edit')) then return api.err('غير مسموح.'); end if;
    v_id := (p->>'id')::uuid;
    if not exists (select 1 from core.persons where id = v_id) then return api.err('الشخص غير موجود.'); end if;
    declare v_refs text[] := array_remove(array[
      case when exists (select 1 from finance.lines where person_id = v_id) then 'قيود مالية' end,
      case when exists (select 1 from treasury.cheques where payee_person_id = v_id) or exists (select 1 from treasury.payment_requests where payee_person_id = v_id) then 'شيكات/طلبات صرف' end,
      case when exists (select 1 from treasury.receipts where person_id = v_id) then 'سندات قبض' end,
      case when exists (select 1 from benefits.ledger where person_id = v_id) then 'سجل المزايا' end,
      case when exists (select 1 from activities.bookings where person_id = v_id) or exists (select 1 from activities.summer_applications where person_id = v_id)
             or exists (select 1 from activities.dev_orders where person_id = v_id) or exists (select 1 from activities.supervisors where person_id = v_id) then 'أنشطة/مصايف/أجهزة' end,
      case when exists (select 1 from grants.requests where person_id = v_id) then 'طلبات منح' end,
      case when exists (select 1 from governance.board_seats where person_id = v_id) or exists (select 1 from governance.candidates where person_id = v_id)
             or exists (select 1 from governance.attendance where person_id = v_id) or exists (select 1 from governance.decisions where assignee_id = v_id) then 'المجلس والحوكمة' end,
      case when exists (select 1 from core.users where person_id = v_id) then 'حساب مستخدم' end,
      case when exists (select 1 from core.family_members where linked_person_id = v_id) then 'مسجّل كفرد أسرة لعضو آخر' end], null);
    begin
      if cardinality(v_refs) > 0 then
        return api.err('لا يمكن الحذف لوجود: ' || array_to_string(v_refs, '، ') || ' — غيّر حالته (استقالة/معاش/نقل…) من «+ حركة» بدلاً من الحذف.');
      end if;
      delete from core.family_members where person_id = v_id;
      delete from core.change_requests where person_id = v_id;
      delete from core.person_movements where person_id = v_id;
      delete from core.persons where id = v_id;
      return api.ok(jsonb_build_object('deleted', v_id));
    end;
  elsif p_action = 'LIST_CHANGE_REQUESTS' then$b$);

-- 6) كشف الأعضاء/الجمعية العمومية: النوع وموبايل 2
select core.patch_function('api.member_list(jsonb)'::regprocedure,
  $a$'hire_date', b.hire_date, 'retirement_date', b.retirement_date,$a$,
  $b$'hire_date', b.hire_date, 'retirement_date', b.retirement_date, 'gender', b.gender, 'phone2', b.phone2,$b$);

-- 7) تصحيح بيانات: استقالة سُجّلت على «جهة العمل» (من=إلى) فبقي العضو نشطاً
insert into core.person_movements(person_id, kind, field, from_value, to_value, effective_date, notes, created_by)
select m.person_id, 'استقالة', 'member_state', core.state_at(m.person_id, 'member_state', m.effective_date), 'استقالة', m.effective_date,
       'تصحيح 30 نوفمبر: كانت مسجّلة على جهة العمل', 'SYSTEM'
from core.person_movements m
where m.kind = 'استقالة' and m.field = 'workplace' and m.from_value is not distinct from m.to_value
  and not exists (select 1 from core.person_movements x where x.person_id = m.person_id and x.field = 'member_state' and x.to_value = 'استقالة');
delete from core.person_movements where kind = 'استقالة' and field = 'workplace' and from_value is not distinct from to_value;

revoke all on all functions in schema api from public, anon, authenticated;
revoke all on all functions in schema core from public, anon, authenticated;
revoke all on all functions in schema treasury from public, anon, authenticated;

-- 8) (نُفّذ بعد التطبيق) الأوراق المسجّلة سابقاً بسبب «ملغي» تُصنَّف ملغاة لا تالفة
update treasury.cheque_spoiled set kind = 'ملغى' where reason ~ '^\s*(ملغ|إلغاء|الغاء)';
