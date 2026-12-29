"""Buildings as few numbers: each outline becomes a turned box, a shape of right angles, or a free polygon, whichever is cheapest within a stated error.
The places of a tile are written as counts by halving, so their order costs nothing. All else is foretold from the two nearest that are already known."""
import numpy as np, shapely
from numba import njit
from rc import *
KINDS=('box','right angles','free')
# contexts
C_POS1=0            # one point: which half; by level
C_POSN=64           # few points: [level 40][n 2..8][8]
C_POSQ=C_POSN+40*9*8
C_HOLE=C_POSQ+40*32
C_KIND=C_HOLE+2
C_ANG=C_KIND+16
C_W=C_ANG+64
C_H=C_W+6*2*42
C_N=C_H+6*2*42
C_EDGE=C_N+3*42
NCTX=C_EDGE+64
@njit(cache=True)
def places(S,buf,P,N,X,Y,n,K,OX,OY):
    """Write or read the places of n things on a square of 2^K steps. Returns them in the order in which they are read."""
    sx=np.zeros(4*K+8,np.int64); sy=sx.copy(); sk=sx.copy(); sa=sx.copy(); sb=sx.copy(); sp=0
    enc=S[MODE]==0
    if enc:
        x=X.copy(); y=Y.copy(); idx=np.arange(n)
    else:
        x=np.zeros(1,np.int64); y=x; idx=np.arange(n)
    # stack of cells: x0,y0,level (2K..0), from, count
    sx[0]=0; sy[0]=0; sk[0]=2*K; sa[0]=0; sb[0]=n; sp=1; out=0; order=np.zeros(n,np.int64)
    while sp>0:
        sp-=1; x0=sx[sp]; y0=sy[sp]; k=sk[sp]; a=sa[sp]; m=sb[sp]
        if m==0: continue
        if k==0:
            for i in range(m):
                OX[out]=x0; OY[out]=y0; order[out]=idx[a+i] if enc else 0; out+=1
            continue
        alongx=(k&1)==0; h=1<<((k-1)>>1) if alongx else 1<<(k>>1)
        n0=0
        if enc:
            # partition idx[a:a+m] so that the lower half comes first
            i=a; j=a+m-1
            while i<=j:
                q=idx[i]; low=(x[q]<x0+h) if alongx else (y[q]<y0+h)
                if low: i+=1
                else: idx[i]=idx[j]; idx[j]=q; j-=1
            n0=i-a
        if m==1: n0=1-bit(S,buf,P,N,C_POS1+min(k,63),1-n0)
        elif m<=8:
            v=0
            # n0 from 0 to m: a chain of yes or no from the middle out is dear to write; a plain tree over m+1 values is near enough
            lo=0; hi=m; node=1
            while lo<hi:
                mid=(lo+hi)>>1; b=bit(S,buf,P,N,C_POSN+min(k,39)*72+(m-2)*8+(node&7) if m<=4 else C_POSN+min(k,39)*72+(m-2)*8+min(node,7),1 if n0>mid else 0)
                node=node*2+b
                if b: lo=mid+1
                else: hi=mid
            n0=lo
        else:
            q=n0*16//(m+1); q=tree(S,buf,P,N,C_POSQ+min(k,39)*32+(16 if m>64 else 0),q,4) if False else tree(S,buf,P,N,C_POSQ+min(k,39)*32,q,4)
            f=-((-q*(m+1))//16); l=-((-(q+1)*(m+1))//16); n0=f+uniform(S,buf,n0-f,l-f)
        if alongx:
            sx[sp]=x0+h; sy[sp]=y0
        else:
            sx[sp]=x0; sy[sp]=y0+h
        sk[sp]=k-1; sa[sp]=a+n0; sb[sp]=m-n0; sp+=1
        sx[sp]=x0; sy[sp]=y0; sk[sp]=k-1; sa[sp]=a; sb[sp]=n0; sp+=1
    return order
@njit(cache=True)
def near(X,Y,i,window):
    a=-1; b=-1; da=1<<60; db=1<<60
    for j in range(i-1,max(-1,i-1-window),-1):
        d=(X[j]-X[i])**2+(Y[j]-Y[i])**2
        if d<da: b=a; db=da; a=j; da=d
        elif d<db: b=j; db=d
    return a,b
@njit(cache=True)
def spread(a,b):
    d=abs(a-b); return 0 if d==0 else 1 if d<=2 else 2 if d<=5 else 3 if d<=12 else 4
@njit(cache=True)
def within(S,buf,P,N,c,v,top):
    """A place on an edge from 0 to top: at one end, at the other, or somewhere between."""
    b=bit(S,buf,P,N,c,1 if (v==0 or v==top) else 0)
    if b: return top if bit(S,buf,P,N,c+1,1 if v==top else 0) else 0
    if top<=1: return 0
    return 1+uniform(S,buf,v-1,max(1,top-1))
@njit(cache=True)
def facts(S,buf,P,N,n,G,X,Y,kind,hole,ang,w,h,cn,cs,V):
    """All but the places. cn: number of corners, cs: where the corners start in V. V holds two numbers for each corner of a free polygon and one for each edge of a shape of right angles."""
    vp=0
    for i in range(n):
        a,b=near(X,Y,i,48)
        ka=kind[a] if a>=0 else 0; kb=kind[b] if b>=0 else 0
        hole[i]=bit(S,buf,P,N,C_HOLE,hole[i])
        k=kind[i]; q=bit(S,buf,P,N,C_KIND+(1 if ka else 0)+(2 if kb else 0),1 if k>0 else 0)
        if q: q+=bit(S,buf,P,N,C_KIND+8+(1 if ka==2 else 0),1 if k==2 else 0)
        kind[i]=q; k=q
        ga=ang[a] if a>=0 else 0; gb=ang[b] if b>=0 else ga; g=ang[i]
        c=C_ANG+(0 if a<0 else 1 if ga==gb else 2)
        if bit(S,buf,P,N,c,1 if g==ga else 0): g=ga
        else:
            d=(g-ga+G//2)%G-G//2
            s=bit(S,buf,P,N,C_ANG+4+(1 if ga==gb else 0),1 if d<0 else 0); m=golomb(S,buf,P,N,C_ANG+8,abs(d)-1)+1
            g=(ga-m if s else ga+m)%G
        ang[i]=g
        same=1 if g==ga else 0
        wa=w[a] if a>=0 else 16; wb=w[b] if b>=0 else wa; ha=h[a] if a>=0 else 16; hb=h[b] if b>=0 else ha
        t=(5 if a<0 else spread(wa,wb)); w[i]=wa+signed(S,buf,P,N,C_W+(t*2+same)*42,w[i]-wa)
        t=(5 if a<0 else spread(ha,hb)); h[i]=ha+signed(S,buf,P,N,C_H+(t*2+same)*42,h[i]-ha)
        if k==1:
            m=golomb(S,buf,P,N,C_N,cn[i]//2-3); cn[i]=2*(m+3); cs[i]=vp
            # x and y by turns, the first x is 0
            V[vp]=0
            for e in range(1,cn[i]):
                top=w[i] if e%2==0 else h[i]; V[vp+e]=within(S,buf,P,N,C_EDGE+4*min(e,6),V[vp+e],top)
            vp+=cn[i]
        elif k==2:
            m=golomb(S,buf,P,N,C_N+42,cn[i]-3); cn[i]=m+3; cs[i]=vp
            for e in range(cn[i]):
                V[vp+2*e]=within(S,buf,P,N,C_EDGE+32,V[vp+2*e],w[i]); V[vp+2*e+1]=within(S,buf,P,N,C_EDGE+36,V[vp+2*e+1],h[i])
            vp+=2*cn[i]
        else: cn[i]=4; cs[i]=vp
    return vp
