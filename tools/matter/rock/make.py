import os, sys
from geo import *
OUT = sys.argv[1]
PLACEHOLDER = True
NEXT_OF_GARNET = 'block:matter/rock/zircon'
TOP_WASH = '#8d7a66'
CLEAR, VIOLET, SMOKY, WARM = '#e6edf2', '#a06ae0', '#b07a4a', '#f0cf96'
GARNET = '#a3162a'
PYRITE = '#e2bd6b'
E_ = unit([0.94, 0, 0.34])                      # the long axis of the zircon, and the line along which the two cuts meet
N_ = unit([0, -1, 1])                           # the way to the visitor
B_ = unit(N_ - E_ * (N_ @ E_))
S_ = np.cross(E_, B_)                           # up, along the picture
if S_[2] < 0: S_ = -S_
HALF = 50 * D
CUT_LOW = B_ * math.sin(HALF) + S_ * math.cos(HALF)     # the side of the lower cut, looking up into the gap
CUT_HIGH = B_ * math.sin(HALF) - S_ * math.cos(HALF)    # the side of the upper cut, looking down into the gap
# How the garnet is turned: [111] looks out of the lower cut, and [11-2] lies along the crease.
c1 = unit([1, 1, 1]); c3 = unit([1, 1, -2]); c2 = np.cross(c3, c1)
w1 = CUT_LOW; w3 = E_; w2 = np.cross(w3, w1)
M = np.outer(w1, c1) + np.outer(w2, c2) + np.outer(w3, c3)
Q_GARNET = from_matrix(M)
def into_garnet(v): return M.T @ np.asarray(v, float)

