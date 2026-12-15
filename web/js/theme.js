// الوضع الليلي: تلقائي حسب الجهاز/ويندوز، مع تغيير يدوي (تلقائي ← فاتح ← داكن). يُحمَّل في <head> قبل الرسم لمنع الوميض.
(function () {
  var K = 'nk-theme', mq = window.matchMedia ? matchMedia('(prefers-color-scheme: dark)') : null, de = document.documentElement;
  var ICON = { auto: '🌓', light: '☀️', dark: '🌙' }, NAME = { auto: 'تلقائي حسب الجهاز', light: 'فاتح', dark: 'داكن' };
  function pref() { try { return localStorage.getItem(K) || 'auto'; } catch (e) { return 'auto'; } }
  function apply() {
    var p = pref(), d = p === 'dark' || (p === 'auto' && !!(mq && mq.matches));
    de.setAttribute('data-theme', d ? 'dark' : 'light'); de.setAttribute('data-theme-pref', p);
    var ms = document.querySelectorAll('meta[name=theme-color]'); for (var j = 0; j < ms.length; j++) ms[j].content = d ? '#1b1526' : '#46256b';   // الاختيار اليدوي يغلب إعداد الجهاز
    var bs = document.querySelectorAll('[data-theme-btn]');
    for (var i = 0; i < bs.length; i++) { bs[i].textContent = ICON[p]; bs[i].title = 'المظهر: ' + NAME[p] + ' — اضغط للتغيير'; bs[i].setAttribute('aria-label', bs[i].title); }
  }
  window.nkTheme = {
    pref: pref, apply: apply, icon: function () { return ICON[pref()]; }, name: function () { return NAME[pref()]; },
    cycle: function () { var n = { auto: 'light', light: 'dark', dark: 'auto' }[pref()];
      try { n === 'auto' ? localStorage.removeItem(K) : localStorage.setItem(K, n); } catch (e) {} apply(); return NAME[n]; }
  };
  apply();
  var fm = document.getElementById('fontsM'); if (fm) fm.media = 'all';   // تفعيل الخطوط بلا حجب للرسم الأول
  if (mq) { if (mq.addEventListener) mq.addEventListener('change', apply); else if (mq.addListener) mq.addListener(apply); }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-theme-btn]'); if (!b) return;
    e.preventDefault(); var n = window.nkTheme.cycle(); if (window.toastTheme) window.toastTheme(n);
  });
})();
