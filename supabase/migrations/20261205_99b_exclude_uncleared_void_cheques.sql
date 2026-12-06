-- استبعاد الشيكات الملغاة والشيكات التي لم تُصرف بعد (cleared_date is null) من كشف الحساب وجميع الأرصدة والتقارير المالية
create index if not exists idx_cheques_entry_id on treasury.cheques(entry_id) where entry_id is not null;
create index if not exists idx_cheques_void_entry_id on treasury.cheques(void_entry_id) where void_entry_id is not null;

create or replace function finance.entry_is_effective(p_entry_id uuid)
returns boolean language sql stable as $$
  select not exists (
    select 1 from treasury.cheques c
    where (c.entry_id = p_entry_id or c.void_entry_id = p_entry_id)
      and (c.status = 'ملغى' or c.cleared_date is null)
  );
$$;

-- 1) أرصدة العهد
create or replace view treasury.custody_balances as
select l.person_id,
  coalesce(max(p.full_name), max(l.party)) as party,
  sum(l.debit - l.credit) as balance
from finance.lines l
left join core.persons p on p.id = l.person_id
where l.account = '1103'::text
  and finance.entry_is_effective(l.entry_id)
group by l.person_id,
  case when l.person_id is null then l.party else null::text end
having sum(l.debit - l.credit) <> 0::numeric;

-- 2) ميزان المراجعة
create or replace function finance.trial_balance(p_from date, p_to date)
returns table(code text, name text, type text, opening numeric, debit numeric, credit numeric, closing numeric)
language sql stable
set search_path to 'core', 'public', 'extensions', 'pg_temp'
as $$
  with mv as (
    select l.account,
      sum(case when e.entry_date < p_from then l.debit - l.credit else 0 end) ob,
      sum(case when e.entry_date between p_from and p_to then l.debit else 0 end) dr,
      sum(case when e.entry_date between p_from and p_to then l.credit else 0 end) cr
    from finance.lines l
    join finance.entries e on e.id = l.entry_id
    where e.entry_date <= p_to
      and finance.entry_is_effective(e.id)
    group by l.account)
  select a.code, a.name, a.type, coalesce(mv.ob,0), coalesce(mv.dr,0), coalesce(mv.cr,0), coalesce(mv.ob,0) + coalesce(mv.dr,0) - coalesce(mv.cr,0)
  from finance.accounts a join mv on mv.account = a.code order by a.code
$$;

-- 3) أرصدة الحسابات البنكية المسجلة
create or replace function api.org_accounts_json()
returns jsonb language sql stable
set search_path to 'core', 'public'
as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'bank_name', a.bank_name, 'branch', a.branch, 'account_no', a.account_no, 'iban', a.iban,
      'account_type', a.account_type, 'currency', a.currency, 'gl_account', a.gl_account,
      'gl_name', (select name from finance.accounts where code = a.gl_account),
      'manual_balance', a.manual_balance, 'balance_date', a.balance_date, 'notes', a.notes, 'active', a.active,
      'updated_by', a.updated_by, 'updated_at', a.updated_at,
      'book_balance', case when a.gl_account is null then null else (
        select coalesce(sum(l.debit - l.credit), 0)
        from finance.lines l join finance.entries e on e.id = l.entry_id
        where l.account = a.gl_account and e.entry_date <= coalesce(a.balance_date, current_date)
          and finance.entry_is_effective(e.id)
      ) end)
    order by a.active desc, a.bank_name, a.account_no), '[]'::jsonb)
  from treasury.org_accounts a
$$;

