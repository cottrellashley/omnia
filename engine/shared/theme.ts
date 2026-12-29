import type { Theme } from '../../contract/theme.ts';
import { hasGround } from '../../kit/looks/looks.ts';
import { hasPalette, inNumbers, lampsLit, PAINT_BYTES, PAINTS, type Paints } from '../../kit/looks/themes.ts';
import type { Chip } from '../gpu/chip.ts';
import { makeBufferPool } from '../gpu/pools.ts';
import type { Sight } from '../plan/eye.ts';
import type { Plan } from '../plan/plan.ts';
import { riseInTheMiddle } from './light.ts';

/* The theme that a picture is drawn in. It is a row of numbers on the chip, and every pass that asks for it reads those. */

export type { Theme };

export interface ThemeOnChip {
  readonly numbers: GPUBufferBinding;
  /** Whether it draws things to colours of its own. Each pass has a pipeline without that work. */
  readonly hasPalette: boolean;
  /** Whether it asks for more than the first shaders know of: a palette, or edges that are out of focus. */
  readonly asksForMore: boolean;
  /** Draws in this theme from now on. Gives back what it says to the passes that take no more than a number of it. */
  take(theme: Theme): Paints;
}

export function holdTheme(chip: Chip): ThemeOnChip {
  const pool = makeBufferPool(chip, 'theme', { slots: 1, bytes: PAINT_BYTES, usage: GPUBufferUsage.UNIFORM });
  let held: Paints | undefined;
  const isPainted = () => held !== undefined && hasPalette(held);
  return {
    numbers: pool.at(0),
    get hasPalette() {
      return isPainted();
    },
    get asksForMore() {
      return isPainted() || (held?.focus ?? 0) > 0;
    },
    take(theme) {
      const paints = paintsOf(theme);
      if (paints !== held) pool.write(0, inNumbers(paints));
      held = paints;
      return paints;
    },
  };
}

/** The survey is never drawn. So nobody sees which paints it has. */
function paintsOf(theme: Theme): Paints {
  return theme === 'survey' ? PAINTS.ink : PAINTS[theme];
}

/**
 * How a picture sees in a theme. The survey stays as a camera sees it, however close it comes. So does any picture of a
 * body that has no ground to draw. How many of the lamps on the ground are lit follows from how high the brightest lamp
 * stands over the middle of the picture.
 */
export function seenIn(theme: Theme, sight: Sight, plan: Pick<Plan, 'centre' | 'things' | 'lamps'>): Sight {
  const drawn = theme === 'survey' ? 0 : sight.drawn * groundIn(plan);
  const paints = paintsOf(theme);
  return { ...sight, drawn, inked: drawn * paints.ink[3], lit: lampsLit(riseInTheMiddle(plan), paints) };
}

/** How much of a ground the body in the middle of the picture has: 0 for a star, and 1 for a moon. It may change with time. */
function groundIn({ centre, things }: Pick<Plan, 'centre' | 'things'>): number {
  const ball = things.find(({ thing, ball }) => thing === centre?.thing && ball)?.ball;
  if (!ball) return 1;
  const { look, from } = ball;
  const has = Number(hasGround(look));
  return from ? has * from.gone + Number(hasGround(from.look)) * (1 - from.gone) : has;
}
