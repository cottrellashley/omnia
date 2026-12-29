import { beforeAll, describe, expect, test } from 'vitest';
import type { LivesEntry } from '../../contract/lives.ts';
import type { PageName } from '../../contract/pages.ts';
import { addSpan, compareDates, type ExactDate, isDuring, spanOf } from '../../contract/time/dates.ts';
import { type Pace, STILL } from '../../contract/time/pace.ts';
import type { View } from '../../contract/view.ts';
import type { StaysRead } from '../../engine/brain/lives.ts';
import { nextStays, type PictureAhead } from '../../engine/brain/lives-ahead.ts';
import { servingIn } from '../../engine/brain/stay-pages.ts';
import { inFull } from '../../engine/brain/widths.ts';
import type { StaysSeen } from '../../engine/plan/plan.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import type { Told } from '../cook/stays.ts';
import { type InTown, RADIUS, type Spot, TOWN_RELEASE, townsfolk, wideCity } from '../cook/town.ts';
import { ballFrom, type Look, readOf, type TownOnBall, townOnBall, wideAtBall } from './town.ts';
import { chances, WINDOW } from './views.ts';

/** How large something has to be to come out, in widths. */
const COMES_OUT = limits.pictures.standing.fromPixels / limits.pictures.size.highPixels;

/** How far a picture reaches from its middle, in widths. */
const [ASIDE, ABOVE] = [WINDOW.across, WINDOW.down].map((side) => side / WINDOW.down / 2) as [number, number];

/** The widest picture that shows anything of what stands on the ground, as a power of ten. */
const WIDEST = Math.log10(limits.pictures.groundRises.fromMetres - 1);

const DAY = 86_400;

/** The town on hills of up to 60 metres, so steep in places that they rise by 4 metres in 10. */
function onHills(town: readonly InTown[]): InTown[] {
  return town.map((one) => {
    const [east, north] = one.spot;
    return { ...one, height: 300 + 60 * Math.sin(east / 150) * Math.cos(north / 130) };
  });
}

/** What stands on some ground, and how many of it all the pictures of a test show at the least. */
const GROUNDS: readonly [string, () => readonly InTown[], number][] = [
  ['the town', townsfolk, 20_000],
  ['the same town on hills', () => onHills(townsfolk()), 20_000],
  ['a city that is cut by date where the tiles are wide', wideCity, 1_000],
];

describe.each(GROUNDS)('%s', { timeout: 60_000 }, (_, standing, many) => {
  const town = standing();
  const lots = chances(1_800n);
  let on: TownOnBall;
  beforeAll(async () => {
    on = await townOnBall(town);
  }, 60_000);

  /** Where somebody stands, while time stands still or runs. */
  function randomLook(widest = WIDEST): { look: Look; view: Pick<View, 'date' | 'width'> & { pace: Pace } } {
    const { spot, height } = lots.oneOf(town);
    const width = 10 ** lots.between(1, widest);
    const { life } = lots.oneOf(town);
    // The very instant at which something comes or goes, one nanosecond before it, and one after.
    const at = addSpan(
      life.end && lots.isSo() ? life.end.date : life.start.date,
      spanOf(BigInt(lots.whole(-1, 2))),
    );
    const date = compareDates(at, TOWN_RELEASE.present) > 0 ? TOWN_RELEASE.present : at;
    const days = Math.floor(10 ** lots.between(0, 5));
    // A picture with depth looks straight down, and takes in far more of the ground than any hill is high.
    const perspective = width > 1_000 && lots.isSo() ? lots.between(0, inFull()) : 0;
    const tilt = perspective > 0 || lots.isSo(4) ? 0 : 45;
    return {
      look: { spot, height, width, heading: lots.between(0, 360), tilt, perspective },
      view: { width, date, pace: lots.isSo(3) ? { days, nanoseconds: 0 } : STILL },
    };
  }

  test('in any picture, on any date and at any pace, the pages show whoever is there, and nobody else', () => {
    let shown = 0;
    for (let round = 0; round < 250; round += 1) {
      const { look, view } = randomLook();
      const words = JSON.stringify({ look, view });
      const read = readOf(on.known(), view as View, [ballFrom(on.ball, look)]);
      expect(read.needs, words).toEqual([]);
      const all = shownBy(read);
      const numbers = new Set(all.map(({ number }) => number));
      // Whoever lies in several pages is shown by one of them.
      expect(all.length, words).toBe(numbers.size);
      const shortest = 0.5 * view.pace.days * DAY;
      const least = COMES_OUT * view.width * wideAtBall(look);
      const expected = town.filter((one) => {
        return isThere(one, view.date) && stepped(one.size) >= least && lastsIn(one) >= shortest;
      });
      const those = new Set(expected.map(({ number }) => number));
      expect(
        [...numbers].filter((number) => !those.has(number)),
        words,
      ).toEqual([]);
      const seen = inPicture(expected, look).filter(({ number }) => !numbers.has(number));
      expect(seen, words).toEqual([]);
      shown += numbers.size;
    }
    expect(shown).toBeGreaterThan(many);
  });

  test('a picture asks for a few pages of the directory, and for no more pages than it may have', () => {
    for (let round = 0; round < 1_000; round += 1) {
      const { look, view } = randomLook();
      const { restsOn } = readOf(on.known(), view as View, [ballFrom(on.ball, look)]);
      expect(restsOn.directory.length).toBeLessThanOrEqual(limits.line.directoryOfLives.atMostPages);
      expect(restsOn.pages.length).toBeLessThanOrEqual(limits.line.stays.atMostPages);
    }
  });

  test('on the way in, the pages of a picture that lies a second ahead are asked for with those that come next', () => {
    let early = 0;
    for (let round = 0; round < 60; round += 1) {
      const { look, view } = randomLook();
      // A zoom of one power of ten in a second, as `ahead.ts` would tell of it.
      const [known, met] = [on.known(), new Map<number, PictureAhead>()];
      const wide = (times: number): PictureAhead => {
        const ahead = met.get(times) ?? {
          view: { ...view, width: look.width * times } as View,
          balls: [ballFrom(on.ball, { ...look, width: look.width * times })],
          grounds: [],
        };
        met.set(times, ahead);
        return ahead;
      };
      const zoom = { after: (ms: number) => wide(10 ** (-ms / 1000)), wider: wide };
      const wantedIn = (ahead: PictureAhead) => readOf(known, ahead.view, ahead.balls).restsOn.pages;
      const given: PageName[] = [];
      for (const need of nextStays(known, WINDOW, zoom, () => false)) {
        if (need === 'pause') break;
        if (need !== 'breath' && 'stays' in need) given.push(need.stays);
      }
      const [now, soon, later] = [0, 150, 1_200].map((ms) => wantedIn(zoom.after(ms))) as [
        readonly PageName[],
        readonly PageName[],
        readonly PageName[],
      ];
      expect(new Set(given), JSON.stringify({ look, view })).toEqual(new Set([...now, ...soon, ...later]));
      // Whatever the picture of now lacks comes before all that can wait.
      expect(new Set(given.slice(0, now.length))).toEqual(new Set(now));
      early += later.filter((page) => !now.includes(page) && !soon.includes(page)).length;
    }
    expect(early).toBeGreaterThan(5);
  });

  /** All that a plan shows, as the chip will find it out. */
  function shownBy({ stays }: Pick<StaysRead, 'stays'>): Told[] {
    return stays.flatMap(({ shortest, pages }: StaysSeen) => {
      return pages.flatMap(({ page, least, reached }) => {
        return (on.pages.get(page)?.told ?? []).filter(({ start, end, size, lasts }) => {
          return start <= reached && reached < end && size >= least && lasts >= shortest;
        });
      });
    });
  }
});

