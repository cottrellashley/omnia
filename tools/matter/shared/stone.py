"""The corners of a broken grain of stone."""
import numpy as np
from scipy.spatial import ConvexHull


def stone(rng, long, wide, high, count=13):
    """The corners of a broken grain."""
    ways = rng.normal(size=(count, 3))
    ways /= np.linalg.norm(ways, axis=1)[:, None]
    corners = ways * np.array([long, wide, high]) * rng.uniform(0.82, 1.1, (count, 1))
    return corners[ConvexHull(corners).vertices]
