exec(open('/home/user/scratch/drift/cluster.py').read())
import shapely
from shapely.geometry import Polygon, MultiPolygon, Point
from shapely.ops import unary_union
from shapely import affinity
z=np.load('/home/user/scratch/drift/stray.npz'); use,wt,wc,frm,cent=z['use'],z['wt'],z['wc'],z['frm'],z['cent']
D=np.load('/home/user/scratch/drift/D.npy'); n=len(use); Ma=T/1e6
def tolerance(k): return np.interp(Ma,[0,60,150,300,600,1000,1800],[.8,1.5,2.5,4,8,12,15])*k
ok=(T[None,:]<=np.minimum(frm,1.8e9)[:,None])
rel=np.where(ok[:,None,:],D/tolerance(1.5)[None,None,:],0).max(-1)/np.minimum(1+0.25/np.sqrt(np.maximum(wt+wc,1e-3)),4)[:,None]
def grouped(least):
    left=set(range(n)); groups=[]
    while left:
        L=np.array(sorted(left)); good=rel[np.ix_(L,L)]<=1
        gain=(good*(wt+wc)[L][:,None]).sum(0); j=L[gain.argmax()]
        g=[i for i in L if rel[i,j]<=1]; groups.append((j,g)); left-=set(g)
    # what carries little land goes with the one that it strays least from in the last 400 million years
    big=[(j,list(g)) for j,g in groups if wt[g].sum()>=least or wc[g].sum()>=3*least]
    small=[i for j,g in groups if not (wt[g].sum()>=least or wc[g].sum()>=3*least) for i in g]
    anchors=np.array([j for j,_ in big])
    late=(Ma<=1800)
    for i in small:
        w=np.where(ok[i]&late,1/tolerance(1),0)
        score=(D[i][anchors]*w).max(-1); a=score.argmin(); big[a][1].append(i)
    return big
