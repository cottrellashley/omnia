import { describe, expect, test } from 'vitest';
import type { Id } from '../../contract/names.ts';
import { calendarOf } from '../../contract/time/calendar.ts';
import type { World } from '../../contract/world.ts';
import { blockOf } from '../../cook/block.ts';
import { claimsFor } from '../../cook/cover/claims.ts';
import { wholeOf } from '../../cook/cover/promises.ts';
import { datesInWords, widthsInWords } from '../../cook/words.ts';
import { cover } from '../oracles/cover.ts';
import { matterWorld } from './samples.ts';

/*
 * What the zoom shows below the finest ground. Each width here was worked out by hand. A sample is seen from 45 times
 * its reach down to a 45th of it, and one that lies in another takes over at 2.2 times its own reach.
 *
 * | The way | Reaches | Seen from | Down to |
 * |---|---|---|---|
 * | rock: a stone | 0.01 m | 0.45 m | the grain |
 * | a grain, 100 times as small | 0.0001 m | | the idea, at 2.2e-7 m |
 * | an idea, 1,000 times as small, which is a diagram | 1e-7 m | 2.2e-7 m | 2.222e-9 m |
 * | water: a drop | 0.02 m | 0.9 m | 0.0004444 m |
 * | a mote, 20,000 times as small | 0.000001 m | 0.000045 m | the idea, at 2.2e-7 m |
 *
 * The globe reaches 10 km. As a ball it is seen down to that width, and its map serves no further.
 */
const GLOBE = 'block:matter/globe';
const [BORN, LAKE, ICE, THAW, DRY, NOW] = [
  '1100-07-02 12:00:00',
  '1200-07-02 00:00:00',
  '1500-07-02 12:00:00',
  '1600-07-02 00:00:00',
  '1800-07-02 12:00:00',
  '2000-12-31 12:00:00.000000001',
];

/** What the index of cover says of a thing, stretch of dates by stretch: from the narrowest view up. */
function saidOf(world: World, id: Id): Record<string, string[]> {
  const block = blockOf(world);
  const { value: calendar } = calendarOf(block.release.calendar);
  if (!calendar) throw new Error('This world names no calendar that we have.');
  const said: Record<string, string[]> = {};
  for (const { dates, widths, shows } of claimsFor(block, id)) {
    const when = datesInWords(dates, calendar);
    said[when] = [
      ...(said[when] ?? []),
      `${shows} ${widthsInWords(widths).replace('where the view is ', '')}`,
    ];
  }
  return said;
}

/** From the widths at which the ball fills the picture on up, all of them say the same. */
const ABOVE = 'picture from 10 km to 450 km wide';
const INTO_ROCK = [
  'diagram from 5e-9 m to 2.2e-7 m wide',
  'picture from 2.2e-7 m to 0.45 m wide',
  'not made yet from 0.45 m to 10 km wide',
  ABOVE,
];
const INTO_BOTH = [
  'diagram from 5e-9 m to 2.2e-7 m wide',
  'picture from 2.2e-7 m to 0.000045 m wide',
  'not made yet from 0.000045 m to 0.0004444 m wide',
  'picture from 0.0004444 m to 0.45 m wide',
  'not made yet from 0.45 m to 10 km wide',
  ABOVE,
];
const NOWHERE = ['not made yet from 5e-9 m to 10 km wide', ABOVE];

test('a globe is covered where all that can lie on top of it at a date has a way down', () => {
  expect(saidOf(matterWorld(), GLOBE)).toEqual({
    [`from ${BORN} until ${LAKE}`]: INTO_ROCK,
    // The lake changes its shore in 1300, and nothing changes for the zoom.
    [`from ${LAKE} until ${ICE}`]: INTO_BOTH,
    // Nobody has made any ice.
    [`from ${ICE} until ${THAW}`]: NOWHERE,
    [`from ${THAW} until ${DRY}`]: INTO_BOTH,
    [`from ${DRY} until ${NOW}`]: INTO_ROCK,
  });
});

