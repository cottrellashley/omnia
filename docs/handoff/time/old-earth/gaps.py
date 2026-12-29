"""Land and shallow sea that no piece of crust of today tells: crust that has since been folded into mountains or has gone down.
Writes gaps.pkl: for each key the outlines, as they lay at that date."""
exec(open('/home/user/scratch/drift/shapes.py').read())
import json, re, sys, pygplates
from multiprocessing import Pool
from scipy.spatial import cKDTree
sys.path.insert(0,'/home/user/scratch/drift')
MODEL='/home/user/dl/modelx/'; DEM='/home/user/dl/dem6x/*/*.nc'
Z=np.load('/home/user/scratch/drift/heights.npz'); NOW=Z['now']; PID=Z['pid']; SINCE=Z['since']; AGES=Z['ages'].tolist(); HT=Z['H']
KEYS=[*range(540,9,-10)]
NAMES=eval(re.search(r'NAMES=(\{.*?\})\n',open('/home/user/scratch/drift/write.py').read()).group(1))
TURNS={p['name']:sorted(p['turns'],key=lambda t:t['date']) for p in next(r for r in json.load(open('/home/user/omnia/content/cosmos/drift.json')) if r.get('name')=='land without life')['plates']}
h,w=NOW.shape
la=np.radians(90-(np.arange(h)+.5)*180/h); lo=np.radians((np.arange(w)+.5)*360/w-180)
V=np.stack([np.cos(la)[:,None]*np.cos(lo)[None],np.cos(la)[:,None]*np.sin(lo)[None],np.repeat(np.sin(la)[:,None],w,1)],-1)
OWN=GR[::2,::2]; BORN=FR[::2,::2]
def quat_of(t):
    a=np.radians(t['by'])/2; x,y=np.radians(t['pole']); return np.array([np.cos(y)*np.cos(x)*np.sin(a),np.cos(y)*np.sin(x)*np.sin(a),np.sin(y)*np.sin(a),np.cos(a)])
def rec(name,ma):
    ks=TURNS[name]; d=-ma*1e6
    if d<=ks[0]['date']: return quat_of(ks[0])
    for a,b in zip(ks,ks[1:]):
        if a['date']<=d<=b['date']:
            t=(d-a['date'])/(b['date']-a['date']); p,q=quat_of(a),quat_of(b)
            if p@q<0: q=-q
            r=p+(q-p)*t if p@q>0.9999 else (np.sin((1-t)*np.arccos(p@q))*p+np.sin(t*np.arccos(p@q))*q)/np.sin(np.arccos(p@q))
            return r/np.linalg.norm(r)
def turn(q,v):
    u=q[:3]; t=2*np.cross(u,v); return v+q[3]*t+np.cross(u,t)
def back(q): return np.array([-q[0],-q[1],-q[2],q[3]])
def cell(v,H,W): return np.clip(((np.pi/2-np.arcsin(np.clip(v[...,2],-1,1)))*H/np.pi).astype(int),0,H-1),((np.arctan2(v[...,1],v[...,0])+np.pi)*W/(2*np.pi)).astype(int)%W
Hg,Wg=450,900
lag=np.radians(90-(np.arange(Hg)+.5)*180/Hg); log=np.radians((np.arange(Wg)+.5)*360/Wg-180)
VG=np.stack([np.cos(lag)[:,None]*np.cos(log)[None],np.cos(lag)[:,None]*np.sin(log)[None],np.repeat(np.sin(lag)[:,None],Wg,1)],-1)
res0=pickle.load(open('/home/user/scratch/drift/res.pkl','rb')); AT={r['anchor'] for r in res0 if r}
PLATES=[(a,NAMES[int(use[G[a][0]])]) for a in range(len(G)) if int(use[G[a][0]]) in AT]
CRUST=(NOW>=-400)
import glob, h5py
FILES={int(re.search(r'_(\d+)Ma',p).group(1)):p for p in glob.glob(DEM) if re.search(r'_(\d+)Ma',p)}
def dem(path):
    with h5py.File(path) as f:
        names={k.lower():k for k in f}; la=f[names.get('lat') or names.get('latitude') or names['y']][:]; z=f[names['z']][:].astype(np.float32)
    return z if la[0]<la[-1] else z[::-1]
def sample(z,v):
    n,m=z.shape; y=(np.degrees(np.arcsin(np.clip(v[...,2],-1,1)))+90)*(n-1)/180; x=(np.degrees(np.arctan2(v[...,1],v[...,0]))+180)*(m-1)/360
    y0=np.clip(np.floor(y).astype(int),0,n-2); x0=np.clip(np.floor(x).astype(int),0,m-2); fy,fx=y-y0,x-x0
    return (z[y0,x0]*(1-fx)+z[y0,x0+1]*fx)*(1-fy)+(z[y0+1,x0]*(1-fx)+z[y0+1,x0+1]*fx)*fy
