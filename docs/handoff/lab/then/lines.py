"""Draws the roads of the old pictures anew, and leaves the rest as it is: lines.py <level>"""
import sys, numpy as np, time
import then as T
level=int(sys.argv[1]); L=T.Level(level); t=time.time()
for year in T.YEARS:
    p=f'{T.D}then/{level}-{year}-ground.rgba'; a=np.fromfile(p,'u1').reshape(L.H//2,L.W//2,4); a[...,3]=T.roads(L,year); a.tofile(p); r=a[...,3]; print(level,year,'near a road',round(float((r<64).mean())*100,2),'%',f'{time.time()-t:.0f}s',flush=True)
