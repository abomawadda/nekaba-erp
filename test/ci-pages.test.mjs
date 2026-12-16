// فحص دخان آلي في CI (بلا حساب ولا كلمة مرور): يفتح الشاشات العامة ويتأكد من غياب أخطاء JavaScript.
// التشغيل: cd web && python3 -m http.server 8787 &  ثم  node test/ci-pages.test.mjs
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const BASE = process.env.BASE || 'http://127.0.0.1:8787/';
const b = await chromium.launch(process.env.HTTPS_PROXY ? { proxy: { server: process.env.HTTPS_PROXY, bypass: '127.0.0.1,localhost' } } : {});
const errs = [];
const admReq = [];   // حزمة الإدارة لا تُحمَّل في الشاشات العامة (تحميل كسول لمن له دور إداري فقط)
const page = async (vp) => { const p = await b.newPage({ viewport: vp, locale: 'ar-EG' }); p.on('pageerror', e => errs.push(`${p.url().split('#')[1] || '/'} [${vp.width}]: ${e.message}`));
  p.on('request', q => { if (q.url().includes('/js/admin.js')) admReq.push(q.url()); }); return p; };
const ok = (name, cond) => { console.log(cond ? '✓' : '✗', name); if (!cond) errs.push('فشل: ' + name); };

for (const vp of [{ width: 390, height: 844 }, { width: 1366, height: 800 }]) {
  const p = await page(vp);
  await p.goto(BASE); await p.waitForSelector('#lfId', { timeout: 20000 });
  ok(`شاشة الدخول [${vp.width}]`, await p.isVisible('#lfId'));
  ok('واجهة الدخول فقط', !await p.locator('.nk-gate .public, #gateMenu, [data-gate=services]').count());
  await p.evaluate(() => document.fonts.ready);
  for (const [width, height] of [[320,480], [320,568], [360,585], [568,320], [375,667], [390,844], [1366,768]]) {
    await p.setViewportSize({width,height});
    ok(`احتواء الدخول ${width}×${height}`, await p.$eval('#app>.nk-gate', gate => {
      const title = gate.querySelector('.hero p');
      if (innerHeight >= 551) {
        const word = gate.querySelector('.gate-word').getBoundingClientRect();
        if (!word.width || Math.abs(word.left + word.width / 2 - innerWidth / 2) > 2 ||
            !gate.querySelector('.gate-signal').getBoundingClientRect().width) return false;
      }
      const credit = gate.querySelector('.gate-byline');
      if (innerWidth === 360 && innerHeight === 585) {
        const fields = [...gate.querySelectorAll('#lf .f')].filter(el => el.offsetHeight);
        if (innerHeight - credit.getBoundingClientRect().bottom > 16 ||
            fields[1].getBoundingClientRect().top - fields[0].getBoundingClientRect().bottom < 4) return false;
      }
      if (!title.offsetHeight || title.scrollWidth > title.clientWidth + 1 ||
          title.offsetHeight > parseFloat(getComputedStyle(title).lineHeight) + 1 ||
          !credit.offsetHeight || credit.getBoundingClientRect().bottom > innerHeight ||
          !credit.textContent.includes(window.ERP_CONFIG.APP_VERSION)) return false;
      const buttons = [...gate.querySelectorAll('input:not([type=hidden]), button')].filter(el => el.getClientRects().length);
      return gate.scrollHeight <= gate.clientHeight + 1 && gate.scrollWidth <= gate.clientWidth + 1 &&
        buttons.every(el => {
          const r = el.getBoundingClientRect();
          return r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight;
        });
    }));
  }
  await p.setViewportSize(vp);
  ok('استبعاد بيانات الدخول من المسودات', await p.locator('#lf[data-nodraft]').count() === 1);
  ok('تذكرني اختياري', !await p.isChecked('[name=remember]'));
  await p.click('#lfBtn');
  ok('التركيز على الحقل الناقص', await p.evaluate(() => document.activeElement.id === 'lfId'));
  await p.click('#lfEye');
  ok('تحديث وصف زر الإظهار', await p.getAttribute('#lfEye','aria-label') === 'إخفاء');
  for (const k of ['retiree', 'outsource', 'guest', 'adm']) {
    if (k === 'adm') await p.click('[data-lg=adm]');
    else {
      await p.click('[data-gate=other]');
      await p.click(`#modal [data-gate=${k}]`);
      await p.click('[data-lgm=register]');
      await p.click('#rf [type=submit]');
      ok('رفض التسجيل الفارغ ' + k, await p.evaluate(() => document.activeElement.name === 'name'));
      await p.click('[data-lgm=login]');
    }
    await p.waitForSelector('#lf', { timeout: 5000 });
    ok(`فئة ${k} [${vp.width}]`, await p.isVisible('#lfId, [name=name]'));
    if (k === 'adm') { const w = await p.$eval('#lfSec', e => e.getBoundingClientRect().width); const W = await p.$eval('#lfId', e => e.getBoundingClientRect().width); ok(`حقل كلمة المرور بعرض كامل [${vp.width}]`, w >= W - 2); }
    await p.click('[data-lg=pick]'); await p.waitForSelector('#lfId');
  }
  // رابط تسجيل/تحديث برمز غير صالح ⇒ رسالة واضحة بلا انهيار
  await p.goto(BASE + '#/join/zz-invalid-token'); await p.waitForTimeout(4000);
  ok(`رابط غير صالح [${vp.width}]`, (await p.textContent('#app')).trim().length > 0);
  await p.close();
}
ok('حزمة الإدارة لم تُحمَّل في الشاشات العامة', admReq.length === 0);
await b.close();
console.log(errs.length ? `\n✗ ${errs.length} خطأ:\n` + errs.join('\n') : '\n✓ لا أخطاء');
process.exit(errs.length ? 1 : 0);
