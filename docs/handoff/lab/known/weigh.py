"""What the 30 heaviest tiles of a level take with a quarter of the ground before over them: weigh.py <content folder> <before folder>"""
import sys,os,struct,numpy as np
content,before=sys.argv[1:3]
def lengths(p):
    b=open(p,'rb').read(); at=0; out=[]
    while at+4<=len(b): n,=struct.unpack_from('<I',b,at); out.append(n); at+=4+n
    return np.array(out,float)
for L in range(5):
    A=[]
    for f in range(6):
        n=2**L; own=lengths(f'{content}/{L}-{f}.folded'); t=f'{content}/{L}-{f}-times.folded'; tm=lengths(t) if os.path.exists(t) else np.zeros(n*n)
        o=max(0,min(3,L-1)); d=2**(L-o); old=lengths(f'{before}/{o}-{f}.folded').reshape(2**o,2**o)
        A.append(np.stack([own.reshape(n,n),tm.reshape(n,n),np.kron(old,np.ones((d,d)))/d**2],-1).reshape(-1,3))
    A=np.concatenate(A)/1024; s=A.sum(1); top=np.argsort(-s)[:30]; k=np.sort(A[:,:2].sum(1))[::-1][:30].sum()
    print('before of its own: most',round(lengths(f'{before}/{min(L,3)}-1.folded').max()/1024,1),'| level',L,'tiles',len(A),'| today',round(k),'KB | with before',round(s[top].sum()),'KB of 720 | of that before',round(A[top,2].sum()),'| over 24 KB',(s>24).sum(),'most',round(s.max(),1),'| before at most',round(A[:,2].max(),1))
