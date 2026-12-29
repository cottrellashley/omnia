"""Writes the steps from the glow of the young universe down into what it is made of, as recipes.

python3 make.py <out.yaml>
Every number that is a fact is given here once, with how it was worked out.
"""
import math, random, sys

C2 = 197.327            # MeV fm
def photons(mev): return 0.2436 * (mev / C2) ** 3 * 1e45           # in a cubic metre
def apart(n): return n ** (-1 / 3)

def e(x, digits=3):
    """A number as the recipes write it."""
    if x == 0: return '0'
    s = f'{x:.{digits}e}'
    m, p = s.split('e')
    m = m.rstrip('0').rstrip('.') if '.' in m else m
    return f'{m}e{int(p)}'
def at(p, digits=2): return '[' + ', '.join(e(x, digits) for x in p) + ']'

class Text:
    def __init__(self): self.lines = []
    def __call__(self, *lines): self.lines += lines
    def text(self): return '\n'.join(self.lines) + '\n'

def dots(colour, glow, count, pixels, seed, within=None, shell=None, place=None, pad='      '):
    where = f'within: {e(within)}' if within is not None else f'shell: {{ radius: {e(shell[0])}, number: {shell[1]} }}'
    there = f'at: {at(place)}, ' if place else ''
    one = f'{pad}- {{ dots: {{ count: {count}, {there}{where}, pixels: {pixels}, seed: {seed} }}, wash: "{colour}", glow: {glow} }}'
    if len(one) <= 112: return [one]
    return [f'{pad}- {{',
            f'{pad}    dots: {{ count: {count}, {there}{where}, pixels: {pixels}, seed: {seed} }},',
            f'{pad}    wash: "{colour}",', f'{pad}    glow: {glow},', f'{pad}  }}']

def crowd(count, box, near, free, within, seed, pad='      '):
    bits = [f'count: {count}', f'box: {at([box] * 3)}', f'apart: {e(near)}']
    if free: bits.append(f'free: {e(free)}')
    bits += [f'within: {e(within)}', f'seed: {seed}']
    one = f'{pad}- crowd: {{ ' + ', '.join(bits) + ' }'
    if len(one) <= 112: return [one]
    return [f'{pad}- crowd:', f'{pad}    {{'] + [f'{pad}      {b},' for b in bits] + [f'{pad}    }}']

def coil(long, aside, turns):
    """A short train of waves that goes round as it goes along: widest in its middle, and nothing at both ends."""
    steps = round(10 * turns)
    out = []
    for i in range(steps + 1):
        x = i / steps
        env = math.sin(math.pi * x) ** 1.2 if 0 < x < 1 else 0
        turn = math.tau * turns * (x - 0.5)
        out.append(((x - 0.5) * long, aside * env * math.cos(turn), aside * env * math.sin(turn)))
    return out

def thread(points, radius, colour, glow, rough=0.7, end=None, pad='      '):
    out = [f'{pad}- thread:', f'{pad}    through:', f'{pad}      [']
    out += [f'{pad}        {at(p, 3)},' for p in points]
    out += [f'{pad}      ]', f'{pad}    radius: {e(radius)}']
    if end: out.append(f'{pad}    end: {e(end)}')
    out += [f'{pad}  wash: "{colour}"', f'{pad}  rough: {rough}', f'{pad}  glow: {glow}', f'{pad}  look: luminous']
    return out

def piece(t, name, forms, copies=None, moves=None, way=False):
    t(f'  - name: {name}', '    made of:')
    for f in forms: t(*f)
    if copies: t('    copies:', *copies)
    if moves: t(f'    moves: {{ {moves} }}')
    if way: t('    in the way: makes way')

def word(t, name, p, widest=None, narrowest=None):
    t('  - {', f'      names: [{{ name: "{name}", language: en }}],', f'      at: {at(p)},')
    if widest: t(f'      widest: {e(widest)},')
    if narrowest: t(f'      narrowest: {e(narrowest)},')
    t('    }')

def head(t, about, id, name, reach, dark, light, sight, next=None, next_at=None, beat=None, diagram=False):
    t(*[f'# {line}' for line in about])
    t(f'specimen: {id}', f'names: [{{ name: "{name}", language: en }}]')
    if diagram: t('shows: diagram')
    t(f'reach: {e(reach)}')
    if next: t(f'next: {{ specimen: {next}' + (f', at: {at(next_at)}' if next_at else '') + ' }')
    t(f'medium: {{ dark: "{dark}", light: "{light}"' + (f', sight: {e(sight)}' if sight else '') + ' }')
    if beat: t(f'one beat: {e(beat, 1)}')
    t('pieces:')

S = 'block:matter/space/'
SHARED = 'block:matter/shared/'
AMBER, AMBER_CORE = '#ff8f3f', '#ffe9cd'
BLUE, BLUE_CORE = '#5c8bff', '#e2ebff'
ROSE, ROSE_CORE = '#ff6f9c', '#ffe3ec'
VIOLET, VIOLET_CORE = '#b77bff', '#f1e6ff'

