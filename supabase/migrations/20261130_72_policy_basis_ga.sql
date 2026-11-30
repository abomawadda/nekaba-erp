-- 30 نوفمبر: سند الصرف — المنح (زواج/وفاة) والعهد والسلف مرتبطة بـ«اللائحة المالية»، والأنشطة والفعاليات والرحلات والإفطار والمسابقات بقرارات المجلس
-- + كشف الأعضاء: الرقم القومي وعضوية المجلس الحالية (لبيان الجمعية العمومية)

alter table treasury.cheques add column if not exists basis text;
alter table treasury.cheques drop constraint if exists cheques_basis_check;
alter table treasury.cheques add constraint cheques_basis_check check (basis is null or basis in ('اللائحة المالية','قرار مجلس'));

create or replace function treasury.cheque_basis_trg() returns trigger language plpgsql as $$
begin
  if new.basis is null then
    new.basis := case when new.purpose in ('منحة','عهدة','سلفة') then 'اللائحة المالية'
                      when new.decision_id is not null or new.purpose = 'دعم نشاط' then 'قرار مجلس' end;
  end if;
  return new;
end $$;
drop trigger if exists cheque_basis on treasury.cheques;
create trigger cheque_basis before insert or update of purpose, decision_id on treasury.cheques for each row execute function treasury.cheque_basis_trg();

update treasury.cheques set basis = case when purpose in ('منحة','عهدة','سلفة') then 'اللائحة المالية'
                                         when decision_id is not null or purpose = 'دعم نشاط' then 'قرار مجلس' end
where basis is null;

-- الصرف المستند للائحة يستوفي شرط «السند» في فحص السياسة المالية
create or replace function finance.policy_cheque_trg() returns trigger language plpgsql as $$
declare m text; v_enf text;
begin
  if new.legacy_ref is not null or new.expense_account is null then return new; end if;
  m := finance.policy_check(new.expense_account, new.amount, new.issue_date, new.decision_id is not null or new.basis = 'اللائحة المالية');
  select enforce into v_enf from finance.policy where account = new.expense_account;
  if m is not null and v_enf = 'منع' then raise exception '%', m using errcode = 'check_violation'; end if;
  return new;
end $$;

-- قائمة الشيكات وتفاصيل الشيك: السند
select core.patch_function('api.handle_finance(text,jsonb,uuid)'::regprocedure,
  $a$(select decision_no from governance.decisions where id = c.decision_id) decision_no, c.notes$a$,
  $b$(select decision_no from governance.decisions where id = c.decision_id) decision_no, c.notes, c.basis$b$);

-- كشف الأعضاء: الرقم القومي + عضو مجلس حالي
select core.patch_function('api.member_list(jsonb)'::regprocedure,
  $a$'gender', b.gender, 'phone2', b.phone2,$a$,
  $b$'gender', b.gender, 'phone2', b.phone2, 'national_id', b.national_id,
        'board', exists (select 1 from governance.board_seats s where s.person_id = b.id and s.from_date <= current_date and (s.to_date is null or s.to_date >= current_date)),$b$);

revoke all on all functions in schema api from public, anon, authenticated;
revoke all on all functions in schema treasury from public, anon, authenticated;
revoke all on all functions in schema finance from public, anon, authenticated;
