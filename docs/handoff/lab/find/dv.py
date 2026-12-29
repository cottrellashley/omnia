import sys, json, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor
def q(s):
    u='https://dataverse.harvard.edu/api/search?q='+urllib.parse.quote(s)+'&type=dataset&per_page=12'
    r=urllib.request.Request(u,headers={'User-Agent':'research-client/1.0'})
    try: return json.load(urllib.request.urlopen(r,timeout=60))
    except Exception as e: return {'err':str(e)}
with ThreadPoolExecutor(6) as ex:
    for s,d in zip(sys.argv[1:],ex.map(q,sys.argv[1:])):
        print('=====',s, d.get('err',''), d.get('data',{}).get('total_count'))
        for i in d.get('data',{}).get('items',[]):
            print(i.get('global_id'),'|',i.get('published_at','')[:10],'|',i.get('name','')[:140])
