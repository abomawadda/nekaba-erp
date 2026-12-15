-- 243: تذكير يومي (7:13 ص) لأصحاب الأدوار المطلوب لها التحقق بخطوتين ولم يفعّلوه، حتى أسبوع بعد المهلة
create or replace function core.mfa_remind() returns int language plpgsql security definer set search_path to 'core','public' as $$
declare u record; n int := 0; d int;
begin
  if now() >= core.mfa_deadline() + interval '7 days' then return 0; end if;
  d := greatest(0, ceil(extract(epoch from core.mfa_deadline() - now()) / 86400)::int);
  for u in select x.id from core.users x where x.active and not coalesce(x.totp_enabled,false) and core.mfa_needed(x.id) loop
    perform core.notify_user(u.id, 'security',
      case when d > 0 then '🔐 فعّل التحقق بخطوتين — باقي ' || case when d = 1 then 'يوم واحد' when d = 2 then 'يومان' when d <= 10 then d || ' أيام' else d || ' يوماً' end else '⛔ صلاحياتك موقوفة حتى تفعيل التحقق بخطوتين' end,
      'من «حسابي ← الأمان» امسح الرمز بتطبيق Google Authenticator واكتب الرقم. بعد المهلة تتوقف صلاحياتك الإدارية/المالية (تبقى عضواً) حتى التفعيل. وللمساعدة: مدير المنظومة يقدر يربطه لك حضورياً بـ QR.',
      '#/account');
    n := n + 1;
  end loop;
  return n;
end $$;
revoke all on all functions in schema core from public, anon, authenticated;
select cron.unschedule('mfa-remind-daily') where exists (select 1 from cron.job where jobname='mfa-remind-daily');
select cron.schedule('mfa-remind-daily', '13 7 * * *', 'select core.mfa_remind()');
