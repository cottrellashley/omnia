"""Prints the climate at some places by date, from two files side by side."""
import json,sys,numpy as np
def held(p):
    d=[r for r in json.load(open(p)) if 'climate' in r][0]['maps']
    return {round(-m['date']/1e6) if m['date']<0 else 0:{k:np.array(m[k],float) for k in('coldest','warmest','rain')} for m in d}
A,B=held('tool/climate.json'),held('tool2/climate.json')
def at(m,lon,lat):
    x=(lon+180)/5-.5; y=(90-lat)/5-.5; y=min(max(y,0),34.999); x0=int(np.floor(x)); y0=int(y); fx=x-x0; fy=y-y0
    return tuple(sum(m[k][y0+j][(x0+i)%72]*(fx if i else 1-fx)*(fy if j else 1-fy) for i in(0,1) for j in(0,1)) for k in('coldest','warmest','rain'))
P={'New York':(-74,41),'Pennsylvania':(-78,41),'India':(78,22),'West Antarctica':(-107,-74),'Wilkes Land':(130,-67),'Ellesmere':(-85,78),'Axel Heiberg':(-91,79),'Siberia (Yakutsk)':(130,62),'Siberia (Taymyr)':(100,72),'Sahara':(10,24),'Texas':(-100,33),'Germany':(10,51),'Amazon':(-62,-5),'Congo':(20,0),'Australia':(134,-25),'Greenland':(-40,72),'Tibet':(88,32),'Karoo':(23,-31)}
ages=[2500,1800,1400,900,590,540,400,320,260,240,200,140,100,80,60,52,40,20,4,3]
for n,(lo,la) in P.items():
    print(n)
    for name,M in (('old',A),('new',B)):
        print('  ',name,' '.join(f"{a}:{c:.0f}/{w:.0f}/{r:.0f}" for a in ages if a in M for c,w,r in [at(M[a],lo,la)]))
