"""A small world with nothing but the Earth, its picture of today, and the old ones round New York: make_world.py <folded.jsonl> <out folder>"""
import json, os, shutil, sys, yaml
JS,OUT=sys.argv[1:3]; C='/home/user/omnia/content/cosmos/'
os.makedirs(OUT+'/earth',exist_ok=True); shutil.copy('/home/user/lab/earth-drawn/world.yaml',OUT+'/world.yaml')
docs=[d for d in yaml.safe_load_all(open(C+'earth.yaml')) if d]; m=next(d for d in docs if d.get('part')=='map on a globe' and d.get('picture'))
sheets=[]
for s in m['picture']['sheets']:
    shutil.copy(C+s['folded'],OUT+'/'+s['folded']); sheets.append(s)
rows=[json.loads(l) for l in open(JS)]; years=sorted({r['year'] for r in rows if r['year']!='light'}); last=years[-1]
def sheet(r,life,takes=None):
    shutil.copy(os.path.join(os.path.dirname(JS),r['folded']),OUT+'/earth/'+r['folded'])
    q={k:r[k] for k in('face','level','x','y','across','up')}; q['life']=life
    if takes: q['takes']=f'{takes} years'
    q['folded']='earth/'+r['folded']; q['folded hash']=r['hash']; sheets.append(q)
# The first look holds until 1650. Each later one begins to come in when the one before has its own year, and is there in its own.
for r in rows:
    if r['year']=='light':
        # Today's look comes in as a lighter picture, since two pictures share the line then. Its own sharp one takes over at once.
        sheet(r,{'start':last,'end':1964},1964-last-1); sheet(r,{'start':1964,'end':1965}); continue
    i=years.index(r['year'])
    if i==0: sheet(r,{'end':1650}); continue
    start=1650 if i==1 else years[i-1]; sheet(r,{'start':start,'end':r['year']},r['year']-start-1)
json.dump([{'part':'map on a globe','name':'today','of':'block:earth/earth','detail':m['detail'],'picture':{'sheets':sheets},'evidence':[{'source':'block:earth/sentinel','sure':'measured'}]}],open(OUT+'/from-above.json','w'),indent=1)
print(len(sheets),'sheets',sum(r['bytes'] for r in rows)/1e6,'MB of old ones',{y:round(sum(r['bytes'] for r in rows if r['year']==y)/1e6,2) for y in years+['light']})
