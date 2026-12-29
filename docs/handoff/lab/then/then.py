"""
The ground round New York from above as it may have looked on some dates, out of the pictures of today: then.py <level> [year …]

What is town today and was not yet one is drawn anew as fields or as woods. Land that people made goes back to water, with a
shore of its own. Inside the five boroughs and Hudson County the years are those that the function worked out. Around them they
come from a short list of old towns, and from a rule for how the land was cleared from the coast inward.
"""
import json, sys, time
import cv2, numpy as np, pyproj
import sheets as q
cv2.setNumThreads(2)
D='/home/user/lab/past-pictures/'; A='/home/user/lab/region/answer8/'; F='/home/user/lab/region/facts5/'
YEARS=[1625,1720,1790,1845,1885,1925]
RECT={6:(39,58,8,6),7:(83,121,8,6),8:(170,244,8,6),9:(343,491,8,6),10:(690,984,8,7),11:(1384,1971,9,9)}
flat=pyproj.Transformer.from_crs('EPSG:4326','+proj=aeqd +lat_0=40.6842 +lon_0=-73.9986 +datum=WGS84',always_xy=True)
def rand(ix,iy,k):
    h=(ix.astype(np.int64)*73856093^iy.astype(np.int64)*19349663^(k*83492791))&0xffffffff
    h=(h^(h>>15))*2246822519&0xffffffff; h=(h^(h>>13))*3266489917&0xffffffff; return ((h^(h>>16))&0xffffff).astype(np.float32)/0x1000000
def noise(x,y,size,k):
    """Smooth noise from 0 to 1 that lies fast on the ground, with humps of about a size in metres."""
    u,v=x/size,y/size; i,j=np.floor(u).astype(np.int32),np.floor(v).astype(np.int32); a,b=(u-i).astype(np.float32),(v-j).astype(np.float32); a,b=a*a*(3-2*a),b*b*(3-2*b)
    r=lambda di,dj: rand(i+di,j+dj,k)
    return (r(0,0)*(1-a)+r(1,0)*a)*(1-b)+(r(0,1)*(1-a)+r(1,1)*a)*b
def smooth(v,lo,hi):
    t=np.clip((v-lo)/(hi-lo),0,1); return t*t*(3-2*t)
