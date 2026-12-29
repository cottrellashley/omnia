# A town's land through time: can a general rule, taught on other sheets, say where the houses came?
import os,sys,json,time; sys.path.insert(0,'/home/user/lab/exp')
import numpy as np, cv2, shapely, pyarrow.parquet as pq
from numba import njit
from pyproj import Transformer
from ladder_lib import paint
t0=time.time(); D='/home/user/lab/data/'; q=10; tr=Transformer.from_crs(4326,25832,always_xy=True); inv=Transformer.from_crs(25832,4326,always_xy=True); say=lambda *a: print(*a,f'[{time.time()-t0:.0f}s]',flush=True)
YEARS={'3821':[1974,2002,2012,2023],'3822':[1975,2005,2023],'3921':[1973,2002,2017,2023],'3922':[1898,1974,1982,1996,2005,2017]}
def sheet(s):
    row,col=int(s[:2]),int(s[2:]); s0=52.0+(39-row)*.1; w0=9+1/3+(col-22)/6; c=np.array([tr.transform(a,b) for a,b in ((w0,s0),(w0+1/6,s0),(w0,s0+.1),(w0+1/6,s0+.1))])+np.array([-75.,-155.]); x0=c[:,0].min(); y1=c[:,1].max()  # the sheets are cut on the old German datum
    # the square that lies inside the leaning sheet
    X0=np.ceil((max(c[0,0],c[2,0])+30)/q)*q; X1=np.floor((min(c[1,0],c[3,0])-30)/q)*q; Y0=np.ceil((max(c[0,1],c[1,1])+30)/q)*q; Y1=np.floor((min(c[2,1],c[3,1])-30)/q)*q; w=int((X1-X0)/q); h=int((Y1-Y0)/q); L={}
    for y in YEARS[s]:
        M=np.load(f'{D}hameln/{s}_{y}.npy',mmap_mode='r'); a=int(round(X0-x0)); b=int(round(y1-Y1)); m=np.asarray(M[b:b+h*q,a:a+w*q]); hh=m.shape[0]//q; ww=m.shape[1]//q; m=m[:hh*q,:ww*q]; k=np.stack([(m==v).reshape(hh,q,ww,q).sum((1,3)) for v in range(6)],-1); L[y]=k.argmax(-1).astype(np.uint8)
    return L,(X0,Y1-hh*q,X0+ww*q,Y1)
dem=np.load(D+'dem/hameln.npz'); DB=dem['box']; DZ=dem['z']
def height(box,h,w):
    xs=box[0]+(np.arange(w)+.5)*q; ys=box[3]-(np.arange(h)+.5)*q; X,Y=np.meshgrid(xs,ys); lo,la=inv.transform(X,Y); u=(lo-DB[0])/(DB[2]-DB[0])*DZ.shape[1]-.5; v=(DB[3]-la)/(DB[3]-DB[1])*DZ.shape[0]-.5; return cv2.remap(DZ,u.astype(np.float32),v.astype(np.float32),cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)
R=[]
for n in ('hameln','hamelnwest'):
    T=pq.read_table(f'{D}{n}/segment.parquet',columns=['geometry','subtype','class']); g=shapely.from_wkb(T.column('geometry').to_numpy(zero_copy_only=False)); xy=shapely.get_coordinates(g); a,b=tr.transform(xy[:,0],xy[:,1]); R.append((shapely.set_coordinates(shapely.force_2d(g),np.stack([a,b],-1)),np.array([c or '' for c in T.column('class').to_pylist()]),np.array([c or '' for c in T.column('subtype').to_pylist()])))
RG,RC,RS=[np.concatenate([r[i] for r in R]) for i in range(3)]
def dist(m,top=2000): return np.minimum(cv2.distanceTransform((m==0).astype(np.uint8),cv2.DIST_L2,5)*q,top)
def feats(L,box):
    """What a rule may look at: the land at the first date, the ground, and the main roads, which are old."""
    h,w=L.shape; S=(L==3).astype(np.float32); z=height(box,h,w); gy,gx=np.gradient(cv2.GaussianBlur(z,(5,5),0),q); slope=np.hypot(gx,gy); low=z-cv2.erode(z,np.ones((61,61),np.uint8)); bf=lambda k: cv2.blur(S,(k,k))
    main=np.isin(RC,('primary','secondary','tertiary','trunk')); rd=paint(shapely.buffer(RG[main],8,quad_segs=1),box,q); rl=paint(shapely.buffer(RG[RS=='rail'],8,quad_segs=1),box,q)
    return np.stack([np.log1p(dist(S)/20),bf(11),bf(31),bf(101),np.log1p(dist(rd)/50),np.log1p(dist(rl)/100),slope*10,np.minimum(low,80)/20,(L==1).astype(np.float32),cv2.blur((L==1).astype(np.float32),(21,21)),np.log1p(dist(L==4)/50)],-1)
