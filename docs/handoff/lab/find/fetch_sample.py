# Random groups of rows of the world's buildings, kept on disk. Set a: to learn the starting chances from. Set b: to measure on.
import sys; sys.path.insert(0,'/home/user/lab/tools')
from ovfs import *; import numpy as np, time, os
D='/home/user/lab/data/ov/sample'; I=index('building'); L=[(p,x[0],x[1],x[2:]) for p,v in I.items() for x in v]; w=np.array([x[2] for x in L],float)
r=np.random.default_rng(20261228); js=r.choice(len(L),136,replace=False,p=w/w.sum()); jobs=[('b' if k<96 else 'a',k,L[j]) for k,j in enumerate(js)]
cols=['geometry','height','num_floors','subtype','class','roof_shape','roof_height','facade_color','roof_color','min_height']
json.dump([[s,k,j[0].split('/')[-1],j[1],j[2],j[3]] for s,k,j in jobs],open(f'{D}/list.json','w'))
def one(x):
    s,k,(p,g,n,bb)=x; f=f'{D}/{s}_{k:03d}.parquet'
    if os.path.exists(f): return 0
    for t in range(4):
        try:
            T=pq.ParquetFile(F.open_input_file(p),pre_buffer=True).read_row_group(g,columns=cols); pq.write_table(T,f+'.tmp',compression='zstd'); os.rename(f+'.tmp',f); return n
        except Exception as e: err=str(e)[:200]; time.sleep(2)
    print('failed',k,err,flush=True); return 0
t0=time.time(); tot=0
with cf.ThreadPoolExecutor(16) as ex:
    for i,n in enumerate(ex.map(one,jobs)):
        tot+=n
        if i%16==15: print(i+1,tot,round(time.time()-t0),'s',flush=True)
print('done',tot,round(time.time()-t0),'s')
