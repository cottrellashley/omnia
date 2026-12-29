import { linkOf, readLink } from '../../contract/link.ts';
import { type Reading, read } from '../../contract/reading.ts';
import { type Theme, theme } from '../../contract/theme.ts';
import type { View } from '../../contract/view.ts';

/*
 * The link of a view stands behind the # of the address. What stands there never goes to the host, and a change of it
 * does not load the page again. The theme stands there too, in a word of its own, because it is no part of a view.
 */

const STYLE = 'style';

/** What an address asks for. It may ask for nothing. */
export interface Asked {
  /** The view, or what is wrong with its link. */
  readonly view: Reading<View> | undefined;
  /** The theme that it names, where there is one of that name. */
  readonly theme: Theme | undefined;
}

export function askedFor(address = location.href): Asked {
  const link = new URL(address).hash.slice(1);
  const words = new URLSearchParams(link);
  const named = read(theme, words.get(STYLE)).value;
  words.delete(STYLE);
  return { view: words.size === 0 ? undefined : readLink(link), theme: named };
}

/** The address of this page with the link of a view in a theme. */
export function addressOf(view: View, theme: Theme): string {
  return new URL(`#${linkOf(view)}&${STYLE}=${theme}`, location.href).href;
}

/** Keeps the address and the view together. */
export interface KeptAddress {
  /** Writes the link of the view that stands now, in its theme. */
  write(view: View, theme: Theme): void;
}

/**
 * Calls back when somebody puts another link into the address, or goes back to an earlier one. The browser says nothing
 * of a link that the page wrote itself.
 */
export function keepAddress(open: (asked: Asked) => void): KeptAddress {
  let written: string | undefined;
  // The browser tells of a change a moment later. By then the page may have written the view that stands over the link. So
  // the link is the one that the browser tells, and not what stands in the address.
  addEventListener('hashchange', ({ newURL }) => {
    // Whoever goes back to the view that stands has nothing to open.
    if (newURL === written) return;
    open(askedFor(newURL));
  });
  return {
    write(view, theme) {
      written = addressOf(view, theme);
      if (location.href !== written) history.replaceState(history.state, '', written);
    },
  };
}

/** Optional site state travels alongside the engine's hash. Changing it never commands the world. */
export function setReadingKey(key: 'history' | 'page' | 'borders', value: string | undefined) {
  const url = new URL(location.href);
  if (value) url.searchParams.set(key, value);
  else url.searchParams.delete(key);
  if (url.href !== location.href) history.replaceState(history.state, '', url);
}
