import sys; sys.path.insert(0,'/home/user/scratch/drift')
from load import *
from collections import Counter
print(type(d['plates'][0]['turn'][0]), len(d['plates'][0]['turn']), len(d['plates'][0]['at']), d['plates'][0]['turn'][:8])
for k in ['coast','continent']:
    print(k, Counter((s['from'],s['to']) for s in d['shapes'] if s['kind']==k).most_common(12))
A={}
for i,s in enumerate(d['shapes']): A[i]=abs(area(ring(s)))*6371**2/1e6
for at in [0,50e6,100e6,200e6,300e6,400e6,500e6,540e6,600e6,800e6,1000e6,1300e6,1600e6,1800e6]:
    row=[]
    for k in ['coast','continent']:
        idx=[i for i,s in enumerate(d['shapes']) if s['kind']==k and s['from']>=at>=s['to']]
        big=[i for i in idx if A[i]>0.5]
        row.append(f"{k}: {len(idx)} shapes, {len(set(d['shapes'][i]['plate'] for i in idx))} plates, {sum(A[i] for i in idx):.0f} Mkm2; over 0.5 Mkm2: {len(big)} shapes on {len(set(d['shapes'][i]['plate'] for i in big))} plates, {sum(A[i] for i in big):.0f}")
    print(int(at/1e6), ' | '.join(row))
