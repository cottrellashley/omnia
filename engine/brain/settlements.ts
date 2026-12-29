import type { TypicalHeader } from '../../contract/pages.ts';
import { compassAt, pairOf } from '../../contract/plane.ts';
import { type Settled, settledNear, type TownsOnPage, townReach } from '../../contract/settled.ts';
import { directionIn, type Tile } from '../../contract/tiles.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import { dateOfYear } from '../../contract/time/years.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import type { Settlements, Spot, StreetNet, TownWash } from '../plan/plan.ts';
import type { BallSeen } from './globe.ts';
import { tileUnder } from './tiles.ts';
import { into, lengthOf, times } from './vectors.ts';

const START = limits.pictures.groundRises.fromMetres;
const MAX = 32;
const near = new WeakMap<TownsOnPage, readonly ReturnType<typeof district>[]>();

/** Cache the last few search cells, independent of date, itinerary and zoom. Include a
 * whole cell's diagonal outside the widest search so the cache has no visible edge. */
function district(source: TownsOnPage, tile: Tile, radius: number, zero: number) {
  const at = pairOf(directionIn(tile, 0.5, 0.5));
  const within = START * 16 * 2.5 + (4 * radius) / 2 ** tile.level;
  const places = settledNear(source, radius, at, within).map((town) => ({
    town,
    up: compassAt(town.at).up,
    grew: town.grew.map(({ year, reach }) => [dateOfYear(year, zero).day, Math.round(reach)] as const),
  }));
  return { tile, radius, zero, places };
}
function ramp(value: number) {
  const f = Math.min(1, Math.max(0, value));
  return f * f * (3 - 2 * f);
}

/** Find the settlements that can leave a mark at this width. No geometry or
 * mesh pages. Pick by projected reach, fading to zero at the first excluded rank. */
export function settlementsNear(
  source: TownsOnPage,
  centre: Spot,
  radius: number,
  zero: number,
  date: ExactDate,
  width: number,
  streetNet?: (town: Settled, reach: number) => StreetNet | undefined,
): Settlements | undefined {
  const show = ramp((16 - width / START) / 8) * ramp((width / START - 0.35) / 0.47);
  if (!show || !source.years.length) return;
  const tile = tileUnder(6, centre);
  // A pan can cross a corner of four cells over and over.
  const cells = near.get(source) ?? [];
  let page = cells.find(
    (p) =>
      p.radius === radius &&
      p.zero === zero &&
      p.tile.x === tile.x &&
      p.tile.y === tile.y &&
      p.tile.face === tile.face,
  );
  if (!page) {
    page = district(source, tile, radius, zero);
    near.set(source, [page, ...cells.slice(0, 3)]);
  }
  const ranked: (TownWash & { score: number; town: Settled })[] = [];
  const pixel = width / 720;
  for (const { up, town, grew } of page.places) {
    const reach = townReach(grew, date.day);
    if (reach <= pixel) continue;
    const x = centre[0] - up[0],
      y = centre[1] - up[1],
      z = centre[2] - up[2];
    const away = Math.sqrt(x * x + y * y + z * z) * radius;
    const weight = ramp((2.5 * width + reach - away) / width) * ramp((reach / pixel - 1) / 3);
    // Prefer the visible centre among towns of the same measured size.
    const score = (reach * weight) / (1 + away / (width * 0.5 + reach));
    if (weight > 0) ranked.push({ up, town, chance: town.chance, reach, weight, score });
  }
  ranked.sort((a, b) => b.score - a.score || a.chance - b.chance);
  const last = ranked[MAX];
  const cut = last?.score ?? 0;
  const towns = ranked
    .slice(0, MAX)
    .flatMap(({ score, town, ...t }) => {
      const weight = t.weight * show * ramp((score - cut) / Math.max(pixel, cut * 0.4));
      if (!weight) return [];
      const net = streetNet?.(town, t.reach);
      return [{ ...t, weight, ...(net && { net }) }];
    })
    // Once admitted, the camera must never decide which town owns a tie.
    .sort((a, b) => a.chance - b.chance || a.up[0] - b.up[0] || a.up[1] - b.up[1] || a.up[2] - b.up[2]);
  if (!towns.length) return;
  const { east, north } = compassAt(pairOf(centre));
  return { east, north, span: 5 * width, radius, towns };
}
export function settlementsOn(
  { at, axes, wide, metre }: BallSeen,
  source: TownsOnPage,
  rules: TypicalHeader,
  date: ExactDate,
  streetNet?: (town: Settled, reach: number) => StreetNet | undefined,
) {
  const length = lengthOf(at);
  if (!length) return;
  const centre = into(axes, times(-1 / length, at));
  return settlementsNear(source, centre, rules.radius, rules.zero, date, wide / metre, streetNet);
}
