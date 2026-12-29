import { expect, test } from 'vitest';
import {
  dated,
  events,
  inCalendar,
  sequence,
  subjects,
  through,
  visitActions,
} from '../../apps/omnia/history/chronicle.ts';
import { episodes, stories } from '../../apps/omnia/history/records.ts';
import { read } from '../../contract/reading.ts';
import { type Calendar, calendarOf } from '../../contract/time/calendar.ts';
import { STILL } from '../../contract/time/pace.ts';
import { action } from '../../engine/act/actions.ts';

const dayZero = '1777-10-17';
const calendar = calendarOf({ name: 'gregorian', dayZero }).value as Calendar;
const entries = inCalendar(calendar);

test('each article and stop has a distinct address, a title, an account and named sources', () => {
  const records = [...episodes, ...stories];
  expect(new Set(records.map(({ id }) => id)).size).toBe(records.length);
  for (const { id, title, text, sources } of records) {
    expect(id).toMatch(/^[a-z][a-z0-9]*(-[a-z0-9]+)*$/);
    expect(title, id).toMatch(/\S/);
    expect(text, id).toMatch(/\S/);
    expect(sources.length, id).toBeGreaterThan(0);
    for (const [name, url] of sources) {
      expect(name, id).toMatch(/\S/);
      expect(new URL(url).protocol, id).toBe('https:');
    }
  }
});

test('every stop describes its location and reaches an article whose links resolve', () => {
  for (const event of episodes) {
    expect(events.get(event.id)).toBe(event);
    expect(subjects.has(event.story), event.id).toBe(true);
    expect(event.place, event.id).toMatch(/\S/);
    expect(event.extent, event.id).toMatch(/\S/);
    expect(Math.abs(event.lat), event.id).toBeLessThanOrEqual(90);
    expect(Math.abs(event.lon), event.id).toBeLessThanOrEqual(180);
  }
  for (const story of stories) {
    expect(subjects.get(story.id)).toBe(story);
    expect(story.lead, story.id).toMatch(/\S/);
    expect(story.question, story.id).toMatch(/\S/);
    for (const link of story.related) {
      expect(link).not.toBe(story.id);
      expect(subjects.has(link), story.id).toBe(true);
    }
  }
});

test('Franklin’s journey and Saratoga both lead to an idea with no location of its own', () => {
  expect(subjects.get('alliances')?.kind).toBe('Idea');
  expect(sequence.some(({ story }) => story === 'alliances')).toBe(false);
  for (const [id, kind] of [
    ['benjamin-franklin', 'Journey'],
    ['battles-of-saratoga', 'Battle'],
  ] as const) {
    expect(subjects.get(id)?.kind).toBe(kind);
    expect(subjects.get(id)?.related).toContain('alliances');
    expect(subjects.get('alliances')?.related).toContain(id);
    expect(sequence.filter(({ story }) => story === id).length).toBeGreaterThan(1);
  }
});

test('stops across stories are in date order and use the release’s own day zero', () => {
  expect(sequence).toEqual(episodes.toSorted((a, b) => Date.parse(a.date) - Date.parse(b.date)));
  expect(entries.map(({ event }) => event)).toEqual(sequence);
  for (const { event, day } of entries) {
    expect(event.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(day, event.id).toBe((Date.parse(event.date) - Date.parse(dayZero)) / 86_400_000);
    expect(calendar.inWords({ day, nanoseconds: 0 }).split(' ')[0]).toBe(event.date);
  }
  const atParis = events.get('paris-treaties');
  expect(atParis && dated(atParis)).toBe('6 Feb 1778');
  expect(() => inCalendar({ ...calendar, read: () => ({ fault: 'Unknown date' }) })).toThrow('Unknown date');
});

test('the trail grows only on recorded days, closes after its last day and works in reverse', () => {
  const battle = entries.filter(({ event }) => event.story === 'battles-of-saratoga');
  const visible = (day: number) => through(battle, day).map(({ event }) => event.id);
  const first = ['freemans-farm'];
  const both = [...first, 'bemis-heights'];
  // 19 September, 7 October and 17 October, with the day of surrender as day zero.
  expect(through([], 0)).toEqual([]);
  expect(visible(-29)).toEqual([]);
  expect(visible(-28)).toEqual(first);
  expect(visible(-11)).toEqual(first);
  expect(visible(-10)).toEqual(both);
  expect(visible(-1)).toEqual(both);
  expect(visible(0)).toEqual([...both, 'saratoga-surrender']);
  expect(visible(1)).toEqual([]);
  expect(visible(-10)).toEqual(both);
  expect(visible(-29)).toEqual([]);
});

test('a visit stops time, clears the pick and sets daylight before flying to longitude, latitude', () => {
  for (const entry of entries) {
    const { event, day } = entry;
    const commands = visitActions(entry);
    for (const command of commands) expect(read(action, command)).toEqual({ value: command });
    const date = commands.find((command) => 'date' in command)?.date;
    if (!date) throw new Error(`No date for ${event.id}`);
    const localHour = date.nanoseconds / 3.6e12 + event.lon / 15;
    expect(Math.abs(localHour - 12), event.id).toBeLessThanOrEqual(0.5);
    const width = subjects.get(event.story)?.kind === 'Battle' ? 720_000 : 6_400_000;
    expect(commands, event.id).toEqual([
      { pace: STILL },
      { pick: 'nothing' },
      { date: { day, nanoseconds: date.nanoseconds } },
      { fly: { place: { on: 'block:cosmos/earth', at: [event.lon, event.lat], width } } },
    ]);
  }
});
