import { linkOf, readLink } from '../../contract/link.ts';
import type { Reading } from '../../contract/reading.ts';
import type { View } from '../../contract/view.ts';

/*
 * The link of a view stands behind the # of the address. What stands there never goes to the host, and a change of it
 * does not load the page again.
 */

/** The view that the address asks for, or what is wrong with its link. An address without a link asks for nothing. */
export function askedFor(): Reading<View> | undefined {
  const link = location.hash.slice(1);
  return link === '' ? undefined : readLink(link);
}

/** The address of this page with the link of a view. */
export function addressOf(view: View): string {
  return new URL(`#${linkOf(view)}`, location.href).href;
}

/** Keeps the address and the view together. */
export interface KeptAddress {
  /** Writes the link of the view that stands now. */
  write(view: View): void;
}

/**
 * Calls back when somebody puts another link into the address, or goes back to an earlier one. The browser says nothing
 * of a link that the page wrote itself.
 */
export function keepAddress(open: (asked: Reading<View>) => void): KeptAddress {
  let written: string | undefined;
  addEventListener('hashchange', () => {
    // Whoever goes back to the view that stands has nothing to open.
    if (location.href === written) return;
    const asked = askedFor();
    if (asked) open(asked);
  });
  return {
    write(view) {
      written = addressOf(view);
      if (location.href !== written) history.replaceState(history.state, '', written);
    },
  };
}
