import type { Pair } from '../../contract/places.ts';
import { TILT } from '../../contract/tilt.ts';
import type { StaysInView } from '../../engine/act/engine.ts';
import {
  appears,
  type Building,
  type Camera,
  ease,
  type Journey,
  nearCentre,
  type Point,
  pick,
  project,
  type Target,
} from './ground.ts';

const fixed = TILT * (Math.PI / 180);
const ray = (tilt: number): Camera => ({ width: 1, aspect: 1, at: [0, 0, 0], tilt });

/** The ray finds the surface again. Its height keeps the point even without a page. */
interface Anchor {
  key: string;
  u: number;
  v: number;
  tilt: number;
  at?: Point;
}

interface Frame {
  plans: readonly Pick<StaysInView, 'page' | 'reached' | 'least'>[];
  held: ReadonlyMap<string, readonly Building[]>;
  settled: boolean;
  camera: Camera;
  local: boolean;
}

function readAnchor(params: URLSearchParams, radius: number): Anchor | undefined {
  const key = params.get('building');
  if (!key || !params.has('u') || !params.has('v')) return;
  const u = Number(params.get('u')),
    v = Number(params.get('v'));
  const tilt = Number(params.get('rayTilt') ?? fixed);
  if (![u, v, tilt].every(Number.isFinite) || tilt < 0 || tilt > fixed || Math.hypot(u, v) > radius) return;
  // An older link has no height. It must wait for its own row to find the point.
  if (!params.has('h')) return { key, u, v, tilt };
  const h = Number(params.get('h'));
  const at: Point = [u, (v - h * Math.sin(tilt)) / Math.cos(tilt), h];
  return Math.hypot(...at) <= radius ? { key, u, v, tilt, at } : undefined;
}

/** A click or link is a choice. A nearby roof found on the way in is only a convenience. */
export function journeyFocus(params: URLSearchParams, route: Pick<Journey, 'radius' | 'surfaces'>) {
  let anchor = readAnchor(params, route.radius);
  let manual = !!anchor;
  // Retain only the hit, never a reference to the page or its geometry.
  let hit: Target | undefined;

  function release() {
    anchor = undefined;
    hit = undefined;
    manual = false;
  }

  function choose(target: Target, tilt: number, explicit = true) {
    const [u, v] = project(target.at, ray(tilt));
    anchor = { key: target.key, u, v, tilt, at: target.at };
    hit = target;
    manual = explicit;
  }

  function centre(width: number, pan: Pair): Point | undefined {
    if (!anchor?.at || width >= 330) return;
    const t = ease(330, 70, width);
    const [x, y, z] = anchor.at;
    return [pan[0] * (1 - t) + x * t, pan[1] * (1 - t) + y * t, z * t];
  }

  function show({ plans, held, settled, camera, local }: Frame) {
    if (!manual && camera.width >= 360) release();
    const visible: Building[] = [];
    let pending = !settled;
    let owner: Building | undefined;
    let outsideDates = false,
      tooSmall = false;
    // The worker can finish before the trial's separate copy of the forms arrives.
    for (const plan of plans) {
      const rows = held.get(plan.page);
      if (!rows) {
        pending = true;
        continue;
      }
      for (const b of rows) {
        const eligible = appears(b, plan);
        if (eligible) visible.push(b);
        if (!anchor || (b.key !== anchor.key && b.slot !== anchor.key)) continue;
        if (eligible) owner = b;
        else if (appears(b, { reached: plan.reached, least: 0 })) tooSmall = true;
        else outsideDates = true;
      }
    }
    let focus: Target | undefined;
    const distant = !local || camera.width >= 2100;
    if (anchor && owner && !distant) {
      const { key, u, v, tilt } = anchor;
      if (hit?.slot !== owner.slot) {
        hit = pick([owner], ray(tilt), u, v);
        if (hit && (!anchor.at || hit.key !== key)) anchor = { key: hit.key, u, v, tilt, at: hit.at };
      }
      focus = hit;
    } else if (!anchor && local && camera.width < 350 && visible.length) {
      focus = nearCentre(visible, { ...camera, tilt: fixed });
      if (focus) choose(focus, fixed, false);
    }
    // Only a matching row outside its dates can establish absence. Even a
    // settled plan may omit the building, or have no face under the saved ray.
    function status() {
      if (distant) return 'distant';
      if (focus) return 'active';
      if (pending && (anchor || !visible.length)) return 'pending';
      if (!anchor) return 'none';
      if (!owner && tooSmall) return 'distant';
      if (!owner && outsideDates) return 'absent';
      return 'unknown';
    }
    return {
      visible,
      focus,
      status: status(),
      material: focus ? route.surfaces[focus.surface] : undefined,
    };
  }

  function save(state: URLSearchParams, width: number) {
    if (!anchor || (!manual && width >= 330)) return;
    state.set('building', anchor.key);
    state.set('u', String(anchor.u));
    state.set('v', String(anchor.v));
    if (anchor.at) state.set('h', String(anchor.at[2]));
    if (anchor.tilt !== fixed) state.set('rayTilt', String(anchor.tilt));
  }

  return { choose, release, centre, show, save, pinned: () => manual };
}
