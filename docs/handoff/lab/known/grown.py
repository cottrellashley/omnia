"""What grew where in the last 800,000 years, as one picture of numbers: grown.py -> grown/grown.png, grown/grown.json, /tmp/grown.jpg
The six sides of the globe lie side by side, 128 cells each way. Below each other: the kind with little ice, the kind in the cold, how much ice it takes to change, then the shares of fields, pasture and town on some dates, then warmth and rain."""
import numpy as np,cv2,json,os,sys,time,zlib
sys.path.insert(0,'/home/user/lab/globe'); from globe import F
t0=time.time(); N,K=128,4; os.makedirs('grown',exist_ok=True)
KINDS=[None,('stony desert',{'stony desert':1}),('sand sea',{'sand desert':1}),('half desert',{'stony desert':.5,'dry shrub':.5}),('tundra',{'tundra':1}),('cold steppe',{'cold steppe':1}),('grassland',{'grassland':1}),('tropical grassland',{'grassland':.7,'savanna':.3}),('savanna',{'savanna':1}),('dry shrub',{'dry shrub':1}),('warm woodland',{'dry shrub':.5,'evergreen wood':.5}),('parkland',{'grassland':.6,'broadleaf wood':.4}),('broadleaf wood',{'broadleaf wood':1}),('mixed wood',{'mixed wood':1}),('evergreen wood',{'evergreen wood':1}),('needle wood',{'needle wood':1}),('open needle wood',{'open needle wood':1}),('northern parkland',{'open needle wood':.5,'tundra':.5}),('larch wood',{'larch wood':1}),('birch wood',{'broadleaf wood':.7,'tundra':.3}),('dry tropical wood',{'dry tropical wood':1}),('rain forest',{'rain forest':1}),('swamp',{'swamp':1}),('high mountains',{'bare rock':.6,'ice sheet':.4}),('ice sheet',{'ice sheet':1})]
ID={k[0]:i for i,k in enumerate(KINDS) if k}
# The great seas of sand, from memory: longitude, latitude, and half of how far they reach each way.
SAND=[(50,20.5,5.5,2),(41,28.3,1.6,.8),(26,27.3,1.8,3),(7,31,3,1.7),(.5,30.7,2.2,.8),(-3,25,3.5,2),(-6,26.7,2.5,.8),(11.5,27.5,2.5,.8),(13,25,1.7,1.2),(22,27.5,1.5,1.5),(21.5,24.3,1.5,1),(13.5,19,3.5,2),(-8,20.5,4,2.3),(83,39,5.5,2),(102,40,1.5,.9),(104.5,38.3,.9,.8),(60,39.5,4.5,1.5),(63.5,42.3,3,1.8),(71,27,2.4,1.9),(65,30.3,1.5,.8),(59.5,30.5,.7,1),(137.3,-25,2,2),(124.5,-20.5,3.5,1.6),(129,-28.7,3.5,1.1),(15,-24.7,.5,1.6),(-114,32,.6,.4),(58.8,22,.5,.8)]
d=np.load('kinds-half.npz'); b=np.load('biomes.npz'); z=np.load('cold-when.npz'); names=[str(n) for n in b['names']]; use=[i for i,n in enumerate(names) if n.endswith('k')]; B=b['biome'][:,use]; cold=z['cold']; lon,lat=d['lon'],d['lat']; w=np.cos(np.radians(lat))
# Beside what grows there now: the one other kind, and the step, that tell most of the maps right.
now=B[:,0]; o=np.argsort(cold); x=cold[o]; T=B[:,o]; n,m=T.shape; same=np.cumsum(T==now[:,None],1); same=np.c_[np.zeros(n,int),same]; best=np.zeros(n)-1; other=np.zeros(n,np.uint8); at=np.zeros(n,int)
for k in range(1,22):
    c=np.cumsum(T==k,1); c=np.c_[np.zeros(n,int),c]; s=same+(c[:,-1:]-c); s[:,:3]=-1; s[:,-3:]=-1; q=s.max(1); better=(q>best)&(k!=now); best=np.where(better,q,best); other=np.where(better,k,other); at=np.where(better,s.argmax(1),at)
