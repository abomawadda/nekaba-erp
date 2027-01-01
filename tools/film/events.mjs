// يصدّر أحداث المؤثرات الصوتية من نفس جدول المشاهد
import {APP,RNG} from '../web/shots.mjs'; import {writeFileSync} from 'node:fs'; const E=[];
for(const[id,A]of Object.entries(APP)){const[a,b]=RNG[id];if(!A.cont)E.push(['whoosh',a-(A.pre||0)+3]);else E.push(['swipe',a]);for(const t of A.taps||[])E.push(['tap',a+t[0]]);for(const p of A.pops||[])E.push(['pop',a+p[0]+2]);A.scr.slice(1).forEach(s=>s[2]!==0&&E.push(['swipe',a+s[0]]))}
writeFileSync(process.argv[2],JSON.stringify(E.sort((p,q)=>p[1]-q[1])));console.log(E.length)
