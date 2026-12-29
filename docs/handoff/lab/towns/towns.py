"""The towns of the world with their growth: Natural Earth says where they are, HYDE 3.3 how much of each spot was built on.
towns.py -> towns.npz (place, today's people, area in km2 at each date), rest.npz (built-on land that no town takes)."""
import sys,time,numpy as np,shapefile,h5py
from scipy.spatial import cKDTree
t0=time.time()
r=shapefile.Reader('/home/user/lab/data/places/ne_10m_populated_places.zip')
names=[x[0] for x in r.fields[1:]]; at={n:i for i,n in enumerate(names)}
rows=[tuple(rec) for rec in r.iterRecords()]
get=lambda n:[row[at[n]] for row in rows]
lon=np.array(get('LONGITUDE'),float); lat=np.array(get('LATITUDE'),float); pop=np.array(get('POP_MAX'),float); popmin=np.array(get('POP_MIN'),float)
kind=np.array(get('FEATURECLA')); name=np.array(get('NAME')); land=np.array(get('ADM0_A3')); area=np.array(get('MAX_AREAKM'),float)
print(dict(zip(*np.unique(kind,return_counts=True))))
keep=~np.isin(kind,['Scientific station','Historic place','Meteorological Station'])&(np.maximum(pop,popmin)>0)
lon,lat,pop,name,land,area=[a[keep] for a in(lon,lat,np.maximum(pop,popmin),name,land,area)]
print(len(lon),'towns; people',np.percentile(pop,[1,10,25,50,75,90,99]))
f=h5py.File('/home/user/lab/data/hyde/urban_area.nc','r'); t=f['time'][:]; years=t/365.2425+1; years=np.where(years<1,np.round(years)-0,np.round(years))
la=f['lat'][:]; lo=f['lon'][:]; v=f['urban_area']
xyz=lambda lo,la:np.stack([np.cos(np.radians(la))*np.cos(np.radians(lo)),np.cos(np.radians(la))*np.sin(np.radians(lo)),np.sin(np.radians(la))],-1)*6371
today=np.nan_to_num(v[int(np.argmin(abs(years-2020)))],nan=0); most=np.zeros_like(today)
steps=[i for i in range(len(years))]
stack=[]
for i in steps:
    q=np.nan_to_num(v[i],nan=0); q[(q<0)|(q>1e6)]=0; stack.append(q); most=np.maximum(most,q)
ys,xs=np.nonzero(most>0); print('cells ever built on',len(ys),round(time.time()-t0,1),'s; today',today.sum())
A=np.stack([q[ys,xs] for q in stack]); del stack
cells=xyz(lo[xs],la[ys]); T=xyz(lon,lat); tree=cKDTree(T)
# Each spot is shared among the towns round it: a large one draws from further off, and each has what lies at its door.
K=12; d,i=tree.query(cells,k=K,distance_upper_bound=60); ok=np.isfinite(d); i2=np.where(ok,i,0)
w=np.where(ok,pop[i2]**0.85/(d+4)**3.2,0)
# A town takes nothing that lies further off than so many times its likely reach.
reach=np.sqrt(np.maximum(pop,2000)/2500/np.pi)*1.6+7; w*=(d<reach[i2]*2.2)
s=w.sum(1); share=np.where(s[:,None]>0,w/np.maximum(s,1e-30)[:,None],0)
G=np.zeros((len(years),len(lon)),np.float32)
for k in range(K): np.add.at(G.T,i2[:,k],(A*share[:,k]).T)
left=A[:,s==0].sum(1); print('left to nobody',[ (int(y),round(float(a),1),round(float(b))) for y,a,b in zip(years[::9],left[::9],A.sum(1)[::9])])
np.savez_compressed('towns.npz',lon=lon,lat=lat,pop=pop,name=name,land=land,area=area,years=years,grew=G)
R=lambda n:np.nonzero(name==n)[0]
pick=[-3000,-2000,-1000,1,100,500,1000,1300,1500,1700,1800,1850,1900,1950,2000,2020]
ix=[int(np.argmin(abs(years-y))) for y in pick]; print([int(years[j]) for j in ix])
for n in['Rome','London','Paris','New York','Beijing','Kyoto','Tokyo','Cairo','Istanbul','Mexico City','Berlin','Moscow','Athens','Baghdad','Delhi','Xian','Cusco','Eglisau','Prague','Melbourne','Lagos','Timbuktu','Nurnberg','Venice']:
    for j in R(n)[:1]: print(n,int(pop[j]),int(area[j]),'|',' '.join(f'{G[k,j]:.3g}' for k in ix))
print(round(time.time()-t0,1),'s')
