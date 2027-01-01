"""face.py ROOT job.json — يحرّك وشوش لقطة واحدة ويحفظ رقعة لكل وش بدقة اللوحة (1440x2560).
job: {name, plate, t0, t1, faces:[{pick:[x,y], who:'أحمد'|None, seed, mouth(0..1.3), head, closed(نسبة قفل البداية)}]}"""
import sys,json; sys.path.insert(0,sys.argv[1]+'/film'); from lp import *
import soundfile as sf, openvino as ov, subprocess
from scipy.ndimage import gaussian_filter1d as gf
LIP=[6,12,14,17,19,20]; EYE=[11,13,15,16,18]
FPS=25
def dejump(m,L=14,say=[]):
    """وصلات نوافذ JoyVASA (كل ١٠٠ إطار) بتعمل نطّة: نشيل الفرق ونسيبه يتلاشى على L إطار"""
    m={a:v.copy() for a,v in m.items()}; n=len(m['pitch']); x=np.concatenate([m['exp'].reshape(n,-1)*60,np.stack([m[a] for a in('pitch','yaw','roll')],1)],1)
    st=np.linalg.norm(np.diff(x,axis=0),axis=1); del say[:]
    for i in range(3,n-3):
        d=st[i-1]; nb=np.r_[st[max(0,i-6):i-1],st[i:i+5]]
        if (i==83 and d>1.6*np.median(nb)) or (i in(84,183) and d>3*np.median(nb)) or d>10:   # غير كده رمشة عين طبيعية
            say.append((i,round(float(d),2),round(float(np.median(nb)),2))); k=np.arange(min(L,n-i)); w=.5+.5*np.cos(np.pi*(k+0)/L)
            for a in m:
                v=m[a]; pv=v[i-1]+(v[i-1]-v[i-2]+v[min(i+1,n-1)]-v[i])*.25; off=pv-v[i]; v[i:i+len(k)]+=off[None]*w[:,None,None] if v.ndim==3 else off*w
            x=np.concatenate([m['exp'].reshape(n,-1)*60,np.stack([m[a] for a in('pitch','yaw','roll')],1)],1); st=np.linalg.norm(np.diff(x,axis=0),axis=1)
    return m
