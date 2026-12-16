-- Reuse the authenticated member's existing dues rows, including all seat and status filters.
select core.patch_function('api.handle_board_me(text,jsonb,uuid,uuid)'::regprocedure,
  $a$'بدل جلسات' category, ma.rate amount$a$,
  $b$'بدل جلسات' category, ma.rate amount,
          m.meeting_date as entry_date, 'attendance'::text as entry_type,
          'اجتماع رقم ' || m.meeting_no as description, null::text as basis$b$);
select core.patch_function('api.handle_board_me(text,jsonb,uuid,uuid)'::regprocedure,
  $a$extract(year from l.benefit_date)::int, l.category, l.amount$a$,
  $b$extract(year from l.benefit_date)::int, l.category, l.amount,
          l.benefit_date, case l.category when 'بدل انتقال' then 'transport' else 'hospitality' end,
          coalesce(nullif(l.notes,''),l.category), l.basis$b$);
-- Attach each item only once, to its year. The UI combines years for the all-time view.
select core.patch_function('api.handle_board_me(text,jsonb,uuid,uuid)'::regprocedure,
  $a$coalesce(sum(amount),0) as total
        from entries group by rollup(y)$a$,
  $b$coalesce(sum(amount),0) as total,
          case when grouping(y) = 0 then jsonb_agg(jsonb_build_object(
            'type',entry_type,'date',entry_date,'amount',amount,'description',description,'basis',basis
          ) order by entry_date desc,description,amount) end as details
        from entries group by rollup(y)$b$);
revoke all on function api.handle_board_me(text,jsonb,uuid,uuid) from public, anon, authenticated;
