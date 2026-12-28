import { expect, test } from 'vitest';
import type { Id } from '../../contract/names.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import type { World } from '../../contract/world.ts';
import { blockOf } from '../../cook/block.ts';
import { thingEntry } from '../../cook/directory/things.ts';
import { outsideOf } from '../../cook/outside/outside.ts';
import { aboutAt } from '../oracles/about.ts';
import { randomWholes } from '../random.ts';
import { smallWorld } from './cooked.ts';
import type { Random } from './shapes.ts';

const idOf = (at: number): Id => `block:small/thing-${at}`;
const day = (day: number) => {
  const date: ExactDate = { day, nanoseconds: 0 };
  return { date, doubt: { days: 0, nanoseconds: 0 } };
};

interface Lived {
  readonly start: number;
  /** The day of its end. Whatever is there on the last day of all has not ended. */
  readonly end: number;
  readonly parent: number;
}

const LAST = 100;

/**
 * A tree of things that turn into each other and come from each other, often from one side of the tree to another. As
 * the check of the recipes asks, none is there without its parent, and each turns into something that is there then.
 */
function randomTree(random: Random, count: number): World {
  const lives: Lived[] = [{ start: 0, end: LAST, parent: -1 }];
  while (lives.length < count) {
    const parent = random(0, lives.length);
    const around = lives[parent] as Lived;
    const start = random(around.start, around.end);
    lives.push({ start, end: random(start, around.end) + 1, parent });
  }
  const world = smallWorld();
  const [root, thing] = world.things;
  if (!root || !thing) throw new Error('The small world has things.');
  const oneOf = (others: readonly number[]) => others[random(0, Math.max(1, 2 * others.length))];
  const thatAre = (isSo: (life: Lived) => boolean) => lives.flatMap((life, at) => (isSo(life) ? [at] : []));
  const things = lives.map(({ start, end, parent }, at) => {
    const becomes = oneOf(thatAre((other) => other.start <= end && end < other.end));
    return {
      ...(at === 0 ? root : thing),
      id: idOf(at),
      ...(at > 0 && { parent: idOf(parent) }),
      life: { start: day(start), ...(end < LAST && { end: day(end) }) },
      ...(becomes !== undefined && { becomes: idOf(becomes) }),
    };
  });
  const descents = lives.flatMap(({ start }, at) => {
    const from = oneOf(thatAre((other) => other.start < start));
    return from === undefined
      ? []
      : [{ of: idOf(at), from: [{ thing: idOf(from) }], evidence: [], account: 'made up' }];
  });
  return { ...world, things, descents, parts: [], happenings: [] };
}

test('the page of a thing holds whatever a view of it is about, with all that this lies in', () => {
  const random = randomWholes(101n);
  let others = 0;
  for (let round = 0; round < 60; round += 1) {
    const world = randomTree(random, 9);
    const block = blockOf(world);
    for (const { id } of world.things) {
      const { way, standIns } = thingEntry(block, id, (id) => outsideOf(block, id, undefined));
      const held = new Map([...way, ...standIns].map((outside) => [outside.id, outside]));
      expect(held.size).toBe(way.length + standIns.length);
      // The way begins at the root, and each thing on it lies in the one before.
      expect(way.map(({ parent }) => parent)).toEqual([undefined, ...way.slice(0, -1).map(({ id }) => id)]);
      expect(way.at(-1)?.id).toBe(id);
      for (let day = -1; day <= LAST; day += 1) {
        const { about } = aboutAt(world, id, { day, nanoseconds: 0 });
        if (!way.some((outside) => outside.id === about)) others += 1;
        for (let next: Id | undefined = about; next !== undefined; next = held.get(next)?.parent) {
          expect(held.has(next), `"${next}" for "${id}" on day ${day}`).toBe(true);
        }
      }
    }
  }
  expect(others).toBeGreaterThan(1000);
});
