"""Writes the upper half of the way into the sea: a block of it, a copepod, a drop, and a diatom."""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
# They speak of each other's names, so all of them are read as one program.
for f in ('diatom', 'more', 'block', 'told'): exec(open(f'{HERE}/{f}.py').read())
docs = [globals()[one]() for one in ('material', 'block', 'swarm', 'drop', 'diatom', 'sources')]
open(sys.argv[1], 'w').write('\n---\n'.join(docs))
