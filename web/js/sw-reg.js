if ('serviceWorker' in navigator) addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));

// تفعيل الخطوط الثانوية بعد اكتمال التحميل (لا تحجب العرض الأول)
(function () {
  var on = function () { var l = document.getElementById('fontsX'); if (l) l.media = 'all'; };
  if (document.readyState === 'complete') on(); else window.addEventListener('load', on);
})();
