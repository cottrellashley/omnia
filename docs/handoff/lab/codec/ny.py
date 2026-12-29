import os,sys,time,pickle; os.environ['NUMBA_NUM_THREADS']='1'; sys.path[:0]=['/home/user/lab/codec','/home/user/lab/tools']
import world as Wd
from world import *
prior,rank=pickle.load(open('/home/user/lab/codec/prior.pkl','rb')); f=sys.argv[1]; box=[float(v) for v in sys.argv[2:6]] if len(sys.argv)>5 else None
T=pq.read_table(f); print(T.schema.names[:20],T.num_rows); G0=shapely.from_wkb(T.column('geometry').to_numpy(zero_copy_only=False)); c=shapely.get_coordinates(shapely.point_on_surface(G0))
if box: m=(c[:,0]>box[0])&(c[:,0]<box[2])&(c[:,1]>box[1])&(c[:,1]<box[3]); T=T.filter(m); G0=G0[m]
for w in ('roof_shape','facade_color','roof_color','subtype','class','min_height','roof_height','num_floors'):
    if w not in T.schema.names: T=T.append_column(w,__import__('pyarrow').nulls(T.num_rows))
c=shapely.get_coordinates(G0); la=np.median(c[:,1]); o=np.median(c,0); G0=shapely.set_coordinates(G0.copy(),(c-o)*np.array([111320*np.cos(np.radians(la)),111132.])); nb=T.num_rows
print('buildings',nb,'corners',round((shapely.get_num_coordinates(G0)-1).mean(),2),'height known',np.mean([v is not None for v in T.column('height').to_pylist()]).round(3),'differences+brotli 0.1 m',round(outlines(G0)/nb,2))
A=table(T,rank)
for q,tau,GA in LEVELS:
    s=shapes(G0,q,tau,GA); r=[]
    for most in (512,4096):
        tot=ft=0; t0=time.time()
        for idx,ix,iy,K in cut(s['X'],s['Y'],q,most):
            b,mid,order=encode(s,idx,ix,iy,K,GA,fresh(prior.get(f'{q}'))); tot+=len(b)+8
            first=np.r_[True,np.diff(s['own'][idx[order]])!=0]&(s['hole'][idx[order]]==0); jj=idx[order][first]; B=A[:,s['own'][jj]].copy(); P,N=[z.copy() for z in prior['facts']]; S=np.zeros(8,np.int64); S[LIM]=255; buf=np.zeros(len(jj)*40+64,np.uint8); start(S,buf,0); known(S,buf,P,N,len(jj),ix[order][first],iy[order][first],B,NM); ft+=finish(S,buf)
        r.append((round(tot/nb,2),round(ft/nb,2)))
    print(f'{q} m: outline and facts, bytes a building, tiles of 512: {r[0]}, of 4096: {r[1]}  kinds {[round(float((s["kind"]==z).mean()),3) for z in range(3)]} overlap {s["iou"].mean():.3f} edge {s["err"].mean():.2f} m')
