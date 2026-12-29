# ny-floor.py <out.npz> : heights and sea floor round New York from NOAA's topobathy, read at 1/8 and put on the 16 km frame of the shared map
import sys, os, numpy as np
os.environ.update(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR', CPL_VSIL_CURL_ALLOWED_EXTENSIONS='.tif', GDAL_HTTP_MAX_RETRY='3', CURL_CA_BUNDLE=os.path.expanduser('~/.ccr/ca-bundle.crt'), GDAL_HTTP_TIMEOUT='60')
import rasterio
from concurrent.futures import ThreadPoolExecutor
base='/vsicurl/https://noaa-nos-coastal-lidar-pds.s3.amazonaws.com/dem/NCEI_ninth_Topobathy_2014_8483/northeast_sandy/'
names=['ncei19_n40x50_w074x25_2018v2.tif','ncei19_n40x50_w074x00_2018v2.tif','ncei19_n40x75_w074x25_2015v1.tif','ncei19_n40x75_w074x00_2015v1.tif','ncei19_n41x00_w074x25_2015v1.tif','ncei19_n41x00_w074x00_2015v1.tif','ncei19_n40x75_w073x75_2015v1.tif','ncei19_n41x00_w073x75_2015v1.tif']
def read(name):
    with rasterio.open(base+name) as f:
        h,w=f.height//8,f.width//8
        a=f.read(1,out_shape=(h,w),resampling=rasterio.enums.Resampling.average)
        return name,f.bounds,f.overviews(1),f.nodata,a
with ThreadPoolExecutor(8) as pool: got=list(pool.map(read,names))
out={}
for name,b,o,nd,a in got:
    a=np.where(a==nd,np.nan,a) if nd is not None else a
    print(name,[round(x,4) for x in b],o,a.shape,np.nanmin(a),np.nanmax(a))
    out[name[:21]]=a.astype('f4'); out[name[:21]+'_b']=np.array(list(b))
np.savez_compressed(sys.argv[1],**out)
