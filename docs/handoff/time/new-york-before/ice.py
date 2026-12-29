# ice.py <out file> : New York under the edge of the last ice, the ice going back, and the lake that it left behind
import sys, os, numpy as np, shapely
from scipy import ndimage as nd
from concurrent.futures import ProcessPoolExecutor
from lib import *
out=sys.argv[1]
L=np.load('land.npz'); land0=L['land'].astype(float); water24=L['water']; marsh24=L['marsh']
S=np.load('smooth.npz'); floor=S['floor']; dem=np.load('dem.npy')
bed=nd.gaussian_filter(np.where(water24,floor,S['land']),1.5)
E=[(-60,905),(60,868),(130,838),(200,806),(258,775),(305,742),(345,722),(392,703),(440,652),(487,612),(532,582),(600,590),(655,552),(722,512),(800,480),(862,462),(960,430)]
STATES=[('the-ice-at-its-farthest','The edge of the ice',-24500,-22050,E),
 ('the-ice-going-back-1','The ice going back',-22050,-21960,[(-60,652),(100,628),(230,598),(330,580),(420,566),(520,520),(640,470),(760,432),(960,372)]),
 ('the-ice-going-back-2','The ice going back',-21960,-21880,[(-60,470),(120,455),(260,440),(380,432),(470,405),(560,356),(680,304),(800,268),(960,226)]),
 ('the-ice-going-back-3','The ice going back',-21880,-21790,[(-60,275),(130,280),(270,278),(400,272),(510,240),(600,192),(700,150),(810,118),(960,82)]),
 ('the-ice-going-back-4','The ice going back',-21790,-21700,[(-60,88),(120,104),(270,112),(420,112),(540,84),(640,42),(700,6),(740,-60)])]
LAKE=('the-lake-behind-the-ridge','The lake behind the ridge',-21700,-11400)
def line_y(line):
    p=smooth([px(q) for q in line]); return np.interp(X,p[:,0],p[:,1])
RIDGE=line_y(E)
off=RIDGE-Y                                   # how far south of the farthest edge a place lies
# the ridge of stones that the ice pushed up is whole: nothing has broken it yet at the Narrows
crest=22*np.exp(-((off-250)/420.)**2)*(1+.3*noise(41,900,3))
low=np.maximum(bed,0)
stones=np.where((off>-900)&(off<1500),np.maximum(low,crest*np.clip((18-low)/10,0,1)+low*0),low)
def ice_of(line,seed):
    return Y>line_y(line)+260*noise(seed,2600,3)+70*noise(seed+1,500,4)
def surface(ice):
    """How high the ice stands: steep at its edge, and flatter the further in, as ice does that flows under its own weight."""
    d=nd.gaussian_filter(nd.distance_transform_edt(nd.binary_opening(ice,iterations=2))*CELL,3)
    s=np.sqrt(19*np.maximum(d,0))*(1+.05*noise(31,1500,4)*np.clip(d/2500,0,1))+1.6*noise(32,240,3)*np.clip(d/200,0,1)
    return np.where(ice,np.maximum(s,low*np.clip(d/300,0,1)+6*np.clip(d/60,0,1)),0),d
def basin(level,ice=None):
    """The water that stands behind the ridge, up to a level."""
    m=(bed<level)&(off<-150)
    if ice is not None: m&=~ice
    lab,_=nd.label(nd.binary_closing(m,iterations=2)); size=np.bincount(lab.ravel()); size[0]=0
    keep=np.isin(lab,np.where(size>4000)[0]); return keep&(m|nd.binary_closing(m,iterations=2))&((ice is None)|(~ice if ice is not None else True))
# ---- water that runs off the ice, in many strands
def strands(path,belt,many,seed,wide=(8,40)):
    rng=np.random.default_rng(seed); p=smooth([px(q) for q in path],24); s=np.r_[0,np.cumsum(np.hypot(*np.diff(p,axis=0).T))]
    at=np.arange(0,s[-1],110); c=np.c_[np.interp(at,s,p[:,0]),np.interp(at,s,p[:,1])]; t=np.gradient(c,axis=0); t/=np.hypot(*t.T)[:,None]; n=np.c_[-t[:,1],t[:,0]]
    grow=belt*(.35+.65*np.clip(at/3500,0,1))*(1+.35*np.sin(at/1900+rng.random()*6))
    out=[]
    for k in range(many):
        w=sum(a*np.sin(at/l+rng.random()*7) for a,l in ((.5,1500*rng.uniform(.7,1.3)),(.34,620*rng.uniform(.7,1.3)),(.2,260*rng.uniform(.7,1.3))))
        q=c+n*(grow*np.clip(w,-1,1))[:,None]; keep=np.hypot(*q.T)<HALF-60
        q=np.round(q[keep]).astype(int).tolist()
        w=round(float(rng.uniform(*wide)),1)
        # in pieces, so that each lies at a place of its own
        for a in range(0,len(q)-1,12):
            if len(q[a:a+13])>1: out.append({'along':q[a:a+13],'width':w,'bends':'smoothly'})
    bars=[{'along':np.round(c[a:a+9]).astype(int).tolist(),'width':round(float(2.1*grow[a:a+9].mean())),'bends':'smoothly'} for a in range(0,len(c)-2,8) if (np.hypot(*c[a:a+9].T)<HALF-700).all() and len(c[a:a+9])>1]
    return out,bars
