"""shores.py <today | year> <level> ...  -> waters/new/<name>.npz with `shore`: how far each pixel of a sheet is from the shore, in its pixels, land above nothing.

The shores of a wider sheet are drawn from those of the finer ones, as a map maker does it. A coast stays where it is. A channel
that is too narrow for the level is drawn WIDE pixels wide along its middle, and so is a long thin beach, SPIT pixels wide. An
island goes where it is thinner than a pixel and lies in such a channel. Ponds and rocks smaller than a pixel go."""
import os as _os
WORK = _os.environ['EARTH_WORK'].rstrip('/') + '/'
import sys, os, json, time, numpy as np, cv2
from skimage.morphology import skeletonize
sys.path.insert(0, __file__.rpartition('/')[0] or '.')
from see_source import sheet
cv2.setNumThreads(2)
WIDE,SPIT=float(os.environ.get('WIDE','2.2')),1.3
LEAST,THIN=float(os.environ.get('LEAST','.30')),.22  # what is narrower than this many pixels is left out, of water and of land
LONG=6.0
DEEPER=float(os.environ.get('DEEPER','1'))
SOURCES={9:[(11,2),(10,2)],8:[(11,1),(10,2),(9,2)],7:[(11,1),(10,1),(9,2),(8,2)],6:[(10,1),(9,1),(8,2),(7,2)],5:[(10,1),(9,1),(8,1),(7,2)]}
OUT=os.environ.get('OUT',(WORK + 'waters/new/')); os.makedirs(OUT,exist_ok=True)
def dt(on): return cv2.distanceTransform(on.astype(np.uint8),cv2.DIST_L2,5)
def parts(on,connected=8): return cv2.connectedComponentsWithStats(on.astype(np.uint8),connectivity=connected)
def middle(on,wide,d,p,long_,least):
    """The middle lines of what is on, where it is long enough or joins two wide places, and where what they run through is wide enough on the way."""
    n,mark,st,_=parts(on); size=np.hypot(st[:,2],st[:,3]); keep=size>=long_; keep[0]=False; strait=np.zeros(n,bool)
    if wide is not None:
        # A strait joins two wide waters. It counts though it is short.
        touch=np.where(wide,cv2.dilate(np.where(on,mark,0).astype(np.uint16),np.ones((3,3),np.uint8)),0); m,seg,ss,_=cv2.connectedComponentsWithStats((touch>0).astype(np.uint8),connectivity=8)
        ends={}
        for i in range(1,m):
            x,y,w,h,_a=ss[i]; own=touch[y:y+h,x:x+w][seg[y:y+h,x:x+w]==i]; ends.setdefault(int(own.max()),[]).append((x+w/2,y+h/2))
        for k,at in ends.items():
            if size[k]>=1.2*p and len(at)>1 and max(np.hypot(q[0]-z[0],q[1]-z[1]) for q in at for z in at)>=max(p,.5*size[k]): keep[k]=True; strait[k]=True
    # One that parts two lands counts though it is narrower than another may be.
    sk=skeletonize(keep[mark]); w=(int(6*p)|1,)*2; k=sk.astype(np.float32); return sk&(cv2.blur(d*k,w)>=least*np.where(strait[mark],.6,1)*cv2.blur(k,w)-1e-3)
def under_bridges(name,s,wet,u):
    """Where the water of today goes on under a wide bridge: what was water in 1925, between two banks of what is water now."""
    if s['level'] not in (10,11) or s['face']!=3 or not (name.startswith('1') or name.endswith('twin')): return np.zeros_like(wet)
    q,b=sheet(f"new-york_{s['level']}-1925"); was=b[...,3]<120; dx,dy=(q['x']-s['x'])*256,(s['y']+s['up']-q['y']-q['up'])*256; there=np.zeros((s['up']*256+8,s['across']*256+8),bool)
    H,W=there.shape; h,w=was.shape; y0,x0=max(dy,0),max(dx,0); y1,x1=min(dy+h,H),min(dx+w,W); there[y0:y1,x0:x1]=was[y0-dy:y1-dy,x0-dx:x1-dx]
    if u>1: there=cv2.resize(there.astype(np.uint8),None,fx=u,fy=u,interpolation=cv2.INTER_NEAREST)>0
    k=(6 if s['level']==11 else 3)*u; e=cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(2*k+1,2*k+1)); return (cv2.morphologyEx(np.pad(wet.astype(np.uint8),k,mode='edge'),cv2.MORPH_CLOSE,e)[k:-k,k:-k]>0)&there
