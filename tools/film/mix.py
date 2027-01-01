"""mix.py ROOT — مؤثرات + أجواء + موسيقى + صوت المستخدم ← audio/mix.wav"""
import sys,json,numpy as np,soundfile as sf,os
from scipy.signal import butter,sosfilt,sosfiltfilt,fftconvolve,resample_poly
S=sys.argv[1]; SR=48000; N=int(286.4*SR); A=S+'/audio/'; rg=np.random.default_rng(3)
def flt(x,lo=None,hi=None,o=2):
    if lo and hi: s=butter(o,[lo,hi],'band',fs=SR,output='sos')
    elif lo: s=butter(o,lo,'high',fs=SR,output='sos')
    else: s=butter(o,hi,'low',fs=SR,output='sos')
    return sosfilt(s,x,axis=0)
t_=lambda d:np.arange(int(d*SR))/SR
def env(n,a,r): e=np.ones(n); a=min(int(a*SR),n); r=min(int(r*SR),n); e[:a]*=np.linspace(0,1,a)**1.5; e[n-r:]*=np.linspace(1,0,r)**1.5; return e
def pan(x,p=0): return np.stack([x*np.cos((p+1)*np.pi/4),x*np.sin((p+1)*np.pi/4)],1)*1.414
def ir(d,seed,hi=6500,pre=.018):
    r=np.random.default_rng(seed); n=int(d*SR); x=r.normal(0,1,(n,2))*np.exp(-6.9*np.arange(n)/n)[:,None]; x=flt(flt(x,180),None,hi,1); x/=np.sqrt((x**2).sum(0)); return np.concatenate([np.zeros((int(pre*SR),2)),x])
def rev(x,I): return np.stack([fftconvolve(x[:,c],I[:,c])[:len(x)] for c in(0,1)],1)
# ---------- المؤثرات
fx=np.zeros((N,2)); amb=np.zeros((N,2))
def put(b,x,t,g=1): 
    i=int(t*SR); j=max(0,-i); i=max(0,i); n=min(len(x)-j,N-i); 
    if n>0: b[i:i+n]+=x[j:j+n]*g
def sweep(d,f0,f1,q=.6,seed=0,pk=.55):  # نفخة هوا متحركة
    r=np.random.default_rng(seed); n=int(d*SR); x=r.normal(0,1,n); k=16; out=np.zeros(n); u=np.arange(n)/n
    for i in range(k):
        fc=f0*(f1/f0)**(i/(k-1)); w=np.exp(-((u-i/(k-1))/(1.1/k))**2); out+=flt(x,fc*(1-q/2),min(fc*(1+q/2),20000))*w
    e=np.where(u<pk,(u/pk)**2.2,((1-u)/(1-pk))**1.6); return out/np.abs(out).max()*e
def whoosh(s=0,p=1): 
    x=sweep(.62,320,2600,.9,s); m=np.linspace(-.6*p,.6*p,len(x)); return np.stack([x*np.cos((m+1)*np.pi/4),x*np.sin((m+1)*np.pi/4)],1)
def tap(): t=t_(.16); x=.6*np.sin(2*np.pi*1650*t)*np.exp(-t*85)+.5*np.sin(2*np.pi*420*t)*np.exp(-t*60); x[:90]+=rg.normal(0,.35,90)*np.linspace(1,0,90); return pan(x)
def pop(k=0): t=t_(.24); f=360*(1+.9*np.minimum(1,t/.07))*(1+.06*(k%4)); x=np.sin(2*np.pi*np.cumsum(f)/SR)*np.exp(-t*24)*np.minimum(1,t/.006); a=sweep(.24,1500,5200,.8,k)*.22; return pan(x*.7+a,.15*(-1)**k)
def swipe(k=0): return pan(sweep(.3,900,4200,.8,k+40),0)
def boom(f=52,d=1.7): t=t_(d); x=np.sin(2*np.pi*(f*t+26*(1-np.exp(-t*9))/9))*np.exp(-t*2.6)*np.minimum(1,t/.004); return pan(x+.25*flt(rg.normal(0,1,len(t)),None,240)*np.exp(-t*7))
def bell(fr,d=2.4,v=1): t=t_(d); x=sum(a*np.sin(2*np.pi*f*m*t+ph)*np.exp(-t*(2+m*.8)) for f in fr for m,a,ph in((1,1,0),(2.01,.4,1),(3.02,.18,2),(5.4,.07,.5))); return pan(x/len(fr)*np.minimum(1,t/.003)*v)
def thud(f=95,d=.32): t=t_(d); return pan(np.sin(2*np.pi*(f*t+14*(1-np.exp(-t*30))/30))*np.exp(-t*15)+.3*flt(rg.normal(0,1,len(t)),200,1700)*np.exp(-t*42))
def riser(d): t=t_(d); u=t/d; x=sweep(d,280,6800,.7,77,.97)*.8+.2*np.sin(2*np.pi*np.cumsum(180*2**(u*2))/SR)*u**2; return pan(x)
def spark(k=0): 
    o=np.zeros((int(1.5*SR),2)); r=np.random.default_rng(k)
    for i in range(16): b=bell([r.choice([2093,2349,2637,3136,3520,4186])],.7,.2+.3*r.random()); i0=int((i*.045+r.random()*.03)*SR); n=min(len(b),len(o)-i0); o[i0:i0+n]+=b[:n]*[.6+.8*r.random(),.6+.8*r.random()]
    return o
