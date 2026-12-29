import type { Theme } from '../../contract/theme.ts';
import { hasGround } from '../../kit/looks/looks.ts';
import {
  hasPalette,
  inNumbers,
  lampsLit,
  mixOf,
  PAINT_BYTES,
  PAINTS,
  type Paints,
} from '../../kit/looks/themes.ts';
import type { Chip } from '../gpu/chip.ts';
import { makeBufferPool } from '../gpu/pools.ts';
import type { Sight } from '../plan/eye.ts';
import type { Plan } from '../plan/plan.ts';
import { riseInTheMiddle } from './light.ts';

/* The theme that a picture is drawn in. It is a row of numbers on the chip, and every pass that asks for it reads those. */

export type { Theme };

/** What a picture is painted in: one theme, or some of them, each for a share, while one goes over into another. */
export type Painted = Theme | readonly ThemeShare[];

export interface ThemeShare {
  readonly theme: Theme;
  /** How much it counts beside the others. All of them together count as 1. */
  readonly counts: number;
}

export interface ThemeOnChip {
  readonly numbers: GPUBufferBinding;
  /** Whether it draws things to colours of its own. Each pass has a pipeline without that work. */
  readonly hasPalette: boolean;
  /**
   * Whether it asks for more than the first shaders know of: a palette, or edges that are out of focus. A theme asks for it
   * from the picture on in which it begins to come in, before anything of it shows.
   */
  readonly asksForMore: boolean;
  /** Draws like this from now on. Gives back what it says to the passes that take no more than a number of it. */
  take(painted: Painted): Paints;
}

export function holdTheme(chip: Chip): ThemeOnChip {
  const pool = makeBufferPool(chip, 'theme', { slots: 1, bytes: PAINT_BYTES, usage: GPUBufferUsage.UNIFORM });
  let taken: Painted | undefined;
  let paints: Paints = PAINTS.ink;
  return {
    numbers: pool.at(0),
    get hasPalette() {
      return hasPalette(paints);
    },
    get asksForMore() {
      return sharesOf(taken ?? 'ink').some(({ theme }) => {
        return theme !== 'survey' && (hasPalette(PAINTS[theme]) || PAINTS[theme].focus > 0);
      });
    },
    take(painted) {
      if (painted !== taken) {
        paints = paintsOf(painted);
        pool.write(0, inNumbers(paints));
      }
      taken = painted;
      return paints;
    },
  };
}

function sharesOf(painted: Painted): readonly ThemeShare[] {
  return typeof painted === 'string' ? [{ theme: painted, counts: 1 }] : painted;
}

/** How much of a picture is drawn where all of it could be. The survey never is, so its share stays as a camera sees it. */
function drawnIn(painted: Painted): number {
  return sharesOf(painted).reduce((sum, { theme, counts }) => sum + (theme === 'survey' ? 0 : counts), 0);
}

/** The survey has no paints. While it comes or goes, whatever is drawn has those of the others. */
function paintsOf(painted: Painted): Paints {
  const drawn = sharesOf(painted).flatMap(({ theme, counts }) => {
    return theme === 'survey' || counts <= 0 ? [] : [{ paints: PAINTS[theme], counts }];
  });
  const [first, ...others] = drawn;
  if (!first) return PAINTS.ink;
  if (others.length === 0) return first.paints;
  const all = drawnIn(painted);
  return mixOf(drawn.map(({ paints, counts }) => ({ paints, counts: counts / all })));
}

/**
 * How a picture sees in what it is painted in. The survey stays as a camera sees it, however close it comes. So does any picture of a
 * body that has no ground to draw. How many of the lamps on the ground are lit follows from how high the brightest lamp
 * stands over the middle of the picture.
 */
export function seenIn(
  painted: Painted,
  sight: Sight,
  plan: Pick<Plan, 'centre' | 'things' | 'lamps'>,
): Sight {
  const drawn = drawnIn(painted) * sight.drawn * groundIn(plan);
  const paints = paintsOf(painted);
  return {
    ...sight,
    drawn,
    inked: drawn * paints.ink[3],
    lit: lampsLit(riseInTheMiddle(plan), paints),
    litByDay: drawn * paints.lamps[3],
  };
}

/** How much of a ground the body in the middle of the picture has: 0 for a star, and 1 for a moon. It may change with time. */
function groundIn({ centre, things }: Pick<Plan, 'centre' | 'things'>): number {
  const ball = things.find(({ thing, ball }) => thing === centre?.thing && ball)?.ball;
  if (!ball) return 1;
  const { look, from } = ball;
  const has = Number(hasGround(look));
  return from ? has * from.gone + Number(hasGround(from.look)) * (1 - from.gone) : has;
}
