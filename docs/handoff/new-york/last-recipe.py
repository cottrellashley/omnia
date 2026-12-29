"""Makes the last recipe: the true middle, the floor without the open sea, and what the other threads bring. usage: <recipe>"""
import json,re,sys,shutil,os,pickle
import shapely
d=sys.argv[1]; S='/mnt/project-files/ground/'
east,north=-74.004002287+74.004026294, 40.722588781-40.722542441
def moved(m):
    return f"{m[1]}[{float(m[2])+east:.7f}, {float(m[3])+north:.7f}]"
for name in ('town.yaml','places.yaml'):
    t=open(f'{d}/{name}').read(); t,n=re.subn(r'((?:ground: |"ground":))\[(-?[\d.]+), *(-?[\d.]+)\]',moved,t); print(name,n,'places moved'); open(f'{d}/{name}','w').write(t)
shutil.copy(S+'bridges/bridges-with-years.yaml',d+'/ground/bridges.yaml')
for n in ('statue.yaml','landmarks.yaml'): shutil.copy(S+'landmarks/'+n,d+'/'+n)
t=open(d+'/sources.yaml').read().rstrip(); more=open(S+'landmarks/sources-of-landmarks.yaml').read().strip()
open(d+'/sources.yaml','w').write(t+'\n\n---\n'+more+'\n')
floor=pickle.load(open('/tmp/ny/floor.pickle','rb'))
g=json.load(open(d+'/ground.json')); [r]=[r for r in g if 'styles' in r]
ring=lambda c:[[round(x,1),round(y,1)] for x,y in list(c.coords)[:-1]]
def whole(p):
    # A patch has no holes, so one with a bay in its middle is cut there. The halves reach half a metre over each other.
    if not len(p.interiors): return [p]
    x=p.interiors[0].centroid.x; w,s,e,n=p.bounds
    halves=[p.intersection(shapely.box(*b)) for b in ((w-1,s-1,x+0.5,n+1),(x-0.5,s-1,e+1,n+1))]
    return [q for h in halves for one in shapely.get_parts(h) if one.geom_type=='Polygon' and one.area>1 for q in whole(one)]
pieces=[q for p in shapely.get_parts(floor) for q in whole(p)]
shapes=[{'outline':ring(shapely.orient_polygons(p).exterior)} for p in pieces]
assert r['layers'][0]['name']=='floor'; r['layers'][0]['shapes']=shapes
json.dump(g,open(d+'/ground.json','w'),separators=(',',':'),ensure_ascii=False); print(len(shapes),'pieces of floor')
