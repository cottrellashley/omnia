from geo import *
NM = 1e-9
TILT = 5.0
P, H, M = 50.0, 12.0, 4
F = 1 / 0.8930
ICE = skin('#1787dc', 0.2, glow=0.30, look='stepped', wide=P * NM)

def ring_point(theta, d):
    return np.array([math.cos(math.radians(theta)), math.sin(math.radians(theta))]) * d

def wedges(unit=NM, ice=None):
    forms = []
    a = (1 / 0.8930 * 0.5 * math.sqrt(3))
    side = (1 - F * math.cos(math.radians(30))) / math.sin(math.radians(30))  # Half of the short side at a soft corner.
    top0 = (M + 1) * H / 2 + 8
    base = P * (M + 1) + 6
    for m in range(-1, M + 1):
        for j in range(6):
            f0, f1 = j / 6, (j + 1) / 6
            t0, t1 = 60 * j, 60 * (j + 1)
            def d(f): return base if m == M else P * (m + 1 + f)
            def corner(t, f, s):
                u = np.array([math.cos(math.radians(t)), math.sin(math.radians(t))]); v = np.array([-u[1], u[0]])
                return d(f) * (F * u + s * side * v)
            eps = math.degrees(math.atan2(side, F)) / 360
            out = [np.zeros(2), corner(t0, f0, 0), corner(t0, f0 + eps, 1), corner(t1, f1 - eps, -1), corner(t1, f1, 0)]
            along = np.array([-math.sin(math.radians((t0 + t1) / 2)), math.cos(math.radians((t0 + t1) / 2))])
            out = [-0.3 * along, out[1] - 0.3 * along, out[2], out[3], out[4] + 0.3 * along, 0.3 * along]
            pts = []
            for p in out:
                if all(np.linalg.norm(p - q) > 0.05 for q in pts): pts.append(p)
            if len(pts) < 3: continue
            mid = top0 - H * (m + (f0 + f1) / 2)
            far = max(1.0, d((f0 + f1) / 2) - (P / 2 if m >= 0 else 0)) * F * 0.5
            low = mid - 1.6 * H if m < M else top0 - H * (M + 1) - 46
            forms.append(solid([[q * unit for q in (p[0], p[1], mid - H / 12 * (p @ along) / far)] for p in pts] + [[p[0] * unit, p[1] * unit, low * unit] for p in pts], ice or ICE))
    return forms, top0

def height(at, top0):
    x, y = at
    d = max(max(x * math.cos(math.radians(30 + 60 * k)) + y * math.sin(math.radians(30 + 60 * k)) for k in range(6)), max(x * math.cos(math.radians(60 * k)) + y * math.sin(math.radians(60 * k)) for k in range(6)) / F)
    f = (math.atan2(y, x) / (2 * math.pi)) % 1
    m = math.floor(d / P - f)
    return top0 - H * (min(m, M) + f), d, f, m

def make():
    forms, top0 = wedges()
    T = about_x(TILT)
    pieces = [piece('the hill of steps', forms, places=[turned_place([0, 0, 0], T)])]
    # The pin: on the rim of a step that faces the one who comes.
    f = 0.75; m = 2
    y = -(P * (m + 1 + f) - 9.0)
    z = height((0, y), top0)[0]
    pin = T @ np.array([-6.0, y, z + 0.6]) * NM
    rnd = random.Random(5)
    drops = []
    while len(drops) < 46:
        p = np.array([rnd.uniform(-270, 270), rnd.uniform(-250, 250)])
        h, d, f_, m_ = height(p, top0)
        if d > 250: continue
        q = T @ np.array([p[0], p[1], h + rnd.uniform(7, 60)])
        if np.linalg.norm(q * NM - pin) < 40 * NM: continue
        drops.append(place(list(q * NM), size=rnd.uniform(0.6, 1.5)))
    pieces.append(piece('clusters of molecules that come and go', [ball([0, 0, 0], 2.1 * NM, skin('#d6f3ff', 0.25, glow=0.35))], places=drops, moves='{ stray: 9e-9, swell: 0.5 }'))
    salts = []
    while len(salts) < 26:
        p = np.array([rnd.uniform(-270, 270), rnd.uniform(-250, 250)])
        h, d, f_, m_ = height(p, top0)
        if d > 250: continue
        q = T @ np.array([p[0], p[1], h + rnd.uniform(8, 70)])
        salts.append(place(list(q * NM), size=rnd.uniform(0.7, 1.3)))
    pieces.append(piece('salt', [ball([0, 0, 0], 1.5 * NM, skin('#ffb35c', 0.3, glow=0.5))], places=salts, moves='{ stray: 1.2e-8 }'))
    words = [word('Here the steps begin', T @ np.array([0, 0, top0 + H + 4]) * NM, 1.6e-7, 9e-7), word('The edge of a step', T @ np.array([-110, -(P * 3.6), height((-110, -P * 3.6), top0)[0] + 6]) * NM, 1.2e-7, 6e-7)]
    return {'pieces': pieces, 'words': words}, pin
