-- نقابتي تقرأ حالة الطرد من جدول المرحلة فقط. لا كتابة في منصة الكتب.
create table if not exists activities.books_parcel_notices (
  person_id uuid not null references core.persons(id) on delete cascade,
  phase_id text not null,
  packed_at text not null,
  notified_at timestamptz not null default now(),
  primary key(person_id,phase_id,packed_at)
);
alter table activities.books_parcel_notices enable row level security;
revoke all on activities.books_parcel_notices from public, anon, authenticated;

create or replace function activities.books_notify_packed() returns integer
language plpgsql security definer set search_path='pg_catalog','pg_temp' as $$
declare schedules jsonb; r record; sent integer:=0;
begin
  begin
    select (data->>'Setting_Value')::jsonb into schedules
      from books.records where tbl='01_Settings' and data->>'Setting_Key'='PICKUP_SCHEDULE';
  exception when invalid_text_representation then return 0;
  end;
  if schedules->>'version' is distinct from '2' or jsonb_typeof(schedules->'phases') is distinct from 'object' then return 0; end if;

  for r in
    with linked as (
      select a.id, a.books_term, x->>'id' phase_id, x->>'name' phase_name
      from activities.activities a cross join lateral jsonb_array_elements(activities.books_phases(a.books_term)) x
      where a.books_term is not null and a.status not in ('ملغى','انتهى')
        and x->>'status' not in ('Archived','Completed','Draft','Cancelled')
    ), ready as (
      select l.id,l.phase_id,l.phase_name,p.id person_id,k.value packed_at
      from linked l
      cross join lateral jsonb_each_text(schedules->'phases'->l.phase_id->'packed') k
      join core.persons p on p.job_id=k.key
      where nullif(k.value,'') is not null and k.key<>''
        and not exists(select 1 from core.persons other where other.job_id=k.key and other.id<>p.id)
        and exists(select 1 from activities.books_lines(l.books_term) i
          where i.phase=l.phase_id and i.emp=k.key and i.st<>'Carried_Forward' and i.alloc>i.deliv)
        and not exists(select 1 from activities.books_parcel_notices n
          where n.person_id=p.id and n.phase_id=l.phase_id and n.packed_at=k.value)
    )
    select * from ready order by phase_id,person_id,id limit 250
  loop
    insert into activities.books_parcel_notices(person_id,phase_id,packed_at)
    values(r.person_id,r.phase_id,r.packed_at) on conflict do nothing;
    if found then
      perform core.notify(r.person_id,'كتب','طرد كتبك جاهز للاستلام',
        coalesce(r.phase_name,'مبادرة الكتب') || ' · افتح منصة الكتب لمراجعة موعدك والمبلغ المطلوب قبل الاستلام.',
        '#/trip/' || r.id);
      sent:=sent+1;
    end if;
  end loop;
  return sent;
end $$;
revoke all on function activities.books_notify_packed() from public, anon, authenticated;
select cron.schedule('books-personal-pickup','*/5 * * * *','select activities.books_notify_packed()')
where not exists(select 1 from cron.job where jobname='books-personal-pickup');
