"""Turns the open map of a region, and what is known of its past, into the facts that tools/past reads.
  python3 facts.py <raw folder> <towns.json> <facts of the lab for the middle> <years by id.json> <out> [west south east north in metres]"""
import sys,json,os,time,numpy as np,shapely,pyproj,pyarrow.parquet as pq,pyarrow.compute as pc
from shapely import STRtree
raw,townf,labf,yearf,out=sys.argv[1:6]; T=json.load(open(townf)); t0=time.time(); tick=lambda w: print(f'{time.time()-t0:6.1f} s  {w}',flush=True)
lon,lat=T['middle']; fwd=pyproj.Transformer.from_crs('EPSG:4326',f'+proj=aeqd +lat_0={lat} +lon_0={lon} +datum=WGS84 +units=m',always_xy=True)
def flat(g): return shapely.transform(g,lambda c:np.stack(fwd.transform(c[:,0],c[:,1]),-1))
def table(n,cols,keep=None):
    t=pq.read_table(f'{raw}/{n}.parquet',columns=cols+['geometry'])
    if keep is not None: t=t.filter(keep(t))
    return flat(shapely.from_wkb(t.column('geometry').to_numpy(zero_copy_only=False))),t
# --- the lands
g,t=table('division_area',['names','subtype','class'],lambda t:pc.and_(pc.equal(t['subtype'],'county'),pc.equal(t['class'],'land'))); names=[(n or {}).get('primary') for n in t['names'].to_pylist()]
land={k:shapely.make_valid(g[names.index(v['county'])]) for k,v in T['lands'].items()}; whole=shapely.union_all(list(land.values()))
box=[float(v) for v in sys.argv[6:10]] if len(sys.argv)>9 else [np.floor(whole.bounds[0]/2000)*2000,np.floor(whole.bounds[1]/2000)*2000,np.ceil(whole.bounds[2]/2000)*2000,np.ceil(whole.bounds[3]/2000)*2000]
BOX=shapely.box(*box); near=shapely.buffer(shapely.intersection(whole,BOX),400); shapely.prepare(near); shapely.prepare(whole); print('box',box); tick('lands')
rnd=lambda c:np.round(c,1).tolist()
def areas(p,tol=1.,least=400.,side=4000.):
    """An area in pieces, each with its holes, and none wider than some kilometres."""
    o=[]; p=shapely.simplify(shapely.make_valid(p),tol); w,s,e,n=p.bounds
    for x in np.arange(np.floor(w/side)*side,e,side):
        for y in np.arange(np.floor(s/side)*side,n,side):
            for q in shapely.get_parts(shapely.make_valid(shapely.clip_by_rect(p,x,y,x+side,y+side))):
                if q.geom_type=='Polygon' and q.area>=least: o.append({'ring':rnd(shapely.get_coordinates(q.exterior)[:-1]),**({'holes':h} if (h:=[rnd(shapely.get_coordinates(i)[:-1]) for i in q.interiors if shapely.Polygon(i).area>least]) else {})})
    return o
