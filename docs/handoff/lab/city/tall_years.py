"""Gives tall houses their true years: tall_years.py <facts in> <table of years> <facts out>. A line of the table: the first six signs of the id, the year, a name."""
import json,sys,os,glob,shutil
src,table,out=sys.argv[1:4]
Y={l.split()[0]:int(l.split()[1]) for l in open(table) if l.strip()}; done=set(); clash=0
os.makedirs(f'{out}/squares',exist_ok=True)
for f in glob.glob(f'{src}/squares/*.json'):
    d=json.load(open(f))
    for b in d['buildings']:
        y=Y.get(b['id'][:6])
        if y and b['height']>=90 and not b.get('built'): b['built']=[y,y+1]; done.add(b['id'][:6])
    json.dump(d,open(f'{out}/squares/{os.path.basename(f)}','w'),separators=(',',':'))
for n in('ways.json','drawn.json','region.json'): shutil.copy(f'{src}/{n}',f'{out}/{n}')
print(len(Y),'in the table,',len(done),'given,','not found:',sorted(set(Y)-done)[:20])
