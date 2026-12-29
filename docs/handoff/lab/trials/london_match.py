# Which houses stood at both dates, and how much of that is chance
import os; os.environ['NUMBA_NUM_THREADS']='4'
import numpy as np, shapely, time, pyarrow.parquet as pq
from numba import njit, prange
t0=time.time(); D='/home/user/lab/data/london/'; Q=2.; X0,Y0,X1,Y1=513400,162800,546200,192600
O=np.load(D+'old2s.npy'); N=np.load(D+'new2.npy'); Z=np.load(D+'zone2.npy')
def flat(g):
    p=shapely.get_parts(g); own=shapely.get_parts(g,return_index=True)[1]; r=shapely.get_exterior_ring(p); xy,k=shapely.get_coordinates(r,return_index=True); return xy,np.r_[0,np.flatnonzero(np.diff(k))+1,len(k)],own
@njit(parallel=True,cache=True)
def cover(xy,off,M,ox,oy,q,sx,sy):
    """Share of each outline that lies on the mask, by points every metre."""
    n=len(off)-1; f=np.zeros(n); c=np.zeros(n); H,W=M.shape
    for i in prange(n):
        a,b=off[i],off[i+1]; x0=xy[a:b,0].min(); x1=xy[a:b,0].max(); y0=xy[a:b,1].min(); y1=xy[a:b,1].max(); hit=0; tot=0; st=1. if (x1-x0)*(y1-y0)<4000 else 3.
        y=y0+st/2
        while y<y1:
            x=x0+st/2
            while x<x1:
                ins=False; j=b-1
                for k in range(a,b):
                    if (xy[k,1]>y)!=(xy[j,1]>y) and x<(xy[j,0]-xy[k,0])*(y-xy[k,1])/(xy[j,1]-xy[k,1])+xy[k,0]: ins=not ins
                    j=k
                if ins:
                    tot+=1; u=int((x+sx-ox)/q); v=int((oy-y-sy)/q)
                    if 0<=u<W and 0<=v<H and M[v,u]: hit+=1
                x+=st
            y+=st
        f[i]=hit/max(tot,1); c[i]=tot
    return f,c
old=shapely.from_wkb(np.load(D+'old_wkb.npy',allow_pickle=True)); old=shapely.transform(old,lambda c:c+np.array([4.,0.])); new=shapely.from_wkb(np.load(D+'new_wkb.npy',allow_pickle=True))
ao=shapely.area(old); an=shapely.area(new)
xo,oo,wo=flat(old); xn,on,wn=flat(new); print('ready',round(time.time()-t0,1))
fo,co=cover(xo,oo,N,X0,Y1,Q,0.,0.); fn,cn=cover(xn,on,O,X0,Y1,Q,0.,0.)
R={}
for sx,sy in ((60.,0.),(0.,60.),(-60.,0.),(43.,43.)):
    a,_=cover(xo,oo,N,X0,Y1,Q,sx,sy); b,_=cover(xn,on,O,X0,Y1,Q,sx,sy); R[(sx,sy)]=(a,b)
cen=shapely.get_coordinates(shapely.centroid(new)); u=np.clip(((cen[:,0]-X0)/Q).astype(int),0,O.shape[1]-1); v=np.clip(((Y1-cen[:,1])/Q).astype(int),0,O.shape[0]-1); inz=Z[v,u]; inz_p=inz[wn]
big=co>=15; bn=(cn>=15)&inz_p
print('old houses over 15 m2',big.sum(),'; share of their floor still built: mean',fo[big].mean().round(3))
for t in (.5,.6,.7,.8,.9):
    ch=np.mean([(R[k][0][big]>=t).mean() for k in R]); cb=np.mean([(R[k][1][bn]>=t).mean() for k in R]); s=(fo[big]>=t).mean(); b=(fn[bn]>=t).mean()
    print(f'covered by {t}: old {s:.3f} by chance {ch:.3f} beyond chance {(s-ch)/(1-ch):.3f} | todays in the old town {b:.3f} chance {cb:.3f} beyond {(b-cb)/(1-cb):.3f}')
np.savez(D+'match.npz',fo=fo,co=co,fn=fn,cn=cn,wn=wn,wo=wo,inz=inz)
print('todays buildings',len(new),'of them in the town of 1891',inz.sum(),'mean floor old',ao[ao>15].mean().round(1),'new',an[inz].mean().round(1),round(time.time()-t0,1),'s')
