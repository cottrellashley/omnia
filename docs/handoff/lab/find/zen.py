import sys, json, urllib.parse, urllib.request, re, html
def q(s, size=12, sort='bestmatch', extra=''):
    u='https://zenodo.org/api/records?q='+urllib.parse.quote(s)+f'&size={size}&sort={sort}'+extra
    r=urllib.request.Request(u,headers={'User-Agent':'research-client/1.0'})
    return json.load(urllib.request.urlopen(r,timeout=60))
for s in sys.argv[1:]:
    print('=====',s)
    try:
        d=q(s)
    except Exception as e:
        print('ERR',e); continue
    for h in d['hits']['hits']:
        m=h['metadata']
        fs=h.get('files',[]) or []
        tot=sum(f.get('size',0) for f in fs)
        lic=(m.get('license') or {}).get('id')
        print(h['id'],'|',m.get('publication_date'),'|',lic,'|',f'{tot/1e6:.1f}MB',len(fs),'|',m['title'][:150])
