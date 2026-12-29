from geo import *
NM = 1e-9
A, C = 0.4497, 0.7322
R0 = 0.2751
Cdir = np.array([0, -math.sin(math.radians(54.7356)), math.cos(math.radians(54.7356))])
T = frame_to(Cdir)
H_AT = (7.573e-11, 0, 5.864e-11)

def sites(wide, layers):
    """Where the oxygens stand, in nanometres along the rows, across them, and out of the layers. The first is the pin."""
    out = []
    puck = C / 2 - R0
    for l in range(layers):  # Layer 0 is the outermost one, and an odd one: q stands in its lower half.
        for i in range(-14, 15):
            for j in range(-14, 15):
                p = np.array([i - j / 2, j * math.sqrt(3) / 2]) * A
                q = p + np.array([0, A / math.sqrt(3)])
                odd = l % 2 == 0
                low, up = (q, p) if odd else (p, q)
                z = -l * C / 2
                out.append((np.array([low[0], low[1], z]), False, odd)); out.append((np.array([up[0], up[1], z + puck]), True, not odd))
    o = np.array([0, A / math.sqrt(3), 0])
    return [(s - o, up, over) for s, up, over in out]

def bonds(up, over):
    s = -1 if over else 1
    w = [np.array([s * 0.9428 * math.cos(math.radians(90 + 120 * k)), s * 0.9428 * math.sin(math.radians(90 + 120 * k)), -1 / 3 if up else 1 / 3]) for k in range(3)]
    return w + [np.array([0, 0, 1.0 if up else -1.0])]

