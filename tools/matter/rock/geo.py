import math, random, itertools
import numpy as np
D = math.pi / 180
def V(*a): return np.array(a, float)
def unit(a): a = np.asarray(a, float); return a / np.linalg.norm(a)
def corners_of(planes, eps=1e-7):
    """Corners of the solid that lies behind all planes (n, d): n.p <= d."""
    N = np.array([unit(n) for n, d in planes]); Dd = np.array([d / np.linalg.norm(n) for n, d in planes])
    idx = np.array(list(itertools.combinations(range(len(N)), 3)))
    A = N[idx]; b = Dd[idx]
    det = np.linalg.det(A); ok = np.abs(det) > 1e-5
    if not ok.any(): return np.zeros((0, 3))
    P = np.linalg.solve(A[ok], b[ok][..., None])[..., 0]
    size = max(1.0, np.abs(Dd).max())
    inside = (P @ N.T <= Dd + eps * size).all(axis=1)
    P = P[inside]
    out = []
    for p in P:
        if not any(np.linalg.norm(p - q) < 1e-5 * size for q in out): out.append(p)
    return np.array(out) if out else np.zeros((0, 3))
def quat(axis, deg):
    a = unit(axis); h = deg * D / 2
    return np.array([*(a * math.sin(h)), math.cos(h)])
def qmul(a, b):  # first b, then a
    ax, ay, az, aw = a; bx, by, bz, bw = b
    return np.array([aw*bx + ax*bw + ay*bz - az*by, aw*by - ax*bz + ay*bw + az*bx, aw*bz + ax*by - ay*bx + az*bw, aw*bw - ax*bx - ay*by - az*bz])
def qrot(q, v):
    v = np.asarray(v, float); t = 2 * np.cross(q[:3], v)
    return v + q[3] * t + np.cross(q[:3], t)
def z_to(d):
    d = unit(d); c = np.cross([0, 0, 1], d); n = np.linalg.norm(c)
    if n < 1e-9: return np.array([0, 0, 0, 1.]) if d[2] > 0 else np.array([1., 0, 0, 0])
    return quat(c, math.degrees(math.atan2(n, d[2])))
def axis_angle(q):
    q = q / np.linalg.norm(q)
    if q[3] < 0: q = -q
    s = np.linalg.norm(q[:3])
    if s < 1e-7: return None
    return q[:3] / s, 2 * math.degrees(math.atan2(s, q[3]))
def from_matrix(M):
    """Quaternion of a turning matrix (columns = where the axes go)."""
    m = np.asarray(M); t = np.trace(m)
    if t > 0:
        s = math.sqrt(t + 1) * 2; q = [(m[2,1]-m[1,2])/s, (m[0,2]-m[2,0])/s, (m[1,0]-m[0,1])/s, s/4]
    else:
        i = int(np.argmax(np.diag(m))); j, k = (i+1) % 3, (i+2) % 3
        s = math.sqrt(m[i,i]-m[j,j]-m[k,k]+1) * 2; q = [0]*4
        q[i] = s/4; q[3] = (m[k,j]-m[j,k])/s; q[j] = (m[j,i]+m[i,j])/s; q[k] = (m[k,i]+m[i,k])/s
    return np.array(q)
def num(v, digits=4):
    if abs(v) < 1e-15: return '0'
    m, e = f'{v:.{digits-1}e}'.split('e'); m = m.rstrip('0').rstrip('.'); e = int(e)
    return m if e == 0 else f'{m}e{e}'
def vec(p, digits=4): return '[' + ', '.join(num(float(x), digits) for x in p) + ']'
def dec(v, n=4): return f'{v:.{n}f}'.rstrip('0').rstrip('.') or '0'
def skin(wash, rough=0.5, clear=0, glow=0, look=None, wide=None):
    s = f'wash: "{wash}", rough: {dec(rough)}'
    if clear: s += f', clear: {dec(clear)}'
    if glow: s += f', glow: {dec(glow)}'
    if look: s += f', look: {look}'
    if wide: s += f', wide: {num(wide)}'
    return s
