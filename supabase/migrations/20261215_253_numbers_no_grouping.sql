-- 253: الأرقام في نصوص الخادم بلا فواصل آلاف ولا علامة الجنيه (ج/ج.م)، والمبالغ برقمين عشريين (مثل 1500.00) — بطلب المستخدم 15 ديسمبر
select core.patch_function('activities.close_activity(uuid,text)'::regprocedure,
  $a$'حصة من دعم النشاط (' || round(v_pool, 2) || ' ج ÷ '$a$, $b$'حصة من دعم النشاط (' || to_char(v_pool, 'FM9999999990.00') || ' ÷ '$b$);
select core.patch_function('activities.dvb_reprice(uuid,numeric,integer,numeric,text,text)'::regprocedure,
  $a$to_char(q.price_total,'FM999,999,990') || ' ← ' || to_char(t,'FM999,999,990') || ' ج'$a$, $b$to_char(q.price_total,'FM9999999990.00') || ' ← ' || to_char(t,'FM9999999990.00')$b$);
select core.patch_function('api.handle_finpol(text,jsonb,uuid)'::regprocedure,
  $a$' عضو × ' || v_rate || ' ج × '$a$, $b$' عضو × ' || to_char(v_rate, 'FM9999999990.00') || ' × '$b$);
select core.patch_function('api.handle_finpol(text,jsonb,uuid)'::regprocedure, 'بـ 6 ج للعضو', 'بـ 6.00 للعضو');
select core.patch_function('grants.notify_request()'::regprocedure,
  $a$'المبلغ ' || new.amount || ' ج — بانتظار الصرف'$a$, $b$'المبلغ ' || to_char(new.amount, 'FM9999999990.00') || ' — بانتظار الصرف'$b$);
select core.patch_function('grants.notify_request()'::regprocedure,
  $a$'المبلغ ' || new.amount || ' ج'$a$, $b$'المبلغ ' || to_char(new.amount, 'FM9999999990.00')$b$);
select core.patch_function('activities.notify_summer()'::regprocedure,
  $a$' — ادفع ' || new.total || ' ج قبل '$a$, $b$' — ادفع ' || to_char(new.total, 'FM9999999990.00') || ' قبل '$b$);
select core.patch_function('activities.trip_eve_remind()'::regprocedure,
  $a$trim(to_char(v_rest, 'FM999G999D00')) || ' ج — برجاء$a$, $b$to_char(v_rest, 'FM9999999990.00') || ' — برجاء$b$);
select core.patch_function('core.weekly_digest(boolean)'::regprocedure, 'بقيمة %s ج.م ·', 'بقيمة %s ·');
select core.patch_function('core.weekly_digest(boolean)'::regprocedure, $a$'FM999,999,990.00'$a$, $b$'FM9999999990.00'$b$);
-- الدوال المعدّلة بـ patch_function تُعاد إنشاؤها: إعادة سحب الصلاحيات العامة
revoke all on all functions in schema activities from public, anon, authenticated;
revoke all on all functions in schema api from public, anon, authenticated;
revoke all on all functions in schema grants from public, anon, authenticated;
revoke all on all functions in schema core from public, anon, authenticated;
