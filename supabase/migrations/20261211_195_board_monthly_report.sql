-- 195: تقرير المجلس الشهري التلقائي: لقطة لكل شهر (الإيرادات والمصروفات، المزايا، الأنشطة والحجوزات، الأجهزة، المنح،
-- الطلبات المتأخرة، حركة العضوية) تُولَّد آلياً أول كل شهر للشهر السابق ويصل إشعار لأعضاء المجلس الحاليين،
-- (طُبّقت كأجزاء 195a–d.) ويطبعها المجلس PDF من «التقرير الشهري». يمكن توليد أي شهر عند الطلب (الشهر الجاري يُحسب حياً ولا يُحفظ).
create table if not exists core.board_reports (
  month date primary key,             -- أول يوم في الشهر
  data jsonb not null,
  generated_at timestamptz not null default now(),
  generated_by uuid);
alter table core.board_reports enable row level security;
revoke all on core.board_reports from public, anon, authenticated;

create or replace function api.board_month(p_month date) returns jsonb
language sql stable security definer set search_path = core, finance, activities, benefits, grants, treasury, public, pg_temp as $$
  with m as (select date_trunc('month', p_month)::date d1, (date_trunc('month', p_month) + interval '1 month - 1 day')::date d2,
                    (date_trunc('month', p_month) - interval '1 month')::date p1, (date_trunc('month', p_month) - interval '1 day')::date p2),
  fl as (select l.*, e.entry_date, ac.type, ac.name from finance.lines l join finance.entries e on e.id = l.entry_id join finance.accounts ac on ac.code = l.account
         where finance.entry_is_effective(e.id))
  select jsonb_build_object(
    'month', to_char(m.d1, 'YYYY-MM'), 'from', m.d1, 'to', m.d2, 'generatedAt', now(),
    'finance', jsonb_build_object(
      'revenue', (select coalesce(sum(credit - debit), 0) from fl where type = 'إيرادات' and entry_date between m.d1 and m.d2),
      'expense', (select coalesce(sum(debit - credit), 0) from fl where type = 'مصروفات' and entry_date between m.d1 and m.d2),
      'prevRevenue', (select coalesce(sum(credit - debit), 0) from fl where type = 'إيرادات' and entry_date between m.p1 and m.p2),
      'prevExpense', (select coalesce(sum(debit - credit), 0) from fl where type = 'مصروفات' and entry_date between m.p1 and m.p2),
      'byAccount', coalesce((select jsonb_agg(jsonb_build_object('code', account, 'name', name, 'type', type, 'amount', amt) order by type, abs(amt) desc)
          from (select account, name, type, sum(case when type = 'إيرادات' then credit - debit else debit - credit end) amt from fl
                where type in ('إيرادات','مصروفات') and entry_date between m.d1 and m.d2 group by 1,2,3 having sum(debit - credit) <> 0) q), '[]'),
      'bank', (select coalesce(sum(debit - credit), 0) from fl where account = '1102' and entry_date <= m.d2),
      'cash', (select coalesce(sum(debit - credit), 0) from fl where account = '1101' and entry_date <= m.d2),
      'custody', (select coalesce(sum(debit - credit), 0) from fl where account = '1103' and entry_date <= m.d2),
      'entries', (select count(*) from finance.entries e where e.entry_date between m.d1 and m.d2)),
    'benefits', jsonb_build_object(
      'total', (select coalesce(sum(amount), 0) from benefits.ledger where status = 'فعّالة' and benefit_date between m.d1 and m.d2),
      'people', (select count(distinct person_id) from benefits.ledger where status = 'فعّالة' and benefit_date between m.d1 and m.d2),
      'prevTotal', (select coalesce(sum(amount), 0) from benefits.ledger where status = 'فعّالة' and benefit_date between m.p1 and m.p2),
      'byCategory', coalesce((select jsonb_agg(jsonb_build_object('category', category, 'total', t, 'people', n) order by t desc)
          from (select category, sum(amount) t, count(distinct person_id) n from benefits.ledger where status = 'فعّالة' and benefit_date between m.d1 and m.d2 group by 1) q), '[]')),
    'activities', jsonb_build_object(
      'list', coalesce((select jsonb_agg(jsonb_build_object('title', a.title, 'code', a.code, 'date', a.start_date, 'status', a.status,
            'people', (select count(*) from activities.booking_people bp join activities.bookings b on b.id = bp.booking_id where b.activity_id = a.id and b.status in ('مؤكد','منتهٍ','بانتظار السداد')),
            'present', (select count(*) from activities.booking_people bp join activities.bookings b on b.id = bp.booking_id where b.activity_id = a.id and bp.attended)) order by a.start_date)
          from activities.activities a where a.start_date between m.d1 and m.d2 and a.status not in ('ملغى','مسودة')), '[]'),
      'newBookings', (select count(*) from activities.bookings where created_at::date between m.d1 and m.d2),
      'cancelled', (select count(*) from activities.bookings where status = 'ملغى' and created_at::date between m.d1 and m.d2)),
    'devices', jsonb_build_object(
      'requests', (select count(*) from activities.dvb_requests where requested_at::date between m.d1 and m.d2),
      'delivered', (select count(*) from activities.dvb_requests where delivered_at::date between m.d1 and m.d2),
      'cancelled', (select count(*) from activities.dvb_requests where cancelled_at::date between m.d1 and m.d2)),
    'grants', jsonb_build_object(
      'submitted', (select count(*) from grants.requests where created_at::date between m.d1 and m.d2),
      'paid', (select count(*) from grants.requests g where g.status = 'مصروف' and coalesce((select c.issue_date from treasury.cheques c where c.id = g.cheque_id), g.created_at::date) between m.d1 and m.d2),
      'paidAmount', (select coalesce(sum(amount), 0) from grants.requests g where g.status = 'مصروف' and coalesce((select c.issue_date from treasury.cheques c where c.id = g.cheque_id), g.created_at::date) between m.d1 and m.d2),
      'rejected', (select count(*) from grants.requests where status = 'مرفوض' and created_at::date between m.d1 and m.d2)),
    'members', jsonb_build_object(
      'new', (select count(*) from core.persons where hire_date between m.d1 and m.d2),
      'retired', (select count(*) from core.persons where retirement_date between m.d1 and m.d2),
      'tickets', (select count(*) from core.member_tickets where created_at::date between m.d1 and m.d2)),
    -- المتأخر كما في نهاية الشهر (أو الآن للشهر الجاري)
    'late', jsonb_build_array(
      jsonb_build_object('k', 'منح لم يُبت فيها أكثر من 7 أيام', 'n', (select count(*) from grants.requests where status in ('مقدَّم','ناقص مستندات','مستوفى','معتمد') and created_at < least(m.d2 + 1, now()) - interval '7 days')),
      jsonb_build_object('k', 'طلبات أجهزة مفتوحة أكثر من 3 أيام', 'n', (select count(*) from activities.dvb_requests where status not in ('مستلم','ملغى') and requested_at < least(m.d2 + 1, now()) - interval '3 days')),
      jsonb_build_object('k', 'طلبات صرف لم تُصرف أكثر من 7 أيام', 'n', (select count(*) from treasury.payment_requests where status not in ('مصروف','مرفوض','ملغى') and created_at < least(m.d2 + 1, now()) - interval '7 days')),
      jsonb_build_object('k', 'طلبات تعديل بيانات معلّقة أكثر من 7 أيام', 'n', (select count(*) from core.change_requests where status = 'معلّق' and created_at < least(m.d2 + 1, now()) - interval '7 days')),
      jsonb_build_object('k', 'شكاوى ومقترحات بلا رد أكثر من 7 أيام', 'n', (select count(*) from core.member_tickets where replied_at is null and created_at < least(m.d2 + 1, now()) - interval '7 days'))))
  from m