def solid(c, s, k=1e-3): return f'{{ solid: {{ corners: [{", ".join(vec(np.asarray(p) * k, 7) for p in c)}] }}, {s} }}'
def ball(at, r, s, k=1e-3): return f'{{ ball: {{ at: {vec(np.asarray(at)*k)}, radius: {num(r*k)} }}, {s} }}'
def rod(a, b, r, s, end=None, k=1e-3): return f'{{ rod: {{ from: {vec(np.asarray(a)*k)}, to: {vec(np.asarray(b)*k)}, radius: {num(r*k)}' + (f', end: {num(end*k)}' if end else '') + f' }}, {s} }}'
def place(at, q=None, size=1, k=1e-3):
    s = f'{{ at: {vec(np.asarray(at)*k)}'
    aa = axis_angle(q) if q is not None else None
    if aa is not None and abs(aa[1]) > 1e-2: s += f', turned: {{ about: [{", ".join(dec(x) for x in aa[0])}], by: {dec(aa[1], 2)} }}'
    if abs(size - 1) > 1e-6: s += f', size: {dec(size)}'
    return s + ' }'
def piece(name, forms, places=None, copies=None, moves=None, way=None):
    o = [f'  - name: {name}', '    made of:'] + [f'      - {f}' for f in forms]
    c = list(copies or [])
    if places is not None: c.append('places:\n' + '\n'.join(f'          - {p}' for p in places))
    if c: o += ['    copies:'] + [f'      - {x}' for x in c]
    if moves: o.append(f'    moves: {moves}')
    if way: o.append(f'    in the way: {way}')
    return '\n'.join(o)
def word(text, at, wide=None, narrow=None, k=1e-3): return f'  - {{ names: [{{ name: {text}, language: en }}], at: {vec(np.asarray(at)*k)}' + (f', widest: {num(wide)}' if wide else '') + (f', narrowest: {num(narrow)}' if narrow else '') + ' }'
def spec(id, name, note, reach, medium, pieces, words, evidence, nxt=None, beat=None, top=None, surface=None):
    o = ['\n'.join('# ' + l for l in note.strip().split('\n')), f'specimen: {id}', f'names: [{{ name: "{name}", language: en }}]', 'shows: picture', f'reach: {num(reach)}']
    if top: o.append(f'top: {num(top, 7)}')
    if surface: o.append(f'surface: {{ {surface} }}')
    if nxt: o.append(f'next: {{ specimen: {nxt[0]}, at: {vec(nxt[1])} }}')
    o.append(f'medium: {{ dark: "{medium[0]}", light: "{medium[1]}"' + (f', sight: {num(medium[2])}' if len(medium) > 2 else '') + ' }')
    if beat: o.append(f'one beat: {num(beat)}')
    o += ['pieces:'] + pieces
    if words: o += ['words:'] + words
    o += ['evidence:'] + [f'  - {e}' for e in evidence]
    return '\n'.join(o) + '\n'
def hexcol(a, b, t):
    A = [int(a[i:i+2], 16) for i in (1, 3, 5)]; B = [int(b[i:i+2], 16) for i in (1, 3, 5)]
    return '#' + ''.join(f'{round(x + (y - x) * t):02x}' for x, y in zip(A, B))

# ---- crystals
def quartz(rng, a=0.19, long=1.0, uneven=0.16, lean=0.0):
    """A column of quartz: six long sides, and six at its end. The angle between a long side and the one above it is 38.2 degrees."""
    pl = [((0, 0, -1), 0)]
    c, s = math.cos(38.2 * D), math.sin(38.2 * D)
    tip = long
    for i in range(6):
        t = i * 60 * D + 0.0
        m = V(math.cos(t), math.sin(t), 0)
        ai = a * (1 + uneven * (2 * rng.random() - 1))
        pl.append((m, ai))
        # The three of one kind are larger than the three of the other.
        off = (0.0 if i % 2 == 0 else 0.30 + 0.35 * rng.random()) * a + 0.22 * a * rng.random()
        n = V(c * m[0], c * m[1], s)
        pl.append((n, s * tip + off * c * 0.55))
    return corners_of(pl)
def twelve(r=1.0):
    n = [V(x, y, 0) for x in (1, -1) for y in (1, -1)] + [V(0, x, y) for x in (1, -1) for y in (1, -1)] + [V(x, 0, y) for x in (1, -1) for y in (1, -1)]
    return [(unit(k), r) for k in n]
