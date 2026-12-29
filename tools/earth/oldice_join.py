"""Makes the faces say the same where they meet: near a border each takes a part of its neighbour, half of it on the border itself."""
import os as _os
WORK = _os.environ['EARTH_WORK'].rstrip('/') + '/'
import sys, numpy as np, cv2
sys.path.insert(0, __file__.rpartition('/')[0] or '.'); cv2.setNumThreads(2)
from globe import FACES, N, M, S, ways
H, W = S // 2, 22.; at = np.arange(H) * 2 + 1.0; v = [np.load(f'{WORK}times/ice-{k}.npy').astype(np.float32) for k in range(6)]; most = 0
def weight(x, y): i = np.minimum(np.minimum(x, y), np.minimum(H - 1 - x, H - 1 - y)) - (M / 2 - .5); t = np.clip((i + W) / (2 * W), 0, 1); return (t * t * (3 - 2 * t)).astype(np.float32)
for a in range(6):
    d = ways(a, at, at).astype(np.float32); X, Y = np.meshgrid(np.arange(H, dtype=np.float32), np.arange(H, dtype=np.float32)); w = weight(X, Y); total, sum_ = v[a] * w, w
    for b in range(6):
        if b == a: continue
        m, r, u = (np.array(q, np.float32) for q in FACES[b]); z = d @ m; ok = z > .3; x = ((np.arctan2(d @ r, z) / (np.pi / 2) + .5) * N + M) / 2 - .5; y = ((.5 - np.arctan2(d @ u, z) / (np.pi / 2)) * N + M) / 2 - .5
        k = np.where(ok, weight(x, y), 0); 
        if not (k > 0).any(): continue
        total += k * cv2.remap(v[b], np.where(ok, x, -9).astype(np.float32), np.where(ok, y, -9).astype(np.float32), cv2.INTER_LINEAR); sum_ = sum_ + k
    out = np.where(sum_ > 1e-4, total / np.maximum(sum_, 1e-4), v[a]); most = max(most, float(np.abs(out - v[a]).max())); np.save(f'{WORK}times/ice-{a}.npy', np.clip(out, 0, 1.3).astype(np.float16))
print('most that a pixel moved', round(most, 3))
