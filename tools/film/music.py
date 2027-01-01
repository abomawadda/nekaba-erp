"""موسيقى أصلية للفيلم: لحن واحد (دا موتيف) بألوان مختلفة، متزامن مع القطعات. يخرج stems كـ WAV."""
import sys,mido,subprocess,random,os
S=sys.argv[1]; random.seed(11); O=S+'/audio/'
TPS=1000  # نبضة = ١ مللي
NN={'C':0,'D':2,'E':4,'F':5,'G':7,'A':9,'B':11}
def n(s): 
    p=NN[s[0]]; i=1
    while i<len(s) and s[i] in '#b': p+=1 if s[i]=='#' else -1; i+=1
    return p+12*(int(s[i:])+1)
Q={'':(0,4,7),'m':(0,3,7),'7':(0,4,7,10),'m7':(0,3,7,10),'M7':(0,4,7,11),'sus':(0,5,7),'9':(0,4,7,14),'m9':(0,3,7,14)}
def ch(c):
    r=c[:2] if len(c)>1 and c[1] in '#b' else c[:1]; q=c[len(r):].split('/')[0]; b=c.split('/')[1] if '/' in c else r
    pc=lambda x:(NN[x[0]]+(1 if '#' in x else -1 if 'b' in x[1:] else 0))%12
    return pc(r),[(pc(r)+i) for i in Q[q]],pc(b)
PROG=dict(piano=0,vibes=11,glock=9,mar=12,dulc=15,nyl=24,bass=32,pizz=45,harp=46,str=48,sstr=49,choir=52,horn=60,flute=73,ney=77,pad=89,new=88,cel=42,pluck=81,brass=61,timp=47,sbass=38,taiko=116,rev=119)
STEM=dict(piano='keys',vibes='keys',glock='keys',mar='keys',dulc='plk',nyl='plk',pizz='plk',harp='plk',pluck='plk',new='pad',bass='low',sbass='low',cel='str',str='str',sstr='str',choir='pad',pad='pad',horn='str',brass='str',flute='lead',ney='lead',timp='perc',taiko='perc',dr='perc')
EV={}
def N(ins,t,d,p,v,h=.008):
    t=max(0,t+random.gauss(0,h)); v=int(max(1,min(127,v+random.gauss(0,3)))); EV.setdefault(ins,[]).append((t,d,p,v))
def voice(c,lo,cnt=3):
    r,ns,b=ch(c); ps=sorted({x%12 for x in ns}); o=[]; p=lo
    while len(o)<cnt:
        if p%12 in ps: o.append(p)
        p+=1
    return o
def padc(ins,c,t,d,v,lo=55,cnt=4,ov=.25):
    for p in voice(c,lo,cnt): N(ins,t,d+ov,p,v,.02)
def root(ins,c,t,d,v,lo=36):
    b=ch(c)[2]; p=lo+(b-lo)%12; N(ins,t,d,p,v,.004)
def arp(ins,c,t,d,steps,v,lo=60,pat=(0,1,2,3,2,1),cnt=4,ln=1.6):
    vs=voice(c,lo,cnt); s=d/steps
    for i in range(steps): N(ins,t+i*s,s*ln,vs[pat[i%len(pat)]%len(vs)],v+(6 if i%4==0 else 0)-(4 if i%2 else 0))
def mel(ins,seq,t,beat,v,orn=False):
    for p,l in seq:
        if p: 
            q=n(p); 
            if orn and l>=1.5: N(ins,t,.07,q+1,v-14); N(ins,t+.07,l*beat*.98-.07,q,v)
            else: N(ins,t,l*beat*.98,q,v)
        t+=l*beat
D={'kick':36,'rim':37,'snare':38,'clap':39,'hat':42,'ohat':46,'tamb':54,'cong':63,'congm':62,'congl':64,'shk':70,'mar':70,'crash':49,'ride':51,'tri':81,'bong':60,'bongl':61,'cab':69,'swish':49}
def dr(k,t,v): N('dr',t,.12,D[k],v,.006)
def bars(t0,t1,nb): s=(t1-t0)/nb; return [(t0+i*s,s) for i in range(nb)]

