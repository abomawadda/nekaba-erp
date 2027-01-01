"""lip.py ROOT — مزامنة الشفايف: ارتباط فتحة الفم بطاقة الصوت مع إزاحات مختلفة"""
import sys,json,cv2,numpy as np,soundfile as sf,pathlib
S=pathlib.Path(sys.argv[1]); V,s=sf.read(S/'audio/bus_V.wav'); v=V[:,0]; h=s//25; e=np.array([np.sqrt((v[i*h:(i+1)*h]**2).mean()) for i in range(7160)]); e=np.log(e+1e-3)
R=[];C=[]
for q in json.load(open(S/'work/edl.json')):
    for j,f in enumerate(q['faces']):
        if not f['who'] or q['id']>77: continue
        D=S/f"faces/{q['id']}_{j}"; n=q['b']-q['a']; X=[]
        for i in range(n): X.append(cv2.imread(str(D/f'{i:04d}.jpg'),cv2.IMREAD_REDUCED_GRAYSCALE_8)[70:100,44:88].astype(np.float32))
        X=np.stack(X); m=np.r_[0,np.abs(np.diff(X,axis=0)).mean((1,2))]; m=np.convolve(m,np.ones(3)/3,'same'); E=np.convolve(e[q['a']:q['b']],np.ones(3)/3,'same')
        c=[np.corrcoef(m[6:-6],E[6+k:len(E)-6+k])[0,1] for k in range(-6,7)]; C.append((n,c)); R.append((q['id'],round(float(max(c)),2),int(np.argmax(c))-6))
w=np.array([a for a,_ in C]); c=np.nansum(np.array([b for _,b in C])*w[:,None],0)/w.sum(); print('متوسط الارتباط لكل إزاحة (إطار -6..+6):',c.round(2)); print(R)
