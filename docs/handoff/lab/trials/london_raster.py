# London then and now on one grid of 2 m, and how far the old sheets lie off
import numpy as np, shapely, cv2, time, pyarrow.parquet as pq, sys
from pyproj import Transformer
t0=time.time(); D='/home/user/lab/data/london/'; Q=2.; X0,Y0,X1,Y1=513400,162800,546200,192600; W=int((X1-X0)/Q); H=int((Y1-Y0)/Q)
def paint(g,val=1):
    im=np.zeros((H,W),np.uint8); p=shapely.get_parts(g); p=p[shapely.get_type_id(p)==3]; r=shapely.get_exterior_ring(p); xy,k=shapely.get_coordinates(r,return_index=True); v=np.stack([(xy[:,0]-X0)/Q-.5,(Y1-xy[:,1])/Q-.5],-1); v=np.rint(v*16).astype(np.int32); off=np.r_[0,np.flatnonzero(np.diff(k))+1,len(k)]
    for i in range(len(off)-1): cv2.fillPoly(im,[v[off[i]:off[i+1]]],1,cv2.LINE_8,4)
    ri,o=shapely.get_rings(p,return_index=True); inner=ri[np.r_[False,o[1:]==o[:-1]]]; xy,k=shapely.get_coordinates(inner,return_index=True); v=np.stack([(xy[:,0]-X0)/Q-.5,(Y1-xy[:,1])/Q-.5],-1); v=np.rint(v*16).astype(np.int32); off=np.r_[0,np.flatnonzero(np.diff(k))+1,len(k)] if len(k) else [0]
    for i in range(len(off)-1): cv2.fillPoly(im,[v[off[i]:off[i+1]]],0,cv2.LINE_8,4)
    return im
old=shapely.from_wkb(np.load(D+'old_wkb.npy',allow_pickle=True)); O=paint(old); np.save(D+'old2.npy',O); print('old',O.mean(),round(time.time()-t0,1),flush=True)
T=pq.read_table(D+'building.parquet'); new=shapely.from_wkb(T.column('geometry').to_numpy(zero_copy_only=False)); t=Transformer.from_crs(4326,27700,always_xy=True); xy=shapely.get_coordinates(new); x,y=t.transform(xy[:,0],xy[:,1]); new=shapely.set_coordinates(new,np.stack([x,y],-1)); np.save(D+'new_wkb.npy',np.array(shapely.to_wkb(new),object),allow_pickle=True)
N=paint(new); np.save(D+'new2.npy',N); print('new',N.mean(),round(time.time()-t0,1),flush=True)
# blocks of 1 km: the shift within 16 m that lays old best on new
B=500; out=[]
for j in range(0,H-B,B):
    for i in range(0,W-B,B):
        o=O[j:j+B,i:i+B].astype(np.float32); n=N[j:j+B,i:i+B].astype(np.float32)
        if o.mean()<.05 or n.mean()<.05: continue
        r=8; c=cv2.matchTemplate(n,o[r:-r,r:-r]-o.mean(),cv2.TM_CCORR); m=np.unravel_index(c.argmax(),c.shape); base=c[r,r]; out.append((i,j,(m[1]-r)*Q,(m[0]-r)*Q,c.max()/max(base,1e-6)))
A=np.array(out); np.save(D+'shift.npy',A); print('blocks',len(A),'shift x median',np.median(A[:,2]),'y',np.median(A[:,3]),'spread',np.round(np.quantile(A[:,2],[.1,.9]),1),np.round(np.quantile(A[:,3],[.1,.9]),1),'at the rim',np.mean((abs(A[:,2])>=16)|(abs(A[:,3])>=16)).round(3),round(time.time()-t0,1))
