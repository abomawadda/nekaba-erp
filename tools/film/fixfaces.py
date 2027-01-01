"""fixfaces.py ROOT — يعيد حساب إطارات الوش المتأثرة بنطّة وصلة النوافذ فقط"""
import sys,time; exec(open(sys.argv[1]+'/film/face.py').read().replace("import sys,json;","import json;"))
e=Eng(4); _V=e.V; _c={}
def V(x,seed=7,cfg_scale=2.8):   # الحركة بتتحسب مرة واحدة لكل وش
    k=(len(x),float(np.abs(x).sum()),seed)
    if k not in _c: _c.clear(); _c[k]=_V(x,seed=seed,cfg_scale=cfg_scale)
    return {a:v.copy() for a,v in _c[k].items()}
V.t=_V.t; e.V=V; Q=json.load(open(S/'work/edl.json')); XB={q['a']:q for q in Q}; out={}
def tail(q): n=XB.get(q['b']); return 1 if n and not n.get('xin') else 8
for q in Q:
    for j,f in enumerate(q['faces']):
        D=S/f"faces/{q['id']}_{j}"; o=json.load(open(D/'ok.json'))
        if (o['n']<84 and q['id']!=40) or (D/'fixed').exists(): continue
        Eng.fixseed=int(o['seed'][1]); t0,t1=q['a']/25,(q['b']+tail(q))/25; Eng.dj=False; a,_=e.motion(f,t0,t1); Eng.dj=True; b,_=e.motion(f,t0,t1); say=list(dejump.__defaults__[1])
        d=np.abs(a['exp']-b['exp']).reshape(len(a['pitch']),-1).max(1)*60+sum(np.abs(a[k]-b[k]) for k in('pitch','yaw','roll')); ch=np.where(d>.05)[0].tolist()
        if not ch: continue
        # تأكيد إن الحركة المعادة هي نفسها القديمة: إطار غير متأثر لازم يطابق
        ref=max(0,ch[0]-2); ref-=ref%2; e.only=set(ch)|{ref}; fr,_,_,_=e.run(cv2.imread(str(S/f"plates/{q['plate']}.png")),f,t0,t1)
        er=float(np.abs(fr[ref].astype(int)-cv2.imread(str(D/f'{ref:04d}.jpg')).astype(int)).mean())
        if er<3:
            for i in ch: cv2.imwrite(str(D/f'{i:04d}.jpg'),fr[i],[1,95])
            (D/'fixed').write_text(json.dumps(ch))
        print(q['id'],j,say,(ch[0],ch[-1],len(ch)),'فرق المرجع',round(er,2),'تم' if er<3 else 'اختلاف!',flush=True)
print('FDONE',flush=True)
