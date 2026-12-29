import { BYTES_A_LIGHT } from '../../contract/catalogue-page.ts';
import type { CatalogueOutside } from '../../contract/outside.ts';
import type { PageName } from '../../contract/pages.ts';
import { type ExactDate, inSeconds, spanBetween } from '../../contract/time/dates.ts';
import { isThere } from '../../contract/time/life.ts';
import { makesWay } from '../plan/crowds.ts';
import type { Known } from '../plan/known.ts';
import type { CatalogueSeen, Need, Plan } from '../plan/plan.ts';
import { FAINTEST } from '../plan/space.ts';
import { shareThere } from './by-date.ts';
import { risenSince } from './coming.ts';
import type { Here } from './round.ts';
import { skyIn } from './space.ts';
import type { Stand } from './stand.ts';
import { liesAt } from './strewn.ts';
import { GROUND_JOIN, sizeOf } from './widths.ts';

/*
 * The lights of space that somebody has found one by one, such as the stars that an eye sees at night. They stand in the
 * place of the brightest members of the swarms round them, by decision note D-0250.
 *
 * The exposure of a picture goes by those swarms. As many of their members make way as there are lights in the catalogue,
 * so it holds for both, and nothing is counted anew.
 */

/** What a picture shows of a catalogue, what it rests on for that, and what it lacks. */
export interface CatalogueRead {
  readonly catalogue?: CatalogueSeen;
  readonly pages: readonly PageName[];
  readonly needs: readonly Need[];
  /** Whether its page has only just come, so that its lights are still coming out over what stood in their place. */
  readonly isComingOut: boolean;
}

const NOTHING: CatalogueRead = { pages: [], needs: [], isComingOut: false };

export function catalogueRead(
  known: Known,
  things: readonly Here[],
  stand: Stand,
  date: ExactDate,
  { strewn, exposure }: Pick<Plan, 'strewn' | 'exposure'>,
): CatalogueRead {
  const found = exposure > 0 ? catalogueIn(things, stand, date) : undefined;
  if (!found) return NOTHING;
  const { of, lies, listed, strength } = found;
  const { page, count, radius, watts, least, zero } = listed;
  if (!known.isHeld(page)) return { ...NOTHING, needs: [needOf(listed)] };
  const risen = risenSince(known.late?.get(page) ?? Number.POSITIVE_INFINITY);
  const read = { pages: [page], needs: [], isComingOut: risen < 1 };
  if (risen === 0) return read;
  const { at, axes } = lies;
  const catalogue = {
    of,
    page,
    count,
    at,
    axes,
    radius: radius / stand.width,
    watts,
    least,
    since: inSeconds(spanBetween(zero, date)),
    strength: strength * risen,
    ...asTheOthers(strewn),
  };
  return { ...read, catalogue };
}

/** The page of the catalogue that a picture shows, whether it is held or not. */
export function catalogueAhead(things: readonly Here[], stand: Stand, date: ExactDate): readonly Need[] {
  const found = skyIn(stand) > 0 ? catalogueIn(things, stand, date) : undefined;
  return found ? [needOf(found.listed)] : [];
}

/** A page is packed, so it is never longer than its lights are. */
function needOf({ page, count }: CatalogueOutside): Need {
  return { catalogue: page, bytes: count * BYTES_A_LIGHT };
}

/** The catalogue that a picture shows the most of: the one that is drawn the strongest, or of several the nearest. */
function catalogueIn(things: readonly Here[], stand: Stand, date: ExactDate) {
  const all = things.flatMap((here) => {
    const { outside, out, shown, alive, along } = here;
    const listed = outside.catalogue;
    if (!listed || !isThere(date, listed.life ?? outside.life)) return [];
    const { away, ...lies } = liesAt(here, stand);
    // What the eye stands among is all round it, and never in its way.
    const isAmong = away * stand.width < listed.radius;
    const isInside = along !== undefined && here.width < GROUND_JOIN * sizeOf(outside);
    const strength = out * (isAmong || isInside ? 1 : shown) * alive * shareThere(listed.there, date);
    return strength > 0 ? [{ of: outside.id, lies, away, listed, strength }] : [];
  });
  return all.sort((one, other) => other.strength - one.strength || one.away - other.away)[0];
}

/**
 * Its lights are drawn just as the members of the swarms are that make way for them. So they are drawn with as much of their
 * light, and the faintest that a picture shows are as faint. Where there is no such swarm, all of their light counts.
 */
function asTheOthers(strewn: Plan['strewn']): Pick<CatalogueSeen, 'faintest' | 'left'> {
  const others = strewn.flatMap(({ swarms }) => swarms.filter(({ rule }) => makesWay(rule)));
  const [first] = others.sort((one, other) => one.faintest / one.left - other.faintest / other.left);
  return first ? { faintest: first.faintest, left: first.left } : { faintest: FAINTEST, left: 1 };
}