NAMES=['way to the next house','built within 110 m','within 310 m','within 1 km','way to a main road','way to a railway','slope','height over the valley','wood','wood near by','way to water']
SH={s:sheet(s) for s in YEARS}; say('sheets',{s:SH[s][0][YEARS[s][0]].shape for s in SH})
from sklearn.linear_model import LogisticRegression as LR
from sklearn.ensemble import HistGradientBoostingClassifier as HGB
from sklearn.metrics import roc_auc_score
def pair(s,a,b):
    L,box=SH[s]; A,B=L[a],L[b]; m=(A!=3)&(A!=4)&(A!=5)&(B!=5); return feats(A,box)[m],(B[m]==3).astype(int),m
X=[];Y=[]
for s,a,b in (('3821',1974,2002),('3821',1974,2012),('3822',1975,2005),('3921',1973,2002),('3921',1973,2017)): x,y,_=pair(s,a,b); X.append(x); Y.append(y); print('taught on',s,a,b,'share that became houses',round(y.mean(),4))
X=np.concatenate(X);Y=np.concatenate(Y); mu,sd=X.mean(0),X.std(0); lin=LR(C=1.,max_iter=300).fit((X-mu)/sd,Y); free=HGB(max_iter=200,max_leaf_nodes=31,learning_rate=.08,min_samples_leaf=200).fit(X,Y); say('rule with',X.shape[1]+1,'numbers:',{n:round(float(c),2) for n,c in zip(NAMES,lin.coef_[0])})
def merit(sc,y,n):
    k=np.argsort(-sc,kind='stable')[:n]; hit=y[k].sum(); return hit/(n+y.sum()-hit)
def bits(p,y): p=np.clip(p,1e-6,1-1e-6); return -(y*np.log2(p)+(1-y)*np.log2(1-p)).sum()
OUT=[]; r=np.random.default_rng(3)
for a,b in ((1974,2005),(1974,2017),(1898,1974)):
    x,y,m=pair('3922',a,b); n=int(y.sum()); e0=bits(np.full(len(y),y.mean()),y); row=dict(first=a,last=b,share=float(y.mean()))
    near_=-x[:,0]; pl=lin.predict_proba((x-mu)/sd)[:,1]; pf=free.predict_proba(x)[:,1]
    def fitted(p):
        # the amount is known: shift the odds so that the sum is right
        l=np.log(np.clip(p,1e-9,1-1e-9)/(1-np.clip(p,1e-9,1-1e-9))); lo,hi=-20,20
        for _ in range(50):
            mid=(lo+hi)/2; v=1/(1+np.exp(-(l+mid))); lo,hi=(mid,hi) if v.sum()<n else (lo,mid)
        return v
    for nm,sc,p in (('by chance',r.random(len(y)),None),('next to houses first',near_+r.random(len(y))*1e-3,None),('rule of 12 numbers',pl,fitted(pl)),('free rule',pf,fitted(pf))):
        row[nm]=dict(merit=float(merit(sc,y,n)),auc=float(roc_auc_score(y,sc)),saved=None if p is None else float(1-bits(p,y)/e0))
    OUT.append(row); print(a,b,'became houses',round(100*y.mean(),2),'%',{k:{i:round(j,3) for i,j in v.items() if j is not None} for k,v in row.items() if isinstance(v,dict)})
json.dump(OUT,open('/home/user/lab/exp/hameln_forecast.json','w'),indent=1); np.savez_compressed('/home/user/lab/data/hameln/s3922.npz',**{str(y):SH['3922'][0][y] for y in YEARS['3922']},box=np.array(SH['3922'][1]),p=free.predict_proba(feats(SH['3922'][0][1898],SH['3922'][1]).reshape(-1,X.shape[1]))[:,1].reshape(SH['3922'][0][1898].shape),pl=lin.predict_proba((feats(SH['3922'][0][1898],SH['3922'][1]).reshape(-1,X.shape[1])-mu)/sd)[:,1].reshape(SH['3922'][0][1898].shape)); say('done')
