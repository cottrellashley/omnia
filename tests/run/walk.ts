import type { View } from '../../contract/view.ts';
import type { World } from '../../contract/world.ts';
import type { Move } from '../../engine/act/actions.ts';
import type { Asked } from '../../engine/act/threads.ts';
import type { Moves } from '../../engine/run/parts.ts';
import { type Between, type Next, nextVisit, type Visit } from '../../engine/run/visit.ts';
import { wayTo } from '../worlds/way.ts';
import { tinyWorld } from '../worlds/worlds.ts';
import { movesIn } from './oracles/parts.ts';

const SIZE = { across: 800, down: 600 };

/** A visit that a test takes from picture to picture. */
export interface Walk {
  readonly now: Visit;
  /** The view that stands. */
  readonly view: View;
  /** Goes on to the next picture, with whatever is asked for before it. */
  next(asked?: readonly Asked<Move>[], between?: Partial<Between>): Next;
  /** From now on the way to a thing is known. */
  learns(id: string): void;
}

interface Start {
  readonly world: World;
  readonly unknown: readonly string[];
  readonly from: Partial<Visit>;
  readonly moves: Moves;
}

/** What is known of some things comes later: whatever is named here is not known until the visit learns it. */
export function walk({
  world = tinyWorld('one'),
  unknown = [],
  from = {},
  moves = movesIn(world),
}: Partial<Start> = {}): Walk {
  const late = new Set(unknown);
  let now: Visit = { picture: 0, touched: 0, waits: [], ...from };
  const known = {
    release: world.release,
    moves,
    wayTo: (id: string) => (late.has(id) ? undefined : wayTo(world, id)),
  };
  return {
    get now() {
      return now;
    },
    get view() {
      if (!now.view) throw new Error('Nothing is shown yet.');
      return now.view;
    },
    next(asked = [], between = {}) {
      const next = nextVisit(now, { asked, size: SIZE, aSecond: 60, passed: 1, ...between }, known);
      now = next.visit;
      return next;
    },
    learns: (id) => late.delete(id),
  };
}

export function asked(number: number, action: Move, answers?: number): Asked<Move> {
  return { action, number, ...(answers !== undefined && { answers }) };
}

/** What a refusal says, in short: the number of the action, and how many faults it names. */
export function refusals({ refused }: Next): [number: number, faults: number][] {
  return refused.map(({ number, why }) => [number, why.length]);
}
