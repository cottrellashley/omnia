import { type ByFlow, isStill, type Pace, STILL } from '../../contract/time/pace.ts';
import type { Action } from '../../engine/act/actions.ts';
import { openEngine } from '../../engine/act/engine.ts';
import type { Notice, Shown } from '../../engine/act/notices.ts';
import { addressOf, askedFor, keepAddress } from './address.ts';
import { followHands } from './hand.ts';
import { byId, makePanel } from './panel.ts';
import { onceStill } from './still.ts';

/*
 * The plain page. It opens a world, takes to the engine what a person does, and says in words what the engine tells. It
 * is there to try the engine out. The site is built in milestone 2.
 */

/** The worlds that `?world=` can name. Where it names none, the first is opened. */
const WORLDS = ['one', 'two'];

const wanted = new URLSearchParams(location.search).get('world') ?? 'one';
/** On the machine that the site is built on, any world that was cooked there can be opened. */
const isAtHome = location.hostname === '127.0.0.1' && /^[a-z0-9-]+$/.test(wanted);
const world = WORLDS.includes(wanted) || isAtHome ? wanted : 'one';
const asked = askedFor();

/** The last picture that was told of. */
let last: Shown | undefined;
/** How time runs once it is let go on. Until somebody sets a pace, it runs by the flow of what is shown. */
let going: Pace | ByFlow = 'flow';

// The build cooks both worlds into the site, each into a folder under the name of its release.
const release = new URL(`/worlds/${world}/`, location.href).href;
const place = byId('place');
byId('unstarted').remove();
const engine = openEngine(place, { release, ...(asked?.value && { view: asked.value }) });
const act = (action: Action) => engine.act(action);

const stopOrGoOn = () => act({ pace: last === undefined || isStill(last.view.pace) ? going : STILL });

const panel = makePanel({
  act,
  stopOrGoOn,
  going: () => going,
  linkNow: () => (last ? addressOf(last.view) : location.href),
});
const address = keepAddress(({ value, faults }) => {
  panel.forget();
  if (value) act({ open: value });
  else panel.wrongLink(faults);
});
const atRest = onceStill(({ view }) => {
  address.write(view);
  panel.sayAloud();
});

if (world !== wanted) panel.warn(`There is no world "${wanted}" here, so this is the world "${world}".`);
if (asked?.faults) panel.wrongLink(asked.faults);
engine.listen(hear);
followHands(place, { act, stopOrGoOn });

function hear(notice: Notice): void {
  if ('opened' in notice) panel.opened(notice.opened);
  else if ('refused' in notice) panel.refused(notice);
  else if ('chip' in notice) panel.chip(notice);
  else if ('line' in notice) panel.line(notice);
  else if ('broken' in notice) panel.broken(notice.broken);
  else {
    last = notice;
    if (!isStill(notice.view.pace)) going = notice.view.pace;
    panel.shown(notice);
    atRest(notice);
  }
}
