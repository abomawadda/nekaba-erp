-- حساب تاريخ المعاش القانوني وفق المادة 41 من قانون التأمينات الاجتماعية والمعاشات رقم 148 لسنة 2019 (التدرج من 60 إلى 65 سنة)
create or replace function core.legal_retirement_date(p_birth date, p_nid text default null)
returns date language plpgsql immutable as $$
declare
  v_birth date := p_birth;
  v_nid text := trim(coalesce(p_nid, ''));
  v_cent int;
  v_age int;
begin
  if v_birth is null and v_nid ~ '^[23][0-9]{13}$' then
    v_cent := case substr(v_nid, 1, 1) when '2' then 1900 else 2000 end;
    begin
      v_birth := make_date(
        v_cent + substr(v_nid, 2, 2)::int,
        substr(v_nid, 4, 2)::int,
        substr(v_nid, 6, 2)::int
      );
    exception when others then
      v_birth := null;
    end;
  end if;

  if v_birth is null then
    return null;
  end if;

  v_age := case
    when v_birth < date '1972-07-01' then 60
    when v_birth < date '1973-07-01' then 61
    when v_birth < date '1974-07-01' then 62
    when v_birth < date '1975-07-01' then 63
    when v_birth < date '1976-07-01' then 64
    else 65
  end;

  return (v_birth + make_interval(years => v_age))::date;
end $$;

-- تحديث دالة المزامنة الجماعية لحالات المعاش القانوني وفق قانون 148 لسنة 2019 وبالتوقيت المحلي المصري
create or replace function core.sync_legal_retirements(p_actor text default 'SYSTEM')
returns jsonb language plpgsql as $$
declare
  v_today date := (now() at time zone 'Africa/Cairo')::date;
  v_rec record;
  v_cnt int := 0;
  v_names text[] := '{}';
  v_usr record;
begin
  -- استكمال أو تصحيح تاريخ المعاش القانوني وفق قانون 148 لسنة 2019
  -- (يستكمل الفارغ، ويصحح التواريخ التي حُسبت سابقاً على 60 سنة ثابتة لمواليد 1972/07/01 فأحدث)
  update core.persons
  set retirement_date = core.legal_retirement_date(birth_date, national_id)
  where core.legal_retirement_date(birth_date, national_id) is not null
    and (
      retirement_date is null
      or (
        birth_date is not null
        and birth_date >= date '1972-07-01'
        and retirement_date = (birth_date + interval '60 years')::date
      )
    );

  -- تحويل كل عضو حالته الحالية نشط/موقوف/إجازة وبلغ تاريخ المعاش القانوني (<= اليوم بتوقيت القاهرة) إلى «معاش»
  for v_rec in
    select p.id, p.full_name,
      coalesce(p.retirement_date, core.legal_retirement_date(p.birth_date, p.national_id)) as ret_date,
      core.state_at(p.id, 'member_state', v_today) as cur_state
    from core.persons p
    where coalesce(p.retirement_date, core.legal_retirement_date(p.birth_date, p.national_id)) <= v_today
      and core.state_at(p.id, 'member_state', v_today) in ('نشط', 'موقوف', 'إجازة بدون أجر')
  loop
    insert into core.person_movements(person_id, kind, field, from_value, to_value, effective_date, notes, created_by)
    values (v_rec.id, 'إحالة للمعاش', 'member_state', v_rec.cur_state, 'معاش', v_rec.ret_date, 'تحويل تلقائي لبلوغ سن المعاش القانوني (قانون 148 لسنة 2019)', p_actor);

    for v_usr in select id from core.users where person_id = v_rec.id loop
      perform api.sync_member_role(v_usr.id, v_rec.id);
    end loop;

    v_cnt := v_cnt + 1;
    v_names := array_append(v_names, v_rec.full_name);
  end loop;

  return jsonb_build_object('updated', v_cnt, 'names', to_jsonb(v_names));
end $$;

-- تنفيذ التحديث التلقائي مرة فورية لتصحيح تواريخ المعاش وتحديث المستحقين
select core.sync_legal_retirements('MIGRATION_99');

revoke all on all functions in schema core, api from public, anon, authenticated;
