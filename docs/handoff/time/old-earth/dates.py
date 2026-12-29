exec(open('/home/user/scratch/drift/prev.py').read())
G=grouped(0.5); J=[j for j,_ in G]
last=np.array([min(1800,frm[g].max()/1e6) for _,g in G])
land=np.array([wt[g].sum() for _,g in G])
q=QQ[J]                      # group, time, 4
m=len(Ma)
def slerps(a,b,t):           # a,b: (g,4); t: (n,) -> (g,n,4)
    d=(a*b).sum(-1); b=np.where(d[:,None]<0,-b,b); d=np.clip(np.abs(d),0,1); h=np.arccos(d)[:,None]
    s=np.sin(h); near=h<1e-6
    w0=np.where(near,1-t[None],np.sin((1-t[None])*h)/np.where(near,1,s)); w1=np.where(near,t[None],np.sin(t[None]*h)/np.where(near,1,s))
    return w0[...,None]*a[:,None]+w1[...,None]*b[:,None]
base=np.interp(Ma,[0,60,150,300,600,1000,1800],[.4,.8,1.2,1.5,2,3,4])
def err(i,j):                # the most that any piece strays between two dates, in tolerances
    if j-i<2: return 0
    t=(Ma[i+1:j]-Ma[i])/(Ma[j]-Ma[i]); s=slerps(q[:,i],q[:,j],t)
    e=np.degrees(2*np.arccos(np.clip(np.abs((s*q[:,i+1:j]).sum(-1)),0,1)))/base[i+1:j]
    e=np.where(Ma[None,i+1:j]<=last[:,None],e,0)
    lenient=1/np.minimum(1,np.sqrt(land/2.0)+0.4)       # small pieces may stray further
    return (e/lenient[:,None]).max()
M=np.full((m,m),np.inf)
for i in range(m):
    for j in range(i+1,min(m,i+25)): M[i,j]=err(i,j)
np.save('/home/user/scratch/drift/M.npy',M)
for k in (1,1.5,2,2.5,3,4):
    best=[0]+[10**6]*(m-1); frm_=[0]*m
    for j in range(1,m):
        for i in range(max(0,j-24),j):
            if M[i,j]<=k and best[i]+1<best[j]: best[j]=best[i]+1; frm_[j]=i
    path=[m-1]
    while path[-1]: path.append(frm_[path[-1]])
    path=path[::-1]
    print(k,len(path),'dates; turns in all',sum((Ma[path]<=l).sum()+1 for l in last),[int(Ma[p]) for p in path])
