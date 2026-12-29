import { lightsIn } from './catalogue-page.ts';
import { type Checked, shown } from './checked.ts';
import { type ClimateHeld, type ClimateMapOnPage, fromPage } from './climate-page.ts';
import type { AddressOf, Entries } from './directory.ts';
import { gridsIn, LOOK_PIXELS } from './grids.ts';
import { fromGuesses, NUMBERS_IN_HEIGHTS } from './heights.ts';
import { type KnownOnPage, knownLaidIn, type WordsOnPage } from './known-ground.ts';
import { type Stays, staysIn } from './lives.ts';
import { asRows, fromRows } from './lives-rows.ts';
import type { HereMade } from './made.ts';
import type { LayerOutlines } from './outlines.ts';
import type { Child, LookEntry } from './outside.ts';
import { rootAsRows, rootFromRows, thingAsRows, thingFromRows } from './outside-rows.ts';
import {
  type CatalogueHeader,
  type ClimateHeader,
  type ContentHeader,
  contentHeader,
  directoryHeader,
  type HeightsHeader,
  type HereHeader,
  hashOf,
  type KnownGroundHeader,
  type LooksHeader,
  nameAt,
  type OutlinesHeader,
  type OutsidesHeader,
  type PageAddress,
  type PageName,
  type PictureHeader,
  type SpecimenHeader,
  type StaysHeader,
  type TileHeader,
  type TypicalHeader,
} from './pages.ts';
import { fromFolded, type Picture } from './pictures.ts';
import { type Reader, read } from './reading.ts';
import { type OpenSpecimen, type SpecimenOnPage, specimenIn } from './specimen-page.ts';
import { TILE_PIXELS } from './tiles.ts';
import type { TypicalGround } from './typical.ts';

/*
 * A page in its file.
 *
 * | How much | What |
 * |---|---|
 * | 4 bytes | How many bytes the head takes, the lowest byte first |
 * | the head | What the page is, in JSON |
 * | 4 bytes | How many bytes the list takes |
 * | the list | The entries, as a list in JSON. A tile has none, and nor have heights, a picture, a page of stays and a catalogue. What the directory says of a tile that something stands in, of a thing, and of the whole release is written as `asWritten` gives it |
 * | the rest | The grids of distances of a tile, of outsides and of coarse looks, one after another. Or the heights of a tile, or its picture with what changes in it. Or the maps of a climate, or those of known ground and then its towns. Or the stays with their dates. Or the rows of a specimen, or the lights of a catalogue |
 *
 * The first two never change, in any version of the contract, because the head is where a page says which version it is.
 *
 * A file is packed with deflate, with nothing round it. The name of a page of content is the hash of its bytes as they
 * are before they are packed, so two programs that pack in two ways still give a page one name.
 */

/** A page of content, opened. */
export type Content =
  | { readonly header: TileHeader; readonly grid: Uint8Array<ArrayBuffer> }
  | { readonly header: HeightsHeader; readonly numbers: Uint16Array<ArrayBuffer> }
  | { readonly header: PictureHeader; readonly picture: Picture }
  | {
      readonly header: OutsidesHeader;
      readonly children: readonly Child[];
      readonly grids: readonly Uint8Array<ArrayBuffer>[];
    }
  | {
      readonly header: LooksHeader;
      readonly looks: readonly LookEntry[];
      readonly grids: readonly Uint8Array<ArrayBuffer>[];
    }
  | { readonly header: OutlinesHeader; readonly layers: readonly LayerOutlines[] }
  | { readonly header: ClimateHeader; readonly climate: ClimateHeld }
  | { readonly header: KnownGroundHeader; readonly known: KnownOnPage }
  | { readonly header: StaysHeader; readonly stays: Stays }
  | { readonly header: SpecimenHeader; readonly specimen: OpenSpecimen }
  | { readonly header: CatalogueHeader; readonly lights: Float32Array<ArrayBuffer> }
  | { readonly header: TypicalHeader; readonly typical: TypicalGround }
  | { readonly header: HereHeader; readonly here: HereMade };

