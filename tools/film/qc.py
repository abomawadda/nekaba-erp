"""qc.py ROOT — إطارات سوداء/مجمّدة/قفزات خارج مواضع القطع"""
import cv2,sys,json,re,numpy as np
from multiprocessing import Pool
S=sys.argv[1]
def th(f):
    x=cv2.imread(f'{S}/frames/f/{f:05d}.jpg',cv2.IMREAD_REDUCED_COLOR_8); return None if x is None else (x.shape,cv2.resize(x,(68,120),interpolation=cv2.INTER_AREA))
if __name__=='__main__':
    with Pool(4) as p: R=p.map(th,range(7160),64)
    print('ناقص',[i for i,r in enumerate(R) if r is None],'مقاسات',{r[0] for r in R if r}); A=np.stack([r[1] for r in R]).astype(np.float32)
    m=A.mean((1,2,3)); print('داكن جداً',[i for i in range(7160) if m[i]<5])
    d=np.abs(np.diff(A,axis=0)).mean((1,2,3)); t=open(S+'/web/shots.js').read(); C={q[k] for q in json.load(open(S+'/work/edl.json')) for k in('a','b')}|{int(x) for g in re.findall(r'\d+:\[(\d+),(\d+)\]',t[t.index('RNG='):]) for x in g}
    print('مجمّد',[i+1 for i in range(7159) if d[i]<.01][:60])
    med=np.array([np.median(d[max(0,i-6):i+7]) for i in range(len(d))]); print('قفزات',[(i+1,round(float(d[i]),1)) for i in range(7159) if d[i]>6 and d[i]>4*med[i]+2 and not any(abs(i+1-c)<=1 for c in C)])
    sp=[(i+1,round(float(d[i]),1)) for i in range(1,7158) if d[i]>3 and d[i]>2.5*max(d[i-1],d[i+1]) and not any(abs(i+1-c)<=1 for c in C)]; print('نبضات',sp)
