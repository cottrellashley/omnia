import type { ExactDate, Stretch } from '../../contract/time/dates.ts';
import { isBefore } from './time.ts';

/** A piece of date and scale: a stretch of time, and all widths from one to another, both of them included. */
export interface Piece {
  readonly dates: Stretch;
  readonly widths: readonly [smallest: number, largest: number];
}

/** One square of the grid, with everything that serves it. A square that nothing serves is a hole. */
export interface Square<Prepared extends Piece> extends Piece {
  readonly by: readonly Prepared[];
}

/**
 * Cuts date and scale at every start and end of what is prepared, and asks of each square of the grid what serves it.
 * Nothing starts or ends inside a square, so whatever serves a part of one serves all of it.
 */
export function cover<Prepared extends Piece>(
  whole: Piece,
  prepared: readonly Prepared[],
): readonly Square<Prepared>[] {
  const dates = cut(
    [whole.dates.from, whole.dates.to],
    prepared.flatMap(({ dates }) => [dates.from, dates.to]),
    inTime,
  );
  const widths = cut(
    whole.widths,
    prepared.flatMap(({ widths }) => widths),
    inWidth,
  );
  return dates.flatMap(([from, to]) => {
    return widths.map((widths) => {
      const square = { dates: { from, to }, widths };
      return { ...square, by: prepared.filter((piece) => serves(piece, square)) };
    });
  });
}

function serves({ dates, widths }: Piece, square: Piece): boolean {
  return (
    inTime(dates.from, square.dates.from) <= 0 &&
    inTime(square.dates.to, dates.to) <= 0 &&
    inWidth(widths[0], square.widths[0]) <= 0 &&
    inWidth(square.widths[1], widths[1]) <= 0
  );
}

/** Less than 0 where the first comes before the second. */
type Order<Place> = (first: Place, second: Place) => number;

const inTime: Order<ExactDate> = (first, second) =>
  Number(isBefore(second, first)) - Number(isBefore(first, second));
const inWidth: Order<number> = (first, second) => first - second;

/** Cuts a range at every place that lies inside it. */
function cut<Place>(
  [start, end]: readonly [Place, Place],
  places: readonly Place[],
  order: Order<Place>,
): [from: Place, to: Place][] {
  const ranges: [Place, Place][] = [];
  let from = start;
  for (const to of [...places, end].toSorted(order)) {
    if (order(from, to) >= 0 || order(to, end) > 0) continue;
    ranges.push([from, to]);
    from = to;
  }
  return ranges;
}
