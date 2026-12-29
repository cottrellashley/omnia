import json,sys,re,html
for p in sys.argv[1:]:
    try:
        d=json.load(open(p))
    except Exception as e:
        print("##",p,"ERR",e, open(p,errors='replace').read()[:200]); continue
    recs = d['hits']['hits'] if 'hits' in d and isinstance(d.get('hits'),dict) else [d]
    for r in recs[:6]:
        m=r.get('metadata',{})
        desc=re.sub(r'<[^>]+>',' ',html.unescape(m.get('description','') or ''))
        desc=re.sub(r'\s+',' ',desc)
        files=r.get('files',[]) or []
        tot=sum((f.get('size') or f.get('filesize') or 0) for f in files)
        print("##",p.split('/')[-1],"| id",r.get('id'),"|",m.get('title'),"|",m.get('publication_date'),"| v",m.get('version'),"| licence",m.get('license'),"| access",m.get('access_right'),"| files",len(files),"| total MB",round(tot/1e6,1),"| doi",r.get('doi'))
        for f in files[:10]:
            print("     -",f.get('key') or f.get('filename'),round((f.get('size') or f.get('filesize') or 0)/1e6,2),"MB")
        print("   DESC:",desc[:900])
        if m.get('notes'): print("   NOTES:",re.sub(r'<[^>]+>',' ',m['notes'])[:400])
