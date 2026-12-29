import numpy as np,csv,zlib
Y=[-3500,-3000,-2500,-2000,-1500,-1000,-700,-400,-200,1,200,400,600,800,1000,1150,1300,1400,1500,1600,1700,1800,1850,1900,1950,1980,2000,2020]
r=list(csv.reader(open('out/towns.csv')))[1:]; lon=np.array([float(x[1]) for x in r]); lat=np.array([float(x[2]) for x in r])
G=np.zeros((len(r),28),int)
for i,x in enumerate(r):
    a=Y.index(int(x[4])); v=list(map(int,x[5].split())); G[i,a:a+len(v)]=v
q=np.where(G>0,1+np.round(12*np.log2(np.maximum(G,25)/25)),0).astype(np.uint8)
z=lambda b:len(zlib.compress(b,9))
def places(o,la,lo): 
    a=np.round((90-lat[o])/180*(2**23-1)).astype(int); b=np.round((lon[o]+180)/360*2**24).astype(int)%2**24
    return a,b
for band in (180,360,90,45):
    o=np.lexsort((lon,np.floor((90-lat)*band/180))); a,b=places(o,lat,lon)
    pl=lambda v:b''.join(bytes((v>>s&255).astype(np.uint8)) for s in (16,8,0))
    db=np.diff(b,prepend=0)%2**24
    print(band,'plain',z(pl(a)+pl(b)),'lon as steps',z(pl(a)+pl(db)),'by town',z(np.stack([a>>16,a>>8&255,a&255,db>>16,db>>8&255,db&255],1).astype(np.uint8).tobytes()))
    g=q[o]
    print('  growth: by year',z(g.T.tobytes()),'by year as steps',z(np.diff(g.T.astype(int),axis=0,prepend=0).astype(np.uint8).tobytes()),'by town',z(g.tobytes()),'steps by town',z(np.diff(g.astype(int),axis=1,prepend=0).astype(np.uint8).tobytes()), 'backwards by year',z(np.diff(g.T[::-1].astype(int),axis=0,prepend=0).astype(np.uint8).tobytes()))
G8=np.where(G>0,1+np.round(8*np.log2(np.maximum(G,25)/25)),0).astype(np.uint8); print('8 steps an octave, by year as steps',z(np.diff(G8.T.astype(int),axis=0,prepend=0).astype(np.uint8).tobytes()))
G6=np.where(G>0,1+np.round(6*np.log2(np.maximum(G,25)/25)),0).astype(np.uint8); print('6',z(np.diff(G6.T.astype(int),axis=0,prepend=0).astype(np.uint8).tobytes()))
print('16 bits each way:',z(b''.join(bytes((v>>s&255).astype(np.uint8)) for v in ((places(o,0,0)[0]>>7),(places(o,0,0)[1]>>8)) for s in (8,0))))
