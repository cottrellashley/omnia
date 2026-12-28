import { withCommas } from '../../contract/checked.ts';
import { calendarOf } from '../../contract/time/calendar.ts';
import type { World } from '../../contract/world.ts';
import { blockOf } from '../block.ts';
import { coverOf } from '../cover/areas.ts';
import { promisedFor, wholeOf } from '../cover/promises.ts';
import { datesInWords } from '../words.ts';

/** What the recipes of a world describe, counted. */
export function describedBy(world: World): string {
  const { release, things, happenings, parts, descents, journeys, sources } = world;
  const counts = [
    counted(things.length, 'thing'),
    counted(happenings.length, 'happening'),
    counted(parts.length, 'part'),
    counted(descents.length, 'descent'),
    counted(journeys.length, 'journey'),
    counted(sources.length, 'source'),
  ];
  return `They describe release "${release.name}": ${counts.slice(0, -1).join(', ')} and ${counts.at(-1)}.`;
}

export function counted(count: number, what: string): string {
  return `${withCommas(count)} ${count === 1 ? what : `${what}s`}`;
}

/** The dates on which a thing can be chosen and the zoom has nothing to show at any width up to its parent. */
export function emptyDates(world: World): string[] {
  const block = blockOf(world);
  const { value: calendar } = calendarOf(block.release.calendar);
  return block.things.flatMap((id) => {
    const whole = wholeOf(block, id);
    return coverOf(whole, promisedFor(block, id)).flatMap(({ dates, widths, isCovered }) => {
      const isWhole = widths.from === whole.widths.from && widths.to === whole.widths.to;
      return isCovered || !isWhole || !calendar ? [] : [`"${id}" ${datesInWords(dates, calendar)}`];
    });
  });
}

/** What the recipes describe and no page holds yet, so that nobody looks for it in the picture. */
export function notCooked({ things, happenings, parts, journeys }: World): string[] {
  const ofHappenings = new Set(happenings.map(({ id }) => id));
  const courses = parts.flatMap((part) => {
    return part.kind === 'lines' ? part.lines.filter((line) => !('track' in line)) : [];
  });
  const effects = [...things, ...happenings].flatMap(({ effects }) => effects);
  const left: [count: number, what: string][] = [
    [courses.length, 'line along the ground'],
    [effects.length, 'effect of one thing on another'],
    [parts.filter(({ of }) => ofHappenings.has(of)).length, 'part of a happening'],
    [journeys.length, 'journey'],
  ];
  return [
    ...left.flatMap(([count, what]) => (count > 0 ? [counted(count, what)] : [])),
    'the sources, and how sure each fact is',
  ];
}

/** Lines of words in columns. Whatever stands under a number is a number, and those end at one place. */
export function inColumns(rows: readonly (readonly string[])[]): string[] {
  const widths = (rows[0] ?? []).map((_, at) => Math.max(...rows.map((row) => row[at]?.length ?? 0)));
  return rows.map((row) => {
    const cells = row.map((cell, at) => {
      const width = widths[at] ?? 0;
      return at === 0 ? cell.padEnd(width) : cell.padStart(width);
    });
    return `  ${cells.join('   ')}`.trimEnd();
  });
}
