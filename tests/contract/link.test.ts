import { expect, test } from 'vitest';
import { linkOf, readLink, readVisitLink, visitLink } from '../../contract/link.ts';
import { STILL } from '../../contract/time/pace.ts';
import type { View } from '../../contract/view.ts';
import { randomViews } from '../random-views.ts';

const VIEW: View = {
  release: 'made up 1',
  chosen: 'block:up/ball',
  pin: { follows: 'place', rides: 'north', substance: 'water' },
  angles: { stars: [30, -20.5], ground: [-0.1, 90], height: 16.5 },
  away: { since: 6e21, by: [0.25, -0.5, 3e22], turned: -45, perspective: 0.5, before: 5e21 },
  kept: { thing: 'block:up/lid', since: 7e21 },
  picked: 'block:up/lid',
  width: 4.5e21,
  date: { day: -5_040_347_000_000, nanoseconds: 86_399_999_999_999 },
  pace: STILL,
  layers: ['borders', 'votes 1920'],
  marks: [{ thing: 'block:up/δ', style: 'ring' }],
};

const LINK =
  'release=made%20up%201&chosen=block:up/ball&follows=place&plate=north&substance=water&stars=30,-20.5' +
  '&ground=-0.1,90&height=16.5&away=6e21,0.25,-0.5,3e22,-45&perspective=0.5&before=5e21&kept=7e21@block:up/lid&picked=block:up/lid' +
  '&width=4.5e21&date=-5040347000000,86399999999999&layer=borders&layer=votes%201920' +
  '&mark=ring@block:up/%CE%B4';

test('a view is written so that a person can read most of it', () => {
  expect(linkOf(VIEW)).toBe(LINK);
  expect(readLink(LINK)).toEqual({ value: VIEW });
});

test('10,000 random views go to a link and back unchanged, whatever order its words stand in', () => {
  const views = randomViews(3n, 10_000);
  expect(views).toHaveLength(10_000);
  for (const view of views) {
    const link = linkOf(view);
    for (const words of [link, link.split('&').toReversed().join('&')]) {
      const { value } = readLink(words);
      // A plain comparison first, because the test's own is slow.
      if (JSON.stringify(value) !== JSON.stringify(view)) expect(value).toEqual(view);
    }
  }
});

test('a view of the first instants goes to a link and back with every digit of its date', () => {
  const date = { day: -5_040_347_000_000, nanoseconds: 0, finer: `${'0'.repeat(26)}125` };
  const link = LINK.replace(',86399999999999&', `,0.${'0'.repeat(26)}125&`);
  expect(linkOf({ ...VIEW, date })).toBe(link);
  expect(readLink(link)).toEqual({ value: { ...VIEW, date } });
});

test('a link opens on a still', () => {
  const pace = { days: 365, nanoseconds: 1 };
  expect(linkOf({ ...VIEW, pace })).toBe(LINK);
  const roundsBy = [{ pace, counts: 1, since: VIEW.date }];
  expect(linkOf({ ...VIEW, pace, roundsBy })).toBe(LINK);
});

test('a link leaves alone what it does not know, and reads its words in any order', () => {
  const words = LINK.split('&').toReversed();
  expect(readLink(`?from=a-friend&from=another&${words.join('&')}`)).toEqual({ value: VIEW });
});

