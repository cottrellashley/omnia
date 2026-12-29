"""The light that people make at night, out of NASA's picture of the Earth at night, and made sharper by the towns of Natural Earth."""
import os as _os
WORK = _os.environ['EARTH_WORK'].rstrip('/') + '/'
import numpy as np, cv2
from PIL import Image
im=np.asarray(Image.open((WORK + 'maps/x-globe/package/example/img/earth-night.jpg')).convert('RGB')).astype(np.float32)/255
r,g,b=im[...,0],im[...,1],im[...,2]
# what is no light: how red goes with blue there
dark=(r<.12); 
for lo,hi in ((.05,.1),(.1,.15),(.15,.2),(.2,.25),(.25,.3),(.3,.35)):
    k=dark&(b>=lo)&(b<hi); print('blue',lo,hi,k.sum(),'red',r[k].mean().round(3),np.percentile(r[k],99).round(3),'green',g[k].mean().round(3))
L=np.clip(r-0.32*b-0.035,0,None); print('L',np.percentile(L,[50,90,95,99,99.9,100]).round(3))
def at(lon,lat): y=int((90-lat)/180*2048); x=int((lon+180)/360*4096); return im[y-1:y+2,x-1:x+2].mean((0,1)).round(2),L[y-1:y+2,x-1:x+2].mean().round(3)
for n,p in dict(newyork=(-74,40.75),paris=(2.35,48.85),cairo=(31.2,30.05),sahara=(10,23),greenland=(-40,72),delhi=(77.2,28.6),amazon=(-65,-5),tokyo=(139.7,35.7),kansas=(-98,38.5),antarctica=(0,-80)).items(): print(n,*at(*p))
cv2.imwrite((WORK + 'maps/look/lights.jpg'),cv2.resize((np.clip(np.power(L/0.8,.6),0,1)*255).astype(np.uint8),(2000,1000),interpolation=cv2.INTER_AREA))
