import json,sys,re,html
p=sys.argv[1]; want=sys.argv[2] if len(sys.argv)>2 else None; n=int(sys.argv[3]) if len(sys.argv)>3 else 6000
d=json.load(open(p))
recs = d['hits']['hits'] if 'hits' in d and isinstance(d.get('hits'),dict) else [d]
for r in recs:
    if want and str(r.get('id'))!=want: continue
    m=r['metadata']
    t=re.sub(r'<br\s*/?>|</p>|</li>|</h\d>','\n',m.get('description',''))
    t=html.unescape(re.sub(r'<[^>]+>','',t))
    print("##",r['id'],m['title'],m.get('license')); print(t[:n])
    print("NOTES:",html.unescape(re.sub(r'<[^>]+>','',m.get('notes','') or ''))[:1500])
    print("----")
