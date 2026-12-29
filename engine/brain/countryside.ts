import { type KnownOnPage, type UsedBetween, usedBetween } from '../../contract/known-ground.ts';
import type { Pair } from '../../contract/places.ts';
import { pairOf } from '../../contract/plane.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import { shareGone } from '../../contract/time/notches.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import type { Countryside } from '../plan/plan.ts';
import type { BallSeen } from './globe.ts';
import { into, lengthOf, times } from './vectors.ts';

/** The same regional cell centres and dates as knownAt. One entry per map,
 * even during a long journey. The two ends stay put while the date moves. */
const last = new WeakMap<KnownOnPage, ReturnType<typeof district>>();
const SIDE = 16;
const empty = new Float32Array(SIDE * SIDE * 2);
function district(used: UsedBetween, farmed: string, column: number, row: number) {
  const cells = new Float32Array(2 * SIDE * SIDE);
  for (let i = 0; i < SIDE * SIDE; i++) {
    const x = column + (i % SIDE);
    const y = Math.min(used.across / 2 - 1, Math.max(0, row + Math.floor(i / SIDE)));
    const [before, after] = used.shareIn(farmed, x, y);
    cells[2 * i] = before;
    cells[2 * i + 1] = after;
  }
  return { column, row, from: used.from, cells, farmed };
}

/** Field boundaries are a suggestion only. Do not generate a second set of
 * parcels or infer cultivation at a time with no map. */
export function workedAt(
  source: KnownOnPage,
  place: Pair,
  date: ExactDate,
  farmed: string,
): Countryside | undefined {
  const used = usedBetween(source, date);
  if (!used?.across || !source.used.kinds.includes(farmed)) return;
  const { from, to, across } = used;
  const column = Math.floor((place[0] / 360 + 0.5) * across - 0.5) - SIDE / 2 + 1;
  const row = Math.floor((0.25 - place[1] / 360) * across - 0.5) - SIDE / 2 + 1;
  let area = last.get(source);
  if (!area || area.column !== column || area.row !== row || area.from !== from || area.farmed !== farmed) {
    area = district(used, farmed, column, row);
    last.set(source, area);
  }
  return { column, row, across, cells: area.cells, gone: from === to ? 0 : shareGone(from, to, date) };
}
export function countrysideOn(
  { at, axes, wide, metre }: BallSeen,
  source: KnownOnPage,
  radius: number,
  date: ExactDate,
  farmed: string,
) {
  const length = lengthOf(at);
  const width = wide / metre;
  const size = width / limits.pictures.groundRises.fromMetres;
  if (!length || size <= 0.35 || size >= 16) return;
  const centre = into(axes, times(-1 / length, at));
  const place = pairOf(centre);
  const first = source.used.dates[0]?.date;
  if (!first) return;
  // Before any land was worked, the same relief and woodland must be
  // visible. The blank grid is a drawing aid, never returned as evidence.
  const sampled = workedAt(source, place, date, farmed);
  const firstMap = sampled ?? workedAt(source, place, first, farmed);
  if (!firstMap) return;
  const map = sampled ?? { ...firstMap, cells: empty };
  // Fade the entire wash before the visible area could leave its source
  // window, including at high latitudes. Always sample in globe coordinates.
  const cells =
    (width * map.across) / (2 * Math.PI * radius * Math.max(0.00001, Math.hypot(centre[0], centre[1])));
  const strength = Math.max(0, Math.min(1, (size - 0.35) / 0.47, (16 - size) / 8, 3 - cells));
  return strength > 0 ? { ...map, strength, radius } : undefined;
}
