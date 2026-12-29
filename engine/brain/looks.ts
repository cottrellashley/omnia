import { goesOver } from '../../contract/change.ts';
import { type EarlierLooks, pageOfLooksAt } from '../../contract/looks.ts';
import type { Child, LookEntry } from '../../contract/outside.ts';
import type { PageName } from '../../contract/pages.ts';
import { FACES } from '../../contract/tiles.ts';
import { compareDates, type ExactDate, inSeconds, spanBetween } from '../../contract/time/dates.ts';
import type { View } from '../../contract/view.ts';
import type { Known } from '../plan/known.ts';
import type { LookSeen, Shown } from '../plan/plan.ts';
import { NOTHING, shownAt } from './cuts.ts';
import { paceOf } from './flow.ts';
import { type LayerShown, layerSeen, mapsShown } from './layers.ts';

/*
 * The coarse looks of a ball: which page tells them at a date, and which one a picture asks for.
 *
 * The page of the parent tells the last dates of a map, and mostly that is all of them. Where it is not, pages of their
 * own tell the dates before that, at several levels in time. Decision note D-0155 says how they are cut.
 */

/** What a parent holds of a ball, and the page that this is on. */
export interface HeldBall {
  readonly child: Child;
  readonly page: PageName;
}

/** The same for a ball in a picture. */
export interface BallLooked extends HeldBall {
  /** Whether the crossing into it is over, so that its tiles are drawn wherever they are held. */
  readonly hasTiles: boolean;
}

/** For so many seconds of watching a page has to last. If it would not, one with fewer keys and more dates is asked for. */
const LASTS_FOR = 1;

/**
 * While time runs fast, a page with every key is loaded as well where it lasts for so many. If time stops then, what is
 * true at the date is here.
 */
const LASTS_FOR_A_STOP = 0.2;

/** Whether the page of a level in time that serves a date lasts for so many seconds, at so many of the block in each. */
function isLasting(
  { until, levels }: EarlierLooks,
  level: number,
  date: ExactDate,
  speed: number,
  seconds: number,
): boolean {
  const link = pageOfLooksAt(levels[level] ?? [], date);
  if (!link) return false;
  return inSeconds(spanBetween(link.from, link.to ?? until)) >= seconds * Math.abs(speed);
}

/** The level in time at which a picture reads a map: the one with the most keys whose page lasts long enough. */
function levelAsked(earlier: EarlierLooks, date: ExactDate, speed: number): number {
  const { levels } = earlier;
  const lasting = levels.findIndex((_, level) => isLasting(earlier, level, date, speed, LASTS_FOR));
  return lasting < 0 ? levels.length - 1 : lasting;
}

/** The pages with the coarse looks of some balls that are worth asking for, first things first. */
export interface LooksAsked {
  /** Those that the picture asks for. */
  readonly now: readonly PageName[];
  /** Those that it is good to have besides, because tiles may be late, and time may run faster or stop. */
  readonly besides: readonly PageName[];
}

/**
 * The pages to ask for, so that each of these balls has a coarse look. A ball with tiles asks for none itself, and has
 * one to show wherever no tile is here.
 */
export function looksAsked(known: Known, balls: readonly BallLooked[], view: View): LooksAsked {
  const { date } = view;
  const maps = balls.flatMap(({ child: { outside, earlier = [] }, hasTiles }) => {
    if (earlier.length === 0) return [];
    const shown = new Set(mapsShown(outside, view).map(({ map }) => map.name));
    return earlier.filter(({ map }) => shown.has(map)).map((earlier) => ({ earlier, hasTiles }));
  });
  if (maps.length === 0) return { now: [], besides: [] };
  const speed = inSeconds(paceOf(known, view));
  /** The page of a level in time that tells the date, out of those that are not in the page of the parent. */
  const pagesAt = ({ until, levels }: EarlierLooks, level: number): readonly PageName[] => {
    const link = compareDates(date, until) < 0 && pageOfLooksAt(levels[level] ?? [], date);
    return link ? [link.page] : [];
  };
  const asked = maps.map(({ earlier, hasTiles }) => {
    return { hasTiles, pages: pagesAt(earlier, levelAsked(earlier, date, speed)) };
  });
  const forAStop = maps.filter(({ earlier }) => isLasting(earlier, 0, date, speed, LASTS_FOR_A_STOP));
  return {
    now: asked.flatMap(({ hasTiles, pages }) => (hasTiles ? [] : pages)),
    besides: [
      ...asked.flatMap(({ hasTiles, pages }) => (hasTiles ? pages : [])),
      ...forAStop.flatMap(({ earlier }) => pagesAt(earlier, 0)),
      ...maps.flatMap(({ earlier: { levels } }) => levels.at(-1)?.map(({ page }) => page) ?? []),
    ],
  };
}

/** Some coarse looks, and the page that they and their grids are on. */
interface LooksOnPage {
  readonly looks: readonly LookEntry[];
  readonly page: PageName;
}

/**
 * The coarse looks of the layers on a ball, or nothing while no page is held that tells one of them at the date.
 *
 * While the page that the picture asks for is on its way, one of another level in time stands in for it. One with more
 * keys is always true. One with fewer may show what was there some time before. While time runs, that is how all of it is
 * read. While it stands still, it counts only in a layer that grows or blends, as it is with tiles. One that changes in a
 * single step could show another age.
 */
export function looksOn(
  known: Known,
  held: HeldBall,
  layers: readonly LayerShown[],
  view: View,
): readonly LookSeen[] | undefined {
  const pages = new Map<string, LooksOnPage | undefined>();
  const seen: LookSeen[] = [];
  for (const shown of layers) {
    const { map, layer } = shown;
    const key = `${layer.change} ${map.name}`;
    if (!pages.has(key)) pages.set(key, pageHeld(known, held, shown, view));
    const on = pages.get(key);
    if (!on) return undefined;
    const faces = Array.from(FACES.keys(), (face) => lookAt(on, shown, face, view.date));
    if (faces.some((face) => face !== NOTHING)) seen.push({ ...layerSeen(shown), faces });
  }
  return seen;
}

/** The page that a layer is read from at the date of a view, out of those that are held. */
function pageHeld(
  known: Known,
  { child, page }: HeldBall,
  { map, layer }: LayerShown,
  view: View,
): LooksOnPage | undefined {
  const { date } = view;
  const earlier = child.earlier?.find((earlier) => earlier.map === map.name);
  if (!earlier || compareDates(date, earlier.until) >= 0) return { looks: child.looks, page };
  const { levels } = earlier;
  const speed = inSeconds(paceOf(known, view));
  const asked = levelAsked(earlier, date, speed);
  const mayHaveFewer = speed !== 0 || goesOver(layer);
  const inOrder = [...levels.slice(0, asked + 1).reverse(), ...(mayHaveFewer ? levels.slice(asked + 1) : [])];
  for (const links of inOrder) {
    const link = pageOfLooksAt(links, date);
    const looks = link && known.looks(link.page);
    if (looks) return { looks, page: link.page };
  }
  return undefined;
}

function lookAt(
  { looks, page }: LooksOnPage,
  { map, layer, plate }: LayerShown,
  face: number,
  date: ExactDate,
): Shown {
  const look = looks.find((look) => {
    return look.face === face && look.layer === layer.name && look.plate === plate && look.map === map.name;
  });
  return look ? shownAt(look, date, ({ grid }) => ({ page, grid })) : NOTHING;
}
