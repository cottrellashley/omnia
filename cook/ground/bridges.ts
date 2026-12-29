import { type Bridge, topOf } from '../../contract/bridges.ts';
import type { Ground } from '../../contract/ground.ts';
import type { Offset } from '../../contract/plane.ts';
import { dressOfBridge, isRoad } from '../../kit/templates/bridge/dress.ts';
import { madeOfBridge } from '../../kit/templates/bridge/faces.ts';
import { bridgeAt, bytesOfBridge } from '../../kit/templates/bridge/packed.ts';
import type { Held, StretchOfBridge } from '../../kit/templates/bridge/stretch.ts';
import { joined, type Stands, type Standing as Stay } from '../lives/standing.ts';
import { calledPart, fieldsIn } from '../pieces.ts';
import { type Deck, decksOn } from './decks.ts';
import { heightsRestOn } from './heights.ts';
import { groundsOn, type Lying, placeOn, surenessOf } from './lying.ts';

/*
 * The bridges of a piece of ground, as something that stands there for some years.
 *
 * A recipe says where a deck runs, where its towers stand and what holds it. Here that becomes stretches of the bridge,
 * each with the towers on it and with whatever holds it from one of them to the next. The visitor's machine builds the
 * rest out of that (`kit/templates/bridge`).
 */

/** A bridge is cut into stretches of about so many metres. So a picture close by does not ask for much of the rest. */
const LONGEST = 320;

/** A main cable comes down to so many metres over its deck. */
const OVER_THE_DECK = 2.5;
/** Stays that hold a deck by themselves begin from so far up a tower on, as a share of what rises over the deck. */
const LOWEST_STAY = 0.42;
/** Between two towers the upper edge of a truss comes down to so many depths of its deck. */
const LOW_TRUSS = 1.6;

/** The bridges that stand on a ball, by the plates that carry them. */
export const bridgesOn: Stands = (block, of) => {
  const grounds = groundsOn(block, of).filter(({ ground }) => ground.bridges.length > 0);
  return [...Map.groupBy(grounds, ({ plate }) => plate)].map(([plate, all]) => ({
    value: {
      of,
      radius: (all[0] as Lying).radius,
      plate,
      standing: all.flatMap(staysOf),
      join: joined,
    },
    from: all.flatMap(({ ground }) => [
      ...heightsRestOn(block, ground),
      ...fieldsIn<Ground>(calledPart(ground), 'detail', 'bridges', 'evidence'),
    ]),
  }));
};

const STAYS = new WeakMap<Lying, readonly Stay[]>();

/** The cook asks for them once, and its proof asks again. */
function staysOf(lying: Lying): readonly Stay[] {
  const known = STAYS.get(lying) ?? decksOn(lying).flatMap((deck) => stretchesOf(lying, deck));
  STAYS.set(lying, known);
  return known;
}

function stretchesOf(lying: Lying, deck: Deck): Stay[] {
  const { bridge, middle } = deck;
  const { life = lying.life } = bridge;
  const sure = bridge.sure ?? surenessOf(lying.ground.evidence, 'bridges');
  const own = dressOfBridge(bridge);
  const held = whatHolds(lying, deck);
  // All stretches count as large as the whole bridge does, so they come out together.
  const lowest = Math.min(...middle.map(({ at }) => lying.heightAt(at)));
  const size = Math.max(bridge.width, topOf(bridge) - lowest);
  return cutInStretches(middle.map(({ along }) => along)).map(([first, last]) => {
    const laid = laidOn(lying, deck, { first, last, held, size });
    return { ...laid, size, life, sure, own };
  });
}

/** Cuts a line into stretches of about one length, as the first and the last of the corners of each. */
function cutInStretches(along: readonly number[]): (readonly [first: number, last: number])[] {
  const count = Math.max(1, Math.ceil((along.at(-1) as number) / LONGEST));
  const long = (along.at(-1) as number) / count;
  const cuts = Array.from({ length: count - 1 }, (_, at) => {
    // The corner that lies next to where an even cut would go.
    const wanted = (at + 1) * long;
    const after = along.findIndex((far) => far >= wanted);
    const [low, high] = [along[after - 1] as number, along[after] as number];
    return wanted - low < high - wanted ? after - 1 : after;
  });
  const ends = [...new Set([0, ...cuts, along.length - 1])];
  return ends.slice(1).map((last, at) => [ends[at] as number, last]);
}

