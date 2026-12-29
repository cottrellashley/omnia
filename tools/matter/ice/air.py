from base import *
MM = 1e-3
A = unit([0, -1, 1])
CHAMFER = 2.15
def made():
    X, Y, Z = 4.7, 3.4, 3.4
    M = np.array([0, 0.95, -0.95])
    planes = [([1,0,0],X), ([-1,0,0],X), ([0,1,0],Y), ([0,-1,0],Y), ([0,0,1],Z), ([0,0,-1],Z)]
    r = random.Random(4)
    def edge(w, off):
        c = [np.sign(w[0])*X, np.sign(w[1])*Y, np.sign(w[2])*Z]
        planes.append((w, float(np.dot(w, c)) - off * np.linalg.norm(w)))
    for sx in (1,-1):
        for sy in (1,-1): edge([sx, sy*r.uniform(.85,1.2), 0], r.uniform(.06,.13))
        for sz in (1,-1): edge([sx, 0, sz*r.uniform(.85,1.2)], r.uniform(.06,.13))
    for sy, sz in ((1,1), (1,-1), (-1,-1)): edge([0, sy, sz*r.uniform(.85,1.2)], r.uniform(.06,.12))
    planes.append((A, CHAMFER - float(A @ M)))
    def cut(w, through): planes.append((w, float(np.dot(w, through))))
    cut([0.74,-0.60,-0.30], [X, -1.5, -2.0])
    pts = (np.array(hull(planes)) + M) * MM
    print('air: planes', len(planes), 'corners', len(pts), 'reach', np.linalg.norm(pts, axis=1).max())
    return [piece('a piece of clear ice', [solid(pts, skin('#f2fbff', 0.08, look='bubbly', wide=MM))])]
PIN = A * (CHAMFER - 0.20) * MM
