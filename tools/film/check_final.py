import subprocess,sys,numpy as np,cv2
S=sys.argv[1]+'/'; s=16000
g=lambda p:np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',p,'-ac','1','-ar',str(s),'-f','s16le','-'],capture_output=True).stdout,np.int16).astype(np.float32)/32768
from scipy.signal import butter,sosfiltfilt
so=butter(4,[300,3400],'band',fs=s,output='sos'); a,b=[sosfiltfilt(so,g(p)) for p in(S+'src/audio.mp3',sys.argv[2])]; print('طول',len(a)/s,len(b)/s)
for t in(4,40,90,130,180,215,236,262):
    x=a[int(t*s):int((t+10)*s)]; y=b[int((t-.3)*s):int((t+10.3)*s)]; n=len(y)+len(x); c=np.fft.irfft(np.fft.rfft(y,n)*np.conj(np.fft.rfft(x,n)),n); k=int(np.argmax(c[:int(.6*s)])); print(t,'إزاحة',round((k/s-.3)*1000,1),'مللي')
c=cv2.VideoCapture(sys.argv[2])   # الصورة في الملف = الإطار الأصلي في نفس الرقم
for f in(61,1820,2180,4377,6490):
    c.set(1,f); x=c.read()[1]; d=[float(np.abs(cv2.resize(x,(135,240),interpolation=3).astype(int)-cv2.resize(cv2.imread(S+f'frames/f/{f+o:05d}.jpg'),(135,240),interpolation=3)).mean()) for o in(-1,0,1)]; print('إطار',f,np.round(d,1))
