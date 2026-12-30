import type { Action, Goal } from '../../engine/act/actions.ts';
import type { Around, Shown } from '../../engine/act/notices.ts';
import { byId, fitted, write } from './by-id.ts';
import { stepAt } from './ruler.ts';
import { withoutArticle } from './words.ts';

/*
 * The steps at the head of the page: everything that lies round the thing in the picture, from the whole universe down to
 * that thing itself, and on into what a zoom in leads to. A click on one flies out or in until it fills the picture.
 *
 * They stand side by side in one row, so their names go without an article.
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

  /** Marks each name that is not wholly in the row. In a wide window no piece of a word stands beside other words then. */
  const markCut = () => {
    const fades = Number.parseFloat(getComputedStyle(row).paddingLeft);
    const bounds = row.getBoundingClientRect();
    for (const step of row.children as Iterable<HTMLElement>) {
      const { left, right } = step.getBoundingClientRect();
      const cut = String(left < bounds.left + fades - 1 || right > bounds.right - fades + 1);
      if (step.dataset.cut !== cut) step.dataset.cut = cut;
    }
  };
  row.addEventListener('scroll', markCut, { passive: true });
  // While someone tabs through the row, keep their place even if the picture moves.
  // A pointer can still select a visible step without moving it on the way down.
  const settle = () => {
    const focused = row.querySelector<HTMLButtonElement>('button:focus-visible');
    const step = focused ?? current;
    if (focused) {
      markCut();
      if (focused.dataset.cut === 'false') return;
    }
    if (step) {
      row.scrollTo({
        left: step.offsetLeft + (step.offsetWidth - row.clientWidth) / 2,
        behavior: focused ? 'instant' : 'auto',
      });
    }
    markCut();
  };
  row.addEventListener('focusin', ({ target }) => {
    if (target instanceof HTMLButtonElement && target.matches(':focus-visible')) settle();
  });
  new ResizeObserver(settle).observe(row);

  return (shown) => {
    const before = around;
    ({ around } = shown);
    const here = stepAt(around, shown.view.width);
    const buttons = fitted(row, around.length, () => {
      const made = document.createElement('button');
      made.type = 'button';
      return made;
    });
    for (const [at, button] of buttons.entries()) {
      write(button, withoutArticle(around[at]?.name ?? ''));
      const isHere = String(around[at] === here);
      if (button.getAttribute('aria-pressed') !== isHere) button.setAttribute('aria-pressed', isHere);
    }
    const next = here && buttons[around.indexOf(here)];
    const isAsBefore =
      before.length === around.length && before.every(({ name }, at) => name === around[at]?.name);
    if (next === current && isAsBefore) return;
    current = next;
    settle();
  };
}
