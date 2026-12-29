import { dot } from '../../../contract/directions.ts';
import { compassAt, pairOf } from '../../../contract/plane.ts';
import { QUARTER } from '../../../contract/towns.ts';
import { settlementSeed } from '../../../kit/templates/typical/town/near.ts';
import { streetAxes } from '../../../kit/templates/typical/town/plan.ts';
import type { Settlements, Spot } from '../../plan/plan.ts';
import type { Rows } from '../../plan/rows.ts';

/** One bit per settlement, in the cells in which it can possibly appear. The
 * shader reads just that list at a spot, independent of the global town count. */
const ACROSS = 16;
const HEADER = 8,
  WORDS = 12;
export function putSettlements(table: Rows, { radius, east, north, span, towns }: Settlements): number {
  if (!towns.length || towns.length > 32) return 0;
  const offset = table.add(HEADER + ACROSS * ACROSS + towns.length * WORDS);
  if (offset === undefined) return 0;
  const scale = radius / span;
  table.broken(offset, ...east, scale, ...north, radius / QUARTER);
  const cells = offset + HEADER;
  const rows = table.written;
  for (const [i, town] of towns.entries()) {
    const { up, reach, chance, weight } = town;
    const column = (axis: Spot) => ACROSS * (0.5 + dot(axis, up) * scale);
    const x = column(east),
      y = column(north),
      r = (ACROSS * (reach + 2)) / span;
    for (let row = Math.max(0, Math.floor(y - r)); row <= Math.min(ACROSS - 1, Math.floor(y + r)); row++) {
      for (let col = Math.max(0, Math.floor(x - r)); col <= Math.min(ACROSS - 1, Math.floor(x + r)); col++) {
        const at = cells + row * ACROSS + col;
        rows[at] = (rows[at] ?? 0) | (1 << i);
      }
    }
    const [s, c] = streetAxes(settlementSeed(chance));
    const frame = compassAt(pairOf(up));
    const axis = (right: number, along: number) =>
      frame.east.map((n, index) => right * n + along * (frame.north[index] ?? 0));
    table.broken(
      cells + ACROSS * ACROSS + i * WORDS,
      ...up,
      reach / QUARTER,
      ...axis(c, -s),
      weight,
      ...axis(s, c),
      chance,
    );
  }
  return offset + 1;
}
