# Flat-sided solids, worked out from their planes.
import numpy as np, itertools, math
_t = {}
def corners(planes, eps=1e-7):
    """planes: list of (n, d) with n.x <= d. Gives the corners of what lies behind all of them."""
    N = np.array([p[0] for p in planes], float); D = np.array([p[1] for p in planes], float)
    l = np.linalg.norm(N, axis=1); N = N / l[:, None]; D = D / l
    m = len(planes); scale = np.abs(D).max()
    if m not in _t: _t[m] = np.array(list(itertools.combinations(range(m), 3)))
    T = _t[m]
    A, B, C = N[T[:, 0]], N[T[:, 1]], N[T[:, 2]]
    bc = np.cross(B, C); det = np.einsum('ij,ij->i', A, bc)
    ok = np.abs(det) > 1e-5
    A, B, C, bc, det, T = A[ok], B[ok], C[ok], bc[ok], det[ok], T[ok]
    X = (bc * D[T[:, 0]][:, None] + np.cross(C, A) * D[T[:, 1]][:, None] + np.cross(A, B) * D[T[:, 2]][:, None]) / det[:, None]
    X = X[np.all(X @ N.T <= D + eps * scale, axis=1)]
    out = []
    for x in X:
        if not any(np.linalg.norm(x - y) < 1e-5 * scale for y in out): out.append(x)
    return np.array(out)
def fib(n, turn=0.0):
    g = math.pi * (3 - math.sqrt(5)); o = []
    for i in range(n):
        z = 1 - (2 * i + 1) / n; r = math.sqrt(1 - z * z); a = g * i + turn
        o.append([r * math.cos(a), r * math.sin(a), z])
    return np.array(o)
def geo_unit(v): v = np.array(v, float); return v / np.linalg.norm(v)
def unit(v): v = np.array(v, float); return v / np.linalg.norm(v)
def turn(axis, deg):
    a = unit(axis); t = math.radians(deg); c, s = math.cos(t), math.sin(t)
    K = np.array([[0, -a[2], a[1]], [a[2], 0, -a[0]], [-a[1], a[0], 0]])
    return np.eye(3) * c + s * K + (1 - c) * np.outer(a, a)
def about(R):
    """The axis and the degrees of a turn that is told as a matrix."""
    t = math.acos(max(-1, min(1, (np.trace(R) - 1) / 2)))
    if t < 1e-6: return [0, 0, 1], 0
    if abs(t - math.pi) < 1e-4:
        M = (R + np.eye(3)) / 2; k = int(np.argmax(np.diag(M))); a = M[k] / math.sqrt(M[k, k]); return unit(a).tolist(), 180
    a = np.array([R[2, 1] - R[1, 2], R[0, 2] - R[2, 0], R[1, 0] - R[0, 1]]) / (2 * math.sin(t))
    return unit(a).tolist(), math.degrees(t)
def shell(hole, body, overlap=0.0):
    """What is left of a body round a hole, as flat-sided pieces. Both are lists of planes, and the hole holds the middle."""
    out = []
    for i, (n, d) in enumerate(hole):
        n = np.array(n)
        own = [(-n, -d)]
        near = sorted((j for j in range(len(hole)) if j != i), key=lambda j: -np.dot(hole[j][0], n))[:15]
        for j in near:
            m, e = hole[j]
            w = np.array(m) / e - n / d
            own.append((w / np.linalg.norm(w), overlap))
        c = corners(own + [b for b in body if np.dot(geo_unit(b[0]), n) > -0.35])
        if len(c) < 4: continue
        span = np.linalg.svd(c - c.mean(0), compute_uv=False)
        if span[2] < 0.004 * abs(d): continue
        out.append(c)
    return out
def pebble(rnd, sides, half, jitter=0.06, R=np.eye(3)):
    """A grain with so many flat sides that is about as large as an egg with these half axes."""
    dirs = fib(sides, rnd.uniform(0, 6))
    o = []
    for n in dirs:
        n = unit(n + np.array([rnd.gauss(0, 0.10) for _ in range(3)]))
        h = np.linalg.norm(np.array(half) * n) * (1 + rnd.uniform(-jitter, jitter))
        o.append((R @ n, h))
    return o
