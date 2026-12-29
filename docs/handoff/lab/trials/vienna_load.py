# Vienna about 1920: outlines, building periods, and today's houses on the same ground
import numpy as np, shapely, csv, time, sys, collections, pyarrow.parquet as pq, cv2, shapefile, re
from pyproj import Transformer, CRS
sys.path.insert(0,'/home/user/lab/exp'); from ladder_lib import paint
t0=time.time(); D='/home/user/lab/data/vienna/'; r=shapefile.Reader(D+'x/BSM_1920.shp',encoding='utf-8',encodingErrors='replace')
G=np.array([shapely.geometry.shape(s.__geo_interface__) for s in r.shapes()],object); ids=[a[0] for a in r.records()]
rows=list(csv.DictReader(open(D+'x/BSM_1920_attribute_table.csv',encoding='utf-8',errors='replace'),delimiter=';')); T={x['ID']:x for x in rows}; print(len(G),len(rows),round(time.time()-t0,1))
A=[T.get(i,{}) for i in ids]
for f in ('UD.1920','UD.2020','PoC','Location.abam_1920','Polygon.source_name','Presence.conf'):
    c=collections.Counter(a.get(f,'?') for a in A); print(f,len(c),c.most_common(14))
crs=CRS.from_wkt(open(D+'x/BSM_1920.prj').read()); t=Transformer.from_crs(crs,32633,always_xy=True); xy=shapely.get_coordinates(G); a,b=t.transform(xy[:,0],xy[:,1]); G=shapely.set_coordinates(G,np.stack([a,b],-1)); print('bounds',shapely.total_bounds(G).round())
new=shapely.force_2d(shapely.from_wkb(pq.read_table(D+'building.parquet',columns=['geometry']).column('geometry').to_numpy(zero_copy_only=False))); t=Transformer.from_crs(4326,32633,always_xy=True); xy=shapely.get_coordinates(new); a,b=t.transform(xy[:,0],xy[:,1]); new=shapely.set_coordinates(new,np.stack([a,b],-1))
bb=shapely.total_bounds(G); BOX=tuple(float(v) for v in (np.floor(bb[0]/100)*100-200,np.floor(bb[1]/100)*100-200,np.ceil(bb[2]/100)*100+200,np.ceil(bb[3]/100)*100+200)); q=2; O=paint(G,BOX,q); N=paint(new,BOX,q); print('raster',O.shape,O.mean(),N.mean(),round(time.time()-t0,1))
s=[]
for j in range(0,O.shape[0]-500,500):
    for i in range(0,O.shape[1]-500,500):
        o=O[j:j+500,i:i+500].astype(np.float32); n=N[j:j+500,i:i+500].astype(np.float32)
        if o.mean()<.05: continue
        c=cv2.matchTemplate(n,o[8:-8,8:-8]-o.mean(),cv2.TM_CCORR); m=np.unravel_index(c.argmax(),c.shape); s.append(((m[1]-8)*q,(m[0]-8)*q))
s=np.array(s); print('blocks',len(s),'shift x',np.median(s[:,0]),np.quantile(s[:,0],[.1,.9]),'y',np.median(s[:,1]),np.quantile(s[:,1],[.1,.9]))
np.savez(D+'v.npz',old=np.array(shapely.to_wkb(G),object),period=np.array([a.get('PoC','') for a in A]),gone=np.array([a.get('UD.2020','') for a in A]),new=np.array(shapely.to_wkb(new),object),shift=np.median(s,0),box=np.array(BOX)); print(round(time.time()-t0,1))