def make():
    rnd = random.Random(8)
    def inside(s):
        d = max(abs(s[0] * math.cos(math.radians(60 * k)) + s[1] * math.sin(math.radians(60 * k))) for k in range(3))
        return d < 1.93 and s[1] < 1.02 + 0.16 * math.sin(5.1 * s[0] + 1.0) - 0.10 * (s[2] / 0.366) * 0
    all_sites = [t for t in sites(3, 3) if inside(t[0])]
    n = len(all_sites); P = np.array([t[0] for t in all_sites])
    pin = int(np.argmin(np.linalg.norm(P, axis=1))); assert np.linalg.norm(P[pin]) < 1e-6
    near = [[] for _ in range(n)]; dirs = []
    for i, (s, up, over) in enumerate(all_sites):
        dirs.append(bonds(up, over))
        for k, w in enumerate(dirs[i]):
            d = np.linalg.norm(P - (s + R0 * w), axis=1); j = int(np.argmin(d))
            near[i].append(j if d[j] < 0.03 else -1)
    # One hydrogen between every two oxygens, two on each. Begin anyhow, and mend along random ways.
    gives = {}
    for i in range(n):
        for k, j in enumerate(near[i]):
            if j > i: gives[(i, j)] = rnd.random() < 0.5
    def has(i, j): return gives[(i, j)] if i < j else not gives[(j, i)]
    def turn(i, j):
        e = (i, j) if i < j else (j, i); gives[e] = not gives[e]
    fixed = set()
    want = [T @ np.array(w) for w in dirs[pin]]
    for k, j in enumerate(near[pin]):
        if j < 0: continue
        w = T @ dirs[pin][k]; give = w[2] > 0.3 and abs(w[0]) > 0.5
        if has(pin, j) != give: turn(pin, j)
        fixed.add((min(pin, j), max(pin, j)))
    def out(i): return sum(has(i, j) for j in near[i] if j >= 0)
    def least(i): return max(0, 2 - sum(j < 0 for j in near[i]))
    for _ in range(200000):
        bad = [i for i in range(n) if not least(i) <= out(i) <= 2]
        if not bad: break
        i = rnd.choice(bad)
        for _ in range(400):
            o = out(i)
            if least(i) <= o <= 2: break
            ways = [j for j in near[i] if j >= 0 and has(i, j) == (o > 2) and (min(i, j), max(i, j)) not in fixed]
            j = rnd.choice(ways); turn(i, j); i = j
    print('molecules in the crystal', n, 'faults', sum(not least(i) <= out(i) <= 2 for i in range(n)))
    kinds = {2: [], 1: [], 0: []}
    for i in range(n):
        give = [(dirs[i][k], True) for k, j in enumerate(near[i]) if j >= 0 and has(i, j)]
        free = [dirs[i][k] for k, j in enumerate(near[i]) if j < 0]; rnd.shuffle(free)
        real = len(give)
        while len(give) < 2: give.append((free.pop(), False))
        d1, d2 = T @ give[0][0], T @ give[1][0]
        z = d1 + d2; z /= np.linalg.norm(z); x = d1 - d2; x /= np.linalg.norm(x)
        M = np.column_stack([x, np.cross(z, x), z])
        if i == pin: print('the pin is turned by', axis_angle(M)[1]); 
        at = T @ all_sites[i][0]
        kinds[real].append((at, M, all_sites[i][0], i == pin))
    O, Hy = 0.070, 0.044
    def molecule(bridges, deep=0.0):
        far = '#1c6fa6'
        red = skin(mix('#e8381e', far, deep), 0.22, glow=0.16 * (1 - deep)); white = skin(mix('#f6fafc', far, deep), 0.22, glow=0.16 * (1 - deep)); line = skin(mix('#8fdcff', far, deep), 0.3, glow=0.5 * (1 - deep))
        f = [ball([0, 0, 0], O * NM, red), ball(list(H_AT), Hy * NM, white), ball([-H_AT[0], 0, H_AT[2]], Hy * NM, white)]
        for s in (1, -1)[:bridges]:
            w = np.array([s * 0.8165, 0, 0.57735])
            f.append(rod(list(w * 0.10 * NM), list(w * (R0 - 0.05) * NM), 0.0085 * NM, line))
        return f
    pieces = []
    rim = lambda s: s[1] > 0.70
    own = [turned_place(list(a * NM), M) for real in kinds for a, M, s, p in kinds[real] if p]
    pieces.append(piece('the molecule in the middle', molecule(2), places=own))
    for layer, deep in ((0, 0.0), (1, 0.42), (2, 0.66)):
        for real in (2, 1, 0):
            of = [k for k in kinds[real] if round((0.09 - k[2][2]) / (C / 2)) == layer and not k[3]]
            for name, those, moves in (('hold still', [k for k in of if not rim(k[2])], '{ stray: 5e-12, rock: { by: 4 } }'), ('begin to let go', [k for k in of if rim(k[2])], '{ stray: 1.6e-11, rock: { by: 13 } }')):
                if those: pieces.append(piece(f'molecules of layer {layer + 1} that {name} with {real} bridges', molecule(real, deep), places=[turned_place(list(a * NM), M) for a, M, s, p in those], moves=moves, way='makes way'))
    loose = []; tries = 0
    while len(loose) < 78 and tries < 100000:
        tries += 1
        y = 1.02 + abs(rnd.gauss(0, 0.6)) + 0.1
        p = np.array([rnd.uniform(-1.8, 1.8), y, rnd.uniform(-0.85, 0.25)])
        if np.linalg.norm(p) > 2.38: continue
        if np.min(np.linalg.norm(P - p, axis=1)) < 0.29 or any(np.linalg.norm(p - q) < 0.285 for q in loose): continue
        loose.append(p)
    turns = []
    for p in loose:
        ax = [rnd.gauss(0, 1) for _ in range(3)]
        turns.append(place(list(T @ p * NM), ax, rnd.uniform(10, 180)))
    pieces.append(piece('molecules that have let go', molecule(0), places=turns, moves='{ stray: 6e-11, rock: { by: 75 } }', way='makes way'))
    print('loose', len(loose))
    words = [word('One ring of six', T @ np.array([0, -A / math.sqrt(3) * 1.0 + 0.5196 * 0, 0.12]) * NM, 9e-10, 2.6e-9), word('Here it melts', T @ np.array([0, 1.5, 0.2]) * NM, 2.4e-9, 7e-9)]
    return {'pieces': pieces, 'words': words}, np.zeros(3)
