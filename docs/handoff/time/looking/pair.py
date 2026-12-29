# python -I pair.py <folder> <out.png> <n,n,n...> : pictures of a film side by side, with their numbers and years
import sys
from PIL import Image, ImageDraw
folder, out, which = sys.argv[1:4]
rows = {int(l.split()[0]): l.split() for l in open(f'{folder}/list.txt')}
ns = [int(n) for n in which.split(',')]
cols = int(sys.argv[4]) if len(sys.argv) > 4 else 6
ims = [Image.open(f'{folder}/{n:05d}.png').convert('RGB') for n in ns]
w, h = ims[0].size
sheet = Image.new('RGB', (cols * w, ((len(ns) + cols - 1) // cols) * (h + 14)), 'black')
d = ImageDraw.Draw(sheet)
for i, (n, im) in enumerate(zip(ns, ims)):
    x, y = (i % cols) * w, (i // cols) * (h + 14)
    sheet.paste(im, (x, y + 14)); d.text((x + 2, y + 2), f'{n}  {rows[n][1]} s  {float(rows[n][4]):,.0f}', fill='white')
sheet.save(out)
