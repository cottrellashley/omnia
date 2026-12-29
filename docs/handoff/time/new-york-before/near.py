# near.py <folder> : the land of New York before the town, from the day the lake ran out until 1624
import sys, numpy as np, shapely
from scipy import ndimage as nd
from lib import *
out=sys.argv[1]
dem=np.load('dem.npy'); r=np.load('r1624.npz')
# --- the land as it was before anybody built on it
water24=nd.gaussian_filter(r['water'].astype('f4'),2)>.5
# what is dug by people: channels at Newark, ponds of parks
for box in ((135,480,215,600),(500,275,550,330),(500,600,535,630),(640,40,680,80),(35,90,70,130),(225,275,300,370)):
    (x0,y0),(x1,y1)=px(box[:2]),px(box[2:]); m=(X>x0)&(X<x1)&(Y<y0)&(Y>y1)
    keep=nd.binary_opening(water24,iterations=1) if box[0]==135 else np.zeros_like(water24)
    if box[0]==135: keep=water24&(X-Y*.62>x0+ (y1-y0)*0+ 2600-0) # the bay itself stays
    water24=np.where(m,keep&water24,water24)
marsh24=(nd.gaussian_filter(r['marshes'].astype('f4'),2)>.5)&~water24
sand24=nd.gaussian_filter(r['sand'].astype('f4'),1.2)>.4
import os
if not os.path.exists('smooth.npz'):
    np.savez('smooth.npz',land=nd.gaussian_filter(nd.median_filter(np.maximum(dem,0),9),2.2),floor=nd.gaussian_filter(nd.grey_closing(np.minimum(dem,0),size=(25,25)),3))
S=np.load('smooth.npz')
land=S['land']
land=np.where(water24,0,np.maximum(land,.4))
np.savez_compressed('land.npz',land=land.astype('f4'),water=water24,marsh=marsh24,sand=sand24)
# the floor of the bays, without the channels that ships need: what is narrow and dug is filled up
floor=S['floor']
floor=np.where(water24&(dem>0),-1.5,floor)
HUD=[px(p) for p in ((612,-20),(578,90),(520,180),(470,262),(432,350),(422,420),(410,500),(385,560),(350,620),(345,690),(372,745),(395,800),(415,920))]
EAST=[px(p) for p in ((405,522),(445,500),(485,490),(512,468),(522,400),(560,330),(598,290),(650,252),(700,246),(760,240),(830,255),(868,190),(910,140))]
HACK=[px(p) for p in ((400,-20),(398,130),(395,200),(340,240),(292,300),(286,368),(308,388),(268,440),(236,480),(230,540),(182,630),(130,642),(90,662),(72,740),(60,850),(-10,885))]
PASS=[px(p) for p in ((205,-20),(232,60),(245,110),(205,210),(150,330),(146,395),(178,415),(228,405),(236,480))]
BRONX=[px(p) for p in ((610,65),(625,75),(590,150),(588,250),(598,290))]
river=line_mask(HUD,900)|line_mask(EAST,230)|line_mask(HACK,260)|line_mask(PASS,130)|line_mask(BRONX,90)
steps=[(-11400,-60),(-8000,-26),(-7000,-21),(-6000,-17),(-5000,-13.8),(-4000,-11),(-3300,-9.2),(-2700,-7.7),(-2050,-6),(-1400,-4.6),(-700,-3.6),(0,-2.6),(600,-1.8),(1050,-1.1),(1400,0)]
wet,mar,san,jobs=[],[],[],[]
seed=(X-px((350,620))[0])**2+(Y-px((350,620))[1])**2<600**2
for i,(year,level) in enumerate(steps):
    end=steps[i+1][0] if i+1<len(steps) else '1624-07-02'
    life={'start':year,**({'end':end} if end is not None else {})}
    pass
    if level==0: w,m,s=water24,marsh24,sand24
    else:
        narrow=line_mask(HUD,float(np.interp(level,[-60,-26,-8],[650,900,1000])))|(river&~line_mask(HUD,1400))
        w=(floor<level)&water24
        lab,_=nd.label(w|narrow); hit=np.unique(lab[narrow]); sea=np.isin(lab,hit[hit>0]); w=(sea&(w|narrow)&(water24|narrow))
        # the sea itself lies in the south and in the sound
        near=nd.distance_transform_edt(~w)*CELL
        low=(floor<level+1.1)&water24
        m=(low|(near<120))&~w&(water24|marsh24)&(noise(5,900,4)>-.2) if level>-20 else (near<160)&~w&(noise(5,700,4)>.35)
        s=np.zeros_like(w)
    jobs.append((year,level,life,w,m,s)); continue
    a=shapes(w,life,tol=12,least=20000); b=shapes(m,life,tol=14,least=16000,soft=1.6); c=shapes(s,life,tol=10,least=8000)
    wet+=a; mar+=b; san+=c
    print(year,level,'water',round(w.mean(),3),len(a),sum(len(q['outline']) for q in a),'marsh',round(m.mean(),3),len(b))
