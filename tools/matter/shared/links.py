"""What the last steps of skin and leather share: the colours of the clouds, and who is nearest to the eye."""
import numpy as np

GROUPS = {
    "C": ("carbons", ("#ffe3b0", "#e0a94e"), 0.62),
    "N": ("nitrogens", ("#d9c8ff", "#8f6fe8"), 0.75),
    "O": ("oxygens", ("#a8caff", "#3f86ea"), 0.8),
    "H": ("hydrogens", ("#c4d6dc",), 0.55),
}


def upon(places):
    """The one that lies nearest to whoever comes down to it."""
    return max(places, key=lambda at: at @ np.array([0, -0.6, 0.8]))
