exec(open('/home/user/scratch/drift/prev.py').read())
# How few dates tell the way of each group's plate within a tolerance, by Douglas and Peucker on the lies.
G=grouped(0.5)
def slerp(a,b,t):
    if a@b<0: b=-b
    c=min(1,float(a@b)); h=np.arccos(c)
    return a if h<1e-9 else (np.sin((1-t)*h)*a+np.sin(t*h)*b)/np.sin(h)
def apart(a,b): return np.degrees(2*np.arccos(min(1,abs(float(a@b)))))
def keep(q,ts,tol):
    ks=[0,len(ts)-1]; stack=[(0,len(ts)-1)]
    while stack:
        i,j=stack.pop()
        if j-i<2: continue
        best,at=0,None
        for k in range(i+1,j):
            e=apart(q[k],slerp(q[i],q[j],(ts[k]-ts[i])/(ts[j]-ts[i])))/tol[k]
            if e>best: best,at=e,k
        if best>1: ks.append(at); stack+=[(i,at),(at,j)]
    return sorted(ks)
for k in (0.5,1,1.5):
    tol=np.interp(Ma,[0,60,150,300,600,1000,1800],[.4,.8,1.2,1.5,2,3,4])*k
    n=[]
    for j,g in G:
        last=min(1800,frm[g].max()/1e6); m=int(last/5)+1
        n.append(len(keep(QQ[j][:m],Ma[:m],tol)))
    print(k,'dates in all',sum(n),'most',max(n),'mean %.1f'%np.mean(n))
