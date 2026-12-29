"""How high each spot of today's land and shelves lay in older ages, every 5 million years: out of the maps of Scotese and Wright.
Writes heights.npz: H[age][row][col] in metres on a grid of 0.2 degrees of today, NaN where the maps have no crust."""
import sys, re, time, glob
import numpy as np, h5py, pygplates
from PIL import Image, ImageDraw
from concurrent.futures import ProcessPoolExecutor
DEM='/home/user/dl/dem6x/*/*.nc'; MODEL='/home/user/dl/modelx/'
W,H=1800,900
lat=90-(np.arange(H)+.5)*180/H; lon=(np.arange(W)+.5)*360/W-180
CL,SL=np.cos(np.radians(lat)),np.sin(np.radians(lat)); C,S_=np.cos(np.radians(lon)),np.sin(np.radians(lon))
XYZ=np.stack([CL[:,None]*C[None],CL[:,None]*S_[None],np.repeat(SL[:,None],W,1)],-1)
def raster():
    """Which plate of theirs each spot is on, and since when."""
    fc=pygplates.FeatureCollection(MODEL+'PALEOMAP_PlatePolygons.gpml'); items=[]
    for f in fc:
        begin,end=f.get_valid_time(); pid=f.get_reconstruction_plate_id()
        for g in f.get_all_geometries():
            ll=g.to_lat_lon_array()
            if len(ll)>3: items.append((pid,min(begin,5000.0),ll[:,::-1],f.get_feature_type().get_name()))
    print(len(items),'polygons',set(i[3] for i in items))
    im=Image.new('I',(W*2,H*2),0); dr=ImageDraw.Draw(im); w,h=W*2,H*2
    def size(r): return np.ptp(r[:,1])*np.ptp(np.unwrap(np.radians(r[:,0])))
    for n,(pid,since,r,_) in sorted(enumerate(items),key=lambda t:-size(t[1][2])):
        lo=np.degrees(np.unwrap(np.radians(r[:,0]))); la=r[:,1]; pts=list(zip(lo,la))
        back=((r[0,0]-r[-1,0]+180)%360-180)
        if abs(lo[-1]+back-lo[0])>180:
            pole=-90 if la.mean()<0 else 90; s=np.sign(lo[-1]-lo[0])*360
            pts=pts+[(pts[0][0]+s,la[0]),(pts[0][0]+s,pole),(lo[0],pole)]
        for off in (-720,-360,0,360,720):
            q=[((x+off+180)*w/360,(90-y)*h/180) for x,y in pts]
            if max(a for a,_ in q)<0 or min(a for a,_ in q)>w: continue
            dr.polygon(q,fill=n+1)
    lab=np.array(im)[::2,::2]
    pid=np.array([0]+[i[0] for i in items]); since=np.array([-1]+[i[1] for i in items],float)
    return pid[lab],since[lab],lab>0
def dem(path):
    with h5py.File(path) as f:
        names={k.lower():k for k in f}; la=f[names.get('lat') or names.get('latitude') or names['y']][:]; z=f[names['z']][:].astype(np.float32)
    return z if la[0]<la[-1] else z[::-1]
def one(args):
    age,path,pid,since,on,need=args
    model=pygplates.RotationModel(MODEL+'PALEOMAP_PlateModel.rot'); z=dem(path); n,m=z.shape
    out=np.full((H,W),np.nan,np.float32)
    for p in np.unique(pid[on&need]):
        k=on&need&(pid==p)&(since>=age-2.5)
        if not k.any(): continue
        v=XYZ[k]
        if age:
            pole,a=model.get_rotation(float(age),int(p),0.0).get_euler_pole_and_angle(); u=np.array(pole.to_xyz())
            v=v*np.cos(a)+np.cross(u,v)*np.sin(a)+np.outer(v@u,u)*(1-np.cos(a))
        y=(np.degrees(np.arcsin(np.clip(v[:,2],-1,1)))+90)*(n-1)/180; x=(np.degrees(np.arctan2(v[:,1],v[:,0]))+180)*(m-1)/360
        y0=np.clip(np.floor(y).astype(int),0,n-2); x0=np.clip(np.floor(x).astype(int),0,m-2); fy,fx=y-y0,x-x0
        out[k]=(z[y0,x0]*(1-fx)+z[y0,x0+1]*fx)*(1-fy)+(z[y0+1,x0]*(1-fx)+z[y0+1,x0+1]*fx)*fy
    return age,out
if __name__=='__main__':
    t0=time.time(); pid,since,on=raster(); print('on a plate',on.mean(),'took',time.time()-t0)
    files={int(re.search(r'_(\d+)Ma',p).group(1)):p for p in glob.glob(DEM) if re.search(r'_(\d+)Ma',p)}
    ages=sorted(files); print(len(ages),'ages')
    z0=dem(files[0]); yy=np.round((lat+90)*(z0.shape[0]-1)/180).astype(int); xx=np.round((lon+180)*(z0.shape[1]-1)/360).astype(int)
    now=z0[np.ix_(yy,xx)]; need=now>-3500                  # today's lands, shelves and slopes
    print('looked at',need.mean())
    with ProcessPoolExecutor(8) as pool: got=dict(pool.map(one,[(a,files[a],pid,since,on,need) for a in ages]))
    np.savez_compressed('/home/user/scratch/drift/heights.npz',ages=np.array(ages),H=np.stack([np.clip(got[a],-6000,9000) for a in ages]).astype(np.float16),now=now.astype(np.float32),pid=pid.astype(np.int32),since=since.astype(np.float32))
    print('took',round(time.time()-t0,1))
