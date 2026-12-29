"""The sheets of the ground before at levels 0 to 3, with one date for the shore and one for the colours: sheets_before.py -> drawn/<level>-<face>-{colour,ground}.png and drawn/sheets.json"""
import numpy as np,cv2,json,os,sys,time
from concurrent.futures import ProcessPoolExecutor
from scipy.ndimage import distance_transform_edt
D='/home/user/lab/globe/'; W=2112
def half(q,k): return q if k==1 else q.reshape(q.shape[0]//k,k,q.shape[1]//k,k,*q.shape[2:]).mean((1,3))
def smooth_fill(q,k):
    """Goes on smoothly from where something is told, because the rest is never seen and should weigh nothing."""
    h,w=k.shape; out=np.zeros_like(q); left=np.ones((h,w),np.float32); k=k.astype(np.float32)
    for n in(4,12,40,160):
        c=max(1,n//4); s=(max(2,w//c),max(2,h//c)); bl=lambda p: cv2.resize(cv2.GaussianBlur(cv2.resize(p,s,interpolation=cv2.INTER_AREA),(0,0),max(.6,n/c/2)),(w,h),interpolation=cv2.INTER_LINEAR)
        m=bl(k); g=left*np.clip(m/.15,0,1) if n<160 else left*(m>1e-6); v=np.stack([bl(q[...,j]*k) for j in range(q.shape[-1])],-1)/np.maximum(m,1e-7)[...,None]; out+=g[...,None]*v; left=left-g
    mean=(q*k[...,None]).sum((0,1))/max(k.sum(),1); return out+left[...,None]*mean
def calmer(q,keep,n):
    """Without the specks of a few pixels, which cost more bytes than they show. Lakes and drowned land stay as they are."""
    m=cv2.medianBlur(cv2.medianBlur(q,n),n); return np.where(keep,q,m)
def one(f):
    z=np.load(f'{D}work/{f}.npz'); old,shore=z['old'].astype(np.float32),z['shore'].astype(np.float32); raw,land,drowned,far,by=(z[k] for k in('number','land','drowned','far','by')); out=[]
    # The colours. Where the sea lies today, those of the land beside it hold, and no earlier date than that of the sea itself.
    beside=np.where(land,raw,0).astype(np.uint8); i=distance_transform_edt(~land,return_indices=True,return_distances=False); beside=beside[tuple(i)]; num=calmer(beside,np.zeros((W,W),bool),7)
    num=np.where(drowned,np.maximum(num,by),num); ch=(num>8).astype(np.float32); said=((raw>8)&(num>8)).astype(np.float32); num=num.astype(np.float32); isle=land.astype(np.float32); gone=drowned.astype(np.float32); by=by.astype(np.float32)
    for L in range(3,-1,-1):
        k=2**(3-L); c=half(said,k); col=half(old*said[...,None],k)/np.maximum(c,1e-6)[...,None]; told=c>.02
        if told.any(): fill=smooth_fill(col,told); col=np.where(told[...,None],col,fill)
        # When the colours came: on land and on what was land, and a little way beyond. Further out it is never seen.
        own=half(np.clip(isle+gone,0,1),2*k); here=own>.02; g=half(ch*np.clip(isle+gone,0,1),2*k)/np.maximum(own,1e-6); n=half(num*ch*np.clip(isle+gone,0,1),2*k)/np.maximum(half(ch*np.clip(isle+gone,0,1),2*k),1e-6); n=np.where((g>=.5)&here,n,0)
        reach=cv2.GaussianBlur(cv2.dilate(here.astype(np.uint8),np.ones((7,7),np.uint8)).astype(np.float32),(0,0),1.5); n=np.where(here,n,smooth_fill(n[...,None],here)[...,0]*np.clip(2*reach-1,0,1)) if here.any() else n
        # When the shore came: where it was another one, and as far beside that as a line on a shore can reach.
        z_=(far<=3*k+1).astype(np.float32); m=half(z_,2*k); s_=half(by*z_,2*k)/np.maximum(m,1e-6); is_=m>.02
        if is_.any(): reach=cv2.GaussianBlur(cv2.dilate(is_.astype(np.uint8),np.ones((5,5),np.uint8)).astype(np.float32),(0,0),1.); s_=np.where(is_,s_,smooth_fill(s_[...,None],is_)[...,0]*np.clip(2*reach-1,0,1))
        else: s_=np.zeros_like(m)
        s=np.clip(half(shore,k)/k,-15.9,15.9); near=cv2.resize((s_>8).astype(np.float32),s.shape[::-1],interpolation=cv2.INTER_LINEAR); near=cv2.GaussianBlur(near,(0,0),3); calm=cv2.GaussianBlur(np.sign(s)*10,(0,0),12); s=near*s+(1-near)*calm
        a=4*2**L; e=a-4; q=slice(e,e+256*2**L+8); r=slice(e//2,e//2+128*2**L+4)
        C=np.dstack([col[...,::-1],127.5+8*s])[q,q]; G=np.dstack([s_,np.full(n.shape,128.),np.full(n.shape,128.),n])[r,r]   # blue, green, red, alpha
        p=f'{L}-{f}'; cv2.imwrite(f'{D}drawn/{p}-colour.png',np.clip(np.round(C),0,255).astype(np.uint8),[cv2.IMWRITE_PNG_COMPRESSION,1]); cv2.imwrite(f'{D}drawn/{p}-ground.png',np.clip(np.round(G),0,255).astype(np.uint8),[cv2.IMWRITE_PNG_COMPRESSION,1])
        out.append(dict(face=f,level=L,x=0,y=0,across=2**L,up=2**L,colour=f'{p}-colour.png',ground=f'{p}-ground.png'))
    return out
if __name__=='__main__':
    t=time.time(); os.makedirs(D+'drawn',exist_ok=True)
    with ProcessPoolExecutor(3) as e: S=[s for q in e.map(one,range(6)) for s in q]
    json.dump(S,open(D+'drawn/sheets.json','w')); print(len(S),'sheets',round(time.time()-t,1))
