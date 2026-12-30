import type { Pair } from '../../contract/places.ts';
import { project } from '../../engine/act/geography.ts';
import type { Shown } from '../../engine/act/notices.ts';
import { type Attention, attentionOf } from './attention.ts';
import { byId } from './by-id.ts';
import type { Names } from './names.ts';

export interface Look extends Attention {
  readonly marked?: Pair;
}

/** Turn a pointer into a question about this frame. A click keeps a surface sample until
 * the next journey. Neither the cursor nor the experiment writes to the camera. */
export function followLook(place: HTMLElement, names: Names, show: (notice: Shown, look: Look) => void) {
  const marker = byId('sample');
  let frame: Shown | undefined;
  let cursor: readonly [number, number] | undefined;
  let mark: { point: Pair; body: string; hit: string | undefined } | undefined;
  function at(notice: Shown, x: number, y: number) {
    const hit = names.hitAt(x, y);
    // A city label sits beside its mark. Sample the mark, not the type.
    const named =
      hit && hit !== notice.surface?.thing ? notice.names.find((name) => name.thing === hit) : undefined;
    return { hit, spot: named?.at ?? names.spotAt(x, y) };
  }
  function refresh() {
    if (!frame) return;
    const state = attentionOf(frame, cursor ? at(frame, ...cursor) : undefined);
    if (mark && mark.body !== state.body) mark = undefined;
    const pixel =
      mark && !mark.hit
        ? project(frame, mark.body, mark.point, place.clientWidth, place.clientHeight)
        : undefined;
    marker.hidden = !pixel;
    if (pixel) marker.style.transform = `translate(${pixel.x}px,${pixel.y}px)`;
    show(frame, mark ? { ...state, marked: mark.point } : state);
  }
  function away() {
    if (!cursor) return;
    cursor = undefined;
    names.pointAt(-Infinity, -Infinity);
    refresh();
  }
  for (const event of ['pointerdown', 'pointerleave', 'pointercancel']) place.addEventListener(event, away);
  addEventListener('blur', away);
  return {
    shown(notice: Shown) {
      if (
        mark &&
        frame &&
        (frame.view.chosen !== notice.view.chosen ||
          frame.view.width !== notice.view.width ||
          (frame.view.picked === mark.hit && notice.view.picked !== mark.hit))
      )
        mark = undefined;
      frame = notice;
      refresh();
    },
    pointAt(x: number, y: number) {
      names.pointAt(x, y);
      cursor = [x, y];
      refresh();
    },
    click(x: number, y: number) {
      if (!frame) return;
      const pointer = at(frame, x, y);
      const { point, body } = attentionOf(frame, pointer);
      const sample = point && body === pointer.hit && frame.view.chosen === body;
      mark = point && body ? { point, body, hit: sample ? undefined : pointer.hit } : undefined;
      cursor = undefined;
      refresh();
      return !!sample;
    },
    release() {
      if (!mark) return;
      mark = undefined;
      refresh();
    },
  };
}