# ٠) الشك: فجر + استراحة الشغل  0–30.52
mel('ney',[('A4',.9),('Bb4',.3),('D5',1.3),(None,.1)],.35,1,52,True)
for (t,s),c in zip(bars(0,30.52,8),['Dm','Dm9','Bb','Gm','Dm','C','Bb','Asus']):
    padc('sstr',c,t,s,38,50,3); root('cel',c,t,s,44,38); 
    for k,(o,vv) in enumerate([(0,46),(1.5,38),(2.5,34)]): N('nyl',t+s*o/4+.02,1.8,voice(c,57,5)[(k*2+1)%5],vv)
    if t>14: N('dulc',t+s*.62,1.5,voice(c,69,4)[2],34); N('dulc',t+s*.70,1.5,voice(c,69,4)[1],28)
N('str',28.6,2.1,n('A4'),34); N('str',29.6,1.1,n('C#5'),38)
# ١) الاعتذار 30.52–43.56
for (t,s),c in zip(bars(30.52,43.56,4),['Bb','F/A','Gm','A7']):
    arp('piano',c,t,s,8,50,58,(0,2,3,2,1,2,3,2),5,2.6); root('piano',c,t,s,48,36); padc('sstr',c,t,s,46,55,4); root('cel',c,t,s,50,36)
mel('str',[('D5',2),('F5',1),('E5',1),('C5',3),('A4',1),('D5',2),('Bb4',2),('C#5',2.6)],31.3,.815,42)
# ٢) البحر/أكبر من رحلة 43.56–50.72
for (t,s),c in zip(bars(43.56,50.72,2),['F9','C/E']):
    arp('harp',c,t,s,12,54,60,(0,1,2,3,4,5,4,3,2,1,2,3),6,2.4); padc('sstr',c,t,s,50,57,4); root('cel',c,t,s,50,36); padc('choir',c,t,s,34,60,3)
mel('flute',[('A4',1),('C5',1),('F5',2),('G5',1),('E5',1),('D5',2)],44.1,.8,46,True)
# ٣) الدور والوعد 50.72–66.96
B3=bars(50.72,66.96,5)
for i,((t,s),c) in enumerate(zip(B3,['Dm','Bb','F','C','D'])):
    v=44+i*6; arp('piano',c,t,s,8,46+i*4,57,(0,2,3,4,3,2,3,2),5,2.6); root('piano',c,t,s,50+i*4,36); padc('str',c,t,s,v,55,4); padc('sstr',c,t,s,v,62,3); root('cel',c,t,s,v+4,36)
    if i>1: root('timp',c,t,1.5,38+i*6,40)
mel('horn',[('A4',1),('Bb4',.5),('D5',2.5),('F5',1),('D5',3),('C5',1),('A4',3),('E5',1),('D5',1),('C5',2)],51.6,.8,46)
mel('str',[('F#5',2),('A5',2.2)],B3[4][0],.8,62)
# ٤) الانطلاقة 66.96 → ضربة الشعار 74.82
g=(74.82-66.96)/7
for i,c in enumerate(['D','D/F#','G','A','Bm','G','Asus']):
    t=66.96+i*g; padc('str',c,t,g,50+i*5,57,4,.1); root('bass',c,t,g*.9,62+i*3,31); root('cel',c,t,g,56+i*3,36)
    arp('piano',c,t,g,4,56+i*3,62,(0,2,3,2),5,1.4); arp('pizz',c,t,g,4,54+i*3,62,(0,1,2,1),4,.5)
    for b in range(4): dr('shk',t+b*g/4,34+i*3+(8 if b%2 else 0))
    if i>=1: dr('kick',t,52+i*5)
    if i>=3: dr('clap',t+g/2,30+i*5)
