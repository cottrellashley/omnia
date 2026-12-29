# Everything of one sort that the open map holds in a box of degrees: name w s e n sorts...
import sys; sys.path.insert(0,'/home/user/lab/tools')
from ovfs import *; import numpy as np, time, os, pyarrow as pa, pyarrow.compute as pc
name=sys.argv[1]; w,s,e,n=map(float,sys.argv[2:6]); sorts=sys.argv[6:]; D=f'/home/user/lab/data/{name}'; os.makedirs(D,exist_ok=True)
COLS=dict(building=['height','num_floors','subtype','class','roof_shape','roof_color','facade_color'],segment=['subtype','class','subclass'],water=['subtype','class'],land=['subtype','class'],land_use=['subtype','class'],infrastructure=['subtype','class'],land_cover=['subtype'],building_part=['height','num_floors'])
def job(x):
    t,p,g=x
    for k in range(4):
        try:
            f=pq.ParquetFile(F.open_input_file(p),pre_buffer=True); T=f.read_row_group(g,columns=['id','geometry','bbox']+[c for c in COLS[t] if c in f.schema_arrow.names]); b=T.column('bbox').combine_chunks()
            m=pc.and_(pc.and_(pc.less(b.field('xmin'),e),pc.greater(b.field('xmax'),w)),pc.and_(pc.less(b.field('ymin'),n),pc.greater(b.field('ymax'),s))); return T.filter(m).drop_columns(['bbox'])
        except Exception as ex: err=str(ex)[:200]; time.sleep(2)
    print('failed',t,g,err); return None
t0=time.time()
for t in sorts:
    I=index(t); J=[(t,p,x[0]) for p,v in I.items() for x in v if x[2]<e and x[3]>w and x[4]<n and x[5]>s]
    with cf.ThreadPoolExecutor(12) as ex: R=[x for x in ex.map(job,J) if x is not None and x.num_rows]
    if R: T=pa.concat_tables(R,promote_options='default'); pq.write_table(T,f'{D}/{t}.parquet',compression='zstd'); print(name,t,'groups',len(J),'rows',T.num_rows,round(time.time()-t0),'s',flush=True)
    else: print(name,t,'none',len(J),flush=True)
