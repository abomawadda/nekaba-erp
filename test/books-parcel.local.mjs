import {PGlite} from '@electric-sql/pglite'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const db=new PGlite()
const read=f=>readFileSync(new URL('../supabase/migrations/'+f+'.sql',import.meta.url),'utf8')
await db.exec(`create role anon; create role authenticated;
create schema core;create schema activities;create schema books;create schema cron;
create table cron.job(jobname text);
create function cron.schedule(text,text,text) returns integer language sql as $$select 1$$;
create table core.persons(id uuid primary key default gen_random_uuid(),job_id text);
create table core.notifications(person_id uuid,kind text,title text,body text,link text);
create table activities.activities(id uuid default gen_random_uuid(),books_term text,status text);
create table books.records(tbl text,data jsonb,emp_id text);
insert into core.persons(job_id) values ('1'),('2'),('3'),('4'),('4');
insert into activities.activities(books_term,status) values ('A|T','مغلق');
insert into books.records(tbl,data) values
('06_Phases','{"Phase_ID":"P","Academic_Year":"A","Term":"T","Phase_Status":"Delivering"}'),
('07_Reservations_Header','{"Res_ID":"R","Res_Status":"Active"}'),
('01_Settings','{"Setting_Key":"PICKUP_SCHEDULE","Setting_Value":"bad"}');
insert into books.records select '08_Reservations_Items',jsonb_build_object('Res_ID','R','Phase_ID',case when i=3 then 'OTHER' else 'P' end,'Allocated_Qty',1,'Delivered_Qty',case when i=2 then 1 else 0 end),i::text from generate_series(1,4)i;`)
const funcs=read('20261213_221_books_initiative')
await db.exec(funcs.slice(funcs.indexOf('create or replace function activities.bk_num'),funcs.indexOf('create or replace function activities.books_my')))
await db.exec(read('20261122_21_notifications').match(/create or replace function core.notify\([\s\S]*?\$\$;/)[0])
await db.exec(read('20261217_272_books_parcel_notice'))
const run=async n=>assert.equal((await db.query('select activities.books_notify_packed() n')).rows[0].n,n)
const save=async value=>db.query("update books.records set data=jsonb_set(data,'{Setting_Value}',to_jsonb($1::text)) where tbl='01_Settings'",[JSON.stringify(value)])
await run(0)
const packed={1:"time",2:"time",3:"time",4:"time"}
await save({packed});await run(0)
const config={version:2,phases:{P:{packed}}}
await save(config);await run(1);await run(0)
assert.equal((await db.query('select job_id from core.persons join core.notifications on id=person_id')).rows[0].job_id,'1')
packed[1]='new';await save(config);await run(1)
await db.exec("update books.records set data=data||'{\"Delivered_Qty\":1}' where tbl='08_Reservations_Items'")
packed[1]='after';await save(config);await run(0)
console.log('PASS recipient, ambiguous jobs, legacy, other phase, repeated checks, repack, delivered')
await db.close()