$$;

create or replace function core.board_report_monthly() returns void
language plpgsql security definer set search_path = core, public, pg_temp as $$
declare v_m date := (date_trunc('month', (now() at time zone 'Africa/Cairo')) - interval '1 month')::date; v_lbl text;
begin
  insert into core.board_reports(month, data) values (v_m, api.board_month(v_m))
  on conflict (month) do update set data = excluded.data, generated_at = now(), generated_by = null;
  v_lbl := to_char(v_m, 'YYYY/MM');
  insert into core.notifications(person_id, kind, title, body, link)
  select distinct s.person_id, 'تقرير', '📊 تقرير المجلس الشهري ' || v_lbl,
         'التقرير الشهري جاهز: الإيرادات والمصروفات والمزايا والأنشطة والطلبات المتأخرة — اطبعه PDF من التطبيق.', '#/boardreport/' || to_char(v_m, 'YYYY-MM')
  from governance.board_seats s where s.to_date is null and s.person_id is not null;
end $$;

select core.patch_function('api.handle_reports(text,jsonb,uuid)'::regprocedure,
$a$  if p_action = 'REP_MEMBERS' then$a$,
$a$  if p_action in ('REP_BOARD_MONTH','REP_BOARD_MONTHS') then
    -- المجلس: صلاحيات التقارير/المالية/الحوكمة أو عضو مجلس حالي (حتى لو يدخل بتطبيق العضو)
    if not (core.can(uid,'reports.view') or core.can(uid,'finance.view') or core.can(uid,'governance.view')
            or exists (select 1 from core.users u join governance.board_seats s on s.person_id = u.person_id and s.to_date is null where u.id = uid)) then
      return api.err('التقرير الشهري لأعضاء المجلس فقط.');
    end if;
    if p_action = 'REP_BOARD_MONTHS' then
      return api.ok(jsonb_build_object('items', coalesce((select jsonb_agg(jsonb_build_object('month', to_char(month, 'YYYY-MM'), 'generatedAt', generated_at) order by month desc) from core.board_reports), '[]')));
    end if;
    declare v_m date := date_trunc('month', coalesce(nullif(p->>'month', '') || '-01', to_char(now() at time zone 'Africa/Cairo', 'YYYY-MM-01'))::date)::date; v_d jsonb;
    begin
      if v_m > (now() at time zone 'Africa/Cairo')::date then return api.err('الشهر في المستقبل.'); end if;
      if v_m < date_trunc('month', (now() at time zone 'Africa/Cairo'))::date and not coalesce((p->>'refresh')::boolean, false) then
        select data into v_d from core.board_reports where month = v_m;
      end if;
      if v_d is null then
        v_d := api.board_month(v_m);
        if v_m < date_trunc('month', (now() at time zone 'Africa/Cairo'))::date then
          insert into core.board_reports(month, data, generated_by) values (v_m, v_d, uid)
          on conflict (month) do update set data = excluded.data, generated_at = now(), generated_by = uid;
        end if;
      end if;
      return api.ok(jsonb_build_object('report', v_d, 'live', v_m >= date_trunc('month', (now() at time zone 'Africa/Cairo'))::date));
    end;
  end if;
  if p_action = 'REP_MEMBERS' then$a$);

-- أول كل شهر 7 ص القاهرة (5 UTC)
select cron.unschedule(jobid) from cron.job where jobname = 'board-monthly-report';
select cron.schedule('board-monthly-report', '0 5 1 * *', $c$select core.board_report_monthly()$c$);

revoke all on function core.board_report_monthly() from public, anon, authenticated;
revoke all on all functions in schema api from public, anon, authenticated;
