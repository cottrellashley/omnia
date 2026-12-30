import type { Id } from '../../contract/names.ts';
import { isStill } from '../../contract/time/pace.ts';
import type { Action } from '../../engine/act/actions.ts';
import type { Shown } from '../../engine/act/notices.ts';
import { byId, write } from './by-id.ts';
import { spotIn } from './clicks.ts';
import { type Box, hitIn, type Room, type Side, type Spot, spotsOf } from './spots.ts';

/*
 * The names over the picture, the ring round what a click has picked, and the card beside it. The engine draws none of
 * them. It tells where each thing is, with every picture.
 */

export interface Names {
  shown(shown: Shown): void;
  /** What a hand on the picture hits, by where it is on the page. */
  hitAt(x: number, y: number): Id | undefined;
  /** Where in the picture that is. */
  spotAt(x: number, y: number): readonly [right: number, up: number];
  /** A hand that only points at something is told what it would hit. */
  pointAt(x: number, y: number): void;
}

/** How far the ring stands from the disc of a thing, and how small it is at the least, in pixels. */
const [ROUND, LEAST] = [6, 15];
/** How far the card stands from the ring. */
const APART = 14;

export function makeNames(place: HTMLElement, act: (action: Action) => void): Names {
  const [layer, ring, card, called, fly] = [
    byId('names'),
    byId('ring'),
    byId('card'),
    byId('card-name'),
    byId('fly'),
  ];
  const measure = measureIn(layer);
  const labels = new Map<Id, HTMLElement>();
  let spots: readonly Spot[] = [];
  /** The names that stand in the picture, each with the side of its mark that it stands on. */
  let stood: ReadonlyMap<Id, Side> = new Map();
  let picked: Id | undefined;
  /** The picture on the page. It is measured anew where that or something over it changes, and not with each picture. */
  let room = roomIn(place);
  let sizeOfCard: readonly [across: number, down: number] = [0, 0];
  /** Where the card stands, and the thing that it is about. Other names keep away from it. */
  let boxOfCard: Box | undefined;
  let cardOf: Id | undefined;
  /** Whether the card stands where its thing was once, and not where that is now. */
  let isBehind = false;
  const measureRoom = () => {
    const { across, down } = room;
    room = roomIn(place);
    // In a window of another size the card has to find a new place.
    if (room.across !== across || room.down !== down) cardOf = undefined;
  };
  const sizes = new ResizeObserver(measureRoom);
  // A free tile can cover a label without changing its own size.
  const tile = document.getElementById('pages');
  if (tile) {
    new MutationObserver(() => {
      if (!tile.hasAttribute('data-dragging')) measureRoom();
    }).observe(tile, { attributes: true, attributeFilter: ['style', 'data-dragging'] });
  }
  for (const measured of [place, ...allOver()]) sizes.observe(measured);
  fly.addEventListener('click', () => {
    if (picked !== undefined) act({ fly: { to: picked } });
    place.focus();
  });
  byId('let-go').addEventListener('click', () => {
    act({ pick: 'nothing' });
    place.focus();
  });

  // A dock on the left or top moves the picture even when its size stays the same.
  function local(x: number, y: number): [number, number] {
    const { left, top } = place.getBoundingClientRect();
    return [x - left, y - top];
  }

  return {
    shown({ names, view, pace }) {
      picked = view.picked;
      const taken = boxOfCard ? [...room.taken, boxOfCard] : room.taken;
      spots = spotsOf(names, { ...room, taken, onCard: picked, runs: !isStill(pace) }, measure, stood);
      const before = stood;
      stood = new Map(spots.flatMap(({ thing, side }) => (side ? [[thing, side]] : [])));
      const gone = new Set(labels.keys());
      for (const spot of spots) {
        if (!spot.label) continue;
        gone.delete(spot.thing);
        // No name jumps to the other side of its mark. It comes softly there, as a new one does.
        if (before.get(spot.thing) !== spot.side) letGo(spot.thing);
        writeAt(spot.label, spot);
      }
      for (const thing of gone) letGo(thing);
      const spot = spots.find(({ thing }) => thing === picked);
      const isRinged = ringRound(spot);
      // While time runs, a planet can go round faster than any hand. So the card waits where it stands until time rests.
      const waits = picked !== undefined && cardOf === picked && !isStill(pace);
      if (!waits) {
        if (isBehind && cardOf === picked) glideBack();
        cardBeside(isRinged ? spot : undefined);
      }
      isBehind = waits;
    },
    hitAt: (x, y) => hitIn(spots, room, ...local(x, y))?.thing,
    spotAt: (x, y) => spotIn(room, ...local(x, y)),
    pointAt(x, y) {
      const thing = hitIn(spots, room, ...local(x, y))?.thing;
      place.classList.toggle('over', thing !== undefined);
      for (const [id, label] of labels) label.classList.toggle('hit', id === thing);
    },
  };

  function writeAt({ left, top }: Box, { thing, name, strength }: Spot): void {
    const label = labels.get(thing) ?? document.createElement('span');
    if (!labels.has(thing)) {
      labels.set(thing, label);
      layer.append(label);
    }
    write(label, name);
    label.style.transform = `translate(${left.toFixed(2)}px, ${top.toFixed(2)}px)`;
    label.style.opacity = strength.toFixed(3);
  }

  function letGo(thing: Id): void {
    labels.get(thing)?.remove();
    labels.delete(thing);
  }

  /** The ring goes with the thing for as long as the picture shows it. */
  function ringRound(spot: Spot | undefined): boolean {
    const isShown =
      spot !== undefined && radiusOf(spot) < Math.hypot(room.across, room.down) / 2 && isOn(spot, room);
    ring.hidden = !isShown;
    if (!isShown) return false;
    const radius = radiusOf(spot);
    ring.style.transform = `translate(${(spot.x - radius).toFixed(2)}px, ${(spot.y - radius).toFixed(2)}px)`;
    ring.style.width = `${(2 * radius).toFixed(2)}px`;
    ring.style.height = ring.style.width;
    return true;
  }

  /** The card goes to its thing gently, and not in one jump. */
  function glideBack(): void {
    card.classList.add('glides');
    setTimeout(() => card.classList.remove('glides'), 400);
  }

  /** The card stands beside the ring, on the side where there is room. */
  function cardBeside(spot: Spot | undefined): void {
    cardOf = spot?.thing;
    if (!spot) {
      card.hidden = true;
      boxOfCard = undefined;
      return;
    }
    const { across, down } = room;
    const { x, y, name } = spot;
    const radius = radiusOf(spot);
    if (card.hidden || called.textContent !== name) {
      card.hidden = false;
      write(called, name);
      sizeOfCard = [card.offsetWidth, card.offsetHeight];
    }
    const [wide, high] = sizeOfCard;
    const right = x + radius + APART;
    const left = right + wide + 8 <= across ? right : Math.max(8, x - radius - APART - wide);
    const top = Math.min(Math.max(8, y - high / 2), down - high - 8);
    card.style.transform = `translate(${left.toFixed(2)}px, ${top.toFixed(2)}px)`;
    boxOfCard = { left, top, across: wide, down: high };
  }
}

