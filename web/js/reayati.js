// إعداد الربط مع منظومة «رعايتي» للرعاية الطبية — ملف منفصل يُعدَّل وحده عند الربط دون المساس بـ app.js
// enabled: تفعيل الربط · baseUrl: رابط منظومة رعايتي
// mode: 'link' (فتح في نافذة جديدة) · 'iframe' (عرض داخل التطبيق) · 'sso' (تمرير رمز دخول موقّع)
// tokenProvider (لوضع sso فقط): دالة async تعيد رمزاً موقّعاً من خادم المنصة، مثل: ({ call }) => call('MED_SSO_TOKEN').then(r => r.token)
window.REAYATI = {
  enabled: false,
  baseUrl: '',
  mode: 'link',
  ssoParam: 'token',
  tokenProvider: null,
  sections: [
    { key: 'eligibility', icon: '✅', title: 'الأهلية والتغطية', sub: 'حالة الاستحقاق والمشمولين', path: '/eligibility' },
    { key: 'network', icon: '🏥', title: 'الشبكة الطبية', sub: 'المستشفيات والعيادات والصيدليات', path: '/network' },
    { key: 'approvals', icon: '📝', title: 'الموافقات الطبية', sub: 'طلب موافقة ومتابعتها', path: '/approvals' },
    { key: 'requests', icon: '📋', title: 'طلباتي الطبية', sub: 'الاسترداد والمطالبات', path: '/requests' },
    { key: 'card', icon: '💳', title: 'الكارت الطبي', sub: 'كارت الرعاية للعضو وأسرته', path: '/card' },
    { key: 'emergency', icon: '🚑', title: 'الطوارئ', sub: 'أرقام وخطوات الطوارئ', path: '/emergency' },
  ],
};
