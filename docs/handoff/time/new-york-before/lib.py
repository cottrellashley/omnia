# lib.py : shared helpers that turn grids into recipes. A grid is 40 km wide, its first row in the north.
import json, numpy as np, shapely
from scipy import ndimage as nd
from skimage import measure
HALF,CELL=20000,20
N=2*HALF//CELL
xs=(np.arange(N)+.5)*CELL-HALF; ys=HALF-(np.arange(N)+.5)*CELL
X,Y=np.meshgrid(xs,ys)
CIRCLE=shapely.Point(0,0).buffer(HALF-3,quad_segs=48)
def px(p,size=900): # a place on the 900-pixel sheet, in metres
    return (p[0]*2*HALF/size-HALF,HALF-p[1]*2*HALF/size)
from functools import lru_cache
@lru_cache(None)
def noise(seed,scale,octaves=4,fall=.5,n=N,cell=CELL):
    rng=np.random.default_rng(seed); out=np.zeros((n,n)); a=1; s=scale/cell; total=0
    for _ in range(octaves):
        m=int(np.ceil(n/s))+4; g=rng.standard_normal((m,m)); o=rng.random(2)
        at=(np.arange(n)/s)[:,None],(np.arange(n)/s)[None,:]
        r=np.broadcast_arrays(at[0]+o[0]+1,at[1]+o[1]+1)
        out+=a*nd.map_coordinates(g,r,order=2,mode='reflect'); total+=a*a; a*=fall; s/=2
        if s<1.5: break
    return out/np.sqrt(total)
def line_mask(points,width):
    g=shapely.LineString(smooth(points)).buffer(width/2); return raster(g)
def smooth(points,n=12):
    p=np.asarray(points,float); 
    from scipy.interpolate import CubicSpline
    t=np.r_[0,np.cumsum(np.hypot(*np.diff(p,axis=0).T))**1]; c=CubicSpline(t,p); return c(np.linspace(0,t[-1],n*len(p)))
def raster(geom):
    from rasterio import features, transform
    return features.rasterize([geom],out_shape=(N,N),transform=transform.from_origin(-HALF,HALF,CELL,CELL)).astype(bool)
def polys(mask,soft=1.0,tol=9,least=4000,circle=CIRCLE,cell=CELL,half=HALF):
    """The patches of a grid, as outlines without holes."""
    m=np.pad(mask.astype('f4'),3)
    if soft: m=nd.gaussian_filter(m,soft)
    rings=[]
    for c in measure.find_contours(m,.5):
        if len(c)<4: continue
        r=np.c_[(c[:,1]-3+.5)*cell-half, half-(c[:,0]-3+.5)*cell]; rings.append(shapely.linestrings(r))
    if not rings: return []
    g=shapely.build_area(shapely.geometrycollections(rings))
    g=shapely.intersection(shapely.make_valid(shapely.simplify(g,tol)),circle)
    out=[]
    for p in parts(g):
        if p.area<least: continue
        p=shapely.Polygon(p.exterior,[h for h in p.interiors if shapely.Polygon(h).area>least*.7])
        out+=without_holes(p)
    return [q for q in out if q.area>=least*.5]
def parts(g):
    return [p for p in shapely.get_parts(shapely.get_parts(g) if g.geom_type=='GeometryCollection' else g) if p.geom_type=='Polygon'] if g.geom_type!='GeometryCollection' else [q for p in shapely.get_parts(g) for q in parts(p)]