for k in range(8): dr('snare',73.69+k*.141,24+k*9)
mel('horn',[('A4',1),('B4',1),('D5',2),('F#5',1),('E5',1),('D5',2),('E5',2.4)],66.96,g/2*1.35,54)
padc('str','D',74.82,1.6,86,50,6); padc('brass','D',74.82,1.3,58,57,4); root('timp','D',74.82,1.6,86,38); root('bass','D',74.82,1.6,84,26); dr('crash',74.82,74); dr('kick',74.82,92)
arp('glock','D',74.95,.9,8,56,74,(0,1,2,3,4,5,6,7),8,3); arp('harp','D',74.6,.5,8,60,62,(0,1,2,3,4,5,6,7),8,4)
# ٥) البيت 76.08–99.92
for i,((t,s),c) in enumerate(zip(bars(76.08,99.92,10),['G','Em7','C','D','G/B','C','D','Em7','Am7','D7'])):
    b=s/4; root('bass',c,t,b*1.6,56,31); root('bass',c,t+2.5*b,b,48,31); arp('nyl',c,t,s,8,50,55,(0,2,1,3,2,3,1,2),5,1.5); padc('pad',c,t,s,30,60,3)
    for q in (1,3): 
        for p in voice(c,64,3): N('pizz',t+q*b,.25,p,42)
    for q in range(8): dr('shk',t+q*b/2,24+(8 if q%2 else 0))
    if i>=4:
        dr('kick',t,42); dr('rim',t+2*b,34); arp('mar',c,t+b/2,s-b/2,7,40,67,(0,2,3,1,2,0,3),5,.8)
mel('vibes',[('B4',1),('D5',1),('G5',2),('F#5',1),('E5',1),('D5',2)],76.4,.6,44)
mel('flute',[('B4',1),('C5',1),('D5',2),('G5',1.5),('F#5',.5),('E5',2),(None,1),('D5',1),('E5',1),('C5',3)],85.8,.596,40,True)
# ٦) الكتب 99.92–112.36
for i,((t,s),c) in enumerate(zip(bars(99.92,112.36,5),['C','G/B','Am7','F','Gsus'])):
    b=s/4; root('bass',c,t,b*1.5,58,31); root('bass',c,t+2*b,b,50,31); arp('pizz',c,t,s,8,52,60,(0,1,2,3,4,3,2,1),5,.5); padc('sstr',c,t,s,36,60,3)
    arp('glock',c,t+b/4,s-b/4,8,30,76,(2,0,3,1,4,2,1,3),5,1.4)
    for q in range(8): dr('shk',t+q*b/2,26+(8 if q%2 else 0))
    dr('kick',t,46); dr('kick',t+2.5*b,34); dr('clap',t+b,24); dr('clap',t+3*b,26)
mel('flute',[('E5',.5),('G5',.5),('C6',1.5),('B5',.5),('G5',1),('E5',1),('A5',1.5),('G5',.5),('F5',2)],103.65,.622,40)
# ٧) الفرح 112.36–124.76
for i,((t,s),c) in enumerate(zip(bars(112.36,124.76,5),['F','Dm','Bb','C','F'])):
    b=s/4; arp('harp',c,t,s,8,50,60,(0,2,3,4,5,4,3,2),6,2); padc('sstr',c,t,s,42,57,4); root('cel',c,t,s,46,36)
    if i>=2:
        root('bass',c,t,b*1.5,58,31)
        for q,k,v in ((0,'congl',62),(.75,'cong',44),(1.5,'cong',50),(2,'congl',56),(3,'cong',56),(3.5,'cong',36)): dr(k,t+q*b,v)
        for q in range(8): dr('tamb',t+q*b/2,22+(12 if q%2 else 0))
        arp('dulc',c,t,s,16,40,72,(0,1,2,1,3,2,1,2),4,.7)
mel('dulc',[('C5',.5),('D5',.5),('F5',1),('A5',1),('G5',.5),('F5',.5),('G5',2),('E5',.5),('F5',.5),('G5',1),('C6',1),('A5',3)],117.4,.62,58,True)
arp('glock','F',118.6,1.2,10,44,77,(0,1,2,3,4,5,6,5,4,6),7,2)
# ٨) مَلَك والبحر 124.76–136.04
for i,((t,s),c) in enumerate(zip(bars(124.76,136.04,5),['F','C/E','Dm','Bb','C'])):
    b=s/4; arp('nyl',c,t,s,8,54,55,(0,2,3,1,2,3,2,4),5,1.5); root('bass',c,t,b*1.6,56,31); root('bass',c,t+2.5*b,b,50,31); padc('pad',c,t,s,32,60,3)
    if i>=2: 
        padc('sstr',c,t,s,40,60,4)
        for q in range(8): dr('shk',t+q*b/2,30+(10 if q%2 else 0))
        dr('kick',t,46); dr('bongl',t+1.5*b,36); dr('rim',t+2*b,38); dr('bong',t+3.5*b,34)
