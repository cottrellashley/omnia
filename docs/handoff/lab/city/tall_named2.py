"""Lists tall houses without a known year, with a name or the nearest address: tall_named2.py <least height> <from> <to>"""
import json,sys,numpy as np,pyarrow.parquet as pq,shapely,pyproj,os
H=json.load(open('/tmp/tall_houses.json')); N=json.load(open('/tmp/tall_names.json'))
G=[(k,*v) for k,v in H.items() if not v[2] and v[0]>=float(sys.argv[1])]; G.sort(key=lambda g:-g[1])
P=pyproj.Transformer.from_crs('EPSG:4326','+proj=aeqd +lat_0=40.6842 +lon_0=-73.9986 +datum=WGS84 +units=m',always_xy=True)
C='/tmp/addr.npz'
if not os.path.exists(C):
    t=pq.read_table('/home/user/lab/data/five/address.parquet',columns=['geometry','number','street'])
    g=shapely.from_wkb(np.array(t.column('geometry').to_pylist(),dtype=object)); x,y=P.transform(shapely.get_x(g),shapely.get_y(g))
    np.savez(C,x=x,y=y,a=np.array([f'{n} {s}' for n,s in zip(t.column('number').to_pylist(),t.column('street').to_pylist())]))
A=np.load(C); T=shapely.STRtree(shapely.points(A['x'],A['y']))
for i,(k,h,yr,_,x,y) in enumerate(G):
    if not int(sys.argv[2])<=i<int(sys.argv[3]): continue
    q=T.query_nearest(shapely.Point(x,y),max_distance=80); ad=str(A['a'][q[0]]) if len(q) else ''
    print(f"{k[:6]} {h:.0f} {round(yr or 0)} {(N.get(k) or '')[:34]}; {ad.replace('AVENUE','AV').replace('STREET','ST').title()}")
