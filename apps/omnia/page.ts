import type { Theme } from '../../contract/theme.ts';
import { type ByFlow, isStill, type Pace } from '../../contract/time/pace.ts';
import type { Action } from '../../engine/act/actions.ts';
import { openEngine } from '../../engine/act/engine.ts';
import type { Notice, Shown } from '../../engine/act/notices.ts';
import { addressOf, askedFor, keepAddress, linkAction } from './address.ts';
import type { createAtlas } from './atlas/view.ts';
import type { borderView } from './borders/view.ts';
import { byId } from './by-id.ts';
import { goalOfClick, goalOfTwoClicks } from './clicks.ts';
import { type Ends, stopOrGoOnFrom } from './ends.ts';
import { makeFinder } from './find.ts';
import { makeFoot } from './foot.ts';
import { followHands } from './hand.ts';
import type { historyView } from './history/view.ts';
import { makeNames } from './names.ts';
import { openNewer } from './newer.ts';
import type { Reader } from './pages/window.ts';
import { calendarIn, makePanel } from './panel.ts';
import { periodPlay } from './periods.ts';
import { makeRuler } from './ruler.ts';
import { listSources } from './sources.ts';
import { makeSteps } from './steps.ts';
import { onceStill } from './still.ts';
import { keepTheme, keptTheme } from './theme.ts';
import { terrainFor, worldFor } from './world.ts';

/*
 * The page. It opens a world, takes to the engine what a person does, and shows round the picture what the engine tells:
 * the names in it, how wide it is, what lies round it, and when it is. The engine draws the picture alone.
 */

const asked = askedFor();
const opening = linkAction(asked);
const linked = opening?.open;
const { wanted, world, at } = worldFor(new URLSearchParams(location.search).get('world'), linked?.release);

/** The last picture that was told of. */
let last: Shown | undefined;
/** Where time ends, as the release says. */
let ends: Ends | undefined;
/** How time runs once it is let go on. Until somebody sets a pace, it runs by the flow of what is shown. */
let going: Pace | ByFlow = 'flow';
/** The theme of every picture. A link that names one shows it, and leaves alone what somebody has chosen here. */
let theme = asked.theme ?? keptTheme();

// The build cooks the worlds into the site, each into a folder under the name of its release.
const release = new URL(at, location.href).href;
const place = byId('place');
byId('unstarted').remove();
const wantsLessMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const terrain = terrainFor(world);
const engine = openEngine(place, {
  release,
  theme,
  isStill: wantsLessMotion,
  ...(terrain && { terrain }),
  ...(opening && { view: opening.open, source: opening.source }),
  ...(opening?.intent && { intent: opening.intent }),
  ...(opening?.tracking && { tracking: opening.tracking }),
});
let moves = 0;
const act = (action: Action) => {
  if (!('find' in action)) {
    moves++;
    chronicles?.interrupt();
    borders?.interrupt();
    atlas?.interrupt();
  }
  return engine.act(action);
};
const paint = (chosen: Theme) => {
  theme = chosen;
  engine.paint(chosen);
  panel.painted(chosen);
};

const stopOrGoOn = () => {
  const period = foot.period();
  if (last && isStill(last.view.pace)) foot.beforeTime();
  const actions =
    last && ends
      ? period
        ? periodPlay(period, last.view, going, ends.present)
        : stopOrGoOnFrom(last, going, ends)
      : [{ glide: { pace: going } }];
  for (const action of actions) act(action);
};

const panel = makePanel({
  act,
  stopOrGoOn,
  going: () => going,
  linkNow: () => (last ? addressOf(last.view, theme, last.tracking, last.intent) : location.href),
  paint(chosen) {
    paint(chosen);
    keepTheme(chosen);
  },
});
panel.painted(theme);
const address = keepAddress((request) => {
  const { view, theme: named } = request;
  if (named) paint(named);
  if (!view) return;
  panel.forget();
  const action = linkAction(request);
  if (action) act(action);
  else if (view.faults) panel.wrongLink(view.faults);
});
const nameOnPicture = listSources(byId<HTMLDetailsElement>('sources'), byId('owed'), release);
const atRest = onceStill(({ view, tracking, intent }) => {
  address.write(view, theme, tracking, intent);
  panel.sayAloud();
});

