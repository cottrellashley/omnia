"""Tiles of buildings to bytes and back."""
import numpy as np
from boxes import *
from rc import *
def gather(s,idx,order):
    """The corners of the things of a tile in the order in which they are written."""
    V=[]; 
    for i in idx[order]:
        k=s['kind'][i]
        if k==1: V.append(s['R'][s['base'][i]:s['base'][i]+s['cn'][i]])
        elif k==2: V.append(s['FV'][s['base'][i]:s['base'][i]+2*s['cn'][i]])
    return np.concatenate(V) if V else np.zeros(0,np.int64)
def fresh(prior=None):
    if prior is None: return np.full(NCTX,32768,np.int64),np.zeros(NCTX,np.int64)
    return prior[0].copy(),prior[1].copy()
def encode(s,idx,ix,iy,K,G,PN,limit=255):
    """ix, iy: places in whole steps from the corner of the tile."""
    P,N=PN; S=np.zeros(8,np.int64); S[LIM]=limit; buf=np.zeros(64+len(idx)*200,np.uint8); start(S,buf,0); n=len(idx); OX=np.zeros(n,np.int64); OY=OX.copy()
    order=places(S,buf,P,N,ix,iy,n,K,OX,OY); a=[s[k][idx][order].copy() for k in ('kind','hole','ang','w','h','cn')]; V=gather(s,idx,order); V=np.concatenate([V,np.zeros(64,np.int64)]); cs=np.zeros(n,np.int64)
    mid=S[POS]+S[CS]
    facts(S,buf,P,N,n,G,OX,OY,a[0],a[1],a[2],a[3],a[4],a[5],cs,V); m=finish(S,buf); return buf[:m].copy(),mid,order
def decode(b,n,K,G,PN,limit=255):
    P,N=PN; S=np.zeros(8,np.int64); S[LIM]=limit; buf=np.concatenate([b,np.zeros(16,np.uint8)]); start(S,buf,1); OX=np.zeros(n,np.int64); OY=OX.copy(); z=np.zeros(1,np.int64)
    places(S,buf,P,N,z,z,n,K,OX,OY); a=[np.zeros(n,np.int64) for _ in range(6)]; cs=np.zeros(n,np.int64); V=np.zeros(n*60+4096,np.int64); vp=facts(S,buf,P,N,n,G,OX,OY,a[0],a[1],a[2],a[3],a[4],a[5],cs,V); return OX,OY,a,cs,V[:vp]
def cut(X,Y,q,most,Kmax=22,Kmin=8):
    """Squares that hold at most so many things. X, Y in metres. Returns index lists with corner and size."""
    ix=np.rint(X/q).astype(np.int64); iy=np.rint(Y/q).astype(np.int64); x0=ix.min(); y0=iy.min(); out=[]; st=[(0,0,Kmax,np.arange(len(X)))]
    ix=ix-x0; iy=iy-y0
    while st:
        a,b,k,i=st.pop()
        if len(i)==0: continue
        if len(i)<=most or k<=Kmin: 
            # the smallest square that is needed
            out.append((i,ix[i]-a,iy[i]-b,k)); continue
        h=1<<(k-1); l=ix[i]<a+h; d=iy[i]<b+h
        for u,v,m in ((a,b,l&d),(a+h,b,~l&d),(a,b+h,l&~d),(a+h,b+h,~l&~d)): st.append((u,v,k-1,i[m]))
    return out
