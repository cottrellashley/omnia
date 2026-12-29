"""Gives the recipe of a place of today its past.

    python3 through_time.py <recipe of today> <facts> <answer of tools/past> <habits.json> <new folder> [only these files, as 013-018,013-017]

The recipe of today holds each building, street and park as the map has it. The answer says since when each of them is there, and what stood there before. Out comes a recipe of the same form in which everything has years of its own."""
import sys,os,json,re,time,datetime,glob,shutil,collections,multiprocessing as mp,numpy as np,shapely,contourpy
from scipy import ndimage as nd
from shapely import STRtree
src,facts,answer,habitsf,out=sys.argv[1:6]; ONLY=sys.argv[6].split(',') if len(sys.argv)>6 else None; T0=time.time()
def tick(w): print(f'{time.time()-T0:6.1f} s  {w}',flush=True)
# --- numbers that belong to a place, and dates
def chance(*k):
    h=2166136261
    for v in k: h=((h^(int(v)&0xffffffff))*16777619)&0xffffffff; h^=h>>15
    return ((h*2654435761)&0xffffffff)/2**32
def lattice(i,j,which):
    h=(np.asarray(i,np.int64)*73856093^np.asarray(j,np.int64)*19349663^which*83492791)&0xffffffff; h=(h^(h>>15))*2246822519&0xffffffff; h=(h^(h>>13))*3266489917&0xffffffff; return ((h^(h>>16))>>8)/2**24
def noise(x,y,across,which):   # goes over smoothly from place to place, from 0 to 1
    u,v=x/across,y/across; i,j=np.floor(u),np.floor(v); a,b=u-i,v-j; a=a*a*(3-2*a); b=b*b*(3-2*b); i=i.astype(np.int64); j=j.astype(np.int64)
    return (lattice(i,j,which)*(1-a)+lattice(i+1,j,which)*a)*(1-b)+(lattice(i,j+1,which)*(1-a)+lattice(i+1,j+1,which)*a)*b
R=json.load(open(f'{facts}/region.json')); A=json.load(open(f'{answer}/region.json')); K=json.load(open(habitsf)); X_=json.load(open(f'{facts}/drawn.json')); TODAY=R['today']; BEGIN=min(t['from'] for t in R['towns'])-.4; FIRST=int(BEGIN)
def day(y): y=min(max(y,BEGIN),TODAY); k=int(y); return (datetime.date(k,1,1)+datetime.timedelta(days=min(364,int((y-k)*365.2425)))).isoformat()
def when(y,doubt=0,exact=False):
    """What a rule works out is known to the year at best. Whole years also let houses share their lives, which makes the pages few."""
    if exact: return day(y)
    k=min(max(int(y),FIRST),int(TODAY)); return k if doubt<=0 or y<FIRST+1 else {'from':min(max(FIRST+1,int(y-doubt)),k),'to':max(min(int(TODAY),int(y+doubt)),k),'best':k}
def life(a,b=None,doubt=0,exact=False): return {'start':when(a,doubt,exact),**({'end':when(b,doubt,exact)} if b is not None and b<TODAY else {})}
def lasts(q):
    L=q.get('life')
    if not L or 'end' not in L: return True
    at=lambda v:(f"{v['from']}",f"{v['best']}") if isinstance(v,dict) else (f'{v}',f'{v}'); a,b=at(L['start']),at(L['end']); return a[1]<b[1] and a[0]<=b[0]
# --- what the answer says of every place
class Sheet:
    def __init__(s,of,values): s.w,s.s,s.step,s.wide,s.high=(of[k] for k in('west','south','step','wide','high')); s.v=values
    def at(s,x,y,none=0.):
        c=np.floor((np.asarray(x)-s.w)/s.step).astype(int); r=np.floor((np.asarray(y)-s.s)/s.step).astype(int); ok=(c>=0)&(r>=0)&(c<s.wide)&(r<s.high); return np.where(ok,s.v[np.where(ok,r*s.wide+c,0)],none)
