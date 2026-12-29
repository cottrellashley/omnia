"""From an outline to a few whole numbers, within a stated error."""
import numpy as np, shapely, math
from numba import njit, prange
@njit(cache=True)
def clip_area(px,py,n,w,h):
    """Area of a polygon inside the box from -w/2,-h/2 to w/2,h/2, by cutting with its four sides."""
    ax=np.empty(4*n+16); ay=np.empty(4*n+16); bx=np.empty(4*n+16); by=np.empty(4*n+16); m=n
    for i in range(n): ax[i]=px[i]; ay[i]=py[i]
    for side in range(4):
        k=0
        if m==0: return 0.
        for i in range(m):
            j=(i+1)%m; x0,y0,x1,y1=ax[i],ay[i],ax[j],ay[j]
            if side==0: d0=x0+w/2; d1=x1+w/2
            elif side==1: d0=w/2-x0; d1=w/2-x1
            elif side==2: d0=y0+h/2; d1=y1+h/2
            else: d0=h/2-y0; d1=h/2-y1
            if d0>=0:
                if k<len(bx): bx[k]=x0; by[k]=y0; k+=1
            if (d0>=0)!=(d1>=0):
                t=d0/(d0-d1)
                if k<len(bx): bx[k]=x0+t*(x1-x0); by[k]=y0+t*(y1-y0); k+=1
        m=k
        for i in range(m): ax[i]=bx[i]; ay[i]=by[i]
    s=0.
    for i in range(m): j=(i+1)%m; s+=ax[i]*ay[j]-ax[j]*ay[i]
    return abs(s)/2
