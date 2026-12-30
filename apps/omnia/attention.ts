import { into } from '../../contract/axes.ts';
import type { Pair } from '../../contract/places.ts';
import { pairOf } from '../../contract/plane.ts';
import type { Shown, Surface } from '../../engine/act/notices.ts';
import { type Subject, subjectOf } from './pages/subject.ts';

interface Pointer {
  /** Right and up from the middle, both in lengths of the short side of the picture. */
  readonly spot: readonly [right: number, up: number];
  /** The mark or label under the pointer, from the names laid out on this picture. */
  readonly hit?: string | undefined;
}

export interface Attention {
  readonly view: Subject;
  readonly picked?: Subject;
  readonly pointed?: Subject;
  readonly centre?: Pair;
  readonly point?: Pair;
  readonly body?: string;
}

/** Undo the projection used by engine/act/geography. Only the nearer crossing faces the eye. */
function onGlobe({ at, axes, radius, perspective }: Surface, [right, up]: Pointer['spot']): Pair | undefined {
  if (!(radius > 0)) return;
  // Start at the depth of the globe's centre. Each unit nearer the eye takes the
  // ray (-dx, -dy, 1) from here, including in a parallel view.
  const scale = 1 - perspective * at[2];
  const x = right * scale - at[0];
  const y = up * scale - at[1];
  const dx = right * perspective;
  const dy = up * perspective;
  const square = 1 + dx * dx + dy * dy;
  const along = x * dx + y * dy;
  const discriminant = along * along + square * (radius * radius - x * x - y * y);
  if (discriminant < 0) return;
  const z = (along + Math.sqrt(discriminant)) / square;
  if (!(scale > perspective * z)) return;
  return pairOf(into(axes, [x - dx * z, y - dy * z, z]));
}

function named(shown: Shown, id: string | undefined, pick: boolean): Subject | undefined {
  if (!id || (shown.chosen.state !== 'there' && shown.view.chosen === id)) return;
  const step = shown.around.find(({ thing }) => thing === id);
  // A pick can survive the loss of its label. A hit needs a name in this very picture.
  const label = shown.names.find(({ thing }) => thing === id) ?? (pick ? step : undefined);
  if (!label) return;
  return { id, name: label.name, kind: step?.isOnGround ? 'place' : 'thing' };
}

/** On close terrain the pin can still give the middle. An old angle kept for
 * the journey back, or an angle relative to a moving plate, cannot. */
function fixedGround({ view, chosen, around, settled }: Shown): Pair | undefined {
  const { pin, angles } = view;
  if (
    !angles.ground ||
    pin.follows !== 'place' ||
    pin.rides ||
    angles.sample ||
    view.away ||
    settled === 'not here yet' ||
    chosen.state !== 'there'
  )
    return;
  const step = around.find(({ thing }) => thing === view.chosen);
  if (step && (step.isOnGround || step.isElsewhere || view.width > step.width)) return;
  return angles.ground;
}

/** A pick and a passing pointer each have their own subject. Neither changes what fills the view. */
export function attentionOf(shown: Shown, pointer?: Pointer): Attention {
  const { surface } = shown;
  const { picked: id, ...view } = shown.view;
  const picked = named(shown, id, true);
  const pointed = named(shown, pointer?.hit, false);
  const centre = surface ? onGlobe(surface, [0, 0]) : fixedGround(shown);
  // A different body can pass in front. Its name must never acquire coordinates on the globe behind it.
  const ground = !pointed || pointed.id === surface?.thing || pointed.kind === 'place';
  const point = ground && surface && pointer ? onGlobe(surface, pointer.spot) : undefined;
  const body = surface?.thing ?? (centre && view.chosen);
  return {
    view: subjectOf({ ...shown, view }),
    ...(picked && { picked }),
    ...(pointed && { pointed }),
    ...(centre && { centre }),
    ...(point && { point }),
    ...(body && { body }),
  };
}

/** The map takes longitude first. People usually read latitude first. */
export function coordinates([longitude, latitude]: Pair): string {
  const degrees = (value: number, positive: string, negative: string) => {
    const magnitude = Math.abs(value).toFixed(2);
    const side = value < 0 && magnitude !== '0.00' ? negative : positive;
    return `${magnitude}° ${side}`;
  };
  return `${degrees(latitude, 'N', 'S')}, ${degrees(longitude, 'E', 'W')}`;
}
