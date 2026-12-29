"""How one side of the globe looks at some dates out of its FOLDED sheet, as the engine will draw it: look2.py <face> <out.jpg> x0 y0 size date,date,... (pixels of level 3)"""
import sys,numpy as np,cv2
from globe import *
f,out,x0,y0,n=int(sys.argv[1]),sys.argv[2],*map(int,sys.argv[3:6]); dates=[float(v) for v in sys.argv[6].split(',')]; q=(slice(y0,y0+n),slice(x0,x0+n))
C=np.fromfile(f'unfolded/{f}-colour.bin',np.uint8).reshape(2048,2048,4).astype(np.float32); G=np.fromfile(f'unfolded/{f}-ground.bin',np.uint8).reshape(1024,1024,4).astype(np.float32)
G=cv2.resize(G,(2048,2048),interpolation=cv2.INTER_LINEAR)[q]; C=C[q]; old,shore,own,num=C[...,:3],(C[...,3]-127.5)/8,G[...,2]/255,G[...,3]
T=np.asarray(colour(3,f))[4:-4,4:-4][q].astype(np.float32); now=(T[...,3]-127.5)/8; P=[]; SEA=np.array([50,84,110],np.float32)
for t in dates:
    g=np.clip((t+10000)/12020,0,1); r=16+239*(.25*(1-(1-g)**3)+.75*(1-(1-g)**.25)); left=1-np.clip((r-np.minimum(num,247))/8,0,1); left[num<=8]=0
    c=T[...,:3]+left[...,None]*(old-T[...,:3]); o=now+left*own*(shore-now); l=np.clip(.5+o,0,1)[...,None]; c=l*c+(1-l)*SEA; ink=np.clip(1.1-abs(o),0,1)[...,None]*.5; c=c*(1-ink)
    p=np.clip(c[...,::-1]*1.25,0,255).astype(np.uint8); p=cv2.resize(p,(620,620),interpolation=cv2.INTER_AREA if n>620 else cv2.INTER_LINEAR); cv2.putText(p,f'{-t:.0f} BC' if t<0 else f'AD {t:.0f}',(12,606),cv2.FONT_HERSHEY_SIMPLEX,.8,(255,255,255),2); P.append(p)
cv2.imwrite(out,np.vstack([np.hstack(P[i:i+3]) for i in range(0,len(P),3)]),[1,88])
