exec(open('/home/user/scratch/drift/s2.py').read().split("if __name__=='__main__':")[0])
MOST=56
def coarse(a):
    """What grows on a piece in each stretch, plain enough that its corners can be followed one by one."""
    p,x,own,fr,land=grid_of(a); grows=[]
    for k,e in enumerate(OLDEST):
        hi=OLDEST[k-1] if k else 1e9
        m=own&land&(fr>=e)&(fr<hi)
        if not m.any(): grows.append([]); continue
        old=own&land&(fr>=hi) if k else np.zeros_like(m)
        wide=m|(ndimage.binary_dilation(m,D3,iterations=3)&(old|(land&~own)))
        for simple in (28,40,55,75,100):
            o=outlines(wide,p,x,x,simple,20000.0,1.5)
            if sum(len(q.exterior.coords)-1 for q in o)<=MOST: break
        out=[]
        for q in o: 
            r=turnable(p,q)
            if r: out.append(r)
        grows.append(out)
    # all of the land when plants came, to be drawn back from the coasts
    m=own&land&(fr>=440)
    for simple in (28,40,55,75,100):
        o=outlines(ndimage.binary_dilation(m,D3,iterations=2)&land,p,x,x,simple,20000.0,1.5)
        if sum(len(q.exterior.coords)-1 for q in o)<=MOST+10: break
    return grows,[r for r in (turnable(p,q) for q in o) if r]
def turnable(p,q):
    c=np.array(shapely.maximum_inscribed_circle(q).coords[0]); ring=np.array(q.exterior.coords[:-1]); full=lonlats(p,ring)
    if len(full)!=len(ring) or len(ring)<4: return None
    small=np.round(lonlat(p.out(c+0.05*(ring-c))),3).tolist()
    return dict(full=full,small=[[-180.0 if s[0]>=180 else s[0],s[1]] for s in small],area=q.area/1e6)
if __name__=='__main__':
    t0=time.time(); res=pickle.load(open('/home/user/scratch/drift/res.pkl','rb'))
    with Pool(4) as pool: got=pool.map(coarse,range(len(G)),chunksize=1)
    for r,(g,w) in zip(res,got): r['grows']=g; r['wither']=w
    pickle.dump(res,open('/home/user/scratch/drift/res.pkl','wb')); print('took',round(time.time()-t0,1))
    for k,e in enumerate(OLDEST): print(e,sum(len(r['grows'][k]) for r in res),'outlines',sum(len(o['full']) for r in res for o in r['grows'][k]),'points on',sum(bool(r['grows'][k]) for r in res),'plates; most',max(sum(len(o['full']) for o in r['grows'][k]) for r in res))
    print('wither',sum(len(r['wither']) for r in res),sum(len(o['full']) for r in res for o in r['wither']),max(sum(len(o['full']) for o in r['wither']) for r in res))