# --- water and open ground
g,t=table('water',['subtype','class']); sub=np.array(t['subtype'].to_pylist()); cls=np.array([c or '' for c in t['class'].to_pylist()]); poly=np.isin(shapely.get_type_id(g),(3,6)); ok=poly&np.isin(sub,('ocean','river','water','lake','pond','canal','reservoir','stream'))&~np.isin(cls,('wastewater','fairway','ditch','drain','basin')); wg=shapely.make_valid(g[ok]); wg=wg[shapely.intersects(wg,near)&(shapely.area(wg)>400)]
water=shapely.union_all([shapely.intersection(q,shapely.buffer(BOX,500)) for q in wg]); W=areas(water); tick(f'water {len(W)}')
g,t=table('land_use',['subtype','class','names']); sub=np.array(t['subtype'].to_pylist()); cls=np.array([c or '' for c in t['class'].to_pylist()]); poly=np.isin(shapely.get_type_id(g),(3,6))
ok=poly&(np.isin(sub,('park','cemetery','protected','golf','landfill','military','agriculture'))|np.isin(cls,('recreation_ground','railway','track','zoo','theme_park','golf_course','pitch','stadium')))&(shapely.area(g)>4000); og=shapely.make_valid(g[ok]); hit=shapely.intersects(og,near); on=[(n or {}).get('primary') for n in t['names'].filter(ok).filter(hit).to_pylist()]; og=og[hit]
g,t=table('infrastructure',['subtype','class','names'],lambda t:pc.equal(t['subtype'],'airport')); poly=np.isin(shapely.get_type_id(g),(3,6)); ag=shapely.make_valid(g[poly]); an=[(n or {}).get('primary') for n in t['names'].filter(poly).to_pylist()]; acl=t['class'].filter(poly).to_pylist(); fields=[(n,c,a) for n,c,a in zip(an,acl,ag) if a.area>3e5 and shapely.intersects(a,near)]; print('airfields',[(n,c,round(a.area/1e4)) for n,c,a in fields])
O=areas(shapely.union_all(list(og)+[a for _,_,a in fields]),2.,4000.); tick(f'open {len(O)}')
# --- streets
CLASS={'motorway':'motorway','trunk':'main road','primary':'main road','secondary':'road','tertiary':'small road','residential':'street','unclassified':'street','living_street':'street','pedestrian':'street','service':'back way','unknown':'back way'}
g,t=table('segment',['id','class','subtype','names','road_flags'],lambda t:pc.and_(pc.equal(t['subtype'],'road'),pc.is_in(t['class'],__import__('pyarrow').array(list(CLASS))))); hit=shapely.intersects(near,g); g=g[hit]; t=t.filter(hit); cls=t['class'].to_pylist(); ids=t['id'].to_pylist(); flags=t['road_flags'].to_pylist()
L=json.load(open(labf)); opened={w['id']:w['start'][0] for w in L['ways'] if 'start' in w}; nm=[(q or {}).get('primary') or '' for q in t['names'].to_pylist()]
ways=[]; long=shapely.length(g)
for i,q in enumerate(g):
    if q.geom_type!='LineString' or long[i]<2: continue
    v={v for f in (flags[i] or []) for v in (f.get('values') or [])}
    if 'is_tunnel' in v: continue
    if 'is_bridge' in v and ids[i] not in opened:
        y=next((y for n,y in T['bridges'].items() if n in nm[i]),None)
        if y: opened[ids[i]]=y
    n=int(np.ceil(long[i]/300)); c=shapely.get_coordinates(q); d=np.r_[0,np.cumsum(np.hypot(*np.diff(c,axis=0).T))]
    for k in range(n):
        a,b=d[-1]*k/n,d[-1]*(k+1)/n; m=(d>a+.05)&(d<b-.05); xy=np.r_[[[np.interp(a,d,c[:,0]),np.interp(a,d,c[:,1])]],c[m],[[np.interp(b,d,c[:,0]),np.interp(b,d,c[:,1])]]]
        ways.append({'id':ids[i]+(f'/{k}' if n>1 else ''),'sort':CLASS[cls[i]],'line':rnd(xy),**({'bridge':True} if 'is_bridge' in v else {}),**({'opened':opened[ids[i]]} if ids[i] in opened else {})})
tick(f'streets {len(g)} in {len(ways)} stretches, {len(opened)} with a year')
# --- what the lab knows of the middle, laid onto this plane
back=pyproj.Transformer.from_crs('+proj=aeqd +lat_0=40.7080 +lon_0=-74.0080 +datum=WGS84 +units=m','EPSG:4326',always_xy=True)
def over(c): c=np.asarray(c,float).reshape(-1,2); return np.stack(fwd.transform(*back.transform(c[:,0],c[:,1])),-1)
def boxed(at,turn,w,d):
    ux,uy=np.sin(turn),np.cos(turn); return over([[at[0]+(ux*i*w-uy*j*d)/2,at[1]+(uy*i*w+ux*j*d)/2] for i,j in((-1,-1),(1,-1),(1,1),(-1,1))])
made=[{'ring':rnd(over(a['ring'])),'made':a['start'],**({'in one go':True} if a.get('whole') else {})} for a in L['areas'] if a['kind']=='filled']
for n,a,b in T['made']:
    f=[q for m,_,q in fields if m==n]
    if f: made+=[{'ring':q['ring'],**({'holes':q['holes']} if 'holes' in q else {}),'made':[a,b]} for q in areas(shapely.difference(f[0],water),2.,4000.,20000.)]
