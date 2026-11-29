-- فصل المهام في الصرف (طلب ← اعتماد ← إصدار) — سد ثغرتين وُجدتا في مراجعة 29 نوفمبر
-- 1) طلبات الصرف: من اعتمد الطلب لا يصدر شيكه (كان المنع فقط لو نفس الشخص قدّم واعتمد وأصدر معاً — حالة لا تحدث لأن الاعتماد يمنع المقدّم أصلاً)
select core.patch_function('treasury.pay_request_issue(jsonb,uuid)'::regprocedure,
  $a$if r.requested_by = a and r.approved_by = a and not core.is_admin(uid) then
    raise exception 'فصل المهام: لا يجوز الجمع بين التقديم والاعتماد والصرف لنفس الشخص' using errcode = 'check_violation';
  end if;$a$,
  $b$if r.approved_by = a and not core.is_admin(uid) then
    raise exception 'فصل المهام: من اعتمد طلب الصرف لا يصدر شيكه — يصدره أمين الصندوق أو مخوّل آخر' using errcode = 'check_violation';
  end if;$b$);

-- 2) الشيك المباشر FIN_ISSUE_CHEQUE: كان غرض «منحة» يتجاوز شرط القرار بلا طلب ولا اعتماد.
--    المنح تُصرف فقط من مسار المنح (grants.pay: طلب معتمد + من اعتمد لا يصرف).
select core.patch_function('api.handle_finance(text,jsonb,uuid)'::regprocedure,
  $a$if coalesce((core.setting('FIN_REQUIRE_DECISION'))::text,'true') = 'true' and api.t(p,'decision_id') is null and p->>'purpose' <> 'منحة' then$a$,
  $b$if p->>'purpose' = 'منحة' then
      return api.err('شيكات المنح تُصرف من شاشة المنح بعد اعتماد الطلب (فصل المهام) — لا شيك منحة مباشر.'); end if;
    if coalesce((core.setting('FIN_REQUIRE_DECISION'))::text,'true') = 'true' and api.t(p,'decision_id') is null then$b$);

revoke all on all functions in schema api from public, anon, authenticated;
revoke all on all functions in schema treasury from public, anon, authenticated;
