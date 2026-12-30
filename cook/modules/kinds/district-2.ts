import { integer, offsets, survey } from '../district.ts';
import { fields, items, type Kind, keyOf, year } from '../kind.ts';
import { occupancy } from '../occupancy.ts';
import { type Period, type Surface, streetActivity, streetLayers } from '../streets.ts';

/** No inferred predecessor or motor era. Each activity and building has its own dates. */
const district: Kind = (part) => {
  const { row, start, until, across, choices, plots, roads, records } = survey(part, [
    'until',
    'surfaces',
    'walkers',
    'traffic',
    'lamps',
  ]);
  function period(r: Record<string, unknown>): Period {
    const from = year(r.from);
    if (from < start) throw new Error('A period begins before the district.');
    const end = r.until === undefined ? until : year(r.until);
    if (end === undefined) return { start: from };
    if (until !== undefined && end > until) throw new Error('A period ends after the district.');
    if (end <= from) throw new Error('End a period after its start.');
    return { start: from, end };
  }
  function activity(input: unknown) {
    return period(fields(input, ['from', 'until']));
  }
  function lanes(input: unknown) {
    const value = fields(input, ['from', 'until', 'side']);
    const side = value.side;
    if (side !== 'left' && side !== 'right') throw new Error('Choose left or right for traffic.');
    return { traffic: period(value), side } as const;
  }
  const changes: Surface[] = [];
  for (const surface of items(row.surfaces)) {
    const { from, kind } = fields(surface, ['from', 'kind']);
    const date = year(from);
    if (until !== undefined && date >= until) throw new Error('A surface must begin before the survey ends.');
    const previous = changes.at(-1);
    if (previous ? date <= previous.from : date !== start)
      throw new Error('Begin the first surface with the district and give later changes in order.');
    if (kind !== 'track' && kind !== 'paving' && kind !== 'asphalt')
      throw new Error('Choose track, paving or asphalt.');
    changes.push({ from: date, kind });
  }
  if (!changes.length) throw new Error('Give the initial street surface.');
  if ((row.walkers !== undefined || row.lamps !== undefined) && !roads.some((r) => r.width >= 6))
    throw new Error('Walkers and lamps need a street at least six metres wide.');
  const occupied = occupancy();
  const keys = new Set<string>();
  const buildings = plots.flatMap((plot) => {
    const record = fields(plot, ['key', 'versions']);
    const key = keyOf(record.key);
    if (keys.has(key)) throw new Error(`Duplicate plot ${key}.`);
    keys.add(key);
    const versions = items(record.versions);
    if (!versions.length) throw new Error(`Give at least one version of plot ${key}.`);
    let next = start;
    return versions.map((version) => {
      const v = fields(version, ['from', 'until', 'style', 'storeys', 'outline', 'yards']);
      const life = period(v);
      if (life.start < next) throw new Error(`Put the versions of plot ${key} in order without overlap.`);
      next = life.end ?? Infinity;
      const style = choices[integer(v.style)];
      if (!style) throw new Error('Choose a style by its number, starting at zero.');
      const count = integer(v.storeys);
      if (count <= 0) throw new Error('Give each building a positive storey count.');
      const outline = offsets(v.outline, 3, across);
      occupied.add(key, outline, life);
      return {
        outline,
        yards: items(v.yards ?? []).map((y) => offsets(y, 3, across)),
        style: style.name,
        height: count * (style.floor ?? 3),
        life,
        construction: 'cut',
      };
    });
  });
  occupied.check();
  return records(
    buildings,
    streetLayers(roads, changes, until),
    streetActivity(roads, {
      ...(row.traffic !== undefined && lanes(row.traffic)),
      ...(row.walkers !== undefined && { walkers: activity(row.walkers) }),
      ...(row.lamps !== undefined && { lamps: activity(row.lamps) }),
    }),
  );
};
export default district;
