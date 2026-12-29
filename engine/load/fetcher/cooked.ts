import type { Checked } from '../../../contract/checked.ts';
import type { AddressOf, Entries } from '../../../contract/directory.ts';
import { type Content, contentIn, directoryIn, unpacked } from '../../../contract/page-file.ts';
import { partsOf } from '../../../contract/pictures.ts';
import { TILT } from '../../../contract/tilt.ts';
import { heightOfCrowd } from '../../../kit/looks/crowds.ts';
import { type BuildingsForChip, buildingsForChip } from '../../../kit/templates/building/page.ts';
import { coverForChip, type LayerOnPage } from '../../../kit/templates/cover/chip.ts';
import { BYTES_A_ROW, type CrowdsOnPage, crowdsForChip } from '../../../kit/templates/crowd/chip.ts';
import { type Reaches, reachesIn } from '../../../kit/templates/reaches.ts';
import { facesOf, type SolidFaces } from '../../../kit/templates/solid/faces.ts';
import type { Form, Opened } from './fetcher.ts';
import { toMake } from './making.ts';
import { PageFailed } from './source.ts';

/**
 * A page with what stands on the ground. Its shapes are made into faces and into rows of cover already. The shapes stay with
 * it for a page that draws by itself.
 */
export interface StaysPage extends Extract<Content, { readonly stays: unknown }> {
  /** Behind the faces stand the rows of the cover, and behind those the rows of the crowds. */
  readonly buildings: BuildingsForChip;
  /** What the page holds of each layer of the ground, from the lowest up. */
  readonly cover: readonly LayerOnPage[];
  /** What it holds of trees, cars and all else that is there by the many, and how many rows stand before all of that. */
  readonly crowds: CrowdsOnPage & { readonly behind: number };
  /** Where its shapes begin and how far they reach, for whoever asks what stands at a place. */
  readonly reaches: Reaches;
}

/** A page with a sample of matter. Its solids are made into triangles already. */
export interface SpecimenPage extends Extract<Content, { readonly specimen: unknown }> {
  readonly solids: SolidFaces;
}

/** A page of the cook, taken apart: what a page of content holds, or what one of the directory says. */
export type CookedPage =
  | Exclude<Content, { readonly stays: unknown } | { readonly specimen: unknown }>
  | StaysPage
  | SpecimenPage
  | CookedDirectory;

export interface CookedDirectory {
  readonly entries: readonly Entries[keyof Entries][];
  /** How many bytes the page takes, unpacked. */
  readonly size: number;
}

/** Close to the ground the eye looks from one side for ever, and north is up in the picture. */
const FACING = { heading: 0, tilt: TILT };

/** The form of the pages that the cook writes. The contract settles it, so nothing here knows how the cook works. */
export const cookedForm: Form<CookedPage> = {
  async content(file, name) {
    return handed(withFaces(await opened(file, name)));
  },
  async toMake(name, bring) {
    const make = await toMake(name, async (page) => opened(await bring(page), page));
    return () => handed(withFaces(make()));
  },
  async directory(file, address) {
    const page = sound(await unpacked(file));
    const entries = sound(await directoryIn(address as AddressOf<keyof Entries>, page));
    return { unpacked: { entries, size: page.byteLength }, bytes: page.byteLength, given: [] };
  },
};

/** A page of content for the thread of the engine, with what of it is given over whole. */
function handed(content: Exclude<CookedPage, { readonly entries: unknown }>): Opened<CookedPage> {
  const onChip = forTheChip(content);
  const given = [...onChip, ...besidesTheChip(content)];
  return {
    unpacked: content,
    bytes: onChip.reduce((sum, { byteLength }) => sum + byteLength, 0),
    given: given.map(({ buffer }) => buffer),
  };
}

/** Opens a page of content and checks it against its name. Nothing is made of what stands on it yet. */
export async function opened(file: Uint8Array<ArrayBuffer>, name: string): Promise<Content> {
  return sound(await contentIn(name, sound(await unpacked(file))));
}

/**
 * Makes the faces of all buildings of a page, the rows of its cover and those of its crowds, or the triangles of a sample of
 * matter. That takes a while, so it is done here, where no picture waits for it. A page is never so full that all of them
 * together would not fit into the slot of its faces.
 */
function withFaces(content: Content): Exclude<CookedPage, { readonly entries: unknown }> {
  if ('specimen' in content) return { ...content, solids: facesOf(content.header, content.specimen) };
  if (!('stays' in content)) return content;
  const buildings = buildingsForChip(content.stays, FACING);
  const cover = coverForChip(content.stays);
  const { rows, ...crowds } = crowdsForChip(content.stays, heightOfCrowd);
  const before = buildings.faces.length + cover.rows.length;
  // Some of the crowds take two rows, and have to begin at an even one.
  const behind = rows.length > 0 ? 2 * Math.ceil(before / BYTES_A_ROW / 2) : 0;
  const faces = laidOut(
    [0, buildings.faces],
    [buildings.faces.length, cover.rows],
    [behind * BYTES_A_ROW, rows],
  );
  return {
    ...content,
    buildings: { ...buildings, faces },
    cover: cover.layers,
    crowds: { ...crowds, behind },
    reaches: reachesIn(content.stays),
  };
}

/** Some bytes, each from its own place on. */
function laidOut(
  ...all: readonly (readonly [at: number, bytes: Uint8Array<ArrayBuffer>])[]
): Uint8Array<ArrayBuffer> {
  const [first, ...others] = all.filter(([, { length }]) => length > 0);
  if (!first) return new Uint8Array(0);
  if (others.length === 0 && first[0] === 0) return first[1];
  const [lastAt, last] = others.at(-1) ?? first;
  const whole = new Uint8Array(lastAt + last.length);
  for (const [at, bytes] of [first, ...others]) whole.set(bytes, at);
  return whole;
}

/** What of a page goes to the chip: grids, a picture, heights, or the table of what stands on the ground with all that draws it. */
export function forTheChip(
  content: Exclude<CookedPage, { readonly entries: unknown }>,
): readonly (Uint8Array<ArrayBuffer> | Uint16Array<ArrayBuffer>)[] {
  if ('grid' in content) return [content.grid];
  if ('picture' in content) return partsOf(content.picture);
  if ('numbers' in content) return [content.numbers];
  if ('stays' in content) return [content.stays.table, content.buildings.faces, content.buildings.solids];
  return 'grids' in content ? content.grids : [];
}

/**
 * What else of a page is given over whole. A sample of matter, a climate and the lights of a catalogue go to the chip later,
 * with the first picture that shows them.
 */
function besidesTheChip(
  content: Exclude<CookedPage, { readonly entries: unknown }>,
): readonly ArrayBufferView<ArrayBuffer>[] {
  if ('stays' in content) return [content.stays.shapes, ...Object.values(content.reaches)];
  if ('lights' in content) return [content.lights];
  if ('climate' in content) return [content.climate.cells];
  if ('known' in content) return Object.values(content.known.maps).flat();
  if (!('specimen' in content)) return [];
  const { specimen, solids } = content;
  return [specimen.rows, solids.corners, solids.triangles];
}

function sound<Value>({ value, fault }: Checked<Value>): Value {
  if (value === undefined) throw new PageFailed('wrong', fault ?? 'This page cannot be read.');
  return value;
}
