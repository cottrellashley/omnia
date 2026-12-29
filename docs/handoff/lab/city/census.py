"""Houses that the answer has standing at a date, gone ones and those of today, by county."""
import json,glob,sys,numpy as np
A,F=sys.argv[1:3]; R=json.load(open(f'{A}/region.json')); c=R['coarse']; land=np.fromfile(f'{A}/land.u8',np.uint8); names=[l['name'] for l in json.load(open(F+'/region.json'))['lands']]; H=json.load(open('habits.json'))['houses']
wide=np.array([h['side']=='wall to wall' for h in H]); dwell=np.array([h['looks']['use'] not in('barn',) for h in H]); G=[];N=[]
def of(x,y): i=((x-c['west'])//c['step']).astype(int); j=((y-c['south'])//c['step']).astype(int); return land[np.clip(j,0,c['high']-1)*c['wide']+np.clip(i,0,c['wide']-1)]
for f in glob.glob(f'{A}/squares/*.json'):
    q=json.load(open(f)); G+=[(g[1],g[2],g[3],g[6],g[11],g[12]) for g in q['gone']]
    if q['buildings']:
        P={b['id']:b['ring'][0] for b in json.load(open(f'{F}/squares/'+f.split('/')[-1]))['buildings']}; N+=[(*P[i],y) for i,y in q['buildings']]
G=np.array(G,float); N=np.array(N,float); n=np.where(wide[G[:,0].astype(int)],np.maximum(1,np.rint(G[:,3]/7.6)),1)*dwell[G[:,0].astype(int)]; lg,ln=of(G[:,1],G[:,2]),of(N[:,0],N[:,1])
for d in (1850,1860,1870,1880,1890,1900,1910,1920):
    a=(G[:,4]<=d)&(d<G[:,5]); print(d,{k:(int(n[a&(lg==i)].sum()),int(((N[:,2]<=d)&(ln==i)).sum())) for i,k in enumerate(names,1)},'all',int(n[a].sum()+(N[:,2]<=d).sum()))
