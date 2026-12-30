import type { Action, Goal } from '../../engine/act/actions.ts';
import type { Around, Shown } from '../../engine/act/notices.ts';
import { localEarth } from './ages.ts';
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

/* At close range, the next step should not suggest a town on another coast. */
export function stepsHere(around: readonly Around[], local: boolean): readonly Around[] {
  return local ? around.filter(({ isElsewhere, isOnGround }) => !isElsewhere || !isOnGround) : around;
}

export function makeSteps(act: (action: Action) => void): (shown: Shown) => void {
  const row = byId('steps-around');
  let around: Shown['around'] = [];
  let whole: number | undefined;
  /** The button of the step that the picture is at. */
  let current: HTMLElement | undefined;
  row.addEventListener('click', ({ target }) => {
    const at = [...row.children].findIndex((step) => target instanceof Node && step.contains(target));
    const step = around[at];
    if (step) act({ fly: whole === undefined ? goalOf(step) : { width: whole } });
  });

  /** Where the row is longer than its room, it goes along until that step stands in the middle. Else nothing moves. */
  const toCurrent = () => {
    if (!current) return;
    const { offsetLeft, offsetWidth } = current;
    row.scrollTo({ left: offsetLeft + offsetWidth / 2 - row.clientWidth / 2 });
  };
  /** Marks each name that is not wholly in the row. In a wide window no piece of a word stands beside other words then. */
  const markCut = () => {
    const fades = Number.parseFloat(getComputedStyle(row).paddingLeft);
    const [from, to] = [row.scrollLeft + fades, row.scrollLeft + row.clientWidth - fades];
    for (const { offsetLeft, offsetWidth, dataset } of row.children as Iterable<HTMLElement>) {
      const isCut = offsetLeft < from - 1 || offsetLeft + offsetWidth > to + 1;
      dataset.cut = String(isCut);
    }
  };
  row.addEventListener('scroll', markCut, { passive: true });
  const settle = () => {
    toCurrent();
    markCut();
  };
  new ResizeObserver(settle).observe(row);

  return (shown) => {
    const before = around;
    whole = shown.wholeRuler?.largest;
    const { time, view } = shown;
    around = stepsHere(shown.around, !!localEarth(time?.of, view.angles.ground, view.width));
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
