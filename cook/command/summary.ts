import { withCommas } from '../../contract/checked.ts';
import { calendarOf } from '../../contract/time/calendar.ts';
import type { World } from '../../contract/world.ts';
import { blockOf } from '../block.ts';
import { claimsFor } from '../cover/claims.ts';
import { datesInWords, widthsInWords } from '../words.ts';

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

export function counted(count: number, what: string, whats = `${what}s`): string {
  return `${withCommas(count)} ${count === 1 ? what : whats}`;
}

/**
 * Where something is and nobody has made a picture of it, one line for each stretch of dates and widths of a thing. Each
 * is a debt, and the zoom says there that it is not made yet. After so many lines it only counts the rest.
 */
export function notMadeYet(world: World, most = Number.POSITIVE_INFINITY): string[] {
  const block = blockOf(world);
  const { value: calendar } = calendarOf(block.release.calendar);
  const debts = block.things.flatMap((id) => {
    return claimsFor(block, id).flatMap(({ dates, widths, shows }) => {
      if (shows !== 'not made yet' || !calendar) return [];
      return [`"${id}" ${datesInWords(dates, calendar)}, ${widthsInWords(widths)}`];
    });
  });
  if (debts.length === 0) return ['Nothing in it is "not made yet".'];
  const left = debts.length - most;
  return [
    `${counted(debts.length, 'stretch', 'stretches')} of dates and widths ${debts.length === 1 ? 'is' : 'are'} "not made yet". Something is there, and no recipe gives a picture of it:`,
    ...debts.slice(0, most).map((debt) => `  ${debt}`),
    ...(left > 0 ? [`  and ${withCommas(left)} more, which the command "check" lists`] : []),
  ];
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
