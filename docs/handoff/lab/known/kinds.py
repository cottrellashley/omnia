"""What grew where in the last 800,000 years on the six sides of the cube: kinds.py [cells a side] -> kinds.npz, /tmp/kinds.jpg
For each cell: the kind with little ice, the kind in the cold, and how much ice it takes to change (0 to 1). Fitted by kinds and not by colours: the pair and the step that tell most of the 207 maps right."""
import numpy as np,cv2,sys,time
sys.path.insert(0,'/home/user/lab/globe'); from globe import F
t0=time.time(); N=int(sys.argv[1]) if len(sys.argv)>1 else 128
d=np.load('biomes.npz'); names=[str(n) for n in d['names']]; B=d['biome']; lon,lat=d['lon'],d['lat']; w=np.cos(np.radians(lat))
use=[i for i,n in enumerate(names) if n.endswith('k')]; years=np.array([int(names[i][:-1]) for i in use]); B=B[:,use]
land=B[:,0]>0; gone=np.array([(w[land&(B[:,j]==0)]).sum() for j in range(len(use))]); cold=gone/gone[list(years).index(22)]
order=np.argsort(cold); x=cold[order]; T=B[:,order]; n,m=T.shape; K=23
# How often each kind was there up to each step, and after it.
one=np.zeros((n,m+1,K),np.int16)
for k in range(1,K): one[:,1:,k]=np.cumsum(T==k,1)
total=one[:,-1]; below=one; above=total[:,None]-one
b=below[...,1:].max(-1)+above[...,1:].max(-1); b[:,:3]=-1; b[:,-3:]=-1   # a step needs some maps on either side
at=b.argmax(1); r=np.arange(n); single=total[:,1:].max(1); two=b[r,at]
warm=below[r,at][:,1:].argmax(1)+1; ice=above[r,at][:,1:].argmax(1)+1; whole=total[:,1:].argmax(1)+1
gain=(two-single)/np.maximum(total[:,1:].sum(1),1); same=(warm==ice)|(gain<.02); warm=np.where(same,whole,warm); ice=np.where(same,whole,ice)
edges=np.r_[0,(x[1:]+x[:-1])/2,x[-1]]; when=np.where(same,np.nan,edges[at])
right=np.where(same,single,two)/np.maximum(total[:,1:].sum(1),1); a=total[:,1:].sum(1)>0
now=B[:,0]; print('cells',n,'told right',round(float((right*w)[a].sum()/w[a].sum()),3),'with one kind for ever',round(float((single/np.maximum(total[:,1:].sum(1),1)*w)[a].sum()/w[a].sum()),3),'change',round(float(w[~same].sum()/w.sum()),3),'today right',round(float((w*(warm==now))[land].sum()/w[land].sum()),3))
print('steps',np.nanpercentile(when,(5,25,50,75,95)).round(2)); np.savez('kinds-half.npz',warm=warm.astype(np.uint8),ice=ice.astype(np.uint8),when=when.astype(np.float32),now=now.astype(np.uint8),lon=lon,lat=lat,ice22=B[:,list(years).index(22)])
print(round(time.time()-t0,1),'s')
