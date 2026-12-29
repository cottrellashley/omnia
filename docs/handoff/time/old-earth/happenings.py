"""happenings.py <repo> : writes content/cosmos/happenings.yaml, the great moments of the Sun, the Earth and life until 6000 BC."""
import sys
C='block:cosmos/'
S=[ # id, title, by, link, credit
('oldest-zircon',"Evidence from detrital zircons for the existence of continental crust and oceans on the Earth 4.4 Gyr ago",'S. A. Wilde and others, in Nature 409','https://doi.org/10.1038/35051550','Wilde and others, 2001'),
('oldest-rocks','Priscoan (4.00-4.03 Ga) orthogneisses from northwestern Canada','S. A. Bowring and I. S. Williams, in Contributions to Mineralogy and Petrology 134','https://doi.org/10.1007/s004100050465','Bowring and Williams, 1999'),
('shared-ancestor','The nature of the last universal common ancestor and its impact on the early Earth system','E. R. R. Moody and others, in Nature Ecology and Evolution 8','https://pmc.ncbi.nlm.nih.gov/articles/PMC11383801/','Moody and others, 2024'),
('traces-in-greenland','Rapid emergence of life shown by discovery of 3,700-million-year-old microbial structures','A. P. Nutman and others, in Nature 537','https://core.ac.uk/download/81226506.pdf','Nutman and others, 2016'),
('life-in-hot-springs','Earliest signs of life on land preserved in ca. 3.5 Ga hot spring deposits','T. Djokic and others, in Nature Communications 8','https://pmc.ncbi.nlm.nih.gov/articles/PMC5436104','Djokic and others, 2017'),
('threads-of-cells','1.63-billion-year-old multicellular eukaryotes from the Chuanlinggou Formation in North China','L. Miao and others, in Science Advances 10','https://pmc.ncbi.nlm.nih.gov/articles/PMC10807817/','Miao and others, 2024'),
('rodinia-synthesis','Assembly, configuration, and break-up history of Rodinia: A synthesis','Z. X. Li and others, in Precambrian Research 160','https://doi.org/10.1016/j.precamres.2007.04.021','Li and others, 2008'),
('mistaken-point','A chronostratigraphic framework for the rise of the Ediacaran macrobiota: new constraints from Mistaken Point Ecological Reserve, Newfoundland','J. J. Matthews and others, in GSA Bulletin 133','https://doi.org/10.1130/B35646.1','Matthews and others, 2021'),
('clocks-of-animals','Re-evaluating molecular clock maximum age calibrations revives pre-Ediacaran divergence estimates for animals','O. L. Durbin and others, in Science Advances, as the University of Oxford tells it','https://www.ox.ac.uk/news/2026-09-23-new-study-suggests-animals-may-have-evolved-vastly-earlier-than-fossil-evidence','Durbin and others, 2026'),
('first-arthropods','Early fossil record of Euarthropoda and the Cambrian Explosion','A. C. Daley and others, in PNAS 115','https://pmc.ncbi.nlm.nih.gov/articles/PMC6003487','Daley and others, 2018'),
('chart-of-the-ages','International Chronostratigraphic Chart, version 2026/06','International Commission on Stratigraphy','https://github.com/i-c-stratigraphy/chart','International Commission on Stratigraphy, 2026'),
('early-land-plants','The timescale of early land plant evolution','J. L. Morris and others, in PNAS 115','https://pmc.ncbi.nlm.nih.gov/articles/PMC5877938','Morris and others, 2018'),
('great-extinctions','Mass extinctions, with the losses that A. D. Barnosky and others counted in Nature 471','Our World in Data','https://ourworldindata.org/mass-extinctions','Our World in Data, after Barnosky and others, 2011'),
('oldest-forest','Mid-Devonian Archaeopteris roots signal revolutionary change in earliest fossil forests','W. E. Stein and others, in Current Biology 30','https://doi.org/10.1016/j.cub.2019.11.067','Stein and others, 2020'),
('tracks-ashore','Earliest amniote tracks recalibrate the timeline of tetrapod evolution','J. A. Long and others, in Nature 641','https://pmc.ncbi.nlm.nih.gov/articles/PMC12119326/','Long and others, 2025'),
('siberian-traps',"High-precision geochronology confirms voluminous magmatism before, during, and after Earth's most severe extinction",'S. D. Burgess and S. A. Bowring, in Science Advances 1','https://pmc.ncbi.nlm.nih.gov/articles/PMC4643808','Burgess and Bowring, 2015'),
('dawn-of-dinosaurs','Dating the origin of dinosaurs','H.-D. Sues, in PNAS 113','https://pmc.ncbi.nlm.nih.gov/articles/PMC4725533','Sues, 2016'),
('earliest-mammal','Earliest known mammal is identified using fossil tooth records','Natural History Museum, London, on S. F. Cabreira and others, in Journal of Anatomy','https://www.nhm.ac.uk/press-office/press-releases/earliest-known-mammal-is-identified-using-fossil-tooth-records.html','Natural History Museum, London, 2022'),
('earliest-birds','New early bird species revealed by fossils unearthed in China','Natural History Museum, London','https://www.nhm.ac.uk/discover/news/2025/february/new-early-bird-species-revealed-fossils-unearthed-china.html','Natural History Museum, London, 2025'),
('earliest-flowers','The emergence of earliest angiosperms may be earlier than fossil evidence indicates','K. Salomo and others, in Systematic Botany 42','https://pmc.ncbi.nlm.nih.gov/articles/PMC5792071','Salomo and others, 2017'),
('dinosaurs-last-day','The eruptive tempo of Deccan volcanism in relation to the Cretaceous-Paleogene boundary','C. J. Sprain and others, in Science 363','https://par.nsf.gov/servlets/purl/10111636','Sprain and others, 2019'),
('india-meets-asia-dated','The timing of India-Asia collision onset: facts, theories, controversies','X. Hu and others, in Earth-Science Reviews 160','https://doi.org/10.1016/j.earscirev.2016.07.014','Hu and others, 2016'),
('ice-comes-to-antarctica','Rapid stepwise onset of Antarctic glaciation and deeper calcite compensation in the Pacific Ocean','H. K. Coxall and others, in Nature 433','https://doi.org/10.1038/nature03135','Coxall and others, 2005'),
('grass-in-africa','Grassy habitats in Africa far earlier than was thought','University of Washington News, on two papers in Science 380','https://www.washington.edu/news/2023/04/13/grassy-habitat-africa/','University of Washington, 2023'),
('oldest-tools','3.3-million-year-old stone tools from Lomekwi 3, West Turkana, Kenya','S. Harmand and others, in Nature 521','https://doi.org/10.1038/nature14464','Harmand and others, 2015'),
('isthmus-of-panama','Formation of the Isthmus of Panama',"A. O'Dea and others, in Science Advances 2",'https://doi.org/10.1126/sciadv.1600883',"O'Dea and others, 2016"),
('oldest-people','The age of the hominin fossils from Jebel Irhoud, Morocco, and the origins of the Middle Stone Age','D. Richter and others, in Nature 546','https://openresearch-repository.anu.edu.au/handle/1885/138054','Richter and others, 2017'),
('people-spread','Origins of modern human ancestry','A. Bergström and others, in Nature 590','https://doi.org/10.1038/s41586-021-03244-5','Bergström and others, 2021'),
('hand-in-sulawesi','A hand on the wall of the cave Liang Metanduno in Sulawesi, as EurekAlert tells it','A paper in Nature','https://www.eurekalert.org/news-releases/1112900','EurekAlert, 2026'),
('height-of-the-ice','The Last Glacial Maximum','P. U. Clark and others, in Science 325','https://doi.org/10.1126/science.1172873','Clark and others, 2009'),
('white-sands','Evidence of humans in North America during the Last Glacial Maximum','M. R. Bennett and others, in Science 373','https://doi.org/10.1126/science.abg7586','Bennett and others, 2021'),
('origins-of-farming','The Origins of Agriculture in the Near East','M. A. Zeder, in Current Anthropology 52','https://doi.org/10.1086/659307','Zeder, 2011'),
('catalhoyuk','Neolithic Site of Çatalhöyük','UNESCO World Heritage Centre','https://whc.unesco.org/en/list/1405/','UNESCO World Heritage Centre, 2012'),
]
Y=lambda y,d=None: f'{{ year: {y}, doubt: {d} }}' if d else str(y)
F=lambda a,b,c=None: f'{{ from: {a}, to: {b}'+(f', best: {c}' if c is not None else '')+' }'
E='earth'
H=[ # id, name, when ('m', date) or ('l', start, end), where, rank, evidence [(source, sure)], comment
('birth-of-the-sun',"The Sun's birth",('m',Y(-4567900000,1000000)),'sun',92,[('first-solids','worked out')],None),
('first-seas','First seas',('m',Y(-4404000000,8000000)),E,76,[('oldest-zircon','disputed')],None),
('first-lands','First lands',('m',Y(-4030000000,30000000)),E,58,[('oldest-rocks','measured')],None),
('first-life','First life',('m',F(-4330000000,-3480000000,-3700000000)),E,88,[('traces-in-greenland','disputed'),('shared-ancestor','worked out'),('life-in-hot-springs','measured')],
 'Nobody knows where it began, or when. All that lives today comes from one kind of cell, which lived some 4,200 million\nyears ago. The oldest traces that most agree on are 3,480 million years old. The date lies on older ones, and these are\ndisputed.'),
('air-with-oxygen','Air with oxygen',('l',F(-2460000000,-2426000000,-2430000000),Y(-2060000000,40000000)),E,74,[('gumsley-2017','disputed')],None),
('first-freeze','The first freeze',('l',Y(-2460000000,10000000),Y(-2426000000,10000000)),E,52,[('gumsley-2017','disputed')],None),
('first-complex-cells','First complex cells',('m',F(-1650000000,-1635000000)),E,64,[('threads-of-cells','measured')],None),
('rodinia','Rodinia',('l',F(-1000000000,-900000000,-900000000),F(-825000000,-740000000,-750000000)),E,54,[('rodinia-synthesis','worked out')],
 'All of the lands, or nearly all, lay together in one.'),
('frozen-earth','Frozen Earth',('l',Y(-717000000,500000),Y(-659300000,1500000)),E,82,[('hoffman-2017','disputed')],None),
('second-frozen-earth','Frozen once more',('l',F(-650000000,-639000000,-640000000),F(-636000000,-634700000,-636000000)),E,50,[('hoffman-2017','disputed')],None),
('first-animals','First animals',('m',F(-800000000,-558000000,-574000000)),E,84,[('mistaken-point','measured'),('clocks-of-animals','disputed')],
 'The oldest large ones that left a trace lay on the floor of the sea 574 million years ago. The clocks in what lives\ntoday put the beginning far earlier.'),
('cambrian-explosion','Cambrian explosion',('l',Y(-538800000,600000),F(-518000000,-497000000,-500000000)),E,73,[('first-arthropods','measured'),('chart-of-the-ages','measured')],None),
('plants-on-land','Plants on land',('m',F(-515000000,-469000000,-469000000)),E,66,[('early-land-plants','disputed')],None),
('ordovician-extinction','Ordovician extinction',('l',Y(-444000000,1000000),Y(-443100000,900000)),E,40,[('great-extinctions','worked out'),('chart-of-the-ages','measured')],None),
('steps-ashore','First steps ashore',('m',F(-390000000,-355000000,-390000000)),E,65,[('tracks-ashore','disputed')],None),
('first-forests','First forests',('m',F(-393000000,-383000000,-386000000)),(E,'-74.03, 42.32','north america'),68,[('oldest-forest','measured')],
 'The roots of the oldest that is known lie near the town of Cairo, some 150 km north of New York.'),
('devonian-extinction','Devonian extinction',('l',Y(-372150000,460000),Y(-358860000,190000)),E,38,[('great-extinctions','worked out'),('chart-of-the-ages','measured')],None),
('pangaea','Pangaea',('l',F(-340000000,-300000000,-320000000),F(-201000000,-175000000,-195000000)),E,75,[('cao-2024','worked out')],
 'From the time when what is now New York came to lie against Africa until the two parted.'),
('great-dying','The great dying',('l',Y(-251941000,37000),Y(-251880000,31000)),E,80,[('siberian-traps','measured')],None),
('first-dinosaurs','First dinosaurs',('m',F(-243000000,-231000000,-231400000)),E,72,[('dawn-of-dinosaurs','measured')],None),
('first-mammals','First mammals',('m',F(-225000000,-205000000,-205000000)),E,57,[('earliest-mammal','disputed')],None),
('triassic-extinction','Triassic extinction',('m',Y(-201400000,200000)),E,42,[('great-extinctions','worked out'),('chart-of-the-ages','measured')],None),
('atlantic-opens','The Atlantic opens',('l',F(-201000000,-175000000,-195000000),F(-110000000,-100000000,-100000000)),E,61,[('cao-2024','worked out')],
 'First between America in the north and Africa, and last of all between Brazil and Africa.'),
('first-birds','First birds',('m',Y(-149000000,2000000)),E,56,[('earliest-birds','measured')],None),
('first-flowers','First flowers',('m',F(-150000000,-125000000,-130000000)),E,63,[('earliest-flowers','disputed')],None),
('end-of-the-dinosaurs','The dinosaurs end',('m',Y(-66052000,8000)),(E,'-89.5, 21.3','north america'),91,[('dinosaurs-last-day','measured')],
 'A rock some ten kilometres wide came down where the coast of Yucatan lies today.'),
('india-meets-asia','India meets Asia',('m',Y(-59000000,1000000)),E,53,[('india-meets-asia-dated','measured')],None),
('ice-on-antarctica','Antarctica freezes',('m',F(-34500000,-33500000,-34000000)),E,51,[('ice-comes-to-antarctica','measured')],None),
('grass-spreads','Grass spreads',('l',F(-22000000,-20000000,-21000000),F(-10000000,-6000000,-8000000)),E,45,[('grass-in-africa','disputed')],None),
('first-tools','First tools',('m',Y(-3300000,50000)),E,59,[('oldest-tools','disputed')],None),
('the-americas-meet','The Americas meet',('m',F(-3000000,-2700000,-2800000)),(E,'-79.9, 9.1','none'),47,[('isthmus-of-panama','disputed')],None),
('ice-ages-begin','Ice ages begin',('m',Y(-2580000,10000)),E,62,[('chart-of-the-ages','measured')],None),
('first-people','First people',('m',Y(-313000,34000)),(E,'-8.87, 31.85','none'),86,[('oldest-people','measured')],None),
('people-leave-africa','People leave Africa',('m',F(-68000,-38000,-58000)),E,60,[('people-spread','worked out')],None),
('first-pictures','First pictures',('m',F(-75000,-65800,-65800)),E,49,[('hand-in-sulawesi','measured')],None),
('last-great-ice','The last ice',('l',F(-31000,-24500,-24500),F(-18000,-17000,-17500)),E,70,[('height-of-the-ice','measured')],
 'The time in which the ice of the last ice age stood at its widest.'),
('people-in-america','People reach America',('m',F(-21000,-19000,-20500)),(E,'-106.32, 32.78','none'),55,[('white-sands','disputed')],None),
('first-farms','First farms',('m',Y(-9500,500)),E,78,[('origins-of-farming','disputed')],None),
('first-towns','First towns',('l',Y(-7400,100),Y(-6200,100)),(E,'32.83, 37.67','none'),67,[('catalhoyuk','measured')],
 'Up to eight thousand people lived in this one, wall to wall, and went in and out by the roofs.'),
]
def q(t): return f'"{t}"' if (': ' in t or t.startswith('-') or t[0].isdigit() or '#' in t) else t
out=['# The great moments of the Sun, of the Earth and of life on it, until 6000 BC. They are named on the line of time, the','# highest rank first. What the Earth looked like is told by its maps, so nothing is drawn for them here.','']
for i,(id,title,by,link,credit) in enumerate(S):
    if i: out+=['---']
    out+=[f'source: {C}{id}',f'title: {q(title)}',f'by: {q(by)}',f'link: {link}','licence: Facts. Only the numbers are used.',f'credit: {q(credit)}','']
