import numpy as np, cv2
D='/home/user/lab/data/london/'; O=np.load(D+'old2.npy',mmap_mode='r'); N=np.load(D+'new2.npy',mmap_mode='r'); Q=2.; X0,Y0,X1,Y1=513400,162800,546200,192600
def crop(e,n,s=900):
    i=int((e-X0)/Q); j=int((Y1-n)/Q); k=int(s/Q); o=np.asarray(O[j:j+k,i-2:i-2+k]); w=np.asarray(N[j:j+k,i:i+k]); im=np.full((k,k,3),255,np.uint8); im[(o>0)&(w>0)]=(60,60,60); im[(o>0)&(w==0)]=(40,60,220); im[(o==0)&(w>0)]=(230,170,90); return cv2.resize(im,None,fx=1.4,fy=1.4,interpolation=cv2.INTER_AREA)
# Hackney, Stepney, Kensington, City, Camberwell, Fulham
P=[(534500,185200),(535800,181900),(525200,179500),(532600,181500),(533000,177500),(524300,177200)]
a=[crop(*p) for p in P]; cv2.imwrite('/tmp/london.png',np.vstack([np.hstack(a[:3]),np.hstack(a[3:])])); print(a[0].shape)
S=np.load(D+'shift.npy'); ox=np.asarray(O[:, :]); 
sh=np.zeros_like(ox); sh[:,2:]=ox[:,:-2]; n=np.asarray(N); zone=cv2.boxFilter(sh.astype(np.float32),-1,(101,101))>.05
print('town of 1891 km2',zone.sum()*4/1e6,'old built km2',sh.sum()*4/1e6,'still built today (area)',(n[sh>0]>0).mean(),'built today in that town',n[zone].mean())
np.save(D+'old2s.npy',sh); np.save(D+'zone2.npy',zone)
