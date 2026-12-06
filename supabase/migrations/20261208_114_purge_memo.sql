-- مذكرة تدقيق: توثيق حذف نهائي تم قبل حوكمة 8 ديسمبر (مرة واحدة)
-- الحذف المسجّل في audit.log كـ DELETE بلا سبب وبلا نسخة من السطور. هذه المذكرة تفسّر الفجوات في تسلسل القيود والشيكات.
insert into audit.log(at, actor, entity, entity_id, action, before, after, reason)
select now(), 'SYSTEM', 'finance.entries/treasury.cheques', 'MEMO-2026-12-08', 'MEMO', null,
  jsonb_build_object(
    'cheques', jsonb_build_array(
      jsonb_build_object('no','63267399','amount',1500,'why','شيك عهدة مكرر من الاستيراد القديم','entries',jsonb_build_array('قيد-2022-00007','قيد-2026-00048')),
      jsonb_build_object('no','63267400','amount',1500,'why','شيك عهدة مكرر من الاستيراد القديم','entries',jsonb_build_array('قيد-2022-00008','قيد-2026-00049'))),
    'entries', jsonb_build_array(
      jsonb_build_object('nos',jsonb_build_array('قيد-2026-00045','قيد-2026-00046','قيد-2026-00047','قيد-2026-00053','قيد-2026-00054','قيد-2026-00055'),
        'why','إيصالات رحلة الإسكندرية (ACT-2026-00001) وعكوسها بعد حذف النشاط — الأثر الصافي صفر','at','2026-12-03'),
      jsonb_build_object('nos',jsonb_build_array('قيد-2023-00078'),'why','تحويل النقابة العامة — حُذف يدوياً من المدير','at','2026-12-03'),
      jsonb_build_object('nos',jsonb_build_array('قيد-2023-00017'),'why','إيرادات أخرى (حق توقيع) — حُذف يدوياً من المدير','at','2026-12-05')),
    'note','سجلات الرؤوس محفوظة في audit.log (action=DELETE)؛ السطور لم تُنسخ وقتها ولا يمكن استرجاعها. من 8 ديسمبر كل حذف يُلزم بسبب ونسخة كاملة (PURGE).'),
  'مذكرة تدقيق: توثيق الحذف النهائي السابق لحوكمة الحذف'
where not exists (select 1 from audit.log where action = 'MEMO' and entity_id = 'MEMO-2026-12-08');
