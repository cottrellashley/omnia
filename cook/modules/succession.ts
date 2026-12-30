import { seedIn, thrown } from '../../contract/seeds.ts';
import { integer, offsets, survey } from './district.ts';
import { type Contribution, items, year } from './kind.ts';
import { occupancy } from './occupancy.ts';
import { streetActivity, streetLayers } from './streets.ts';

/** The original survey convention estimates missing years and adds illustrative predecessors. */
export function succession(part: Contribution, localTraffic: boolean) {
  const { row, start, across, choices, first, plots, roads, records } = survey(part, [
    'survey',
    'paved',
    'motors',
    ...(localTraffic ? ['side', 'water', 'land'] : []),
  ]);
  const side = localTraffic ? row.side : 'right';
  if (side !== 'left' && side !== 'right') throw new Error('Choose left or right for traffic.');
  const surveyed = year(row.survey);
  const paved = year(row.paved),
    motors = year(row.motors);
  if (!(start < paved && paved <= motors && motors < surveyed))
    throw new Error('Give years in order, start < paved <= motors < survey.');
  items(row.trees);
  // Plot positions seed the unobserved years. Adding a row must never move the rest in time.
  const occupied = localTraffic ? occupancy() : undefined;
  const buildings = plots.flatMap((plot, i) => {
    const [style, count, observed, outer, ...holes] = items(plot);
    const facade = choices[integer(style)];
    if (!facade) throw new Error('Choose a style by its number, starting at zero.');
    const outline = offsets(outer, 3, across);
    occupied?.add(String(i), outline, { start });
    const yards = holes.map((hole) => offsets(hole, 3, across));
    const seed = seedIn(
      Math.round(Math.min(...outline.map((p) => p[0])) * 10),
      Math.round(Math.min(...outline.map((p) => p[1])) * 10),
    );
    const floors = count === null ? 1 + Math.floor(4 * thrown(seed, 0)) : integer(count);
    if (floors <= 0) throw new Error('Storeys must be positive or null if unknown.');
    const earliest = floors > 12 ? motors : paved;
    const built =
      observed === null ? earliest + Math.floor((surveyed - earliest) * thrown(seed, 1)) : year(observed);
    if (built < start || built > surveyed)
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

  occupied?.check();
  return records(
    buildings,
    streetLayers(roads, [
      { from: start, kind: 'track', sure: 'example' },
      { from: paved, kind: 'asphalt' },
    ]),
    streetActivity(roads, {
      traffic: { start: motors },
      side,
      fullTraffic: Math.min(motors + 50, surveyed),
      walkers: true,
      lamps: { start: paved },
    }),
  );
}
