"""R of `times`: under which height of the lamp snow lies on land, and ice on water, on the half pixels of level 4.

Out of ERA5 (climate/year.npz) and the heights of the pixels. Gives c, clipped to -1 .. 1, as float32 of 2112 by 2112."""
import os as _os
WORK = _os.environ['EARTH_WORK'].rstrip('/') + '/'
import sys, numpy as np, cv2
sys.path.insert(0, __file__.rpartition('/')[0] or '.')
from globe import MADE, S, M, N, ways, places
cv2.setNumThreads(1)
H = S // 2; TOP = 0.3978; COOLS = 6.0            # K for each kilometre
def half(a): return cv2.resize(a.astype(np.float32), (H, H), interpolation=cv2.INTER_AREA)
def spread_on(a, there, scales=(1, 2.5, 6, 16, 40)):
    """Values go on evenly to where none are, on a map that closes from the right to the left."""
    pad = 200; wrap = lambda q: np.concatenate([q[:, -pad:], q, q[:, :pad]], 1).astype(np.float32); a, w = wrap(a), wrap(there.astype(np.float32)); out, rest = a * (w > .5), (w <= .5).astype(np.float32)
    for s in scales:
        k = cv2.GaussianBlur(w, (0, 0), s); v = cv2.GaussianBlur(a * w, (0, 0), s) / np.maximum(k, 1e-6); t = rest * np.clip(k * 8, 0, 1); out += t * v; rest -= t
    return (out + rest * float((a * w).sum() / w.sum()))[:, pad:-pad]
def step(a, lo, hi): t = np.clip((a - lo) / (hi - lo), 0, 1); return t * t * (3 - 2 * t)
# The Gaussian that has these shares of it below: how a share of white is turned into a distance from the edge.
_x = np.linspace(-3.6, 3.6, 721); _below = np.cumsum(np.exp(-_x * _x / 2)); _below /= _below[-1]
def by_share(w): return np.interp(w, _below, _x).astype(np.float32)
def by_days(days, warm, swing, melts, ragged):
    """c out of the days a year. Snow lies while the lamp's height s is under c, and the shader breaks that edge up by about `ragged`.
    So where there are few days, c says how much of the ground is white in the middle of winter: all of it with 60 days a year, a
    third with 20. Where it lies nearly all year it says the same of what goes in summer. Beyond both it goes on by the warmth."""
    swing = np.maximum(swing, 3.0); days = np.clip(days, 0, 365); own = -TOP * np.cos(np.pi * days / 365); by_warmth = TOP * (melts - warm) / swing; far = 4.0 * ragged
    few = -TOP + ragged * by_share(np.clip(days / 60, .0014, .9986)); few = np.where(days < 3, few + (np.minimum(by_warmth, -TOP - far) - few) * (1 - step(days, 0, 3)), few)
    most = TOP - ragged * by_share(np.clip((365 - days) / 60, .0014, .9986)); most = np.where(days > 362, most + (np.maximum(by_warmth, TOP + far) - most) * step(days, 362, 365), most)
    a, b = step(days, 30, 75), step(days, 290, 335); return np.where(days < 182, few * (1 - a) + own * a, own * (1 - b) + most * b).astype(np.float32)
LAND, WATER = .019, .029     # how far the shader's own noise breaks the edge up on land and on water, as a spread
_held = {}; OFFSET = (WORK + 'climate/offset.npz')
def climate():
    if not _held:
        d = np.load((WORK + 'climate/year.npz')); land = d['sea'] < .5; warm, swing, high = d['warm'], d['swing'], d['high']
        # The record has no snow at all on islands that are smaller than its own pixels. In the cold north and south that is a gap and no fact.
        land &= ~((d['snow'] < 60) & (warm < -5) & (np.abs(90 - .25 * np.arange(721))[:, None] > 55))
        c = by_days(d['snow'], warm, swing, 0.0, LAND); _held.update(land=spread_on(c, land), swing=spread_on(np.maximum(swing, 3), land), high=spread_on(high, land),
            warm=spread_on(warm, land), sea=spread_on(by_days(d['frozen'], warm, swing, -4.0, WATER), ~land))
    return _held
def on(a, lon, lat):
    a = np.concatenate([a[:, -2:], a, a[:, :2]], 1); return cv2.remap(a.astype(np.float32), ((lon % 360) * 4 + 2).astype(np.float32), ((90 - lat) * 4).astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
def runs_on(a, there, scales):
    """Values go on from where they are told to where they are not, and further out by `rest`, a share of what is still open."""
    out, rest, w = a * there, 1 - there, there.astype(np.float32)
    for s in scales:
        k = cv2.GaussianBlur(w, (0, 0), s); part = rest * np.clip(k * 6, 0, 1); out = out + part * cv2.GaussianBlur((a * w).astype(np.float32), (0, 0), s) / np.maximum(k, 1e-4); rest = rest - part
    return out.astype(np.float32), rest.astype(np.float32)
def snow_and_ice(face, shore, high, lake, ice=0.0):
    """All in half pixels: `shore` in pixels of level 4, more than 0 on land. Gives c of land and c of water, each going on over the shore."""
    at = (np.arange(H) + .5) * 2; lon, lat = places(ways(face, at, at)); q = {k: on(v, lon, lat) for k, v in climate().items()}
    lapse = TOP * COOLS / 1000 / np.maximum(q['swing'], 3)
    # The heights of water are those of its floor. So the land round a lake says how high that lies.
    told, rest = runs_on(np.maximum(high, 0), ((shore > 1) & (lake < .05)).astype(np.float32), (1, 3, 10)); high = told + rest * np.maximum(q['high'], 0)
    land = q['land'] + lapse * (high - q['high'])
    if OFFSET:
        # In high and dry mountains the record has too much snow in every year. On the plains one winter says little, and there the record counts.
        o = np.load(OFFSET)['offset']; o = np.concatenate([o[:, -2:], o, o[:, :2]], 1).astype(np.float32); trust = .3 + .7 * np.clip((q['high'] - 700) / 1100, 0, 1)
        land = land + trust * cv2.remap(o, (lon + 180 - .5 + 2).astype(np.float32), (90 - lat - .5).astype(np.float32), cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
    land = np.where(ice > 0, np.maximum(land, np.minimum(land, TOP) + np.clip(ice * 2 - .6, 0, 1) * np.maximum(TOP + .12 - np.minimum(land, TOP), 0)), land)
    # Water on land freezes by the warmth round it, later than snow comes to lie.
    lakes = TOP * (-4 - (q['warm'] - COOLS / 1000 * (high - q['high']))) / np.maximum(q['swing'], 3)
    return np.clip(land, -1, 1), np.clip(q['sea'] * (1 - lake) + lakes * lake, -1, 1)
