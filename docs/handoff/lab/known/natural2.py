"""The colours of the land had nobody farmed it, smooth, on a grid of 1/12 degree: natural2.py -> smooth.npz with nat, farm, low (float16) and use, town, land."""
import numpy as np,cv2,time,json
from globe import *
t0=time.time(); W,H=2160,1080
u=np.load('use.npz'); y=u['years']; now=int(np.argmin(abs(y-2020)))
def half(q): return cv2.resize(q.astype(np.float32),(W,H),interpolation=cv2.INTER_AREA)
crop,past,urb=(u[k][now] for k in('cropland','pasture','urban_area')); USE=np.clip(crop+past+urb,0,1); TOWN=np.clip(urb,0,1)
use,town=half(USE),half(TOWN)
e=np.load('eco.npz'); names={r[0]:r for r in json.load(open('eco.json'))}
bio=e['biome'].copy(); eco=e['eco']
dry=[k for k,r in names.items() if r[2]==13 and r[4]=='Indomalayan' and ('Deccan' in r[1] or 'thorn' in r[1].lower() or 'Aravalli' in r[1] or 'Indus' in r[1])]
print('as dry woods:',[names[k][1] for k in dry]); bio[np.isin(eco,dry)]=2
t=flat(colour,3,2*4320).astype(np.float32); land=(t[...,3]>127.5+2).astype(np.float32); a=cv2.resize(land,(W,H),interpolation=cv2.INTER_AREA)
c=np.stack([cv2.resize(t[...,k]*land,(W,H),interpolation=cv2.INTER_AREA)/np.maximum(a,1e-3) for k in range(3)],-1); print('read',round(time.time()-t0,1))
A12=cv2.resize(land,(4320,2160),interpolation=cv2.INTER_AREA); C12=np.stack([cv2.resize(t[...,k]*land,(4320,2160),interpolation=cv2.INTER_AREA)/np.maximum(A12,1e-3) for k in range(3)],-1)
lon,lat=np.meshgrid((np.arange(W)+.5)/6-180,90-(np.arange(H)+.5)/6)
island=a>.5; snow=(c.min(-1)>150)&(abs(lat)>25)
def blur(q,s):
    """A blur over so many cells, quick for wide ones, and round the world."""
    k=max(1,int(s/2)); w,h=W//k,H//k; p=cv2.resize(q,(w,h),interpolation=cv2.INTER_AREA) if k>1 else q; m=int(6*s/k)+2; p=np.concatenate([p[:,-m:],p,p[:,:m]],1); p=cv2.GaussianBlur(p,(0,0),s/k,borderType=cv2.BORDER_REPLICATE)[:,m:-m]
    return cv2.resize(p,(W,H),interpolation=cv2.INTER_LINEAR) if k>1 else p
def fill(val,w,wide=(1.5,3,6,12,24,48,96),least=.12):
    """Each spot takes the mean of what lies round it, from as near as there is enough of it."""
    out=np.zeros_like(val); left=np.ones(w.shape,np.float32)
    for n in wide:
        m=blur(w,n); v=np.stack([blur(val[...,k]*w,n) for k in range(val.shape[-1])],-1)/np.maximum(m,1e-6)[...,None]; g=left*np.clip(m/least,0,1) if n<wide[-1] else left*(m>1e-7); out+=g[...,None]*v; left=left-g
    return out,left
