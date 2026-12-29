"""The wall of the glass box: the room that its glass stands in, and the life on it."""
from common import *
import random
P = 2.06; HALF = 1.25; TOP = HALF
FRONT = (0, -0.8746, 0.4848, 3.02)
SHIFT = [-0.1, 0.35, 0.0]  # where the middle of the comb lies in the sample, in thousandths of a millimetre
U = 1e-6

def kept():
    """Every chamber that the look could show, a little more than it does."""
    cells = []
    for row in range(-3, 4):
        for col in range(-5, 6):
            x = P * (col + (0.5 if row % 2 else 0)); y = P * 0.8660254 * row
            if math.hypot((x - 0.1) / 5.4, (y + 2.6) / 5.7) <= 1 and y > -4: cells.append((x, y))
    return cells

def front_at(z): return -(FRONT[3] - FRONT[2] * z) / 0.8746
def room(ring, zt, zb):
    """The room over a flat ring of corners between two heights, less what lies before the front."""
    pts = []
    for z in (zt, zb):
        y0 = front_at(z)
        for i, a in enumerate(ring):
            b = ring[(i + 1) % len(ring)]
            if a[1] >= y0: pts.append((a[0], a[1], z))
            if (a[1] - y0) * (b[1] - y0) < 0:
                t = (y0 - a[1]) / (b[1] - a[1]); pts.append((a[0] + (b[0] - a[0]) * t, y0, z))
    for x, y in ring:
        z = (FRONT[3] + 0.8746 * y) / FRONT[2]
        if zb < z < zt: pts.append((x, y, z))
    seen = []
    for p in pts:
        if all(math.dist(p, s) > 1e-3 for s in seen): seen.append(p)
    return [[c * U for c in p] for p in seen]
def is_low(x, y): return y < -1.5 and x > 1.5
def rooms():
    """One room for each chamber, and one for the lip of its large hole. The look goes on through all of them."""
    out = []
    for x, y in kept():
        six = [(x + P / math.sqrt(3) * math.cos(math.radians(30 + 60 * k)), y + P / math.sqrt(3) * math.sin(math.radians(30 + 60 * k))) for k in range(6)]
        out.append(room(six, 0.50 if is_low(x, y) else HALF + 0.004, -HALF - 0.004))
        lip = [(x + 0.725 * math.cos(math.radians(45 * k)), y + 0.725 * math.sin(math.radians(45 * k))) for k in range(8)]
        out.append(room(lip, -HALF - 0.004, -HALF - 0.128))
    return [r for r in out if len(r) >= 6]
def pieces():
    glass = skin('#7fc6d0', 0.16, look='chambered', wide=U)
    at = [c * U for c in SHIFT]
    return [piece('the wall of glass', [solid(r, glass) for r in rooms()], [place(at)])] + life()

def cell_of_sar11(shape, r=0.105):
    """One cell of SAR11: bent like a comma, its clear skin, its thread of DNA on the outer side of the bend, its ribosomes on the inner side."""
    skin_ = skin('#ffb48a', 0.3, clear=0.62, look='rimmed')
    pts = [[c * U for c in p] for p in shape]
    forms = [thread(pts, r * U, skin('#f58a55', 0.3, glow=0.05, look='filled', wide=U))]
    return forms
def bent(length, bow, n=5):
    """A bow of so many thousandths of a millimetre, along x, bent toward y."""
    out = []
    for k in range(n):
        t = k / (n - 1) * 2 - 1
        out.append([t * length / 2, bow * (1 - t * t) - bow / 2, 0.0])
    return out
def life():
    out = []
    r = 0.105
    # two cells of SAR11: one lies on the roof, the other drifts above the open chambers
    out.append(piece('a cell of SAR11', cell_of_sar11(bent(0.72, 0.17)), [
        place([(SHIFT[0] - 1.55) * U, (SHIFT[1] - 1.02) * U, (TOP + 0.13) * U], [0, 0, 1], 24)], moves='{ stray: 3e-8, rock: { by: 5 } }'))
    out.append(piece('another cell of SAR11', cell_of_sar11(bent(0.62, 0.2)), [
        place([(SHIFT[0] + 3.0) * U, (SHIFT[1] - 2.2) * U, 1.55 * U], [0.5, 0.35, 0.8], 118)], moves='{ stray: 1.2e-7, rock: { by: 12 } }'))
    # one round cell of Prochlorococcus: clear skin, and green sheets one in the other
    green = ['#1f9d4d', '#2fbf5a']
    forms = [ball([0, 0, 0], 0.31 * U, skin('#6fe08a', 0.2, clear=0.86, look='rimmed')), ball([0, 0, 0], 0.255 * U, skin('#1d8f45', 0.4, look='sheeted', wide=U))]
    out.append(piece('a cell of Prochlorococcus', forms, [place([(SHIFT[0] + 0.55) * U, (SHIFT[1] + 1.75) * U, (TOP + 0.36) * U])], moves='{ stray: 4e-8, rock: { by: 8 } }'))
    return out
