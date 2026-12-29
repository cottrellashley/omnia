from geo import *
import steps
UM = 1e-6
U = np.array([0, -1, 0.35]); U = U / np.linalg.norm(U)
X = np.array([1.0, 0, 0]); V = np.cross(U, X)
RC, HALF = 1.5, 30.0
RHO = RC * (math.sqrt(3) / 2) / math.sin(math.radians(HALF))
RI = RC / 2 - RHO * (1 - math.cos(math.radians(HALF)))
RF = 1.8
APOTHEM, BACK = 2.8, 2.2
TILT = 5.0
GAMMA_PIN = 90 - math.degrees(math.acos(U[1] * 0 + 0)) if False else TILT + math.degrees(math.atan2(U[2], -U[1]))

def world(p, q, s): return X * p + V * q + U * s

def crystal(beta, s1, front, gammas, alphas):
    o = np.array([math.cos(math.radians(beta)), math.sin(math.radians(beta))])
    def turn(v, a):
        c, s = math.cos(math.radians(a)), math.sin(math.radians(a)); return np.array([c * v[0] - s * v[1], s * v[0] + c * v[1]])
    planes = []
    def add_plane(w, k, h): planes.append((w[0] * X + w[1] * V + k * U, h))
    for g in gammas:
        for a in alphas:
            w = turn(-o, a); cg, sg = math.cos(math.radians(g)), math.sin(math.radians(g))
            far = RHO - (RI + RHO) * math.cos(math.radians(a))
            add_plane(cg * w, sg, cg * (far - RF * (1 - cg)) + sg * (s1 + RF * sg))
    for side in (1, -1): add_plane(turn(o, side * 150), 0, -0.018)
    for side in (0, 60, -60): add_plane(turn(o, side), 0, APOTHEM)
    add_plane(np.zeros(2), 1, front); add_plane(np.zeros(2), -1, BACK)
    return corners_of(planes), planes

