"""valleys.py <face> ... -> times/valleys-N.npz: `needed` once more, with the ice of mountains flowing down the valleys.

A glacier lies in valleys and ends in them, and the ridges between two of them stand out of it. So a place that lies lower than
the ground round it is reached by ice some kilometres further out, and one on a ridge as much later. Nothing changes where the
ground is flat, or where ice lies always or never."""
import os as _os
WORK = _os.environ['EARTH_WORK'].rstrip('/') + '/'
import sys, numpy as np, cv2
cv2.setNumThreads(1)
MADE=(WORK + 'maps/made/'); FURTHER=4.0   # in pixels of 4.9 km
def blur(a,s): return cv2.GaussianBlur(a,(0,0),s)
def step(a,lo,hi): t=np.clip((a-lo)/(hi-lo),0,1); return t*t*(3-2*t)
for face in map(int,sys.argv[1:]):
    q=np.load(f'{WORK}times/white-{face}.npz'); needed=q['needed'].astype(np.float32); wet=np.load(f'{WORK}times/sea/planes-{face}.npz')['wet'].astype(np.float32)
    high=np.load(f'{MADE}planes-{face}.npz')['high'].astype(np.float32); high=cv2.resize(high,(needed.shape[1],needed.shape[0]),interpolation=cv2.INTER_AREA); high=np.maximum(high,0)
    round_=blur(high,3.0); lies=high-round_; rough=np.sqrt(blur(lies*lies,3.0))
    # How much lower or higher than what is round it, against how much that differs there at all.
    low=np.clip(lies/np.maximum(1.3*rough,60),-1,1)*step(rough,70,220)
    smooth=blur(needed,1.5); gx=cv2.Sobel(smooth,cv2.CV_32F,1,0,ksize=3)/8; gy=cv2.Sobel(smooth,cv2.CV_32F,0,1,ksize=3)/8
    slope=blur(np.hypot(gx,gy),1.5)
    free=step(needed,.02,.10)*step(1.02-needed,0,.06)*(wet<.5)
    new=needed+np.clip(FURTHER*slope,0,.10)*low*free
    # What always was under ice, or never, stays so.
    new=np.where(needed<=.004,needed,np.where(needed>=.996,needed,np.clip(new,.004,.996)))
    np.savez(f'{WORK}times/valleys-{face}.npz',needed=new.astype(np.float16))
    print(face,'changed by more than a step on',round(float((np.abs(new-needed)>1/255).mean()),4),'most',round(float(np.abs(new-needed).max()),3),flush=True)