def euler(model,p,ma):
    pole,a=model.get_rotation(float(ma),int(p),0.0).get_euler_pole_and_angle(); u=np.array(pole.to_xyz()); return np.array([*(u*np.sin(a/2)),np.cos(a/2)])
FAR=900/6371; NARROW=600.0
def masks(ma):
    covered=np.zeros((Hg,Wg),bool); there=[]; rows=[]; plate=[]
    for n,(a,name) in enumerate(PLATES):
        k=np.nonzero((OWN==a)&CRUST&(BORN>=ma))
        if not len(k[0]): continue
        v=turn(rec(name,ma),V[k]); i=cell(v,Hg,Wg); covered[i]=True
        there.append(v[::3]); rows.append(np.stack([k[0],k[1]],1)[::3]); plate.append(np.full(len(v[::3]),n))
    there,rows,plate=np.concatenate(there),np.concatenate(rows),np.concatenate(plate)
    covered=ndimage.binary_closing(np.pad(covered,((0,0),(3,3)),mode='wrap'),D3,iterations=1)[:,3:-3]|covered
    model=pygplates.RotationModel(MODEL+'PALEOMAP_PlateModel.rot')
    pids=np.unique(PID[CRUST&(PID>0)]); theirs={int(p):euler(model,p,ma) for p in pids}
    other=np.zeros((Hg,Wg),bool)
    for p in pids:
        k=CRUST&(PID==p)&(SINCE>=ma-2.5)
        if k.any(): other[cell(turn(theirs[int(p)],V[k]),Hg,Wg)]=True
    other=ndimage.binary_closing(np.pad(other,((0,0),(3,3)),mode='wrap'),D3,iterations=1)[:,3:-3]|other
    free=~covered; g=VG[free]; d,i=cKDTree(there).query(g,distance_upper_bound=2*np.sin(FAR/2)); ok=np.isfinite(d)
    height=np.full(len(g),-9999.0); raw=height.copy(); z=dem(FILES[ma]); at=np.nonzero(ok)[0]
    r,c=rows[i[ok]].T; pid=PID[r,c]; pl=plate[i[ok]]
    for n in np.unique(pl):
        q=back(rec(PLATES[n][1],ma))
        for p in np.unique(pid[pl==n]):
            if p<=0: continue
            m=(pl==n)&(pid==p); u=turn(theirs[int(p)],turn(q,g[at[m]])); hh=sample(z,u); raw[at[m]]=hh; hh=np.where(other[cell(u,Hg,Wg)],-9999,hh)
            height[at[m]]=hh
    H=np.full((Hg,Wg),-9999.0); H[free]=height
    # A gap less than 600 km wide between two pieces that have since come together was no ocean, or hardly one. It is land
    # where the crust beside it was, and a shallow sea where that lay under water.
    old=HT[AGES.index(ma)]
    away=np.full(len(g),np.inf); dd,ii=cKDTree(there).query(g); away=2*np.arcsin(np.clip(dd/2,0,1))*6371
    open_sea=g[away>NARROW/2]; da,_=cKDTree(open_sea).query(g); far_from_sea=2*np.arcsin(np.clip(da/2,0,1))*6371>=NARROW/2-20
    # Deep water with no way out to an ocean, at a place where two pieces have since met, was no ocean either.
    shut=pools(covered,H)[free]; far_from_sea=far_from_sea|shut
    r,c=rows[ii].T; n=plate[ii]; today=np.zeros_like(g)
    for k in np.unique(n):
        m=n==k; today[m]=turn(back(rec(PLATES[k][1],ma)),g[m])
    ty,tx=cell(today,h,w); since_met=far_from_sea&(NOW[ty,tx]>=-400)&(shut|(OWN[ty,tx]!=np.array([a for a,_ in PLATES])[n]))
    beside=old[r,c].astype(float); beside=np.where(np.isnan(beside),NOW[r,c],beside)
    height=np.where(far_from_sea&(height<-200)&(raw>-200),raw,height)
    height=np.where(since_met&(height<-200),np.where(beside>0,1.0,-50.0),height)
    # Whatever is left there, is narrow or has no way out, and is crust today, was the last of a sea. While Asia took in
    # India such a rest was up to 400 km wide. Before that an ocean lay between many small lands, and only what is less than
    # 200 km wide counts.
    H[free]=height; half=200 if ma<=70 else 100
    for _ in range(2):
        full=covered|(H>-200); dd,_i=cKDTree(VG[full]).query(g); left=2*np.arcsin(np.clip(dd/2,0,1))*6371
        dw,_i=cKDTree(g[left>half]).query(g); slim=(2*np.arcsin(np.clip(dw/2,0,1))*6371>half*.9)|pools(full,H)[free]
        height=np.where(slim&(NOW[ty,tx]>=-400)&(height<-200),-50.0,height); H[free]=height
    return covered,H
