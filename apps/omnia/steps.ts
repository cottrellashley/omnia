import type { Action, Goal } from '../../engine/act/actions.ts';
import type { Around, Shown } from '../../engine/act/notices.ts';
import { byId, fitted, write } from './by-id.ts';
import { stepAt } from './ruler.ts';

/*
 * The steps at the head of the page: everything that lies round the thing in the picture, from the whole universe down to
 * that thing itself, and on into what a zoom in leads to. A click on one flies out or in until it fills the picture.
 */

/** Where a click on a step flies. What lies elsewhere on the globe is not under the middle, so the eye has to go there. */
export function goalOf({ thing, width, isElsewhere }: Around): Goal {
  return isElsewhere ? { to: thing } : { width };
}

export function makeSteps(act: (action: Action) => void): (shown: Shown) => void {
  const row = byId('steps-around');
  let around: Shown['around'] = [];
  /** The button of the step that the picture is at. */
  let current: HTMLElement | undefined;
  row.addEventListener('click', ({ target }) => {
    const at = [...row.children].findIndex((step) => target instanceof Node && step.contains(target));
    const step = around[at];
    if (step) act({ fly: goalOf(step) });
  });

  /** Where the row is longer than its room, it goes along until that step stands in the middle. Else nothing moves. */
  const toCurrent = () => {
    if (!current) return;
    const { offsetLeft, offsetWidth } = current;
    row.scrollTo({ left: offsetLeft + offsetWidth / 2 - row.clientWidth / 2 });
  };
  new ResizeObserver(toCurrent).observe(row);

  return (shown) => {
    const count = around.length;
    ({ around } = shown);
    const here = stepAt(around, shown.view.width);
    const buttons = fitted(row, around.length, () => {
      const made = document.createElement('button');
      made.type = 'button';
      return made;
    });
    for (const [at, button] of buttons.entries()) {
      write(button, around[at]?.name ?? '');
      const isHere = String(around[at] === here);
      if (button.getAttribute('aria-pressed') !== isHere) button.setAttribute('aria-pressed', isHere);
    }
    const next = here && buttons[around.indexOf(here)];
    if (next === current && count === around.length) return;
    current = next;
    toCurrent();
  };
}
