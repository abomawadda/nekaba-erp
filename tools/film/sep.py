import sys,numpy as np,soundfile as sf,librosa,openvino as ov,time
S=sys.argv[1]; T0,T1=float(sys.argv[2]),float(sys.argv[3]); a,sr=sf.read(S+'/src/audio.mp3'); a=a[int(T0*48000):int(T1*48000)]; x=np.stack([librosa.resample(a[:,c],orig_sr=48000,target_sr=44100) for c in(0,1)])
NF,HOP,DF,DT=6144,1024,3072,256; c=ov.Core(); m=c.read_model(S+'/models/kim.onnx'); m.reshape([1,4,DF,DT]); k=c.compile_model(m,'CPU',{'INFERENCE_NUM_THREADS':1,'INFERENCE_PRECISION_HINT':'f32'})
L=HOP*(DT-1); trim=NF//2; step=L-2*trim; n=x.shape[1]; pad=np.pad(x,((0,0),(trim,trim+L))); out=np.zeros_like(pad); wt=np.zeros(pad.shape[1]); win=np.hanning(L)+1e-3; t=time.time()
hopn=step//2
def run(seg):
    s=np.stack([librosa.stft(seg[i],n_fft=NF,hop_length=HOP,window='hann',center=True) for i in(0,1)])[:,:DF]
    q=np.stack([s[0].real,s[0].imag,s[1].real,s[1].imag])[None].astype(np.float32); q[:,:,:3]=0
    r=k(q)[0][0]
    z=np.zeros((2,NF//2+1,DT),complex); z[0,:DF]=r[0]+1j*r[1]; z[1,:DF]=r[2]+1j*r[3]
    return np.stack([librosa.istft(z[i],hop_length=HOP,window='hann',center=True,length=L) for i in(0,1)])
for i in range(0,n,hopn):
    seg=pad[:,i:i+L]; 
    if seg.shape[1]<L: break
    y=run(seg); w=win.copy(); out[:,i:i+L]+=y*w; wt[i:i+L]+=w
v=(out/np.maximum(wt,1e-3))[:,trim:trim+n]*1.009
sf.write(S+'/audio/voc_%d.wav'%T0+'',np.stack([librosa.resample(v[c],orig_sr=44100,target_sr=48000)[:a.shape[0]] for c in(0,1)],1),48000,subtype='FLOAT'); print('sep done',time.time()-t)
