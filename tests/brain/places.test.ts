import { describe, expect, test } from 'vitest';
import type { Id } from '../../contract/names.ts';
import type { View } from '../../contract/view.ts';
import type { World } from '../../contract/world.ts';
import { calledAround } from '../../engine/brain/called.ts';
import { choose } from '../../engine/brain/moves.ts';
import { planOf } from '../../engine/brain/plan.ts';
import type { Plan } from '../../engine/plan/plan.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { groundUnder } from '../oracles/ground.ts';
import { gone, pictureOf } from '../oracles/picture.ts';
import { goneIn, placesUnder } from '../oracles/under.ts';
import { filesOf, type TinyWorld, WORLDS, worldIn } from '../worlds/worlds.ts';
import { blockOf, knownIn } from './known.ts';
import { type Lots, lotsOf, WINDOW } from './views.ts';

/* Which places on the ground have the middle of a picture in them, and what that shows of them without any click. */

/** A globe with a ground in each tiny world. */
const GLOBES: Readonly<Record<TinyWorld, Id>> = { one: 'block:one/home', two: 'block:two/सूखा' };

/** A place that a test makes up. */
interface Place {
  readonly id: Id;
  readonly parent: Id;
  readonly side: readonly [longitude: number, latitude: number];
  readonly size: number;
  readonly rank: number;
}

/** How large the globe is on which the places of a test lie, to turn metres on it into degrees. */
const degreesIn = (metres: number, radius: number) => (metres / radius) * (180 / Math.PI);

/** Towns strewn over a globe, with quarters in them, and houses in those. Many reach over the edge of what they lie in. */
function townsOn(name: TinyWorld, radius: number, lots: Lots): readonly Place[] {
  const all: Place[] = [];
  const add = (parent: Id, around: Place['side'], round: number, size: number): Place => {
    const [longitude, latitude] = around;
    const off = () => degreesIn(lots.between(-0.9, 0.9) * round, radius);
    const place: Place = {
      id: `block:${name}/made-${all.length}`,
      parent,
      side: [longitude + off() / Math.cos((latitude * Math.PI) / 180), latitude + off()],
      size,
      rank: lots.whole(1, 99),
    };
    all.push(place);
    return place;
  };
  for (let at = 0; at < 5; at += 1) {
    const [longitude, latitude] = lots.side();
    const town = add(GLOBES[name], [longitude, latitude * 0.7], 0, 10 ** lots.between(3.5, 4.5));
    for (let quarter = 0; quarter < 5; quarter += 1) {
      const own = add(town.id, town.side, town.size, town.size * lots.between(0.1, 0.8));
      for (let house = 0; house < 3; house += 1) add(own.id, own.side, own.size, 10 ** lots.between(0.5, 2));
    }
  }
  return all;
}

const asRecipe = ({ id, parent, side, size, rank }: Place) => `
thing: ${id}
names: [{ name: ${id.split('/')[1]}, language: en }]
life: { start: 300 }
parent: ${parent}
place: { ground: [${side.join(', ')}], plate: none }
reach: ${size}
rank: ${rank}
evidence: [{ source: ${id.split('/')[0]}/made-up, sure: made up }]
`;

