# How far apart do published plate models put the same present-day continental point? (km)
import sys,gzip,os,math,itertools
import numpy as np
import xml.etree.ElementTree as ET
B=sys.argv[1]
M={'MERDITH2021':(['MERDITH2021/1000_0_rotfile_Merdith_et_al.rot'],'MERDITH2021/shapes_static_polygons_Merdith_et_al.gpmlz',1000),
 'PALEOMAP':(['PALEOMAP/PALEOMAP_PlateModel.rot'],'PALEOMAP/PALEOMAP_PlatePolygons.gpmlz',750),
 'TORSVIKCOCKS2017':(['TorsvikCocks2017/Torsvik_Cocks_HybridRotationFile.rot'],'TorsvikCocks2017/Torsvik_Cocks_2016_Terranes.gpmlz',540),
 'GOLONKA':(['GOLONKA/Phanerozoic_EarthByte.rot'],'GOLONKA/Phanerozoic_EarthByte_ContinentalRegions.gpmlz',540),
 'MATTHEWS2016m':(['MATTHEWS2016_mantle_ref/Global_EB_410-0Ma_GK07_Matthews_etal.rot'],'MATTHEWS2016_mantle_ref/Muller_etal_AREPS_2016_StaticPolygons.gpmlz',410),
 'MULLER2022':(['MULLER2022/1000_0_rotfile_Merdith_et_al_optimised.rot'],'MULLER2022/shapes_static_polygons_Merdith_et_al.gpmlz',1000),
 'SETON2012':(['SETON2012/Seton_etal_ESR2012_2012.1.rot'],'SETON2012/Seton_etal_ESR2012_StaticPolygons_2012.1.gpmlz',200)}
def v3(lat,lon):
    a,b=np.radians(lat),np.radians(lon);return np.stack([np.cos(a)*np.cos(b),np.cos(a)*np.sin(b),np.sin(a)],-1)
def quat(lat,lon,ang):
    h=math.radians(ang)/2;return np.r_[math.cos(h),math.sin(h)*v3(lat,lon)]
def mul(a,b): return np.r_[a[0]*b[0]-a[1:]@b[1:],a[0]*b[1:]+b[0]*a[1:]+np.cross(a[1:],b[1:])]
def rot(q,p):
    w,u=q[0],q[1:];return p+2*np.cross(u,np.cross(u,p)+w*p)
def slerp(a,b,f):
    c=a@b
    if c<0: b=-b;c=-c
    if c>1-1e-12: return a
    t=math.acos(min(c,1));return (math.sin((1-f)*t)*a+math.sin(f*t)*b)/math.sin(t)
def load(files):
    S={};n=0
    for f in files:
        L=None
        for line in open(os.path.join(B,f),encoding='latin-1'):
            s=line.split('!')[0].split()
            if len(s)<6: continue
            try: p,t,la,lo,an,fx=int(float(s[0])),float(s[1]),float(s[2]),float(s[3]),float(s[4]),int(float(s[5]))
            except ValueError: continue
            if p==999: continue
            n+=1;q=quat(la,lo,an)
            if L and L[0]==p and L[1]==fx and t>=L[2][-1]: L[2].append(t);L[3].append(q)
            else: L=(p,fx,[t],[q]);S.setdefault(p,[]).append(L)
    return S,n
def fin(S,p,t,depth=0):
    if p==0: return np.r_[1.,0,0,0]
    if depth>40: return None
    for _,fx,T,Q in S.get(p,[]):
        if T[0]<=t<=T[-1] and len(T)>1:
            i=min(max(int(np.searchsorted(T,t))-1,0),len(T)-2)
            while i<len(T)-2 and T[i+1]<t: i+=1
            f=0 if T[i+1]==T[i] else (t-T[i])/(T[i+1]-T[i])
            r=fin(S,fx,t,depth+1)
            if r is not None: return mul(r,slerp(Q[i],Q[i+1],f))
    return None
