"""plates.py ROOT [ids…] — يركّب الوش المتحرك على اللوحة + حركة كاميرا بعمق 2.5D + تلوين + مؤثرات، لكل إطار."""
import sys,json,pathlib,cv2,numpy as np,os
S=pathlib.Path(sys.argv[1]); ids=set(sys.argv[2:]); Q=json.load(open(S/'work/edl.json')); O=S/'frames/p'; O.mkdir(parents=True,exist_ok=True)
STEP=int(os.environ.get('STEP','1')); cv2.setNumThreads(int(os.environ.get('TH','2')))
W,H=1080,1920; PW,PH=1440,2560
uu,vv=np.meshgrid(np.arange(0,W,4,dtype=np.float32)+1.5,np.arange(0,H,4,dtype=np.float32)+1.5)
ease=lambda t:t*t*(3-2*t); rng=np.random.default_rng(4)
grain=[cv2.GaussianBlur(rng.normal(0,1,(H+64,W+64)).astype(np.float32),(0,0),.8) for _ in range(5)]
r=np.hypot((np.arange(W)-W/2)/W*1.05,((np.arange(H)-H*.46)/H)[:,None]*1.0); VIG=(1-np.clip((r-.36)/.5,0,1)**1.7*.42).astype(np.float32)[...,None]
nz=[cv2.resize(cv2.GaussianBlur(rng.normal(0,1,(160,90)).astype(np.float32),(0,0),k),(720,1280),interpolation=cv2.INTER_CUBIC) for k in (2,2,3.5,3.5)]; nz=[x/x.std() for x in nz]
def tone(t):  # تدرّج لوني درامي: بارد في الشك ← دافئ في الأمل
    K=[(0,.94,.0,1.02),(3,.80,-.05,1.0),(30,.78,-.06,.99),(43,.86,.0,1.0),(44,1.04,.05,1.04),(50.7,.84,-.02,1.0),(57,.98,.04,1.02),(60,.82,-.03,1.0),(66,.98,.0,1.03),(76,1.0,.04,1.05),(203,1.0,.03,1.04),(206,.88,-.01,1.0),(213,.88,-.02,1.0),(232,.96,.03,1.02),(244,.9,.0,1.01),(253,1.04,.05,1.05),(262,1.08,.06,1.06)]
    x=[k[0] for k in K]; return [np.interp(t,x,[k[j] for k in K]) for j in(1,2,3)]
def grade(f,t):
    sat,temp,ex=tone(t); g=f@np.array([.114,.587,.299],np.float32); f=g[...,None]*(1-sat)+f*sat; f=f*ex
    f=f*np.array([1-temp,1,1+temp],np.float32); f=f/255; f=np.clip(f,0,1.2)
    f=f+.10*(f-.42)*(1-np.clip(np.abs(f-.42)*1.6,0,1)); f=f*.985+np.array([.017,.010,.012],np.float32)  # سواد مرفوع خفيف بنفسجي
    return f*255
