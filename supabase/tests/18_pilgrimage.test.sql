begin;
do $test$
declare u uuid; m uuid; who uuid; f uuid; p jsonb; r jsonb;
begin
select id,person_id into u,who from core.users where active and person_id is not null and core.can(id,'activities.book.self') and not exists(select 1 from core.push_subs s where s.person_id=core.users.person_id) and not core.can(id,'umrah.manage') limit 1;
select id into m from core.users where active and core.can(id,'umrah.manage') limit 1;
if u is null or m is null then raise exception 'تحتاج التجربة لعضو ومسؤول رحلات'; end if;
insert into activities.dev_offers(category,code,title,supplier,status,pj_open,notes)
values ('عمرة',gen_random_uuid()::text,'اختبار','جهة اختبار','الطلب مقفول',true,'{"pilgrimage":1,"months":12,"pct":25,"capacity":1,"prices":[["رباعي أو خماسي",46950]]}') returning id into f;
p:=jsonb_build_object('offerId',f,'travelers',1,'choice',0,'price',46950,'room','رباعي أو خماسي','pct',25,'months',12);
if api.handle_devices('DEV_PJ_BOOK',p||'{"price":1}',u,who)->>'success' is distinct from 'false' then raise exception 'price';end if;
if api.handle_devices('DEV_PJ_BOOK',p||'{"travelers":2,"companions":"test"}',u,who)->>'success' is distinct from 'false' then raise exception 'capacity';end if;
r:=api.handle_devices('DEV_PJ_BOOK',p,u,who);
if (r->>'ref') is null then raise exception 'book %',r;end if;
if api.handle_devices('DEV_PJ_BOOK',p,u,who)->>'success' is distinct from 'false' then raise exception 'duplicate';end if;
if api.handle_devices('DEV_PJ_REPORT',p,u,who)->>'success' is distinct from 'false' then raise exception 'permissions';end if;
p:=p||jsonb_build_object('bookingId',(select id from activities.pj_bookings where ref=(r->>'ref')::bigint),'op','مؤكد','amount',110.5,'paid_on',(now() at time zone 'Africa/Cairo')::date,'kind','مقدم','receipt','TEST');
if api.handle_devices('DEV_PJ_DECIDE',p,m,null)->>'success' is distinct from 'true' then raise exception 'decide';end if;
if api.handle_devices('DEV_PJ_DECIDE',p,m,null)->>'success' is distinct from 'false' then raise exception 'repeat confirmation'; end if;
if (select count(*) from core.notifications where title='تم تأكيد حجزك رقم '||(r->>'ref') and person_id=who and link='#/umrah')<>1 then raise exception 'notification'; end if;
r:=api.handle_devices('DEV_PJ_PAY',p,m,null);
if r->>'success' is distinct from 'true' then raise exception 'pay %',r;end if;
if api.handle_devices('DEV_PJ_PAY',p,m,null)->>'success' is distinct from 'false' then raise exception 'double';end if;
if api.handle_devices('DEV_PJ_PAY',p||'{"receipt":"X","amount":50000}',m,null)->>'success' is distinct from 'false' then raise exception 'excess';end if;
if api.handle_devices('DEV_PJ_REPORT',p,m,null)#>>'{items,0,payments,0,amount}' is distinct from '110.50' then raise exception 'read'; end if;
if api.handle_devices('DEV_PJ_MINE',p,u,who)#>>'{items,0,state}' is distinct from 'مؤكد' then raise exception 'mine';end if;
if api.handle_devices('DEV_PJ_PAY',p||'{"receipt":"REF","kind":"رد مبلغ"}',m,null)->>'success' is distinct from 'true' then raise exception 'refund';end if;
if api.handle_devices('DEV_PJ_STATE',p||'{"op":"close"}',m,null)->>'success' is distinct from 'true' then raise exception 'close';end if;
if api.handle_devices('DEV_PJ_STATE',p||'{"op":"archive"}',m,null)->>'success' is distinct from 'true' then raise exception 'archive';end if;
end $test$;
rollback;
