# One rule for where a town grows, taught in northern Germany and frozen: does it hold in Vietnam, Nigeria, China, Australia...?
import json,time,sys,glob; import numpy as np,cv2,rasterio
from rasterio.windows import Window
from sklearn.linear_model import LogisticRegression as LR
from concurrent.futures import ProcessPoolExecutor
G={f.split('_')[-1][:-4]:f for f in glob.glob('/home/user/lab/data/gisd/[xz]/*/*.tif')}; N=1400
def window(lon,lat):
    w=int(np.floor(lon/5)*5); n=int(np.ceil(lat/5)*5); k=('E%d'%w)+(('N%d'%n) if n>=0 else ('S%d'%-n)); r=rasterio.open(G[k]); a,b=r.index(lon,lat); a=min(max(a-N//2,0),r.height-N); b=min(max(b-N//2,0),r.width-N); m=r.read(1,window=Window(b,a,N,N)); sq=np.cos(np.radians(lat)); return cv2.resize(m,(int(N*sq),N),interpolation=cv2.INTER_NEAREST)   # cells of 30 m both ways
def feats(S):
    S=S.astype(np.float32); b=lambda k: cv2.blur(S,(k,k)); return np.stack([np.log1p(np.minimum(cv2.distanceTransform((S==0).astype(np.uint8),cv2.DIST_L2,5),70)),b(5),b(11),b(35),b(101)],-1)
TEACH={'Bremen':(8.8,53.08),'Kassel':(9.5,51.32),'Muenster':(7.63,51.96),'Leipzig':(12.37,51.34),'Lueneburg':(10.4,53.25)}
TEST={'Hameln, Germany':(9.36,52.1),'Paris, France':(2.35,48.86),'Rome, Italy':(12.5,41.9),'Warsaw, Poland':(21.0,52.2),'Athens, Greece':(23.72,38.0),'Algiers, Algeria':(3.1,36.7),'Ibadan, Nigeria':(3.9,7.4),'Kano, Nigeria':(8.52,12.0),'Kinshasa, Congo':(15.3,-4.4),'Johannesburg, South Africa':(28.05,-26.2),'Hanoi, Vietnam':(105.85,21.03),'Ho Chi Minh City, Vietnam':(106.7,10.8),'Bangkok, Thailand':(100.55,13.75),'Chengdu, China':(104.07,30.67),'Wuhan, China':(114.3,30.6),'Jakarta, Indonesia':(106.83,-6.3),'Perth, Australia':(115.9,-31.95),'Ulaanbaatar, Mongolia':(106.9,47.9)}
def state(m,k): return (m>0)&(m<=k)   # 1 before 1985, 2 to 1990, 3 to 1995 ... 8 to 2020
def teach(ms,steps=range(2,8)):
    X=[];Y=[]
    for m in ms:
        for k in steps:
            A,B=state(m,k),state(m,k+1); f=feats(A)[~A]; y=B[~A]; X.append(f);Y.append(y)
    X=np.concatenate(X);Y=np.concatenate(Y); mu,sd=X.mean(0),X.std(0); l=LR(C=1.,max_iter=200).fit((X-mu)/sd,Y); return l.coef_[0]/sd, float(l.intercept_[0]-(l.coef_[0]*mu/sd).sum())
def grow(m,rule,rng,wild,k0=2,k1=8):
    """Step by step from the year of k0. How many cells came in each step is known, and where they came is not."""
    S=state(m,k0).copy(); w,c=rule; when=np.where(S,k0,0).astype(np.uint8)
    for k in range(k0,k1):
        n=int((m==k+1).sum()); s=feats(S)@w+c
        if wild: s=s-np.log(-np.log(rng.random(s.shape)+1e-12)+1e-12)
        else: s=s+rng.random(s.shape)*1e-4
        s[S]=-np.inf; i=np.argpartition(-s.ravel(),n)[:n]; S.ravel()[i]=True; when.ravel()[i]=k+1
    return S,when
def merit(P,B,A): new=B&~A; p=P&~A; return float((p&new).sum()/max((p|new).sum(),1))
def like(P,B,k): a=cv2.blur(P.astype(np.float32),(k,k)).ravel()[::7]; b=cv2.blur(B.astype(np.float32),(k,k)).ravel()[::7]; return float(np.corrcoef(a,b)[0,1])
def one(a):
    name,(lon,lat),rule=a; m=window(lon,lat); rng=np.random.default_rng(5); A,B=state(m,2),state(m,8); near=((-1.,0,0,0,0),0.); near=(np.array(near[0]),0.); out=dict(place=name,built_1990=int(A.sum()),built_2020=int(B.sum()))
    y=(B&~A)[~A]; n=y.sum(); q=n/len(y)
    for nm,r,w in (('by chance',(np.zeros(5),0.),True),('next to houses first',near,False),('rule, the likeliest',rule,False),('rule, drawn by its odds',rule,True)):
        P,_=grow(m,r,rng,w); out[nm]=dict(merit=merit(P,B,A),like_300m=like(P,B,11),like_1km=like(P,B,35))
    out['as in 1990']=dict(merit=0.,like_300m=like(A,B,11),like_1km=like(A,B,35))
    # bits: over the six steps, with the true state before each
    e0=e1=0.
    for k in range(2,8):
        S=state(m,k); y=(m==k+1)[~S].astype(np.float64); n=y.sum(); s=(feats(S)[~S]@rule[0]+rule[1]).astype(np.float64); lo,hi=-20,20
        if n<50: continue
        for _ in range(40):
            mid=(lo+hi)/2; v=1/(1+np.exp(-(s+mid))); lo,hi=(mid,hi) if v.sum()<n else (lo,mid)
        v=np.clip(v,1e-7,1-1e-7); q=n/len(y); e1-=(y*np.log2(v)+(1-y)*np.log2(1-v)).sum(); e0-=n*np.log2(q)+(len(y)-n)*np.log2(1-q)
    own=teach([m],(2,3)); P,_=grow(m,own,rng,False,4,8); P0,_=grow(m,rule,rng,False,4,8); S4=state(m,4); out['from 2000: taught there on 1990 to 2000']=merit(P,B,S4); out['from 2000: rule from Germany']=merit(P0,B,S4)
    out['bits saved']=1-e1/e0; out['bytes for the true dates, packed by the rule']=e1/8; return out
if __name__=='__main__':
    t0=time.time(); rule=teach([window(*c) for c in TEACH.values()]); print('taught in',round(time.time()-t0),'s; rule',np.round(rule[0],2),round(rule[1],2),flush=True)
    with ProcessPoolExecutor(4) as ex: R=list(ex.map(one,[(k,v,rule) for k,v in TEST.items()]))
    for r in R: print(f"{r['place']:28s} x{r['built_2020']/r['built_1990']:.2f}  merit chance {r['by chance']['merit']:.3f} near {r['next to houses first']['merit']:.3f} rule {r['rule, the likeliest']['merit']:.3f} drawn {r['rule, drawn by its odds']['merit']:.3f} | like 1 km: 1990 {r['as in 1990']['like_1km']:.3f} near {r['next to houses first']['like_1km']:.3f} rule {r['rule, the likeliest']['like_1km']:.3f} drawn {r['rule, drawn by its odds']['like_1km']:.3f} | bits saved {r['bits saved']:.3f} | from 2000 own {r['from 2000: taught there on 1990 to 2000']:.3f} German {r['from 2000: rule from Germany']:.3f}")
    json.dump(dict(rule=[list(map(float,rule[0])),rule[1]],taught=list(TEACH),places=R),open('/home/user/lab/exp/far_places.json','w'),indent=1); print(round(time.time()-t0),'s')