def drawn(job):
    year,level,life,w,m,s=job
    return shapes(w,life,'smoothly',tol=14,least=20000),shapes(m,life,'smoothly',tol=16,least=16000,soft=1.6),shapes(s,life,'smoothly',tol=12,least=8000)
from concurrent.futures import ProcessPoolExecutor
with ProcessPoolExecutor(4) as pool:
    for job,(a,b,c) in zip(jobs,pool.map(drawn,jobs)):
        wet+=a; mar+=b; san+=c
        print(job[0],job[1],'water',round(job[3].mean(),3),len(a),sum(len(q['outline']) for q in a),'marsh',round(job[4].mean(),3),len(b))
gy,gx=np.gradient(nd.gaussian_filter(np.maximum(dem,0),2),CELL); steep=np.hypot(gx,gy)
rock=(nd.gaussian_filter(steep,2)>.2)&~water24&~marsh24
meadow=(noise(11,1500,5)+.9*((Y<-6000)&(X>-3000)&(land<14))-.35*(land>40)>1.35)&~water24
glade=(noise(12,420,4)>2.05)&~water24
layers=[
 {'name':'woods','look':'forest floor','material':'earth','shapes':whole_circle()},
 {'name':'open land after the ice','look':'tundra','material':'turf','shapes':[{**whole_circle()[0],'life':{'start':-11400,'end':-9900}}]},
 {'name':'woods of spruce','look':'needle floor','material':'earth','shapes':shapes(noise(21,900,5)>.15,{'start':-11400,'end':-9900},'smoothly',tol=16,least=30000,soft=1.5)},
 {'name':'meadows','look':'wild grass','material':'turf','shapes':shapes(meadow|glade,None,'smoothly',tol=12,least=6000,soft=1.5)},
 {'name':'rock','look':'bare rock','material':'rock','shapes':shapes(rock,None,'smoothly',tol=9,least=5000,soft=1)},
 {'name':'marshes','look':'marsh','material':'turf','shapes':mar},
 {'name':'sand','look':'sand','material':'sand','shapes':san},
 {'name':'water','look':'water','material':'water','shapes':wet},
]
print(count(layers))
# --- the trees. A cell of ground has them until the water or the marsh comes to it
TREES=float(os.environ.get('TREES',6000))
dry=np.ones_like(water24)&(np.hypot(X,Y)<TREES)&~meadow&~glade&~rock&~sand24
last=np.full(water24.shape,99)
for k,(year,level,life,w,m,s) in enumerate(jobs): last=np.where((w|m)&(last==99),k,last)
starts=[j[0] for j in jobs]
wooded=[shapely.union_all(polys(dry&(last>k),tol=14,least=9000,soft=1.2,circle=shapely.Point(0,0).buffer(TREES,quad_segs=24))) for k in range(len(jobs))]
for k in range(1,len(wooded)): wooded[k]=shapely.intersection(wooded[k],wooded[k-1])
def until(k): return '1624-07-02' if k>=len(jobs) else starts[k]
def pieces(g,least=600):
    out=[]
    for p in parts(shapely.make_valid(shapely.set_precision(g,1))):
        if p.area>least: out+=without_holes(p,lap=0)
    return [p for p in out if p.area>least]
