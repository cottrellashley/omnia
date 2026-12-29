"""When the last ice left each spot since 10,000 BC, out of the outlines that Omnia draws already: icedates.py <ice.json> -> ice.npz, on a map round the north pole of 10 km a cell."""
import json,sys,numpy as np,cv2,time
from scipy.ndimage import distance_transform_edt as edt
t0=time.time(); d=json.load(open(sys.argv[1])); m=[q for q in d if q.get('name')=='northern ice'][0]; R=6371; CELL=10.; HALF=640; N=2*HALF
def flat(lon,lat): r=np.radians(90-np.asarray(lat,float))*R/CELL; a=np.radians(np.asarray(lon,float)); return HALF+r*np.cos(a),HALF+r*np.sin(a)
want=sorted({k['date'] for l in m['layers'] for k in l['keys'] if k.get('date',-1e9)>=-12050}); print(want)
far=[]
for date in want:
    img=np.zeros((N*2,N*2),np.uint8)
    for l in m['layers']:
        for k in l['keys']:
            if k.get('date')!=date: continue
            for s in k['shapes']:
                for ring,v in [(s['outline'],1)]+[(h,0) for h in s.get('holes',[])]:
                    p=np.array(ring,float); step=np.abs(np.diff(np.r_[p,p[:1]],axis=0)).max()
                    x,y=flat(p[:,0],p[:,1]); cv2.fillPoly(img,[np.round(np.c_[x,y]*2*16).astype(np.int32)],v,cv2.LINE_8,4)
    on=img>0; q=(edt(on)-edt(~on))*CELL/2; far.append(cv2.resize(q.astype(np.float32),(N,N),interpolation=cv2.INTER_AREA)); print(date,round(on.sum()*(CELL/2)**2/1e6,2),'million km2',round(time.time()-t0,1))
far=np.stack(far); T=np.array(want,float); START=-10000.
def at(t): i=min(len(T)-2,max(0,int(np.searchsorted(T,t,'right'))-1)); f=(t-T[i])/(T[i+1]-T[i]); return far[i]*(1-f)+far[i+1]*f
first=at(START); left=np.full(first.shape,np.nan,np.float32); before=first; tb=START
for t in [q for q in np.arange(-9950,-5950,50)]:
    now=at(t); hit=(before>0)&(now<=0)&np.isnan(left); f=before/np.maximum(before-now,1e-6); left[hit]=(tb+f*(t-tb))[hit]; before,tb=now,t
left[(first>0)&np.isnan(left)]=-6000
np.savez_compressed('ice.npz',first=first.astype(np.float16),left=left); print('spots',int((first>0).sum()),np.nanpercentile(left,[5,50,95]))
v=np.where(first>0,np.clip((left+10000)/4000*200+55,0,255),0).astype(np.uint8); cv2.imwrite('/tmp/ice.png',v[200:1080,200:1080])
