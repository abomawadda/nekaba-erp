-- 163 — الجهاز إما نقداً فقط (خطة شهر واحد) أو بالتقسيط فقط — لا يُجمع بينهما
select core.patch_function('api.handle_dvb(text,jsonb,uuid,uuid)'::regprocedure,
  $a$    if exists(select 1 from jsonb_array_elements(r->'plans') e where nullif(e->>'down','')::numeric > (r->>'total_price')::numeric) then$a$,
  $b$    if exists(select 1 from jsonb_array_elements(r->'plans') e where (e->>'months')::int <= 1)
       and exists(select 1 from jsonb_array_elements(r->'plans') e where (e->>'months')::int > 1) then
      return api.err('الجهاز إما نقداً فقط أو بالتقسيط فقط — لا يُجمع بينهما.'); end if;
    if exists(select 1 from jsonb_array_elements(r->'plans') e where nullif(e->>'down','')::numeric > (r->>'total_price')::numeric) then$b$);
revoke all on all functions in schema api from public, anon, authenticated;
