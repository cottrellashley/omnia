"""The list of real towns that the world keeps: name, place, first year, and how far it reached at each of 28 years.
known_towns.py <folder> writes towns.csv and parts.png there."""
import sys,json,pickle,time,re,unicodedata,numpy as np,shapefile
from scipy.spatial import cKDTree
from PIL import Image,ImageDraw
from scipy.ndimage import distance_transform_edt
t0=time.time(); out=sys.argv[1]
m=pickle.load(open('master.pkl','rb')); T,Y=m['T'],m['YEARS']; q=np.load('people.npz'); N=q['N'].copy(); first=q['first'].copy(); z=np.load('reach.npz'); k,s=z['k'].copy(),z['s'].copy()
xyz=lambda lo,la:np.stack([np.cos(np.radians(la))*np.cos(np.radians(lo)),np.cos(np.radians(la))*np.sin(np.radians(lo)),np.sin(np.radians(la))],-1)*6371
name=[t['name'] for t in T]; lon=np.array([t['exact'][0] if t.get('exact') else t['lon'] for t in T]); lat=np.array([t['exact'][1] if t.get('exact') else t['lat'] for t in T]); began=np.full(len(T),-99999)
capital=np.array([t['of']=='ne' and t['now']>0 for t in T])
for i,t in enumerate(T):
    f=t.get('found')
    if isinstance(f,(int,float)) and 900<=f<=2010 and first[i]>=f-60: began[i]=int(f)
# The first towns, whose dates were read one by one. Where nobody has counted, a round number stands for the people.
PEOPLE={'Göbekli Tepe':200,'Jericho':1500,'Çatalhöyük':5000,'Byblos':1500,'Eridu':5000,'Mehrgarh':2000,'Tell Brak':12000,'Troy':4000,'Caral':3000,'Shimao':25000,'Kerma':10000,'Erlitou':20000,'Hattusa':40000,'Harappa':25000,'Djenné-Djenno':12000,'Aksum':20000,'Tiwanaku':15000,'Great Zimbabwe':12000,'Knossos':1000,'Carthage':100000,'Damascus':15000,'Samarkand':20000,'Memphis':30000,'Thebes':30000,'Ur':25000,'Anuradhapura':40000,'Pataliputra':150000,'Nineveh':100000,'Athens':30000}
early=json.load(open('/mnt/project-files/data-need/early-towns.json'))['towns']; P=xyz(lon,lat); tree=cKDTree(P); extra=[]
LOOSE=dict(Shimao=1.5,Erlitou=2.8,Tiwanaku=2.5)
for e in early:
    p=xyz(np.array(e['longitude']),np.array(e['latitude'])); near=[i for i in tree.query_ball_point(p,9 if 'until' in e and e['name'] not in("Chang'an",'Tenochtitlan') else 14)]
    old=e.get('until')
    if e['name'] in('Chang\'an','Tenochtitlan'):          # it went on as the town that stands there today
        i=max(near,key=lambda i:N[:,i].max()); began[i]=e['year']; N[Y<e['year'],i]=0; T[i]['early']=True; continue
    if old is None:
        i=max(near,key=lambda i:N[-1,i]+50*N[Y<=1500][:,i].max(),default=None)
        if i is not None:
            n=N[:,i]; n[Y<e['year']]=0; gap=(Y>=e['year'])&(Y<first[i]); n[gap]=np.maximum(n[gap],min(PEOPLE.get(e['name'],3000),max(n[Y>=first[i]].max(initial=0),1500)))
            began[i]=e['year']; lon[i],lat[i]=e['longitude'],e['latitude']; T[i]['early']=True; continue
    # A town that was left is not the one that stands beside it today.
    good=[i for i in near if (T[i]['of']=='reba' or first[i]<=e['year']+2500) and N[:,i].max()>0 and (N[-1,i]==0 or T[i]['of']=='reba' or e['name'].lower()[:4] in name[i].lower())] if old is not None else []
    i=max(good,key=lambda i:N[Y<=1500][:,i].max(),default=None)
    if i is None:
        n=np.where((Y>=e['year'])&(Y<=(old if old is not None else 9999)),PEOPLE.get(e['name'],5000),0).astype(float); extra.append((e,n)); continue
    n=N[:,i]; n[Y<e['year']]=0
    if old is not None: n[Y>old]=0
    if n[(Y>=e['year'])].max(initial=0)==0: n[(Y>=e['year'])&(Y<=(old or 9999))]=PEOPLE.get(e['name'],5000)
    j=np.nonzero(Y>=e['year'])[0]
    if len(j) and n[j[0]]==0 and (old is None or Y[j[0]]<=old): n[j[0]]=PEOPLE.get(e['name'],3000)
    N[:,i]=n; began[i]=e['year']; lon[i],lat[i]=e['longitude'],e['latitude']; name[i]=e['name'] if T[i]['of']=='reba' or old is not None else name[i]; T[i]['early']=True
