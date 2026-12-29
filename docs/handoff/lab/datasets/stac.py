import json,sys,re
for p in sys.argv[1:]:
    d=json.load(open(p)); s=d.get('summaries',{})
    print("##",d.get('id'),"| license:",d.get('license'),"| extent",json.dumps(d.get('extent',{}).get('temporal')),"| gsd",s.get('gsd'))
    print("  TERMS:",re.sub(r'\s+',' ',d.get('gee:terms_of_use','') or '')[:1500])
    print("  DESC:",re.sub(r'\s+',' ',d.get('description',''))[:1100])
    print("  LINKS:",[ (l.get('rel'),l.get('href')) for l in d.get('links',[]) if l.get('rel') in ('license','source','cite-as')][:4])