mel('glock',[('C5',.5),('F5',.5),('A5',1),('G5',1),('F5',1)],125.1,.564,40)
mel('flute',[('A4',.5),('C5',.5),('F5',1.5),('G5',.5),('A5',2),('G5',.5),('F5',.5),('D5',2),('F5',.5),('E5',.5),('D5',1),('E5',2)],129.3,.564,48,True)
# ٩) الأسرة والمزايا والطبيب 136.04–155.24
for i,((t,s),c) in enumerate(zip(bars(136.04,155.24,8),['Dm7','G','C','Am7','F','G','Em7','A7'])):
    b=s/4; arp('mar',c,t,s,8,46,60,(0,3,2,4,1,3,2,4),5,.8); root('bass',c,t,b*1.6,54,31); root('bass',c,t+2.5*b,b*.9,46,31); padc('pad',c,t,s,34,60,3)
    if i in(1,2,3,6,7): 
        for q in range(8): dr('shk',t+q*b/2,24+(8 if q%2 else 0))
        dr('kick',t,42); dr('rim',t+2*b,32)
    if i in(4,5): padc('sstr',c,t,s,40,60,4); arp('piano',c,t,s,4,42,67,(0,2,3,2),4,2)
mel('vibes',[('A4',1),('C5',1),('F5',1.5),('E5',.5),('D5',2),(None,1),('B4',.5),('D5',.5),('G5',2),('E5',2)],139.7,.6,40)
# ١٠) الأجهزة والنت 155.24–172.04
for i,((t,s),c) in enumerate(zip(bars(155.24,172.04,7),['Am7','F','C','G','Am7','F','G'])):
    b=s/4; arp('pluck',c,t,s,16,30,60,(0,2,4,1,3,2,4,3),5,.55); padc('new',c,t,s,30,57,3); root('sbass',c,t,b*.8,56,33); root('sbass',c,t+1.5*b,b*.5,48,33); root('sbass',c,t+2.5*b,b*.8,52,33)
    if i>=1:
        for q in range(4): dr('kick',t+q*b,40 if q%2 else 50)
        for q in (1,3): dr('clap',t+q*b,30)
        for q in range(8): dr('hat',t+(q+.5)*b/2 if False else t+q*b/2,18+(12 if q%2 else 0))
mel('vibes',[('E5',.5),('G5',.5),('A5',1),('C6',1),('B5',.5),('G5',.5),('E5',2)],159.2,.6,34)
# ١١) العمرة 172.04–182.88
for i,((t,s),c) in enumerate(zip(bars(172.04,182.88,4),['Dm','Dm','Gm/D','A'])):
    padc('choir',c,t,s,44,57,4,.6); padc('sstr',c,t,s,46,50,4,.6); N('cel',t,s+.5,n('D2')+12*0+12,48); 
mel('ney',[('A4',1),('Bb4',.35),('A4',.35),('G4',.8),('A4',1.8),(None,.4),('D5',1),('C#5',.4),('Bb4',.4),('A4',2.2),(None,.3),('Bb4',.5),('C#5',.5),('D5',2.6)],172.5,.74,54,True)
arp('harp','D',181.0,1.7,10,46,57,(0,1,2,3,4,5,6,7,8,9),10,3)
# ١٢) الترقيات 182.88 → بطاقة التهنئة 189.12
for i,((t,s),c) in enumerate(zip(bars(182.88,189.12,3),['G','C','D'])):
    b=s/4; root('bass',c,t,b*1.5,58,31); root('bass',c,t+2*b,b,52,31); arp('pizz',c,t,s,8,50+i*3,60,(0,1,2,3,2,3,4,3),5,.5); padc('str',c,t,s,40+i*6,57,4)
    for q in range(8): dr('shk',t+q*b/2,24+i*4+(8 if q%2 else 0))
    dr('kick',t,44+i*6); dr('rim',t+2*b,34)