/**
 * Lays out a page. Grids are written as `asDifferences` gives them, stays as `asColumns` does, a climate as `asPage` does,
 * the lights of a catalogue as `asPlanes` does, and a picture as `asFolded` and `timesAsFolded` do.
 */
export function layOut(
  head: object,
  entries: readonly unknown[],
  rest: readonly Uint8Array[] = [],
): Uint8Array<ArrayBuffer> {
  return joined([sized(head), listOf(entries), ...rest]);
}

/** The entries of a page of the directory as its file holds them. `directoryIn` reads them back. */
export function asWritten({ holds }: PageAddress, entries: readonly unknown[]): readonly unknown[] {
  const write = ROWS[holds]?.write;
  return write ? entries.map(write) : entries;
}

/** What turns the entries of a page of the directory into rows and back, for each sort that is written in rows. */
const ROWS: { readonly [Sort in PageAddress['holds']]?: InRows } = {
  root: inRows(rootAsRows, rootFromRows),
  thing: inRows(thingAsRows, thingFromRows),
  lives: inRows(asRows, fromRows),
};

interface InRows {
  readonly write: (entry: unknown) => unknown;
  readonly read: (rows: unknown) => unknown;
}

function inRows<Entry, Rows>(write: (entry: Entry) => Rows, read: (rows: Rows) => Entry): InRows {
  return { write: (entry) => write(entry as Entry), read: (rows) => read(rows as Rows) };
}

/** The list of a page with the grids after it, which is what the hash in the head of a directory page is made from. */
export function listOf(entries: readonly unknown[]): Uint8Array<ArrayBuffer> {
  return sized(entries);
}

/** Something in JSON, after the count of the bytes that it takes. */
function sized(value: unknown): Uint8Array<ArrayBuffer> {
  const written = new TextEncoder().encode(JSON.stringify(value));
  const size = new Uint8Array(4);
  new DataView(size.buffer).setUint32(0, written.length, true);
  return joined([size, written]);
}

function joined(pieces: readonly Uint8Array[]): Uint8Array<ArrayBuffer> {
  const whole = new Uint8Array(pieces.reduce((sum, { length }) => sum + length, 0));
  let at = 0;
  for (const piece of pieces) {
    whole.set(piece, at);
    at += piece.length;
  }
  return whole;
}

