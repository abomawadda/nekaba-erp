-- طبيعة الميزة: نقدي (صُرف من الصندوق للعضو) · عيني (دفعت النقابة ثمن شيء استفاد منه العضو) · خدمي (توفير بلا صرف من الصندوق)
-- القواعد موثّقة في docs/BENEFITS_RULES.md — لا تأثير على الخزينة أو القيود؛ المبالغ كما هي.
alter table benefits.ledger add column if not exists nature text;

create or replace function benefits.default_nature(p_kind text, p_category text, p_union text)
returns text language sql immutable set search_path = '' as $$
  select case
    -- ١) خدمي: خصومات وتوفير لا يخرج فيها مال من الصندوق
    when p_kind = 'خصم' then 'خدمي'
    when p_category in ('دعم فودافون','إقرار ذمة مالية') then 'خدمي'
    when p_kind = 'جائزة' and p_union = 'نقابة مستقلة' then 'خدمي'   -- غير المشتركين لا يُصرف لهم من الصندوق
    -- ٢) عيني: دفعت النقابة ثمن خدمة/سلعة للعضو
    when p_kind in ('إعفاء','ميزة عينية') then 'عيني'
    when p_category in ('دعم رحلة','دعم وجبات / إفطار','دعم زيارة','دعم تذاكر','حفلة معاش وتكريم')
      or p_category like 'دعم إفطار%' then 'عيني'
    -- ٣) نقدي: كل ما عدا ذلك (بدلات، منح، جوائز مصروفة)
    else 'نقدي' end
$$;

update benefits.ledger set nature = benefits.default_nature(kind, category, union_org) where nature is null;
alter table benefits.ledger alter column nature set not null;
alter table benefits.ledger drop constraint if exists ledger_nature_chk;
alter table benefits.ledger add constraint ledger_nature_chk check (nature in ('نقدي','عيني','خدمي'));

create or replace function benefits.ledger_nature_tg() returns trigger language plpgsql set search_path = '' as $$
begin
  if new.nature is null or (tg_op = 'UPDATE' and new.nature = old.nature
       and (new.kind, new.category, new.union_org) is distinct from (old.kind, old.category, old.union_org)) then
    new.nature := benefits.default_nature(new.kind, new.category, new.union_org);
  end if;
  return new;
end $$;
drop trigger if exists ledger_nature on benefits.ledger;
create trigger ledger_nature before insert or update on benefits.ledger for each row execute function benefits.ledger_nature_tg();

create or replace view benefits.all_benefits as
 select person_id, benefit_date, kind, category, amount, source_module, source_ref, basis, union_org, board_role, status, notes, nature
   from benefits.ledger
 union all
 select b.person_id, b.benefit_date, b.kind, b.category, b.amount, b.source_module, b.source_ref, b.basis,
    core.state_at(b.person_id, 'union_org', b.benefit_date), governance.board_role_at(b.person_id, b.benefit_date),
    'فعّالة', null, 'خدمي'
   from benefits.books_savings b;

select core.patch_function('api.benefits_of(uuid,integer)'::regprocedure,
  $o$'union_org', union_org, 'notes', notes)$o$, $n$'union_org', union_org, 'notes', notes, 'nature', nature)$n$);
select core.patch_function('api.benefits_of(uuid,integer)'::regprocedure,
  $o$    'byYear',$o$, $n$    'byNature', coalesce((select jsonb_object_agg(nature, t) from (select nature, sum(amount) t from benefits.all_benefits
        where person_id = p_person and status = 'فعّالة' and (p_year is null or extract(year from benefit_date) = p_year) group by nature) k), '{}'),
    'byYear',$n$);

revoke all on all functions in schema api from public, anon, authenticated;
