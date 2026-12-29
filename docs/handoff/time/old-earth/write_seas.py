"""Writes content/cosmos/old-seas.json: the edges of the lands under water, land that fell dry on them, and the seas over the lands."""
import sys, json, pickle, re, os
REPO=sys.argv[1]; OUT=REPO+'/content/cosmos/old-seas.json'
src=open('/home/user/scratch/drift/write.py').read(); NAMES=eval(re.search(r'NAMES=(\{.*?\})\n',src).group(1))
d=pickle.load(open('/home/user/scratch/drift/seas.pkl','rb')); KEYS,OLD,res=d['keys'],d['old'],d['res']
BARE=d['bare']; GAPS=pickle.load(open('/home/user/scratch/drift/gaps.pkl','rb'))
name=lambda a: NAMES.get(a,f'plate {a}'); year=lambda ma: -int(round(ma*1e6))
SW='block:cosmos/scotese-wright-2018'; KS='block:cosmos/kocsis-scotese-2023'; CAO='block:cosmos/cao-2024'
END=-6000
import numpy as np
def km2(o):
    p=np.radians(np.array(o)); v=np.stack([np.cos(p[:,1])*np.cos(p[:,0]),np.cos(p[:,1])*np.sin(p[:,0]),np.sin(p[:,1])],1)
    return np.linalg.norm(np.cross(v,np.roll(v,-1,0)).sum(0)/2)*6371**2
LEAST=4e4 # a sea or a land smaller than this is 25 pixels on the coarsest tile
def shapes(k,i): return [dict(plate=name(r['anchor']),outline=o) for r in res for o in r[k][i] if len(o)>3 and (k=='edges' or km2(o)>=LEAST)]
def gone(k,t): return [dict(plate='none',outline=o) for o in GAPS[t][k] if len(o)>3]
def part(nm,start,end,detail,layers,sources): return {'part':'map on a globe','name':nm,'of':'block:cosmos/earth','detail':detail,'life':dict(start=start,end=end),'layers':layers,'evidence':[dict(source=s,sure='example') for s in sources]}
def layer(nm,look,keys): return dict(name=nm,look=look,material=WATER if 'sea' in look else 'rock',change='blends',keys=[dict(**({} if i==0 else dict(date=y)),shapes=s) for i,(y,s) in enumerate(keys)])
WATER='water'
recs=[{'source':SW,'title':'PALEOMAP Paleodigital Elevation Models (PaleoDEMS) for the Phanerozoic','by':'C. R. Scotese and N. M. Wright','link':'https://zenodo.org/records/5460860','licence':'CC BY 4.0','credit':'Seas and coasts of the last 540 million years from the PALEOMAP PaleoDEMs of Scotese and Wright (2018), carried back to the land of today and simplified. CC BY 4.0.'},
{'source':KS,'title':'PaleoMAP PaleoCoastlines data, with the plate model of the maps','by':'Á. T. Kocsis and C. R. Scotese','link':'https://zenodo.org/records/7994000','licence':'CC BY 4.0','credit':'Plates of the PALEOMAP maps from Kocsis and Scotese (2023). CC BY 4.0.'}]
AT=[3300,2500,1800,1300,1000,700,560,480,360,240,100,20]
edges=[(year(4000),[])]+[(year(AT[i]),shapes('edges',i)) for i in range(len(AT))]
recs.append(part('edges of the lands',year(4000),END,40000,[layer('edges of the lands','shallow sea',edges)],[CAO,SW]))
ENDS=(-3600000,[])
wet=[(year(600),[])]+[(year(t),shapes('wet',i)) for i,t in enumerate(KEYS)]+[ENDS]
recs.append(part('new seas over the lands',year(600),ENDS[0],40000,[layer('new seas over the lands','shallow sea',wet)],[SW,KS]))
dry=[(year(600),[])]+[(year(t),shapes('dry',i)) for i,t in enumerate(KEYS)]+[ENDS]
def greens(rows,nm):
    """Bare until plants have spread over the land, and green from then on."""
    upto=[(y,s) for y,s in rows if y<=year(430)]+[(year(400),[])]; since=[(y,s) for y,s in rows if y>=year(470)]
    green=layer(nm+' and green','mild land',since); green['keys'][0]['date']=since[0][0]
    return [green,layer(nm+' and bare','bare land',upto)]
recs.append(part('edges that are land',year(600),ENDS[0],40000,greens(dry,'edges that are land'),[SW,KS]))
# What has been folded up or has gone down since lies on no piece of crust of today. It has maps of its own, because the
# coarse look of one map has to fit on one page.
lost=[(year(600),[])]+[(year(t),gone('dry',t)) for t in KEYS]+[ENDS]
recs.append(part('edges where land has gone',year(600),ENDS[0],40000,greens(lost,'edges where land has gone'),[SW,KS]))
deep=[(year(600),[])]+[(year(t),gone('wet',t)) for t in KEYS]+[ENDS]
recs.append(part('new seas where land has gone',year(600),ENDS[0],40000,[layer('new seas where land has gone','shallow sea',deep)],[SW,KS]))
compact=lambda o: json.dumps(o,separators=(',',':'),ensure_ascii=False)
open(OUT,'w').write('[\n'+',\n'.join(compact(r) for r in recs)+'\n]\n'); print(round(os.path.getsize(OUT)/1e6,2),'MB')
