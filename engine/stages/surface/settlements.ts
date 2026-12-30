import type { ClimateHeld } from '../../../contract/climate-page.ts';
import { dot } from '../../../contract/directions.ts';
import type { TypicalHeader } from '../../../contract/pages.ts';
import { compassAt, pairOf } from '../../../contract/plane.ts';
import type { Settled } from '../../../contract/settled.ts';
import { inSeconds, SECONDS_A_DAY } from '../../../contract/time/dates.ts';
import { dateOfYear } from '../../../contract/time/years.ts';
import { QUARTER, type TypicalTowns } from '../../../contract/towns.ts';
import { dressIn, dressOf } from '../../../kit/templates/building/dress.ts';
import { asHere, settlementSeed } from '../../../kit/templates/typical/town/near.ts';
import { canTurn, laidOut, streetAxes } from '../../../kit/templates/typical/town/plan.ts';
import { oftenOn, suitedIn, type TownHere, townOf } from '../../../kit/templates/typical/town/town.ts';
import type { Settlements, Spot, StreetNet } from '../../plan/plan.ts';
import type { Rows } from '../../plan/rows.ts';

type Rules = Pick<TypicalTowns, 'plans' | 'houses' | 'styles'>;
interface CachedNet {
  readonly rules: Rules;
  readonly radius: number;
  readonly zero: number;
  readonly net: StreetNet;
  readonly roofs: ReturnType<typeof roofsFor>;
}
const nets = new WeakMap<ClimateHeld | Rules, WeakMap<Settled, CachedNet>>();

/** The same regional and climate choices and roof dyes as the street builder.
 * Average light as in dressOfAll. Buildings of an older style stay in the
 * mix for a typical lifetime, avoiding a whole town changing in a day. */
function roofsFor({ houses, styles }: Rules, here: TownHere) {
  const choices = suitedIn(houses, here).flatMap((one) => {
    const style = styles.find(({ name }) => name === one.of.style);
    if (!style) return [];
    // A single building's random shade would brighten or darken the entire
    // town. Take the mean of the roof dyes before weathering individual plots.
    const dyes = one.of.roofColours;
    const samples = dyes?.length ? dyes.map((roofColour) => ({ roofColour })) : [{}];
    let r = 0,
      g = 0,
      b = 0;
    for (const sample of samples) {
      const {
        roofColour: [red, green, blue],
      } = dressIn(dressOf(sample, style));
      r += (red * red) / samples.length;
      g += (green * green) / samples.length;
      b += (blue * blue) / samples.length;
    }
    return [{ one, r, g, b, life: Math.max(1, inSeconds(one.of.lasts) / SECONDS_A_DAY) }];
  });
  return (day: number, reach: number): StreetNet['roofs'] => {
    let total = 0,
      red = 0,
      green = 0,
      blue = 0,
      free = 0;
    for (const { one, r, g, b, life } of choices) {
      const from = Math.max(day - life, one.days.from);
      const to = Math.min(day, one.days.to);
      if (to <= from) continue;
      const share = (oftenOn(one, (from + to) / 2, reach) * (to - from)) / life;
      red += r * share;
      green += g * share;
      blue += b * share;
      if (one.of.stands === 'free') free += share;
      total += share;
    }
    if (!total) return;
    return [Math.sqrt(red / total), Math.sqrt(green / total), Math.sqrt(blue / total), free / total];
  };
}

/** Use the same founding plan, including the position of its square. The rest
 * of a town needs only the spacing and bend of a few representative quarters.
 * Keep these small answers only while the district and its source are held. */
export function streetNetOf(
  rules: Rules,
  town: Settled,
  climate: ClimateHeld | undefined,
  { radius, zero }: Pick<TypicalHeader, 'radius' | 'zero'>,
  day: number,
  reach: number,
): StreetNet {
  const key = climate ?? rules;
  const byTown = nets.get(key) ?? new WeakMap<Settled, CachedNet>();
  let kept = byTown.get(town);
  if (kept?.rules !== rules || kept.zero !== zero || kept.radius !== radius) {
    const here = asHere(town, { climate, dayOf: (year) => dateOfYear(year, zero).day });
    const { turn, middle, planAt } = laidOut(townOf(here, radius), rules.plans);
    const founding = planAt(0, 0);
    const quarters = [0, 6, 24].map((column) => {
      const plan = planAt(column, 0) ?? founding;
      const winds = plan?.winds ?? 0;
      return {
        winds,
        turns: plan ? canTurn(plan, founding) : false,
        rows: Math.max(1, Math.round(QUARTER / (plan?.blocks.deep ?? QUARTER))),
      };
    });
    const net = { turn, middle, quarters };
    kept = { rules, radius, zero, net, roofs: roofsFor(rules, here) };
    byTown.set(town, kept);
    nets.set(key, byTown);
  }
  const roofs = kept.roofs(day, reach);
  return roofs ? { ...kept.net, roofs } : kept.net;
}

