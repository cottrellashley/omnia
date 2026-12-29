# raster_1624.py <recipe folder> <out.npz> : what covers New York's place on 2 July 1624, out of the shared recipe, 32 km wide, 20 m a cell
import sys, json, glob, os, numpy as np
from PIL import Image, ImageDraw
from concurrent.futures import ProcessPoolExecutor
folder,out=sys.argv[1:3]
HALF,CELL=20600,20
N=2*HALF//CELL
DAY=(1624,7,2)
def day(v):
    if v is None: return None
    if isinstance(v,dict): v=v.get('date',v.get('from'))
    if isinstance(v,int): return (v,7,2)
    s=str(v); neg=s.startswith('-'); p=s.lstrip('-').split(' ')[0].split('-')
    y=int(p[0])*(-1 if neg else 1)
    return (y,int(p[1]) if len(p)>1 else 7,int(p[2]) if len(p)>2 else 2)
def there(s):
    l=s.get('life')
    if not l: return True
    a,b=day(l.get('start')),day(l.get('end'))
    return (a is None or a<=DAY) and (b is None or DAY<b)
def one(path):
    g=json.load(open(path)); g=g if isinstance(g,list) else [g]
    got={}
    for p in g:
        for l in p.get('layers',[]) or []:
            for s in l.get('shapes',[]) or []:
                if there(s): got.setdefault(l['name'],[]).append(s)
    return got
files=[folder+'/ground.json']+sorted(glob.glob(folder+'/ground/*.json'))
layers={}
with ProcessPoolExecutor(4) as pool:
    for got in pool.map(one,files,chunksize=8):
        for k,v in got.items(): layers.setdefault(k,[]).extend(v)
print({k:len(v) for k,v in layers.items()})
import math
DX=math.radians(-73.9986+74.0040)*6386000*math.cos(math.radians(40.7034)); DY=math.radians(40.6842-40.7226)*6361000
HALF=20000; N=2*HALF//CELL
def px(p): return ((p[0]+DX+HALF)/CELL-0.5,(HALF-p[1]-DY)/CELL-0.5)
print('moved by',DX,DY)
res={}
for k,v in layers.items():
    im=Image.new('1',(N,N)); d=ImageDraw.Draw(im)
    for s in v:
        if 'outline' in s: d.polygon([px(p) for p in s['outline']],fill=1)
        else: d.line([px(p) for p in s['along']],fill=1,width=max(1,round(s['width']/CELL)))
    res[k.replace(' ','_')]=np.array(im)
np.savez_compressed(out,**res)
print({k:round(float(v.mean()),4) for k,v in res.items()})