const standsOpen = openNewer(() => {
  // A picture that is still coarse has not left its link in the address yet.
  if (last) address.write(last.view, theme, last.tracking, last.intent);
  location.reload();
});

// Each surface loads on demand. Only a deliberate visit commands the engine.
let reader: Reader | undefined;
let atlas: ReturnType<typeof createAtlas> | undefined;
let chronicles: ReturnType<typeof historyView> | undefined;
let borders: ReturnType<typeof borderView> | undefined;
const borderButton = byId<HTMLButtonElement>('borders');
const pages = byId<HTMLButtonElement>('open-pages');
const historyButton = byId<HTMLButtonElement>('history');
const requested = new URLSearchParams(location.search);
async function openPages(id?: string) {
  try {
    if (id?.startsWith('border/')) await borderCatalogue();
    if (!reader) {
      const { makeReader } = await import('./pages/window.ts');
      if (!reader) {
        reader = makeReader(world, (stop) =>
          stop.startsWith('border/') ? void openBorders(stop.slice(7)) : void openHistory(stop),
        );
        if (last) reader.shown(last);
      }
    }
    if (id) reader.read(id);
    else reader.toggle();
  } catch {
    byId('said').textContent = 'Pages could not open. Try again.';
    pages.title = 'Pages could not open. Try again.';
  }
}
pages.onclick = () => void openPages();
historyButton.onclick = () => void openHistory();
borderButton.onclick = () => void openBorders();

let calendar: ReturnType<typeof calendarIn> | undefined;
async function borderCatalogue() {
  const [{ catalogue }, { registerBorders }] = await Promise.all([
    import('./borders/load.ts'),
    import('./borders/book.ts'),
  ]);
  const index = await catalogue();
  registerBorders(index);
  return index;
}
async function openBorders(id?: string, restore?: string) {
  if (!calendar || world !== 'cosmos' || !last) return;
  const before = moves;
  try {
    if (!borders) {
      borderButton.disabled = true;
      const [{ borderView }, index] = await Promise.all([import('./borders/view.ts'), borderCatalogue()]);
      if (!borders) {
        borders = borderView(
          calendar,
          index,
          (command, answer) => {
            chronicles?.interrupt();
            atlas?.interrupt();
            return engine.act(command, answer);
          },
          (id) => void openPages(id),
        );
        borders.shown(last);
      }
    }
    if (restore) borders.restore(restore);
    else if (id) {
      if (moves === before) void borders.visit(id);
    } else borders.toggle();
    borderButton.title = 'Explore historical borders';
  } catch {
    byId('said').textContent = 'Borders could not open. Try again.';
    borderButton.title = 'Borders could not open. Try again.';
  } finally {
    borderButton.disabled = false;
  }
}
async function openHistory(stop?: string, restore = false) {
  if (!calendar || world !== 'cosmos' || !last) return;
  // A hand on the world takes priority while the optional module is on its way.
  const before = moves;
  try {
    if (!chronicles) {
      const { historyView } = await import('./history/view.ts');
      if (!chronicles) {
        chronicles = historyView(
          calendar,
          (command, answer) => {
            borders?.interrupt();
            atlas?.interrupt();
            return engine.act(command, answer);
          },
          (id) => void openPages(id),
          ends?.present,
          () => reader?.forgetLocal(),
        );
        chronicles.shown(last);
      }
    }
    if (restore) chronicles.restore(stop);
    else if (stop) {
      if (moves === before) chronicles.visit(stop);
    } else chronicles.menu();
  } catch {
    byId('said').textContent = 'History could not open. Try again.';
    historyButton.title = 'History could not open. Try again.';
  }
}

