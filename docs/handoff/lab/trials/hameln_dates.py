# How often does a place on the map change? One map of dates against six maps.
import numpy as np, brotli, io, time
from PIL import Image
t0=time.time()
Y=[1898,1974,1982,1996,2005,2017]
D='/home/user/lab/data/hameln/lbl_%d.npy'
L=[np.load(D%y,mmap_mode='r') for y in Y]
H,W=L[0].shape; k=10; h,w=H//k,W//k
# majority over 10x10 px for each class
def down(a):
    a=np.asarray(a[:h*k,:w*k]); c=np.stack([(a==v).reshape(h,k,w,k).sum((1,3)) for v in range(6)],-1)
    return c.argmax(-1).astype(np.uint8)
S=np.stack([down(a) for a in L]); np.save('/home/user/lab/data/hameln/small10.npy',S)
print('grid',S.shape,round(time.time()-t0,1),'s')
def br(b): return len(brotli.compress(b,quality=9))
def png(a):
    b=io.BytesIO(); Image.fromarray(a).save(b,'WEBP',lossless=True,quality=80,method=4); return b.tell()
km2=h*w*(k*1.0)**2/1e6
names=['ground','forest','grass','settled','water','none']
for v in (1,3,4):
    M=(S==v); ch=(M[1:]!=M[:-1]).sum(0); any_=M.any(0)
    t=np.bincount(ch.ravel(),minlength=6); tot=t.sum()
    print(names[v],'cells ever',round(any_.mean()*100,2),'%; changes 0,1,2,3+ in %:',[round(100*x/tot,2) for x in (t[0],t[1],t[2],t[3:].sum())])
    # of the cells that change at all
    c=t[1:]; print('   of cells that change: once',round(100*c[0]/c.sum(),1),'% twice',round(100*c[1]/c.sum(),1),'% more',round(100*c[2:].sum()/c.sum(),1),'%')
    six=sum(png((m*255).astype(np.uint8)) for m in M)
    # one map: index of the first date at which the class holds (6 = never)
    first=np.where(any_,M.argmax(0),6).astype(np.uint8)
    one=png((first*40).astype(np.uint8))
    # the rest: cells where "holds since first" is false
    pred=np.stack([(first<=i) for i in range(6)]); wrong=(pred!=M); 
    rest=sum(png((x*255).astype(np.uint8)) for x in wrong)
    print('   bytes at 10 px: six maps',six,' one map of dates',one,' its mistakes',rest,' share of cells wrong at a date',round(100*wrong.mean(),3),'%')
# how many of the five steps bring a change to a tile
for T in (16,32,64,128):
    hh,ww=h//T,w//T
    for v in (None,3):
        A=S if v is None else (S==v)
        c=(A[1:]!=A[:-1])[:,:hh*T,:ww*T].reshape(5,hh,T,ww,T).sum((2,4))
        need=c>=max(1,int(T*T*0.005))
        n=need.sum(0); print('tile',T*k,'px across', 'all classes' if v is None else 'settled','steps with >0.5% changed: mean',round(n.mean(),2),'share with all five',round((n==5).mean(),2))
print(round(time.time()-t0,1),'s; sheet of about',round(km2),'km2 if 1 px = 1 m')
