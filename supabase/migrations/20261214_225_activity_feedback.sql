-- 225: تقييم الأنشطة بعد انتهائها (نجوم 1–5 + تعليق اختياري)
-- المشارك فقط (حجز مؤكد/منتهٍ)، من يوم النشاط حتى 30 يوماً بعد نهايته، تقييم واحد يُعدَّل.
-- الإدارة (activities.manage) ترى المتوسط والتوزيع والتعليقات بلا أسماء. إشعار للمشاركين عند إغلاق النشاط.

create table if not exists activities.feedback (
  activity_id uuid not null references activities.activities(id) on delete cascade,
  person_id   uuid not null references core.persons(id) on delete cascade,
  rating      smallint not null check (rating between 1 and 5),
  comment     text check (char_length(comment) <= 500),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  primary key (activity_id, person_id)
);
revoke all on activities.feedback from anon, authenticated;

-- هل يحق للعضو التقييم الآن؟
create or replace function activities.feedback_open(p_act uuid, p_person uuid) returns boolean
language sql stable set search_path to '' as $$
  select exists (select 1 from activities.bookings b join activities.activities a on a.id = b.activity_id
                 where b.activity_id = p_act and b.person_id = p_person and b.status in ('مؤكد','منتهٍ')
                   and a.books_term is null and a.status <> 'ملغى'
                   and current_date between a.start_date and coalesce(a.end_date, a.start_date) + 30)
$$;

create or replace function api.act_feedback(p_action text, p jsonb, uid uuid, pid uuid) returns jsonb
language plpgsql security definer set search_path to '' as $$
declare v_act uuid := (nullif(p->>'activityId',''))::uuid; v_r int; v_c text; res jsonb;
begin
  if v_act is null then return api.err('النشاط غير محدد.'); end if;
  if p_action = 'ACT_FEEDBACK' then
    if pid is null or not activities.feedback_open(v_act, pid) then
      return api.err('التقييم متاح للمشاركين فقط، من يوم النشاط وحتى 30 يوماً بعده.');
    end if;
    v_r := (nullif(p->>'rating',''))::int;
    if v_r is null or v_r not between 1 and 5 then return api.err('اختر من نجمة إلى 5 نجوم.'); end if;
    v_c := nullif(btrim(coalesce(p->>'comment','')), '');
    if char_length(v_c) > 500 then return api.err('التعليق أطول من 500 حرف.'); end if;
    insert into activities.feedback(activity_id, person_id, rating, comment) values (v_act, pid, v_r, v_c)
      on conflict (activity_id, person_id) do update set rating = excluded.rating, comment = excluded.comment, updated_at = now();
  end if;
  -- ACT_FEEDBACK_GET (ويُعاد بعد الحفظ)
  res := jsonb_build_object(
    'canRate', pid is not null and activities.feedback_open(v_act, pid),
    'mine', (select jsonb_build_object('rating', f.rating, 'comment', f.comment) from activities.feedback f
             where f.activity_id = v_act and f.person_id = pid));
  if core.can(uid, 'activities.manage') then
    res := res || jsonb_build_object('summary', (
      select jsonb_build_object('count', count(*), 'avg', round(avg(rating)::numeric, 1),
               'dist', jsonb_build_array(count(*) filter (where rating = 1), count(*) filter (where rating = 2),
                       count(*) filter (where rating = 3), count(*) filter (where rating = 4), count(*) filter (where rating = 5)),
               'participants', (select count(distinct b.person_id) from activities.bookings b
                                where b.activity_id = v_act and b.status in ('مؤكد','منتهٍ')),
               'comments', coalesce((select jsonb_agg(jsonb_build_object('rating', f2.rating, 'comment', f2.comment, 'at', f2.updated_at) order by f2.updated_at desc)
                                     from activities.feedback f2 where f2.activity_id = v_act and f2.comment is not null), '[]'))
      from activities.feedback f where f.activity_id = v_act));
  end if;
  return api.ok(res);
end $$;
revoke all on all functions in schema api from public, anon, authenticated;
revoke all on all functions in schema activities from public, anon, authenticated;

-- التقييم مسموح حتى بعد إغلاق النشاط نهائياً (لا يعدّل النشاط نفسه)
select core.patch_function('api.handle_activities(text,jsonb,uuid,uuid)'::regprocedure,
  $a$if p_action not in ('ACT_LIST','ACT_GET','ACT_MY_BOOKINGS','ACT_BOOKINGS') and$a$,
  $n$if p_action not in ('ACT_LIST','ACT_GET','ACT_MY_BOOKINGS','ACT_BOOKINGS','ACT_FEEDBACK','ACT_FEEDBACK_GET') and$n$);
select core.patch_function('api.handle_activities(text,jsonb,uuid,uuid)'::regprocedure,
  $a$  elsif p_action = 'ACT_MY_BOOKINGS' then$a$,
  $n$  elsif p_action in ('ACT_FEEDBACK','ACT_FEEDBACK_GET') then
    return api.act_feedback(p_action, p, uid, pid);
  elsif p_action = 'ACT_MY_BOOKINGS' then$n$);

-- إشعار المشاركين عند إنهاء النشاط
select core.patch_function('activities.close_activity(uuid,text)'::regprocedure,
  $a$UPDATE activities.activities SET status = 'انتهى' WHERE id = p_act;$a$,
  $n$UPDATE activities.activities SET status = 'انتهى' WHERE id = p_act;
  PERFORM core.notify(x.person_id, 'رحلة', '⭐ قيّم النشاط', a2.title || ' — رأيك يهمنا ويساعدنا نحسّن الجاي', '#/trip/' || a2.id)
    FROM (SELECT DISTINCT person_id FROM activities.bookings WHERE activity_id = p_act AND status IN ('مؤكد','منتهٍ')) x,
         activities.activities a2
   WHERE a2.id = p_act AND a2.books_term IS NULL;$n$);
