import { describe, expect, test } from 'vitest';
import { calendarOf } from '../../contract/time/calendar.ts';
import { addSpan, type ExactDate } from '../../contract/time/dates.ts';
import { isThere } from '../../contract/time/life.ts';
import { STILL } from '../../contract/time/pace.ts';
import type { View } from '../../contract/view.ts';
import type { World } from '../../contract/world.ts';
import { sound } from '../contract/time/made-up.ts';
import { randomWholes } from '../random.ts';
import { materialsOf, type TinyWorld, tinyWorld, WORLDS, worldIn } from '../worlds/worlds.ts';
import { aboutAt } from './about.ts';
import { frameOf, middleOf, pinOf } from './pin.ts';
import { toNumber } from './precise.ts';

/*
 * A world of its own, in years that are easy to follow. A disc becomes a planet, which has a ground 20 years later. Two
 * bodies become one, which ends as well. A town stands on the planet for a century, and a moon goes round it for a
 * decade. The latest comes from two things, and each of them from others before it.
 */
const HAND = worldIn([
  {
    path: 'by-hand.yaml',
    text: [
      `
release: hand
calendar: { name: gregorian, day zero: 2000-01-01 }
present: 2000-01-01
ruler: { smallest: 1, largest: 1e6 }
account: made up
first view: { chosen: block:hand/all, angles: { stars: [0, 0] }, width: 100 }
`,
      `
source: block:hand/source
title: Worked by hand
licence: made for a test
credit: Nobody
`,
      thing('all', 1000),
      thing('disc', 1000, 1500, 'parent: block:hand/all\nbecomes: block:hand/planet'),
      thing('planet', 1500, undefined, 'parent: block:hand/all\nplace: { point: [1000, 0, 0] }'),
      thing('town', 1600, 1700, 'parent: block:hand/planet\nplace: { ground: [90, 0] }'),
      thing('house', 1620, 1650, 'parent: block:hand/town\nplace: { ground: [91, 0] }'),
      thing(
        'moon',
        1550,
        1560,
        'parent: block:hand/planet\nplace: { orbit: { radius: 100, period: 4 days, zero: 1570-01-01 00:00 } }',
      ),
      thing('speck', 1552, 1558, 'parent: block:hand/moon'),
      thing(
        'left',
        1100,
        1800,
        'parent: block:hand/all\nplace: { point: [0, 500, 0] }\nbecomes: block:hand/one',
      ),
      thing(
        'right',
        1200,
        1800,
        'parent: block:hand/all\nplace: { point: [0, -500, 0] }\nbecomes: block:hand/one',
      ),
      thing('one', 1800, 1900, 'parent: block:hand/all\nplace: { point: [0, 7, 0] }'),
      thing('latest', 1950, undefined, 'parent: block:hand/all'),
      thing('giver', 1940, 1950, 'parent: block:hand/all'),
      thing('helper', 1900, 1950, 'parent: block:hand/all'),
      thing('before-giver', 1850, 1940, 'parent: block:hand/all'),
      thing('before-helper', 1820, 1900, 'parent: block:hand/all'),
      thing('oldest', 1800, 1850, 'parent: block:hand/all'),
      descent('planet', '{ thing: block:hand/disc }'),
      descent('one', '{ thing: block:hand/left, share: 0.3 }, { thing: block:hand/right, share: 0.6 }'),
      descent('latest', '{ thing: block:hand/helper, share: 0.1 }, { thing: block:hand/giver, share: 0.9 }'),
      descent('giver', '{ thing: block:hand/before-giver, share: 0.1 }'),
      descent('helper', '{ thing: block:hand/before-helper }'),
      descent('before-giver', '{ thing: block:hand/oldest }'),
      `
part: body
of: block:hand/planet
life: { start: 1520-01-01 00:00 }
phases: [{ radius: 10, look: plain, material: rock }]
evidence: [{ source: block:hand/source, sure: made up }]
`,
    ].join('---'),
  },
  materialsOf('block:hand/source', 'rock'),
]);