def polys(f):
    out=[];d=gzip.open(os.path.join(B,f)).read();root=ET.fromstring(d)
    tag=lambda e:e.tag.rsplit('}',1)[-1]
    def tm(e,name):
        for x in e.iter():
            if tag(x)==name:
                for y in x.iter():
                    if tag(y)=='timePosition':
                        s=(y.text or '').strip()
                        return 1e9 if 'distantPast' in s else (-1 if 'distantFuture' in s else float(s))
        return None
    for fm in root:
        if tag(fm)!='featureMember': continue
        pid=None;beg=None
        for x in fm.iter():
            if tag(x)=='reconstructionPlateId':
                for y in x.iter():
                    if tag(y)=='value' and (y.text or '').strip(): pid=int(float(y.text));break
            elif tag(x)=='validTime' and beg is None: beg=tm(x,'begin')
        if pid is None: continue
        for x in fm.iter():
            if tag(x)=='exterior':
                for y in x.iter():
                    if tag(y)=='posList' and y.text:
                        a=np.array(y.text.split(),float).reshape(-1,2);out.append((pid,1e9 if beg is None else beg,v3(a[:,0],a[:,1])))
    return out,len(d)
def inside(P,V):
    # winding of the ring V as seen from each point of P
    c=V.mean(0);c/=np.linalg.norm(c);r=(V@c).min();k=np.where(P@c>=max(r,-0.2)-1e-9)[0]
    if len(k)==0: return k
    p=P[k];z=np.array([0,0,1.]);e=np.cross(z,p);e/=np.linalg.norm(e,axis=1)[:,None];n=np.cross(p,e)
    a=np.arctan2(V@e.T,V@n.T);d=np.diff(np.vstack([a,a[:1]]),axis=0);d=(d+np.pi)%(2*np.pi)-np.pi
    return k[np.abs(d.sum(0))>np.pi]
N=6000;i=np.arange(N)+.5;lat=np.degrees(np.arcsin(1-2*i/N));lon=(np.degrees(np.pi*(1+5**.5)*i)+180)%360-180;P=v3(lat,lon)
D={}
print('model: poles in the rotation file, size of the files')
for m,(r,pg,tmax) in M.items():
    S,n=load(r);pl,_=polys(pg);D[m]=(S,pl,tmax)
    print('  %-17s %5d poles, %4d plates, rotation file %4.0f kB, polygons (compressed) %5.0f kB, %d polygons'%(m,n,len(S),sum(os.path.getsize(os.path.join(B,x)) for x in r)/1e3,os.path.getsize(os.path.join(B,pg))/1e3,len(pl)))
def place(m,t):
    S,pl,_=D[m];X=np.full((N,3),np.nan);done=np.zeros(N,bool);C={}
    for pid,beg,V in pl:
        if beg<t or len(V)<3: continue
        k=inside(P,V);k=k[~done[k]]
        if len(k)==0: continue
        if pid not in C: C[pid]=fin(S,pid,t)
        if C[pid] is None: continue
        X[k]=rot(C[pid],P[k]);done[k]=True
    return X
E=6371.
km=lambda a,b:E*np.arccos(np.clip((a*b).sum(1),-1,1))
def align(a,b):
    U,_,Vt=np.linalg.svd(a.T@b);R=(U@np.diag([1,1,np.sign(np.linalg.det(U@Vt))])@Vt).T;return a@R.T
for t in (0,50,100,150,200,250,300,400,500):
    ms=[m for m in M if D[m][2]>=t];X={m:place(m,t) for m in ms};ok=np.all([np.isfinite(X[m][:,0]) for m in ms],axis=0)
    al=[];rl=[];la=[];rows=[]
    for a,b in itertools.combinations(ms,2):
        A,Q=X[a][ok],X[b][ok];d=km(A,Q);e=km(align(A,Q),Q);l=np.abs(np.degrees(np.arcsin(np.clip(A[:,2],-1,1))-np.arcsin(np.clip(Q[:,2],-1,1))))
        al.append(d);rl.append(e);la.append(l);rows.append((np.median(d),np.median(e),a,b))
    al,rl,la=map(np.concatenate,(al,rl,la))
    print('%3d Ma: %d models, %d continental points | median %5.0f km, mean %5.0f, 90%% %5.0f | latitude only: median %4.1f deg, 90%% %4.1f | after turning the whole globe to fit best: median %5.0f km, 90%% %5.0f'%(t,len(ms),ok.sum(),np.median(al),al.mean(),np.percentile(al,90),np.median(la),np.percentile(la,90),np.median(rl),np.percentile(rl,90)))
    if t in (100,250,500):
        for r in sorted(rows): print('        %-17s %-17s median %5.0f km   best-fit %5.0f km'%(r[2],r[3],r[0],r[1]))
