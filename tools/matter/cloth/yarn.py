"""One thread of the cloth, cut across: its fibres lie aslant round it, each a flat ribbon that twists."""
import math
import numpy as np
from sample import Look, Piece, UM

ROUND = 131.0  # Half as wide as the thread is.
PITCH = 1660.0  # How far along it a fibre comes once round.
FRONT, BACK = -235.0, 330.0
EDGE, HALF = 5.6, 4.9  # How far the two rolled edges of a flat fibre lie from its middle, and how thick they are.
CORE = Look("#a49b8a", rough=0.72, look="spun", wide=1.0e-3)
FIBRES = [Look(one, rough=0.46, look="soft") for one in ("#b9ae9b", "#a89e8c", "#c7bca8", "#98907f")]


def ribbon(piece, middle, facing, twist, start, end, look, steps=11):
    """A flat fibre as its two rolled edges. `middle` and `facing` tell where it runs, and `twist` how far it has turned."""
    along = np.linspace(start, end, steps)
    for side in (-1, 1):
        places = []
        for y in along:
            at, out = middle(y), facing(y)
            ahead = middle(y + 1) - middle(y - 1)
            ahead = ahead / np.linalg.norm(ahead)
            out = out - ahead * (out @ ahead)
            out = out / np.linalg.norm(out)
            across = np.cross(ahead, out)
            angle = twist(y)
            places.append(at + side * EDGE * (math.cos(angle) * across + math.sin(angle) * out))
        piece.thread(places, HALF, look)


def wound_round(radius, wave, phase, wander):
    """A fibre that lies round the thread. It comes nearer to the middle and goes out again."""
    def middle(y):
        angle = 2 * math.pi * y / PITCH + wander * math.sin(2 * math.pi * y / 700 + phase)
        far = radius + wave * math.sin(2 * math.pi * y / 520 + 2 * phase)
        return np.array([far * math.sin(angle), y, far * math.cos(angle)])

    def facing(y):
        at = middle(y)
        return np.array([at[0], 0, at[2]]) / math.hypot(at[0], at[2])

    return middle, facing


def yarn():
    """The pieces, and one of the fibres on top: where it lies, and how far it slants there, in degrees."""
    rng = np.random.default_rng(23)
    chosen, least = None, 1e9
    core = Piece("the thread inside", UM)
    ring = [(math.sin(t), math.cos(t)) for t in np.linspace(0, 2 * math.pi, 28, endpoint=False)]
    core.solid([(100 * a, y, 100 * b) for y in (FRONT, BACK) for a, b in ring], CORE)
    pieces = [core]
    for shell, (radius, count, variants) in enumerate(((121.0, 38, 6), (106.0, 32, 4))):
        turns = list(rng.permutation(count))
        for nth in range(variants):
            phase = rng.uniform(0, 2 * math.pi)
            piece = Piece(f"fibres {['outside', 'further in'][shell]} {nth + 1}", UM)
            middle, facing = wound_round(radius, 5.5 if shell == 0 else 2.0, phase, rng.uniform(0.02, 0.09))
            swing, start = rng.uniform(1.6, 3.4), rng.uniform(0, math.pi)
            ribbon(piece, middle, facing, lambda y: start + swing * math.sin(2 * math.pi * y / 610 + 1.7 * phase), FRONT - rng.uniform(2, 34), BACK - 4, FIBRES[nth % len(FIBRES)])
            for turn in turns[nth::variants]:
                by = 360 * (turn + rng.uniform(-0.22, 0.22)) / count
                # Nobody sees it from below.
                here = math.radians(by)
                if math.cos(here + 2 * math.pi * FRONT / PITCH) < -0.72 and math.cos(here + 2 * math.pi * BACK / PITCH) < -0.72:
                    continue
                piece.place((0, 0, 0), about=(0, 1, 0), by=by if by <= 180 else by - 360)
                if shell == 0:
                    turn_by = np.array([[math.cos(here), 0, math.sin(here)], [0, 1, 0], [-math.sin(here), 0, math.cos(here)]])
                    at, after = turn_by @ middle(20.0), turn_by @ middle(24.0)
                    if at[2] > 0 and abs(at[0]) < least:
                        least = abs(at[0])
                        chosen = at, math.degrees(math.atan2(after[0] - at[0], after[1] - at[1]))
            pieces.append(piece)
    # Some fibres have come loose at one end, or make a bow.
    loose = Piece("loose fibres", UM)
    for nth in range(9):
        angle = rng.uniform(-1.5, 1.5)
        out = np.array([math.sin(angle), 0, math.cos(angle)])
        aside = np.array([math.cos(angle), 0, -math.sin(angle)])
        y0 = rng.uniform(FRONT + 20, BACK - 60)
        long, high, lean = rng.uniform(110, 230), rng.uniform(45, 130), rng.uniform(-120, 120)
        closes = nth % 3 == 0
        path = [118 * out + np.array([0, y0, 0]), (124 + 0.5 * high) * out + 0.3 * lean * aside + np.array([0, y0 + 0.3 * long, 0]), (124 + high) * out + 0.7 * lean * aside + np.array([0, y0 + 0.65 * long, 0])]
        path.append((118 * out + lean * aside * 0.6 + np.array([0, y0 + long, 0])) if closes else (124 + 1.25 * high) * out + lean * aside + np.array([0, y0 + long, 0]))
        path = np.array(path)
        from scipy.interpolate import CubicSpline
        curve = CubicSpline(np.linspace(0, 1, len(path)), path)
        swing = rng.uniform(2.0, 5.0)
        for side in (-1, 1):
            places = []
            for t in np.linspace(0, 1, 9):
                ahead = curve(t, 1)
                ahead = ahead / np.linalg.norm(ahead)
                across = np.cross(ahead, out)
                across = across / max(np.linalg.norm(across), 1e-6)
                up = np.cross(across, ahead)
                places.append(curve(t) + side * EDGE * (math.cos(swing * t) * across + math.sin(swing * t) * up))
            loose.thread(places, HALF * 0.92, FIBRES[(nth + 2) % len(FIBRES)])
    pieces.append(loose)
    return pieces, *chosen