describe('how far apart two samples may lie', () => {
  const always = `from ${BORN} until ${LAKE}`;

  test('one that is 2,025 times as small is reached without a gap, and one that is smaller than that is not', () => {
    // The stone reaches 0.01 m, so that is as good as 4.938e-6 m.
    const within = (reach: string) => {
      const world = matterWorld({
        'reach: 1e-4': `reach: ${reach}`,
        'at: [0, 0, 2e-5], ': 'at: [0, 0, 0], ',
      });
      return saidOf(world, GLOBE)[always];
    };
    expect(within('4.939e-6')).toEqual(INTO_ROCK);
    expect(within('4.93e-6')).toEqual([
      'diagram from 5e-9 m to 2.2e-7 m wide',
      'picture from 2.2e-7 m to 0.0002218 m wide',
      'not made yet from 0.0002218 m to 0.0002222 m wide',
      'picture from 0.0002222 m to 0.45 m wide',
      'not made yet from 0.45 m to 10 km wide',
      ABOVE,
    ]);
  });

  test('the last sample serves down to a 45th of its reach, and below that nothing is made yet', () => {
    const world = matterWorld({ 'smallest: 5e-9': 'smallest: 1e-12' });
    expect(saidOf(world, GLOBE)[always]).toEqual([
      'not made yet from 1e-12 m to 2.222e-9 m wide',
      'diagram from 2.222e-9 m to 2.2e-7 m wide',
      ...INTO_ROCK.slice(1),
    ]);
  });

  test('a diagram that opens below a gap is a diagram as soon as it is seen', () => {
    // The drop goes on into the idea at once, which is 200,000 times as small. Here the globe is all water.
    const world = matterWorld({
      'next: { specimen: block:matter/mote }': 'next: { specimen: block:matter/idea }',
      'sample: block:matter/drop }':
        'sample: block:matter/drop }\n  - { state: misty, sample: block:matter/mote }',
      'material: rock }]': 'material: water }]',
    });
    expect(saidOf(world, GLOBE)[`from ${BORN} until ${ICE}`]).toEqual([
      'diagram from 5e-9 m to 0.0000045 m wide',
      'not made yet from 0.0000045 m to 0.0004444 m wide',
      'picture from 0.0004444 m to 0.9 m wide',
      'not made yet from 0.9 m to 10 km wide',
      ABOVE,
    ]);
  });
});

describe('what stands on the ground', () => {
  const since = 'from 1900-07-02 12:00:00 until 2000-12-31 12:00:00.000000001';

  test('is covered by the ground under it, where nobody says what it is made of', () => {
    expect(saidOf(matterWorld(), 'block:matter/hut')).toEqual({ [since]: INTO_ROCK });
  });

  test('is covered where what it is made of has a way down as well', () => {
    expect(saidOf(matterWorld(), 'block:matter/tower')).toEqual({ [since]: NOWHERE });
    const ofStone = matterWorld({ 'material: brick\nrank': 'material: rock\nrank' });
    expect(saidOf(ofStone, 'block:matter/tower')).toEqual({ [since]: INTO_ROCK });
    const ofIce = matterWorld({ 'material: brick\nrank': 'material: water\nstate: liquid\nrank' });
    expect(saidOf(ofIce, 'block:matter/tower')).toEqual({ [since]: INTO_BOTH });
  });

  test('changes nothing for the ground that it stands on', () => {
    const [without, withIt] = [matterWorld(), matterWorld()];
    const things = without.things.filter(({ id }) => id !== 'block:matter/tower');
    expect(saidOf({ ...without, things }, GLOBE)).toEqual(saidOf(withIt, GLOBE));
  });
});

