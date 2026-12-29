"""Today's picture of the whole globe as raw pixels, and where each pixel lies: 4 pixels of border round each side."""
import json, numpy as np, cv2
D='/home/user/lab/globe/'
S={(s['level'],s['face']):s for s in json.load(open(D+'today/sheets.json'))}
F=np.array([[[1,0,0],[0,1,0],[0,0,1]],[[0,1,0],[-1,0,0],[0,0,1]],[[-1,0,0],[0,-1,0],[0,0,1]],[[0,-1,0],[1,0,0],[0,0,1]],[[0,0,1],[0,1,0],[-1,0,0]],[[0,0,-1],[0,1,0],[1,0,0]]],float) # middle, right, up of each side
def colour(level,face,of='today'):
    s=S[(level,face)]; w,h=s['colour']; return np.memmap(f'{D}{of}/{level}-{face}-colour.rgba','u1','r',shape=(h,w,4))
def ground(level,face,of='today'):
    s=S[(level,face)]; w,h=s['ground']; return np.memmap(f'{D}{of}/{level}-{face}-ground.rgba','u1','r',shape=(h,w,4))
def where(level,face,every=1):
    """Longitude and latitude of each pixel of the colours, in degrees."""
    s=S[(level,face)]; w,h=s['colour']; a=(s['x']+(np.arange(0,w,every)+.5-4)/256)/2**level; b=(s['y']+s['up']-(np.arange(0,h,every)+.5-4)/256)/2**level
    r,t=np.tan((a-.5)*np.pi/2)[None,:],np.tan((b-.5)*np.pi/2)[:,None]; m,R,U=F[face]; d=m+r[...,None]*R+t[...,None]*U
    return np.degrees(np.arctan2(d[...,1],d[...,0])),np.degrees(np.arctan2(d[...,2],np.hypot(d[...,0],d[...,1])))
def on(grid,lon,lat,how=cv2.INTER_LINEAR):
    """A map of the whole Earth in even steps, north at the top and beginning at 180 west, asked at places."""
    h,w=grid.shape[:2]; x=(lon+180)/360*w-.5; y=(90-lat)/180*h-.5
    wide=np.concatenate([grid[:,-4:],grid,grid[:,:4]],1).astype(np.float32); return cv2.remap(wide,(x+4).astype(np.float32),np.clip(y,0,h-1).astype(np.float32),how,borderMode=cv2.BORDER_REPLICATE)
def flat(of,level,wide,one=256,edge=4):
    """The whole globe as a flat map, to look at."""
    h=wide//2; lon,lat=np.meshgrid((np.arange(wide)+.5)/wide*360-180,90-(np.arange(h)+.5)/h*180); lo,la=np.radians(lon),np.radians(lat); d=np.stack([np.cos(la)*np.cos(lo),np.cos(la)*np.sin(lo),np.sin(la)],-1)
    out=np.zeros((h,wide,4),np.uint8); near=np.stack([d@F[f][0] for f in range(6)],-1).argmax(-1)
    for f in range(6):
        k=near==f; q=d[k]; m=q@F[f][0]; a=np.arctan2(q@F[f][1],m)/(np.pi/2)+.5; b=np.arctan2(q@F[f][2],m)/(np.pi/2)+.5; n=one*2**level
        out[k]=np.asarray(of(level,f))[np.clip((n-b*n).astype(int)+edge,0,n+2*edge-1),np.clip((a*n).astype(int)+edge,0,n+2*edge-1)]
    return out
_H=None
def height(lon,lat):
    """Metres over the sea at places, out of the terrain tiles."""
    global _H
    if _H is None: _H=np.load(D+'heights.npy',mmap_mode='r')[:]; _H=np.concatenate([_H[:,-4:],_H,_H[:,:4]],1)
    la=np.radians(np.clip(lat,-85.0,85.0)); x=(lon+180)/360*8192-.5+4; y=(1-np.log(np.tan(la)+1/np.cos(la))/np.pi)/2*8192-.5
    return cv2.remap(_H,x.astype(np.float32),y.astype(np.float32),cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)
