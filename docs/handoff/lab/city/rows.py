"""How long the rows are, and how many houses stood at some dates in Manhattan."""
import json,glob,sys,numpy as np
A=sys.argv[1]; R=json.load(open(f'{A}/region.json')); c=R['coarse']; land=np.fromfile(f'{A}/land.u8',np.uint8); H=json.load(open('/home/user/lab/region/habits.json'))['houses']
G=[]
for f in glob.glob(f'{A}/squares/*.json'):
    for g in json.load(open(f))['gone']: G.append((g[1],g[2],g[3],g[6],g[7],g[11],g[12]))
G=np.array(G,float); wide=np.array([h['side']=='wall to wall' for h in H]); n=np.where(wide[G[:,0].astype(int)],np.rint(G[:,3]/7.6),1)
i=((G[:,1]-c['west'])//c['step']).astype(int); j=((G[:,2]-c['south'])//c['step']).astype(int); of=land[np.clip(j,0,c['high']-1)*c['wide']+np.clip(i,0,c['wide']-1)]
print(len(G),'elements',int(n.sum()),'houses')
for k,h in enumerate(H):
    a=G[:,0]==k
    if a.sum(): print(f"{h['name']:38s} {a.sum():7d} elements, {n[a].sum()/a.sum():.2f} houses each, alone {np.mean(n[a]==1):.2f}; stands {np.median(G[a,6]-G[a,5]):.0f} years")
for d in (1776,1800,1825,1850,1875,1890,1900,1925): 
    a=(G[:,5]<=d)&(d<G[:,6]); print(d,'Manhattan',int(n[a&(of==1)].sum()),'houses in',int((a&(of==1)).sum()),'elements; Brooklyn',int(n[a&(of==2)].sum()),'in',int((a&(of==2)).sum()))