for e,n in extra:
    T.append(dict(name=e['name'],of='early',early=True)); name.append(e['name']); lon=np.append(lon,e['longitude']); lat=np.append(lat,e['latitude']); began=np.append(began,e['year']); N=np.concatenate([N,n[:,None]],1); k=np.append(k,1.6 if e['longitude']<0 or e['longitude']>95 else 1.2); s=np.append(s,1.); first=np.append(first,e['year'])
print('first towns that no other list has:',[e['name'] for e,_ in extra])
# Before anybody counted, a town grew out of a village: within 400 years, and within 100 where the towns came with the ships.
j0=lambda y:int(np.where(Y==y)[0][0]); new_world=((lon<-30)|((lon>110)&(lat<-10))|((lon>60)&(lat>45)))&(first>=1700); length=np.where(new_world,100,400)
fade=np.clip((Y[:,None]-(first[None]-length[None]))/length[None],0,1); known=(began>-99999)[None]
N=np.where((Y[:,None]<first[None])&~known,N*fade,N)
# In the old lands most towns are far older than the first that anybody counted in them. So there they are as old as is usual.
rome=(lon>-10)&(lon<45)&(lat>22)&(lat<52)&~((lon>8)&(lat>48.5))&~((lon>16)&(lat>46))&~((lat<30)&(lon<29)); china=(lon>102)&(lon<122)&(lat>22)&(lat<41); india=(lon>60)&(lon<92)&(lat>8)&(lat<42); persia=(lon>=45)&(lon<=60)&(lat>25)&(lat<42)
counts=q['N']; draw=((np.round(lon*1e3).astype(np.int64)*7919+np.round(lat*1e3).astype(np.int64)*104729)%9973)/9973.; listed=np.array([t['of']=='reba' for t in T]+[True]*(len(lon)-len(T))) if False else np.array([t['of'] in('reba','early') for t in T])
young=(lon>12)&(lat>42)|(lon<8)&(lat>43)|(lon<0)&(lat>36)     # the lands that became Roman late
for i in np.nonzero(~known[0]&~listed&(first<=2010))[0]:
    f=first[i]; now=N[np.searchsorted(Y,min(f,2020)),i] or N[:,i].max()
    if rome[i] and 500<=f<=1000:
        for y,v in {-400:0 if young[i] else .3,-200:0 if young[i] else .6,1:.7 if young[i] else 1,200:1.3,400:1,600:.7}.items(): N[j0(y),i]=max(N[j0(y),i],v*now) if v else 0
        N[Y<(-400 if not young[i] else 1),i]=0
    elif (china[i] or india[i] or persia[i]) and f>400:
        began_=(-300,-300,-150,600,900,1200)[int(draw[i]*6)]; w=(draw[i]*37)%1; v=min(now,2000+6000*w*w); b=(Y>=began_)&(Y<f); u=np.clip(np.interp(Y,[-300,1,200,600,1000,1300,1500,1800],[.5,.8,.8,.7,.8,.8,.9,1]),0,1)
        N[b,i]=np.maximum(N[b,i],v*u[b])
