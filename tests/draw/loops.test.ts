import { describe, expect, test } from 'vitest';
import type { PageName } from '../../contract/pages.ts';
import { loopsIn } from '../../engine/draw/loops.ts';
import type { Plan } from '../../engine/plan/plan.ts';
import { numberOfGround } from '../../kit/looks/grounds.ts';

/* What in a picture goes on moving while its view and its date stand still. */

interface Seen {
  /** What the ball looks like. */
  readonly ball?: string;
  /** What lies on the ground close by, by the names of the kit. */
  readonly cover?: readonly string[];
  /** How far the ground has risen out of the picture from above. Without it there is no piece of ground. */
  readonly risen?: number;
  readonly samples?: true;
}

function loopsOf({ ball = 'stone', cover = [], risen, samples }: Seen, drawn = 1) {
  const lands = risen === undefined ? [] : [{ on: 'ball', risen }];
  const stays = [{ of: 'ball', risen: risen ?? 1, pages: [{ page: 'one' }, { page: 'not here' }] }];
  const things = [{ thing: 'ball', ball: { look: ball } }];
  const plan = { things, lands, stays, ...(samples && { samples }) } as unknown as Plan;
  const layers = cover.map((name, order) => {
    return { look: numberOfGround(name), order, first: 0, triangles: 1, stretches: 0 };
  });
  const held = { cover: (page: PageName) => (page === 'one' ? { behind: 0, layers } : undefined) };
  return loopsIn(plan, held, { drawn });
}

describe('on the beat', () => {
  test('water moves in steps where the picture shows some', () => {
    expect(loopsOf({ cover: ['paving', 'water'], risen: 1 })).toBe('in steps');
    expect(loopsOf({ cover: ['marsh'], risen: 1 })).toBe('in steps');
    expect(loopsOf({ cover: ['paving', 'grass', 'pool'], risen: 1 })).toBeUndefined();
  });

  test('a sea moves until the ground over it has risen in full', () => {
    expect(loopsOf({ ball: 'sea' })).toBe('in steps');
    expect(loopsOf({ ball: 'sea', risen: 0.5 })).toBe('in steps');
    expect(loopsOf({ ball: 'sea', risen: 1, cover: ['paving'] })).toBeUndefined();
    expect(loopsOf({ ball: 'stone' })).toBeUndefined();
  });

  test('nothing moves in natural light, because no strokes lie there', () => {
    expect(loopsOf({ ball: 'sea', cover: ['water'] }, 0)).toBeUndefined();
  });

  test('samples of matter move evenly, whatever lies behind them', () => {
    expect(loopsOf({ samples: true }, 0)).toBe('evenly');
    expect(loopsOf({ samples: true, cover: ['water'], risen: 1 })).toBe('evenly');
  });
});
