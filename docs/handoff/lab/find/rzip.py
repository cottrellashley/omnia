# read members of a remote ZIP by HTTP ranges
import io, urllib.request, zipfile, time
class R(io.RawIOBase):
    def __init__(s,url,block=1<<20):
        s.url=url; s.pos=0; s.block=block; s.cache={}
        r=urllib.request.Request(url,headers={'User-Agent':'research-client/1.0','Range':'bytes=0-0'})
        with urllib.request.urlopen(r,timeout=60) as x:
            cr=x.headers.get('Content-Range'); s.final=x.geturl()
            if not cr: raise SystemExit('no range support '+str(x.status))
            s.size=int(cr.split('/')[-1])
    def seekable(s): return True
    def readable(s): return True
    def tell(s): return s.pos
    def seek(s,o,w=0):
        s.pos = o if w==0 else (s.pos+o if w==1 else s.size+o); return s.pos
    def fetch(s,a,b):
        for k in range(5):
            try:
                r=urllib.request.Request(s.url,headers={'User-Agent':'research-client/1.0','Range':f'bytes={a}-{b-1}'})
                with urllib.request.urlopen(r,timeout=120) as x: return x.read()
            except Exception as e:
                time.sleep(1+2*k); err=e
        raise err
    def read(s,n=-1):
        if n<0: n=s.size-s.pos
        n=min(n,s.size-s.pos)
        if n<=0: return b''
        out=[]; p=s.pos; end=s.pos+n
        while p<end:
            bi=p//s.block
            if bi not in s.cache:
                if len(s.cache)>64: s.cache.pop(next(iter(s.cache)))
                s.cache[bi]=s.fetch(bi*s.block,min((bi+1)*s.block,s.size))
            blk=s.cache[bi]; o=p-bi*s.block
            k=min(len(blk)-o,end-p); out.append(blk[o:o+k]); p+=k
        s.pos=end; return b''.join(out)
    def readinto(s,b):
        d=s.read(len(b)); b[:len(d)]=d; return len(d)
def opened(url,block=1<<20): 
    return zipfile.ZipFile(io.BufferedReader(R(url,block),1<<16))
if __name__=='__main__':
    import sys, collections
    z=opened(sys.argv[1]); 
    n=z.infolist(); print(len(n),'members')
    c=collections.Counter(); sz=collections.Counter()
    for i in n:
        k='/'.join(i.filename.split('/')[:int(sys.argv[2]) if len(sys.argv)>2 else 2]); c[k]+=1; sz[k]+=i.compress_size
    for k in sorted(c): print(k,c[k],f'{sz[k]/1e6:.1f}MB')
