-- إضافة «دعم كتب خارجية» إلى قواعد التصنيف التلقائي (عيني للنقابة العامة، وخدمي للمستقلة)
create or replace function benefits.default_nature(p_kind text, p_category text, p_union text)
returns text language sql immutable set search_path = '' as $$
  select case
    when p_union = 'نقابة مستقلة' then 'خدمي'
    when p_kind = 'خصم' then 'خدمي'
    when p_category in ('دعم فودافون','إقرار ذمة مالية') then 'خدمي'
    when p_kind in ('إعفاء','ميزة عينية') then 'عيني'
    when p_category in ('دعم رحلة','دعم وجبات / إفطار','دعم زيارة','دعم تذاكر','حفلة معاش وتكريم','دعم كتب خارجية')
      or p_category like 'دعم إفطار%' then 'عيني'
    else 'نقدي' end
$$;

revoke all on all functions in schema benefits from public, anon, authenticated;

