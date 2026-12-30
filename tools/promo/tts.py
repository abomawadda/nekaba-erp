import sys,time,json,torch,torchaudio as ta,numpy as np
torch.set_num_threads(4)
from huggingface_hub import snapshot_download
from safetensors.torch import load_file
from chatterbox import mtl_tts
import wave
def save(p,w,sr):
    a=(w.squeeze().cpu().numpy()*32767).clip(-32768,32767).astype(np.int16); f=wave.open(p,'w'); f.setnchannels(1); f.setsampwidth(2); f.setframerate(sr); f.writeframes(a.tobytes()); f.close(); return len(a)/sr
t=time.time(); d=snapshot_download('NAMAA-Space/NAMAA-Egyptian-TTS'); print('dl',time.time()-t,flush=True)
m=mtl_tts.ChatterboxMultilingualTTS.from_pretrained(device='cpu')
m.t3.load_state_dict(load_file(d+'/t3_mtl23ls_v2.safetensors')); m.t3.eval(); print('ready',time.time()-t,flush=True)
L=json.load(open('lines.json'))
for seed in [int(x) for x in sys.argv[1].split(',')]:
    for k,x in L.items():
        if len(sys.argv)>2 and k not in sys.argv[2].split(','): continue
        torch.manual_seed(seed); s=time.time(); w=m.generate(x,language_id='ar',exaggeration=.5,cfg_weight=.3,temperature=.7)
        print(k,seed,round(save(f'v_{k}_{seed}.wav',w,m.sr),2),'took',round(time.time()-s),flush=True)
print('DONE',flush=True)
