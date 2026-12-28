import type { Checked } from '../../../contract/checked.ts';
import type { AddressOf, Entries } from '../../../contract/directory.ts';
import { type Content, contentIn, directoryIn, unpacked } from '../../../contract/page-file.ts';
import { TILT } from '../../../contract/tilt.ts';
import { type BuildingsForChip, buildingsForChip } from '../../../kit/templates/building/page.ts';
import { coverForChip, type LayerOnPage } from '../../../kit/templates/cover/chip.ts';
import type { Form } from './fetcher.ts';
import { PageFailed } from './source.ts';

/**
 * A page with what stands on the ground. Its shapes are made into faces and into rows of cover already. The shapes stay with
 * it for a page that draws by itself.
 */
export interface StaysPage extends Extract<Content, { readonly stays: unknown }> {
  /** Behind the faces stand the rows of the cover. */
  readonly buildings: BuildingsForChip;
  /** What the page holds of each layer of the ground, from the lowest up. */
  readonly cover: readonly LayerOnPage[];
}

/** A page of the cook, taken apart: what a page of content holds, or what one of the directory says. */
export type CookedPage = Exclude<Content, { readonly stays: unknown }> | StaysPage | CookedDirectory;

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
    const content = withFaces(await opened(file, name));
    const onChip = forTheChip(content);
    const given = [...onChip, ...besidesTheChip(content)];
    return {
      unpacked: content,
      bytes: onChip.reduce((sum, { byteLength }) => sum + byteLength, 0),
      given: given.map(({ buffer }) => buffer),
    };
  },
  async directory(file, address) {
    const page = sound(await unpacked(file));
    const entries = sound(await directoryIn(address as AddressOf<keyof Entries>, page));
    return { unpacked: { entries, size: page.byteLength }, bytes: page.byteLength, given: [] };
  },
};

/** Opens a page of content and checks it against its name. Nothing is made of what stands on it yet. */
export async function opened(file: Uint8Array<ArrayBuffer>, name: string): Promise<Content> {
  return sound(await contentIn(name, sound(await unpacked(file))));
}

/**
 * Makes the faces of all buildings of a page, and the rows of its cover. That takes a while, so it is done here, where no
 * picture waits for it. A page is never so full that both together would not fit into the slot of its faces.
 */
function withFaces(content: Content): Exclude<CookedPage, { readonly entries: unknown }> {
  if (!('stays' in content)) return content;
  const buildings = buildingsForChip(content.stays, FACING);
  const { rows, layers } = coverForChip(content.stays);
  const faces = joined(buildings.faces, rows);
  return { ...content, buildings: { ...buildings, faces }, cover: layers };
}

function joined(one: Uint8Array<ArrayBuffer>, other: Uint8Array<ArrayBuffer>): Uint8Array<ArrayBuffer> {
  if (other.length === 0) return one;
  const both = new Uint8Array(one.length + other.length);
  both.set(one);
  both.set(other, one.length);
  return both;
}

/** What of a page goes to the chip: grids, a picture, heights, or the table of what stands on the ground with all that draws it. */
export function forTheChip(
  content: Exclude<CookedPage, { readonly entries: unknown }>,
): readonly (Uint8Array<ArrayBuffer> | Uint16Array<ArrayBuffer>)[] {
  if ('grid' in content) return [content.grid];
  if ('picture' in content) return [content.picture.colour, content.picture.ground];
  if ('numbers' in content) return [content.numbers];
  if ('stays' in content) return [content.stays.table, content.buildings.faces, content.buildings.solids];
  return 'grids' in content ? content.grids : [];
}

/** What else of a page is given over whole. A sample of matter goes to the chip later, with the first picture of it. */
function besidesTheChip(
  content: Exclude<CookedPage, { readonly entries: unknown }>,
): readonly Uint8Array<ArrayBuffer>[] {
  if ('stays' in content) return [content.stays.shapes];
  return 'specimen' in content ? [content.specimen.rows] : [];
}

function sound<Value>({ value, fault }: Checked<Value>): Value {
  if (value === undefined) throw new PageFailed('wrong', fault ?? 'This page cannot be read.');
  return value;
}
