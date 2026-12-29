import sys,os,datetime
sys.path.insert(0,os.path.dirname(os.path.abspath(sys.argv[0])))
import numpy as np
from scipy.spatial import cKDTree
import hk_test as H
from hk_run import date,cut,go,overlap,d,J
base=sys.argv[1]
rd=lambda f,a:(lambda t:(H.resample(t[0],t[1],25.)+(t[2],)))(H.read(f'{base}/{f}/csv_files/{a}.csv'))
sk=lambda u,v:1-(u**2).mean()/(v**2).mean()
CF=0.005   # ONE friction factor for all rivers
grid=np.r_[1:6:.5,6:20:1,20:60:2,60:200:5]
def jump(x0,y0,W,kl,T): 
    x,y=H.step(x0,y0,W,CF,kl,T); return x,y
D={}
for f,a,b,Cf,kl in J:
    x0,y0,W=rd(f,a);x1,y1,_=rd(f,b);T=(date(b)-date(a)).days/365.25
    D[b.rsplit('_',1)[0]]=(x0,y0,x1,y1,W,T,kl)
def score(x0,y0,x1,y1,W,T,kl,part=None):
    xt,yt=overlap(x1,y1,x0,y0);n=len(xt)
    if part==0: xt,yt=xt[:n//2],yt[:n//2]
    if part==1: xt,yt=xt[n//2:],yt[n//2:]
    p=d(xt,yt,x0,y0);q=d(xt,yt,*jump(x0,y0,W,kl,T));ok=p<2*W
    return sk(q[ok],p[ok]),np.median(p[ok])/W,np.median(q[ok])/W,p[ok].mean()/W,q[ok].mean()/W
print('A. HELD-OUT: Cf=0.005 for all; kl fitted on one half of the reach, scored on the other half')
fit={}
A=[]
for n,(x0,y0,x1,y1,W,T,kl) in D.items():
    out=[]
    for tr,te in ((0,1),(1,0)):
        s=[score(x0,y0,x1,y1,W,T,k,tr)[0] for k in grid];k=grid[int(np.argmax(s))]
        out.append((k,)+score(x0,y0,x1,y1,W,T,k,te))
    s=[score(x0,y0,x1,y1,W,T,k)[0] for k in grid];fit[n]=grid[int(np.argmax(s))]
    A.append([np.mean([o[i] for o in out]) for i in range(1,6)])
    print('  %-20s kl halves %5.1f %5.1f | held-out skill %.2f %.2f | best whole-reach kl %5.1f skill %.2f'%(n,out[0][0],out[1][0],out[0][1],out[1][1],fit[n],max(s)))
m=np.mean(A,0);print('  mean held-out skill %.2f; median error %.3f W -> %.3f W; mean %.3f W -> %.3f W'%tuple(m))
print('B. NO CONSTANT OF ITS OWN: kl = geometric mean of the other rivers')
B=[]
for n,(x0,y0,x1,y1,W,T,kl) in D.items():
    k=np.exp(np.mean([np.log(v) for m_,v in fit.items() if m_!=n]));r=score(x0,y0,x1,y1,W,T,k);B.append(r[0]);print('  %-20s kl %.1f skill %.2f'%(n,k,r[0]))
print('  mean %.2f median %.2f'%(np.mean(B),np.median(B)))
print('C. ERROR AGAINST HOW FAR THE RIVER REALLY MOVED (one jump, own kl)')
P=[];Q=[]
for n,(x0,y0,x1,y1,W,T,kl) in D.items():
    xt,yt=overlap(x1,y1,x0,y0);P+=list(d(xt,yt,x0,y0)/W);Q+=list(d(xt,yt,*jump(x0,y0,W,fit[n],T))/W)
P=np.array(P);Q=np.array(Q)
for lo,hi in ((0,.125),(.125,.25),(.25,.5),(.5,1),(1,2),(2,99)):
    k=(P>=lo)&(P<hi);print('  moved %.3f-%.3f W: %5.1f%% of points, mean moved %.2f W, mean error of the law %.2f W (%.0f%% of the move)'%(lo,hi,100*k.mean(),P[k].mean(),Q[k].mean(),100*Q[k].mean()/P[k].mean()))
print('D. CUT-OFFS: loops of the early river gone in the late one (run of points > 1.5 W from the late line, loop length > 4 W)')
tot=[0,0,0,0.,0.]
def loops(x,y,xr,yr,W):
    far=d(x,y,xr,yr)>1.5*W;out=[];i=0
    while i<len(far):
        if far[i]:
            j=i
            while j<len(far) and far[j:j+12].any(): j+=1
            if (j-i)*25>4*W: out.append((i,j))
            i=j
        i+=1
    return out
for n,(x0,y0,x1,y1,W,T,kl) in D.items():
    a,b=60,len(x0)-60
    # keep to the part of the early line that the late line covers
    t=cKDTree(np.c_[x0,y0]);a=max(a,t.query([x1[0],y1[0]])[1]+60);b=min(b,t.query([x1[-1],y1[-1]])[1]-60)
    if b<a: a,b=60,len(x0)-60
    real=[l for l in loops(x0,y0,x1,y1,W) if l[0]>=a and l[1]<=b]
    xs,ys,_=go(x0,y0,W,CF,fit[n],T,max(int(round(T)),1),1.0*W)
    law=[l for l in loops(x0,y0,xs,ys,W) if l[0]>=a and l[1]<=b]
    hit=sum(any(min(r[1],l[1])>max(r[0],l[0]) for l in law) for r in real);fa=sum(not any(min(r[1],l[1])>max(r[0],l[0]) for r in real) for l in law)
    lost=sum(r[1]-r[0] for r in real)/(b-a)
    tot[0]+=len(real);tot[1]+=hit;tot[2]+=fa;tot[3]+=(b-a)*.025*T;tot[4]+=lost
    print('  %-20s really cut %2d (%.1f%% of the early length), foretold %d, false alarms %d'%(n,len(real),100*lost,hit,fa))
print('  all: really cut %d, foretold %d, false alarms %d; about %.2f cut-offs per 100 km per 10 years; mean early length lost %.1f%%'%(tot[0],tot[1],tot[2],tot[0]/tot[3]*1000,100*tot[4]/len(D)))
print('E. MAMORE, four dates: law from 1984 with kl fitted on 1984-86, against a blend of two stored dates')
g={k:rd('Mamore',k) for k in ('Mamore_19840811','Mamore_19861105','Mamore_19890708','Mamore_19900524')}
x0,y0,W=g['Mamore_19840811'];W=264.
T=lambda a,b:(date(b)-date(a)).days/365.25
xa,ya,_=g['Mamore_19861105'];s=[score(x0,y0,xa,ya,W,T('Mamore_19840811','Mamore_19861105'),k)[0] for k in grid];k0=grid[int(np.argmax(s))]
print('  kl from 1984-86: %.0f m/yr, skill in sample %.2f'%(k0,max(s)))
xe,ye,_=g['Mamore_19900524'];te=T('Mamore_19840811','Mamore_19900524');nn=cKDTree(np.c_[xe,ye]).query(np.c_[x0,y0])[1]
for m_ in ('Mamore_19861105','Mamore_19890708','Mamore_19900524'):
    x1,y1,_=g[m_];t=T('Mamore_19840811',m_);xt,yt=overlap(x1,y1,x0,y0)
    p=d(xt,yt,x0,y0);q=d(xt,yt,*jump(x0,y0,W,k0,t));fr=t/te
    bl=d(xt,yt,x0+fr*(xe[nn]-x0),y0+fr*(ye[nn]-y0));ok=p<2*W
    print('  %s +%.1f yr: mean error nochange %.0f m, law %.0f m (skill %.2f), blend of 1984 and 1990 %.0f m (skill %.2f)'%(m_[-8:],t,p[ok].mean(),q[ok].mean(),sk(q[ok],p[ok]),bl[ok].mean(),sk(bl[ok],p[ok])))
