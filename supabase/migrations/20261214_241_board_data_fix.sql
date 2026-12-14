-- 241: تصحيح بيانات المجلس (المرحلة 0) بقرارات المستخدم 14 ديسمبر (HANDOFF §107)
-- 1) أصوات المقاعد وترتيبها من سجل المرشحين (المصدر الصحيح: 414… لا 165…) للدورة الجارية.
-- 2) القرار 27/1: موافق 12 ⇒ 11 (عدد الحاضرين).
-- قرارات بلا تعديل: مدة الدورة 2027 (مسجّلة أصلاً حتى 2027-12-31)؛ التصعيد للمقعد الشاغر منذ 2026-02-28 مؤجّل لقرب انتهاء الدورة؛
--   الاجتماع 33 (2026-12-11) لم ينعقد بعد فيبقى «مجدول».
-- كل تعديل يُسجَّل في audit.log بمُشغّلات التدقيق.

update governance.board_seats s set election_votes = c.votes, election_rank = c.rank
  from governance.candidates c
 where c.term_id = s.term_id and c.person_id = s.person_id
   and s.term_id = (select id from governance.terms where status = 'جارية')
   and (s.election_votes is distinct from c.votes or s.election_rank is distinct from c.rank);

update governance.decisions set votes_for = 11
 where decision_no = '27/1' and votes_for = 12 and votes_against = 0 and votes_abstain = 0;
