// shoot.mjs ROOT outdir from to [step] | outdir list f1,f2,…
import { writeFileSync, mkdirSync, existsSync } from 'node:fs'; import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright'); const [,,S,O,a,b,st]=process.argv; mkdirSync(O,{recursive:true});
const L=a==='list'?b.split(',').map(Number):Array.from({length:Math.ceil((b-a)/(st||1))},(_,i)=>+a+i*(st||1));
const br=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']}); const p=await br.newPage(); p.on('pageerror',e=>console.log('ERR',e.message.slice(0,300))); p.on('console',m=>{const t=m.text();if(m.type()==='error'&&!/404/.test(t)||/THREE/.test(t))console.log(m.type(),t.slice(0,260))});
await p.goto('http://127.0.0.1:8788/web/index.html'); await p.evaluate(()=>window.ready); const t=Date.now(); let n=0;
for(const f of L){ const o=`${O}/${String(f).padStart(5,'0')}.jpg`; if(a!=='list'&&existsSync(o)&&!process.env.FORCE)continue; const d=await p.evaluate(f=>window.api.frame(f),f); writeFileSync(o,Buffer.from(d,'base64')); n++; }
console.log('n',n,'s/frame',((Date.now()-t)/n/1000).toFixed(2)); await br.close();
