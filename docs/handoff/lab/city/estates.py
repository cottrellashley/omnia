"""The named pieces of land with houses on them (estates), with how many buildings of today lie in each."""
import json,sys,glob,numpy as np,pyarrow.parquet as pq,shapely,pyproj
from shapely import STRtree
t=pq.read_table('/home/user/lab/data/five/land_use.parquet'); print(t.column_names)
nm=[(n or {}).get('primary') for n in t['names'].to_pylist()]; sub=t['subtype'].to_pylist(); cl=t['class'].to_pylist()
g=shapely.from_wkb(t['geometry'].to_pylist()); P=pyproj.Transformer.from_crs('EPSG:4326','+proj=aeqd +lat_0=40.6842 +lon_0=-73.9986 +datum=WGS84 +units=m',always_xy=True)
keep=[i for i in range(len(g)) if nm[i] and sub[i] in('residential','developed') and shapely.get_dimensions(g[i])==2]
g=shapely.transform(g[np.array(keep)],lambda c:np.stack(P.transform(c[:,0],c[:,1]),1)); names=[nm[i] for i in keep]; tr=STRtree(g)
pts=[]; ids=[]; built=[]; hs=[]
for f in glob.glob('facts6/squares/*.json'):
    for b in json.load(open(f))['buildings']:
        r=np.array(b['ring']); pts.append(r.mean(0)); ids.append(b['id']); built.append(b.get('built')); hs.append(b['height'])
q=tr.query(shapely.points(np.array(pts)),predicate='within'); 
import collections
c=collections.defaultdict(list)
for i,j in zip(*q): c[int(j)].append(int(i))
out=[]
for j,v in c.items(): p=g[j].centroid; out.append((names[j],round(p.x),round(p.y),round(g[j].area),len(v),sum(built[i] is not None for i in v),round(float(np.mean([hs[i] for i in v])),1),[ids[i] for i in v]))
json.dump(out,open('/tmp/named/estates.json','w')); print(len(names),len(out),sum(o[4] for o in out))
print(' | '.join(f'{o[0][:38]} {o[4]} {o[6]:.0f}m' for o in sorted(out,key=lambda o:-o[4]*o[6])[:420] if o[4]>=2 and o[6]>=9))
