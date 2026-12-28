import { between, draw, heldIn, lasting, numberOf } from './draws.ts';
import type { Box, Point } from './facts.ts';
import type { Habits, House } from './habits.ts';
import type { Gone, Rules } from './plots.ts';

/*
 * The farms outside of the towns.
 *
 * Each had its house and its barn, from when the land was cleared until the town reached it. Nobody has kept where they
 * all stood, so they are spread evenly, and no two by the same step.
 */

export function farmsIn([west, south, east, north]: Box, rules: Rules): Gone[] {
  const { habits, dates } = rules;
  const { apart, house, barn } = habits.farms;
  const farms: Gone[] = [];
  for (let column = Math.floor(west / apart) - 1; column * apart < east; column += 1) {
    for (let row = Math.floor(south / apart) - 1; row * apart < north; row += 1) {
      const own = numberOf(`farm/${column}/${row}`);
      const [x, y] = [(column + 0.1 + 0.8 * draw(own, 0)) * apart, (row + 0.1 + 0.8 * draw(own, 1)) * apart];
      if (x < west || x >= east || y < south || y >= north || !isLand([x, y], rules)) continue;
      const from = dates.clearedAt(x, y) + lasting(heldIn(habits.wait, dates.clearedAt(x, y)), draw(own, 2));
      const to = Math.min(dates.settledAt(x, y), habits.last);
      const way: Point = draw(own, 3) < 0.5 ? [1, 0] : [0.96, 0.28];
      const behind: Point = [x - way[1] * 26 + way[0] * 9, y + way[0] * 26 + way[1] * 9];
      farms.push(...buildings(`${own}/house`, house, [x, y], way, from, to, habits));
      farms.push(...buildings(`${own}/barn`, barn, behind, way, from + 1, to, habits));
    }
  }
  return farms;
}

/** Old and dry land, and none that was filled later. */
function isLand([x, y]: Point, { dates }: Rules): boolean {
  const { cells, land } = dates.reach;
  const cell = cells.at(x, y);
  return cell >= 0 && land[cell] !== 0 && dates.groundAt(x, y) === 0 && !dates.isWetToday(x, y);
}

/** A building of a farm, and those that took its place. */
function buildings(
  id: string,
  name: string,
  at: Point,
  way: Point,
  first: number,
  until: number,
  habits: Habits,
): Gone[] {
  const sort = habits.houses.findIndex((house) => house.name === name);
  const { width, depth, floors, floor, half, roof, gable } = habits.houses[sort] as House;
  const own = numberOf(id);
  const standing: Gone[] = [];
  let from = first;
  for (let turn = 0; turn < 8 && until - from > 5; turn += 1) {
    const chance = (which: number) => draw(own, turn * 8 + which);
    const to = Math.min(until, from + 10 + lasting(half, chance(0)));
    const [wide, deep] = [between(width, chance(1)), between(depth, chance(2))];
    standing.push({
      id: `${own}.${turn}`,
      sort,
      at,
      way,
      width: wide,
      depth: deep,
      height: floors[0] * floor + 0.6,
      rise: roof === 'flat' ? 0 : (gable === 'to the street' ? wide : deep) * 0.42,
      chance: chance(3),
      from,
      to,
    });
    from = to + 1;
  }
  return standing;
}
