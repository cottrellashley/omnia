"""Writes snow and old ice into the third part of every drawn sheet, by the planes and by the shores that its colours have now. Leaves, depth and lamps stay.

set_ice2.py <worktree>    It writes the drawn sheets alone. `set_names.py` tells the recipe of them."""
import os as _os
WORK = _os.environ['EARTH_WORK'].rstrip('/') + '/'
import os, re, sys, numpy as np, cv2
sys.path.insert(0, __file__.rpartition('/')[0] or '.'); from times import cut, M
to=sys.argv[1]+'/content/cosmos/'; text=open(to+'earth.yaml').read(); done={}; T=(WORK + 'times/')
bodies=[m.group(0) for m in re.finditer(r'- \{\s*face: \d+,.*?\}\n',text,flags=re.S)]; whole=lambda b,ks:{k:int(re.search(rf'\b{k}: (\d+)',b).group(1)) for k in ks}; planes={}
def planes_of(f): return planes.setdefault(f,{**{k:v.astype(np.float32) for k,v in np.load(f'{T}white-{f}.npz').items()},'needed':np.load(f'{T}valleys-{f}.npz')['needed'].astype(np.float32)})
for body in bodies:
    name=re.search(r'times: (earth/\d+-\d+-times)\.(?:folded|png)',body)
    if not name or name.group(1) in done or 'first' in name.group(1): continue
    name=name.group(1); s=whole(body,('face','level','x','y','across','up')); a=cv2.imread(to+name+'.png',-1); q=planes_of(s['face']); was=a.copy()
    if s['level']<=4: a[...,3]=np.clip(np.round(255*(1-cut(q['needed'],1<<(4-s['level']),M//2,2))),0,255).astype(np.uint8)
    else:
        n=128<<s['level']; w,h=s['across']*128+4,s['up']*128+4; cols=(s['x']*128+np.arange(w)-2+.5)/n*2048+31.5; rows=(n-(s['y']+s['up'])*128+np.arange(h)-2+.5)/n*2048+31.5
        at=[v.astype(np.float32) for v in np.meshgrid(cols,rows)]; q={k:cv2.remap(v,*at,cv2.INTER_LINEAR if k=='needed' else cv2.INTER_CUBIC) for k,v in q.items()}
        own=f"{to}earth/{s['level']}-{s['face']}-colour.png"
        if not os.path.exists(own): own=f"{WORK}newyork/{'new3' if s['level']>=10 else 'new2'}/pictures/{s['level']}-{s['face']}-colour.png"
        own=cv2.imread(own,-1)[...,3]; big=next(whole(b,('x','y','across','up')) for b in bodies if f"earth/{s['level']}-{s['face']}-times." in b)
        dx,dy=(s['x']-big['x'])*256,(big['y']+big['up']-s['y']-s['up'])*256; own=own[dy:dy+s['up']*256+8,dx:dx+s['across']*256+8]
        wet=cv2.resize(np.clip(.5-(own.astype(np.float32)-128)/8,0,1),None,fx=.5,fy=.5,interpolation=cv2.INTER_AREA); share=np.clip((.5-wet)*2+.5,0,1)
        c=q['land']*share+np.maximum(q['water'],np.minimum(q['land'],-.56))*(1-share); assert a.shape[:2]==c.shape,(name,a.shape,c.shape)
        a[...,2]=np.clip(np.round(255*(c+1)/2),0,255).astype(np.uint8); a[...,3]=np.clip(np.round(255*(1-q['needed'])),0,255).astype(np.uint8)
    done[name]=True; e=np.abs(a.astype(int)-was)
    if e.any(): cv2.imwrite(to+name+'.png',a,[cv2.IMWRITE_PNG_COMPRESSION,1])
    if s['level']>=5 or s['face'] in (1,4): print(name,'snow changed on',round(float((e[...,2]>1).mean()),4),'old ice on',round(float((e[...,3]>0).mean()),4),'the others',int(e[...,:2].max()),flush=True)
