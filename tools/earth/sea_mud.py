import sys, numpy as np
sys.path.insert(0, __file__.rpartition('/')[0] or '.')
from globe import MADE, S, ways, places
P = {'GBB':(-78.2,24.2),'GBB W':(-79,24.5),'GBB s2':(-76.5,23.2),'Little Bahama':(-78.3,27.1),'Exuma':(-76.6,24.4),'Reef':(146.2,-17.2),'Reef3':(143.8,-13.5),'Maldives':(73.4,4.0),'Persian Gulf':(53,24.8),'Florida bay':(-80.9,25),'Yucatan':(-89.5,21.6),'Red Sea':(40,16.5),
 'mud Jiangsu':(121.5,33),'mud Yangtze':(122.3,31.3),'mud Hangzhou':(121.8,30.4),'mud Khambhat':(72.5,20.5),'mud Amazon':(-49.5,1.5),'mud Plata':(-57,-35),'mud Bengal':(90,21.6),'mud Mississippi':(-91.5,29.2),'mud Thames':(1.2,51.5),'mud Bohai':(119.3,37.9),'mud Fly':(143.6,-8.8),'green North Sea':(5,54),'open Atlantic':(-60,25),'Baltic':(18,56),'Azov':(37,46),'Caspian N':(50.5,45.5)}
def face_of(lon,lat):
    a,b=np.radians(lon),np.radians(lat); w=np.array([np.cos(b)*np.cos(a),np.cos(b)*np.sin(a),np.sin(b)])
    return w
grids={}
at=np.arange(S)+.5
for face in range(6):
    lon,lat=(g.astype(np.float32) for g in places(ways(face,at,at)))
    here={n:p for n,p in P.items() if np.min(np.hypot((lon[::16,::16]-p[0])*np.cos(np.radians(p[1])),lat[::16,::16]-p[1]))<1}
    if not here: continue
    zs=[np.load(f'{MADE}2025.{q}-{face}.npz') for q in ('Q1','Q3')]
    for n,(a,b) in here.items():
        d=np.hypot((lon-a)*np.cos(np.radians(b)),lat-b); y,x=np.unravel_index(np.argmin(d),d.shape)
        if d[y,x]>.05: continue
        s=slice(max(0,y-2),y+3),slice(max(0,x-2),x+3)
        out=[]
        for z in zs:
            k=z['known'][s]>.5
            out.append((z['rgb'][s][k].mean(0) if k.any() else np.full(3,np.nan)))
        print(n.ljust(18),' '.join('R%.3f G%.3f B%.3f g-r %.3f b/g %.2f |'%(*o,o[1]-o[0],o[2]/o[1]) for o in out),flush=True)