_rm=cv2.remap
cv2.remap=lambda a,x,y,*b,**k:_rm(a,np.asarray(x,np.float32),np.asarray(y,np.float32),*b,**k)
class Shot:
    def __init__(s,q):
        s.q=q; s.im=cv2.imread(str(S/f"plates/{q['plate']}.png")); z=cv2.imread(str(S/f"plates/{q['plate']}_z.png"),0).astype(np.float32)/255; s.z=cv2.GaussianBlur(z,(0,0),4); s.z0=float(np.median(s.z[300:800,200:520]))
        s.F=[]
        for j,_ in enumerate(q['faces']):
            d=S/f"faces/{q['id']}_{j}"
            if (d/'ok.json').exists():
                m=json.load(open(d/'ok.json')); A=np.array(m['A']); Ai=cv2.invertAffineTransform(A); w=cv2.imread(str(d/'w.png'),0).astype(np.float32)/255
                c=np.array([[0,0,1],[1024,0,1],[1024,1024,1],[0,1024,1]],float)@Ai.T; x0,y0=np.floor(c.min(0)).astype(int).clip(0); x1,y1=np.ceil(c.max(0)).astype(int); x1=min(x1,PW); y1=min(y1,PH); B=Ai.copy(); B[:,2]-=(x0,y0); sz=(int(x1-x0),int(y1-y0))
                s.F.append((d,m['n'],B,sz,(x0,y0,x1,y1),cv2.warpAffine(w,B,sz)[...,None],cv2.INTER_AREA if np.hypot(*Ai[0,:2])<.6 else cv2.INTER_LINEAR))
        s.sh=s.sea_mask() if q.get('fx')=='sea' else None
    def sea_mask(s):
        z=cv2.resize(s.z,(720,1280)); m=np.zeros((1280,720),np.float32); m[int(1280*.40):]=1; m=m*(1-np.clip((z-np.linspace(0,1,1280)[:,None]*.0-.55*np.clip((np.arange(1280)/1280-.38)/.62,0,1)[:,None]-.10)/.06,0,1)); return cv2.GaussianBlur(m,(0,0),5)
    def frame(s,i):   # i = رقم الإطار داخل اللقطة
        q=s.q; n=q['b']-q['a']; T=(q['a']+i)/25; p=min(1.15,i/max(1,n-1)); e=p*.75+ease(min(p,1))*.25
        im=s.im
        if s.F:
            im=im.copy()
            for d,m,B,sz,(x0,y0,x1,y1),w,fl in s.F:
                fr=cv2.imread(str(d/f'{min(i,m-1):04d}.jpg')); a=cv2.warpAffine(fr,B,sz,flags=fl,borderMode=cv2.BORDER_REPLICATE).astype(np.float32); r=im[y0:y1,x0:x1]; r[:]=(r*(1-w)+a*w).astype(np.uint8)
        z0,z1,ax,ay,bx,by=q['cam']; Z=z0+(z1-z0)*e; cx=ax+(bx-ax)*e; cy=ay+(by-ay)*e
        hs=2.6 if q.get('fx')!='bus' else 5.5; hx=hs*(np.sin(T*1.7+q['id'])+.6*np.sin(T*2.9)); hy=hs*(np.sin(T*1.3+2)+.5*np.sin(T*3.7))
        if q.get('fx')=='bus': hy+=3.2*np.sin(T*13)*max(0,np.sin(T*1.9))
        k=PW/W/Z; hw,hh=W/2*k,H/2*k; m=q['par']*1.4+10; cX=np.clip(cx*PW+hx,hw+m,PW-hw-m) if PW/2-hw-m>0 else PW/2; cY=np.clip(cy*PH+hy,hh+m,PH-hh-m) if PH/2-hh-m>0 else PH/2
        X=cX+(uu-W/2)*k; Y=cY+(vv-H/2)*k; z=cv2.remap(s.z,X/2,Y/2,cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)-s.z0
        o=(e-.5)*2*(1 if q['id']%2 else -1); X=X-z*q['par']*1.35*o-(X-cX)*z*.022*(e-.5)*2; Y=Y-(Y-cY)*z*.022*(e-.5)*2
        fx=q.get('fx')
        if fx=='sea':
            mk=cv2.remap(s.sh,X/2,Y/2,cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE); a=cv2.remap(np.roll(nz[0],int(T*30)%720,1),X/2,(Y/2*2.2)%1279,cv2.INTER_LINEAR); b=cv2.remap(np.roll(nz[1],-int(T*22)%720,1),X/2,(Y/2*2.6+T*14)%1279,cv2.INTER_LINEAR); per=np.clip((Y/PH-.38)*2.2,.12,1.2)
            X=X+mk*per*(a+b)*3.6; Y=Y+mk*per*(a-b)*2.6; gl=mk*np.clip(a*b*1.1-.75,0,1.4)
        if fx=='steam':
            mk=np.exp(-((X/PW-.6)/.2)**2)*np.clip((.46-Y/PH)/.12,0,1)*np.clip((Y/PH-.03)/.1,0,1); a=cv2.remap(nz[2],X/2,(Y/2+T*52)%1279,cv2.INTER_LINEAR); X=X+mk*a*10; Y=Y+mk*np.abs(a)*3
        up=lambda a:cv2.resize(a.astype(np.float32),(W,H),interpolation=cv2.INTER_LINEAR)
        f=cv2.remap(im,up(X),up(Y),cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE).astype(np.float32)
        if fx=='sea':
            f+=up(gl)[...,None]*np.array([70,150,235],np.float32)*.6
        if fx=='lights':
            g=np.clip((f[...,2]-f[...,0]*1.1-25)/90,0,1)*np.clip((f.max(2)-70)/90,0,1); g=cv2.GaussianBlur(cv2.resize(g,(270,480)),(0,0),9); f*=(.72+.33*min(1,e*1.3)); f+=cv2.resize(g,(W,H))[...,None]*np.array([40,120,215],np.float32)*(.2+1.15*ease(min(1,e*1.15)))
        if fx=='glow':
            a=.5+.5*np.sin(T*2.1)*.35+.08*np.sin(T*9.3); g=np.exp(-(((uu-W*.55)/420)**2+((vv-H*.74)/520)**2)); f+=up(g)[...,None]*np.array([26,17,14],np.float32)*(.8+a*.5)
        if fx in('warm','sun'):
            g=np.exp(-(((uu-W*(1.02-.25*e))/520)**2+((vv-H*.12)/760)**2)); f+=up(g)[...,None]*np.array([18,52,92],np.float32)*(.65+.2*np.sin(T*1.2))
        if fx=='bus':
            c=((T*0.55)%1.7)-.35; g=np.exp(-(((uu/W+vv/H*.25)-c)/.14)**2); f+=up(g)[...,None]*np.array([14,34,56],np.float32)
        f=cv2.addWeighted(f,1.22,cv2.GaussianBlur(f,(0,0),1.5),-.22,0)
        f=grade(f,T)*VIG; g=grain[(q['a']+i)%5]; a,b=(q['a']+i)*37%64,(q['a']+i)*53%64; l=f.mean(2); f+=(g[a:a+H,b:b+W]*(3.6-1.6*np.clip(l/200,0,1)))[...,None]
        return f.clip(0,255).astype(np.uint8)
by={q['id']:q for q in Q}; prev={}
for a,b in zip(sorted(Q,key=lambda q:q['a']),sorted(Q,key=lambda q:q['a'])[1:]): 
    if a['b']==b['a']: prev[b['id']]=a
rdy=lambda q:all((S/f"faces/{q['id']}_{j}/ok.json").exists() for j,_ in enumerate(q['faces']))
if __name__=='__main__':
    for q in Q:
        if ids and str(q['id']) not in ids: continue
        n=q['b']-q['a']; tail=8; x=q.get('xin',0); pq=prev.get(q['id']) if x else None
        if not os.environ.get('FORCE') and (not rdy(q) or (pq and not rdy(pq)) or (O/f"{q['id']:02d}_{n+tail-1:04d}.jpg").exists()): continue
        s=Shot(q); ps=Shot(pq) if pq else None
        for i in range(0,n+tail,STEP):
            f=s.frame(i)
            if ps and i<8: a=ease((i+1)/(min(x,8)+1)); f=cv2.addWeighted(f,a,ps.frame(pq['b']-pq['a']+i),1-a,0) if a<1 else f
            cv2.imwrite(str(O/f"{q['id']:02d}_{i:04d}.jpg"),f,[1,93])
        print('ok',q['id'],flush=True)