function thing(name: string, start: number, end?: number, rest = ''): string {
  const ends = end === undefined ? '' : `, end: ${end}-01-01 00:00`;
  return `
thing: block:hand/${name}
names: [{ name: ${name}, language: en }]
life: { start: ${start}-01-01 00:00${ends} }
${rest}
rank: 1
evidence: [{ source: block:hand/source, sure: made up }]
`;
}

function descent(of: string, from: string): string {
  return `
descent: block:hand/${of}
from: [${from}]
evidence: [{ source: block:hand/source, sure: made up }]
`;
}

/** What a view is about when a thing is chosen in a year. It is worked out by hand from the lives above. */
test.for([
  ['planet', 1600, 'there', 'planet'],
  ['planet', 1500, 'there', 'planet'],
  // It came from the disc.
  ['planet', 1499, 'not there yet', 'disc'],
  ['disc', 1500, 'became another', 'planet'],
  // It came from two. One gave more, and before that one was there only the other was.
  ['one', 1799, 'not there yet', 'right'],
  ['one', 1150, 'not there yet', 'left'],
  ['one', 1050, 'not there yet', 'one'],
  // The helper lies one step back. The giver gave more, but only what that came from was there, two steps back.
  ['latest', 1930, 'not there yet', 'helper'],
  // Two steps back on both sides, the side that gave more counts first.
  ['latest', 1870, 'not there yet', 'before-giver'],
  // On that side there is only one three steps back, and on the other side one two steps back.
  ['latest', 1830, 'not there yet', 'before-helper'],
  ['left', 1800, 'became another', 'one'],
  // What it became is gone as well, and the view stays where that was.
  ['left', 1900, 'gone', 'one'],
  // The ground under the town outlasts it, and was there before it.
  ['town', 1750, 'gone', 'town'],
  ['town', 1530, 'not there yet', 'town'],
  ['house', 1610, 'not there yet', 'house'],
  ['house', 1900, 'gone', 'house'],
  // The planet had no ground yet, and before that it was not there.
  ['town', 1510, 'not there yet', 'planet'],
  ['house', 1510, 'not there yet', 'planet'],
  ['town', 1400, 'not there yet', 'disc'],
  // What it goes round is there. What the speck lies in is gone.
  ['moon', 1570, 'gone', 'moon'],
  ['speck', 1570, 'gone', 'moon'],
  ['speck', 1540, 'not there yet', 'moon'],
  ['speck', 1400, 'not there yet', 'disc'],
] as const)('a view of the %s in %s: %s, and about the %s', ([chosen, year, state, about]) => {
  expect(aboutAt(HAND, `block:hand/${chosen}`, inYear(year))).toEqual({
    state,
    about: `block:hand/${about}`,
  });
});

test('the pin goes to what stands in, and otherwise stays where the thing was or will be', () => {
  const pin = (chosen: string, year: number, rest: Partial<View> = {}) => {
    return pinOf(HAND, viewOf(`block:hand/${chosen}`, inYear(year), rest)).map(toNumber);
  };
  expect(pin('one', 1799)).toEqual([0, -500, 0]);
  expect(pin('left', 1850)).toEqual([0, 7, 0]);
  expect(pin('town', 1510)).toEqual([1000, 0, 0]);
  expect(pin('town', 1750)).toEqual([1000, 10, 0]);
  // Ten years after its end, on the day on which its circle starts.
  expect(pin('moon', 1570)).toEqual([1100, 0, 0]);
  // A pin that follows a place finds none before there is a ground, and follows the body.
  const onPlace = { pin: { follows: 'place' }, angles: { stars: [0, 0], ground: [180, 0] } } as const;
  expect(pin('planet', 1600, onPlace)).toEqual([990, expect.closeTo(0, 60), 0]);
  expect(pin('planet', 1510, onPlace)).toEqual([1000, 0, 0]);
});

test('the ground is in front only while there is one', () => {
  const frame = (chosen: string, year: number) => {
    return frameOf(HAND, viewOf(`block:hand/${chosen}`, inYear(year), { width: 100 }));
  };
  expect([frame('planet', 1510), frame('planet', 1530)]).toEqual(['stars', 'ground']);
  expect([frame('town', 1510), frame('town', 1530), frame('town', 1750)]).toEqual([
    'stars',
    'ground',
    'ground',
  ]);
  // The planet stands in for the disc that it was made of, and lends its ground.
  expect([frame('disc', 1400), frame('disc', 1600)]).toEqual(['stars', 'ground']);
  // The moon has no ball here, and lies over the ground of no other.
  expect(frame('moon', 1555)).toBe('stars');
});

