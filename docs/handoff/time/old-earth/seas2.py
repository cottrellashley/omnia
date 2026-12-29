exec(open('/home/user/scratch/drift/shapes.py').read())
import sys
from multiprocessing import Pool
D3=ndimage.generate_binary_structure(2,2)
Z=np.load('/home/user/scratch/drift/heights.npz'); AGES=Z['ages'].tolist(); HT=Z['H']; NOW=Z['now']
KEYS=[*range(540,9,-10)]
SHELF=-400.0
BAND=9 # cells of 12 km
BARE=[3300,2500,1800,1300,1000,700,560]
SIMPLE,LEAST=float(sys.argv[1]) if len(sys.argv)>1 else 20.0, float(sys.argv[2]) if len(sys.argv)>2 else 12000.0
def full(age):
    h=HT[AGES.index(age)].astype(np.float32); return np.where(np.isnan(h),NOW,h)
def bil(r,v):
    H,W=r.shape; x=(np.degrees(np.arctan2(v[...,1],v[...,0]))+180)*W/360-.5; y=(90-np.degrees(np.arcsin(np.clip(v[...,2],-1,1))))*H/180-.5
    y0=np.clip(np.floor(y).astype(int),0,H-2); fy=np.clip(y-y0,0,1); x0=np.floor(x).astype(int); fx=x-x0; x1=(x0+1)%W; x0=x0%W
    return (r[y0,x0]*(1-fx)+r[y0,x1]*fx)*(1-fy)+(r[y0+1,x0]*(1-fx)+r[y0+1,x1]*fx)*fy
def rings(p,x,m,simple=SIMPLE,least=LEAST,sigma=1.0):
    if not m.any(): return []
    return [lonlats(p,q.exterior.coords[:-1],1 if simple>=15 else 2) for q in outlines(m,p,x,x,simple,least,sigma)]
OLD=[3600,2600,1800,1300,1000,700,560,440,360,240,100,0]
def one(a):
    j,g=G[a]; p,x,own,fr,land=grid_of(a)
    X,Y=np.meshgrid(x,x); v=p.out(np.stack([X,Y],-1)); ok=np.hypot(X,Y)<2*KM*0.999
    # the grid reaches as far as its land does and 2 degrees more; edges of the crust may reach further, up to 5 more
    now=bil(NOW,v); shelf=(now>=SHELF)&ok
    near=ndimage.binary_dilation(own,D3,iterations=2)
    edges=[]
    for e in OLD:
        m=own&shelf&(fr>=e); wide=m|(ndimage.binary_dilation(m,D3,iterations=2)&shelf&~own)
        edges.append(rings(p,x,wide,30.0,20000.0,1.5))
    # Each piece of land reaches a little under its neighbours of today, so that no slit opens where the two part a little.
    def band(t,sea=None):
        mine=own&land&(fr>=t)
        b=ndimage.binary_dilation(mine,D3,iterations=BAND)&~own&land
        if sea is not None: b=b&~sea
        return b|(ndimage.binary_dilation(b,D3,iterations=3)&mine) if b.any() else b
    wide_near=ndimage.binary_dilation(own,D3,iterations=BAND)
    wet=[]; dry=[]
    for t in KEYS:
        h=bil(full(t),v); sea=(h<0)&ok
        f=own&land&sea&(fr>=t); f=ndimage.binary_opening(f,D3,iterations=1)
        w=f|(ndimage.binary_dilation(f,D3,iterations=4)&(sea|~land)&near)|(ndimage.binary_dilation(f,D3,iterations=BAND)&sea&land&wide_near)
        d=own&~land&~sea&shelf&(fr>=t); d=ndimage.binary_opening(d,D3,iterations=1)
        u=d|(ndimage.binary_dilation(d,D3,iterations=4)&(land|~sea)&near)|band(t,sea)
        wet.append(rings(p,x,w)); dry.append(rings(p,x,u))
    bare=[rings(p,x,band(t)) for t in BARE]
    return dict(anchor=int(use[j]),edges=edges,wet=wet,dry=dry,bare=bare,last=[rings(p,x,band(0))])
if __name__=='__main__':
    t0=time.time(); res0=pickle.load(open('/home/user/scratch/drift/res.pkl','rb')); at={r['anchor'] for r in res0 if r}
    with Pool(4) as pool: got=[r for r in pool.map(one,range(len(G)),chunksize=1) if r and r['anchor'] in at]
    pickle.dump(dict(keys=KEYS,old=OLD,bare=BARE,res=got),open('/home/user/scratch/drift/seas.pkl','wb'))
    n=lambda k:sum(len(o) for r in got for ks in r[k] for o in ks)
    print('took',round(time.time()-t0,1),'plates',len(got),'points: edges',n('edges'),'wet',n('wet'),'dry',n('dry'),'bare',n('bare'))
    for k in ('wet','dry'): print(k,'outlines a key',[sum(len(r[k][i]) for r in got) for i in range(0,len(KEYS),6)],'plates a key',[sum(bool(r[k][i]) for r in got) for i in range(0,len(KEYS),6)])
