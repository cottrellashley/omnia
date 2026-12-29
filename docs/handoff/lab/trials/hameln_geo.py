# Where does each old sheet lie? Its settled ground and water are laid over today's map.
import numpy as np, shapely, cv2, glob, os, json, sys, pyarrow.parquet as pq
from pyproj import Transformer
sys.path.insert(0,'/home/user/lab/exp'); from ladder_lib import paint
tr=Transformer.from_crs(4326,25832,always_xy=True); D='/home/user/lab/data/'
def lay(names,sort,types=(3,6)):
    G=[]
    for n in names:
        f=f'{D}{n}/{sort}.parquet'
        if not os.path.exists(f): continue
        g=shapely.from_wkb(pq.read_table(f,columns=['geometry']).column('geometry').to_numpy(zero_copy_only=False)); g=g[np.isin(shapely.get_type_id(g),types)]; xy=shapely.get_coordinates(g); a,b=tr.transform(xy[:,0],xy[:,1]); G.append(shapely.set_coordinates(shapely.force_2d(g),np.stack([a,b],-1)))
    return np.concatenate(G)
B=lay(['hameln','hamelnwest'],'building'); Wt=lay(['hameln','hamelnwest'],'water'); print(len(B),len(Wt))
OUT={}
for f in sorted(glob.glob(D+'hameln/3*_*.npy')):
    s=os.path.basename(f)[:-4]; sh,y=s.split('_'); row,col=int(sh[:2]),int(sh[2:]); 
    # sheet 3922: 52.0 to 52.1 north, 9 1/3 to 9 1/2 east
    s0=52.0+(39-row)*.1; w0=9+1/3+(col-22)/6; c=np.array([tr.transform(a,b) for a,b in ((w0,s0),(w0+1/6,s0),(w0,s0+.1),(w0+1/6,s0+.1))]); x0,y0=c.min(0); x1,y1=c.max(0); M=np.load(f,mmap_mode='r'); H,W=M.shape; q=8; box=(x0-400,y0-400,x0-400+((x1-x0+800)//q)*q,y0-400+((y1-y0+800)//q)*q)
    b=cv2.dilate(paint(B,box,q),np.ones((3,3),np.uint8)).astype(np.float32); w=paint(Wt,box,q).astype(np.float32)
    m=np.asarray(M[:H//q*q,:W//q*q]).reshape(H//q,q,W//q,q); a=(m==3).mean((1,3)).astype(np.float32); v=(m==4).mean((1,3)).astype(np.float32); best=None
    for sc in (1.,):
        r=cv2.matchTemplate(b,a[20:-60,20:-60],cv2.TM_CCOEFF_NORMED)+cv2.matchTemplate(w,v[20:-60,20:-60],cv2.TM_CCOEFF_NORMED); p=np.unravel_index(r.argmax(),r.shape); best=(float(r.max()),(p[1]-20)*q+box[0],box[3]-(p[0]-20)*q)
    OUT[s]=dict(x0=best[1],y1=best[2],fit=best[0],shape=[H,W],sheet=[w0,s0,w0+1/6,s0+.1]); print(s,(H,W),'left',round(best[1]-x0,1),'top',round(best[2]-y1,1),'fit',round(best[0],3))
json.dump(OUT,open(D+'hameln/geo.json','w'),indent=1)
