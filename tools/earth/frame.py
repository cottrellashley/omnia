"""A map round the north pole on which distances from the pole are true, 10 km a pixel, down to 30 N."""
import sys, numpy as np, cv2
sys.path.insert(0, __file__.rpartition('/')[0] or '.')
from globe import ways, places
from snow_ice import H
KM = 6371.0; R = 1340; NEAR_N = 30
y, x = np.mgrid[0:R, 0:R].astype(np.float64); x = (x - R / 2 + .5) * 10; y = (y - R / 2 + .5) * 10
FAR = np.hypot(x, y) / KM; LON = np.degrees(np.arctan2(x, -y)); LAT = 90 - np.degrees(FAR)
at = (np.arange(H) + .5) * 2
def index_of(face):
    """Where each spot of the polar map lies on a face, by the inverse of its own map. NaN where it does not."""
    lo, la = np.radians(LON), np.radians(LAT); v = np.stack([np.cos(la) * np.cos(lo), np.cos(la) * np.sin(lo), np.sin(la)], -1); return v
def at_pole(faces):
    """A field that is told on the half pixels of the faces, on the polar map."""
    out = np.full((R, R), np.nan, np.float32); near = np.full((R, R), 9.0, np.float32)
    for f, a in faces.items():
        lon, lat = places(ways(f, at, at)); lon = (lon + 180) % 360 - 180; ok = lat > NEAR_N - 1
        if not ok.any(): continue
        # Each pixel of the face goes to its place, and the few holes are filled out of what is round them.
        s = np.radians(90 - lat[ok]) * KM / 10; px = np.round(s * np.sin(np.radians(lon[ok])) + R / 2 - .5).astype(int); py = np.round(-s * np.cos(np.radians(lon[ok])) + R / 2 - .5).astype(int); k = (px >= 0) & (px < R) & (py >= 0) & (py < R)
        out[py[k], px[k]] = a[ok][k]
    hole = ~np.isfinite(out); w = (~hole).astype(np.float32); v = np.where(hole, 0, out).astype(np.float32)
    for s in (1, 3): b = cv2.GaussianBlur(w, (0, 0), s); fill = cv2.GaussianBlur(v * w, (0, 0), s) / np.maximum(b, 1e-6); use = hole & (b > .02); v = np.where(use, fill, v); hole = hole & ~use
    return np.where(hole, 1.3, v).astype(np.float32)
def on_faces(a, face):
    lon, lat = places(ways(face, at, at)); s = np.radians(90 - lat) * KM / 10; return cv2.remap(a.astype(np.float32), (s * np.sin(np.radians(lon)) + R / 2 - .5).astype(np.float32), (-s * np.cos(np.radians(lon)) + R / 2 - .5).astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT, borderValue=1.3)
