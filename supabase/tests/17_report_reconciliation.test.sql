-- مطابقة أرقام التقارير مع المصدر (القيود وسجل المزايا والأعضاء) — قراءة فقط
do $$
declare a uuid := (select id from core.users where username = 'admin'); y int := extract(year from current_date)::int;
  tb jsonb; sm jsonb; bud jsonb; ben jsonb; bena jsonb; mx jsonb; ops jsonb; ga jsonb; v numeric; w numeric;
  bal numeric; fr text := y || '-01-01'; tt text := y || '-12-31';
begin
  tb := api.handle_finance('FIN_TRIAL_BALANCE', jsonb_build_object('from','2000-01-01','to',tt), a);
  select sum((x->>'debit')::numeric), sum((x->>'credit')::numeric) into v, w from jsonb_array_elements(tb->'items') x;
  if abs(v - w) > 0.01 then raise exception 'FAIL ميزان المراجعة غير متوازن % / %', v, w; end if;

  sm := api.handle_finance('FIN_SUMMARY', jsonb_build_object('from',fr,'to',tt), a);
  select sum(debit-credit) into bal from finance.lines where account = '1102';
  if (sm->>'bank')::numeric <> bal then raise exception 'FAIL رصيد البنك في الملخص % ≠ القيود %', sm->>'bank', bal; end if;
  if (sm->>'custody')::numeric <> (select coalesce(sum(debit-credit),0) from finance.lines where account = '1103') then raise exception 'FAIL العُهد'; end if;
  if (select sum((x->>'balance')::numeric) from jsonb_array_elements(sm->'openCustody') x) <> (sm->>'custody')::numeric then raise exception 'FAIL قائمة العُهد ≠ رصيد 1103'; end if;
  select sum(l.credit-l.debit) into v from finance.lines l join finance.entries e on e.id = l.entry_id where l.account like '4%' and e.entry_date between fr::date and tt::date;
  if coalesce((sm->'year'->>'revenue')::numeric,0) <> coalesce(v,0) then raise exception 'FAIL الإيرادات'; end if;

  bud := api.handle_reports('REP_BUDGET', jsonb_build_object('year', y::text), a);
  select sum((x->>'actual')::numeric) into w from jsonb_array_elements(bud->'report'->'items') x where x->>'type' like 'مصروف%';
  select sum(l.debit-l.credit) into v from finance.lines l join finance.entries e on e.id = l.entry_id where l.account like '5%' and e.entry_date between fr::date and tt::date
    and finance.entry_is_effective(e.id);   -- الشيك الملغى وقيد عكسه مستبعدان معاً (يُحسب الإلغاء في سنة الشيك)
  if coalesce(w,0) <> coalesce(v,0) then raise exception 'FAIL الفعلي في الموازنة % ≠ القيود %', w, v; end if;

  ops := api.ops_statement(jsonb_build_object('from',fr,'to',tt,'account','1102'));
  if (ops->>'closing')::numeric <> bal then raise exception 'FAIL كشف العمليات الختامي'; end if;
  select sum((o->>'debit')::numeric), sum((o->>'credit')::numeric) into v, w from jsonb_array_elements(ops->'operations') o;
  if coalesce(v,0) <> (ops->>'total_debit')::numeric or coalesce(w,0) <> (ops->>'total_credit')::numeric then raise exception 'FAIL بنود كشف العمليات ≠ إجمالياته'; end if;

  ben := api.handle_benefits('BEN_REPORT', jsonb_build_object('year', y), a, null);
  if (ben->>'total')::numeric <> (select coalesce(sum(amount),0) from benefits.all_benefits where status = 'فعّالة' and extract(year from benefit_date) = y) then raise exception 'FAIL تقرير المزايا'; end if;
  if (select coalesce(sum((x->>'total')::numeric),0) from jsonb_array_elements(ben->'byCategory') x) <> (ben->>'total')::numeric then raise exception 'FAIL بنود المزايا ≠ الإجمالي'; end if;
  mx := api.ben_matrix('{}'::jsonb, a);
  if (select sum((x->>'total')::numeric) from jsonb_array_elements(mx->'rows') x) <> (select sum(amount) from benefits.all_benefits where status = 'فعّالة') then raise exception 'FAIL كشف الدعم المجمّع'; end if;

  ga := api.handle_reports('REP_MEMBERS', '{"union_org":"النقابة العامة","member_state":"نشط"}'::jsonb, a);
  if (ga->'report'->>'total')::int <> (select count(*) from core.person_current where union_org = 'النقابة العامة' and member_state = 'نشط') then raise exception 'FAIL كشف الجمعية العمومية'; end if;

  raise exception 'ALL_REPORTS_RECONCILED';
end $$;
