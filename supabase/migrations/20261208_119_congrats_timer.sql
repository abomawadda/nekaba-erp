-- 119: مؤقت عرض بطاقات التهاني
-- المناسبات: تاريخ «يظهر حتى» تحدده الإدارة (فارغ = بلا انتهاء). الميلاد والتعيين محسوبة يومياً تلقائياً.
-- الترقيات: فترة ظهور بطاقة التهنئة (من/حتى) لكل دورة.
alter table social.events add column if not exists show_until date;
alter table hr.rounds add column if not exists congrats_from date, add column if not exists congrats_until date;

select core.patch_function('api.handle_social(text,jsonb,uuid,uuid)'::regprocedure,
$a$where status = 'published' order by created_at desc limit coalesce((p->>'limit')::int, 8)$a$,
$b$where status = 'published' and (show_until is null or show_until >= current_date) order by created_at desc limit coalesce((p->>'limit')::int, 8)$b$);
select core.patch_function('api.handle_social(text,jsonb,uuid,uuid)'::regprocedure,
$a$event_date = coalesce(nullif(p->>'date','')::date, current_date)$a$,
$b$event_date = coalesce(nullif(p->>'date','')::date, current_date), show_until = case when mgr and p ? 'until' then nullif(p->>'until','')::date else show_until end$b$);

select core.patch_function('api.handle_promo(text,jsonb,uuid,uuid)'::regprocedure,
$a$from hr.results where round_id = r.id and person_id = pid and not hidden)));$a$,
$b$from hr.results where round_id = r.id and person_id = pid and not hidden and (r.congrats_from is null or current_date >= r.congrats_from) and (r.congrats_until is null or current_date <= r.congrats_until))));$b$);
select core.patch_function('api.handle_promo(text,jsonb,uuid,uuid)'::regprocedure,
$a$show_due = coalesce((p->>'show')::boolean, false)$a$,
$b$show_due = coalesce((p->>'show')::boolean, false), congrats_from = nullif(p->>'cg_from','')::date, congrats_until = nullif(p->>'cg_until','')::date$b$);

create or replace function social.event_json(e social.events, me uuid) returns jsonb language sql stable as $f$
  select jsonb_strip_nulls(jsonb_build_object('id', e.id, 'k', e.kind, 'rel', e.relation, 'sub', e.subject, 't', e.title, 'b', e.body, 'd', e.details, 'st', e.style,
    'status', e.status, 'date', e.event_date, 'until', e.show_until, 'at', e.created_at,
    'name', p.full_name, 'wp', core.state_at(p.id,'workplace'), 'job', core.state_at(p.id,'job_title'),
    'n', (select count(*) from social.reactions r where r.event_id = e.id), 'mine', exists (select 1 from social.reactions r where r.event_id = e.id and r.person_id = me)))
  from (select 1) x left join core.persons p on p.id = e.person_id
$f$;

revoke all on all functions in schema api from public, anon, authenticated;
revoke all on all functions in schema core from public, anon, authenticated;
