-- أعضاء النقابة المستقلة (غير مشتركين): لا يُصرف لهم من الصندوق قانوناً ← كل ما يُسجَّل لهم «خدمي»
create or replace function benefits.default_nature(p_kind text, p_category text, p_union text)
returns text language sql immutable set search_path = '' as $$
  select case
    when p_union = 'نقابة مستقلة' then 'خدمي'
    when p_kind = 'خصم' then 'خدمي'
    when p_category in ('دعم فودافون','إقرار ذمة مالية') then 'خدمي'
    when p_kind in ('إعفاء','ميزة عينية') then 'عيني'
    when p_category in ('دعم رحلة','دعم وجبات / إفطار','دعم زيارة','دعم تذاكر','حفلة معاش وتكريم')
      or p_category like 'دعم إفطار%' then 'عيني'
    else 'نقدي' end
$$;

update benefits.ledger
   set nature = 'خدمي',
       notes = coalesce(nullif(notes, '') || ' — ', '') || 'خدمة مقدّمة لجميع العاملين ككيان واحد دون صرف من صندوق النقابة'
 where union_org = 'نقابة مستقلة' and nature <> 'خدمي';

revoke all on all functions in schema api from public, anon, authenticated;
