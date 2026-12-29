"""Writes what the function gave for one date in the form that the page of the drawn city reads.

  python3 -I to_place.py <today's folder> <date.json> <facts.json> <new folder>

It adds nothing of its own to what stands there. It only turns rows into outlines, and the cover of the land into colours.
"""
import sys, json, os, shutil; sys.path.insert(0,'/home/user/work/cook')
import numpy as np, shapely, pyarrow as pa, pyarrow.parquet as pq, pyproj
from scipy import ndimage as nd
from geo import *
raw,dfile,ffile,out=sys.argv[1:5]; D=json.load(open(dfile)); F=json.load(open(ffile)); P=Place(raw); date=D['date']; os.makedirs(out+'/page',exist_ok=True)
back=pyproj.Transformer.from_crs(P.tr.target_crs,P.tr.source_crs,always_xy=True)
def deg(g): return shapely.transform(g,lambda c: np.stack(back.transform(c[:,0],c[:,1]),-1))
W,S,E,N=D['box']; box=shapely.box(W-400,S-400,E+400,N+400)
def write(t,geoms,rows,like):
    """The same columns as today's layer, with what is not said left empty."""
    sch=pq.read_schema(f'{raw}/{like}.parquet'); cols=[f.name for f in sch]; n=len(geoms); A=[]
    wkb=shapely.to_wkb(deg(np.array(geoms,object))) if n else []
    for f in sch:
        if f.name=='geometry': A.append(pa.array([bytes(b) for b in wkb],type=f.type))
        else: A.append(pa.array([r.get(f.name) for r in rows],type=f.type))
    pq.write_table(pa.table(A,schema=sch),f'{out}/{t}.parquet')
def rect(r,pad=0):
    a=r['turn']; ux,uy=np.sin(a),np.cos(a); w,h=r['width']/2+pad,r['depth']/2+pad
    return shapely.Polygon([(r['x']+ux*i*w-uy*j*h,r['y']+uy*i*w+ux*j*h) for i,j in((-1,-1),(1,-1),(1,1),(-1,1))])
