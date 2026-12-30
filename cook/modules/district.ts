import { styles } from '../../contract/buildings.ts';
import { read } from '../../contract/reading.ts';
import { seedIn, thrown } from '../../contract/seeds.ts';
import { type Contribution, fields, finite, items, point, words, year } from './kind.ts';

export function integer(value: unknown) {
  const n = finite(value);
  if (!Number.isSafeInteger(n)) throw new Error('Use whole numbers for indices, counts and decimetres.');
  return n;
}

/** Flat pairs, in decimetres east and north. The radius check includes every yard and street end. */
export function offsets(value: unknown, least: number, across: number) {
  const row = items(value);
  if (row.length < 2 * least || row.length % 2 !== 0)
    throw new Error(`Give at least ${least} pairs of east and north coordinates.`);
  const line: [number, number][] = [];
  const radius = (across / 2) * 10;
  for (let i = 0; i < row.length; i += 2) {
    const x = integer(row[i]),
      y = integer(row[i + 1]);
    if (x * x + y * y > radius * radius) throw new Error('A place lies outside the survey circle.');
    line.push([x / 10, y / 10]);
  }
  return line;
}

/** Both district formats use the same frame, materials, road geometry and ground records. */
export function survey({ of, id, evidence, data, asset }: Contribution, extra: readonly string[]) {
  const row = fields(data, [
    'name',
    'centre',
    'elevation',
    'across',
    'arrival',
    'start',
    'styles',
    'plots',
    'streets',
    'trees',
    'lawns',
    ...extra,
  ]);
  const across = finite(row.across);
  const start = year(row.start);
  const until = row.until === undefined ? undefined : year(row.until);
  if (until !== undefined && until <= start) throw new Error('End the survey after its start.');
  if (across <= 0) throw new Error('Give a positive diameter.');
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
  const land = items(row.land ?? []).map((ring) => ({ outline: offsets(ring, 3, across) }));
  const water = items(row.water ?? []).map((ring) => ({
    outline: offsets(ring, 3, across),
  }));
  const stand = offsets(row.trees === undefined ? [] : row.trees, 0, across).map(([x, y]) => {
    const seed = seedIn(Math.round(x * 10), Math.round(y * 10));
    return [x, y, 5 + 6 * thrown(seed, 0), 3 + 3 * thrown(seed, 1)];
  });

  function records(buildings: readonly object[], layers: readonly object[], activity: readonly object[]) {
    const town = id('district');
    return [
      {
        thing: town,
        names: [{ name: words(row.name), language: 'en' }],
        life: { start, ...(until !== undefined && { end: until }) },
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
          ...(land.length ? [{ name: 'surveyed land', look: 'soil', material: 'earth', shapes: land }] : []),
          ...(lawns.length ? [{ name: 'lawns', look: 'grass', material: 'turf', shapes: lawns }] : []),
          ...(water.length ? [{ name: 'waterways', look: 'water', material: 'water', shapes: water }] : []),
          ...layers,
        ],
        styles: choices,
        buildings,
        crowds: [
          ...(stand.length
            ? [{ name: 'street trees', look: 'broadleaf', material: 'wood', groups: [{ stand }] }]
            : []),
          ...activity,
        ],
        evidence,
      },
    ];
  }
  return { row, start, until, across, choices, first, plots, roads, records };
}
export type Road = ReturnType<typeof survey>['roads'][number];
