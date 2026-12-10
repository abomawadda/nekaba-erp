-- 179: «نبّهني عند عرضه» — العضو يسجّل رغبته في جهاز نفد، ويصله إشعار عند فتح عرض فيه نفس الجهاز
create table if not exists activities.dvb_interest (
  person_id uuid not null references core.persons(id),
  product text not null,
  brand text,
  type_code text,
  created_at timestamptz not null default now(),
  notified_at timestamptz,
  primary key (person_id, product)
);
alter table activities.dvb_interest enable row level security;

select core.patch_function('api.handle_dvb(text,jsonb,uuid,uuid)'::regprocedure,
  $a$  elsif p_action = 'DVB_CANCEL_MY' then$a$,
  $b$  elsif p_action = 'DVB_NOTIFY_ME' then
    select * into v_item from activities.dvb_items where id = (p->>'itemId')::uuid;
    if not found or pid is null then return api.err('الجهاز غير موجود.'); end if;
    if coalesce((p->>'off')::boolean, false) then
      delete from activities.dvb_interest where person_id = pid and lower(product) = lower(v_item.product);
    else
      insert into activities.dvb_interest(person_id, product, brand, type_code) values (pid, v_item.product, v_item.brand, v_item.type_code)
        on conflict (person_id, product) do update set notified_at = null, created_at = now();
    end if;
    return api.ok();

  elsif p_action = 'DVB_CANCEL_MY' then$b$);

select core.patch_function('api.handle_dvb(text,jsonb,uuid,uuid)'::regprocedure,
  $a$'left', greatest(i.quantity - activities.dvb_active(i.id), 0))$a$,
  $b$'left', greatest(i.quantity - activities.dvb_active(i.id), 0),
          'notifyMe', exists(select 1 from activities.dvb_interest w where w.person_id = pid and lower(w.product) = lower(i.product) and w.notified_at is null))$b$);

select core.patch_function('api.handle_dvb(text,jsonb,uuid,uuid)'::regprocedure,
  $a$    where id = (p->>'offerId')::uuid;
    return api.ok();$a$,
  $b$    where id = (p->>'offerId')::uuid;
    if api.t(p,'status') = 'مفتوح للحجز' then
      perform core.notify(w.person_id, 'devices', '🔔 الجهاز الذي طلبته متاح للحجز', w.product || ' — ضمن عرض جديد مفتوح الآن.', '#/devices')
        from activities.dvb_interest w
        where w.notified_at is null and exists (select 1 from activities.dvb_items i where i.offer_id = (p->>'offerId')::uuid and i.active and lower(i.product) = lower(w.product));
      update activities.dvb_interest w set notified_at = now()
        where w.notified_at is null and exists (select 1 from activities.dvb_items i where i.offer_id = (p->>'offerId')::uuid and i.active and lower(i.product) = lower(w.product));
    end if;
    return api.ok();$b$);
revoke all on all functions in schema api from public, anon, authenticated;
