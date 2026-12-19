// خدمة العمل (PWA): واجهة المنصة تفتح بسرعة وتشتغل بنت ضعيف.
// القاعدة: لا تخزين لأي طلب للخادم (erp-api / أي POST) — البيانات دائماً حية من الخادم.
// ملفات الواجهة: الشبكة أولاً ثم النسخة المحفوظة (علشان التحديثات توصل فوراً)؛ الخطوط والصور: المحفوظ أولاً.
const VERSION = 'nekaba-v300';
// حزمة الإدارة js/admin.js?v=… ليست في SHELL عمداً: لا يُنزّلها جهاز عضو أبداً؛ تُحفظ هنا عند أول تحميل لها (الشبكة أولاً) فتعمل بعدها دون إنترنت.
const SHELL = ['/', '/index.html', '/app.css', '/dark.css', '/gate.css', '/js/theme.js', '/js/app.js', '/js/config.js', '/js/medical.js', '/js/birthday.js', '/fonts/alexandria.woff2', '/fonts/el-messiri.woff2', '/js/social.js', '/js/natid.js', '/js/splash.js', '/js/drafts.js', '/js/sw-reg.js', '/img/av/man.webp', '/img/av/woman.webp', '/img/av/boy.webp', '/img/av/girl.webp', '/img/av/oldman.webp', '/img/av/oldwoman.webp', '/img/medical/art-m.webp', '/img/medical/art-f.webp', '/img/medical/art-hosp.webp', '/img/medical/art-pharm.webp', '/img/nekaba-wordmark.svg', '/img/brand-light.webp', '/img/brand-dark.webp', '/manifest.webmanifest',
  '/img/logo-union.png', '/img/icon-192.png', '/img/icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET') return;                                   // الخادم (POST) دائماً مباشر
  const fonts = /fonts\.(googleapis|gstatic)\.com$/.test(url.hostname);
  if (url.origin !== location.origin && !fonts) return;               // أي مصدر خارجي آخر: بلا تدخل
  if (fonts || url.pathname.startsWith('/img/')) {                    // المحفوظ أولاً
    e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(res => {
      const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); return res; })));
    return;
  }
  e.respondWith(fetch(req).then(res => {                              // الشبكة أولاً
    if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); }
    return res;
  }).catch(() => caches.match(req).then(hit => hit || caches.match('/index.html'))));
});

// ── إشعارات Push: تظهر والتطبيق مقفول، والضغط يفتح الصفحة المطلوبة ──
self.addEventListener('push', e => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch (_) { d = { title: 'نقابتي', body: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.title || 'نقابتي', {
    body: d.body || '', icon: '/img/icon-192.png', badge: '/img/icon-192.png', dir: 'rtl', lang: 'ar',
    tag: d.tag || undefined, data: { link: d.link || '#/notifications' } }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const link = (e.notification.data && e.notification.data.link) || '#/notifications';
  const url = new URL('/' + (link.startsWith('#') ? link : '#/notifications'), self.location.origin).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    for (const c of list) if (new URL(c.url).origin === self.location.origin && 'focus' in c) { c.navigate ? c.navigate(url).catch(() => {}) : null; return c.focus(); }
    return self.clients.openWindow(url);
  }));
});
