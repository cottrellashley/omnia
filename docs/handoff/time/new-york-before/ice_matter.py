# ice_matter.py <out.yaml> : old ice, from a block with its bubbles down to the frame of its molecules
import sys, numpy as np, itertools
rng=np.random.default_rng(11)
f=lambda v: '['+', '.join(f'{x:.4g}' for x in v)+']'
# ---- the frame. Oxygens of ice Ih, with the hydrogens put so that each oxygen has two near ones and two far ones
A,C,Z=4.5181,7.3560,0.0622
a1=np.array([A,0,0]); a2=np.array([-A/2,A*np.sqrt(3)/2,0]); a3=np.array([0,0,C])
frac=[(1/3,2/3,Z),(2/3,1/3,Z+.5),(2/3,1/3,1-Z),(1/3,2/3,.5-Z)]
n=(3,3,2); S=np.array([a1*n[0],a2*n[1],a3*n[2]]); O=[]
for i,j,k in itertools.product(*map(range,n)):
    for u,v,w in frac: O.append((i+u)*a1+(j+v)*a2+(k+w)*a3)
O=np.array(O); inv=np.linalg.inv(S)
def near(d): q=d@inv; q-=np.round(q); return q@S
edges=[]
for i in range(len(O)):
    for j in range(i+1,len(O)):
        d=near(O[j]-O[i]); 
        if np.linalg.norm(d)<3.0: edges.append((i,j,d))
deg=np.bincount([e for i,j,_ in edges for e in (i,j)]); assert (deg==4).all(),deg
print(len(O),'molecules',len(edges),'bonds, each',round(float(np.mean([np.linalg.norm(d) for *_,d in edges])),3),'A')
# walk along bonds that have no way yet, until each has one: every molecule then gives two and takes two
way={}; left={i:[] for i in range(len(O))}
for e,(i,j,_) in enumerate(edges): left[i].append(e); left[j].append(e)
for start in range(len(O)):
    while any(e not in way for e in left[start]):
        at=start
        while True:
            free=[e for e in left[at] if e not in way]
            if not free: break
            e=free[rng.integers(len(free))]; way[e]=at; i,j,_=edges[e]; at=j if at==i else i
gives={i:[] for i in range(len(O))}
for e,(i,j,d) in enumerate(edges): gives[way[e]].append(d if way[e]==i else -d)
assert all(len(v)==2 for v in gives.values())
places=[]
for i in range(len(O)):
    u,v=[g/np.linalg.norm(g) for g in gives[i]]
    z=(u+v)/np.linalg.norm(u+v); x=(u-v)/np.linalg.norm(u-v); y=np.cross(z,x); R=np.c_[x,y,z]
    ang=np.degrees(np.arccos(np.clip((np.trace(R)-1)/2,-1,1))); w,V=np.linalg.eig(R); ax=np.real(V[:,np.argmin(abs(w-1))])
    s=np.array([R[2,1]-R[1,2],R[0,2]-R[2,0],R[1,0]-R[0,1]]); ax=ax*np.sign(ax@s) if ax@s else ax
    places.append((O[i],ax,ang))
# seen along its channels, a little from the side
t=np.radians(9); T=np.array([[1,0,0],[0,np.cos(t),-np.sin(t)],[0,np.sin(t),np.cos(t)]])
mid=O[np.argmin(np.linalg.norm(O-O.mean(0),axis=1))]
def turned(p):
    o,ax,ang=p; q=T@(o-mid); a=np.radians(ang); K=np.array([[0,-ax[2],ax[1]],[ax[2],0,-ax[0]],[-ax[1],ax[0],0]]); R=T@(np.eye(3)+np.sin(a)*K+(1-np.cos(a))*K@K)
    an=np.degrees(np.arccos(np.clip((np.trace(R)-1)/2,-1,1))); s=np.array([R[2,1]-R[1,2],R[0,2]-R[2,0],R[1,0]-R[0,1]])
    if np.linalg.norm(s)<1e-6: w,V=np.linalg.eig(R); s=np.real(V[:,np.argmin(abs(w-1))])
    return q,s/np.linalg.norm(s),an