class Eng:
    dj=True; only=None; fixseed=None
    def __init__(s,threads=4):
        torch.set_num_threads(threads); s.P=LP(decode=False); s.V=Voice(); c=ov.Core(); o={'NUM_STREAMS':1,'INFERENCE_NUM_THREADS':threads}
        s.r={n:c.compile_model(str(S/f'models/{n}.xml'),'CPU',{**o,'INFERENCE_PRECISION_HINT':p,**({'INFERENCE_NUM_THREADS':1} if n in('wa','wc') else {})}) for n,p in   # نموذج صغير = خيط واحد، وإلا بيتخانقوا على الأنوية
             (('wa','f32'),('wb','bf16'),('wc','f32'),('wd','bf16'))}
        m=c.read_model(str(S/'models/esr2.onnx')); m.reshape([1,3,384,352]); s.e=c.compile_model(m,'CPU',o)
        s.dl=json.load(open(S/'src/timeline.json'))['dialogue']
        s.a={'d':sf.read(str(S/'src/d16.wav'))[0],'f':sf.read(str(S/'src/a16.wav'))[0]}
        q=np.random.default_rng(0).normal(0,1e-4,16000*8); r=s.V(q,seed=3); assert np.abs(r['exp']-s.V.t['mean_exp'].reshape(21,3)).max()<.12; s.neu={k:v[20:].mean(0) for k,v in r.items()}
    def dec(s,f,xs,xd):
        a=s.r['wa']([f,xd,xs]); x,m=a[0].copy(),a[1].copy(); b=s.r['wb']([x]); l,o=b[0].copy(),b[1].copy()
        return s.r['wd']([s.r['wc']([l,m,f])[0].copy(),o])[0].clip(0,1)
    def audio(s,who,t0,t1):
        n=int(round((t1-t0)*16000)); o=np.zeros(n,np.float32)
        for a,b,w,_ in s.dl:
            if w!=who or b<=t0 or a>=t1: continue
            src=s.a['f'] if 240<a<244 else s.a['d']
            i,j=max(a-.06,t0),min(b+.10,t1); x=src[int(i*16000):int(j*16000)]; k=int(round((i-t0)*16000)); x=x[:n-k]; o[k:k+len(x)]=x
        r=np.sqrt((o[np.abs(o)>.01]**2).mean()) if (np.abs(o)>.01).any() else 0
        return o*(.09/r if r else 1)+np.random.default_rng(1).normal(0,1e-4,n).astype(np.float32), bool(r)
    def good(s,x,seed):
        b=s.V.t['mean_exp'].reshape(21,3); best=None
        if s.fixseed is not None: s.last=(0,s.fixseed); return s.V(x,seed=s.fixseed,cfg_scale=2.0)
        for j in range(14):
            m=s.V(x,seed=seed+j*11,cfg_scale=2.0); e=np.abs(m['exp']-b).max(); jy=max(np.abs(np.diff(m[a])).max() for a in('pitch','yaw','roll')); sc=max(e/.13,jy/4.5)
            if best is None or sc<best[0]: best=(sc,m,seed+j*11)
            if sc<1 or (j>=5 and best[0]<1.3): break
        s.last=(round(float(best[0]),2),best[2]); return best[1]
    def motion(s,f,t0,t1):
        torch.set_num_threads(4)
        pre=.6; x,talk=s.audio(f.get('who'),t0-pre,t1); m=s.good(x,f.get('seed',7)); n=int(round((t1-t0)*FPS)); k=int(pre*FPS)
        def fit(v): 
            v=v[k:k+n]; return np.concatenate([v,np.repeat(v[-1:],n-len(v),0)]) if len(v)<n else v
        m={a:fit(v) for a,v in m.items()}; m=dejump(m) if s.dj else m; m['exp']=gf(m['exp'],.55,axis=0)
        for a in('pitch','yaw','roll'): m[a]=gf(m[a],2.2)
        return m,talk
    def run(s,img,f,t0,t1,limit=None,sr=True):
        P=s.P; fs=P.detect(cv2.resize(img,(720,1280),interpolation=cv2.INTER_AREA),.45); px,py=f['pick']
        fc=min(fs,key=lambda r:np.hypot(r[0]+r[2]/2-px*720,r[1]+r[3]/2-py*1280)).copy(); fc[:14]*=2
        lm=P.landmarks(img,fc); c,A,lc=P.crop(img,lm,scale=f.get('scale',2.3)); src=P.source(c)
        m,talk=s.motion(f,t0,t1); f=dict(f); f.setdefault('closed',.85 if talk else 0); n=len(m['pitch']) if limit is None else limit
        ld,cur=P.lipdelta(src,lc,0.0); lipk=float(np.clip((cur-.03)/.12,0,1))*f.get('closed',.85)
        k=src['k']; H=f.get('head',.55); MO=f.get('mouth',1.0); E=f.get('expr',.75); BL=f.get('blink',1.0)
        neu=s.neu; xs=src['xs']; hp={a:(m[a]-m[a].mean())*H for a in('pitch','yaw','roll')}
        x0=None; out=[]; Mk=f.get('mask',1.0)
        yy,xx=np.mgrid[0:512,0:512].astype(np.float32); ctr=lc.mean(0); rx=(lc[:,0].max()-lc[:,0].min())
        w=np.minimum.reduce([xx,511-xx,yy,511-yy])/ (70*Mk); w=np.clip(w-.12,0,1); w=w*w*(3-2*w)
        cx=int(np.clip(ctr[0]-176,0,160)); cy=int(np.clip((lc[:,1].min()+lc[:,1].max())/2-200,0,128))
        gy,gx=np.mgrid[0:768,0:704].astype(np.float32); cm=np.clip(np.minimum.reduce([gx,703-gx,gy,767-gy])/60,0,1)[...,None]; cm=cm*cm*(3-2*cm)
        half=not talk and n>12 and s.only is None; torch.set_num_threads(1)
        for i in range(n):
            if (half and i%2 and i<n-1) or (s.only is not None and i not in s.only): out.append(None); continue
            R=R_(k['pitch']+float(hp['pitch'][i]),k['yaw']+float(hp['yaw'][i]),k['roll']+float(hp['roll'][i]))
            d=torch.from_numpy((m['exp'][i]-neu['exp'])[None]).float()*E
            d[:,LIP]*=MO/E; d[:,EYE]*=BL/E
            if not talk: d[:,LIP]*=.35*(1-f.get('mouthlock',0))
            xd=k['scale'][...,None]*(k['kp']@R+k['exp']+d); xd[...,:2]+=src['t'][:,None,:2]
            xd=P.stitch(xs,xd)+ld*lipk
            g=s.dec(src['f'].numpy(),xs.numpy().astype(np.float32),xd.numpy().astype(np.float32))
            if sr:
                b=cv2.resize(g[0].transpose(1,2,0),(1024,1024),interpolation=cv2.INTER_CUBIC); b=b+.35*(b-cv2.GaussianBlur(b,(0,0),1.6))
                a=s.e([np.ascontiguousarray(g[:,:,cy:cy+384,cx:cx+352]).astype(np.float32)])[0][0].transpose(1,2,0).clip(0,1); r=b[2*cy:2*cy+768,2*cx:2*cx+704]; r[:]=r*(1-.72*cm)+a*.72*cm; g=b
            else: g=cv2.resize(g[0].transpose(1,2,0),(1024,1024),interpolation=cv2.INTER_CUBIC)
            out.append(cv2.cvtColor((g.clip(0,1)*255).astype(np.uint8),cv2.COLOR_RGB2BGR))
        if half and s.only is None:   # الوجه الصامت: نص الإطارات محسوب والباقي بينهم بتدفّق بصري
            dis=cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM); Y,X=np.mgrid[0:1024,0:1024].astype(np.float32); gs=lambda q:cv2.resize(cv2.cvtColor(q,cv2.COLOR_BGR2GRAY),(512,512),interpolation=cv2.INTER_AREA)
            for i in range(1,n-1,2):
                if out[i] is not None: continue
                p,q=out[i-1],out[i+1]; u=cv2.GaussianBlur(cv2.resize(dis.calc(gs(p),gs(q),None),(1024,1024))*2,(0,0),2); v=cv2.GaussianBlur(cv2.resize(dis.calc(gs(q),gs(p),None),(1024,1024))*2,(0,0),2)
                out[i]=cv2.addWeighted(cv2.remap(p,X-.5*u[...,0],Y-.5*u[...,1],cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE),.5,cv2.remap(q,X-.5*v[...,0],Y-.5*v[...,1],cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE),.5,0)
        A2=A.copy(); A2*=2; A2[:,2]+=.5   # من اللوحة إلى رقعة 1024
        return out,A2,cv2.resize(w,(1024,1024)),dict(lip=float(cur),talk=talk,seed=s.last)
def place(img,fr,A,w):
    h,W=img.shape[:2]; Ai=cv2.invertAffineTransform(A); c=np.array([[0,0,1],[1024,0,1],[1024,1024,1],[0,1024,1]],np.float32)@Ai.T
    x0,y0=np.floor(c.min(0)).astype(int).clip(0); x1,y1=np.ceil(c.max(0)).astype(int); x1=min(x1,W); y1=min(y1,h)
    B=Ai.copy(); B[:,2]-=(x0,y0); sz=(int(x1-x0),int(y1-y0)); inter=cv2.INTER_AREA if Ai[0,0]<1 else cv2.INTER_CUBIC
    p=cv2.warpAffine(fr,B,sz,flags=cv2.INTER_CUBIC if np.hypot(*Ai[0,:2])>.7 else cv2.INTER_AREA,borderMode=cv2.BORDER_REPLICATE).astype(np.float32); m=cv2.warpAffine(w,B,sz)[...,None]
    img=img.copy(); r=img[y0:y1,x0:x1]; r[:]=(r*(1-m)+p*m).clip(0,255).astype(np.uint8); return img