def star(core, halo, tiny, seed, size=5.5, wide=40, n=20, bright=0.17, soft=0.014):
    """A point of light, far smaller than it is drawn: a bright middle and a halo."""
    return [dots(core, bright, n, size, seed, within=tiny), dots(halo, soft, n, wide, seed + 1, within=tiny)]

def quarks(out):
    t = Text()
    R = 2e-15
    box = 3.4e-15
    per = 2.5e45 * box ** 3                      # 2.5 for each cubic femtometre
    head(t, [
        'What everything was made of in the first 20 microseconds: a soup of free quarks, and of gluons that carry the strong',
        'force between them. It was too hot for a proton to hold together.',
        'There were about 2.5 of them in a cubic femtometre when the soup was about to end, at two million million degrees. So',
        'they lie 0.7 fm apart, closer than the quarks in a proton. Earlier they lay closer still. In three there is more than',
        'one quark or antiquark for every gluon. That such a soup flows like a liquid is measured, for it is made again when',
        'heavy nuclei meet at almost the speed of light. How the threads and clouds look is a picture, and no measurement.',
        'One beat stands for the time in which light crosses a proton twelve times.',
    ], S + 'quarks', 'A soup of quarks and gluons', R, '#080512', '#22102c', 2.5e-15, SHARED + 'quark', None, 7e-23)
    for i, (colour, glow, size, n) in enumerate([
        ('#c8581c', 0.10, 6.2e-16, 7), ('#8a2f5e', 0.11, 7.4e-16, 7), ('#3d4fa8', 0.12, 7.8e-16, 8), ('#6a35a0', 0.10, 5.6e-16, 6)]):
        piece(t, f'clouds of force {i + 1}',
              [[f'      - {{ ball: {{ radius: {e(size)} }}, wash: "{colour}", rough: 1, clear: 0.999, glow: {glow}, look: luminous }}']],
              crowd(n, box, 5e-16, 0, R, 11 + i), 'stray: 2.0e-16, swell: 0.14, rock: { by: 45 }', True)
    for i, (colour, turns, long, n) in enumerate([
        ('#ffb978', 4, 5.2e-16, 13), ('#d88a4c', 5, 6.4e-16, 12), ('#e07aa0', 3.5, 4.6e-16, 12)]):
        piece(t, f'gluons {i + 1}', [thread(coil(long, 4.6e-17, turns), 4.6e-18, colour, 0.7, end=1.5e-18)],
              crowd(n, box, 3e-16, 2.6e-16, R, 21 + i), 'stray: 2.6e-16, rock: { by: 60 }', True)
    for i, (name, core, halo, n) in enumerate([
        ('up quarks', AMBER_CORE, AMBER, 18), ('down quarks', BLUE_CORE, BLUE, 18), ('strange quarks', VIOLET_CORE, VIOLET, 14)]):
        piece(t, f'{name} and their antiquarks', star(core, halo, 1e-19, 31 + 2 * i),
              crowd(n, box, 3.2e-16, 3.4e-16, R, 31 + i), 'stray: 2.6e-16')
    piece(t, 'the quark in the middle', star(AMBER_CORE, AMBER, 1e-19, 41, 6, 46, 36, 0.15))
    for i, (name, colour, near, n) in enumerate([
        ('finer gluons close to it', '#ffc48c', 2.6e-16, 10), ('the finest gluons close to it', '#ffd2a4', 7e-17, 8)]):
        piece(t, name, [thread(coil(0.62 * near, 0.055 * near, 4), 0.0045 * near, colour, 0.9, end=0.0015 * near)],
              crowd(n, 1.7 * near, 0.3 * near, 0.35 * near, near, 71 + i), f'stray: {e(0.22 * near, 1)}, rock: {{ by: 60 }}', True)
    piece(t, 'pairs that come and go close to it',
          [dots('#ffd9b0', 0.34, n, 1.2, 51 + i, shell=(r, 1)) for i, (r, n) in enumerate(
              [(2e-16, 1700), (7e-17, 1900), (2.4e-17, 1900), (8e-18, 1600)])])
    piece(t, 'pairs that come and go everywhere',
          [dots('#ffbe86', 0.34, 9000, 1.2, 61, shell=(1.35e-15, 1)), dots('#b9a6ff', 0.34, 9000, 1.2, 62, shell=(1.5e-15, 1))])
    piece(t, 'a haze that thins out', [dots('#5a3aa8', 0.0065, 200, 100, 63, shell=(1.2e-15, 1)), dots('#a8482a', 0.005, 160, 100, 64, shell=(1.2e-15, 1))])
    t('words:')
    word(t, 'A quark', [0, 0, 1.1e-17], 4.5e-15, 2e-16)
    t('evidence:',
      '  - { source: block:matter/source/end-of-the-quark-soup, sure: worked out, facts: [reach, pieces] }',
      '  - { source: block:matter/source/quark-soup, sure: example }')
    out.append(t.text())