told=np.maximum((T>0).sum(1),1); gain=(best-same[:,-1])/told; ch=(gain>.04)&(now>0); edges=np.r_[0,(x[1:]+x[:-1])/2,x[-1]]; when=edges[at]
most=np.stack([(T==k).sum(1) for k in range(22)],1); most[:,0]=0; only=most.argmax(1); warm=np.where(now>0,now,0); ice=np.where(ch,other,np.where(now>0,now,only))
right=np.where(ch,best,same[:,-1])/told; k=now>0; print('told right',round(float((right*w)[k].sum()/w[k].sum()),3),'with nothing changed',round(float((same[:,-1]/told*w)[k].sum()/w[k].sum()),3),'of the land changes',round(float(w[ch].sum()/w[k].sum()),3),'steps',np.percentile(when[ch],(5,25,50,75,95)).round(2),round(time.time()-t0,1),flush=True)
def half(v,none=0): g=np.full((360,720),none,np.asarray(v).dtype); g[np.round((89.75-lat)*2).astype(int),np.round((lon+179.75)*2).astype(int)]=v; return g
def spread(g,k):
    """Fills what has no answer with the nearest that has one."""
    from scipy.ndimage import distance_transform_edt as e
    p=np.concatenate([g,g,g],1); q=np.concatenate([k,k,k],1); i=e(~q,return_indices=True,return_distances=False); return p[tuple(i)][:,720:1440]
gw,gi,gs=half(warm.astype(np.uint8)),half(ice.astype(np.uint8)),half(np.where(ch,when,9.).astype(np.float32),9.); hw=spread(gw,gw>0)
C=np.load('climate-half.npz'); cl={k:spread(C[k][j],np.isfinite(C[k][j])) for k in('coldest','warmest','rain') for j in(0,)}; clc={k:spread(C[k][1],np.isfinite(C[k][1])) for k in('coldest','warmest','rain')}
EC=np.load('eco.npz'); bio=EC['biome']; larch=np.isin(EC['eco'],[e[0] for e in json.load(open('eco.json')) if e[2]==6 and e[4]=='Palearctic' and any(q in e[1] for q in('East Siberian','Northeast Siberian','Trans-Baikal','Da Hinggan','Cherskii'))]).astype(np.uint8); print('larch',int(larch.sum()))
M=N*K; a=np.tan(((np.arange(M)+.5)/M-.5)*np.pi/2); r,t=np.meshgrid(a,-a); P=[]
for q,R,U in F: v=q+r[...,None]*R+t[...,None]*U; P.append((np.degrees(np.arctan2(v[...,1],v[...,0])),np.degrees(np.arctan2(v[...,2],np.hypot(v[...,0],v[...,1])))))
LO=np.concatenate([p[0] for p in P],1); LA=np.concatenate([p[1] for p in P],1)   # all sides side by side
def at_(g): h,w_=g.shape; return g[np.clip(((90-LA)/180*h).astype(int),0,h-1),np.clip(((LO+180)/360*w_).astype(int),0,w_-1)]
sand=np.zeros(LO.shape,bool); wider=sand.copy()
for a_,o_,p,q in SAND: e=((LO-a_)/p)**2+((LA-o_)/q)**2; sand|=e<1; wider|=e<1.5
E,HW,HC=at_(bio),at_(hw),at_(gi); cm,wm,rn=(at_(cl[k]) for k in('coldest','warmest','rain')); OUT=np.zeros(LO.shape,np.uint8)
def put(k,name): OUT[k]=ID[name]
tr=(np.abs(LA)>20)&(cm<13)
put(E==1,'rain forest'); put((E==1)&tr,'evergreen wood'); put(E==2,'dry tropical wood'); put(E==3,'mixed wood')
e=E==4; put(e,'broadleaf wood'); put(e&((HW==7)|(cm<-4)),'mixed wood'); put(e&((HW==9)|(cm>5.5)),'evergreen wood'); put(E==5,'needle wood')
e=E==6; put(e,'needle wood'); put(e&((HW==16)|(at_(larch)>0)),'larch wood'); put(e&(HW==15),'open needle wood'); put(e&np.isin(HW,(10,2,18)),'northern parkland'); put(e&(HW==17),'birch wood')
put(E==7,'savanna'); put((E==7)&(HW==6),'tropical grassland'); put(E==8,'grassland'); put((E==8)&(cm<-14),'cold steppe'); put(np.isin(E,(9,14)),'swamp'); put(E==10,'grassland'); put((E==10)&(wm<15),'cold steppe'); put((E==10)&np.isin(HW,(2,18)),'tundra'); put(E==11,'tundra'); put(E==12,'warm woodland')
e=E==13; put(e,'half desert'); put(e&(rn>300),'dry shrub'); put(e&(rn<130),'stony desert'); put(np.isin(E,(13,)+tuple([7]))&sand&(rn<250),'sand sea'); put(E==99,'high mountains'); put((E==99)&((LA<-60)|((LO>-75)&(LO<-10)&(LA>59.5))),'ice sheet'); put((E==6)&(at_(larch)>0)&(HW!=16),'larch wood')
H2=np.zeros(23,np.uint8)
for h,k in {1:'stony desert',2:'tundra',3:'rain forest',4:'dry tropical wood',5:'savanna',6:'tropical grassland',7:'mixed wood',8:'broadleaf wood',9:'evergreen wood',10:'northern parkland',11:'parkland',12:'warm woodland',13:'dry shrub',14:'needle wood',15:'open needle wood',16:'larch wood',17:'birch wood',18:'tundra',19:'cold steppe',20:'needle wood',21:'half desert'}.items(): H2[h]=ID[k]
S=np.where(at_(gs)>5,9.,np.clip(at_(gs),.57,.93)); COLD=H2[HC]; COLD[(COLD==ID['stony desert'])&wider]=ID['sand sea']; COLD=np.where((S>5)&(OUT>0),OUT,COLD); COLD=np.where((COLD==0)&(OUT>0),OUT,COLD); S=np.where(COLD==OUT,9,S)
def mode(q,skip=0):
    c=np.stack([(q==k).reshape(N,K,6*N,K).sum((1,3)) for k in range(25)],-1); c[...,skip]=0; return np.where(c.max(-1)>0,c.argmax(-1),0).astype(np.uint8)