describe('what lies in space', () => {
  const [space, globe] = matterWorld().things;
  if (!space || !globe) throw new Error('The world of matter has both.');
  const { place: _, ...unplaced } = globe;

  test('leads into the ball in the middle of it, and into what it is made of where nothing is there', () => {
    // It is a cloud of water round a globe of rock that comes a hundred years later. Neither has a map.
    const cloud = { ...globe, id: 'block:matter/cloud', life: space.life, material: 'water' };
    const heart = { ...unplaced, id: 'block:matter/heart', parent: cloud.id };
    const world = matterWorld();
    const parts = world.parts.flatMap((part) => (part.kind === 'body' ? [{ ...part, of: heart.id }] : []));
    const said = saidOf({ ...world, things: [space, cloud, heart], parts }, cloud.id);
    const [before, after] = [`from 1000-07-02 12:00:00 until ${BORN}`, `from ${BORN} until ${NOW}`];
    expect(Object.keys(said)).toEqual([before, after]);
    expect(said[before]?.slice(0, 4)).toEqual([
      'diagram from 5e-9 m to 2.2e-7 m wide',
      'picture from 2.2e-7 m to 0.000045 m wide',
      'not made yet from 0.000045 m to 0.0004444 m wide',
      'picture from 0.0004444 m to 0.9 m wide',
    ]);
    // The picture is not about the ball, so the eye does not keep out of it, and its edge comes in from further away.
    expect(said[after]?.slice(0, 3)).toEqual([
      ...INTO_ROCK.slice(0, 2),
      'not made yet from 0.45 m to 12.84 km wide',
    ]);
  });

  test('leads into what fills it at each date, and into nothing where a recipe says that nothing does', () => {
    const world = matterWorld();
    const { value: calendar } = calendarOf(world.release.calendar);
    const at = (year: number) => {
      const date = calendar?.read(`${year}-07-02 12:00`).value?.from;
      if (!date) throw new Error('This is a date, and the calendar is there.');
      return { date, doubt: { days: 0, nanoseconds: 0 } };
    };
    const { material: _, ...glow } = { ...globe, id: 'block:matter/glow' as Id };
    const filledWith = [
      { material: 'water' },
      { date: at(1300), material: 'rock' },
      { date: at(1700), material: 'nothing' },
    ];
    const said = saidOf({ ...world, things: [space, { ...glow, filledWith }], parts: [] }, glow.id);
    const [first, second, third, ...more] = Object.entries(said);
    expect(more).toEqual([]);
    expect(first?.[0]).toBe(`from ${BORN} until 1300-07-02 12:00:00`);
    // Water has a sample that reaches further than that of rock, and a gap below it.
    expect(first?.[1].slice(2, 4)).toEqual([
      'not made yet from 0.000045 m to 0.0004444 m wide',
      'picture from 0.0004444 m to 0.9 m wide',
    ]);
    expect(second?.[0]).toBe('from 1300-07-02 12:00:00 until 1700-07-02 12:00:00');
    expect(second?.[1].slice(0, 2)).toEqual(INTO_ROCK.slice(0, 2));
    expect(third?.[0]).toBe(`from 1700-07-02 12:00:00 until ${NOW}`);
    expect(third?.[1][0]).toMatch(/^nothing from 5e-9 m/);
  });

  test('shows no sample where a recipe says that nothing is there', () => {
    const said = Object.values(saidOf(matterWorld(), space.id)).flat();
    expect(said.filter((words) => words.startsWith('diagram'))).toEqual([]);
    expect(said[0]).toBe('nothing 5e-9 m wide or more');
  });
});

test('a ball that comes to be made of something else is covered by what it is made of at each date', () => {
  const world = matterWorld({
    'phases: [{ radius: 1e4, look: bare rock, material: rock }]': `phases:
  - { radius: 1e4, look: bare rock, material: rock }
  - { date: 1850, takes: 10 years, radius: 1e4, look: molten, material: rock, state: molten }
  - { date: 1900, takes: 10 years, radius: 1e4, look: bare rock, material: rock }`,
  });
  // That changes in one step on the date, however long the look takes.
  const said = saidOf(world, GLOBE);
  expect(said[`from ${DRY} until 1850-07-02 12:00:00`]).toEqual(INTO_ROCK);
  expect(said['from 1850-07-02 12:00:00 until 1900-07-02 12:00:00']).toEqual(NOWHERE);
  expect(said[`from 1900-07-02 12:00:00 until ${NOW}`]).toEqual(INTO_ROCK);
});

test('every date and every width of each thing is spoken of once', () => {
  const block = blockOf(matterWorld());
  const { largest } = block.release.ruler;
  const withEnd = ({ from, to = largest }: { readonly from: number; readonly to?: number }) => {
    return [from, Math.min(to, largest)] as const;
  };
  for (const id of block.things) {
    const claims = claimsFor(block, id).map((claim) => ({ ...claim, widths: withEnd(claim.widths) }));
    const whole = wholeOf(block, id);
    const squares = cover({ ...whole, widths: withEnd(whole.widths) }, claims);
    expect(new Set(squares.map(({ by }) => by.length)), id).toEqual(new Set([1]));
  }
});
