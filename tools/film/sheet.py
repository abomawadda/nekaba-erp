import sys,glob,cv2,numpy as np,os
out,cols,w=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]); L=[]
for f in sys.argv[4:]:
    i=cv2.imread(f); i=cv2.resize(i,(w,int(i.shape[0]*w/i.shape[1])),interpolation=cv2.INTER_AREA)
    cv2.putText(i,os.path.basename(f)[:-4],(6,24),0,.7,(0,0,0),4); cv2.putText(i,os.path.basename(f)[:-4],(6,24),0,.7,(0,255,255),2); L.append(i)
h=max(i.shape[0] for i in L); L=[cv2.copyMakeBorder(i,0,h-i.shape[0],0,4,cv2.BORDER_CONSTANT) for i in L]
while len(L)%cols: L.append(np.zeros_like(L[0]))
cv2.imwrite(out,np.vstack([np.hstack(L[k:k+cols]) for k in range(0,len(L),cols)]),[1,88])
