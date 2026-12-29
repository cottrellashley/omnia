import sys, os, textwrap
import zircon, track, scar, cage, atom
from sources import SOURCES
OUT = sys.argv[1]
made = [zircon.make(), track.make(), scar.make(), cage.make(), atom.uranium(), atom.core(), atom.nucleus()]
head = '''# The way on into bare rock: from the oldest sort of crystal of the Earth to an atom in it that falls apart, and so tells its
# age.
#
# Every number that comes from a source is named with that source at the end of each sample. What was arranged by eye is told in the
# comment of each. The recipe was written by a program.
'''


def wrapped(text):
    # Lays each paragraph of the comments out anew, so that no line is too long.
    out, words = [], []

    def lay():
        if words:
            out.extend(textwrap.wrap(' '.join(words), 132, initial_indent='# ', subsequent_indent='# ', break_long_words=False, break_on_hyphens=False))
            words.clear()

    for line in text.split('\n'):
        if line.startswith('# ') and line.strip() != '#':
            words.extend(line[2:].split())
        else:
            lay()
            out.append(line.rstrip())
    lay()
    return '\n'.join(out)


open(OUT, 'w').write(wrapped(head + '\n' + '\n---\n'.join(m.strip('\n') + '\n' for m in made) + '\n---\n' + SOURCES))
print(os.path.getsize(OUT))
