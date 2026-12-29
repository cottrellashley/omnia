import json,sys,re,html
for p in sys.argv[1:]:
    try: d=json.load(open(p))
    except Exception as e: print("##",p,"ERR",e,open(p,errors='replace').read()[:160]); continue
    items=d.get('data'); items=items if isinstance(items,list) else [items] if items else []
    if not items: print("##",p,"NONE",str(d)[:200])
    for it in items:
        a=it['attributes']
        desc=' '.join((x.get('description') or '') for x in a.get('descriptions',[])); desc=re.sub(r'\s+',' ',html.unescape(re.sub(r'<[^>]+>',' ',desc)))
        print("##",a.get('doi'),"|",(a.get('titles') or [{}])[0].get('title'),"|",a.get('publicationYear'),"| publisher",a.get('publisher'),"| sizes",a.get('sizes'),"| v",a.get('version'))
        print("   RIGHTS:",[(r.get('rights'),r.get('rightsUri'),r.get('rightsIdentifier')) for r in a.get('rightsList',[])])
        print("   URL:",a.get('url')); print("   DESC:",desc[:700])
