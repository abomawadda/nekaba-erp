-- المرحلة 46: استكمال الأثر المالي والإداري لإلغاء الشيك (BANK_VOID)
-- 1) فحص التسويات المعتمدة فقط (الفردية والمجمّعة) وحذف المسودات إن وجدت
-- 2) عكس القيد المحاسبي وإعادة الرصيد للبنك
-- 3) إلغاء أي ميزة مرتبطة بالشيك في سجل المزايا
-- 4) إعادة طلب المنحة وطلب الصرف المرتبطين بالشيك لحالة «معتمد» لإمكانية إصدار شيك بديل

DO $$
DECLARE
  d text := pg_get_functiondef('api.handle_bank(text,jsonb,uuid)'::regprocedure);
BEGIN
  -- 1) استبدال فحص التسوية ليفحص التسويات المعتمدة فقط (فردية + مجمّعة)
  d := replace(
    d,
    $a$if exists (select 1 from treasury.settlements where cheque_id = c.id) then return api.err('الشيك عليه تسوية.'); end if;$a$,
    $b$if exists (select 1 from treasury.settlements s where s.status = 'معتمدة' and (s.cheque_id = c.id or exists (select 1 from treasury.settlement_cheques sc where sc.settlement_id = s.id and sc.cheque_id = c.id))) then return api.err('الشيك مرتبط بتسوية معتمدة — يجب استرجاع التسوية أولاً قبل إلغاء الشيك.'); end if;$b$
  );

  -- 2) إعادة طلب الصرف المرتبط بالشيك لحالة «معتمد» بعد إلغاء الشيك
  IF position('treasury.payment_requests' IN d) = 0 THEN
    d := replace(
      d,
      $a$update grants.requests set status = 'معتمد', cheque_id = null where cheque_id = c.id and status = 'مصروف';$a$,
      $b$update grants.requests set status = 'معتمد', cheque_id = null where cheque_id = c.id and status = 'مصروف';
    update treasury.payment_requests set status = 'معتمد', cheque_id = null where cheque_id = c.id and status = 'مصروف';$b$
    );
  END IF;

  EXECUTE d;
END $$;
