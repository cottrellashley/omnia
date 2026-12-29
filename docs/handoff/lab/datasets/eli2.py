import json,re,collections
d=json.load(open('/home/user/research/scratch-C/gh/eli.raw'))
c=collections.Counter(f['properties'].get('category') for f in d['features']); print(c)
print("== HISTORIC MAPS")
for f in d['features']:
    p=f['properties']
    if p.get('category')=='historicmap':
        print(p.get('country_code'),'|',p.get('name')[:80],'|',p.get('start_date'),p.get('end_date'),'| lic',p.get('license_url'),'|',((p.get('attribution') or {}).get('text') or '')[:70],'| perm',p.get('permission_osm'))
print("== HISTORIC PHOTO by country, national-looking")
r=collections.defaultdict(list)
for f in d['features']:
    p=f['properties']
    if p.get('category')=='historicphoto':
        r[p.get('country_code')].append((p.get('name'),p.get('start_date'),p.get('license_url')))
for k,v in sorted(r.items(),key=lambda x:str(x[0])):
    v=[x for x in v if (x[1] or '9999')<'1975' or re.search(r'19[2-6]\d',x[0] or '')]
    if v: print(k,len(v),[ (a[:55],b,(l or '')[:80]) for a,b,l in v][:5])
