"""One white for the lasting ice of the north: what lies there throws back the same light on both sides of 72 N.

The satellite map ends at 72 degrees north. South of that the ice has the tone of the mosaic, a warm cream, and north of it a
made-up blue white. The new tone is one for all: white inland, and greyer and bluer along the edge, where the ice melts in
summer. From the mosaic it keeps how much brighter or darker a place is than what lies round it, most of it at the edge.
Usage: white.py <folder with the drawn sheets> <folder for the new ones>"""
import os as _os
WORK = _os.environ['EARTH_WORK'].rstrip('/') + '/'
import sys, os, numpy as np, cv2
sys.path.insert(0, __file__.rpartition('/')[0] or '.')
from globe import MADE, S, M, N, ways, places
from colour import blur, spread
cv2.setNumThreads(2)
def step(a, lo, hi): t = np.clip((a - lo) / (hi - lo), 0, 1); return t * t * (3 - 2 * t)
def srgb(a): return np.where(a <= .0031308, a * 12.92, 1.055 * np.power(np.maximum(a, 1e-9), 1 / 2.4) - .055)
def linear(v): v=v.astype(np.float32)/255; return np.where(v<=.04045, v/12.92, ((v+.055)/1.055)**2.4).astype(np.float32)
INLAND, EDGE = np.array([.770,.788,.806],np.float32), np.array([.60,.645,.69],np.float32)
OLD, NEW = sys.argv[1:3]; os.makedirs(NEW, exist_ok=True); face=4
d=np.load(f'{MADE}planes-{face}.npz'); sub=slice(M-4,S-M+4); ice=d['ice'].astype(np.float32); del d
at=np.arange(S)+.5; lon,lat=places(ways(face,at,at)); lon,lat=lon[sub,sub].astype(np.float32),lat[sub,sub].astype(np.float32)
png=cv2.imread(f'{OLD}/4-{face}-colour.png',cv2.IMREAD_UNCHANGED); c=linear(png[...,2::-1]); 
# How far a pixel lies inside the ice, in pixels of 2.4 km.
inside=cv2.distanceTransform((ice>.5).astype(np.uint8),cv2.DIST_L2,5)[sub,sub]; ice=ice[sub,sub]
is_greenland=(lon>-74)&(lon<-10)&(lat>59)&~((lon<-60)&(lat<75))&~((lon<-67)&(lat<79.2))
w=ice*np.where(is_greenland,1,step(lat,68,72))
tone=EDGE+(INLAND-EDGE)*step(np.sqrt(inside),0,4.5)[...,None]
light=c.mean(-1); full=(ice>.97).astype(np.float32)
q=4; small=lambda a: cv2.resize(a,(a.shape[1]//q,a.shape[0]//q),interpolation=cv2.INTER_AREA)
mean,k=spread(small(light*full)/np.maximum(small(full),1e-3),small(full),6.0)
mean=cv2.resize(mean,(c.shape[1],c.shape[0]),interpolation=cv2.INTER_LINEAR)
detail=np.where(ice>.97,light/np.maximum(mean,.05)-1,0); keeps=(1-.75*step(inside,4,30))*(1-step(lat,70.2,71.8))
new=np.clip(tone*(1+np.clip(detail,-.5,.25)*keeps)[...,None],0,.80)
change=(w[...,None]*(new-c)).astype(np.float32)
# A pixel that is ice in part has the tone of both. What the maps call ice there is bright already, and only that part changes.
for level in range(4,-1,-1):
    k=1<<(4-level); old=cv2.imread(f'{OLD}/{level}-{face}-colour.png',cv2.IMREAD_UNCHANGED)
    if k==1: add=change
    else:
        whole=np.pad(change,((4*k-4,4*k-4),(4*k-4,4*k-4),(0,0))); add=cv2.resize(whole,(old.shape[1],old.shape[0]),interpolation=cv2.INTER_AREA)
    touched=np.abs(add).max(-1)>1e-4; out=old.copy()
    rgb=np.clip(np.round(255*srgb(linear(old[...,2::-1])+add)),0,255).astype(np.uint8)
    out[...,2::-1]=np.where(touched[...,None],rgb,old[...,2::-1]); cv2.imwrite(f'{NEW}/{level}-{face}-colour.png',out,[cv2.IMWRITE_PNG_COMPRESSION,3])
    print(level, out.shape, 'changed', touched.mean().round(4), flush=True)
r,p=np.nonzero(is_greenland); box=(slice(r.min(),r.max()),slice(p.min()-300,p.max()+40))
a=cv2.imread(f'{NEW}/4-{face}-colour.png',cv2.IMREAD_UNCHANGED)[box][...,:3]; b=png[box][...,:3]
f=lambda v: cv2.resize(v,None,fx=.55,fy=.55,interpolation=cv2.INTER_AREA)
cv2.imwrite((WORK + 'times/look/green/both.png'),np.hstack([f(b),f(a)]))
