import { styles } from '../../../contract/buildings.ts';
import { read } from '../../../contract/reading.ts';
import { seedIn, thrown } from '../../../contract/seeds.ts';
import { fields, finite, items, type Kind, point, words, year } from '../kind.ts';

function integer(value: unknown) {
  const n = finite(value);
  if (!Number.isSafeInteger(n)) throw new Error('Use whole numbers for indices, counts and decimetres.');
  return n;
}

/** Flat pairs, in decimetres east and north. The radius check includes every yard and street end. */
function offsets(value: unknown, least: number, across: number) {
  const row = items(value);
  if (row.length < 2 * least || row.length % 2 !== 0)
    throw new Error(`Give at least ${least} pairs of east and north coordinates.`);
  const line: [number, number][] = [];
  for (let i = 0; i < row.length; i += 2) {
    const x = integer(row[i]) / 10,
      y = integer(row[i + 1]) / 10;
    if (Math.sqrt(x * x + y * y) > across / 2) throw new Error('A place lies outside the survey circle.');
    line.push([x, y]);
  }
  return line;
}

/** Only complete ground surveys. A sparse landmark must never take over a whole district. */
const district: Kind = ({ of, id, evidence, data, asset }) => {
  const row = fields(data, [
    'name',
    'centre',
    'elevation',
    'across',
    'arrival',
    'start',
    'survey',
    'paved',
    'motors',
    'styles',
    'plots',
    'streets',
    'trees',
    'lawns',
  ]);
  const across = finite(row.across);
  const start = year(row.start),
    survey = year(row.survey);
  const paved = year(row.paved),
    motors = year(row.motors);
  if (across <= 0 || !(start < paved && paved <= motors && motors < survey))
    throw new Error('Give a positive diameter and years in order, start < paved <= motors < survey.');
  const palette = read(
    styles,
    items(row.styles).map((entry) => (typeof entry === 'string' && asset ? asset(entry) : entry)),
  );
  const first = palette.value?.[0];
  if (!palette.value || !first) throw new Error(palette.faults?.[0]?.said ?? 'Give at least one style.');
  const choices = palette.value;
  const plots = items(row.plots),
    streets = items(row.streets);
  if (!plots.length || !streets.length)
    throw new Error('A district needs both building footprints and streets.');

  // Plot positions seed the unobserved years. Adding a row must never move the rest in time.
  const buildings = plots.flatMap((plot) => {
    const [style, count, observed, outer, ...holes] = items(plot);
    const facade = choices[integer(style)];
    if (!facade) throw new Error('Choose a style by its number, starting at zero.');
    const outline = offsets(outer, 3, across);
    const yards = holes.map((hole) => offsets(hole, 3, across));
    const seed = seedIn(
      Math.round(Math.min(...outline.map((p) => p[0])) * 10),
      Math.round(Math.min(...outline.map((p) => p[1])) * 10),
    );
    const floors = count === null ? 1 + Math.floor(4 * thrown(seed, 0)) : integer(count);
    if (floors <= 0) throw new Error('Storeys must be positive or null if unknown.');
    const earliest = floors > 12 ? motors : paved;
    const built =
      observed === null ? earliest + Math.floor((survey - earliest) * thrown(seed, 1)) : year(observed);
    if (built < start || built > survey)
      throw new Error('Date each building between the start and the survey.');
    const footprint = { outline, yards, construction: 'rise' };
    const house = {
      ...footprint,
      style: facade.name,
      height: floors * (facade.floor ?? 3),
      life: { start: built },
      sure: observed === null || count === null ? 'example' : 'worked out',
    };
    // Low-rise predecessors are illustrations on the same parcel, never a second town underneath.
    const before = start + Math.floor((paved - start) * thrown(seed, 2));
    if (before + 12 >= built) return [house];
    const former = {
      ...footprint,
      style: first.name,
      height: (first.floor ?? 3) * (1 + Math.floor(3 * thrown(seed, 3))),
      life: { start: before, end: built },
      sure: 'example',
    };
    return [former, house];
  });

  const roads = streets.map((street) => {
    const [span, both, route, ...extra] = items(street);
    const width = integer(span) / 10;
    if (extra.length || width <= 0 || (both !== 0 && both !== 1))
      throw new Error(
        'Give each street a positive width in decimetres, 1 for two-way or 0 for one-way, and its path.',
      );
    return { along: offsets(route, 2, across), width, both };
  });
  const lawns = items(row.lawns ?? []).map((ring) => ({
    outline: offsets(ring, 3, across),
    sure: 'example',
  }));
  const stand = offsets(row.trees, 0, across).map(([x, y]) => {
    const seed = seedIn(Math.round(x * 10), Math.round(y * 10));
    return [x, y, 5 + 6 * thrown(seed, 0), 3 + 3 * thrown(seed, 1)];
  });
  const walking = roads.filter(({ width }) => width >= 6);
  const crowds = [
    ...(stand.length
      ? [{ name: 'street trees', look: 'broadleaf', material: 'wood', groups: [{ stand }] }]
      : []),
    {
      name: 'traffic',
      look: 'car or cab',
      material: 'steel',
      life: { start: motors },
      there: [{ share: 0 }, { date: Math.min(motors + 50, survey), share: 1 }],
      groups: roads.flatMap(({ along, width, both }) => {
        const file = { along, aside: [both ? width / 4 : 0], apart: 55, speed: 7 };
        return both ? [file, { ...file, along: along.toReversed() }] : [file];
      }),
    },
    ...(walking.length
      ? [
          {
            name: 'walkers',
            look: 'person',
            groups: walking.map(({ along, width }) => {
              const side = width / 2 + 1.7;
              return { along, aside: [-side, side], apart: 22, speed: 1.35 };
            }),
          },
          {
            name: 'lamps',
            look: 'lamp',
            material: 'steel',
            life: { start: paved },
            groups: walking.map(({ along, width }) => {
              const side = width / 2 + 0.6;
              return { along, aside: [-side, side], apart: 37 };
            }),
          },
        ]
      : []),
  ];
  const town = id('district');
  return [
    {
      thing: town,
      names: [{ name: words(row.name), language: 'en' }],
      life: { start },
      parent: of,
      place: { ground: point(row.centre), height: finite(row.elevation), plate: 'none' },
      reach: across / 2,
      rank: 58,
      evidence,
    },
    {
      part: 'ground',
      of: town,
      across,
      ...(row.arrival !== undefined && { arrival: finite(row.arrival) }),
      detail: 1,
      clusters: { gaps: 8, 'up to': 30, size: 9 },
      parts: Object.entries({
        pane: 'glass',
        cloth: 'cloth',
        skin: 'skin',
        hair: 'hair',
        leather: 'leather',
        tyre: 'rubber',
        rim: 'stone',
        unit: 'steel',
        tank: 'wood',
        bark: 'wood',
        timber: 'wood',
        paint: 'steel',
        leaf: 'leaf',
      }).map(([name, material]) => ({ name, material })),
      layers: [
        ...(lawns.length ? [{ name: 'lawns', look: 'grass', material: 'turf', shapes: lawns }] : []),
        {
          name: 'track',
          look: 'soil',
          material: 'earth',
          shapes: roads.map(({ along, width }) => ({
            along,
            width,
            life: { start, end: paved },
            sure: 'example',
          })),
        },
        {
          name: 'pavements',
          look: 'paving',
          material: 'stone',
          shapes: roads.map(({ along, width }) => ({ along, width: width + 6, life: { start: paved } })),
        },
        {
          name: 'carriageways',
          look: 'asphalt',
          material: 'asphalt',
          shapes: roads.map(({ along, width }) => ({ along, width, life: { start: paved } })),
        },
      ],
      styles: choices,
      buildings,
      crowds,
      evidence,
    },
  ];
};

export default district;
