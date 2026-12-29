import { expect, test, vi } from 'vitest';
import { linkOf, readLink } from '../../contract/link.ts';
import { type ExactDate, rightBefore } from '../../contract/time/dates.ts';
import type { View } from '../../contract/view.ts';
import { changesBetween } from '../../engine/act/intervals.ts';
import * as plots from '../../engine/act/sites.ts';
import { compileSurvey } from '../../engine/act/surveys.ts';
import { planOf } from '../../engine/brain/plan.ts';
import {
  bridge,
  closure,
  control,
  corrected,
  known,
  pinned,
  reach,
  west,
  world,
  year,
} from './change-reach.ts';
import { blockOf, dateTo, knownIn, made, widthTo } from './known.ts';
import { WINDOW } from './views.ts';

const widths = [1_500_000, 637_000, 100_000, 40_000, 25_000, 8000, 5000, 3000, 1000, 150, 28, 0.5];
const original = compileSurvey(west);
const edited = compileSurvey(corrected);
const direct = (date: ExactDate, width: number): View => ({ ...pinned, date, width });
const seek = (view: View, date: ExactDate) => dateTo(known, world, view, date);
const zoom = (view: View, width: number) => widthTo(known, view, width);
const reopen = (view: View) => made(readLink(linkOf(view)).value);

test('the deck pin and the state of the crossing survive both orders of travel, rewind and a link', () => {
  const built = made(bridge.life).start.date;
  const fresh = knownIn(blockOf(world));
  const stops: readonly [ExactDate, boolean, boolean, string][] = [
    [rightBefore(built), false, false, 'A'],
    [built, true, true, 'A'],
    [rightBefore(year(1891)), true, true, 'A'],
    [year(1891), true, true, 'B'],
    [rightBefore(year(1892)), true, true, 'B'],
    [year(1892), true, false, 'B'],
    [rightBefore(year(1893)), true, false, 'B'],
    [year(1893), true, false, 'A'],
    [rightBefore(year(1894)), true, false, 'A'],
    [year(1894), true, true, 'A'],
  ];
  const route = [...stops, ...stops.toReversed()];
  // Shift the start of each pass to approach each boundary at every width.
  for (let start = 0; start < widths.length; start++) {
    let view = pinned;
    for (const [step, [date, present, open, holder]] of route.entries()) {
      const width = made(widths[(start + step) % widths.length]);
      const target = direct(date, width);
      const first = zoom(seek(view, date), width);
      const second = seek(zoom(view, width), date);
      expect(first).toEqual(target);
      expect(second).toEqual(target);
      view = reopen(second);
      expect(view).toEqual(target);
      const plan = planOf(known, view, WINDOW);
      expect(plan.needs).toHaveLength(0);
      expect(plan).toEqual(planOf(fresh, target, WINDOW));
      const shot = reach(view, west, original);
      expect([shot.selected, shot.present, shot.open, shot.holder]).toEqual([
        bridge.name,
        present,
        open,
        holder,
      ]);
      expect(Math.hypot(shot.anchor.x, shot.anchor.y)).toBeLessThanOrEqual(0.1);
    }
  }
});

test('both short episodes survive a ten-year step even when neither end shows them', () => {
  const changes = (start: number, end: number) =>
    [...changesBetween(control, start, end), ...changesBetween(closure, start, end)]
      .sort((x, y) => Math.sign(end - start) * (x.at - y.at))
      .map(({ at, before, after }) => [at, before[0], after[0]]);
  const events = [
    [year(1891).day, 'A', 'B'],
    [year(1892).day, undefined, 'closed'],
    [year(1893).day, 'B', 'A'],
    [year(1894).day, 'closed', undefined],
  ];
  const reverse = events.toReversed().map(([at, x, y]) => [at, y, x]);
  // Display one quarter, a year or ten years per step, starting at either end.
  const days = Array.from({ length: 41 }, (_, i) => {
    const y = 1890 + Math.floor(i / 4);
    const first = year(y).day;
    return first + Math.floor(((year(y + 1).day - first) * (i % 4)) / 4);
  });
  for (const [step, shown] of [
    [1, 8],
    [4, 2],
    [40, 0],
  ] as const) {
    const route = days.filter((_, i) => i % step === 0);
    for (const path of [route, route.toReversed()]) {
      const stops = path
        .slice(1)
        .map((day) => reach(direct({ day, nanoseconds: 0 }, 100_000), west, original));
      expect(stops.filter((s) => s.holder === 'B')).toHaveLength(shown);
      expect(stops.filter((s) => !s.open)).toHaveLength(shown);
      expect(path.slice(1).flatMap((day, i) => changes(made(path[i]), day))).toEqual(
        path === route ? events : reverse,
      );
    }
  }
  expect(changes(year(1893).day, year(1891).day)).toEqual([
    [year(1893).day, 'A', 'B'],
    [year(1892).day, 'closed', undefined],
  ]);
  expect(changes(year(1891).day, year(1891).day)).toEqual([]);
});

