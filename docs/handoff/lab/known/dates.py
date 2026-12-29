"""When people came to use each spot, and when the Sahara dried, on a grid of 1/12 degree: dates.py -> dates.npz (when, weight and colour of both)."""
import numpy as np,cv2,time,json
from globe import *
from math import erf
t0=time.time(); W,H=4320,2160
z=np.load('smooth.npz'); nat,farm,low,today=(z[k].astype(np.float32) for k in('nat','farm','low','today')); use,town,land=(z[k].astype(np.float32) for k in('use','town','land'))
# Round the Mediterranean the land that nobody uses is the driest there is. Where fields are greener than that, woods stood on them before, and not a desert.
hot=cv2.GaussianBlur((np.load('eco.npz')['biome']==12).astype(np.float32),(0,0),4); more=(low[...,1]-low[...,0])-(nat[...,1]-nat[...,0]); k=np.clip(more/5,0,1)*hot; nat+=k[...,None]*(low*np.array([.86,.9,.86],np.float32)-nat)
lon,lat=np.meshgrid((np.arange(W)+.5)/12-180,90-(np.arange(H)+.5)/12); lo,la=np.radians(lon).astype(np.float32),np.radians(lat).astype(np.float32); way=np.stack([np.cos(la)*np.cos(lo),np.cos(la)*np.sin(lo),np.sin(la)],-1).astype(np.float32)
def waves(km,seed,many=40):
    """A smooth field of chance that is the same from every side of the globe: mean 0 and spread 1, with waves about so long."""
    r=np.random.default_rng(seed); out=np.zeros((H,W),np.float32)
    for _ in range(many):
        d=r.normal(size=3); d/=np.linalg.norm(d); k=2*np.pi*6371/(km*r.uniform(.7,1.6)); out+=np.cos(way@(d*k).astype(np.float32)+np.float32(r.uniform(0,6.28)))
    return out/np.sqrt(many/2)
