import sys,cv2,numpy as np,onnxruntime as ort,openvino as ov,pathlib
S=pathlib.Path(sys.argv[1]); ids=sys.argv[2:]
lama=ort.InferenceSession(str(S/'models/lama.onnx'),providers=['CPUExecutionProvider']); names=[i.name for i in lama.get_inputs()]
core=ov.Core(); m=core.read_model(str(S/'models/esr2.onnx')); m.reshape([1,3,640,720]); esr=core.compile_model(m,'CPU')
dep=ort.InferenceSession(str(S/'models/depth.onnx'),providers=['CPUExecutionProvider'])
def textmask(im,y0=880,y1=1215):
    r=im[y0:y1].astype(np.int32); mx=r.max(2); 
    g=cv2.cvtColor(im[y0:y1],cv2.COLOR_BGR2GRAY)
    top=cv2.morphologyEx(g,cv2.MORPH_TOPHAT,np.ones((25,25),np.uint8))
    a=((top>70)&(mx>150)).astype(np.uint8)
    # السطور فقط: صفوف فيها كتابة كفاية حول المنتصف
    n,l,st,_=cv2.connectedComponentsWithStats(a,connectivity=8); k=np.zeros_like(a)
    for i in range(1,n):
        x,y,w,h,ar=st[i]
        if h<62 and w<330 and ar>=6 and 40<x+w/2<680: k[l==i]=1
    k=cv2.dilate(k,np.ones((13,13),np.uint8))
    M=np.zeros(im.shape[:2],np.uint8); M[y0:y1]=k; return M
def inpaint(im,M):
    out=im.copy()
    for x,a0,a1 in ((0,0,400),(208,360,720)):
        for y in (700,):
            c=out[y:y+512,x:x+512]; mk=(M[y:y+512,x:x+512]>0).astype(np.uint8)
            if not mk.any(): continue
            keep=np.zeros((512,512,1),np.float32); keep[:,a0-x if a0>x else 0:a1-x]=1; keep=cv2.GaussianBlur(keep,(0,0),6)[...,None] if False else keep
            a=(cv2.cvtColor(c,cv2.COLOR_BGR2RGB).astype(np.float32)/255).transpose(2,0,1)[None]; b=(mk>0).astype(np.float32)[None,None]
            o=lama.run(None,{names[0]:a,names[1]:b})[0][0].transpose(1,2,0)
            if o.max()<=1.5: o=o*255
            o=cv2.cvtColor(o.clip(0,255).astype(np.uint8),cv2.COLOR_RGB2BGR); w=cv2.GaussianBlur((mk>0).astype(np.float32),(0,0),1.5)[...,None]
            w=w*keep; c[:]=(c*(1-w)+o*w).astype(np.uint8)
    return out
for i in ids:
    im=cv2.imread(str(S/f'src/shots/{i}.jpg')); M=textmask(im); cl=inpaint(im,M.copy())
    t=lambda a:(cv2.cvtColor(a,cv2.COLOR_BGR2RGB).astype(np.float32)/255).transpose(2,0,1)[None]
    parts=[esr(t(cl[y:y+640]))[0][0].transpose(1,2,0) for y in (0,320,640)]
    up=np.zeros((2560,1440,3),np.float32); up[0:1280]=parts[0]
    r=np.clip((np.arange(1280)-200)/240,0,1)[:,None,None]
    up[640:1920]=up[640:1920]*(1-r)+parts[1]*r; up[1280:2560]=up[1280:2560]*(1-r)+parts[2]*r
    up=cv2.cvtColor((up.clip(0,1)*255).astype(np.float32),cv2.COLOR_RGB2BGR); bi=cv2.resize(cl,(1440,2560),interpolation=cv2.INTER_CUBIC).astype(np.float32)
    f=(up*.7+bi*.3).clip(0,255).astype(np.uint8)
    # عمق
    d=cv2.resize(cl,(518,924)); d=(cv2.cvtColor(d,cv2.COLOR_BGR2RGB).astype(np.float32)/255-[.485,.456,.406])/[.229,.224,.225]
    z=dep.run(None,{dep.get_inputs()[0].name:d.transpose(2,0,1)[None].astype(np.float32)})[0].squeeze(); z=(z-z.min())/(np.ptp(z)+1e-6)
    cv2.imwrite(str(S/f'plates/{i}.png'),f); cv2.imwrite(str(S/f'plates/{i}_z.png'),(cv2.resize(z,(720,1280))*255).astype(np.uint8)); cv2.imwrite(str(S/f'work/c_{i}.jpg'),np.hstack([cl,cv2.cvtColor(cv2.resize((z*255).astype(np.uint8),(720,1280)),cv2.COLOR_GRAY2BGR)])); print(i,int((M>0).sum()),flush=True)
