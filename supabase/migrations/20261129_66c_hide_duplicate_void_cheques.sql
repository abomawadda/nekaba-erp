-- الشيكان 63267399/63267400 مكرران من الاستيراد القديم (صف ثانٍ ملغى بجوار الشيك الصحيح) ⇒ لا يظهران في الكشوف ولا شاشة الشيكات
-- + أداة patch_function_re (تعبير نمطي يتحمّل اختلاف المسافات، ويرفض إن لم يطابق)
create or replace function core.patch_function_re(p_fn regprocedure, p_regex text, p_new text)
returns void language plpgsql as $$
declare d text := pg_get_functiondef(p_fn); n text;
begin
  n := regexp_replace(d, p_regex, p_new, 'g');
  if n = d then raise exception 'patch_function_re: النمط غير موجود في % — لم يُطبَّق شيء', p_fn; end if;
  execute n;
end $$;

create or replace function treasury.is_dup_void(p_id uuid) returns boolean language sql stable set search_path to 'core','public','extensions','pg_temp' as $$
  select exists (select 1 from treasury.cheques c join treasury.cheques d on d.cheque_no = c.cheque_no and d.id <> c.id and d.status <> 'ملغى'
                 where c.id = p_id and c.status = 'ملغى' and c.cheque_no is not null)
$$;

select core.patch_function_re('api.handle_finance(text,jsonb,uuid)'::regprocedure,
  'from treasury\.cheques c(\s+)where c\.issue_date between v_from and v_to(\s+)and \(api\.t\(p,\s*''status''\)',
  'from treasury.cheques c\1where c.issue_date between v_from and v_to and not treasury.is_dup_void(c.id)\2and (api.t(p,''status'')');
select core.patch_function_re('api.ops_statement(jsonb)'::regprocedure,
  'from treasury\.cheques c(\s+)where c\.issue_date between v_from and v_to',
  'from treasury.cheques c\1where c.issue_date between v_from and v_to and not treasury.is_dup_void(c.id)');
select core.patch_function_re('api.ops_statement(jsonb)'::regprocedure,
  'from treasury\.cheques(\s+)where issue_date between v_from and v_to',
  'from treasury.cheques\1where issue_date between v_from and v_to and not treasury.is_dup_void(id)');

revoke all on all functions in schema api from public, anon, authenticated;
revoke all on all functions in schema core from public, anon, authenticated;
revoke all on all functions in schema treasury from public, anon, authenticated;
