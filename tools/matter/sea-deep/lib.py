import math, random
def num(v):
    if v == 0: return '0'
    s = f'{v:.3e}'
    m, e = s.split('e'); m = m.rstrip('0').rstrip('.')
    e = int(e)
    return m if e == 0 else f'{m}e{e}'
def vec(p): return '[' + ', '.join(num(x) for x in p) + ']'
def dec(v): return f'{v:.3f}'.rstrip('0').rstrip('.') or '0'
def skin(wash, rough=0.6, clear=0, glow=0, look=None, wide=None):
    s = f'wash: "{wash}", rough: {dec(rough)}'
    if clear: s += f', clear: {dec(clear)}'
    if glow: s += f', glow: {dec(glow)}'
    if look: s += f', look: {look}'
    if wide: s += f', wide: {num(wide)}'
    return s
def ball(at, r, s): return f'{{ ball: {{ at: {vec(at)}, radius: {num(r)} }}, {s} }}'
def egg(a, b, r, s): return f'{{ egg: {{ from: {vec(a)}, to: {vec(b)}, radius: {num(r)} }}, {s} }}'
def rod(a, b, r, s, end=None): return f'{{ rod: {{ from: {vec(a)}, to: {vec(b)}, radius: {num(r)}' + (f', end: {num(end)}' if end else '') + f' }}, {s} }}'
def num6(v):
    if v == 0: return '0'
    m, e = f'{v:.7e}'.split('e'); m = m.rstrip('0').rstrip('.'); e = int(e)
    return m if e == 0 else f'{m}e{e}'
def vec6(p): return '[' + ', '.join(num6(x) for x in p) + ']'
def solid(c, s): return f'{{ solid: {{ corners: [{", ".join(vec6(p) for p in c)}] }}, {s} }}'
def thread(pts, r, s, end=None, closed=False): return f'{{ thread: {{ through: [{", ".join(vec(p) for p in pts)}], radius: {num(r)}' + (f', end: {num(end)}' if end else '') + (', closed: true' if closed else '') + f' }}, {s} }}'
def tangle(within, length, bend, r, seed, s, long=None): return f'{{ tangle: {{ within: {num(within)}, length: {num(length)}, bend: {num(bend)}, radius: {num(r)}, seed: {seed}' + (f', long: {num(long)}' if long else '') + f' }}, {s} }}'
def dots(count, at, s, within=None, shell=None, pixels=1.5, seed=1):
    w = f'within: {num(within)}' if within else f'shell: {{ radius: {num(shell[0])}, number: {shell[1]} }}'
    return f'{{ dots: {{ count: {count}, at: {vec(at)}, {w}, pixels: {pixels}, seed: {seed} }}, {s} }}'
def place(at, about=None, by=0, size=1):
    s = f'{{ at: {vec(at)}'
    if about is not None and abs(by) > 1e-3: s += f', turned: {{ about: [{", ".join(dec(x) for x in about)}], by: {dec(by)} }}'
    if size != 1: s += f', size: {dec(size)}'
    return s + ' }'
def piece(name, forms, places=None, copies=None, moves=None, way=None):
    o = [f'  - name: {name}', '    made of:'] + [f'      - {f}' for f in forms]
    c = list(copies or [])
    if places is not None: c.append('places:\n' + '\n'.join(f'          - {p}' for p in places))
    if c: o += ['    copies:'] + [f'      - {x}' for x in c]
    if moves: o.append(f'    moves: {moves}')
    if way: o.append(f'    in the way: {way}')
    return '\n'.join(o)
def word(text, at, narrow=None, wide=None): return f'  - {{ names: [{{ name: {text}, language: en }}], at: {vec(at)}' + (f', narrowest: {num(narrow)}' if narrow else '') + (f', widest: {num(wide)}' if wide else '') + ' }'
def spec(id, name, note, reach, medium, pieces, words, evidence, nxt=None, beat=None):
    o = ['\n'.join(('# ' + l).rstrip() for l in note.strip().split('\n')), f'specimen: {id}', f'names: [{{ name: {name}, language: en }}]', 'shows: picture', f'reach: {num(reach)}']
    if nxt: o.append(f'next: {{ specimen: {nxt[0]}, at: {vec(nxt[1])} }}')
    o.append(f'medium: {{ dark: "{medium[0]}", light: "{medium[1]}"' + (f', sight: {num(medium[2])}' if len(medium) > 2 else '') + ' }')
    if beat: o.append(f'one beat: {num(beat)}')
    o += ['pieces:'] + pieces
    if words: o += ['words:'] + words
    o += ['evidence:'] + [f'  - {e}' for e in evidence]
    return '\n'.join(o) + '\n'
# vectors
def add(a, b): return [x + y for x, y in zip(a, b)]
def sub(a, b): return [x - y for x, y in zip(a, b)]
def mul(a, k): return [x * k for x in a]
def dot(a, b): return sum(x * y for x, y in zip(a, b))
def cross(a, b): return [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]]
def norm(a): return math.sqrt(dot(a, a))
def unit(a):
    n = norm(a); return [x / n for x in a]
def rot(axis, deg, p):
    a = unit(axis); t = math.radians(deg); c, s = math.cos(t), math.sin(t); d = dot(a, p); q = cross(a, p)
    return [p[i]*c + q[i]*s + a[i]*d*(1-c) for i in range(3)]
def z_to(d):
    d = unit(d); ax = cross([0, 0, 1], d); n = norm(ax)
    if n < 1e-9: return [1, 0, 0], (0 if d[2] > 0 else 180)
    return unit(ax), math.degrees(math.atan2(n, d[2]))
def mix(a, b, t):
    A = [int(a[i:i+2], 16) for i in (1, 3, 5)]; B = [int(b[i:i+2], 16) for i in (1, 3, 5)]
    return '#' + ''.join(f'{round(x + (y - x) * t):02x}' for x, y in zip(A, B))
def shade(c, k): return '#' + ''.join(f'{max(0, min(255, round(int(c[i:i+2], 16) * k))):02x}' for i in (1, 3, 5))