/** The same for the tiny worlds, by hand from their recipes. */
const BY_HAND: Readonly<
  Record<TinyWorld, readonly [chosen: string, date: string, state: string, about: string][]>
> = {
  one: [
    ['moon', '-4510000000-03-10 06:00', 'there', 'moon'],
    ['moon', '-4510000000-03-10 05:59:59.999999999', 'not there yet', 'striker'],
    // Neither the striker nor home was there, and home goes round in the system.
    ['moon', '-4550000000-01-01 00:00', 'not there yet', 'home'],
    ['striker', '-4510000000-03-10 05:59:59.999999999', 'there', 'striker'],
    ['striker', '-4510000000-03-10 06:00', 'became another', 'moon'],
    ['striker', '2000-01-01 00:00', 'became another', 'moon'],
    ['town', '-3000-01-01 00:00', 'not there yet', 'town'],
    ['town', '-4550000000-01-01 00:00', 'not there yet', 'home'],
  ],
  two: [
    ['половина-2', '-61000000-07-01 23:59:59.999999999', 'not there yet', 'месяц'],
    ['месяц', '-61000000-07-02 00:00', 'became another', 'половина-1'],
    ['왼쪽', '1000-01-01 00:00', 'became another', '하나'],
    // No source says which of the two gave more, so the first that the recipe names stands in.
    ['하나', '0900-01-01 00:00', 'not there yet', '왼쪽'],
    ['เมือง', '1066-10-14 09:00', 'gone', 'เมือง'],
  ],
};

describe.for(WORLDS)('tiny world %s', (name) => {
  const world = tinyWorld(name);

  test.for(BY_HAND[name])('%s on %s: %s, and about %s', ([chosen, words, state, about]) => {
    const date = dateIn(world, words);
    expect(aboutAt(world, `block:${name}/${chosen}`, date)).toEqual({
      state,
      about: `block:${name}/${about}`,
    });
  });

  test('every view is about something that has a place, on any date of the release', () => {
    const whole = randomWholes(8n);
    const root = world.things.find(({ parent }) => parent === undefined);
    const [first, last] = [root?.life.start.date.day ?? 0, world.release.present.day];
    const edges = world.things.flatMap(({ life }) => {
      return [life.start.date, ...(life.end ? [life.end.date] : [])].flatMap((edge) => {
        return [addSpan(edge, { days: -1, nanoseconds: 86_399_999_999_999 }), edge];
      });
    });
    const anywhere = Array.from({ length: 30 }, () => ({ day: whole(first + 1, last), nanoseconds: 0 }));
    for (const date of [...edges.filter(({ day }) => day > first), ...anywhere]) {
      for (const { id, life } of world.things) {
        const { state, about } = aboutAt(world, id, date);
        expect(state === 'there').toBe(isThere(date, life));
        const { parent, life: aboutLife } = world.things.find((thing) => thing.id === about) ?? {};
        const around = world.things.find((thing) => thing.id === parent);
        const isHeld = (aboutLife && isThere(date, aboutLife)) || (around && isThere(date, around.life));
        expect(isHeld, `${id} on day ${date.day} is about ${about}`).toBe(true);
        expect(() => middleOf(world, about, date)).not.toThrow();
      }
    }
  });
});

function inYear(year: number): ExactDate {
  return dateIn(HAND, `${year}-01-01 00:00`);
}

function dateIn({ release }: World, words: string): ExactDate {
  return sound(sound(calendarOf(release.calendar)).read(words)).from;
}

function viewOf(chosen: string, date: ExactDate, rest: Partial<View>): View {
  return {
    release: 'hand',
    chosen,
    pin: { follows: 'body' },
    angles: { stars: [0, 0] },
    width: 100,
    date,
    pace: STILL,
    layers: [],
    marks: [],
    ...rest,
  };
}
