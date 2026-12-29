"""Puts the maps of the known ground into the Earth's recipes: known_recipe.py <repo> -> content/cosmos/known-ground.yaml and content/cosmos/known/*.png"""
import sys,json,hashlib,shutil,os,numpy as np
repo=sys.argv[1]; out=f'{repo}/content/cosmos/known'; os.makedirs(out,exist_ok=True); K=json.load(open('known/known.json')); h={}
for n in('kinds','used','climate'): src='known/'+('uses' if n=='used' else n)+'.png'; shutil.copyfile(src,f'{out}/{n}.png'); h[n]=hashlib.sha256(open(src,'rb').read()).hexdigest()[:32]
z=np.load('cold-when.npz'); y,c=z['years'],np.clip(z['cold'],0,1); o=np.argsort(-y); y,c=y[o],np.round(c[o],2); year=[-int(round(v*1000)) if v>=12 else 2000-int(round(v*1000)) for v in y]
year=[a if a<=-12000 or True else a for a in year]; pts=[(a,float(b)) for a,b in zip(year,c) if a<=-4000]; pts[-1]=(pts[-1][0],0.)
def thin(p,tol):                                    # leaves out what lies on the straight line between its neighbours
    keep=[0,len(p)-1]; st=[(0,len(p)-1)]
    while st:
        a,b=st.pop()
        if b-a<2: continue
        q=[abs(p[i][1]-(p[a][1]+(p[b][1]-p[a][1])*(p[i][0]-p[a][0])/(p[b][0]-p[a][0]))) for i in range(a+1,b)]; m=int(np.argmax(q))
        if q[m]>tol: keep.append(a+1+m); st+=[(a,a+1+m),(a+1+m,b)]
    return [p[i] for i in sorted(keep)]
ice=thin(pts,.025); print('dates of the ice',len(pts),'->',len(ice),ice[-9:])
mix=lambda g: '['+', '.join('{ kind: %s%s }'%(k,'' if v==1 else f', share: {v}') for k,v in g.items())+']'
rows='\n'.join(f'  - {mix(k["ground"])} # {i}{"" if list(k["ground"].values())==[1] else ", "+k["name"]}' for i,k in enumerate(K['kinds']) if k)
iced='\n'.join('  - { date: %d, share: %g }'%p for p in ice)
text=f'''# Which kinds of ground lay where on the Earth in the last 800,000 years, as far as maps of plants and of fields tell. The
# kinds themselves stand in `typical.yaml`. `contract/known-ground.ts` says what the numbers in the three pictures mean, and
# gives the kinds at a place on a date.
#
# The pairs of kinds come from a model of plants with 207 dates. In 100 cells of dry land they are its very kind for 76, over
# all of those dates. With the ground of today on every date it would be so for 58. Four things are set beside that model:
#
# - The great seas of sand, by hand.
# - High mountains, where even the warmest month stays under 2.5 °C. That goes by how far a spot lies over the middle of its
#   cell.
# - The open land of the ice ages from Portugal to Alaska. Pollen from north of 40 degrees tells of herbs everywhere there
#   21,000 years ago, and the model puts woods on two fifths of it.
# - The fields of Egypt, by what its old books of land tell. HYDE has a seventh of them.

source: block:cosmos/plants-of-the-ice-ages
title: Global vegetation patterns of the past 800,000 years
by: B. Huntley, J. R. M. Allen, M. Forrest, T. Hickler, R. Ohlemüller, J. S. Singarayer and P. J. Valdes
link: https://zenodo.org/records/7808916
licence: In the public domain (CC0)
credit: What grew where in the last 800,000 years after the model of B. Huntley and others (2023), changed

---
source: block:cosmos/krapp-2021
title: A statistics-based reconstruction of high-resolution global terrestrial climate for the last 800,000 years
by: M. Krapp, R. M. Beyer, S. L. Edmundson, P. J. Valdes and A. Manica, in the form of the package pastclim
link: https://zenodo.org/records/24906555
licence: Creative Commons Attribution 4.0 (https://creativecommons.org/licenses/by/4.0/)
credit: Warmth and rain of the last 800,000 years after M. Krapp and others (2021), changed. CC BY 4.0

---
source: block:cosmos/binney-2017
title: "Vegetation of Eurasia from the last glacial maximum to present: Key biogeographic patterns"
by: H. Binney, M. Edwards, M. Macias-Fauria and others
link: https://eprints.soton.ac.uk/404235
licence: No data of it are used, only what it says
credit: That the north of Europe and Asia was open land in the last ice age, after H. Binney and others (2017)

---
source: block:cosmos/butzer-1976
title: Early Hydraulic Civilization in Egypt
by: K. W. Butzer
link: https://isac.uchicago.edu/sites/default/files/uploads/shared/docs/early_hydraulic.pdf
licence: No data of it are used, only a few of its sums
credit: How much land the Egyptians farmed, about as K. W. Butzer (1976) has it

---
known ground: block:cosmos/earth
start: -800000

# What the numbers in the maps of the kinds mean, counted from 1.
mixes:
{rows}
under ice: ice sheet

kinds: {{ png: known/kinds.png, png hash: {h['kinds']} }}

# How much ice lay on the land, by the same maps of plants: none more than today, or as much as 22,000 years ago.
ice:
{iced}

# The Sahara and the lands east of it were green while the summers of the north were hotter. That ended bit by bit.
before: {{ start: -10000, step: 50 years, ice: 0.62 }}

# The maps tell how much of the ground that is not barren was put to each use.
used:
  kinds: [field, pasture, town]
  not on: [stony desert, sand desert, bare rock, ice sheet]
  dates: [{', '.join(map(str,K['years']))}]
  png: known/used.png
  png hash: {h['used']}

climate: {{ png: known/climate.png, png hash: {h['climate']} }}

evidence:
  - {{ source: block:cosmos/plants-of-the-ice-ages, sure: worked out }}
  - {{ source: block:cosmos/ecoregions, sure: worked out, facts: [kinds] }}
  - {{ source: block:cosmos/mountain-ice, sure: worked out, facts: [kinds] }}
  - {{ source: block:cosmos/binney-2017, sure: worked out, facts: [kinds] }}
  - {{ source: block:cosmos/hyde, sure: worked out, facts: [used] }}
  - {{ source: block:cosmos/butzer-1976, sure: example, facts: [used] }}
  - {{ source: block:cosmos/krapp-2021, sure: worked out, facts: [climate] }}
'''
open(f'{repo}/content/cosmos/known-ground.yaml','w').write(text); print(h)
