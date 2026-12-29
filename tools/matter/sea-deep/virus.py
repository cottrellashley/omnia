"""A short-tailed virus of the sea: a head of 415 like proteins, its thread of DNA, and its tail. Lengths in thousandths of a thousandth of a millimetre."""
from common import *
import numpy as np
N = 1e-9
RV = 33.6                      # from the middle to one of the twelve corners
S2 = math.sqrt(0.5)
RIGHT, UP, TOWARD = np.array([1, 0, 0.]), np.array([0, S2, S2]), np.array([0, -S2, S2])
LEAN = 36
TAIL = math.sin(math.radians(LEAN)) * RIGHT - math.cos(math.radians(LEAN)) * UP   # the way from the head to its tail

def basis(z, x):
    z = z / np.linalg.norm(z); x = x - z * (x @ z); x = x / np.linalg.norm(x)
    return np.array([x, np.cross(z, x), z]).T   # columns
def axis_angle(M):
    a = math.acos(max(-1, min(1, (np.trace(M) - 1) / 2)))
    if a < 1e-5: return [0, 0, 1], 0
    if abs(a - math.pi) < 1e-4:
        B = (M + np.eye(3)) / 2; i = int(np.argmax(np.diag(B))); v = B[:, i] / math.sqrt(B[i, i]); return list(v), 180
    v = np.array([M[2, 1] - M[1, 2], M[0, 2] - M[2, 0], M[1, 0] - M[0, 1]]) / (2 * math.sin(a))
    return list(v), math.degrees(a)

# The head in axes of its own: its tail hangs along -z, and the opening looks along +x.
G = (1 + math.sqrt(5)) / 2
def icosahedron():
    v = [np.array(p, float) for a in (-1, 1) for b in (-G, G) for p in ((0, a, b), (a, b, 0), (b, 0, a))]
    v = [p / np.linalg.norm(p) for p in v]
    # turn one corner to -z
    down = v[0]; other = next(p for p in v if 0.3 < p @ down < 0.9)
    B = basis(-down, other)
    v = [B.T @ p for p in v]
    faces = [(i, j, k) for i in range(12) for j in range(i + 1, 12) for k in range(j + 1, 12) if min(v[i] @ v[j], v[j] @ v[k], v[i] @ v[k]) > 0.4]
    return v, faces
V, F = icosahedron()
NORMALS = [(V[i] + V[j] + V[k]) / np.linalg.norm(V[i] + V[j] + V[k]) for i, j, k in F]
FACE = max(V[0] @ n for n in NORMALS)
FLAT = 0.72
OPENS = 54                     # the opening looks so many degrees aside from the eye of a visitor
def far_out(n):
    """How far the shell lies from the middle in one way: between a body of twenty flat triangles and a ball."""
    flat = RV * FACE / max(n @ f for f in NORMALS)
    return FLAT * flat + (1 - FLAT) * RV * 0.93
def on_shell(n): return n * far_out(n)
def outward(n):
    t = np.cross(n, [0.3, 0.5, 0.81]); t /= np.linalg.norm(t); u = np.cross(n, t); e = 0.05
    f = lambda a: on_shell(a / np.linalg.norm(a))
    m = np.cross(f(n + e * t) - f(n - e * t), f(n + e * u) - f(n - e * u)); m /= np.linalg.norm(m)
    return m if m @ n > 0 else -m

def capsomers():
    """The middle of each group of five or six, with the way to one of its neighbours."""
    out = [(v, None, 5) for v in V]
    w = complex(0.5, math.sqrt(3) / 2)
    for i, j, k in F:
        a, b, c = V[i], V[j], V[k]
        if np.cross(b - a, c - a) @ (a + b + c) < 0: b, c = c, b
        e1 = b - a; long = np.linalg.norm(e1); e1 = e1 / long; e2 = np.cross((a + b + c) / np.linalg.norm(a + b + c), e1)
        u = long / (2 + w)
        for p in range(-3, 5):
            for q in range(-3, 5):
                z = (p + q * w) * u
                pt = a + z.real * e1 + z.imag * e2
                l = np.linalg.solve(np.array([a, b, c]).T, pt)
                if l.min() > 0.02: out.append((pt / np.linalg.norm(pt), u.real * e1 + u.imag * e2, 6))
    return out
CAPS = capsomers()

def neighbour_way(n):
    others = sorted((-(n @ m), i) for i, (m, _, _) in enumerate(CAPS) if m @ n < 0.9999)
    m = CAPS[others[0][1]][0]; return m - n * (m @ n)

