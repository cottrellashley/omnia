import json,time,pickle,collections
t=time.time(); d=json.load(open('/home/user/lab/data/stadester/stadester-raw.json')); print(len(d),round(time.time()-t,1))
out=[]; kinds=collections.Counter(); fields=collections.Counter()
for k,c in d.items():
    fields.update(c.keys()); kinds[c.get('type')]+=1
    p=c.get('population') or {}; a=c.get('area') or {}
    out.append((c.get('name'),c.get('country'),tuple(c.get('coords') or ()),c.get('type'),{int(y):v for y,v in p.items()},{int(y):v for y,v in a.items()}))
pickle.dump(out,open('stadester-raw.pkl','wb'),protocol=5)
print(kinds.most_common(20)); print(fields.most_common(40)); print(round(time.time()-t,1))
