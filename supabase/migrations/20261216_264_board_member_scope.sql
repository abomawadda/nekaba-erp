-- 264: نطاق عضو المجلس — بطلب المستخدم 16 ديسمبر
-- 1) الاجتماعات «بانتظار التأكيد» لا تظهر لعضو المجلس في وحدته (ولا تدخل في عدد اجتماعاته وحضوره) إلا لمدير النظام.
-- 2) التقرير الشهري: من يدخله بصفة عضو مجلس فقط (بلا صلاحية تقارير/مالية/حوكمة) يرى الشهر الحالي فقط ولا يعيد الحساب.

select core.patch_function('api.handle_board_me(text,jsonb,uuid,uuid)'::regprocedure,
  $a$             where m.term_id = seat.term_id), '[]'),$a$,
  $b$             where m.term_id = seat.term_id and (m.status <> 'بانتظار التأكيد' or core.is_admin(uid))), '[]'),$b$);

select core.patch_function('api.handle_reports(text,jsonb,uuid)'::regprocedure,
  $a$      if v_m > (now() at time zone 'Africa/Cairo')::date then return api.err('الشهر في المستقبل.'); end if;$a$,
  $b$      if not (core.can(uid,'reports.view') or core.can(uid,'finance.view') or core.can(uid,'governance.view')) then
        v_m := date_trunc('month', (now() at time zone 'Africa/Cairo'))::date;   -- عضو المجلس: الشهر الحالي فقط
        p := p - 'refresh';
      end if;
      if v_m > (now() at time zone 'Africa/Cairo')::date then return api.err('الشهر في المستقبل.'); end if;$b$);

-- 3) المسئول الذي يتصفح بواجهة العضو (asMember في الطلب) يُعامل كعضو مجلس: الشهر الحالي فقط
select core.patch_function('api.handle_reports(text,jsonb,uuid)'::regprocedure,
  $a$      if not (core.can(uid,'reports.view') or core.can(uid,'finance.view') or core.can(uid,'governance.view')) then
        v_m := date_trunc$a$,
  $b$      if coalesce((p->>'asMember')::boolean, false) or not (core.can(uid,'reports.view') or core.can(uid,'finance.view') or core.can(uid,'governance.view')) then
        v_m := date_trunc$b$);
revoke all on all functions in schema api from public, anon, authenticated;