# ============================================================ 1. the broken piece
def block():
    rng = random.Random(11)
    TOP = 24.0
    Ns = unit([0.05, -0.70, 0.715])                                     # the slanting break, that looks at the visitor
    body = [((0, 0, 1), TOP), (Ns, Ns @ V(0, -1.5, TOP)),
            ((-0.06, -0.92, 0.38), 28.6), ((0.05, 0.12, -1), 22.8), ((0.10, 0.97, 0.22), 21.5),
            ((-0.94, -0.16, 0.30), 45.0), ((0.92, -0.22, 0.33), 46.5), ((-0.66, -0.66, 0.36), 44.5), ((0.62, -0.70, 0.34), 46.5),
            ((-0.62, 0.72, 0.30), 38.0), ((0.72, 0.62, 0.30), 39.0), ((-0.62, -0.10, 0.78), 42.5), ((0.50, 0.16, 0.85), 42.0),
            ((-0.58, -0.30, -0.75), 48.5), ((0.50, -0.42, -0.75), 46), ((0.03, -0.62, -0.78), 37.5), ((0.25, 0.70, 0.67), 34.5)]
    body = [(unit(n), d / np.linalg.norm(n) if False else d) for n, d in body]
    U = unit(V(1, 0, 0) - Ns * Ns[0]); W = np.cross(Ns, U)              # along the break, and up along it
    on = V(2.0, 0, 0); d = Ns @ V(0, -1.5, TOP)
    mid = V(2.0, -16.0, 0); mid[2] = (d - Ns[0] * mid[0] - Ns[1] * mid[1]) / Ns[2]
    C = mid - 5.2 * Ns                                                   # the pin, and the middle of the vein
    # What would reach too far is broken off.
    for _ in range(12):
        c = corners_of(body); d_ = np.linalg.norm(c - C, axis=1); k = int(np.argmax(d_))
        if d_[k] < 68.5: break
        n = unit(unit(c[k] - C) + 0.25 * V(rng.random() - .5, rng.random() - .5, rng.random() - .5)); body.append((n, n @ C + n @ (c[k] - C) - 5.5))
    print('block: sides of the whole', len(body), 'far', d_.max())
    # The hollow: many flat sides round an egg that is open toward the visitor.
    hollow = []
    golden = 2.39996
    for i in range(15):
        z = -0.97 + 1.13 * (i + 0.5) / 15; r = math.sqrt(1 - z * z); t = golden * i + 0.4
        m = V(r * math.cos(t), r * math.sin(t), z); rho = 0.90 + 0.10 * rng.random()
        n = U * m[0] / 20.0 + W * m[1] / 14.2 + Ns * m[2] / 6.4
        # The middle of the egg lies a little under the pin.
        c0 = C - 0.5 * U + 0.3 * Ns
        hollow.append((n / np.linalg.norm(n), rho / np.linalg.norm(n) + (n / np.linalg.norm(n)) @ c0))
    # The rock is what lies outside of it, cut into solids side by side. The large ones first.
    order = sorted(hollow, key=lambda h: h[1] - h[0] @ C)
    order = sorted(hollow, key=lambda h: h[0] @ Ns)
    rock = []
    done = []
    look = skin(TOP_WASH, 0.86, look='gneissic', wide=1e-3)
    for n, dd in order:
        c = corners_of(body + [(-n, -dd)] + done)
        done.append((n, dd))
        if len(c) >= 4 and np.ptp(c, axis=0).min() > 0.05: rock.append(c)
    def on_face(face, a, b):
        n, dd = body[face]
        if face in (2, 4): return V(a, (dd - n[0] * a - n[2] * b) / n[1], b)
        if face == 0: return V(a, b, TOP)
        return V((dd - n[1] * a - n[2] * b) / n[0], a, b)
    # Steps: plates that the break has left standing on its sides.
    def plate(face, a, b, radius, high, tilt, seed):
        r = random.Random(seed); n, dd = body[face]
        u = unit(np.cross(n, [0.13, 0.31, 0.94])) if abs(n[2]) < 0.9 else unit(np.cross(n, [0.1, 0.95, 0.2])); w = np.cross(n, u)
        if face == 1: u, w = U, W
        at = mid + a * U + b * W if face == 1 else on_face(face, a, b)
        pl = [(unit(n + tilt * (u * (r.random() - 0.5) + w * (r.random() - 0.5))), 0), (-n, -(n @ at) + 2.5)]
        pl[0] = (pl[0][0], pl[0][0] @ at + high)
        k = r.choice([5, 6, 7]); t0 = r.random() * 6
        for i in range(k):
            t = t0 + 2 * math.pi * (i + 0.5 * r.random()) / k
            m = u * math.cos(t) + w * math.sin(t); rad = radius * (0.72 + 0.5 * r.random())
            s = unit(m + n * (0.35 + 0.9 * r.random()))
            pl.append((s, s @ (at + m * rad)))
        for i, (bn, bd) in enumerate(body):
            if i != face: pl.append((bn, bd + (0 if i == 0 else 0.25)))
        c = corners_of(pl)
        return c if len(c) >= 4 else None
    for j, (face, a, b, radius, high, tilt) in enumerate([
        (1, -35, 9, 13, 2.2, .10), (1, -31, -10, 12, 1.2, .12), (1, 34, -9, 14, 2.4, .10), (1, 37, 8, 10, 1.3, .16),
        (2, -24, -14, 15, 2.4, .10), (2, 14, -17, 17, 3.0, .10), (2, -4, -10, 11, 1.3, .14), (2, 34, -12, 12, 1.6, .12), (2, -40, -16, 11, 1.5, .12),
        (5, -2, 3, 14, 2.4, .12), (5, 9, -8, 12, 1.4, .14), (6, 2, 4, 14, 2.6, .12), (6, 10, -8, 12, 1.3, .14), (5, -10, -12, 10, 1.8, .14), (6, -10, -14, 11, 2.0, .12),
        (4, -20, 0, 17, 2.4, .10), (4, 16, 4, 18, 1.8, .10), (4, 34, -10, 12, 2.4, .10), (4, -2, -14, 13, 2.0, .10)]):
        c = plate(face, a, b, radius, high, tilt, 100 + j)
        if c is not None: rock.append(c)
    pieces = [piece('rock', [solid(c - C, look) for c in rock])]
    # Garnets, as large as peas, half in the rock.
    g = corners_of(twelve(1.0))
    spots = [(1, -30, 9.5, 3.4), (1, -36, -9, 2.6), (1, 31.5, 11.5, 2.7), (1, 27.5, -13, 3.6), (1, -12, -20.0, 2.5), (1, 42, -2, 2.4), (1, 10, 20.5, 2.2),
             (2, -17, -11, 3.2), (2, 19, -13, 3.0), (2, 1, -12, 2.2), (0, -26, 6, 2.6), (0, 20, 14, 2.9), (0, -2, 11, 2.0), (5, 4, -4, 3.0), (6, -2, 3, 3.2), (6, -4, -9, 2.3), (4, 10, 3, 3.3), (4, -22, -7, 2.6)]
    ps = []
    for j, (face, a, b, r) in enumerate(spots):
        n, dd = body[face]
        at = mid + a * U + b * W if face == 1 else on_face(face, a, b)
        if any(m @ at > e + 0.3 for m, e in body): print('a garnet lies beside the rock', face, a, b); continue
        q = qmul(quat([rng.random() - .5, rng.random() - .5, rng.random() - .5], 360 * rng.random()), Q_GARNET)
        ps.append(place(at + n * (-0.10 if face else -0.40) * r - C, q, r))
    pieces.append(piece('garnets', [solid(g, skin(GARNET, 0.10, look='grown', wide=1e-3))], ps))
    # What lines the hollow: first the very crystals that the next specimen shows, and round them longer ones on its wall.
    forms, washes, mound, big, others = ROSETTE
    forms = forms + [quartz(random.Random(55), .22, 1.0)]; washes = washes + ['#7d3fd0']
    placed = [[] for _ in forms]
    for k, at, q, size in big: placed[k].append(place(at, q, size))
    c0 = C - 0.5 * U + 0.3 * Ns
    taken = []; many = 0; tries = 0
    # The largest, by hand: where on the rim, how deep, how long, and which.
    for angle, z, size, k in [(14, -0.30, 15.5, 2), (52, -0.25, 11.5, 6), (88, -0.35, 8.8, 0), (118, -0.25, 10.5, 2), (152, -0.35, 14.5, 1), (183, -0.25, 13.0, 6), (212, -0.4, 13.0, 3), (246, -0.3, 9.6, 2), (281, -0.35, 9.0, 1), (312, -0.25, 11.5, 2), (342, -0.42, 14.5, 4)]:
        t_ = angle * D; r = math.sqrt(1 - z * z)
        way = unit(U * 20.0 * r * math.cos(t_) + W * 14.2 * r * math.sin(t_) + Ns * 6.4 * z)
        far = min((dd - n @ c0) / (n @ way) for n, dd in hollow if n @ way > 1e-4); at = c0 + way * far
        flat = unit(U * math.cos(t_) * 0.8 + W * math.sin(t_))
        dirn = unit(-0.72 * flat + 0.62 * Ns + 0.10 * V(rng.random() - .5, rng.random() - .5, rng.random() - .5) * 2)
        taken.append((at, 0.2 * size))
        placed[k].append(place(at - dirn * 0.12 * size - C, qmul(z_to(dirn), quat([0, 0, 1], 360 * rng.random())), size))
    while many < 124 and tries < 12000:
        tries += 1
        z = -1 + 1.02 * rng.random(); r = math.sqrt(max(0, 1 - z * z)); t = 2 * math.pi * rng.random()
        way = unit(U * 20.0 * r * math.cos(t) + W * 14.2 * r * math.sin(t) + Ns * 6.4 * z)
        if many < 14 and z < -0.55: continue
        far = min((dd - n @ c0) / (n @ way) for n, dd in hollow if n @ way > 1e-4)
        at = c0 + way * far
        if (at - mid) @ Ns > -0.5: continue
        flat = U * (way @ U) / 20.0 + W * (way @ W) / 14.2
        dirn = unit(-1.0 * unit(flat) * min(1, np.linalg.norm(flat) / 0.45) + 0.42 * Ns + 0.36 * V(rng.random() - .5, rng.random() - .5, rng.random() - .5) * 2)
        size = (9.5 + 4.5 * rng.random()) * (1.0 if abs(way @ U) > 0.6 else 0.72) * 0.75 if many < 14 else (3.6 + 3.0 * rng.random()) if many < 58 else (1.6 + 1.6 * rng.random())
        near = min(np.linalg.norm(at + dirn * size * f - C) for f in (0.0, 0.3, 0.6, 0.85, 1.0))
        if near < 6.2 + 0.05 * size: continue
        if (at + dirn * size - mid) @ Ns > 4.5: continue
        if any(np.linalg.norm(at - p) < 0.60 * (0.2 * size + w0) for p, w0 in taken): continue
        taken.append((at, 0.2 * size)); many += 1
        k = rng.choice([0, 1, 2, 2, 2, 2, 3, 6])
        placed[k].append(place(at - dirn * 0.10 * size - C, qmul(z_to(dirn), quat([0, 0, 1], 360 * rng.random())), size))
    for k, (f, w) in enumerate(zip(forms, washes)):
        pieces.append(piece(f'crystals {k + 1}', [solid(f, skin(w, 0.08, look='prismatic', wide=7e-4))], placed[k]))
    pieces.append(piece('ground', [solid(c, look) for c in mound]))
    for name, fs, ps in others: pieces.append(piece(name, fs, [place(at, q, size) for at, q, size in ps]))
    # Dust that glitters in the light: small leaves of mica that have come off.
    leaf = corners_of([((0, 0, 1), .05), ((0, 0, -1), .05)] + [((math.cos(i * 60 * D), math.sin(i * 60 * D), 0), 0.5) for i in range(6)])
    fl = []
    for i in range(34):
        while True:
            p = V(rng.uniform(-62, 62), rng.uniform(-55, 10), rng.uniform(-6, 52))
            if np.linalg.norm(p - C) < 64 and all((n @ p > dd + 4) == False for n, dd in body) == False: break
        fl.append(place(p - C, quat([rng.random() - .5, rng.random() - .5, rng.random()], 360 * rng.random()), 0.5 + 0.9 * rng.random()))
    pieces.append(piece('flakes that drift', [solid(leaf, skin('#b99a6a', 0.16, glow=0.05))], fl, moves='{ stray: 2.5e-3, rock: { by: 70 } }', way='makes way'))
    words = [word('Garnet', mid + 27.5 * U - 9 * W + 4 * Ns - C, narrow=3e-2), word('Vein of quartz', mid - 25 * U - 10 * W + 2 * Ns - C, narrow=3e-2),
             word('Feldspar and mica', mid - 24 * U - 22 * W + 3 * Ns - C, narrow=3e-2)]
    print('block: solids of rock', len(rock), 'corners', sum(map(len, rock)), 'crystals', sum(map(len, placed)), 'far', max(np.linalg.norm(c - C, axis=1).max() for c in rock), 'pin', C)
    note = '''A piece of gneiss, some 11 cm wide, broken out of the ground. Heat and weight have drawn the old rock out into bands of rose and
white feldspar, grey quartz and black mica, and have folded them. Garnets as large as peas stand out of it. Through it runs
a vein of milky quartz, and in that a hollow has stayed open, lined with clear crystals.

What it is made of, that such rocks are folded and hold garnets and veins of quartz, and that hollows are lined with clear and
smoky quartz, is told by the sources. How the bands run, how large the garnets and the crystals are, and where they lie, was
arranged by eye. So this is one piece of many, and no stone that anybody has held.'''
    ev = ['{ source: block:matter/source/thesaurus-gneiss, facts: [names, pieces], sure: example }',
          '{ source: block:matter/source/rocks-of-central-park, facts: [pieces, words], sure: example }',
          '{ source: block:matter/source/gem-stones, facts: [pieces], sure: example }',
          '{ source: block:matter/source/by-eye, sure: example }']
    return spec('block:matter/rock/block', 'Rock', note, 7e-2, ('#15110d', '#75655a'), pieces, words, ev, nxt=('block:matter/rock/hollow', [0, 0, 0]), top=(TOP - C[2]) * 1e-3, surface=skin(TOP_WASH, 0.86, look='gneissic', wide=1e-3))

