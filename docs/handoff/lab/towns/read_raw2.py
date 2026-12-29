import json,pickle
d=json.load(open('/home/user/lab/data/stadester/stadester-raw.json')); out=[]
for k,c in d.items():
    p=c.get('population') or {}; o=c.get('other_names') or []
    if isinstance(o,dict): o=list(o.values())
    if isinstance(o,str): o=[o]
    out.append(dict(name=c.get('name'),also=[str(x) for x in o],country=c.get('country'),at=tuple(c.get('coords') or ()),type=c.get('type'),part_of=c.get('is_agglomeration_of'),people={int(y):float(v) for y,v in p.items() if v},found=c.get('found.yr') or c.get('year first')))
pickle.dump(out,open('raw2.pkl','wb'),protocol=5); print(len(out)); print([ (x['name'],x['found'],x['part_of']) for x in out if x['found']][:12])