grown=np.maximum.accumulate(N>=800,0); N=np.where(grown|known,N,0)
# Two lists may have one town under two names, or an old town beside the one that took its place.
P=xyz(lon,lat); tree=cKDTree(P); gone=0
for a,b in sorted(tree.query_pairs(6)):
    x,y=(a,b) if N[:,a].max()>=N[:,b].max() else (b,a)
    if N[:,y].max()==0: continue
    d=np.linalg.norm(P[a]-P[b]); both=(N[:,x]>0)&(N[:,y]>0)
    if not both.any(): continue
    if d<1.2 or (d<6 and re.sub(r'\W.*','',name[x].lower())==re.sub(r'\W.*','',name[y].lower())) or (d<4 and (Y[both]<1000).any() and N[-1,y]<20000 and first[y]>=1700):
        if began[y]>-99999 and began[x]==-99999: began[x]=began[y]; T[x]['early']=T[x].get('early') or T[y].get('early')
        N[:,x]=np.where((N[:,x]==0)&(N[:,y]>0)&(Y<first[x]),N[:,y],N[:,x]); N[:,y]=0; gone+=1
print('twice in the lists',gone)
j=lambda y:int(np.where(Y==y)[0][0]); isearly=np.array([bool(t.get('early')) for t in T])
keep=(N.max(0)>0)&(((N[:j(1500)+1].max(0)>=3000)&(first<=1500))|((N[j(1800)]>=6000)&(first<=1800))|((N[j(1900)]>=20000)&(first<=1900))|(N[-1]>=60000)|isearly)
# The first towns of all are older than any count of people.
EY=np.array([-9500,-8000,-7000,-6000,-5000,-4000]); NX=np.zeros((len(EY),N.shape[1])); byplace={(round(e['longitude'],3),round(e['latitude'],3)):e for e in early}
for i in range(N.shape[1]):
    e=byplace.get((round(float(lon[i]),3),round(float(lat[i]),3)))
    if e is None or e['year']>-3500 or not isearly[i]: continue
    for a,y in enumerate(EY):
        if e['year']<=y<=e.get('until',9999): NX[a,i]=PEOPLE.get(e['name'],N[0,i] or 1500)
print('older than 3500 BC',[(name[i],[int(v) for v in NX[:,i]]) for i in np.nonzero(NX.any(0))[0]])
keep|=NX.any(0); N=np.concatenate([NX,N]); Y=np.concatenate([EY,Y])
OLD=lambda n:0.10*(np.maximum(n,1)/1000)**0.78; W=np.interp(Y,[-9999,1750,1800,1850,1900,1950,1980,2020],[0,0,.1,.3,.6,.85,1,1])
N[:, :]=np.where(Y[:,None]<began[None],0,N)
R=np.sqrt(k*OLD(N)*s[None]**W[:,None]*(N>0)/np.pi)*1000
# A suburb that never was a town of its own lies within the town that it belongs to.
P=xyz(lon,lat); idx=np.nonzero(keep)[0]; big=idx[np.argsort(-R[-1,idx])]; tree=cKDTree(P[idx]); drop=set(); own=(N[j(1800)]>=2500)|isearly|(N[:j(1500)+1].max(0)>=2500)
for i in big[:3000]:
    if i in drop: continue
    for h in tree.query_ball_point(P[i],R[-1,i]/1000*.85):
        o=idx[h]
        if o!=i and o not in drop and N[-1,o]<.5*N[-1,i] and not own[o]: drop.add(o)
        elif o!=i and o not in drop and N[-1,o]<=N[-1,i] and not isearly[o] and ('(' in str(name[o]) or (N[-1,o]>.3*N[-1,i] and np.linalg.norm(P[o]-P[i])<.6*R[-1,i]/1000)):
            drop.add(o)
            if first[o]<first[i]:       # the older of the two says where the town began, and how
                lon[i],lat[i]=lon[o],lat[o]; b=N[:,i]*1; N[:,i]=np.where(Y<first[i],np.maximum(N[:,o],b),b); R[:,i]=np.where(Y<first[i],np.maximum(R[:,o],R[:,i]),R[:,i])