def gas(out, id, name, about, R, next, colours, mix, density, light, sight, beat, middle, words, haze, source, stray=0.34, near=0.45, sizes=1.0):
    """Particles far apart in a haze of light. `mix` gives each kind its share, and its look."""
    t = Text()
    d = apart(density)
    box = 2 * R
    own = 100 * len(out)
    dark, lit = colours
    head(t, about, id, name, R, dark, lit, sight, next, None, beat)
    for i, (kind, dense, core, halo, size, wide) in enumerate(mix):
        count = max(1, round(dense * box ** 3))
        piece(t, kind, star(core, halo, d * 1e-3, 31 + 2 * i, size * sizes, wide * sizes, 14, 0.18, 0.015),
              crowd(count, box, near * d, 0.7 * d, R, own + 31 + i), f'stray: {e(stray * d, 1)}')
    core, halo = middle
    piece(t, 'the one in the middle', star(core, halo, d * 1e-3, 51, 6, 46, 24, 0.17))
    piece(t, 'light everywhere', [dots(light, 0.3, 12000, 1.2, 61, shell=(0.8 * R, 1)), dots(haze, 0.0075, 320, 110, 62, shell=(0.6 * R, 1))])
    if words:
        t('words:')
        for text, p, widest, narrowest in words: word(t, text, p, widest, narrowest)
    t('evidence:', *[f'  - {{ source: {s}, sure: {sure}{", facts: [" + facts + "]" if facts else ""} }}' for s, sure, facts in source])
    out.append(t.text())

def light(out, id, name, about, R, next, colours, density, wave, washes, extra, sight, beat, middle, words, source, glow=0.3, sizes=(0.36, 0.28, 0.44)):
    """The grains of light one by one. None of them is anywhere more exactly than its wave is long, so each is a blur."""
    t = Text()
    d = apart(density)
    box = 2 * R
    own = 100 * len(out)
    dark, lit = colours
    head(t, about, id, name, R, dark, lit, sight, next, None, beat)
    for i, wash in enumerate(washes):
        n = max(1, round(density * box ** 3 / len(washes)))
        size = wave * sizes[i % 3]
        piece(t, f'grains of light {i + 1}',
              [[f'      - {{ ball: {{ radius: {e(size)} }}, wash: "{wash}", rough: 0, clear: 0.999, glow: {glow}, look: luminous }}']],
              crowd(n, box, 0.35 * d, 0.0, R, own + 21 + i), f'stray: {e(0.5 * d, 1)}, swell: 0.12', True)
    for i, (kind, per, core, halo, size, wide) in enumerate(extra):
        n = max(1, round(per * density * box ** 3))
        piece(t, kind, star(core, halo, d * 1e-3, 31 + 2 * i, size, wide, 14, 0.18, 0.015),
              crowd(n, box, 0.35 * d, 0.5 * d, R, own + 31 + i), f'stray: {e(0.6 * d, 1)}')
    core, halo = middle
    piece(t, 'the one in the middle', star(core, halo, R * 1e-6, 51, 6, 46, 24, 0.17))
    piece(t, 'its light in the haze', [dots(halo, 0.3, n, 1.2, 52 + i, shell=(R * f, 1)) for i, (f, n) in enumerate([(0.16, 2600), (0.045, 2000), (0.013, 1500)])])
    piece(t, 'finer light everywhere', [dots(washes[0], 0.26, 7000, 1.2, 61, shell=(0.8 * R, 1))])
    if words:
        t('words:')
        for text, p, widest, narrowest in words: word(t, text, p, widest, narrowest)
    t('evidence:', *[f'  - {{ source: {s}, sure: {sure}{", facts: [" + facts + "]" if facts else ""} }}' for s, sure, facts in source])
    out.append(t.text())

