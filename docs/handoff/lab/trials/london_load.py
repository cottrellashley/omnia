# The London of the 1890s: outlines to true metres, and what they look like
import sqlite3, numpy as np, shapely, time, sys
from pyproj import Transformer
t0=time.time(); c=sqlite3.connect('/home/user/lab/data/london/london1891.gpkg'); T='london_buildings_1891-96_corr_v1'
R=c.execute(f'select geom,buil_class from "{T}"').fetchall(); print(len(R),round(time.time()-t0,1))
def body(b):
    e=(b[3]>>1)&7; return b[8+{0:0,1:32,2:48,3:48,4:64}[e]:]
g=shapely.from_wkb([body(r[0]) for r in R]); k=np.array([r[1] or '' for r in R]); print(np.unique(k,return_counts=True),round(time.time()-t0,1))
xy=shapely.get_coordinates(g); t=Transformer.from_crs(3857,27700,always_xy=True); x,y=t.transform(xy[:,0],xy[:,1]); g=shapely.set_coordinates(g,np.stack([x,y],-1)); print('metres',shapely.total_bounds(g),round(time.time()-t0,1))
a=shapely.area(g); n=shapely.get_num_coordinates(g); print('parts',np.bincount(shapely.get_num_geometries(g))[:5],'area quantiles',np.round(np.quantile(a,[.01,.05,.25,.5,.75,.95,.99]),1),'corners',np.quantile(n,[.05,.25,.5,.75,.95]),n.mean(),'total km2',a.sum()/1e6)
np.save('/home/user/lab/data/london/old_wkb.npy',np.array(shapely.to_wkb(g),object),allow_pickle=True); np.save('/home/user/lab/data/london/old_class.npy',k); print(round(time.time()-t0,1))
