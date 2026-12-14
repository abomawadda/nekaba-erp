-- 231: فحص الوصول الأسبوعي: ينبّه المدير (core.notify_admins) إن كانت مراجعة الصلاحيات مستحقة (>90 يوماً)
-- أو وُجد مستخدم بدور حساس لم يدخل منذ 60 يوماً، أو تكليف مؤقت ينتهي خلال 7 أيام.
create or replace function core.access_review_check(p_notify boolean default true) returns jsonb
language plpgsql set search_path to 'core','public','pg_temp' as $$
declare
  v_last timestamptz := (select max(at) from core.access_reviews);
  v_due boolean := v_last is null or v_last < now() - interval '90 days';
  v_dormant text; v_expiring text; v_parts text[] := '{}';
begin
  select string_agg(distinct u.username || ' (' || ur.role || ')', '، ') into v_dormant
  from core.user_roles ur join core.users u on u.id = ur.user_id
  where u.active and ur.role not in ('MEMBER','NON_MEMBER','FORMER_MEMBER')
    and (ur.expires_at is null or ur.expires_at > now())
    and not exists (select 1 from core.login_log l where l.user_id = u.id and l.ok and l.at > now() - interval '60 days');
  select string_agg(u.username || ' (' || ur.role || ' حتى ' || to_char(ur.expires_at at time zone 'Africa/Cairo', 'YYYY-MM-DD') || ')', '، ') into v_expiring
  from core.user_roles ur join core.users u on u.id = ur.user_id
  where u.active and ur.expires_at between now() and now() + interval '7 days';

  if v_due then v_parts := v_parts || ('مراجعة الصلاحيات مستحقة' || coalesce(' (آخرها ' || to_char(v_last, 'YYYY-MM-DD') || ')', ' (لم تُسجَّل مراجعة)')); end if;
  if v_dormant is not null then v_parts := v_parts || ('أدوار حساسة بلا دخول منذ 60 يوماً: ' || v_dormant); end if;
  if v_expiring is not null then v_parts := v_parts || ('تكليفات تنتهي خلال 7 أيام: ' || v_expiring); end if;

  if p_notify and cardinality(v_parts) > 0 then
    perform core.notify_admins('🛡️ فحص الوصول الأسبوعي', array_to_string(v_parts, ' — '), '#/users');
  end if;
  return jsonb_build_object('due', v_due, 'lastReview', v_last, 'dormant', v_dormant, 'expiring', v_expiring, 'items', to_jsonb(v_parts));
end $$;
revoke all on all functions in schema core from public, anon, authenticated;
select cron.unschedule('access-review-weekly') where exists (select 1 from cron.job where jobname = 'access-review-weekly');
select cron.schedule('access-review-weekly', '17 6 * * 0', $c$select core.access_review_check(true)$c$);
