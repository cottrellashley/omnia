import csv,collections,numpy as np
P={int(r['place_id']):r for r in csv.DictReader(open('/home/user/lab/data/reba/places.csv'))}
E=collections.defaultdict(list)
for r in csv.DictReader(open('/home/user/lab/data/reba/estimates.csv')): E[int(r['place_id'])].append((int(r['year']),r['source'],int(r['population'])))
print(len(P),sum(map(len,E.values())))
import sys
for n in sys.argv[1:]:
    for i,p in P.items():
        if n.lower() in (p['name'].lower(),*[x.strip().lower() for x in p['other_names'].split(',')]): print(p['name'],p['country'],p['lat'],p['lon'],p['certainty'],sorted(E[i])[:30])
y=[a for v in E.values() for a,_,_ in v]; print(np.percentile(y,[0,5,10,25,50,75,100])); print(sum(1 for v in E.values() if min(a for a,_,_ in v)<=500),'places before 500;',sum(1 for v in E.values() if min(a for a,_,_ in v)<=-1000),'before 1000 BC')
