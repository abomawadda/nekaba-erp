"""تحريك الوشوش: LivePortrait (صورة) + JoyVASA (صوت→حركة) على المعالج فقط."""
import sys, os, pickle, math, pathlib, argparse, types, importlib.util
import numpy as np, cv2, torch, yaml, onnxruntime as ort
import torch.nn.functional as F
S=pathlib.Path(__file__).resolve().parents[1]; M=S/'models'
torch.set_grad_enabled(False)

def _pkg(name, path):
    """يسجّل المجلد كحزمة باسم خاص حتى لا تتعارض وحدات المشروعين."""
    m=types.ModuleType(name); m.__path__=[str(path)]; sys.modules[name]=m
_pkg('lpp',M/'lpsrc/src'); _pkg('lpp.modules',M/'lpsrc/src/modules'); _pkg('lpp.utils',M/'lpsrc/src/utils')
from importlib import import_module as im
_rp=types.ModuleType('lpp.utils.rprint'); _rp.rprint=print; _rp.rlog=print; sys.modules['lpp.utils.rprint']=_rp
camera=im('lpp.utils.camera'); crop=im('lpp.utils.crop')
R_=camera.get_rotation_matrix; deg=camera.headpose_pred_to_degree
cfg=yaml.safe_load(open(M/'lpsrc/src/config/models.yaml'))['model_params']
def sd(p): return torch.load(p,map_location='cpu',weights_only=True)
def strip(d): return {k.replace('module.',''):v for k,v in d.items()}

class LP:
    def __init__(s, decode=True):
        b=M/'lp/base_models'
        s.F=im('lpp.modules.appearance_feature_extractor').AppearanceFeatureExtractor(**cfg['appearance_feature_extractor_params'])
        s.F.load_state_dict(sd(b/'appearance_feature_extractor.pth')); s.F.eval()
        s.M=im('lpp.modules.motion_extractor').MotionExtractor(**cfg['motion_extractor_params'])
        s.M.load_state_dict(sd(b/'motion_extractor.pth')); s.M.eval()
        if decode:
            s.W=im('lpp.modules.warping_network').WarpingNetwork(**cfg['warping_module_params'])
            s.W.load_state_dict(sd(b/'warping_module.pth')); s.W.eval()
            s.G=im('lpp.modules.spade_generator').SPADEDecoder(**cfg['spade_generator_params'])
            s.G.load_state_dict(sd(b/'spade_generator.pth')); s.G.eval()
        N=im('lpp.modules.stitching_retargeting_network').StitchingRetargetingNetwork
        c=sd(M/'lp/retargeting_models/stitching_retargeting_module.pth'); q=cfg['stitching_retargeting_module_params']
        s.S={}
        for k,n in (('stitching','retarget_shoulder'),('lip','retarget_mouth'),('eye','retarget_eye')):
            m=N(**q[k]); m.load_state_dict(strip(c[n])); m.eval(); s.S[k]=m
        so=ort.SessionOptions(); so.intra_op_num_threads=2
        s.lmk=ort.InferenceSession(str(M/'lp/landmark.onnx'),so,providers=['CPUExecutionProvider'])
    # ---- الوش والمعالم
    def detect(s,img,thr=.6):
        h,w=img.shape[:2]; d=cv2.FaceDetectorYN.create(str(M/'yunet.onnx'),'',(w,h),thr,.3,50)
        _,f=d.detect(img); return [] if f is None else sorted(f,key=lambda r:-r[2]*r[3])
    def landmarks(s,img,face):
        pts=face[4:14].reshape(5,2)        # عينان، أنف، ركنا الفم
        x,y,w,h=face[:4]; box=np.array([[x,y],[x+w,y],[x+w,y+h],[x,y+h]],np.float32)
        cur=np.vstack([pts]).astype(np.float32)
        c=box.mean(0); sz=max(w,h)*1.5
        A=np.array([[224/sz,0,112-c[0]*224/sz],[0,224/sz,112-c[1]*224/sz]],np.float32)
        for _ in range(3):
            im_=cv2.warpAffine(img,A,(224,224),flags=cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)
            t=(cv2.cvtColor(im_,cv2.COLOR_BGR2RGB).astype(np.float32)/255).transpose(2,0,1)[None]
            out=s.lmk.run(None,{s.lmk.get_inputs()[0].name:t})
            o=[a for a in out if a.size==406][0].reshape(203,2)*224
            Ai=cv2.invertAffineTransform(A); p=o@Ai[:,:2].T+Ai[:,2]
            A=crop._estimate_similar_transform_from_pts(p.astype(np.float32),224,scale=1.5,vy_ratio=-.1)[0]
        return p
    def crop(s,img,lm,scale=2.3,vy=-.125,dsize=512,rot=True):
        Mi,_=crop._estimate_similar_transform_from_pts(lm.astype(np.float32),dsize,scale=scale,vy_ratio=vy,flag_do_rot=rot)
        c=cv2.warpAffine(img,Mi[:2],(dsize,dsize),flags=cv2.INTER_AREA if Mi[0,0]<1 else cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE)
        return c,Mi[:2], lm@Mi[:2,:2].T+Mi[:2,2]
    def kp(s,x):
        k=s.M(x); b=k['kp'].shape[0]
        for a in('pitch','yaw','roll'): k[a]=deg(k[a])[:,None]
        k['kp']=k['kp'].reshape(b,-1,3); k['exp']=k['exp'].reshape(b,-1,3); return k
    def prep(s,c): 
        t=cv2.cvtColor(cv2.resize(c,(256,256),interpolation=cv2.INTER_AREA),cv2.COLOR_BGR2RGB).astype(np.float32)/255
        return torch.from_numpy(t.transpose(2,0,1)[None])
    def source(s,c):
        x=s.prep(c); k=s.kp(x); f=s.F(x)
        Rs=R_(k['pitch'],k['yaw'],k['roll'])
        t=k['t'].clone(); t[...,2]=0
        xs=k['scale'][...,None]*(k['kp']@Rs+k['exp']); xs[...,:2]+=t[:,None,:2]
        return dict(k=k,f=f,R=Rs,t=t,xs=xs)
    def lipdelta(s,src,lmc,target):
        r=lambda a,b,c,d: np.linalg.norm(lmc[a]-lmc[b])/(np.linalg.norm(lmc[c]-lmc[d])+1e-6)
        cur=r(90,102,48,66)
        v=torch.cat([src['xs'].reshape(1,-1),torch.tensor([[cur,target]],dtype=torch.float32)],1)
        return s.S['lip'](v).reshape(1,21,3),cur
    def eyedelta(s,src,lmc,target):
        r=lambda a,b,c,d: np.linalg.norm(lmc[a]-lmc[b])/(np.linalg.norm(lmc[c]-lmc[d])+1e-6)
        l,q=r(6,18,0,12),r(30,42,24,36)
        v=torch.cat([src['xs'].reshape(1,-1),torch.tensor([[l,q,target]],dtype=torch.float32)],1)
        return s.S['eye'](v).reshape(1,21,3),(l,q)
    def stitch(s,xs,xd):
        d=s.S['stitching'](torch.cat([xs.reshape(1,-1),xd.reshape(1,-1)],1))
        xd=xd+d[:,:63].reshape(1,21,3); xd[...,:2]+=d[:,63:65].reshape(1,1,2); return xd
    def decode(s,f,xs,xd):
        o=s.G(feature=s.W(f,kp_source=xs,kp_driving=xd)['out'])
        return cv2.cvtColor((o[0].permute(1,2,0).numpy().clip(0,1)*255).astype(np.uint8),cv2.COLOR_RGB2BGR)

