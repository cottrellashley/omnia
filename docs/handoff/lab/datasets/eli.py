import json,re
d=json.load(open('/home/user/research/scratch-C/gh/eli.raw'))
rows=[]
for f in d['features']:
    p=f['properties']; n=p.get('name','')
    yr=(p.get('start_date'),p.get('end_date'))
    s=' '.join(str(p.get(k,'')) for k in ('name','id','description','category','attribution','url'))
    if re.search(r'nls\.uk|national library of scotland|siegfried|dufour|cassini|etat|état|messtisch|arcanum|mapire|military survey|USGS Topo|konjaku|ktgis|gsi\.go\.jp|swisstopo|geo\.admin|historic|1:25|army map|soviet|survey of india|GSGS',s,re.I):
        rows.append((p.get('country_code'),n,yr,p.get('license_url'),(p.get('attribution') or {}).get('text'),(p.get('attribution') or {}).get('url'),p.get('permission_osm'),(p.get('url') or '')[:110]))
print(len(rows))
for r in sorted(rows,key=lambda r:(str(r[0]),str(r[1])))[:140]: print(r)
