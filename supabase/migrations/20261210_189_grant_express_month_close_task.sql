-- 189: (أ) المنحة الفورية كعملية واحدة على الخادم GRT_EXPRESS: إنشاء الطلب ← اعتماده ← إصدار الشيك في transaction واحدة؛
--      أي فشل في خطوة يرجع كل شيء (لا طلب معلّق بلا اعتماد ولا اعتماد بلا شيك). يشترط الصلاحيات الثلاث معاً.
--      (ب) مهمة «إقفال الشهر السابق لم يُعمل» في مهام الإدارة لمن له finance.period.close.

select core.patch_function('api.handle_grants(text,jsonb,uuid,uuid)'::regprocedure,
$a$  elsif p_action = 'GRT_SET_RATE' then$a$,
$n$  elsif p_action = 'GRT_EXPRESS' then
    -- صرف فوري: الثلاث خطوات في نفس الـ transaction (grants.decide/pay ترفع استثناء عند الرفض فيرجع كل شيء)
    if not (core.can(uid,'grants.review') and core.can(uid,'grants.approve') and core.can(uid,'treasury.cheque.issue')) then
      return api.err('الصرف الفوري يتطلب صلاحيات المراجعة والاعتماد وإصدار الشيك معاً.'); end if;
    if nullif(trim(coalesce(p->>'cheque_no','')), '') is null then return api.err('أدخل رقم الشيك البنكي لإتمام الصرف الفوري.'); end if;
    v_person := coalesce((nullif(p->>'personId',''))::uuid, api.pid_by_job(nullif(trim(coalesce(p->>'jobId','')), '')));
    if v_person is null then return api.err('العضو غير موجود.'); end if;
    v_id := grants.apply(v_person, (p - 'cheque_no' - 'pay_date' - 'amount' - 'exception_note') || jsonb_build_object('staff_verified', true), a);
    perform grants.decide(jsonb_strip_nulls(jsonb_build_object('requestId', v_id, 'approve', true, 'decision_id', nullif(p->>'decision_id',''),
      'amount', nullif(trim(coalesce(p->>'amount','')), ''),
      'exception_note', case when nullif(trim(coalesce(p->>'amount','')), '') is not null then coalesce(nullif(trim(p->>'exception_note'),''), 'موافقة الإدارة') end)), a);
    perform grants.pay(jsonb_strip_nulls(jsonb_build_object('requestId', v_id, 'cheque_no', trim(p->>'cheque_no'), 'date', nullif(p->>'pay_date',''))), a);
    return api.ok(jsonb_build_object('request', api.grant_json(v_id),
      'cheque_id', (select cheque_id from grants.requests where id = v_id)));
  elsif p_action = 'GRT_SET_RATE' then$n$);

select core.patch_function('api.staff_tasks(uuid)'::regprocedure,
$a$    union all select jsonb_build_object('title','🚨 قيود غير متوازنة — راجع فوراً'$a$,
$n$    union all select jsonb_build_object('title','🔒 إقفال الشهر السابق لم يُعمل','count',case when exists (select 1 from finance.entries e
        where e.entry_date >= date_trunc('month', current_date) - interval '1 month' and e.entry_date < date_trunc('month', current_date))
        and not exists (select 1 from finance.periods where year = extract(year from current_date - interval '1 month')::int
          and month = extract(month from current_date - interval '1 month')::int and status = 'مقفولة') then 1 else 0 end,'link','#/periods','level','warn')
      where core.can(uid,'finance.period.close')
    union all select jsonb_build_object('title','🚨 قيود غير متوازنة — راجع فوراً'$n$);

revoke all on all functions in schema api from public, anon, authenticated;
