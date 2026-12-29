import json,glob,os,shutil
R='/tmp/ny/throughpack8'; A='/tmp/ny/ages/out'; REPO='/home/user/wt/final'
keep={'trees'}
def write(p,x):
    os.path.exists(p) and os.remove(p)   # never through a hard link
    json.dump(x,open(p,'w'),separators=(',',':'),ensure_ascii=False)
# today's crowds: trees alone
kept=0
for p in sorted(glob.glob(R+'/ground/crowds-*.json')):
    out=[]
    for r in json.load(open(p)):
        r=dict(r); r['crowds']=[c for c in r['crowds'] if c['name'] in keep]
        if r['crowds']: out.append(r); kept+=sum(len(c['groups']) for c in r['crowds'])
    if out: write(p,out)
    else: os.remove(p)
names=set()
for p in sorted(glob.glob(A+'/[0-9]*.json')):
    shutil.copy(p,R+'/ground/ages-'+os.path.basename(p))
    x=json.load(open(p)); x=x if isinstance(x,list) else [x]
    for r in x: names|={c['name'] for c in r['crowds']}
looks=json.load(open(A+'/looks.json')); looks=looks if isinstance(looks,list) else looks['crowds']
d=json.load(open(R+'/ground.json'))
main=next(r for r in d if 'styles' in r)
own=json.load(open(REPO+'/content/new-york/ground.json')); own=own if isinstance(own,list) else [own]
theirs=next(r for r in own if 'styles' in r)
by={c['name']:c for c in json.load(open('/tmp/ny/throughpack7/ground.json'))[[('styles' in r) for r in d].index(True)]['crowds']}
for c in looks: by[c['name']]=c
print('named without a look',sorted(names-set(by)),'look without a group',sorted(set(by)-names-keep))
main['crowds']=[c for n,c in by.items() if n in names or n in keep]
parts=main['parts']; have={p['name'] for p in parts} if isinstance(parts,list) else set(parts)
new=[p for p in theirs['parts'] if p['name'] not in have] if isinstance(parts,list) else {k:v for k,v in theirs['parts'].items() if k not in have}
print('parts added',[p['name'] for p in new] if isinstance(new,list) else list(new))
main['parts']=parts+new if isinstance(parts,list) else {**parts,**new}
mine={s['name'] if isinstance(s,dict) and 'name' in s else None for s in main['layers']}
write(R+'/ground.json',d); print('groups of trees kept',kept,'crowds',len(main['crowds']))
