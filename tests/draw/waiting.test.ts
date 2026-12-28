import { describe, expect, test } from 'vitest';
import type { Globe, Need, Plan, ThingSeen } from '../../engine/plan/plan.ts';
import { toldOf } from '../../engine/plan/waiting.ts';
import { ballOf, lampOf, planOf } from './hand-made.ts';

/* How much of the ground of a ball may be drawn while pages are on their way. */

const WINDOW = { width: 160, height: 90 };
const LAMPS = [lampOf('sun', [0, 0, 1000])];
const OUTSIDES: Need = { outsides: 'of the parent' };
/** A page of the directory that says which tiles there are. */
const TILES: Need = {
  directory: {
    release: 'made',
    holds: 'tiles',
    of: 'block:made/here',
    part: 'map',
    tile: { face: 0, level: 0, x: 0, y: 0 },
    piece: 0,
  },
};
const TILE: Need = { tile: 'a tile', bytes: 1000 };

function told(ball: ThingSeen, shows: Partial<Plan>) {
  return toldOf(planOf(WINDOW, { things: [ball], ...shows }), ball);
}

/** The same ball as one of the globes of a plan, with its crossing to the tiles so far gone. */
function asGlobe(ball: ThingSeen, gone: number): Pick<Plan, 'globes'> {
  const { thing, at, radius } = ball;
  const globe: Globe = { of: thing, gone, at, radius, axes: ball.ball?.axes as Globe['axes'], layers: [] };
  return { globes: [globe] };
}

describe('the ground of a ball', () => {
  const here = ballOf('here', [0, 0, 0], 0.4);
  const waits = ballOf('waits', [0, 0, 0], 0.4, { ball: { areLooksHeld: false } });
  const globe = { ...waits, drawn: 'globe' } as const;

  test('shows once its looks and a lamp are here, also while finer tiles are on their way', () => {
    expect(told(here, { lamps: LAMPS })).toBe('all');
    expect(told(here, { lamps: LAMPS, needs: [TILE, OUTSIDES] })).toBe('all');
  });

  test('does not show while its looks are not here, but for what its tiles tell once they are all that shows', () => {
    expect(told(waits, { lamps: LAMPS, needs: [OUTSIDES] })).toBe('nothing');
    expect(told(globe, { lamps: LAMPS, needs: [OUTSIDES], ...asGlobe(globe, 0.7) })).toBe('nothing');
    expect(told(globe, { lamps: LAMPS, needs: [OUTSIDES], ...asGlobe(globe, 1) })).toBe(
      'what its tiles tell',
    );
  });

  test('is not taken for night while a page may still bring a lamp', () => {
    expect(told(here, { needs: [OUTSIDES] })).toBe('nothing');
    expect(told(here, { needs: [{ directory: { release: 'made', holds: 'root' } }] })).toBe('nothing');
    // Everything that could tell of a lamp is here, and there is none.
    expect(told(here, { needs: [] })).toBe('all');
    expect(told(here, { needs: [TILE, TILES] })).toBe('all');
    // What shines by itself needs no lamp.
    const star = ballOf('star', [0, 0, 0], 0.4, {
      ball: { look: 'star', light: { watts: 1, kelvin: 5000 } },
    });
    expect(told(star, { needs: [OUTSIDES] })).toBe('all');
  });
});