P=[turned(p) for p in places]; first=min(range(len(P)),key=lambda i:np.linalg.norm(P[i][0]))
# ---- the block: bubbles of old air
R,many=1.22e-2,620; at=[]; size=[]
while len(at)<many:
    p=rng.uniform(-1,1,3)*np.array([9.4e-3,7.4e-3,6.6e-3]); r=float(np.clip(rng.lognormal(np.log(1.5e-4),.45),5e-5,4.6e-4))
    if np.linalg.norm(p)+r>R or np.linalg.norm(p)<1.1e-3: continue
    if all(np.linalg.norm(p-q)>r+s+1.2e-4 for q,s in zip(at,size)): at.append(p); size.append(r)
def flake(seed,wide):
    g=np.random.default_rng(seed); k=6; a=np.sort(g.random(k)*2*np.pi*.12+np.arange(k)*2*np.pi/k); r=wide*g.uniform(.75,1.15,k); th=wide*.13
    return [[r[i]*np.cos(a[i]),r[i]*np.sin(a[i])*.8,s*th] for s in (1,-1) for i in range(k)]
o=[]
o.append(f'''# Old ice, such as lay over New York until some 23,700 years ago. Snow fell, year after year, and was pressed until only
# closed bubbles were left of the air between its flakes. So each bubble holds air of the time in which its snow fell.
#
# In ice from the middle of Greenland there are 220 to 330 bubbles in a cubic centimetre. This block has about as many. How
# large they are and where they lie was arranged by a rule.
specimen: block:matter/ice/block
names: [{{ name: Old ice, language: en }}]
reach: 1.25e-2
next: {{ specimen: block:matter/ice/dust, at: [0, 0, 0] }}
medium: {{ dark: "#062a3a", light: "#b9dbe6", sight: 0.02 }}
pieces:
  - name: bubbles of old air
    made of:
      - {{ ball: {{ radius: 1e-4 }}, wash: "#f4f8fb", rough: 0.02, look: hollow }}
    copies:
      - places:''')
for p,r in zip(at,size): o.append(f'          - {{ at: {f(p)}, size: {r/1e-4:.3g} }}')
b=max(range(many),key=lambda i:size[i]-.03*np.linalg.norm(at[i]))
o.append(f'''words:
  - {{ names: [{{ name: Air of the ice age, language: en }}], at: {f(at[b])}, widest: 1.6e-2, narrowest: 1.2e-3 }}
evidence:
  - {{ source: block:matter/source/bubbles-in-old-ice, sure: measured, facts: [pieces] }}
  - {{ source: block:matter/source/bubbles-in-old-ice, sure: example }}

---
# Dust that the wind blew onto the snow. While the great ice was at its largest, a hundred times as much of it fell on the
# middle of Greenland as after the ice had gone. Most of it is some 1.7 thousandths of a millimetre wide. These flakes are
# arranged by eye.
specimen: block:matter/ice/dust
names: [{{ name: Dust in the ice, language: en }}]
reach: 6e-6
next: {{ specimen: block:matter/ice/frame, at: [2.05e-6, 6e-7, 1.1e-6] }}
medium: {{ dark: "#04222f", light: "#a9d0dc", sight: 1.1e-5 }}
pieces:''')
spots=[(0,0,-1.5e-6,3.1e-6,'#8a6f52'),(-5.4e-6,2.9e-6,-3e-6,1.9e-6,'#a08a6c'),(-3.1e-6,-4.6e-6,1.4e-6,1.3e-6,'#7b5a42'),(5.8e-6,-4.2e-6,-2.2e-6,1.6e-6,'#93836e'),(6.6e-6,4.8e-6,-4.4e-6,1.1e-6,'#b3a48c'),(-7.9e-6,-1.6e-6,2.1e-6,.8e-6,'#6f6256'),(1.6e-6,6.7e-6,1.2e-6,.9e-6,'#94714f'),(2.4e-6,-7.6e-6,-.9e-6,.7e-6,'#a89a84')]
for i,(x,y,z,w,c) in enumerate(spots):
    x,y,z,w=x/2,y/2,z/2,w/2
    ax=rng.normal(size=3); ax/=np.linalg.norm(ax)
    o.append(f'''  - name: flake of clay {i+1}
    made of:
      - solid:
          {{ corners: [{', '.join(f(q) for q in flake(i+3,w))}] }}
        wash: "{c}"
        rough: 0.7
        look: flaky
        wide: {w*.5:.2g}
    copies:
      - places:
          - {{ at: {f((x,y,z))}, turned: {{ about: [{ax[0]:.2f}, {ax[1]:.2f}, {ax[2]:.2f}], by: {int(rng.integers(20,160))} }} }}''')