RIVERS=[([(372,716),(380,760),(398,810),(410,860),(430,930)],620,11,1,(10,46)),([(548,592),(560,640),(590,700),(600,770),(640,850),(660,930)],330,7,2,(6,24)),([(706,532),(716,590),(740,650),(742,720),(780,800)],300,6,3,(6,22)),([(140,842),(150,875),(170,930)],260,5,4,(6,20)),([(838,480),(842,540),(860,600),(880,660)],220,5,5,(5,18))]
def lens(x,y,way,length,wide,bend,rng):
    """A crack: long, narrow, and closed at both ends."""
    t=np.linspace(-1,1,7); u=np.array([np.cos(way),np.sin(way)]); v=np.array([-u[1],u[0]])
    mid=np.array([x,y])+np.outer(t*length/2,u)+np.outer(bend*(t*t-.4)*length+rng.normal(0,wide*.5,7),v); w=wide/2*np.sqrt(np.maximum(1-t*t,0))+.6
    up,down=mid+np.outer(w,v),mid-np.outer(w,v); return np.round(np.r_[up,down[::-1]],1).tolist()
def cracks(d,seed,many):
    """They open across the way that the ice flows, most of them close to its edge."""
    rng=np.random.default_rng(seed); gy,gx=np.gradient(nd.gaussian_filter(d,12)); got=[]
    torn=noise(seed+7,1700,3)
    for _ in range(many*30):
        if len(got)>=many: break
        i,j=rng.integers(20,N-20,2); deep=d[i,j]
        if deep<60 or np.hypot(X[i,j],Y[i,j])>HALF-700: continue
        p=np.exp(-deep/900)*.8+.5*np.clip(torn[i,j]-.7,0,1)
        if rng.random()>p: continue
        way=np.arctan2(gx[i,j],gy[i,j]*1.0)+rng.normal(0,.12)   # along the edge
        length=float(rng.uniform(90,520)); got.append({'outline':lens(X[i,j],Y[i,j],way,length,float(rng.uniform(3.5,15)),rng.normal(0,.05),rng)})
    return got
def bergs(water,ice,seed,many):
    """Pieces that broke off the ice and drift on the lake."""
    rng=np.random.default_rng(seed); near=nd.distance_transform_edt(~ice)*CELL; inside=nd.distance_transform_edt(water)*CELL; got=[]
    cells=np.argwhere(water&(inside>60)&(np.hypot(X,Y)<HALF-300)); 
    if not len(cells): return got
    w=np.exp(-near[tuple(cells.T)]/900)+.015; w/=w.sum()
    for i,j in cells[rng.choice(len(cells),many,p=w)]:
        size=float(rng.lognormal(2.95,.75)); k=rng.integers(5,8); a=np.sort(rng.random(k))*2*np.pi; r=size*rng.uniform(.6,1.25,k)
        c=np.c_[X[i,j]+rng.uniform(-9,9)+r*np.cos(a)*1.3,Y[i,j]+rng.uniform(-9,9)+r*np.sin(a)]
        if shapely.Polygon(c).area>40 and shapely.Polygon(c).is_valid: got.append({'outline':np.round(c,1).tolist()})
    return got
def dirt(ice,d,seed,toward):
    """Stones that the ice carries, laid bare where it melts at its edge, in stripes along its way."""
    return ice&(along_flow(seed,85,1300,toward)+1.1*np.exp(-d/160)-.3*d/900>1.15)&(d<2600)
