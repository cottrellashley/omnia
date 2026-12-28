import type { Checked } from '../../../contract/checked.ts';
import type { AddressOf, Entries } from '../../../contract/directory.ts';
import { type Content, contentIn, directoryIn, unpacked } from '../../../contract/page-file.ts';
import type { Form } from './fetcher.ts';
import { PageFailed } from './source.ts';

/** A page of the cook, taken apart: what a page of content holds, or what one of the directory says. */
export type CookedPage = Content | CookedDirectory;

export interface CookedDirectory {
  readonly entries: readonly Entries[keyof Entries][];
  /** How many bytes the page takes, unpacked. */
  readonly size: number;
}

/** The form of the pages that the cook writes. The contract settles it, so nothing here knows how the cook works. */
export const cookedForm: Form<CookedPage> = {
  async content(file, name) {
    const content = sound(await contentIn(name, sound(await unpacked(file))));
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
    return { unpacked: { entries, size: page.byteLength }, bytes: page.byteLength, given: [] };
  },
};

/** What of a page goes to the chip: its grids, its picture, or the table of what stands on the ground, with the shapes in it. */
export function forTheChip(content: Content): readonly Uint8Array<ArrayBuffer>[] {
  if ('grid' in content) return [content.grid];
  if ('picture' in content) return [content.picture.colour, content.picture.ground];
  if ('stays' in content) return [content.stays.table, content.stays.shapes];
  return 'grids' in content ? content.grids : [];
}

function sound<Value>({ value, fault }: Checked<Value>): Value {
  if (value === undefined) throw new PageFailed('wrong', fault ?? 'This page cannot be read.');
  return value;
}
