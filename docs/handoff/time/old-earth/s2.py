exec(open('/home/user/scratch/drift/shapes.py').read())
import sys
from multiprocessing import Pool
D3=ndimage.generate_binary_structure(2,2)
# Nobody knows the coasts of so long ago, so the older an outline is, the plainer it is drawn: how far it may stray, and the least land, in km and km2.
PLAIN=[25,25,25,22,20,18,16,14,12,10,8,8]; LEAST=[9000,9000,9000,8000,7000,6000,5000,5000,4000,3000,2500,2500]
def one(a):
    j,g=G[a]; p,x,own,fr,land=grid_of(a)
    if not (own&land).any(): return None
    keys=[]
    for e,simple,least in zip(OLDEST,PLAIN,LEAST):
        m=own&land&(fr>=e)
        if not m.any(): keys.append([]); continue
        wide=ndimage.binary_dilation(m,D3,iterations=2)&land
        wide=m|(wide&(~own|(fr>=e)))
        o=outlines(wide,p,x,x,simple,least)
        keys.append([lonlats(p,q.exterior.coords[:-1]) for q in o])
    grows=[]
    for k,e in enumerate(OLDEST):
        hi=OLDEST[k-1] if k else 1e9
        m=own&land&(fr>=e)&(fr<hi)
        if not m.any(): grows.append([]); continue
        old=own&land&(fr>=hi) if k else np.zeros_like(m)
        wide=m|(ndimage.binary_dilation(m,D3,iterations=3)&(old|(land&~own)))
        o=outlines(wide,p,x,x,28.0,9000.0,1.2); out=[]
        for q in o:
            c=shapely.maximum_inscribed_circle(q).coords[0]; ring=np.array(q.exterior.coords[:-1]); full=lonlats(p,ring)
            if len(full)!=len(ring) or len(ring)<4: continue
            small=np.round(lonlat(p.out(np.array(c)+0.05*(ring-np.array(c)))),3).tolist()
            out.append(dict(full=full,small=[[-180.0 if s[0]>=180 else s[0],s[1]] for s in small],area=q.area/1e6))
        grows.append(out)
    own_e=[float(((own&land&(fr>=e)).sum()*STEP_KM**2)/1e6) for e in OLDEST]
    return dict(name=a,anchor=int(use[j]),keys=keys,grows=grows,middle=lonlat(p.c[None])[0].round(1).tolist(),land=own_e)
if __name__=='__main__':
    t0=time.time()
    with Pool(4) as pool: res=pool.map(one,range(len(G)),chunksize=1)
    pickle.dump(res,open('/home/user/scratch/drift/res.pkl','wb'))
    print('took',round(time.time()-t0,1)); seen={}
    for r in res:
        if r:
            for ks in r['keys']: seen[json.dumps(ks)]=sum(len(o) for o in ks)
    print('points in all keys that differ',sum(seen.values()),'keys that differ',len(seen),'without land',[i for i,r in enumerate(res) if not r])
    for r in sorted([r for r in res if r],key=lambda r:-r['land'][-1]): print(r['name'],r['anchor'],r['middle'],'%.2f'%r['land'][-1],'oldest',next(e for e,l in zip(OLDEST,r['land']) if l>0),'points now',sum(len(o) for o in r['keys'][-1]),'outlines',len(r['keys'][-1]))