def wood(area,start,**how):
    """The patches of a wood that begins on a date: each lasts until the water comes to it."""
    groups=[]
    for k in range(len(jobs)):
        # what is dry in this step, and no longer in the next one
        gone=shapely.difference(wooded[k],wooded[k+1]) if k+1<len(jobs) else wooded[k]
        ends=how.get('ends')
        end=until(k+1)
        if not isinstance(end,str) and end<=start: continue
        if ends is not None and (isinstance(end,str) or end>ends): end=ends
        g=shapely.intersection(gone,area) if area is not None else gone
        for p in pieces(g):
            groups.append({'within':corners(p),'apart':how['apart'],'high':how['high'],'wide':how['wide'],'life':{'start':start,'end':end}})
    return [q for q in groups if len(q['within'])>2]
groves=shapely.union_all(polys(noise(21,900,5)>.15,tol=16,least=30000,soft=1.5))
crowds=[
 {'name':'spruce','look':'conifer','groups':wood(groves,-11400,ends=-9500,apart=10,high=[5,18],wide=[3.5,6.5]),'there':[[-9900,1],[-9500,0]]},
 {'name':'lone spruce','look':'conifer','groups':wood(None,-11400,ends=-9500,apart=48,high=[3,12],wide=[2.5,5]),'there':[[-9900,1],[-9500,0]]},
 {'name':'pine','look':'conifer','groups':wood(None,-9900,ends=-7700,apart=16,high=[8,30],wide=[5,9]),'there':[[-9900,0],[-9500,1],[-8100,1],[-7700,0]]},
 {'name':'birch and oak','look':'broadleaf','groups':wood(None,-9900,ends=-7700,apart=15,high=[6,20],wide=[5,11]),'there':[[-9900,0],[-9500,1],[-8100,1],[-7700,0]]},
 {'name':'oak and chestnut','look':'broadleaf','groups':wood(None,-8100,apart=11.5,high=[8,30],wide=[6,14]),'there':[[-8100,0],[-7700,1]]},
 {'name':'hemlock and pine','look':'conifer','groups':wood(None,-8100,apart=34,high=[12,36],wide=[6,9]),'there':[[-8100,0],[-7700,1]]},
]
for c in crowds: c['there']=[{'date':d,'share':v} for d,v in c['there']]
for c in crowds: print(c['name'],len(c['groups']),sum(len(g['within']) for g in c['groups']),'trees',round(sum(shapely.Polygon(g['within']).area/g['apart']**2 for g in c['groups'])))
h=land+.35*noise(3,160,3)*(land>1.2)
for c in crowds: c['material']='wood'
recipes=[
 {'thing':'block:new-york/before-the-town','names':[{'name':"The land before New York",'language':'en'}],'life':{'start':-11400,'end':'1624-07-02'},'parent':'block:cosmos/earth','place':{'ground':[-74.004,40.7226],'plate':'none'},'reach':9200,'material':'earth','rank':52,'evidence':[{'source':'block:new-york/sea-that-rose','sure':'worked out'}]},
 {'part':'ground','of':'block:new-york/before-the-town','across':2*HALF,'detail':4,'parts':[{'name':'bark','material':'wood'},{'name':'leaf','material':'leaf'}],'heights':heights(np.maximum(h,0),80),'layers':layers,'crowds':crowds,
  'evidence':[{'source':'block:new-york/floor','sure':'worked out'},{'source':'block:new-york/map','sure':'worked out','facts':['layers']},{'source':'block:new-york/sea-that-rose','sure':'example','facts':['layers','crowds']},{'source':'block:new-york/old-pollen','sure':'example','facts':['crowds']},{'source':'block:new-york/island-of-1609','sure':'example','facts':['layers','crowds']}]},
]
write(out,recipes)
print(os.path.getsize(out)/1e6,'MB')
