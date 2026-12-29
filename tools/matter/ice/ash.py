from base import *
import shard
UM = 1e-6
C = unit([0, -1, 0.35])             # along this the channel comes to the front
PIN = np.array([4.0, -33.0, 1.5]) * UM
known = []
def a_flake():
    # a large one, high on the right as a visitor sees it
    return max((big * 8e-6 + c[0] + (c @ unit([0, 1, 1])) * .6, tuple(c)) for big, c in known)[1]
def made():
    known.clear()
    r = random.Random(8)
    pieces = []
    P, F = shard.mesh(5); T = shard.tetra(P, F)
    glass = skin('#b07a3c', 0.12, look='shardy', wide=10 * UM)
    M = rot([0, 0, 1], 24) @ rot([0, 1, 0], -17) @ rot([1, 0, 0], 20)
    ax, by = axis_angle(M)
    pl = [place(np.array([-1.0, 3.0, 3.0]) * UM, ax, by)]
    pieces.append(piece('a shard of volcanic glass', [solid(np.array(t) * 10 * UM, glass) for t in T], pl, moves='{ rock: { by: 2.2, about: [0.2, -0.4, 1] } }'))
    few = shard.mesh(3); T3 = shard.tetra(*few)
    small = []
    for c, s in [((-33, -22, 14), .26), ((36, -10, 19), .22), ((26, 14, -27), .30), ((-38, 16, -14), .20), ((-12, -30, 28), .13), ((17, -34, -20), .17), ((-20, 6, 36), .15), ((40, 18, 10), .12)]:
        q = unit([r.gauss(0, 1) for _ in range(3)]); small.append(place(np.array(c) * UM, q, r.uniform(20, 340), s))
    pieces.append(piece('smaller shards', [solid(np.array(t) * 10 * UM, glass) for t in T3], small, moves='{ rock: { by: 5 } }', way='makes way'))
    # --- flakes of dust: flat, with broken edges
    for k, wash in enumerate(['#b8763f', '#c9a06a', '#8d4f35']):
        n = [7, 6, 8][k]; pts = []
        ang = sorted(2 * math.pi * (i + r.uniform(-.28, .28)) / n for i in range(n)); rad = [r.uniform(.75, 1.15) for _ in ang]
        for z, m in ((.13, 1.0), (-.13, .90)):
            for t, q in zip(ang, rad): pts.append([1.35 * m * q * math.cos(t), m * q * math.sin(t), z])
        pl = []
        while len(pl) < 16:
            c = np.array([r.uniform(-52, 52) for _ in range(3)]); d = np.linalg.norm(c)
            if d > 54 or d < 17 or abs(c[2]) < 5 and abs(c[1]) < 12: continue
            if np.linalg.norm(c - PIN / UM) < 12: continue
            if np.linalg.norm(np.cross(c, C)) < 9 and c @ C > 0: continue
            big = min(2.5, max(.5, r.lognormvariate(0, .45))); known.append((big, c * UM))
            pl.append(place(c * UM, unit([r.gauss(0, 1) for _ in range(3)]), r.uniform(0, 360), big))
        pieces.append(piece(f'dust from a desert {k + 1}', [solid(np.array(pts) * UM, skin(wash, 0.45))], pl, moves='{ stray: 3e-7, rock: { by: 14 } }', way='makes way'))
    # --- three seams that run away from one line
    X = np.array([1, 0, 0]); U = np.cross(X, C) * -1; U = unit(np.cross(C, X)) if np.cross(C, X)[2] > 0 else unit(np.cross(X, C))
    line = PIN / UM
    lines, beads, forms = [], [], []
    seam = skin('#d6f4ff', 0.3, glow=0.30)
    for turn in (90, 212, 328):
        d = X * math.cos(math.radians(turn)) + U * math.sin(math.radians(turn)); q = np.cross(C, d)
        wave = lambda o: 1.1 * math.sin(o / 7.0 + turn) * (o / 40)
        lines.append(thread([(line + d * o + q * wave(o)) * UM for o in (2.2, 9, 16, 23, 30, 37)], .16 * UM, seam, end=.03 * UM))
        # small bubbles lie on each seam, and fewer of them further out
        k = 0
        while k < 70:
            o, l = 2.5 + abs(r.gauss(0, 17)), -r.uniform(0, 1) ** 1.4 * 46
            if o > 44: continue
            p = line + C * l + d * o + q * wave(o)
            if np.linalg.norm(p) > 57: continue
            beads.append(place(p * UM, size=min(2.0, max(.45, r.lognormvariate(0, .42))))); k += 1
        # and it shows as a faint, ragged veil
        rim = []
        for i in range(9):
            t = math.pi * i / 8; o, l = 2.4 + 27 * math.sin(t) * r.uniform(.82, 1.12), -23 + 23 * math.cos(t)
            rim += [line + C * l + d * o + q * s * .1 for s in (1, -1)]
        rim += [line + C * l + d * 2.4 + q * s * .1 for l in (0, -46) for s in (1, -1)]
        forms.append(solid(np.array(rim) * UM, skin('#9fe0f4', 0.25, clear=.965)))
    pieces.append(piece('seams where three crystals meet', forms))
    pieces.append(piece('the lines of these seams', lines))
    pieces.append(piece('small bubbles on the seams', [ball([0, 0, 0], .42 * UM, skin('#f2fbff', 0.1, look='airy'))], beads))
    # --- the channel along that line
    water = skin('#bfeeff', 0.1, look='faceted')
    pts = []
    for l in (0, -34):
        for turn in (90, 212, 328):
            for s in (-14, 14):
                d = X * math.cos(math.radians(turn + s)) + U * math.sin(math.radians(turn + s)); pts.append(line + C * l + d * 2.6)
    pieces.append(piece('a channel of water', [solid(np.array(pts) * UM, water)]))
    return pieces