/** How far the ring round something reaches. */
function radiusOf({ radius }: Spot): number {
  return Math.max(LEAST, radius + ROUND);
}

function isOn({ x, y, radius }: Spot, { across, down }: Room): boolean {
  return x + radius > 0 && y + radius > 0 && x - radius < across && y - radius < down;
}

/** What lies over the picture for good. No name stands on it. */
function allOver(): readonly Element[] {
  return [...document.querySelectorAll('[data-over-picture]')];
}

/** How much room the picture has, and what lies over it. */
function roomIn(place: HTMLElement): Room {
  const rect = place.getBoundingClientRect();
  const taken = allOver().map((over): Box => {
    const { left, top, width, height } = over.getBoundingClientRect();
    return { left: left - rect.left, top: top - rect.top, across: width, down: height };
  });
  return { across: place.clientWidth, down: place.clientHeight, taken };
}

/** How much room a name takes in the letters of a layer. Each is measured once, and the page is not laid out for it. */
function measureIn(layer: HTMLElement): (name: string) => readonly [across: number, down: number] {
  const known = new Map<string, readonly [number, number]>();
  const pen = document.createElement('canvas').getContext('2d');
  const { font, letterSpacing, lineHeight } = getComputedStyle(layer);
  if (pen) {
    pen.font = font;
    pen.letterSpacing = letterSpacing;
  }
  const down = Number.parseFloat(lineHeight) || 16;
  return (name) => {
    const found = known.get(name);
    if (found) return found;
    const size = [Math.ceil(pen?.measureText(name).width ?? 8 * name.length), down] as const;
    known.set(name, size);
    return size;
  };
}
