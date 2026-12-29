# Heights of a box of degrees from the open Copernicus tiles, as metres on a grid of the wished step
import sys,os,numpy as np,rasterio; from rasterio.windows import from_bounds; from rasterio.merge import merge
os.environ.update(AWS_NO_SIGN_REQUEST='YES',GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR')
name=sys.argv[1]; w,s,e,n=map(float,sys.argv[2:6]); T=[]
for la in range(int(np.floor(s)),int(np.floor(n-1e-9))+1):
    for lo in range(int(np.floor(w)),int(np.floor(e-1e-9))+1):
        t=f"Copernicus_DSM_COG_10_{'N' if la>=0 else 'S'}{abs(la):02d}_00_{'E' if lo>=0 else 'W'}{abs(lo):03d}_00_DEM"; T.append(rasterio.open(f'https://copernicus-dem-30m.s3.amazonaws.com/{t}/{t}.tif'))
a,tr=merge(T,bounds=(w,s,e,n)); np.savez_compressed(f'/home/user/lab/data/dem/{name}.npz',z=a[0].astype(np.float32),box=np.array([w,s,e,n])); print(name,a.shape,a.min(),a.max())