interface Piece {
  readonly first: number;
  readonly last: number;
  readonly held: readonly Held[];
  readonly size: number;
}

/** Lays a stretch on its ground, with all its places told from the place of its stay. */
function laidOn(
  lying: Lying,
  { bridge, middle, places }: Deck,
  { first, last, held, size }: Piece,
): Pick<Stay, 'way' | 'facing' | 'height' | 'reach' | 'shape'> {
  const [before, after] = [Math.max(0, first - 1), Math.min(middle.length - 1, last + 1)];
  const shown = middle.slice(before, after + 1);
  const [from, to] = [middle[first], middle[last]] as [Deck['middle'][number], Deck['middle'][number]];
  const place: Offset = [(from.at[0] + to.at[0]) / 2, (from.at[1] + to.at[1]) / 2];
  const height = lying.heightAt(place);
  const stood = bridge.along.flatMap(({ tower }, at) => {
    const along = places[at] as number;
    const isOwn = along >= from.along && (along < to.along || last === middle.length - 1);
    return tower === undefined || !isOwn ? [] : [{ along, top: tower - height }];
  });
  const holds = held.filter((one) => {
    return Math.max(one.from, one.to) > from.along && Math.min(one.from, one.to) < to.along;
  });
  const half = bridge.width / 2;
  const told = (seen: (at: Offset) => Offset): StretchOfBridge => ({
    corners: shown.map(({ at, high }) => ({
      at: seen(at),
      up: high - height,
      ground: lying.heightAt(at) - height,
    })),
    own: [first - before, last - before],
    begins: (shown[0] as Deck['middle'][number]).along,
    width: bridge.width,
    deep: bridge.deep,
    standsOn: bridge.standsOn,
    apart: bridge.apart,
    towers: bridge.towers,
    isRoad: isRoad(bridge.look),
    isLit: bridge.lit ?? false,
    aside: bridge.aside ?? [0 - half, half],
    stood,
    held: holds.map(({ highs: [one, two, three], ...rest }) => ({
      ...rest,
      highs: [one - height, two - height, three - height],
    })),
    chance: chanceOf(bridge),
  });
  // What is built of it says how far it reaches. The page then rounds its place, by less than a metre.
  const reach = reachOf(told(([east, north]) => [east - place[0], north - place[1]])) + 1;
  const { way, facing, seen } = placeOn(lying, place, size, reach);
  const bytes = bytesOfBridge(told(seen));
  const { faces, rods } = madeOfBridge(bridgeAt(bytes, 0));
  return { way, facing, height, reach, shape: { bytes, faces: faces.length + rods.length } };
}

function reachOf(stretch: StretchOfBridge): number {
  const { faces, rods } = madeOfBridge(stretch);
  const all = [...faces.flatMap(({ corners }) => corners), ...rods.flatMap(({ from, to }) => [from, to])];
  return all.reduce((most, [x, y, up]) => Math.max(most, Math.sqrt(x * x + y * y + up * up)), 0);
}

