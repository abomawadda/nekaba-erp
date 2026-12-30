import { mkdirSync } from 'node:fs';
import { chromium } from './lib.mjs';
const [, , from, to, step, off] = process.argv.map(Number); const FPS = 25; mkdirSync('fr', { recursive: true });
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 1080, height: 1920 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
await p.goto('http://127.0.0.1:8790/film.html'); await p.waitForFunction(() => window.ok, null, { timeout: 90000 }); const n = Math.round(await p.evaluate(() => window.ok[0]) * FPS), end = Math.min(n, to);
for (let i = from + off; i < end; i += step) { await p.evaluate(t => { window.renderAt(t); }, i / FPS); await p.screenshot({ path: `fr/${String(i).padStart(5, '0')}.jpg`, type: 'jpeg', quality: 93 }); }
console.log('worker', off, 'done', n, errs.length ? errs : ''); await b.close();