test('a single survey changes both adjacent spans on one bank and can be withdrawn', () => {
  const withdrawn = compileSurvey({
    ...west,
    observations: corrected.observations.filter((o) => o.when.date.day !== year(1900).day),
  });
  expect(withdrawn).toEqual(original);
  expect(compileSurvey({ ...corrected, observations: corrected.observations.toReversed() })).toEqual(edited);
  const examples = new Map([
    [1800, [96, 96, 48]],
    [1850, [116, 48, 78]],
    [1900, [136, 0, 108]],
    [1930, [148, 80, 126]],
    [1960, [160, 160, 144]],
    [2020, [112, 112, 176]],
  ]);
  for (let y = 1800; y <= 2020; y++) {
    const view = direct(year(y), 25_000);
    const before = reach(view, west, original),
      after = reach(view, corrected, edited);
    expect(after.east).toEqual(before.east);
    expect(after.amplitude).toBe(before.amplitude);
    if (y === 1800 || y >= 1960) expect(after.west).toEqual(before.west);
    expect(reach(view, west, withdrawn).west).toEqual(before.west);
    if (examples.has(y))
      expect([before.west.count, after.west.count, before.east.count]).toEqual(examples.get(y));
    for (const [request, page, summary] of [
      [west, original, before],
      [corrected, edited, after],
    ] as const) {
      const detail = reach(zoom(view, 150), request, page);
      for (const key of ['west', 'east'] as const) {
        const bank = summary[key];
        const count = made(bank.count);
        const sites = made(detail[key].sites);
        expect(sites).toHaveLength(count);
        const patches = made(bank.patches);
        expect(patches.map((p) => p.count)).toEqual(
          patches.map(
            (p) =>
              sites.filter((s) => s.x >= p.x && s.x < p.x + p.width && s.y >= p.y && s.y < p.y + p.width)
                .length,
          ),
        );
      }
    }
  }
});

test('a distant visit needs only totals, then patches, then the same occupied sites on either route', ({
  onTestFinished,
}) => {
  const split = vi.spyOn(plots, 'quarters');
  const locate = vi.spyOn(plots, 'siteIn');
  onTestFinished(() => {
    split.mockRestore();
    locate.mockRestore();
  });
  const at = (y: number, width: number) => reach(direct(year(y), width), west, original);
  const far = at(1900, 637_000);
  expect(split).not.toHaveBeenCalled();
  const middle = at(1900, 25_000);
  expect(locate).not.toHaveBeenCalled();
  const close = at(1900, 150);
  expect(locate).toHaveBeenCalledTimes(244);
  expect([far.west, far.east]).toEqual([
    { state: 'inferred', count: 136 },
    { state: 'inferred', count: 108 },
  ]);
  const peak = { west: at(1960, 28).west, east: at(2020, 28).east };
  const revised = reach(direct(year(1850), 150), corrected, edited);
  expect(revised.west.sites).toEqual(made(peak.west.sites).filter((s) => s.rank < 48));
  expect(revised.east.sites).toEqual(at(1850, 150).east.sites);
  for (const key of ['west', 'east'] as const) {
    const bank = middle[key];
    expect(bank.patches).toHaveLength(16);
    expect(bank.sites).toBeUndefined();
    expect(bank.patches).toEqual(close[key].patches);
    const sites = made(close[key].sites);
    expect(sites).toHaveLength(made(far[key].count));
    expect(sites).toEqual(made(peak[key].sites).filter((s) => s.rank < sites.length));
    expect(at(1900, 0.5)[key].sites).toEqual(sites);
  }
});

