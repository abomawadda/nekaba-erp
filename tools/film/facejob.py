import sys,time; exec(open(sys.argv[1]+'/film/face.py').read().replace("import sys,json;","import json;"))
R=S/'faces'; R.mkdir(exist_ok=True); import os; e=Eng(int(os.environ.get('TH','4'))); Q=json.load(open(S/'work/edl.json')); ids=set(sys.argv[2:]); XB={q['a']:q for q in Q}
def tail(q): n=XB.get(q['b']); return 1 if n and not n.get('xin') else 8
for q in sorted(Q,key=lambda q:(not any(f['who'] for f in q['faces']),q['id'])):
    for j,f in enumerate(q['faces']):
        d=R/f"{q['id']}_{j}"
        if (d/'ok.json').exists() or (ids and str(q['id']) not in ids): continue
        d.mkdir(exist_ok=True)
        try: os.close(os.open(d/'lock',os.O_CREAT|os.O_EXCL))   # عامل واحد لكل وش
        except FileExistsError: continue
        t=time.time(); img=cv2.imread(str(S/f"plates/{q['plate']}.png"))
        fr,A,w,inf=e.run(img,f,q['a']/25,(q['b']+tail(q))/25)
        for i,x in enumerate(fr): cv2.imwrite(str(d/f'{i:04d}.jpg'),x,[1,95])
        cv2.imwrite(str(d/'w.png'),(w*255).astype(np.uint8)); json.dump(dict(A=A.tolist(),n=len(fr),**inf),open(d/'ok.json','w'))
        sh=[cv2.resize(fr[i],(200,200)) for i in np.linspace(0,len(fr)-1,10).astype(int)]; cv2.imwrite(str(R/f"s_{q['id']}_{j}.jpg"),np.hstack(sh))
        print(q['id'],j,len(fr),round((time.time()-t)/len(fr),2),inf,flush=True)
print('DONE',flush=True)
