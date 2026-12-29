import sys;sys.path.insert(0,sys.argv[1])
import warnings;warnings.filterwarnings('ignore')
import numpy as np,rdata
from scipy.optimize import least_squares
from scipy.spatial import cKDTree
g=sys.argv[2];db=rdata.read_rda(g+'/rfia/data/fiaRI.rda');db=db[list(db)[0]]
T,C,P=db['TREE'],db['COND'],db['PLOT'];print('tables',{k:getattr(v,'shape',None) for k,v in db.items() if k in('TREE','COND','PLOT')})
num=lambda s:np.array([np.nan if x is None else float(x) if str(x) not in('nan','NA','<NA>','') else np.nan for x in s])
tp=num(T['PLT_CN']);dia=num(T['DIA'])*2.54;ht=num(T['HT'])*.3048;st=num(T['STATUSCD']);tpa=num(T['TPA_UNADJ'])*2.47105
cp=num(C['PLT_CN']);age=num(C['STDAGE']);cs=num(C['COND_STATUS_CD']);pr=num(C['CONDPROP_UNADJ'])
pc=num(P['CN']);yr=num(P['MEASYEAR']);pv=num(P['PREV_PLT_CN']) if 'PREV_PLT_CN' in P else np.full(len(pc),np.nan)
S={}
for i in range(len(cp)):
    if cs[i]==1 and pr[i]>.98:
        k=(tp==cp[i])&(st==1)&(dia>=12.7)&np.isfinite(tpa)&(tpa>0)
        if k.sum()>=10:
            d,w,h=dia[k],tpa[k],ht[k];N=w.sum();q=np.sqrt((w*d*d).sum()/N);o=np.argsort(-d)[:max(3,k.sum()//5)]
            S[cp[i]]=dict(age=age[i],N=N,q=q,ba=N*np.pi*(q/200)**2,top=np.nanmean(h[o]),d=np.sort(d),n=k.sum())
y=dict(zip(pc,yr));prev=dict(zip(pc,pv));L=list(S.values());print('Rhode Island inventory: forest plots with one stand and 10+ trees:',len(L),'years',np.nanmin(yr),np.nanmax(yr))
A=np.array([s['age'] for s in L]);rng=np.random.default_rng(2)
def cvfit(name,v,unit):
    k=np.isfinite(A)&(A>5)&np.isfinite(v);a,b=A[k],v[k];f=rng.integers(0,5,len(a));p=np.zeros(len(a));m=np.zeros(len(a))
    cr=lambda t,x:np.exp(t[0])*(1-np.exp(-np.exp(t[1])*x))**np.exp(t[2])
    for q in range(5):
        r=least_squares(lambda t:cr(t,a[f!=q])-b[f!=q],[np.log(b.max()),np.log(.04),0.],bounds=([-3,-7,-3],[9,1,3]));p[f==q]=cr(r.x,a[f==q]);m[f==q]=b[f!=q].mean()
    e=np.sqrt(((p-b)**2).mean());e0=np.sqrt(((m-b)**2).mean());print('  %-26s from AGE alone (Chapman-Richards, held-out): RMSE %.1f %s = %.0f%% of the mean; using only the mean %.1f; variance explained %.2f; max %.1f rate %.3f/yr shape %.2f (n=%d)'%(name,e,unit,100*e/b.mean(),e0,1-e*e/e0/e0,np.exp(r.x[0]),np.exp(r.x[1]),np.exp(r.x[2]),len(a)))
cvfit('height of the big trees',np.array([s['top'] for s in L]),'m');cvfit('mean diameter (quadratic)',np.array([s['q'] for s in L]),'cm');cvfit('basal area',np.array([s['ba'] for s in L]),'m2/ha');cvfit('trees per hectare',np.array([s['N'] for s in L]),'/ha')
x=np.log([s['q'] for s in L]);z=np.log([s['N'] for s in L]);print('  ln N against ln mean diameter: slope %.2f (Reineke limit -1.605), r %.2f'%(np.polyfit(x,z,1)[0],np.corrcoef(x,z)[0,1]))
# size distribution from TWO numbers: count and mean diameter, with one shape for all stands
u=(np.arange(200)+.5)/200;id_=np.arange(len(L));f=rng.integers(0,5,len(L));E=[];E0=[];I=[];I0=[]
for q in range(5):
    pool=np.concatenate([(s['d']-12.7)/(s['q']-12.7+1e-9) for i,s in enumerate(L) if f[i]!=q and s['q']>13.5])
    for i,s in enumerate(L):
        if f[i]==q and s['q']>13.5:
            n=s['n'];uu=(np.arange(n)+.5)/n;gs=12.7+(s['q']-12.7)*np.quantile(pool,uu);E.append(np.abs(gs-s['d']).mean()/s['d'].mean())
            r=np.sort(12.7+(s['q']-12.7)*rng.choice(pool,n));E0.append(np.abs(r-gs).mean()/s['d'].mean())
            b=np.arange(12.7,150,5);I.append(np.abs(np.histogram(gs,b)[0]-np.histogram(s['d'],b)[0]).sum()/n);I0.append(np.abs(np.histogram(gs,b)[0]-np.histogram(r,b)[0]).sum()/n)
print('  sizes of the trees from count + mean diameter only: mean error per ranked tree %.1f%% of the diameter; share of trees in a wrong 5 cm class %.0f%%. Pure chance would give %.1f%% and %.0f%%'%(100*np.mean(E),50*np.mean(I),100*np.mean(E0),50*np.mean(I0)))
pr_=[(S[prev[c]],S[c],y[c]-y[prev[c]]) for c in S if prev.get(c) in S and y[c]>y[prev[c]]]
if pr_:
    dt=np.array([p[2] for p in pr_]);print('  measured twice: %d pairs of visits, %.1f years apart on average'%(len(pr_),dt.mean()));h=rng.integers(0,2,len(pr_))
    for nm in('ba','N','q'):
        a=np.array([p[0][nm] for p in pr_]);b=np.array([p[1][nm] for p in pr_]);g_=(np.log(b/a)/dt);pz=np.zeros(len(a))
        for q in(0,1):
            c=np.polyfit(np.log(a[h!=q]),g_[h!=q],1);pz[h==q]=a[h==q]*np.exp(np.polyval(c,np.log(a[h==q]))*dt[h==q])
        rm=lambda e:np.sqrt((e**2).mean());print('    %-3s mean %.1f: RMSE no change %.2f (%.1f%%), growth law %.2f (%.1f%%), skill %.2f'%(nm,b.mean(),rm(a-b),100*rm(a-b)/b.mean(),rm(pz-b),100*rm(pz-b)/b.mean(),1-(rm(pz-b)/rm(a-b))**2))
print('PLACES OF TREES in mapped plots: Clark-Evans R (1 = pure chance, above 1 = spaced out, below 1 = clumped)')
for nm,sc in (('longleaf',1),('waka',1),('spruces',1),('finpines',1),('nztrees',.3048),('lansing',281.6),('bei',1)):
    try:
        o=rdata.read_rda(g+f'/spatdata/data/{nm}.rda');o=o[nm] if nm in o else o[list(o)[0]];px,py=np.array(o['x'],float)*sc,np.array(o['y'],float)*sc
        Lx,Ly=np.ptp(px),np.ptp(py);AA=Lx*Ly;n=len(px);d=cKDTree(np.c_[px,py]).query(np.c_[px,py],k=2)[0][:,1];e=.5*np.sqrt(AA/n)+(.0514+.041/np.sqrt(n))*2*(Lx+Ly)/n
        print('  %-9s %5d trees, %6.0f per ha, nearest neighbour %.2f m, by chance %.2f m, R = %.2f'%(nm,n,n/AA*1e4,d.mean(),e,d.mean()/e))
    except Exception as ex: print('  ',nm,'not read:',repr(ex)[:120])
