-- تحديث كشف الجمعية العمومية (النقابة العامة) بتاريخ 2026-12-01 — حركات بتاريخ سريان الكشف، بلا أي أثر مالي
do $$
declare v_d date := '2026-12-01'; v_n text := 'وفق كشف الجمعية العمومية (النقابة العامة) بتاريخ 2026-12-01'; r record; v_pid uuid;
begin
  if exists (select 1 from core.person_movements where notes like v_n || '%') then return; end if;
  -- 1) موظفون جدد: نشط + النقابة العامة (تُستكمل باقي البيانات لاحقاً)
  for r in select * from (values
    ('104660','محمد عصام محمد احمد النحاس'),('106520','عمرو سعيد سعد كاسب'),('116592','احمد عوض عبد الهادى احمد يوسف'),
    ('116622','فتحى محمد امين على'),('116647','محمود احمد السعيد الشوربجى فرج'),('116649','عادل عصام محمود ابراهيم محمد هيكل'),
    ('116722','احمد محمد نصر المرسى'),('116747','جبر محمد جبر الصعيدى'),('116841','عبد الرحمن احمد محمد الخولى'),
    ('116865','احمد محمد عزت محمد العوضى'),('116893','احمد مختار مختار محمد عوض'),('116899','محمد محمود محمد ابراهيم الكنانى'),
    ('116900','محمد محسن عباس عثمان بدوى'),('116933','عمار ياسر عباس المرجاوى')) t(job, nm)
  loop
    if exists (select 1 from core.persons where job_id = r.job) then continue; end if;
    insert into core.persons(job_id, full_name, person_type) values (r.job, r.nm, 'موظف') returning id into v_pid;
    insert into core.person_movements(person_id, kind, field, from_value, to_value, effective_date, notes, created_by) values
      (v_pid, 'افتتاحي', 'member_state', null, 'نشط', v_d, v_n || ' — موظف جديد', 'admin'),
      (v_pid, 'افتتاحي', 'union_org', null, 'النقابة العامة', v_d, v_n || ' — موظف جديد', 'admin');
  end loop;
  -- 2) حركات على أعضاء قائمين
  for r in select * from (values
    ('89321','انتقال إلى النقابة العامة','union_org','النقابة العامة',''),
    ('89457','انتقال إلى النقابة العامة','union_org','النقابة العامة',''),
    ('103410','انتقال إلى النقابة العامة','union_org','النقابة العامة',''),
    ('104196','انتقال إلى النقابة العامة','union_org','النقابة العامة',''),
    ('103409','انتقال إلى نقابة مستقلة','union_org','نقابة مستقلة',''),
    ('104194','انتقال إلى نقابة مستقلة','union_org','نقابة مستقلة',''),
    ('105783','انتقال إلى نقابة مستقلة','union_org','نقابة مستقلة',''),
    ('108716','انسحاب من التنظيم','union_org','غير منضم',' — يبقى نشطاً بلا تبعية لأي نقابة'),
    ('109577','أخرى','member_state','نقل',' — نقل'),
    ('114706','استقالة','member_state','استقالة',''),
    ('114854','استقالة','member_state','استقالة',''),
    ('115391','استقالة','member_state','استقالة',''),
    ('115700','استقالة','member_state','استقالة',''),
    ('114922','إيقاف','member_state','موقوف',''),
    ('89437','إحالة للمعاش','member_state','معاش',' — معاش (استقالة)'),
    ('97032','وفاة','member_state','وفاة','')) t(job, kind, field, val, note)
  loop
    select id into v_pid from core.persons where job_id = r.job;
    if v_pid is null or core.state_at(v_pid, r.field, v_d) is not distinct from r.val then continue; end if;
    insert into core.person_movements(person_id, kind, field, from_value, to_value, effective_date, notes, created_by)
    values (v_pid, r.kind, r.field, core.state_at(v_pid, r.field, v_d), r.val, v_d, v_n || r.note, 'admin');
  end loop;
end $$;