/** Unpacks a file as it came over the line. */
export async function unpacked(file: Uint8Array<ArrayBuffer>): Promise<Checked<Uint8Array<ArrayBuffer>>> {
  try {
    const stream = new Blob([file]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    return { value: new Uint8Array(await new Response(stream).arrayBuffer()) };
  } catch {
    return {
      fault: `These ${file.length} bytes are no packed page, or a piece of one is missing. Ask again.`,
    };
  }
}

/** Reads a page of content, once it has been unpacked, and proves that it is the one that bears this name. */
export async function contentIn(name: PageName, page: Uint8Array<ArrayBuffer>): Promise<Checked<Content>> {
  const hash = await hashOf(page);
  if (hash !== name) return { fault: `This is not page ${name}. What it holds has the hash ${hash}.` };
  const { value: opened, fault } = open<ContentHeader>(contentHeader, page);
  if (!opened) return { fault };
  const { header, list, rest } = opened;
  if (header.holds === 'tile') {
    const { value: grids, fault } = gridsIn(rest, 1, TILE_PIXELS);
    return grids ? { value: { header, grid: grids[0] as Uint8Array<ArrayBuffer> } } : { fault };
  }
  if (header.holds === 'stays') {
    const { value: stays, fault } = staysIn(header, rest);
    return stays ? { value: { header, stays } } : { fault };
  }
  if (header.holds === 'heights') {
    if (rest.length === 2 * NUMBERS_IN_HEIGHTS) return { value: { header, numbers: fromGuesses(rest) } };
    const fault = `This page should hold ${NUMBERS_IN_HEIGHTS} heights of 2 bytes, and it holds ${rest.length} bytes.`;
    return { fault };
  }
  if (header.holds === 'picture') {
    const { value: picture, fault } = fromFolded(rest);
    return picture ? { value: { header, picture } } : { fault };
  }
  if (header.holds === 'catalogue') {
    const { value: lights, fault } = lightsIn(header, rest);
    return lights ? { value: { header, lights } } : { fault };
  }
  // The hash says that these are the bytes that the cook wrote, and the cook writes no other form in this version.
  const entries: unknown = JSON.parse(textOf(list));
  if (header.holds === 'typical') {
    const [typical] = entries as readonly [TypicalGround];
    return { value: { header, typical } };
  }
  if (header.holds === 'outlines') return { value: { header, layers: entries as readonly LayerOutlines[] } };
  if (header.holds === 'climate') {
    const { value: climate, fault } = fromPage(entries as readonly ClimateMapOnPage[], rest);
    return climate ? { value: { header, climate } } : { fault };
  }
  if (header.holds === 'known ground') {
    const [words] = entries as readonly [WordsOnPage];
    const { value: known, fault } = knownLaidIn(words, header.across, rest);
    return known ? { value: { header, known } } : { fault };
  }
  if (header.holds === 'specimen') {
    const { value: specimen, fault } = specimenIn(header, entries as readonly SpecimenOnPage[], rest);
    return specimen ? { value: { header, specimen } } : { fault };
  }
  const { value: grids, fault: ofGrids } = gridsIn(rest, header.grids, LOOK_PIXELS);
  if (!grids) return { fault: ofGrids };
  if (header.holds === 'looks') return { value: { header, looks: entries as readonly LookEntry[], grids } };
  return { value: { header, children: entries as readonly Child[], grids } };
}

/** Reads a page of the directory, once it has been unpacked, and proves that it lies at this address and is whole. */
export async function directoryIn<Sort extends keyof Entries>(
  address: AddressOf<Sort>,
  page: Uint8Array<ArrayBuffer>,
): Promise<Checked<readonly Entries[Sort][]>> {
  const { value: opened, fault } = open(directoryHeader, page);
  if (!opened) return { fault };
  const { header, after, list } = opened;
  if ((await nameAt(header.address)) !== (await nameAt(address))) {
    return { fault: `This page speaks of ${shown(header.address)}, and ${shown(address)} was asked for.` };
  }
  if ((await hashOf(after)) !== header.hash) {
    return { fault: `The page of the directory for ${shown(address)} was cut short, or changed. Ask again.` };
  }
  // The hash says that this is the list that the cook wrote, and the cook writes no other form in this version.
  const entries: readonly unknown[] = JSON.parse(textOf(list));
  const read = ROWS[address.holds]?.read;
  return { value: (read ? entries.map(read) : entries) as readonly Entries[Sort][] };
}

interface Opened<Header> {
  readonly header: Header;
  /** All that follows the head, and the list and the rest in it. */
  readonly after: Uint8Array<ArrayBuffer>;
  readonly list: Uint8Array<ArrayBuffer>;
  readonly rest: Uint8Array<ArrayBuffer>;
}

/** Reads the head of a page, and finds what follows it. */
function open<Header>(reader: Reader<Header>, page: Uint8Array<ArrayBuffer>): Checked<Opened<Header>> {
  const [head, after] = firstOf(page);
  let given: unknown;
  try {
    given = JSON.parse(textOf(head));
  } catch {
    return { fault: 'This is no page. A page begins with a head that says what it holds.' };
  }
  const { value: header, faults } = read(reader, given);
  if (faults) return { fault: `The head of this page is wrong. ${faults.map(({ said }) => said).join(' ')}` };
  const [list, rest] = firstOf(after);
  return { value: { header, after, list, rest } };
}

/** The first piece of some bytes, which says how long it is, and what follows it. Neither copies anything. */
function firstOf(
  bytes: Uint8Array<ArrayBuffer>,
): [first: Uint8Array<ArrayBuffer>, rest: Uint8Array<ArrayBuffer>] {
  if (bytes.length < 4) return [bytes.subarray(0, 0), bytes.subarray(0, 0)];
  const size = new DataView(bytes.buffer, bytes.byteOffset).getUint32(0, true);
  return [bytes.subarray(4, 4 + size), bytes.subarray(4 + size)];
}

function textOf(bytes: Uint8Array): string {
  return new TextDecoder().decode(bytes);
}
