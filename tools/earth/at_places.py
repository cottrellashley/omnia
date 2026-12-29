"""Says what the sheets tell of some places: at_places.py <level> <folder with pictures/> [name=lon,lat ...]"""
import sys, json, glob, numpy as np
from PIL import Image
P=sys.argv[2]+'/'
places={'Central Park':(-73.968,40.782),'Prospect Park':(-73.969,40.660),'Midtown':(-73.985,40.755),'Van Cortlandt':(-73.885,40.897),'Meadowlands':(-74.06,40.80),'Harriman':(-74.09,41.25),'Long Island pines':(-72.75,40.88),'Catskills':(-74.4,42.05),'Hartford':(-72.68,41.77),'Princeton field':(-74.68,40.33),'Boston':(-71.06,42.36),'Philadelphia':(-75.16,39.95),'Albany':(-73.76,42.65)}
AX=[((1,0,0),(0,1,0),(0,0,1)),((0,1,0),(-1,0,0),(0,0,1)),((-1,0,0),(0,-1,0),(0,0,1)),((0,-1,0),(1,0,0),(0,0,1)),((0,0,1),(0,1,0),(-1,0,0)),((0,0,-1),(0,1,0),(1,0,0))]
def on(face,lon,lat):
    lo,la=np.radians(lon),np.radians(lat); d=np.array([np.cos(la)*np.cos(lo),np.cos(la)*np.sin(lo),np.sin(la)])
    n,r,u=[np.array(a,float) for a in AX[face]]; z=d@n
    if z<=0: return None
    a,b=d@r/z,d@u/z
    if max(abs(a),abs(b))>1: return None
    return 0.5+2/np.pi*np.arctan(a),0.5+2/np.pi*np.arctan(b)
if __name__=='__main__':
    level=int(sys.argv[1])
    for f in sorted(glob.glob(f'{P}{level}-*-times.png')):
        s=json.load(open(f.replace('-times.png','.json'))); im=np.array(Image.open(f)).astype(int)
        for name,(lon,lat) in places.items():
            q=on(s['face'],lon,lat)
            if not q: continue
            n=128*2**level; x=q[0]*n-s['x']*128+2; y=(s['y']+s['up'])*128-q[1]*n+2
            if 0<=x<im.shape[1] and 0<=y<im.shape[0]:
                a=im[int(y),int(x)]; print(f"{level}-{s['face']} {name:18s} snow {a[0]} c {2*a[0]/255-1:+.2f}  green {(a[1]-128)/127:+.2f}  B {a[2]}  ice {a[3]}")