function isThere({ life: { start, end } }: InTown, date: ExactDate): boolean {
  if (!end) return compareDates(start.date, date) <= 0;
  return isDuring(date, { from: start.date, to: end.date });
}

/** How long somebody is there, in seconds. */
function lastsIn({ life: { start, end } }: InTown): number {
  if (!end) return Number.POSITIVE_INFINITY;
  return (end.date.day - start.date.day) * DAY + (end.date.nanoseconds - start.date.nanoseconds) / 1e9;
}

/** A size as the pages tell it, rounded down to a step of which eight double it. */
function stepped(size: number): number {
  return 2 ** (Math.floor(Math.log2(size) * 8) / 8);
}

/** Those of whom a picture shows the foot, the top, or a side. */
function inPicture(all: readonly InTown[], look: Look): InTown[] {
  const { spot, height, width, heading, tilt, perspective } = look;
  const [sine, cosine] = [Math.sin((heading * Math.PI) / 180), Math.cos((heading * Math.PI) / 180)];
  const [lean, over] = [Math.sin((tilt * Math.PI) / 180), Math.cos((tilt * Math.PI) / 180)];
  /** Whether a place is in the picture: so many metres to the east and the north of its middle, and over it. */
  const isSeen = ([east, north]: Spot, high: number) => {
    const aside = east * cosine - north * sine;
    const ahead = east * sine + north * cosine;
    // What is nearer to the eye than the middle of the picture lies where that is less wide.
    const wide = width - perspective * (high * over - ahead * lean);
    return Math.abs(aside) <= ASIDE * wide && Math.abs(ahead * over + high * lean) <= ABOVE * wide;
  };
  return all.filter((one) => {
    const [east, north] = [one.spot[0] - spot[0], one.spot[1] - spot[1]];
    // The ground bends away under the eye.
    const high = one.height - height - (east * east + north * north) / (2 * RADIUS);
    const half = one.size / 2;
    return (
      isSeen([east, north], high) ||
      isSeen([east, north], high + one.size) ||
      isSeen([east + half, north], high) ||
      isSeen([east - half, north], high) ||
      isSeen([east, north + half], high) ||
      isSeen([east, north - half], high)
    );
  });
}

test('the pages that serve a date are the same ones whichever date was asked about before', () => {
  const lots = chances(77n);
  const dates = () => {
    const [one, other] = [lots.whole(0, 40), lots.whole(41, 80)];
    const at = (day: number): ExactDate => ({ day, nanoseconds: lots.isSo() ? 0 : 500 });
    return { from: at(one), to: at(other) };
  };
  const pages = Array.from({ length: 60 }, (_, at) => ({ page: `page ${at}`, dates: dates() }));
  const entry = { pages } as unknown as LivesEntry;
  for (let count = 0; count < 2_000; count += 1) {
    const date: ExactDate = { day: lots.whole(-2, 84), nanoseconds: lots.oneOf([0, 499, 500, 501]) };
    const expected = pages.filter((page) => isDuring(date, page.dates)).map(({ page }) => page);
    expect(servingIn(entry, date).map(({ page }) => page)).toEqual(expected);
  }
});