@njit(cache=True,parallel=True)
def fit(xy,off,G,q,tau,minv):
    """xy: corners without the last one, in metres. Returns for each ring a box that fits it best, its error, and a shape of right angles."""
    n=len(off)-1
    ang=np.zeros(n,np.int64); cx=np.zeros(n); cy=np.zeros(n); W=np.zeros(n,np.int64); H=np.zeros(n,np.int64); err=np.zeros(n); iou=np.zeros(n); area=np.zeros(n); per=np.zeros(n)
    rn=np.zeros(n,np.int64); R=np.zeros(len(xy)*2+8,np.int64); RW=np.zeros(n,np.int64); RH=np.zeros(n,np.int64); rx=np.zeros(n); ry=np.zeros(n)
    FW=np.zeros(n,np.int64); FH=np.zeros(n,np.int64); fx=np.zeros(n); fy=np.zeros(n); FV=np.zeros(len(xy)*2+8,np.int64)
    for i in prange(n):
        a,b=off[i],off[i+1]; m=b-a; ox=xy[a,0]; oy=xy[a,1]; c4=0.; s4=0.; p=0.
        for k in range(m):
            l=k+1 if k+1<m else 0; dx=xy[a+l,0]-xy[a+k,0]; dy=xy[a+l,1]-xy[a+k,1]; L=math.hypot(dx,dy); t=math.atan2(dy,dx)*4; c4+=L*math.cos(t); s4+=L*math.sin(t); p+=L
        th=(math.atan2(s4,c4)/4)%(math.pi/2); g=int(round(th/(math.pi/2)*G))%G; ang[i]=g; th=g*(math.pi/2)/G; c,s=math.cos(th),math.sin(th); per[i]=p
        px=np.empty(m); py=np.empty(m)
        for k in range(m):
            X=xy[a+k,0]-ox; Y=xy[a+k,1]-oy; px[k]=c*X+s*Y; py[k]=-s*X+c*Y
        A=0.; mx=0.; my=0.; xx=0.; yy=0.
        for k in range(m):
            l=k+1 if k+1<m else 0; f=px[k]*py[l]-px[l]*py[k]; A+=f; mx+=f*(px[k]+px[l]); my+=f*(py[k]+py[l]); xx+=f*(px[k]**2+px[k]*px[l]+px[l]**2); yy+=f*(py[k]**2+py[k]*py[l]+py[l]**2)
        A/=2
        if abs(A)<1e-6: A=1e-6
        mx/=6*A; my/=6*A; xx=xx/(12*A)-mx*mx; yy=yy/(12*A)-my*my; A=abs(A); area[i]=A
        w=math.sqrt(max(xx,1e-6)*12); h=math.sqrt(max(yy,1e-6)*12); f=math.sqrt(A/(w*h)); w*=f; h*=f
        wi=max(1,int(round(w/q))); hi=max(1,int(round(h/q))); W[i]=wi; H[i]=hi; w=wi*q; h=hi*q
        # the centre lies on the grid of steps too
        ux=ox+c*mx-s*my; uy=oy+s*mx+c*my; vx=round(ux/q)*q; vy=round(uy/q)*q; cx[i]=vx; cy[i]=vy; dx=vx-ox; dy=vy-oy; gx=c*dx+s*dy; gy=-s*dx+c*dy
        inside=clip_area(px-gx,py-gy,m,w,h); un=A+w*h-inside; err[i]=(un-inside)/p; iou[i]=inside/un
        # a free polygon on the grid of steps, in the turned frame
        lx=px.min(); hx=px.max(); ly=py.min(); hy=py.max(); FW[i]=max(1,int(round((hx-lx)/q))); FH[i]=max(1,int(round((hy-ly)/q)))
        for k in range(m):
            FV[2*(a+k)]=min(FW[i],max(0,int(round((px[k]-lx)/q)))); FV[2*(a+k)+1]=min(FH[i],max(0,int(round((py[k]-ly)/q))))
        mx=lx+FW[i]*q/2; my=ly+FH[i]*q/2; fx[i]=round((ox+c*mx-s*my)/q)*q; fy[i]=round((oy+s*mx+c*my)/q)*q
        # right angles: runs of edges that go the same way become one edge
        ty=np.empty(m,np.int64)
        for k in range(m):
            l=k+1 if k+1<m else 0; ty[k]=0 if abs(px[l]-px[k])>=abs(py[l]-py[k]) else 1
        st=-1
        for k in range(m):
            if ty[k]!=ty[k-1 if k>0 else m-1]: st=k; break
        if st<0: continue
        ev=np.empty(m); et=np.empty(m,np.int64); r=0; k=0
        while k<m:
            j=(st+k)%m; t=ty[j]; sw=0.; sv=0.
            while k<m and ty[(st+k)%m]==t:
                u=(st+k)%m; l=u+1 if u+1<m else 0; L=math.hypot(px[l]-px[u],py[l]-py[u])+1e-9; sv+=L*((py[u]+py[l])/2 if t==0 else (px[u]+px[l])/2); sw+=L; k+=1
            ev[r]=sv/sw; et[r]=t; r+=1
        if r<4 or r%2: continue
        lx=1e18; hx=-1e18; ly=1e18; hy=-1e18
        for k in range(r):
            if et[k]==1: lx=min(lx,ev[k]); hx=max(hx,ev[k])
            else: ly=min(ly,ev[k]); hy=max(hy,ev[k])
        RW[i]=max(1,int(round((hx-lx)/q))); RH[i]=max(1,int(round((hy-ly)/q)))
        f0=-1
        for k in range(r):
            if et[k]==1 and int(round((ev[k]-lx)/q))<=0: f0=k; break
        if f0<0: continue
        for k in range(r):
            u=(f0+k)%r
            R[2*a+k]=min(RW[i],max(0,int(round((ev[u]-lx)/q)))) if et[u]==1 else min(RH[i],max(0,int(round((ev[u]-ly)/q))))
        R[2*a]=0; rn[i]=r; mx=lx+RW[i]*q/2; my=ly+RH[i]*q/2; rx[i]=round((ox+c*mx-s*my)/q)*q; ry[i]=round((oy+s*mx+c*my)/q)*q
    return ang,cx,cy,W,H,err,iou,area,per,rn,R,RW,RH,rx,ry,FW,FH,fx,fy,FV
@njit(cache=True)
def corners(idx,kind,ang,X,Y,W,H,cn,cs,V,G,q):
    """Corners in metres again."""
    tot=0
    for i in idx: tot+=cn[i]+1
    P=np.empty((tot,2)); off=np.zeros(len(idx)+1,np.int64); k=0
    for j in range(len(idx)):
        i=idx[j]; th=ang[i]*(math.pi/2)/G; c,s=math.cos(th),math.sin(th); w,h=W[i],H[i]; a0=k
        n=cn[i]
        for e in range(n):
            if kind[i]==0: u=-w/2 if e in (0,3) else w/2; v=-h/2 if e<2 else h/2
            elif kind[i]==1:
                o=cs[i]
                if e%2==0: u=V[o+e]-w/2; v=V[o+(e+1)%n]-h/2
                else: u=V[o+(e+1)%n]-w/2; v=V[o+e]-h/2
            else: o=cs[i]; u=V[o+2*e]-w/2; v=V[o+2*e+1]-h/2
            P[k,0]=X[i]+(c*u-s*v)*q; P[k,1]=Y[i]+(s*u+c*v)*q; k+=1
        P[k]=P[a0]; k+=1; off[j+1]=k
    return P,off
