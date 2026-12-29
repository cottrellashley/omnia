import json, math
import numpy as np
P='/home/user/ref/vlc1v1/packages/assets/src/earth/data/plates.json'
d=json.load(open(P))
STEP=d['step']
plates={p['id']:p for p in d['plates']}
def ring(s):
    r=s['ring']; x=y=0; out=[]
    for i in range(0,len(r),2):
        x+=r[i]; y+=r[i+1]; out.append((x*STEP,y*STEP))
    return out
def quat(p,at):
    a=p['at']; q=p['turn']
    n=len(a)
    Q=lambda i: np.array(q[4*i:4*i+4]) if not isinstance(q[0],(list,tuple)) else np.array(q[i])
    if at<=a[0]: return Q(0)
    if at>=a[-1]: return Q(n-1)
    i=next(i for i in range(n-1) if a[i+1]>=at)
    t=(at-a[i])/(a[i+1]-a[i]); A,B=Q(i),Q(i+1)
    if A@B<0: B=-B
    c=min(1,A@B); th=math.acos(c)
    return A if th<1e-9 else (math.sin((1-t)*th)*A+math.sin(t*th)*B)/math.sin(th)
def xyz(ll):
    lon,lat=np.radians(np.asarray(ll,float)).T
    return np.stack([np.cos(lat)*np.cos(lon),np.cos(lat)*np.sin(lon),np.sin(lat)],1)
def lonlat(v): return np.degrees(np.stack([np.arctan2(v[:,1],v[:,0]),np.arcsin(np.clip(v[:,2],-1,1))],1))
def area(ll):
    # signed area on the unit sphere by l'Huilier over a fan about the mean direction
    v=xyz(ll); c=v.sum(0); c/=np.linalg.norm(c); s=0
    for a,b in zip(v,np.roll(v,-1,0)):
        s+=2*math.atan2(np.dot(c,np.cross(a,b)),1+c@a+a@b+b@c)
    return s