-- 4) مطابقة البنك (الرصيد الدفتري يستبعد الشيكات الملغاة والتي لم تُصرف)
create or replace function api.bank_recon(p_acc text, p_date date, p_stmt numeric)
returns jsonb language sql stable
set search_path to 'core', 'public'
as $$
  with oc as (
    select c.id, c.cheque_no, c.issue_date, c.payee_name, c.amount, c.purpose, (p_date - c.issue_date) age
    from treasury.cheques c where c.bank_account = p_acc and c.issue_date <= p_date and c.status <> 'ملغى'
      and (c.cleared_date is null or c.cleared_date > p_date)),
  dit as (
    select r.id, r.receipt_no, r.receipt_date, r.kind, r.party, l.debit amount
    from treasury.receipts r join finance.lines l on l.entry_id = r.entry_id and l.account = p_acc and l.debit > 0
    where r.receipt_date <= p_date and (r.cleared_date is null or r.cleared_date > p_date)),
  bk as (
    select coalesce(sum(l.debit - l.credit), 0) bal
    from finance.lines l join finance.entries e on e.id = l.entry_id
    where l.account = p_acc and e.entry_date <= p_date
      and finance.entry_is_effective(e.id))
  select jsonb_build_object('account', p_acc, 'date', p_date, 'stmt_balance', p_stmt,
    'book_balance', bk.bal,
    'outstanding_cheques', (select coalesce(sum(amount), 0) from oc),
    'deposits_in_transit', (select coalesce(sum(amount), 0) from dit),
    'adjusted', bk.bal - (select coalesce(sum(amount), 0) from dit),
    'difference', case when p_stmt is null then null else p_stmt - (bk.bal - (select coalesce(sum(amount), 0) from dit)) end,
    'cheques', (select coalesce(jsonb_agg(to_jsonb(oc) || jsonb_build_object('stale', oc.age > 180) order by oc.issue_date), '[]') from oc),
    'deposits', (select coalesce(jsonb_agg(to_jsonb(dit) order by dit.receipt_date), '[]') from dit),
    'history', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'stmt_date', stmt_date, 'stmt_balance', stmt_balance, 'difference', difference, 'status', status,
                  'created_by', created_by, 'approved_by', approved_by) order by stmt_date desc), '[]') from treasury.bank_reconciliations where bank_account = p_acc))
  from bk
$$;

-- 5) تقرير الموازنة
create or replace function api.budget_report(p_year integer)
returns jsonb language sql stable
set search_path to 'core', 'public'
as $$
  with act as (
    select l.account, sum(l.debit) dr, sum(l.credit) cr
    from finance.lines l join finance.entries e on e.id = l.entry_id
    where extract(year from e.entry_date) = p_year
      and finance.entry_is_effective(e.id)
    group by l.account),
  rows as (
    select a.code, a.name, a.type, coalesce(a.parent, left(a.code, 2)) grp, (select name from finance.accounts g where g.code = coalesce(a.parent, left(a.code, 2))) grp_name,
      coalesce(b.amount, 0) budget, b.notes,
      case when a.type = 'إيرادات' then coalesce(act.cr,0) - coalesce(act.dr,0) else coalesce(act.dr,0) - coalesce(act.cr,0) end actual
    from finance.accounts a left join finance.budgets b on b.account = a.code and b.year = p_year left join act on act.account = a.code
    where a.postable and a.active and a.type in ('إيرادات','مصروفات'))
  select jsonb_build_object('year', p_year,
    'items', coalesce((select jsonb_agg(to_jsonb(r) order by r.code) from rows r), '[]'),
    'years', (select coalesce(jsonb_agg(distinct y order by y), '[]') from (select year y from finance.budgets union select extract(year from entry_date)::int from finance.entries union select extract(year from now())::int + 1) q))
$$;