read=lambda n,t:np.fromfile(f'{answer}/{n}',t); co,fi=A['coarse'],A['fine']; land=read('land.u8',np.uint8).reshape(co['high'],co['wide']); near=nd.distance_transform_edt(land==0,return_distances=False,return_indices=True)
onland=lambda v:v.reshape(land.shape)[near[0],near[1]].ravel(); SETTLED=Sheet(co,onland(read('settled.f32',np.float32))); CLEARED=Sheet(co,onland(nd.median_filter(read('cleared.f32',np.float32).reshape(land.shape),9).ravel())); LAND=Sheet(co,land.ravel()); MADE=Sheet(fi,read('made.f32',np.float32)); BLOCK=Sheet(fi,read('blocks.f32',np.float32)); WET=Sheet(fi,read('wet.u8',np.uint8))
reached=lambda x,y:np.maximum(SETTLED.at(x,y,TODAY),MADE.at(x,y))
_w=WET.v.reshape(WET.high,WET.wide)==1; _l,_n=nd.label(_w); _z=np.bincount(_l.ravel()); _z[0]=0; SEA=Sheet(fi,(_z[_l]*WET.step**2>1.5e5).ravel().astype(np.uint8))
ST=[s for s in A['streets'] if len(s['line'])>1]; G_ST=[s for s in ST if 'to' in s]; ST=[s for s in ST if 'to' not in s]
NAMES=json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'street-names.json')))
def paved():
    """The years when each street gets stones, and when it gets asphalt. A street is paved as a whole, over some hundred metres at a time, a few years after most of its houses came."""
    import zlib
    of=collections.defaultdict(list); key=[]
    for j,s in enumerate(ST):
        mx,my=np.asarray(s['line'],float).mean(0); n=NAMES.get(re.split('[/#]',s['id'])[0]) or s['id']; key.append((zlib.crc32(n.encode()),int(mx//900),int(my//900))); of[key[-1]].append(s['from'])
    mid={k:float(np.percentile(v,60)) for k,v in of.items()}
    return np.array([max(mid[k]+2+9*chance(k[0],1),1758+50*chance(k[0],2)) for k in key]),np.array([1893+27*chance(k[0],3) for k in key])
def lines(ls): n=np.array([len(l) for l in ls]); return shapely.linestrings(np.concatenate([np.asarray(l,float) for l in ls]),indices=np.repeat(np.arange(len(ls)),n))
SG=lines([s['line'] for s in ST]); SF=np.array([s['from'] for s in ST]); SR=np.array([s.get('road',np.inf) for s in ST]); SB=np.array([s['bridge'] for s in ST]); SC=[s.get('closed') for s in ST]; SK=np.array([s['sort'] for s in ST]); STREE=STRtree(SG); STONED,TARRED=paved()
PK=[(shapely.make_valid(shapely.union_all([shapely.Polygon(r) for r in p['rings']])),p['year'],p['name']) for p in X_['parks']]; PT=STRtree([p for p,_,_ in PK]); MARSH=[(shapely.make_valid(shapely.Polygon(m['rings'][0],m['rings'][1:])),m['until']) for m in X_['marshes']]; MT=STRtree([m for m,_ in MARSH])
OPEN=np.array([shapely.make_valid(shapely.Polygon(a['ring'],a.get('holes',[]))) for a in R['open']],object); OT=STRtree(OPEN); HARD=np.array([shapely.make_valid(shapely.Polygon(a['ring'],a.get('holes',[]))) for a in X_.get('hard',[])],object); HT=STRtree(HARD)
EV=[(shapely.make_valid(shapely.Polygon(e['ring'])),e) for e in X_['events'] if e['kind']=='cleared']
def laid_out(p): return max([0]+[e['laid'] for q,e in EV if q.contains(p)])
SIDE_F=R['square']; WX,SY=R['box'][:2]
# --- the recipe of today
MAIN=json.load(open(f'{src}/ground.json')); g=MAIN[0]; STYLES={s['name']:s for s in g['styles']}; H=g['heights']; HR=np.array(H['rows'],float); HA=H['apart']; HN=HR.shape[0]; HALF=(HN-1)/2*HA
def height(x,y):   # the rows run from the south to the north or the other way round: see SOUTH_FIRST
    c=(np.asarray(x)+HALF)/HA; r=(np.asarray(y)+HALF)/HA; r=r if SOUTH_FIRST else HN-1-r; return nd.map_coordinates(HR,[r,c],order=1,mode='nearest')
SIDE,LAP,S=240.,9.,2000.
new_styles={}
def style(name,**k):
    name=name.replace(',',' -').replace('  ',' ')
    if name not in STYLES: new_styles.setdefault(name,{'name':name,**k})
    return name
# --- shapes out of masks
def soft(mask,m): return nd.gaussian_filter(mask.astype(np.float32),m/CELL)
CELL=8.; ROOM=304.
def traced(f,xs,ys,level=.5):
    outer,offs=contourpy.contour_generator(xs,ys,np.pad(f[1:-1,1:-1],1),fill_type='OuterOffset').filled(level,9.); o=[]
    for pts,off in zip(outer,offs): r=[pts[off[i]:off[i+1]] for i in range(len(off)-1)]; o.append(shapely.Polygon(r[0],[h for h in r[1:] if len(h)>3]))
    return o
def without_holes(p,lap=.4):
    wait,whole=[p],[]
    while wait:
        q=wait.pop(); holes=[h for h in q.interiors if shapely.Polygon(h).area>30]
        if not holes: whole.append(shapely.Polygon(q.exterior)); continue
        w,s,e,n=q.bounds; wd=e-w>n-s; holes.sort(key=lambda h:h.bounds[0]+h.bounds[2] if wd else h.bounds[1]+h.bounds[3]); l,b,r,t=holes[len(holes)//2].bounds; x,y=(l+r)/2,(b+t)/2; hv=((w,s,x+lap,n),(x-lap,s,e,n)) if r-l>t-b else ((w,s,e,y+lap),(w,y-lap,e,n))
        for h in hv: wait+=[a for a in shapely.get_parts(shapely.set_precision(shapely.intersection(shapely.Polygon(q.exterior,holes),shapely.box(*h)),.1)) if a.geom_type=='Polygon' and a.area>4]
    return whole
def shapes(p,lf,sure,least=60.,tol=1.5,bends=False):
    o=[]
    for q in shapely.get_parts(shapely.make_valid(shapely.simplify(shapely.make_valid(p),tol))):
        if q.geom_type!='Polygon' or q.area<least: continue
        for h in without_holes(q):
            c=np.round(shapely.get_coordinates(h.exterior)[:-1],1).tolist()
            if len(c)>2: o.append({'outline':c,**({'bends':'smoothly'} if bends else {}),'life':lf,'sure':sure})
    return o
def in_squares(p,tol,own):
    """A shape cut along lines that stay where they are, so that a small view loads no large one. Only the squares of this file are kept."""
    w,s_,e,n=p.bounds; o=[]; x0,y0=own; i0,i1=max(int(np.floor(w/SIDE)),int(np.ceil(x0/SIDE))),min(int(np.floor(e/SIDE))+1,int(np.ceil((x0+S)/SIDE))); j0,j1=max(int(np.floor(s_/SIDE)),int(np.ceil(y0/SIDE))),min(int(np.floor(n/SIDE))+1,int(np.ceil((y0+S)/SIDE)))
    wait=[(p,i0,i1,j0,j1)] if i1>i0 and j1>j0 else []
    while wait:
        q,i0,i1,j0,j1=wait.pop()
        if i1-i0>1 or j1-j0>1:
            if i1-i0>=j1-j0: k=(i0+i1)//2; hv=((i0,k,j0,j1),(k,i1,j0,j1))
            else: k=(j0+j1)//2; hv=((i0,i1,j0,k),(i0,i1,k,j1))
        else: hv=((i0,i1,j0,j1),)
        for h in hv:
            c=shapely.clip_by_rect(q,h[0]*SIDE-LAP,h[2]*SIDE-LAP,h[1]*SIDE+LAP,h[3]*SIDE+LAP)
            if c.is_empty: continue
            if len(hv)>1: wait.append((c,*h)); continue
            for a in shapely.get_parts(shapely.make_valid(c)):
                if a.geom_type=='Polygon' and a.area>60: o+=[b for b in shapely.get_parts(shapely.make_valid(shapely.simplify(shapely.normalize(a),tol))) if b.geom_type=='Polygon' and b.area>60]
    return o
RIM=shapely.Point(0,0).buffer(HALF-15,quad_segs=128)
def on_the_ground(shapes_):
    """The ground is round and ends somewhere. What reaches over its rim is cut off there."""
    o=[]
    for q in shapes_:
        line=q.get('outline') or q['along']
        if max(x*x+y*y for x,y in line)<=(HALF-10)**2: o.append(q); continue
        if 'along' in q: continue
        for a in shapely.get_parts(shapely.make_valid(shapely.intersection(shapely.make_valid(shapely.Polygon(line)),RIM))):
            if a.geom_type=='Polygon' and a.area>60: o.append({**q,'outline':np.round(shapely.get_coordinates(a.exterior)[:-1],1).tolist()})
    return o
def joined(all_):
    last,o={},[]
    for q in all_:
        k=(json.dumps(q['outline']),q.get('bends'),q['sure']); was=last.get(k)
        if was is not None and was['life'].get('end')==q['life']['start']: was['life']={'start':was['life']['start'],**({'end':q['life']['end']} if 'end' in q['life'] else {})}
        else: q=dict(q); last[k]=q; o.append(q)
    return o
def through(field,dates,last):
    o=[]
    for d,e in zip(dates,dates[1:]+[last]):
        m=field>d+.01; n=int(m.sum())
        if n==0: break
        if o and o[-1][3]==n: o[-1][1]=e
        else: o.append([d,e,m,n])
    return o
def steps(field,every,cap):   # the dates at which a mask is drawn anew: only those between which something changes
    v=field[(field>BEGIN)&(field<cap)]
    if v.size==0: return [BEGIN]
    a,b=np.floor(v.min()/every)*every,np.ceil(v.max()/every)*every; return [BEGIN]+[float(q) for q in np.arange(a,b+every,every) if q>BEGIN]
def runs(line,date,far=8.,close=4.):
    c=np.asarray(line,float); d=np.r_[0,np.cumsum(np.hypot(*np.diff(c,axis=0).T))]; n=max(1,int(np.ceil(d[-1]/far))); at=np.linspace(0,d[-1],n+1); mid=(at[1:]+at[:-1])/2; y=date(np.interp(mid,d,c[:,0]),np.interp(mid,d,c[:,1])); o=[]
    if float(np.max(y)-np.min(y))<=close: return [(line,float(np.min(y)))]
    for i in range(n):
        if o and abs(o[-1][2]-y[i])<=close: o[-1][1]=at[i+1]
        else: o.append([at[i],at[i+1],float(y[i])])
    keep=[]
    for q in o:
        if keep and q[1]-q[0]<14: keep[-1][1]=q[1]; keep[-1][2]=max(keep[-1][2],q[2])
        else: keep.append(q)
    r=[]
    for a,b,v in keep:
        m=(d>a+.05)&(d<b-.05); r.append((np.round(np.r_[[[np.interp(a,d,c[:,0]),np.interp(a,d,c[:,1])]],c[m],[[np.interp(b,d,c[:,0]),np.interp(b,d,c[:,1])]]],1).tolist(),v))
    return r
def exact(x,y,way,w,d):   # equal boxes that run the same way get equal corners, counted from a middle on a whole step, so a page packs them once
    turn=np.radians(round(np.degrees(np.arctan2(way[1],way[0]))*2)/2); ux,uy=np.cos(turn),np.sin(turn); d=max(6.,round(d*2)/2); st=lambda v:round(float(v)*32)/32; x,y=st(x),st(y)
    return [[x+st((ux*i*w-uy*j*d)/2),y+st((uy*i*w+ux*j*d)/2)] for i,j in((-1,-1),(1,-1),(1,1),(-1,1))],(ux,uy),d
def corner(x,y,way,w,d): ux,uy=way; return [[round(float(x+(ux*i*w-uy*j*d)/2),2),round(float(y+(uy*i*w+ux*j*d)/2),2)] for i,j in((-1,-1),(1,-1),(1,1),(-1,1))]
def bearing(way): return round(float(np.degrees(np.arctan2(way[0],way[1])))%360,1)%360
def house_style(h,old,floors):
    n=h['name']; look_=h['looks']; wood=look_['material']=='wood'; flat=h['roof']=='flat'
    if flat: lift=old>=1880 and floors>=6; rf={'shape':'flat','look':'gravel','material':'gravel','rim':.7,**({'plant':.3,'tanks':.3,'lifts':.5} if lift else {'plant':.12})}
    else: look='tiles' if 'stepped' in n else 'thatch' if 'gable to the street' in n and old<1657 else 'shingles'; rf={'shape':h['roof'],'look':look,'material':'brick' if look=='tiles' else 'wood'}
    walls='plain' if look_['use']=='barn' else 'house' if wood else 'piers' if 'store' in n else 'punched'; key=f"{n}, {rf['look']}"+(' and lift' if 'lifts' in rf else '')
    return style(key,walls=walls,material={'wood':'wood','brick':'brick','stone':'stone'}[look_['material']],roof=rf,floor=round(h['floor'],2),bay=2.0 if wood else 2.25 if 'store' not in n else 1.9)
STONE=('#cfc4ae','#d8cfbd','#b9ad97','#c4b9a8','#a99e8c','#b7a58c'); BRICK=('#8a5443','#9c6650','#a97a60','#8d7263','#7c4a3b')
def before_the_war(b,s,tall,at):   # nobody hung a wall of glass on a house before the war
    w='piers' if tall>30 or chance(at[0]*7,3)<.35 else 'punched'; pick=[n for n in STYLES if STYLES[n]['walls']==w and STYLES[n]['roof']['shape']==s['roof']['shape']]; same=[n for n in pick if STYLES[n]['roof']['look']==s['roof']['look']] or pick
    if same: b['style']=same[int(chance(at[1]*7,4)*len(same))]
    c=STONE if w=='piers' else BRICK; b['wall colour']=c[int(chance(at[0]*11,5)*len(c))]
PAINTS={'#0000ff':'#6a7f9a','#00008b':'#4a5873','#000080':'#4a5873','#00ffff':'#8fb0b2','#008080':'#5f807d','#20b2aa':'#74968f','#40e0d0':'#8fb5aa','#008000':'#6d7f5c','#00ff00':'#8ea072','#808000':'#7f7b52','#ffff00':'#dcc27a','#ffd700':'#d4b465','#ffa500':'#cc9258','#ff8c00':'#c4824c','#ff4500':'#b4674a','#ff0000':'#a04a3c','#dc143c':'#9c4545','#800000':'#70403a','#a52a2a':'#80503f','#800080':'#7c667c','#ff00ff':'#b98ba6','#ffc0cb':'#d8b3aa'}   # the table of the thread that keeps the look
def calm(h,most):   # the map tells some colours as pure red, blue or white. A house in the sun is none of these
    import colorsys
    h=h.lower(); top=max(int(h[i:i+2],16) for i in(1,3,5)); pure='#'+''.join('ff' if int(h[i:i+2],16)==top else '00' if int(h[i:i+2],16)==0 else 'xx' for i in(1,3,5)); h=PAINTS.get(h) or (PAINTS.get(pure,h) if pure!='#ffffff' else h)
    r,g_,b=[int(h[i:i+2],16)/255 for i in(1,3,5)]; hue,sat,v=colorsys.rgb_to_hsv(r,g_,b); v=min(most,max(.2,v))
    if .68<hue<.97: sat=min(sat,.10)
    elif hue<.12 or hue>=.97: sat=min(sat,.62 if v<.62 else .62-.9*(v-.62)) if not(sat<.45 and v>.74) else min(sat,.16)
    else: sat=min(sat,.46 if v<.4 else .30)
    return '#%02x%02x%02x'%tuple(round(c*255) for c in colorsys.hsv_to_rgb(hue,sat,v))
def squares_near(x0,y0,room):   # the squares of the facts within some metres
    a,b=int(np.floor((x0-room-WX)/SIDE_F)),int(np.floor((x0+S+room-1e-6-WX)/SIDE_F)); c,d=int(np.floor((y0-room-SY)/SIDE_F)),int(np.floor((y0+S+room-1e-6-SY)/SIDE_F)); return [(i,j) for i in range(a,b+1) for j in range(c,d+1)]
OLD_LAYERS=[('green ground','grass','earth'),('yards','soil','earth'),('fields','field','earth'),('ploughed fields','soil','earth'),('old woods','wood','earth'),('marshes','marsh','earth'),('cleared ground','soil','earth'),('a plaza','paving','stone')]
def apart(piers):
    from shapely import STRtree
    ps=sorted(piers,key=lambda p:(p['from'],-p['long'])); g_=np.array([shapely.Polygon(corner(*p['at'],p['way'],p['width']+6,p['long'])) for p in ps],object); t=STRtree(g_); out=np.zeros(len(ps),bool)
    for i,p in enumerate(ps):
        for j in t.query(g_[i],predicate='intersects'):
            if j<i and not out[j] and ps[j]['from']<(p['to'] or 9999) and p['from']<(ps[j]['to'] or 9999) and shapely.intersection(g_[i],g_[j]).area>.06*min(g_[i].area,g_[j].area): out[i]=True; break
    return [p for p,o in zip(ps,out) if not o]
A['piers']=apart(A['piers'])
import math
def natural(ring,k=5):   # nobody drew a pond with a pair of compasses
    c=np.asarray(ring,float); m=c.mean(0); q=shapely.LinearRing(c); n=64; pts=np.array([shapely.get_coordinates(q.interpolate(i/n,normalized=True))[0] for i in range(n)]); a=np.arange(n)/n*2*np.pi; w=1+.10*np.sin(2*a+1.1)+.075*np.sin(3*a+k)+.05*np.sin(5*a+2.3*k)+.03*np.sin(8*a+k*1.7); return (m+(pts-m)*w[:,None]).round(1).tolist()
for p_ in X_['ponds']: p_['ring']=natural(p_['ring'])
PONDS=[(shapely.Polygon(p_['ring']).buffer(4),p_['until'][1]) for p_ in X_['ponds']]
def dry(xs,ys):   # since when one can walk there
    v=np.zeros(np.shape(xs))
    for q_,y_ in PONDS: v=np.where(shapely.contains_xy(q_,np.asarray(xs,float),np.asarray(ys,float)),y_,v)
    return v
def work(name):
    row,col=int(name[:3])-1,int(name[4:])-1; x0,y0=-30000+col*S,-30000+row*S; path=f'{src}/ground/{name}.json'; q=json.load(open(path))[0] if os.path.exists(path) else {'more ground':g['of'],'layers':[],'buildings':[]}
    L={l['name']:l['shapes'] for l in q['layers']}; new=collections.defaultdict(list); new_styles.clear(); own_box=(x0,y0); box=shapely.box(x0,y0,x0+S,y0+S); inside=lambda x,y:x0<=x<x0+S and y0<=y<y0+S
    # today's buildings with their years, by the building of the map that each solid is a part of
    rings=[]; years=[]; tall=[]; gone=[]
    for i,j in squares_near(x0,y0,150.):
        f=f'{answer}/squares/{i}_{j}.json'
        if not os.path.exists(f): continue
        an=json.load(open(f)); gone+=[t for t in an['gone'] if inside(t[2],t[3])]
        if an['buildings']:
            yr=dict(an['buildings'])
            for b in json.load(open(f'{facts}/squares/{i}_{j}.json'))['buildings']:
                if b['id'] in yr and x0-150<=b['ring'][0][0]<x0+S+150 and y0-150<=b['ring'][0][1]<y0+S+150: rings.append(b['ring']); years.append((yr[b['id']],'built' in b)); tall.append(b['height'])
    P=shapely.make_valid(shapely.polygons([shapely.linearrings(r) for r in rings])) if rings else np.array([],object); T=STRtree(P); recs=[]; B=q['buildings']; nb=0
    if B:
        n=np.array([len(b['outline']) for b in B]); pt=shapely.point_on_surface(shapely.make_valid(shapely.polygons(shapely.linearrings(np.concatenate([np.asarray(b['outline'],float) for b in B]),indices=np.repeat(np.arange(len(B)),n))))); own=np.full(len(B),-1); hit=T.query(pt,predicate='intersects'); own[hit[0]]=hit[1]; miss=np.flatnonzero(own<0)
        if miss.size and len(P): a_=T.query_nearest(pt[miss],max_distance=25,all_matches=False); own[miss[a_[0]]]=a_[1]
        for i,b in enumerate(B):
            x,y=pt[i].x,pt[i].y
            if own[i]>=0: (yr,known),t=years[own[i]],tall[own[i]]
            else: yr=float(max(reached(x,y),min(TODAY-6,1955+50*chance(x*3,y*3)))); known,t=False,0; 
            if not known and WET.at(x,y): yr=max(yr,1986+30*chance(x,y))
            if yr>=TODAY: continue
            b=dict(b); b['life']=life(yr,None,0 if known else 20)
            if known: b['life']['start']=int(yr)
            s=STYLES[b['style']]; h=max(t,b['height']+b.get('roof height',0))
            if yr<1945 and s['walls'] in('glass','ribbon','fins','slab'): before_the_war(b,s,h,rings[own[i]][0] if own[i]>=0 else b['outline'][0])   # all parts of a house are of one stone
            for k_,most in(('wall colour',.88),('roof colour',.84)):
                if k_ in b: b[k_]=calm(b[k_],most)
            b['sure']='worked out'; recs.append(b)
    nb=len(recs)
    # what is gone
    for id_,sort,x,y,ux,uy,w,d,h,rise,c,a,b_ in gone:
        a=max(a,BEGIN); k=K['houses'][sort]; along=k['gable']=='along the street'; floors=round((h-.6)/k['floor'])
        d0=d; ring,(ux,uy),d=exact(x,y,(ux,uy),round(w*32)/32,d); rise*=d/d0 if along else 1
        r=dict(style=house_style(k,a,floors),outline=ring,height=round(h,2)); w_,f_=k['looks']['walls'],k['looks']['roofs']; r['wall colour']=w_[int(c*997)%len(w_)]; r['roof colour']=f_[int(c*131)%len(f_)]
        if rise: r['roof height']=round(rise,2); r['along']=(bearing((ux,uy))+(0 if along else 90))%360
        r['life']=life(a,b_,10); r['sure']='example'; recs.append(r)
    for l in X_['lost']:
        if inside(*l['at']): recs+=landmark(l)
    for f in X_['forts']:
        if inside(*f['at']): recs+=fort(f)
    for w in X_['walls']:
        for a,b in zip(w['line'],w['line'][1:]):
            m=((a[0]+b[0])/2,(a[1]+b[1])/2); n=np.hypot(b[0]-a[0],b[1]-a[1])
            if inside(*m): r=dict(style=style('palisade',walls='plain',material='wood',roof={'shape':'flat','look':'plain','material':'wood'}),outline=corner(*m,((b[0]-a[0])/n,(b[1]-a[1])/n),n+.6,1.2),height=w['height']); r['wall colour'],r['roof colour']='#7a6448','#8f7a5a'; r['life']=life(w['start'],w['end']); r['sure']=w['sure']; recs.append(r)
    for p in A['piers']:
        (x,y),way=p['at'],p['way']
        if not inside(x,y): continue
        new['piers'].append({'outline':corner(x,y,way,p['width'],p['long']),'life':life(p['from'],p['to'],8),'sure':'example'})
        if p['shed']: r=dict(style=style('pier shed',walls='works',material='wood',roof={'shape':'gabled','look':'metal','material':'steel'},floor=4.6,bay=4.8),outline=corner(x,y,way,p['width']-4,p['long']-20),height=6.9); r['roof height']=2.6; r['along']=(bearing(way)+90)%360; k=numberish(p['id']); r['wall colour']=('#8a7a68','#7d6a55','#94846e')[k%3]; r['roof colour']=('#8b8880','#7d766c','#969188')[k%3]; r['life']=life(p['from']+.5,p['to'],8); r['sure']='example'; recs.append(r)
    # today's cover: since when
    BT=STRtree(P) if len(P) else None
    def first(x,y,p,soft_=True):
        y0_=max(float(reached(x,y))+3,float(BLOCK.at(x,y))+1); k=[PK[j] for j in PT.query(p,predicate='intersects')]
        known=[v for _,v,_ in k if v]
        if known: return max(max(known),float(MADE.at(x,y)))
        late=float(MADE.at(x,y))
        if late>1950: return late+8+9*chance(x/90,y/90)
        if k and soft_: return max(y0_,1870+60*chance(x/80,y/80))
        y1=0
        if BT is not None:
            n_=BT.query_nearest(p,max_distance=30,all_matches=False); y1=years[n_[0]][0] if n_.size else 0
        return max(y0_,y1 if y1>1935 else 0,1935+40*chance(x/60,y/60,7)) if soft_ else max(y0_,y1 if y1>1935 else 0)
    def place(s):
        p=shapely.LineString(s['along']).interpolate(.5,normalized=True) if 'along' in s else shapely.point_on_surface(shapely.make_valid(shapely.Polygon(s['outline']))); return p.x,p.y,p
    for nm in('bare soil','sand','rock','grass','scrub','wood','turf','sports grounds','pools','water','piers','rails'):
        for s in L.get(nm,[]):
            x,y,p=place(s); big=abs(shapely.Polygon(s['outline']).area) if 'outline' in s else 0; park=[v for j in PT.query(p if nm!='water' or big>6e5 else shapely.buffer(p,120),predicate='intersects') for v in [PK[j][1]] if v]
            if nm=='water' and big>2e4 and not(park and big<6e5 and LAND.at(x,y)==0 and SEA.at(x,y)==0): new[nm].append(s); continue
            if nm=='rock' or (nm=='sand' and big>4000): new[nm].append(s); continue
            if nm=='water': d=max(park) if park else BEGIN if big>1500 else max(first(x,y,p),1950)
            elif nm=='pools': d=max(first(x,y,p),1950)
            elif nm=='piers': d=max(1985+32*chance(x,y),float(MADE.at(x,y)))
            elif nm=='rails': d=max(1851+45*chance(x/400,y/400,5),float(reached(x,y))-10,float(MADE.at(x,y))+2)
            elif nm in('wood','scrub') and big>8000: d=max(park) if park else 1880+50*chance(x/200,y/200)
            else: d=first(x,y,p)
            if nm in('sports grounds','sand','bare soil','turf'): d=max(d,1936+30*chance(x/50,y/50,3))
            lo=laid_out(p); d=max(d,lo+(10*chance(x/60,y/60,9) if lo else 0))
            new[nm].append({**s,'life':life(d),'sure':'worked out'} if d<TODAY-.5 else {**s,'sure':'worked out'})
    # streets: each strip belongs to the stretch of street that it was made from
    HOUSES=np.isin(SK,('main road','road','small road','street','motorway'))
    def way_at(x,y,far=2.5):
        n_=STREE.query_nearest(shapely.points(x,y),max_distance=far,all_matches=False); return n_
    for nm in('pavements','carriageways'):
        S_=[s for s in L.get(nm,[]) if 'along' in s]
        for s in L.get(nm,[]):
            if 'along' in s: continue
            x,y,p=place(s); d=max(first(x,y,p),laid_out(p),1893+30*chance(x/70,y/70,3) if nm=='carriageways' else 1866+8*chance(x/90,y/90,4) if len(PT.query(p,predicate='intersects')) else 0); new[nm].append({**s,'life':life(min(d,TODAY-.6)),'sure':'worked out'})
        if not S_: continue
        mids=shapely.line_interpolate_point(lines([s['along'] for s in S_]),.5,normalized=True); hit=STREE.query_nearest(mids,max_distance=2.5,all_matches=False); wayof=np.full(len(S_),-1); wayof[hit[0]]=hit[1]
        for s,p,j in zip(S_,mids,wayof):
            x,y=p.x,p.y
            if j<0 or not HOUSES[j]:   # a path, or a yard
                d=max(first(x,y,p,False),1870. if j<0 else 1900.,laid_out(p)); new[nm].append({**s,'life':life(min(d,TODAY-.6)),'sure':'worked out'}); continue
            closed=SC[j]
            def since(xs,ys):
                n_=STREE.query_nearest(shapely.points(xs,ys),max_distance=6.,all_matches=False); v=np.full(len(xs),SF[j]); v[n_[0]]=np.where(HOUSES[n_[1]],SF[n_[1]],SF[j]); return np.maximum(np.maximum(np.maximum(v,MADE.at(xs,ys)+1),BEGIN),dry(xs,ys))
            for line,a in runs(s['along'],since,40.,14.):
                a=min(a,TODAY-.6); mx,my=line[0]; asph=max(a+1,TARRED[j]); stone=max(a,min(STONED[j],asph-2)); t0={**s,'along':line}
                for u,v in ([(a,closed[0]),(closed[1],TODAY+1)] if closed else [(a,TODAY+1)]):
                    if v<=u: continue
                    if nm=='pavements':
                        if max(u,stone)<v: new[nm].append({**t0,'life':life(max(u,stone),v),'sure':'worked out'})
                        if u<min(stone,v)-1: new['streets of earth'].append({**t0,'width':round(min(s.get('width',14)*.62,11.),1),'life':life(u,min(stone,v)),'sure':'untested'})
                    else:
                        if max(u,asph)<v: new[nm].append({**t0,'life':life(max(u,asph),v),'sure':'worked out'})
                        if max(u,stone)<min(asph,v)-1: new['streets of stone'].append({**t0,'life':life(max(u,stone),min(asph,v)),'sure':'untested'})
                if nm=='pavements' and SR[j]<a-4 and not closed: new['streets of earth'].append({**t0,'width':5.,'life':life(max(SR[j],float(np.max(MADE.at(*np.asarray(line).T)))+1),a),'sure':'untested'})
    for s in L.get('bridges',[]):
        x,y,p=place(s); n_=STREE.query(shapely.buffer(p,14),predicate='intersects'); n_=n_[SB[n_]]; d=float(SF[n_].min()) if n_.size else max(1952+8*chance(x/200,y/200),float(MADE.at(x,y))); new['bridges'].append({**s,'life':life(min(d,TODAY-.6)),'sure':'worked out'})
    # streets that are gone, and roads through what was open country
    for w in G_ST:
        l=np.asarray(w['line']); m=l.mean(0)
        if not inside(*m): continue
        k=sum(map(ord,w['id'])); b_=w['to']
        for c,a in runs(w['line'],lambda x,y:np.maximum(np.maximum(w['from'],MADE.at(x,y)+1),dry(x,y)),20.,14.):
            a=max(a,BEGIN); asph=1893+27*chance(k,3); stone=min(max(a+2+9*chance(k,1),1758+50*chance(k,2)),asph-2)
            if a<min(stone,b_)-1: new['streets of earth'].append({'along':c,'width':9.,'life':life(a,min(stone,b_)),'sure':'example'})
            if max(a,stone)<b_: new['pavements'].append({'along':c,'width':15.,'life':life(max(a,stone),b_),'sure':'example'}); 
            if max(a,stone)<min(asph,b_)-1: new['streets of stone'].append({'along':c,'width':8.6,'life':life(max(a,stone),min(asph,b_)),'sure':'example'})
            if max(a,asph)<b_: new['carriageways'].append({'along':c,'width':8.6,'life':life(max(a,asph),b_),'sure':'example'})
    for line,a,b_ in ROADS.get(name,[]): new['streets of earth'].append({'along':line,'width':5.,'life':life(a,b_),'sure':'untested'})
    # the country, the old shore and the ponds
    gx=np.arange(x0-ROOM,x0+S+ROOM,CELL)+CELL/2; gy=np.arange(y0-ROOM,y0+S+ROOM,CELL)+CELL/2; X,Y=np.meshgrid(gx,gy); wet=SEA.at(X,Y)==1; made=MADE.at(X,Y); ld=LAND.at(X,Y)
    if (ld>0).any() or (made>0).any():
        set_=SETTLED.at(X,Y,TODAY); clr=CLEARED.at(X,Y,1850.); low=(height(X,Y)<1.4)&~wet&(made==0); far_=nd.distance_transform_edt(~((ld>0)|(made>0)))*CELL<24   # a little way out over the water, so that no gap opens at the shore
        built=raster(P,x0-ROOM,y0-ROOM,X.shape); boxes=[shapely.Polygon(corner(t[2],t[3],(t[4],t[5]),t[6],t[7])) for t in gone if (t[12] is None or t[12]>1870) and t[11]<1925]; before=raster(np.array(boxes,object),x0-ROOM,y0-ROOM,X.shape) if boxes else np.zeros(X.shape,np.float32); dens=nd.gaussian_filter(np.maximum(built,before),55/CELL); op=raster(OPEN[OT.query(shapely.box(x0-ROOM,y0-ROOM,x0+S+ROOM,y0+S+ROOM))],x0-ROOM,y0-ROOM,X.shape)>.5; hard=raster(HARD[HT.query(shapely.box(x0-ROOM,y0-ROOM,x0+S+ROOM,y0+S+ROOM))],x0-ROOM,y0-ROOM,X.shape)>.5 if len(HARD) else np.zeros(X.shape,bool)
        loose=((dens<.2)|op)&~(hard&~op); n1=noise(X,Y,90,1); n2=noise(X,Y,46,31); g_end=np.where(loose,TODAY+1,set_+1+9*n1+np.where((n2>.52)&(set_<1890),30+30*n1,0)); g_end=np.where(made>0,np.where((set_>made+6)&(made<1935),g_end,0),g_end); g_end=np.where(far_,g_end,0); s_end=np.where(g_end>TODAY,0,np.maximum(np.maximum(g_end,made)+8,np.where(set_<1930,1885+45*n1,0)));  s_end=np.where(far_,s_end,0)
        def spread(field,dates,last,m,sure,least,tol,until=None):
            o=[]
            for d,e,mask,_ in through(field,dates,last):
                for p in traced(soft(mask,m),gx,gy):
                    if p.area<least: continue
                    for k_ in in_squares(shapely.make_valid(p),tol,own_box): o+=shapes(k_,life(d,e),sure,60.,.05,True)
            return joined(o)
        new['green ground']+=spread(g_end,steps(g_end,10,TODAY),TODAY+1,9,'example',300.,3.5)
        # yards lie between the end of the green and the paving
        yard_from=np.where(g_end>TODAY,TODAY+2,np.maximum(g_end,made)); D=steps(np.concatenate([yard_from.ravel(),s_end.ravel()]),15,1980.); ys=[]
        for d,e in zip(D,D[1:]+[1980.]):
            mask=(yard_from<=e+.01)&(s_end>d+.01)
            if mask.sum()<30: continue
            for p in traced(soft(mask,9),gx,gy):
                if p.area>400:
                    for k_ in in_squares(shapely.make_valid(p),3.5,own_box): ys+=shapes(k_,life(d,e),'example',60.,.05,True)
        new['yards']+=joined(ys)
        wt=sum(w_*(noise(X,Y,m_*3,c_)-.5)/.2 for w_,m_,c_ in((1.,95,11),(.6,45,12),(.4,20,13))); wy=np.where(wet|(made>0),0,np.where(wt>.95,np.maximum(clr,set_-8),clr)); wy=np.minimum(wy,1850.)
        new['old woods']+=spread(wy,[BEGIN]+[float(v) for v in (FIRST+8,1642,1650,1658,1670,1690,1720,1750,1780,1815)],1850,10,'example',700.,4.)
        ml=np.where(low,np.minimum(set_,1950.),0)
        if low.sum()>40: new['marshes']+=spread(ml,steps(ml,20,1950.),1950,12,'example',1500.,4.)
        for j in MT.query(box): 
            m,(a,b_)=MARSH[j]
            for k_ in in_squares(m,2.,own_box): new['marshes']+=shapes(k_,life(BEGIN,a+(b_-a)*.5),'untested',200.,.5,True)
        if (made>0).any():
            close=nd.distance_transform_edt((made<=0)|wet)*CELL<=30; W=np.where(wet,0,made); D=sorted({BEGIN,*[v for v in steps(W,5,1862)],*[v for v in steps(W,3,TODAY)],*[float(v)+k for v in np.unique(np.round(W[W>1930])) for k in(0,1)]}); ws=[]
            for d,e,m,_ in through(W,D,TODAY+1):
                for p in traced(np.where(close,soft(m|wet,9 if d<1960 else 4),0),gx,gy):
                    if p.area>150: ws+=[t for k_ in in_squares(shapely.make_valid(p),1.2,own_box) for t in shapes(k_,life(d,e),'worked out',60.,.05,False)]
            new['water']+=joined(ws)
        for p in X_.get('grounds',[]):
            if inside(*np.mean(p['ring'],0)): new[p['layer']]+=shapes(shapely.Polygon(p['ring']),life(p['start'],p['end']),'untested',60.,.5,True)
        for p in X_['ponds']:
            if inside(*np.mean(p['ring'],0)): new['water']+=shapes(shapely.Polygon(p['ring']),life(BEGIN,p['until'][1]),p['sure'],60.,5.,True)
        # farms: strips of about 60 by 190 m, turned like the streets that came later
        ca,sn=.875,.485; cx=np.array([[x0,y0],[x0+S,y0],[x0+S,y0+S],[x0,y0+S]]); u=cx[:,0]*ca-cx[:,1]*sn; v=cx[:,0]*sn+cx[:,1]*ca; I,J,KK=[t.ravel() for t in np.meshgrid(np.arange(u.min()//62-1,u.max()//62+2),np.arange(v.min()//190-1,v.max()//190+2),np.arange(4),indexing='ij')]; turn=lambda q:np.c_[q[:,0]*ca+q[:,1]*sn,-q[:,0]*sn+q[:,1]*ca]
        v0_=J*190+1.4+KK*46.8; v1_=J*190+1.4+(KK+1)*46.8-np.where(KK==3,1.2,0); u0_,u1_=I*62+1.4,I*62+60.6; mx=turn(np.c_[(u0_+u1_)/2,(v0_+v1_)/2]); inn=(mx[:,0]>=x0)&(mx[:,0]<x0+S)&(mx[:,1]>=y0)&(mx[:,1]<y0+S)&(WET.at(mx[:,0],mx[:,1])==0)&(LAND.at(mx[:,0],mx[:,1])>0)&(MADE.at(mx[:,0],mx[:,1])==0); a_=CLEARED.at(mx[:,0],mx[:,1],np.inf); s_=SETTLED.at(mx[:,0],mx[:,1],0.); hh=height(mx[:,0],mx[:,1])
        for i in np.flatnonzero(inn&(s_-a_>=3)&(hh>1.4)):
            if chance(I[i]+90000,J[i]+90000,1)>.4: continue
            sz=np.array([[-1,-1],[1,-1],[1,1],[-1,1]])*[[(u1_[i]-u0_[i])/2,(v1_[i]-v0_[i])/2]]; ring=(np.round(mx[i]*4)/4+np.round(turn(sz)*4)/4).tolist(); new['ploughed fields' if chance(I[i]+7777,J[i]+31111,2)<.3 else 'fields'].append({'outline':ring,'life':life(max(a_[i],BEGIN),s_[i]),'sure':'example'})
    for p,e in EV:
        if inside(p.centroid.x,p.centroid.y):
            for look,a,b_ in e['covers']: new['cleared ground' if look=='soil' else 'a plaza'].append({'outline':np.round(shapely.get_coordinates(p.exterior)[:-1],1).tolist(),'life':life(a,b_),'sure':'worked out'})
    lay=[{'name':k,'shapes':v} for k in ORDER for v in [on_the_ground([s for s in new.get(k,[]) if lasts(s)])] if v]; recs=[b for b in recs if lasts(b) and max(x*x+y*y for x,y in b['outline'])<=(HALF-10)**2]
    if lay or recs: json.dump([{'more ground':g['of'],'layers':lay,'buildings':recs}],open(f'{out}/ground/{name}.json','w'),separators=(',',':'),ensure_ascii=False)
    return name,nb,len(recs)-nb,{l['name']:len(l['shapes']) for l in lay},dict(new_styles)
def numberish(s): return sum(ord(c)*(i+7) for i,c in enumerate(s))
def raster(P,x,y,shape):
    from rasterio.features import rasterize; from rasterio.transform import Affine
    return rasterize(((p,1) for p in P if not p.is_empty),out_shape=shape,transform=Affine(CELL,0,x,0,CELL,y),fill=0,dtype=np.uint8).astype(np.float32) if len(P) else np.zeros(shape,np.float32)
def landmark(l):
    n=l['name']; h=l['height']; way=(np.sin(l['turn']),np.cos(l['turn'])); x,y=l['at']; ring=[[round(a,2),round(b,2)] for a,b in l['ring']] if 'ring' in l else corner(x,y,way,l['width'],l['depth']); o=[]
    w,mat,fl,bay=('fins','steel',3.7,1.05) if 'World Trade' in n else ('fins','steel',4.0,1.6) if 'Deutsche' in n else ('piers','stone',3.8,2.1) if h>28 else ('punched','brick',3.4,2.4)
    shape=l.get('roof') or 'flat'; rise=0 if shape=='flat' else l.get('rise') or round(min(min(l['width'],l['depth'])*(.32 if h>30 else .45),9 if h>30 else 13),1); rise=round(min(rise,h*.96 if h>150 else h*.8 if shape=='pyramid' else h*.5),1); rf={'shape':'flat','look':'gravel','material':'gravel','rim':1.1,**({'lifts':.9,'plant':.8} if h>40 else {})} if shape=='flat' else {'shape':shape,'look':'metal' if h>30 else 'shingles','material':'steel' if h>30 else 'wood'}
    q=dict(style=style(f'{w} {shape} of a landmark'+(' of old' if h<=28 else ''),walls=w,material=mat,roof=rf,floor=fl,bay=bay),outline=ring,height=round(h-rise,2)); q['wall colour']=l['walls']; q['roof colour']=l.get('roof colour') or ('#8b8880' if shape=='flat' else '#6f7a72')
    if rise: q['roof height']=rise
    q['life']=life(l['start'],l['end'],exact=True); q['sure']=l['sure']; o.append(q)
    if n=='World Trade Center, north tower': m=dict(style=style('mast',walls='plain',material='steel',roof={'shape':'flat','look':'plain','material':'steel'}),outline=corner(x,y,way,3,3),height=527.,**{'from':417.,'wall colour':'#c9c9c6','roof colour':'#c9c9c6'}); m['life']=life(1979,l['end']); m['sure']='worked out'; o.append(m)
    if h>150 and l['width']<30 and 'rise' not in l: o.append(dict(q,outline=corner(x,y,way,l['width']*2.1,l['depth']*1.5),height=round(h*.28,1)))
    return o
def fort(f):
    X,Y=f['at']; t=f['turn']; s=f['side']/2; c,sn=np.cos(t),np.sin(t); at=lambda u,v:[round(float(X+u*c+v*sn),2),round(float(Y-u*sn+v*c),2)]; star=[]; o=[]
    for i,j in((-1,-1),(1,-1),(1,1),(-1,1)): a1=[(i*s*.62,j*s),(i*s*.72,j*s*1.32),(i*s*1.42,j*s*1.42),(i*s*1.32,j*s*.72),(i*s,j*s*.62)]; star+=a1 if (i,j) in((1,-1),(-1,1)) else a1[::-1]
    q=dict(style=style('rampart',walls='plain',material='earth',roof={'shape':'flat','look':'grass','material':'earth'}),outline=[at(u,v) for u,v in star],yards=[[at(u,v) for u,v in((-s*.74,-s*.74),(s*.74,-s*.74),(s*.74,s*.74),(-s*.74,s*.74))]],height=4.2); q['wall colour']='#8d7a5c'; q['roof colour']='#7d8452'; q['life']=life(f['from'],f['to']); q['sure']='untested'; o.append(q)
    for (u,v,w,d,h,rise,a,b,wall,roof,look) in((-6,14,30,11,7,4.6,1635,1773,'#a5614a','#9a5a42','tiles'),(-14,-9,16,22,8.5,7,1642,1741,'#b9a88c','#5f574e','shingles'),(15,-6,8,26,3.6,3,1630,1790,'#a08a6c','#7d7058','shingles')):
        q=dict(style=style(f'in the fort, {look}',walls='punched',material='stone',roof={'shape':'gabled','look':look,'material':'brick' if look=='tiles' else 'wood'},floor=3.2,bay=2.6),outline=[at(u+i*w/2,v+j*d/2) for i,j in((-1,-1),(1,-1),(1,1),(-1,1))],height=h); q['roof height']=rise; q['wall colour'],q['roof colour']=wall,roof; q['life']=life(a,b,3); q['sure']='untested'; o.append(q)
    return o
CORE=next(t['at'] for t in R['towns'] if t['pull']==1)
# which way do the rows of heights run? The water lies low: whichever way makes the water of today lower than the land
_x,_y=np.meshgrid(np.arange(-15000,15000,400.),np.arange(-15000,15000,400.)); SOUTH_FIRST=True; _a=height(_x,_y)[WET.at(_x,_y)==1].mean(); SOUTH_FIRST=False; _b=height(_x,_y)[WET.at(_x,_y)==1].mean(); SOUTH_FIRST=bool(_a<_b); print('heights of the water by either way',round(float(_a),1),round(float(_b),1),'south first',SOUTH_FIRST)
# the names of the layers from the lowest to the highest
names=[l['name'] for l in g['layers']]; ORDER=[]
for n in names:
    ORDER.append(n)
    if n=='floor': ORDER+=[a for a,_,_ in OLD_LAYERS]
i=ORDER.index('pavements'); ORDER.insert(i,'streets of earth'); i=ORDER.index('carriageways'); ORDER.insert(i,'streets of stone')
# the parts of the roads on which no street of today runs, by file
ROADS=collections.defaultdict(list)
if __name__=='__main__':
    for r in A['roads']:
        l=shapely.simplify(shapely.LineString(r['line']),6.); c=shapely.get_coordinates(l)
        for _ in range(2): c=np.concatenate([c[:1],np.stack([c[:-1]*.75+c[1:]*.25,c[:-1]*.25+c[1:]*.75],1).reshape(-1,2),c[-1:]])
        l=shapely.LineString(c); n=max(1,int(l.length//60)); at=[l.interpolate(k/n,normalized=True) for k in range(n+1)]; mids=[l.interpolate((k+.5)/n,normalized=True) for k in range(n)]; hit=STREE.query_nearest(mids,max_distance=14.,all_matches=False); on=np.zeros(n,bool); on[hit[0]]=np.isfinite(SR[hit[1]])
        k=0
        while k<n:
            if on[k]: k+=1; continue
            e=k
            while e<n and not on[e] and e-k<8: e+=1
            seg=shapely.ops.substring(l,k/n,e/n,normalized=True) if hasattr(shapely,'ops') else l; m=mids[(k+e)//2 if (k+e)//2<n else n-1]; a,b=r['from'],float(SETTLED.at(m.x,m.y))
            if b-a>5 and not WET.at(m.x,m.y): ROADS[f'{int((m.y+30000)//S)+1:03d}-{int((m.x+30000)//S)+1:03d}'].append((np.round(shapely.get_coordinates(seg),1).tolist(),a,b))
            k=e
    os.makedirs(f'{out}/ground',exist_ok=True); files={os.path.basename(f)[:-5] for f in glob.glob(f'{src}/ground/*.json')}
    for f in glob.glob(f'{answer}/squares/*.json'): i,j=map(int,os.path.basename(f)[:-5].split('_')); files.add(f'{int((SY+j*SIDE_F+30000)//S)+1:03d}-{int((WX+i*SIDE_F+30000)//S)+1:03d}')
    files=sorted(files if ONLY is None else ONLY,key=lambda n:-(os.path.getsize(f'{src}/ground/{n}.json') if os.path.exists(f'{src}/ground/{n}.json') else 0)); tick(f'ready, {len(files)} files, {sum(map(len,ROADS.values()))} pieces of old road'); styles={}; tot=collections.Counter(); nb=ng=0
    with mp.get_context('fork').Pool(int(os.environ.get('SIDE','3'))) as pool:
        for k,(name,a,b,c,st) in enumerate(pool.imap_unordered(work,files)):
            nb+=a; ng+=b; tot.update(c); styles.update(st)
            if k%100==99: tick(f'{k+1} files')
    tick(f'{nb} solids of today, {ng} that are gone, {len(styles)} new styles'); print(dict(tot))
    layers={l['name']:l for l in g['layers']}
    for a,look,mat in OLD_LAYERS+[('streets of earth','soil','earth'),('streets of stone','gravel','stone')]: layers[a]={'name':a,'look':look,'material':mat,'shapes':[]}
    g['layers']=[layers[n] for n in ORDER if n in('floor',) or tot[n] or n in names]; g['styles']+=list(styles.values()); ns=g['of'].rsplit('/',1)[0]; g['evidence']+=[{'source':f'{ns}/past','sure':'example','facts':['layers','buildings']},{'source':f'{ns}/dates','sure':'untested','facts':['layers','buildings']}]
    g['clusters']={'gaps':8,'up to':30,'size':9}
    for l in g['layers']:
        if not l.get('shapes'): l.pop('shapes',None)
    json.dump(MAIN,open(f'{out}/ground.json','w'),separators=(',',':'),ensure_ascii=False); shutil.copy(f'{src}/materials.yaml',f'{out}/materials.yaml'); world=open(f'{src}/world.yaml').read(); open(f'{out}/world.yaml','w').write(re.sub(r'life: \{ start: 20\d\d[^}]*\}',f'life: {{ start: {FIRST} }}',world))
    open(f'{out}/release.yaml','w').write(open(f'{src}/release.yaml').read().rstrip()+f'''

---
source: {ns}/past
title: What stood here before today, worked out by rule from the map of today and from dated facts
licence: None has been chosen yet. It is part of Omnia, and falls under whatever its owner chooses.
credit: Omnia

---
source: {ns}/dates
title: Dated facts of the place, which are its people, its shores, its fires, and the years of its best known buildings
licence: Facts alone, without any text or picture of others
credit: Omnia, from the pages that the list of facts names
'''); tick('written')
