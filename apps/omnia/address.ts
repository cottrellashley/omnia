import { readVisitLink, visitLink } from '../../contract/link.ts';
import { type Reading, read } from '../../contract/reading.ts';
import { type Theme, theme } from '../../contract/theme.ts';
import type { Intent, View } from '../../contract/view.ts';
import type { OpenView, Tracking } from '../../engine/act/actions.ts';
import { requestedTracking, type Shown } from '../../engine/act/notices.ts';

/*
 * The link of a view stands behind the # of the address. What stands there never goes to the host, and a change of it
 * does not load the page again. The theme stands there too, in a word of its own, because it is no part of a view.
 */

const STYLE = 'style';
const TRACKING = 'tracking';

/** What an address asks for. It may ask for nothing. */
export interface Asked {
  /** The view, or what is wrong with its link. */
  readonly view: Reading<View> | undefined;
  readonly tracking?: Tracking;
  readonly intent?: Intent;
  /** The theme that it names, where there is one of that name. */
  readonly theme: Theme | undefined;
}

export function askedFor(address = location.href): Asked {
  const link = new URL(address).hash.slice(1);
  const words = new URLSearchParams(link);
  const named = read(theme, words.get(STYLE)).value;
  const tracking = words.get(TRACKING);
  words.delete(STYLE);
  words.delete(TRACKING);
  if (words.size === 0) return { view: undefined, theme: named };
  const reading = readVisitLink(link);
  if (reading.faults) return { view: { faults: reading.faults }, theme: named };
  const { view, intent } = reading.value;
  return {
    view: { value: view },
    ...(intent && { intent }),
    ...(tracking === 'land' || tracking === 'coordinates' ? { tracking } : {}),
    theme: named,
  };
}

/** Older place links carry only the pin. A new link can distinguish unmapped land from fixed coordinates. */
export function linkAction({ view, tracking, intent }: Asked): (OpenView & { source: 'link' }) | undefined {
  const open = view?.value;
  if (!open) return;
  const choice =
    tracking ?? (open.pin.follows === 'place' ? (open.pin.rides ? 'land' : 'coordinates') : undefined);
  return { open, source: 'link', ...(choice && { tracking: choice }), ...(intent && { intent }) };
}

/** The address of this page with the link of a view in a theme. */
export function addressOf(view: View, theme: Theme, status?: Shown['tracking'], intent?: Intent): string {
  const tracking = requestedTracking(status);
  const keep = tracking ? `&${TRACKING}=${tracking}` : '';
  return new URL(`#${visitLink(view, intent)}${keep}&${STYLE}=${theme}`, location.href).href;
}

/** Keeps the address and the view together. */
export interface KeptAddress {
  /** Writes the link of the view that stands now, in its theme. */
  write(view: View, theme: Theme, status?: Shown['tracking'], intent?: Intent): void;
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
    write(view, theme, status, intent) {
      written = addressOf(view, theme, status, intent);
      if (location.href !== written) history.replaceState(history.state, '', written);
    },
  };
}

/** Optional site state travels alongside the engine's hash. Changing it never commands the world. */
export function setReadingKey(
  key: 'history' | 'page' | 'borders' | 'atlas' | 'year',
  value: string | undefined,
) {
  const url = new URL(location.href);
  if (key === 'atlas') url.searchParams.delete('scale');
  if (value) url.searchParams.set(key, value);
  else url.searchParams.delete(key);
  if (url.href !== location.href) history.replaceState(history.state, '', url);
}
