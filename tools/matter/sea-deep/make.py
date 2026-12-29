from common import *
import textwrap
import shell, pore, virus, salt, told
docs = []
PIN_SHELL = [(shell.SHIFT[k] + (1.25 if k == 2 else 0) - pore.AT[k]) * 1e-6 for k in range(3)]
PIN_VIRUS = [c * 1e-9 for c in (virus.RIGHT * -0.74 + virus.UP * 0.06 + virus.TOWARD * 0.67) * 41]
def step(key, reach, medium, pieces, words, nxt, beat=None):
    note = '\n\n'.join(textwrap.fill(' '.join(p.split()), 116) for p in told.NOTES[key].replace('FOUND', told.FOUND).split('\n\n'))
    docs.append(spec('block:matter/sea/' + key, told.NAMES[key], note, reach, medium, pieces, words, told.EVIDENCE[key], nxt=nxt, beat=beat))
told.FOUND = salt.found()
step('shell', 7e-6, ('#0b2a33', '#4f9aa0', 2.4e-5), shell.pieces(), told.words('shell'), ('block:matter/sea/pore', PIN_SHELL))
step('pore', 8.7e-7, ('#0a2436', '#3f86a4', 2.6e-6), pore.pieces(), told.words('pore'), ('block:matter/sea/virus', [0, 0, 0]))
step('virus', 5.5e-8, ('#07203a', '#2f72a8', 1.7e-7), virus.full(), told.words('virus'), ('block:matter/sea/salt', PIN_VIRUS))
step('salt', 2.5e-9, ('#04182e', '#24669c', 5e-9), salt.pieces(True), told.words('salt'), ('block:matter/water/molecule', salt.PIN), beat=1e-12)
if '-t' in sys.argv: docs.append(spec('block:matter/sea/salt-b', 'x', 'x', 2.5e-9, ('#04182e', '#24669c', 5e-9), salt.pieces(False), [], told.EVIDENCE['salt']))
docs[0] = told.HEAD + docs[0]
open(OUT, 'w').write('---\n'.join(docs + told.sources()))
print(os.path.getsize(OUT))
