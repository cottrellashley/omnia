import sys,glob,os,datetime
sys.path.insert(0,os.path.dirname(os.path.abspath(sys.argv[0])))
import numpy as np
from scipy.spatial import cKDTree
import hk_test as H
base=sys.argv[1]
# (folder, early file, late file, Cf, kl)   constants of Table 1 (supplement); mean of A and B where the file joins both
J=[('Jurua','Jurua_19871012','Jurua_20170710',.0027,20.),
   ('Jurua_2','Jurua_2_19970710','Jurua_2_20160815',.0039,22.),
   ('Purus','Purus_19870701','Purus_20170804',.0029,26.),
   ('Purus_2','Purus_2_19870726','Purus_2_20170728',.0036,22.),
   ('Jutai','Jutai_19890805','Jutai_20170802',.0072,4.),
   ('Yavari','Yavari_19880715','Yavari_20160813',.0060,2.6),
   ('Yavari','Yavari_tributary_1_19880715','Yavari_tributary_1_20160813',.0053,4.),
   ('Tarauaca','Tarauaca_20070729','Tarauaca_20170724',.0041,29.),
   ('Tarauaca','Tarauaca_Jurua_20070729','Tarauaca_Jurua_20170724',.0055,11.5),
   ('Mamore','Mamore_19861105','Mamore_19890708',.0062,90.)]
def date(s): s=s[-8:]; return datetime.date(int(s[:4]),int(s[4:6]),int(s[6:]))
def cut(x,y,crd,ds):
    n=0
    while True:
        t=cKDTree(np.c_[x,y]);p=t.query_pairs(crd,output_type='ndarray')
        if len(p)==0: return x,y,n
        lo=p.min(1);hi=p.max(1);k=(hi-lo)*ds>5*crd
        if not k.any(): return x,y,n
        lo,hi=lo[k],hi[k];i=np.argmin(lo);j=hi[lo==lo[i]].max();i=lo[i]
        x=np.r_[x[:i+1],x[j:]];y=np.r_[y[:i+1],y[j:]];x,y=H.resample(x,y,ds);n+=1
def go(x,y,W,Cf,kl,T,nst,crd=None,ds=25.):
    nc=0
    for _ in range(nst):
        x,y=H.step(x,y,W,Cf,kl,T/nst);x,y=H.resample(x,y,ds)
        if nst>1: x,y=H.smooth(x,y,11)
        if crd: x,y,c=cut(x,y,crd,ds);nc+=c
    return x,y,nc
def overlap(xt,yt,x,y,m=60):
    # keep the part of the true line that both lines cover
    t=cKDTree(np.c_[xt,yt]);a=t.query([x[0],y[0]])[1];b=t.query([x[-1],y[-1]])[1]
    a,b=min(a,b),max(a,b);return xt[a+m:b-m],yt[a+m:b-m]
def d(xt,yt,x,y): return cKDTree(np.c_[x,y]).query(np.c_[xt,yt])[0]
def st(v,W): return '%4.0f/%4.0f/%4.0f'%(np.median(v),v.mean(),np.percentile(v,90))
if __name__=='__main__':
    print('metres: median/mean/90th percentile of the distance from the TRUE line to the guessed line')
    hdr='%-24s %5s %4s | %-15s %-15s %-15s | %-6s %-6s | %s'
    print(hdr%('reach','years','W','no change','law, 1 jump','law, yearly','skill1','skillY','same without cut-off loops: nochange, 1 jump, yearly, skill1 skillY'))
    S=[]
    for back in (False,True):
        print('--- BACKWARD: guess the EARLY river from the late one' if back else '--- FORWARD: guess the LATE river from the early one')
        for f,a,b,Cf,kl in J:
            pa=f'{base}/{f}/csv_files/{a}.csv';pb=f'{base}/{f}/csv_files/{b}.csv'
            xa,ya,Wa=H.read(pa);xb,yb,Wb=H.read(pb);T=(date(b)-date(a)).days/365.25;W=Wa
            xa,ya=H.resample(xa,ya,25.);xb,yb=H.resample(xb,yb,25.)
            if back: x0,y0,xt,yt,TT=xb,yb,xa,ya,-T
            else: x0,y0,xt,yt,TT=xa,ya,xb,yb,T
            xt,yt=overlap(xt,yt,x0,y0)
            n=max(int(round(T)),1)
            x1,y1,_=go(x0,y0,W,Cf,kl,TT,1);x2,y2,nc=go(x0,y0,W,Cf,kl,TT,n,None if back else 1.0*W)
            p=d(xt,yt,x0,y0);q=d(xt,yt,x1,y1);r=d(xt,yt,x2,y2)
            ok=p<2.0*W   # points that moved less than two widths: leaves out loops made or lost by cut-offs
            sk=lambda u,v:1-(u**2).mean()/(v**2).mean()
            name=b.rsplit('_',1)[0]
            print(hdr%(name,'%.1f'%T,'%.0f'%W,st(p,W),st(q,W),st(r,W),'%.2f'%sk(q,p),'%.2f'%sk(r,p),
                  '%s %s %s %.2f %.2f  (kept %.0f%%, cuts in law %d)'%(st(p[ok],W),st(q[ok],W),st(r[ok],W),sk(q[ok],p[ok]),sk(r[ok],p[ok]),100*ok.mean(),nc)))
            S.append((back,np.median(p[ok])/W,np.median(q[ok])/W,np.median(r[ok])/W,p[ok].mean()/W,q[ok].mean()/W,r[ok].mean()/W,sk(q[ok],p[ok]),sk(r[ok],p[ok])))
    for back in (False,True):
        m=np.mean([s[1:] for s in S if s[0]==back],axis=0)
        print('BACK' if back else 'FWD ','mean over reaches, in channel widths: median nochange %.3f jump %.3f yearly %.3f | mean nochange %.3f jump %.3f yearly %.3f | skill jump %.2f yearly %.2f'%tuple(m))

