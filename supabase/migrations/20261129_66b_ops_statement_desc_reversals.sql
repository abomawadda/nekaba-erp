-- قيود العكس القديمة غير مربوطة بـ reversal_of (الربط في البيان «عكس قيد-...:») ⇒ تعرّف عليها أيضاً في كشف العمليات
select core.patch_function('api.ops_statement(jsonb)'::regprocedure,
  $a$exists (select 1 from finance.entries r where r.reversal_of = e.id and$a$,
  $b$exists (select 1 from finance.entries r where (r.reversal_of = e.id or r.description like 'عكس ' || e.entry_no || ':%') and$b$);
select core.patch_function('api.ops_statement(jsonb)'::regprocedure,
  $a$(e.reversal_of is not null and exists (select 1 from finance.entries o where o.id = e.reversal_of and$a$,
  $b$((e.reversal_of is not null or e.description like 'عكس قيد-%') and exists (select 1 from finance.entries o where (o.id = e.reversal_of or e.description like 'عكس ' || o.entry_no || ':%') and$b$);
revoke all on all functions in schema api from public, anon, authenticated;
