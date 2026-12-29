import sys,re,html
# usage: txt.py file regex context maxhits
p=sys.argv[1]; rx=re.compile(sys.argv[2],re.I); ctx=int(sys.argv[3]) if len(sys.argv)>3 else 200; mx=int(sys.argv[4]) if len(sys.argv)>4 else 6
s=open(p,'rb').read().decode('utf-8','replace')
if '<' in s[:3000]:
    s=re.sub(r'(?is)<(script|style|noscript)[^>]*>.*?</\1>',' ',s)
    s=re.sub(r'<[^>]+>',' ',s)
s=html.unescape(s); s=re.sub(r'\s+',' ',s)
last=-10**9; n=0
print("####",p.split('/')[-1],"len",len(s))
for m in rx.finditer(s):
    if m.start()<last: continue
    a=max(0,m.start()-ctx); b=min(len(s),m.end()+ctx)
    print("  >>",s[a:b]); last=b; n+=1
    if n>=mx: break
if n==0: print("  (no hit) ",s[:300])
