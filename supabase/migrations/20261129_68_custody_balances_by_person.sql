-- تصحيح عهدة الـ 5 ج (29 نوفمبر، بطلب المستخدم):
-- قيد-2023-00085 «توريد فائض تسوية 2023-04-11 للبنك» دائن 1103 بـ 5 ج بلا طرف، وهو فائض تسوية شيك 63267463 لمحمود محمد العراقي السيد
-- ⇒ عهدته ظهرت 7,505 و(-5) بلا اسم. صُحّح بقيد تسوية يدوي بتاريخ 2026-11-29 (مدين 1103 بلا طرف / دائن 1103 بالطرف) — القيد الأصلي لا يُعدَّل.
-- + أرصدة العُهد تُجمَّع بالشخص (person_id) لا بنص الاسم، فلا يتكرر الشخص إن سُجّل بعض سطوره بالاسم وبعضها بالرقم.
create or replace view treasury.custody_balances as
 select l.person_id, coalesce(max(p.full_name), max(l.party)) as party, sum(l.debit - l.credit) as balance
 from finance.lines l left join core.persons p on p.id = l.person_id
 where l.account = '1103'
 group by l.person_id, case when l.person_id is null then l.party end
 having sum(l.debit - l.credit) <> 0;
