import sys,os,heapq,time
if len(sys.argv)>2 and sys.argv[2]: sys.path.insert(0,sys.argv[1])
import numpy as np,matplotlib
from scipy.ndimage import zoom
f=os.path.join(matplotlib.get_data_path(),'sample_data','jacksboro_fault_dem.npz');d=np.load(f);z=d['elevation'].astype(float);lat=float(d['ymin']);dx=float(d['dx'])*111200*np.cos(np.radians(lat));dy=float(d['dy'])*111200
print('real height map: Jacksboro fault, Tennessee, %dx%d cells, %.0f x %.0f m, heights %.0f to %.0f m, spread %.0f m'%(z.shape+(dx,dy,z.min(),z.max(),z.std())))
sl=lambda a:np.hypot(np.gradient(a,dy,axis=0),np.gradient(a,dx,axis=1)).mean()
rng=np.random.default_rng(3)
for k in (4,8,16,32):
    ny,nx=[n//k*k for n in z.shape];t=z[:ny,:nx];c=t.reshape(ny//k,k,nx//k,k).mean((1,3));u=zoom(c,k,order=3,mode='nearest',grid_mode=True);r=t-u
    ph=np.angle(np.fft.fft2(rng.normal(size=r.shape)));e=np.real(np.fft.ifft2(np.abs(np.fft.fft2(r))*np.exp(1j*ph)));w=u+e
    print('  from %4.0f m cells (1/%4d of the numbers): smooth fill error %.1f m RMS, slope kept %.0f%%; with made-up detail of the RIGHT statistics: error %.1f m, slope %.0f%%'%(k*(dx+dy)/2,k*k,np.sqrt((r**2).mean()),100*sl(u)/sl(t),np.sqrt(((w-t)**2).mean()),100*sl(w)/sl(t)))
# stream power, steady state: height above the outlet = one number * chi
ny,nx=z.shape;zf=np.full(z.shape,np.inf);seen=np.zeros(z.shape,bool);h=[]
for i in range(ny):
    for j in range(nx):
        if i in(0,ny-1) or j in(0,nx-1): zf[i,j]=z[i,j];seen[i,j]=True;heapq.heappush(h,(z[i,j],i,j))
nb=[(a,b,np.hypot(a*dy,b*dx)) for a in(-1,0,1) for b in(-1,0,1) if a or b]
while h:
    q,i,j=heapq.heappop(h)
    for a,b,s in nb:
        y,x=i+a,j+b
        if 0<=y<ny and 0<=x<nx and not seen[y,x]: seen[y,x]=True;zf[y,x]=max(z[y,x],q+1e-4*s);heapq.heappush(h,(zf[y,x],y,x))
R=-np.ones(ny*nx,int);S=np.zeros(ny*nx)
for i in range(1,ny-1):
    for j in range(1,nx-1):
        best=0
        for a,b,s in nb:
            g=(zf[i,j]-zf[i+a,j+b])/s
            if g>best: best=g;R[i*nx+j]=(i+a)*nx+j+b;S[i*nx+j]=s
o=np.argsort(-zf.ravel(),kind='stable');A=np.full(ny*nx,dx*dy)
for i in o:
    if R[i]>=0: A[R[i]]+=A[i]
Z=z.ravel()
for name,mask in (('all cells',A>0),('streams draining over 0.5 km2',A>5e5)):
    bestr=None
    for th in np.arange(.2,.71,.05):
        X=np.zeros(ny*nx);O=np.arange(ny*nx);t0=time.time()
        for i in o[::-1]:
            if R[i]>=0: X[i]=X[R[i]]+S[i]*A[i]**-th;O[i]=O[R[i]]
        k=mask&(R>=0);y=(Z-Z[O])[k];ks=(X[k]@y)/(X[k]@X[k]);e=np.sqrt(((ks*X[k]-y)**2).mean())
        if bestr is None or e<bestr[0]: bestr=(e,th,ks,np.sqrt((y**2).mean()),y.std(),1-e*e/y.var())
    print('  stream power law, real rivers given, ONE number for the whole map, %s: height error %.0f m RMS; heights above the outlet %.0f m RMS, spread %.0f m; share of the variance explained %.2f; m/n = %.2f'%(name,bestr[0],bestr[3],bestr[4],bestr[5],bestr[1]))
