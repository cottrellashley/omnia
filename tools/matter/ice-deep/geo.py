import math, itertools
import numpy as np
from lib import *

def corners_of(planes, tol=1e-9):
    """The corners of the solid that lies behind all these planes (way out, how far)."""
    N = np.array([p[0] for p in planes], float); W = np.array([p[1] for p in planes], float)
    out = []
    for i, j, k in itertools.combinations(range(len(N)), 3):
        m = N[[i, j, k]]; d = np.linalg.det(m)
        if abs(d) < 1e-7: continue
        x = np.linalg.solve(m, W[[i, j, k]])
        if np.all(N @ x <= W + tol): out.append(x)
    keep = []
    for x in out:
        if all(np.linalg.norm(x - y) > 1e-6 for y in keep): keep.append(x)
    return keep

def about_x(t):
    c, s = math.cos(math.radians(t)), math.sin(math.radians(t))
    return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])

def axis_angle(M):
    """The axis and the degrees of a turning matrix."""
    M = np.array(M, float); c = max(-1.0, min(1.0, (np.trace(M) - 1) / 2)); a = math.acos(c)
    if a < 1e-6: return [0, 0, 1], 0.0
    if abs(a - math.pi) < 1e-4:
        B = (M + np.eye(3)) / 2; k = int(np.argmax(np.diag(B))); v = B[k] / math.sqrt(max(B[k][k], 1e-12)); return list(v), 180.0
    v = np.array([M[2][1] - M[1][2], M[0][2] - M[2][0], M[1][0] - M[0][1]]) / (2 * math.sin(a))
    return list(v), math.degrees(a)

def turned_place(at, M, size=1):
    ax, by = axis_angle(M)
    return place(at, ax, by, size)

def frame_to(z, x=(1, 0, 0)):
    """A turning that leads the z axis to `z`, and x as near to `x` as it can."""
    z = np.array(z, float); z /= np.linalg.norm(z); x = np.array(x, float); x = x - z * (x @ z); x /= np.linalg.norm(x)
    return np.column_stack([x, np.cross(z, x), z])