def helium(out):
    t = Text()
    R = 8e-15
    head(t, [
        'The nucleus of helium: two protons (amber) and two neutrons (blue). It holds together more firmly than any other small',
        'nucleus. They are no hard balls. Each thins out from its middle, reaches into its neighbours, and is always on the move.',
        'The spread of the whole is true: 1.68 fm, as measured. So is the spread of each proton, 0.84 fm, and the neutrons are',
        'drawn alike. Where each one stands is arranged by eye, and the colours are made up, as in the nucleus of oxygen.',
    ], S + 'helium', 'A nucleus of helium', R, '#020208', '#100d1e', 1.2e-14, SHARED + 'proton', CORNERS[0])
    def one(core, rim, spark, seed):
        return [[f'      - {{ ball: {{ radius: 8.5e-16 }}, wash: "{core}", rough: 0.55, clear: 0.999, glow: 0.3, look: luminous }}'],
                [f'      - {{ ball: {{ radius: 1.36e-15 }}, wash: "{rim}", rough: 0.7, clear: 0.999, glow: 0.55, look: luminous }}'],
                dots(spark, 0.5, 2500, 1.2, seed, shell=(4.854e-16, 1))]
    def places(ps, turns):
        return ['      - places:'] + [f'          - {{ at: {at(p, 3)}, turned: {{ about: {a}, by: {b} }} }}' for p, (a, b) in zip(ps, turns)]
    piece(t, 'the proton of the pin', one('#ffa25c', '#8c3418', '#ffd2a0', 61), places(CORNERS[:1], [('[-0.29, 0.04, -0.96]', 173)]), 'rock: { by: 50 }')
    piece(t, 'the other proton', one('#ffa25c', '#8c3418', '#ffd2a0', 67), places(CORNERS[1:2], [('[0.61, -0.69, 0.38]', 109)]), 'stray: 1.6e-16, rock: { by: 50 }, swell: 0.05')
    piece(t, 'neutrons', one('#7fa6f2', '#28407f', '#c3d6ff', 68), places(CORNERS[2:], [('[-0.04, -0.85, -0.53]', 126), ('[1, 0.02, 0.09]', 117)]), 'stray: 1.6e-16, rock: { by: 50 }, swell: 0.05')
    piece(t, 'the light in the proton of the pin', [dots(c, 0.45, n, 1.2, 73 + i, shell=(r, 2), place=CORNERS[0]) for i, (c, n, r) in enumerate(
        [('#ffd2a0', 3000, 4.2e-16), ('#ffe0bc', 2000, 1.6e-16), ('#ffeedd', 1200, 5e-17)])])
    piece(t, 'what flies between them', [dots('#ffd9b0', 0.3, 3000, 1.2, 71, shell=(1.8e-15, 2)), dots('#7f9ce0', 0.45, 4000, 1.2, 72, within=1.4e-14)])
    t('words:')
    word(t, 'A proton', CORNERS[1], 1.4e-14, 3e-15)
    word(t, 'A neutron', CORNERS[2], 1.4e-14, 3e-15)
    t('evidence:',
      '  - { source: block:matter/source/sizes-of-nuclei, sure: measured, facts: [reach, pieces] }',
      '  - { source: block:matter/source/constants-of-nature, sure: measured, facts: [pieces] }',
      '  - { source: block:matter/source/sizes-of-nuclei, sure: example }')
    out.append(t.text())

# The corners of a tetrahedron that is turned a little, 1.45 fm from its middle: with protons of 0.84 fm that gives 1.68 fm.
def _corners():
    raw = [(1, 1, 1), (-1, -1, 1), (-1, 1, -1), (1, -1, -1)]
    a, b = math.radians(24), math.radians(-17)
    out = []
    for x, y, z in raw:
        k = 1.45e-15 / math.sqrt(3)
        x, y, z = x * k, y * k, z * k
        x, y = x * math.cos(a) - y * math.sin(a), x * math.sin(a) + y * math.cos(a)
        y, z = y * math.cos(b) - z * math.sin(b), y * math.sin(b) + z * math.cos(b)
        out.append((x, y, z))
    return out
CORNERS = _corners()

