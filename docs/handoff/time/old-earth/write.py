import sys; sys.path.insert(0,'/home/user/scratch/drift')
import json, pickle, numpy as np
from load import *
KEYDATES=[3300,2500,1800,1300,1000,700,560,480,360,240,100,20]
GROW=[(4000,3300),(3100,2500),(2300,1800),(1700,1300),(1250,1000),(900,700),(680,560),(540,480),(430,360),(340,240),(200,100),(80,20)]
OUT=(sys.argv[1] if len(sys.argv)>1 else '/home/user/omnia')+'/content/cosmos/drift.json'
res=pickle.load(open('/home/user/scratch/drift/res.pkl','rb'))
NAMES={715: 'africa', 101: 'north america', 201: 'amazonia', 401: 'siberia', 302: 'baltica', 802: 'antarctica', 801: 'australia', 714: 'west africa', 102: 'greenland', 501: 'india', 5031: 'arabia', 5032: 'somalia', 601: 'north china', 77030: 'kalahari', 803: 'rayner', 4100: 'amuria', 318: 'caspia', 6024: 'yangtze', 505: 'iran', 80101: 'west australia', 206: 'sao francisco', 604: 'indochina', 833: 'coral sea', 451: 'beishan', 8025: 'queen maud', 202: 'pampia', 10104: 'great plains', 109: 'florida', 406: 'kamchatka', 10103: 'colorado', 43300: 'arctic islands', 50601: 'afghanistan', 602: 'cathaysia', 614: 'borneo', 8022: 'coats land', 61601: 'tibet', 50101: 'rajasthan', 28800: 'patagonia', 673: 'malaya', 7752: 'ethiopia', 603: 'shan', 16101: 'british columbia', 466: 'kazakhstan', 580: 'tarim', 338: 'anatolia', 606: 'assam', 16112: 'alaska', 457: 'qaidam'}
def name(r): return NAMES.get(r['anchor'],f"plate {r['anchor']}")
def year(ma): return -int(round(ma*1e6))
END=-6000
# How each plate lies at the dates that all share
dates=[int(x) for x in open('/home/user/scratch/drift/dates.txt').read().split()]
def lie(q):
    x,y,zz,w=q
    if w<0: x,y,zz,w=-x,-y,-zz,-w
    s=np.sqrt(x*x+y*y+zz*zz)
    if s<1e-9: return [0,90],0
    lon,lat=np.degrees(np.arctan2(y,x)),np.degrees(np.arcsin(max(-1,min(1,zz/s))))
    lon=round(lon,2); lon=-180.0 if lon>=180 else lon
    return [lon,round(lat,2)],round(float(np.degrees(2*np.arctan2(s,w))),2)
def slerp(a,b,t):
    if a@b<0: b=-b
    h=np.arccos(min(1,float(a@b)))
    return a if h<1e-9 else (np.sin((1-t)*h)*a+np.sin(t*h)*b)/np.sin(h)
def apart(a,b): return np.degrees(2*np.arccos(min(1,abs(float(a@b)))))
def unit(q): return q/np.linalg.norm(q)
def mul(a,b):
    ax,ay,az,aw=a; bx,by,bz,bw=b
    return np.array([aw*bx+ax*bw+ay*bz-az*by, aw*by-ax*bz+ay*bw+az*bx, aw*bz+ax*by-ay*bx+az*bw, aw*bw-ax*bx-ay*by-az*bz])
def conj(q): return np.array([-q[0],-q[1],-q[2],q[3]])
def turn(q,v):
    u=q[:3]; t=2*np.cross(u,v); return v+q[3]*t+np.cross(u,t)
