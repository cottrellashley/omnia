"""weigh.py <worktree> [git commit]: how much the 30 heaviest tiles of New York take where one look goes over into the next, by level."""
import sys, os, struct, subprocess, numpy as np
tree=sys.argv[1]; commit=sys.argv[2] if len(sys.argv)>2 else None
def data(p):
    if commit: return subprocess.run(['git','-C',tree,'show',f'{commit}:content/cosmos/earth/{p}'],capture_output=True).stdout
    f=f'{tree}/content/cosmos/earth/{p}'; return open(f,'rb').read() if os.path.exists(f) else b''
def lengths(p):
    b=data(p); at=0; out=[]
    while at+4<=len(b): n=struct.unpack_from('<I',b,at)[0]; out.append(n); at+=4+n
    return np.array(out,float)
HEAD=170
for L in range(6,12):
    row=[]
    past=lengths(f'new-york/{L}-times.folded'); first=lengths(f'new-york/{L}-first-times.folded')
    looks={y:lengths(f'new-york/{L}-{y}.folded') for y in ('1625','1720','1790','1845','1885','1925','twin')}
    n=len(looks['1625'])
    def page(y): return HEAD+looks[y]+(first if y=='1625' else past if y!='twin' else np.zeros(n))
    order=list(looks)
    for a,b in zip(order,order[1:]):
        s=page(a)+page(b); s.sort(); row.append((a+'>'+b,round(s[::-1][:30].sum()/1000,1),round(s.max()/1000,1)))
    print(L,n,row)
