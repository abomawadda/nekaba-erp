# يبني: اختيار أوضح نسخة لكل جملة، التوقيت، غلاف الصوت للشفايف، الموسيقى والمؤثرات
import json,wave,glob,re,sys,difflib,subprocess,numpy as np
SR=48000; rng=np.random.default_rng(7)
def rd(f):
    w=wave.open(f); a=np.frombuffer(w.readframes(w.getnframes()),dtype=np.int16).astype(np.float32)/32768; return a,w.getframerate()
pick=json.load(open('pick.json')); CAPS=json.load(open('caps.json')); GAP={'s1':.55,'s2':.6,'s3':.6,'s4':.6,'s5':.6,'s6':.75,'s7':4.2}; LEAD={'s1':.5,'s2':1.0}
t=0; sc=[]; caps=[]; tr=[]
for k in ['s1','s2','s3','s4','s5','s6','s7']:
    subprocess.run(['ffmpeg','-v','error','-y','-i',pick[k],'-af',f'atempo={sys.argv[1] if len(sys.argv)>1 else ".93"},highpass=f=70,acompressor=threshold=-20dB:ratio=3:attack=6:release=120,equalizer=f=3200:t=q:w=1.1:g=2.5,loudnorm=I=-16:TP=-2:LRA=7','-ar',str(SR),'-ac','1',f'n_{k}.wav'],check=True)
    a,_=rd(f'n_{k}.wav'); e=np.abs(a)>.012; i=np.argmax(e); j=len(a)-np.argmax(e[::-1]); a=a[max(0,i-1200):j+3000]
    ld=LEAD.get(k,.45); d=ld+len(a)/SR+GAP[k]; sc.append({'start':round(t,3)}); tr.append((t+ld,a))
    ch=CAPS[k]; n=[len(re.sub('<.*?>','',x)) for x in ch]; c=t+max(.12,ld-.1); tot=len(a)/SR+.1
    for x,m in zip(ch,n): dd=tot*m/sum(n); caps.append({'t0':round(c,3),'t1':round(c+dd,3),'h':x}); c+=dd
    caps[-1]['t1']=round(caps[-1]['t1']+.3,3); t+=d
N=int(t*SR); v=np.zeros(N,np.float32)
for s,a in tr: i=int(s*SR); v[i:i+len(a)]+=a[:N-i]
env=[float(min(1,max(0,(np.sqrt((v[int(i*SR/25):int((i+1)*SR/25)]**2).mean() if int((i+1)*SR/25)<=N else 0)-.012)*7.5))) for i in range(int(t*25)+1)]
json.dump({'scenes':sc,'total':round(t,3),'fps_env':25,'env':env,'caps':caps},open('timeline.json','w'),ensure_ascii=False)
# موسيقى أصلية بسيطة: وتر دافئ + نقر + إيقاع خفيف، 100 نبضة
T=np.arange(N)/SR; m=np.zeros((2,N),np.float32); bpm=100; b=60/bpm; f=lambda n:440*2**((n-69)/12)
CH=[[50,57,62,66,69],[47,54,62,66,71],[43,55,59,62,71],[45,57,61,64,69]]
def add(ch,s,x,g):
    i=int(s*SR); 
    if i>=N: return
    x=x[:N-i]; ch[i:i+len(x)]+=x*g
bar=4*b; nb=int(t/bar)+1
for q in range(nb):
    c=CH[q%4]; L=int(bar*1.15*SR); x=np.arange(L)/SR; en=np.minimum(1,x/.35)*np.minimum(1,(bar*1.15-x)/.5).clip(0)
    for z,n in enumerate(c[:4]):
        w=sum(np.sin(2*np.pi*f(n)*(1+d)*x+rng.random()*6)/3 for d in(-.0025,0,.003))+.25*np.sin(4*np.pi*f(n)*x); add(m[0],q*bar,w*en,.030*(1.2 if z%2 else .8)); add(m[1],q*bar,w*en,.030*(.8 if z%2 else 1.2))
    for k,(s,n) in enumerate(zip([0,.5,1,1.5,2,2.5,3,3.5],[c[2],c[4],c[3],c[4],c[2]+12,c[4],c[3],c[4]])):
        x=np.arange(int(.9*SR))/SR; w=(np.sin(2*np.pi*f(n+12)*x)+.4*np.sin(4*np.pi*f(n+12)*x)*np.exp(-9*x))*np.exp(-5.5*x); p=.5+.35*np.sin(k*1.9); add(m[0],q*bar+s*b,w,.05*(1-p)); add(m[1],q*bar+s*b,w,.05*p)
    for s in(0,2): x=np.arange(int(.28*SR))/SR; w=np.sin(2*np.pi*(52*x+38*(1-np.exp(-26*x))/26))*np.exp(-13*x); [add(m[i],q*bar+s*b,w,.13) for i in(0,1)]
    for s in(1,3): x=np.arange(int(.14*SR))/SR; w=rng.standard_normal(len(x))*np.exp(-34*x); [add(m[i],q*bar+s*b,w,.018) for i in(0,1)]
    for s in np.arange(0,4,.5): x=np.arange(int(.05*SR))/SR; w=np.diff(rng.standard_normal(len(x)+1))*np.exp(-85*x); add(m[0],q*bar+s*b,w,.007); add(m[1],q*bar+s*b,w,.009)
g=np.convolve((np.abs(v)>.02).astype(np.float32),np.ones(9600)/9600,'same').clip(0,1); duck=1-.55*np.minimum(1,g*2.2); fade=np.minimum(1,T/.6)*np.minimum(1,(t-T)/1.8).clip(0); m*=duck*fade*1.55
S=[x['start'] for x in sc]+[t]
def whoosh(s,g=.12): L=int(.55*SR); x=np.linspace(0,1,L); n=np.cumsum(rng.standard_normal(L)); n=n-np.convolve(n,np.ones(220)/220,'same'); n/=np.abs(n).max(); w=n*np.sin(np.pi*x)**2; add(m[0],s-.25,w*(1-x),g*1.4); add(m[1],s-.25,w*x,g*1.4)
def tick(s): x=np.arange(int(.07*SR))/SR; w=np.sin(2*np.pi*1250*x)*np.exp(-70*x)+.5*np.sin(2*np.pi*2100*x)*np.exp(-110*x); [add(m[i],s,w,.16) for i in(0,1)]
def bell(s): 
    for k,n in enumerate((74,78,81,86)): x=np.arange(int(1.4*SR))/SR; w=np.sin(2*np.pi*f(n)*x)*np.exp(-3.5*x); [add(m[i],s+k*.09,w,.05) for i in(0,1)]
for s in S[1:7]: whoosh(s)
D=lambda n:S[n+1]-S[n]
tick(S[2]+D(2)-1.0+.1); tick([c for c in caps if 'وفاة' in c['h']][0]['t0']); [tick(S[3]+D(3)*q+.1) for q in(.36,.6)]; tick(S[4]+D(4)*.72+.1); [tick(S[5]+D(5)*q+.08) for q in(.3,.45,.58,.78)]; bell(S[6]+.2); bell(S[1]+.95)
o=np.clip(m+v*.98,-1,1); w=wave.open('mix.wav','w'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((o.T*32000).astype(np.int16).tobytes()); w.close(); print('total',round(t,2),[x['start'] for x in sc])
