exec(open('/home/user/scratch/drift/groups.py').read())
from PIL import Image, ImageDraw
W,H=1440,720
def mask(kind,g,age):
    im=Image.new('L',(W,H),0); dr=ImageDraw.Draw(im)
    ps=set(int(use[i]) for i in g)
    for k,s in enumerate(S):
        if s['kind']==kind and s['plate'] in ps and s['from']>=age:
            r=np.array(R[k]); 
            lon=np.unwrap(np.radians(r[:,0]))*180/np.pi
            for off in (-360,0,360):
                dr.polygon([((x+off+180)*W/360,(90-y)*H/180) for x,y in zip(lon,r[:,1])],fill=1)
    return np.array(im,bool)
def globe(G,ages,size=300,view=None):
    n2=size; y,x=np.mgrid[0:n2,0:n2]; x=(x+.5)/n2*2-1; y=1-(y+.5)/n2*2; rr=x*x+y*y; on=rr<1; zz=np.sqrt(np.clip(1-rr,0,1))
    rows=[]
    for age in ages:
        m=[(j,mask('coast',g,age*1e6),mask('continent',g,age*1e6)) for j,g in G]
        row=[]
        for lon0,lat0 in ([(0,0),(120,0),(240,0)] if view is None else view):
            lo,la=np.radians([lon0,lat0]); e=np.array([-np.sin(lo),np.cos(lo),0]); f=np.array([np.cos(la)*np.cos(lo),np.cos(la)*np.sin(lo),np.sin(la)]); u=np.cross(f,e)
            v=x[...,None]*e+y[...,None]*u+zz[...,None]*f
            col=np.zeros((n2,n2,3),np.uint8); col[on]=(20,50,95)
            land=np.zeros((n2,n2),bool); crust=np.zeros((n2,n2),bool); who=np.zeros((n2,n2),int)
            k=int(round(age/5))
            for a,(j,mc,mk) in enumerate(m):
                q=QQ[j][k].copy(); q[:3]*=-1
                w=rot(np.broadcast_to(q,v.shape[:-1]+(4,)),v)
                ii=((np.degrees(np.arctan2(w[...,1],w[...,0]))+180)*W/360).astype(int)%W
                jj=np.clip(((90-np.degrees(np.arcsin(np.clip(w[...,2],-1,1))))*H/180).astype(int),0,H-1)
                l=mc[jj,ii]&on; land|=l; who[l]=a+1; crust|=mk[jj,ii]&on
            col[crust]=(60,120,150)
            rng=np.random.default_rng(3); pal=rng.integers(70,220,(len(m)+1,3)); col[land]=pal[who[land]]
            row.append(col)
        rows.append(np.concatenate(row,1))
    return rows
QQ=np.stack([Q[p] for p in use])
