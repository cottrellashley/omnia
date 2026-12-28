import type { Theme } from '../../contract/theme.ts';
import { type ByFlow, isStill, type Pace, STILL } from '../../contract/time/pace.ts';
import type { Action } from '../../engine/act/actions.ts';
import { openEngine } from '../../engine/act/engine.ts';
import type { Notice, Shown } from '../../engine/act/notices.ts';
import { addressOf, askedFor, keepAddress } from './address.ts';
import { followHands } from './hand.ts';
import { byId, makePanel } from './panel.ts';
import { listSources } from './sources.ts';
import { onceStill } from './still.ts';
import { keepTheme, keptTheme } from './theme.ts';
import { worldFor } from './world.ts';

/*
 * The plain page. It opens a world, takes to the engine what a person does, and says in words what the engine tells. It
 * is there to try the engine out. The site is built in milestone 2.
 */

const asked = askedFor();
const linked = asked.view?.value;
const { wanted, world } = worldFor(new URLSearchParams(location.search).get('world'), linked?.release);

/** The last picture that was told of. */
let last: Shown | undefined;
/** How time runs once it is let go on. Until somebody sets a pace, it runs by the flow of what is shown. */
let going: Pace | ByFlow = 'flow';
/** The theme of every picture. A link that names one shows it, and leaves alone what somebody has chosen here. */
let theme = asked.theme ?? keptTheme();

// The build cooks the worlds into the site, each into a folder under the name of its release.
const release = new URL(`/worlds/${world}/`, location.href).href;
const place = byId('place');
byId('unstarted').remove();
const wantsLessMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const engine = openEngine(place, {
  release,
  theme,
  isStill: wantsLessMotion,
  ...(linked && { view: linked }),
});
const act = (action: Action) => engine.act(action);
const paint = (chosen: Theme) => {
  theme = chosen;
  engine.paint(chosen);
  panel.painted(chosen);
};

const stopOrGoOn = () => act({ pace: last === undefined || isStill(last.view.pace) ? going : STILL });

const panel = makePanel({
  act,
  stopOrGoOn,
  going: () => going,
  linkNow: () => (last ? addressOf(last.view, theme) : location.href),
  paint(chosen) {
    paint(chosen);
    keepTheme(chosen);
  },
});
panel.painted(theme);
const address = keepAddress(({ view, theme: named }) => {
  if (named) paint(named);
  if (!view) return;
  panel.forget();
  if (view.value) act({ open: view.value });
  else panel.wrongLink(view.faults);
});
const atRest = onceStill(({ view }) => {
  address.write(view, theme);
  panel.sayAloud();
});

if (world !== wanted) panel.warn(`There is no world "${wanted}" here, so this is the world "${world}".`);
if (asked.view?.faults) panel.wrongLink(asked.view.faults);
engine.listen(hear);
followHands(place, { act, stopOrGoOn });
listSources(byId<HTMLDetailsElement>('sources'), release);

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
