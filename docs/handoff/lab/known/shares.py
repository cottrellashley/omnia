"""How much of what people use of a spot today they used at each date: shares.py -> years.npy, use-share.npy and town-share.npy (dates, 2160, 4320), never falling."""
import numpy as np,cv2,time
t0=time.time(); u=np.load('use.npz'); y=u['years']
crop,past,town=u['cropland'],u['pasture'],u['urban_area']
use=np.clip(crop+past+town,0,1); del crop,past; print('read',round(time.time()-t0,1),flush=True)
def share(v,least):
    # A cell by itself says little, so its neighbours count as well.
    s=np.stack([cv2.GaussianBlur(q,(0,0),1.2) for q in v]); now=s[-1]; s=np.maximum.accumulate(s,0); return (s/np.maximum(np.maximum(now,s[-1]),least)).astype(np.float16)
np.save('use-share.npy',share(use,1e-3)); np.save('town-share.npy',share(town,1e-4)); np.save('years.npy',np.round(y)); print('done',round(time.time()-t0,1))
q=np.load('use-share.npy',mmap_mode='r'); 
for n,(lo,la) in dict(paris=(2.3,48.5),iowa=(-93.5,42),china=(115.5,36),sahel=(8,13),punjab=(74,31),egypt=(31,30.8),ukraine=(33,48.5),england=(-1,52.3),mexico=(-99,19.6),java=(110.5,-7.4)).items(): print(n,[round(float(q[k,int((90-la)*12),int((lo+180)*12)]),2) for k in range(27)])
