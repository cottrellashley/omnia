"""Draws the climates of a file as small maps: how dry the land is and how cold, by date."""
import json,sys,numpy as np
from PIL import Image,ImageDraw
def smooth(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
def colour(c,w,r):
    mean=(c+w)/2; need=np.maximum(20*mean+140,60); q=r/need
    wet=0.0+0.15*np.clip(q/0.5,0,1)+0.2*np.clip((q-.5)/.5,0,1)+0.3*np.clip((q-1)/1,0,1)+0.25*np.clip((q-2)/1.5,0,1)
    col=np.empty(c.shape+(3,)); sand=np.array([.49,.345,.19]); some=np.array([.235,.18,.075]); more=np.array([.105,.112,.03]); most=np.array([.035,.055,.0105])
    mix=lambda a,b,t: a+(b-a)*t[...,None]
    col=mix(np.broadcast_to(sand,col.shape),some,smooth(.08,.3,wet)); col=mix(col,more,smooth(.26,.5,wet)); col=mix(col,most,smooth(.44,.72,wet))
    cold=-w/25.0; col=mix(col,np.array([.17,.135,.08]),smooth(-.4,-.12,cold)); col=mix(col,np.array([.8,.82,.85]),smooth(-.02,.04,cold))
    return np.clip(col,0,1)**(1/2.2)
d=[r for r in json.load(open(sys.argv[1])) if 'climate' in r][0]['maps']; pick=[int(a) for a in sys.argv[3:]]
ims=[]
Z=np.load('/home/user/scratch/drift/heights.npz'); ages=list(Z['ages']); H=Z['H']; 
for a in pick:
    m=min(d,key=lambda m:abs(m['date']+a*1e6)); c,w,r=(np.array(m[k],float) for k in('coldest','warmest','rain'))
    col=colour(c,w,r); im=Image.fromarray((col*255).astype('u1')).resize((720,360),Image.BICUBIC)
    h=H[ages.index(min(ages,key=lambda x:abs(x-a)))][::3,::3].astype('f4')[:300,:600]; h=np.array(Image.fromarray(np.where(np.isfinite(h),h,-9999)).resize((720,360),Image.NEAREST))
    A=np.array(im).astype('f4'); sea=~(h>0); A[sea]=A[sea]*.25+np.array([20,40,70])*.75; A[h<-9000]=[8,14,30]
    im=Image.fromarray(A.astype('u1')); ImageDraw.Draw(im).text((8,6),f'{a} million years ago',fill=(255,255,255)); ims.append(im)
cols=3; rows=-(-len(ims)//cols); S=Image.new('RGB',(720*cols,360*rows))
for i,im in enumerate(ims): S.paste(im,((i%cols)*720,(i//cols)*360))
S.save(sys.argv[2]); print(S.size)
