// اختبار متصفح للشاشات المعاد تصميمها (المراحل 32–62) — قراءة فقط على البيانات الحقيقية، لا حفظ
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const OUT = process.argv[2] || '.', BASE = 'http://127.0.0.1:8787/';
const USER = process.env.UI_USER || 'zz_ui_review', PASS = process.env.UI_PASS || 'UiRev#2026';
const proxy = process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: '127.0.0.1,localhost' } : undefined;
const browser = await chromium.launch({ proxy });
let pass = 0, fail = 0; const ok = (c, m) => { if (c) { pass++; console.log('✓', m); } else { fail++; console.log('✗', m); } };
const errors = [];
const BAD = /undefined|NaN|\[object Object\]/;
for (const vp of [{ name: 'mobile', width: 390, height: 844 }, { name: 'tablet', width: 1024, height: 1366 }]) {
  const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, deviceScaleFactor: 1, locale: 'ar-EG' });
  const p = await ctx.newPage();
  p.on('pageerror', e => errors.push(`${vp.name}: ${e.message}`)); p.on('dialog', d => d.dismiss());
  const shot = n => p.screenshot({ path: `${OUT}/${vp.name}-${n}.png`, fullPage: true });
  const title = () => p.evaluate(() => document.querySelector('.crumb')?.parentElement?.querySelector('b')?.textContent || '');
  const go = async (h, n) => { await p.goto(BASE + h); await p.waitForTimeout(3000); await shot(n);
    ok(p.url().endsWith(h) && (await title()) !== 'لوحة القيادة', `${vp.name} ${n}: opened its own screen (${await title()})`);
    return (await p.textContent('.wrap, main, #app') ) || ''; };
  await p.goto(BASE); await p.click('[data-tab=staff]');
  await p.fill('[name=username]', USER); await p.fill('[name=password]', PASS); await p.click('#lf [type=submit]');
  await p.waitForSelector('a[href="#/finance"]', { state: 'attached', timeout: 20000 }); await p.waitForTimeout(2500);

  const screens = [
    ['#/settlements', 'settlements', /تسوية/],
    ['#/ledger/1102', 'ledger', /رقم الشيك/],
    ['#/benmatrix', 'benmatrix', /كشف الدعم/],
    ['#/payreqs', 'payreqs', /طلب/],
    ['#/periods', 'periods', /فتر|إقفال/],
    ['#/trips', 'trips', /نشاط|رحل|فعالي/],
    ['#/benefits', 'benefits', /مزاي|استفاد/],
    ['#/board', 'board', /المجلس/],
    ['#/bank', 'bank', /البنك|شيك/],
  ];
  for (const [h, n, re] of screens) {
    const t = await go(h, n);
    ok(re.test(t), `${vp.name} ${n}: content`);
    ok(!BAD.test(t), `${vp.name} ${n}: no undefined/NaN`);
  }
  await ctx.close();
}
ok(errors.length === 0, 'no JS errors: ' + errors.join(' | '));
await browser.close(); console.log(`\n${pass} نجح · ${fail} فشل`); process.exit(fail ? 1 : 0);
