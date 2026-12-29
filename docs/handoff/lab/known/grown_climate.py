"""Warmth of the coldest and the warmest month and rain in a year, with little ice and in the cold, for each cell of 0.5 degrees: grown_climate.py -> climate-half.npz
For each cell a line is laid through 800 dates against how much ice lay on the land. It is read at no ice more than today, and at as much as 22,000 years ago."""
import netCDF4 as nc,numpy as np,time
t0=time.time(); D='/home/user/lab/data/krapp/krapp_'; G='/home/user/lab/globe/'
z=np.load(G+'cold-when.npz'); y=-z['years'].astype(float)*1000; c=z['cold']; o=np.argsort(y); out={}
for b,n in(('bio06_v1.4.0','coldest'),('bio05_v1.4.0','warmest'),('bio12_v1.4.0','rain')):
    d=nc.Dataset(D+b+'.nc'); t=np.asarray(d['time'][:]); v=d.variables[[k for k in d.variables if k.startswith('bio')][0]]; pick=np.arange(0,len(t),1)
    ice=np.interp(t,y[o],c[o]); s=[np.zeros((360,720)) for _ in range(5)]
    for i in range(0,800,50):
        q=np.ma.filled(v[i:i+50],np.nan).astype(np.float32); x=ice[i:i+50][:,None,None]; ok=np.isfinite(q); q=np.where(ok,q,0)
        for k,a in enumerate((ok,ok*x,ok*x*x,q,q*x)): s[k]+=a.sum(0)
    n0,sx,sxx,sy,sxy=s; det=n0*sxx-sx*sx; k=(n0>60)&(det>1e-3); slope=np.where(k,(n0*sxy-sx*sy)/np.where(k,det,1),np.nan); mean=np.where(n0>0,sy/np.maximum(n0,1),np.nan); slope=np.where((n0>0)&~k,0,slope); at0=mean-slope*sx/np.maximum(n0,1)
    now=np.ma.filled(v[799],np.nan); a=np.stack([at0,at0+slope])[:,::-1]; out[n]=a.astype(np.float32); out[n+'_now']=now[::-1].astype(np.float32)
    e=np.nanmean(np.abs(now[::-1]-a[0])); print(n,'share with a line',round(float(k.mean()),3),'today against the line',round(float(e),2),'in the cold against it',np.round([np.nanmean(a[1]-a[0]),*np.nanpercentile(a[1]-a[0],(5,50,95))],1),round(time.time()-t0,1),flush=True)
np.savez(G+'climate-half.npz',**out)