dry=shapely.intersection(whole,BOX); islands=[q for q in shapely.get_parts(shapely.difference(dry,water)) if q.area<3e6]
for f in T.get('filled',[]):
    if 'ring' in f: q=shapely.Polygon(np.stack(fwd.transform(*np.array(f['ring']).T),-1))
    else:
        disc=lambda lo,la,r:shapely.buffer(shapely.Point(*fwd.transform(lo,la)),r,quad_segs=6); q=shapely.difference(disc(*f['around']),disc(*f['but']))
    got=areas(shapely.union_all([shapely.intersection(i,q) for i in islands if i.intersects(q)]),2.,1500.,20000.); made+=[{**a,'made':f['made']} for a in got]; print(f['name'],round(sum(shapely.Polygon(a['ring']).area for a in got)/1e4,1),'ha')
if 'piers that are land today' in T:
    from piers_today import built_out, piers
    found=piers(whole,water,BOX.bounds,T['piers that are land today']['made'])
    made+=[{'ring':rnd(shapely.get_coordinates(q)[:-1]),'made':[y,y],'in one go':True} for q,y in found]
    tick(f'{len(found)} piers that are land today')
    for f in T.get('built out',[]):
        ring=shapely.Polygon(np.stack(fwd.transform(*np.array(f['ring']).T),-1)); found=built_out(whole,water,BOX.bounds,ring,f['reach'],f['made'])
        old=[shapely.Point(*fwd.transform(*i['at'])) for i in T.get('old islands',[])]; found=[(q,y) for q,y in found if not any(q.covers(i) for i in old)]
        made+=[{'ring':rnd(shapely.get_coordinates(q.exterior)[:-1]),'made':[y,y],'in one go':True} for q,y in found]; tick(f"{f['name']}: {len(found)} pieces built out, {round(sum(q.area for q,_ in found)/1e4)} ha")
lost=[{'name':q['name'],'ring':rnd(over(q['ring']) if 'ring' in q else boxed(q['at'],q['turn'],q['width'],q['depth'])),'from':q['start'],'to':q['end']} for q in L['lost']]+[{'name':f['name'],'ring':rnd(boxed(f['at'],np.pi/2-f['turn'],f['side']*1.45,f['side']*1.45)),'from':f['from'],'to':f['to']} for f in L['forts']]
fires=[{'ring':rnd(over(e['ring'])),'at':e['at'],'share':e.get('share',1),'again':e.get('again',[.5,2])} for e in L['events'] if e['kind']=='fire']
clear=[{'ring':rnd(over(e['ring'])),'at':e['at'],'takes':e.get('takes',1),'until':e.get('until',e['at']),'streets':e.get('streets',e.get('until',e['at']))} for e in L['events'] if e['kind']=='cleared']
shores=[{'line':rnd(over(s['line'])),'from':s['start'],**({'to':s['end']} if 'end' in s else {})} for s in L['shores']]
seeds={s['of']:s for s in L['seeds']}; rows=lambda of,what:sorted([r for a in L['amounts'] if a['of']==of and a['what']==what for r in a['rows']])
lands=[]
for k,v in T['lands'].items():
    q=dict(name=k,areas=areas(shapely.intersection(land[k],BOX),3.,2000.,20000.))
    if 'from lab' in v: q['people']=rows(v['from lab'],'people'); q['hectares built up']=rows(v['from lab'],'hectares built up')
    else: q['people']=v['people']
    for w in('hectares built up','hectares farmed'):
        if w in v: q[w]=v[w]
    if q['areas']: lands.append(q)
in_box=lambda x,y:box[0]<=x<box[2] and box[1]<=y<box[3]
limit=next((l for l in L.get('limits',[]) if l['of']=='Manhattan'),None); a=over([seeds['Manhattan']['at']])[0]
towns=[{'name':'New York','land':'Manhattan','at':rnd(a),'from':seeds['Manhattan']['from'],'pull':1,**({'limit':rnd(over(limit['ring']))} if limit else {})}]
for n,of,x,y,f,p in T['towns']:
    x,y=fwd.transform(x,y)
    if in_box(x,y): towns.append({'name':n,'land':of,'at':[round(x,1),round(y,1)],'from':f,'pull':p})
os.makedirs(f'{out}/squares',exist_ok=True)
# --- what only the step that draws needs: parks with their years, marshes, and how things that are gone looked
parks=[]
for p_,n_ in zip(og,on):
    if n_: parks.append({'name':n_,'year':next((y for k,y in T['parks'].items() if k==n_ or k.replace('Saint','St.')==n_),0),'rings':[a['ring'] for a in areas(p_,2.,500.,1e6)]})
