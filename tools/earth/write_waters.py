"""write_waters.py colours|times <worktree>  : puts the new shores into the drawn sheets, with the right ground and the right changes by date where land and water have changed places.

What a place that changed is like is told by the next finer sheet, by its land for land and by its water for water."""
import os as _os
WORK = _os.environ['EARTH_WORK'].rstrip('/') + '/'
import sys, os, re, json, hashlib, numpy as np, cv2, concurrent.futures as cf
sys.path.insert(0, __file__.rpartition('/')[0] or '.')
from see_source import sheet
from softer import softer
cv2.setNumThreads(1)
NEW=(WORK + 'waters/new/'); YEARS=('1625','1720','1790','1845','1885','1925','twin')
def key(name): return name.replace('new-york_','new-york/')
def shore_of(name):
    p=f'{NEW}{name}.npz'
    return np.load(p)['shore'].astype(np.float32) if os.path.exists(p) else (sheet(name)[1][...,3].astype(np.float32)-128)/8
def png(path,rgba): cv2.imwrite(path,rgba[...,[2,1,0,3]],[cv2.IMWRITE_PNG_COMPRESSION,1])
def finer_on(s,q,shape,step):
    """Where the pixels of a sheet lie in one of the next finer level, for sheets of so many pixels a tile."""
    rim=step//64; n,m=step<<s['level'],step<<q['level']; k=m/n; X=s['x']*step-rim+np.arange(shape[1])+.5; Y=n-(s['y']+s['up'])*step-rim+np.arange(shape[0])+.5
    cx=X*k-q['x']*step+rim-.5; cy=Y*k-(m-(q['y']+q['up'])*step)+rim-.5; return [v.astype(np.float32) for v in np.meshgrid(cx,cy)]
def mean_of(a,k,at,widths):
    """The mean of what counts round each place, taken from as near as there is any."""
    out=None
    for w in widths:
        K=cv2.GaussianBlur(k,(0,0),w); V=cv2.GaussianBlur(a*k[...,None],(0,0),w); V=V.reshape(K.shape+(-1,))/np.maximum(K,1e-6)[...,None]
        K,V=(cv2.remap(v,*at,cv2.INTER_LINEAR,borderMode=cv2.BORDER_CONSTANT,borderValue=0) for v in (K,V)); V=V.reshape(K.shape+(-1,)); t=np.clip(K*8,0,1)
        if out is None: out,held=V*t[...,None],t
        else: t=t*(1-held); out+=V*t[...,None]; held=held+t
    return out/np.maximum(held,1e-6)[...,None],held
def colours(name):
    s,a=sheet(name); _,g=sheet(name,'ground'); a,g=a.copy(),g.copy(); old=(a[...,3].astype(np.float32)-128)/8; new=shore_of(name); moved=(np.abs(new-old)>.35)&(np.minimum(np.abs(new),np.abs(old))<4)
    finer=re.sub(r'(^|_)(\d+)-',lambda m:f'{m.group(1)}{int(m.group(2))+1}-',name); land=np.clip(new*1.0-.2,0,1)*np.clip(old-.6,0,1); own=[v.astype(np.float32) for v in np.meshgrid(np.arange(a.shape[1]),np.arange(a.shape[0]))]
    rgb=(a[...,:3].astype(np.float32)/255)**2.2; near,held=mean_of(rgb,land,own,(1.2,3,9,30)); got=near
    try:
        q,b=sheet(finer); at=finer_on(s,q,old.shape,256); c=(b[...,:3].astype(np.float32)/255)**2.2; told,there=mean_of(c,np.clip(shore_of(finer),0,1),at,(1.0,2.2)); there=there[...,None]
        # The finer sheet is painted a little lighter or darker. It tells of the land that rose, in the tone of this one.
        got=near*(1-there)+there*(.35*near+.65*told)
    except FileNotFoundError: pass
    # The colour runs on under the water as well, so it has to be right on both sides of a shore that moved.
    t=cv2.GaussianBlur(cv2.dilate((moved&(new<1.6)).astype(np.float32),np.ones((3,3),np.uint8)),(0,0),.6)[...,None]; t=np.where(moved[...,None],np.maximum(t,(np.clip(1.6-new,0,1))[...,None]),t*.8)
    rgb=rgb*(1-t)+t*got; a[...,:3]=np.clip(np.round(255*np.maximum(rgb,0)**(1/2.2)),0,255); a[...,3]=np.clip(np.round(128+8*softer(new,land=(1.6,1.6),water=(1.5,4,3))),0,255)
    wet=cv2.resize(np.clip(.5-new,0,1),(g.shape[1],g.shape[0]),interpolation=cv2.INTER_AREA); was=cv2.resize(np.clip(.5-old,0,1),(g.shape[1],g.shape[0]),interpolation=cv2.INTER_AREA); flat=(np.maximum(wet-was,0)>.2)
    for k in (0,1): g[...,k]=np.where(flat,np.round(128+(g[...,k].astype(np.float32)-128)*(1-wet)),g[...,k])
    return name,a,g,float((t[...,0]>.2).mean())