used={s for h in H for s,_ in h[5]}
assert {s[0] for s in S}<=used, {s[0] for s in S}-used
for id,name,when,where,rank,ev,comment in H:
    out+=['---']
    if comment: out+=['# '+l for l in comment.split('\n')]
    out+=[f'happening: {C}{id}','names:',f'  - {{ name: {name}, language: en }}']
    if when[0]=='m': out+=[f'moment: {when[1]}']
    else:
        one=f'life: {{ start: {when[1]}, end: {when[2]} }}'
        out+= [one] if len(one)<=110 else ['life:',f'  start: {when[1]}',f'  end: {when[2]}']
    if isinstance(where,tuple):
        t,g,p=where; out+=[f'where: {{ thing: {C}{t}, ground: [{g}]'+(f', plate: {p}' if p else '')+' }']
    else: out+=[f'where: {{ thing: {C}{where} }}']
    out+=[f'rank: {rank}']
    es=[f'{{ source: {C}{s}, sure: {u} }}' for s,u in ev]
    out+= [f'evidence: [{es[0]}]'] if len(es)==1 else ['evidence:']+[f'  - {e}' for e in es]
    out+=['']
open(sys.argv[1]+'/content/cosmos/happenings.yaml','w').write('\n'.join(out).rstrip()+'\n')
print(len(H),'happenings',len(S),'sources', 'ranks twice:', sorted(r for r in {h[4] for h in H} if sum(h[4]==r for h in H)>1))