const names = makeNames(place, act);
const [ruler, foot, steps] = [
  makeRuler(act),
  makeFoot(place, act, () => {
    going = 'flow';
  }),
  makeSteps(act),
];
const finder = makeFinder(place, act, () => atlas);
async function prepareAtlas() {
  if (!calendar || !ends || world !== 'cosmos' || !last) return;
  const before = moves;
  const trigger = byId<HTMLButtonElement>('living');
  try {
    const { createAtlas } = await import('./atlas/view.ts');
    if (atlas || !last) return;
    atlas = createAtlas(
      calendar,
      ends.present,
      (action, answer) => {
        chronicles?.interrupt();
        borders?.interrupt();
        moves++;
        engine.act(action, answer);
      },
      () => theme,
    );
    atlas.shown(last);
    const key = requested.get('atlas');
    if (key && before === moves) atlas.visit(key, !!linked);
  } catch {
    trigger.hidden = false;
    trigger.title = 'Earth atlas unavailable. Select to try again.';
    trigger.onclick = () => void prepareAtlas();
  }
}

for (const [id, zoom] of [
  ['closer', 0.5],
  ['further', 2],
] as const) {
  byId(id).addEventListener('click', () => act({ glide: { zoom } }));
}

if (world !== wanted) panel.warn(`There is no world "${wanted}" here, so this is the world "${world}".`);
if (asked.view?.faults) panel.wrongLink(asked.view.faults);
engine.listen(hear);
followHands(place, {
  act,
  stopOrGoOn,
  pointAt: names.pointAt,
  click(x, y) {
    if (borders?.click(x, y)) return true;
    const thing = names.hitAt(x, y);
    const pick = thing ?? 'nothing';
    if (pick !== (last?.view.picked ?? 'nothing')) act({ pick });
    const goal = thing === undefined && last && goalOfClick(last, names.spotAt(x, y));
    if (goal) act({ fly: goal });
    return thing !== undefined || Boolean(goal);
  },
  doubleClick(x, y) {
    const to = names.hitAt(x, y);
    const goal = to === undefined ? last && goalOfTwoClicks(last, names.spotAt(x, y)) : { to };
    if (goal) act({ fly: goal });
    // Where the first of the two leads closer, the view is on its way there.
    return true;
  },
  find: finder.open,
  spotAt: names.spotAt,
  flyOrLetGo(what) {
    const picked = last?.view.picked;
    if (picked !== undefined) act(what === 'fly' ? { fly: { to: picked } } : { pick: 'nothing' });
  },
});

function hear(notice: Notice): void {
  if ('opened' in notice) {
    const { opened } = notice;
    ends = opened;
    panel.opened(opened);
    ruler.opened(opened.ruler);
    const dated = { release: opened, calendar: calendarIn(opened) };
    calendar = dated.calendar;
    foot.opened(dated);
    finder.opened(dated);
  } else if ('happened' in notice) {
    foot.happened(notice.happened);
    finder.happened(notice.happened);
  } else if ('found' in notice) finder.found(notice);
  else if ('refused' in notice) panel.refused(notice);
  else if ('chip' in notice) panel.chip(notice);
  else if ('line' in notice) panel.line(notice);
  else if ('broken' in notice) panel.broken(notice.broken);
  else {
    const first = !last;
    last = notice;
    if (notice.redirected === 'parent') {
      const parent = notice.around.find(({ thing }) => thing === notice.view.chosen)?.name;
      panel.warn(
        `This link points to an individual star. The view now follows ${parent ?? 'its surroundings'}.`,
      );
    }
    if (notice.redirected === 'selection')
      panel.warn('The selected star in this link is now visible only as part of the surrounding sky.');
    if (first) {
      if (world === 'cosmos') void prepareAtlas();
      borderButton.hidden = world !== 'cosmos';
      const borderKey = requested.get('borders');
      if (borderKey) void openBorders(undefined, borderKey);
      historyButton.hidden = world !== 'cosmos';
      const historyKey = requested.get('history');
      if (historyKey) void openHistory(historyKey, true);
      const page = requested.get('page');
      if (page) void openPages(page);
    }
    atlas?.shown(notice);
    borders?.shown(notice);
    chronicles?.shown(notice);
    if (!isStill(notice.view.pace)) going = notice.view.pace;
    document.body.dataset.shown = notice.settled;
    for (const shown of [panel.shown, names.shown, ruler.shown, foot.shown, steps, finder.shown])
      shown(notice);
    if (notice.settled !== 'not here yet') nameOnPicture();
    reader?.shown(notice);
    atRest(notice);
    standsOpen(notice);
  }
}
