-- 242: رسالة «أنت مستوفٍ — في انتظار القرار» تختفي بمجرد اعتماد أي نتيجة للحركة (أو إعلانها)،
-- فلا يرى بعد الاعتماد إلا من اعتُمدت ترقيته (بطاقة التهنئة)
select core.patch_function('api.handle_promo(text,jsonb,uuid,uuid)'::regprocedure,
 $a$'me', case when r.show_due and coalesce$a$,
 $b$'me', case when r.show_due and not coalesce(r.decided, false) and not exists (select 1 from hr.results x where x.round_id = r.id and not x.hidden) and coalesce$b$);
revoke all on all functions in schema api from public, anon, authenticated;
