import numpy as np,pickle,zlib
m=pickle.load(open('master.pkl','rb')); T,Y=m['T'],m['YEARS']; N=np.load('people.npz')['N']; R=np.load('reach.npz')['R']
j=lambda y:int(np.where(Y==y)[0][0])
old=N[:j(1500)+1].max(0); a=N[j(1800)]; b=N[j(1900)]; c=N[-1]
first=np.load('people.npz')['first']
for lim in [(2000,4000,12000,40000),(3000,6000,20000,60000),(4000,8000,30000,100000),(5000,10000,40000,150000)]:
    k=((old>=lim[0])&(first<=1500))|((a>=lim[1])&(first<=1800))|((b>=lim[2])&(first<=1900))|(c>=lim[3])
    print(lim,k.sum(),'old',((old>=lim[0])&(first<=1500)).sum())
    r=R[:,k]; code=np.where(r>0,np.clip(np.round(12*np.log2(np.maximum(r,25)/25)),1,255),0).astype(np.uint8)
    lon=np.array([t['lon'] for t in T])[k]; lat=np.array([t['lat'] for t in T])[k]
    o=np.lexsort((lon,np.floor(lat/2))); 
    X=np.round((lon[o]+180)/360*2**20).astype(np.int64); L=np.round((lat[o]+90)/180*2**19).astype(np.int64)
    dx=np.diff(X,prepend=0); dl=np.diff(L,prepend=0)
    p=np.concatenate([np.asarray(dx,'<i4').view(np.uint8).reshape(-1,4).T.ravel(),np.asarray(dl,'<i4').view(np.uint8).reshape(-1,4).T.ravel()]).tobytes()
    cc=code[:,o].astype(int); d=np.diff(cc,axis=0,prepend=0).astype(np.int8).tobytes()
    import brotli; print('  places',len(brotli.compress(p,quality=11)),'growth',len(brotli.compress(d,quality=11)), len(brotli.compress(cc.astype(np.uint8).tobytes(),quality=11)))
