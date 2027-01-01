"""todo.py ROOT W N [all] — نطاقات الإطارات الناقصة. من غير all: اللي مش محتاجة لوحات بس"""
import sys,json,os,re
S,W,N=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]); al=len(sys.argv)>4
t=open(S+'/web/shots.js').read(); R={int(k):(int(a),int(b)) for k,a,b in re.findall(r'(\d+):\[(\d+),(\d+)\]',t[t.index('RNG='):])}
P=json.load(open(S+'/work/edl.json')); pe={q['b'] for q in P}; F=[]
if al: F=list(range(7160))
else:
    for a,b in sorted(R.values()): F+=list(range(a+(9 if a in pe and a!=2180 else 0)+(1 if a==6490 else 0),b))
F=[f for f in F if not os.path.exists(f'{S}/frames/f/{f:05d}.jpg')]; G=[]
for f in F:
    if G and f==G[-1][1] and f-G[-1][0]<60: G[-1][1]=f+1
    else: G.append([f,f+1])
print('\n'.join(f'{a} {b}' for a,b in G[W::N]))
