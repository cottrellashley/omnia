import { expect, test } from 'vitest';
import type { Descent } from '../../contract/descent.ts';
import type { Id } from '../../contract/names.ts';
import type { Body } from '../../contract/parts.ts';
import type { Thing } from '../../contract/things.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import type { World } from '../../contract/world.ts';
import { subjectAt } from '../../engine/brain/tree.ts';
import { smallWorld } from '../cook/cooked.ts';
import { aboutAt } from '../oracles/about.ts';
import { blockOf, knownIn } from './known.ts';
import { type Chances, chances } from './views.ts';

/*
 * What stands in for a chosen thing, in random trees. The tiny worlds are shallow. Here things turn into each other and
 * come from each other many times over, and balls come and go under what lies on them.
 */

const LAST = 60;
const idOf = (at: number): Id => `block:small/thing-${at}`;
const on = (day: number): ExactDate => ({ day, nanoseconds: 0 });
const given = (day: number) => ({ date: on(day), doubt: { days: 0, nanoseconds: 0 } });

/** From its first day up to its end. Whatever is there on the last day of all has not ended. */
interface Days {
  readonly start: number;
  readonly end: number;
}

const lifeOf = ({ start, end }: Days) => ({ start: given(start), ...(end < LAST && { end: given(end) }) });

/** As the check of the recipes asks, nothing is there without its parent, and each turns into something that is there then. */
function randomTree(lot: Chances, count: number): World {
  const { release, things: made, parts, ...rest } = smallWorld();
  const [body] = parts.filter((part): part is Body => part.kind === 'body');
  const [thing] = made;
  if (!thing || !body) throw new Error('The small world has a thing and a ball.');
  const lives: (Days & { readonly parent: number })[] = [{ start: 0, end: LAST, parent: -1 }];
  while (lives.length < count) {
    const parent = lot.whole(0, lives.length);
    const { start: from, end: to } = lives[parent] as Days;
    const start = lot.whole(from, to);
    lives.push({ start, end: lot.isSo(3) ? to : lot.whole(start, to) + 1, parent });
  }
  const balls = new Map<number, Days>();
  for (const [at, { start, end }] of lives.entries()) {
    const from = lot.whole(start, end);
    if (lot.isSo())
      balls.set(at, lot.isSo() ? { start, end } : { start: from, end: lot.whole(from, end) + 1 });
  }
  const onGround = new Set<number>();
  const things = lives.map((life, at): Thing => {
    const { end, parent } = life;
    const then = lives.flatMap((other, at) => (other.start <= end && end < other.end ? [at] : []));
    if (onGround.has(parent) || (balls.has(parent) && lot.isSo())) onGround.add(at);
    const isPlaced = at > 0 && !(onGround.has(parent) || lot.isSo(4));
    const place = onGround.has(at) ? { ground: [at, at] as const } : { point: [at, at, at] as const };
    const { parent: _, place: _place, becomes: _becomes, ...plain } = thing;
    return {
      ...plain,
      id: idOf(at),
      life: lifeOf(life),
      ...(at > 0 && { parent: idOf(parent) }),
      ...((isPlaced || (onGround.has(at) && !onGround.has(parent))) && { place }),
      ...(then.length > 0 && lot.isSo() && { becomes: idOf(lot.oneOf(then)) }),
    };
  });
  const descents = lives.flatMap(({ start }, at): Descent[] => {
    const before = lives.flatMap((other, at) => (other.start < start ? [at] : []));
    if (before.length === 0 || lot.isSo(4)) return [];
    const from = new Set(Array.from({ length: lot.whole(1, 4) }, () => lot.oneOf(before)));
    const origins = [...from].map((origin) => ({
      thing: idOf(origin),
      ...(lot.isSo() && { share: lot.whole(1, 4) / 10 }),
    }));
    return [{ of: idOf(at), from: origins, evidence: [], account: 'made up' }];
  });
  return {
    ...rest,
    release: { ...release, firstView: { ...release.firstView, chosen: idOf(count - 1) } },
    things,
    parts: [...balls]
      .filter(([at]) => !onGround.has(at))
      .map(([at, days]) => ({ ...body, of: idOf(at), life: lifeOf(days) })),
    descents,
    happenings: [],
  };
}

test('in random trees, what stands in for a thing is what the oracle says, on every day', () => {
  const lot = chances(201n);
  const count = { there: 0, 'not there yet': 0, gone: 0, 'became another': 0, others: 0, deep: 0 };
  for (let round = 0; round < 80; round += 1) {
    const world = randomTree(lot, 14);
    const known = knownIn(blockOf(world));
    const parentOf = (id: Id) => world.things.find((thing) => thing.id === id)?.parent;
    for (const { id } of world.things) {
      for (let day = -1; day <= LAST; day += 1) {
        const { state, about } = aboutAt(world, id, on(day));
        const subject = subjectAt(known, id, on(day));
        const way = subject?.way.map((thing) => thing.id) ?? [];
        const words = `"${id}" on day ${day} of round ${round}`;
        expect([subject?.state, way.at(-1)], words).toEqual([state, about]);
        expect(way.map(parentOf), words).toEqual([undefined, ...way.slice(0, -1)]);
        count[state] += 1;
        if (about !== id) count.others += 1;
        if (state === 'not there yet' && !originsOf(world, id).includes(about) && about !== id)
          count.deep += 1;
      }
    }
  }
  for (const [kind, times] of Object.entries(count)) expect(times, kind).toBeGreaterThan(2000);
});

function originsOf({ descents }: World, id: Id): Id[] {
  return descents.flatMap(({ of, from }) => (of === id ? from.map(({ thing }) => thing) : []));
}
