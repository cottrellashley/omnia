import type { Action } from '../../engine/act/actions.ts';
import type { Shown } from '../../engine/act/notices.ts';
import { byId, fitted, write } from './by-id.ts';
import { stepAt } from './ruler.ts';

/*
 * The steps at the head of the page: everything that lies round the thing in the picture, from the whole universe down to
 * that thing itself. A click on one flies out or in until it fills the picture.
 */

export function makeSteps(act: (action: Action) => void): (shown: Shown) => void {
  const row = byId('steps-around');
  let around: Shown['around'] = [];
  row.addEventListener('click', ({ target }) => {
    const at = [...row.children].findIndex((step) => target instanceof Node && step.contains(target));
    const step = around[at];
    if (step) act({ fly: { width: step.width } });
  });
  return (shown) => {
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
  };
}