def proteins():
    """Where each of the proteins of the shell stands: its place, how it is turned, and whether it is one of five."""
    out = []
    for n, way, many in CAPS:
        if many == 5 and n[2] < -0.99: continue          # the portal stands here
        way = neighbour_way(n)
        t = way / np.linalg.norm(way); u = np.cross(n, t)
        for k in range(many):
            a = 2 * math.pi * (k + 0.5) / many + 0.16
            d = math.cos(a) * t + math.sin(a) * u
            away = (4.25 if many == 6 else 3.75) / far_out(n)
            m = n * math.cos(away) + d * math.sin(away); m /= np.linalg.norm(m)
            z = outward(m)
            x = d * math.cos(away) - n * math.sin(away)
            out.append((on_shell(m), basis(z, x), many == 5, m, n))
    return out

def is_open(m, wide):
    """Whether a way out of the middle leads through the part that was cut away."""
    polar = math.degrees(math.acos(max(-1, min(1, m[2]))))
    round_ = math.degrees(math.atan2(m[1], m[0]))
    return abs((round_ - OPENS + 180) % 360 - 180) < wide and polar < 118 and polar > 16
# from the axes of the head to those of the sample
HEAD = basis(-TAIL, TOWARD)
def turn_of(M): return axis_angle(HEAD @ M)

GOLD, AMBER, DEEP = '#ffbd42', '#f58d2c', '#cc5f28'
ROSE, CORAL, WINE = '#ff9d86', '#e85c4a', '#a8322e'

def protein_forms(five, look=True):
    one, two, three_ = (ROSE, CORAL, WINE) if five else (GOLD, AMBER, DEEP)
    k = dict(look='beaded', wide=9e-8) if look else {}
    s = lambda c: skin(c, 0.36, glow=0.05, **k)
    q = lambda p: [c * N for c in p]
    squeeze = 0.88 if five else 1
    f = lambda a, b, r, c: egg(q([a[0], a[1] * squeeze, a[2]]), q([b[0], b[1] * squeeze, b[2]]), r * squeeze * N, s(c))
    return [f([-3.9, 0.5, 0.7], [0.5, -0.5, 0.95], 1.42, one),
            f([-1.2, -1.75, -0.35], [3.6, -1.35, 0.0], 1.42, two),
            f([-1.0, 1.6, -0.5], [3.7, 1.55, -0.2], 1.38, two),
            f([0.6, 0.2, 0.3], [4.3, 0.2, 0.15], 1.05, three_)]

def small():
    """The virus as one sees it from ten times as far: its groups of five and six, and its tail."""
    out = []
    for five in (False, True):
        c = (CORAL, ROSE) if five else (AMBER, GOLD)
        forms = [egg([0, 0, -2.2 * N], [0, 0, 1.6 * N], (6.6 if not five else 5.7) * N, skin(c[0], 0.36, look='beaded', wide=4e-7)),
                 ball([0, 0, 0.6 * N], 2.5 * N, skin(c[1], 0.34))]
        places = []
        for n, way, many in CAPS:
            if (many == 5) != five or n[2] < -0.99: continue
            p = HEAD @ (on_shell(n) * 0.965); ax, by = z_to(list(HEAD @ outward(n)))
            places.append(place([c_ * N for c_ in p], ax, by))
        out.append(piece('groups of five' if five else 'groups of six', forms, places))
    q = lambda p: [c_ * N for c_ in (HEAD @ np.array(p, float))]
    tail = skin('#c86f9c', 0.4)
    body = [ball(q([0, 0, 0]), 27.5 * N, skin(DEEP, 0.6)), rod(q([0, 0, -29]), q([0, 0, -38]), 5.2 * N, tail, end=3.6 * N), rod(q([0, 0, -38]), q([0, 0, -51]), 3.4 * N, tail, end=1.7 * N)]
    for k in range(6):
        a = math.radians(60 * k + 20); d = np.array([math.cos(a), math.sin(a), 0])
        body.append(thread([q(d * 4 + [0, 0, -36]), q(d * 13 + [0, 0, -35]), q(d * 20 + [0, 0, -41]), q(d * 24 + [0, 0, -50])], 1.0 * N, skin('#f0b7d0', 0.4)))
    out.append(piece('the tail', body))
    # it hides inside the whole virus, which opens at the same place
    return out