marsh=[]
for n,a,b in T['marshes']:
    for q in [q for m,_,q in fields if m==n][:1]+[p_ for p_,n_ in zip(og,on) if n_==n]: marsh+=[{'rings':[c['ring']]+c.get('holes',[]),'until':[a,b]} for c in areas(shapely.difference(q,water),3.,3000.,2000.)]
ponds=[{'ring':rnd(over(a['ring'])),'until':a['end'],'sure':a['sure']} for a in L['areas'] if a['kind']=='pond']
turned=lambda q:{**{k:v for k,v in q.items() if k not in('ring','line','at')},**({'at':rnd(over([q['at']])[0]) if isinstance(q['at'],(list,tuple)) else q['at']} if 'at' in q else {}),**({'ring':rnd(over(q['ring']))} if 'ring' in q else {}),**({'line':rnd(over(q['line']))} if 'line' in q else {})}
json.dump({'parks':parks,'marshes':marsh,'ponds':ponds,'lost':[turned(q) for q in L['lost']],'walls':[turned(q) for q in L['walls']],'forts':[turned(q) for q in L['forts']],'events':[turned(q) for q in L['events']]},open(f'{out}/drawn.json','w')); tick(f'{len(parks)} parks, {sum(1 for p_ in parks if p_["year"])} with a year, {len(marsh)} marshes')
json.dump({'name':T['name'],'box':box,'square':T['square'],'today':T['today'],'lands':lands,'towns':towns,'water':W,'open':O,'made':made,'shores':shores,'lost':lost,'fires':fires,'clearings':clear},open(f'{out}/region.json','w'))
json.dump(ways,open(f'{out}/ways.json','w')); tick('region.json')
# --- the buildings, square by square
years=json.load(open(yearf)) if yearf!='-' else {}
g,t=table('building',['id','height','num_floors','is_underground']); g=shapely.make_valid(g); tick('buildings read'); c=shapely.centroid(g); X,Y=shapely.get_x(c),shapely.get_y(c); ug=np.array([bool(u) for u in t['is_underground'].to_pylist()]); ok=(X>=box[0])&(X<box[2])&(Y>=box[1])&(Y<box[3])&~ug; ok[ok]=shapely.contains_xy(near,X[ok],Y[ok]); idx=np.flatnonzero(ok); g=g[idx]; X,Y=X[idx],Y[idx]; ids=t['id'].take(idx).to_pylist(); h=t['height'].take(idx).to_numpy(zero_copy_only=False).astype(float); f=t['num_floors'].take(idx).to_numpy(zero_copy_only=False).astype(float); H=np.where(np.isfinite(h),h,np.where(np.isfinite(f),f*3.3,0)); tick(f'{len(idx)} buildings')
known={b['id']:b['start'] for b in L['buildings'] if 'start' in b}; kn=0
col=((X-box[0])//T['square']).astype(int); row=((Y-box[1])//T['square']).astype(int); wide=int(np.ceil((box[2]-box[0])/T['square'])); sq=row*wide+col; order=np.argsort(sq,kind='stable')
big=shapely.get_type_id(g); 
for i in np.flatnonzero(big!=3):
    p=[q for q in shapely.get_parts(g[i]) if q.geom_type=='Polygon']; g[i]=max(p,key=lambda q:q.area) if p else shapely.Polygon()
g=shapely.simplify(g,.15); ring=shapely.get_exterior_ring(g); xy,ix=shapely.get_coordinates(ring,return_index=True); xy=np.round(xy,1); start=np.searchsorted(ix,np.arange(len(g))); stop=np.searchsorted(ix,np.arange(len(g)),side='right'); tick('rings')
cur=None; part=[]
def write():
    if part: open(f'{out}/squares/{cur%wide}_{cur//wide}.json','w').write('{"buildings":['+',\n'.join(part)+']}')
for i in order:
    if sq[i]!=cur: write(); cur,part=sq[i],[]
    if stop[i]-start[i]<4: continue
    b=known.get(ids[i]) or years.get(ids[i]); kn+=b is not None
    r=xy[start[i]:stop[i]-1]; part.append('{"id":"'+ids[i]+'","ring":'+json.dumps(r.tolist(),separators=(',',':'))+f',"height":{H[i]:g}'+(f',"built":{json.dumps(b)}' if b else '')+'}')
write(); tick(f'squares written, {kn} buildings with a known year')
