import type { Ages, Dated, Moment } from './ages.ts';
import { byId, write } from './by-id.ts';
import { whenInWords } from './words.ts';

/** Read the same non-linear scale as a seek. Pointing alone never asks the engine to go there. */
export function previewDates(line: HTMLElement, names: HTMLElement) {
  const label = byId('preview-date');
  let scale: { ages: Ages; dated: Dated; offered: readonly Moment[] } | undefined;
  let frame: number | undefined;
  let x = 0;
  const hide = () => {
    if (frame !== undefined) cancelAnimationFrame(frame);
    frame = undefined;
    label.hidden = true;
  };
  const draw = (moment?: Moment) => {
    frame = undefined;
    if (!scale) return;
    const { ages, dated } = scale;
    const { left, width } = line.getBoundingClientRect();
    if (!width) return;
    const position = moment ? width * moment.share : Math.min(width, Math.max(0, x - left));
    const date = moment?.date ?? ages.dateAt(position / width);
    write(label, whenInWords(date, dated.release, dated.calendar));
    label.style.left = `${position}px`;
    label.style.setProperty('--before', `${position}px`);
    label.style.setProperty('--after', `${width - position}px`);
    label.hidden = false;
  };
  const show = (event: PointerEvent) => {
    if (!event.isPrimary || (event.pointerType === 'touch' && !event.buttons)) return;
    x = event.clientX;
    frame ??= requestAnimationFrame(() => draw());
  };
  line.addEventListener('pointermove', show);
  line.addEventListener('pointerdown', show);
  for (const end of ['pointerleave', 'pointercancel', 'lostpointercapture', 'keydown']) {
    line.addEventListener(end, hide);
  }
  // A named event can span many years. Its button always visits its authored date.
  const describe = ({ target }: Event) => {
    const moment = scale?.offered[[...names.children].indexOf(target as Element)];
    if (moment) {
      hide();
      draw(moment);
    }
  };
  names.addEventListener('pointerover', describe);
  names.addEventListener('focusin', describe);
  for (const end of ['pointerout', 'focusout', 'click']) names.addEventListener(end, hide);
  return (ages: Ages, dated: Dated, offered: readonly Moment[]) => {
    // Opening the Time tile changes the width from zero. The pointer can arrive
    // before the first resize notification, while the scale is still settling.
    const pointing = (frame !== undefined || !label.hidden) && line.matches(':hover');
    hide();
    scale = { ages, dated, offered };
    if (pointing) frame = requestAnimationFrame(() => draw());
  };
}
