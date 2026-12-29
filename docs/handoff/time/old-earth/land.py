exec(open('/home/user/scratch/drift/prev.py').read())
import contourpy, pickle, time
from scipy import ndimage
t0=time.time()
G=grouped(0.5)
group_of={int(use[i]):a for a,(j,g) in enumerate(G) for i in g}
# 1. Which piece of crust each spot of today's globe belongs to, every tenth of a degree.
W,H=3600,1800
im=Image.new('I',(W,H),0); dr=ImageDraw.Draw(im)
def draw(dr,r,fill,W,H):
    r=np.asarray(r,float); lon=np.degrees(np.unwrap(np.radians(r[:,0]))); lat=r[:,1]
    pts=list(zip(lon,lat))
    if abs(lon[-1]+((r[0,0]-r[-1,0]+180)%360-180)-lon[0])>180:       # goes round a pole
        pole=-90 if lat.mean()<0 else 90; pts=pts+[(pts[0][0]+np.sign(lon[-1]-lon[0])*360,lat[0]),(pts[0][0]+np.sign(lon[-1]-lon[0])*360,pole),(lon[0],pole)]
    for off in (-720,-360,0,360,720):
        q=[((x+off+180)*W/360,(90-y)*H/180) for x,y in pts]
        if max(a for a,_ in q)<0 or min(a for a,_ in q)>W: continue
        dr.polygon(q,fill=fill)
kinds=[('continent',),('coast',)]
for kind in ('continent','coast'):
    ks=[k for k,s in enumerate(S) if s['kind']==kind]
    for k in sorted(ks,key=lambda k:-A[k]): draw(dr,R[k],k+1,W,H)
label=np.array(im)
tri=np.concatenate([label,label,label],1)
idx=ndimage.distance_transform_edt(tri==0,return_distances=False,return_indices=True)
near=tri[idx[0],idx[1]][:,W:2*W]-1
g_of=np.array([group_of[s['plate']] for s in S]); f_of=np.array([s['from']/1e6 for s in S])
GR=g_of[near]; FR=f_of[near]
# 2. Today's land.
ne=json.load(open('/home/user/omnia/apps/look/globe/earth.json'))
W2,H2=7200,3600
im=Image.new('1',(W2,H2),0); dr=ImageDraw.Draw(im)
def pts(flat): return [(flat[i]/100,flat[i+1]/100) for i in range(0,len(flat),2)]
for o in ne['coasts']: draw(dr,pts(o),1,W2,H2)
LAND=np.array(im)
print('land',round((LAND*np.cos(np.radians(90-(np.arange(H2)+.5)*180/H2))[:,None]).sum()*(np.pi*2/W2)*(np.pi/H2)*6371**2/1e6,1),'Mkm2', time.time()-t0)
pickle.dump(dict(G=[(int(j),[int(i) for i in g]) for j,g in G]),open('/home/user/scratch/drift/G.pkl','wb'))
np.savez_compressed('/home/user/scratch/drift/raster.npz',GR=GR.astype(np.int16),FR=FR.astype(np.float32),LAND=LAND)
a=np.cos(np.radians(90-(np.arange(H)+.5)*180/H))[:,None]*(np.pi*2/W)*(np.pi/H)*6371**2/1e6
L1=LAND[::2,::2]
for lo,hi in [(3600,9999),(2600,3599),(1800,2599),(1300,1799),(1000,1299),(700,999),(560,699),(440,559),(360,439),(240,359),(100,239),(0,99)]:
    print(lo,hi,'%.1f'%((L1&(FR>=lo)&(FR<=hi))*a).sum())