warm_,cold_=mode(OUT),mode(COLD); s_=S.reshape(N,K,6*N,K).swapaxes(1,2).reshape(N,6*N,-1); pair=(COLD.reshape(N,K,6*N,K).swapaxes(1,2).reshape(N,6*N,-1)==cold_[...,None])&(s_<5); st=np.where(pair.any(-1),(s_*pair).sum(-1)/np.maximum(pair.sum(-1),1),9.); st=np.where((warm_==cold_)|(warm_==0),9.,st); step=np.where(st>5,255,np.clip(np.round(st*200),1,254)).astype(np.uint8)
print('kinds now, in parts of a hundred of the land:'); ca=(1/np.sqrt(1+np.tan(((np.arange(N)+.5)/N-.5)*np.pi/2)**2)); area=np.tile((ca[:,None]*ca[None])**1.5,(1,6)); lnd=warm_>0
print({KINDS[k][0]:round(float(100*area[warm_==k].sum()/area[lnd].sum()),1) for k in range(1,25)}); print('in the cold:'); c22=np.where(step<=200,cold_,np.where(warm_>0,warm_,cold_)); q=c22>0; print({KINDS[k][0]:round(float(100*area[c22==k].sum()/area[q].sum()),1) for k in range(1,25)})
# Fields, pasture and town, as shares of the dry land.
u=np.load('use.npz'); Y=u['years']; YEARS=[-8000,-5000,-3000,-1000,1,1000,1500,1700,1800,1850,1900,1950,2020]; land=cv2.resize(np.load('smooth.npz')['land'].astype(np.float32),(4320,2160),interpolation=cv2.INTER_AREA); mean=lambda g,k=K: at_(g).reshape(M//k,k,6*M//k,k).mean((1,3)); L=mean(land); STEPS=31
use_=[]
for name,file in(('field','cropland'),('pasture','pasture'),('town','urban_area')):
    for y in YEARS: s=np.where(L>.03,mean(u[file][int(np.abs(Y-y).argmin())])/np.maximum(L,.03),0).clip(0,1); use_.append(np.round((np.sqrt(s) if name=='town' else s)*STEPS).astype(np.uint8))
dry=((warm_>0)|(cold_>0)).reshape(N//2,2,3*N,2).any((1,3)); clim=[]
for k in('coldest','warmest','rain'):
    for g in(cl,clc):
        v=mean(g[k],2*K); v=np.round(v+100) if k!='rain' else np.round(np.sqrt(np.maximum(v,0)*8)/2)*2; clim.append(np.where(dry,np.clip(v,1,255),0).astype(np.uint8))
def weigh(n,rows): A=np.concatenate(rows,0); cv2.imwrite(f'grown/{n}.png',A,[cv2.IMWRITE_PNG_COMPRESSION,9]); print(n,A.shape,'png',round(os.path.getsize(f'grown/{n}.png')/1e3,1),'KB, deflated as it is',round(len(zlib.compress(A.tobytes(),9))/1e3,1))
# Where it was green before the desert came, and until when: 50 years a number from 10,000 BC on.
Q=np.load('dates.npz'); wet=at_(Q['gw'].astype(np.float32)); dr=at_(Q['dries']); green=(wet>.4)&np.isin(OUT,[ID[k] for k in('stony desert','sand sea','half desert','dry shrub','savanna','tropical grassland')]); BE=np.zeros(OUT.shape,np.uint8); BE[green]=ID['tropical grassland']; BE[green&(LA<20.5)]=ID['savanna']; BE[green&(LA>28)]=ID['dry shrub']; BE[BE==OUT]=0
before=mode(BE); share=(BE>0).reshape(N,K,6*N,K).mean((1,3)); before[share<.5]=0; n_=np.where(before>0,np.clip(np.round((mean(np.where(BE>0,dr,0))/np.maximum(share,.01)+10000)/50),1,240),0).astype(np.uint8); before[n_==0]=0; print('green before',int((before>0).sum()),'until',np.percentile(n_[n_>0].astype(float)*50-10000,(1,50,99)))
# From how much ice on it lies under the ice, in the picture's own measure turned into this one.
o_=np.concatenate(list(np.fromfile('times0.bin',np.uint8).reshape(6,N,N,4)[...,3]),1); h_=np.interp(1-o_/255,(0,.03,.217,.424,.457,1),(0,.1,.4,.72,.765,1)); under=np.where(o_>8,np.clip(np.round(h_*200),1,254),255).astype(np.uint8); under[warm_==ID['ice sheet']]=0
weigh('kinds',[warm_,before,n_,cold_,step,under]); weigh('use',use_); weigh('climate',clim); print(round(time.time()-t0,1))
json.dump({'years':YEARS,'kinds':[k and {'name':k[0],'ground':k[1]} for k in KINDS],'steps':STEPS},open('grown/grown.json','w')); np.savez('grown/rows.npz',kinds=np.stack([warm_,before,n_,cold_,step,under]),use=np.stack(use_),climate=np.stack(clim))
# A flat map to look at.
PAL=np.array([(60,90,120),(176,160,132),(230,200,120),(190,170,120),(150,160,150),(180,178,130),(170,185,95),(190,190,90),(200,180,80),(170,150,90),(150,150,70),(140,170,80),(90,150,60),(70,130,70),(50,120,80),(40,90,70),(80,120,95),(120,140,120),(90,140,110),(120,160,90),(120,140,50),(20,100,40),(60,130,130),(130,130,135),(235,242,248)],np.uint8)
W=900; h=W//2; lo,la=np.meshgrid((np.arange(W)+.5)/W*360-180,90-(np.arange(h)+.5)/h*180); a,b_=np.radians(lo),np.radians(la); v=np.stack([np.cos(b_)*np.cos(a),np.cos(b_)*np.sin(a),np.sin(b_)],-1); f=np.stack([v@F[i][0] for i in range(6)],-1).argmax(-1); X=np.zeros((h,W),int); Yy=X.copy()
for i in range(6): k=f==i; q=v[k]; e=q@F[i][0]; X[k]=i*N+np.clip(((np.arctan2(q@F[i][1],e)/(np.pi/2)+.5)*N).astype(int),0,N-1); Yy[k]=np.clip(((.5-np.arctan2(q@F[i][2],e)/(np.pi/2))*N).astype(int),0,N-1)
g=lambda q: q[Yy,X]; grey=lambda q: np.repeat((g(q).astype(float)/STEPS*215+40).astype(np.uint8)[...,None],3,2)*np.where(g(warm_)[...,None]>0,1,.3)
st=cv2.applyColorMap(g(step),cv2.COLORMAP_VIRIDIS)[...,::-1].copy(); st[g(step)==255]=(200,200,200); st[(g(warm_)==0)&(g(cold_)==0)]=(60,90,120)
ub=cv2.applyColorMap(g(under),cv2.COLORMAP_VIRIDIS)[...,::-1].copy(); ub[g(under)==255]=(200,200,200); ub[g(under)==0]=(255,255,255); sah=PAL[np.where(g(before)>0,g(before),0)]; im=np.vstack([np.hstack([PAL[g(warm_)],PAL[np.where(g(under)<=200,24,g(cold_))]]),np.hstack([sah,ub]),np.hstack([st,grey(use_[4])]),np.hstack([grey(use_[7]),grey(use_[12])])]); cv2.imwrite('/tmp/grown.jpg',im[...,::-1].astype(np.uint8),[1,88])
