import sys, json, urllib.request, re, html
from concurrent.futures import ThreadPoolExecutor
def get(i):
    r=urllib.request.Request(f'https://zenodo.org/api/records/{i}',headers={'User-Agent':'research-client/1.0'})
    return json.load(urllib.request.urlopen(r,timeout=60))
L=int(sys.argv[1])
with ThreadPoolExecutor(5) as ex:
    for i,d in zip(sys.argv[2:],ex.map(get,sys.argv[2:])):
        m=d['metadata']
        print('#####',i,m['title'],'|',m.get('publication_date'),'|',(m.get('license') or {}).get('id'),'|',[c['name'] for c in m.get('creators',[])][:4])
        t=re.sub(r'<[^>]+>',' ',html.unescape(m.get('description','')))
        t=re.sub(r'\s+',' ',t)
        print(t[:L])
        for f in d.get('files',[]):
            print('   ',f['key'],f'{f["size"]/1e6:.2f}MB',f['links']['self'])