class Voice:
    """JoyVASA: مقطع صوت 16k → تتابع (exp,pitch,yaw,roll) عند 25 إطار."""
    def __init__(s):
        _pkg('jvp',M/'jv/src'); _pkg('jvp.modules',M/'jv/src/modules')
        c=types.ModuleType('jvp.config'); c.__path__=[]; sys.modules['jvp.config']=c
        bc=types.ModuleType('jvp.config.base_config'); bc.make_abs_path=lambda p:str(M/'hubert'); sys.modules['jvp.config.base_config']=bc
        torch.serialization.add_safe_globals([argparse.Namespace,(pathlib.PosixPath,'pathlib.PosixPath'),(pathlib.PosixPath,'pathlib._local.PosixPath')])
        d=torch.load(M/'jv/mg.pt',map_location='cpu',weights_only=True); a=d['args']
        g=lambda k,v=None:getattr(a,k,v)
        s.a=a; T=im('jvp.modules.dit_talking_head'); _m=T.enc_dec_mask; T.enc_dec_mask=lambda *q,**k:_m(*q,**{**k,'device':'cpu'})
        s.net=T.DitTalkingHead(device='cpu',motion_feat_dim=a.motion_feat_dim,n_motions=a.n_motions,n_prev_motions=a.n_prev_motions,
            feature_dim=a.feature_dim,audio_model=a.audio_model,n_diff_steps=a.n_diff_steps)
        d['model'].pop('denoising_net.TE.pe',None); r=s.net.load_state_dict(d['model'],strict=False)
        s.missing=[k for k in r.missing_keys if 'pe' not in k.split('.')[-1]],r.unexpected_keys; s.net.eval()
        class U(pickle.Unpickler):
            def find_class(self,m,n):
                if m.split('.')[0]=='numpy': return super().find_class(m,n)
                raise pickle.UnpicklingError(m)
        s.t={k:np.asarray(v,np.float32) for k,v in U(open(M/'jv/tpl.pkl','rb')).load().items()}
        s.use=bool(g('use_indicator'))
    def __call__(s,wav,seed=7,cfg_scale=2.8):
        torch.manual_seed(seed); a=s.a; unit=640; n=a.n_motions
        w=torch.from_numpy(np.asarray(wav,np.float32)); L=len(w)//unit
        w=F.pad(w,(1280,640)); k=max(1,math.ceil((len(w)/unit)/n)); pad=n*k*unit-len(w); w=F.pad(w,(0,pad))
        pm=pa=nz=None; out=[]
        for i in range(k):
            ind=torch.ones(1,n) if s.use else None
            if s.use and i==k-1 and pad>0:
                q=math.ceil(pad/unit); 
                if q>0: ind[:,-q:]=0
            m,nz,pf=s.net.sample(w[i*n*unit:(i+1)*n*unit][None],pm,pa,nz,indicator=ind,cfg_mode='incremental',cfg_cond=['audio'],cfg_scale=cfg_scale,dynamic_threshold=0)
            pm=m[:,-a.n_prev_motions:].clone(); pa=pf[:,-a.n_prev_motions:]; out.append(m[0])
        m=torch.cat(out).numpy()[2:2+L]; t=s.t
        rg=lambda x,k:x*(t['max_'+k][0]-t['min_'+k][0])+t['min_'+k][0]
        return dict(exp=(m[:,:63]*t['std_exp']+t['mean_exp']).reshape(-1,21,3),pitch=rg(m[:,67],'pitch'),yaw=rg(m[:,68],'yaw'),roll=rg(m[:,69],'roll'))
