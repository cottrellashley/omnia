import limits from '../../limits/limits.json' with { type: 'json' };
import type { Stop } from '../plan/plan.ts';

/** A picture that lies ahead. */
export interface Picture<T> {
  /**
   * The level that it is drawn at. Ground that lies wholly beside the picture has one as well, which is the one that it would
   * be drawn at there. Without any ground it is 0.
   */
  readonly level: number;
  /**
   * All that it shows of its ground, cut at its own level or at a coarser one, nearest to its middle first. What it shows
   * at a coarser level costs little once a finer one has been asked for.
   */
  at(level: number): readonly T[];
}

export interface Ahead<T> {
  /**
   * What is shown so many ms after the moment at which a page that is asked for now can be drawn, if the view goes on as
   * it goes now.
   */
  after(ms: number): Picture<T>;
  /** What the picture of now would show if it were so many times as wide. */
  wider(times: number): Picture<T>;
}

/** A tile to ask for. */
export interface Wanted<T> {
  readonly tile: T;
  /** It is wanted for the date of the picture that lies so many ms ahead. */
  readonly after: number;
}

/** How far apart the pictures lie that are looked at, in ms. What is out of the picture that soon is not worth asking for. */
export const STEP = 150;

/** How many levels coarser than its picture a tile can be and still be true, stretched as far as the limit allows. */
const STILL_TRUE = Math.log2(limits.pictures.stretch.upToTimes);

/**
 * The tiles of a map to ask for next, first things first. Whoever asks takes as many as the line has room for, and
 * starts anew as the view moves on.
 *
 * `isComing` says whether a tile is here or on its way, with what it shows at the date of that picture. It has to say so
 * at once of each tile that was taken from here, and always of one that the release does not have.
 *
 * The order comes in three parts, with a `pause` between two of them. There, whoever asks may stop until the next picture
 * is drawn, and go on then. The brain has 2 ms for a picture, and the whole order may take more than the plan leaves of
 * that. Decision note D-0160 has the numbers. Before each picture that it looks at there is a `breath`, where it may stop as
 * well.
 */
export function* nextTiles<T>(
  ahead: Ahead<T>,
  isComing: (tile: T, after: number) => boolean,
): Generator<Wanted<T> | Stop, void> {
  const gone = new Map<Picture<T>, Set<number>>();
  const [now, soon, later] = [ahead.after(0), ahead.after(STEP), ahead.after(2 * STEP)];
  const own = Math.min(now.level, soon.level);
  soon.at(own);
  // Before all else no place may be without a tile that is still true.
  yield* missing(soon, soon.level - STILL_TRUE, STEP);
  yield* missing(later, later.level - STILL_TRUE, 2 * STEP);
  // Then the picture itself, as far as a step later still shows it, and the tiles right over it that it is mixed with.
  yield* missing(soon, own, 0);
  yield* missing(soon, own - 1, 0);
  // On the way in the next level comes for all of a picture at once. So it is asked for before the picture needs it.
  const next = Math.min(soon.level, later.level);
  if (next > own) yield* missing(later, next, STEP);
  yield 'pause';
  // The picture after that comes next as well, where it needs finer ones.
  const last = ahead.after(3 * STEP);
  const further = Math.min(later.level, last.level);
  if (further > own) yield* missing(last, further, 2 * STEP);
  // Then what lies round it, for a drag and for the way out.
  const round = ahead.wider(2);
  yield* missing(round, round.level - 1, 0);
  yield 'pause';
  for (const times of [4, 8, 16]) {
    const wider = ahead.wider(times);
    yield* missing(wider, wider.level - STILL_TRUE, 0);
  }
  // Then what lies further on.
  yield* missing(later, Math.min(soon.level, later.level), STEP);
  yield* missing(last, further, 2 * STEP);

  /** What is not coming yet of a picture, cut at a level. In a view that stands still, more than one picture is the same. */
  function* missing(
    picture: Picture<T>,
    level: number,
    after: number,
  ): Generator<Wanted<T> | 'breath', void> {
    const at = Math.max(0, level);
    const levels = gone.get(picture) ?? new Set();
    if (levels.has(at)) return;
    gone.set(picture, levels.add(at));
    yield 'breath';
    for (const tile of picture.at(at)) if (!isComing(tile, after)) yield { tile, after };
  }
}
