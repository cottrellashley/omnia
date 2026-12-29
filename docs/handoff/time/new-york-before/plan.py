# plan.py <recipes.json> <sheet.png> <year,…> : the layers of a ground as a flat map, one for each date. Quick, and without the engine.
import json,sys
from PIL import Image,ImageDraw
R=json.load(open(sys.argv[1])); out=sys.argv[2]; years=[float(y) for y in sys.argv[3].split(',')]
size=int(sys.argv[4]) if len(sys.argv)>4 else 640
g=[r for r in R if r.get('part')=='ground'][0]; H=g['across']/2
C={'wood':(96,122,70),'scrub':(150,152,96),'grass':(158,170,98),'rock':(150,142,130),'marsh':(150,160,80),'sand':(224,208,160),'water':(88,140,170),'ice':(236,242,246),'soil':(140,112,84),'gravel':(170,160,146),'plain':(170,170,170),'lava':(60,40,40)}
def num(v): return float(v) if not isinstance(v,str) else float(v.split('-')[0])
def on(l,y):
    if not l: return True
    return num(l.get('start',-1e12))<=y and ('end' not in l or y<num(l['end']))
def pt(p): return ((p[0]+H)/(2*H)*size,(H-p[1])/(2*H)*size)
cols=min(4,len(years)); rows=-(-len(years)//cols); sheet=Image.new('RGB',(cols*size,rows*size))
for i,y in enumerate(years):
    im=Image.new('RGB',(size,size),(20,20,20)); d=ImageDraw.Draw(im)
    for l in g['layers']:
        if not on(l.get('life'),y): continue
        for s in l['shapes']:
            if not on(s.get('life'),y): continue
            if 'outline' in s: d.polygon([pt(p) for p in s['outline']],fill=C.get(l['look'],(255,0,255)))
            else: d.line([pt(p) for p in s['along']],fill=C.get(l['look'],(255,0,255)),width=max(1,round(s['width']/(2*H)*size)),joint='curve')
    d.text((8,8),str(int(y)),fill=(255,255,255)); sheet.paste(im,((i%cols)*size,(i//cols)*size))
sheet.save(out)
