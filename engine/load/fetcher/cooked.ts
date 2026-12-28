import type { Checked } from '../../../contract/checked.ts';
import type { AddressOf, Entries } from '../../../contract/directory.ts';
import type { Stays } from '../../../contract/lives.ts';
import { type Content, contentIn, directoryIn, unpacked } from '../../../contract/page-file.ts';
import { TILT } from '../../../contract/tilt.ts';
import { type BuildingsForChip, buildingsForChip } from '../../../kit/templates/building/page.ts';
import { coverForChip, type LayerOnPage } from '../../../kit/templates/cover/chip.ts';
import type { Form } from './fetcher.ts';
import { PageFailed } from './source.ts';

/** A page with what stands on the ground. The shapes are made into faces and into rows of cover already. */
export interface StaysPage extends Pick<Extract<Content, { readonly stays: unknown }>, 'header'> {
  readonly stays: Pick<Stays, 'dates' | 'table'>;
  /** Behind the faces stand the rows of the cover. */
  readonly buildings: BuildingsForChip;
  /** What the page holds of each layer of the ground, from the lowest up. */
  readonly cover: readonly LayerOnPage[];
}

/** A page of the cook, taken apart: what a page of content holds, or what one of the directory says. */
export type CookedPage =
  | Exclude<Content, { readonly stays: unknown }>
  | StaysPage
  | { readonly entries: readonly Entries[keyof Entries][] };

/** Close to the ground the eye looks from one side for ever, and north is up in the picture. */
const FACING = { heading: 0, tilt: TILT };

/** The form of the pages that the cook writes. The contract settles it, so nothing here knows how the cook works. */
export const cookedForm: Form<CookedPage> = {
  async content(file, name) {
    const content = withFaces(sound(await contentIn(name, sound(await unpacked(file)))));
    const given = forTheChip(content);
    return {
      unpacked: content,
      bytes: given.reduce((sum, { byteLength }) => sum + byteLength, 0),
      given: given.map(({ buffer }) => buffer),
    };
  },
  async directory(file, address) {
    const page = sound(await unpacked(file));
    const entries = sound(await directoryIn(address as AddressOf<keyof Entries>, page));
    return { unpacked: { entries }, bytes: page.byteLength, given: [] };
  },
};

/**
 * Makes the faces of all buildings of a page, and the rows of its cover. That takes a while, so it is done here, where no
 * picture waits for it. A page is never so full that both together would not fit into the slot of its faces.
 */
function withFaces(content: Content): Exclude<CookedPage, { readonly entries: unknown }> {
  if (!('stays' in content)) return content;
  const { header, stays } = content;
  const { dates, table } = stays;
  const buildings = buildingsForChip(stays, FACING);
  const { rows, layers } = coverForChip(stays);
  const faces = joined(buildings.faces, rows);
  return { header, stays: { dates, table }, buildings: { ...buildings, faces }, cover: layers };
}

function joined(one: Uint8Array<ArrayBuffer>, other: Uint8Array<ArrayBuffer>): Uint8Array<ArrayBuffer> {
  if (other.length === 0) return one;
  const both = new Uint8Array(one.length + other.length);
  both.set(one);
  both.set(other, one.length);
  return both;
}

/** What of a page goes to the chip: its grids, or the table of what stands on the ground, with all that draws it. */
export function forTheChip(
  content: Exclude<CookedPage, { readonly entries: unknown }>,
): readonly Uint8Array<ArrayBuffer>[] {
  if ('grid' in content) return [content.grid];
  if ('stays' in content) return [content.stays.table, content.buildings.faces, content.buildings.solids];
  return 'grids' in content ? content.grids : [];
}

function sound<Value>({ value, fault }: Checked<Value>): Value {
  if (value === undefined) throw new PageFailed('wrong', fault ?? 'This page cannot be read.');
  return value;
}
