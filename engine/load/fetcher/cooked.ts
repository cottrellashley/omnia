import type { Checked } from '../../../contract/checked.ts';
import type { AddressOf, Entries } from '../../../contract/directory.ts';
import { type Content, contentIn, directoryIn, unpacked } from '../../../contract/page-file.ts';
import type { Form } from './fetcher.ts';
import { PageFailed } from './source.ts';

/** A page of the cook, taken apart: what a page of content holds, or what one of the directory says. */
export type CookedPage = Content | { readonly entries: readonly Entries[keyof Entries][] };

/** The form of the pages that the cook writes. The contract settles it, so nothing here knows how the cook works. */
export const cookedForm: Form<CookedPage> = {
  async content(file, name) {
    const content = sound(await contentIn(name, sound(await unpacked(file))));
    const grids = 'grid' in content ? [content.grid] : content.grids;
    return {
      unpacked: content,
      bytes: grids.reduce((sum, { byteLength }) => sum + byteLength, 0),
      given: grids.map(({ buffer }) => buffer),
    };
  },
  async directory(file, address) {
    const page = sound(await unpacked(file));
    const entries = sound(await directoryIn(address as AddressOf<keyof Entries>, page));
    return { unpacked: { entries }, bytes: page.byteLength, given: [] };
  },
};

function sound<Value>({ value, fault }: Checked<Value>): Value {
  if (value === undefined) throw new PageFailed('wrong', fault ?? 'This page cannot be read.');
  return value;
}
