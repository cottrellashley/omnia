"""Rule houses along streets, and the scores of a picture of the past against the true old map."""
import numpy as np, shapely, cv2
from numba import njit
def paint(g,box,q,val=1):
    x0,y0,x1,y1=box; W=int(round((x1-x0)/q)); H=int(round((y1-y0)/q)); im=np.zeros((H,W),np.uint8); b=shapely.bounds(g); g=g[(b[:,2]>x0)&(b[:,0]<x1)&(b[:,3]>y0)&(b[:,1]<y1)]; p=shapely.get_parts(g); p=p[shapely.get_type_id(p)==3]
    if not len(p): return im
    ri,o=shapely.get_rings(p,return_index=True); outer=np.r_[True,o[1:]!=o[:-1]]
    for rr,v in ((ri[outer],1),(ri[~outer],0)):
        if not len(rr): continue
        xy,k=shapely.get_coordinates(rr,return_index=True); c=np.rint(np.stack([(xy[:,0]-x0)/q-.5,(y1-xy[:,1])/q-.5],-1)*16).astype(np.int32); off=np.r_[0,np.flatnonzero(np.diff(k))+1,len(k)]
        for i in range(len(off)-1): cv2.fillPoly(im,[c[off[i]:off[i+1]]],v,cv2.LINE_8,4)
    return im
@njit(cache=True)
def h32(a,b,c):
    x=(a*0x9E3779B1+b*0x85EBCA77+c*0xC2B2AE3D)&0xFFFFFFFF; x^=x>>15; x=(x*0x2C1B3C6D)&0xFFFFFFFF; x^=x>>12; x=(x*0x297A2D39)&0xFFFFFFFF; x^=x>>15; return x
@njit(cache=True)
def terraces(xy,off,hw,occ,road,want,cell,x0,y1,q,width,depth,front,seed,back,order):
    """Rows of houses on both sides of every street until each cell holds as much floor as it should. occ is painted on. Returns the houses: x, y, angle, width, depth."""
    H,W=occ.shape; ch,cw=want.shape; have=np.zeros((ch,cw)); out=[]; r=int(cell/q)
    for j in range(ch):
        for i in range(cw):
            s=0
            for v in range(j*r,min(H,(j+1)*r)):
                for u in range(i*r,min(W,(i+1)*r)): s+=occ[v,u]
            have[j,i]=s*q*q
    for oi in range(len(order)):
        sid=order[oi]//2; side=1 if order[oi]%2 else -1; a,b=off[sid],off[sid+1]; carry=width/2
        d=hw[sid]+front+depth/2
        for k in range(a,b-1):
            dx=xy[k+1,0]-xy[k,0]; dy=xy[k+1,1]-xy[k,1]; L=(dx*dx+dy*dy)**.5
            if L<.01: continue
            dx/=L; dy/=L; nx=-dy*side; ny=dx*side; t=carry
            while t<L:
                cx=xy[k,0]+dx*t+nx*d; cy=xy[k,1]+dy*t+ny*d; t+=width; u=int((cx-x0)/q); v=int((y1-cy)/q)
                if u<0 or v<0 or u>=W or v>=H: continue
                ci=min(cw-1,u//r); cj=min(ch-1,v//r)
                if have[cj,ci]>=want[cj,ci]*cell*cell: continue
                ok=True; n=0; bad=0
                for fa in (-.45,-.15,.15,.45):
                    for fb in (-.48,-.24,0.,.24,.48):
                        uu=int((cx+dx*width*fa+nx*depth*fb-x0)/q); vv=int((y1-(cy+dy*width*fa+ny*depth*fb))/q); n+=1
                        if uu<0 or vv<0 or uu>=W or vv>=H: ok=False; break
                        if occ[vv,uu] or road[vv,uu]: bad+=1
                    if not ok: break
                if not ok or bad>2: continue
                e=int(max(width,depth)/q)+2
                for vv in range(max(0,v-e),min(H,v+e+1)):
                    for uu in range(max(0,u-e),min(W,u+e+1)):
                        px=x0+(uu+.5)*q-cx; py=y1-(vv+.5)*q-cy; al=px*dx+py*dy; ac=px*nx+py*ny
                        if abs(al)<=width/2 and abs(ac)<=depth/2 and not occ[vv,uu]: occ[vv,uu]=1; have[min(ch-1,vv//r),min(cw-1,uu//r)]+=q*q
                out.append((cx,cy,np.arctan2(dy,dx),width,depth))
            carry=t-L
    return out
def cells(M,r):
    H,W=M.shape; h,w=H//r,W//r; return M[:h*r,:w*r].reshape(h,r,w,r).mean((1,3),dtype=np.float32)
def score(P,T,q,where=None,near=2.):
    """Overlap by floor, overlap when an edge may lie 2 m off, and how well the amount in each hundred metres fits."""
    if where is not None: P=P*where; T=T*where
    i=float(np.count_nonzero(P&T)); u=float(np.count_nonzero(P|T)); k=int(round(near/q)); el=cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(2*k+1,2*k+1)); p=np.count_nonzero(P&cv2.dilate(T,el))/max(1,np.count_nonzero(P)); r=np.count_nonzero(T&cv2.dilate(P,el))/max(1,np.count_nonzero(T)); a=cells(P,int(100/q)); b=cells(T,int(100/q)); m=(a+b)>0
    if where is not None: m&=cells(where,int(100/q))>.99
    return dict(iou=i/max(u,1),f1_2m=2*p*r/max(1e-9,p+r),amount=float(np.count_nonzero(P)/max(1,np.count_nonzero(T))),cell_error=float(np.abs(a-b)[m].mean()),cell_corr=float(np.corrcoef(a[m],b[m])[0,1]) if m.sum()>3 and a[m].std()>0 and b[m].std()>0 else 0.)
