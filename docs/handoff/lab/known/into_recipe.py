"""Puts the folded sheets of the ground before into the recipe of the Earth, with their hashes: into_recipe.py <repo>. It can run again after the sheets have changed."""
import json,glob,re,shutil,os,sys
repo=sys.argv[1]; H='/home/user/lab/globe/'; rows=[json.loads(l) for f in sorted(glob.glob(H+'fold.?.jsonl')) for l in open(f)]; assert len(rows)==24,len(rows)
rows.sort(key=lambda r:(r['level'],r['face'])); at=f'{repo}/content/cosmos/earth/before'; os.makedirs(at,exist_ok=True)
for r in rows: shutil.copyfile(f"{H}folded/{r['folded']}",f"{at}/{r['folded']}")
p=f'{repo}/content/cosmos/earth.yaml'; s=open(p,encoding='utf8').read()
if 'earth/before/3-0.folded' in s:
    for r in rows: s,n=re.subn(r"(folded: earth/before/"+re.escape(r['folded'])+r",\n\s+folded hash: )[0-9a-f]{32}",lambda m:m.group(1)+r['foldedHash'],s); assert n==1,(r['folded'],n)
    open(p,'w',encoding='utf8').write(s); print('hashes'); sys.exit()
entries="""    # How the ground was before, spot by spot: `before` in contract/pictures.ts says how that is told. It holds the land that
    # the sea took, lakes that are gone or were not there yet, the green Sahara, and the woods and grass under the fields.
"""
for r in rows:
    entries+=f"""    - {{
        face: {r['face']},
        level: {r['level']},
        x: 0,
        y: 0,
        across: {r['across']},
        up: {r['up']},
        before: {{ start: -10000, end: 2020 }},
        folded: earth/before/{r['folded']},
        folded hash: {r['foldedHash']},
      }}
"""
a="  # Gas light came to the largest cities first"; assert s.count(a)==1; s=s.replace(a,entries+a,1)
a="  - { source: block:cosmos/new-york-before, sure: example, facts: [picture] }\n"; assert s.count(a)==1
s=s.replace(a,a+"""  - { source: block:cosmos/earth-before, sure: example, facts: [picture] }
  - { source: block:cosmos/hyde, sure: worked out, facts: [picture] }
  - { source: block:cosmos/ecoregions, sure: worked out, facts: [picture] }
""",1)
new="""source: block:cosmos/hyde
title: HYDE 3.3, how much land people farmed, grazed and built on since 10,000 BC
by: K. Klein Goldewijk, A. Beusen, J. Doelman and E. Stehfest, Utrecht University and PBL
link: https://doi.org/10.24416/UU01-94FNH0
licence: Creative Commons Attribution 4.0 (https://creativecommons.org/licenses/by/4.0/)
credit: When fields, pastures and towns came, after HYDE 3.3 by K. Klein Goldewijk and others, changed. CC BY 4.0

---
source: block:cosmos/ecoregions
title: Ecoregions 2017, the natural regions of the land
by: E. Dinerstein and others, for RESOLVE
link: https://ecoregions.appspot.com/
licence: Creative Commons Attribution 4.0 (https://creativecommons.org/licenses/by/4.0/)
credit: Natural regions after Ecoregions 2017 © Resolve. CC BY 4.0

---
source: block:cosmos/earth-before
title: How the Earth looked from 10,000 BC to today, worked out by rule
by: Omnia, out of today's picture, natural regions, heights and depths, old shores, and how much land people have used since then
licence: Those of the sources that it is made of
credit: The looks of the Earth before today are worked out, and nobody saw them from above. They show about how far coasts, lakes, woods and fields reached

---
part: map on a globe
name: today
"""
a="part: map on a globe\nname: today\n"; assert s.count(a)==1; s=s.replace(a,new,1)
a="""# It comes in over the land of the ice ages while the last of the ice melts and the sea fills up, and is all there by
# 6000 BC.
life: { start: -10000 }
picture:
  takes: 4000 years
"""; assert s.count(a)==1
s=s.replace(a,"""# It comes in over the drawn land of the ice ages, and is all there by 10,000 BC. From then on the ice melts, the sea fills
# up, and each spot of the ground comes to its look of today on a date of its own.
life: { start: -12000 }
picture:
  takes: 2000 years
""",1)
a="""    - { date: -10000, share: 0.332 }
"""; assert s.count(a)==1; s=s.replace(a,"""    - { date: -12000, share: 0.457 }
    - { date: -11550, share: 0.424 }
""",1)
a="""    - { date: -10000, metres: -52.3 }
"""; assert s.count(a)==1; s=s.replace(a,"""    - { date: -12000, metres: -70.5 }
    - { date: -11050, metres: -60.0 }
""",1)
open(p,'w',encoding='utf8').write(s); print('all of it')
