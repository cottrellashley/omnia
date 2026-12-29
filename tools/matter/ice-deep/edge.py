from geo import *
NM = 1e-9
A = 0.4497
TILT = 14.0
LAYER, THICK, BALL = 0.8141, 0.2035, 0.318
T = about_x(TILT)
WX, Y0, Y1, LOW = 20.0, -12.0, 12.0, -8.0
WASH = '#1f8ae0'
def stirred(seed):
    m = 0xffffffff; b = ((seed + 1) * 0x9e3779b9) & m; b = ((b ^ (b >> 16)) * 0x6b43a9b5) & m; b = ((b ^ (b >> 15)) * 0x52a7e8d3) & m; return b ^ (b >> 15)
def chance(seed): return (stirred(seed & 0xffffffff) >> 8) / 16777216.0
def edge_of_layer(nth, along):
    cell = math.floor(along / 6.5 + 0.37 * nth); jumps = math.floor(3.99 * chance(cell + 4096 + 977 * nth))
    return 16.0 * nth - 17.6 + 3.2 * math.sin(0.052 * along + 2.3 * nth) + 0.866 * (jumps - 1.5)
def level_at(x, y): return -1 + sum(y / A > edge_of_layer(n, x / A) for n in range(3))
def top_of(b): return (b * LAYER + THICK + BALL + 0.004) * A

def make():
    ice = skin(WASH, 0.30, glow=0.16, look='combed', wide=A * NM)
    pieces = []
    slabs = []
    def box(x0, x1, y0, low, high): slabs.append(solid([[x * NM, y * NM, z * NM] for x in (x0, x1) for y in (y0, Y1) for z in (low, high)], ice))
    box(-WX, WX, Y0, LOW, top_of(-1))
    for nth in range(3):
        k = math.floor(-WX / A / 6.5 + 0.37 * nth)
        while True:
            x0, x1 = (k - 0.37 * nth) * 6.5 * A, (k + 1 - 0.37 * nth) * 6.5 * A
            k += 1
            if x0 > WX: break
            x0, x1 = max(x0, -WX), min(x1, WX)
            if x1 - x0 < 0.02: continue
            y0 = min(edge_of_layer(nth, (x0 + (x1 - x0) * q / 12) / A + (1e-6 if q == 0 else -1e-6 if q == 12 else 0)) for q in range(13)) * A - (BALL + 0.05) * A
            y0 = max(y0, Y0)
            if y0 < Y1 - 0.3: box(x0, x1, y0, top_of(nth - 1) - 0.25, top_of(nth))
    pieces.append(piece('the ice', slabs, places=[turned_place([0, 0, 0], T)], way='is cut'))
    rnd = random.Random(11)
    # Skins of water: low, clear, and full of molecules that have let go of each other.
    pools = [((-10.4, -3.6), 5.0, 1.0), ((10.2, 3.9), 5.4, 1.15), ((6.4, -8.6), 2.6, 0.75), ((-5.0, 8.2), 3.3, 0.9)]
    dots_of = []
    for nth, ((x, y), wide, high) in enumerate(pools):
        z = top_of(level_at(x, y)) - 0.10
        low, up = T @ np.array([x, y, z - high]), T @ np.array([x, y, z + high])
        pieces.append(piece(f'a skin of water {nth + 1}', [egg(list(low * NM), list(up * NM), wide * 1.02 * NM, skin('#9ff5e6', 0.05, clear=0.92, look='rimmed'))], moves='{ swell: 0.02 }'))
        tries = 0; own = np.zeros((0, 3))
        while tries < 26000:
            tries += 1
            u, v = rnd.uniform(-1, 1), rnd.uniform(-1, 1)
            if u * u + v * v > 0.97: continue
            wob = 1 + 0.055 * math.sin(3 * math.atan2(v, u) + nth) + 0.03 * math.sin(5 * math.atan2(v, u) + 2 * nth)
            h = (high - 0.16) * math.sqrt(1 - u * u - v * v)
            p = np.array([x + u * wide * wob * 0.95, y + v * wide * wob * 0.95, z + max(0.10, h - rnd.uniform(0, 0.22))])
            if len(own) and np.min(np.sum((own - p) ** 2, axis=1)) < 0.262 ** 2: continue
            own = np.vstack([own, p])
        dots_of += list(own)
    pieces.append(piece('molecules of the water', [ball([0, 0, 0], 0.142 * NM, skin('#4fd8c8', 0.3, glow=0.14))], places=[place(list(T @ p * NM)) for p in dots_of], moves='{ stray: 9e-11 }'))
    print('water molecules', len(dots_of))
    free = []
    while len(free) < 46:
        x, y = rnd.uniform(-19, 19), rnd.uniform(-11.5, 11.5)
        if any(math.hypot(x - q[0][0], y - q[0][1]) < q[1] for q in pools): continue
        z = top_of(level_at(x, y)) + 0.16
        free.append(place(list(T @ np.array([x, y, z]) * NM)))
    pieces.append(piece('molecules that wander', [ball([0, 0, 0], 0.145 * NM, skin('#e9fbff', 0.3, glow=0.4))], places=free, moves='{ stray: 9e-10 }'))
    pin = T @ np.array([0.0, 0.0, 1.1]) * NM
    words = [word('A skin of water', T @ np.array([10.2, 3.9, 2.6]) * NM, 1.2e-8, 7e-8), word('A kink in the edge', T @ np.array([-3.2, 0.2, 1.4]) * NM, 6e-9, 2.6e-8)]
    return {'pieces': pieces, 'words': words}, pin
