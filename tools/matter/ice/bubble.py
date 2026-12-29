from base import *
MM = 1e-3
A = unit([0, -1, 1]); a, CUT = 0.55, 0.20
AXES = frame_to(A, [1, 0, 0])      # x to the right, y up the picture, z to the eye of whoever comes down
known = []
def a_plate():
    # one of the larger ones, low on the left as a visitor sees it
    return min(((p @ [1, 0, 0]) * 2 + (p @ unit([0, 1, 1])), tuple(p)) for size, p in known if size > .10)[1]
def made():
    r = random.Random(21)
    pieces = []
    ice = skin('#dff4fb', 0.13, look='hollowed', wide=MM)
    # the ice round the hollow, in wedges: 36 round it and 7 from its floor to its rim. Outside it has broken along flat sides
    n, m = 36, 7
    top = math.acos(-CUT / a)                   # measured from the floor
    sides = []
    for k in range(7): t = 2 * math.pi * (k + r.uniform(-.22, .22)) / 7; sides.append((unit([math.cos(t), math.sin(t), r.uniform(-.15, .30)]), r.uniform(.605, .70)))
    for k in range(5): t = 2 * math.pi * (k + r.uniform(-.25, .25)) / 5 + .4; sides.append((unit([math.cos(t), math.sin(t), -1.05 + r.uniform(-.2, .2)]), r.uniform(.60, .68)))
    sides.append((unit([.12, -.08, -1]), .64))
    def outside(d): return min(0.775, min(f / (o @ d) for o, f in sides if o @ d > 0.05))
    def way(th, ph): return np.array([math.sin(th) * math.cos(ph), math.sin(th) * math.sin(ph), -math.cos(th)])
    def on_cut(ph):
        # where the flat outside comes to the cut face
        d = np.array([math.cos(ph), math.sin(ph), 0]); base = np.array([0, 0, CUT])
        far = min(min((f - o @ base) / (o @ d) for o, f in sides if o @ d > 0.05), math.sqrt(.775 ** 2 - CUT ** 2)); return base + d * far
    forms = []
    for i in range(n):
        p0, p1 = 2 * math.pi * i / n, 2 * math.pi * (i + 1) / n
        for k in range(m):
            t0, t1 = top * k / m, top * (k + 1) / m; pts = []
            for t in (t0, t1):
                for ph in ((p0, p1) if t > 0 else (p0,)):
                    pts.append(way(t, ph) * a)
                    pts.append(on_cut(ph) if k == m - 1 and t == t1 else way(t, ph) * outside(way(t, ph)))
            forms.append(solid(np.array(pts) * MM, ice))
    ax, by = axis_angle(AXES)
    pieces.append(piece('the ice round the hollow', forms, [place([0, 0, 0], ax, by)]))
    # --- frost on the wall: flat plates with six sides, and small columns
    clear = skin('#e4f8ff', 0.1, look='faceted')
    def hexagon(rad, thick, squash=1.0): return [[rad * math.cos(math.pi / 3 * i + math.pi / 6) * (squash if i % 3 == 0 else 1), rad * math.sin(math.pi / 3 * i + math.pi / 6), s * thick / 2] for s in (1, -1) for i in range(6)]
    plates, columns, small = [], [], []
    known.clear()
    def on_wall(th, ph): return np.array([math.sin(th) * math.cos(ph), math.sin(th) * math.sin(ph), -math.cos(th)])
    heaps = [(1.05, 2.35, .42), (1.25, 0.55, .40), (0.95, -1.20, .36), (1.45, 3.75, .34), (1.62, 1.45, .34), (1.45, -0.30, .30), (0.80, 1.35, .22), (1.30, -2.05, .30)]
    taken = []
    def spot(spread=1.0):
        for _ in range(200):
            th, ph, w = r.choice(heaps); d = on_wall(max(0.42, min(top - 0.12, th + r.gauss(0, w * .55 * spread))), ph + r.gauss(0, w * .75 * spread))
            if d[2] > math.sin(0.30) : continue
            if math.acos(max(-1, min(1, -d[2]))) < 0.36: continue
            return d
        return None
    for _ in range(400):
        if len(plates) >= 46: break
        d = spot()
        if d is None: continue
        size = r.choice([.055, .065, .08, .095, .115, .14]) * r.uniform(.85, 1.1)
        c = d * (a - size * r.uniform(.62, .80))
        if any(np.linalg.norm(c - q) < (size + s) * .52 for q, s in taken): continue
        taken.append((c, size))
        t = unit(np.cross(d, unit([r.gauss(0, 1) for _ in range(3)])))          # a way along the wall
        nrm = unit(t + d * r.gauss(0, .22))
        x = unit(d - nrm * (d @ nrm))
        ax2, by2 = axis_angle(AXES @ np.array([x, np.cross(nrm, x), nrm]).T)
        plates.append(place(AXES @ c * MM, ax2, by2, size / 0.1)); known.append((size, AXES @ c * MM))
    for _ in range(600):
        if len(columns) >= 44: break
        d = spot(1.15)
        if d is None: continue
        long = r.uniform(.09, .20); c = d * (a - long * .42)
        if any(np.linalg.norm(c - q) < s * .55 + .02 for q, s in taken): continue
        taken.append((c, long * .4))
        z = unit(-d + 0.42 * np.array([r.gauss(0, 1) for _ in range(3)]))
        ax2, by2 = axis_angle(AXES @ frame_to(z))
        columns.append(place(AXES @ c * MM, ax2, by2, long / 0.15))
    for _ in range(900):
        if len(small) >= 90: break
        d = spot(1.9)
        if d is None: continue
        c = d * (a - .008)
        if any(np.linalg.norm(c - q) < s * .5 + .012 for q, s in taken): continue
        taken.append((c, .015))
        z = unit(-d + 0.5 * np.array([r.gauss(0, 1) for _ in range(3)]))
        ax2, by2 = axis_angle(AXES @ frame_to(z))
        small.append(place(AXES @ c * MM, ax2, by2, r.uniform(.6, 1.5)))
    print('bubble: plates', len(plates), 'columns', len(columns), 'small', len(small))
    pieces.append(piece('plates of frost', [solid(np.array(hexagon(0.1, 0.013)) * MM, clear)], plates))
    pieces.append(piece('columns of frost', [solid(np.array([[x, y, z * 1.0] for x, y, z in hexagon(0.024, 0.15)]) * MM, clear)], columns))
    pieces.append(piece('young frost', [solid(np.array(hexagon(0.013, 0.018)) * MM, clear)], small))
    return pieces
PIN = -A * (a - 0.034) * MM
