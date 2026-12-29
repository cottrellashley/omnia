"""Writes the old looks as sheets of the Earth's recipe: to_yaml.py <all.jsonl> <folder of the files> <repo>"""
import json, os, shutil, sys
rows=[json.loads(l) for l in open(sys.argv[1])]; src,repo=sys.argv[2:4]; years=sorted({r['year'] for r in rows if r['year']!='light'}); last=years[-1]
out=repo+'/content/cosmos/earth/new-york'; os.makedirs(out,exist_ok=True); o=[]
def sheet(r,life,takes=None):
    name=f"{r['level']}-{'twin' if r['year']=='light' else r['year']}.folded"; shutil.copy(f"{src}/{r['folded']}",f'{out}/{name}')
    o.append('    - {\n        face: 3,\n'+''.join(f'        {k}: {r[k]},\n' for k in('level','x','y','across','up'))+'        life: { '+', '.join(f'{k}: {v}' for k,v in life.items())+' },\n'+(f'        takes: {takes} years,\n' if takes else '')+f'        folded: earth/new-york/{name},\n        folded hash: {r["hash"]},\n      }}\n')
rows.sort(key=lambda r:(r['level'],r['year'] if r['year']!='light' else 9999))
for r in rows:
    if r['year']=='light': sheet(r,{'start':last,'end':1964},1964-last-1); sheet(r,{'start':1964,'end':1965}); continue
    i=years.index(r['year'])
    if i==0: sheet(r,{'end':1650}); continue
    start=1650 if i==1 else years[i-1]; sheet(r,{'start':start,'end':r['year']},r['year']-start-1)
p=repo+'/content/cosmos/earth.yaml'; s=open(p).read(); at=s.index('\nevidence:\n  - { source: block:cosmos/sentinel-mosaic')+1
head='''    # How the ground round New York looked before. Each look comes in slowly over the one before it. The last goes over into
    # a lighter twin of today's picture, because two pictures share the line during a change. Then the sharp one takes over.
'''
s=s[:at]+head+''.join(o)+s[at:]; open(p,'w').write(s); print(len(o),'sheets',sum(os.path.getsize(f'{out}/{f}') for f in os.listdir(out))/1e6,'MB')
