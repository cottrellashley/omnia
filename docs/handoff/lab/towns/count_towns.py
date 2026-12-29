import csv,sys,numpy as np
r=list(csv.reader(open('/home/user/lab/towns-of-the-world/out/towns.csv')))[1:]
Y=list(map(int,sys.argv[1].split(',')))
def stands(x,y):
    a=Y.index(int(x[4])); v=list(map(int,x[5].split())); i=Y.index(y)-a
    return i>=0 and v[min(i,len(v)-1)]>0
print({y:sum(stands(x,y) for x in r) for y in Y})
lon=np.array([float(x[1]) for x in r]); lat=np.array([float(x[2]) for x in r])
for n,b in dict(rome=(-10,45,30,50),china=(102,122,22,41),india=(60,92,8,36),japan=(129,146,31,46),usa=(-125,-66,25,49),westafrica=(-18,16,4,20)).items():
    s=(lon>b[0])&(lon<b[1])&(lat>b[2])&(lat<b[3]); print(n,{y:sum(stands(r[i],y) for i in np.nonzero(s)[0]) for y in (-400,1,600,1000,1500,1800,1900,2020)})
