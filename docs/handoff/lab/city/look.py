"""A quick flat map of a recipe at some dates, to look at before a cook: look.py <recipe> <out.jpg> <x> <y> <across m> <pixels> date[,date...]"""
import sys,json,os,glob,math
from PIL import Image,ImageDraw
src,out,X,Y,W,N,dates=sys.argv[1:8]; X,Y,W,N=float(X),float(Y),float(W),int(N); dates=[float(d) for d in dates.split(',')]
LOOK={'floor':'#d9d2c0','green ground':'#a9b36b','yards':'#b9a98a','fields':'#c9b765','ploughed fields':'#a68a64','old woods':'#6f8450','marshes':'#97a070','cleared ground':'#b8a88c','a plaza':'#d5cfc2','bare soil':'#b8a88c','sand':'#dccfa4','rock':'#a8a49a','grass':'#9fb063','scrub':'#8f9c5e','wood':'#6f8450','turf':'#93ab5c','sports grounds':'#8fae66','water':'#7fa6b3','pools':'#8fb9c4','piers':'#a99a84','streets of earth':'#b39c78','pavements':'#c9c3b6','streets of stone':'#a7a198','carriageways':'#8d8b88','rails':'#8f8172','bridges':'#b5aea2'}
def yr(d):
    if isinstance(d,dict): d=d['best']
    if isinstance(d,(int,float)): return float(d)+.5
    a=str(d).split('-'); return int(a[0])+((int(a[1])-1)*30.4+int(a[2]))/365.2 if len(a)==3 else float(a[0])+.5
M=json.load(open(f'{src}/ground.json'))[0]; files=[M]+[json.load(open(f))[0] for f in glob.glob(f'{src}/ground/*.json') if (lambda r,c:abs(-30000+(c-.5)*2000-X)<W/2+1300 and abs(-30000+(r-.5)*2000-Y)<W/2+1300)(int(os.path.basename(f)[:3]),int(os.path.basename(f)[4:7]))]
order=[l['name'] for l in M['layers']]; k=N/W; P=lambda q:[((x-X+W/2)*k,(Y+W/2-y)*k) for x,y in q]
def there(s,d):
    l=s.get('life'); 
    return l is None or (yr(l['start'])<=d and ('end' not in l or d<yr(l['end'])))
near=lambda c:any(abs(x-X)<W/2+300 and abs(y-Y)<W/2+300 for x,y in c)
L={n:[s for f in files for l in f.get('layers',[]) if l['name']==n for s in l.get('shapes',[]) if n in('water','floor') or near(s.get('outline') or s['along'])] for n in order}; B=[b for f in files for b in f.get('buildings',[]) if near(b['outline'][:1])]
ims=[]
for d in dates:
    im=Image.new('RGB',(N,N),'#d9d2c0'); g=ImageDraw.Draw(im); many=0
    for n in order:
        for s in L[n]:
            if not there(s,d): continue
            if 'outline' in s: g.polygon(P(s['outline']),fill=LOOK.get(n,'#ff00ff'))
            else: g.line(P(s['along']),fill=LOOK.get(n,'#ff00ff'),width=max(1,round(s['width']*k)),joint='curve')
    now=[b for b in B if there(b,d)]
    for b in now:
        h=b['height']; q=P(b['outline']); g.polygon([(x+h*.5*k,y+h*.35*k) for x,y in q],fill='#5d5a58')
    for b in now: g.polygon(P(b['outline']),fill=b.get('roof colour') or '#9a9184',outline='#4b4642' if k>.4 else None)
    g.text((8,8),f'{d:.1f}  {len(now)} buildings',fill='black'); ims.append(im)
c=min(len(ims),3); r=-(-len(ims)//c); sh=Image.new('RGB',(N*c,N*r))
for i,im in enumerate(ims): sh.paste(im,(i%c*N,i//c*N))
sh.save(out,quality=88); print(out,sh.size)