def half(shore): return cv2.resize(np.clip(.5-shore,0,1),None,fx=.5,fy=.5,interpolation=cv2.INTER_AREA)
def by_date(name,to):
    """The third part of a sheet: snow, leaves, how deep the water is or how many lamps burn, and old ice. Today's sheet is named by its level and face, that of the past `new-york_<level>`."""
    sys.path.insert(0, __file__.rpartition('/')[0] or '.'); from times import deep_or_lit,ringed
    past='new-york' in name; look=name+'-1925' if past else name; path=f'{to}{key(name)}-times.png'; a=cv2.imread(path,-1)[...,[2,1,0,3]].astype(np.float32); s,b=sheet(look)
    new=shore_of(look); old=(b[...,3].astype(np.float32)-128)/8; wet,was=half(new),half(old); assert wet.shape==a.shape[:2],(name,wet.shape,a.shape); moved=np.abs(wet-was)>.06
    level=s['level']; up=re.sub(r'(^|_)(\d+)(?=-|$)',lambda m:f'{m.group(1)}{int(m.group(2))+1}',name); own=[v.astype(np.float32) for v in np.meshgrid(np.arange(wet.shape[1]),np.arange(wet.shape[0]))]
    zero=134 if past else 128; is_deep=lambda q:(q[...,2]<=zero)
    def kinds(q,w): return mean_kind(q,(w<.03).astype(np.float32)),mean_kind(q,((w>.9)&is_deep(q)).astype(np.float32))
    def mean_kind(q,k): return q,k
    def told(q,w,at,widths): return [mean_of(q,k,at,widths) for q,k in kinds(q,w)]
    dry,sea=told(a,np.maximum(was,wet),own,(1.5,4,12,40))[0],mean_of(a,((np.minimum(was,wet)>.9)&is_deep(a)).astype(np.float32),own,(1.5,4,12,40))
    if os.path.exists(f'{to}{key(up)}-times.png'):
        f=cv2.imread(f'{to}{key(up)}-times.png',-1)[...,[2,1,0,3]].astype(np.float32); q,_=sheet(up+('-1925' if past else '')); w=half(shore_of(up+('-1925' if past else ''))); at=finer_on(s,q,wet.shape,128)
        near=told(f,w,at,(1.0,2.5,5)); dry,sea=[((n[0]*np.clip(n[1],0,1)[...,None]+o[0]*(1-np.clip(n[1],0,1))[...,None]),n[1]) for n,o in zip(near,(dry,sea))]
    land,water=dry[0],sea[0]; out=a.copy(); share=np.clip((.5-wet)*2+.5,0,1)[...,None]
    for k in (0,3): out[...,k]=np.where(moved,(land*share+water*(1-share))[...,k],a[...,k])
    out[...,1]=np.where(moved,np.where(wet>=.5,water[...,1],land[...,1]),a[...,1])
    if past:
        # The sheets of New York's past tell of nothing but lamps. All else in them is even, and stays so.
        out=a.copy(); out[...,2]=np.where(moved,np.where(wet>=.3,134,np.maximum(land[...,2],134)),a[...,2])
    else:
        lit=np.where(moved|(was>=.02),np.clip(land[...,2]-128,0,127),np.clip(a[...,2]-128,0,127))/127; down=np.where((a[...,2]<128)&~moved,128-a[...,2],np.clip(128-water[...,2],0,127))/127
        beside=ringed(moved.astype(np.float32),13)>0; out[...,2]=np.where(beside,np.round(128+127*np.clip(deep_or_lit(wet,down.astype(np.float32),lit.astype(np.float32)),-1,1)),a[...,2])
    out=np.clip(np.round(out),0,255).astype(np.uint8); png(path,out); d=np.abs(out.astype(int)-a.astype(int))
    return name,round(float(moved.mean()),4),[round(float((d[...,k]>2).mean()),4) for k in range(4)],hashlib.sha256(open(path,'rb').read()).hexdigest()[:32]
if __name__=='__main__':
    what,tree=sys.argv[1:3]; to=tree+'/content/cosmos/earth/'
    if what=='times':
        marks=json.load(open((WORK + 'waters/marks.json')))
        for name in sys.argv[3:] or ['9-3','8-3','7-3','6-3','5-3','6-4','5-4','new-york_9','new-york_8','new-york_7','new-york_6']:
            n,m,d,mark=by_date(name,to); marks[f'{key(name)}-times']=mark; print(n,'places that moved',m,'numbers that changed (snow, leaves, depth or lamps, ice)',d,flush=True)
        json.dump(marks,open((WORK + 'waters/marks.json'),'w'))
    if what=='colours':
        names=[f'{l}-3' for l in (5,6,7,8,9)]+['5-4','6-4']+[f'new-york_{l}-{y}' for l in (6,7,8,9) for y in YEARS]; marks={}
        with cf.ProcessPoolExecutor(3) as pool:
            for name,a,g,t in pool.map(colours,names):
                for part,v in (('colour',a),('ground',g)): png(f'{to}{key(name)}-{part}.png',v); marks[f'{key(name)}-{part}']=hashlib.sha256(open(f'{to}{key(name)}-{part}.png','rb').read()).hexdigest()[:32]
                print(name,'painted anew',round(t,4),flush=True)
        json.dump(marks,open((WORK + 'waters/marks.json'),'w'))
