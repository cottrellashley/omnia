"""Adds famous buildings that are gone to the facts of the region: lost_more.py <facts>. Years and sizes are from memory, so all of it is 'untested'."""
import json,sys,numpy as np,pyproj
F=sys.argv[1]; P=pyproj.Transformer.from_crs('EPSG:4326','+proj=aeqd +lat_0=40.6842 +lon_0=-73.9986 +datum=WGS84 +units=m',always_xy=True)
R=json.load(open(f'{F}/region.json')); D=json.load(open(f'{F}/drawn.json')); E=-.5   # the cross streets of Manhattan run so, from the west
def along(c,e,n,t=E): return (c[0]+e*np.cos(t)-n*np.sin(t),c[1]+e*np.sin(t)+n*np.cos(t))   # so far towards the east end of the street, and towards uptown
def put(name,at,wide,deep,h,a,b,walls,t=E,**more):   # wide: along the street, deep: across it
    turn=-t; ring=[along(at,i*wide/2,j*deep/2,t) for i,j in((-1,-1),(1,-1),(1,1),(-1,1))]
    if 'shape' in more: ring=[along(at,u,v,t) for u,v in more.pop('shape')]
    ring=[[round(float(x),1),round(float(y),1)] for x,y in ring]
    D['lost'].append({'name':name,'at':[round(float(at[0]),1),round(float(at[1]),1)],'turn':round(turn,4),'width':wide,'depth':deep,'height':h,'walls':walls,'start':a,'end':b,'sure':'untested','ring':ring,**more})
    if not more.get('on top'): R['lost'].append({'name':name,'ring':ring,'from':a,'to':b})
ll=lambda lo,la:P.transform(lo,la)
D.setdefault('grounds',[])
def ground(layer,ring,a,b): D['grounds'].append({'layer':layer,'ring':[[round(float(x),1),round(float(y),1)] for x,y in ring],'start':a,'end':b})
def ballpark(name,at,wide,deep,h,a,b,walls,roof,t,stand=42,east=.55,north=.6):
    u=lambda x,y:(x-wide/2,y-deep/2); s=stand; c=26
    ring=[u(c,0),u(wide,0),u(wide,deep*east),u(wide-s*.8,deep*east),u(wide-s*.8,s),u(s+12,s),u(s,s+12),u(s,deep-s*.8),u(wide*north,deep-s*.8),u(wide*north,deep),u(0,deep),u(0,c)]
    put(name,at,wide,deep,h,a,b,walls,t,shape=ring,**{'roof colour':roof}); ground('grass',[along(at,*u(x,y),t) for x,y in((s-6,s-6),(wide-3,s-6),(wide-3,deep-3),(s-6,deep-3))],a,b); ground('sand',[along(at,*u(x,y),t) for x,y in((s+10,s+4),(s+44,s+10),(s+50,s+50),(s+10,s+44),(s+4,s+10))],a,b)
