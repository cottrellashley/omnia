exec(open('/home/user/scratch/drift/gaps.py').read().split("if __name__=='__main__':")[0])
def disc(r): 
    k=np.arange(-r,r+1); return (k[:,None]**2+k[None]**2)<=r*r
def pools(covered,H,close=75.0,big=1.0e7):
    """Deep water with no way out to an ocean that is wider than 150 km."""
    deep=~(covered|(H>-200)); px=np.pi*6371/Hg
    # distance to the crust on the ball, by a tree
    pts=VG[~deep]; g=VG[deep]; d,_=cKDTree(pts).query(g); km=2*np.arcsin(np.clip(d/2,0,1))*6371
    wide=np.zeros_like(deep); wide[deep]=km>close
    lab,n=ndimage.label(np.concatenate([wide,wide],1),D3); area=(px)**2*np.cos(lag)[:,None]*np.ones((1,Wg))
    a2=np.concatenate([area,area],1); size=ndimage.sum(a2,lab,np.arange(n+1)); ocean=np.isin(lab,np.nonzero(size>big)[0])&(lab>0); ocean=ocean[:,:Wg]|ocean[:,Wg:]
    # deep water nearer than 150 km to the open ocean belongs to it
    do,_=cKDTree(VG[ocean]).query(g); near=2*np.arcsin(np.clip(do/2,0,1))*6371<=close*2.2
    pool=np.zeros_like(deep); pool[deep]=~near
    return pool
def one(ma):
    covered,H=masks(ma); return ma,covered,H,pools(covered,H)
if __name__=='__main__':
    t0=time.time(); ages=[int(a) for a in sys.argv[1].split(',')]
    with Pool(4) as pool: got=pool.map(one,ages,chunksize=1)
    from PIL import Image, ImageDraw
    tiles=[]
    for ma,c,H,p in got:
        im=np.zeros((Hg,Wg,3),np.uint8)+np.array([20,40,90],np.uint8); im[c]=(150,130,90); im[(H>-200)&(H<=0)]=(60,150,170); im[H>0]=(230,120,60); im[p]=(255,60,255)
        I=Image.fromarray(im); ImageDraw.Draw(I).text((5,5),f'{ma}',fill=(255,255,255)); tiles.append(I)
        lab,n=ndimage.label(p,D3); area=(np.pi*6371/Hg)**2*np.cos(lag)[:,None]*np.ones((1,Wg))
        print(ma,sorted([(int(area[lab==s].sum()/1000),int(np.degrees(log[np.nonzero(lab==s)[1]]).mean()),int(np.degrees(lag[np.nonzero(lab==s)[0]]).mean())) for s in range(1,n+1) if area[lab==s].sum()>4e4],reverse=True)[:12])
    cols=2; rowsn=(len(tiles)+1)//2; S=Image.new('RGB',(cols*Wg,rowsn*Hg))
    for n,t in enumerate(tiles): S.paste(t,((n%cols)*Wg,(n//cols)*Hg))
    S.save(sys.argv[2]); print('took',round(time.time()-t0,1))
