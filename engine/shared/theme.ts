import type { Theme } from '../../contract/theme.ts';
import { hasPalette, inNumbers, PAINT_BYTES, PAINTS, type Paints } from '../../kit/looks/themes.ts';
import type { Chip } from '../gpu/chip.ts';
import { makeBufferPool } from '../gpu/pools.ts';
import type { Sight } from '../plan/eye.ts';

/* The theme that a picture is drawn in. It is a row of numbers on the chip, and every pass that asks for it reads those. */

export type { Theme };

export interface ThemeOnChip {
  readonly numbers: GPUBufferBinding;
  /** Whether it draws things to colours of its own. Each pass has a pipeline without that work. */
  readonly hasPalette: boolean;
  /** Draws in this theme from now on. Gives back what it says to the passes that take no more than a number of it. */
  take(theme: Theme): Paints;
}

export function holdTheme(chip: Chip): ThemeOnChip {
  const pool = makeBufferPool(chip, 'theme', { slots: 1, bytes: PAINT_BYTES, usage: GPUBufferUsage.UNIFORM });
  let held: Paints | undefined;
  return {
    numbers: pool.at(0),
    get hasPalette() {
      return held !== undefined && hasPalette(held);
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

/** How a picture sees in a theme. The survey stays as a camera sees it, however close it comes. */
export function seenIn(theme: Theme, sight: Sight): Sight {
  const drawn = theme === 'survey' ? 0 : sight.drawn;
  return { ...sight, drawn, inked: drawn * paintsOf(theme).ink[3] };
}
