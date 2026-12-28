import { describe, expect, test } from 'vitest';
import type { View } from '../../contract/view.ts';
import { type Hand, turnBy } from '../../engine/brain/hand.ts';
import { choose } from '../../engine/brain/moves.ts';
import { type Stand, standOf } from '../../engine/brain/stand.ts';
import { asLongitude, rightOfTop } from '../../engine/brain/vectors.ts';
import { aboutAt } from '../oracles/about.ts';
import { groundUnder } from '../oracles/ground.ts';
import { pictureOf, seenAt } from '../oracles/picture.ts';
import { frameOf, middleOf } from '../oracles/pin.ts';
import { dot, subtract } from '../oracles/vectors.ts';
import { tinyWorld, WORLDS } from '../worlds/worlds.ts';
import { PIXELS } from './apart.ts';
import { blockOf, knownIn, widthTo } from './known.ts';
import { type Lots, lotsOf, WINDOW } from './views.ts';

/*
 * A click, and then a zoom in by two fingers. They zoom and turn at every picture, because no hand holds quite still. What
 * was clicked comes to the middle of the picture all the same, and the picture does not stay turned.
 */

/** Two fingers go in by 32 times, in two seconds. */
const [TIMES, PICTURES] = [32, 120];

/** At each picture the hand goes no further than this to each side and up or down: a third of a pixel, in widths. */
const TREMBLES = 1 / 3 / PIXELS;

/** So many pixels further from the middle than without the hand, and so many degrees, are too many. */
const [TOO_FAR, ASKEW] = [36, 5];

/** How many clicks are tried with each frame in front. One with the ground in front takes many tries to find. */
const CLICKS = { stars: 60, ground: 24 };

describe.for(WORLDS)('tiny world %s', { timeout: 120_000 }, (name) => {
  const world = tinyWorld(name);
  const known = knownIn(blockOf(world));

  function zoomedIn(from: View, handAt?: () => Hand): View {
    let view = from;
    for (let picture = 1; picture <= PICTURES; picture += 1) {
      view = widthTo(known, view, from.width * TIMES ** (-picture / PICTURES));
      if (handAt) view = turnBy(known, view, WINDOW, handAt());
    }
    return view;
  }

  /**
   * Whether the way in alone keeps the thing in the picture. What is seen near the edge can leave it for a moment (D-0041),
   * and what a hand takes over the edge at that moment is let go (D-0047).
   */
  function staysInPicture(view: View): boolean {
    const widths = Array.from({ length: 20 }, (_, at) => view.width * TIMES ** (-at / 20));
    return widths.every((width) => seenIn(widthTo(known, view, width)).far < PIXELS / 2 - 10);
  }

  /** Where the thing is seen that a view is about: how many pixels from the middle, and whether it faces the eye. */
  function seenIn(view: View): { readonly far: number; readonly isFacing: boolean } {
    const { chosen, date, width } = view;
    const { about } = aboutAt(world, chosen, date);
    const [picture, place] = [pictureOf(world, view), middleOf(world, about, date)];
    const [right, up] = seenAt(picture, width, place);
    const body = frameOf(world, view) === 'ground' ? groundUnder(world, about, date)?.body : undefined;
    const isFacing = !body || dot(subtract(place, middleOf(world, body, date)), picture.eye[2]) > 0n;
    return { far: Math.hypot(right, up) * PIXELS, isFacing };
  }

  /** Clicks on something that is seen away from the middle of the picture, with one frame in front. */
  function* clicksOn(lots: Lots, frame: 'stars' | 'ground', count: number): Iterable<View> {
    for (let found = 0; found < count; ) {
      const any = frame === 'ground' ? lots.viewOfGround() : lots.isSo() ? lots.viewInto() : lots.view();
      const { away: _a, kept: _k, ...view } = any;
      const id = lots.thing();
      if (id === view.chosen || aboutAt(world, id, view.date).state !== 'there') continue;
      const next = choose(known, view, id);
      if (!next || frameOf(world, next) !== frame) continue;
      const { far, isFacing } = seenIn(next);
      if (far < TOO_FAR || far > PIXELS / 2 || !isFacing || !staysInPicture(next)) continue;
      found += 1;
      yield next;
    }
  }

  /**
   * Whether the eye stands by a pole, within 5 degrees: of something on the way to the thing, or of the ground at either
   * end of the way over that. There the least drag turns the picture by much, and none of that comes from the click.
   */
  function isByPole({ eye, fixed, ground, frame }: Stand): boolean {
    if (frame === 'ground') {
      const ends = [ground?.under, ground?.of?.ground];
      return ends.some((place) => place && Math.abs(place[1]) > 85);
    }
    return fixed.some(({ axes: [, , up] }) => {
      return Math.abs(up[0] * eye[2][0] + up[1] * eye[2][1] + up[2] * eye[2][2]) > Math.cos(Math.PI / 36);
    });
  }

  /**
   * Whether the ups of two things, one round the other, point opposite ways in the picture, or as good as. On the way in
   * its top goes from the one to the other. That is then half a turn, and the least drag sends it round the other way.
   */
  function isWhereTopsPart({ eye, fixed, frame }: Stand): boolean {
    const tops = fixed.map(({ axes: [, , up] }) => rightOfTop(eye, up) ?? 0);
    return (
      frame === 'stars' && tops.some((top, at) => Math.abs(asLongitude(top - (tops[at - 1] ?? top))) > 175)
    );
  }

  test.for(['stars', 'ground'] as const)(
    'with the %s in front, what was clicked comes to the middle though the hand trembles, and the picture is not left turned',
    (frame) => {
      const lots = lotsOf(world, 31n);
      const tremble = (): Hand => [TREMBLES * lots.between(-1, 1), TREMBLES * lots.between(-1, 1)];
      let free = 0;
      for (const view of clicksOn(lots, frame, CLICKS[frame])) {
        const [alone, trembling] = [zoomedIn(view), zoomedIn(view, tremble)];
        const words = `${JSON.stringify(view)}\nends as ${JSON.stringify(trembling)}`;
        // The hand takes nothing out of the picture that a zoom without it leaves there.
        expect([alone.chosen, trembling.chosen], words).toEqual([view.chosen, view.chosen]);
        expect(seenIn(trembling).far, words).toBeLessThan(seenIn(alone).far + TOO_FAR);
        const [stand, { left }] = [standOf(known, view), standOf(known, trembling)] as [Stand, Stand];
        if (isByPole(stand) || isWhereTopsPart(stand)) continue;
        expect(Math.abs(left.turned), words).toBeLessThan(ASKEW);
        free += 1;
      }
      // The one town of the second world lies right at the pole of its plate.
      if (frame === 'stars' || name === 'one') expect(free).toBeGreaterThan(CLICKS[frame] / 2);
    },
  );
});
