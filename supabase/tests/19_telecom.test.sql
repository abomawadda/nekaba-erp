begin;
do $$
declare manager uuid; member_id uuid; payload jsonb; new_id uuid; r jsonb;
begin
 select id into manager from core.users where active and core.can(id,'telecom.manage') limit 1;
 select id into member_id from core.users where active and not core.can(id,'telecom.manage') limit 1;
 if member_id is null or manager is null then raise exception 'missing users';end if;
 payload:='{"kind":"home","info":{"tier":70,"gb":11933,"retail":500,"first":300,"second":400},"published":false}';
 if api.handle_devices('DEV_NET_SAVE',payload,member_id,null)->>'success' is distinct from 'false' then raise exception 'unauthorized';end if;
 if api.handle_devices('DEV_NET_ADMIN','{}',member_id,null)->>'success' is distinct from 'false' then raise exception 'admin';end if;
 r:=api.handle_devices('DEV_NET_SAVE',payload,manager,null);
 if r->>'success' is distinct from 'true' then raise exception 'save %',r;end if;
 select id into strict new_id from activities.telecom_catalog where kind='home' and info=payload->'info';
 if (api.handle_devices('DEV_NET_LIST','{}',member_id,null)->'catalog') @> jsonb_build_array(jsonb_build_object('id',new_id)) then raise exception 'draft leak';end if;
 payload:=payload||jsonb_build_object('id',new_id,'rev',1,'published',true);
 if api.handle_devices('DEV_NET_SAVE',payload,manager,null)->>'success' is distinct from 'true' then raise exception 'publish';end if;
 if not (api.handle_devices('DEV_NET_LIST','{}',member_id,null)->'catalog') @> jsonb_build_array(jsonb_build_object('id',new_id)) then raise exception 'missing';end if;
 if api.handle_devices('DEV_NET_SAVE',payload,manager,null)->>'success' is distinct from 'false' then raise exception 'revision';end if;
 r:=api.handle_devices('DEV_NET_SAVE','{"kind":"offer","info":{"section":"mobile","name":"test","details":"test","start":"2099-01-01","end":"2099-02-01"},"published":true}',manager,null);
 if r->>'success' is distinct from 'true' then raise exception 'offer %',r;end if;
 if (api.handle_devices('DEV_NET_LIST','{}',member_id,null)->'catalog') @> '[{"info":{"name":"test","start":"2099-01-01"}}]'::jsonb then raise exception 'early offer'; end if;
end $$;
rollback;
