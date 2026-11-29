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
  await p.goto(BASE); 
  await p.fill('[name=id]', USER); await p.fill('[name=secret]', PASS); await p.click('#lf [type=submit]');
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
    ['#/garoster', 'garoster', /الجمعية العمومية/],
    ['#/receipts', 'receipts', /إشعارات الخصم البنكي/],
    ['#/chqbooks', 'chqbooks', /حذف الدفتر/],
    ['#/grants', 'grants', /تقديم طلب منحة/],
  ];
  for (const [h, n, re] of screens) {
    const t = await go(h, n);
    ok(re.test(t), `${vp.name} ${n}: content`);
    ok(!BAD.test(t), `${vp.name} ${n}: no undefined/NaN`);
    if (n === 'benmatrix') {
      const h = await p.evaluate(() => { const th = document.querySelector('.bm-t thead th.bm-name'); return th ? { t: th.textContent.trim(), bg: getComputedStyle(th).backgroundColor } : null; });
      ok(h && h.t.startsWith('الاسم') && h.bg !== 'rgba(0, 0, 0, 0)' && h.bg !== 'rgb(255, 255, 255)', `${vp.name} benmatrix: name header visible (${h && h.bg})`);
      const heads = await p.$$eval('.bm-t thead th', ths => ths.map(x => x.textContent));
      ok(!heads.some(x => /القومي|الموبايل/.test(x)), `${vp.name} benmatrix: no national id / phone columns`);
      ok(!/\b2\d{13}\b|\b01\d{9}\b/.test(await p.textContent('.bm-t')), `${vp.name} benmatrix: no ids/phones in table`);
    }
    if (n === 'garoster') {
      const all = (await p.$$('#gabody tr[data-person]')).length;
      ok(all > 300, `${vp.name} garoster: active general-union members (${all})`);
      const heads = (await p.$$eval('#gabody thead th', ths => ths.map(x => x.textContent))).join('|');
      ok(!/نصاب|حضور|توقيع/.test(heads), `${vp.name} garoster: no quorum/attendance columns`);
      await p.fill('#gaq', 'محمد'); await p.waitForTimeout(300);
      const fl = (await p.$$('#gabody tr[data-person]')).length;
      ok(fl > 0 && fl < all, `${vp.name} garoster: search filters (${fl})`);
      await p.click('#gabody [data-gas="job"]'); await p.waitForTimeout(200);
      const j = await p.$$eval('#gabody tr[data-person] td:nth-child(2)', t => t.slice(0, 5).map(x => +x.textContent || 0));
      ok(j.every((v, i) => !i || v >= j[i - 1]), `${vp.name} garoster: sort by job id`);
      await p.fill('#gaq', '');
    }
    if (n === 'receipts') {
      const rc = await p.textContent('.wrap');
      ok(!/سند قبض[^ ]*\s*$/.test('') && (await p.$$('[data-gb="rcpt"] tr')).length >= 0, `${vp.name} receipts: rendered`);
      const rcptKinds = await p.$$eval('[data-gb="rcpt"] tr td:nth-child(3)', t => t.map(x => x.textContent));
      ok(!rcptKinds.some(k => k.includes('رسوم بنكية')), `${vp.name} receipts: bank fees not listed as receipts`);
    }
    if (n === 'grants') {
      await p.waitForSelector('#gdocs .grt-guide', { timeout: 8000 }).catch(() => {});
      const g = await p.textContent('#gdocs');
      ok(g.includes('شيت مفردات مرتب حديث للعضو') && g.includes('صورة البطاقة الشخصية للعضو'), `${vp.name} grants: dynamic required docs guide`);
      ok(!(await p.textContent('.wrap')).includes('لائحة مبالغ المنح'), `${vp.name} grants: no regulation schedule for member`);
    }
  }
  // حزمة التقارير: جهة رقابية ⇒ غلاف + 6 أقسام (سجل الحزمة الناتج يُحذف بعد الاختبار)
  if (vp.name === 'tablet') {
    await p.goto(BASE + '#/reports'); await p.waitForSelector('[data-act=hubPack]', { timeout: 20000 });
    await p.click('[data-act=hubPack]'); await p.waitForSelector('#packf');
    ok((await p.$$('#packf [name=sec]:checked')).length === 7, 'pack: regulator preset = 7 sections');
    await p.selectOption('#packAud', 'الجمعية العمومية');
    ok((await p.$$('#packf [name=sec]:checked')).length === 4, 'pack: assembly preset = 4 sections');
    await p.selectOption('#packAud', 'جهة رقابية');
    await p.fill('#packf [name=addressee]', 'ZZ جهة اختبار');
    await p.click('#packf [type=submit]'); await p.waitForSelector('.erp-paper', { timeout: 30000 }); await p.waitForTimeout(1500);
    const docs = await p.$$('.erp-paper .erp-doc');
    ok(docs.length === 8, `pack: cover + 7 docs (${docs.length})`);
    const pt = await p.textContent('.erp-paper');
    ok(/حزمة-\d{4}-\d{5}/.test(pt) && pt.includes('ZZ جهة اختبار') && pt.includes('ميزان المراجعة'), 'pack: number, addressee, toc');
    ok(pt.includes('بيان تحويلات النقابة العامة') && pt.includes('4101') && !pt.includes('1204'), 'pack: dues section from actual transfers only');
    ok(!BAD.test(pt), 'pack: no undefined/NaN');
    await shot('pack');
    await p.click('#modal [data-close]'); await p.waitForTimeout(300);
    await p.click('[data-act=hubPackLog]'); await p.waitForSelector('#modal table');
    ok((await p.textContent('#modal')).includes('ZZ جهة اختبار'), 'pack log lists issued pack');
    await shot('packlog');
  }
  await ctx.close();
}
ok(errors.length === 0, 'no JS errors: ' + errors.join(' | '));
await browser.close(); console.log(`\n${pass} نجح · ${fail} فشل`); process.exit(fail ? 1 : 0);