# ============================================================ 2. the hollow
def hollow_():
    rng = random.Random(5)
    Ns = N_; U = V(1, 0, 0); W = np.cross(Ns, U)
    P = lambda a, b, c: a * U + b * W + c * Ns
    pieces = []
    # The ground: a low mound of vein quartz.
    look = skin(TOP_WASH, 0.86, look='gneissic', wide=1e-3)
    ground = []
    for (ca, cb, cc, ra, rb, rc, seed, cnt) in [(0, 0, -3.25, 3.0, 2.7, 2.65, 1, 24), (-1.7, -0.9, -3.4, 2.1, 2.0, 2.1, 2, 18), (1.6, 0.8, -3.5, 2.1, 2.1, 2.2, 3, 18)]:
        r = random.Random(40 + seed); pl = []
        for i in range(cnt):
            z = 1 - 2 * (i + 0.5) / cnt; rr = math.sqrt(1 - z * z); t = 2.39996 * i + seed
            m = V(rr * math.cos(t), rr * math.sin(t), z)
            n = U * m[0] / ra + W * m[1] / rb + Ns * m[2] / rc
            pl.append((n, (0.88 + 0.12 * r.random()) + n @ P(ca, cb, cc)))
        pl.append((-Ns, 4.9))
        pl = [(n / np.linalg.norm(n), dd / np.linalg.norm(n)) for n, dd in pl]
        ground.append((corners_of(pl), pl))
    pieces.append(piece('ground', [solid(c, look) for c, _ in ground]))
    def surface(way_from, way):
        """Where a line from inside of the ground comes out of it last."""
        best = None
        for _, pl in ground:
            lo, hi = -1e9, 1e9
            for n, dd in pl:
                t = n @ way; room = dd - n @ way_from
                if t > 1e-9: hi = min(hi, room / t)
                elif t < -1e-9: lo = max(lo, room / t)
                elif room < 0: hi = -1e9
            if hi > max(lo, 0) and (best is None or hi > best): best = hi
        return None if best is None else way_from + way * best
    forms = [quartz(random.Random(s), a, 1.0) for s, a in ((3, .20), (5, .165), (8, .225), (13, .18), (21, .21), (34, .26))]
    washes = [CLEAR, CLEAR, VIOLET, SMOKY, CLEAR, WARM]
    placed = [[] for _ in forms]
    taken = []; bigs = []
    root = P(0, 0, -3.3)
    # The large ones, by hand: the way they lean (right, up, toward the visitor), how long, and which.
    big = [(-0.95, 0.75, 0.62, 6.0, 1), (-0.15, 1.0, 0.55, 5.6, 0), (0.80, 0.85, 0.75, 5.9, 2), (1.15, 0.10, 0.62, 5.6, 4), (0.95, -0.75, 0.70, 4.6, 0), (0.10, -1.0, 0.62, 4.4, 3), (-0.85, -0.80, 0.75, 4.8, 2),
           (-1.2, 0.05, 0.60, 5.7, 3), (0.35, 0.80, 1.05, 4.4, 1), (-0.52, 0.42, 1.25, 3.6, 4), (0.62, -0.22, 1.35, 3.0, 1), (-0.30, -0.62, 1.30, 2.7, 0), (-0.75, 0.95, 0.12, 4.6, 5), (0.98, 0.55, 0.15, 4.4, 1), (0.55, -1.0, 0.18, 3.7, 4), (-0.62, -0.95, 0.12, 3.9, 0)]
    for a, b, c, long, k in big:
        way = unit(P(a, b, c)); at = surface(root, way)
        reach_ = 6.75
        long = min(long, (reach_ - np.linalg.norm(at)) / 0.9)
        lean = unit(way + 0.16 * V(rng.random() - .5, rng.random() - .5, rng.random() - .5) * 2)
        bigs.append((k, at - lean * 0.14 * long, qmul(z_to(lean), quat([0, 0, 1], 360 * rng.random())), long))
        placed[k].append(place(*bigs[-1][1:]))
        taken.append((at, 0.2 * long, lean, long))
    n = 0; tries = 0
    keep = [(P(2.15, -1.75, 0.0), 0.95), (P(-2.3, -1.2, 0.2), 1.0), (P(0, 0, 0), 0.85)]        # pyrite, mica and garnet stand here
    while n < 120 and tries < 9000:
        tries += 1
        z = -0.12 + 1.12 * rng.random(); r = math.sqrt(1 - z * z); t = 2 * math.pi * rng.random()
        way = unit(P(r * math.cos(t), r * math.sin(t), z)); at = surface(root, way)
        size = (1.5 + 1.4 * rng.random()) if n < 34 else (0.55 + 0.8 * rng.random())
        lean = unit(way + 0.42 * V(rng.random() - .5, rng.random() - .5, rng.random() - .5) * 2)
        tip = at + lean * size
        if any(np.linalg.norm((at + lean * size * f) - p) < rr + 0.15 * size for p, rr in keep for f in (0.1, 0.5, 0.9)): continue
        if any(np.linalg.norm(at - p) < 0.55 * (0.2 * size + w0) for p, w0, _, _ in taken): continue
        if np.linalg.norm(tip) > 6.7: continue
        k = rng.randrange(len(forms))
        taken.append((at, 0.2 * size, lean, size)); n += 1
        placed[k].append(place(at - lean * 0.12 * size, qmul(z_to(lean), quat([0, 0, 1], 360 * rng.random())), size))
    for k, (f, w) in enumerate(zip(forms, washes)):
        pieces.append(piece(f'crystals {k + 1}', [solid(f, skin(w, 0.08, look='prismatic', wide=8e-4))], placed[k]))
    # Pyrite: two cubes that have grown into each other.
    cube = lambda h: corners_of([(m, h * s) for m, s in (((1, 0, 0), 1), ((-1, 0, 0), 1), ((0, 1, 0), 1.06), ((0, -1, 0), 1.06), ((0, 0, 1), .95), ((0, 0, -1), .95))])
    q1 = qmul(quat(P(0.2, 1, 0.1), 28), qmul(z_to(P(-0.18, 0.62, 0.76)), quat([0, 0, 1], 38)))
    q2 = qmul(quat([0.3, 0.5, 0.8], 41), q1)
    at1 = P(2.15, -1.75, 0.05); at2 = P(2.85, -1.0, 0.0)
    of_pyrite = [solid(cube(1.0), skin(PYRITE, 0.12, look='striped'))]
    pieces.append(piece('pyrite', of_pyrite, [place(at1, q1, 0.68), place(at2, q2, 0.44)]))
    # Mica: a book of thin leaves with six sides.
    leaves = []
    r = random.Random(9)
    for i in range(13):
        z = -0.62 + i * 0.104; off = V(0.07 * (r.random() - .5), 0.07 * (r.random() - .5)); grow = 0.95 + 0.10 * r.random()
        leaves.append(corners_of([((0, 0, 1), z + 0.043), ((0, 0, -1), -z + 0.043)] + [((math.cos(j * 60 * D), math.sin(j * 60 * D), 0), grow * (1.0 if j % 3 else 0.86) + off @ V(math.cos(j * 60 * D), math.sin(j * 60 * D))) for j in range(6)]))
    qm = qmul(z_to(P(-0.62, 0.30, 0.72)), quat([0, 0, 1], 12))
    of_mica = [solid(c, skin(('#54402f', '#6a4d33', '#3d2e22')[i % 3], 0.14 + 0.06 * (i % 2), look='striped')) for i, c in enumerate(leaves)]
    pieces.append(piece('book of mica', of_mica, [place(P(-2.3, -1.25, 0.15), qm, 0.98)]))
    # The garnet in the middle.
    of_garnet = [solid(corners_of(twelve(1.0)), skin(GARNET, 0.08, look='grown', wide=1e-3))]
    pieces.append(piece('garnet', of_garnet, [place([0, 0, 0], Q_GARNET, 0.545)]))
    global ROSETTE
    ROSETTE = (forms, washes, [c for c, _ in ground], bigs, [('pyrite', of_pyrite, [(at1, q1, 0.68), (at2, q2, 0.44)]), ('book of mica', of_mica, [(P(-2.3, -1.25, 0.15), qm, 0.98)]), ('the garnet in the middle', of_garnet, [(V(0, 0, 0), Q_GARNET, 0.545)])])
    leaf = corners_of([((0, 0, 1), .05), ((0, 0, -1), .05)] + [((math.cos(i * 60 * D), math.sin(i * 60 * D), 0), 0.5) for i in range(6)])
    fl = []
    for i in range(26):
        while True:
            p = V(*(rng.uniform(-6.3, 6.3) for _ in range(3)))
            if 3.8 < np.linalg.norm(p) < 6.5 and p @ Ns > 0.4: break
        fl.append(place(p, quat([rng.random() - .5, rng.random() - .5, rng.random()], 360 * rng.random()), 0.06 + 0.09 * rng.random()))
    pieces.append(piece('dust in the light', [solid(leaf, skin('#e6c99a', 0.14, glow=0.12))], fl, moves='{ stray: 3e-4, rock: { by: 80 } }', way='makes way'))
    words = [word('Garnet', P(0, 0.75, 0.3), narrow=2.5e-3), word('Quartz', P(-1.2, 4.6, 1.0), narrow=4e-3), word('Pyrite', P(2.4, -2.6, 0.6), narrow=4e-3), word('Mica', P(-2.6, -2.4, 0.6), narrow=4e-3)]
    print('hollow: crystals', sum(map(len, placed)))
    note = '''In the hollow of the vein. Clear columns of quartz have grown from its wall into the open space, each with six long sides
and a pointed end. Some have a breath of violet or of smoke, and some a thin white veil where a crack has healed. Between
them lie two cubes of pyrite with fine stripes, a book of dark mica, and one garnet, 1.1 mm from side to side.

The shapes are true. From a long side of quartz to the one at its end it is 38.2 degrees, as follows from the measured frame of
its atoms. The garnet has twelve equal sides, and the stripes on two sides of a pyrite cube run across each other. How large
each crystal is, what colour it has, and where it stands was arranged by eye.'''
    ev = ['{ source: block:matter/source/forms-of-quartz, facts: [pieces], sure: example }',
          '{ source: block:matter/source/gem-stones, facts: [pieces], sure: example }',
          '{ source: block:matter/source/forms-of-garnet, facts: [pieces], sure: example }',
          '{ source: block:matter/source/forms-of-pyrite, facts: [pieces], sure: example }',
          '{ source: block:matter/source/by-eye, sure: example }']
    return spec('block:matter/rock/hollow', 'A hollow full of crystals', note, 7e-3, ('#140f14', '#6f5a72'), pieces, words, ev, nxt=('block:matter/rock/garnet', [0, 0, 0]))

