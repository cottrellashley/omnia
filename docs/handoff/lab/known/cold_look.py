"""The colours of the land at the height of the last ice age, and how cold it must be for each spot to look so. cold_look.py -> cold.npz, /tmp/cold.jpg
What grew where is told by 207 worked-out maps of plants (Huntley and others, 2023, free of all rights). Each kind of plants gets the colour that it has today in the nearest places where people left it alone."""
import numpy as np,cv2,time
t0=time.time(); W,H=1440,720   # 1/4 degree
d=np.load('biomes.npz'); names=list(d['names']); B=d['biome']; lon,lat=d['lon'],d['lat']
col=np.round((lon+179.75)*2).astype(int); row=np.round((89.75-lat)*2).astype(int); print(col.min(),col.max(),row.min(),row.max())
def grid(name): g=np.zeros((360,720),np.uint8); g[row,col]=B[:,names.index(name)]; return cv2.resize(g,(W,H),interpolation=cv2.INTER_NEAREST)
s=np.load('smooth.npz'); nat=cv2.resize(s['nat'].astype(np.float32),(W,H),interpolation=cv2.INTER_AREA); land=cv2.resize(s['land'].astype(np.float32),(W,H),interpolation=cv2.INTER_AREA)
now,ice=grid('000k'),grid('022k'); hol=grid('008k')
def blur(q,s_):
    k=max(1,int(s_/2)); w,h=W//k,H//k; p=cv2.resize(q,(w,h),interpolation=cv2.INTER_AREA) if k>1 else q; m=int(6*s_/k)+2; p=np.concatenate([p[:,-m:],p,p[:,:m]],1); p=cv2.GaussianBlur(p,(0,0),s_/k,borderType=cv2.BORDER_REPLICATE)[:,m:-m]
    return cv2.resize(p,(W,H),interpolation=cv2.INTER_LINEAR) if k>1 else p
def fill(val,w,wide=(1.5,4,10,24,60,140),least=.05):
    out=np.zeros_like(val); left=np.ones(w.shape,np.float32)
    for n in wide:
        m=blur(w,n); v=np.stack([blur(val[...,k]*w,n) for k in range(3)],-1)/np.maximum(m,1e-7)[...,None]; g=left*np.clip(m/least,0,1) if n<wide[-1] else left*(m>1e-9); out+=g[...,None]*v; left=left-g
    return out,left
sure=(land>.8)&(nat.min(-1)<170)
look={}; mean={}
for b in range(1,22):
    k=(now==b)&sure
    if k.sum()<20: print('few',b,k.sum()); continue
    look[b],l=fill(nat,k.astype(np.float32)); mean[b]=nat[k].mean(0); print(b,k.sum(),mean[b].round(0),round(time.time()-t0,1),flush=True)
cold=nat.copy(); there=np.zeros((H,W),np.float32)
for b in look:
    k=(ice==b); cold[k]=look[b][k]; there[k]=1
same=(ice==now)&(now>0); cold[same]=nat[same]
np.savez_compressed('cold.npz',cold=cold.astype(np.float32),there=there,now=now,ice=ice)
show=lambda q,k: np.where(k[...,None],q,(50,84,110))[:640,:,::-1]
cv2.imwrite('/tmp/cold.jpg',np.vstack([show(nat,land>.5),show(cold,there>0)]).clip(0,255).astype(np.uint8),[1,90]); print(round(time.time()-t0,1))
