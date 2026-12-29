"""A binary range coder with learning probabilities, and the ways to write whole numbers with it. Encoder and decoder are the same code run twice."""
import numpy as np
from numba import njit, int64, uint64, uint32, uint8, float64
# state array S: [mode, low, range, cache, cachesize, pos, code, limit]
MODE,LOW,RNG,CACHE,CS,POS,CODE,LIM=range(8)
TOP=1<<24
@njit(cache=True)
def start(S,buf,mode):
    S[MODE]=mode; S[LOW]=0; S[RNG]=0xFFFFFFFF; S[CACHE]=0; S[CS]=1; S[POS]=0; S[CODE]=0
    if mode==1:
        c=0
        for _ in range(5): c=((c<<8)|buf[S[POS]])&0xFFFFFFFF; S[POS]+=1
        S[CODE]=c
@njit(cache=True)
def shift_low(S,buf):
    low=S[LOW]
    if low<0xFF000000 or low>=(1<<32):
        carry=low>>32; t=S[CACHE]
        while True:
            buf[S[POS]]=(t+carry)&255; S[POS]+=1; t=255; S[CS]-=1
            if S[CS]==0: break
        S[CACHE]=(low>>24)&255
    S[CS]+=1; S[LOW]=(low&0x00FFFFFF)<<8
@njit(cache=True)
def finish(S,buf):
    # only as many bytes as are needed
    for _ in range(5): shift_low(S,buf)
    n=S[POS]
    while n>1 and buf[n-1]==0: n-=1
    return n
@njit(cache=True)
def bit(S,buf,P,N,c,b):
    """Code one yes or no in context c. P is the chance of a 1 in 1/65536, N how often it was seen."""
    r=S[RNG]; bound=(r>>16)*P[c]
    if S[MODE]==0:
        if b: S[RNG]=bound
        else: S[LOW]+=bound; S[RNG]=r-bound
    else:
        if S[CODE]<bound: b=1; S[RNG]=bound
        else: b=0; S[CODE]-=bound; S[RNG]=r-bound
    n=N[c]; p=P[c]
    if b: p+=(65536-p)*2//(2*n+3)
    else: p-=p*2//(2*n+3)
    P[c]=min(65536-64,max(64,p))
    if n<S[LIM]: N[c]=n+1
    while S[RNG]<TOP:
        S[RNG]=(S[RNG]<<8)&0xFFFFFFFF
        if S[MODE]==0: shift_low(S,buf)
        else: S[CODE]=((S[CODE]<<8)|buf[S[POS]])&0xFFFFFFFF; S[POS]+=1
    return b
@njit(cache=True)
def raw(S,buf,v,n):
    """n bits without a model."""
    out=0
    for k in range(n-1,-1,-1):
        r=S[RNG]>>1; S[RNG]=r
        if S[MODE]==0:
            b=(v>>k)&1
            if b: S[LOW]+=r
        else:
            if S[CODE]>=r: S[CODE]-=r; b=1
            else: b=0
        out=(out<<1)|b
        while S[RNG]<TOP:
            S[RNG]=(S[RNG]<<8)&0xFFFFFFFF
            if S[MODE]==0: shift_low(S,buf)
            else: S[CODE]=((S[CODE]<<8)|buf[S[POS]])&0xFFFFFFFF; S[POS]+=1
    return out
@njit(cache=True)
def uniform(S,buf,v,n):
    """A number from 0 to n-1, all equally likely."""
    if n<=1: return 0
    if n>1<<16:
        hi=uniform(S,buf,v>>12,((n-1)>>12)+1); lo=raw(S,buf,v&4095,12); return (hi<<12)|lo
    r=S[RNG]//n
    if S[MODE]==0: S[LOW]+=r*v
    else: v=min(S[CODE]//r,n-1); S[CODE]-=r*v
    S[RNG]=r
    while S[RNG]<TOP:
        S[RNG]=(S[RNG]<<8)&0xFFFFFFFF
        if S[MODE]==0: shift_low(S,buf)
        else: S[CODE]=((S[CODE]<<8)|buf[S[POS]])&0xFFFFFFFF; S[POS]+=1
    return v
@njit(cache=True)
def golomb(S,buf,P,N,c,v):
    """A whole number from 0 up. Uses 40 contexts from c."""
    v1=v+1; e=0
    if S[MODE]==0:
        while (v1>>(e+1))>0: e+=1
    k=0
    while True:
        b=bit(S,buf,P,N,c+min(k,15),1 if (S[MODE]==0 and k<e) else 0)
        if b==0: break
        k+=1
    e=k; out=1
    for j in range(e-1,-1,-1):
        b=(v1>>j)&1
        if j==e-1: b=bit(S,buf,P,N,c+16+min(e,11),b)
        elif j==e-2: b=bit(S,buf,P,N,c+28+min(e,11),b)
        else: b=raw(S,buf,b,1)
        out=(out<<1)|b
    return out-1
@njit(cache=True)
def signed(S,buf,P,N,c,v):
    """A whole number of either sign. Uses 42 contexts from c."""
    z=bit(S,buf,P,N,c,1 if v==0 else 0)
    if z: return 0
    s=bit(S,buf,P,N,c+1,1 if v<0 else 0); m=golomb(S,buf,P,N,c+2,abs(v)-1)+1
    return -m if s else m
@njit(cache=True)
def tree(S,buf,P,N,c,v,nb):
    """A number of nb bits by a tree of 2^nb contexts from c."""
    m=1
    for k in range(nb-1,-1,-1):
        b=bit(S,buf,P,N,c+m,(v>>k)&1); m=(m<<1)|b
    return m-(1<<nb)