f=lambda fr:fr/25
cnt=0
for k,fr in json.load(open(A+'ev.json')):
    cnt+=1; t=f(fr)
    if k=='whoosh': put(fx,whoosh(cnt,(-1)**cnt),t-.34,.13)
    if k=='tap': put(fx,tap(),t,.13)
    if k=='pop': put(fx,pop(cnt),t,.10)
    if k=='swipe': put(fx,swipe(cnt),t-.1,.07)
for fr,p in((1178,-1),(1200,1),(1239,-1)): put(fx,whoosh(fr,p),f(fr),.11); put(fx,bell([1174.7,1568],1.2),f(fr)+.35,.03)
put(fx,riser(1.4),47.2+1.45,.05); put(fx,riser(2.4),74.82-2.4,.15); put(fx,boom(),74.82,.42); put(fx,spark(1),74.86,.16); put(fx,whoosh(5),73.0,.10)
for i in range(5): put(fx,thud(90+i*7),f(2666+2+i*4+8.5),.22)
for i in range(3): put(fx,tap(),f(2666+20+i*8),.15); put(fx,bell([1318.5*(1+.125*i)],.6),f(2666+20+i*8),.03)
put(fx,pop(3),f(2719),.13); put(fx,spark(2),f(2980),.05); put(fx,thud(120),f(3706+27),.3); put(fx,bell([880,1318.5],1.4),f(3706+27),.06)
for i in range(2): put(fx,sweep(.35,700,1800,.6,i)[:,None]*[1,1],f(3706+27+i*14),.03)
n=int(3.3*SR); pl=flt(rg.normal(0,1,n),120,900)*np.sin(np.pi*np.arange(n)/n)**1.4; pl/=np.abs(pl).max(); m=np.linspace(-.8,.6,n); put(fx,np.stack([pl*np.cos((m+1)*np.pi/4),pl*np.sin((m+1)*np.pi/4)],1),175.1,.12)
put(fx,sweep(.5,400,7000,1,9)[:,None]*[1,1],189.36,.12); put(fx,spark(5),189.42,.16); put(fx,thud(70,.4),189.4,.2)
put(fx,bell([1046.5,1568],1.3),f(5466),.10); put(fx,whoosh(8,-1),f(5584),.11); put(fx,thud(74,.4),f(5516+103),.42); put(fx,pop(1),f(5516+118),.10)
put(fx,riser(1.5),260.0-1.5,.13); put(fx,boom(49),260.0,.36); put(fx,spark(9),260.1,.14); put(fx,whoosh(3),261.0,.07); put(fx,spark(12),269.8,.08); put(fx,spark(14),277.1,.10)
for a,k in((6528,1),(6575,2),(6645,3),(6700,4),(6776,1),(6815,2)): put(fx,sweep(.4,1200,5200,.8,k)[:,None]*[1,1],f(a)-.05,.035)
# ---------- الأجواء
def bed(a,b,x,g,fi=.35,fo=.45):
    n=int((b-a)*SR); x=x[:n]; x=x/np.sqrt((x**2).mean()); put(amb,x*env(len(x),fi,fo)[:,None],a,g)
st=lambda n:np.random.default_rng(int(n)%997).normal(0,1,(int(n),2))
room=lambda d:flt(st(d*SR),70,420,1)
def sea(d): n=int(d*SR); t=np.arange(n)/SR; w=.35+.65*(.5+.5*np.sin(2*np.pi*t/4.3-1.2))**2; w2=.35+.65*(.5+.5*np.sin(2*np.pi*t/5.6+.6))**2; x=st(n); return flt(x,180,1300,1)*np.stack([w,w2],1)+.35*flt(st(n+7)[:n],1500,7000,1)*np.stack([w,w2],1)**2.4
def city(d): n=int(d*SR); x=flt(st(n),60,700,1); t=np.arange(n)/SR; o=x*(1+.3*np.sin(2*np.pi*t/3.1))[:,None]; return o/np.sqrt((o**2).mean())
def birds(d):
    o=np.zeros((int(d*SR),2)); r=np.random.default_rng(8)
    for _ in range(int(d*2.6)):
        t=t_(.09+.07*r.random()); f0=2700+r.random()*1700; x=np.sin(2*np.pi*np.cumsum(f0+500*np.sin(2*np.pi*(9+9*r.random())*t))/SR)*np.hanning(len(t)); i=int(r.random()*(len(o)-len(t))); o[i:i+len(t)]+=pan(x,r.random()*1.6-.8)*(.3+.7*r.random())
    return o+1e-6*st(len(o))