# --- water at that date: today's, what was not yet filled, and ponds
u=D['unfilled']; st=u['step']; c=np.array(u['cells'],int); boxes=shapely.box(u['west']+(c%u['wide'])*st,u['south']+(c//u['wide'])*st,u['west']+(c%u['wide']+1)*st,u['south']+(c//u['wide']+1)*st) if len(c) else np.array([],object)
open_=shapely.union_all(boxes) if len(c) else shapely.Polygon(); open_=shapely.buffer(shapely.buffer(open_,7),-7) if len(c) else open_
today=shapely.union_all([shapely.Polygon(q['ring'],[h for h in q['holes']]) for q in F['water']]); ponds=[shapely.Polygon(q) for q in D['ponds']]
sea=shapely.union_all([today,open_]); sea=shapely.simplify(shapely.buffer(shapely.buffer(shapely.buffer(sea,9),-18),9),1.5); sea=shapely.union_all([shapely.intersection(sea,shapely.buffer(open_,30)),today,shapely.buffer(open_,-1)]) if len(c) else today
sea=shapely.buffer(shapely.buffer(sea,3),-3); shapely.prepare(sea); solid=shapely.difference(box,shapely.union_all([sea,*ponds])); shapely.prepare(solid)
wg=[p for p in shapely.get_parts(sea) if p.geom_type=='Polygon' and p.area>400]+ponds
wide=P.layer('water',['class','subtype']) ; far=[g for g in wide[0] if shapely.get_dimensions(g)==2]
write('water',wg,[dict(id=f'w{i}',**{'class':'river','subtype':'river'}) for i in range(len(wg))],'water')
# --- what stands
T=pq.read_table(f'{raw}/building.parquet'); ids=T.column('id').to_pylist(); at={i:k for k,i in enumerate(ids)}
kept=[at[r['id']] for r in D['rows'] if r['part']=='as on the map' and r['id'] in at]
names=[f.name for f in T.schema]; old=T.take(pa.array(kept,pa.int64())).to_pylist() if kept else []
G=[]; R=[]
for r in D['rows']:
    if r['part'] in('as on the map','pier'): continue
    p=rect(r)
    if not shapely.intersects(box,p): continue
    q=dict(id=r['id'],height=float(r['height']),min_height=None)
    if r['part']=='landmark':
        l=next(x for x in D['lost'] if 'lost/'+x['name']==r['id']); q.update({'class':'office','subtype':'commercial','facade_color':l['walls'],'facade_material':'stone','roof_shape':'flat'})
        if r['height']>150 and r['width']<30:   # a tower over a broad foot
            G.append(rect({**r,'width':r['width']*2.2,'depth':r['depth']*1.6})); R.append(dict(q,id=r['id']+'/foot',height=r['height']*.3))
    elif r['part']=='pier shed': q.update({'class':'warehouse','subtype':'industrial','facade_color':('#7d6a55','#8a7a68','#6f6256')[r['chance']%3],'roof_shape':'gabled','roof_height':2.6,'roof_color':('#6f6a64','#7d766c','#5f5b57')[r['chance']%3]})
    else:
        h=D['houses'][r['style']]; k=r['chance']; q.update({'class':{'house':'house','terrace':'terrace','apartments':'apartments','commercial':'commercial'}[h['use']],'subtype':'commercial' if h['use']=='commercial' else 'residential','facade_color':h['walls'][k%len(h['walls'])],'facade_material':h['material'] if h['material'] in('brick','stone','wood') else None,'roof_color':h['roofs'][(k//7)%len(h['roofs'])],'roof_shape':h['roof'],'num_floors':None})
        if h['roof']!='flat':
            along=h['gable']=='along the street'; q['roof_height']=float((r['depth'] if along else r['width'])*.42); q['roof_orientation']='across' if (along and r['depth']>r['width']) or (not along and r['width']>r['depth']) else 'along'
    G.append(p); R.append(q)
year={r['id']:r['from'] for r in D['rows'] if r['part']=='as on the map'}
for o in old:   # the library of the time in which it was built: no walls of glass before 1950
    if year[o['id']]<1945:
        if o.get('facade_material') in(None,'glass','metal','concrete'): o['facade_material']='stone' if (o.get('height') or 0)>30 or (year[o['id']]*7)%1<.3 else 'brick'
        if (o.get('class') or '') in('office','commercial','hotel') and (o.get('height') or 0)<42: o['class']='apartments'
og=shapely.from_wkb([o['geometry'] for o in old]) if old else []
sch=T.schema; allrows=[{k:v for k,v in o.items() if k!='geometry'} for o in old]; geo=[bytes(o['geometry']) for o in old]+[bytes(b) for b in shapely.to_wkb(deg(np.array(G,object)))]; allrows+=R
pq.write_table(pa.table([pa.array(geo,type=f.type) if f.name=='geometry' else pa.array([r.get(f.name) for r in allrows],type=f.type) for f in sch],schema=sch),f'{out}/building.parquet')
B=pq.read_table(f'{raw}/building_part.parquet'); stand={ids[k] for k in kept}; k=[i for i,b in enumerate(B.column('building_id').to_pylist()) if b in stand]; pq.write_table(B.take(pa.array(k,pa.int64())),f'{out}/building_part.parquet')
# --- streets
SG=pq.read_table(f'{raw}/segment.parquet'); have=set(D['ways']); sid=SG.column('id').to_pylist(); cls=SG.column('class').to_pylist(); sub=SG.column('subtype').to_pylist(); sg=P.flat(shapely.from_wkb(SG.column('geometry').to_numpy(zero_copy_only=False)))
k=[i for i in range(len(sid)) if sid[i] in have]; rows=SG.take(pa.array(k,pa.int64())).to_pylist(); g=[sg[i] for i in k]; keepg=[]; keepr=[]
for q,r in zip(g,rows):
    bridge=any('is_bridge' in (f.get('values') or []) for f in (r.get('road_flags') or [])); r.pop('geometry')
    if not bridge:
        q=shapely.intersection(q,solid)
        r['road_flags']=None; r['level_rules']=None
        if r['class'] in('motorway','trunk'): r['class']='secondary'
    for part in shapely.get_parts(q):
        if part.geom_type=='LineString' and part.length>4: keepg.append(part); keepr.append(dict(r))
for i,q in enumerate(D['gone']):
    for part in shapely.get_parts(shapely.intersection(shapely.LineString(q),solid)):
        if part.geom_type=='LineString' and part.length>4: keepg.append(part); keepr.append({'id':f'gone{i}','class':'residential','subtype':'road'})
if D['roads']:   # before the town is there, its road out is one line, and the pieces of street under it are left out
    lie=shapely.union_all([shapely.buffer(shapely.LineString(q),16) for q in D['roads']]); z=[(q,r) for q,r in zip(keepg,keepr) if shapely.length(shapely.intersection(q,lie))<.75*q.length or shapely.distance(q,shapely.Point(F['seeds'][0]['at']))<330]; keepg=[q for q,_ in z]; keepr=[r for _,r in z]
    for i,q in enumerate(D['roads']):
        for part in shapely.get_parts(shapely.intersection(shapely.LineString(q),solid)):
            if part.geom_type=='LineString' and part.length>4: keepg.append(part); keepr.append({'id':f'road{i}','class':'unclassified','subtype':'road'})
write('segment',keepg,keepr,'segment')
# --- piers, parks and fields
pr=[rect(r) for r in D['rows'] if r['part']=='pier']; write('infrastructure',pr,[{'id':f'p{i}','class':'pier','subtype':'pier'} for i in range(len(pr))],'infrastructure')
cv=D['covers']; A=np.array(cv['cells'],np.uint8).reshape(cv['high'],cv['wide']); nm=cv['names']; step=cv['step']
L=[];LR=[]
if date>1780:
    for q in F['parks']:
        p=shapely.intersection(shapely.Polygon(q['ring']),solid)
        if p.area>900 and p.geom_type in('Polygon','MultiPolygon'): L.append(p); LR.append({'id':f'k{len(L)}','class':'park','subtype':'park'})
# each field is one polygon, as the farmer sees it
def mask(names):
    m=np.isin(A,[nm.index(n) for n in names]); from rasterio.features import shapes; from rasterio.transform import from_origin
    ps=[shapely.geometry.shape(q) for q,v in shapes(m.astype(np.uint8),mask=m,transform=from_origin(W,N,step,step))]; u=shapely.union_all(ps) if ps else shapely.Polygon(); return shapely.simplify(shapely.buffer(shapely.buffer(shapely.buffer(u,9),-18),9),2.)
colour={}
if date<1870:
    ca,sa=.875,.485; farm=shapely.intersection(mask(['field','meadow','orchard']),solid); shapely.prepare(farm); s2=[]
    for i in range(-60,61):
        for j in range(-20,21):
            q=np.array([[i*62+1.2,j*190+1.2],[i*62+60.8,j*190+1.2],[i*62+60.8,j*190+188.8],[i*62+1.2,j*190+188.8]]); xy=np.c_[q[:,0]*ca+q[:,1]*sa,-q[:,0]*sa+q[:,1]*ca]; p=shapely.intersection(shapely.Polygon(xy),farm)
            for part in shapely.get_parts(p):
                if part.geom_type=='Polygon' and part.area>250:
                    m=shapely.point_on_surface(part); cc=int((m.x-W)/step),int((N-m.y)/step)
                    if not(0<=cc[0]<cv['wide'] and 0<=cc[1]<cv['high']): continue
                    n=nm[A[cc[1],cc[0]]]
                    if n in('field','orchard','meadow'): L.append(part); LR.append({'id':f'f{len(L)}','class':{'field':'farmland','meadow':'meadow','orchard':'orchard'}[n],'subtype':'agriculture'})
write('land_use',L,LR,'land_use')
wood=shapely.intersection(mask(['wood']),solid); ws=[p for p in shapely.get_parts(wood) if p.geom_type=='Polygon' and p.area>300]; marsh=[p for p in shapely.get_parts(shapely.intersection(mask(['marsh']),solid)) if p.geom_type=='Polygon' and p.area>300]
write('land',ws+marsh,[{'id':f'l{i}','class':'wood' if i<len(ws) else 'wetland','subtype':'forest' if i<len(ws) else 'wetland'} for i in range(len(ws)+len(marsh))],'land')
# --- the colours that a satellite would have seen, in steps of 10 m, over the whole place
H10=int((P.n-P.s)/10); W10=int((P.e-P.w)/10); X=P.w+(np.arange(W10)+.5)*10; Y=P.n-(np.arange(H10)+.5)*10; full=np.full((H10,W10),nm.index('water'),np.uint8); near=A[::max(1,int(10/step)),::max(1,int(10/step))]; y0=int((P.n-N)/10); x0=int((W-P.w)/10); full[y0:y0+near.shape[0],x0:x0+near.shape[1]]=near
col=dict(water=(.022,.040,.045,.03),town=(.135,.118,.092,.17) if date<1800 else (.112,.105,.095,.15),field=(.165,.128,.066,.28),meadow=(.062,.085,.036,.36),orchard=(.052,.078,.034,.36),wood=(.024,.040,.018,.30),marsh=(.070,.080,.042,.28),park=(.066,.092,.038,.38)); I=np.array([col[n] for n in nm],np.float32)[full]
rng=np.random.default_rng(8); ca,sa=.875,.485; XX,YY=np.meshgrid(X,Y); fu=np.floor((XX*ca-YY*sa)/62).astype(int); fv=np.floor((XX*sa+YY*ca)/190).astype(int); h=(np.abs(fu*73856093 ^ fv*19349663)%1009)/1009.
isf=np.isin(full,[nm.index(n) for n in('field','meadow','orchard')])[...,None]; ripe=(full==nm.index('field'))[...,None]
if date<1800:   # gardens and trodden earth between the houses of a small town
    tw=full==nm.index('town'); gd=nd.zoom(rng.random((H10//3+2,W10//3+2)),3,order=1)[:H10,:W10]; I=np.where((tw&(gd>.47))[...,None],np.array([.070,.086,.038,.36],np.float32),np.where(tw[...,None],np.array([.165,.128,.084,.2],np.float32),I))
kinds=np.array([(.205,.158,.070,.30),(.150,.105,.066,.18),(.118,.112,.048,.32),(.098,.116,.046,.36),(.180,.150,.082,.26)],np.float32)[(h*5).astype(int).clip(0,4)]; I=np.where(ripe,kinds,I); I=I*np.where(isf,.82+.36*((h*7)%1)[...,None],1); I*=(1+.10*nd.gaussian_filter(rng.normal(size=I.shape[:2]),1.)[...,None]*2)
for b,i in(('B04',0),('B03',1),('B02',2),('B08',3)): np.save(f'{out}/s2_past_{b}.npy',np.clip(I[...,i]*1e4,0,65535).astype(np.uint16))
code=dict(water=80,town=60 if date<1800 else 50,field=40,meadow=30,orchard=30,wood=10,marsh=90,park=30); np.save(f'{out}/cover.npy',np.array([code[n] for n in nm],np.uint8)[full])
# --- heights of the ground: today's, and nought where there was water
uz=np.load('/mnt/project-files/ground/bare-ground-usgs.npz'); gr=P.ras('ground').copy(); gx=P.w+(np.arange(gr.shape[1])+.5)*15; gy=P.n-(np.arange(gr.shape[0])+.5)*15; gxx,gyy=np.meshgrid(gx,gy); lon,lat=back.transform(gxx.ravel(),gyy.ravel()); hz=nd.gaussian_filter(uz['height_dm'].astype(np.float32)/10,1.1); rr=(float(uz['north'])-lat)/float(uz['step_lat'])-.5; cc=(lon-float(uz['west']))/float(uz['step_lon'])-.5; gr=nd.map_coordinates(hz,[rr,cc],order=1,mode='nearest').reshape(gr.shape).astype(gr.dtype); wetc=shapely.contains_xy(sea,gxx,gyy); np.save(f'{out}/ground.npy',gr); np.save(f'{out}/dem.npy',gr)
# --- trees, as the page wants them
t=np.array(D['trees'],np.float32).reshape(-1,5); ok=shapely.contains_xy(shapely.buffer(solid,-2),t[:,0],t[:,1]) if len(t) else np.zeros(0,bool); t=t[ok]
from scipy.spatial import cKDTree
z=np.maximum(P.at(gr,15,t[:,0],t[:,1]),1.9); pal=np.array([lin(c) for c in('#4c5a34','#56653a','#414f2d','#5f6b40','#4a5a3c','#6a7044')]); cc=pal[(t[:,4]*len(pal)).astype(int).clip(0,5)]*(.8+.45*((t[:,4]*97)%1))[:,None]
np.stack([t[:,0],t[:,1],z,t[:,3],np.maximum(t[:,2],t[:,3]*1.5),cc[:,0],cc[:,1],cc[:,2],np.floor(((t[:,4]*31)%1)*12),(t[:,4]*17)%1],-1).astype(np.float32).tofile(f'{out}/page/trees.bin')
for f in('crownA.rgba','crownB.rgba'): shutil.copy(f'{raw}/page/{f}',f'{out}/page/{f}')
m=dict(P.m); m.update(name=f'{P.m["name"]} {int(date)}',summer='past',winter='past',taxis=0,crowd=.02 if date>1800 else .012,street='earth' if date<1760 else ('stone' if date<1925 else 'asphalt'),date=date); json.dump(m,open(f'{out}/place.json','w'))
json.dump(dict(ships=D['ships'],kinds=D['kinds'],forts=D['forts'],date=date),open(f'{out}/afloat.json','w'))
print(date,'of today',len(kept),'by rule',len(R),'streets',len(keepg),'piers',len(pr),'fields and parks',len(L),'woods',len(ws),'trees',len(t))
