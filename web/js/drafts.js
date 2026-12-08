// حفظ تلقائي لما يكتبه المستخدم في النماذج (حجز، تحديث بيانات، طلبات…) واسترجاعه بعد تحديث الصفحة أو إعادة فتح التطبيق.
// • يُحفظ على هذا الجهاز فقط، لمدة 12 ساعة، ويُمسح عند الخروج.
// • يُحذف المسوّدة تلقائياً عندما يغلق المستخدم النموذج أو ينتقل لصفحة أخرى داخل التطبيق (أي: انتهى منه أو حفظه)،
//   فلا تبقى إلا عند انقطاع حقيقي: تحديث الصفحة، إغلاق التطبيق، أو قتل النظام له في الخلفية.
// • لا تُحفظ أبداً: كلمات المرور، الرموز، الملفات، ونماذج الدخول.
(function () {
  var KEY = 'nk_drafts', TTL = 12 * 3600 * 1000, SKIP_FORMS = /^(lf|rf|upF|jcQ)$/, SKIP_NAME = /secret|otp|pass|pin|token|code/i;
  var done = new WeakSet(), live = new Map(), timers = new Map();
  function load() { try { var o = JSON.parse(localStorage.getItem(KEY) || '{}'), n = Date.now(), k; for (k in o) if (!o[k] || n - o[k].t > TTL) delete o[k]; return o; } catch (_) { return {}; } }
  function store(o) { try { Object.keys(o).length ? localStorage.setItem(KEY, JSON.stringify(o)) : localStorage.removeItem(KEY); } catch (_) {} }
  function route() { return (location.hash || '#/').split('?')[0]; }
  function fid(f) {
    if (f.id) return f.id;
    var all = Array.prototype.slice.call(document.querySelectorAll('form:not([id])')); return 'f' + all.indexOf(f);
  }
  function fields(f) {
    return Array.prototype.filter.call(f.elements, function (e) {
      return e.name && !e.disabled && !/^(password|file|hidden|submit|button|reset)$/.test(e.type) && !SKIP_NAME.test(e.name);
    });
  }
  function ok(f) { return f.tagName === 'FORM' && !SKIP_FORMS.test(f.id || '') && !f.hasAttribute('data-nodraft') && fields(f).length; }
  function snap(f) {
    var seen = {}, out = [];
    fields(f).forEach(function (e) {
      var i = seen[e.name] = (seen[e.name] || 0) + 1;
      out.push([e.name, i, e.type === 'checkbox' || e.type === 'radio' ? (e.checked ? 1 : 0) : e.value]);
    });
    return out;
  }
  function save(f) {
    var k = route() + '|' + fid(f), o = load(), s = snap(f), base = f.__nkBase;
    if (base && JSON.stringify(s) === base) { delete o[k]; } else { o[k] = { t: Date.now(), v: s }; }
    store(o); live.set(f, k);
  }
  function restore(f) {
    var k = route() + '|' + fid(f), d = load()[k]; f.__nkBase = JSON.stringify(snap(f)); live.set(f, k);
    if (!d || !d.v) return;
    var seen = {}, changed = 0, map = {};
    d.v.forEach(function (r) { map[r[0] + '#' + r[1]] = r[2]; });
    fields(f).forEach(function (e) {
      var i = seen[e.name] = (seen[e.name] || 0) + 1, v = map[e.name + '#' + i];
      if (v === undefined) return;
      if (e.type === 'checkbox' || e.type === 'radio') { if (!!v !== e.checked) { e.checked = !!v; changed++; e.dispatchEvent(new Event('change', { bubbles: true })); } }
      else if (String(v) !== e.value) { e.value = v; changed++; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); }
    });
    if (!changed) return;
    var b = document.createElement('div'); b.className = 'nk-draft';
    b.innerHTML = '↩️ استرجعنا ما كتبته قبل إغلاق الصفحة <button type="button">تجاهل</button>';
    b.querySelector('button').onclick = function () { var o = load(); delete o[k]; store(o); b.remove(); f.reset(); f.querySelectorAll('input,select,textarea').forEach(function (e) { e.dispatchEvent(new Event('change', { bubbles: true })); }); };
    f.insertBefore(b, f.firstChild);
    setTimeout(function () { b.classList.add('fade'); }, 6000);
  }
  function scan() {
    Array.prototype.forEach.call(document.querySelectorAll('form'), function (f) { if (!done.has(f) && ok(f)) { done.add(f); restore(f); } });
    // نموذج اختفى والصفحة ظاهرة = أغلقه المستخدم أو انتقل ⇒ احذف مسوّدته
    if (document.visibilityState === 'visible' && !/^#\/login/.test(location.hash)) live.forEach(function (k, f) { if (!f.isConnected) { live.delete(f); var o = load(); if (o[k]) { delete o[k]; store(o); } } });
  }
  function onEdit(e) {
    var f = e.target && e.target.form; if (!f || !done.has(f) || SKIP_NAME.test(e.target.name || '')) return;
    clearTimeout(timers.get(f)); timers.set(f, setTimeout(function () { if (f.isConnected) save(f); }, 350));
  }
  document.addEventListener('input', onEdit, true);
  document.addEventListener('change', onEdit, true);
  var pend; new MutationObserver(function () { clearTimeout(pend); pend = setTimeout(scan, 60); }).observe(document.body, { childList: true, subtree: true });
  // قبل إغلاق الصفحة أو ذهابها للخلفية: احفظ فوراً ما لم يُحفظ بعد
  function flush() { timers.forEach(function (t, f) { clearTimeout(t); if (f.isConnected) save(f); }); timers.clear(); }
  addEventListener('pagehide', flush); document.addEventListener('visibilitychange', function () { if (document.hidden) flush(); });
  window.nkDraftsClear = function () { try { localStorage.removeItem(KEY); } catch (_) {} };
})();
