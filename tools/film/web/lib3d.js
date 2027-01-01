import * as T from './node_modules/three/build/three.module.js';
export {T}; export const W=1080,H=1920,U=100;
export const cl=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)), lerp=(a,b,t)=>a+(b-a)*t, sm=t=>{t=cl(t);return t*t*(3-2*t)}, eio=t=>{t=cl(t);return t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2}, out=t=>1-Math.pow(1-cl(t),3), back=t=>{t=cl(t);const c=1.35;return 1+(c+1)*Math.pow(t-1,3)+c*Math.pow(t-1,2)}, seg=(f,a,b)=>cl((f-a)/(b-a));
export const rnd=s=>()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
export const img=u=>new Promise((r,j)=>{const i=new Image();i.onload=()=>r(i);i.onerror=()=>j(new Error('img '+u));i.src=u});
export const canvas=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return[c,c.getContext('2d')]};
export const tex=(c,o={})=>{const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;Object.assign(t,o);return t};
export const rr=(w,h,r)=>{const s=new T.Shape(),x=-w/2,y=-h/2;s.moveTo(x+r,y);s.lineTo(x+w-r,y);s.absarc(x+w-r,y+r,r,-Math.PI/2,0);s.lineTo(x+w,y+h-r);s.absarc(x+w-r,y+h-r,r,0,Math.PI/2);s.lineTo(x+r,y+h);s.absarc(x+r,y+h-r,r,Math.PI/2,Math.PI);s.lineTo(x,y+r);s.absarc(x+r,y+r,r,Math.PI,1.5*Math.PI);return s};
export const face=(w,h,r)=>{const g=new T.ShapeGeometry(rr(w,h,r),20),p=g.attributes.position,u=g.attributes.uv;for(let i=0;i<p.count;i++)u.setXY(i,p.getX(i)/w+.5,p.getY(i)/h+.5);return g};
export const slab=(w,h,r,d,b=.06,seg=5)=>{const g=new T.ExtrudeGeometry(rr(w-2*b,h-2*b,Math.max(.01,r-b)),{depth:d-2*b,bevelEnabled:true,bevelThickness:b,bevelSize:b,bevelSegments:seg,curveSegments:18});g.translate(0,0,-d/2+b);return g};
export const M=(c,r=.4,m=0,o={})=>new T.MeshPhysicalMaterial({color:c,roughness:r,metalness:m,...o});
export const mesh=(g,m,x=0,y=0,z=0,p)=>{const o=new T.Mesh(g,m);o.position.set(x,y,z);o.castShadow=o.receiveShadow=true;p&&p.add(o);return o};
export const GOLD=()=>M('#f0b63f',.24,1,{clearcoat:.4}), PURPLE=()=>M('#4a1f8f',.35,.15,{clearcoat:.8,clearcoatRoughness:.25});
export function environment(R){ const s=new T.Scene(), b=(c,i,w,h,x,y,z)=>{const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({color:new T.Color(c).multiplyScalar(i),side:2}));m.position.set(x,y,z);m.lookAt(0,0,0);s.add(m)};
  s.background=new T.Color('#1a0f2e'); b('#fff4e2',9,7,5,1,9,4); b('#a26bff',7,3,9,-9,1,3); b('#ffc46b',7,2.4,9,9,2,2); b('#ffffff',5,9,1.2,0,3,10); b('#5b2fb0',3,12,5,0,-9,3); b('#ffd9a0',3,5,3,-4,5,-8);
  const p=new T.PMREMGenerator(R),t=p.fromScene(s,.02).texture; return t; }
export const softShadow=()=>{const[c,x]=canvas(256,256);const g=x.createRadialGradient(128,128,10,128,128,126);g.addColorStop(0,'rgba(6,0,16,.85)');g.addColorStop(.55,'rgba(6,0,16,.38)');g.addColorStop(1,'rgba(6,0,16,0)');x.fillStyle=g;x.fillRect(0,0,256,256);return tex(c)};
// نص عربي مجسّم: طبقات متراكبة (الحروف تتشكّل صح في الكانفاس)
export function text3d(s,{size=200,font='El Messiri',w=1400,h=420,depth=.36,layers=14,c1='#fff3c9',c2='#f2b632',c3='#a8690c',side='#7a4a07',weight=700}={}){
  const g=new T.Group(),mk=(fill,bl)=>{const[c,x]=canvas(w,h);x.direction='rtl';x.textAlign='center';x.textBaseline='middle';x.font=`${weight} ${size}px "${font}"`;if(fill)x.fillStyle=fill;else{const q=x.createLinearGradient(0,h/2-size*.55,0,h/2+size*.6);q.addColorStop(0,c1);q.addColorStop(.42,c2);q.addColorStop(.55,'#fff0b8');q.addColorStop(.62,c2);q.addColorStop(1,c3);x.fillStyle=q}x.fillText(s,w/2,h/2);return tex(c)};
  const a=mk(side),b=mk(),G=new T.PlaneGeometry(w/U,h/U);
  for(let i=0;i<layers;i++){const m=new T.Mesh(G,new T.MeshBasicMaterial({map:a,transparent:true,alphaTest:.35,color:new T.Color().setScalar(.45+.55*i/layers)}));m.position.z=-depth+depth*i/layers;g.add(m)}
  const f=new T.Mesh(G,new T.MeshBasicMaterial({map:b,transparent:true,alphaTest:.02,toneMapped:false}));f.position.z=.004;f.renderOrder=3;g.add(f);g.userData.face=f;return g}
export function coin(logo,r=2.6,d=.42){ const g=new T.Group(),rim=GOLD(); 
  const e=mesh(new T.CylinderGeometry(r,r,d,96,1),M('#d99a25',.32,1),0,0,0,g);e.rotation.x=Math.PI/2; 
  const N=90;const kn=new T.InstancedMesh(new T.BoxGeometry(.05,.07,d*.86),rim,N),o=new T.Object3D();for(let i=0;i<N;i++){const a=i/N*Math.PI*2;o.position.set(Math.cos(a)*r,Math.sin(a)*r,0);o.rotation.z=a;o.updateMatrix();kn.setMatrixAt(i,o.matrix)}g.add(kn);
  for(const s of[1,-1]){const t=mesh(new T.TorusGeometry(r*.965,.1,16,96),rim,0,0,s*d/2,g);const [c,x]=canvas(1024,1024);x.fillStyle='#fff';x.beginPath();x.arc(512,512,510,0,7);x.fill();x.drawImage(logo,8,8,1008,1008);const f=mesh(new T.CircleGeometry(r*.94,80),new T.MeshPhysicalMaterial({map:tex(c),roughness:.42,metalness:.05,clearcoat:.7,clearcoatRoughness:.2,envMapIntensity:.55}),0,0,s*(d/2+.012),g);if(s<0)f.rotation.y=Math.PI} return g}
