"""fixplates.py ROOT — يعيد تركيب اللقطات اللي وشوشها اتصلحت (الإطارات المتأثرة بس) ويمسح إطارات الفيلم المقابلة"""
import sys,json; sys.argv=[sys.argv[0],sys.argv[1]]; exec(open(sys.argv[1]+'/film/plates.py').read().split("if __name__=='__main__':")[0])
for q in Q:
    ch=set()
    for j,_ in enumerate(q['faces']):
        p=S/f"faces/{q['id']}_{j}/fixed"
        if p.exists(): ch|=set(json.loads(p.read_text())); 
    m=S/f"faces/{q['id']}_0/plated"
    if not ch or m.exists(): continue
    s=Shot(q); x=q.get('xin',0); ps=Shot(prev[q['id']]) if x and min(ch)<8 else None
    assert ps is None
    for i in sorted(ch):
        if i>=q['b']-q['a']+8: continue
        cv2.imwrite(str(O/f"{q['id']:02d}_{i:04d}.jpg"),s.frame(i),[1,93])
        g=S/f"frames/f/{q['a']+i:05d}.jpg"
        if g.exists(): g.unlink()
    n=q['b']-q['a']; nq=next((z for z in Q if z['a']==q['b']),None)
    if nq and nq.get('xin') and max(ch)>=n:      # الذوبان للقطة اللي بعدها بيستخدم ذيل اللقطة دي
        s2=Shot(nq)
        for i in range(8):
            a=ease((i+1)/(min(nq['xin'],8)+1)); f=s2.frame(i); f=cv2.addWeighted(f,a,s.frame(n+i),1-a,0) if a<1 else f; cv2.imwrite(str(O/f"{nq['id']:02d}_{i:04d}.jpg"),f,[1,93]); (S/f"frames/f/{nq['a']+i:05d}.jpg").unlink(missing_ok=True)
    m.write_text('1'); print('ok',q['id'],len(ch),flush=True)
