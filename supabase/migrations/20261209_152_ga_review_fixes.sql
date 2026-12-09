-- مراجعة كشف الجمعية العمومية 2026-12-01: تسجيل 3 أعضاء نشط/النقابة العامة، وتصحيح 89437 إلى استقالة — بلا أثر مالي
do $$
declare v_d date := '2026-12-01'; v_n text := 'وفق كشف الجمعية العمومية (النقابة العامة) بتاريخ 2026-12-01 — مراجعة'; r record; v_pid uuid;
begin
  for r in select * from (values ('84632'),('90457'),('115824')) t(job) loop
    select id into v_pid from core.persons where job_id = r.job;
    if v_pid is null then continue; end if;
    if core.state_at(v_pid,'member_state',v_d) is distinct from 'نشط' then
      insert into core.person_movements(person_id, kind, field, from_value, to_value, effective_date, notes, created_by)
      values (v_pid,'افتتاحي','member_state',core.state_at(v_pid,'member_state',v_d),'نشط',v_d,v_n,'admin');
    end if;
    if core.state_at(v_pid,'union_org',v_d) is distinct from 'النقابة العامة' then
      insert into core.person_movements(person_id, kind, field, from_value, to_value, effective_date, notes, created_by)
      values (v_pid,'انتقال إلى النقابة العامة','union_org',core.state_at(v_pid,'union_org',v_d),'النقابة العامة',v_d,v_n,'admin');
    end if;
  end loop;
  update core.person_movements m set kind='استقالة', to_value='استقالة', notes=replace(m.notes,' — معاش (استقالة)','')
   from core.persons p where p.id=m.person_id and p.job_id='89437' and m.field='member_state'
    and m.effective_date=v_d and m.to_value='معاش';
end $$;
