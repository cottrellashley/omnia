/** Check globe positions of the examples that use the plate model. */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Pair } from '../../contract/places.ts';
import { gregorian } from '../../contract/time/gregorian.ts';
import { carry } from '../../engine/brain/over.ts';
import { turnedBy } from '../../engine/brain/turns.ts';

const reference: Record<string, [string, Pair]> = {
  'vredefort-impact': ['kalahari', [27.5, -27]],
  'sudbury-impact': ['north america', [-81.17, 46.6]],
  'manicouagan-impact': ['north america', [-68.74, 51.38]],
  'chicxulub-impact': ['north america', [-89.5, 21.4]],
  'siberian-traps': ['siberia', [99, 66]],
  'deccan-traps': ['india', [74.8, 19.5]],
  'columbia-river-basalts': ['north america', [-119, 46]],
  'pangaea-breakup': ['north america', [-74.5, 34]],
  'india-eurasia-collision': ['india', [85.5, 27]],
  'panama-land-bridge': ['amazonia', [-79.6, 9]],
  'mediterranean-refill': ['africa', [-4.5, 36]],
};
const calendar = gregorian('2000-01-01').value;
function at(year: number) {
  const value = calendar?.read(String(year)).value;
  if (!value) throw Error(`Invalid year ${year}`);
  return value.from;
}
type Turn = { pole: Pair; by: number; date: number };
const drift: { plates?: { name: string; turns: Turn[] }[] }[] = JSON.parse(
  readFileSync(new URL('../../content/cosmos/drift.json', import.meta.url), 'utf8'),
);
function position(id: string, year: number) {
  const source = reference[id];
  if (!source) throw Error(`No plate associated with ${id}`);
  const [name, place] = source;
  const raw = drift.flatMap((r) => r.plates ?? []).find((p) => p.name === name);
  if (!raw) throw Error(`Unknown plate ${name}`);
  const plate = { name, turns: raw.turns.map((turn) => ({ ...turn, date: at(turn.date) })) };
  return carry(place, turnedBy(plate, at(year))).map((x) => Number(x.toFixed(5)));
}

for (const id of Object.keys(reference)) {
  const record: { frames: [number, number, number, ...number[]][] } = JSON.parse(
    readFileSync(join(import.meta.dirname, '../../apps/omnia/atlas/nature', `${id}.json`), 'utf8'),
  );
  for (const [year, x, y] of record.frames) {
    const xy = position(id, year);
    if (x !== xy[0] || y !== xy[1]) throw Error(`${id} ${year} should use ${xy.join(', ')}`);
  }
}
console.log('Checked', Object.keys(reference).length, 'examples against drift.json.');
