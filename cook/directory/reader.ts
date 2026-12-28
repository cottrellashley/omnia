import { type Checked, shown } from '../../contract/checked.ts';
import type { AddressOf, Entries } from '../../contract/directory.ts';
import { directoryIn, unpacked } from '../../contract/page-file.ts';
import { nameAt } from '../../contract/pages.ts';
import type { Shelf } from '../shelf.ts';

/** The directory of a release, read page by page as the loader reads it: by the address of the page. */
export interface Directory {
  readonly release: string;
  read<Sort extends keyof Entries>(address: InRelease<Sort>): Promise<Checked<readonly Entries[Sort][]>>;
}

/** An address in a release that is known already. */
export type InRelease<Sort extends keyof Entries> = Omit<AddressOf<Sort>, 'release'>;

export function directoryOn(shelf: Shelf, release: string): Directory {
  return {
    release,
    async read<Sort extends keyof Entries>(rest: InRelease<Sort>) {
      const address = { ...rest, release } as AddressOf<Sort>;
      const file = shelf.read(await nameAt(address));
      if (!file) return { fault: `The directory has no page for ${shown(rest)}.` };
      const { value: page, fault } = await unpacked(file);
      return page ? directoryIn(address, page) : { fault };
    },
  };
}
