"""fringe.py -> times/fringe.npz: on a map round the north pole (10 km a pixel, distances from the pole are true), from which share of the ice on
a sea beside the great ice is frozen all year.

A great ice that ends in the sea has a belt of shelves, bergs and frozen bays before it. How wide it was is not known. It is a choice of ours: from
nothing while less than a third of the ice lies on the world to 260 km at the coldest."""
import os as _os
WORK = _os.environ['EARTH_WORK'].rstrip('/') + '/'
import sys, numpy as np, cv2
sys.path.insert(0, __file__.rpartition('/')[0] or '.'); sys.path.insert(0, __file__.rpartition('/')[0] or '.')
from globe import ways, places
from snow_ice import H
from frame import R, NEAR_N, at_pole, on_faces
WIDEST = 260.0
land = at_pole({f: np.load(f'{WORK}times/ice-{f}.npy').astype(np.float32) for f in range(5)})
first = np.full((R, R), 1.3, np.float32)
for share in np.arange(.70, .30, -.02):
    # Glaciers of single mountains bring no such belt, so only ice that is 160 km wide counts.
    there = 1 - cv2.morphologyEx((land < share).astype(np.uint8), cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (17, 17))); far = cv2.distanceTransform(there, cv2.DIST_L2, 5) * 10
    wide = WIDEST * np.clip((share - .33) / .30, 0, 1)
    first[far < wide] = share - .02
# Beyond its widest it goes on as evenly, so that floes and bays break its edge up and do not follow a line.
there = 1 - cv2.morphologyEx((land < .70).astype(np.uint8), cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (17, 17))); far = cv2.distanceTransform(there, cv2.DIST_L2, 5) * 10
first = np.where(first > 1, np.minimum(1.3, .69 + (far - WIDEST) * .0014), first).astype(np.float32); first = cv2.GaussianBlur(first, (0, 0), 3)
np.savez((WORK + 'times/fringe.npz'), first=first, land=land); print('frozen before the ice at the coldest, million km2', ((first < .69) & (land > .70)).sum() * 1e-4)
cv2.imwrite((WORK + 'times/look/fringe.png'), np.clip(255 * np.dstack([first, land, land]), 0, 255).astype(np.uint8))
