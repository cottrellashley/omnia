"""The tall houses whose year is worked out: tall_guessed.py <facts> <answer> <least height>. One line each: height, year, where, name, address."""
import sys,json,glob,collections
F,A,least=sys.argv[1],sys.argv[2],float(sys.argv[3])
have={}
for f in glob.glob(f'{F}/squares/*.json'):
    q=f.split('/')[-1]; d=json.load(open(f)); a=json.load(open(f'{A}/squares/{q}')) ; y=dict((r[0],r[1]) for r in a['buildings'])
    for b in d['buildings']:
        if b['height']>=least: have[b['id']]=(b['height'],y.get(b['id']),b.get('built'),sum(p[0] for p in b['ring'])/len(b['ring']),sum(p[1] for p in b['ring'])/len(b['ring']))
print(len(have),'houses',sum(1 for v in have.values() if v[2]),'known',collections.Counter(int((v[1] or 0)//10*10) for v in have.values() if not v[2]))
json.dump(have,open('/tmp/tall_houses.json','w'))
