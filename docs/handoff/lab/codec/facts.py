"""What is known of a building beside its outline: height, floors, use, roof, colours. Each foretold from the two nearest."""
import numpy as np
from numba import njit
from rc import *
from boxes import near
NF=10*64
@njit(cache=True)
def known(S,buf,P,N,n,X,Y,A,numeric):
    """A: [column][thing], 0 where nothing is known. numeric: 1 for a number, 0 for a word that is told by its rank."""
    for i in range(n):
        a,b=near(X,Y,i,48)
        for c in range(A.shape[0]):
            v=A[c,i]; va=A[c,a] if a>=0 else 0; vb=A[c,b] if b>=0 else va; o=c*64
            same=bit(S,buf,P,N,o+(0 if va==0 else 1)+(2 if va==vb else 0),1 if v==va else 0)
            if same: A[c,i]=va; continue
            if va!=0:
                if bit(S,buf,P,N,o+4,1 if v==0 else 0): A[c,i]=0; continue
            if numeric[c] and va!=0: A[c,i]=va+signed(S,buf,P,N,o+8,v-va)
            else: A[c,i]=1+golomb(S,buf,P,N,o+8,v-1)
