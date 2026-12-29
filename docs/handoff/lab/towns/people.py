"""People by date and the reach that follows: master.pkl -> people.npz. The law of reach stands in reach.py."""
import pickle,time,numpy as np
t0=time.time(); m=pickle.load(open('master.pkl','rb')); T,U,C,Y=m['T'],m['U'],m['C'],m['YEARS']
n=len(T); N=np.zeros((len(Y),n)); first=np.full(n,9999); last=np.full(n,-9999)
def clean(k):
    y=np.array(sorted(k)); v=np.array([k[q] for q in y],float); ok=v>=30; y,v=y[ok],v[ok]
    if len(v)>=5:                                        # a single year that jumps away from both its neighbours is a slip
        l=np.log(v); med=np.array([np.median(l[max(0,i-2):i+3]) for i in range(len(l))]); ok=abs(l-med)<0.7; ok[[0,-1]]=abs(l[[0,-1]]-med[[0,-1]])<0.9; y,v=y[ok],v[ok]
    return y,v
for i,t in enumerate(T):
    k={q:v for q,v in t['known'].items() if q<=2020}; k={q:v for q,v in k.items() if not(t['un'] and q>=1950)}; k.update(t['un'])
    y,v=clean(k) if k else (np.array([]),np.array([]))
    now=max(t['now'],v[-1] if len(v) and y[-1]>=1990 else 0) if not t['un'] else max(t['un'].values())
    if len(v)==0: y,v=np.array([2010]),np.array([max(now,100)])
    elif now>0 and y[-1]<2010: y,v=np.append(y,2015),np.append(v,now)
    first[i],last[i]=y[0],y[-1]
    l=np.interp(Y,y,np.log(v)); p=np.exp(l)
    before=Y<y[0]
    if before.any():
        j=int(np.interp(y[0],Y,np.arange(len(Y)))); u=np.interp(y[0],Y,U[:,i])
        g=(U[before,i]/u) if u>0 else np.zeros(before.sum())
        p[before]=v[0]*np.minimum(g,1.0)
    if y[-1]<1900 and now==0: p[Y>y[-1]]=0             # left for good
    N[:,i]=p
N[N<120]=0
np.savez('people.npz',N=N,first=first,last=last); print(round(time.time()-t0,1))
name=np.array([t['name'] for t in T]); lon=np.array([t['lon'] for t in T]); lat=np.array([t['lat'] for t in T])
sel=[-3000,-2000,-1000,1,200,600,1000,1300,1500,1700,1800,1850,1900,1950,2000,2020]; ix=[int(np.where(Y==s)[0][0]) for s in sel]
print('                 ',' '.join(map(str,sel)))
for q,(a,b) in dict(Rome=(12.5,41.9),London=(-.12,51.5),Paris=(2.35,48.86),NewYork=(-74,40.7),Beijing=(116.4,39.9),Kyoto=(135.75,35),Tokyo=(139.7,35.7),Delhi=(77.2,28.6),Cairo=(31.2,30),Berlin=(13.4,52.5),Nurnberg=(11.07,49.45),Uruk=(45.64,31.32),Teotihuacan=(-98.85,19.69),Angkor=(103.87,13.41),Chicago=(-87.7,41.8),Lagos=(3.4,6.45),Cusco=(-71.97,-13.53),Eglisau=(8.52,47.57),Timbuktu=(-3,16.77),Melbourne=(144.97,-37.8),Baghdad=(44.4,33.34),Xian=(108.9,34.27),Tenochtitlan=(-99.13,19.43),Stein=(8.86,47.66)).items():
    d=np.hypot((lon-a)*np.cos(np.radians(b)),lat-b); i=int(np.argmin(np.where(N.max(0)>0,d,99)-0.02*np.log10(N.max(0)+1))); print(f'{q:12s}{name[i][:14]:15s}{T[i]["of"][:4]}',' '.join(f'{N[j,i]/1000:.3g}' for j in ix),'| first',first[i])
for s,j in zip(sel,ix): print(s,int((N[j]>0).sum()),int(N[j].sum()/1e6),'M',end='; ')
