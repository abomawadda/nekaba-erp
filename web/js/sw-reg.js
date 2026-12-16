
// تفعيل الخطوط الثانوية بعد اكتمال التحميل (لا تحجب العرض الأول)
(function () {
  var on = function () { var l = document.getElementById('fontsX'); if (l) l.media = 'all'; };
  if (document.readyState === 'complete') on(); else window.addEventListener('load', on);
})();

// Check the published build on launch, resume and reconnect. Never discard a form.
(function () {
  const version = window.ERP_CONFIG && window.ERP_CONFIG.APP_VERSION;
  const edited = new Set();
  let checking = false, reloading = false, pending = false;
  function mark(event) {
    const field = event.target;
    if (field.matches('input,textarea,select,[contenteditable]')) edited.add(field);
  }
  document.addEventListener('input', mark, true);
  document.addEventListener('change', mark, true);
  async function check() {
    if (!version || checking || reloading || document.hidden || !navigator.onLine) return;
    checking = true;
    try {
      const signal = window.AbortSignal?.timeout?.(10000);
      const response = await fetch('/js/config.js', { cache: 'no-store', signal });
      if (!response.ok) return;
      const match = (await response.text()).match(/APP_VERSION:\s*['"]([\d.]+)['"]/);
      pending = !!match && match[1] !== version;
      if (!pending || document.hidden) return;
      for (const field of edited) {
        if (field.isConnected) return;
        edited.delete(field);
      }
      if (document.querySelector('#modal:not([hidden]),#dlg:not([hidden]),[aria-busy="true"]')) return;
      const key = 'nk_reload_' + version + '_' + match[1];
      if (Date.now() - Number(sessionStorage.getItem(key)) < 60000) return;
      sessionStorage.setItem(key, String(Date.now()));
      reloading = true;
      location.reload();
    } catch (_) { /* An offline launch keeps the existing shell. */ }
    finally { checking = false; }
  }
  addEventListener('load', () => {
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' }).catch(() => {});
    check();
  });
  addEventListener('pageshow', e => { if (e.persisted) { reloading = false; check(); } });
  addEventListener('online', check);
  addEventListener('hashchange', () => { if (pending) setTimeout(check, 500); });
  document.addEventListener('visibilitychange', check);
})();
