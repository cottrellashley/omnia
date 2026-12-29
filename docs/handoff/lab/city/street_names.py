"""The names of streets by the id of their piece: street_names.py <answer> <out.json>"""
import json,re,sys,pyarrow.parquet as pq,pyarrow.compute as pc,pyarrow as pa
S=json.load(open(sys.argv[1]+'/region.json'))['streets']; ids={re.split('[/#]',s['id'])[0] for s in S}
t=pq.read_table('/home/user/lab/data/five/segment.parquet',columns=['id','names'])
print(t.schema.field('names').type, len(ids), next(iter(ids)), t.column('id')[0])
t=t.filter(pc.is_in(t.column('id'),value_set=pa.array(list(ids)))); n={}
for r in t.to_pylist():
    v=r['names']; v=v.get('primary') if isinstance(v,dict) else v
    if v: n[r['id']]=v
print(len(t),len(n)); json.dump(n,open(sys.argv[2],'w'))