def without_holes(polygon,lap=2):
    waiting,whole=[polygon],[]
    while waiting:
        piece=waiting.pop(); holes=list(piece.interiors)
        if not holes: whole.append(shapely.Polygon(piece.exterior)); continue
        west,south,east,north=piece.bounds; wide=east-west>north-south
        mid=sorted(holes,key=lambda h:h.bounds[0]+h.bounds[2] if wide else h.bounds[1]+h.bounds[3])[len(holes)//2]
        l,b,r,t=mid.bounds; x,y=(l+r)/2,(b+t)/2
        halves=((west,south,x+lap,north),(x-lap,south,east,north)) if r-l>t-b else ((west,south,east,y+lap),(west,y-lap,east,north))
        for h in halves: waiting+=[p for p in parts(shapely.make_valid(shapely.set_precision(shapely.intersection(piece,shapely.box(*h)),1))) if p.area>50]
    return whole
def corners(p):
    c=np.round(shapely.get_coordinates(p.exterior)[:-1]).astype(int).tolist()
    return [a for i,a in enumerate(c) if a!=c[i-1]]
def rounded(p):
    c=shapely.get_coordinates(p.exterior)[:-1]; n=np.roll(c,-1,0); q=np.empty((2*len(c),2)); q[::2]=.75*c+.25*n; q[1::2]=.25*c+.75*n
    r=shapely.make_valid(shapely.Polygon(q)); return max(parts(r),key=lambda g:g.area)
def along_flow(seed,wide,long,toward):
    """Noise in stripes: so many metres wide, and so many long the way that `toward` says, in degrees from north to east."""
    a=np.radians(toward); u=X*np.cos(a)-Y*np.sin(a); v=X*np.sin(a)+Y*np.cos(a); g=noise(seed,320,3)
    return nd.map_coordinates(g,[(v/long*320/CELL)%N,(u/wide*320/CELL)%N],order=1,mode='wrap')
def cut(ps,side,lap=2,least=300):
    """Large patches in squares, so that no single one has too many corners."""
    out=[]
    for p in ps:
        if len(p.exterior.coords)<160: out.append(p); continue
        west,south,east,north=p.bounds
        for i in range(int(np.floor((west+HALF)/side)),int(np.floor((east+HALF)/side))+1):
            for j in range(int(np.floor((south+HALF)/side)),int(np.floor((north+HALF)/side))+1):
                b=shapely.box(i*side-HALF-lap,j*side-HALF-lap,(i+1)*side-HALF+lap,(j+1)*side-HALF+lap)
                for q in parts(shapely.make_valid(shapely.set_precision(shapely.intersection(p,b),1))):
                    if q.area>least: out+=without_holes(q)
    return out
def shapes(mask,life=None,bends=None,side=None,**how):
    ps=polys(mask,**how) if not isinstance(mask,list) else mask
    if side:
        # what is too large to bend smoothly by itself is made round first, and then cut
        big=[p for p in ps if len(p.exterior.coords)>=160]; ps=[p for p in ps if len(p.exterior.coords)<160]
        return shapes(ps,life,bends)+[{**s} for s in shapes(cut([rounded(p) for p in big],side) if bends else cut(big,side),life)]
    return [{'outline':corners(p),**({'bends':bends} if bends else {}),**({'life':life} if life else {})} for p in ps if len(corners(p))>2]
def whole_circle(half=HALF): return [{'outline':corners(shapely.Point(0,0).buffer(half-3,quad_segs=24))}]
def heights(h,apart,half=HALF,cell=CELL,digits=1):
    """Rows of heights at even steps, out of a grid."""
    n=int(round(2*half/apart)); at=(np.arange(n+1)*apart)/cell-.5
    r=nd.map_coordinates(nd.gaussian_filter(h,apart/cell/2.6),np.meshgrid(at,at,indexing='ij'),order=1,mode='nearest')
    r=np.round(r,digits)
    return {'apart':apart,'rows':[[int(v) if v==int(v) else float(v) for v in row] for row in r.tolist()]}
def write(path,recipes):
    with open(path,'w') as f: f.write('[\n'+',\n'.join(json.dumps(r,separators=(',',':'),ensure_ascii=False) for r in recipes)+'\n]\n')
def count(layers): return {l['name']:(len(l['shapes']),sum(len(s.get('outline',s.get('along',[]))) for s in l['shapes'])) for l in layers}
