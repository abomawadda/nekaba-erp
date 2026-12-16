-- Keep allowances for older clients. Aggregate exact amounts before display rounding.
select core.patch_function('api.handle_board_me(text,jsonb,uuid,uuid)'::regprocedure,
  $old$'allowances', coalesce((select jsonb_agg$old$,
  $new$'duesByYear', (
      with entries as (
        select extract(year from m.meeting_date)::int y, 'بدل جلسات' category, ma.rate amount
        from governance.attendance a
        join governance.meetings m on m.id = a.meeting_id
        join governance.meeting_allowances ma on ma.meeting_id = m.id
        where a.person_id = pid and a.status = 'حاضر' and m.status = 'منعقد'
        union all
        select extract(year from l.benefit_date)::int, l.category, l.amount
        from benefits.ledger l
        where l.person_id = pid and l.status = 'فعّالة'
          and l.category in ('بدل انتقال','بدل ضيافة')
          and exists (select 1 from governance.board_seats bs
                      where bs.person_id = pid and bs.from_date <= l.benefit_date
                        and (bs.to_date is null or bs.to_date >= l.benefit_date))
      ), totals as (
        select y as year, count(*) filter (where category = 'بدل جلسات') as sessions,
          coalesce(sum(amount) filter (where category = 'بدل جلسات'),0) as attendance,
          coalesce(sum(amount) filter (where category = 'بدل انتقال'),0) as transport,
          coalesce(sum(amount) filter (where category = 'بدل ضيافة'),0) as hospitality,
          coalesce(sum(amount),0) as total
        from entries group by rollup(y)
      )
      select jsonb_agg(to_jsonb(totals) order by year desc nulls first) from totals
    ),
    'allowances', coalesce((select jsonb_agg$new$);
revoke all on all functions in schema api from public, anon, authenticated;

-- Check compatibility with the existing confirmed-session totals.
do $$
declare member_id uuid; result jsonb;
begin
  for member_id in select distinct person_id from governance.board_seats
      where from_date <= (now() at time zone 'Africa/Cairo')::date
        and (to_date is null or to_date >= (now() at time zone 'Africa/Cairo')::date) loop
    result := api.handle_board_me('BOARD_ME','{}',null,member_id);
    if (result #>> '{duesByYear,0,attendance}')::numeric is distinct from
       (select coalesce(sum((x->>'total')::numeric),0) from jsonb_array_elements(result->'allowances') x)
    then raise exception 'Attendance total mismatch'; end if;
  end loop;
end $$;
