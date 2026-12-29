"""Which kinds of ground lay where in the last 800,000 years, as maps of the world: known.py -> known/{kinds,uses,climate}.png, known/known.json, /tmp/known.jpg
Rows run from the north to the south, each from 180 degrees west to the east. In kinds.png lie six maps below each other: the kind with little ice, the kind before that, until when that was
(50 years a number from 10,000 BC on), the kind in the cold, from how much ice on, and from how much ice on the place lies under the ice (200 for all of it, 255 for never)."""
import numpy as np,cv2,json,os,time,zlib,sys
from scipy.ndimage import map_coordinates
t0=time.time(); os.makedirs('known',exist_ok=True); src=open('grown.py').read().split('\n')
W,H,K=720,360,4                                     # cells of half a degree, each looked at in 4 x 4 spots
exec(src[5]); exec(src[6]); exec(src[8])            # KINDS, ID, SAND: one list for both makers
KINDS=KINDS+[('polar desert',{'tundra':.5,'stony desert':.5})]; ID={k[0]:i for i,k in enumerate(KINDS) if k}
d=np.load('kinds-half.npz'); b=np.load('biomes.npz'); z=np.load('cold-when.npz')
start=next(i for i,l in enumerate(src) if l.startswith('d=np.load')); stop=next(i for i,l in enumerate(src) if l.startswith('M=N*K')); N=128
exec('\n'.join(src[start:stop]))                    # the two kinds of each cell and the step between them; half() and spread(); climate; ecoregions
LO,LA=np.meshgrid((np.arange(W*K)+.5)/(W*K)*360-180,90-(np.arange(H*K)+.5)/(H*K)*180)
def at_(g): h,w_=g.shape; return g[np.clip(((90-LA)/180*h).astype(int),0,h-1),np.clip(((LO+180)/360*w_).astype(int),0,w_-1)]
def cells(q,k=K): h,w_=q.shape; return q.reshape(h//k,k,w_//k,k)
a0=next(i for i,l in enumerate(src) if l.startswith('sand=np.zeros')); a1=next(i for i,l in enumerate(src) if l.startswith('def mode')); exec('\n'.join(src[a0:a1]))   # OUT, COLD, S for each spot
COLD[(COLD==ID['stony desert'])&(OUT!=COLD)&(at_(clc['warmest'])<12)]=ID['polar desert']
HM=np.load('heights.npy',mmap_mode='r'); HS=cv2.resize(np.asarray(HM,np.float32),(4096,4096),interpolation=cv2.INTER_AREA); my=lambda la: np.clip((1-np.log(np.tan(np.pi/4+np.radians(np.clip(la,-85,85))/2))/np.pi)/2*4096,0,4095).astype(int); high=np.maximum(HS[my(LA),np.clip(((LO+180)/360*4096).astype(int),0,4095)],0)
mean_h=np.repeat(np.repeat(cells(high).mean((1,3)),K,0),K,1); lower=.0065*(high-mean_h); TW,TC=at_(cl['warmest'])-lower,at_(clc['warmest'])-lower
FOREST=[ID[k] for k in('mixed wood','broadleaf wood','evergreen wood','needle wood','open needle wood','larch wood','northern parkland','birch wood','warm woodland','rain forest','dry tropical wood','parkland')]
def by_height(q,t,wet):
    q=q.copy(); real=high>900; q[real&(t<9.5)&np.isin(q,FOREST)]=ID['tundra']; q[real&(t<2.5)&(q>0)&(q!=ID['ice sheet'])]=ID['high mountains']; return q
OUT=by_height(OUT,TW,0); COLD=np.where(COLD>0,by_height(COLD,TC,0),COLD)
# Birch, and not needle trees, grows in Iceland, on the mountains of Norway and in the north of the Kuriles.
OUT[np.isin(at_(EC['eco']),(711,780,713))&(OUT!=ID['high mountains'])]=ID['birch wood']
print('high mountains, parts of a hundred of the spots of land: now',round(float(100*(OUT==ID['high mountains']).sum()/(OUT>0).sum()),2),'in the cold',round(float(100*(COLD==ID['high mountains']).sum()/(COLD>0).sum()),2))
# Where people farm a desert, the ground is no stony one.
u=np.load('use.npz'); Y=u['years']; farm=at_(np.maximum.reduce([u['cropland'][i] for i in(8,12,16,20,24,26)]).astype(np.float32)); BARREN=[ID[k] for k in('stony desert','sand sea','half desert')]
wet_=(farm>.12)&np.isin(OUT,BARREN); OUT[wet_]=ID['dry shrub']; print('spots of desert that are farmed',int(wet_.sum()))
# North of 40 degrees, from Portugal to Alaska, pollen of 21,000 years ago tells of herbs everywhere, where the model of plants puts woods (Binney and others 2017). Grass where it is not too cold and wet, else tundra.
WOODS=[ID[k] for k in('mixed wood','broadleaf wood','evergreen wood','needle wood','open needle wood','larch wood','northern parkland','birch wood','parkland','warm woodland')]
herbs=(LA>40)&((LO>-11)|(LO<-141)); rc,wc=at_(clc['rain']),TC; low=np.isin(COLD,WOODS)&herbs
COLD[low]=ID['cold steppe']; COLD[low&(wc<10)]=ID['tundra']; S[low&(S>5)]=.72      # what never changed in the model goes over as late as most of its neighbours
SAME=(COLD==OUT); S[SAME]=9; wa=np.cos(np.radians(LA)); print('woods of the model that pollen does not know, share of that land without its ice',round(float((wa*low).sum()/(wa*(herbs&(COLD>0)&(COLD!=ID['ice sheet'])&~((at_(half(d['ice22'].astype(np.uint8)))==0)&(OUT>0)))).sum()),2),'spots',int(low.sum()),'of them steppe',int((low&(wc>=10)).sum()))
def mode(q): c=np.stack([cells(q==k).sum((1,3)) for k in range(len(KINDS))],-1); c[...,0]=0; return np.where(c.max(-1)>0,c.argmax(-1),0).astype(np.uint8)
warm,cold_=mode(OUT),mode(COLD); s_=cells(S).swapaxes(1,2).reshape(H,W,-1); pair=(cells(COLD).swapaxes(1,2).reshape(H,W,-1)==cold_[...,None])&(s_<5)
good=cells(np.isin(OUT,[ID['dry shrub'],ID['swamp']])).mean((1,3)); bare=np.isin(warm,[ID['stony desert'],ID['sand sea']])&(good>.2); warm[bare]=ID['half desert']; print('cells of desert with a green part',int(bare.sum())); st=np.where(pair.any(-1),(s_*pair).sum(-1)/np.maximum(pair.sum(-1),1),9.); st=np.where((warm==cold_)|(warm==0),9.,st); step=np.where(st>5,255,np.clip(np.round(st*50)*4,4,252)).astype(np.uint8)
# Where it was green before the desert came, and until when.
q0=next(i for i,l in enumerate(src) if l.startswith('Q=np.load')); exec(src[q0]); before=mode(BE); share=cells(BE>0).mean((1,3)); before[share<.5]=0
n_=np.where(before>0,np.clip(np.round((cells(np.where(BE>0,dr,0)).mean((1,3))/np.maximum(share,.01)+10000)/50),1,240),0).astype(np.uint8); before[n_==0]=0
# From how much ice on it lies under the ice: what the globe's own picture says, in this measure.
from globe import F
la,lo=np.radians(90-(np.arange(H)+.5)/2),np.radians((np.arange(W)+.5)/2-180); lo,la=np.meshgrid(lo,la); v=np.stack([np.cos(la)*np.cos(lo),np.cos(la)*np.sin(lo),np.sin(la)],-1)
T=np.fromfile('times0.bin',np.uint8).reshape(6,128,128,4)[...,3]; f=np.stack([v@F[i][0] for i in range(6)],-1).argmax(-1); o_=np.zeros((H,W))
for i in range(6):
    k=f==i; q=v[k]; e=q@F[i][0]; x=(np.arctan2(q@F[i][1],e)/(np.pi/2)+.5)*128-.5; y=(.5-np.arctan2(q@F[i][2],e)/(np.pi/2))*128-.5
    o_[k]=map_coordinates(T[i].astype(np.float32),[y,x],order=1,mode='nearest')
under=np.where(o_>8,np.clip(np.round(np.interp(1-o_/255,(0,.03,.217,.424,.457,1),(0,.1,.4,.72,.765,1))*200),1,254),255).astype(np.uint8); under=np.where(under<255,np.clip(np.round(under/8)*8,8,248),255).astype(np.uint8)
names_=[str(n) for n in b['names']]; lat_,lon_=b['lat'],b['lon']; free=np.zeros((H,W),np.uint8); free[np.round((89.75-lat_)*2).astype(int),np.round((lon_+179.75)*2).astype(int)]=((b['biome'][:,[names_.index(n) for n in('018k','020k','022k','024k')]]>0).sum(1)>=3)
free=cv2.erode(free,np.ones((3,3),np.uint8))>0; print('ice that no plant map knows, cells',int((free&(under<255)&(warm!=ID['high mountains'])).sum())); peaks=cells(high).max((1,3)); cold_t=cells(TC).min((1,3)); mt=free&(o_>25)&(peaks>1200)&(cold_t<4)&np.isin(cold_,[ID[k] for k in('polar desert','tundra','stony desert','cold steppe')])&(warm!=ID['high mountains']); cold_=np.where(mt,ID['high mountains'],cold_).astype(np.uint8); step=np.where(mt&(warm>0),np.minimum(step,np.clip(np.round(under/4)*4,4,252)),step).astype(np.uint8); print('cells with glaciers of the mountains in the cold',int(mt.sum()))
under[free&(warm!=ID['high mountains'])]=255; under[warm==ID['ice sheet']]=0
YEARS=[-10000,-8000,-5000,-3000,-1000,1,1000,1500,1700,1800,1850,1900,1950,2020]; STEPS=31
# Egypt: HYDE has a seventh of the fields that its temples and its tax books tell of, so their sums stand for it (EGYPT, millions of hectares), laid over the old land of the Nile as its natural region gives it.
EGYPT={-5000:.02,-3000:.45,-1000:1.2,1:2.4,1000:1.6,1500:1.5,1700:1.3,1800:1.3,1850:1.75,1900:2.1,1950:2.45}; ey,ex=np.nonzero(EC['eco']==744); ha=(111.32/12)**2*np.cos(np.radians(90-(ey+.5)/12))*100/1e6; old_land=float(ha.sum())
big=cv2.resize(np.load('smooth.npz')['land'].astype(np.float32),(4320,2160),interpolation=cv2.INTER_AREA); down=lambda g: cv2.resize(np.asarray(g,np.float32),(360,180),interpolation=cv2.INTER_AREA); L=down(big); uses=[]
# How much of a cell can be put to a use at all: its land without what is barren.
NOT_ON=('stony desert','sand desert','bare rock','ice sheet'); open_=np.array([1-sum(v for g,v in k[1].items() if g in NOT_ON) if k else 0 for k in KINDS],np.float32); half_l=cv2.resize(big,(W,H),interpolation=cv2.INTER_AREA); fit=down(open_[warm]*half_l*(warm>0))
def round_the_coast(m,k,times=2):
    """What lies beside the sea holds on over the next cells of it, so that no coast is told too little."""
    m,k=m.copy(),k.copy()
    for _ in range(times):
        a,b_=np.zeros(m.shape),np.zeros(m.shape)
        for dy,dx in((0,1),(0,-1),(1,0),(-1,0)): q=np.roll(np.where(k,m,0.),(dy,dx),(0,1)); r=np.roll(k,(dy,dx),(0,1)); a+=q; b_+=r
        n_=~k&(b_>0); m[n_]=(a/np.maximum(b_,1))[n_]; k|=n_
    return m
for file in('cropland','pasture','urban_area'):
    lost=[]
    for y in YEARS:
        g=np.asarray(u[file][int(np.abs(Y-y).argmin())],np.float32)
        if file=='cropland' and y in EGYPT: g=g.copy(); g[ey,ex]=np.minimum(.95,EGYPT[y]/old_land)
        a=down(g); s=np.where(fit>.02,a/np.maximum(fit,.02),0); lost.append(float((np.maximum(a-np.minimum(s,1)*fit,0)*np.cos(np.radians(90-(np.arange(180)+.5)))[:,None]).sum()/max(1e-9,(a*np.cos(np.radians(90-(np.arange(180)+.5)))[:,None]).sum())))
        s=np.zeros(L.shape) if y==-10000 else round_the_coast(s.clip(0,1),fit>.02); uses.append(np.round(np.sqrt(s)*STEPS).astype(np.uint8))
    print(file,'that finds no place, in a hundred',[round(100*v,1) for v in lost])
dry=cv2.resize(((warm>0)|(cold_>0)).astype(np.float32),(180,90),interpolation=cv2.INTER_AREA)>0; clim=[]
for k in('coldest','warmest','rain'):
    for g in(cl,clc): m=cv2.resize(g[k].astype(np.float32),(180,90),interpolation=cv2.INTER_AREA); m=np.round(m+100) if k!='rain' else np.round(np.sqrt(np.maximum(m,0)*8)/2)*2; clim.append(np.where(dry,np.clip(m,1,255),0).astype(np.uint8))
left=lambda A: np.concatenate([A[:,:1],np.diff(A.astype(np.int16),axis=1).astype(np.uint8)],1); D=lambda x: len(zlib.compress(x.tobytes(),8))/1e3
def write(n,maps):
    A=np.concatenate(maps,0); cv2.imwrite(f'known/{n}.png',A,[cv2.IMWRITE_PNG_COMPRESSION,9]); t=np.concatenate([maps[0]]+[b_-a_ for a_,b_ in zip(maps,maps[1:])],0)
    print(n,A.shape,'png',round(os.path.getsize(f'known/{n}.png')/1e3,1),'KB; packed: plain',round(D(A),1),'by the left',round(D(left(A)),1),'by the map before',round(D(t),1),'both',round(D(left(t)),1))
write('kinds',[warm,before,n_,cold_,step,under]); write('uses',uses); write('climate',clim)
for n,m in zip(('warm','before','until','cold','step','under'),(warm,before,n_,cold_,step,under)): print(n,round(D(m),1),end='  ')
np.savez('known/maps.npz',kinds=np.stack([warm,before,n_,cold_,step,under]),uses=np.stack(uses),climate=np.stack(clim)); print(round(time.time()-t0,1),'s')
json.dump({'years':YEARS,'kinds':[k and {'name':k[0],'ground':k[1]} for k in KINDS],'steps':STEPS},open('known/known.json','w'))
PAL=np.array(eval(next(l for l in src if l.startswith('PAL='))[4:].replace(',np.uint8)','').replace('np.array(','')),np.uint8); PAL=np.r_[PAL,[[168,164,150]]].astype(np.uint8); up=lambda m: cv2.resize(m,(900,450),interpolation=cv2.INTER_NEAREST)
grey=lambda m: np.repeat((up(m).astype(float)/STEPS*215+40).astype(np.uint8)[...,None],3,2); ice=np.where(under<=200,24,cold_); im=np.vstack([np.hstack([PAL[up(warm)],PAL[up(ice)]]),np.hstack([grey(uses[14+6]),grey(uses[13])])]); cv2.imwrite('/tmp/known.jpg',im[...,::-1],[1,88])
