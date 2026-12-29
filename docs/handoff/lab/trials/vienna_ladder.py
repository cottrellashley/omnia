# The same ladder for Vienna of 1920. The house rule is frozen as London taught it; a second line lets Vienna teach three numbers itself.
import os,sys,time,pickle,json; os.environ['NUMBA_NUM_THREADS']='4'; sys.path[:0]=['/home/user/lab/exp','/home/user/lab/codec']
import numpy as np, shapely, cv2, pyarrow.parquet as pq
from pyproj import Transformer
from numba import njit
from ladder_lib import *; from fit import shapes,corners,polys; from tiles import *
t0=time.time(); D='/home/user/lab/data/vienna/'; q=1.; say=lambda *a: print(*a,f'[{time.time()-t0:.0f}s]',flush=True)
Z=np.load(D+'v.npz',allow_pickle=True); old=shapely.from_wkb(Z['old']); new=shapely.from_wkb(Z['new']); BOX=(594000,5335000,608000,5349000)
def inbox(g): c=shapely.get_coordinates(shapely.centroid(g)); return (c[:,0]>BOX[0])&(c[:,0]<BOX[2])&(c[:,1]>BOX[1])&(c[:,1]<BOX[3])
old=old[inbox(old)]; new=new[inbox(new)]; T=paint(old,BOX,q); N=paint(new,BOX,q); H,W=T.shape; r=100; C=cells(T,r); town=(cv2.blur(C,(3,3))>.03).astype(np.uint8); say('houses then',len(old),'now',len(new),'floor',T.mean().round(4),N.mean().round(4))
yy,xx=np.mgrid[0:H//2000,0:W//2000]; test=np.kron(((xx+yy)%2).astype(np.uint8),np.ones((2000,2000),np.uint8)); teach=1-test
seg=pq.read_table(D+'segment.parquet',columns=['geometry','subtype','class']); sub=np.array(seg.column('subtype').to_pylist()); cl=np.array([c or '' for c in seg.column('class').to_pylist()]); HW=dict(motorway=12,trunk=9,primary=8.5,secondary=7.5,tertiary=6.5,residential=5.5,unclassified=5.5,living_street=4.,pedestrian=4.)
m=(sub=='road')&np.isin(cl,list(HW)); g=shapely.from_wkb(seg.column('geometry').to_numpy(zero_copy_only=False)[m]); cl=cl[m]; tr=Transformer.from_crs(4326,32633,always_xy=True); xy=shapely.get_coordinates(g); a,b=tr.transform(xy[:,0],xy[:,1]); g=shapely.simplify(shapely.set_coordinates(g,np.stack([a,b],-1)),.5); k=inbox(g); g,cl=g[k],cl[k]; hw=np.array([HW[c] for c in cl]); road=paint(shapely.buffer(g,hw-1.,quad_segs=2),BOX,q); xy,k=shapely.get_coordinates(g,return_index=True); off=np.r_[0,np.flatnonzero(np.diff(k))+1,len(k)]; order=np.argsort([h32(int(i),7,11) for i in range(2*len(g))]).astype(np.int64); say('streets',len(g))
levels=np.array([0,.03,.08,.14,.21,.29,.38,.5,.7]); lv=np.digitize(C,(levels[1:]+levels[:-1])/2); want=levels[lv]*town; up=np.kron(town,np.ones((r,r),np.uint8)); prior,_=pickle.load(open('/home/user/lab/codec/prior.pkl','rb'))
@njit(cache=True)
def grid_bits(A,n):
    P=np.full(20000,32768,np.int64); N=np.zeros(20000,np.int64); S=np.zeros(8,np.int64); S[7]=255; buf=np.zeros(A.size*4+64,np.uint8); start(S,buf,0)
    for j in range(A.shape[0]):
        for i in range(A.shape[1]):
            w=A[j,i-1] if i else 0; u=A[j-1,i] if j else 0; v=A[j,i]
            for b in range(n-1):
                if bit(S,buf,P,N,int((w*n+u)*n+b),1 if v==b else 0): break
    return finish(S,buf)
@njit(cache=True)
def flag_bits(X,Y,f):
    P=np.full(16,32768,np.int64); N=np.zeros(16,np.int64); S=np.zeros(8,np.int64); S[7]=255; buf=np.zeros(len(f)+64,np.uint8); start(S,buf,0)
    for i in range(len(f)):
        a,b=near(X,Y,i,48); bit(S,buf,P,N,(f[a]+1 if a>=0 else 0)+3*(f[b]+1 if b>=0 else 0),f[i])
    return finish(S,buf)
def share(g,M):
    """How much of each outline lies on a mask, by a one metre picture of its own box."""
    out=np.zeros(len(g)); b=shapely.bounds(g); I=np.cumsum(np.cumsum(M.astype(np.int64),0),1)
    lab=np.zeros(M.shape,np.int32); ex=shapely.get_exterior_ring(shapely.get_geometry(g,0)); xy,k=shapely.get_coordinates(ex,return_index=True); c=np.rint(np.stack([(xy[:,0]-BOX[0])/q-.5,(BOX[3]-xy[:,1])/q-.5],-1)*16).astype(np.int32); o=np.r_[0,np.flatnonzero(np.diff(k))+1,len(k)]
    for i in range(len(o)-1): cv2.fillPoly(lab,[c[o[i]:o[i+1]]],i+1,cv2.LINE_8,4)
    n=np.bincount(lab.ravel(),minlength=len(g)+1)[1:]; h=np.bincount(lab.ravel(),M.ravel(),minlength=len(g)+1)[1:]; return h/np.maximum(n,1)
def unpack(s,step):
    V=[]; cs=np.zeros(len(s['kind']),np.int64); p=0
    for i in range(len(s['kind'])):
        k=s['kind'][i]; cs[i]=p
        if k: w=(1 if k==1 else 2)*s['cn'][i]; V.append((s['R'] if k==1 else s['FV'])[s['base'][i]:s['base'][i]+w]); p+=w
    V=np.concatenate(V+[np.zeros(1,np.int64)]); P,o=corners(np.arange(len(s['kind'])),s['kind'],s['ang'],s['X'],s['Y'],s['w'],s['h'],s['cn'],cs,V,64,step); return polys(P,o)[s['hole']==0]
def bytes_of(g,step):
    s=shapes(g,step,step,64); return sum(len(encode(s,idx,ix,iy,K,64,fresh(prior.get(f'{step}')))[0])+8 for idx,ix,iy,K in cut(s['X'],s['Y'],step,4096)),s
km2=town.sum()*.01; Bt=grid_bits(town.astype(np.int64),2); Bw=grid_bits((lv*town).astype(np.int64),9); cn=shapely.get_coordinates(shapely.centroid(new)); u=np.clip(((cn[:,0]-BOX[0])/r).astype(int),0,W//r-1); v=np.clip(((BOX[3]-cn[:,1])/r).astype(int),0,H//r-1); inT=town[v,u]>0; fn=share(new,T); fo=share(old,N); stood=inT&(fn>=.5); idx=np.flatnonzero(inT); idx=idx[np.lexsort((cn[idx,0],cn[idx,1]//150))]; Bf=flag_bits((cn[idx,0]-BOX[0]).astype(np.int64),(cn[idx,1]-BOX[1]).astype(np.int64),stood[idx].astype(np.int64)); say('town km2',round(km2),'todays houses in it',len(idx),'stood',stood[idx].mean().round(3),'old that still stand',(fo>=.5).mean().round(3),'flags bits each',round(Bf*8/len(idx),2))
res=[]
def add(name,B,P):
    s=score(P,T,1.,test); s.update(name=name,bytes=int(B),per_km2=B/km2); res.append(s); print(f"{name:62s} {B/1000:8.1f} KB {B/km2:7.0f} B/km2  overlap {s['iou']:.3f}  within 2 m {s['f1_2m']:.3f}  floor {s['amount']:.2f}  100 m cells: off {s['cell_error']:.3f} corr {s['cell_corr']:.3f}",flush=True)
add('today as it is',0,N); add('today, cut to the town of 1920',Bt,paint(new[inT],BOX,q)&up)
occ=np.zeros((H,W),np.uint8); terraces(xy,off,hw,occ,road,want,100.,BOX[0],BOX[3],q,5.,12.,2.,1,0,order); add('floor in each 100 m, houses by the rule of London',Bw,occ)
best=(0,)
for depth in (12.,16.,20.):
    for front in (0.,2.):
        o=np.zeros((H,W),np.uint8); terraces(xy,off,hw,o,road,np.where(cells(teach,r)>.5,want,0),100.,BOX[0],BOX[3],q,8.,depth,front,1,0,order); best=max(best,(score(o,T,1.,teach)['iou'],depth,front))
say('Vienna teaches',best); _,depth,front=best; occ=np.zeros((H,W),np.uint8); terraces(xy,off,hw,occ,road,want,100.,BOX[0],BOX[3],q,8.,depth,front,1,0,order); add('the same with three numbers taught in Vienna',Bw+3,occ)
S0=paint(new[stood],BOX,q); add('todays houses that stood then',Bt+Bf,S0); occ=S0.copy(); terraces(xy,off,hw,occ,road,want,100.,BOX[0],BOX[3],q,8.,depth,front,1,0,order); add('the same, and houses by rule up to the known floor',Bw+Bf,occ)
lost=fo<.5
for step in (1.,): b,s=bytes_of(old[lost],step); add(f'todays that stood, and {lost.sum()} lost houses to {step} m',Bt+Bf+b,S0|paint(unpack(s,step),BOX,q))
for step in (2.,1.,.5): b,s=bytes_of(old,step); add(f'every house of 1920 to {step} m ({b/len(old):.2f} bytes a house)',b,paint(unpack(s,step),BOX,q))
Tm=np.zeros_like(T); Tm[:,60:]=T[:,:-60]; add('(the true map, 60 m off its place)',0,Tm); json.dump(res,open('/home/user/lab/exp/vienna_ladder.json','w'),indent=1); say('done')
