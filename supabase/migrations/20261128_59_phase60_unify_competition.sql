-- المرحلة 60: توحيد تصنيف جوائز المسابقات في «جائزة مسابقة»
update benefits.ledger set category='جائزة مسابقة' where category='جوائز مسابقات';
do $$
declare r record; d text;
begin
  for r in select p.oid from pg_proc p where p.prokind='f' and pg_get_functiondef(p.oid) like '%جوائز مسابقات%' loop
    d := replace(pg_get_functiondef(r.oid), 'جوائز مسابقات', 'جائزة مسابقة');
    execute d;
  end loop;
end $$;
