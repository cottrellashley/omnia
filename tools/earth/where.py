"""Column and row of a place in the level-4 colour PNG: where.py <lat> <lon> [...]"""
import sys, numpy as np
sys.path.insert(0, __file__.rpartition('/')[0] or '.')
from globe import FACES
def where(lat, lon):
    la, lo = np.radians(lat), np.radians(lon); d = None; best = None
    from globe import ways, places
    for f in range(6):
        # look it up in a coarse grid, then finer round the best
        r0, c0, step = 2048.0, 2048.0, 512.0
        for _ in range(12):
            rows = r0 + np.arange(-6, 7) * step; cols = c0 + np.arange(-6, 7) * step
            lon_, lat_ = places(ways(f, rows + 64, cols + 64)); x = np.cos(np.radians(lat_)) * np.cos(np.radians(lon_)); y = np.cos(np.radians(lat_)) * np.sin(np.radians(lon_)); z = np.sin(np.radians(lat_))
            dot = x * np.cos(la) * np.cos(lo) + y * np.cos(la) * np.sin(lo) + z * np.sin(la); i, j = np.unravel_index(dot.argmax(), dot.shape); r0, c0 = rows[i], cols[j]; step /= 2
        if best is None or dot.max() > best[0] + 1e-9:
            if -8 <= r0 < 4104 and -8 <= c0 < 4104: best = (dot.max(), f, int(c0) + 4, int(r0) + 4)
    return best[1:]
if __name__ == '__main__':
    a = [float(v) for v in sys.argv[1:]]
    for la, lo in zip(a[::2], a[1::2]): print(la, lo, where(la, lo))
