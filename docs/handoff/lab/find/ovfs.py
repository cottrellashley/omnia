# Anonymous access to the open Overture map on S3
import pyarrow.fs as fs, pyarrow.parquet as pq, json, os, time, concurrent.futures as cf
REL='2026-12-16.0'
F=fs.S3FileSystem(anonymous=True,region='us-west-2',proxy_options=None)
ROOT=f'overturemaps-us-west-2/release/{REL}'
TH=dict(building='buildings',building_part='buildings',segment='transportation',water='base',land='base',land_use='base',land_cover='base',infrastructure='base',division_area='divisions',address='addresses')
def files(t):
    return [f for f in F.get_file_info(fs.FileSelector(f'{ROOT}/theme={TH[t]}/type={t}')) if f.path.endswith('.parquet')]
def index(t,cache='/home/user/lab/data/ov'):
    p=f'{cache}/index_{t}.json'
    if os.path.exists(p): return json.load(open(p))
    fl=files(t)
    def one(f):
        m=pq.ParquetFile(F.open_input_file(f.path)).metadata; n=m.row_group(0).num_columns
        cols={m.row_group(0).column(i).path_in_schema:i for i in range(n)}
        k=[cols[c] for c in ('bbox.xmin','bbox.xmax','bbox.ymin','bbox.ymax')]; out=[]
        for g in range(m.num_row_groups):
            r=m.row_group(g); s=[r.column(i).statistics for i in k]
            out.append([g,r.num_rows,s[0].min,s[1].max,s[2].min,s[3].max])
        return f.path,out
    with cf.ThreadPoolExecutor(32) as ex: d=dict(ex.map(one,fl))
    json.dump(d,open(p,'w')); return d