n1,n2,n3=waves(420,1),waves(150,2),waves(70,3); print('chance',round(time.time()-t0,1),flush=True)
g=flat(ground,3,W,128,2).astype(np.float32); ups=(g[...,:2]-128)/127; steep=np.hypot(ups[...,0]*abs(ups[...,0]),ups[...,1]*abs(ups[...,1])); river=np.clip(g[...,2],0,255)/255
def even(q,s=30):
    """How a spot stands among those round it, from 0 to 1."""
    k=land+1e-3; bl=lambda p: cv2.resize(cv2.GaussianBlur(cv2.resize(p,(W//5,H//5),interpolation=cv2.INTER_AREA),(0,0),s/5),(W,H),interpolation=cv2.INTER_LINEAR)
    m=bl(q*k)/bl(k); v=np.sqrt(np.maximum(bl(q*q*k)/bl(k)-m*m,1e-6)); return (q-m)/v
score=1.0*even(np.sqrt(steep))+.55*even(river)+.55*n2+.55*n3+.3*n1; score=cv2.GaussianBlur(score,(0,0),.8); score=even(score)
rank=np.clip(.5*(1+np.vectorize(erf,otypes=[np.float32])(np.round(score,2)/1.4142)),.02,.97); print('rank',round(time.time()-t0,1),flush=True)
years=np.load('years.npy')
def when(share):
    """The first date on which the share of a spot had come."""
    F=np.load(share,mmap_mode='r'); out=np.full((H,W),years[-1],np.float32); before=np.asarray(F[0],np.float32); done=before>=rank; out[done]=years[0]
    for k in range(1,len(years)):
        now=np.asarray(F[k],np.float32); hit=(now>=rank)&~done; f=(rank-before)/np.maximum(now-before,1e-6); out[hit]=(years[k-1]+f*(years[k]-years[k-1]))[hit]; done|=hit; before=now
    return out
fields,towns=when('use-share.npy'),when('town-share.npy'); print('dates',round(time.time()-t0,1),flush=True)
def step(q,a,b): q=np.clip((q-a)/(b-a),0,1); return q*q*(3-2*q)
w=step(use,.05,.45); tw=step(town,.08,.35); late=step(towns-fields,100,1500)[...,None]   # a town came long after its fields, or with them
was=nat*(1-tw[...,None])+tw[...,None]*(nat*(1-.75*late)+farm*.75*late); date=np.where(tw>.5,np.maximum(towns,fields),fields); w=np.maximum(w,tw)
e=np.load('eco.npz')['biome']; dry=cv2.GaussianBlur(((e==13)|((e==7)&(lat>11.5)&(lat<20)&(lon>-20)&(lon<40))).astype(np.float32),(0,0),5)
def box(w_,s,e_,n,soft=2.,north=None): return step(lon,w_-soft,w_+soft)*(1-step(lon,e_-soft,e_+soft))*step(lat,s-soft,s+soft)*(1-step(lat,n-(north or soft),n+soft))
h_=height(lon,lat)
where_=np.clip(box(-20,12.5,36,31,north=6)+.6*box(37,12.5,60,30)+.5*box(61,23,75,30)+.35*box(38,2,52,12),0,1)*dry
rows=slice(int((90-21)*12),int((90-8)*12)); k=(land>.5)&(lon>-14)&(lon<34)&(use<.8)&(h_<900); m=k.astype(np.float32); zone=np.stack([(nat[...,j]*m).sum(1)/np.maximum(m.sum(1),1) for j in range(3)],-1)   # the natural colours of today, from the savanna to the sand
like=10.6+(np.clip(lat,12,34)-12)*.235+.2*n1+.12*n2; i=np.clip((90-like)*12-.5,0,H-1); green=np.stack([np.interp(i,np.arange(H),cv2.GaussianBlur(zone,(1,31),0)[:,j]) for j in range(3)],-1)
# By the season the Sahel is green or straw, and today's sand has no season. So the green that lay on it is told halfway between, as `by_season` in kit/shaders/by-date.wgsl has it.
sahel=green
light=(np.clip(green,0,255)/255)**2.2; far=(.34*step(lat,14,18))[...,None]; grey=(light@np.array([.3,.55,.15],np.float32))[...,None]; light=light+far*(grey*np.exp(.87*far)*np.array([1.36,.905,.628],np.float32)-light); green=(255*np.clip(light,0,1)**(1/2.2)).astype(np.float32)
belt=(np.clip(box(-20,11.5,40,20)*((e==7)|(e==13)|(e==9)),0,1)*.9)[...,None]; was=was+belt*(sahel-was)
h=height(lon,lat); dries=np.interp(lat,[8,16,30],[-2400,-2800,-4500])+330*n1+200*n2+np.clip((h-700)/800,0,1)*700
np.savez('dates.npz',date=date.astype(np.float32),w=w.astype(np.float16),was=was.astype(np.float16),dries=np.clip(dries,-7000,-1500).astype(np.float32),green=green.astype(np.float16),gw=where_.astype(np.float16),n1=n1.astype(np.float16),n2=n2.astype(np.float16),n3=n3.astype(np.float16))
isl=(land>.5)[...,None]; tex=today-low
def show(t):
    q=today.copy(); a=(np.clip((date-t)/60+.5,0,1)*w)[...,None]; b=(np.clip((dries-t)/60+.5,0,1)*where_*(1-w))[...,None]; q=q+a*(was+.38*tex-q); q=q+b*(green+.5*tex-q)
    q=np.where(isl,q,(50,84,110)); return cv2.resize(np.clip(q[60:1800,...,::-1],0,255).astype(np.uint8),(1250,503),interpolation=cv2.INTER_AREA)
T=[-8000,-3500,1,1000,1700,1900]; P=[show(t) for t in T]
for p,t in zip(P,T): cv2.putText(p,f'{-t} BC' if t<0 else f'AD {t}',(20,470),cv2.FONT_HERSHEY_SIMPLEX,.9,(255,255,255),2)
cv2.imwrite('/tmp/dates.jpg',np.vstack([np.hstack(P[i:i+2]) for i in(0,2,4)]),[1,88]); print('done',round(time.time()-t0,1))
