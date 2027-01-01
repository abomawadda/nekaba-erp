import {T,U,cl,lerp,sm,eio,out,back,seg,img,canvas,tex,rr,face,slab,M,mesh,softShadow} from './lib3d.js';
const SC=2.4,CW=936,CH=2026,ST=47,VH=797; export const PW=6.31,PH=13.655;
const cache={}; const load=n=>cache[n]??=img(`../screens/${n}.png`);
let info; const HB=54, NAV=61;
export async function phoneInit(){info=await (await fetch('../screens/info.json')).json()}
export class Phone{
  constructor(logo){ const g=this.g=new T.Group(), body=this.body=new T.Group(); g.add(body); const metal=M('#c9a4f2',.26,1,{clearcoat:.3}), gold=M('#f0c063',.22,1);
    mesh(slab(6.8,14.14,1.04,.62,.12,6),metal,0,0,0,body); mesh(slab(6.83,14.17,1.05,.10,.03,3),gold,0,0,-.02,body);
    mesh(face(6.62,13.96,.97),M('#05030a',.12,.2,{clearcoat:1}),0,0,.312,body);
    const b=mesh(face(6.62,13.96,.97),M('#3a1773',.3,.35,{clearcoat:1}),0,0,-.312,body);b.rotation.y=Math.PI;
    const cb=mesh(slab(2.6,2.7,.7,.22,.07),M('#4b2391',.25,.5,{clearcoat:1}),1.65,5.2,-.4,body); for(const[x,y]of[[1.05,5.75],[2.2,5.75],[1.05,4.65]]){const c=mesh(new T.CylinderGeometry(.44,.44,.2,40),M('#111018',.1,.8),x,y,-.55,body);c.rotation.x=Math.PI/2}
    for(const[x,y,h]of[[3.41,2.2,1.5],[-3.41,3.1,.6],[-3.41,2.0,1.05],[-3.41,.7,1.05]]) mesh(new T.BoxGeometry(.07,h,.24),metal,x,y,0,body);
    [this.c,this.x]=canvas(CW,CH); this.t=tex(this.c); this.scr=new T.Mesh(face(PW,PH,.82),new T.MeshBasicMaterial({map:this.t,toneMapped:false}));this.scr.position.z=.322;body.add(this.scr);
    const[gc,gx]=canvas(512,1024),q=gx.createLinearGradient(0,1024,512,0);q.addColorStop(0,'#000');q.addColorStop(.36,'#000');q.addColorStop(.42,'#8a7bb0');q.addColorStop(.56,'#4c4468');q.addColorStop(.565,'#141020');q.addColorStop(.62,'#2a2440');q.addColorStop(.68,'#000');q.addColorStop(1,'#000');gx.fillStyle=q;gx.fillRect(0,0,512,1024);
    this.gt=tex(gc,{wrapS:T.ClampToEdgeWrapping});this.gl=new T.Mesh(face(PW,PH,.82),new T.MeshBasicMaterial({map:this.gt,blending:T.AdditiveBlending,transparent:true,opacity:.22,depthWrite:false,toneMapped:false}));this.gl.position.z=.33;this.gl.renderOrder=2;body.add(this.gl);
    this.sh=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map:softShadow(),transparent:true,depthWrite:false,opacity:.8}));this.sh.renderOrder=-1; this.pops=[]; this.shT=softShadow(); g.traverse(o=>{o.castShadow=false}); }
  async prep(id,A){ if(this.id===id)return; this.id=id; this.A=A; this.pops.forEach(p=>{body(this).remove(p.m);p.m.traverse(o=>{o.geometry?.dispose();o.material?.map&&o.material.map!==this.shT&&o.material.map.dispose()})}); this.pops=[];
    this.I={}; for(const[,n]of A.scr){this.I[n]=await load(n); if(!n.endsWith('_v')) this.I[n+'_v']=await load(n+'_v')} }
  at(f){ const A=this.A; let i=0; while(i<A.scr.length-1&&f>=A.scr[i+1][0])i++; return i }
  base(n){return n.endsWith('_v')?{H:VH,sticky:0,nav:0}:{H:info[n].H,sticky:n==='login'?0:1,nav:1}}
  screen(n,sc,ox=0,al=1){ const x=this.x,I=this.I[n],b=this.base(n); sc=cl(sc,0,Math.max(0,b.H-VH)); x.save(); x.globalAlpha=al; x.translate(ox,0); x.beginPath();x.rect(0,0,CW,CH);x.clip();
    x.fillStyle='#f6f4fb';x.fillRect(0,0,CW,CH); const k=I.width/390; x.drawImage(I,0,sc*k,390*k,Math.min(VH,b.H-sc)*k,0,ST*SC,CW,Math.min(VH,b.H-sc)*SC);
    if(b.sticky&&sc>0){x.save();x.shadowColor='rgba(30,0,70,.35)';x.shadowBlur=18;x.drawImage(I,0,0,390*k,HB*k,0,ST*SC,CW,HB*SC);x.restore()}
    if(b.nav){const V=this.I[n+'_v'];x.save();x.shadowColor='rgba(30,0,70,.18)';x.shadowBlur=22;x.drawImage(V,0,(VH-NAV)*k,390*k,NAV*k,0,CH-NAV*SC,CW,NAV*SC);x.restore()}
    x.drawImage(I,0,0,390*k,2,0,0,CW,ST*SC+1); x.restore() }
  draw(f,sc){ const x=this.x,A=this.A,i=this.at(f),[t0,n,slide=1]=A.scr[i],p=i&&A.scr[i-1][1]; const e=eio((f-t0)/9);
    if(i&&f-t0<9&&slide){this.screen(p,this.last?.[p]??0,CW*.28*e);x.fillStyle=`rgba(10,0,30,${.35*e})`;x.fillRect(0,0,CW,CH);this.screen(n,sc,-CW*(1-e))}
    else if(i&&f-t0<4&&!slide){this.screen(p,sc);this.screen(n,sc,0,(f-t0+1)/5)} else this.screen(n,sc);
    let dim=0; for(const q of this.pops) dim=Math.max(dim,q.e); if(dim>0){x.fillStyle=`rgba(18,4,44,${.30*dim})`;x.fillRect(0,0,CW,CH)}
    x.fillStyle='#fff';x.font='700 38px AlexL';x.textAlign='left';x.textBaseline='middle';x.direction='ltr';x.fillText('9:41',74,62); // شريط الحالة
    for(let j=0;j<4;j++){x.globalAlpha=1;x.fillRect(734+j*12,74-9*(j+1)*.72,8,9*(j+1)*.72)} x.strokeStyle='#fff';x.lineWidth=3;x.globalAlpha=.6;x.beginPath();x.roundRect(822,48,48,26,8);x.stroke();x.globalAlpha=1;x.beginPath();x.roundRect(827,53,34,16,4);x.fill();x.fillRect(873,56,4,10); x.lineWidth=4;x.lineCap='round';for(let j=1;j<4;j++){x.beginPath();x.arc(799,74,j*7.5,-2.3,-.84);x.stroke()}
    x.fillStyle='#000';x.beginPath();x.roundRect(CW/2-120,28,240,66,33);x.fill();
    for(const[tf,tx,ty]of A.taps||[]){const a=(f-tf+4)/14;if(a<=0||a>=1)continue;const X=tx*SC,Y=(ty-sc+ST)*SC;x.save();x.globalAlpha=(1-a)*.95;x.lineWidth=9*(1-a)+2;x.strokeStyle='#ffc53d';x.beginPath();x.arc(X,Y,26+105*out(a),0,7);x.stroke();const pr=a<.32?1:1-(a-.32)/.68;const g=x.createRadialGradient(X,Y,4,X,Y,58);g.addColorStop(0,`rgba(255,214,102,${.95*pr})`);g.addColorStop(.6,`rgba(255,180,40,${.5*pr})`);g.addColorStop(1,'rgba(255,180,40,0)');x.globalAlpha=1;x.fillStyle=g;x.beginPath();x.arc(X,Y,58*(a<.3?1.15-.4*a/.3:1.03),0,7);x.fill();x.restore()}
    this.t.needsUpdate=true; (this.last??={})[n]=sc }
  mkPop(q,f){ const[a,b,[x,y,w,h]]=q,n=this.A.scr[Math.max(0,this.at(a+3))][1],I=this.I[n]; const next=this.A.scr.filter(s=>s[0]<=b).pop()[1]; const J=this.I[next.replace(/^tk0$/,'tk0')]||I; const S=3,[c,k]=canvas(w*S,h*S),r=13*S; k.beginPath();k.roundRect(0,0,w*S,h*S,r);k.clip();k.fillStyle='#fff';k.fillRect(0,0,w*S,h*S);k.drawImage(this.I[next],x*S,y*S,w*S,h*S,0,0,w*S,h*S);
    const s=PW/390,g=new T.Group(),t=tex(c); const m=new T.Mesh(face(w*s,h*s,13*s),new T.MeshBasicMaterial({map:t,toneMapped:false,transparent:true})); const e=new T.Mesh(slab(w*s+.07,h*s+.07,13*s+.035,.12,.03,3),M('#e2b04a',.25,1)); e.position.z=-.07; const sh=new T.Mesh(new T.PlaneGeometry(w*s*1.42+.6,h*s*1.42+.9),new T.MeshBasicMaterial({map:this.shT,transparent:true,depthWrite:false})); g.add(sh,e,m); m.renderOrder=6;e.renderOrder=5;sh.renderOrder=4; body(this).add(g); return{m:g,sh,x:(x+w/2-195)*s,y0:y+h/2,a,b,w,h,e:0,e3:e} }
  pose(f){ const K=this.A.k; let i=0; while(i<K.length-2&&f>=K[i+1][0])i++; const a=K[i],b=K[i+1],e=f>b[0]?1:sm((f-a[0])/(b[0]-a[0]))*.65+eio((f-a[0])/(b[0]-a[0]))*.35,v=j=>lerp(a[j],b[j],e); let xt=0; if(f>b[0])xt=(f-b[0])/30; return{sc:v(1),s:v(2)*(1+xt*.02),fy:v(3),ry:v(4),rx:v(5)} }
  // f محلي — n طول اللقطة — enter: دخول الموبايل من تحت
  update(f,n,enter=true){ const A=this.A,p=this.pose(f); if(!this.pops.length&&A.pops) this.pops=A.pops.map(q=>this.mkPop(q));
    const s=PW/390,g=this.g; let E=1; if(enter){E=back((f-(A.pre?-A.pre:0)+1)/15)} const X=f>=n?eio((f-n+1)/9):0; // خروج
    const t=f/25+this.id*.7; g.scale.setScalar(p.s*.92); const fy=(422-p.fy)*s; const ty=1.05; 
    g.rotation.set(p.rx+.018*Math.sin(t*1.3)+(1-E)*.7-X*.5,p.ry+.028*Math.sin(t*.9)+(1-E)*1.0+X*.7,.012*Math.sin(t*.7)+(1-E)*-.18); g.position.set(.06*Math.sin(t*.8)+(A.obj&&A.k?0:0),ty-fy*p.s*.92+.07*Math.sin(t*1.1)-(1-E)*17-X*19,(1-E)*3);
    for(const q of this.pops){ const e=(f<q.a?0:f<q.b?back((f-q.a)/9):1-eio((f-q.b)/6))*sm(seg(q.y0-q.h/2-p.sc,-46,-4)); q.e=cl(e); q.m.visible=e>.01; const wide=q.w>300; const y=(422-(q.y0-p.sc+ST))*s; const k=1+(wide?.07:.24)*e; q.m.scale.setScalar(k); q.m.position.set(q.x*(1-(wide?0:.16)*e),y,.33+1.25*e); q.sh.material.opacity=.95*cl(e); q.sh.position.set(.12,-.35*e,-.3*e-.08); q.e3.visible=e>.05; const over=(q.y0-p.sc-q.h/2<20)||(q.y0-p.sc+q.h/2>VH+60); }
    this.gt.offset.x=-g.rotation.y*.55; this.gt.offset.y=g.rotation.x*.3; this.gl.material.opacity=.16+.12*Math.abs(Math.sin(g.rotation.y*1.5)); this.draw(f,p.sc);
    this.sh.scale.set(11.5*p.s,18.5*p.s,1); this.sh.position.set(g.position.x-.7+g.rotation.y*2,g.position.y-1.1,-3.2); this.sh.material.opacity=.85*E*(1-X) }
}
const body=p=>p.body;
