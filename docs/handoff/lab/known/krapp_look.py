"""What the open maps of warmth and rain hold: krapp_look.py"""
import netCDF4 as nc, numpy as np
D='/home/user/lab/data/krapp/krapp_'
for b in('bio05_v1.4.0','bio06_v1.4.0','bio12_v1.4.0'):
    d=nc.Dataset(D+b+'.nc'); print(b,{k:(v.dimensions,v.shape,str(v.dtype),getattr(v,'units','')) for k,v in d.variables.items()})
    v=[k for k in d.variables if k.startswith('bio')][0]; t=np.asarray(d['time'][:]); la=np.asarray(d['latitude'][:]); lo=np.asarray(d['longitude'][:]); print('  time',t[:3],t[-3:],len(t),'lat',la[0],la[-1],'lon',lo[0],lo[-1])
    for n,a,o in(('London',51.5,-.3),('Moscow',55.7,37.6),('Cairo',29.5,31),('Manaus',-3,-60),('New York',41,-74.2)):
        i,j=np.abs(la-a).argmin(),np.abs(lo-o).argmin(); k=[np.abs(t-q).argmin() for q in(0,-21000,-125000)]; print('  ',n,[round(float(np.ma.filled(d[v][q,i,j],np.nan)),1) for q in k])
