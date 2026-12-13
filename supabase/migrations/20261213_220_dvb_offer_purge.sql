-- 220: حذف عرض أجهزة نهائياً بكل ما يتبعه (طلب المستخدم 13-12-2026: مرحلة اختبار عروض الأجهزة)
--  • DVB_OFFER_PURGE {offerId, confirm} — لمدير المنظومة فقط (core.is_admin)، والتأكيد بكتابة اسم العرض حرفياً.
--  • يُرفض إن كان لأي طلب/جهاز في العرض أثر مالي (قيد في finance.entries أو ميزة في benefits.ledger).
--  • يحذف: إشعارات الأجهزة الخاصة بالعرض (نوع devices لأصحاب طلباته منذ إنشائه وتخص أجهزته أو عنوانه) ثم سجل الأسعار
--    والاتصالات والطلبات والعرض (والأجهزة تتبعه بـ cascade). يبقى سطر واحد في audit.log بلقطة كاملة لما حُذف.
--  • حدود العضو (dvb_limits) واهتماماته (dvb_interest) ليست مرتبطة بعرض فلا تُمس.

select core.patch_function('api.handle_dvb_admin(text,jsonb,uuid,uuid)',
$a$  if p_action = 'DVB_ADMIN' then$a$,
$b$  if p_action = 'DVB_OFFER_PURGE' then
    if not core.is_admin(uid) then return api.err('حذف العرض نهائياً متاح لمدير المنظومة فقط.'); end if;
    select * into v_offer from activities.dvb_offers where id = nullif(p->>'offerId','')::uuid;
    if v_offer.id is null then return api.err('العرض غير موجود.'); end if;
    if btrim(coalesce(p->>'confirm','')) <> btrim(v_offer.title) then return api.err('للتأكيد اكتب اسم العرض كما هو بالضبط.'); end if;
    if exists (select 1 from finance.entries e where e.source_ref::text in (
                 select z.id::text from activities.dvb_requests z where z.offer_id = v_offer.id union all select z.req_no from activities.dvb_requests z where z.offer_id = v_offer.id
                 union all select i.id::text from activities.dvb_items i where i.offer_id = v_offer.id union all select v_offer.id::text))
       or exists (select 1 from benefits.ledger l where l.source_ref in (
                 select z.id::text from activities.dvb_requests z where z.offer_id = v_offer.id union all select z.req_no from activities.dvb_requests z where z.offer_id = v_offer.id
                 union all select i.id::text from activities.dvb_items i where i.offer_id = v_offer.id union all select v_offer.id::text)) then
      return api.err('العرض مرتبط بقيود مالية أو مزايا مسجّلة — لا يُحذف نهائياً.');
    end if;
    r := to_jsonb(v_offer) || jsonb_build_object(
      'items', coalesce((select jsonb_agg(to_jsonb(i)) from activities.dvb_items i where i.offer_id = v_offer.id), '[]'),
      'requests', coalesce((select jsonb_agg(to_jsonb(z)) from activities.dvb_requests z where z.offer_id = v_offer.id), '[]'),
      'contacts', coalesce((select jsonb_agg(to_jsonb(c)) from activities.dvb_contacts c where c.offer_id = v_offer.id), '[]'));
    delete from core.notifications nt
     where nt.kind = 'devices' and nt.created_at >= v_offer.created_at
       and (   (nt.person_id in (select z.person_id from activities.dvb_requests z where z.offer_id = v_offer.id)
                and (nt.body in (select i.product from activities.dvb_items i where i.offer_id = v_offer.id)
                     or nt.body ilike '%' || v_offer.title || '%' or nt.title ilike '%' || v_offer.title || '%'))
            or nt.title ilike '%' || v_offer.title || '%' or nt.body ilike '%' || v_offer.title || '%');
    get diagnostics k = row_count;
    delete from activities.dvb_price_log g where g.item_id in (select i.id from activities.dvb_items i where i.offer_id = v_offer.id)
       or g.request_id in (select z.id from activities.dvb_requests z where z.offer_id = v_offer.id);
    delete from activities.dvb_contacts c where c.offer_id = v_offer.id;
    delete from activities.dvb_requests z where z.offer_id = v_offer.id;
    get diagnostics n = row_count;
    delete from activities.dvb_offers o where o.id = v_offer.id;
    insert into audit.log(actor, action, entity, entity_id, before, after, reason)
    values (a, 'PURGE', 'activities.dvb_offers', v_offer.id::text, r, jsonb_build_object('requests', n, 'notifications', k),
            'حذف عرض أجهزة نهائياً بكل طلباته وإشعاراته (مرحلة اختبار)');
    return api.ok(jsonb_build_object('requests', n, 'notifications', k));
  end if;

  if p_action = 'DVB_ADMIN' then$b$);

revoke all on all functions in schema api from public, anon, authenticated;
