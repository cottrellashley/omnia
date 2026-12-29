"""One hole in the glass: a piece of the roof with a flower of seven holes, and the virus that has come to rest on it."""
from common import *
import numpy as np
import virus as V
U = 1e-6
AT = (-0.18, 0.104, -0.0345)     # the middle hole of the flower, counted from the virus
def room():
    lim, zt, zb, w = 0.642, 0.012, -0.335, 0.355
    yt, yb = -(w - 0.4848 * zt) / 0.8746, -(w - 0.4848 * zb) / 0.8746
    pts = []
    for z, y0 in ((zt, yt), (zb, yb)):
        ring = [(lim * math.cos(math.radians(a)), lim * math.sin(math.radians(a))) for a in range(0, 360, 15)]
        above = [p for p in ring if p[1] > y0]
        x = math.sqrt(max(0.01, (lim * 1.0) ** 2 - y0 ** 2))
        above += [(-x, y0), (x, y0)]
        pts += [[a * U, b * U, z * U] for a, b in above]
    return pts
def pieces():
    glass = skin('#7cc6cf', 0.2, look='sieved', wide=U)
    out = [piece('the glass', [solid(room(), glass)], [place([c * U for c in AT])])]
    return out + V.small()
