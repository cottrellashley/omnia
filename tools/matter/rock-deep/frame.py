# The axes that all of the way share: z of a piece is the long axis of the crystal, y is the way that the cut faces.
import math
from lib import *
A_WAY = unit([0.94, 0, 0.34])
EYE = [0, -math.sqrt(.5), math.sqrt(.5)]
def frame(tilt):
    e = sub(EYE, mul(A_WAY, dot(EYE, A_WAY))); n0 = unit(e)
    u = mul(cross(A_WAY, n0), -1)
    t = math.radians(tilt)
    Y = unit(add(mul(n0, math.cos(t)), mul(u, math.sin(t))))
    Z = A_WAY
    X = cross(Y, Z)
    return X, Y, Z
X, Y, Z = frame(41)
def out(p):  # from the axes of the crystal to those of the sample
    return [X[i]*p[0] + Y[i]*p[1] + Z[i]*p[2] for i in range(3)]
def back(p): return [dot(p, X), dot(p, Y), dot(p, Z)]
def axis_angle(M):  # M: three columns
    m = [[M[c][r] for c in range(3)] for r in range(3)]
    t = m[0][0] + m[1][1] + m[2][2]
    ang = math.acos(max(-1, min(1, (t - 1) / 2)))
    ax = [m[2][1] - m[1][2], m[0][2] - m[2][0], m[1][0] - m[0][1]]
    n = norm(ax)
    if n < 1e-9: return [1, 0, 0], 0
    return [v / n for v in ax], math.degrees(ang)
TURN = axis_angle([X, Y, Z])
def turned_to(way, spin=0):
    "The turn that takes z to a way that is told in the axes of the crystal."
    d = unit(out(way)); return z_to(d)
def placed(at, ax, ang, size=1):
    s = f'{{ at: {vec6(at)}, turned: {{ about: [{", ".join(f"{x:.5f}" for x in ax)}], by: {ang:.4f} }}'
    if size != 1: s += f', size: {dec(size)}'
    return s + ' }'
def crystal_place(at=(0, 0, 0)): return placed(list(at), *TURN)
def ragged_stone(rnd, r, squash=(1, 1, 1), n=13):
    pts = []
    while len(pts) < n:
        p = [rnd.gauss(0, 1) for _ in range(3)]; q = unit(p)
        if all(dot(q, unit(o)) < 0.86 for o in pts): pts.append([q[i]*squash[i]*r*rnd.uniform(.82, 1.0) for i in range(3)])
        elif rnd.random() < .02: n -= 1
    return pts