plates_out=[]; count=0
for r in res:
    p=plates[r['anchor']]; oldest=next(d for d,l in zip([4000,3100,2300,1700,1250,900,680,540,430,340,200,80],r['land']) if l>0)
    ts=[d for d in dates if d<=min(1800,oldest)]; 
    if ts[-1]<min(1800,oldest): ts.append(int(min(1800,oldest)))
    qs=[unit(quat(p,t*1e6)) for t in ts]
    # In the model a few pieces leap to the land that they join. Here they lie beside that land from the start.
    mid=np.array(xyz(np.array([r['middle']]))[0])
    for k in range(1,len(ts)):
        if np.degrees(np.arccos(np.clip(turn(qs[k],mid)@turn(qs[k-1],mid),-1,1)))*111.2/(ts[k]-ts[k-1])<300: continue
        since=[t for t in range(ts[k-1]-150,ts[k-1]+1,10)]
        def strays(o):
            a=[mul(conj(unit(quat(plates[o['anchor']],t*1e6))),unit(quat(p,t*1e6))) for t in since]
            return max(apart(a[0],b) for b in a)+0.02*np.degrees(np.arccos(np.clip(turn(qs[k-1],mid)@turn(unit(quat(plates[o['anchor']],ts[k-1]*1e6)),xyz(np.array([o['middle']]))[0]),-1,1)))
        old_enough=[o for o in res if o is not r and o['land'][3]>0 and o['anchor']!=r['anchor']]
        by=min(old_enough,key=strays); q=plates[by['anchor']]
        print(name(r),'leaps between',ts[k],'and',ts[k-1],'and goes with',name(by),'before, which strays from it by',round(strays(by),1))
        there=mul(conj(unit(quat(q,ts[k-1]*1e6))),qs[k-1])
        for j in range(k,len(ts)): qs[j]=unit(mul(unit(quat(q,ts[j]*1e6)),there))
    # a date that this plate needs least goes, as long as it strays by less than half a degree
    keep=list(range(len(ts))); 
    while True:
        best=None
        for n in range(1,len(keep)-1):
            i,j=keep[n-1],keep[n+1]
            e=max(apart(qs[k],slerp(qs[i],qs[j],(ts[k]-ts[i])/(ts[j]-ts[i]))) for k in range(i+1,j))
            tol=np.interp(ts[keep[n]],[0,200,600,1800],[.3,.5,.8,1.2])
            if e/tol<1 and (best is None or e/tol<best[0]): best=(e/tol,n)
        if best is None: break
        keep.pop(best[1])
    turns=[]
    for k in reversed(keep):
        pole,by=lie(qs[k])
        if ts[k]==0: pole,by=(turns[-1]['pole'] if turns else [0,90]),0
        turns.append(dict(date=year(ts[k]) if ts[k] else END,pole=pole,by=by))
    count+=len(turns); plates_out.append(dict(name=name(r),turns=turns))
print('turns',count)
def shape(plate,o): return dict(plate=plate,outline=o)
def keyed(ks,first=None):
    out=[]
    for n,k in enumerate(ks):
        s=[shape(name(r),o) for r in res for o in r['keys'][k]]
        out.append(dict(**({} if n==0 else dict(date=year(KEYDATES[k]))),shapes=s))
    return out
CAO='block:cosmos/cao-2024'; NE='block:cosmos/natural-earth'
def part(nm,life,detail,layers,sure,plates_=None):
    return {'part':'map on a globe','name':nm,'of':'block:cosmos/earth','detail':detail,'life':dict(start=life[0],**({'end':life[1]})),**({'plates':plates_} if plates_ else {}),'layers':layers,'evidence':[dict(source=CAO,sure=sure),dict(source=NE,sure=sure)]}
recs=[{'source':CAO,'title':"Earth's tectonic and plate boundary evolution over 1.8 billion years, version 2.4 of the model",'by':'X. Cao, A. S. Collins, S. Pisarevsky, N. Flament, S. Li, D. Hasterok and R. D. Müller, in Geoscience Frontiers','link':'https://zenodo.org/records/13628813','licence':'CC BY 4.0','credit':'Moving continents from the plate model of Cao and others (2024), simplified. CC BY 4.0.'}]
BARE,GREEN='bare land','mild land'
def growing(k):
    a,b=GROW[k]; look=BARE if k<8 else GREEN
    full=[(name(r),o) for r in res for o in r['grows'][k]]
    return part(f'new land {k+1}',(year(a),year(b)),40000,[dict(name=f'new land {k+1}',look=look,material='rock',change='grows',keys=[dict(shapes=[shape(n,o['small']) for n,o in full]),dict(date=year(b),shapes=[shape(n,o['full']) for n,o in full])])],'example')
recs.append(part('land without life',(year(3300),year(470)),10000,[dict(name='land without life',look=BARE,material='rock',change='moves',keys=keyed(range(0,8)))],'example',plates_out))
g=keyed(range(7,12)); 
recs.append(part('living land',(year(470),END),10000,[dict(name='living land',look=GREEN,material='rock',change='moves',keys=g)],'example'))
recs+=[growing(k) for k in range(12)]
# The bare land draws back from the coasts as plants spread.
WITHER=[(name(r),o) for r in res for o in r.get('wither',[])]
if WITHER:
    recs.append(part('land that turns green',(year(470),year(385)),40000,[dict(name='land that turns green',look=BARE,material='rock',change='grows',keys=[dict(shapes=[shape(n,o['full']) for n,o in WITHER]),dict(date=year(385),shapes=[shape(n,o['small']) for n,o in WITHER])])],'example'))
def compact(o): return json.dumps(o,separators=(',',':'),ensure_ascii=False)
with open(OUT,'w') as f:
    f.write('[\n'+',\n'.join(compact(r) for r in recs)+'\n]\n')
import os; print(os.path.getsize(OUT)//1024,'KB')
