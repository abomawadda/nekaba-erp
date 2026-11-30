// إعداد الربط مع منظومة «رعايتي» للرعاية الطبية — ملف منفصل يُعدَّل وحده عند الربط دون المساس بـ app.js
// enabled: تفعيل الربط · baseUrl: رابط منظومة رعايتي
// mode: 'link' (فتح في نافذة جديدة) · 'iframe' (عرض داخل التطبيق) · 'sso' (تمرير رمز دخول موقّع)
// tokenProvider (لوضع sso فقط): دالة async تعيد رمزاً موقّعاً من خادم المنصة، مثل: ({ call }) => call('MED_SSO_TOKEN').then(r => r.token)
window.REAYATI = {
  enabled: true,
  baseUrl: 'https://reayati-we.vercel.app',   // تطبيق «رعايتي» (مستودع abomawadda/Medical) — يمنع العرض داخل iframe، لذا وضع link
  // الدخول في رعايتي بكود الموظف والموبايل وآخر 4 أرقام من القومي؛ الدخول الموحد (sso) يحتاج إجراءً في خادم رعايتي يقبل رمز المنصة
  mode: 'link',
  ssoParam: 'token',
  tokenProvider: null,
  sections: [
    { key: 'search', icon: '🔎', title: 'البحث في الدليل الطبي', sub: 'طبيب أو مستشفى أو معمل أو صيدلية', path: '/#search' },
    { key: 'doctors', icon: '👨‍⚕️', title: 'الأطباء', sub: 'حسب التخصص ومقر العمل', path: '/#doctors' },
    { key: 'hospitals', icon: '🏥', title: 'المستشفيات', sub: 'المستشفيات المتعاقدة', path: '/#hospitals' },
    { key: 'services', icon: '🧪', title: 'المعامل والأشعة والصيدليات', sub: 'مرافق الخدمة الطبية', path: '/#services' },
    { key: 'dental', icon: '🦷', title: 'الأسنان', sub: 'عيادات ومراكز الأسنان', path: '/#dental' },
    { key: 'districts', icon: '📍', title: 'حسب المنطقة', sub: 'الشبكة الطبية في منطقتك', path: '/#districts' },
    { key: 'emergency', icon: '🚑', title: 'الطوارئ', sub: 'أرقام وخطوات الطوارئ', path: '/#emergency' },
    { key: 'guidelines', icon: '📘', title: 'إرشادات الاستخدام', sub: 'كيف تستفيد من التعاقدات', path: '/#guidelines' },
  ],

};
