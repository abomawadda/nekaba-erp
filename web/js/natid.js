// استنتاج البيانات من الرقم القومي المصري في المتصفح (للعرض الفوري فقط — الحفظ يعتمد حساب الخادم core.natid_info)
(function () {
  const GOV = { '01': 'القاهرة', '02': 'الإسكندرية', '03': 'بورسعيد', '04': 'السويس', '11': 'دمياط', '12': 'الدقهلية', '13': 'الشرقية',
    '14': 'القليوبية', '15': 'كفر الشيخ', '16': 'الغربية', '17': 'المنوفية', '18': 'البحيرة', '19': 'الإسماعيلية', '21': 'الجيزة',
    '22': 'بني سويف', '23': 'الفيوم', '24': 'المنيا', '25': 'أسيوط', '26': 'سوهاج', '27': 'قنا', '28': 'أسوان', '29': 'الأقصر',
    '31': 'البحر الأحمر', '32': 'الوادي الجديد', '33': 'مطروح', '34': 'شمال سيناء', '35': 'جنوب سيناء', '88': 'خارج الجمهورية' };
  const bad = e => ({ valid: false, error: e });
  window.natidInfo = function (raw) {
    const d = String(raw || '').replace(/[٠-٩]/g, c => '٠١٢٣٤٥٦٧٨٩'.indexOf(c)).replace(/\D/g, '');
    if (d.length !== 14) return bad('الرقم القومي 14 رقماً.');
    const cent = d[0] === '2' ? 1900 : d[0] === '3' ? 2000 : 0;
    if (!cent) return bad('أول رقم في الرقم القومي يكون 2 أو 3.');
    const y = cent + +d.slice(1, 3), m = +d.slice(3, 5), dd = +d.slice(5, 7), dt = new Date(Date.UTC(y, m - 1, dd));
    if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== dd) return bad('تاريخ الميلاد داخل الرقم القومي غير صحيح.');
    const now = new Date(); if (dt > now) return bad('تاريخ الميلاد داخل الرقم القومي في المستقبل.');
    const gov = GOV[d.slice(7, 9)]; if (!gov) return bad('كود المحافظة داخل الرقم القومي غير معروف.');
    let age = now.getFullYear() - y; if (now.getMonth() + 1 < m || (now.getMonth() + 1 === m && now.getDate() < dd)) age--;
    return { valid: true, nid: d, birthDate: dt.toISOString().slice(0, 10), age, gender: +d[12] % 2 ? 'ذكر' : 'أنثى', govCode: d.slice(7, 9), govName: gov };
  };
})();