/** One byte per distance. Three of them still fit exactly in one float. */
function spacing({ winds, rows, turns }: StreetNet['quarters'][number]): number {
  return (Math.round(winds * 7) << 5) | (turns ? 16 : 0) | Math.min(15, rows);
}

// Each packed number has at most 24 bits, exactly representable in one float.
function pivot(metres: number) {
  return Math.min(4095, Math.max(0, 2048 + Math.round(8 * metres)));
}
function palette(roofs: StreetNet['roofs']) {
  if (!roofs) return 0;
  const [r, g, b, free] = roofs;
  const colour = (v: number) => Math.round((v * 127) / 255);
  return colour(r) | (colour(g) << 7) | (colour(b) << 14) | (Math.round(7 * free) << 21);
}

/** One bit per settlement, in the cells in which it can possibly appear. The
 * shader reads just that list at a spot, independent of the global town count. */
const ACROSS = 16;
const HEADER = 8,
  WORDS = 12;
export function putSettlements(
  table: Rows,
  { radius, east, north, span, towns, reserves = [] }: Settlements,
): number {
  if (!towns.length || towns.length > 32) return 0;
  const extra = reserves.length ? 1 + 8 * reserves.length : 0;
  const offset = table.add(HEADER + ACROSS * ACROSS + extra + towns.length * WORDS);
  if (offset === undefined) return 0;
  const scale = radius / span;
  // The sign marks a list of open blocks and surveys between the cell
  // indices and the town records. An ordinary table has no extra words.
  table.broken(offset, ...east, extra ? -scale : scale, ...north, radius / QUARTER);
  const cells = offset + HEADER;
  const after = cells + ACROSS * ACROSS;
  if (extra) {
    table.whole(after, reserves.length);
    for (const [i, { up, halfWidth, strip }] of reserves.entries()) {
      table.broken(
        after + 1 + 8 * i,
        ...up,
        halfWidth / QUARTER,
        ...(strip?.right ?? [0, 0, 0]),
        (strip?.halfLength ?? 0) / QUARTER,
      );
    }
  }
  const rows = table.written;
  for (const [i, town] of towns.entries()) {
    const { up, reach, chance, weight } = town;
    const column = (axis: Spot) => ACROSS * (0.5 + dot(axis, up) * scale);
    const x = column(east),
      y = column(north),
      r = (ACROSS * (reach + 2)) / span;
    for (let row = Math.max(0, Math.floor(y - r)); row <= Math.min(ACROSS - 1, Math.floor(y + r)); row++) {
      for (let col = Math.max(0, Math.floor(x - r)); col <= Math.min(ACROSS - 1, Math.floor(x + r)); col++) {
        const at = cells + row * ACROSS + col;
        rows[at] = (rows[at] ?? 0) | (1 << i);
      }
    }
    const [s, c] = town.net?.turn ?? streetAxes(settlementSeed(chance));
    const [x0, y0] = town.net?.middle ?? [0, 0];
    const plans = town.net?.quarters.reduce((n, q, at) => n + spacing(q) * 256 ** at, 0) ?? 0;
    const frame = compassAt(pairOf(up));
    // A point right of the origin lies east by c metres and north by s.
    // The second axis is cross(up, right), leaving three words for the net.
    const right = frame.east.map((n, index) => c * n + s * (frame.north[index] ?? 0));
    table.broken(
      after + extra + i * WORDS,
      ...up,
      reach / QUARTER,
      ...right,
      weight,
      pivot(x0) + 4096 * pivot(y0),
      palette(town.net?.roofs),
      plans,
      chance,
    );
  }
  return offset + 1;
}
