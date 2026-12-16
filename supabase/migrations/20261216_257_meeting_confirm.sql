-- 257: تأكيد انعقاد الاجتماعات — بطلب المستخدم 16 ديسمبر
-- الاجتماعات 32 حتى الأخير تصبح «بانتظار التأكيد»، ولا تظهر بدلاتها في سجل المزايا والكشوف إلا بعد أن يؤكد مدير النظام انعقادها.
-- التسوية المعتمدة وقيدها وشيكاتها لا تُمس (اختيار المستخدم)؛ صفوف بدل الجلسات المرتبطة بها في سجل المزايا تصبح «معلّقة» وتعود «فعّالة» عند التأكيد.
-- الاجتماعات الجديدة التي يسجلها غير مدير النظام تبدأ «بانتظار التأكيد»، ولا تُعتمد تسوية تصرف بدل اجتماع غير مؤكد (المسودة مسموحة).

alter table governance.meetings drop constraint meetings_status_check;
alter table governance.meetings add constraint meetings_status_check check (status = any (array['مجدول','منعقد','ملغى','بانتظار التأكيد']));
alter table governance.meetings add column if not exists confirmed_at timestamptz, add column if not exists confirmed_by text;

alter table benefits.ledger drop constraint ledger_status_check;
alter table benefits.ledger add constraint ledger_status_check check (status = any (array['فعّالة','ملغاة','معلّقة']));

-- صفوف سجل المزايا المرتبطة ببدل اجتماع (عبر بند التسوية)
create or replace function governance.meeting_ledger_refs(p_meeting uuid) returns setof text language sql stable
set search_path = core, public, extensions, pg_temp as $$
  select 'STL:' || ma.settlement_id || ':' || ma.line_no from governance.meeting_allowances ma where ma.meeting_id = p_meeting
$$;

-- تأكيد انعقاد اجتماع: يصبح «منعقد» وتُفعَّل بدلاته المعلّقة في سجل المزايا
create or replace function governance.meeting_confirm(p_id uuid, p_actor text) returns int language plpgsql
set search_path = core, public, extensions, pg_temp as $$
declare m governance.meetings; n int;
begin
  select * into m from governance.meetings where id = p_id for update;
  if m.id is null then raise exception 'الاجتماع غير موجود' using errcode = 'check_violation'; end if;
  if m.status <> 'بانتظار التأكيد' then raise exception 'الاجتماع رقم % ليس بانتظار التأكيد', m.meeting_no using errcode = 'check_violation'; end if;
  update governance.meetings set status = 'منعقد', confirmed_at = now(), confirmed_by = p_actor where id = p_id;
  perform governance.assert_meeting(p_id);
  update benefits.ledger set status = 'فعّالة', notes = nullif(trim(both ' —' from replace(coalesce(notes,''), 'بانتظار تأكيد انعقاد الاجتماع', '')), '')
  where source_module = 'الخزينة' and status = 'معلّقة' and source_ref in (select governance.meeting_ledger_refs(p_id));
  get diagnostics n = row_count;
  return n;
end $$;

-- GOV_CONFIRM_MEETING (مدير النظام فقط) + الحالة الافتراضية للاجتماع الجديد + منع تغيير حالة اجتماع غير مؤكد من غير المدير
select core.patch_function('api.handle_governance(text,jsonb,uuid)'::regprocedure,
  $a$  elsif p_action = 'GOV_SAVE_MEETING' then$a$,
  $b$  elsif p_action = 'GOV_CONFIRM_MEETING' then
    if not core.is_admin(uid) then return api.err('تأكيد انعقاد الاجتماع لمدير النظام فقط.'); end if;
    i := governance.meeting_confirm((api.t(p,'id'))::uuid, (select username from core.users where id = uid));
    return api.ok(jsonb_build_object('activated', i, 'meeting', api.meeting_json((api.t(p,'id'))::uuid)));

  elsif p_action = 'GOV_SAVE_MEETING' then$b$);
