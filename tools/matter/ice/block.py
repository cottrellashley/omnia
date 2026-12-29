from base import *
CM = 1e-2
X, Y, Z = 5.30, 3.40, 4.60
def made():
    r = random.Random(4)
    look = skin('#eef3f6', 0.16, look='icy', wide=CM)
    pieces = [piece('the block', [block([X * CM, Y * CM, Z * CM], 0.12 * CM, 92, look, broken=1.68 * CM)])]
    # --- grains of snow that the wind lifts off the top: small plates with six sides
    grain = [[.035 * math.cos(math.pi / 3 * i), .035 * math.sin(math.pi / 3 * i), s * .009] for s in (1, -1) for i in range(6)]
    pl = []
    while len(pl) < 34:
        p = np.array([r.uniform(-5.2, 5.0), r.uniform(-3.2, 3.2), Z + .10 + 1.5 * r.random() ** 1.8])
        if np.linalg.norm(p) > 7.6: continue
        pl.append(place(p * CM, unit([r.gauss(0, 1) for _ in range(3)]), r.uniform(0, 360), r.uniform(.6, 1.5)))
    pieces.append(piece('snow that the wind lifts', [solid(np.array(grain) * CM, skin('#f4fbff', 0.25, glow=0.12))], pl, moves='{ stray: 4e-3, spin: { about: [0.3, 1, 0.2], turns: 2 } }', way='makes way'))
    return pieces
PIN = np.array([-0.6, -Y, 0.45]) * CM
