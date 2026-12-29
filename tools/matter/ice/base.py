import math, random, itertools
import numpy as np

def num(v, d=4):
    v = float(v)
    if abs(v) < 1e-15: return '0'
    t = f'{v:.{d}g}'
    if 'e' in t:
        m, e = t.split('e'); t = f'{m}e{int(e)}'
    elif abs(v) < 1e-3:
        m, e = f'{v:.{d-1}e}'.split('e')
        if '.' in m: m = m.rstrip('0').rstrip('.')
        t = f'{m}e{int(e)}'
    return t
def vec(p, d=4): return '[' + ', '.join(num(x, d) for x in p) + ']'
EXTRA = 2
def corners_of(c):
    c = np.array(c, float)
    r = np.linalg.norm(c - c.mean(axis=0), axis=1).max()
    digits = round(-math.log10(r * 5e-7)) + EXTRA
    def told(v):
        v = round(float(v), digits)
        if v == 0: return '0'
        t = f'{v:.{max(0, digits + math.floor(math.log10(abs(v))))}e}'
        m, e = t.split('e')
        if '.' in m: m = m.rstrip('0').rstrip('.')
        return m if int(e) == 0 else f'{m}e{int(e)}'
    return '[' + ', '.join('[' + ', '.join(told(x) for x in p) + ']' for p in c) + ']'
def skin(wash, rough=None, clear=None, glow=None, look=None, wide=None):
    s = f'wash: "{wash}"'
    for n, v in (('rough', rough), ('clear', clear), ('glow', glow)):
        if v is not None: s += f', {n}: {num(v)}'
    if look: s += f', look: {look}'
    if wide: s += f', wide: {num(wide)}'
    return s
def ball(at, r, s): return f'{{ ball: {{ at: {vec(at)}, radius: {num(r)} }}, {s} }}'
def egg(a, b, r, s): return f'{{ egg: {{ from: {vec(a)}, to: {vec(b)}, radius: {num(r)} }}, {s} }}'
def rod(a, b, r, s, end=None): return f'{{ rod: {{ from: {vec(a)}, to: {vec(b)}, radius: {num(r)}' + (f', end: {num(end)}' if end else '') + f' }}, {s} }}'
def solid(c, s): return f'{{ solid: {{ corners: {corners_of(c)} }}, {s} }}'
def block(box, worn, seed, s, broken=None): return f'{{ block: {{ box: {vec(box)}, worn: {num(worn)}, seed: {seed}' + (f', broken: {num(broken)}' if broken else '') + f' }}, {s} }}'
def thread(pts, r, s, end=None, closed=False): return f'{{ thread: {{ through: [{", ".join(vec(p) for p in pts)}], radius: {num(r)}' + (f', end: {num(end)}' if end else '') + (', closed: true' if closed else '') + f' }}, {s} }}'
def place(at, about=None, by=0, size=1):
    s = f'{{ at: {vec(at)}'
    if about is not None and abs(by) > 1e-3: s += f', turned: {{ about: {vec(about, 3)}, by: {num(by)} }}'
    if size != 1: s += f', size: {num(size)}'
    return s + ' }'
def piece(name, forms, places=None, copies=None, moves=None, way=None):
    o = [f'  - name: {name}', '    made of:'] + [f'      - {f}' for f in forms]
    c = list(copies or [])
    if places is not None: c.append('places:\n' + '\n'.join(f'          - {p}' for p in places))
    if c: o += ['    copies:'] + [f'      - {x}' for x in c]
    if moves: o.append(f'    moves: {moves}')
    if way: o.append(f'    in the way: {way}')
    return '\n'.join(o)
def word(text, at, narrow=None, wide=None):
    return f'  - {{ names: [{{ name: "{text}", language: en }}], at: {vec(at)}' + (f', narrowest: {num(narrow)}' if narrow else '') + (f', widest: {num(wide)}' if wide else '') + ' }'
def spec(id, name, note, reach, medium, pieces, evidence, words=None, nxt=None, beat=None, top=None, surface=None):
    import textwrap
    lines = []
    for part in note.strip().split('\n\n'):
        lines += textwrap.wrap(' '.join(part.split()), 118) + ['']
    o = [('# ' + l).rstrip() for l in lines[:-1]] + [f'specimen: {id}', f'names: [{{ name: "{name}", language: en }}]', 'shows: picture', f'reach: {num(reach)}']
    if top: o.append(f'top: {num(top)}')
    if surface: o.append(f'surface: {{ {surface} }}')
    if nxt: o.append(f'next: {{ specimen: {nxt[0]}, at: {vec(nxt[1])} }}')
    o.append(f'medium: {{ dark: "{medium[0]}", light: "{medium[1]}"' + (f', sight: {num(medium[2])}' if len(medium) > 2 else '') + ' }')
    if beat: o.append(f'one beat: {num(beat)}')
    o += ['pieces:'] + pieces
    if words: o += ['words:'] + words
    o += ['evidence:'] + [f'  - {e}' for e in evidence]
    return '\n'.join(o) + '\n'
def source(id, title, maker, link, licence, credit, note=None):
    q = lambda t: '"' + t.replace('"', "'") + '"'
    o = []
    if note:
        import textwrap
        o += ['# ' + l for l in textwrap.wrap(' '.join(note.split()), 118)]
    o += [f'source: block:matter/source/{id}', f'title: {q(title)}', f'by: {q(maker)}', f'link: {link}', f'licence: {q(licence)}', f'credit: {q(credit)}']
    return '\n'.join(o) + '\n'
def unit(a):
    a = np.array(a, float); return a / np.linalg.norm(a)
def rot(axis, deg):
    x, y, z = unit(axis); t = math.radians(deg); c, s = math.cos(t), math.sin(t); C = 1 - c
    return np.array([[c+x*x*C, x*y*C-z*s, x*z*C+y*s], [y*x*C+z*s, c+y*y*C, y*z*C-x*s], [z*x*C-y*s, z*y*C+x*s, c+z*z*C]])
def axis_angle(M):
    # of a turning matrix
    t = math.acos(max(-1, min(1, (np.trace(M) - 1) / 2)))
    if t < 1e-6: return [0, 0, 1], 0
    if abs(t - math.pi) < 1e-4:
        w, v = np.linalg.eig(M); a = np.real(v[:, np.argmin(abs(w - 1))]); return a, 180
    a = np.array([M[2,1]-M[1,2], M[0,2]-M[2,0], M[1,0]-M[0,1]]) / (2 * math.sin(t))
    return a, math.degrees(t)
def frame_to(z, x=None):
    z = unit(z)
    if x is None: x = [1, 0, 0] if abs(z[0]) < 0.9 else [0, 1, 0]
    x = np.array(x, float); x = unit(x - z * (x @ z)); y = np.cross(z, x)
    return np.array([x, y, z]).T
def hull(planes):
    """The corners of all that lies behind these planes, each (out, far)."""
    P = [(unit(o), f / np.linalg.norm(np.array(o, float))) for o, f in planes]
    pts = []
    for a, b, c in itertools.combinations(P, 3):
        M = np.array([a[0], b[0], c[0]])
        if abs(np.linalg.det(M)) < 1e-7: continue
        p = np.linalg.solve(M, [a[1], b[1], c[1]])
        s = max(abs(x[1]) for x in P)
        if all(o @ p <= f + 1e-7 * s for o, f in P) and not any(np.linalg.norm(p - q) < 1e-6 * s for q in pts): pts.append(p)
    return pts