penn=(475,7341.8); put('Pennsylvania Station',penn,244,131,23,1910.8,1964.2,'#cfc0ae'); put('Pennsylvania Station, waiting room',along(penn,18,0),33,96,46,1910.8,1964.2,'#cfc0ae',**{'on top':True,'roof':'gabled','roof colour':'#9a948a','rise':9}); put('Pennsylvania Station, concourse',along(penn,-34,0),62,92,32,1910.8,1964.2,'#8f9a98',**{'on top':True,'roof':'hipped','roof colour':'#93a3a3','rise':6})
g=(1099.5,6501.6); put('Madison Square Garden of 1890',g,128,60,24,1890.5,1925.4,'#dcc8a0',**{'roof colour':'#a39a86'}); put('Madison Square Garden of 1890, tower',along(g,-14,-23),12,12,93,1891.9,1925.4,'#dcc8a0',**{'on top':True,'roof':'pyramid','rise':26,'roof colour':'#c9b184'})
put('Madison Square Garden of 1925',(1010,8651),114,61,24,1925.9,1968.2,'#b79c80')
l=(1383.9,7663.5); put('Croton Distributing Reservoir',along(l,-21,0),128,128,13.5,1842.5,1899.2,'#a39d90',**{'roof colour':'#7fa3ad'})
c=along(l,-142,0); put('Crystal Palace',c,104,104,19,1853.5,1858.8,'#b9cbc2',shape=[(-20,-52),(20,-52),(20,-20),(52,-20),(52,20),(20,20),(20,52),(-20,52),(-20,20),(-52,20),(-52,-20),(-20,-20)],**{'roof colour':'#a9c0ba'}); put('Crystal Palace, dome',c,31,31,37,1853.5,1858.8,'#b9cbc2',**{'on top':True,'roof':'dome','rise':14,'roof colour':'#9fb8b2'})
put('Latting Observatory',along(l,-142,95),23,23,96,1853.5,1856.6,'#9c7f58',**{'roof':'pyramid','rise':72,'roof colour':'#8d7350'})
put('Waldorf-Astoria on Fifth Avenue',(1092.9,7134.1),129,59,62,1895.5,1929.8,'#a9614a',**{'roof':'hipped','rise':9,'roof colour':'#6f7a72'})
put('Old Metropolitan Opera House',(980,7773),62,61,30,1883.8,1967.1,'#c9b184')
put('New York Hippodrome',(1351,7940),73,61,26,1905.3,1939.6,'#b5654a',**{'roof':'hipped','rise':7,'roof colour':'#7f8f86'})
ballpark('Yankee Stadium of 1923',(5939,15852),190,186,31,1923.3,2009.6,'#d7d2c4','#dcd8cc',-.42)
ballpark('Ebbets Field',(3440,-2120),146,136,22,1913.3,1960.2,'#b07a5a','#8f8b80',-.08,34)
p=ll(-73.9376,40.8310); put('Polo Grounds',p,222,146,24,1911.5,1964.3,'#8a937c',shape=[(-111,-44),(-86,-73),(98,-73),(98,-36),(-52,-36),(-74,-18),(-74,18),(-52,36),(98,36),(98,73),(-86,73),(-111,44)],**{'roof colour':'#8f9488'}); ground('grass',[along(p,u,v) for u,v in((-76,-38),(108,-38),(108,38),(-76,38))],1911.5,1964.3)
s=ll(-73.8462,40.7553); a_=np.radians(np.linspace(75,345,19)); put('Shea Stadium',s,220,220,38,1964.3,2009.1,'#8a9ab0',0.,shape=[(112*np.cos(q),112*np.sin(q)) for q in a_]+[(70*np.cos(q),70*np.sin(q)) for q in a_[::-1]],**{'roof colour':'#a9b0b4'}); ground('grass',[(s[0]+76*np.cos(q),s[1]+76*np.sin(q)) for q in np.linspace(0,2*np.pi,24,endpoint=False)],1964.3,2009.1)
u=ll(-73.8447,40.7467); put('Perisphere',u,55,55,52,1939.3,1940.9,'#efece2',0.,shape=[(27.5*np.cos(q),27.5*np.sin(q)) for q in np.linspace(0,2*np.pi,20,endpoint=False)],**{'roof':'dome','rise':26,'roof colour':'#efece2'}); put('Trylon',(u[0]+62,u[1]+22),20,20,186,1939.3,1940.9,'#efece2',0.3,**{'roof':'pyramid','rise':178,'roof colour':'#efece2'})
put('Savoy-Plaza Hotel',(2191,8829),61,61,128,1927.8,1965.8,'#cfc4ae',**{'roof':'hipped','rise':16,'roof colour':'#6f8577'})
t=(1800.2,7601.8); put('Grand Central Depot',along(t,0,-46),75,26,24,1871.8,1910.4,'#a5614a',**{'roof':'hipped','rise':6,'roof colour':'#6d6a62'}); put('Grand Central Depot, train shed',along(t,0,66),61,198,30,1871.8,1910.4,'#a7a294',**{'roof':'hipped','rise':14,'roof colour':'#8e9a98'})
c=(1328.5,9352.1); put('New York Coliseum',along(c,0,-6),96,104,33,1956.3,2000.2,'#cbc6b8'); put('New York Coliseum, offices',along(c,-10,44),62,24,95,1956.3,2000.2,'#c4beb0',**{'on top':True})
put('Hotel Pennsylvania',(642,7285),122,61,76,1919.1,2023.4,'#b9a58a'); 
put('Hotel Astor',along(ll(-73.9862,40.7579),0,0),90,61,46,1904.7,1967.5,'#a5553f',**{'roof':'hipped','rise':9,'roof colour':'#6f8f7f'})
put('Fifth Avenue Hotel',ll(-73.9897,40.7422),61,60,25,1859.6,1908.4,'#e0dccf')
put('Roxy Theatre',along(ll(-73.9822,40.7614),44,0),75,61,33,1927.2,1960.4,'#c9b590')
for n,(lo,la),r,h,a,b in(('Elmhurst gas holder',(-73.8757,40.7290),41,61,1921.,1996.3),('Elmhurst gas holder, second',(-73.8769,40.7293),41,61,1921.,1996.3),('Maspeth gas holder',(-73.9290,40.7217),36.5,116,1948.,2001.5),('Maspeth gas holder, second',(-73.9301,40.7222),36.5,116,1948.,2001.5)):
    put(n,ll(lo,la),2*r,2*r,h,a,b,'#93a09c',0.,shape=[(r*np.cos(q),r*np.sin(q)) for q in np.linspace(0,2*np.pi,22,endpoint=False)],**{'roof':'dome','rise':5,'roof colour':'#a3ada8'})
put('Dreamland tower',ll(-73.9763,40.5738),15,15,114,1904.4,1911.4,'#efeadd',0.,**{'roof':'pyramid','rise':22,'roof colour':'#d9d2c0'})
gl=ll(-73.9666,40.7813); ground('water',[along(gl,x,y) for x,y in((-128,-250),(128,-250),(128,250),(-128,250))],1842.5,1930.5)
json.dump(R,open(f'{F}/region.json','w')); json.dump(D,open(f'{F}/drawn.json','w')); print(len(R['lost']),'lost in the facts,',len(D['lost']),'drawn,',len(D['grounds']),'grounds')
# what stands today on the ground of one that is gone came after it
import glob,shapely
L=[(shapely.Polygon(q['ring']),q['to']) for q in R['lost'] if q['to']>1900 and shapely.Polygon(q['ring']).area>900]; T=shapely.STRtree([q for q,_ in L]); k=0
for f in glob.glob(f'{F}/squares/*.json'):
    d=json.load(open(f)); ch=False
    for b in d['buildings']:
        p=shapely.Polygon(b['ring'])
        for j in T.query(p,predicate='intersects'):
            if 'built' not in b and L[j][0].intersection(p).area>.4*p.area: b['built']=[round(L[j][1])+1,round(L[j][1])+3]; ch=True; k+=1
    if ch: json.dump(d,open(f,'w'),separators=(',',':'))
print(k,'came after one that is gone')
