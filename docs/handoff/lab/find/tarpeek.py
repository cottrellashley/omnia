# goes through a remote tar.gz of gzipped tables without keeping it: notes the columns of each table, and keeps those that hold a year of building
import io, sys, time, tarfile, zlib, re, os, urllib.request
from concurrent.futures import ThreadPoolExecutor
url,out=sys.argv[1:3]; B=16<<20
def fetch(a,b):
    for k in range(7):
        try:
            r=urllib.request.Request(url,headers={'User-Agent':'research-client/1.0','Range':f'bytes={a}-{b-1}'})
            with urllib.request.urlopen(r,timeout=180) as x: return x.read()
        except Exception as e: err=e; time.sleep(2+3*k)
    raise err
r=urllib.request.Request(url,headers={'User-Agent':'research-client/1.0','Range':'bytes=0-0'})
with urllib.request.urlopen(r,timeout=60) as x: size=int(x.headers['Content-Range'].split('/')[-1])
print('size',size/1e9,'GB',flush=True)
class Ahead(io.RawIOBase):
    def __init__(s): s.ex=ThreadPoolExecutor(6); s.q=[]; s.next=0; s.buf=b''; s.at=0; s.got=0; s.fill()
    def fill(s):
        while len(s.q)<8 and s.next<size: s.q.append(s.ex.submit(fetch,s.next,min(s.next+B,size))); s.next+=B
    def readable(s): return True
    def readinto(s,b):
        if s.at>=len(s.buf):
            if not s.q: return 0
            s.buf=s.q.pop(0).result(); s.at=0; s.got+=len(s.buf); s.fill()
        n=min(len(b),len(s.buf)-s.at); b[:n]=s.buf[s.at:s.at+n]; s.at+=n; return n
raw=Ahead(); t0=time.time(); want=re.compile(r'year.?built|yr.?built|cnstrct|construction.?year|year.?of.?construction|builtyear',re.I)
log=open(f'{out}/tables.txt','w'); kept=0; n=0
with tarfile.open(fileobj=io.BufferedReader(raw,1<<20),mode='r|gz') as tar:
    for m in tar:
        if not m.isfile(): continue
        n+=1; f=tar.extractfile(m); head=f.read(1<<18); 
        try: text=zlib.decompressobj(31).decompress(head,1<<18)
        except zlib.error: text=head
        line=text.split(b'\n',1)[0].decode('utf8','replace')[:3000]; log.write(f'{m.name}\t{m.size}\t{line}\n'); log.flush()
        if want.search(line) and kept<6e9:
            name=re.sub(r'[^A-Za-z0-9._-]','_',os.path.basename(m.name)); g=open(f'{out}/{name}','wb'); g.write(head)
            while True:
                d=f.read(1<<20)
                if not d: break
                g.write(d)
            g.close(); kept+=m.size; print('kept',name,round(m.size/1e6,1),'MB |',line[:300],flush=True)
        if n%50==0: print(n,'tables',round(raw.got/1e9,2),'GB',round(time.time()-t0),'s',flush=True)
print('done',n,'tables',round(time.time()-t0),'s')