# ============================================================ 3. the garnet
def garnet():
    rng = random.Random(3)
    R = 0.545
    lo, hi = into_garnet(CUT_LOW), into_garnet(CUT_HIGH)
    look = skin(GARNET, 0.10, look='grown', wide=R * 1e-3)
    one = corners_of(twelve(R) + [(lo, 0)])
    two = corners_of(twelve(R) + [(-lo, 0), (hi, 0)])
    # The wedge does not go all the way through. On the left it ends at a third cut, and the crystal is whole there.
    END = unit(0.74 * E_ + 0.67 * B_); FAR = END @ (-0.215 * E_)
    three = corners_of(twelve(R) + [(-lo, 0), (-hi, 0), (into_garnet(END), FAR)])
    pieces = [piece('garnet', [solid(one, look), solid(two, look), solid(three, look)], [place([0, 0, 0], Q_GARNET)])]
    def in_gap(p): return p @ END > FAR + 0.02
    # On the two cuts: a = along the crease, b = away from it.
    lowb = unit(np.cross(CUT_LOW, E_)); lowb = lowb if lowb @ B_ > 0 else -lowb
    highb = unit(np.cross(CUT_HIGH, E_)); highb = highb if highb @ B_ > 0 else -highb
    def on(cut, a, b, up=0): return a * E_ + b * (lowb if cut == 0 else highb) + up * (CUT_LOW if cut == 0 else CUT_HIGH)
    needles = []
    for i in range(60):
        cut = rng.randrange(2); a = rng.uniform(-0.42, 0.42); b = rng.uniform(0.07, 0.42)
        if abs(a) < 0.11 and b < 0.12: continue
        t = rng.choice([0.2, 1.25, 2.3]) + rng.gauss(0, 0.06); long = rng.uniform(0.05, 0.15)
        dd = math.cos(t) * E_ + math.sin(t) * (lowb if cut == 0 else highb) + rng.uniform(-0.25, 0.25) * (CUT_LOW if cut == 0 else CUT_HIGH)
        at = on(cut, a, b, 0.002)
        if max(abs(a) * 1.0 + b * 0.6, b) > 0.46 or not in_gap(at - unit(dd) * long / 2) or not in_gap(at + unit(dd) * long / 2): continue
        needles.append(rod(at - unit(dd) * long / 2, at + unit(dd) * long / 2, 0.0026, skin('#e8a850', 0.22, glow=0.10)))
    pieces.append(piece('needles of rutile', needles))
    balls = []
    for i in range(40):
        cut = rng.randrange(2); a = rng.uniform(-0.40, 0.40); b = rng.uniform(0.08, 0.40)
        if abs(a) < 0.12 and b < 0.12: continue
        if abs(a) + 0.6 * b > 0.46 or not in_gap(on(cut, a, b)): continue
        balls.append(place(on(cut, a, b, 0.0), None, rng.choice([0.006, 0.008, 0.011, 0.016])))
    pieces.append(piece('bubbles', [ball([0, 0, 0], 1.0, skin('#ffcdbb', 0.06, clear=0.62))], balls))
    # Other crystals that it closed in: quartz, and black ore.
    pl = []
    for i in range(6):
        m = V(math.cos(i * 60 * D), math.sin(i * 60 * D), 0); pl.append((m, 0.17 * (1 + 0.2 * rng.random())))
        for z_ in (1, -1):
            off = (0 if (i % 2 == 0) == (z_ > 0) else 0.06) + 0.03 * rng.random()
            pl.append((V(math.cos(38.2 * D) * m[0], math.cos(38.2 * D) * m[1], z_ * math.sin(38.2 * D)), math.sin(38.2 * D) * 0.5 + off * 0.5))
    q = corners_of(pl)
    pieces.append(piece('quartz inside', [solid(q, skin('#f7ead9', 0.08, look='prismatic', wide=8e-5))], [
        place(on(0, -0.20, 0.13, 0.004), qmul(z_to(unit(0.8 * E_ + 0.5 * lowb + 0.25 * CUT_LOW)), quat([0, 0, 1], 20)), 0.17),
        place(on(1, 0.24, 0.27, 0.004), qmul(z_to(unit(-0.5 * E_ + 0.8 * highb + 0.2 * CUT_HIGH)), quat([0, 0, 1], 50)), 0.15),
        place(on(0, 0.30, 0.13, 0.002), qmul(z_to(unit(0.2 * E_ - 0.9 * lowb + 0.35 * CUT_LOW)), quat([0, 0, 1], 5)), 0.11)]))
    ore = corners_of([((0, 0, 1), .16), ((0, 0, -1), .16)] + [((math.cos(i * 60 * D), math.sin(i * 60 * D), 0), 0.5 if i % 2 else 0.42) for i in range(6)])
    pieces.append(piece('black ore', [solid(ore, skin('#2a2426', 0.14))], [
        place(on(1, -0.13, 0.26, 0.003), qmul(z_to(unit(CUT_HIGH + 0.5 * E_)), quat([0, 0, 1], 12)), 0.085), place(on(0, 0.12, 0.31, 0.003), qmul(z_to(unit(CUT_LOW - 0.4 * E_ + 0.3 * lowb)), quat([0, 0, 1], 33)), 0.10)]))
    # The zircon in the crease: four long sides and a pyramid of four at each end, 90 micrometres long.
    a = 0.0170; half = 0.045; s = math.cos(47.8 * D); c = math.sin(47.8 * D)
    pl = []
    for i in range(4):
        m = V(math.cos(i * 90 * D), math.sin(i * 90 * D), 0); pl.append((m, a))
        for z in (1, -1): pl.append((V(m[0] * s, m[1] * s, z * c), c * half))
    z = corners_of(pl)
    qz = quat([0.50975, 0.46091, 0.72644], 113.4021)     # one of its sides looks up and one to the south, as in the specimen that opens there
    PIN = B_ * 0.010
    pieces.append(piece('zircon', [solid(z, skin('#de922f', 0.10, look='prismatic', wide=7e-6))], [place(PIN, qz)]))
    # Splinters of what was cut away drift before it.
    chips = []
    for k in range(3):
        r = random.Random(60 + k); chips.append(corners_of([(unit([r.gauss(0, 1), r.gauss(0, 1), r.gauss(0, 1)]), 0.6 + 0.5 * r.random()) for _ in range(11)]))
    for k, ch in enumerate(chips):
        if len(ch) < 4: continue
        ps = []
        for i in range(7):
            while True:
                p = V(*(rng.uniform(-0.72, 0.72) for _ in range(3)))
                if 0.50 < np.linalg.norm(p) < 0.74 and p @ B_ > 0.24 and abs(p @ S_) + abs(p @ E_) > 0.36: break
            ps.append(place(p, quat([rng.random() - .5, rng.random() - .5, rng.random()], 360 * rng.random()), rng.uniform(0.010, 0.030)))
        pieces.append(piece(f'splinters {k + 1}', [solid(ch, skin('#a81a2c', 0.10, glow=0.10))], ps, moves='{ stray: 2.5e-5, rock: { by: 60 } }', way='makes way'))
    print('garnet: end', END, FAR)
    words = [word('Zircon', B_ * 0.02 + S_ * 0.03, narrow=1.6e-4), word('Rings of growth', on(0, 0.05, 0.40, 0.02), narrow=5e-4), word('Rutile', on(1, 0.05, 0.30, 0.02), narrow=4e-4)]
    print('garnet: pin', PIN, 'far', np.linalg.norm(one, axis=1).max())
    note = '''The garnet, 1.1 mm from side to side, with a wedge cut out of it. It has grown layer on layer from its middle, and each layer
is a little different from the last, because what the rock had to give changed. So one sees ring in ring, each with the
shape that the crystal had at the time. It has closed in what lay in its way: needles of rutile, quartz, black ore, small
bubbles. In the middle lies a crystal that was old already when the garnet began: a zircon, 90 micrometres long.

That garnets grow so, in rings, and what they close in, is told by the sources. The colours of the rings are stronger than
they are to the eye. How many there are, and where each thing lies, was arranged by eye.'''
    ev = ['{ source: block:matter/source/zircon-in-garnet, facts: [pieces], sure: example }',
          '{ source: block:matter/source/forms-of-garnet, facts: [pieces], sure: example }',
          '{ source: block:matter/source/by-eye, sure: example }']
    global PIN_, QZ_
    PIN_, QZ_ = PIN, qz
    return spec('block:matter/rock/garnet', 'A garnet, opened', note, 8e-4, ('#1c0a0c', '#8a4440'), pieces, words, ev, nxt=(NEXT_OF_GARNET, PIN * 1e-3))

SOURCES = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'sources.yaml')).read()
two = hollow_()
docs = [block(), two, garnet()]
open(OUT, 'w').write('\n---\n'.join(docs) + '\n---\n' + SOURCES)
