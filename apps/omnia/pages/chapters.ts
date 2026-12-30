import { seasons } from './seasons.ts';

interface Chapter {
  name: string;
  field: string;
  lead: string;
  question: string;
  text: string;
  figure?: (value: number | undefined, remember: (value: number) => void) => HTMLElement;
  caption?: string;
  sources: readonly [name: string, link: string][];
  next: readonly string[];
}

// Suggested starting points for a visitor whose subject has no article yet.
export const startingPoints: Readonly<Record<string, readonly string[]>> = {
  cosmos: ['block:cosmos/earth', 'block:cosmos/moon', 'block:cosmos/sun', 'block:cosmos/solar-system'],
};

// Only trusted, local figures can run. The catalog is loaded with the reader, never by the globe.
export const chapters: Readonly<Record<string, Chapter>> = {
  'block:cosmos/universe': {
    name: 'The observable universe',
    field: 'Cosmology',
    lead: 'Follow a bright thread until it meets another. Now imagine shrinking our entire galaxy to a speck along one of those threads.',
    question: 'Why does the web have gaps?',
    text: 'The early universe was almost smooth. In places that began a little denser, gravity gathered more matter. The richest knots grew at the crossings. Between the threads, great stretches of space were left with far less matter.',
    sources: [['Planck Collaboration · Cosmological parameters', 'https://arxiv.org/abs/1807.06209']],
    next: ['block:cosmos/milky-way', 'block:cosmos/near-stars'],
  },
  'block:cosmos/milky-way': {
    name: 'The Milky Way',
    field: 'Galactic astronomy',
    lead: 'Imagine seeing the Milky Way from above. Its disc spreads out in a spiral. Our view of it begins inside that disc, far from the bright centre.',
    question: 'Why do we see a band of light?',
    text: 'Look along the disc and your gaze travels past layer after layer of stars. Look up out of the disc and you reach the edge of the crowded region much sooner. The band traces the long way through.',
    sources: [['Bland-Hawthorn and Gerhard · The Galaxy in context', 'https://arxiv.org/abs/1602.07702']],
    next: ['block:cosmos/near-stars', 'block:cosmos/universe'],
  },
  'block:cosmos/near-stars': {
    name: 'The nearest stars',
    field: 'Starlight',
    lead: 'At night your eyes collect light that left different stars at different moments. Even a single glance brings those moments together.',
    question: 'What does one light year measure?',
    text: 'A light year is the distance light travels in a vacuum in one year. If a star is four light years away, a flash from it takes about four years to reach us. A reply would take another four years to get back.',
    sources: [],
    next: ['block:cosmos/solar-system', 'block:cosmos/milky-way'],
  },
  'block:cosmos/earth': {
    name: 'The Earth',
    field: 'Planetary science',
    lead: 'Six months apart, the same patch of ground can face a high summer Sun or barely catch its light. The difference begins with a tilt.',
    question: 'Why do the seasons change?',
    text: 'Earth’s axis tilts about 23.4° from the perpendicular to its orbit. It points nearly the same way all year. In June the northern half leans towards the Sun. The Sun climbs higher and stays above the horizon longer. In December the southern half gets that advantage.',
    figure: seasons,
    caption:
      'The orbit is circular in this model. The Sun and Earth are enlarged. The gold point marks where the Sun is directly overhead at noon.',
    sources: [
      ['NASA  ·  What causes the seasons?', 'https://spaceplace.nasa.gov/seasons/en/'],
      ['NASA  ·  Earth facts', 'https://science.nasa.gov/earth/facts/'],
    ],
    next: ['block:cosmos/moon', 'block:cosmos/sun', 'block:cosmos/solar-system'],
  },
  'block:cosmos/moon': {
    name: 'The Moon',
    field: 'Orbital motion',
    lead: 'The Moon turns as it travels. From Earth we see almost the same face throughout the month.',
    question: 'How can something turn and still face us?',
    text: 'Imagine walking around a table while facing its centre. At the end of the walk you have also turned once. The Moon makes one rotation in the time it takes to orbit Earth. Astronomers call this synchronous rotation.',
    sources: [['NASA  ·  Moon facts', 'https://science.nasa.gov/moon/facts/']],
    next: ['block:cosmos/earth', 'block:cosmos/sun', 'block:cosmos/solar-system'],
  },
  'block:cosmos/sun': {
    name: 'The Sun',
    field: 'Stellar physics',
    lead: 'The warmth on your skin began deep inside a star.',
    question: 'Where does sunlight begin?',
    text: 'In the core, hydrogen nuclei combine to form helium, releasing energy. That energy takes a long route to the surface. In the outer layers, hot plasma rises and cooler plasma sinks. At the visible surface, light can finally escape into space.',
    sources: [['NASA  ·  Sun facts', 'https://science.nasa.gov/sun/facts/']],
    next: ['block:cosmos/solar-system', 'block:cosmos/earth', 'block:cosmos/moon'],
  },
  'block:cosmos/solar-system': {
    name: 'The Solar System',
    field: 'Astronomy',
    lead: 'Eight planets are only the beginning. Gravity also holds dwarf planets, comets and countless smaller bodies in orbit around the Sun.',
    question: 'Where does the Solar System end?',
    text: 'One answer follows the solar wind until interstellar matter pushes back. Another follows the Sun’s gravitational reach, far beyond the planets, to the distant comets of the proposed Oort Cloud. The two boundaries answer different questions.',
    sources: [['NASA  ·  Solar System facts', 'https://science.nasa.gov/solar-system/facts/']],
    next: ['block:cosmos/sun', 'block:cosmos/earth', 'block:cosmos/moon'],
  },
};
