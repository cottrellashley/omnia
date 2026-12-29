# Test of the Howard-Knutson law (as in Sylvester et al. 2019) on real centrelines at two dates.
import sys,os,glob,datetime
import numpy as np
from scipy.signal import savgol_filter, lfilter
from scipy.interpolate import splprep, splev
from scipy.spatial import cKDTree
import csv
def read(f):
    r=list(csv.reader(open(f)));h=[c.strip() for c in r[0]]
    col={c:i for i,c in enumerate(h)}
    def g(n):
        out=[]
        for row in r[1:]:
            try: out.append(float(row[col[n]]))
            except Exception: out.append(np.nan)
        return np.array(out)
    x,y,w=g('centerline_x'),g('centerline_y'),g('width (m)')
    ok=np.isfinite(x)&np.isfinite(y)
    return x[ok],y[ok],np.nanmean(w)
def resample(x,y,ds):
    d=np.hypot(np.diff(x),np.diff(y));k=np.hstack((True,d>1e-6));x,y=x[k],y[k]
    s=np.hstack((0,np.cumsum(np.hypot(np.diff(x),np.diff(y)))))
    n=max(int(s[-1]/ds),10);t=np.linspace(0,s[-1],n)
    return np.interp(t,s,x),np.interp(t,s,y)
def smooth(x,y,win):
    return savgol_filter(x,win,3),savgol_filter(y,win,3)
def curv(x,y):
    dx=np.gradient(x);dy=np.gradient(y);ddx=np.gradient(dx);ddy=np.gradient(dy)
    return (dx*ddy-dy*ddx)/((dx**2+dy**2)**1.5)
def rate(x,y,W,Cf,kl,win=71):
    D=(W/18.8)**0.7092
    ds=np.mean(np.hypot(np.diff(x),np.diff(y)))
    c=savgol_filter(curv(x,y),win,3)
    R0=kl*W*c
    a=np.exp(-2*Cf/D*ds)
    num=lfilter([1.],[1.,-a],R0);den=lfilter([1.],[1.,-a],np.ones_like(R0))
    return -1.0*R0+2.5*num/den
def step(x,y,W,Cf,kl,dt):
    R1=rate(x,y,W,Cf,kl)
    dx=np.gradient(x);dy=np.gradient(y);L=np.hypot(dx,dy)
    # outward of the bend: for positive curvature (left turn) the bank moves to the right
    return x+R1*dt*dy/L, y-R1*dt*dx/L
def cutoffs(x,y,ds,crd):
    # remove loops whose two limbs come nearer than crd
    n=len(x);tree=cKDTree(np.c_[x,y]);gap=int(max(4*crd/ds,20));cut=0;i=0;keep=np.ones(n,bool)
    while i<n:
        if keep[i]:
            js=[j for j in tree.query_ball_point([x[i],y[i]],crd) if j>i+gap]
            if js:
                j=max(js)
                s=(j-i)*ds
                keep[i+1:j]=False;cut+=1;i=j;continue
        i+=1
    return x[keep],y[keep],cut
def run(x,y,W,Cf,kl,years,nst,cr=None,ds=25.):
    x,y=x.copy(),y.copy();nc=0
    for _ in range(nst):
        x,y=step(x,y,W,Cf,kl,years/nst)
        x,y=resample(x,y,ds)
        if nst>1: x,y=smooth(x,y,11)
        if cr:
            x,y,c=cutoffs(x,y,ds,cr);nc+=c
            if c: x,y=resample(x,y,ds)
    return x,y,nc
def dist(xa,ya,xb,yb,trim=40):
    # from each point of the true line to the nearest point of the guessed line
    t=cKDTree(np.c_[xb,yb]);d,_=t.query(np.c_[xa,ya]);return d[trim:-trim]
if __name__=='__main__':
    base=sys.argv[1]
    P=eval(sys.argv[2]) if len(sys.argv)>2 else None
    tab={ # segment: (Cf,kl) from Table 1 of the supplement
     'Jurua_19871012':(0.0027,20.),'Jurua_2_':(0.0039,22.),'Purus_2_':(0.0036,22.),'Purus_1':(0.0029,26.)}
    for d in sorted(glob.glob(base+'/*/csv_files')):
        fs=sorted(glob.glob(d+'/*.csv'));print(d.split('/')[-2],[os.path.basename(f) for f in fs])
        for f in fs:
            x,y,W=read(f);L=np.hypot(np.diff(x),np.diff(y)).sum()
            print('   ',os.path.basename(f),'n',len(x),'L km %.0f'%(L/1e3),'W %.0f'%W,'sinuosity %.2f'%(L/np.hypot(x[-1]-x[0],y[-1]-y[0])))