rng=np.random.default_rng(3); warp=[blur(rng.normal(size=(H,W)).astype(np.float32),s) for s in(4,4)]; warp=[q/q.std()*2.2 for q in warp]
xx,yy=np.meshgrid(np.arange(W,dtype=np.float32),np.arange(H,dtype=np.float32))
half_bio,half_eco=bio[::2,::2],eco[::2,::2]
plain=np.where(np.isin(half_bio,[1,2,4,9,14]),c.mean(-1)<98,True)   # salt flats and bare sand do not stand for woods
def among(k):
    """The natural colour and the colour of fields on some cells, out of those cells alone, in the box round them, and how many of them are little used."""
    ys,xs=np.nonzero(k); y0,y1,x0,x1=max(0,ys.min()-2),min(H,ys.max()+3),max(0,xs.min()-2),min(W,xs.max()+3); q=(slice(y0,y1),slice(x0,x1)); kk=k[q]; uu,cc=use[q],c[q]
    w=(kk*plain[q]*np.clip(1-uu/.3,0,1)**2).astype(np.float32); f=(kk*np.clip((uu-.45)/.3,0,1)*np.clip(1-town[q]/.15,0,1)).astype(np.float32); out=[]
    for ww in(w,f):
        acc=np.zeros(cc.shape,np.float32); left=np.ones(kk.shape,np.float32); wide=[n for n in(1.5,3,6,12,24,48,96) if n<max(kk.shape)]+[None]
        for n in wide:
            if n is None: g=left; v=(cc*ww[...,None]).sum((0,1))/max(ww.sum(),1e-6)
            else:
                d=max(1,int(n/2)); sh=(max(2,kk.shape[1]//d),max(2,kk.shape[0]//d))
                def bl(p):
                    p=cv2.resize(p,sh,interpolation=cv2.INTER_AREA) if d>1 else p; p=cv2.GaussianBlur(p,(0,0),n/d,borderType=cv2.BORDER_CONSTANT); return cv2.resize(p,(kk.shape[1],kk.shape[0]),interpolation=cv2.INTER_LINEAR) if d>1 else p
                m=bl(ww); area=np.maximum(bl(kk.astype(np.float32)),1e-3); v=np.stack([bl(cc[...,j]*ww) for j in range(3)],-1)/np.maximum(m,1e-6)[...,None]; g=left*np.clip(m/area/.12,0,1)
            acc+=g[...,None]*v; left=left-g
        out.append(acc)
    return q,kk,out,float(w.sum()),float(f.sum())
nat=np.zeros((H,W,3),np.float32); farm=np.zeros((H,W,3),np.float32); good=np.zeros((H,W),np.float32)
for b in range(1,15):
    k=(half_bio==b)&island&~snow
    if k.sum()<5: continue
    q,kk,(n,h),wn,wf=among(k); nat[q][kk]=n[kk]; farm[q][kk]=(h if wf>5 else n)[kk]; good[q][kk]=1
print('regions of the first order',round(time.time()-t0,1),flush=True)
many=0
for r in np.unique(half_eco[good>0]):
    k=(half_eco==r)&(good>0)
    name=names[r][1] if r in names else ''
    if k.sum()<12 or 'Deccan' in name: continue
    q,kk,(n,h),wn,wf=among(k); s1,s2=np.clip(wn/40,0,1),np.clip(wf/40,0,1); many+=1
    if r in dry: s1=.5; n=np.where(n.sum(-1,keepdims=True)>0,n,nat[q])
    if name=='Thar desert': n=.72*n+.28*np.array([76,77,58],np.float32)
    if wn>2: nat[q][kk]=(s1*n+(1-s1)*nat[q])[kk]
    if wf>2: farm[q][kk]=(s2*h+(1-s2)*farm[q])[kk]
steppe=(half_bio==8)&(good>0); nat[steppe]+=(np.clip((use-.35)/.4,0,1)[...,None]*.6*(np.array([75,79,57],np.float32)-nat))[steppe]   # tall grass that was ploughed was greener than the short grass that was left
WOODS={386:.5,387:.55,388:.15,390:.5,392:.1,397:.15,661:.5,343:.7,731:.5,738:.55,737:.4,726:.45}   # how much of the regions between woods and grass is woods
between=np.isin(half_eco,list(WOODS)); F_,_=fill(nat,(np.isin(half_bio,[4,5,6])&(good>0)&~between).astype(np.float32)); G_,_=fill(nat,((half_bio==8)&(good>0)&~between).astype(np.float32))
for r,share in WOODS.items(): k=(half_eco==r)&(good>0); nat[k]=(share*F_+(1-share)*G_)[k]
print(many,'natural regions',round(time.time()-t0,1),flush=True)
g=good.astype(np.float32)
def soft(v):
    m=blur(g,3.4); z=np.stack([blur(v[...,j]*g,3.4) for j in range(3)],-1)/np.maximum(m,1e-3)[...,None]; z=cv2.remap(z,xx+warp[0],yy+warp[1],cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE); return z,m
(nat,m),(farm,_)=soft(nat),soft(farm); wl=(m>.15).astype(np.float32); far,_=fill(nat,wl); nat=np.where(m[...,None]>.15,nat,far); far,_=fill(farm,wl); farm=np.where(m[...,None]>.15,farm,far)
low,_=fill(c,(island&(town<.3)).astype(np.float32),wide=(1.2,3,12,48),least=.3)
up=lambda q: cv2.resize(q,(4320,2160),interpolation=cv2.INTER_LINEAR)
np.savez('smooth.npz',nat=up(nat).astype(np.float16),farm=up(farm).astype(np.float16),low=up(low).astype(np.float16),use=USE.astype(np.float16),town=TOWN.astype(np.float16),land=A12.astype(np.float16),today=C12.astype(np.float16))
N=up(nat); L=up(low); F=N+.38*(C12-L); s=np.clip((USE-.06)/.4,0,1); s=(s*s*(3-2*s))[...,None]*((bio>0)&(bio<15))[...,None]; old=C12+s*(F-C12)
isl=(A12>.5)[...,None]
def show(q): q=np.where(isl,q,(50,84,110)); return cv2.resize(np.clip(q[:1800,...,::-1],0,255).astype(np.uint8),(1700,708),interpolation=cv2.INTER_AREA)
cv2.imwrite('/tmp/nat2.jpg',np.vstack([show(C12),show(old)]),[1,90]); print('done',round(time.time()-t0,1))