def bus(d): n=int(d*SR); t=np.arange(n)/SR; x=flt(st(n),35,190,1); x=x/x.std(); e=.5*np.sin(2*np.pi*46*t+.6*np.sin(2*np.pi*.7*t))+.3*np.sin(2*np.pi*92*t); return x*(1+.4*np.sin(2*np.pi*1.7*t))[:,None]+e[:,None]
def night(d): n=int(d*SR); t=np.arange(n)/SR; cr=np.sin(2*np.pi*4300*t)*(np.sin(2*np.pi*17*t)>0)*(np.sin(2*np.pi*.9*t)>.1); return city(d)+.16*cr[:,None]*[.7,1.]
bed(0,3.3,city(3.3),.020,.5,.8); bed(0.2,3.2,birds(3),.008,.5,.8); bed(2.3,30.5,room(28.3),.010,.6,.6); bed(18.0,25,city(7),.006)
bed(30.4,34.6,bus(4.3),.020); bed(34.4,43.6,room(9.3),.008); bed(43.4,47.3,sea(4),.022); bed(50.7,56.4,room(5.8),.006); bed(56.4,59.2,birds(2.9),.006); bed(59.0,63.5,bus(4.6),.020); bed(63.3,67.2,night(4),.013)
bed(76.0,87.4,room(11.4),.007); bed(95.7,103.5,room(7.9),.007); bed(109.8,118.6,room(8.9),.007); bed(124.7,129.3,birds(4.6),.007); bed(129.1,132.4,sea(3.4),.022); bed(136,139.6,room(3.7),.007); bed(146.2,148.4,room(2.3),.007); bed(164.4,167.1,room(2.8),.009); bed(172,175.2,room(3.3),.009); bed(182.8,186.6,room(3.9),.009)
bed(191.6,194.6,room(3.1),.009); bed(199.9,203.4,room(3.6),.010); bed(203.2,205.7,birds(2.6),.006); bed(205.6,213.2,room(7.7),.012); bed(213,215.4,night(2.5),.010); bed(229.8,243.9,night(14.2),.011,.6,.8); bed(253,256.1,birds(3.2),.006); bed(255.8,260,sea(4.3),.026,.5,.6)
def clink(t,g): put(fx,bell([3322,4978],.5),t,g)
clink(13.3,.035); clink(14.62,.02); clink(200.05,.04)
# ---------- الصوت
d,_=sf.read(S+'/src/dlg.mp3'); v=np.zeros(N); n=min(N,len(d)); v[:n]=d[:n]*.77
def splice(t0,fn,a,b):
    x,_=sf.read(A+fn); x=x.mean(1) if x.ndim>1 else x; i,j=int(a*SR),min(int(b*SR),N); y=x[int((a-t0)*SR):int((a-t0)*SR)+j-i]; j=i+len(y); k=int(.03*SR); w=np.ones(len(y)); w[:k]=np.linspace(0,1,k); w[-k:]=np.linspace(1,0,k); v[i:j]=v[i:j]*(1-w)+y*w
if os.path.exists(A+'voc_236.wav'): splice(236,'voc_236.wav',239.8,243.85)
if os.path.exists(A+'voc_254.wav'): splice(254,'voc_254.wav',259.75,282.9)
v[int(274.4*SR):]*=0
v=flt(v,78); 
def comp(x,th=-20,ratio=2.2,at=.006,rl=.12):
    e=np.abs(x); h=int(.002*SR); m=np.array([e[i:i+h].max() for i in range(0,len(e),h)]); a,r=np.exp(-h/SR/at),np.exp(-h/SR/rl); y=0; o=np.zeros(len(m))
    for i,q in enumerate(m): c=a if q>y else r; y=c*y+(1-c)*q; o[i]=y
    g=20*np.log10(o+1e-6); g=np.minimum(0,(th-g)*(1-1/ratio)); return x*10**(np.interp(np.arange(len(x)),np.arange(len(m))*h,g)/20),np.interp(np.arange(len(x)),np.arange(len(m))*h,o)
