"""All towns of the world in one list, each with its people by date, out of Natural Earth, Stadester 1.0 (Buringh, Chandler,
Modelski, Populstat and others), Reba and others, and HYDE for the years before anybody counted. -> master.npz"""
import csv,collections,pickle,time,unicodedata,re,sys,numpy as np,shapefile,h5py
from scipy.spatial import cKDTree
from scipy.ndimage import uniform_filter
t0=time.time()
YEARS=np.array([-3500,-3000,-2500,-2000,-1500,-1000,-700,-400,-200,1,200,400,600,800,1000,1150,1300,1400,1500,1600,1700,1800,1850,1900,1950,1980,2000,2020])
plain=lambda s:re.sub('[^a-z0-9]','',unicodedata.normalize('NFKD',str(s).lower().replace('ø','o').replace('ł','l').replace('ß','ss').replace('đ','d').replace('ı','i')).encode('ascii','ignore').decode())
xyz=lambda lo,la:np.stack([np.cos(np.radians(la))*np.cos(np.radians(lo)),np.cos(np.radians(la))*np.sin(np.radians(lo)),np.sin(np.radians(la))],-1)*6371
r=shapefile.Reader('/home/user/lab/data/places/ne_10m_populated_places.zip'); F=[x[0] for x in r.fields[1:]]; I={n:i for i,n in enumerate(F)}
T=[]
for rec in r.iterRecords():
    if rec[I['FEATURECLA']] in('Scientific station','Historic place','Meteorological Station'): continue
    n=float(max(rec[I['POP_MAX']] or 0,rec[I['POP_MIN']] or 0))
    if n<=0: continue
    names={plain(rec[I[k]]) for k in F if k.startswith('NAME') or k in('LS_NAME','MEGANAME','CAPALT')}|{plain(x) for x in re.split('[|,;/]',str(rec[I['NAMEALT']]))}
    un={int(k[3:]):float(rec[I[k]])*1000 for k in F if re.fullmatch('POP(19|20)[0-9][0-9]',k) and rec[I[k]] and int(k[3:])<=2020}
    T.append(dict(name=rec[I['NAME']],names={x for x in names if len(x)>2},lon=float(rec[I['LONGITUDE']]),lat=float(rec[I['LATITUDE']]),now=n,land=rec[I['ADM0_A3']],un=un,known={},of='ne',wide=float(rec[I['MAX_AREAKM']] or 0)))
print(len(T),'of Natural Earth',round(time.time()-t0,1))
def match(tree,at,names,near,far=25):
    """The town of the list that lies there: one of the same name within far km, or else any within near km."""
    best=None
    for d,i in sorted((float(np.linalg.norm(tree.data[i]-at)),i) for i in tree.query_ball_point(at,far)):
        if names&T[i]['names']: return i,d
        if best is None and d<=near: best=(i,d)
    return best
raw=pickle.load(open('raw2.pkl','rb')); tree=cKDTree(xyz(np.array([x['lon'] for x in T]),np.array([x['lat'] for x in T])))
hit=0; new=[]
raw=[c for c in raw if len(c['at'])==2 and c['people']]
P=xyz(np.array([c['at'][1] for c in raw]),np.array([c['at'][0] for c in raw]))
order=sorted(range(len(raw)),key=lambda i:-max(raw[i]['people'].values()))
taken=collections.defaultdict(list)
for i in order:
    c=raw[i]; names={plain(x) for x in[c['name'],*c['also']]}; names={x for x in names if len(x)>2}
    m=match(tree,P[i],names,3.0)
    if m and (not taken[m[0]]): taken[m[0]].append(i); hit+=1; t=T[m[0]]; t['known'].update(c['people']); t['names']|=names; t['found']=c['found']; t['exact']=(c['at'][1],c['at'][0]) if names&t['names'] else None
    elif m and names&T[m[0]]['names']: continue   # the same town twice
    else: new.append(dict(name=c['name'],names=names,lon=c['at'][1],lat=c['at'][0],now=0.,land=c['country'],un={},known=dict(c['people']),of='stadester',found=c['found'],part_of=c['part_of'],wide=0.))
print('of the other list',hit,'are in it and',len(new),'are new',round(time.time()-t0,1)); T+=new
tree=cKDTree(xyz(np.array([x['lon'] for x in T]),np.array([x['lat'] for x in T])))
places={int(q['place_id']):q for q in csv.DictReader(open('/home/user/lab/data/reba/places.csv'))}; est=collections.defaultdict(lambda:collections.defaultdict(list))
for q in csv.DictReader(open('/home/user/lab/data/reba/estimates.csv')): est[int(q['place_id'])][int(q['year'])].append(float(q['population']))
add=[]; both=0
for i,q in places.items():
    names={plain(x) for x in[q['name'],*q['other_names'].split(',')]}; names={x for x in names if len(x)>2}
    m=match(tree,xyz(np.array(float(q['lon'])),np.array(float(q['lat']))),names,2.0); e={y:float(np.exp(np.mean(np.log(v)))) for y,v in est[i].items()}
    if m: 
        both+=1; k=T[m[0]]['known']; first=min(k) if k else 9999
        for y,v in e.items():
            if y<first or not k: k[y]=v      # what the other list has already comes out of the same books
    else: add.append(dict(name=q['name'],names=names,lon=float(q['lon']),lat=float(q['lat']),now=0.,land=q['country'],un={},known=e,of='reba',wide=0.))
T+=add; print('of the old towns',both,'are in it and',len(add),'are new:',[a['name'] for a in add][:60],round(time.time()-t0,1))
f=h5py.File('/home/user/lab/data/hyde/urban_area.nc','r'); yy=np.round(f['time'][:]/365.2425+1); la=f['lat'][:]; lo=f['lon'][:]
crop=h5py.File('/home/user/lab/data/hyde/cropland.nc','r'); cn=[k for k in crop if k not in('time','lat','lon')][0]; cy=np.round(crop['time'][:]/365.2425+1)
x=np.array([t['lon'] for t in T]); y=np.array([t['lat'] for t in T]); ix=np.clip(((x-lo[0])/(lo[1]-lo[0])).round().astype(int),0,len(lo)-1); iy=np.clip(((y-la[0])/(la[1]-la[0])).round().astype(int),0,len(la)-1)
U=np.zeros((len(YEARS),len(T))); C=np.zeros_like(U)
for k,year in enumerate(YEARS):
    q=np.nan_to_num(f['urban_area'][int(np.argmin(abs(yy-year)))],nan=0); q[(q<0)|(q>1e6)]=0; U[k]=uniform_filter(q,27,mode='wrap')[iy,ix]
    q=np.nan_to_num(crop[cn][int(np.argmin(abs(cy-year)))],nan=0); q[(q<0)|(q>1e6)]=0; C[k]=uniform_filter(q,5,mode='wrap')[iy,ix]
pickle.dump(dict(T=T,U=U,C=C,YEARS=YEARS),open('master.pkl','wb'),protocol=5); print(len(T),'towns in all',round(time.time()-t0,1),'s')