/** All that holds a deck, from one of its towers to the next and on to where it ends, in metres over the ball. */
function whatHolds(lying: Lying, deck: Deck): readonly Held[] {
  const { bridge, places } = deck;
  const highAt = (along: number) => highOnDeck(deck, along);
  const ends = deck.middle.at(-1)?.along as number;
  const towers = bridge.along.flatMap(({ tower }, at) => {
    return tower === undefined ? [] : [{ along: places[at] as number, top: tower }];
  });
  const anchors = bridge.along.flatMap(({ anchor }, at) => (anchor ? [places[at] as number] : []));
  const [first, last] = [towers[0], towers.at(-1)];
  const begins = first && Math.max(0, ...anchors.filter((along) => along < first.along));
  const stops = last && Math.min(ends, ...anchors.filter((along) => along > last.along));
  const mains = towers.slice(1).map((to, at) => ({ from: towers[at] as (typeof towers)[number], to }));
  const longest = Math.max(0, ...mains.map(({ from, to }) => to.along - from.along));

  /** A cable or the upper edge of a truss, from tower to tower and down to both ends. */
  const spans = (by: 'cables' | 'truss'): Held[] => {
    if (!first || !last || begins === undefined || stops === undefined) return [];
    const over = by === 'cables' ? OVER_THE_DECK : LOW_TRUSS * bridge.deep;
    const between = mains.map(({ from, to }): Held => {
      const middle = (from.along + to.along) / 2;
      const low = Math.min(highAt(middle) + over, (from.top + to.top) / 2);
      return { by, from: from.along, to: to.along, highs: [from.top, low, to.top] };
    });
    // A cable sags by the square of how long its span is. So between a tower and the shore it runs almost straight.
    const sagOf = (long: number, top: number, end: number): number => {
      const main = mains[0];
      const sag = main
        ? (main.from.top + main.to.top) / 2 - highAt((main.from.along + main.to.along) / 2)
        : 0;
      const own = main ? sag * (long / (main.to.along - main.from.along)) ** 2 : 0.06 * long;
      return Math.min(own, 0.35 * Math.max(0, top - end));
    };
    const aside = (end: number, { along, top }: (typeof towers)[number]): Held[] => {
      const long = Math.abs(along - end);
      if (long < 1) return [];
      const foot = highAt(end) + (by === 'cables' ? 0.5 : bridge.deep);
      const low = (foot + top) / 2 - sagOf(long, top, foot);
      return [
        end < along
          ? { by, from: end, to: along, highs: [foot, low, top] }
          : { by, from: along, to: end, highs: [top, low, foot] },
      ];
    };
    return [...aside(begins, first), ...between, ...aside(stops, last)];
  };

  /** Stays reach from each tower half of the way to the next. Beside cables they only help, and reach half as far. */
  const stays = (): Held[] => {
    const helps = bridge.heldBy.includes('cables');
    const most = (helps ? 0.25 : 0.5) * (longest || 2 * ends);
    return towers.flatMap(({ along, top }, at) => {
      const [before, after] = [towers[at - 1]?.along, towers[at + 1]?.along];
      const back = before === undefined ? along - (begins ?? 0) : (along - before) / 2;
      const on = after === undefined ? (stops ?? ends) - along : (after - along) / 2;
      const deckHigh = highAt(along);
      const foot = helps ? top - 0.06 * (top - deckHigh) : deckHigh + LOWEST_STAY * (top - deckHigh);
      return [0 - Math.min(most, back), Math.min(most, on)].flatMap((far): Held[] => {
        const to = along + far;
        return Math.abs(far) < 1
          ? []
          : [{ by: 'stays', from: along, to, highs: [top, (top + foot) / 2, foot] }];
      });
    });
  };

  /** An arch goes from one shore through its highest point and down to the other. */
  const arches = (): Held[] => {
    return bridge.along.flatMap(({ arch }, at): Held[] => {
      const [from, to] = [places[at - 1], places[at + 1]];
      if (arch === undefined || from === undefined || to === undefined) return [];
      return [
        { by: 'arch', from, to, highs: [footAt(lying, deck, at - 1), arch, footAt(lying, deck, at + 1)] },
      ];
    });
  };

  return bridge.heldBy.flatMap((by) => {
    if (by === 'arch') return arches();
    return by === 'stays' ? stays() : spans(by);
  });
}

/** An arch springs from low on the shore: from a quarter of the way up to its deck. */
function footAt(lying: Lying, { bridge }: Deck, at: number): number {
  const { at: place, height } = bridge.along[at] as Bridge['along'][number];
  const ground = lying.heightAt(place);
  return ground + (height - ground) / 4;
}

function highOnDeck({ middle }: Deck, along: number): number {
  const next = Math.max(
    1,
    middle.findIndex((one) => one.along >= along),
  );
  const [from, to] = [middle[next - 1], middle[next]] as [Deck['middle'][number], Deck['middle'][number]];
  const share = (along - from.along) / (to.along - from.along);
  return from.high + share * (to.high - from.high);
}

/** Any whole number under this one times the other is still told to the last digit. */
const [PRIME, TIMES] = [2_147_483_647, 48_271];

/** A number from 0 to 255 that a bridge has by chance. It goes by its name alone. */
function chanceOf({ name }: Bridge): number {
  let mixed = 1 + name.length;
  for (const letter of name) mixed = (((mixed + (letter.codePointAt(0) as number)) % PRIME) * TIMES) % PRIME;
  return Math.floor(mixed / 4096) % 256;
}