vr=np.sqrt((v[np.abs(v)>.02]**2).mean()); v*=.16/vr; v,ve=comp(v); v=v+.18*flt(v,2600,6000,1); 
I=ir(.55,5,5200,.008); V=np.stack([v,v],1); V=V+.055*rev(V,I)
# ---------- الموسيقى
H=ir(2.3,9); G=dict(keys=(1.0,.20,-.12),plk=(.95,.24,.18),pad=(.62,.22,0),low=(1.0,.05,0),str=(.95,.30,0),lead=(1.0,.36,.05),perc=(.85,.13,0)); mu=np.zeros((N,2))
for k,(g,w,p) in G.items():
    x,_=sf.read(A+k+'.wav',frames=N); x=np.pad(x,((0,N-len(x)),(0,0))) if len(x)<N else x; x=x*[1-max(0,p),1+min(0,p)]; mu+=g*(x+w*2.2*rev(x,H))
mu=flt(mu,32); mr=np.sqrt((mu**2).mean()); mu*=.075/mr
# خفض الموسيقى تحت الكلام
act=(ve>.028).astype(float); h=480; m=act[::h]; y=0; o=[]
look=int(.10*SR/h); m=np.array([m[i:i+look+1].max() for i in range(len(m))])
for q in m: c=np.exp(-h/SR/(.07 if q>y else .5)); y=c*y+(1-c)*q; o.append(y)
dk=np.interp(np.arange(N),np.arange(len(o))*h,o); mid=flt(mu,900,4200,1); mu=(mu-.42*mid*dk[:,None])*(10**(-5.2*dk/20))[:,None]
TG=[(0,2.6,-25),(2.6,30.5,-36),(30.5,43.6,-34),(43.6,50.7,-32),(50.7,57,-33),(57,67,-31),(67,74.6,-29),(74.6,76.1,-17.5),(76.1,99.9,-35),(99.9,112.4,-34),(112.4,124.8,-34),(124.8,136,-34),(136,155.2,-35),(155.2,172,-35.5),(172,182.9,-33),(182.9,189,-33),(189,191.6,-23),(191.6,199.9,-34),(199.9,213,-37),(213,232.3,-34),(232.3,240,-37),(240,243.7,-35),(243.7,250,-34),(250,259.6,-31.5),(259.6,273.9,-29.5),(273.9,277,-23),(277,286.4,-20)]
sect=np.zeros(N); db=lambda a,b:20*np.log10(np.sqrt((mu[int(a*SR):int(b*SR)]**2).mean())+1e-9)
GG=[10**((T-db(a,b))/20) for a,b,T in TG]; print([(a,round(20*np.log10(g),1)) for (a,b,T),g in zip(TG,GG)]); xs=[];ys=[]
for (a,b,T),g in zip(TG,GG): d=.12 if T>-24 else .3; xs+=[a+d,b-.05 if b-.05>a+d else a+d+.01]; ys+=[g,g]
sect=np.interp(np.arange(N)/SR,xs,ys); mu*=sect[:,None]
fx=fx+.18*rev(fx,H); amb*=(1-.25*dk)[:,None]
out=V*1.0+mu+fx*.95+amb; out*=env(N,.02,1.6)[:,None]
def lim(x,c=.86):
    p=np.abs(x).max(1); h=48; q=np.array([p[i:i+h].max() for i in range(0,N,h)]); g=np.minimum(1,c/np.maximum(q,1e-6)); g=np.array([g[max(0,i-3):i+4].min() for i in range(len(g))]); y=1; o=[]
    for a in g: y=a if a<y else y+(a-y)*.012; o.append(y)
    return x*np.interp(np.arange(N),np.arange(len(o))*h,o)[:,None]
import subprocess,re
def lufs(p): r=subprocess.run(['ffmpeg','-hide_banner','-nostats','-i',p,'-af','ebur128=peak=true','-f','null','-'],capture_output=True,text=True).stderr; s=r[r.rfind('Summary'):]; return float(re.search(r'I:\s+(-?[\d.]+)',s)[1]),float(re.search(r'Peak:\s+(-?[\d.]+)',s)[1])
sf.write(A+'m0.wav',lim(out),SR,subtype='FLOAT'); L,_=lufs(A+'m0.wav'); out*=10**((-14.6-L)/20); sf.write(A+'mix.wav',lim(out),SR,subtype='PCM_24'); print('LUFS,TP',lufs(A+'mix.wav'))
for n_,x in(('V',V),('mu',mu),('fx',fx),('amb',amb)): sf.write(A+f'bus_{n_}.wav',x.astype(np.float32),SR,subtype='FLOAT')
q=lambda x,a,b:20*np.log10(np.sqrt((x[int(a*SR):int(b*SR)]**2).mean())+1e-9)
for a,b in((0,2.5),(3,30),(30.5,43.5),(44,50),(51,66),(67,76),(77,99),(100,112),(113,124),(125,136),(136,155),(155,172),(172,182),(183,191),(192,199),(200,213),(213,232),(233,243),(244,259),(260,273),(274,285)): print(a,b,'V %.0f mu %.0f fx %.0f amb %.0f'%tuple(q(x,a,b) for x in(V,mu,fx,amb)))
