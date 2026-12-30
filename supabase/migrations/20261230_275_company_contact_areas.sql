-- 275: مسئول الصرف بالشركة يغطي منطقة (مثل «الدقهلية الأولى») بها أكثر من سنترال — بطلب المستخدم 30 ديسمبر
-- place = اسم المنطقة المعروض، places = السنترالات التابعة (فارغة = يظهر للجميع). بيانات المسئولين نفسها في القاعدة فقط، لا في المستودع.
alter table grants.company_contacts add column places text[] not null default '{}';

select core.patch_function('api.handle_grants_company(text,jsonb,uuid,uuid)'::regprocedure,
  $a$jsonb_build_object('mine', coalesce(c.place = v_wp, false))
          order by (c.place = v_wp) desc nulls last, (c.place is null) desc, c.sort, c.name)$a$,
  $b$jsonb_build_object('mine', coalesce(v_wp = any(c.places), false))
          order by coalesce(v_wp = any(c.places), false) desc, (c.places = '{}') desc, c.sort, c.name)$b$);

select core.patch_function('api.handle_grants_company(text,jsonb,uuid,uuid)'::regprocedure,
  $a$place = api.t(p,'place'), phone = v_ph[1],$a$,
  $b$place = api.t(p,'place'),
      places = case when jsonb_typeof(p->'places') = 'array' then array(select distinct btrim(x) from jsonb_array_elements_text(p->'places') x where btrim(x) <> '' order by 1) else places end, phone = v_ph[1],$b$);

revoke all on all functions in schema api from public, anon, authenticated;