for k in range(8): dr('snare',188.4+k*.09,18+k*7)
padc('brass','G',189.12,.5,66,57,4); padc('brass','C',189.70,.35,62,57,4); padc('brass','G',190.1,1.4,72,57,5); padc('str','G',189.12,2.4,70,55,6); root('timp','G',189.12,1.6,80,38); root('timp','G',190.1,1.2,74,38); dr('crash',189.12,66); root('bass','G',189.12,2.3,72,31)
arp('glock','G',189.2,1.4,12,52,74,(0,2,1,3,2,4,3,5,4,6,5,7),8,2)
# ١٣) المعاش 191.60–199.92
for (t,s),c in zip(bars(191.60,199.92,3),['Em7','C','D']):
    padc('sstr',c,t,s,46,55,4,.5); root('cel',c,t,s,46,36); arp('vibes',c,t,s,8,40,62,(0,2,3,4,3,2,1,2),5,2); arp('nyl',c,t,s,4,42,52,(0,2,1,2),4,2)
mel('str',[('B4',1),('D5',1),('G5',2),('E5',1),('D5',1),('F#5',3)],193.0,.69,44)
# ١٤) السؤال الحقيقي 199.92–213.08 (تجريد)
for (t,s),c in zip(bars(199.92,213.08,4),['G','Em','C9','Bsus']):
    root('piano',c,t,s,40,36); 
    for k,o in enumerate((.02,.28,.55)): N('piano',t+s*o,2.2,voice(c,62,5)[(1,3,2)[k]],36)
    if t>206: padc('sstr',c,t,s,36,52,3,.5)
N('str',210.4,2.8,n('F#4'),36); N('cel',210.0,3.2,n('B2'),40)
# ١٥) الشكوى والرد 213.08–232.32
for i,((t,s),c) in enumerate(zip(bars(213.08,232.32,8),['Em','C','G','D','Em','C','Am7','B7'])):
    b=s/4; v=40+min(i,5)*3
    arp('str',c,t,s,8,v-4,59,(0,1,2,1,3,1,2,1),4,.7); root('cel',c,t,s,v+4,36); root('bass',c,t,b*1.6,50+i,28); root('bass',c,t+2*b,b*1.2,44+i,28); padc('pad',c,t,s,32,60,3)
    if 1<=i<=6:
        dr('kick',t,42+i*2); dr('kick',t+2*b,34+i*2); 
        for q in range(8): dr('shk',t+q*b/2,20+i+(8 if q%2 else 0))
    if i==0 or i==4: root('taiko',c,t,1.2,44,40)
    if i>=5: arp('piano',c,t,s,8,40,67,(0,2,3,2,4,2,3,1),5,1.6)
mel('horn',[('B4',2),('D5',1),('G5',1),('E5',3),('D5',1),('B4',3)],218.0,.601,38)
# ١٦) منى وأحمد 232.32–243.72 (بيانو وحيد، وصمت عند الوقفة)
for t,ps,v in [(232.5,'E3 B3 G4',34),(233.7,'B4',32),(234.4,'D5',34),(235.2,'C3 G3 E4',34),(236.0,'B4',30),(238.3,'A3 E4 C5',30),(239.4,'B4',28),(240.35,'C3 G3 E4 B4',42),(241.1,'D5',38),(241.6,'E5',40),(242.05,'D3 A3 F#4',44),(242.6,'A5',42),(243.0,'F#5',38)]:
    for p in ps.split(): N('piano',t,2.6,n(p),v)
padc('sstr','C',240.3,1.9,36,55,4,.3); padc('sstr','D',242.05,1.8,44,57,4,.3)
# ١٧) الوعد 243.72–259.60
B7=bars(243.72,259.60,5)
for i,((t,s),c) in enumerate(zip(B7,['Bm','G','D/F#','A','G'])):
    v=44+i*6; arp('piano',c,t,s,8,46+i*4,59,(0,2,3,4,3,2,3,2),5,2.6); root('piano',c,t,s,50+i*3,36); padc('sstr',c,t,s,v,57,4); root('cel',c,t,s,v+2,36); padc('choir',c,t,s,28+i*5,62,3)
    if i>=2: padc('str',c,t,s,v,62,3); root('timp',c,t,1.6,34+i*8,40)
