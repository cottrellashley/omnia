"""The outlines of the lands once more, each reaching 100 km under its neighbours of today, so that no slit opens between two."""
exec(open('/home/user/scratch/drift/s2.py').read().split("if __name__=='__main__':")[0])
BAND=9
def again(a):
    j,g=G[a]; p,x,own,fr,land=grid_of(a)
    if not (own&land).any(): return None
    keys=[]
    for e,simple,least in zip(OLDEST,PLAIN,LEAST):
        m=own&land&(fr>=e)
        if not m.any(): keys.append([]); continue
        wide=m|(ndimage.binary_dilation(m,D3,iterations=2)&land&own&(fr>=e))|(ndimage.binary_dilation(m,D3,iterations=BAND)&land&~own)
        keys.append([lonlats(p,q.exterior.coords[:-1]) for q in outlines(wide,p,x,x,simple,least)])
    return keys
if __name__=='__main__':
    t0=time.time(); res=pickle.load(open('/home/user/scratch/drift/res-before-bands.pkl','rb'))
    with Pool(2) as pool: got=pool.map(again,range(len(G)),chunksize=1)
    seen={}; was={}
    for r,k in zip(res,got):
        if not r: continue
        for ks in r['keys']: was[json.dumps(ks)]=sum(len(o) for o in ks)
        r['keys']=k
        for ks in k: seen[json.dumps(ks)]=sum(len(o) for o in ks)
    pickle.dump(res,open('/home/user/scratch/drift/res.pkl','wb'))
    print('took',round(time.time()-t0,1),'points in all keys that differ',sum(seen.values()),'was',sum(was.values()))
