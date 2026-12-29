import sys,csv,glob,os
import numpy as np
from scipy.optimize import least_squares
f=glob.glob(sys.argv[1]+'/*.csv')[0];e=glob.glob(sys.argv[2]+'/*.csv')[0]
r=csv.reader(open(f,encoding='latin-1'));h=next(r);ix={c:i for i,c in enumerate(h)};print('Tallo columns',h)
fl=lambda s:float(s) if s not in('','NA') else np.nan
R=[(fl(a[ix['stem_diameter_cm']]),fl(a[ix['height_m']]),fl(a[ix['crown_radius_m']]),a[ix['species']],a[ix['latitude']],a[ix['longitude']],a[ix['tree_id']],a[ix['height_outlier']] if 'height_outlier' in ix else 'N',a[ix['crown_radius_outlier']] if 'crown_radius_outlier' in ix else 'N') for a in r]
D=np.array([x[0] for x in R]);H=np.array([x[1] for x in R]);C=np.array([x[2] for x in R]);sp=np.array([x[3] for x in R]);site=np.array([(x[4][:6]+'_'+x[5][:6]) for x in R])
oh=np.array([x[7] for x in R])!='Y';oc=np.array([x[8] for x in R])!='Y'
r=csv.reader(open(e,encoding='latin-1'));h=next(r);ie={c:i for i,c in enumerate(h)};print('environment columns',h)
env={a[ie['tree_id']]:a[ie['biome']] if 'biome' in ie else '' for a in r};bi=np.array([env.get(x[6],'') for x in R])
print('trees',len(D),'with height',np.isfinite(H).sum(),'with crown',np.isfinite(C).sum(),'sites',len(set(site)))
rng=np.random.default_rng(1)
def rep(n,y,p):
    e=np.log(p)-np.log(y);print('    %-58s spread of ln error %.3f (about %+.0f%%/%+.0f%%), median abs error %4.1f%%, RMSE %.2f m, bias %+.1f%%, R2(ln) %.2f'%(n,e.std(),100*(np.exp(e.std())-1),100*(np.exp(-e.std())-1),100*np.median(np.abs(np.exp(e)-1)),np.sqrt(((p-y)**2).mean()),100*(np.exp(e.mean())-1),1-(e**2).sum()/((np.log(y)-np.log(y).mean())**2).sum()))
def test(name,Y,good):
    k=np.isfinite(D)&np.isfinite(Y)&(D>=10)&(Y>0)&good;d,y,s,g,b=D[k],Y[k],site[k],sp[k],bi[k];x=np.log(d);ly=np.log(y)
    us,inv=np.unique(s,return_inverse=True);fold=rng.integers(0,5,len(us))[inv]   # hold out WHOLE sites
    print(name,'trees >= 10 cm:',len(d),'sites',len(us),'species',len(set(g)))
    p=np.zeros(len(d));pc=np.zeros(len(d));pb=np.zeros(len(d))
    for q in range(5):
        tr=fold!=q;te=~tr
        A=np.polyfit(x[tr],ly[tr],1);p[te]=np.exp(np.polyval(A,x[te]))
        cr=lambda t,d:np.log(1.3*(name=='HEIGHT')+np.exp(t[0])*(1-np.exp(-np.exp(t[1])*d))**np.exp(t[2]))
        sub=rng.choice(np.where(tr)[0],min(60000,tr.sum()),False)
        o=least_squares(lambda t:cr(t,d[sub])-ly[sub],[np.log(35. if name=='HEIGHT' else 8.),np.log(.02),0.]);pc[te]=np.exp(cr(o.x,d[te]))
        for u in set(b[te]):
            m=tr&(b==u);A2=np.polyfit(x[m],ly[m],1) if m.sum()>200 else A;w=te&(b==u);pb[w]=np.exp(np.polyval(A2,x[w]))
    print('    power law:  ln Y = %.3f + %.3f ln D(cm);  Chapman-Richards: max %.1f m, rate %.4f /cm, shape %.2f'%(A[1],A[0],np.exp(o.x[0]),np.exp(o.x[1]),np.exp(o.x[2])))
    rep('one power law for the world, unseen sites',y,p);rep('one Chapman-Richards curve for the world, unseen sites',y,pc);rep('one power law for each biome, unseen sites',y,pb)
    # one number for each site: the shift of the world curve, learned on 10 trees of the site, scored on the others
    order=rng.permutation(len(d));rank=np.zeros(len(d),int);cnt={}
    for i in order: rank[i]=cnt.get(inv[i],0);cnt[inv[i]]=rank[i]+1
    n=np.bincount(inv);use=n[inv]>=30;tr=use&(rank<10);te=use&~tr
    sh=np.bincount(inv[tr],(ly-np.log(pc))[tr],len(us))/np.maximum(np.bincount(inv[tr],minlength=len(us)),1)
    rep('  same trees: world curve only (sites with 30+ trees)',y[te],pc[te]);rep('  same trees: world curve + ONE number per site',y[te],(pc*np.exp(sh[inv]))[te])
test('HEIGHT',H,oh);test('CROWN RADIUS',C,oc)