D3=ndimage.generate_binary_structure(2,2)
def pools(covered,H,close=75.0,big=1.0e7):
    """Deep water with no way out to an ocean that is wider than 150 km."""
    deep=~(covered|(H>-200)); px=np.pi*6371/Hg; g=VG[deep]
    d,_=cKDTree(VG[~deep]).query(g); km=2*np.arcsin(np.clip(d/2,0,1))*6371
    wide=np.zeros_like(deep); wide[deep]=km>close
    lab,n=ndimage.label(np.concatenate([wide,wide],1),D3); area=px**2*np.cos(lag)[:,None]*np.ones((1,Wg))
    size=ndimage.sum(np.concatenate([area,area],1),lab,np.arange(n+1)); ocean=np.isin(lab,np.nonzero(size>big)[0])&(lab>0); ocean=ocean[:,:Wg]|ocean[:,Wg:]
    do,_=cKDTree(VG[ocean]).query(g); near=2*np.arcsin(np.clip(do/2,0,1))*6371<=close*2.2
    pool=np.zeros_like(deep); pool[deep]=~near
    return pool
STEP=25.0
def shapes_of(mask,covered,simple,least):
    """Outlines of a mask on the globe, laid a little under the crust beside it."""
    lab,n=ndimage.label(np.concatenate([mask,mask],1),D3); out=[]; seen=np.zeros_like(mask)
    area=(6371*np.pi/Hg)**2*np.cos(lag)[:,None]*np.ones((1,Wg))
    for s in range(1,n+1):
        ys,xs=np.nonzero(lab==s)
        if xs.min()>=Wg or xs.max()-xs.min()>=Wg: continue
        cells=(ys,xs%Wg)
        if seen[cells].any(): continue
        # a piece that crosses the edge of the map shows whole only in the doubled one
        if xs.min()==0 and mask[ys[xs==0],-1].any(): continue
        seen[cells]=True
        if area[cells].sum()<least: continue
        one=np.zeros_like(mask); one[cells]=True
        v=VG[one]; p=Plane((v*area[one][:,None]).sum(0)); far=np.degrees(np.arccos(np.clip(v@p.c,-1,1))).max()+3
        if far>85: far=85
        R=2*6371*np.sin(np.radians(far)/2); k=int(np.ceil(R/STEP)); x=np.arange(-k,k+1)*STEP; X,Y=np.meshgrid(x,x); vv=p.out(np.stack([X,Y],-1))
        i=cell(vv,Hg,Wg); m=one[i]; c=covered[i]
        m=ndimage.binary_opening(m,D3,iterations=1); m=m|(ndimage.binary_dilation(m,D3,iterations=4)&c)
        out+=[lonlats(p,q.exterior.coords[:-1],1) for q in outlines(m,p,x,x,simple,least,1.6)]
    return out
def key(ma):
    covered,H=masks(ma); dry=H>0; wet=(H>-200)&~dry
    dry=ndimage.binary_opening(dry,D3); wet=(wet|(ndimage.binary_dilation(dry,D3,iterations=2)&(H>-9998)&~dry&(H>-1200)))
    return ma,shapes_of(dry,covered,35.0,40000.0),shapes_of(wet,covered|dry,35.0,60000.0),covered,H
if __name__=='__main__':
    t0=time.time(); ages=KEYS if len(sys.argv)<2 else [int(a) for a in sys.argv[1].split(',')]
    with Pool(4) as pool: got=pool.map(key,ages,chunksize=1)
    pickle.dump({ma:dict(dry=d,wet=w) for ma,d,w,_,_ in got},open('/home/user/scratch/drift/gaps.pkl' if len(sys.argv)<2 else '/tmp/gaps-some.pkl','wb'))
    print('took',round(time.time()-t0,1),[(ma,len(d),sum(map(len,d)),len(w),sum(map(len,w))) for ma,d,w,_,_ in got])
    if len(sys.argv)>2:
        from PIL import Image, ImageDraw
        tiles=[]
        for ma,d,wt,c,H in got:
            im=np.zeros((Hg,Wg,3),np.uint8)+np.array([20,40,90],np.uint8); im[c]=(150,130,90); im[(H>-200)&(H<=0)]=(60,150,170); im[H>0]=(230,120,60)
            I=Image.fromarray(im); dr=ImageDraw.Draw(I)
            for col,os in (((255,255,0),d),((0,255,255),wt)):
                for o in os:
                    pts=[((a+180)*Wg/360,(90-b)*Hg/180) for a,b in o]
                    for s,e in zip(pts,pts[1:]+pts[:1]):
                        if abs(s[0]-e[0])<Wg/2: dr.line([s,e],fill=col)
            dr.text((5,5),f'{ma}',fill=(255,255,255)); tiles.append(I)
        cols=2; rowsn=(len(tiles)+1)//2; S=Image.new('RGB',(cols*Wg,rowsn*Hg))
        for n,t in enumerate(tiles): S.paste(t,((n%cols)*Wg,(n//cols)*Hg))
        S.save(sys.argv[2])
