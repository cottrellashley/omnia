"""What one building takes, over random groups of rows from the whole Earth."""
import os,sys,time,json; os.environ['NUMBA_NUM_THREADS']='1'; sys.path[:0]=['/home/user/lab/codec','/home/user/lab/tools']
import numpy as np, shapely, pyarrow.parquet as pq, brotli, multiprocessing as mp, pickle, collections
from fit import *; from tiles import *; from facts import *
D='/home/user/lab/data/ov/sample'; LIST=json.load(open(D+'/list.json')); LEVELS=((.1,.1,256),(.25,.25,128),(.5,.5,64),(1.,1.,64),(2.,2.,64)); MOST=4096
WORDS=('subtype','class','roof_shape','facade_color','roof_color'); NUMS=(('height',2),('num_floors',1),('min_height',2),('roof_height',2))
def load(x):
    s,k,p,g,n,bb=x; T=pq.read_table(f'{D}/{s}_{k:03d}.parquet'); G0=shapely.from_wkb(T.column('geometry').to_numpy(zero_copy_only=False)); c=shapely.get_coordinates(G0)
    la=np.median(c[:,1]); o=np.median(c,0); m=np.array([111320*np.cos(np.radians(la)),111132.]); G0=shapely.set_coordinates(G0.copy(),(c-o)*m)
    # what lies far off the rest would only stretch the square
    return T,G0
def words(T): return {w:[None if v is None else str(v) for v in T.column(w).to_pylist()] for w in WORDS}
def prep(x):
    T,G0=load(x); return [shapes(G0,q,t,GA) for q,t,GA in LEVELS[1:4]],{w:collections.Counter(v for v in vs if v) for w,vs in words(T).items()}
def table(T,rank):
    A=np.zeros((len(NUMS)+len(WORDS),T.num_rows),np.int64)
    for i,(c,m) in enumerate(NUMS):
        v=np.array([np.nan if z is None else float(z) for z in T.column(c).to_pylist()]); A[i]=np.where(np.isnan(v),0,np.clip(np.rint(v*m),0,4000)+1)
    A[1]=np.where(A[0]>0,0,A[1])
    for i,(w,vs) in enumerate(words(T).items()): r=rank[w]; A[len(NUMS)+i]=[0 if v is None else r.get(v,len(r)+1) for v in vs]
    return A
NM=np.array([1]*len(NUMS)+[0]*len(WORDS))
def outlines(G0,own_q=.1):
    """The way of the other thread: steps of 0.1 m, differences, brotli, in squares of 1 km."""
    sys.path.insert(0,'/mnt/project-files/real-earth/cook'); 
    g=shapely.simplify(shapely.force_2d(G0),.15); c=shapely.centroid(g); x=np.floor(shapely.get_x(c)/1000).astype(int); y=np.floor(shapely.get_y(c)/1000).astype(int); key=x*100003+y; o=np.argsort(key,kind='stable'); u,st=np.unique(key[o],return_index=True); tot=0
    for w in np.split(o,st[1:]):
        h=g[w]; b=shapely.bounds(h); mx=np.clip((b[:,0]-b[:,0].min())*4,0,65535).astype(np.uint64); my=np.clip((b[:,1]-b[:,1].min())*4,0,65535).astype(np.uint64); r=np.zeros(len(h),np.uint64)
        for k in range(16): r|=((mx>>np.uint64(k))&np.uint64(1))<<np.uint64(2*k); r|=((my>>np.uint64(k))&np.uint64(1))<<np.uint64(2*k+1)
        h=h[np.argsort(r)]; b=shapely.bounds(h); rg,own=shapely.get_rings(shapely.get_parts(h),return_index=True); xy,k=shapely.get_coordinates(rg,return_index=True); v=np.rint((xy)/.1).astype(np.int64); last=np.r_[k[1:]!=k[:-1],True]; v,k=v[~last],k[~last]; first=np.r_[True,k[1:]!=k[:-1]]; n=np.bincount(k)
        d=np.diff(v,axis=0,prepend=v[:1]*0); s=np.flatnonzero(first); d[s]=0; four=np.flatnonzero(n==4); f=s[four]; d[f+3]=v[f+3]-(v[f]+v[f+2]-v[f+1]); do=np.diff(v[s],axis=0,prepend=v[s][:1])
        for a in (n,do.ravel(),d[~first].T.ravel()): tot+=len(brotli.compress(varint(zig(a)),quality=9))
        tot+=8
    return tot
def zig(v): v=np.asarray(v,np.int64); return ((v<<1)^(v>>63)).astype(np.uint64)
def varint(u):
    u=np.asarray(u,np.uint64); n=np.ones(len(u),int)
    for k in range(1,5): n+=(u>>np.uint64(7*k))>0
    e=np.concatenate([[0],np.cumsum(n)]); b=np.zeros(e[-1],np.uint8)
    for k in range(5):
        m=n>k; b[e[:-1][m]+k]=((u[m]>>np.uint64(7*k))&np.uint64(127)).astype(np.uint8)|np.where(n[m]>k+1,128,0).astype(np.uint8)
    return b.tobytes()
