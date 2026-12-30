-- 276: رحلات العمرة — «انتهى الحجز» حالة صريحة تختلف عن «لم يُفتح بعد»، والمقدم اختياري حتى تحدده الجهة المنظمة (30 ديسمبر، بطلب المستخدم)
-- لا أثر مالي: العمرة والحج خارج دفاتر النقابة (قرار 20 ديسمبر، migration 270).
alter table activities.dev_offers add column pj_ended_at timestamptz;
alter table activities.pj_bookings alter column pct drop not null;

select core.patch_function('api.pj_action(text,jsonb,uuid,uuid)'::regprocedure,
$a$update activities.dev_offers set pj_open=op='open',$a$,
$b$update activities.dev_offers set pj_open=op='open',
     pj_ended_at=case when op='close' then now() when op='archive' then coalesce(pj_ended_at,now()) when op in ('open','publish') then null else pj_ended_at end,$b$);

-- حجز بلا مقدم محدد: يعرض نسبة الرحلة فور تحديدها، وتثبت على الحجز عند تأكيده
select core.patch_function('api.pj_action(text,jsonb,uuid,uuid)'::regprocedure,
$a$'title',t.title,'name',m.full_name,$a$,
$b$'pct',coalesce(j.pct,(t.notes::jsonb->>'pct')::numeric),'title',t.title,'name',m.full_name,$b$);
select core.patch_function('api.pj_action(text,jsonb,uuid,uuid)'::regprocedure,
$a$update activities.pj_bookings set state=op,actor=uid,$a$,
$b$update activities.pj_bookings set state=op,pct=case when op='مؤكد' then coalesce(pct,(cfg->>'pct')::numeric) else pct end,actor=uid,$b$);

revoke all on all functions in schema api from public,anon,authenticated;
