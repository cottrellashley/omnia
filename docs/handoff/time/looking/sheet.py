import sys
from PIL import Image
out,*names=sys.argv[1:]
import os
W,H=(int(x) for x in os.environ.get('CELL','640x360').split('x'))
rows=(len(names)+1)//2
C=int(os.environ.get('COLS','2')); rows=(len(names)+C-1)//C
sheet=Image.new('RGB',(W*C,H*rows))
for i,n in enumerate(names):
    im=Image.open(f'/home/user/scratch/shots/{n}.png').convert('RGB').resize((W,H),Image.LANCZOS)
    sheet.paste(im,((i%C)*W,(i//C)*H))
sheet.save(out)
