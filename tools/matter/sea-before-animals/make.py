"""Writes the way into the sea of the time before there were animals: a block of it with a mat that came loose, a scrap of
that mat, and a short piece of one thread. From there it goes on into the bacterium that lives in a pond.
"""
import math, os, random, sys
HERE = os.path.dirname(os.path.abspath(__file__))
SEA = os.path.join(HERE, '..', 'sea-water')
sys.path.insert(0, SEA)
# The sea of today has the same water, waves and ways to look at things.
for f in ('diatom', 'more'): exec(open(os.path.join(SEA, f'{f}.py')).read())
for f in ('block', 'scrap', 'thread', 'told'): exec(open(os.path.join(HERE, f'{f}.py')).read())
open(sys.argv[1], 'w').write('\n---\n'.join(one() for one in (early_block, scrap, piece_of_thread, told)))
