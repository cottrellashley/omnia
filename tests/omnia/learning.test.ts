import { expect, test } from 'vitest';
import { attentionOf } from '../../apps/omnia/attention.ts';
import { learningContext } from '../../apps/omnia/learning.ts';
import { tileFocus } from '../../apps/omnia/tile-state.ts';
import { STILL } from '../../contract/time/pace.ts';
import type { Shown } from '../../engine/act/notices.ts';

const home = { thing: 'planet', name: 'The planet', width: 2e7 };
const port = { thing: 'town', name: 'Port', width: 8000, isOnGround: true } as const;
const frame: Shown = {
  picture: 73,
  view: {
    release: 'other',
    chosen: home.thing,
    picked: port.thing,
    pin: { follows: 'body' },
    angles: { stars: [0, 0], ground: [70, -20] },
    width: home.width,
    date: { day: 100, nanoseconds: 314159265 },
    pace: STILL,
    layers: ['observations'],
    marks: [],
  },
  chosen: { state: 'there', about: home.thing },
  quality: { across: 900, down: 600, pictures: 60 },
  pace: STILL,
  settled: 'yes',
  names: [{ thing: 'moon', name: 'Moon', at: [0.5, 0], radius: 0.02, strength: 1 }],
  around: [home, port],
  done: [],
};

test('a preview and a pick remain distinct from the actual view in a plate', () => {
  const look = attentionOf(frame, { hit: 'moon', spot: [0.5, 0] });
  const focus = tileFocus(frame, look);
  const message = learningContext({ shown: frame, look, focus, date: 'Day 100' });
  expect(structuredClone(message)).toMatchObject({
    type: 'omnia:context',
    version: 1,
    subject: { id: 'moon', name: 'Moon' },
    focus: { label: 'Pointing at' },
    look: { view: { id: 'planet' }, picked: { id: 'town' }, pointed: { id: 'moon' } },
    widthMetres: 2e7,
    date: 'Day 100',
    names: frame.names,
    around: frame.around,
    layers: ['observations'],
    view: { date: frame.view.date },
  });
  // A saved ground angle alone cannot place a reader on a map.
  expect(message.look.centre).toBeUndefined();
});

test('a vanished selection is preserved in the exact view but cannot become a lesson recommendation', () => {
  const shown: Shown = {
    ...frame,
    chosen: { state: 'gone', about: home.thing },
    view: { ...frame.view, chosen: port.thing, width: port.width },
  };
  const look = attentionOf(shown);
  const message = learningContext({ shown, look, focus: tileFocus(shown, look), date: 'Yesterday' });
  expect(message.view.picked).toBe(port.thing);
  expect(message.look.picked).toBeUndefined();
  expect(message.subject.id).toBe(home.thing);
  expect(message.state).toBe('gone');
});
