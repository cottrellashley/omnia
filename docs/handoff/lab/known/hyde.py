"""How much of each spot people use at some dates, out of HYDE 3.3: hyde.py -> use.npz with crop, pasture and town as shares of the land of a cell."""
import h5py,numpy as np,time
t0=time.time(); D='/home/user/lab/data/hyde/'
f={n:h5py.File(f'{D}{n}.nc','r') for n in('cropland','pasture','urban_area')}
t=f['cropland']['time'][:]; years=t/365.2425+1; lat=f['cropland']['lat'][:]; lon=f['cropland']['lon'][:]
print('lat',lat[:2],lat[-2:],'lon',lon[:2],[round(float(y)) for y in years][:14],[round(float(y)) for y in years][14:80:3],[round(float(y)) for y in years][-8:])
R=6371.007; cell=(np.radians(1/12)*R)**2*np.cos(np.radians(lat))[:,None]
WANT=[-10000,-8000,-6000,-5000,-4000,-3000,-2000,-1000,1,500,1000,1300,1500,1600,1700,1750,1800,1850,1880,1900,1920,1940,1950,1960,1980,2000,2020]
out={}; got=[]
for n in f:
    v=f[n][[k for k in f[n] if k not in('time','lat','lon')][0]]; a=[]
    for y in WANT:
        i=int(np.argmin(abs(years-y))); q=np.nan_to_num(v[i],nan=0); q[(q<0)|(q>1e6)]=0; a.append((q/cell).astype(np.float32)); 
        if n=='cropland': got.append(float(years[i]))
    out[n]=np.stack(a); print(n,v.shape,[round(float((x*cell).sum())/1e6,2) for x in out[n]],round(time.time()-t0,1))
if lat[0]<lat[-1]: out={k:v[:,::-1] for k,v in out.items()}
np.savez('use.npz',years=np.array(got),**out); print([round(y) for y in got])
