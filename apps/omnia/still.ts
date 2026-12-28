import type { Shown } from '../../engine/act/notices.ts';

/** How long a picture has to stand, in milliseconds. A browser takes no more than about three new addresses a second. */
const A_MOMENT = 400;

/** Calls back with each picture that is settled, once it has stood for a moment. */
export function onceStill(then: (shown: Shown) => void): (shown: Shown) => void {
  let waiting: ReturnType<typeof setTimeout> | undefined;
  return (shown) => {
    clearTimeout(waiting);
    if (shown.settled === 'yes') waiting = setTimeout(then, A_MOMENT, shown);
  };
}