def make():
    pieces = []
    n = about_x(TILT) @ np.array([0, 0, 1.0])
    ways = [(30, -0.42, 0.68, '#1b69c4', [0.75, 0.35, 0.55]), (150, -0.55, 0.5, '#1f98d0', [-0.35, 0.5, 0.8]), (270, -0.05, 1.36, '#2177cb', list(n))]
    for nth, (beta, s1, front, wash, c) in enumerate(ways):
        pts, planes = crystal(beta, s1, front, (0, GAMMA_PIN, 37, 50) if beta == 270 else (0, 20, 40), (-29, -15, 0, 15, 29) if beta == 270 else (-29, -20, -10, 0, 10, 20, 29))
        T = frame_to(c)
        look = skin(wash, 0.10, glow=0.16, look='frozen', wide=1.9 * UM)
        local = [T.T @ p for p in pts]
        print('crystal', nth, len(pts), 'corners', len(planes), 'planes', 'far', max(np.linalg.norm(p) for p in pts))
        pieces.append(piece(f'crystal {nth + 1}', [solid([[v * UM for v in p] for p in local], look)], places=[turned_place([0, 0, 0], T)], way='is cut'))
    # The pin lies on the wall of the lower crystal.
    g = math.radians(GAMMA_PIN); s1 = -0.05
    s = s1 + RF * math.sin(g); q = -(RI + RF * (1 - math.cos(g)))
    pin = world(0, q, s) + 0.020 * (about_x(TILT) @ np.array([0, 0, 1.0]))
    print('pin', pin, 'RI', RI, 'gamma', GAMMA_PIN, 's', s, 'q', q)
    # More hills of steps, wherever the wall of the lower crystal is level with its layers.
    low_planes = planes
    N = about_x(TILT)
    def on_wall(x, y):
        a = N @ np.array([x, y, 0.0]); up = N @ np.array([0, 0, 1.0])
        return min((h - np.dot(w, a)) / np.dot(w, up) for w, h in low_planes if np.dot(w, up) > 0.2)
    here = N.T @ pin
    hills = []
    for dx, dy, size, by in ((-0.43, 0.09, 0.56, 14), (0.47, 0.20, 0.70, 38), (0.33, -0.21, 0.32, 5), (-0.29, -0.27, 0.40, 47), (0.11, 0.46, 0.42, 25), (-0.36, 0.42, 0.28, 9), (0.60, -0.12, 0.25, 30)):
        x, y = here[0] + dx, here[1] + dy
        z = on_wall(x, y) + 0.016 * size
        c, s_ = math.cos(math.radians(by)), math.sin(math.radians(by))
        hills.append(turned_place(list(N @ np.array([x, y, z + 0.016 * size]) * UM), N @ np.array([[c, -s_, 0], [s_, c, 0], [0, 0, 1]]), size))
    pieces.append(piece('more hills of steps', steps.wedges(1e-9, skin('#1787dc', 0.2, glow=0.30, look='stepped', wide=steps.P * 1e-9))[0], places=hills))
    # The water stands in the channel, and bulges a little out of it.
    pieces.append(piece('the water', [egg(list(world(0, 0, -3.4) * UM), list(world(0, 0, 0.95) * UM), 1.42 * UM, skin('#5fe0b0', 0.05, clear=0.84, look='rimmed'))]))
    # Those who live in it.
    rods = [  # where in the channel, which way, half long, radius, colour
        ((-0.5, 0.02, 0.24), (0.8, 0.5, 0.12), 0.30, 0.145, '#f0582c'),
        ((0.42, 0.02, 0.3), (0.3, -0.75, 0.2), 0.12, 0.2, '#f2a024'),
        ((0.02, 0.72, 0.02), (0.1, 0.9, -0.25), 0.32, 0.12, '#ea3f78'),
        ((-1.2, -0.60, 0.55), (0.85, 0.4, 0.1), 0.12, 0.17, '#f5ae2c'),
        ((1.2, -0.64, 0.6), (0.9, -0.42, 0.1), 0.32, 0.12, '#f0582c'),
        ((0.1, 0.05, -0.8), (0.5, 0.2, -0.8), 0.34, 0.13, '#f08434'),
        ((-0.12, 0.2, -1.6), (0.9, 0.2, -0.2), 0.12, 0.15, '#e8507a'),
    ]
    for nth, (at, way, half, r, wash) in enumerate(rods):
        w = world(*way); B = frame_to(w, X if abs(w[0] / np.linalg.norm(w)) < 0.9 else V)
        forms = [rod([0, 0, -half * UM], [0, 0, half * UM], r * UM, skin(wash, 0.3, glow=0.16, look='jellied', wide=(half + r) * UM))]
        wave = ''
        if nth in (0, 2, 4, 5):
            tail = [[0, 0, -half - r * 0.9 - q] for q in (0, 0.25, 0.5, 0.75, 1.0)]
            forms.append(thread([[v * UM for v in p] for p in tail], 0.015 * UM, skin('#ffc79a', 0.4, glow=0.25)))
            wave = f", wave: {{ toward: [1, 0, 0], aside: {num(0.09 * UM)}, long: {num(0.42 * UM)}, runs: {3 + nth} }}"
        pieces.append(piece(f'bacterium {nth + 1}', forms, places=[turned_place(list(world(*at) * UM), B)], moves='{ stray: 9e-8, rock: { by: 16 }' + wave + ' }'))
    rnd = random.Random(3)
    flakes = [((0.12, 0.38, 0.5), 0.17), ((-0.28, -0.22, 0.0), 0.15), ((-0.2, 0.55, -0.3), 0.13), ((0.72, -0.42, 0.62), 0.11), ((-0.8, -0.36, 0.05), 0.12), ((0.06, 1.35, 0.2), 0.09), ((0.3, -0.2, -0.5), 0.17)]
    for nth, (at, size) in enumerate(flakes):
        k = 6; th = 0.16 * size
        ring = [(size * rnd.uniform(0.75, 1.1) * math.cos(2 * math.pi * (i + rnd.uniform(-0.2, 0.2)) / k), size * rnd.uniform(0.75, 1.1) * math.sin(2 * math.pi * (i + rnd.uniform(-0.2, 0.2)) / k)) for i in range(k)]
        c = [[x * UM, y * UM, z * UM] for z in (th, -th) for x, y in ring]
        ax = [rnd.uniform(-1, 1) for _ in range(3)]
        pieces.append(piece(f'flake of clay {nth + 1}', [solid(c, skin(['#c9955a', '#a87c50', '#d7ab72'][nth % 3], 0.6, glow=0.05, look='flaky', wide=size * UM))], places=[place(list(world(*at) * UM), ax, rnd.uniform(20, 150))], moves='{ stray: 7e-8, rock: { by: 22 } }'))
    words = [word('Water with salt and acid in it', world(0.0, 0.62, 0.7) * UM, 2.2e-6, 9e-6), word('A bacterium', world(-0.9, 0.12, 0.75) * UM, 1.6e-6, 6e-6), word('One crystal of ice', world(1.9, 0.9, 0.72) * UM, 3e-6, 1.2e-5)]
    return {'pieces': pieces, 'words': words}, pin * UM
