"""The place of New York as it was in 1624, on cells of 10 m: spot1624.py <out>."""
import json,sys,os,numpy as np,shapely,cv2
from scipy import ndimage as nd
R=json.load(open('answer12/region.json')); f=R['fine']; D=json.load(open('facts10/drawn.json'))
g=json.load(open('/home/user/lab/recipes/five-years-7/ground.json')); g=g if isinstance(g,dict) else g[0]; H=np.array(g['heights']['rows'],float); A=g['heights']['apart']; n=H.shape[0]; half=(n-1)/2*A
wide,high,step,x0,y0=f['wide'],f['high'],f['step'],f['west'],f['south']
made=np.fromfile('answer12/made.f32','<f4').reshape(high,wide); wet=np.fromfile('answer12/wet.u8','u1').reshape(high,wide)
C=10.; L=8000.; g1=np.arange(-L,L,C)+C/2; X,Y=np.meshgrid(g1,g1); i=((X-x0)/step).astype(int); j=((Y-y0)/step).astype(int)
m=made[j,i]; w=(wet[j,i]==1)|(m>1624)
def height(south): return nd.map_coordinates(H,[(Y+half)/A if south else (half-Y)/A,(X+half)/A],order=1)
hs=[height(True),height(False)]; h=min(hs,key=lambda q:q[wet[j,i]==1].mean()); print('mean height on water',[round(float(q[wet[j,i]==1].mean()),2) for q in hs])
def inside(shapes):
    o=np.zeros(X.shape,bool)
    for out,holes in shapes:
        p=shapely.make_valid(shapely.Polygon(out,holes)); b=p.bounds
        if b[2]<-L or b[0]>L or b[3]<-L or b[1]>L: continue
        a,c=max(0,int((b[0]+L)/C)),min(len(g1),int((b[2]+L)/C)+2); d,e=max(0,int((b[1]+L)/C)),min(len(g1),int((b[3]+L)/C)+2); o[d:e,a:c]|=shapely.contains_xy(p,X[d:e,a:c],Y[d:e,a:c])
    return o
pond=inside([(p['ring'],[]) for p in D['ponds']]); marsh=inside([(q['rings'][0],q['rings'][1:]) for q in D['marshes']])&~w
marsh|=(h<1.4)&~w&(m==0)&~pond   # low land that nobody made: the same rule as in the recipe
np.savez_compressed(sys.argv[1],x=g1.astype('f4'),y=g1.astype('f4'),water=w,pond=pond,marsh=marsh,height=h.astype('f4'),made=np.where(m>1624,m,0).astype('f4'))
v=np.zeros((*w.shape,3),np.uint8)+np.array([70,120,90],np.uint8); v[marsh]=(110,170,150); v[w]=(140,100,60); v[pond]=(170,130,70); cv2.imwrite('/tmp/ny1624.jpg',cv2.resize(v[::-1],(800,800),interpolation=cv2.INTER_AREA))
print(os.path.getsize(sys.argv[1])/1e6,'MB water',w.mean().round(3),'marsh',marsh.mean().round(3),'pond',pond.mean().round(5))