class Level:
    def __init__(self,level):
        self.level=level; self.px=np.pi*6371000/2/256/2**level; s=q.S[(level,3)]; x,y,w,h=RECT[level]; self.rect=RECT[level]
        X0,Y0=(x-s['x'])*256,(s['y']+s['up']-y-h)*256; self.slice=(slice(Y0,Y0+h*256+8),slice(X0,X0+w*256+8)); self.half=(slice(Y0//2,Y0//2+h*128+4),slice(X0//2,X0//2+w*128+4))
        self.today=np.array(q.colour(level)[self.slice]); self.lay=np.array(q.ground(level)[self.half]); H,W=self.today.shape[:2]; self.H,self.W=H,W
        # where every pixel lies, from every 16th
        c,r=np.arange(0,W+16,16),np.arange(0,H+16,16); a=(x+(c+.5-4)/256)/2**level; b=(y+h-(r+.5-4)/256)/2**level; a,b=np.meshgrid(a,b)
        right,top=np.tan((a-.5)*np.pi/2),np.tan((b-.5)*np.pi/2); d=q.M[None,None]+right[...,None]*q.R+top[...,None]*q.U
        lon,lat=np.degrees(np.arctan2(d[...,1],d[...,0])),np.degrees(np.arctan2(d[...,2],np.hypot(d[...,0],d[...,1]))); self.lon,self.lat=lon,lat
        e,n=flat.transform(lon,lat); grid=np.meshgrid(np.arange(W,dtype=np.float32)/16,np.arange(H,dtype=np.float32)/16)
        up=lambda v: cv2.remap(v.astype(np.float32),grid[0],grid[1],cv2.INTER_LINEAR)
        self.x,self.y=up(e),up(n); self.shore=(self.today[...,3].astype(np.float32)-127.5)/8
def field(name,wide,step,L,how=cv2.INTER_LINEAR,west=-22000,south=-22000,none=0):
    a=np.fromfile(A+name,'<f4' if name.endswith('f32') else 'u1').reshape(wide,wide).astype(np.float32); s=max(1,L.px/step)
    if s>1.5 and how==cv2.INTER_LINEAR: a=cv2.GaussianBlur(a,(0,0),.45*s)
    return cv2.remap(a,(L.x-west)/step-.5,(L.y-south)/step-.5,how,borderMode=cv2.BORDER_CONSTANT,borderValue=none)
def rings(L,polys,shift=4):
    m=np.zeros((L.H,L.W),np.uint8); inv=pixels(L)
    for p in polys: cv2.fillPoly(m,[np.round(inv(np.asarray(r,float))*2**shift).astype(np.int32) for r in p],1,shift=shift,lineType=cv2.LINE_8)
    return m
def pixels(L):
    """From metres to pixels, by the best smooth map between the two."""
    ys,xs=np.mgrid[0:L.H:97,0:L.W:97]; e,n=L.x[ys,xs].ravel().astype(float),L.y[ys,xs].ravel().astype(float); k=1e5
    T=lambda e,n: np.stack([np.ones_like(e),e/k,n/k,e*e/k/k,e*n/k/k,n*n/k/k,(e/k)**3,(e/k)**2*n/k,e/k*(n/k)**2,(n/k)**3],1)
    cx=np.linalg.lstsq(T(e,n),np.stack([xs.ravel(),ys.ravel()],1).astype(float),rcond=None)[0]; return lambda p: T(p[:,0],p[:,1])@cx
def parcels(L,size,k):
    """Pieces of ground as people part it: each pixel's nearest seed by the longer side of a turned box. Gives draws of that seed and how near the edge is."""
    s=size*L.px; u,v=(L.x/s).astype(np.float32),(L.y/s).astype(np.float32); i0,j0=np.floor(u).astype(np.int32),np.floor(v).astype(np.int32)
    best=np.full(u.shape,9e9,np.float32); next_=best.copy(); bi=np.zeros(u.shape,np.int32); bj=bi.copy()
    for di in (-1,0,1):
        for dj in (-1,0,1):
            i,j=i0+di,j0+dj; a,b=u-(i+.05+.9*rand(i,j,k)),v-(j+.05+.9*rand(i,j,k+1)); t=.35+1.1*rand(i//6,j//6,k+2)+.15*rand(i,j,k+3); c,s_=np.cos(t),np.sin(t)
            w=.62+.5*rand(i//2,j//2,k+4); d=np.maximum(np.abs(a*c+b*s_)*w,np.abs(b*c-a*s_)/w**.6); nearer=d<best; next_=np.where(nearer,best,np.minimum(next_,d)); best=np.where(nearer,d,best); bi=np.where(nearer,i,bi); bj=np.where(nearer,j,bj)
    return bi,bj,next_-best
def years_of(L):
    """When each pixel became town, when it was cleared, when it was made, and what it is today."""
    c=self_c=L.today[...,:3].astype(np.float32); R,G,B=c[...,0],c[...,1],c[...,2]; lum=.3*R+.55*G+.15*B
    soft=cv2.GaussianBlur(R-G,(0,0),max(.8,60/L.px)); town=smooth(soft,-11,-3)
    land=field('land.u8',1920,25,L,cv2.INTER_NEAREST)>0
    settled=field('settled.f32',1920,25,L); cleared=field('cleared.f32',1920,25,L); made=field('made.f32',4800,10,L,cv2.INTER_NEAREST)
    O=json.load(open(D+'around.json')); far=np.full(R.shape,2030,np.float32); cores=np.full(R.shape,2030,np.float32); wob=.72+.56*noise(L.x,L.y,2600,11)
    for t in O['towns']:
        e,n=flat.transform(t['at'][0],t['at'][1]); d=np.hypot(L.x-e,L.y-n)*wob/1000; ys=[p[0] for p in t['people']]; rs=[np.sqrt(p[1]/t.get('a square km',5200)/np.pi) for p in t['people']]
        when=np.interp(d,[0]+list(np.maximum.accumulate(rs)+np.arange(len(rs))*1e-4),[ys[0]]+ys,right=2030); cores=np.minimum(cores,when)
    deep=cv2.GaussianBlur(town,(0,0),max(1.5,2200/L.px)); grown=1968-62*deep-30*(noise(L.x,L.y,900,5)-.5); roofs=cv2.GaussianBlur((lum>126).astype(np.float32),(0,0),max(1,90/L.px))
    around=np.minimum(cores,np.maximum(grown,1926)); around=np.where((roofs>.4)&(cores>1900),np.maximum(around,1950),around)
    water=(L.shore<0).astype(np.uint8); big=cv2.morphologyEx(water,cv2.MORPH_OPEN,np.ones((3,3),np.uint8)); coast=cv2.distanceTransform(1-big,cv2.DIST_L2,3)*L.px/1000
    lean=np.hypot(*(((L.lay[...,k].astype(np.float32)-128)/127)*np.abs((L.lay[...,k].astype(np.float32)-128)/127) for k in (0,1))); steep=cv2.resize(cv2.GaussianBlur(lean,(0,0),max(1,400/L.px)),(L.W,L.H),interpolation=cv2.INTER_LINEAR)
    front=np.maximum(1645,1702+165*(1-np.exp(-coast/170))+130*(noise(L.x,L.y,7000,21)-.5)+70*(noise(L.x,L.y,1900,22)-.5))
    S=lambda v,w: np.where(land,v,w)
    return dict(town=town,lum=lum,land=land,settled=S(settled,around),cleared=S(cleared,front),made=made,steep=steep,coast=coast,facts=O)
def poor(L,O):
    """How surely ground stayed under trees: steep, or known for its poor soil."""
    p=np.zeros(L.x.shape,np.float32)
    for w in O['woods that stayed']:
        e,n=flat.transform(*w['at']); p=np.maximum(p,1-smooth(np.hypot((L.x-e)/w['reach km'][0],(L.y-n)/w['reach km'][1])/1000+.8*(noise(L.x,L.y,9000,81)-.5)+.45*(noise(L.x,L.y,2700,82)-.5),.75,1.1))
    return p
def main():
    level=int(sys.argv[1]); years=[int(a) for a in sys.argv[2:]] or YEARS; t0=time.time(); L=Level(level); Y=years_of(L); print(level,L.W,L.H,f'{time.time()-t0:.1f}s',flush=True)
    f=json.load(open(F+'drawn.json')); parks=np.zeros((L.H,L.W),np.float32)
    for y in sorted({p['year'] for p in f['parks'] if p['year']>0}): parks[rings(L,[p['rings'] for p in f['parks'] if p['year']==y])>0]=y
    marsh=np.zeros((L.H,L.W),np.float32)
    for m in f['marshes']: marsh[rings(L,[m['rings']])>0]=np.mean(m['until'])
    size={11:10,10:7,9:6,8:6,7:6,6:6}[level]; bi,bj,edge=parcels(L,size,3); r=[rand(bi,bj,k) for k in (31,32,33)]; farm=rand(np.floor_divide(bi,3),np.floor_divide(bj,2),34)-.5
    grain=noise(L.x,L.y,2.2*L.px,41)-.5; blotch=noise(L.x,L.y,9*L.px,42)-.5; wide=noise(L.x,L.y,40*L.px,43)-.5
    woods=np.array([43,60,43],np.float32)+(5*grain+8*blotch+5*wide)[...,None]*np.array([.9,1.05,.8],np.float32)
    # fields: pasture, hay, straw, plough; seen from far they run together
    tones=np.array([[61,77,54],[75,87,57],[96,95,66],[80,76,60],[66,80,56],[86,92,60]],np.float32); pick=np.minimum((r[0]*6).astype(np.int32),5); near={11:1,10:.85,9:.65,8:.5,7:.4,6:.35}[level]
    mean=tones.mean(0); mean=mean+{11:.25,10:.4,9:.6,8:.7,7:.75,6:.8}[level]*(np.array([65,77,57],np.float32)-mean); fields=mean+.72*near*(tones[pick]-tones.mean(0))+(5*grain+5*(r[1]-.5)*near+9*farm*near+5*blotch)[...,None]
    hedge=(1-smooth(edge,.02,.12))*(.25+.75*(rand(bi+bj,bj,35)>.45))*{11:.5,10:.4,9:.25}.get(level,.1); fields+=hedge[...,None]*(np.array([44,61,42],np.float32)-fields)
    fields=cv2.GaussianBlur(fields,(0,0),.7); wet=np.array([57,68,53],np.float32)+(6*blotch+7*grain+8*wide)[...,None]*np.array([1,.9,.7],np.float32)
    stays=np.maximum(poor(L,Y['facts']),smooth(Y['steep'],.05,.13)); lot=.6*noise(L.x,L.y,1100,61)+.4*r[2]<.27+.73*stays # these pieces keep their trees
    green_today=1-Y['town']; back=1868+22*rand(bi,bj,51)+80*noise(L.x,L.y,28*L.px,52)+30*(1-stays) # when a field that is wood today was given up
    sandy=(Y['lum']>112)&(Y['coast']<.45)&(np.abs(L.y+13000+.0*L.x)<1)&False
    ragged=26*(rand(*[np.floor(v/(4.2*L.px)+1.7*noise(L.x,L.y,11*L.px,k)).astype(np.int32) for v,k in ((L.x,71),(L.y,72))],73)-.5)+34*(noise(L.x,L.y,520,74)-.5)
    near_land=cv2.dilate(Y['land'].astype(np.uint8),np.ones((3,3),np.uint8),iterations=int(np.ceil(700/L.px)))>0
    pier=(field('wet.u8',4800,10,L,cv2.INTER_NEAREST)>0)&near_land&(L.shore>0)&~Y['land']; ponds=[(rings(L,[[w['ring']]])>0,np.max(w['until'])) for w in f['ponds']] if level>=9 else []
    n,lab,stats,_=cv2.connectedComponentsWithStats((L.shore<.7).astype(np.uint8),connectivity=4); share=np.bincount(lab.ravel(),(parks>0).ravel().astype(np.float64),n)/np.maximum(stats[:,4],1)
    lake=((stats[:,4]*(L.px/1000)**2<1.3)&(share>.6)); lake[0]=False; lake=lake[lab]
    out=[]
    for year in years:
        is_water=(Y['made']>year)|(pier&(year<1950))
        for w,until in ponds: is_water=is_water|(w&(year<until))
        dug=(parks>year)&lake&~is_water; town=cv2.GaussianBlur(smooth(year-Y['settled']-ragged*np.clip((Y['settled']-1660)/60,.15,1),-3,3),(0,0),.6)*np.where(parks>0,0,1)
        cleared=smooth(year-Y['cleared']-60*(r[1]-.5)*(1-Y['land']),-4,4)*(~lot); given_up=np.where(Y['land'],smooth(year-np.where(parks>0,parks,1905),-3,3)*(green_today>.6),smooth(year-back,-6,6)*(green_today>.75))
        farmed=cv2.GaussianBlur((cleared*(1-given_up)).astype(np.float32),(0,0),.6)[...,None]
        c=woods+farmed*(fields-woods); is_marsh=(marsh>year)
        c=np.where(is_marsh[...,None],wet,c)
        # today's own pixels: the town where it stands already, and woods and shores that are as they were
        now=L.today[...,:3].astype(np.float32); old=smooth(1900-year,0,120); lum=(now@np.array([.3,.55,.15],np.float32))[...,None]; brick=now*(1-.10*old)+old*.35*(lum*np.array([1.06,.95,.86],np.float32)-now); brick=np.minimum(brick,150-30*old)
        c+=np.clip(town*np.where(is_marsh,0,1),0,1)[...,None]*(brick-c)
        same=smooth(green_today,.75,.95)*(1-farmed[...,0])*(1-town)*(~is_marsh)*(L.shore>1.5)*(parks==0)*(1-smooth(Y['lum'],62,80)); c+=(.85*same)[...,None]*(now-c)
        if year>1860: c+=((parks>0)&(parks<=year)&(L.shore>0)).astype(np.float32)[...,None]*(now-c)
        # the shore of that day
        shore=L.shore.copy()
        if is_water.any():
            k=2; big=cv2.resize(is_water.astype(np.uint8),None,fx=k,fy=k,interpolation=cv2.INTER_NEAREST); inside=cv2.distanceTransform(big,cv2.DIST_L2,5)/k; outside=cv2.distanceTransform(1-big,cv2.DIST_L2,5)/k
            d=cv2.resize(outside-inside,(L.W,L.H),interpolation=cv2.INTER_AREA); d=cv2.GaussianBlur(d,(0,0),.8); shore=np.minimum(shore,d)
        shore=np.where(cv2.dilate(dug.astype(np.uint8),np.ones((3,3),np.uint8))>0,np.maximum(shore,4),shore)
        lay=L.lay.copy(); on=cv2.resize(np.clip(shore,0,1),(lay.shape[1],lay.shape[0]),interpolation=cv2.INTER_AREA)
        for k in (0,1): lay[...,k]=np.round(128+(lay[...,k].astype(np.float32)-128)*np.sqrt(on)).astype(np.uint8)
        if level>=9: lay[...,3]=roads(L,year)
        elif year<1925: lay[...,3]=255
        # toward the rim of the sheet it goes over into the look of today
        H,W=L.H,L.W; u=np.minimum(np.arange(W),W-1-np.arange(W))[None]; v=np.minimum(np.arange(H),H-1-np.arange(H))[:,None]; near_rim=np.minimum(u,v).astype(np.float32)
        if level==min(RECT):
            rim=smooth(near_rim,10,200); c=now+rim[...,None]*(c-now); shore=np.where(rim>.5,shore,L.shore); half=cv2.resize(rim,(lay.shape[1],lay.shape[0])); lay=np.where((half>.5)[...,None],lay,L.lay)
        else: c=coarser(level,year)+smooth(near_rim,6,60)[...,None]*(c-coarser(level,year))
        o=np.dstack([np.clip(np.round(c),0,255),np.clip(np.round(127.5+8*shore),0,255)]).astype(np.uint8); o.tofile(f'{D}then/{level}-{year}-colour.rgba'); lay.astype(np.uint8).tofile(f'{D}then/{level}-{year}-ground.rgba'); out.append(o)
        print(year,f'{time.time()-t0:.1f}s',flush=True)
    from PIL import Image
    s=[]
    for o in out:
        rgb=o[...,:3].copy(); rgb[o[...,3]<128]=(28,52,78); s.append(cv2.resize(rgb,(o.shape[1]*3//8,o.shape[0]*3//8),interpolation=cv2.INTER_AREA))
    n=len(s); rows=[np.concatenate(s[i:i+3]+[np.zeros_like(s[0])]*(3-len(s[i:i+3])),1) for i in range(0,n,3)]; Image.fromarray(np.concatenate(rows,0)).save(f'/tmp/then-{level}.jpg',quality=88)
KEPT={}
def coarser(level,year):
    """The same ground out of the picture of that year one level up, twice as large."""
    if (level,year) in KEPT: return KEPT[level,year]
    x,y,w,h=RECT[level]; X,Y,W,H=RECT[level-1]; a=np.fromfile(f'{D}then/{level-1}-{year}-colour.rgba','u1').reshape(H*256+8,W*256+8,4)[...,:3]
    left,top=(x/2-X)*256+4,(Y+H-(y+h)/2)*256+4; to=np.array([[.5,0,left-.5*4+.25-.5],[0,.5,top-.5*4+.25-.5]],np.float32) # from this sheet's pixels to those of the coarser one
    KEPT.clear(); KEPT[level,year]=cv2.warpAffine(a,to,(w*256+8,h*256+8),flags=cv2.INTER_CUBIC|cv2.WARP_INVERSE_MAP,borderMode=cv2.BORDER_REPLICATE).astype(np.float32); return KEPT[level,year]
ROADS=None
def walked(line):
    """A road as feet and wheels make it. The lines run from cell to cell, so their corners are cut off, twice."""
    import shapely
    p=np.asarray(shapely.LineString(line).simplify(45).coords)
    for _ in range(3):
        if len(p)<3: break
        q=np.empty((2*len(p)-2,2)); q[0::2]=.75*p[:-1]+.25*p[1:]; q[1::2]=.25*p[:-1]+.75*p[1:]; p=np.vstack([p[:1],q[1:-1],p[-1:]])
    return p
def roads(L,year):
    """How far the nearest road of that day is, as a picture tells it: in 1/64 of a pixel of the second texture."""
    global ROADS
    if ROADS is None: ROADS=json.load(open(A+'region.json'))['roads']
    k=4; to=pixels(L); h,w=L.H//2,L.W//2; m=np.ones((h*k,w*k),np.uint8)
    for r in ROADS:
        if r['from']>year: continue
        spots=(to(walked(r['line']))/2-.25+.5)*k-.5
        cv2.polylines(m,[np.round(spots*16).astype(np.int32)],False,0,1,cv2.LINE_8,4)
    d=cv2.distanceTransform(m,cv2.DIST_L2,cv2.DIST_MASK_PRECISE)/k; d=(d[1::k,1::k]+d[2::k,1::k]+d[1::k,2::k]+d[2::k,2::k])/4
    return np.clip(np.round(64*d),0,255).astype(np.uint8)
if __name__=='__main__': main()