def ponds(ice,d,seed,rare=1.95): return ice&(noise(seed,190,3)+.5*noise(seed+1,1400,3)>rare)&(d>500)&(d<9000)
gy,gx=np.gradient(nd.gaussian_filter(np.maximum(dem,0),2),CELL); steep=nd.gaussian_filter(np.hypot(gx,gy),2)
def rows(h,apart,digits=1): return heights(np.maximum(h,0),apart,digits=digits)
def of_ice(k):
    ident,name,start,end,line=STATES[k]; ice=ice_of(line,50+3*k); top,d=surface(ice); lake=basin(5,ice)
    h=np.where(ice,np.maximum(top,stones*np.clip(d/100,0,1)),np.where(lake,5,np.maximum(stones,0)+.5*noise(3,200,3)))
    water,bars=[],[]
    for path,belt,many,seed,wide in RIVERS:
        if k and seed!=1 and seed!=4: many=max(2,many//3); belt*=.5; wide=(4,12)
        a,b=strands(path,belt,many,seed,wide); water+=a; bars+=b
    plain=(off>900)
    tundra=(noise(61,1300,5)+np.clip((off-2500)/6000,-1,.9)>.55)&~ice&~lake&(nd.distance_transform_edt(~ice)*CELL>600)
    bare=~ice&~lake&((steep>.16)|((noise(62,700,4)>.9)&(off<-600)&(bed>12)))
    till=~ice&~lake&((np.abs(off-300)<750+250*noise(63,900,3))|((off<-900)&(noise(64,900,4)>.1)))
    layers=[
     {'name':'gravel','look':'gravel','material':'rock','shapes':whole_circle()},
     {'name':'clay and stones','look':'soil','material':'earth','shapes':shapes(till,None,'smoothly',side=8000,tol=16,least=20000,soft=1.5)},
     {'name':'low plants','look':'scrub','material':'turf','shapes':shapes(tundra,None,'smoothly',side=8000,tol=16,least=20000,soft=1.5)},
     {'name':'rock','look':'rock','material':'rock','shapes':shapes(bare,None,'smoothly',side=8000,tol=12,least=9000,soft=1)},
     {'name':'bars of sand','look':'sand','material':'sand','shapes':bars},
     {'name':'rivers','look':'water','material':'water','shapes':water},
    ]
    if k: layers.append({'name':'lake','look':'water','material':'water','shapes':shapes(lake,None,'smoothly',tol=14,least=20000)})
    layers+=[
     {'name':'ice','look':'ice','material':'water','state':'frozen','shapes':shapes(ice,None,None,side=8000,tol=9,least=20000,soft=.8)},
     {'name':'stones on the ice','look':'gravel','material':'rock','shapes':shapes(dirt(ice,d,70+k,(-28,-14,-24,-20,-20)[k]),None,'smoothly',tol=8,least=2500,soft=.7)},
     {'name':'ponds on the ice','look':'pool','material':'water','shapes':shapes(ponds(ice,d,80+k,2.35 if k else 1.95),None,'smoothly',tol=6,least=900,soft=.8)},
     {'name':'cracks in the ice','look':'water','material':'water','shapes':cracks(d,90+k,420 if k else 900)},
    ]
    if k: layers.append({'name':'pieces of ice on the lake','look':'ice','material':'water','state':'frozen','shapes':bergs(lake,ice,95+k,240)})
    return thing(ident,name,start,end,rows(h,160,0),[l for l in layers if l['shapes']],[],['ice-in-new-york','floor'],53),count(layers),h
SOURCES={}
def thing(ident,name,start,end,high,layers,crowds,told,rank):
    return [
     {'thing':f'block:new-york/{ident}','names':[{'name':name,'language':'en'}],'life':{'start':start,'end':end},'parent':'block:cosmos/earth','place':{'ground':[-74.004,40.7226],'plate':'none'},'reach':9200,'material':'rock','rank':rank,'evidence':[{'source':f'block:new-york/{told[0]}','sure':'worked out'}]},
     {'part':'ground','of':f'block:new-york/{ident}','across':2*HALF,'detail':4,**({'parts':[{'name':'bark','material':'wood'},{'name':'leaf','material':'leaf'}]} if crowds else {}),'heights':high,'layers':layers,**({'crowds':crowds} if crowds else {}),
      'evidence':[{'source':f'block:new-york/{told[0]}','sure':'example'},{'source':f'block:new-york/{told[1]}','sure':'worked out','facts':['heights']}]}]
def of_lake():
    ident,name,start,end=LAKE; high,deep=basin(5),basin(-3)
    h=np.where(high,5,np.maximum(stones,0)+.4*noise(3,200,3))
    dry=~high; T0,T1,T2,T3=start,-19000,-16500,-13500
    plants=noise(61,1300,5)+np.clip((off-2500)/6000,-1,.9)
    first=(plants>.35)&dry; more=((plants>-.35)|((noise(66,800,4)>-.1)&(bed<60)))&dry
    bare=dry&((steep>.16)|((noise(62,700,4)>.9)&(off<-600)&(bed>12))); rock=dry&(steep>.2)
    till=dry&((np.abs(off-300)<750+250*noise(63,900,3))|((off<-900)&(noise(64,900,4)>.1)))
    bedland=high&~deep
    water,bars=[],[]
    for path,belt,many,seed,wide in RIVERS:
        a,b=strands(path,belt*(.35 if seed!=1 else .5),max(2,many//3),seed,(5,16) if seed!=1 else (14,40)); water+=a; bars+=b
    # what the lake lets out runs along the west of the island, where the ridge is lowest
    away=[(286,640),(230,640),(182,642),(130,650),(90,668),(72,740),(60,850),(20,905)]
    a,b=strands(away,60,2,9,(24,46)); water+=a
    groves=noise(21,900,5)>.15
    from_=lambda s,e=end:{'start':s,'end':e}
    layers=[
     {'name':'gravel','look':'gravel','material':'rock','shapes':[{**whole_circle()[0],'life':from_(T0,T3)}]},
     {'name':'clay and stones','look':'soil','material':'earth','shapes':shapes(till,from_(T0,T2),'smoothly',side=8000,tol=16,least=20000,soft=1.5)},
     {'name':'low plants','look':'scrub','material':'turf','shapes':shapes(first,from_(T0,T1),'smoothly',side=8000,tol=16,least=20000,soft=1.5)+shapes(more,from_(T1,T3),'smoothly',side=8000,tol=16,least=20000,soft=1.5)+[{**whole_circle()[0],'life':from_(T3)}]},
     {'name':'the bed that the lake left','look':'marsh','material':'turf','shapes':shapes(bedland,from_(T1),'smoothly',side=8000,tol=14,least=16000)},
     {'name':'meadows','look':'grass','material':'turf','shapes':shapes(dry&(noise(67,1000,4)>.75),from_(T1),'smoothly',tol=14,least=9000,soft=1.5)},
     {'name':'woods of spruce','look':'wood','material':'earth','shapes':shapes(groves&~deep,from_(T3),'smoothly',side=8000,tol=16,least=30000,soft=1.5)},
     {'name':'rock','look':'rock','material':'rock','shapes':shapes(bare,from_(T0,T1),'smoothly',tol=12,least=9000,soft=1)+shapes(rock,from_(T1),'smoothly',tol=9,least=5000,soft=1)},
     {'name':'bars of sand','look':'sand','material':'sand','shapes':bars},
     {'name':'rivers','look':'water','material':'water','shapes':water},
     {'name':'lake','look':'water','material':'water','shapes':shapes(high,from_(T0,T1),'smoothly',tol=14,least=20000)+shapes(deep,from_(T1),'smoothly',tol=14,least=20000)},
    ]
    R=6000; area=dry&~rock&(np.hypot(X,Y)<R); wet=nd.gaussian_filter((deep|bedland).astype('f4'),1)>.3
    def wood(m,apart,high,wide): return [{'within':corners(p),'apart':apart,'high':high,'wide':wide,'life':from_(T3)} for p in polys(m,tol=14,least=9000,soft=1.2,circle=shapely.Point(0,0).buffer(R,quad_segs=24)) if len(corners(p))>2]
    crowds=[{'name':'spruce','look':'conifer','material':'wood','groups':wood(area&groves&~wet,10,[5,18],[3.5,6.5])},{'name':'lone spruce','look':'conifer','material':'wood','groups':wood(area&~wet,48,[3,12],[2.5,5])}]
    for c in crowds: c['there']=[{'date':T3,'share':0},{'date':-12800,'share':1}]
    return thing(ident,name,start,end,rows(h,125),layers,crowds,['lake-behind-the-ridge','floor'],53),count(layers),h
def job(k): return of_lake() if k==len(STATES) else of_ice(k)
if __name__=='__main__':
    only=[int(k) for k in os.environ.get('ONLY','0,1,2,3,4,5').split(',')]
    with ProcessPoolExecutor(4) as pool: done=list(pool.map(job,only))
    recipes=[]
    for (two,counted,h),k in zip(done,only): recipes+=two; print(two[0]['thing'],counted,'highest',round(float(h.max())),round(len(json.dumps(two,separators=(',',':')))/1e6,2),'MB')
    write(out,recipes); print(os.path.getsize(out)/1e6,'MB')
