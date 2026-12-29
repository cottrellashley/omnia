import sys,json,urllib.request
for d in sys.argv[1:]:
    u=f'https://dataverse.harvard.edu/api/datasets/:persistentId/?persistentId=doi:{d}'
    try:
        r=json.load(urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'research-client/1.0'}),timeout=50))['data']['latestVersion']
    except Exception as e: print(d,'ERR',e); continue
    m={f['typeName']:f['value'] for f in r['metadataBlocks']['citation']['fields']}
    print('=====',d,m['title'],'|',(r.get('license') or {}).get('name') if isinstance(r.get('license'),dict) else r.get('license'),'|',str(r.get('termsOfUse'))[:200]); print(str(m.get('dsDescription'))[:900])
    for f in r['files'][:60]: q=f['dataFile']; print('   ',q['id'],q['filename'],round(q['filesize']/1e6,2),'MB')
