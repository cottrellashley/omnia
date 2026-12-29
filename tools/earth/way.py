"""way.py <folder of unfolded sheets> [pictures] : whether a ship gets from the harbour to the Tappan Zee and to the Sound on each sheet, and one on foot from Manhattan to the Bronx and to Brooklyn. Where not, or where so, it names the spots."""
import os as _os
WORK = _os.environ['EARTH_WORK'].rstrip('/') + '/'
import sys, json, heapq, numpy as np, cv2, os
sys.path.insert(0, __file__.rpartition('/')[0] or '.')
from globe import FACES
F=sys.argv[1] if len(sys.argv)>1 else ""
def spot(lon,lat,face=3):
    lo,la=np.radians(lon),np.radians(lat); d=np.array([np.cos(la)*np.cos(lo),np.cos(la)*np.sin(lo),np.sin(la)]); m,r,u=(np.array(v,float) for v in FACES[face]); k=d@m
    return np.arctan(d@r/k)/(np.pi/2)+.5,.5-np.arctan(d@u/k)/(np.pi/2)
def place(x,y,face=3):
    m,r,u=(np.array(v,float) for v in FACES[face]); d=m+np.tan((x-.5)*np.pi/2)*r+np.tan((.5-y)*np.pi/2)*u; d/=np.linalg.norm(d); return np.degrees(np.arctan2(d[1],d[0])),np.degrees(np.arcsin(d[2]))
def way(cost,a,b,eight):
    """The way of least cost, and the spots on it that cost anything."""
    h,w=cost.shape; far=np.full((h,w),np.inf); back=np.full((h,w),-1,np.int32); far[a]=cost[a]; q=[(cost[a],a)]
    steps=[(-1,0),(1,0),(0,-1),(0,1)]+([(-1,-1),(-1,1),(1,-1),(1,1)] if eight else [])
    while q:
        f,(y,x)=heapq.heappop(q)
        if f>far[y,x]: continue
        if (y,x)==b: break
        for dy,dx in steps:
            Y,X=y+dy,x+dx
            if 0<=Y<h and 0<=X<w:
                n=f+cost[Y,X]+1e-6
                if n<far[Y,X]: far[Y,X]=n; back[Y,X]=y*w+x; heapq.heappush(q,(n,(Y,X)))
    at=b; out=[]
    while at!=a:
        if cost[at]>0: out.append(at)
        k=back[at]
        if k<0: break
        at=(k//w,k%w)
    return out
WATER=dict(box=(-74.12,40.62,-73.7,41.12),start=(-74.045,40.665),ends={'Tappan Zee':(-73.89,41.08),'Sound':(-73.76,40.88)})
LAND=dict(box=(-74.1,40.66,-73.8,40.95),start=(-73.9665,40.7813),ends={'Bronx':(-73.87,40.857),'Brooklyn':(-73.95,40.68)})
if __name__!="__main__": sys.argv=["",WORK + "unfolded","none"]
names=sys.argv[2:] or [f'{l}-3' for l in (5,6,7,8,9)]+[f'new-york_{l}-{y}' for l in (6,7,8,9) for y in ('1625','1720','1790','1845','1885','1925','twin')]
for name in names if names!=["none"] else []:
    s=json.load(open(f'{F}/{name}.json')); a=np.fromfile(f'{F}/{name}-colour.raw',np.uint8).reshape(s['up']*256+8,s['across']*256+8,4)[...,3].astype(np.float32); n=256<<s['level']
    def pix(lon,lat): x,y=spot(lon,lat); return int(np.floor(y*n))-(n-(s['y']+s['up'])*256)+4,int(np.floor(x*n))-s['x']*256+4
    for kind,told in (('water',WATER),('land',LAND)):
        if kind=='land' and s['level']<7: continue
        w,so,e,no=told['box']; ys,xs=zip(*(pix(lo,la) for lo in (w,e) for la in (so,no))); y0,y1,x0,x1=min(ys),max(ys)+1,min(xs),max(xs)+1; cut=a[y0:y1,x0:x1]
        cost=np.maximum(0,cut-127.5) if kind=='water' else np.maximum(0,127.5-cut)
        if kind=='land': cost=np.where(cost>0,1+cost,0)
        for to,end in told['ends'].items():
            A,B=(tuple(int(v) for v in (pix(*p)[0]-y0,pix(*p)[1]-x0)) for p in (told['start'],end)); on=way(cost.astype(np.float64),A,B,kind=='water')
            if kind=='water': 
                if on: print(name,'ship to',to,'stops at',[(tuple(round(float(v),4) for v in place((x0+x-4+.5+s['x']*256)/n,(y0+y-4+.5+n-(s['y']+s['up'])*256)/n)),int(cut[y,x])) for y,x in on][:6],flush=True)
            elif not on: 
                true=f'{WORK}waters/new/{name}.npz'; true=np.load(true)['shore'].astype(np.float32)[y0:y1,x0:x1] if os.path.exists(true) else np.zeros_like(cut)+1
                on=way(np.where(cost>0,1e6,0.0)+np.where(true<0,1.0,1e-4),A,B,False); print(name,'on foot to',to,'over',[(tuple(round(float(v),4) for v in place((x0+x-4+.5+s['x']*256)/n,(y0+y-4+.5+n-(s['y']+s['up'])*256)/n)),int(cut[y,x]),round(float(128+8*true[y,x]))) for y,x in on if true[y,x]<0][:6],flush=True)
