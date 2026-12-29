import sys,re
src=open(sys.argv[2]).read();src=src[:src.index("for t in (0,50,100")]     # same functions and data as before
exec(src)
def where(m,lon,lat,t,anchor=0):
    S,pl,_=D[m];p=v3(np.array([lat]),np.array([lon]))
    for pid,beg,V in pl:
        if beg>=t and len(V)>2 and len(inside(p,V)):
            q=fin(S,pid,t)
            if q is None: continue
            if anchor: a=fin(S,anchor,t);q=mul(a*np.r_[1,-1,-1,-1],q)
            x=rot(q,p)[0];return pid,round(float(np.degrees(np.arctan2(x[1],x[0]))),2),round(float(np.degrees(np.arcsin(x[2]))),2)
print('my answers, 140 Ma, points (lon 95, lat 54) and (142, -33)')
for m in M: print('  %-17s'%m,where(m,95,54,140),where(m,142,-33,140))
S=D['TORSVIKCOCKS2017'][0]
for t in (50,100,250,400,500):
    a=fin(S,1,t);print('  TorsvikCocks plate 1 against 0 at %d Ma: %s'%(t,None if a is None else 'turned by %.1f deg'%math.degrees(2*math.acos(min(1,abs(a[0]))))))
# the four models that the published comparisons use; Torsvik-Cocks held to plate 1 (its palaeomagnetic frame) as well as to 0
F=['MERDITH2021','PALEOMAP','TORSVIKCOCKS2017','GOLONKA']
def place2(m,t,anchor):
    X=place(m,t)
    if anchor:
        a=fin(D[m][0],anchor,t)
        if a is not None: k=np.isfinite(X[:,0]);X[k]=rot(a*np.r_[1,-1,-1,-1],X[k])
    return X
for anc in (0,1):
    print('FOUR MODELS, Torsvik-Cocks anchor',anc)
    for t in (50,100,150,200,250,300,350,400,450,500):
        X={m:place2(m,t,anc if m.startswith('TORS') else 0) for m in F};ok=np.all([np.isfinite(X[m][:,0]) for m in F],axis=0);al=[];la=[];rl=[]
        for a,b in itertools.combinations(F,2):
            A,Q=X[a][ok],X[b][ok];al.append(km(A,Q));la.append(np.abs(np.degrees(np.arcsin(np.clip(A[:,2],-1,1))-np.arcsin(np.clip(Q[:,2],-1,1)))));rl.append(km(align(A,Q),Q))
        q=[np.median(x) for x in al];al,la,rl=map(np.concatenate,(al,la,rl))
        print('  %3d Ma: median %5.0f km (pairs %s) 90%% %5.0f | latitude median %4.1f 90%% %4.1f deg | best-fit median %5.0f 90%% %5.0f km'%(t,np.median(al),'/'.join('%.0f'%z for z in q),np.percentile(al,90),np.median(la),np.percentile(la,90),np.median(rl),np.percentile(rl,90)))
