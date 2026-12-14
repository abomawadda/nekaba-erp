-- 232: الملخص الأسبوعي للإدارة: إشعار كل أحد للمدير وأمين الصندوق فقط بأرقام آخر 7 أيام.
create or replace function core.weekly_digest(p_notify boolean default true) returns jsonb
language plpgsql set search_path to 'core','public','pg_temp' as $$
declare
  d0 timestamptz := now() - interval '7 days';
  v jsonb; msg text; r record; n int := 0;
begin
  v := jsonb_build_object(
    'bookings', (select count(*) from activities.bookings where created_at >= d0 and status <> 'ملغى'),
    'cancelled', (select count(*) from activities.bookings where created_at >= d0 and status = 'ملغى'),
    'receipts', (select count(*) from treasury.receipts where created_at >= d0),
    'receiptsSum', (select coalesce(sum(amount),0) from treasury.receipts where created_at >= d0),
    'ratings', (select count(*) from activities.feedback where created_at >= d0),
    'ratingAvg', (select round(avg(rating),1) from activities.feedback where created_at >= d0),
    'pendingChanges', (select count(*) from core.change_requests where status not in ('معتمد','مرفوض','ملغى')),
    'pendingGrants', (select count(*) from grants.requests where status not in ('مرفوض','مصروف','ملغى')),
    'pendingPayments', (select count(*) from treasury.payment_requests where status not in ('مصروف','مرفوض','ملغى')),
    'integrityOk', (select ok from finance.integrity_runs order by run_at desc limit 1));
  msg := format('حجوزات جديدة %s (إلغاء %s) · إيصالات %s بقيمة %s ج.م · تقييمات %s%s · بانتظار القرار: تعديلات %s، منح %s، طلبات صرف %s · سلامة الدفاتر: %s',
    v->>'bookings', v->>'cancelled', v->>'receipts', to_char((v->>'receiptsSum')::numeric, 'FM999,999,990.00'),
    v->>'ratings', coalesce(' (متوسط ' || (v->>'ratingAvg') || '★)', ''),
    v->>'pendingChanges', v->>'pendingGrants', v->>'pendingPayments',
    case when (v->>'integrityOk')::boolean then 'سليمة ✅' when (v->>'integrityOk')::boolean is false then 'بها مشكلة ⚠️' else 'لم تُفحص' end);
  if p_notify then
    for r in select distinct u.person_id from core.user_roles ur join core.users u on u.id = ur.user_id
             where u.active and u.person_id is not null and ur.role in ('SYS_ADMIN','TREASURER')
               and (ur.expires_at is null or ur.expires_at > now()) loop
      perform core.notify(r.person_id, 'تقارير', '📊 الملخص الأسبوعي', msg, '#/dash');
      n := n + 1;
    end loop;
  end if;
  return v || jsonb_build_object('message', msg, 'sent', n);
end $$;
revoke all on all functions in schema core from public, anon, authenticated;
select cron.unschedule('weekly-digest') where exists (select 1 from cron.job where jobname = 'weekly-digest');
select cron.schedule('weekly-digest', '43 5 * * 0', $c$select core.weekly_digest(true)$c$);