mel('str',[('D5',2),('F#5',1),('E5',1),('D5',2),('B4',2),('A4',1),('D5',1),('F#5',2),('E5',4),('G5',2),('A5',2)],244.0,.77,48)
for k in range(10): dr('snare',258.6+k*.14,14+k*7)
# ١٨) الختام: اللحن كامل
S1=bars(260.0,269.76,4)+[(269.76,2.88),(272.64,2.0),(274.64,2.44)]
for i,((t,s),c) in enumerate(zip(S1,['D','Bm','G','A','D','G','A'])):
    b=s/4; padc('str',c,t,s,66,57,5); padc('sstr',c,t,s,60,62,4); root('cel',c,t,s,66,36); root('bass',c,t,b*1.7,70,28); root('bass',c,t+2*b,b*1.6,62,28); arp('piano',c,t,s,8,58,62,(0,2,3,4,3,4,2,3),5,1.8); arp('harp',c,t,s,8,46,67,(0,1,2,3,4,5,4,3),6,2)
    dr('kick',t,66); dr('kick',t+2.5*b,52); dr('clap',t+b,34); dr('clap',t+3*b,38); root('timp',c,t,1.4,62,38)
    for q in range(8): dr('shk',t+q*b/2,30+(12 if q%2 else 0)); 
    for q in range(4): dr('tamb',t+q*b+b/2,28)
dr('crash',260.0,72); dr('crash',269.76,64); padc('brass','D',260.0,1.6,56,57,4); padc('brass','D',269.76,1.6,54,57,4)
mel('horn',[('A4',1),('B4',1),('D5',2),('F#5',1.5),('E5',.5),('D5',2),('B4',1),('D5',1),('G5',2),('F#5',1),('E5',1),('C#5',2)],260.0,.61,62)
mel('flute',[('A5',1),('B5',1),('D6',2)],269.76,.61,50); mel('horn',[('A4',1),('B4',1),('D5',2.7),('G5',1.6),('F#5',.8),('E5',.9),('E5',4)],269.76,.61,58)
t=277.08
padc('str','D',t,7.4,70,50,6); padc('sstr','D',t,8,60,62,4); padc('choir','D',t,7.6,48,62,4); root('cel','D',t,7.4,68,36); root('bass','D',t,6,70,26); root('timp','D',t,2,70,38); dr('crash',t,60); padc('horn','D',t,5,50,57,3)
arp('harp','D',t,2.6,16,52,62,tuple(range(12))+(10,8,6,4),12,4); mel('piano',[('A4',1),('B4',1),('D5',2),('F#5',1),('E5',1),('D5',5)],t+1.6,.62,48); arp('glock','D',t+5.0,1.6,6,30,81,(0,2,4,3,5,6),7,3); N('piano',t+6.2,3,n('D3'),44); N('piano',t+6.2,3,n('D5'),40)

stems={}
for ins,ev in EV.items(): stems.setdefault(STEM[ins],[]).append(ins)
for st,L in stems.items():
    mf=mido.MidiFile(ticks_per_beat=500); chn=0
    for ins in L:
        c=9 if ins=='dr' else chn
        if ins!='dr': chn+=1+(chn==8)
        tr=mido.MidiTrack(); mf.tracks.append(tr); tr.append(mido.MetaMessage('set_tempo',tempo=500000)); 
        if ins!='dr': tr.append(mido.Message('program_change',program=PROG[ins],channel=c))
        m=[]
        for t,d,p,v in EV[ins]: m+= [(t,1,p,v),(t+max(.04,d),0,p,0)]
        m.sort(key=lambda x:(x[0],x[1])); last=0
        for t,on,p,v in m:
            k=int(round(t*1000)); tr.append(mido.Message('note_on' if on else 'note_off',note=int(p),velocity=v,time=k-last,channel=c)); last=k
        tr.append(mido.Message('control_change',control=7,value=100,channel=c,time=max(0,290000-last)))
    mf.save(O+st+'.mid'); subprocess.run(['fluidsynth','-ni','-q','-R','0','-C','0','-g','0.55','-r','48000','-O','float','-T','wav','-F',O+st+'.wav','/usr/share/sounds/sf2/FluidR3_GM.sf2',O+st+'.mid'],check=True,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
print({k:len(v) for k,v in EV.items()})
