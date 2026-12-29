"""Counts what the note on the towns claims."""
import numpy as np, csv, zlib, yaml
k=list(yaml.safe_load_all(open('/home/user/trees/towns/content/cosmos/known-ground.yaml',encoding='utf8')))
def find(o):
    for b in (o.values() if isinstance(o,dict) else o if isinstance(o,list) else []):
        if isinstance(b,list) and len(b)==34 and all(isinstance(x,(int,str)) for x in b): return b
        r=find(b)
        if r: return r
Y=find(k)
if isinstance(Y[0],str):
    import re
    Y=[(-1 if re.search('BC|before',str(y)) else 1)*int(re.sub(r'\D','',str(y))) for y in Y]
Y=np.array(Y); print(list(Y))
z=np.load('kept.npz',allow_pickle=True); p=np.load('people.npz'); first=np.append(p['first'],[9999]*50); i=z['i']; f=first[i]; R=z['R']
stand=lambda y:R[int(np.where(Y==y)[0][0])]>0
for y in (1,500,1000,1500,1800):
    if y in Y: s=stand(y); print(y,'stand',int(s.sum()),'of them counted by then',int((s&(f<=y)).sum()))
now=stand(2020); older=np.array([(R[:,t][Y<f[t]]>0).any() for t in range(len(i))]); print('today',int(now.sum()),'stand on some date before their first count',int((now&older).sum()))
rows=list(csv.reader(open('out/towns.csv',encoding='utf8')))[1:]
names='\n'.join(r[0] for r in rows).encode(); print('names',len(names),'deflated',len(zlib.compress(names,9)))