select core.patch_function('api.handle_governance(text,jsonb,uuid)'::regprocedure,
  $a$coalesce(r->'agenda','[]'), coalesce(api.t(r,'status'),'منعقد'), api.t(r,'minutes_ref')$a$,
  $b$coalesce(r->'agenda','[]'), case when core.is_admin(uid) then coalesce(api.t(r,'status'),'منعقد') when api.t(r,'status') in ('مجدول','ملغى') then api.t(r,'status') else 'بانتظار التأكيد' end, api.t(r,'minutes_ref')$b$);
select core.patch_function('api.handle_governance(text,jsonb,uuid)'::regprocedure,
  $a$status = coalesce(api.t(r,'status'), status), minutes_ref$a$,
  $b$status = case when core.is_admin(uid) then coalesce(api.t(r,'status'), status) when api.t(r,'status') = 'منعقد' and status <> 'منعقد' then 'بانتظار التأكيد' else coalesce(api.t(r,'status'), status) end, minutes_ref$b$);

-- «اجتماعاتي/بدلاتي» لعضو المجلس: لا بدل لاجتماع غير مؤكد
select core.patch_function('api.handle_board_me(text,jsonb,uuid,uuid)'::regprocedure,
  $a$where a.person_id = pid and a.status = 'حاضر' group by 1$a$,
  $b$where a.person_id = pid and a.status = 'حاضر' and m.status = 'منعقد' group by 1$b$);

-- لا اعتماد لتسوية تصرف بدل اجتماع لم يُؤكد انعقاده (المسودة مسموحة)
select core.patch_function('treasury.settle(jsonb,text)'::regprocedure,
  $a$        if v_m_present <= 0 then raise exception 'الاجتماع رقم % ليس به حضور مسجّل', v_m_no using errcode = 'check_violation'; end if;$a$,
  $b$        if v_m_present <= 0 then raise exception 'الاجتماع رقم % ليس به حضور مسجّل', v_m_no using errcode = 'check_violation'; end if;
        if (select status from governance.meetings where id = v_m) <> 'منعقد' then
          raise exception 'الاجتماع رقم % لم يُؤكَّد انعقاده بعد — احفظ التسوية مسودة حتى يؤكده مدير النظام', v_m_no using errcode = 'check_violation'; end if;$b$);

-- استرجاع التسوية يلغي صفوفها المعلّقة أيضاً
select core.patch_function('treasury.settle_reverse(uuid,date,text,text)'::regprocedure,
  $a$where source_module = 'الخزينة' and source_ref like 'STL:' || s.id || ':%' and status = 'فعّالة';$a$,
  $b$where source_module = 'الخزينة' and source_ref like 'STL:' || s.id || ':%' and status in ('فعّالة', 'معلّقة');$b$);

-- البيانات: الاجتماعات 32 حتى الأخير في الدورة الجارية ⇒ بانتظار التأكيد، وبدلاتها في سجل المزايا ⇒ معلّقة
update governance.meetings set status = 'بانتظار التأكيد'
where term_id = (select id from governance.terms where status = 'جارية' limit 1) and meeting_no >= 32 and status = 'منعقد';
update benefits.ledger l set status = 'معلّقة', notes = concat_ws(' — ', nullif(l.notes, ''), 'بانتظار تأكيد انعقاد الاجتماع')
where l.source_module = 'الخزينة' and l.status = 'فعّالة' and l.source_ref in (
  select 'STL:' || ma.settlement_id || ':' || ma.line_no from governance.meeting_allowances ma
  join governance.meetings m on m.id = ma.meeting_id where m.status = 'بانتظار التأكيد');

revoke all on all functions in schema governance from public, anon, authenticated;
revoke all on all functions in schema api from public, anon, authenticated;
revoke all on all functions in schema treasury from public, anon, authenticated;
