import sys; sys.path.insert(0,'/home/user/scratch/drift')
from load import *
T=np.array([0]+list(range(5,1801,5)))*1e6
S=[s for s in d['shapes']]
R=[ring(s) for s in S]
A=np.array([abs(area(r))*6371**2/1e6 for r in R])
def cen(ll):
    v=xyz(ll).mean(0); return v/np.linalg.norm(v)
C=np.array([cen(r) for r in R])
ids=sorted(set(s['plate'] for s in S))
def qm(a,b):
    ax,ay,az,aw=a.T; bx,by,bz,bw=b.T
    return np.stack([aw*bx+ax*bw+ay*bz-az*by, aw*by-ax*bz+ay*bw+az*bx, aw*bz+ax*by-ay*bx+az*bw, aw*bw-ax*bx-ay*by-az*bz],-1)
def rot(q,v):
    u=q[...,:3]; w=q[...,3:]
    t=2*np.cross(u,v); return v+w*t+np.cross(u,t)
Q={i:np.array([quat(plates[i],t) for t in T]) for i in ids}
for i in ids: Q[i]/=np.linalg.norm(Q[i],axis=1,keepdims=True)
