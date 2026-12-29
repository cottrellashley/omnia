import { beforeAll, expect, test } from 'vitest';
import { type Calendar, calendarOf } from '../../contract/time/calendar.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import { readGivenDate } from '../../contract/time/given.ts';
import { planOf } from '../../engine/brain/plan.ts';
import type { StaysSeen } from '../../engine/plan/plan.ts';
import { type Cooked, coarser, cooked } from '../cook/cooked.ts';
import { laidIn } from '../cook/laid.ts';
import { carried } from '../oracles/plates.ts';
import { inDegrees, side } from '../oracles/sides.ts';
import { drawSheets, FACES_WHOLE, ownFolder, pictureRecipe } from '../sheets.ts';
import { filesOf, worldIn } from '../worlds/worlds.ts';
import { knownFrom } from './cooked.ts';
import { WINDOW } from './views.ts';

/*
 * How many of the lamps of a town are lit in a year. The list of its globe says so, for the globe from afar and for the
 * streets close by. So a town goes dark on the way back through the years at both widths alike.
 */

const PATIENCE = 60_000;
/** From no lamp at all to every one of them, in the years in which a town of the small world stands. */
const LAMPS = [
  { date: 1800, share: 0 },
  { date: 1900, share: 0.4 },
  { date: 2000, share: 1 },
];

/** What the plan says of what stands in the town in a year, with that list and without it. */
let staysIn: (year: number, list: 'with' | 'without') => readonly StaysSeen[];
beforeAll(async () => {
  const town = async (whole: Cooked) => {
    const known = await knownFrom(whole);
    const [laid] = laidIn(whole.block);
    const { parent, place } = laid?.block.thing(laid.ground.of) ?? {};
    if (!laid || !parent) throw new Error('This world has no town.');
    const plate = place && 'ground' in place ? place.plate : undefined;
    const { firstView } = whole.world.release;
    return (date: ExactDate) => {
      const ground = inDegrees(carried(whole.world, parent, side(laid.middle), plate, date));
      const angles = { ...firstView.angles, ground };
      return planOf(known, { ...firstView, angles, width: 300, date }, WINDOW).stays;
    };
  };
  const bare = await cooked(coarser(worldIn(filesOf('one')), 4));
  const [laid] = laidIn(bare.block);
  const ball = laid?.block.thing(laid.ground.of)?.parent;
  if (!ball) throw new Error('This world has no town.');
  const folder = ownFolder();
  const sheets = drawSheets(
    folder,
    () => ({ colour: [90, 110, 60], shore: 1, river: 1, road: 1, lean: [0, 0], dated: [90, 200, 200, 0] }),
    FACES_WHOLE,
  );
  const map = { of: ball, source: 'block:one/made-up', detail: 1e5 };
  const picture = pictureRecipe(folder, map, sheets, { life: { start: 1000 }, lamps: LAMPS });
  // Only the picture is new, so the cook goes on from the world without it.
  const lit = await town(await cooked(coarser(worldIn([...filesOf('one'), picture]), 4), undefined, bare));
  const unlisted = await town(bare);
  const { value: calendar } = calendarOf(bare.world.release.calendar);
  staysIn = (year, list) => {
    const { value: given } = readGivenDate(year, calendar as Calendar);
    if (!given) throw new Error(`There is no year ${year}.`);
    return (list === 'with' ? lit : unlisted)(given.date);
  };
}, PATIENCE);

test('a town has as many of its lamps as the list of its globe says', () => {
  for (const [year, share] of [
    [1790, 0],
    [1850, 0.2],
    [1900, 0.4],
    [1950, 0.7],
  ] as const) {
    const stays = staysIn(year, 'with');
    expect(stays.length, `in ${year}`).toBeGreaterThan(0);
    for (const { lit } of stays) expect(lit, `in ${year}`).toBeCloseTo(share, 2);
  }
});

test('nothing is said where all of them are lit', () => {
  for (const { lit } of [...staysIn(2005, 'with'), ...staysIn(1850, 'without')]) {
    expect(lit).toBeUndefined();
  }
});
