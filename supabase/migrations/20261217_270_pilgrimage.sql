-- A published pilgrimage advert has no device items. Its booking gate is independent.
alter table activities.dev_offers add column pj_open boolean not null default false;
create table activities.pj_bookings(
 id uuid primary key default gen_random_uuid(), ref bigint generated always as identity unique,
 offer_id uuid not null references activities.dev_offers, person_id uuid not null references core.persons,
 room text not null, travelers int not null check(travelers between 1 and 20),
 companions text not null, unit_price numeric(12,2) not null check(unit_price>0),
 pct numeric(5,2) not null check(pct between 0 and 99), months int not null check(months between 1 and 120),
 state text not null default 'مطلوب' check(state in ('مطلوب','مؤكد','ملغى','مرفوض')),
 created_at timestamptz default now() not null, decided_at timestamptz, actor uuid, reason text
);
create unique index pj_active on activities.pj_bookings(offer_id,person_id) where state in ('مطلوب','مؤكد');
create index pj_person on activities.pj_bookings(person_id);
create table activities.pj_payments(
 id uuid primary key default gen_random_uuid(), booking_id uuid not null references activities.pj_bookings,
 amount numeric(14,2) not null check(amount<>0), paid_on date not null, kind text not null,
 receipt text not null, actor uuid not null, created_at timestamptz default now() not null,
 unique(booking_id,receipt)
);
alter table activities.pj_bookings enable row level security;
alter table activities.pj_payments enable row level security;
revoke all on activities.pj_bookings,activities.pj_payments from public,anon,authenticated;

create or replace function api.pj_action(act text, p jsonb, uid uuid, pid uuid) returns jsonb
language plpgsql set search_path=core,public,extensions,pg_temp as $$
declare
 mgr boolean:=coalesce(core.can(uid,'umrah.manage'),false);
 f activities.dev_offers; b activities.pj_bookings; cfg jsonb; room jsonb;
 n int; paid numeric; amt numeric; d date; kind text; receipt_no text; op text:=p->>'op';
 today date:=(now() at time zone 'Africa/Cairo')::date;
