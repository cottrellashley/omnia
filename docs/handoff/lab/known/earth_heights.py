"""Heights and depths of the whole Earth at 5 km out of the terrain tiles of level 5: heights.npy (Mercator, 8192 x 8192, metres)."""
import cv2,numpy as np
from concurrent.futures import ThreadPoolExecutor
D='/home/user/lab/data/terrain5/'; out=np.zeros((8192,8192),np.float32)
def one(k):
    x,y=k%32,k//32; q=cv2.imread(f'{D}{x}-{y}.png')[...,::-1].astype(np.float32); out[y*256:y*256+256,x*256:x*256+256]=q[...,0]*256+q[...,1]+q[...,2]/256-32768
with ThreadPoolExecutor(4) as e: list(e.map(one,range(1024)))
np.save('/home/user/lab/globe/heights.npy',out); print(out.min(),out.max())
