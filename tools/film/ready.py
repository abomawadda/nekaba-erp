"""ready.py ROOT — إطارات اللقطات اللي لوحاتها اكتملت ولسه مترندرتش"""
import os,json,sys
S=sys.argv[1]+'/'; Q=json.load(open(S+'work/edl.json')); d=lambda q:os.path.exists(S+f"frames/p/{q['id']:02d}_{q['b']-q['a']+7:04d}.jpg"); ok=set()
for q in Q:
    if d(q): ok|=set(range(q['a'],q['b']))
bad={x for q in Q if not d(q) for x in(q['a'],q['b'])}
print(','.join(str(f) for f in sorted(ok) if not os.path.exists(S+f'frames/f/{f:05d}.jpg') and not any(abs(f-b)<9 for b in bad)))
