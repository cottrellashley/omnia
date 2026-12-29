"""The law from people to the reach of a town: people.npz + HYDE -> reach.npz, held against towns whose size is known."""
import pickle,time,numpy as np,h5py
from scipy.ndimage import uniform_filter
t0=time.time(); m=pickle.load(open('master.pkl','rb')); T,Y=m['T'],m['YEARS']; q=np.load('people.npz'); N,first=q['N'],q['first']
lon=np.array([t['lon'] for t in T]); lat=np.array([t['lat'] for t in T]); name=np.array([t['name'] for t in T])
f=h5py.File('/home/user/lab/data/hyde/urban_area.nc','r'); yy=np.round(f['time'][:]/365.2425+1); la=f['lat'][:]; lo=f['lon'][:]
u=np.nan_to_num(f['urban_area'][int(np.argmin(abs(yy-2020)))],nan=0); u[(u<0)|(u>1e6)]=0
ix=np.clip(((lon-lo[0])/(lo[1]-lo[0])).round().astype(int),0,len(lo)-1); iy=np.clip(((lat-la[0])/(la[1]-la[0])).round().astype(int),0,len(la)-1)
g=np.zeros_like(u,dtype=float); np.add.at(g,(iy,ix),N[-1])
box=lambda a:uniform_filter(uniform_filter(a.astype(float),61,mode='wrap'),61,mode='wrap')
dens=(box(g)/np.maximum(box(u),1e-9))[iy,ix]                      # people for each km2 built on, today, over some 500 km round it
dens=np.clip(dens,900,15000)
OLD=lambda n:0.10*(np.maximum(n,1)/1000)**0.78                    # km2, before trams and cars
# By how much towns lay looser than those of Europe before that. Boxes of longitude and latitude, the first that fits.
LOOSE=[((95,20,150,55),2.8),((60,5,95,38),1.4),((25,12,60,42),1.6),((-120,-5,-75,25),3.0),((-85,-56,-34,13),1.6),((-20,-36,52,12),2.0),((92,-12,155,24),2.4),((-170,25,-50,75),1.4),((110,-50,180,-10),1.4)]
k=np.ones(len(T))
for (w,s,e,n_),v in LOOSE[::-1]: k[(lon>=w)&(lon<=e)&(lat>=s)&(lat<=n_)]=v
k[(lon>=25)&(lon<=60)&(lat>42)]=1.2
now=N[-1]; mid=30000.
today=np.maximum(now,1)/dens
s=np.where(now>0,today/(k*OLD(now)),1.); s=np.clip(s,0.5,60)
W=np.interp(Y,[-9999,1750,1800,1850,1900,1950,1980,2020],[0,0,.1,.3,.6,.85,1,1])
A=k*OLD(N)*s[None]**W[:,None]*(N>0); R=np.sqrt(A/np.pi)*1000
np.savez('reach.npz',R=R.astype(np.float32),A=A.astype(np.float32),k=k,s=s); print('people for a km2 built on',np.percentile(dens,[5,25,50,75,95]).round(),'; times as wide as in old days',np.percentile(s,[5,25,50,75,95]).round(1),round(time.time()-t0,1),'s')
KNOWN=[('Rome',200,13.7),('London',200,1.3),('London',1300,2.5),('London',1700,10),('London',1800,30),('London',1850,90),('London',1900,400),('London',1950,1500),('London',2000,1650),('Paris',1300,4.4),('Paris',1700,11),('Paris',1800,17),('Paris',1850,34),('Paris',1900,200),('Paris',2000,1900),('Berlin',1800,10),('Berlin',1850,35),('Berlin',2000,950),('New York',1800,4),('New York',1850,28),('New York',1900,435),('New York',1950,3250),('New York',2000,8680),('Chicago',1950,1834),('Chicago',2000,5500),('Beijing',1500,50),('Beijing',1800,50),("Xi'an",800,84),('Kyoto',800,23),('Tokyo',1800,56),('Mexico City',1500,13.5),('Uruk',-3000,5),('Babylon',-700,8.9),('Nürnberg',1500,1.6),('Cologne',1300,4),('Venice',1500,5),('Florence',1300,5),('Istanbul',600,12),('Athens',-400,2.2),('Mohenjo-daro',-2500,2.5),('Teotihuacán',600,20)]
e=[]
for n,y,a in KNOWN:
    c=np.nonzero(name==n)[0]
    if not len(c): print('no',n); continue
    c=c[np.argmax(N[:,c].max(0))]; j=int(np.where(Y==y)[0][0]) if y in Y else int(np.argmin(abs(Y-y))); r=A[j,c]/a if A[j,c]>0 else np.nan; e.append(r); print(f'{n} {y}: {A[j,c]:.3g} for {a} ({r:.2f})',end='; ')
e=np.array(e); e=e[np.isfinite(e)]; print('\n',len(e),'known; the middle one is',round(float(np.median(e)),2),'times as large, half of all within',np.percentile(e,[25,75]).round(2),'; off by',round(float(np.exp(np.sqrt(np.mean(np.log(e)**2)))),2),'times')
for y in(1,1000,1500,1800,1900,2020):
    j=int(np.where(Y==y)[0][0]); z=R[j][R[j]>0]; print(y,len(z),'towns; reach',np.percentile(z,[5,25,50,75,95,99.9]).round())
