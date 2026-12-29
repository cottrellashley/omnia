"""The world's natural regions on a grid of 1/12 degree: eco.py <zip> -> eco.npz with the biome (1-14, 0 sea, 98 lake, 99 ice) and the realm of each spot."""
import sys,zipfile,io,numpy as np,cv2,shapefile,time
t0=time.time(); z=zipfile.ZipFile(sys.argv[1]); names=z.namelist(); print([n for n in names][:8])
base=[n for n in names if n.lower().endswith('.shp')][0][:-4]
r=shapefile.Reader(shp=io.BytesIO(z.read(base+'.shp')),dbf=io.BytesIO(z.read(base+'.dbf')),shx=io.BytesIO(z.read(base+'.shx')),encoding='utf-8',encodingErrors='replace')
f=[x[0] for x in r.fields[1:]]; print(f,len(r)); W,H,K=4320,2160,16
bio=np.zeros((H,W),np.uint8); eco=np.zeros((H,W),np.uint16); rl={}
rows=[]
for i,(s,rec) in enumerate(zip(r.iterShapes(),r.iterRecords())):
    d=dict(zip(f,rec)); b=int(d['BIOME_NUM'] or 0); b=99 if d['ECO_NAME']=='Rock and Ice' or b>14 else b; e=int(d['ECO_ID'] or 0); rows.append((e,d['ECO_NAME'],b,d.get('BIOME_NAME'),d.get('REALM'),d.get('LICENSE')))
    p=np.array(s.points); 
    if not len(p): continue
    cut=list(s.parts)+[len(p)]; rings=[np.round(np.c_[(p[a:c,0]+180)*12*K,(90-p[a:c,1])*12*K]-K/2).astype(np.int32) for a,c in zip(cut,cut[1:]) if c-a>2]
    m=np.zeros((H,W),np.uint8); cv2.fillPoly(m,rings,1,cv2.LINE_8,4); k=m>0; bio[k]=b; eco[k]=e
np.savez_compressed('eco.npz',biome=bio,eco=eco); import json; json.dump(rows,open('eco.json','w')); print(rows[0],round(time.time()-t0,1)); print({b:int((bio==b).sum()) for b in np.unique(bio)})
