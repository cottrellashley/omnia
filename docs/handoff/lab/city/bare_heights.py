"""Puts the bare ground of the U.S. Geological Survey under a recipe, in place of heights that hold houses and woods: bare_heights.py <ground.json> [out]"""
import json, sys, cv2, numpy as np, pyproj
src=sys.argv[1]; out=sys.argv[2] if len(sys.argv)>2 else src
z=np.load('/mnt/project-files/ground/bare-ground-usgs.npz'); h=z['height_dm'].astype(np.float32)/10; W,N,SX,SY=(float(z[k]) for k in('west','north','step_lon','step_lat'))
M=json.load(open(src)); g=M[0]; H=g['heights']; R=np.array(H['rows'],np.float32); n=R.shape[0]; a=H['apart']; half=(n-1)/2*a
flat=pyproj.Transformer.from_crs('+proj=aeqd +lat_0=40.6842 +lon_0=-73.9986 +datum=WGS84','EPSG:4326',always_xy=True)
def nodes(south_first):
    x,y=np.meshgrid(np.arange(n)*a-half,(np.arange(n)*a-half) if south_first else (half-np.arange(n)*a)); return flat.transform(x,y)
soft=cv2.GaussianBlur(h,(0,0),sigmaX=.33*a/7.8,sigmaY=.33*a/10.3)
best=None
for south in (True,False):
    lon,lat=nodes(south); c,r=((lon-W)/SX-.5).astype(np.float32),((N-lat)/SY-.5).astype(np.float32); inside=(c>0)&(r>0)&(c<h.shape[1]-1)&(r<h.shape[0]-1)
    v=cv2.remap(soft,c,r,cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE); k=np.corrcoef(v[inside],R[inside])[0,1]; print('rows from the','south' if south else 'north','agree',round(float(k),3))
    if best is None or k>best[0]: best=(k,south,v,inside,c,r)
k,south,v,inside,c,r=best; edge=np.minimum.reduce([c,r,h.shape[1]-1-c,h.shape[0]-1-r]); share=np.clip(edge/150,0,1)*inside
water=(R<=.05)|(v<=0.05); new=np.where(share>0,R+share*(np.maximum(v,0)-R),R); print('mean change',float((new-R)[inside].mean()),'largest',float(np.abs(new-R)[inside].max()),'old at sea',float(R[v<-1].mean()) if (v<-1).any() else None)
print('at Tribeca',[ (float(R[i,j]),float(new[i,j])) for i,j in [((n-1)//2+(1 if south else -1)*round(3920/a),(n-1)//2-round(870/a))]])
text=json.dumps(np.round(new,1).tolist(),separators=(',',':')); H['rows']='@ROWS@'
json.dump(M,open(out,'w') if False else open(out+'.part','w'),separators=(',',':'),ensure_ascii=False); s=open(out+'.part').read().replace('"@ROWS@"',text); open(out,'w').write(s); import os; os.remove(out+'.part'); print('written',out,len(s)/1e6,'MB')