def hydrogen(out):
    t = Text()
    R = 2.6e-10
    head(t, [
        'One atom of hydrogen: a proton, and round it the cloud of its one electron. An atom has no skin. Each dot is a place',
        'where the electron may be found, and there are more of them where it is found more often. That is most likely 0.053 nm',
        'from the middle. Past ten times that there is as good as nothing.',
        'The proton is drawn far too large, or nobody would see it. To have something to see close to it, the clouds at 20, 8 and',
        '3 pm hold more dots than their share.',
    ], S + 'hydrogen', 'An atom of hydrogen', R, '#010409', '#0a1a2c', 3.6e-10, S + 'inside-hydrogen')
    piece(t, 'the cloud of the electron', [
        dots('#5f9bff', 0.34, 16000, 1.2, 41, shell=(5.29e-11, 1)), dots('#7fb0ff', 0.34, 4500, 1.2, 42, shell=(2e-11, 1)),
        dots('#9cc2ff', 0.34, 4000, 1.2, 43, shell=(8e-12, 1)), dots('#b9d2ff', 0.34, 3000, 1.2, 44, shell=(3e-12, 1))])
    piece(t, 'a haze where it is most', [
        [f'      - {{ ball: {{ radius: {e(r)} }}, wash: "{c}", rough: 0, clear: 0.999, glow: {g}, look: luminous }}'] for r, c, g in
        [(2.6e-10, '#2a55c8', 0.03), (1.9e-10, '#2f5cd0', 0.045), (1.35e-10, '#3a6ae0', 0.06), (9e-11, '#4a7cf0', 0.08), (5.5e-11, '#6a98ff', 0.1)]])
    piece(t, 'the proton as a point of light', [dots('#ffe2b8', 0.16, 40, 5, 48, within=1e-15), dots('#ffb870', 0.006, 40, 40, 49, within=1e-15)])
    t('words:')
    word(t, 'The electron, anywhere in this cloud', [4e-11, 0, 4e-11], 5e-10, 6e-11)
    word(t, 'The proton, far too small to see here', [0, 0, -2.6e-12], 1.2e-10, 5e-12)
    t('evidence:',
      '  - { source: block:matter/source/constants-of-nature, sure: measured, facts: [pieces] }',
      '  - { source: block:matter/source/shells-of-atoms, sure: worked out, facts: [pieces, reach] }',
      '  - { source: block:matter/source/shells-of-atoms, sure: example }')
    out.append(t.text())
    t = Text()
    R = 8.7e-13
    head(t, [
        'Deep inside an atom of hydrogen, sixty times closer to its middle than the electron is most of the time. It is found here',
        'too, but only once in 170,000 times. The point of light is the proton. It is five hundred times smaller than this',
        'reaches, and drawn far too large. The clouds near it hold many more dots than their share.',
    ], S + 'inside-hydrogen', 'Deep inside an atom of hydrogen', R, '#010308', '#081124', 1.4e-12, SHARED + 'proton')
    piece(t, 'where the electron is found now and then', [
        dots('#9cc2ff', 0.42, 7000, 1.2, 43, shell=(6e-13, 1)), dots('#b9d2ff', 0.42, 5000, 1.2, 44, shell=(2.6e-13, 1)),
        dots('#d2e0ff', 0.42, 4000, 1.2, 45, shell=(1e-13, 1)), dots('#e8e8f6', 0.42, 3000, 1.2, 46, shell=(4e-14, 1)),
        dots('#ffe9cf', 0.42, 2000, 1.2, 47, shell=(1.5e-14, 1))])
    piece(t, 'a haze', [dots('#4a78e8', 0.012, 220, 60, 52, shell=(5e-13, 1)), dots('#6a88e8', 0.012, 140, 60, 53, shell=(1.6e-13, 1)), dots('#9a90d8', 0.012, 140, 60, 54, shell=(4e-14, 1))])
    piece(t, 'the proton as a point of light', [dots('#ffe2b8', 0.16, 40, 8, 48, within=1e-16), dots('#ffb870', 0.012, 40, 60, 49, within=1e-16)])
    t('words:')
    word(t, 'The proton, far too small to see here', [0, 0, -2.2e-14], 9e-13, 5e-14)
    t('evidence:',
      '  - { source: block:matter/source/shells-of-atoms, sure: worked out, facts: [pieces, reach] }',
      '  - { source: block:matter/source/shells-of-atoms, sure: example }')
    out.append(t.text())

def lone_atom(out):
    t = Text()
    R = 5e-8
    head(t, [
        'One atom of hydrogen, with nothing near it. When the first atoms came together the next one was thirty thousand times',
        'as far away as this reaches, and in the dark ages a million times. It is drawn far too large, or nobody would see it.',
    ], S + 'lone-atom', 'An atom of hydrogen, alone', R, '#030409', '#0a1020', 7e-8, S + 'hydrogen')
    piece(t, 'the atom', [dots('#ffe6cc', 0.17, 24, 4.5, 41, within=5e-11), dots('#6f9cff', 0.014, 24, 42, 42, within=5e-11), dots('#3a6ae0', 0.004, 24, 130, 43, within=5e-11)])
    piece(t, 'its light in the haze', [dots('#5f8cf0', 0.24, n, 1.2, 52 + i, shell=(R * f, 1)) for i, (f, n) in enumerate([(0.2, 1800), (0.055, 1500), (0.016, 1200)])])
    t('words:')
    word(t, 'An atom of hydrogen', [0, 0, 6e-10], 9e-8, 8e-9)
    t('evidence:', '  - { source: block:matter/source/how-much-matter, sure: worked out, facts: [reach, pieces] }', '  - { source: block:matter/source/shells-of-atoms, sure: example }')
    out.append(t.text())

def lone(out, id, name, about, R, next, colours, seed):
    t = Text()
    head(t, about, id, name, R, *colours, 1.5 * R, next)
    piece(t, 'a glow round it', [dots('#c8602a', 0.006, 160, 150, 10 * seed + 5, shell=(0.22 * R, 1)), dots('#c8602a', 0.008, 120, 90, 10 * seed + 6, shell=(0.05 * R, 1))])
    piece(t, 'its light', [dots('#ffcf9c', 0.3, n, 1.2, 10 * seed + i, shell=(R * f, 1)) for i, (f, n) in enumerate([(0.45, 3000), (0.12, 2200), (0.03, 1800), (0.008, 1500)])])
    piece(t, 'the proton as a point of light', star(AMBER_CORE, AMBER, R * 1e-6, 48, 6.5, 50, 36, 0.16))
    t('words:')
    word(t, 'A proton', [0, 0, 7e-3 * R], 1.8 * R, 0.08 * R)
    t('evidence:', '  - { source: block:matter/source/constants-of-nature, sure: worked out, facts: [pieces] }', '  - { source: block:matter/source/constants-of-nature, sure: example }')
    out.append(t.text())

