import type { Action, Goal } from '../../engine/act/actions.ts';
import type { Around, Shown } from '../../engine/act/notices.ts';
import { byId, fitted, write } from './by-id.ts';
import { stepAt } from './ruler.ts';
import { lengthInWords, withoutArticle } from './words.ts';

/** A destination elsewhere on the globe needs a flight to the thing. The rest keep the centre of the view. */
export function goalOf({ thing, width, isElsewhere }: Around): Goal {
  return isElsewhere ? { to: thing } : { width };
}

/** Keep the destinations in their authored order, from the widest view to the closest. */
export function makeSteps(act: (action: Action) => void): (shown: Shown) => void {
  const list = byId('steps-around');
  const subject = byId('scale-subject');
  let around: Shown['around'] = [];
  list.addEventListener('click', ({ target }) => {
    const step = target instanceof HTMLButtonElement && around[[...list.children].indexOf(target)];
    if (step) act({ fly: goalOf(step) });
  });

  return ({ around: next, view }) => {
    const here = stepAt(next, view.width);
    write(subject, here?.name ?? '');
    const buttons = fitted(list, next.length, () => {
      const button = document.createElement('button');
      button.type = 'button';
      return button;
    });
    for (const [at, button] of buttons.entries()) {
      const destination = next[at];
      if (!destination) continue;
      if (destination.name !== around[at]?.name) write(button, withoutArticle(destination.name));
      if (destination.width !== around[at]?.width) {
        const span = lengthInWords(destination.width);
        button.dataset.width = span;
        button.setAttribute('aria-description', span);
      }
      const pressed = String(destination === here);
      if (button.getAttribute('aria-pressed') !== pressed) button.setAttribute('aria-pressed', pressed);
    }
    around = next;
  };
}
