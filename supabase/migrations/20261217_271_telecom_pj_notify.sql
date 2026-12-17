-- One private notification per transition. The existing push_enqueue handles subscriptions.
create function activities.pj_notify_confirmed() returns trigger language plpgsql
set search_path=core,public,pg_temp as $$
begin
  perform core.notify(new.person_id,'عمرة','تم تأكيد حجزك رقم '||new.ref,
    (select title from activities.dev_offers where id=new.offer_id)||' · '||new.room||' · عدد المسافرين '||new.travelers,
    '#/umrah');
  return new;
end $$;
create trigger pj_confirmed after update of state on activities.pj_bookings
for each row when (new.state='مؤكد' and old.state is distinct from new.state)
execute function activities.pj_notify_confirmed();

insert into core.permissions(code,module,name) values ('telecom.manage','activities','إدارة الإنترنت والموبايل') on conflict do nothing;
insert into core.role_permissions(role,permission) values ('SYS_ADMIN','telecom.manage') on conflict do nothing;
create table activities.telecom_catalog(
 id uuid primary key default gen_random_uuid(),
 kind text not null check(kind in ('home','extra','game','gold','Value','Internet','offer')),
 info jsonb not null check(jsonb_typeof(info)='object'),
 published boolean not null default false, rev integer not null default 1,
 edited_by uuid, updated_at timestamptz not null default now()
);
create unique index telecom_variant on activities.telecom_catalog
(kind,coalesce(info->>'tier',''),coalesce(info->>'gb',''),coalesce(info->>'name','')) where kind<>'offer';
alter table activities.telecom_catalog enable row level security;
revoke all on activities.telecom_catalog from anon,authenticated,public;

create function api.telecom_action(act text,p jsonb,uid uuid) returns jsonb
language plpgsql set search_path=core,public,extensions,pg_temp as $$
declare
 k text:=p->>'kind'; v jsonb:=p->'info'; fields text[]; fld text; num numeric;
 row_id uuid:=(p->>'id')::uuid; pub boolean:=coalesce((p->>'published')::boolean,false);
begin
 if uid is null then return api.err('الدخول مطلوب'); end if;
 if act<>'DEV_NET_LIST' and not coalesce(core.can(uid,'telecom.manage'),false) then return api.err('غير مسموح'); end if;
 if act in ('DEV_NET_LIST','DEV_NET_ADMIN') then
   return api.ok(jsonb_build_object('catalog',coalesce((select jsonb_agg(to_jsonb(c)-'edited_by' order by c.updated_at desc,c.id)
     from activities.telecom_catalog c where act='DEV_NET_ADMIN' or (published and
        (kind<>'offer' or (coalesce(nullif(info->>'start','')::date,'-infinity'::date)<=(now() at time zone 'Africa/Cairo')::date
          and coalesce(nullif(info->>'end','')::date,'infinity'::date)>=(now() at time zone 'Africa/Cairo')::date)))),'[]'::jsonb)));
 end if;
 if act<>'DEV_NET_SAVE' or v is null or jsonb_typeof(v)<>'object' then return api.err('بيانات غير صالحة'); end if;
 fields:=case k
   when 'home' then array['tier','gb','retail','first','second']
   when 'gold' then array['tier','gb','mobile','minutes','voucher','net','retail','staff']
   when 'extra' then array['gb','price']
   when 'game' then array['price']
   when 'Value' then array['tier','mb','price','taxed','units','minutes']
   when 'Internet' then array['tier','mb','price','taxed']
   when 'offer' then array[]::text[] end;
 if fields is null then return api.err('فئة غير صالحة'); end if;
 foreach fld in array fields loop
   num:=(v->>fld)::numeric;
   if num is null or num<0 or num>9999999 or num<>round(num,2) or
      (fld in ('tier','gb','mb','units','minutes') and num<>trunc(num)) or
      (num=0 and fld not in ('minutes','voucher') and not (k='gold' and v->>'tier'='300' and fld in ('staff','retail'))) then return api.err('راجع الأرقام والأسعار');end if;
   v:=jsonb_set(v,array[fld],to_jsonb(trim_scale(num)));
 end loop;
 if (k='home' and ((v->>'tier')::int not in (30,70,100,200) or (v->>'first')::numeric>(v->>'second')::numeric or (v->>'second')::numeric>(v->>'retail')::numeric))
   or (k='gold' and ((v->>'tier')::int not in (300,600,890,1200,1500,2300) or (v->>'net')::numeric<(v->>'tier')::int or (v->>'staff')::numeric>(v->>'retail')::numeric))
   or (k in ('Value','Internet') and (v->>'taxed')::numeric<(v->>'price')::numeric) then return api.err('راجع ترتيب الأسعار أو الفئة'); end if;
 if k not in ('game','offer') then v:=v-'name'; end if;
 if k not in ('home','gold','Value','Internet') then v:=v-'tier'; end if;
 if k not in ('home','gold','extra') then v:=v-'gb'; end if;
 if k in ('game','offer') and api.t(v,'name') is null then return api.err('أدخل الاسم'); end if;
 if k='offer' and (api.t(v,'details') is null or coalesce(v->>'section','') not in ('home','mobile','business')
    or nullif(v->>'start','')::date>nullif(v->>'end','')::date) then return api.err('راجع تفاصيل العرض وتواريخه'); end if;
 if row_id is null then
   insert into activities.telecom_catalog(kind,info,published,edited_by) values(k,v,pub,uid);
 else
   update activities.telecom_catalog set info=v,published=pub,edited_by=uid,updated_at=now(),rev=rev+1
     where id=row_id and kind=k and rev=(p->>'rev')::int;
   if not found then return api.err('تم تعديل السجل. أعد فتح الصفحة.');end if;
 end if;
 return api.ok();
