"""How cold it must be for each spot to look as it did at the height of the last ice age: cold_when.py -> cold-when.npz, /tmp/cold-when.jpg
Coldness is told by how much ice lay on the land, out of the same maps: 0 as today, 1 as 22,000 years ago."""
import numpy as np,cv2
d=np.load('biomes.npz'); names=[str(n) for n in d['names']]; B=d['biome']; lat=d['lat']; w=np.cos(np.radians(lat))
use=[i for i,n in enumerate(names) if n.endswith('k')]; years=np.array([int(names[i][:-1]) for i in use]); B=B[:,use]
land=B[:,0]>0; gone=np.array([(w[land&(B[:,j]==0)]).sum() for j in range(len(use))]); cold=gone/gone[list(years).index(22)]
for y in (0,2,4,6,8,10,12,14,16,18,20,22,24,28,40,60,80,100,112,124,128,132,140,200,240,328,340,404,428,628): print(y,round(float(cold[list(years).index(y)]),2),end='  ')
print()
# a colour for each kind, and where each spot lies on the way from its colour of today to that of the cold
mean=np.zeros((23,3)); s=np.load('cold.npz'); 
import runpy
M={1:(135,112,86),2:(92,85,67),3:(51,64,48),4:(61,71,54),5:(78,82,62),6:(107,94,73),7:(48,60,43),8:(55,64,47),9:(61,68,50),10:(66,70,53),11:(74,74,56),12:(88,82,63),13:(112,97,75),14:(51,60,43),15:(56,64,47),16:(52,63,46),17:(59,66,50),18:(67,69,54),19:(98,87,68),20:(59,64,47),21:(109,90,70),22:(80,80,60)}
for k,v in M.items(): mean[k]=v
warm,ice=mean[B[:,0]],mean[B[:,list(years).index(22)]]; way=ice-warm; far=(way**2).sum(1); k=(far>150)&(B[:,0]>0)&(B[:,list(years).index(22)]>0); print('spots that change their look',k.sum(),'of',land.sum(), 'by area',round(float(w[k].sum()/w[land].sum()),3))
x=np.sort(cold); order=np.argsort(cold); C=mean[B[k][:,order]]; there=B[k][:,order]>0
y=((C-warm[k][:,None])*way[k][:,None]).sum(-1)/far[k][:,None]; y=np.clip(np.where(there,y,np.nan),0,1)
# the step that fits best: below it 0, from it on 1
a=np.where(np.isnan(y),0,y); b=np.where(np.isnan(y),0,1-y); left=np.cumsum(np.c_[np.zeros(len(a)),a],1); right=b.sum(1)[:,None]-np.cumsum(np.c_[np.zeros(len(b)),b],1); err=left+right; at=err.argmin(1)
edges=np.r_[0,(x[1:]+x[:-1])/2,x[-1]]; when=edges[at]; n=(~np.isnan(y)).sum(1)
print('told right by one step',round(float(1-(err.min(1)/n).mean()),3),'when nothing changed',round(float(1-(a.sum(1)/n).mean()),3)); print('steps at',np.percentile(when,(5,25,50,75,95)).round(2))
W=np.full(len(lat),np.nan); W[k]=when; np.savez_compressed('cold-when.npz',when=W,cold=cold,years=years)
col=np.round((d['lon']+179.75)*2).astype(int); row=np.round((89.75-lat)*2).astype(int); g=np.zeros((360,720,3),np.uint8); g[:]=(110,84,50); g[row,col]=(70,70,70); q=np.clip(when*255,0,255).astype(np.uint8); g[row[k],col[k]]=cv2.applyColorMap(q[:,None],cv2.COLORMAP_VIRIDIS)[:,0]
cv2.imwrite('/tmp/cold-when.jpg',cv2.resize(g[:320],(1440,640),interpolation=cv2.INTER_NEAREST),[1,90])
