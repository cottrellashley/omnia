# base.py : the bare land and the sea floor of New York's place on one grid: 32 km wide, 20 m a cell, rows from the north
import numpy as np
from scipy import ndimage as nd
from PIL import Image
LON,LAT=-74.0040,40.7226
HALF,CELL=20000,20
N=2*HALF//CELL
R=6371008.8
def lonlat(x,y):
    lat=LAT+np.degrees(y/6361000); lon=LON+np.degrees(x/(6386000*np.cos(np.radians(lat)))); return lon,lat
def load():
    f=np.load('/home/user/scratch/ny1624/floor.npz')
    xs=(np.arange(N)+.5)*CELL-HALF; ys=HALF-(np.arange(N)+.5)*CELL
    X,Y=np.meshgrid(xs,ys); lon,lat=lonlat(X,Y)
    out=np.full((N,N),np.nan,'f4')
    for k in f.files:
        if k.endswith('_b'): continue
        l,b,r,t=f[k+'_b']; a=f[k]; h,w=a.shape
        c=(lon-l)/(r-l)*w-.5; q=(t-lat)/(t-b)*h-.5
        ins=(lon>=l)&(lon<=r)&(lat>=b)&(lat<=t)
        v=nd.map_coordinates(np.nan_to_num(a,nan=0),[np.clip(q[ins],0,h-1),np.clip(c[ins],0,w-1)],order=1)
        out[ins]=v
    return out
if __name__=='__main__':
    h=load(); print(np.isnan(h).sum(),h.min(),h.max())
    np.save('/home/user/scratch/ny/dem.npy',h)
    gy,gx=np.gradient(h,CELL); s=1/np.sqrt(1+(gx*8)**2+(gy*8)**2); lit=(s*(1+ (-gx*8*-.6 + gy*8*.6)*-1)).clip(0,1.6)/1.6
    im=np.zeros((N,N,3))
    land=h>0.3
    lev=[(-60,(10,30,70)),(-30,(25,60,110)),(-15,(50,100,150)),(-6,(90,150,190)),(0,(150,200,215)),(0.3,(120,140,90)),(15,(140,150,95)),(40,(170,150,110)),(100,(200,190,170)),(270,(250,250,250))]
    for c in range(3): im[...,c]=np.interp(h,[a for a,_ in lev],[b[c] for _,b in lev])
    im*= (0.55+0.75*lit)[...,None]
    Image.fromarray(im.clip(0,255).astype('u1')).resize((1200,1200)).save('/home/user/scratch/shots/dem.png')
