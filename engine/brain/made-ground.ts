import type { TileEntry } from '../../contract/directory.ts';
import { HEIGHTS } from '../../contract/heights.ts';
import type { StaysPage } from '../../contract/lives.ts';
import { type Made, nameOfMade } from '../../contract/made.ts';
import type { GroundOutside, LayerOutside, Outside, TypicalOutside } from '../../contract/outside.ts';
import { NO_PLATE } from '../../contract/places.ts';
import { pairOf } from '../../contract/plane.ts';
import type { Tile } from '../../contract/tiles.ts';
import { addSpan, type ExactDate, type Stretch, spanOf } from '../../contract/time/dates.ts';
import { isThere } from '../../contract/time/life.ts';
import type { Known } from '../plan/known.ts';
import type { Directory, Said } from './entries.ts';
import type { BallSeen } from './globe.ts';
import type { GroundOnBall } from './land.ts';
import { into, lengthOf, times } from './vectors.ts';

/*
 * The ground of a ball where nobody has described it.
 *
 * The visitor's own machine makes it, by the rules that the ball has (`contract/made.ts`). It has no page of the directory:
 * what a tile shows is told by the name of its page, and that follows from the rules, the tile and the date. So nobody waits
 * to hear which pages there are.
 */

/** A ground that is made by rules. */
export interface MadeGround {
  readonly by: TypicalOutside;
  /** What all of its pages have in common. */
  readonly pages: Pick<Made, 'of' | 'rules' | 'plate' | 'piece'>;
  /** The dates for which its pages are made. */
  readonly dates: Stretch;
}

const A_NANOSECOND = spanOf(1n);

/** The name of the ground, and that of the map which says what covers it. */
const NAME = 'typical ground';

/**
 * The made ground of each ball. A ground that somebody has described always comes before it, so where any of that is in the
 * picture there is none.
 */
export function madeGroundsOn(
  known: Known,
  date: ExactDate,
  balls: readonly BallSeen[],
  described: readonly GroundOnBall[],
): readonly GroundOnBall[] {
  return balls.flatMap((ball): GroundOnBall[] => {
    const { typical } = ball.outside;
    if (!typical || !isThere(date, typical.life) || described.some((on) => on.ball === ball)) return [];
    const { outside, ground } = asGround(ball.outside, typical);
    const far = lengthOf(ball.at);
    // It lies all round the ball. So its middle may be wherever the eye looks, and its rim is never seen.
    const middle = pairOf(into(ball.axes, times(-1 / far, ball.at)));
    const { start, end } = typical.life;
    return [
      {
        ball,
        outside,
        ground,
        place: { ground: middle, plate: NO_PLATE },
        there: 1,
        made: {
          by: typical,
          pages: { of: ball.outside.id, rules: typical.rules.page, plate: NO_PLATE, piece: 0 },
          dates: { from: start.date, to: end?.date ?? addSpan(known.release.present, A_NANOSECOND) },
        },
      },
    ];
  });
}

const AS_GROUNDS = new WeakMap<TypicalOutside, Pick<GroundOnBall, 'outside' | 'ground'>>();

/** The rules of a ball as whoever looks at a ground needs them. They stay the same from picture to picture. */
function asGround(ball: Outside, typical: TypicalOutside): Pick<GroundOnBall, 'outside' | 'ground'> {
  const known = AS_GROUNDS.get(typical);
  if (known) return known;
  const { life, heights } = typical;
  const radius = Math.max(...(ball.body?.phases ?? []).map(({ radius }) => radius), 1);
  const ground: GroundOutside = {
    name: NAME,
    across: 4 * radius,
    heading: 0,
    life,
    highest: heights.highest,
    heights,
  };
  const layers = typical.layers.map((made): LayerOutside => {
    return {
      name: NAME,
      look: '',
      change: 'jumps',
      shown: 'always',
      carriers: [],
      ...(made && { material: made.material, ...(made.state && { states: [{ state: made.state }] }) }),
    };
  });
  const map = { name: NAME, detail: 1, life, plates: [], finest: 0, layers };
  const all = { outside: { ...ball, maps: [map] }, ground };
  AS_GROUNDS.set(typical, all);
  return all;
}

const NOTHING_THERE: Said = { missing: [] };

/** What the directory would say of the heights of a made ground, if there were one. */
export function directoryOfMade({ by, pages, dates }: MadeGround): Directory {
  const met = new Map<string, Said>();
  const saidOf = (tile: Tile): Said => {
    if (tile.level < by.heights.coarsest || tile.level > by.heights.finest) return NOTHING_THERE;
    const page = nameOfMade({ holds: 'heights', ...pages, tile });
    const known = met.get(page);
    if (known) return known;
    const entry: TileEntry = {
      layer: HEIGHTS,
      tile,
      halved: 0,
      cuts: [{ from: dates.from, page, bytes: 0 }],
      end: dates.to,
    };
    const said = { of: { entries: [entry], isCut: true }, missing: [] };
    met.set(page, said);
    return said;
  };
  return { tilesOf: () => ({ ask: saidOf, look: saidOf }), asked: () => [] };
}

/** The pages with what lies and stands on a made ground, for the tiles that `tilesOf` finds of each level. */
export function pagesOfMade(
  { by, pages, dates }: MadeGround,
  least: number,
  tilesOf: (level: number, reach: number) => readonly Tile[],
): readonly StaysPage[] {
  const heights = [Math.floor(by.heights.lowest), Math.ceil(by.heights.highest)] as const;
  return by.sets.flatMap(({ level, largest, reach }) => {
    if (largest < least) return [];
    return tilesOf(level, reach).map((tile): StaysPage => {
      const page = nameOfMade({ holds: 'stays', ...pages, tile });
      return { page, bytes: 0, tile, heights, dates, largest, reach, models: [] };
    });
  });
}
