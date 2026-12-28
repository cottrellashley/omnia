import type { Id } from '../../contract/names.ts';
import type { MapOutside } from '../../contract/outside.ts';
import type { Tile } from '../../contract/tiles.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import type { View, Window } from '../../contract/view.ts';
import type { Known } from '../plan/known.ts';
import type { Need, Plan, TiledLayer } from '../plan/plan.ts';
import { linksAt } from './cuts.ts';
import { directoryOf, type Says } from './entries.ts';
import { type Hand, turnBy } from './hand.ts';
import { zoomTo } from './moves.ts';
import { nextTiles, STEP } from './order.ts';
import { atLevelInTime } from './pace.ts';
import { planOf } from './plan.ts';
import { runTo } from './time.ts';

/*
 * What to ask for next, first things first.
 *
 * `order.ts` puts the tiles of one map in order, by decision note D-0066. Here stands what it goes by: the pictures that
 * lie ahead of a view, and the pages that each of their tiles is read from.
 */

/** How a view goes on from now, if nobody does anything else. Its date runs at the pace of the view. */
export interface Going {
  /** By how many powers of ten it gets wider in a second. On the way in that is less than 0. */
  readonly zoom: number;
  /** How far the hand goes in a second. */
  readonly hand: Hand;
}

export const AT_REST: Going = { zoom: 0, hand: [0, 0] };

/**
 * The view so many ms from now. A view that stands still stays the same one, and so does one of which it is not known yet
 * what it is about, because no move of it is made before that.
 */
export function viewAfter(known: Known, view: View, window: Window, { zoom, hand }: Going, ms: number): View {
  const run = { from: view.date, pictures: Math.round(ms), aSecond: 1000 };
  const later = runTo(known, view, run)?.view ?? view;
  const wide = (zoom !== 0 && zoomTo(known, later, later.width * 10 ** ((zoom * ms) / 1000))) || later;
  const [right, up] = [(hand[0] * ms) / 1000, (hand[1] * ms) / 1000];
  return right === 0 && up === 0 ? wide : turnBy(known, wide, window, [right, up]);
}

/**
 * The pages to ask for next. Whoever loads takes as many as the line has room for, and starts anew as the view moves on
 * or as a page of the directory comes.
 *
 * `wait` is how many ms it takes until a page that is asked for now can be drawn. `isComing` says whether a page is here
 * or on its way. It is asked about every page that is wanted, in the order in which they matter. So whoever answers can
 * count a page that is here as used, and can stop once the pages asked about fill the room.
 */
export function* nextPages(
  known: Known,
  view: View,
  window: Window,
  { going, wait }: { readonly going: Going; readonly wait: number },
  isComing: (page: Need) => boolean,
): Generator<Need, void> {
  const planFor = keptBy((view: View) => planOf(known, view, window));
  const after = (ms: number) => planFor(viewAfter(known, view, window, going, wait + ms));
  const first = viewAfter(known, view, window, going, wait);
  const wider = (times: number) => planFor(zoomTo(known, first, view.width * times) ?? first);

  const soon = [after(0), after(STEP), after(2 * STEP)];
  // Until it is known what is there, nobody can say which tiles are wanted.
  for (const page of soon.flatMap(({ needs }) => needs)) {
    if (isOfThings(page) && !isComing(page)) yield page;
  }
  const bodies = new Set(soon.flatMap(({ globes }) => globes.map(({ of }) => of)));
  const orders = [...bodies].flatMap((of) => {
    return (known.outside(of)?.maps ?? []).map((map) => {
      return nextOn(known, of, map, { after, wider }, isComing);
    });
  });
  yield* inTurn(orders);
}

/** Whether a page says what is there, and not what a map shows. */
function isOfThings(page: Need): boolean {
  return 'outsides' in page || ('directory' in page && page.directory.holds !== 'tiles');
}

/** The plans of the pictures that lie ahead: after so many ms, and with a view that is so many times as wide. */
interface Plans {
  after(ms: number): Plan;
  wider(times: number): Plan;
}

/** A tile of one layer, as a picture that lies ahead wants it. */
interface Piece extends Tile {
  readonly says: Says;
  readonly halved: number;
  readonly date: ExactDate;
}

/** The pages of one map to ask for next. */
function* nextOn(
  known: Known,
  of: Id,
  { name, finest }: MapOutside,
  { after, wider }: Plans,
  isComing: (page: Need) => boolean,
): Generator<Need, void> {
  const directory = directoryOf(known, of, name);
  const piecesIn = keptBy(({ globes, date }: Plan) => {
    const layers = globes.find((globe) => globe.of === of)?.layers.filter(({ map }) => map === name) ?? [];
    return piecesOf(layers, date, ({ layer, plate }) => directory.tilesOf(layer, plate));
  });
  const ahead = {
    after: (ms: number) => piecesIn(after(ms)),
    wider: (times: number) => piecesIn(wider(times)),
  };
  for (const { tile } of nextTiles(ahead, (piece) => pagesOf(piece, finest).every(isComing))) {
    for (const page of pagesOf(tile, finest)) if (!isComing(page)) yield page;
  }
}

/** The tiles of some layers in a picture, from its middle outward. Those of all the layers at one place come together. */
function piecesOf(
  layers: readonly TiledLayer[],
  date: ExactDate,
  saysOf: (layer: TiledLayer) => Says,
): readonly Piece[] {
  const said = layers.map((layer) => ({ ...layer, says: saysOf(layer) }));
  const most = Math.max(0, ...layers.map(({ tiles }) => tiles.length));
  return Array.from({ length: most }).flatMap((_, at) => {
    return said.flatMap(({ tiles, says, halved }): Piece[] => {
      const seen = tiles[at];
      return seen ? [{ ...seen.tile, says, halved, date }] : [];
    });
  });
}

/**
 * The pages that a tile is read from at a date. With them comes the page of the directory that says what its quarters
 * show, so that nobody waits for that on the way in. Until the directory says what the tile shows, it is the pages that
 * will say so.
 */
function pagesOf(piece: Piece, finest: number): readonly Need[] {
  const { says, halved, date, face, level, x, y } = piece;
  const { of, missing } = says.look(piece);
  if (missing.length > 0) return missing.map((directory) => ({ directory }));
  const entry = of && atLevelInTime(of.entries, halved);
  const pages: Need[] = entry ? linksAt(entry, date).map(({ page, bytes }) => ({ tile: page, bytes })) : [];
  if (!of?.isCut || level === finest) return pages;
  const quarter = says.look({ face, level: level + 1, x: 2 * x, y: 2 * y });
  return [...pages, ...quarter.missing.map((directory) => ({ directory }))];
}

/** Takes one from each of them in turn, until none has any more. */
function* inTurn<One>(all: readonly Iterator<One, void>[]): Generator<One, void> {
  let left = all;
  while (left.length > 0) {
    const still: Iterator<One, void>[] = [];
    for (const one of left) {
      const next = one.next();
      if (next.done) continue;
      yield next.value;
      still.push(one);
    }
    left = still;
  }
}

/** A function that works out each answer once. */
function keptBy<Of extends object, Answer>(work: (of: Of) => Answer): (of: Of) => Answer {
  const answers = new Map<Of, Answer>();
  return (of) => {
    const answer = answers.get(of) ?? work(of);
    answers.set(of, answer);
    return answer;
  };
}