describe.for(WORLDS)('places that open by themselves on tiny world %s', { timeout: 60_000 }, (name) => {
  const globe = GLOBES[name];
  const files = filesOf(name);
  const own = worldIn(files);
  const lots = lotsOf(own, 410n);
  const date = own.release.present;
  const { radius } = groundUnder(own, globe, date) ?? { radius: 0 };
  const places = townsOn(name, radius, lots);
  const world: World = worldIn([...files, { path: 'made.yaml', text: places.map(asRecipe).join('\n---\n') }]);
  const known = knownIn(blockOf(world));
  const children = Map.groupBy(places, ({ parent }) => parent);

  /** A view of the globe or of one of the places, with its middle somewhere near one of them. */
  function viewNear(near = lots.oneOf(places), chosen = lots.isSo(4) ? lots.oneOf(places).id : globe): View {
    const off = () => degreesIn(lots.between(-1.2, 1.2) * near.size, radius);
    const [longitude, latitude] = near.side;
    const { away: _, kept: __, picked: ___, ...any } = lots.viewOf(globe);
    return {
      ...any,
      chosen,
      pin: { follows: lots.isSo(3) || chosen === globe ? 'body' : 'place' },
      angles: { ...any.angles, ground: [longitude + off(), latitude + off()] },
      date: lots.isSo(5) ? any.date : date,
      width: near.size * 10 ** lots.between(-2, 3),
    };
  }

  /** How strong each of the places is drawn, as far as the picture shows it. */
  const strengthsIn = (plan: Plan) => new Map(plan.things.map(({ thing, strength }) => [thing, strength]));

  test('the steps name all that a zoom in leads into, or the foremost place on the globe', () => {
    const count = { in: 0, out: 0, foremost: 0 };
    const [foremost] = (children.get(globe) ?? []).toSorted((one, other) => other.rank - one.rank);
    for (let at = 0; at < 600; at += 1) {
      const view = viewNear();
      const steps = calledAround(known, view).filter(({ thing }) => isMade(thing));
      const told = steps.map(({ thing }) => thing);
      if (!groundUnder(world, globe, view.date)) {
        expect(
          told.every((id) => leadsTo(view.chosen, id)),
          JSON.stringify(view),
        ).toBe(true);
        continue;
      }
      const under = placesUnder(world, goneIn(world, view), globe);
      const isAny = [...under.values()].some(({ far }) => far > 0);
      for (const { id } of places) {
        const { far } = under.get(id) ?? { far: -1 };
        if (Math.abs(far) < 1e-6) continue;
        const standsIn = !isAny && id === foremost?.id && view.date === date;
        const isTold = far > 0 || leadsTo(view.chosen, id) || standsIn;
        if (view.date === date) expect(told.includes(id), `${id} in ${JSON.stringify(view)}`).toBe(isTold);
        count[far > 0 ? 'in' : 'out'] += 1;
        if (standsIn) count.foremost += 1;
      }
      const elsewhere = steps.flatMap(({ thing, isElsewhere }) => (isElsewhere ? [thing] : []));
      const standIn = told.filter((id) => !leadsTo(view.chosen, id));
      if (view.date === date) expect(elsewhere).toEqual(isAny ? [] : standIn);
      const widths = steps.map(({ width }) => width);
      expect(widths).toEqual(widths.toSorted((one, other) => other - one));
    }
    expect(count.in).toBeGreaterThan(300);
    expect(count.out).toBeGreaterThan(1000);
    expect(count.foremost).toBeGreaterThan(10);
  });

  const isMade = (thing: Id) => places.some(({ id }) => id === thing);

  /** Whether the way to something leads through one of the places. */
  function leadsTo(to: Id, through: Id): boolean {
    if (to === through) return true;
    const place = places.find(({ id }) => id === to);
    return place !== undefined && leadsTo(place.parent, through);
  }

  test('what lies in one shows as far in as the middle of the picture lies, and by its own size', () => {
    const { atRadii } = limits.pictures.groundJoin;
    const count = { gone: 0, coming: 0, whole: 0 };
    for (let at = 0; at < 1200; at += 1) {
      const view = { ...viewNear(undefined, globe), date };
      const picture = pictureOf(world, view);
      if (picture.perspective > 0) continue;
      const seen = strengthsIn(planOf(known, view, WINDOW));
      const under = placesUnder(world, view, globe, picture);
      for (const town of places) {
        const { shows } = under.get(town.id) ?? { shows: 0 };
        for (const { id, size } of children.get(town.id) ?? []) {
          const from = atRadii * Math.min(size, town.size);
          const strength = shows * gone(view.width, from, from / 2);
          const words = `${id} in ${JSON.stringify(view)}`;
          if (strength < 1e-9) expect(seen.get(id) ?? 0, words).toBeLessThan(1e-6);
          // The picture may show nothing of it, because it lies beside it.
          else if (seen.has(id)) expect(seen.get(id), words).toBeCloseTo(strength, 6);
          count[strength === 0 ? 'gone' : strength < 1 ? 'coming' : 'whole'] += 1;
        }
      }
    }
    expect(count.gone).toBeGreaterThan(1000);
    expect(count.coming).toBeGreaterThan(200);
    expect(count.whole).toBeGreaterThan(200);
  });

  test('a click takes nothing away of all that has opened, and no zoom after it does so at once', () => {
    let count = 0;
    for (let at = 0; at < 150; at += 1) {
      const view = { ...viewNear(), date };
      const before = strengthsIn(planOf(known, view, WINDOW));
      const next = choose(known, view, lots.oneOf([globe, ...places.map(({ id }) => id)]));
      if (!next) throw new Error('All of it is known.');
      const after = strengthsIn(planOf(known, next, WINDOW));
      for (const { id } of places) {
        const [then, now] = [before.get(id) ?? 0, after.get(id) ?? 0];
        expect(now, `${id} after a click in ${JSON.stringify(view)}`).toBeGreaterThan(then - 1e-6);
        if (then > 0) count += 1;
      }
    }
    expect(count).toBeGreaterThan(300);
  });
});
