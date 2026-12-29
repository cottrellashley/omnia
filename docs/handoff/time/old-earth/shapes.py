exec(open('/home/user/scratch/drift/prev.py').read())
import contourpy, pickle, time
from scipy import ndimage
from shapely.geometry import LineString, box
from shapely.ops import split
z=np.load('/home/user/scratch/drift/raster.npz'); GR,FR,LAND=z['GR'],z['FR'],z['LAND']
G=pickle.load(open('/home/user/scratch/drift/G.pkl','rb'))['G']
KM=6371.0; STEP_KM=12.0
OLDEST=[3600,2600,1800,1300,1000,700,560,440,360,240,100,0]   # what is at least so old
def look(raster,v):
    H,W=raster.shape
    lon=np.degrees(np.arctan2(v[...,1],v[...,0])); lat=np.degrees(np.arcsin(np.clip(v[...,2],-1,1)))
    return raster[np.clip(((90-lat)*H/180).astype(int),0,H-1),((lon+180)*W/360).astype(int)%W]
class Plane:
    """Equal areas round a middle, in km."""
    def __init__(s,c):
        s.c=c/np.linalg.norm(c); e=np.cross([0,0,1.0],s.c); 
        if np.linalg.norm(e)<1e-3: e=np.array([1.0,0,0])
        s.e=e/np.linalg.norm(e); s.n=np.cross(s.c,s.e)
    def out(s,xy):
        xy=np.asarray(xy,float)/KM; r=np.hypot(xy[...,0],xy[...,1]); a=2*np.arcsin(np.clip(r/2,0,1))
        k=np.where(r>1e-12,np.sin(a)/np.maximum(r,1e-12),1.0)
        return (k*xy[...,0])[...,None]*s.e+(k*xy[...,1])[...,None]*s.n+np.cos(a)[...,None]*s.c
    def into(s,v):
        k=np.sqrt(2/np.maximum(1+v@s.c,1e-9)); return KM*np.stack([k*(v@s.e),k*(v@s.n)],-1)
Hh,Ww=GR.shape
lat=np.radians(90-(np.arange(Hh)+.5)*180/Hh); lon=np.radians((np.arange(Ww)+.5)*360/Ww-180)
VX=np.stack([np.cos(lat)[:,None]*np.cos(lon)[None],np.cos(lat)[:,None]*np.sin(lon)[None],np.repeat(np.sin(lat)[:,None],Ww,1)],-1).astype(np.float32)
CA=np.cos(lat)[:,None].astype(np.float32)
L1=LAND[::2,::2]
def outlines(mask,plane,x,y,simple,least,sigma=0.8):
    f=ndimage.gaussian_filter(mask.astype(np.float32),sigma)
    gen=contourpy.contour_generator(x,y,f,fill_type='OuterOffset')
    pts,offs=gen.filled(0.5,9.0); out=[]
    for p,o in zip(pts,offs):
        rings=[p[o[i]:o[i+1]] for i in range(len(o)-1)]
        poly=Polygon(rings[0],[r for r in rings[1:] if abs(Polygon(r).area)>4*least])
        poly=poly.simplify(simple)
        if not poly.is_valid: poly=poly.buffer(0)
        for one in (poly.geoms if hasattr(poly,'geoms') else [poly]):
            if one.is_empty or one.area<least: continue
            todo=[one]
            while todo:
                q=todo.pop()
                if not q.interiors: 
                    if q.area>=least/4: out.append(q)
                    continue
                c=q.interiors[0].centroid; a,b,c2,d2=q.bounds
                line=LineString([(c.x,b-1),(c.x,d2+1)])
                todo+=[g for g in split(q,line).geoms if isinstance(g,Polygon)]
    return out
def lonlats(plane,ring,digits=2):
    ll=np.round(lonlat(plane.out(np.asarray(ring))),digits); res=[]
    for a,b in ll.tolist():
        a=-180.0 if a>=180 else a
        if not res or res[-1]!=[a,b]: res.append([a+0.0,b+0.0])
    while len(res)>1 and res[0]==res[-1]: res.pop()
    return res
def grid_of(a):
    own=(GR==a)&L1
    w=(own*CA)[...,None]; c=(VX*w).sum((0,1)); p=Plane(c.astype(float))
    far=np.degrees(np.arccos(np.clip((VX[own]@p.c.astype(np.float32)),-1,1))).max()
    R=2*KM*np.sin(np.radians(min(far+2,170))/2); n=int(np.ceil(R/STEP_KM)); x=np.arange(-n,n+1)*STEP_KM
    X,Y=np.meshgrid(x,x); XY=np.stack([X,Y],-1); r=np.hypot(X,Y)
    v=p.out(XY); ok=r<2*KM*0.999
    return p,x,(look(GR,v)==a)&ok,look(FR,v),look(LAND,v)&ok
