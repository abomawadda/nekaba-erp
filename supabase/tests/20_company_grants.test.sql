-- منحة الشركة (migration 274): الشروط، منع التكرار بين الزوجين والأشقاء، المتابعة، الصلاحيات، ولا أثر مالي. يرجع كل شيء.
begin;
do $test$
declare u uuid[]; pp uuid[]; sv int[]; s jsonb[]; adm jsonb; r jsonb; req uuid; led int; ent int; aj text; d date := current_date - 10;
begin
select array_agg(id), array_agg(person_id), array_agg(session_ver) into u, pp, sv from (select x.id, x.person_id, x.session_ver from core.users x
  where x.active and core.state_at(x.person_id,'member_state') = 'نشط' and not core.is_admin(x.id) and not core.can(x.id,'grants.review')
    and not exists (select 1 from core.family_members f where f.person_id = x.person_id and f.relation in ('زوج','زوجة','أخ','أخت'))
    and not exists (select 1 from grants.company_requests q where x.person_id in (q.person_id, q.co_person_id)) order by x.id limit 4) q;
if coalesce(array_length(u,1),0) < 4 then raise exception 'تحتاج التجربة لأربعة أعضاء'; end if;
for i in 1..4 loop s[i] := jsonb_build_object('uid',u[i],'pid',pp[i],'sv',sv[i]); end loop;
select jsonb_build_object('uid',id,'sv',session_ver) into adm from core.users where core.is_admin(id) and active and username is not null limit 1;
select count(*) into led from benefits.ledger; select count(*) into ent from finance.entries;

r := api.handle('GRT_CO_APPLY', jsonb_build_object('type','MARRIAGE','relation','العضو','event_date',d), s[1]);
if r->>'success' is distinct from 'true' then raise exception 'زواج العضو: %', r; end if;
req := (r->'request'->>'id')::uuid;
if api.handle('GRT_CO_APPLY', jsonb_build_object('type','MARRIAGE','relation','العضو','event_date',d-3), s[1])->>'success' <> 'false' then raise exception 'مرة واحدة فقط'; end if;
if api.handle('GRT_CO_APPLY', jsonb_build_object('type','DEATH','relation','العضو','event_date',d), s[1])->>'success' <> 'false' then raise exception 'صلة غير مشمولة'; end if;
if api.handle('GRT_CO_APPLY', jsonb_build_object('type','DEATH','relation','أب','subject_name','أ','event_date',current_date+2), s[1])->>'success' <> 'false' then raise exception 'تاريخ مستقبلي'; end if;
r := api.handle('GRT_CO_APPLY', jsonb_build_object('type','DEATH','relation','أم','subject_name','والدة اختبار آلي','event_date',d), s[2]);
if (r#>>'{request,docs}') not like '%ميلاد الموظف%' then raise exception 'وفاة الأم تلزم شهادة ميلاد الموظف'; end if;

-- زوجان موظفان: يلزم إقرار، ثم لأحدهما فقط
insert into core.family_members(person_id, full_name, relation, national_id) select pp[3], p.full_name, 'زوجة', p.national_id from core.persons p where p.id = pp[4];
if api.handle('GRT_CO_APPLY', jsonb_build_object('type','MARRIAGE','relation','ابن','subject_name','كريم','event_date',d), s[3])->>'success' <> 'false' then raise exception 'بلا إقرار'; end if;
if api.handle('GRT_CO_APPLY', jsonb_build_object('type','MARRIAGE','relation','ابن','subject_name','كريم','event_date',d,'agree',true), s[3])->>'success' <> 'true' then raise exception 'بإقرار'; end if;
if api.handle('GRT_CO_APPLY', jsonb_build_object('type','MARRIAGE','relation','ابن','subject_name','كريم','event_date',d-40,'agree',true), s[4])->>'success' <> 'false' then raise exception 'الزوجان معاً'; end if;
-- شقيقان: أحدهما أعلن رقم الآخر
select job_id into aj from core.persons where id = pp[1];
if api.handle('GRT_CO_APPLY', jsonb_build_object('type','DEATH','relation','أب','subject_name','والد أول','event_date',d,'co_job',aj,'agree',true), s[3])->>'success' <> 'true' then raise exception 'الشقيق الأول'; end if;
if api.handle('GRT_CO_APPLY', jsonb_build_object('type','DEATH','relation','أب','subject_name','اسم آخر','event_date',d+1), s[1])->>'success' <> 'false' then raise exception 'الشقيقان معاً'; end if;

-- المتابعة والملكية
if api.handle('GRT_CO_STATUS', jsonb_build_object('id',req,'status','مقدَّم للشركة'), s[2])->>'success' <> 'false' then raise exception 'عضو آخر غيّر الطلب'; end if;
if api.handle('GRT_CO_STATUS', jsonb_build_object('id',req,'status','مصروف'), s[1])->>'success' <> 'false' then raise exception 'صرف قبل التقديم'; end if;
if api.handle('GRT_CO_DOCS', jsonb_build_object('id',req,'ready','[0,1,2,3,4]'::jsonb), s[1])#>>'{request,status}' <> 'جاهز للتقديم' then raise exception 'اكتمال المستندات'; end if;
if api.handle('GRT_CO_STATUS', jsonb_build_object('id',req,'status','مقدَّم للشركة'), s[1])->>'success' <> 'true' then raise exception 'التقديم'; end if;
if api.handle('GRT_CO_STATUS', jsonb_build_object('id',req,'status','مصروف'), adm)->>'success' <> 'true' then raise exception 'الصرف'; end if;
if not exists (select 1 from core.notifications where person_id = pp[1] and title = 'منحة الشركة: مصروف') then raise exception 'الإشعار'; end if;

-- الصلاحيات
if api.handle('GRT_CO_ADMIN', '{}', s[1])->>'success' <> 'false' or api.handle('GRT_CO_CONTACT_SAVE', '{"name":"x","phone":"1"}', s[1])->>'success' <> 'false'
  or api.handle('GRT_CO_TYPE_SAVE', '{"type":"DEATH","amount":1,"rules":[],"docs":[{"n":"x"}]}', s[1])->>'success' <> 'false' then raise exception 'صلاحيات العضو'; end if;
if api.handle('GRT_CO_CONTACT_SAVE', '{"name":"مسئول اختبار","phone":"٠٥٠٠"}', adm)->>'success' <> 'true' then raise exception 'حفظ مسئول'; end if;
if not exists (select 1 from jsonb_array_elements(api.handle('GRT_CO_INFO', '{}', s[2])->'contacts') c where c->>'phone' = '0500') then raise exception 'ظهور المسئول'; end if;
-- لا أثر مالي
if (select count(*) from benefits.ledger) <> led or (select count(*) from finance.entries) <> ent then raise exception 'أثر مالي غير متوقع'; end if;
end $test$;
rollback;