def polys(P,off):
    r=shapely.linearrings(P,indices=np.repeat(np.arange(len(off)-1),np.diff(off))); return shapely.polygons(r)
def rings(g,tol):
    """All rings of some outlines, thinned: corners without the last, where each starts, whether it is a yard, and which building it is of."""
    g=shapely.simplify(shapely.force_2d(g),tol); parts,own=shapely.get_parts(g,return_index=True); ok=(shapely.get_type_id(parts)==3)&~shapely.is_empty(parts); parts,own=parts[ok],own[ok]
    r,o=shapely.get_rings(parts,return_index=True); first=np.r_[True,o[1:]!=o[:-1]]; xy,k=shapely.get_coordinates(r,return_index=True)
    last=np.r_[k[1:]!=k[:-1],True]; keep=~last; c=np.bincount(k[keep],minlength=len(r)); return xy[keep],np.r_[0,np.cumsum(c)],(~first).astype(np.int64),own[o],r
def shapes(g,q,tau,G,least=.0,simp=None):
    """Whole numbers for each ring. Boxes where a box is near enough, else right angles, else a free polygon."""
    xy,off,hole,own,rg=rings(g,tau if simp is None else simp); T=shapely.polygons(rg)
    ang,cx,cy,W,H,err,iou,area,per,rn,R,RW,RH,rx,ry,FW,FH,fx,fy,FV=fit(xy,off,G,q,tau,least); n=len(area)
    kind=np.zeros(n,np.int64); X=cx.copy(); Y=cy.copy(); w=W.copy(); h=H.copy(); cn=np.full(n,4,np.int64); cs=np.zeros(n,np.int64); V=np.zeros(4*len(xy)+16,np.int64)
    bad=np.flatnonzero((err>tau)|(iou<least)); nc=np.diff(off)
    # right angles
    t=bad[rn[bad]>=4]; k1=np.ones(n,np.int64); base=2*off[:-1]
    e1=np.full(n,9e9); i1=np.zeros(n)
    if len(t):
        P,o=corners(t,k1,ang,rx,ry,RW,RH,rn,base,R,G,q); B=shapely.make_valid(polys(P,o)); A=shapely.make_valid(T[t]); I=shapely.area(shapely.intersection(A,B)); U=shapely.area(A)+shapely.area(B)-I; e1[t]=(U-I)/per[t]; i1[t]=I/np.maximum(U,1e-9)
    k2=np.full(n,2,np.int64); e2=np.full(n,9e9); i2=np.zeros(n); t=bad
    if len(t):
        P,o=corners(t,k2,ang,fx,fy,FW,FH,nc,base,FV,G,q); B=shapely.make_valid(polys(P,o)); A=shapely.make_valid(T[t]); I=shapely.area(shapely.intersection(A,B)); U=shapely.area(A)+shapely.area(B)-I; e2[t]=(U-I)/per[t]; i2[t]=I/np.maximum(U,1e-9)
    good1=(e1<=tau)&(i1>=least); cost1=6.0*(rn-2); cost2=11.0*(nc-1.5)
    use1=np.zeros(n,bool); use1[bad]=good1[bad]&((cost1[bad]<=cost2[bad])); use2=np.zeros(n,bool); use2[bad]=~use1[bad]
    m=np.flatnonzero(use1); kind[m]=1; X[m]=rx[m]; Y[m]=ry[m]; w[m]=RW[m]; h[m]=RH[m]; cn[m]=rn[m]
    b4=m[rn[m]==4]; kind[b4]=0
    m=np.flatnonzero(use2); kind[m]=2; X[m]=fx[m]; Y[m]=fy[m]; w[m]=FW[m]; h[m]=FH[m]; cn[m]=nc[m]
    err=np.where(use1,e1,np.where(use2,e2,err)); iou=np.where(use1,i1,np.where(use2,i2,iou))
    return dict(kind=kind,ang=ang,X=X,Y=Y,w=w,h=h,cn=cn,base=base,R=R,FV=FV,err=err,iou=iou,area=area,per=per,hole=hole,own=own,corners=nc)
