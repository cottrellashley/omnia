import json,sys,numpy as np
from PIL import Image, ImageDraw
F=json.load(open(f'{sys.argv[1]}/region.json')); x0,y0,x1,y1=map(float,sys.argv[2].split(',')); S=float(sys.argv[3])
im=Image.new('RGB',(int((x1-x0)/S),int((y1-y0)/S)),(170,200,215)); d=ImageDraw.Draw(im); P=lambda r:[((x-x0)/S,(y1-y)/S) for x,y in r]
for l in F['lands']:
    for a in l['areas']:
        d.polygon(P(a['ring']),fill=(225,215,190))
        for h in a.get('holes',[]): d.polygon(P(h),fill=(170,200,215))
for w in F.get('water',[]): d.polygon(P(w['ring']),fill=(140,180,200))
for m in F['made']:
    c=(230,120,60) if m.get('in one go') else (205,185,120); d.polygon(P(m['ring']),fill=c)
im.save(sys.argv[4]); print(F.keys(), len(F['made']))