THREAD = 2.32            # from one turn of the thread to the next
WIDE_SHELL, WIDE_DNA = 50, 42
def turns():
    """Every turn of the thread that has room in the head: its layer, and how high it lies."""
    out = []
    for layer in range(2, 14):
        r = layer * THREAD * 0.8660254; half = 0.5 * (layer % 2)
        for t in range(-14, 15):
            z = (t - half) * THREAD
            far = math.hypot(r, z)
            room_ = min(far_out(np.array([r * math.cos(a), r * math.sin(a), z]) / far) for a in np.linspace(0, 2 * math.pi, 21))
            if far + 1.0 < room_ - 2.7 and not (z < -22.5 and r < 8.5): out.append((layer, r, z))
    return out
TURNS = turns()
DNA = ['#8f86f2', '#6f95f4', '#52b0f2', '#5fd0ee']
def dna(step=9):
    forms, half = [], math.radians(step / 2)
    for layer, r, z in TURNS:
        c = DNA[min(3, max(0, (layer - 2) // 3))]
        a = [r * math.cos(half) * N, -r * math.sin(half) * N, z * N]; b = [a[0], -a[1], a[2]]
        forms.append(rod(a, b, 1.0 * N, skin(c, 0.34, look='spooled', wide=THREAD * N)))
    n = int((360 - 2 * WIDE_DNA) / step)
    at = [place([0, 0, 0], [0, 0, 1], (OPENS + WIDE_DNA + (k + 0.5) * (360 - 2 * WIDE_DNA) / n + 180) % 360 - 180) for k in range(n)]
    return piece('the thread of DNA', forms, copies=[turned_head(), 'places:\n' + '\n'.join('          - ' + p for p in at)])
def turned_head():
    ax, by = axis_angle(HEAD)
    return 'places:\n          - ' + place([0, 0, 0], ax, by)
def full():
    out = []
    ps = proteins()
    for five in (False, True):
        at = []
        for p, M, is_five, m, n in ps:
            if is_five != five or is_open(m, WIDE_SHELL): continue
            ax, by = turn_of(M)
            at.append(place([c * N for c in HEAD @ p], ax, by))
        out.append(piece('proteins in fives' if five else 'proteins in sixes', protein_forms(five), at, moves='{ stray: 1.6e-10 }'))
    out.append(dna())
    q = lambda *p: [c * N for c in p]
    s = lambda c: skin(c, 0.38, look='beaded', wide=9e-8)
    VIOLET, PLUM, PINK, PALE = '#a06be0', '#7440b4', '#e27fb0', '#f6bfd6'
    # the ring of twelve that the thread came in through, and the twelve that hold the tail to it
    out.append(piece('the gate', [egg(q(2.6, 0, -24.4), q(6.2, 1.2, -28.6), 1.55 * N, s(VIOLET)), egg(q(5.2, 0.6, -27.4), q(3.2, 0, -32.6), 1.3 * N, s(PLUM)),
        egg(q(4.7, 0.9, -31.6), q(4.3, 0.2, -38.2), 1.32 * N, s(PINK))], copies=[turned_head(), 'ring: { count: 12 }']))
    out.append(piece('the nozzle', [egg(q(2.5, 0, -37.2), q(2.4, 0.8, -46.4), 1.75 * N, s(PALE)), egg(q(1.5, 0.6, -44.8), q(0.9, 0.2, -54.0), 1.12 * N, s(PINK))], copies=[turned_head(), 'ring: { count: 6 }']))
    fibre = [q(4.8, 0, -36.2), q(11, 0, -34.0), q(18, 0, -30.6), q(23, 0, -33.4), q(25.4, 0, -40.6)]
    out.append(piece('a fibre of the tail', [thread(fibre, 0.92 * N, skin(PALE, 0.4), end=0.8 * N), ball(q(25.5, 0, -41.6), 1.55 * N, s(PINK)), ball(q(23.4, 0, -33.8), 1.2 * N, s(PINK))],
        copies=[turned_head(), 'ring: { count: 6 }'], moves='{ wave: { toward: [0, 1, 0], aside: 1.1e-9, long: 5e-8, runs: 1 }, rock: { by: 1.5 } }'))
    a = math.radians(OPENS + WIDE_DNA); r = 2 * THREAD * 0.8660254
    way = [q(r * math.cos(a - t), r * math.sin(a - t), z) for t, z in ((-0.5, -20.9), (0, -21.0), (0.6, -21.6))] + [q(2.2 * math.cos(a - 1.3), 2.2 * math.sin(a - 1.3), -23.2), q(0.2, 0, -26.5), q(0, 0, -31), q(0, 0, -47)]
    out.append(piece('the end of the thread', [thread(way, 1.0 * N, skin('#8f86f2', 0.34))], copies=[turned_head()]))
    return out
def length_of_thread(): return sum(2 * math.pi * r for _, r, _ in TURNS)
