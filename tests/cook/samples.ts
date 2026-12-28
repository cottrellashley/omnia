import { readFileSync } from 'node:fs';
import { parse } from 'yaml';
import { type Content, contentIn, unpacked } from '../../contract/page-file.ts';
import type { Point } from '../../contract/places.ts';
import { read } from '../../contract/reading.ts';
import { terms } from '../../contract/release.ts';
import { BYTES_A_ROW, ROWS } from '../../contract/specimen-page.ts';
import { type Specimen, specimen } from '../../contract/specimens.ts';
import type { RecipeFile, World } from '../../contract/world.ts';
import type { PageFile } from '../../cook/page.ts';
import { pageOfSpecimen } from '../../cook/specimen/page.ts';
import { worldIn } from '../worlds/worlds.ts';

/* Made-up samples of matter, and the pages that the cook makes of them. */

const PATH = 'matter/world.yaml';

/** The recipes of a world with one globe, a lake that freezes, and ways down into both. */
export const MATTER: RecipeFile = {
  path: PATH,
  text: readFileSync(new URL(PATH, import.meta.url), 'utf8'),
};

/** That world. A test can put other words in the place of some that stand in its recipes. */
export function matterWorld(others: Readonly<Record<string, string>> = {}): World {
  let { text } = MATTER;
  for (const [words, other] of Object.entries(others)) {
    if (!text.includes(words)) throw new Error(`The recipes of the world of matter do not say "${words}".`);
    text = text.replace(words, other);
  }
  return worldIn([{ path: PATH, text }]);
}

const KNOWN = read(terms, {
  release: 'samples',
  calendar: { name: 'gregorian', 'day zero': '2000-01-01' },
  present: '2000-12-31',
  account: 'made up',
});

/** A specimen of which only the pieces are of any interest, given as a recipe gives them. It reaches 1 m. */
export function sampleOf(pieces: string, more = ''): Specimen {
  const text = `
specimen: block:samples/x
names: [{ name: X, language: en }]
${/^reach:/m.test(more) ? '' : 'reach: 1'}
medium: { dark: "#101418", light: "#90989c" }
evidence: [{ source: block:samples/made-up, sure: made up }]
${more}
pieces:
${pieces}`;
  if (!KNOWN.value) throw new Error('These terms are sound.');
  const { value, faults } = read(specimen(KNOWN.value), parse(text));
  if (value) return value;
  throw new Error(faults.map(({ path, said }) => `${path.join(' ')}: ${said}`).join('\n'));
}

/** What the rows of a page say, as the table in `contract/specimen-page.ts` lays them out. */
export interface RowsRead {
  readonly forms: readonly FormRead[];
  readonly sides: readonly { readonly out: Point; readonly far: number }[];
  readonly copies: readonly CopyRead[];
  readonly grains: readonly { readonly at: Point; readonly grown: number; readonly sort: number }[];
  /** For each cell of a block, the twelve grains that lie near it. */
  readonly near: readonly (readonly number[])[];
}

export interface FormRead {
  readonly from: Point;
  readonly radius: number;
  readonly to: Point;
  readonly end: number;
  readonly along: readonly [start: number, end: number];
  readonly form: number;
  readonly surface: number;
  readonly sides: readonly [first: number, count: number];
}

export interface CopyRead {
  readonly at: Point;
  readonly size: number;
  readonly turn: readonly [x: number, y: number, z: number, whole: number];
}

type OpenedSpecimen = Extract<Content, { readonly specimen: unknown }>;

/** Opens the page of a specimen as the engine will, and reads its rows. */
export async function openedSpecimen({ name, file }: PageFile): Promise<OpenedSpecimen & { rows: RowsRead }> {
  const { value: page, fault } = await unpacked(file);
  const { value: content, fault: other } = page ? await contentIn(name, page) : { fault };
  if (!content || !('specimen' in content)) throw new Error(other ?? 'This is a page of something else.');
  return { ...content, rows: rowsIn(content) };
}

/** What a page holds of some pieces, once it has been written and read again. */
export async function laidOutOnPage(pieces: string, more?: string) {
  const { rows, specimen } = await openedSpecimen(await pageOfSpecimen(sampleOf(pieces, more)));
  return { ...rows, entry: specimen.entry };
}

function rowsIn({ header, specimen: { rows } }: OpenedSpecimen): RowsRead {
  const view = new DataView(rows.buffer, rows.byteOffset, rows.byteLength);
  let row = 0;
  /** The next so many of some things, each of which takes so many rows. */
  function each<Read>(count: number, takes: number, reader: (first: number) => Read): Read[] {
    return Array.from({ length: count }, () => {
      const read = reader(row * BYTES_A_ROW);
      row += takes;
      return read;
    });
  }
  const number = (at: number) => view.getFloat32(at, true);
  const whole = (at: number) => view.getUint32(at, true);
  const three = (at: number): Point => [number(at), number(at + 4), number(at + 8)];
  return {
    forms: each(header.forms, ROWS.form, (at) => ({
      from: three(at),
      radius: number(at + 12),
      to: three(at + 16),
      end: number(at + 28),
      along: [number(at + 32), number(at + 36)],
      form: whole(at + 40) % 256,
      surface: Math.floor(whole(at + 40) / 256),
      sides: [whole(at + 44) % 65_536, Math.floor(whole(at + 44) / 65_536)],
    })),
    sides: each(header.sides, ROWS.side, (at) => ({ out: three(at), far: number(at + 12) })),
    copies: each(header.copies, ROWS.copy, (at) => ({
      at: three(at),
      size: number(at + 12),
      turn: [number(at + 16), number(at + 20), number(at + 24), number(at + 28)],
    })),
    grains: each(header.grains, ROWS.grain, (at) => ({
      at: three(at),
      grown: number(at + 12),
      sort: whole(at + 16),
    })),
    near: each(header.cells, ROWS.cell, (at) =>
      Array.from({ length: 12 }, (_, nth) => view.getUint8(at + nth)),
    ),
  };
}
