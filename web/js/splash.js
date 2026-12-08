// شاشة البداية (السلوجان + التحميل) عند كل فتح أو تحديث أو عودة للتطبيق — طبقة فوق الواجهة لا تمسّ حالتها.
// • الفتح/التحديث: تظهر حتى تكتمل أول شاشة (وبحد أدنى 1.4 ثانية)، ثم تختفي على نفس الصفحة التي كان عليها.
// • العودة من الخلفية أو من كاش المتصفح (Android/iOS bfcache): تظهر لحظياً ثم تكشف الصفحة كما هي بكل ما كُتب فيها.
(function () {
  var el = document.getElementById('nkSplash'), MIN = 1400, RESUME = 1100, AWAY = 20000, hiddenAt = 0, t0 = Date.now(), timer;
  if (!el) return;
  function hide() { el.classList.add('out'); setTimeout(function () { el.hidden = true; el.classList.remove('out'); }, 450); }
  function show(ms) { clearTimeout(timer); el.hidden = false; el.classList.remove('out'); void el.offsetWidth; el.classList.add('again'); timer = setTimeout(function () { el.classList.remove('again'); hide(); }, ms); }
  // الفتح الأول: انتظر أن تُرسم أول شاشة حقيقية (لا مؤشر تحميل) أو 8 ثوانٍ كحد أقصى
  (function wait() {
    var app = document.getElementById('app'), ready = app && app.children.length && !app.querySelector(':scope > .spin, .wrap > .spin, main > .spin');
    if ((ready && Date.now() - t0 >= MIN) || Date.now() - t0 > 8000) return hide();
    setTimeout(wait, 120);
  })();
  addEventListener('pageshow', function (e) { if (e.persisted) show(RESUME); });                 // رجوع من كاش الصفحة
  document.addEventListener('visibilitychange', function () {                                  // رجوع من الخلفية بعد غياب
    if (document.hidden) hiddenAt = Date.now();
    else if (hiddenAt && Date.now() - hiddenAt > AWAY) show(RESUME);
  });
})();