test.for([
  ['', '"release" is missing. Give a name, in letters, digits, spaces, dots and hyphens.'],
  [LINK.replace('width=4.5e21', 'width=wide'), '"width" is "wide". Give metres, more than 0.'],
  [LINK.replace('width=4.5e21', 'width='), '"width" is "". Give metres, more than 0.'],
  [
    LINK.replace('width=4.5e21', 'width=40,000'),
    '"width" is "40,000". Give metres, more than 0. A number has no commas, and a point before its parts. Write 40000 or 40.000.',
  ],
  [LINK.replace('&width=4.5e21', ''), '"width" is missing. Give metres, more than 0.'],
  [
    LINK.replace('stars=30,-20.5', 'stars=30'),
    '"stars" is [30]. Give [longitude, latitude] in degrees, from -180 to 180 and from -90 to 90.',
  ],
  [
    LINK.replace('mark=ring@block:up/%CE%B4', 'mark=ring'),
    '"thing" is "". Give an id: "block:" and then letters, digits, dots, hyphens and slashes, with no space.',
  ],
  [
    LINK.replace('-5040347000000,', '-5040347000000.5,'),
    'The day is -5040347000000.5. Give a whole number of days, counted from day 0 of the release.',
  ],
  [
    LINK.replace('date=-5040347000000,86399999999999', 'date=-12,5,9'),
    '"date" is "-12,5,9". Give the day and the nanoseconds since its start, as in 0,43200000000000.',
  ],
  [
    LINK.replace(',3e22,-45', ',-45'),
    '"away" is "6e21,0.25,-0.5,-45". Give a record with "since", "by", "turned", "perspective" and "before".',
  ],
  [
    LINK.replace('perspective=0.5', 'perspective=-1'),
    '"perspective" is -1. Give how many widths more the picture takes in for each width that one goes further off, 0 or more.',
  ],
  [LINK.replace('before=5e21', 'before=0'), '"before" is 0. Give metres, more than 0.'],
  // Without what a click left over, nobody can say what these belong to.
  [LINK.replace('&away=6e21,0.25,-0.5,3e22,-45', ''), '"since" is missing. Give metres, more than 0.'],
  [LINK.replace('3e22,-45', '3e22,-181'), '"turned" is -181. Give degrees, from -180 to 180.'],
  [
    LINK.replace('7e21@block:up/lid', '7e21'),
    '"thing" is "". Give an id: "block:" and then letters, digits, dots, hyphens and slashes, with no space.',
  ],
  [LINK.replace('kept=7e21', 'kept=wide'), '"since" is "wide". Give metres, more than 0.'],
  [`${LINK}&layer=borders`, '"borders" is given twice here. Keep one of the two.'],
  [LINK.replace('follows=place', 'follows=body'), 'Only a place rides a plate. Let the pin follow a place.'],
] as [link: string, said: string][])('the link "%s" is refused in plain words', ([link, said]) => {
  expect(readLink(link).faults?.map((fault) => fault.said)).toContain(said);
});

test('a word that stands twice in a link is refused, with the same value as well', () => {
  const words = `${LINK}&sample=1,2`.split('&').filter((word) => !/^(?:layer|mark)=/.test(word));
  expect(words).toHaveLength(16);
  for (const word of words) {
    const [field] = word.split('=');
    const said = `"${field}" is given twice here. Keep one of the two.`;
    expect(readLink(`${LINK}&sample=1,2&${word}`).faults?.map((fault) => fault.said)).toEqual([said]);
  }
});

test('a waiting destination is one versioned word beside a normal link, with two exact dates', () => {
  const view = { ...VIEW, date: { day: -98, nanoseconds: 0, finer: '000000000000000000000009' } };
  const intent = {
    view: { ...VIEW, date: { ...VIEW.date, finer: '00003' } },
    full: 4.1e25,
    tracking: 'land' as const,
  };
  const link = visitLink(view, intent);
  expect(visitLink(VIEW)).toBe(LINK);
  expect(readLink(link)).toEqual({ value: view });
  expect(readVisitLink(link)).toEqual({ value: { view, intent } });
  for (const wrong of [
    link.replace('intent=1.', 'intent=2.'),
    `${link}&intent=1.empty`,
    `${link}%26full%3D2`,
    `${link}%26tracking%3Dcoordinates`,
    link.replace('tracking%3Dland', 'tracking%3Dpending'),
    `${LINK}&intent=1.${encodeURIComponent(link)}`,
    visitLink(VIEW, { view: { ...VIEW, release: 'other' } }),
    visitLink(VIEW, { view, full: 0 }),
    visitLink(VIEW, { view: { ...view, width: -1 } }),
  ])
    expect(readVisitLink(wrong).faults?.[0]?.path[0]).toBe('intent');
});
