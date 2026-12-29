exec(open('/home/user/scratch/drift/shapes.py').read())
t0=time.time(); res=[]
D3=ndimage.generate_binary_structure(2,2)
for a,(j,g) in enumerate(G):
    p,x,own,fr,land=grid_of(a)
    if not (own&land).any(): print('no land',a); res.append(None); continue
    keys=[]; before=None
    for e in OLDEST:
        m=own&land&(fr>=e)
        if not m.any(): keys.append([]); continue
        wide=ndimage.binary_dilation(m,D3,iterations=2)&land
        # only into land that belongs to others, or that is as old
        wide=m|(wide&(~own|(fr>=e)))
        o=outlines(wide,p,x,x,8.0,2500.0)
        keys.append([lonlats(p,q.exterior.coords[:-1]) for q in o])
    grows=[]
    for k,e in enumerate(OLDEST):
        hi=OLDEST[k-1] if k else 1e9
        m=own&land&(fr>=e)&(fr<hi)
        if not m.any(): grows.append([]); continue
        old=own&land&(fr>=hi) if k else np.zeros_like(m)
        wide=m|(ndimage.binary_dilation(m,D3,iterations=3)&(old|(land&~own)))
        o=outlines(wide,p,x,x,28.0,9000.0,1.2)
        out=[]
        for q in o:
            c=shapely.maximum_inscribed_circle(q).coords[0]; ring=np.array(q.exterior.coords[:-1])
            full=lonlats(p,ring); 
            if len(full)!=len(ring) or len(ring)<4: continue
            small=np.round(lonlat(p.out(np.array(c)+0.05*(ring-np.array(c)))),3).tolist()
            small=[[-180.0 if s[0]>=180 else s[0],s[1]] for s in small]
            out.append(dict(full=full,small=small,area=q.area/1e6))
        grows.append(out)
    res.append(dict(name=a,anchor=int(use[j]),keys=keys,grows=grows,middle=lonlat(p.c[None])[0].round(1).tolist()))
pickle.dump(res,open('/home/user/scratch/drift/res.pkl','wb'))
print('took',round(time.time()-t0,1))
print('points in the last key',sum(len(o) for r in res if r for o in r['keys'][-1]),'outlines',sum(len(r['keys'][-1]) for r in res if r))
seen={}; 
for r in res:
    if r:
        for k,ks in enumerate(r['keys']): seen[json.dumps(ks)]=sum(len(o) for o in ks)
print('points in all keys that differ',sum(seen.values()),'keys that differ',len(seen))
for k,e in enumerate(OLDEST): print(e,'grow',sum(len(r['grows'][k]) for r in res if r),'outlines',sum(len(o['full']) for r in res if r for o in r['grows'][k]),'points; on',sum(bool(r['grows'][k]) for r in res if r),'plates; most on one',max(sum(len(o['full']) for o in r['grows'][k]) for r in res if r))
