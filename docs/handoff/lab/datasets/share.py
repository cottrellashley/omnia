from PIL import Image
im=Image.open('/home/user/research/scratch-C/zen5/fig-002.png').convert('RGB'); w,h=im.size; px=im.load()
for name,(a,b) in {'1900':(100,w//2),'1950':(w//2,w)}.items():
    y=d=0
    for i in range(a,b):
        for j in range(65,h):
            r,g,bl=px[i,j]
            if r>150 and g>145 and bl<min(r,g)-22: y+=1
            elif r<110 and g<110 and bl<110: d+=1
    print('USA mapped at 1:62,500 or larger',name,'yellow',y,'dark',d,'share %.1f%%'%(100*y/(y+d)))
L=135000.0 # thousand km2, land without Antarctica
S={
'1800':{'25k':[('Austrian Netherlands, Ferraris 1:11,520, 1771-78',30),('Hanover 1:21,333, 1764-86',28),('Saxony 1:12,000, from 1780',20)],
 '100k':[('France, Cassini 1:86,400, 1756-1815',530),('Habsburg first survey 1:28,800, 1763-87',600),('Prussia, Schmettau 1:50,000, 1767-87',150),('Scotland, Roy 1:36,000, 1747-55',75),('English county maps 1:63,360, private',120)],'cad':[]},
'1850':{'25k':[('Ireland 1:10,560',84),('N England and part of Scotland 1:10,560',40),('Prussia 1:25,000 plane-table sheets',250),('Bavaria 1:5,000 and Wuerttemberg 1:2,500',95),('Denmark, Belgium, Netherlands, parts',30)],
 'cad':[('France, land register plans about 1:2,500',530),('Austrian lands, land register 1:2,880',300),('Netherlands and Belgium land register',63),('Rhineland-Westphalia land register',47)],
 '100k':[('Habsburg second survey 1:28,800, part done',450),('France 1:80,000 (Cassini 1:86,400 before it)',530),('S Britain 1:63,360',130),('Other German states, Switzerland',80),('Scandinavia, parts',80),('Netherlands 1:50,000',33),('N Italy',120),('W Russia 1:42,000-1:84,000, parts',200),('India 1:63,360, parts',400)]},
'1900':{'25k':[('Britain and Ireland 1:10,560 and 1:2,500',315),('German Empire 1:25,000, part',400),('Austria-Hungary third survey 1:25,000',676),('Belgium, Netherlands, Denmark, Swiss plateau',120),('Italy 1:25,000, part',100),('Java, Japan, W Russia, parts',185)],
 'cad':[('France, land register plans',530)],
 '100k':[('France 1:80,000',536),('Rest of Germany 1:100,000',141),('Rest of Italy 1:100,000',187),('Rest of Switzerland 1:50,000',30),('Sweden and Norway 1:100,000, parts',350),('Spain 1:50,000 part, Portugal 1:100,000',200),('W Russia 1:42,000-1:84,000',900),('Balkans, parts',150),('India and Burma 1:63,360',2500),('Algeria and Tunisia 1:50,000',150),('USA 1:62,500, about 2.5% of the 48 states',200),('Java, Sumatra, Japan, parts',200)]}}
for y,d in S.items():
    a=sum(v for _,v in d['25k']); c=sum(v for _,v in d['cad']); b=sum(v for _,v in d['100k'])
    print(y,'>=1:25,000 topographic %d = %.2f%%'%(a,100*a/L),'| with land registers %d = %.2f%%'%(a+c,100*(a+c)/L),'| >=1:100,000 %d = %.2f%%'%(a+b,100*(a+b)/L))
def ip(x0,v0,x1,v1,x): return v0+(v1-v0)*(x-x0)/(x1-x0)
print('2000 between UN 1986 and 2012: 1:25k %.1f 1:50k %.1f 1:100k %.1f'%tuple(ip(1986,a,2012,b,2000) for a,b in ((17.9,33.5),(49.3,81.4),(46.4,67.5))))
print('1950 back from 1968 (15-20%% at 0.3%%/yr): %.1f to %.1f'%(15-18*.3,20-18*.3), '| 1:25k from 7.7%% at 0.65/2 per yr: %.1f, from 5%%: %.1f'%(7.7-18*.325, 5-18*.1))
print('USSR share of land', round(22402/L*100,1))