keep[list(drop)]=False; print('suburbs left out',len(drop),'; kept',keep.sum(),'; with a known first year',int((began[keep]>-99999).sum()))
idx=np.nonzero(keep)[0]; idx=idx[np.lexsort((lon[idx],-lat[idx]))]
rows=[]; top=0
for i in idx:
    r=R[:,i]; e10=10.**np.maximum(0,np.floor(np.log10(np.maximum(r,1)))-1); r=(np.round(r/e10)*e10).astype(int); r[(r>0)&(r<40)]=40; nz=np.nonzero(r)[0]
    if not len(nz): continue
    a,b=nz[0],nz[-1]; v=list(r[a:b+1])+([0] if b<len(Y)-1 else []); top=max(top,r.max())
    rows.append(f'{re.sub(r"\s*\(.*?\)|`'?|[\u200e\u200f,\"]","",str(name[i])).strip()},{lon[i]:.3f},{lat[i]:.3f},{began[i]+(began[i]<0) if began[i]>-99999 else ""},,{Y[a]},{" ".join(map(str,v))}')
open(out+'/towns.csv','w').write('name,longitude,latitude,first year,last year,from,reach in metres in that year and in each of the years that follow\n'+'\n'.join(rows)+'\n')
print(len(rows),'rows; the widest',top,'m;',round(sum(map(len,rows))/1e3),'KB'); np.savez('kept.npz',i=idx,R=R[:,idx],N=N[:,idx],lon=lon[idx],lat=lat[idx],began=began[idx],name=np.array(name,dtype=str)[idx])
# The parts of the world
W_,H=360,180; S=4; r=shapefile.Reader('/home/user/lab/data/places/ne_10m_admin_0_countries.zip'); fn=[x[0] for x in r.fields[1:]]
NAMES=['northern europe','western europe','southern europe','eastern europe','northern africa','western africa','middle africa','eastern africa','southern africa','western asia','central asia','southern asia','eastern asia','south-eastern asia','northern america','caribbean','central america','south america','australia and new zealand','melanesia','micronesia','polynesia']
im=Image.new('L',(W_*S,H*S),0); d=ImageDraw.Draw(im); odd=set()
for sr in r.iterShapeRecords():
    g=str(sr.record[fn.index('SUBREGION')]).lower(); 
    if g not in NAMES: odd.add(g); continue
    pts=sr.shape.points; parts=list(sr.shape.parts)+[len(pts)]
    for a,b in zip(parts,parts[1:]):
        p=[((x+180)*S,(90-y)*S) for x,y in pts[a:b]]
        if len(p)>2: d.polygon(p,fill=NAMES.index(g)+1)
        elif p: d.point(p,fill=NAMES.index(g)+1)
a=np.array(im); print('left out',odd)
b=np.zeros((H,W_),np.uint8)
for y in range(H):
    for x in range(W_):
        c=np.bincount(a[y*S:y*S+S,x*S:x*S+S].ravel(),minlength=23); c[0]=0; b[y,x]=c.argmax() if c.sum() else 0
w=np.concatenate([b,b,b],1); _,(iy,ix)=distance_transform_edt(w==0,return_indices=True); b=w[iy,ix][:,W_:2*W_]
Image.fromarray(b).save(out+'/parts.png',optimize=True); json.dump(NAMES,open(out+'/parts.json','w'))
print(round(time.time()-t0,1),'s')