def record(s,idx,ix,iy,order):
    """The eight bytes of the brief for things that a box holds: steps of 0.25 m here, in squares, then brotli. Field by field, which packs better than record by record."""
    i=idx[order]; box=s['kind'][i]==0; f=[ix[order]&0xFFFF,iy[order]&0xFFFF,np.minimum(255,s['w'][i]),np.minimum(255,s['h'][i]),s['ang'][i]]
    b=b''.join([f[0].astype('<u2').tobytes(),f[1].astype('<u2').tobytes()]+[z.astype(np.uint8).tobytes() for z in f[2:]]); return len(brotli.compress(b,quality=9)),box.mean()
def measure(a):
    x,prior,rank=a; t0=time.time(); T,G0=load(x); nb=T.num_rows; R=dict(k=x[1],n=nb,box=x[5],known=float(np.mean([v is not None for v in T.column('height').to_pylist()])),corners=float((shapely.get_num_coordinates(G0)-1).mean())); R['differences 0.1 m']=outlines(G0)/nb
    for li,(q,tau,GA) in enumerate(LEVELS):
        s=shapes(G0,q,tau,GA); tl=cut(s['X'],s['Y'],q,MOST); tot=0; fr=0; pos=0; rec=0; ft=0; key=f'{q}'
        pr=prior.get(key); A=table(T,rank) if q==.5 else None
        for idx,ix,iy,K in tl:
            if pr is not None:
                b,mid,order=encode(s,idx,ix,iy,K,GA,fresh(pr)); tot+=len(b)+8; pos+=mid
            b0,m0,order=encode(s,idx,ix,iy,K,GA,fresh()); fr+=len(b0)+8
            if q==.25: rec+=record(s,idx,ix,iy,order)[0]+8
            if A is not None:
                first=np.r_[True,np.diff(s['own'][idx[order]])!=0]&(s['hole'][idx[order]]==0); jj=idx[order][first]; B=A[:,s['own'][jj]].copy(); P,N=[z.copy() for z in prior['facts']]; S=np.zeros(8,np.int64); S[LIM]=255; buf=np.zeros(len(jj)*40+64,np.uint8); start(S,buf,0); known(S,buf,P,N,len(jj),ix[order][first],iy[order][first],B,NM); ft+=finish(S,buf)
        R[key]=dict(alone=fr/nb,taught=tot/nb if pr is not None else None,places=pos/nb,kinds=[float((s['kind']==z).mean()) for z in range(3)],iou=float(s['iou'].mean()),iou90=float((s['iou']>=.9).mean()),iou80=float((s['iou']>=.8).mean()),shift=float(s['err'].mean()),tiles=len(tl))
        if q==.25: R['eight bytes and brotli']=rec/nb
        if A is not None: R['facts']=ft/nb
    R['s']=time.time()-t0; return R
if __name__=='__main__':
    t0=time.time(); a=[x for x in LIST if x[0]=='a']; b=[x for x in LIST if x[0]=='b']
    with mp.Pool(4) as pool:
        pf='/home/user/lab/codec/prior.pkl'
        prior={}; cnt={w:collections.Counter() for w in WORDS}; PN=[fresh() for _ in range(3)]; TT=[]
        for x,(sh,cw) in zip(a,pool.imap(prep,a)):
            for w in WORDS: cnt[w]+=cw[w]
            for li,(q,tau,GA) in enumerate(LEVELS[1:4]):
                s=sh[li]
                for idx,ix,iy,K in cut(s['X'],s['Y'],q,MOST): encode(s,idx,ix,iy,K,GA,PN[li])
        rank={w:{v:i+1 for i,(v,_) in enumerate(cnt[w].most_common())} for w in WORDS}
        cap=lambda pn,m=40: (pn[0].copy(),np.minimum(pn[1],m))
        for li,(q,_,_) in enumerate(LEVELS[1:4]): prior[f'{q}']=cap(PN[li])
        # the facts, on the same places
        P,N=np.full(NF,32768,np.int64),np.zeros(NF,np.int64)
        for x in a[:24]:
            T,G0=load(x); A=table(T,rank); c=shapely.get_coordinates(shapely.point_on_surface(G0)); o=np.lexsort((c[:,0],np.floor(c[:,1]/200))); S=np.zeros(8,np.int64); S[LIM]=255; buf=np.zeros(len(o)*40+64,np.uint8); start(S,buf,0); known(S,buf,P,N,len(o),np.rint(c[o,0]*2).astype(np.int64),np.rint(c[o,1]*2).astype(np.int64),A[:,o].copy(),NM)
        prior['facts']=cap((P,N)); pickle.dump((prior,rank),open(pf,'wb')); print('taught on',len(a),'groups',round(time.time()-t0),'s; distinct words',{w:len(r) for w,r in rank.items()},flush=True)
        out=[]
        for r in pool.imap_unordered(measure,[(x,prior,rank) for x in b]): out.append(r)
    json.dump(out,open('/home/user/lab/codec/world.json','w')); print('measured',len(out),'groups',sum(r['n'] for r in out),'buildings',round(time.time()-t0),'s')
