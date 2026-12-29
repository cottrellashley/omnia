# The most that a general rule can get out of today's map: a model that may bend any way it likes, taught on half of the blocks and asked about the others
import os,sys,time,json; sys.path[:0]=['/home/user/lab/exp','/home/user/lab/codec']
import numpy as np, shapely, cv2, pyarrow.parquet as pq
from pyproj import Transformer
from ladder_lib import *
from sklearn.ensemble import HistGradientBoostingClassifier as HGB
t0=time.time(); D='/home/user/lab/data/london/'; q=2.; BOX=(526000,173000,542000,187000); say=lambda *a: print(*a,f'[{time.time()-t0:.0f}s]',flush=True)
def inbox(g): c=shapely.get_coordinates(shapely.centroid(g)); return (c[:,0]>BOX[0])&(c[:,0]<BOX[2])&(c[:,1]>BOX[1])&(c[:,1]<BOX[3])
X0,Y1=513400,192600; i=int((BOX[0]-X0)/q); j=int((Y1-BOX[3])/q); H=int((BOX[3]-BOX[1])/q); W=int((BOX[2]-BOX[0])/q)
T=np.load(D+'old2s.npy',mmap_mode='r')[j:j+H,i:i+W].copy(); N=np.load(D+'new2.npy',mmap_mode='r')[j:j+H,i:i+W].copy()
new=shapely.from_wkb(np.load(D+'new_wkb.npy',allow_pickle=True)); M=np.load(D+'match.npz'); fn=np.zeros(len(new)); np.maximum.at(fn,M['wn'],M['fn']); m=inbox(new); new,fn=new[m],fn[m]; S0=paint(new[fn>=.5],BOX,q)
seg=pq.read_table(D+'segment.parquet',columns=['geometry','subtype','class']); sub=np.array(seg.column('subtype').to_pylist()); cl=np.array([c or '' for c in seg.column('class').to_pylist()]); HW=dict(motorway=12,trunk=9,primary=8.5,secondary=7.5,tertiary=6.5,residential=5.5,unclassified=5.5,living_street=4.,pedestrian=4.)
m=(sub=='road')&np.isin(cl,list(HW)); g=shapely.from_wkb(seg.column('geometry').to_numpy(zero_copy_only=False)[m]); cl=cl[m]; tr=Transformer.from_crs(4326,27700,always_xy=True); xy=shapely.get_coordinates(g); a,b=tr.transform(xy[:,0],xy[:,1]); g=shapely.set_coordinates(g,np.stack([a,b],-1)); k=inbox(g); g,cl=g[k],cl[k]
def dist(mask): return cv2.distanceTransform((mask==0).astype(np.uint8),cv2.DIST_L2,5)*q
big=np.isin(cl,('trunk','primary','secondary')); L=paint(shapely.buffer(g,1.5,quad_segs=1),BOX,q); L2=paint(shapely.buffer(g[big],1.5,quad_segs=1),BOX,q)
C=cells(T,50); town=cv2.blur(C,(3,3))>.03; blk=np.kron(((np.add.outer(np.arange(7),np.arange(8)))%2).astype(np.uint8),np.ones((1000,1000),np.uint8))[:H,:W]
den=cv2.resize(C,(W,H),interpolation=cv2.INTER_LINEAR); nc=cv2.resize(cells(N,50),(W,H),interpolation=cv2.INTER_LINEAR); box=lambda A,k: cv2.boxFilter(A.astype(np.float32),-1,(k,k))
F=[np.minimum(dist(L),80),np.minimum(dist(L2),200),np.minimum(dist(N),60)-np.minimum(dist(1-N),60),box(N,5),box(N,11),box(N,25),den,nc]; names=['to a street','to a main street','to the edge of a house of today','floor 10 m','22 m','50 m','floor of 1891 in 100 m','floor today in 100 m']
G=[np.minimum(dist(S0),60)-np.minimum(dist(1-S0),60),box(S0,11),box(S0,25)]
tz=np.kron(town.astype(np.uint8),np.ones((50,50),np.uint8))>0; r=np.random.default_rng(1); tr_=np.flatnonzero((blk==0)&tz); tr_=r.choice(tr_,600000,replace=False); te=(blk==1)&tz; ti=np.flatnonzero(te); ts=r.choice(ti,2000000,replace=False); y=T.ravel()
def ent(p,t): p=np.clip(p,1e-6,1-1e-6); return -(t*np.log2(p)+(1-t)*np.log2(1-p)).mean()
say('ready; built share',T[te].mean()); res={}
def stack(fs,idx): return np.stack([f.ravel()[idx] for f in fs],-1)
base=np.clip(den.ravel()[ts],1e-4,1-1e-4); e0=ent(base,y[ts]); print('bits for each 2 m spot: knowing only the floor in 100 m',round(e0,3))
for name,fs in (('floor of 1891 in 100 m and distance to streets',[F[0],F[1],F[6]]),('and all of todays map',F),('and which of todays houses stood',F+G)):
    c=HGB(max_iter=150,max_leaf_nodes=63,learning_rate=.12,min_samples_leaf=200).fit(stack(fs,tr_),y[tr_]); p=c.predict_proba(stack(fs,ts))[:,1]; e=ent(p,y[ts]); best=(0,)
    for th in np.arange(.2,.65,.05): P=p>th; i=(P&(y[ts]>0)).sum(); u=(P|(y[ts]>0)).sum(); best=max(best,(i/u,round(float(th),2)))
    res[name]=dict(bits=float(e),saved=float(1-e/e0),overlap=float(best[0])); say(f'{name:55s} bits {e:.3f} saved {100*(1-e/e0):.1f}%  best overlap {best[0]:.3f} at {best[1]}')
res['floor only']=dict(bits=float(e0)); json.dump(res,open('/home/user/lab/exp/best_law.json','w'),indent=1)
