-- 260: الرعاية الطبية — أرقام وتطبيقات الشبكتين، أرقام الطوارئ الرئيسية، وجدول مناوبات مستشفيات الطوارئ بالمنصورة — بطلب المستخدم 16 ديسمبر
alter table medical.links drop constraint links_kind_check;
alter table medical.links add constraint links_kind_check check (kind = any (array['contact','emergency','guide','update','rota']));

-- التواصل والتطبيقات (كما أرسلها المستخدم)
insert into medical.links(kind, net, title, value, url, body, sort)
select * from (values
  ('contact', 'nd', 'خط الرعاية الطبية للموظفين', '16133', null::text, 'موافقات واستعلامات منظومة الموظفين NiceDeer', 1),
  ('contact', 'nd', 'تطبيق NiceDeer للرعاية الطبية', null, 'https://wemedical.nicedeer.net/', 'الدخول لحسابك الطبي وطلب الموافقات ومتابعتها', 2),
  ('contact', 'gm', 'خط الرعاية الطبية الأسرية', '19104', null, 'موافقات واستعلامات رعاية الأسر والمعاشات GlobMed', 1),
  ('contact', 'gm', 'تطبيق الرعاية الأسرية (GlobMed)', null, 'https://play.google.com/store/apps/details?id=com.mcsaatchi.gmfit', 'تطبيق أندرويد لمتابعة الرعاية الأسرية', 2)
) v(kind, net, title, value, url, body, sort)
where not exists (select 1 from medical.links l where l.kind = 'contact' and l.title = v.title);

-- أرقام الطوارئ الرئيسية (شارة «رئيسي»)
update medical.links set tag = 'رئيسي' where kind = 'emergency' and value = '123';
insert into medical.links(kind, net, title, value, body, tag, sort)
select * from (values
  ('emergency', 'all', 'شرطة النجدة', '122', 'البلاغات الأمنية العاجلة وخدمات النجدة', 'رئيسي', -4),
  ('emergency', 'all', 'المطافئ', '180', 'الحماية المدنية وإخماد الحرائق وإنقاذ الحوادث', 'رئيسي', -3),
  ('emergency', 'all', 'أعطال الكهرباء', '121', 'طوارئ وبلاغات أعطال شبكة الكهرباء', 'رئيسي', -2),
  ('emergency', 'all', 'أعطال مياه الشرب', '125', 'طوارئ وبلاغات انقطاع وكسور شبكات المياه', 'رئيسي', -1)
) v(kind, net, title, value, body, tag, sort)
where not exists (select 1 from medical.links l where l.kind = 'emergency' and l.value = v.value);

-- مناوبات استقبال حالات الطوارئ بالمنصورة (sort = يوم الأسبوع: 0 الأحد … 6 السبت)
insert into medical.links(kind, net, title, value, body, sort)
select * from (values
  ('rota', 'all', 'مستشفى طوارئ جامعة المنصورة', '050/2202685', 'مناوبة أسبوعية', 0),
  ('rota', 'all', 'مستشفى المنصورة التخصصي', '050/2244244', 'مناوبة أسبوعية', 1),
  ('rota', 'all', 'مستشفى طوارئ جامعة المنصورة', '050/2202685', 'مناوبة أسبوعية', 2),
  ('rota', 'all', 'مستشفى المنصورة الدولي', '050/2216060', 'مناوبة أسبوعية', 3),
  ('rota', 'all', 'مستشفى طوارئ جامعة المنصورة', '050/2202685', 'مناوبة أسبوعية', 4),
  ('rota', 'all', 'مستشفى المنصورة التخصصي', '050/2244244', 'مناوبة أسبوعية', 5),
  ('rota', 'all', 'مستشفى المنصورة الدولي', '050/2216060', 'مناوبة أسبوعية', 6)
) v(kind, net, title, value, body, sort)
where not exists (select 1 from medical.links l where l.kind = 'rota' and l.sort = v.sort);