def drawn(name,u,level):
    s,a=sheet(name); shore=a[...,3].astype(np.float32)
    if u>1: shore=cv2.resize(shore,None,fx=u,fy=u,interpolation=cv2.INTER_CUBIC)
    wet=shore<128; p=u*2.0**(s['level']-level); r=WIDE/2*p
    # Bridges and dams cut a narrow river in the finer sheet. They are no land.
    k=min(int(.35*p),3*u if s['level']>=11 else 2*u)
    if k>=1: q=cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(2*k+1,2*k+1)); wet=cv2.morphologyEx(np.pad(wet.astype(np.uint8),k,mode='edge'),cv2.MORPH_CLOSE,q)[k:-k,k:-k]>0
    wet|=under_bridges(name,s,wet,u)
    narrow=lambda w,d: w&~(dt(~(d>r))<=r)
    first=narrow(wet,dt(wet)); near=cv2.dilate(first.astype(np.uint8),np.ones((3,3),np.uint8))>0
    # An island in a channel goes where it is thinner than a pixel, and where the water beside it is narrow.
    n,mark,st,_=parts(~wet,4); thick=dt(~wet); filled=wet.copy()
    for i in np.nonzero(st[:,4]<=60*p*p)[0]:
        if i==0: continue
        x,y,w,h,_a=st[i]; cut=(slice(max(y-1,0),y+h+1),slice(max(x-1,0),x+w+1)); own=mark[cut]==i
        if thick[cut][own].max()>.55*p: continue
        rim=(cv2.dilate(own.astype(np.uint8),np.ones((3,3),np.uint8))>0)&~own
        if near[cut][rim].mean()>.5: filled[cut]|=own
    d=dt(filled); thin=narrow(filled,d); channel=middle(thin,filled&~thin,d,p,LONG*p,LEAST/2*p)
    # A thin beach between two wide waters.
    land=~filled; q=SPIT/2*p; d=dt(land); beach=middle(land&~(dt(~(d>q))<=q),None,d,p,8*p,THIN/2*p)
    if beach.any():
        by=cv2.blur(narrow(filled,dt(filled)).astype(np.float32),(int(3*p)|1,)*2); beach&=by<.25; filled&=~(dt(~beach)<=q)
    if channel.any(): filled|=dt(~channel)<=r
    on=cv2.GaussianBlur(filled.astype(np.float32),(0,0),.3*p)>.5
    for kind in (False,True):
        n,mark,st,_=parts(on==kind,8); small=st[:,4]<1.6*p*p; small[0]=False; on^=small[mark]
    far=np.where(on,-dt(on)+.5,dt(~on)-.5)/p
    # A sheet is folded in steps as large as a pixel is wide, and a channel that tells of its water faintly would be broken by that. So its middle says it more strongly.
    if channel.any(): far=np.where(on,far*(1+DEEPER*np.clip((1.7*r-dt(~channel))/(.6*r),0,1)),far)
    return s,far,u,(channel if u==1 else channel)
def brought(level,face,shape,s,sources,old):
    h,w=shape; n=256<<level; X=s['x']*256-4+np.arange(w)+.5; Y=n-(s['y']+s['up'])*256-4+np.arange(h)+.5; out=old.copy()
    for name,u in reversed(sources):           # the finest comes last, and covers the rest
        try: q,far,u,_=drawn(name,u,level)
        except FileNotFoundError: continue
        k=2.0**(q['level']-level); m=256<<q['level']; far=cv2.GaussianBlur(np.clip(far,-20,20).astype(np.float32),(0,0),max(.25*k*u,.5))
        cx=(X*k-q['x']*256+4)*u-.5; cy=(Y*k-(m-(q['y']+q['up'])*256)+4)*u-.5; gx,gy=np.meshgrid(cx.astype(np.float32),cy.astype(np.float32)); H,W=far.shape
        rim=np.minimum(np.minimum(gx,W-1-gx),np.minimum(gy,H-1-gy))/(k*u); share=np.clip((rim-1.5)/10,0,1)
        got=cv2.remap(far,gx,gy,cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE); out=out*(1-share)+share*np.clip(got,-16,15.875)
    return out
if __name__=='__main__':
    which=sys.argv[1]
    for level in map(int,sys.argv[2:]):
        for face in (3,4):
            name=f'{level}-{face}' if which=='today' else f'new-york_{level}-{which}'
            if which!='today' and face==4: continue
            try: s,a=sheet(name)
            except FileNotFoundError: continue
            t=time.time(); old=(a[...,3].astype(np.float32)-128)/8
            if which=='today': new=brought(level,face,old.shape,s,[(f'{l}-{face}',u) for l,u in SOURCES[level]],old)
            else:
                # Only the finest sheets of a year tell of what was filled in and dug since. Round them the shore is that of today.
                b,_=sheet(f'{level}-3'); dx,dy=(s['x']-b['x'])*256,(b['y']+b['up']-s['y']-s['up'])*256
                base=np.load(f'{OUT}{level}-3.npz')['shore'].astype(np.float32)[dy:dy+old.shape[0],dx:dx+old.shape[1]]; new=brought(level,3,old.shape,s,[(f'new-york_{l}-{which}',u) for l,u in SOURCES[level] if l>=10],base)
            np.savez(f'{OUT}{name}.npz',shore=new.astype(np.float16))
            print(name,'land that is water now',round(float(((new<0)&(old>=0)).mean()),5),'water that is land now',round(float(((new>=0)&(old<0)).mean()),5),round(time.time()-t,1),'s',flush=True)
