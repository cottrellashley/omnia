import { beforeAll, describe, expect, test } from 'vitest';
import { middleOf, secondsBetween } from '../../contract/lives.ts';
import type { PageName } from '../../contract/pages.ts';
import { type ExactDate, rightBefore } from '../../contract/time/dates.ts';
import { isThere } from '../../contract/time/life.ts';
import { notchAt } from '../../contract/time/notches.ts';
import { STILL } from '../../contract/time/pace.ts';
import type { View } from '../../contract/view.ts';
import type { StaysRead } from '../../engine/brain/lives.ts';
import { staysAsked } from '../../engine/brain/standing.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { dateOf, townsfolk } from '../cook/town.ts';
import { ballFrom, readOf, type TownOnBall, townOnBall } from './town.ts';
import { WINDOW } from './views.ts';

/** A visit with the directory in hand. Only the pages of stays can be late. */
describe('borrowing the stays of a neighbouring date', () => {
  const town = townsfolk(40_000, 18n);
  let on: TownOnBall;
  beforeAll(async () => {
    on = await townOnBall(town);
  });

  function visit(width: number, heading: number) {
    const balls = [
      ballFrom(on.ball, { width, heading, spot: [0, 0], height: 100, tilt: 45, perspective: 0 }),
    ];
    const viewAt = (date: ExactDate) => ({ width, date, pace: STILL }) as View;
    const read = (date: ExactDate, cached?: ReadonlySet<PageName>) => {
      const known = on.known((key) => !cached || !on.pages.has(key) || cached.has(key));
      return readOf(known, viewAt(date), balls);
    };
    return { balls, viewAt, read };
  }

  /** Those the chip may draw, before projection and occlusion. Only the fixture has the numbers identifying them. */
  function candidates({ stays }: StaysRead, date: ExactDate) {
    const result: number[] = [];
    for (const { pages, shortest } of stays) {
      for (const { page, reached, now, least, sunk, instead } of pages) {
        const held = on.pages.get(page);
        if (!held) throw new Error('The plan must use a page in the town.');
        if (instead) {
          expect(reached).toBe(notchAt(held.stays.dates, date));
          expect(now).toBe(secondsBetween(middleOf(held.stays.dates), date));
        }
        if (sunk >= 1) continue;
        for (const { number, start, end, size, lasts } of held.told) {
          if (start <= reached && reached < end && size >= least && lasts >= shortest) result.push(number);
        }
      }
    }
    return result;
  }

  test('on a rewind the houses that survived stay in the plan as each page of their year arrives', () => {
    const { read } = visit(300, 20);
    const date = dateOf(1800);
    const later = new Set(read(dateOf(1850)).restsOn.pages);
    const full = read(date);
    const waiting = read(date, later);
    const held = new Set(full.restsOn.pages.filter((page) => later.has(page)));
    const without = candidates(read(date, held), date);
    const kept = candidates(waiting, date);
    const all = candidates(full, date);
    const cached = new Set(
      [...later].flatMap((page) => on.pages.get(page)?.told.map(({ number }) => number) ?? []),
    );
    expect(new Set(kept)).toEqual(new Set(all.filter((id) => cached.has(id))));
    expect(kept.length).toBeGreaterThan(without.length);
    expect(kept.length).toBeLessThan(all.length);
    expect(waiting.needs.length).toBeGreaterThan(0);
    const missing = full.restsOn.pages.filter((page) => !later.has(page));
    for (const order of [missing, missing.toReversed()]) {
      const resident = new Set(later);
      for (const page of order) {
        resident.add(page);
        const now = candidates(read(date, resident), date);
        const shown = new Set(now);
        expect(now.length).toBe(shown.size);
        expect(kept.filter((id) => !shown.has(id))).toEqual([]);
      }
    }
  });

  test('a page arriving from either side cannot supply an expired stay or a second copy of a stay', () => {
    let borrowed = 0;
    for (const year of [1000, 1450, 1760, 1800, 1840, 1900]) {
      for (const heading of [20, 110]) {
        for (const width of [70, 150, 300, 800, 1100, 1500, 2400, 4000, 5600, 8000]) {
          const { read } = visit(width, heading);
          const date = dateOf(year);
          const full = read(date);
          const earlier = read(dateOf(year - 50)).restsOn.pages;
          const later = read(dateOf(year + 50)).restsOn.pages;
          for (const pages of [earlier, later, [...earlier, ...later]]) {
            const waiting = read(date, new Set(pages));
            const ids = candidates(waiting, date);
            const where = JSON.stringify({ year, heading, width, held: pages.length });
            expect(
              ids.filter((id) => !town[id] || !isThere(date, town[id].life)),
              where,
            ).toEqual([]);
            expect(ids.length, where).toBe(new Set(ids).size);
            if (waiting.stays.some(({ pages }) => pages.some(({ instead }) => instead))) borrowed++;
            const after = read(date, new Set([...pages, ...full.restsOn.pages]));
            expect(after, where).toEqual(full);
          }
        }
      }
    }
    expect(borrowed).toBeGreaterThan(0);
  });

  test('a stay on an older page disappears at the exact end of its life', () => {
    const { read } = visit(300, 20);
    const earlier = new Set(read(dateOf(1750)).restsOn.pages);
    const date = dateOf(1770);
    const waiting = read(date, earlier);
    const borrowed = waiting.stays.map((one) => ({
      ...one,
      pages: one.pages.filter(({ instead }) => instead),
    }));
    const [id] = candidates({ ...waiting, stays: borrowed }, date);
    const end = id === undefined ? undefined : town[id]?.life.end?.date;
    if (!end) throw new Error('The town needs a borrowed stay with a recorded end.');
    expect(candidates(read(rightBefore(end), earlier), rightBefore(end))).toContain(id);
    expect(candidates(read(end, earlier), end)).not.toContain(id);
  });

  test('a substitute cannot crowd out the page that should replace it', () => {
    const { balls, viewAt } = visit(300, 20);
    const known = on.known();
    const view = viewAt(dateOf(1800));
    const [own] = staysAsked(known, view, WINDOW, balls).flatMap(({ pages }) => pages);
    if (!own) throw new Error('The town must have something to show.');
    const many = limits.line.stays.atMostPages;
    const dates = { from: dateOf(1700), to: dateOf(1900) };
    const wanted = Array.from({ length: many }, (_, at) => ({ ...own, page: String(at), dates }));
    const older = { ...own, dates: { from: dateOf(1500), to: dates.from } };
    const entry = {
      pages: [...wanted, older],
      heights: own.heights,
      below: [false, false, false, false],
    } as const;
    const asked = staysAsked({ ...known, lives: () => entry }, view, WINDOW, balls);
    expect(asked.flatMap(({ pages }) => pages.map(({ page }) => page))).toEqual(
      wanted.map(({ page }) => page),
    );
  });
});
