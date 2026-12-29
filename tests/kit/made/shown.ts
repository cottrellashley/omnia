import { coverOfLayer } from '../../../contract/made.ts';
import type { Offset } from '../../../contract/plane.ts';
import type { Direction, Tile } from '../../../contract/tiles.ts';
import { coverAt, layerIn } from '../../../kit/templates/cover/packed.ts';
import { staysMade } from '../../../kit/templates/typical/page.ts';
import { placedIn, type Sheet } from '../../../kit/templates/typical/placed.ts';
import { placeIn } from '../../../kit/templates/typical/surfaces.ts';
import type { GroundToMake } from '../../../kit/templates/typical/there.ts';
import { PLATE, RADIUS, RULES } from './rules.ts';
import { toldBy } from './told.ts';

/* Which cover a page of made ground shows at a place, read out of the lines of its pieces. */

const FROM = { day: -4e9, nanoseconds: 0 };

/** The covers of a tile, as whoever draws the page reads them, each with its line in metres round a place of its own. */
export function coversOf(made: GroundToMake, tile: Tile) {
  const page = staysMade(made, { holds: 'covers', of: RULES.of, plate: PLATE, tile, from: FROM });
  const pieces = toldBy(page).map(({ place, own, shape }) => {
    const { line, cuts = [] } = coverAt(page.stays.shapes, shape);
    return { sheet: placedIn(tile, place, RADIUS).sheet, line, cuts, layer: layerIn(own) };
  });
  return { made, pieces };
}

/** The way from the middle of the globe to a place on a sheet that touches it. */
export function wayFrom({ way, offsetOf }: Sheet, [right, ahead]: Offset): Direction {
  const [x, y] = [right / RADIUS, ahead / RADIUS];
  const out = Math.sqrt(1 - x * x - y * y);
  const along = (axis: Direction, own: number) => {
    const [ofRight, ofAhead] = offsetOf(axis);
    return (x * ofRight + y * ofAhead) / RADIUS + out * own;
  };
  return [along([1, 0, 0], way[0]), along([0, 1, 0], way[1]), along([0, 0, 1], way[2])];
}

/** Which cover lies highest at a place of the tile, as the page has it. */
export function shownAt(
  { pieces }: ReturnType<typeof coversOf>,
  tile: Tile,
  [across, up]: Offset,
): number | undefined {
  const { way } = placeIn(tile, across, up);
  let highest = -1;
  for (const { sheet, line, layer } of pieces) {
    if (layer > highest && goesRound(line, sheet.offsetOf(way))) highest = layer;
  }
  return highest < 0 ? undefined : coverOfLayer(highest);
}

function goesRound(line: readonly Offset[], [x, y]: Offset): boolean {
  let times = 0;
  let [fromX, fromY] = line.at(-1) as Offset;
  for (const [toX, toY] of line) {
    const side = (toX - fromX) * (y - fromY) - (x - fromX) * (toY - fromY);
    if (fromY <= y && toY > y && side > 0) times += 1;
    if (fromY > y && toY <= y && side < 0) times -= 1;
    [fromX, fromY] = [toX, toY];
  }
  return times !== 0;
}
