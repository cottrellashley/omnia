from base import *
# the bubbles that were round the glass: middle and radius, in hundred-thousandths of a metre
def round_x(x, turn, r, near):
    t = math.radians(turn); D = r + near
    return ((x, D * math.cos(t), D * math.sin(t)), r)
R = 4.4
BALLS = [round_x(2.05, 78, R, 0.52), round_x(1.55, 205, R*1.06, .45), round_x(2.45, 322, R*.9, .38), round_x(-1.75, 22, R*.96, .53), round_x(-2.25, 148, R*.95, .42), round_x(-1.60, 268, R*1.05, .55), ((6.10, 0.45, -0.70), 2.45), ((-6.40, -0.80, 0.50), 2.60)]
BALLS = [(tuple(round(v, 2) for v in c), r) for c, r in BALLS]
def hits(d):
    out = []
    for c, r in BALLS:
        c = np.array(c); b = d @ c; h = b*b - c @ c + r*r
        out.append(b - math.sqrt(h) if h > 0 and b > 0 else 9.0)
    return np.array(out)
LONGEST = 4.2
def reach_at(d): return min(LONGEST, hits(d).min())
def ico(freq):
    p = (1 + 5 ** .5) / 2
    V = [(-1,p,0),(1,p,0),(-1,-p,0),(1,-p,0),(0,-1,p),(0,1,p),(0,-1,-p),(0,1,-p),(p,0,-1),(p,0,1),(-p,0,-1),(-p,0,1)]
    F = [(0,11,5),(0,5,1),(0,1,7),(0,7,10),(0,10,11),(1,5,9),(5,11,4),(11,10,2),(10,7,6),(7,1,8),(3,9,4),(3,4,2),(3,2,6),(3,6,8),(3,8,9),(4,9,5),(2,4,11),(6,2,10),(8,6,7),(9,8,1)]
    V = [unit(v) for v in V]; verts, faces, seen = [], [], {}
    def at(p):
        k = tuple(round(x, 6) for x in p)
        if k not in seen: seen[k] = len(verts); verts.append(np.array(p))
        return seen[k]
    for a, b, c in F:
        g = {}
        for i in range(freq + 1):
            for j in range(freq + 1 - i): g[i, j] = at(unit(V[a] * (freq - i - j) + V[b] * i + V[c] * j))
        for i in range(freq):
            for j in range(freq - i):
                faces.append((g[i, j], g[i+1, j], g[i, j+1]))
                if i + j < freq - 1: faces.append((g[i+1, j], g[i+1, j+1], g[i, j+1]))
    return verts, faces
def mesh(freq=6, stretch=(1.9, 1, 1)):
    V, F = ico(freq)
    V = [unit(v * np.array(stretch)) for v in V]
    size = 0.30 / freq * 6 * 0.55
    def snap(d):
        # onto the ridge between two bubbles, and onto the spike where three meet
        for need in (2, 1):
            e = d.copy(); ok = False
            for _ in range(14):
                h = hits(e); o = np.argsort(h)[:3]
                if need == 2 and h[o[2]] > 8.9: break
                if h[o[1]] > 8.9: break
                f0 = np.array([h[o[1]] - h[o[0]]] + ([h[o[2]] - h[o[0]]] if need == 2 else []))
                if abs(f0).max() < 1e-4: ok = True; break
                a = unit(np.cross(e, [0.3, 0.5, 0.8])); b = np.cross(e, a); J = []
                for t in (a, b):
                    g = hits(unit(e + 1e-4 * t)); J.append([(g[o[1]] - g[o[0]] - f0[0]) / 1e-4] + ([(g[o[2]] - g[o[0]] - f0[1]) / 1e-4] if need == 2 else []))
                step = np.linalg.lstsq(np.array(J).T, -f0, rcond=None)[0]
                n = np.linalg.norm(step)
                if n > 0.12: step *= 0.12 / n
                e = unit(e + step[0] * a + step[1] * b)
            if ok and np.linalg.norm(e - d) < (0.17 if need == 2 else 0.095): return e
        return d
    V = [snap(v) for v in V]
    P = [v * reach_at(v) for v in V]
    return P, F
def tetra(P, F):
    out = []
    for a, b, c in F:
        A, B, C = P[a], P[b], P[c]
        if np.linalg.norm(np.cross(B - A, C - A)) < 2e-3: continue
        n = unit(np.cross(B - A, C - A))
        if abs(n @ A) < 0.02: continue
        m = (A + B + C) / 3
        out.append([A, B, C, m * 0.35 if False else np.zeros(3)])
    return out