o.append(f'''evidence:
  - {{ source: block:matter/source/dust-in-old-ice, sure: worked out, facts: [pieces] }}
  - {{ source: block:matter/source/dust-in-old-ice, sure: example }}

---
# The frame of ice. Each molecule of water holds on to four others, all of them equally far away: with its own two hydrogens
# to two of them, and by those of the two others. So they stand in rings of six, with a wide channel through each. Water
# fills those as it melts, and that is why ice is lighter than water and floats.
#
# Where the oxygens lie was measured. Which way each molecule is turned is left to chance in real ice, as long as one
# hydrogen lies between every two oxygens. It is so here too.
specimen: block:matter/ice/frame
names: [{{ name: "Ice, molecule by molecule", language: en }}]
reach: 2.5e-9
next: {{ specimen: block:matter/water/molecule, at: {f(P[first][0]*1e-10)} }}
medium: {{ dark: "#01070e", light: "#1b5a78", sight: 1.2e-9 }}
one beat: 1e-12
pieces:
  - name: one molecule of water
    made of:
      - {{ ball: {{ radius: 0.95e-10 }}, wash: "#0f4a78", rough: 0.95, glow: 0.5, look: downy }}
      - {{ ball: {{ at: [7.573e-11, 0, 5.864e-11], radius: 6e-11 }}, wash: "#9fc4cf", rough: 0.95, glow: 0.2, look: downy }}
      - {{ ball: {{ at: [-7.573e-11, 0, 5.864e-11], radius: 6e-11 }}, wash: "#9fc4cf", rough: 0.95, glow: 0.2, look: downy }}
    copies:
      - lattice:
          steps: [{', '.join(f(T@s*1e-10) for s in S)}]
          within: 2.5e-9
      - places:''')
for q,ax,an in P: o.append(f'          - {{ at: {f(q*1e-10)}, turned: {{ about: [{ax[0]:.3f}, {ax[1]:.3f}, {ax[2]:.3f}], by: {an:.1f} }} }}')
o.append('''    moves: { stray: 6e-12, rock: { by: 5 } }
    in the way: makes way
words:
  - { names: [{ name: "One ring of six", language: en }], at: [0, 0, 0], widest: 2.6e-9, narrowest: 9e-10 }
evidence:
  - { source: block:matter/source/cell-of-ice, sure: measured, facts: [pieces] }
  - { source: block:matter/source/cell-of-ice, sure: example }

---
source: block:matter/source/bubbles-in-old-ice
title: Developing a bubble number-density paleoclimatic indicator for glacier ice
by: M. K. Spencer, R. B. Alley and J. J. Fitzpatrick, in Journal of Glaciology 52
link: https://pubs.usgs.gov/publication/70029436
licence: Facts. Only how many bubbles there are is used.
credit: Spencer, Alley and Fitzpatrick, 2006

---
source: block:matter/source/dust-in-old-ice
title: Continuous record of microparticle concentration and size distribution in the central Greenland NGRIP ice core during the last glacial period
by: U. Ruth, D. Wagenbach, J. P. Steffensen and M. Bigler, in Journal of Geophysical Research 108
link: https://doi.org/10.1029/2002JD002376
licence: Facts. Only how much dust there was, and how large it is, is used.
credit: Ruth and others, 2003

---
source: block:matter/source/cell-of-ice
title: Lattice constants and thermal expansion of H2O and D2O ice Ih between 10 and 265 K
by: K. Röttger, A. Endriss, J. Ihringer, S. Doyle and W. F. Kuhs, in Acta Crystallographica B50
link: https://doi.org/10.1107/S0108768194004933
licence: Facts. Only the size of the cell is used, as the page on ice by M. Chaplin gives it.
credit: Röttger and others, 1994
''')
open(sys.argv[1],'w').write('\n'.join(o))