exception when unique_violation then return api.err('الباقة موجودة بالفعل. عدّل الباقة الحالية.');
end $$;
select core.patch_function('api.handle_devices(text,jsonb,uuid,uuid)'::regprocedure,
  $a$  if p_action = 'DEV_OFFERS' then$a$,
  $b$  if left(p_action,8)='DEV_NET_' then return api.telecom_action(p_action,p,uid);end if;
  if p_action = 'DEV_OFFERS' then$b$);

insert into activities.telecom_catalog(kind,info,published) values
('home','{"tier":30,"gb":150,"retail":296.4,"first":131.4,"second":231.4}',true),
('home','{"tier":30,"gb":200,"retail":376.2,"first":193.7,"second":293.7}',true),
('home','{"tier":30,"gb":250,"retail":450.3,"first":251.55,"second":351.55}',true),
('home','{"tier":30,"gb":300,"retail":524.4,"first":309.4,"second":409.4}',true),
('home','{"tier":30,"gb":400,"retail":661.2,"first":416.2,"second":516.2}',true),
('home','{"tier":30,"gb":500,"retail":752.4,"first":487.4,"second":587.4}',true),
('home','{"tier":30,"gb":750,"retail":1054.5,"first":723.25,"second":823.25}',true),
('home','{"tier":30,"gb":1500,"retail":1881,"first":1368.5,"second":1468.5}',true),
('home','{"tier":70,"gb":150,"retail":501.6,"first":291.6,"second":391.6}',true),
('home','{"tier":70,"gb":250,"retail":672.6,"first":425.1,"second":525.1}',true),
('home','{"tier":70,"gb":500,"retail":1026,"first":701,"second":801}',true),
('home','{"tier":70,"gb":750,"retail":1339.5,"first":945.75,"second":1045.75}',true),
('home','{"tier":70,"gb":1500,"retail":2280,"first":1680,"second":1780}',true),
('home','{"tier":100,"gb":150,"retail":729.6,"first":469.6,"second":569.6}',true),
('home','{"tier":100,"gb":250,"retail":894.9,"first":598.65,"second":698.65}',true),
('home','{"tier":100,"gb":500,"retail":1311,"first":923.5,"second":1023.5}',true),
('home','{"tier":100,"gb":750,"retail":1624.5,"first":1168.25,"second":1268.25}',true),
('home','{"tier":200,"gb":1500,"retail":2679,"first":1991.5,"second":2091.5}',true),
('extra','{"gb":20,"price":68.4}',true),
('extra','{"gb":50,"price":136.8}',true),
('extra','{"gb":100,"price":216.6}',true),
('extra','{"gb":400,"price":570}',true),
('extra','{"gb":2000,"price":2280}',true),
('game','{"name":"PS 150 GB","price":136.8}',true),
('game','{"name":"PS 300 GB","price":273.6}',true),
('game','{"name":"Game On","price":45.6}',true),
('Value','{"tier":80,"mb":2500,"price":40,"taxed":59.33,"units":2000,"minutes":0}',true),
('Value','{"tier":175,"mb":6000,"price":87.5,"taxed":128.79,"units":4000,"minutes":1000}',true),
('Value','{"tier":345,"mb":13000,"price":172.5,"taxed":253.1,"units":8000,"minutes":1500}',true),
('Value','{"tier":520,"mb":20000,"price":260,"taxed":381.06,"units":13000,"minutes":1500}',true),
('Value','{"tier":780,"mb":32000,"price":390,"taxed":571.17,"units":18000,"minutes":2000}',true),
('Internet','{"tier":105,"mb":6250,"price":52.5,"taxed":77.61}',true),
('Internet','{"tier":150,"mb":10000,"price":75,"taxed":110.51}',true),
('Internet','{"tier":300,"mb":23500,"price":150,"taxed":220.19}',true),
('Internet','{"tier":575,"mb":50000,"price":287.5,"taxed":421.27}',true),
('gold','{"tier":300,"mobile":5.5,"minutes":1200,"voucher":0,"gb":150,"net":300,"retail":0,"staff":0}',true),
('gold','{"tier":300,"mobile":5.5,"minutes":1200,"voucher":0,"gb":200,"net":375,"retail":0,"staff":0}',true),
('gold','{"tier":300,"mobile":5.5,"minutes":1200,"voucher":0,"gb":250,"net":445,"retail":0,"staff":0}',true),
('gold','{"tier":300,"mobile":5.5,"minutes":1200,"voucher":0,"gb":400,"net":630,"retail":0,"staff":0}',true),
('gold','{"tier":300,"mobile":5.5,"minutes":1200,"voucher":0,"gb":750,"net":950,"retail":0,"staff":0}',true),
('gold','{"tier":600,"mobile":20,"minutes":3700,"voucher":1000,"gb":150,"net":600,"retail":752,"staff":452}',true),
('gold','{"tier":600,"mobile":20,"minutes":3700,"voucher":1000,"gb":200,"net":675,"retail":845,"staff":507}',true),
('gold','{"tier":600,"mobile":20,"minutes":3700,"voucher":1000,"gb":250,"net":745,"retail":931,"staff":559}',true),
('gold','{"tier":600,"mobile":20,"minutes":3700,"voucher":1000,"gb":400,"net":930,"retail":1159,"staff":694}',true),
('gold','{"tier":600,"mobile":20,"minutes":3700,"voucher":1000,"gb":750,"net":1250,"retail":1553,"staff":928}',true),
('gold','{"tier":890,"mobile":30,"minutes":6000,"voucher":1500,"gb":250,"net":890,"retail":1110,"staff":665}',true),
('gold','{"tier":890,"mobile":30,"minutes":6000,"voucher":1500,"gb":400,"net":1075,"retail":1338,"staff":800}',true),
('gold','{"tier":890,"mobile":30,"minutes":6000,"voucher":1500,"gb":750,"net":1395,"retail":1732,"staff":1035}',true),
('gold','{"tier":1200,"mobile":65,"minutes":8000,"voucher":2000,"gb":250,"net":1200,"retail":1492,"staff":892}',true),
('gold','{"tier":1200,"mobile":65,"minutes":8000,"voucher":2000,"gb":400,"net":1385,"retail":1720,"staff":1027}',true),
('gold','{"tier":1200,"mobile":65,"minutes":8000,"voucher":2000,"gb":750,"net":1705,"retail":2114,"staff":1261}',true),
('gold','{"tier":1500,"mobile":70,"minutes":9000,"voucher":3000,"gb":400,"net":1500,"retail":1861,"staff":1111}',true),
('gold','{"tier":1500,"mobile":70,"minutes":9000,"voucher":3000,"gb":750,"net":1820,"retail":2256,"staff":1345}',true),
('gold','{"tier":1500,"mobile":70,"minutes":9000,"voucher":3000,"gb":1500,"net":2570,"retail":3180,"staff":1895}',true),
('gold','{"tier":2300,"mobile":130,"minutes":10000,"voucher":5000,"gb":750,"net":2300,"retail":2847,"staff":1697}',true),
('gold','{"tier":2300,"mobile":130,"minutes":10000,"voucher":5000,"gb":1500,"net":3050,"retail":3771,"staff":2246}',true);
revoke all on all functions in schema api,activities from public,anon,authenticated;
