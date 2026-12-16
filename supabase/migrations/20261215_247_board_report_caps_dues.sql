-- 247: تقرير المجلس الشهري — موقف سقوف قرارات المجلس (المعتمد/المنصرف/المتبقي) + مستحقات الأعضاء على الحجوزات + شيكات بلا قرار
select core.patch_function('api.board_month(date)'::regprocedure,
  $a$'devices', jsonb_build_object($a$,
  $a$'caps', jsonb_build_object(
      'items', coalesce((select jsonb_agg(jsonb_build_object('no', d.decision_no, 'text', left(d.text, 140), 'date', mt.meeting_date, 'cap', d.amount,
            'spent', sp.amt, 'monthSpent', sp.mamt, 'left', d.amount - sp.amt) order by mt.meeting_date desc)
          from governance.decisions d join governance.meetings mt on mt.id = d.meeting_id
          cross join lateral (select coalesce(sum(c.amount) filter (where c.issue_date <= m.d2), 0) amt,
                                     coalesce(sum(c.amount) filter (where c.issue_date between m.d1 and m.d2), 0) mamt
                              from treasury.cheques c where c.decision_id = d.id and c.status <> 'ملغى') sp
          where coalesce(d.amount, 0) > 0 and mt.meeting_date <= m.d2), '[]'),
      'unlinked', (select count(*) from treasury.cheques c where c.decision_id is null and c.status <> 'ملغى' and c.issue_date between m.d1 and m.d2),
      'unlinkedAmount', (select coalesce(sum(amount), 0) from treasury.cheques c where c.decision_id is null and c.status <> 'ملغى' and c.issue_date between m.d1 and m.d2)),
    'dues', (select jsonb_build_object('amount', coalesce(sum(r), 0), 'people', count(distinct person_id), 'bookings', count(*))
          from (select k.person_id, k.total - k.paid - coalesce(k.direct_paid, 0) r from activities.bookings k
                where k.status <> 'ملغى' and k.created_at::date <= m.d2 and k.total - k.paid - coalesce(k.direct_paid, 0) > 0) q),
    'devices', jsonb_build_object($a$);
revoke all on all functions in schema api from public, anon, authenticated;
