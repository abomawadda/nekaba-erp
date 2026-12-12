-- تحويل «دعم فودافون» (خطاب فودافون) إلى خدمة غير نقدية (amount = 0) مثل إقرار الذمة المالية
-- يظهر في كشف الدعم المجمع بعلامة ✓ بدلاً من 150 ج.م؛ لا أثر على الخزينة أو القيود.
do $$
begin
  perform set_config('erp.reason', 'تحويل خطاب فودافون إلى خدمة غير نقدية (✓ بدلاً من 150 ج.م)', true);
  update benefits.ledger
     set amount = 0,
         notes = coalesce(nullif(btrim(notes), ''), 'خطاب فودافون')
   where category = 'دعم فودافون' and status = 'فعّالة' and amount > 0;
end $$;
