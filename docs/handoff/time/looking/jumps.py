# jumps.py <folder> [how many to tell] : where a film of time changes far more from one picture to the next than round it
import sys, numpy as np
from pathlib import Path
from PIL import Image
folder = Path(sys.argv[1]); many = int(sys.argv[2]) if len(sys.argv) > 2 else 12
rows = [line.split() for line in (folder / 'list.txt').read_text().splitlines()]
frames = [np.asarray(Image.open(folder / f'{int(r[0]):05d}.png').convert('RGB'), dtype=np.int16) for r in rows]
d = np.array([np.abs(b - a).mean() for a, b in zip(frames, frames[1:])])
w = np.array([np.percentile(np.abs(b - a).max(axis=2), 99) for a, b in zip(frames, frames[1:])])
near = np.array([np.median(np.r_[d[max(0, i - 6):i], d[i + 1:i + 7]]) for i in range(len(d))])
score = d / (near + 0.15)
order = np.argsort(-score)[:many]
print(f'{len(frames)} pictures; a usual change is {np.median(d):.2f} of 255, the largest {d.max():.2f}')
for i in sorted(order):
    print(f'  {float(rows[i][1]):7.1f} s  year {float(rows[i][4]):>18,.0f} to {float(rows[i+1][4]):>18,.0f}  change {d[i]:6.2f}, round it {near[i]:5.2f}, {score[i]:5.1f} times, strongest {w[i]:4.0f}  pictures {rows[i][0]}, {rows[i+1][0]}')
