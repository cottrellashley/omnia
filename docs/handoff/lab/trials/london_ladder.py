# How near to the true London of 1891 does each kind of knowledge bring us, and for how many bytes?
import os,sys,time,pickle,json; os.environ['NUMBA_NUM_THREADS']='2'; sys.path[:0]=['/home/user/lab/exp','/home/user/lab/codec']
import numpy as np, shapely, cv2, pyarrow.parquet as pq
from pyproj import Transformer
from ladder_lib import *; from fit import shapes,corners,polys; from tiles import *; from facts import known
PART=sys.argv[1]; t0=time.time(); D='/home/user/lab/data/london/'; q=1.; BOX=(526000,173000,542000,187000); say=lambda *a: print(*a,f'[{time.time()-t0:.0f}s]',flush=True)
def inbox(g): c=shapely.get_coordinates(shapely.centroid(g)); return (c[:,0]>BOX[0])&(c[:,0]<BOX[2])&(c[:,1]>BOX[1])&(c[:,1]<BOX[3])
old=shapely.from_wkb(np.load(D+'old_wkb.npy',allow_pickle=True)); old=shapely.transform(old,lambda c:c+np.array([4.,0.])); mo=inbox(old); new=shapely.from_wkb(np.load(D+'new_wkb.npy',allow_pickle=True)); mn=inbox(new)
M=np.load(D+'match.npz'); fo=np.zeros(len(old)); np.maximum.at(fo,M['wo'],M['fo']); fn=np.zeros(len(new)); np.maximum.at(fn,M['wn'],M['fn']); old,fo=old[mo],fo[mo]; new,fn=new[mn],fn[mn]
T=paint(old,BOX,q); N=paint(new,BOX,q); say('houses then',len(old),'now',len(new),'floor then',T.mean().round(4),'now',N.mean().round(4))
H,W=T.shape; r=100; C=cells(T,r); town=(cv2.blur(C,(3,3))>.03).astype(np.uint8)
# blocks of 2 km by turns: rules are taught on one half and scored on the other
yy,xx=np.mgrid[0:H//2000,0:W//2000]; test=np.kron(((xx+yy)%2).astype(np.uint8),np.ones((2000,2000),np.uint8)); teach=1-test
seg=pq.read_table(D+'segment.parquet',columns=['geometry','subtype','class']); sub=np.array(seg.column('subtype').to_pylist()); cl=np.array([c or '' for c in seg.column('class').to_pylist()]); HW=dict(motorway=12,trunk=9,primary=8.5,secondary=7.5,tertiary=6.5,residential=5.5,unclassified=5.5,living_street=4.,pedestrian=4.)
m=(sub=='road')&np.isin(cl,list(HW)); g=shapely.from_wkb(seg.column('geometry').to_numpy(zero_copy_only=False)[m]); cl=cl[m]; tr=Transformer.from_crs(4326,27700,always_xy=True); xy=shapely.get_coordinates(g); a,b=tr.transform(xy[:,0],xy[:,1]); g=shapely.set_coordinates(g,np.stack([a,b],-1)); k=inbox(g); g,cl=g[k],cl[k]; g=shapely.simplify(g,.5); hw=np.array([HW[c] for c in cl])
road=paint(shapely.buffer(g,hw-1.,quad_segs=2),BOX,q); xy,k=shapely.get_coordinates(g,return_index=True); off=np.r_[0,np.flatnonzero(np.diff(k))+1,len(k)]; say('streets',len(g),'km',round(shapely.length(g).sum()/1000))
order=np.argsort([h32(int(i),7,11) for i in range(2*len(g))]).astype(np.int64)
up=lambda A: np.kron(A.astype(np.uint8),np.ones((r,r),np.uint8))
town1=up(town); levels=np.array([0,.03,.08,.14,.21,.29,.38,.5,.7]); lv=np.digitize(C,(levels[1:]+levels[:-1])/2); want=levels[lv]*town
# sizes, with the same coder
prior,rank=pickle.load(open('/home/user/lab/codec/prior.pkl','rb'))
def bytes_of(g,step):
    s=shapes(g,step,step,{.25:128}.get(step,64)); tot=0
    for idx,ix,iy,K in cut(s['X'],s['Y'],step,4096): tot+=len(encode(s,idx,ix,iy,K,{.25:128}.get(step,64),fresh(prior.get(f'{step}')))[0])+8
    return tot,s
from numba import njit
@njit(cache=True)
def grid_bits(A,n):
    """What a small map of whole numbers takes: each cell foretold from the one to the west and the one to the north."""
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
Bt=grid_bits(town.astype(np.int64),2); Bw=grid_bits((lv*town).astype(np.int64),9); km2=town.sum()*.01
cn=shapely.get_coordinates(shapely.centroid(new)); u=np.clip(((cn[:,0]-BOX[0])/r).astype(int),0,W//r-1); v=np.clip(((BOX[3]-cn[:,1])/r).astype(int),0,H//r-1); inT=town[v,u]>0; stood=inT&(fn>=.5)
idx=np.flatnonzero(inT); z=np.lexsort((cn[idx,0],(cn[idx,1]//150))); idx=idx[z]; Bf=flag_bits((cn[idx,0]-BOX[0]).astype(np.int64),(cn[idx,1]-BOX[1]).astype(np.int64),stood[idx].astype(np.int64)); say('town km2',round(km2),'todays houses in it',len(idx),'stood',stood[idx].mean().round(3),'flags take bits each',round(Bf*8/len(idx),2))
res=[]
def add(name,B,P,houses=None):
    s=score(P,T,1.,test); s.update(name=name,bytes=int(B),per_km2=B/km2); res.append(s); print(f"{name:58s} {B/1000:9.1f} KB {B/km2:8.0f} B/km2  overlap {s['iou']:.3f}  within 2 m {s['f1_2m']:.3f}  floor {s['amount']:.2f}  100 m cells: off {s['cell_error']:.3f} corr {s['cell_corr']:.3f}",flush=True)
S0=paint(new[stood],BOX,q); lost=fo<.5
if PART=='A':
    add('today as it is',0,N); P1=paint(new[inT],BOX,q)&town1; add('today, cut to the town of 1891',Bt,P1)
    # teach the rule on the other half
    best=(0,)
    for depth in (8.,10.,12.):
        for front in (0.,2.,4.):
            occ=np.zeros((H,W),np.uint8); terraces(xy,off,hw,occ,road,np.where(cells(teach,r)>.5,want,0),100.,BOX[0],BOX[3],q,5.,depth,front,1,0,order); s=score(occ,T,1.,teach)['iou']; best=max(best,(s,depth,front))
    say('rule taught: overlap, depth, front',best); _,depth,front=best
    occ=np.zeros((H,W),np.uint8); hs=terraces(xy,off,hw,occ,road,want,100.,BOX[0],BOX[3],q,5.,depth,front,1,0,order); add('floor in each 100 m, rows of houses along todays streets',Bw,occ); rule=occ.copy()
    S0=paint(new[stood],BOX,q); add('todays houses that stood then',Bt+Bf,S0)
    occ=S0.copy(); hs2=terraces(xy,off,hw,occ,road,want,100.,BOX[0],BOX[3],q,5.,depth,front,1,0,order); add('the same, and rows of houses up to the known floor',Bw+Bf,occ)
    Tm=np.zeros_like(T); Tm[:,60:]=T[:,:-60]; add('(the true map, 60 m off its place)',0,Tm)
    np.save('/tmp/ladder_rule.npy',rule); np.save('/tmp/ladder_T.npy',T); np.save('/tmp/ladder_mix.npy',occ)
if PART=='B':
    for step in (2.,1.,.5):
        b,_=bytes_of(old[lost],step); g=old[lost]; s=shapes(g,step,step,64); from fit import corners,polys
        V=[]; cs=np.zeros(len(s['kind']),np.int64); p=0
        for i in range(len(s['kind'])):
            k=s['kind'][i]; cs[i]=p
            if k: w=(1 if k==1 else 2)*s['cn'][i]; V.append((s['R'] if k==1 else s['FV'])[s['base'][i]:s['base'][i]+w]); p+=w
        V=np.concatenate(V+[np.zeros(1,np.int64)]); Pq,o=corners(np.arange(len(s['kind'])),s['kind'],s['ang'],s['X'],s['Y'],s['w'],s['h'],s['cn'],cs,V,64,step); L=paint(polys(Pq,o)[s['hole']==0],BOX,q); add(f'todays that stood, and {lost.sum()} lost houses to {step} m',Bt+Bf+b,S0|L)
if PART=='C':
    for step in (2.,1.,.5):
        b,s=bytes_of(old,step); V=[]; cs=np.zeros(len(s['kind']),np.int64); p=0
        for i in range(len(s['kind'])):
            k=s['kind'][i]; cs[i]=p
            if k: w=(1 if k==1 else 2)*s['cn'][i]; V.append((s['R'] if k==1 else s['FV'])[s['base'][i]:s['base'][i]+w]); p+=w
        V=np.concatenate(V+[np.zeros(1,np.int64)]); Pq,o=corners(np.arange(len(s['kind'])),s['kind'],s['ang'],s['X'],s['Y'],s['w'],s['h'],s['cn'],cs,V,64,step); L=paint(polys(Pq,o)[s['hole']==0],BOX,q); add(f'every house of 1891 to {step} m',b,L); print('     bytes a house',round(b/len(old),2))
json.dump(res,open(f'/home/user/lab/exp/london_ladder_{PART}.json','w'),indent=1); say('done')