-- 6) كشف العمليات والشيكات + handle_finance + report_overview + handle_finpol + handle_phase35
do $$
begin
  -- api.ops_statement
  if position('finance.entry_is_effective' in pg_get_functiondef('api.ops_statement(jsonb)'::regprocedure)) = 0 then
    perform core.patch_function(
      'api.ops_statement(jsonb)'::regprocedure,
      $a$where l.account = any(v_accs) and e.entry_date <= v_to;$a$,
      $b$where l.account = any(v_accs) and e.entry_date <= v_to and finance.entry_is_effective(e.id);$b$
    );
    perform core.patch_function(
      'api.ops_statement(jsonb)'::regprocedure,
      $a$'expected_bank_balance', v_close + v_unc_chq_amt - v_unc_dep_amt,$a$,
      $b$'expected_bank_balance', v_close - v_unc_dep_amt,$b$
    );
    perform core.patch_function(
      'api.ops_statement(jsonb)'::regprocedure,
      $a$where l.account = any(v_accs) and e.entry_date between v_from and v_to and not (e.id = any(v_hide))$a$,
      $b$where l.account = any(v_accs) and e.entry_date between v_from and v_to and not (e.id = any(v_hide)) and finance.entry_is_effective(e.id)$b$
    );
  end if;

  -- api.handle_finance (FIN_SUMMARY, FIN_ACCOUNTS, FIN_LEDGER)
  if position('finance.entry_is_effective' in pg_get_functiondef('api.handle_finance(text,jsonb,uuid)'::regprocedure)) = 0 then
    perform core.patch_function(
      'api.handle_finance(text,jsonb,uuid)'::regprocedure,
      $a$'cash', (select coalesce(sum(debit-credit),0) from finance.lines where account = '1101'),
      'bank', (select coalesce(sum(debit-credit),0) from finance.lines where account = '1102'),
      'custody', (select coalesce(sum(debit-credit),0) from finance.lines where account = '1103'),$a$,
      $b$'cash', (select coalesce(sum(debit-credit),0) from finance.lines where account = '1101' and finance.entry_is_effective(entry_id)),
      'bank', (select coalesce(sum(debit-credit),0) from finance.lines where account = '1102' and finance.entry_is_effective(entry_id)),
      'custody', (select coalesce(sum(debit-credit),0) from finance.lines where account = '1103' and finance.entry_is_effective(entry_id)),$b$
    );
    perform core.patch_function(
      'api.handle_finance(text,jsonb,uuid)'::regprocedure,
      $a$'unsettled', (select count(*) from treasury.cheques where requires_settlement and status = 'صادر'),$a$,
      $b$'unsettled', (select count(*) from treasury.cheques where requires_settlement and status = 'صادر' and cleared_date is not null),$b$
    );
    perform core.patch_function(
      'api.handle_finance(text,jsonb,uuid)'::regprocedure,
      $a$where ac.type='إيرادات' and e.entry_date between v_from and v_to),$a$,
      $b$where ac.type='إيرادات' and e.entry_date between v_from and v_to and finance.entry_is_effective(e.id)),$b$
    );
    perform core.patch_function(
      'api.handle_finance(text,jsonb,uuid)'::regprocedure,
      $a$where ac.type='مصروفات' and e.entry_date between v_from and v_to)),$a$,
      $b$where ac.type='مصروفات' and e.entry_date between v_from and v_to and finance.entry_is_effective(e.id))),$b$
    );
    perform core.patch_function(
      'api.handle_finance(text,jsonb,uuid)'::regprocedure,
      $a$where ac.type='مصروفات' and e.entry_date between v_from and v_to group by 1,2) g), '[]'),$a$,
      $b$where ac.type='مصروفات' and e.entry_date between v_from and v_to and finance.entry_is_effective(e.id) group by 1,2) g), '[]'),$b$
    );
    perform core.patch_function(
      'api.handle_finance(text,jsonb,uuid)'::regprocedure,
      $a$'balance', (select coalesce(sum(debit-credit),0) from finance.lines where account = a2.code)$a$,
      $b$'balance', (select coalesce(sum(debit-credit),0) from finance.lines where account = a2.code and finance.entry_is_effective(entry_id))$b$
    );
    perform core.patch_function(
      'api.handle_finance(text,jsonb,uuid)'::regprocedure,
      $a$where l.account = api.t(p,'account') and e.entry_date < v_from),$a$,
      $b$where l.account = api.t(p,'account') and e.entry_date < v_from and finance.entry_is_effective(e.id)),$b$
    );
    perform core.patch_function(
      'api.handle_finance(text,jsonb,uuid)'::regprocedure,
      $a$where l.account = api.t(p,'account') and e.entry_date between v_from and v_to), '[]'), 'from', v_from, 'to', v_to));$a$,
      $b$where l.account = api.t(p,'account') and e.entry_date between v_from and v_to and finance.entry_is_effective(e.id)), '[]'), 'from', v_from, 'to', v_to));$b$
    );
  end if;

  -- api.report_overview
  if position('finance.entry_is_effective' in pg_get_functiondef('api.report_overview(integer)'::regprocedure)) = 0 then
    perform core.patch_function(
      'api.report_overview(integer)'::regprocedure,
      $a$where ac.type = 'إيرادات' and e.entry_date between d1 and d2),$a$,
      $b$where ac.type = 'إيرادات' and e.entry_date between d1 and d2 and finance.entry_is_effective(e.id)),$b$
    );
    perform core.patch_function(
      'api.report_overview(integer)'::regprocedure,
      $a$where ac.type = 'مصروفات' and e.entry_date between d1 and d2),$a$,
      $b$where ac.type = 'مصروفات' and e.entry_date between d1 and d2 and finance.entry_is_effective(e.id)),$b$
    );
    perform core.patch_function(
      'api.report_overview(integer)'::regprocedure,
      $a$where ac.type in ('إيرادات','مصروفات') and e.entry_date between d1 and d2 group by 1,2,3$a$,
      $b$where ac.type in ('إيرادات','مصروفات') and e.entry_date between d1 and d2 and finance.entry_is_effective(e.id) group by 1,2,3$b$
    );
    perform core.patch_function(
      'api.report_overview(integer)'::regprocedure,
      $a$'bank', (select coalesce(sum(debit - credit),0) from finance.lines where account = '1102'),
      'cash', (select coalesce(sum(debit - credit),0) from finance.lines where account = '1101'),
      'custody', (select coalesce(sum(debit - credit),0) from finance.lines where account = '1103')),$a$,
      $b$'bank', (select coalesce(sum(debit - credit),0) from finance.lines where account = '1102' and finance.entry_is_effective(entry_id)),
      'cash', (select coalesce(sum(debit - credit),0) from finance.lines where account = '1101' and finance.entry_is_effective(entry_id)),
      'custody', (select coalesce(sum(debit - credit),0) from finance.lines where account = '1103' and finance.entry_is_effective(entry_id))),$b$
    );
  end if;

  -- api.handle_finpol
  if position('finance.entry_is_effective' in pg_get_functiondef('api.handle_finpol(text,jsonb,uuid)'::regprocedure)) = 0 then
    perform core.patch_function(
      'api.handle_finpol(text,jsonb,uuid)'::regprocedure,
      $a$where l.account = a.code and extract(year from e.entry_date) = extract(year from current_date)),$a$,
      $b$where l.account = a.code and extract(year from e.entry_date) = extract(year from current_date) and finance.entry_is_effective(e.id)),$b$
    );
  end if;

  -- api.handle_phase35
  if position('finance.entry_is_effective' in pg_get_functiondef('api.handle_phase35(text,jsonb,uuid)'::regprocedure)) = 0 then
    perform core.patch_function(
      'api.handle_phase35(text,jsonb,uuid)'::regprocedure,
      $a$and extract(year from e.entry_date) = yrs.y and l.account like '4%'), 0),$a$,
      $b$and extract(year from e.entry_date) = yrs.y and l.account like '4%' and finance.entry_is_effective(e.id)), 0),$b$
    );
    perform core.patch_function(
      'api.handle_phase35(text,jsonb,uuid)'::regprocedure,
      $a$and extract(year from e.entry_date) = yrs.y and l.account like '5%'), 0),$a$,
      $b$and extract(year from e.entry_date) = yrs.y and l.account like '5%' and finance.entry_is_effective(e.id)), 0),$b$
    );
  end if;
end $$;

revoke all on all functions in schema core, api, treasury, finance from public, anon, authenticated;