if __name__ == '__main__':
    out = []
    quarks(out)
    SRC = 'block:matter/source/'
    minutes = [(SRC + 'first-three-minutes', 'worked out', 'reach, pieces, one beat'), (SRC + 'first-three-minutes', 'example', None)]
    later = [(SRC + 'heat-of-the-oldest-light', 'worked out', 'reach, pieces, one beat'), (SRC + 'how-much-matter', 'worked out', 'reach, pieces'),
             (SRC + 'how-much-matter', 'example', None)]

    # One second. 0.86 MeV. For each nucleon 600 million grains of light.
    n1 = 3.37e28; g1 = photons(0.859)
    gas(out, S + 'nucleons', 'Protons and neutrons, one second after the start', [
        'What the glow of the first minutes held, one second after the start and at ten thousand million degrees: protons (amber)',
        'and neutrons (blue). They lie 0.31 nm apart, as close as the atoms of a solid, and are a hundred thousand times smaller',
        'than that. There was one neutron for about five protons.',
        'Between them everything is full of light, with 600 million grains of it for each of them, and of electrons and their',
        'antimatter. The haze stands for all of these. A proton is drawn far too large here, or nobody would see it.',
    ], 1.3e-9, S + 'light-at-one-second', ('#070b18', '#16284a'),
        [('protons', n1 * 5 / 6, AMBER_CORE, AMBER, 5, 36), ('neutrons', n1 / 6, BLUE_CORE, BLUE, 5, 36)],
        n1, '#b9d0ff', 2.3e-9, 2.5e-17, (AMBER_CORE, AMBER),
        [('A proton', [0, 0, 1.3e-11], 4e-9, 1.5e-10)], '#3e6bd8', minutes)
    light(out, S + 'light-at-one-second', 'Light and electrons, one second after the start', [
        'The same moment, 1,600 times closer. Each soft blur is one grain of light, a gamma ray with a wave of half a picometre.',
        'It is as wide as its wave, because a grain of light is nowhere more exactly than that. They lie 0.37 pm apart, so they',
        'run into one another. Among them fly electrons (blue) and their antimatter, positrons (rose), and together there are',
        'three of these for two grains of light. In the middle is one proton, a thousand times smaller yet.',
    ], 8e-13, SHARED + 'proton', ('#0a1230', '#263f80'), g1, 5.3e-13, ['#8fb2ff', '#b4c8ff', '#6f8cf0'],
        [('electrons', 0.72, BLUE_CORE, '#4f8dff', 4, 26), ('positrons', 0.72, ROSE_CORE, ROSE, 4, 26)],
        1.2e-12, 1e-20, (AMBER_CORE, AMBER),
        [('A proton', [0, 0, 7e-15], 1.6e-12, 6e-14)], minutes, glow=0.26)


    # Two hundred seconds: 0.0812 MeV, 9.4e8 K. For each helium nucleus there are twelve of hydrogen.
    a = 2.892e-9; n = 0.2507 / a ** 3; g = 4.105e8 / a ** 3
    H, HE, E = n * 0.755, n * 0.245 / 4, n * 0.8775
    gas(out, S + 'first-nuclei', 'The first nuclei, three minutes after the start', [
        'Three minutes after the start, at a thousand million degrees. The neutrons that were left have been caught: two of them',
        'and two protons make one nucleus of helium (rose), and there is one of these for twelve protons (amber), which are the',
        'nuclei of hydrogen. This has hardly changed since. The nuclei lie 5 nm apart. Electrons (blue) fly free between them,',
        'for it is far too hot for an atom. The haze is light, with 1,600 million grains for each proton or neutron.',
    ], 1.6e-8, S + 'light-at-three-minutes', ('#080a16', '#1a2444'),
        [('nuclei of hydrogen', H, AMBER_CORE, AMBER, 4.5, 32), ('nuclei of helium', HE, ROSE_CORE, ROSE, 7, 54), ('electrons', E, BLUE_CORE, '#4f8dff', 2.6, 15)],
        H + HE, '#c6d4ff', 3.6e-8, 1.4e-15, (ROSE_CORE, ROSE),
        [('A nucleus of helium', [0, 0, 2.2e-10], 6e-8, 2.4e-9)], '#4a6fd8', minutes)
    light(out, S + 'light-at-three-minutes', 'Light, three minutes after the start', [
        'The same moment, two thousand times closer. Each soft blur is one grain of light, an X-ray now, as wide as its wave of',
        '6 pm. They lie 3.9 pm apart. In the middle is one nucleus of helium. The next nucleus lies six hundred times as far away',
        'as this reaches.',
    ], 8e-12, S + 'helium', ('#060914', '#142040'), g, 5.65e-12, ['#93a8ff', '#c0c4ff', '#7a86f0'], [],
        1.7e-11, 4e-20, (ROSE_CORE, ROSE), [('A nucleus of helium', [0, 0, 1.1e-13], 2.4e-11, 5e-13)], minutes, glow=0.34)
    helium(out)

    # 120,000 years: z = 2090, 5,700 K.
    a = 1 / 2091; n = 0.2507 / a ** 3; g = 4.105e8 / a ** 3
    H, HE, E = n * 0.755, n * 0.245 / 4, n * 0.8775
    gas(out, S + 'nuclei', 'Nuclei and electrons, 120,000 years after the start', [
        'About 120,000 years after the start, when everything was as hot as the face of the Sun is today: 5,700 degrees. The',
        'nuclei of hydrogen (amber) and of helium (rose) now lie 0.8 mm apart, and the electrons (blue) are still free. Light',
        'does not get far among free electrons, so all of this glows like a fog.',
    ], 2.6e-3, S + 'light-at-120000-years', ('#0d0a0c', '#33261c'),
        [('nuclei of hydrogen', H, AMBER_CORE, AMBER, 4.5, 32), ('nuclei of helium', HE, ROSE_CORE, ROSE, 7, 54), ('electrons', E, BLUE_CORE, '#4f8dff', 2.6, 15)],
        H + HE, '#fff0d8', 5.6e-3, 9e-8, (AMBER_CORE, AMBER),
        [('A proton', [0, 0, 3.4e-5], 9e-3, 4e-4)], '#d8a468', later)
    light(out, S + 'light-at-120000-years', 'Light, 120,000 years after the start', [
        'The same moment, two thousand times closer. Each soft blur is one grain of light, as wide as its wave of 0.9',
        'micrometres. An eye would have seen some of them, as white as sunlight. They lie 0.6 micrometres apart. In the middle is',
        'one proton.',
    ], 1.3e-6, S + 'lone-proton', ('#2a1c10', '#6a4a28'), g, 9.35e-7, ['#ffd9a0', '#ffe9c8', '#ffc47a'], [],
        2.7e-6, 7e-15, (AMBER_CORE, AMBER), [('A proton', [0, 0, 1.7e-8], 3.6e-6, 8e-8)], later)
    lone(out, S + 'lone-proton', 'A proton, alone', [
        'One proton, with nothing near it. It is drawn a hundred thousand times too large, or nobody would see it. The light round',
        'it stands for its field, which draws electrons in. It is a hundred times weaker at ten times the distance.',
    ], 1e-9, S + 'close-to-a-proton', ('#08070b', '#1c1618'), 1)
    lone(out, S + 'close-to-a-proton', 'Close to a proton', [
        'The same proton, two thousand times closer, and still too small to see. Here its field is strong enough to hold an',
        'electron, once there is one that is slow enough.',
    ], 5e-13, SHARED + 'proton', ('#0a070a', '#22171a'), 2)

    # 372,000 years: z = 1089, 2,970 K.
    a = 1 / 1090; n = 0.2507 / a ** 3; g = 4.105e8 / a ** 3
    H, HE = n * 0.755, n * 0.245 / 4
    gas(out, S + 'first-atoms', 'The first atoms, 372,000 years after the start', [
        'The first whole atoms, 372,000 years after the start and at 3,000 degrees. Each nucleus has caught its electrons: one',
        'for hydrogen (blue), and two for helium (violet), of which there is one for twelve of hydrogen. They lie 1.6 mm apart,',
        'three hundred in a cubic centimetre. The free electrons are gone, so the light goes straight on from here, and has not',
        'stopped since. It is the oldest light that anybody sees.',
    ], 5e-3, S + 'light-of-the-first-atoms', ('#0e0806', '#38200f'),
        [('atoms of hydrogen', H, '#ffe6cc', '#6f9cff', 3.6, 40), ('atoms of helium', HE, '#ffe6cc', VIOLET, 5, 60)],
        H + HE, '#ffb070', 9.8e-3, 2.5e-7, ('#ffe6cc', '#6f9cff'),
        [('An atom of hydrogen', [0, 0, 6e-5], 1.6e-2, 7e-4)], '#c8662a', later)
    light(out, S + 'light-of-the-first-atoms', 'Light, 372,000 years after the start', [
        'The same moment, two thousand times closer. Each soft blur is one grain of the orange light that fills everything. It is',
        'as wide as its wave of 1.8 micrometres, and they lie 1.2 micrometres apart. In the middle is one atom of hydrogen. This',
        'light is still under way. Today its waves are a thousand times longer.',
    ], 2.5e-6, S + 'lone-atom', ('#1c0c05', '#5a2c10'), g, 1.79e-6, ['#ff9a48', '#ffb878', '#ff7a30'], [],
        4.8e-6, 1.3e-14, ('#ffe6cc', '#6f9cff'), [('An atom of hydrogen', [0, 0, 3e-8], 6.4e-6, 1.4e-7)], later)
    hydrogen(out)

    # The dark ages: z = 30, a hundred million years, light at 84 K.
    a = 1 / 31; n = 0.2507 / a ** 3; g = 4.105e8 / a ** 3
    H, HE = n * 0.755, n * 0.245 / 4
    gas(out, S + 'dark-ages', 'Atoms in the dark ages, 100 million years after the start', [
        'The dark ages, a hundred million years after the start. The glow has gone down into heat that no eye sees, and no star',
        'has formed yet. There is nothing but atoms of hydrogen (blue) and of helium (violet), 5 cm apart. That is how it was on',
        'average. Where the gas gathered, they lay closer.',
    ], 0.17, S + 'light-of-the-dark-ages', ('#04050a', '#0c1220'),
        [('atoms of hydrogen', H, '#ffe6cc', '#5f8cf0', 3.6, 40), ('atoms of helium', HE, '#ffe6cc', VIOLET, 5, 60)],
        H + HE, '#7a4038', 0.35, 1e-4, ('#ffe6cc', '#5f8cf0'),
        [('An atom of hydrogen', [0, 0, 2.2e-3], 0.55, 2.4e-2)], '#5a2c30', later)
    light(out, S + 'light-of-the-dark-ages', 'The old light in the dark ages', [
        'The same moment, two thousand times closer. The old light still fills everything, with waves that have been drawn out to',
        '0.06 mm. That is heat, and nobody would see it. Its colour is made up. The grains lie 0.04 mm apart. In the middle is one',
        'atom of hydrogen.',
    ], 8.8e-5, S + 'lone-atom', ('#050408', '#14101a'), g, 6.3e-5, ['#b8503c', '#983a48', '#d07858'], [],
        1.8e-4, 4.6e-13, ('#ffe6cc', '#5f8cf0'), [('An atom of hydrogen', [0, 0, 1.1e-6], 2.4e-4, 5e-6)], later, glow=0.22)
    lone_atom(out)

    # Today, between the galaxies.
    light(out, S + 'between-galaxies', 'Between the galaxies: the oldest light', [
        'Empty space between the galaxies, today. It is not quite empty. In each cubic centimetre there are 411 grains of the light',
        'of the first atoms, 1.3 mm apart, with waves that have been drawn out to 2 mm. That is what a radio dish still picks up',
        'from every side. Nobody sees it, so its colour is made up. Of matter there is one proton in four cubic metres, so there',
        'would be none in this picture. One has been put into its middle.',
    ], 2.7e-3, S + 'proton-between-galaxies', ('#040408', '#0e0d18'), 4.105e8, 1.95e-3, ['#a8506a', '#7e4a86', '#c8787a'], [],
        5e-3, 1.4e-11, (AMBER_CORE, AMBER), [('A proton', [0, 0, 3e-5], 6.6e-3, 1.5e-4)],
        [(SRC + 'heat-of-the-oldest-light', 'measured', 'reach, pieces, one beat'), (SRC + 'how-much-matter', 'worked out', 'pieces'),
         (SRC + 'heat-of-the-oldest-light', 'example', None)])
    lone(out, S + 'proton-between-galaxies', 'A proton between the galaxies', [
        'One proton between the galaxies. An atom of hydrogen was here, until the light of the first stars took its electron away.',
        'The next proton is about a metre and a half from here. The light round this one stands for its field.',
    ], 1.8e-6, S + 'lone-proton', ('#040408', '#0c0b14'), 3)

    sources = '''source: block:matter/source/quark-soup
title: "Heavy Ion Collisions: The Big Picture, and the Big Questions"
by: "W. Busza, K. Rajagopal and W. van der Schee"
link: https://arxiv.org/abs/1802.04801
licence: "None stated. Facts only"
credit: "Busza, Rajagopal and van der Schee 2018"
---
source: block:matter/source/end-of-the-quark-soup
title: "Chiral crossover in QCD at zero and non-zero chemical potentials"
by: "A. Bazavov and others, for the HotQCD Collaboration"
link: https://arxiv.org/abs/1812.08235
licence: "None stated. Facts only"
credit: "HotQCD Collaboration 2019, Physics Letters B 795, 15"
---
source: block:matter/source/first-three-minutes
title: "Big Bang Nucleosynthesis, in the Review of Particle Physics"
by: "B. D. Fields, P. Molaro and S. Sarkar"
link: https://pdgweb.lbl.gov/2026/reviews/rpp2026-rev-bbang-nucleosynthesis.pdf
licence: "None stated. Facts only"
credit: "Fields, Molaro and Sarkar, Particle Data Group 2026"
---
source: block:matter/source/heat-of-the-oldest-light
title: "The Temperature of the Cosmic Microwave Background"
by: "D. J. Fixsen"
link: https://arxiv.org/abs/0911.1955
licence: "None stated. Facts only"
credit: "Fixsen 2009"
---
source: block:matter/source/how-much-matter
title: "Planck 2018 results. VI. Cosmological parameters"
by: "Planck Collaboration"
link: https://arxiv.org/abs/1807.06209
licence: "None stated. Facts only"
credit: "Planck Collaboration 2020, Astronomy and Astrophysics 641, A6"
'''
    open(sys.argv[1], 'w').write('---\n'.join([*out, sources]))
