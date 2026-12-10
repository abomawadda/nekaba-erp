-- 191: إشعار واحد فقط عند البت في طلب تعديل البيانات (كان مُشغّلان يرسلان إشعارين لنفس الحدث:
--      change_notify «طلب تعديل بياناتك اتعتمد ✓» وnotify_decision «✅ اعتُمد طلب تعديل بياناتك»).
--      يبقى notify_decision (يميّز طلبات أفراد الأسرة)، ورابطه يصبح #/profile أو #/family بدل #/me غير الموجود.
alter table core.change_requests disable trigger change_notify;   -- تعطيل بدل الحذف (قابل للرجوع)

select core.patch_function('core.trg_notify_change_request()'::regprocedure,
$a$      '#/me');$a$,
$n$      case when new.entity = 'family' then '#/family' else '#/profile' end);$n$);

revoke all on all functions in schema core from public, anon, authenticated;
