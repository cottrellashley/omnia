"""The ground before of one side of the globe at level 3: before.py <face> -> work/<face>.npz with colour, shore, and when colours and shore came, on a grid that goes 32 pixels beyond the side."""
import sys,io,zipfile,json,time,numpy as np,cv2,shapefile
from scipy.ndimage import distance_transform_edt as edt
from globe import *
f=int(sys.argv[1]); t0=time.time(); M=32; N=2048; W=N+2*M; START,END=-10000.,2020.
def number(year):
    g=np.clip((np.asarray(year,float)-START)/(END-START),0,1); left=1-g; return np.clip(np.round(16+239*(.25*(1-left**3)+.75*(1-left**.25))-4),16,247)
def step(q,a,b): q=np.clip((q-a)/(b-a),0,1); return q*q*(3-2*q)
a=(np.arange(W)-M+.5)/N; r,t=np.tan((a-.5)*np.pi/2)[None,:],np.tan((a[::-1]-.5)*np.pi/2)[:,None]; m,R,U=F[f]; d=m+r[...,None]*R+t[...,None]*U
lon,lat=np.degrees(np.arctan2(d[...,1],d[...,0])),np.degrees(np.arctan2(d[...,2],np.hypot(d[...,0],d[...,1]))); del d
z=np.load('smooth.npz'); D=np.load('dates.npz')
def grid(q,how=cv2.INTER_LINEAR): return on(q.astype(np.float32),lon,lat,how)
T=np.zeros((W,W,4),np.float32); T[...,:3]=grid(z['today']); T[...,3]=127.5+(grid(z['land'])-.5)*16; I=slice(M-4,W-M+4); T[I,I]=np.asarray(colour(3,f),np.float32)
low,nat=grid(z['low']),None; now=(T[...,3]-127.5)/8; tex=np.where((now>0)[...,None],np.clip(T[...,:3]-low,-45,45),0); print(f,'today',round(time.time()-t0,1),flush=True)
n1,n2,n3=(grid(D[k]) for k in('n1','n2','n3')); h=height(lon,lat); land=now>0
# What people use, and the Sahara. The date is that of the nearest cell, so that no made-up date lies between a wood that stayed and a field.
near=cv2.INTER_NEAREST; w=grid(D['w']); date=grid(D['date']); was=grid(D['was'])+.38*tex; gw=grid(D['gw']); green=grid(D['green'])+.5*tex; dries=grid(D['dries'])
old=T[...,:3].copy(); when=np.full((W,W),np.nan,np.float32)
s=land&(gw>.06); old[s]=(T[...,:3]+gw[...,None]*(green-T[...,:3]))[s]; when[s]=dries[s]
u=land&(w>.12)&~(s&(w<.35)); old[u]=(T[...,:3]+w[...,None]*(was-T[...,:3]))[u]; when[u]=date[u]
snow=land&(T[...,:3].min(-1)>150)&(abs(lat)>25); when[snow]=np.nan
print(f,'used',round(time.time()-t0,1),flush=True)
def beside(q,k):
    """The mean of what lies round each spot, out of those that count: from as near as there are some."""
    out=np.zeros_like(q); left=np.ones(k.shape,np.float32); k=k.astype(np.float32)
    for n in(20,48,130):
        c=max(1,n//4); w_=(W//c,W//c); bl=lambda p: cv2.resize(cv2.GaussianBlur(cv2.resize(p,w_,interpolation=cv2.INTER_AREA),(0,0),n/c/2),(W,W),interpolation=cv2.INTER_LINEAR); m_=bl(k); g=left*np.clip(m_/.12,0,1) if n<130 else left*(m_>1e-5)
        out+=g[...,None]*np.stack([bl(q[...,j]*k) for j in range(3)],-1)/np.maximum(m_,1e-6)[...,None]; left=left-g
    return out+left[...,None]*grid(D['was'])
broad=cv2.erode(land.astype(np.uint8),np.ones((7,7),np.uint8))>0; bed=beside(old,broad&~snow)+4*n3[...,None]    # the ground under water that is not there yet, or no longer
# Polygons of lakes.
def read(p):
    k=zipfile.ZipFile(p); b=[n for n in k.namelist() if n.endswith('.shp')][0][:-4]; q=shapefile.Reader(shp=io.BytesIO(k.read(b+'.shp')),dbf=io.BytesIO(k.read(b+'.dbf')),shx=io.BytesIO(k.read(b+'.shx')),encoding='utf-8',encodingErrors='replace'); n=[x[0] for x in q.fields[1:]]
    return [(dict(zip(n,rec)),s) for s,rec in zip(q.iterShapes(),q.iterRecords())]
def pixels(p):
    p=np.radians(np.asarray(p,float)); v=np.stack([np.cos(p[:,1])*np.cos(p[:,0]),np.cos(p[:,1])*np.sin(p[:,0]),np.sin(p[:,1])],-1); c=v@m
    if c.min()<.5: return None
    x=(np.arctan2(v@R,c)/(np.pi/2)+.5)*N+M; y=N-(np.arctan2(v@U,c)/(np.pi/2)+.5)*N+M
    return None if x.max()<0 or y.max()<0 or x.min()>W or y.min()>W else np.round(np.c_[x-.5,y-.5]*16).astype(np.int32)
def draw(rings,img=None,v=1):
    img=np.zeros((W,W),np.uint8) if img is None else img; q=[k for k in(pixels(r) for r in rings) if k is not None]
    if q: cv2.fillPoly(img,q,v,cv2.LINE_8,4)
    return img,bool(q)
def ringsOf(s): c=list(s.parts)+[len(s.points)]; return [s.points[i:j] for i,j in zip(c,c[1:]) if j-i>2]
water_then=np.zeros((W,W),bool); land_then=np.zeros((W,W),bool); came=np.full((W,W),np.nan,np.float32)   # what differs from today, and when its shore came to where it is
def dries_from(mask,first,last):
    """A lake that shrinks from its shore on, between two dates."""
    q=edt(mask); k=q[mask]; return first+(last-first)*(q/max(k.max(),1))**.8
def lake(mask,dates): water_then[mask]=True; k=mask&land; came[k]=dates[k]   # its floor then goes by the dates of the land
here=lambda lo,la: ((abs((lon-lo+180)%360-180)<.5)&(abs(lat-la)<.5)).any()
# The great lake of the Chad stood at 325 m until 3000 BC and then fell fast. Its deepest part, the Bodele, was dry about AD 950 (Armitage and others, 2015).
if here(17,15):
    k=(h<325)&(lon>9.5)&(lon<22.5)&(lat>9.5)&(lat<20.5); n_,lab=cv2.connectedComponents(k.astype(np.uint8)); y,x=np.unravel_index(np.argmin((lon-17)**2+(lat-16.6)**2),lon.shape); big=lab==lab[y,x]; big=cv2.morphologyEx(big.astype(np.uint8),cv2.MORPH_CLOSE,np.ones((5,5)))>0
    bod=(lat>14.6)&(lon>15.2); dd=np.where(bod,np.interp(h,[165,200,240,284,300,325],[950,400,-600,-2700,-2850,-3000]),np.interp(h,[282,290,300,325],[-1000,-2600,-2850,-3000]))+60*n3; print('Mega-Chad',big.sum()*4.9**2,'km2'); lake(big,dd)
for info,s_ in read('/home/user/lab/data/ne/hist.zip'):
    img,ok=draw(ringsOf(s_)); k=img>0
    if not ok or not k.any(): continue
    name=info['name']; print(name,round(k.sum()*4.9**2),'km2')
    if name=='Aral Sea':
        k|=(lon>57.9)&(lon<62.3)&(lat>43.2)&(lat<47.1)&(h<53.4); dry=k&land; to_now=edt(~(k&~land)); sea2000=k&(h<33.6); q=edt(sea2000); dd=np.where(h>33.6,np.interp(h,[27,30.9,33.4,36.1,38.2,41.9,45.8,49,51.4,52.3,53.4],[2009,2005,2000,1995,1990,1985,1980,1975,1970,1965,1961]),2001+8*q/np.maximum(q+to_now,1)); lake(k,cv2.GaussianBlur(dd.astype(np.float32),(0,0),1))
    elif name=='Lake Chad': lake(k,dries_from(k,1966,1984))
    elif name=='Lop Nur': lake(k,dries_from(k,1930,1964))
    elif name=='Lake Texcoco': lake(k,dries_from(k,1610,1900))
R1=[('Tulare',-119.75,36.05,.28,.2,1865,1899),('Haarlemmermeer',4.68,52.3,.1,.09,1851,1852)]
for name,lo,la,rx,ry,y0,y1 in R1:
    if here(lo,la): k=(((lon-lo)/rx)**2+((lat-la)/ry)**2)<1; lake(k,dries_from(k,y0,y1))
P=[([(5.62,52.84),(5.72,52.88),(5.85,52.86),(5.95,52.75),(5.97,52.65),(5.86,52.6),(5.7,52.61),(5.6,52.66)],1942),([(5.42,52.55),(5.6,52.6),(5.8,52.58),(5.82,52.52),(5.62,52.37),(5.5,52.33),(5.42,52.42)],1957),([(5.12,52.38),(5.42,52.52),(5.45,52.4),(5.5,52.32),(5.38,52.24),(5.2,52.3)],1968),([(4.94,52.9),(5.05,52.94),(5.11,52.86),(5.08,52.78),(4.95,52.78)],1930)]
for ring,y in P:
    img,ok=draw([ring]); k=img>0
    if ok and k.any(): lake(k,np.full((W,W),float(y)))
NATURAL={'Lake Zaysan','Cedar Lake','Southern Indian Lake','Lake Kovdozero','Oulujärvi','Lac Saint-Jean','Lake Imandra','Lake Abitibi',"Lake Il'Men'",'Cabonga Reservoir'}
sea=~land; made=0
# Lakes are no part of the sea, so none of them was land for that. A lake is known from its outline, and a small one from how high it lies.
lakes=np.zeros((W,W),np.uint8)
for info,s_ in read('/home/user/lab/data/ne/ne_10m_lakes.zip'): draw(ringsOf(s_),lakes)
_,lab=cv2.connectedComponents(sea.astype(np.uint8)); many=np.maximum(np.bincount(lab.ravel()),1); high=np.bincount(lab.ravel(),weights=(h>1.5).ravel())/many; fresh=sea&((cv2.dilate(lakes,np.ones((7,7),np.uint8))>0)|(high>.6)[lab])
for info,s_ in read('/home/user/lab/data/ne/ne_10m_lakes.zip'):
    if not str(info['featurecla']).lower().startswith('reserv') or not (info['year'] or 0)>1700 or info['name'] in NATURAL: continue
    img,ok=draw(ringsOf(s_))
    if not ok or img.sum()<4: continue
    k=(cv2.dilate(img,np.ones((5,5),np.uint8))>0)&sea; land_then|=k; came[k]=when[k]=info['year']; old[k]=bed[k]; made+=1
if here(-115.9,33.3): k=(lon>-116.2)&(lon<-115.5)&(lat>33.05)&(lat<33.6)&sea; land_then|=k; came[k]=when[k]=1905; old[k]=bed[k]
print(f,made,'lakes behind dams',round(time.time()-t0,1),flush=True)
# Land that the sea took as the ice melted. Where great ice had lain the land itself went up and down, so there the depth of today says nothing.
# The heights are the list `sea` in content/cosmos/earth.yaml.
LEVEL=([-52.3,-49,-38,-5,0],[-10000,-9550,-9050,-6050,-4550]); inside=lambda w_,s,e,n: (lon>w_)&(lon<e)&(lat>s)&(lat<n)
heavy=inside(-141,46.5,-52,85)|inside(8.5,53.3,31,67)|inside(27,62,47,72)|inside(3,58,20,72)|inside(-75,58,-8,85)|inside(-25,62,-12,68)|inside(9,74,36,82)|inside(-8,56,-2.5,60)|inside(-131,47,-122,60)|(lat<-60)
own=inside(46,36,55.5,48)|inside(26.5,40.2,42.5,47.5)   # the Caspian and the Black Sea went by levels of their own
deep=np.minimum(cv2.GaussianBlur(np.minimum(h,0),(0,0),2.2),-.5); low_=(deep>-52.3)&sea&~fresh&~heavy&~own&~land_then; q,lab,st,_=cv2.connectedComponentsWithStats((low_|land).astype(np.uint8)); low_&=(st[:,4]>60)[lab]; low_=cv2.morphologyEx(low_.astype(np.uint8),cv2.MORPH_OPEN,np.ones((3,3)))>0
hole,lab,st,_=cv2.connectedComponentsWithStats((sea&~fresh&~low_&~heavy).astype(np.uint8)); low_|=sea&~fresh&~heavy&~own&(h<0)&(h>-90)&(st[:,4]<40)[lab]&(lab>0); k=low_; land_then|=k; came[k]=when[k]=np.clip(np.interp(deep,*LEVEL)+110*n3+60*n2,-9950,-4300)[k]; old[k]=bed[k]
print(f,'drowned',round(k.sum()*4.9**2/1e6,2),'million km2',round(time.time()-t0,1),flush=True)
# The last ice is told by `times` of today's picture, spot by spot. Told here, it would take the date at which fields came.
ICE=False
if ICE and lat.max()>40:
    ice=np.load('ice.npz'); rr=np.radians(90-lat)*6371/10; ix,iy=(640+rr*np.cos(np.radians(lon))-.5).astype(np.float32),(640+rr*np.sin(np.radians(lon))-.5).astype(np.float32); far=cv2.remap(ice['first'].astype(np.float32),ix,iy,cv2.INTER_LINEAR,borderMode=cv2.BORDER_CONSTANT,borderValue=-999)+14*n2+9*n3
    left=ice['left']; bad=np.isnan(left); fill_=edt(bad,return_indices=True,return_distances=False); left=cv2.GaussianBlur(left[tuple(fill_)],(0,0),2.5); gone=cv2.remap(left,ix,iy,cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)+90*n2+60*n3
    k=(far>0)&(lat>40)&~snow; land_then|=k&sea; water_then&=~k; when[k]=np.clip(gone,-9950,-5700)[k]; old[k]=np.array([226,233,240],np.float32)+3.5*n3[k][:,None]+.12*tex[k]; print(f,'ice',round(k.sum()*4.9**2/1e6,2),'million km2',round(time.time()-t0,1),flush=True)
else: k=np.zeros((W,W),bool)
frozen=k
# The shore of that time.
up=lambda q: cv2.resize(q.astype(np.float32),(3*W,3*W),interpolation=cv2.INTER_LINEAR)
soft=lambda q: cv2.GaussianBlur(q.astype(np.float32),(0,0),.8)-.5
then=np.maximum(np.clip(now,-1,1),2*soft(land_then|(land&~water_then))); then=np.minimum(then,-2*soft(water_then)); wet=up(then)<=0
q=edt(~wet)-edt(wet); q=np.where(q>0,q-.5,q+.5).astype(np.float32); shore=cv2.resize(q,(W,W),interpolation=cv2.INTER_AREA)/3; del q,wet
seed=~np.isnan(came); far=np.full((W,W),255,np.float32); by=np.zeros((W,W),np.float32)
if seed.any(): far,i=edt(~seed,return_indices=True); by=came[tuple(i)]
print(f,'shore',round(time.time()-t0,1),flush=True)
changed=~np.isnan(when)
np.savez(f'work/{f}.npz',old=np.clip(old,0,255).astype(np.uint8),shore=np.clip(shore,-90,90).astype(np.float16),land=land,drowned=land_then,far=np.clip(far,0,255).astype(np.uint8),by=np.where(seed.any(),number(by),0).astype(np.uint8),number=np.where(changed,number(np.nan_to_num(when)),0).astype(np.uint8)); print(f,'done',round(float(changed.mean()),3),round(time.time()-t0,1))