begin
 if uid is null then return api.err('سجّل الدخول أولًا'); end if;
 if act in ('DEV_PJ_MINE','DEV_PJ_REPORT') then
   if act='DEV_PJ_REPORT' and not mgr then return api.err('غير مسموح'); end if;
   return api.ok(jsonb_build_object('items',coalesce((
     select jsonb_agg((to_jsonb(j)-'actor'-'person_id')||jsonb_build_object(
       'title',t.title,'name',m.full_name,'job',m.job_id,'phone',m.phone,
       'payments',coalesce((select jsonb_agg(to_jsonb(h)-'actor' order by h.paid_on desc,h.created_at desc)
                            from activities.pj_payments h where h.booking_id=j.id),'[]'::jsonb)) order by j.ref desc)
     from activities.pj_bookings j join activities.dev_offers t on t.id=j.offer_id join core.persons m on m.id=j.person_id
     where case when act='DEV_PJ_MINE' then j.person_id=pid else j.offer_id=(p->>'offerId')::uuid end
   ),'[]'::jsonb)));
 end if;
 if act not in ('DEV_PJ_BOOK','DEV_PJ_CANCEL') and not mgr then return api.err('غير مسموح'); end if;
 select * into f from activities.dev_offers where id=(p->>'offerId')::uuid and category in ('عمرة','حج') for update;
 if not found or (f.notes::jsonb->>'pilgrimage') is distinct from '1' then return api.err('البرنامج غير متاح'); end if;
 cfg:=f.notes::jsonb;
 if act='DEV_PJ_STATE' then
   if op='archive' and (f.pj_open or f.status<>'الطلب مقفول' or exists(select 1 from activities.pj_bookings where offer_id=f.id and state='مطلوب'))
     then return api.err('أغلق الحجز واحسم الطلبات المعلقة قبل الأرشفة'); end if;
   if not coalesce((op='publish' and f.status='مسودة') or (op='restore' and f.status='منتهٍ') or
     (op in ('close','open','archive') and f.status='الطلب مقفول') or
     (op='hide' and f.status='الطلب مقفول' and not f.pj_open and not exists(select 1 from activities.pj_bookings where offer_id=f.id)),false)
     then return api.err('راجع حالة الرحلة'); end if;
   update activities.dev_offers set pj_open=op='open',
     status=case op when 'archive' then 'منتهٍ' when 'hide' then 'مسودة' else 'الطلب مقفول' end where id=f.id;
   return api.ok();
 end if;
 if act='DEV_PJ_BOOK' then
   if pid is null or not coalesce(core.can(uid,'activities.book.self'),false) then return api.err('الحجز للأعضاء المصرح لهم'); end if;
   if not f.pj_open or f.status<>'الطلب مقفول' or f.order_close<today or f.order_open>today
      or (case when cfg->>'depart' ~ '^[0-9]{4}-' then (cfg->>'depart')::date<today else false end)
      then return api.err('الحجز مغلق حاليًا'); end if;
   n:=(p->>'travelers')::int;
   if n is null or n not between 1 and 20 or length(coalesce(p->>'companions',''))>1600
      or (select count(*) from regexp_split_to_table(coalesce(p->>'companions',''),E'\n') x where trim(x)<>'')<>n-1
      then return api.err('راجع عدد المسافرين وأسماء المرافقين'); end if;
   if exists(select 1 from activities.pj_bookings where offer_id=f.id and person_id=pid and state in ('مطلوب','مؤكد'))
      then return api.err('لديك حجز قائم لهذه الرحلة'); end if;
   if (cfg->>'capacity')::int < n+(select coalesce(sum(travelers),0) from activities.pj_bookings where offer_id=f.id and state in ('مطلوب','مؤكد'))
      then return api.err('عدد المقاعد المتاحة لا يكفي'); end if;
   room:=cfg->'prices'->((p->>'choice')::int);
   if room is null or room->>0 is distinct from p->>'room' or (room->>1)::numeric is distinct from (p->>'price')::numeric
      or (cfg->>'months')::int is distinct from (p->>'months')::int or (cfg->>'pct')::numeric is distinct from (p->>'pct')::numeric
      then return api.err('تغيرت بيانات البرنامج. راجع العرض مجددًا'); end if;
   insert into activities.pj_bookings(offer_id,person_id,travelers,companions,room,unit_price,pct,months)
   values(f.id,pid,n,trim(coalesce(p->>'companions','')),room->>0,(room->>1)::numeric,(cfg->>'pct')::numeric,(cfg->>'months')::int) returning * into b;
   return api.ok(jsonb_build_object('ref',b.ref));
 end if;
 select * into b from activities.pj_bookings where id=(p->>'bookingId')::uuid and offer_id=f.id for update;
 if not found then return api.err('الحجز غير متاح'); end if;
 select coalesce(sum(amount),0) into paid from activities.pj_payments where booking_id=b.id;
 if act='DEV_PJ_PAY' then
   amt:=(p->>'amount')::numeric; d:=(p->>'paid_on')::date; kind:=api.t(p,'kind'); receipt_no:=api.t(p,'receipt');
   if b.state<>'مؤكد' or d is null or d>today or d<(b.created_at at time zone 'Africa/Cairo')::date or receipt_no is null
     or kind is null or kind not in ('مقدم','قسط راتب','دفعة','رد مبلغ') or amt is null or amt<=0 or amt<>round(amt,2)
     then return api.err('راجع حالة الحجز والمبلغ والتاريخ ومرجع السداد'); end if;
   if kind='رد مبلغ' then amt:=-amt; end if;
   if paid+amt<0 or paid+amt>b.unit_price*b.travelers then return api.err('المبلغ يتجاوز الرصيد المتاح'); end if;
   insert into activities.pj_payments(booking_id,amount,paid_on,kind,receipt,actor)
   values(b.id,amt,d,kind,receipt_no,uid) on conflict(booking_id,receipt) do nothing;
   if not found then return api.err('مرجع السداد مسجّل لهذا الحجز'); end if;
   return api.ok();
 end if;
 if f.status='منتهٍ' then return api.err('الرحلة مؤرشفة'); end if;
 if act='DEV_PJ_CANCEL' and pid=b.person_id and b.state='مطلوب' then op:='ملغى';
 elsif act='DEV_PJ_DECIDE' and mgr and ((b.state='مطلوب' and op in ('مؤكد','مرفوض')) or (b.state='مؤكد' and op='ملغى')) then
   if op<>'مؤكد' and api.t(p,'reason') is null then return api.err('اكتب السبب'); end if;
 else return api.err('الإجراء غير متاح'); end if;
 if paid<>0 then return api.err('سجّل رد المبالغ المحصلة أولًا'); end if;
 update activities.pj_bookings set state=op,actor=uid,decided_at=now(),reason=api.t(p,'reason') where id=b.id;
 return api.ok();
end $$;

select core.patch_function('api.handle_devices(text,jsonb,uuid,uuid)'::regprocedure,
$a$  if p_action = 'DEV_OFFERS' then$a$,
$b$  if left(p_action,7)='DEV_PJ_' then return api.pj_action(p_action,p,uid,pid); end if;
  if p_action = 'DEV_OFFERS' then$b$);
update activities.dev_offers set pj_open=true where code='UMRAH-RAJAB-27DEC-ISRA' and status='الطلب مقفول';
revoke all on all functions in schema api from public,anon,authenticated;