test('late pages never turn a missing bank into an empty one or override a later request', () => {
  const unsurveyed = { ...corrected, revision: 'no reports', observations: [] };
  const blank = compileSurvey(unsurveyed);
  for (const width of widths) {
    const view = reopen(zoom(seek(pinned, year(1900)), width));
    const pending = reach(view, corrected);
    expect(pending.west).toEqual({ state: 'pending' });
    expect(reach(view, corrected, original).west).toEqual(pending.west);
    const ready = reach(view, corrected, edited);
    expect(ready.west).toMatchObject({ state: 'recorded', count: 0 });
    if (width < 5000) expect(ready.west.sites).toEqual([]);
    expect(reach(view, unsurveyed, blank).west).toEqual({ state: 'unknown' });
    expect(ready.east).toEqual(pending.east);
    expect(ready.anchor).toEqual(pending.anchor);
    const back = seek(view, year(1892));
    const stale = reach(back, west, edited);
    expect(stale.west).toEqual({ state: 'pending' });
    expect(stale.open).toBe(false);
    expect(stale.holder).toBe('B');
    expect(reach(back, west, original).west).toEqual(reach(direct(year(1892), width), west, original).west);
  }
});

type Point = { x: number; y: number };
function onMesh(nodes: readonly Point[], s: number) {
  const t = s * (nodes.length - 1);
  const i = Math.min(Math.floor(t), nodes.length - 2);
  const a = made(nodes[i]),
    b = made(nodes[i + 1]);
  return { x: a.x + (t - i) * (b.x - a.x), y: a.y + (t - i) * (b.y - a.y) };
}
function apart(a: Point, b: Point) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

test('two tiles at different detail share the pinned endpoint and follow the same dated bend', () => {
  const budget = 0.125;
  const observed = new Map([
    [1800, 12],
    [1900, 25],
    [2020, 8],
  ]);
  const dates = Array.from({ length: 221 }, (_, i) => 1800 + i);
  for (const width of widths) {
    // For a quadratic bend of at most 25 m the lateral chord error is at most 25/n² m.
    // Use that to choose a mesh, then check the actual projection at and between the vertices.
    let n = 1;
    while ((25 * WINDOW.down) / (width * n * n) > budget) n *= 2;
    let worst = 0,
      jump = 0;
    const years = width >= 150 ? dates : [1800, 1850, 1900, 1960, 2020];
    for (const y of years) {
      const shot = reach(direct(year(y), width), west, original);
      expect(shot.survey).toBe(observed.has(y) ? 'recorded' : 'inferred');
      // The elapsed fraction follows this world's calendar, including leap days.
      const [from, to] = y < 1900 ? [1800, 1900] : [1900, 2020];
      const fraction = (shot.date.day - year(from).day) / (year(to).day - year(from).day);
      expect(shot.amplitude).toBeCloseTo(
        made(observed.get(from)) * (1 - fraction) + made(observed.get(to)) * fraction,
        10,
      );
      for (const side of [-1, 1]) {
        const mesh = (count: number) =>
          Array.from({ length: count + 1 }, (_, i) => shot.curve(side, i / count));
        const coarse = mesh(n),
          fine = mesh(2 * n);
        expect(coarse[0]).toEqual(shot.anchor);
        expect(fine[0]).toEqual(shot.anchor);
        expect(coarse[n]).toEqual(fine[2 * n]);
        for (let i = 0; i <= 4 * n; i++) {
          const s = i / (4 * n),
            reference = shot.curve(side, s);
          const a = onMesh(coarse, s),
            b = onMesh(fine, s);
          worst = Math.max(worst, apart(a, reference), apart(b, reference));
          jump = Math.max(jump, apart(a, b));
        }
      }
    }
    expect(worst).toBeLessThanOrEqual(budget);
    expect(jump).toBeGreaterThan(0);
    expect(jump).toBeLessThanOrEqual(2 * budget);
  }
});
