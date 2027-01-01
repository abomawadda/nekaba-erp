import cv2,sys
for p in sys.argv[1:]:
    c=cv2.VideoCapture(p); d=cv2.QRCodeDetector(); out=[]
    for f in(6600,6800,7000,7120):
        c.set(cv2.CAP_PROP_POS_FRAMES,f); ok,x=c.read(); t,_,_=d.detectAndDecode(x) if ok else ('لا إطار',0,0); out.append((f,t))
    print(p.split('/')[-1],int(c.get(7)),out)
