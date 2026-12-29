# With the first and the last map known, can a rule fill in the dates between? And what does it cost to store them instead?
import numpy as np, json, cv2, time
from numba import njit
t0=time.time(); Z=np.load('/home/user/lab/data/hameln/s3922.npz'); Y=[1898,1974,1982,1996,2005,2017]; S=np.stack([(Z[str(y)]==3) for y in Y]).astype(np.uint8); pl=Z['pl']; h,w=S[0].shape; km2=h*w*1e-4
print('sheet',h,w,'km2',round(km2,1),'settled share',[round(float(s.mean()),4) for s in S])
@njit(cache=True)
def cost(A,ctx,nc):
    """Bits to write a yes-no map, each cell foretold from what lies before it and from ctx, with chances learned on the way."""
    h,w=A.shape; n0=np.full(nc*1024,.4); n1=np.full(nc*1024,.4); b=0.
    for j in range(h):
        for i in range(w):
            c=0
            for dj,di in ((0,-1),(0,-2),(-1,-1),(-1,0),(-1,1),(-1,2),(-2,0),(-2,-1),(-2,1),(-1,-2)):
                y=j+dj; x=i+di; c=c*2+(A[y,x] if (0<=y and 0<=x<w) else 0)
            c+=ctx[j,i]*1024; t=n0[c]+n1[c]
            if A[j,i]: b-=np.log2(n1[c]/t); n1[c]+=1
            else: b-=np.log2(n0[c]/t); n0[c]+=1
    return b/8
zero=np.zeros((h,w),np.int64); near=lambda P: (P*1+np.roll(P,1,0)*2+np.roll(P,-1,0)*4+np.roll(P,1,1)*8+np.roll(P,-1,1)*16).astype(np.int64)
alone=[cost(s,zero,1) for s in S]; print('bytes alone',[round(a) for a in alone])
prev=[alone[0]]+[cost(S[i],near(S[i-1]),32) for i in range(1,6)]; print('from the date before',[round(a) for a in prev])
ends=near(S[0]).astype(np.int64)%32; both=(S[0]*2+S[-1]).astype(np.int64)
last=cost(S[-1],near(S[0]),32)
q=np.quantile(pl[(S[0]==0)&(S[-1]==1)],[.2,.4,.6,.8]); lev=np.digitize(pl,q)
R={}; 
def score(P,T,F,L): m=F!=L; hit=(P[m]==T[m]).mean(); return hit
r=np.random.default_rng(1)
for k in range(1,5):
    F,L,T=S[0],S[-1],S[k]; new=(F==0)&(L==1); gone=(F==1)&(L==0); a=float(T[new].mean()); g=float(1-T[gone].mean()) if gone.any() else 0; n=int(round(new.sum()*a)); idx=np.flatnonzero(new.ravel())
    def pick(sc): P=F.copy(); P[gone]=0; f=P.ravel(); f[idx[np.argsort(-sc.ravel()[idx],kind='stable')[:n]]]=1; return f.reshape(h,w)
    out=dict(share_done=a); 
    for nm,P in (('first map',F),('last map',L),('right amount, by chance',pick(r.random((h,w)))),('right amount, by the rule',pick(pl)),('right amount, blocks at once',None),('the date before in store',S[k-1])):
        if P is None:
            # neighbours come together: whole patches of change in the order of their mean rank
            _,lab=cv2.connectedComponents(new.astype(np.uint8),connectivity=8); m=np.bincount(lab.ravel(),pl.ravel())/np.maximum(1,np.bincount(lab.ravel())); P=pick(m[lab]+1e-6*pl)
        out[nm]=dict(right=float(score(P,T,F,L)),overlap=float(((P&T).sum())/max(1,(P|T).sum())))
    c1=cost(T,both,4); c2=cost(T,both*5+lev,20); c3=cost(T,both*32+near(S[k-1]),128); out['bytes']=dict(alone=alone[k],before=prev[k],ends=c1,ends_rule=c2,ends_before=c3); R[Y[k]]=out
    print(Y[k],'of the change done',round(a,2),{n:(round(v['right'],3),round(v['overlap'],3)) for n,v in out.items() if isinstance(v,dict) and 'right' in v},'bytes',{n:round(v) for n,v in out['bytes'].items()})
json.dump(dict(dates=R,alone=alone,prev=prev,last_from_first=last,km2=km2),open('/home/user/lab/exp/hameln_between.json','w'),indent=1)
print('all six alone',round(sum(alone)),'chain',round(sum(prev)),'; bytes for each km2 and date',round(sum(prev)/6/km2,2),round(time.time()-t0,1),'s')
