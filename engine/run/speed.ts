import { AT_REST, type Going } from '../brain/ahead.ts';
import type { Hand } from '../brain/hand.ts';
import type { Aim } from '../brain/pointer.ts';

/** So far back the speed of a view is looked for, in ms. A hand goes by steps, and some pictures lie between two of them. */
const LATELY = 150;

interface Step {
  readonly at: number;
  readonly zoom: number;
  readonly hand: Hand;
  /** What the zoom is for, where that is not the middle. */
  readonly aim?: Aim;
}

const NO_HAND: Hand = [0, 0];

/** How fast a person moves a view, by what they did a moment ago. It says what lies ahead if they go on like that. */
export class Speed {
  #steps: Step[] = [];

  /** A zoom from one width to another. */
  zoomed(at: number, from: number, to: number, aim?: Aim): void {
    this.#steps.push({ at, zoom: Math.log10(to / from), hand: NO_HAND, ...(aim && { aim }) });
  }

  turned(at: number, hand: Hand): void {
    this.#steps.push({ at, zoom: 0, hand });
  }

  /** The view went elsewhere at once, and that is no speed. */
  forget(): void {
    this.#steps = [];
  }

  now(at: number): Going {
    this.#steps = this.#steps.filter((step) => at - step.at < LATELY);
    if (this.#steps.length === 0) return AT_REST;
    const aSecond = (of: (step: Step) => number) => {
      return (1000 / LATELY) * this.#steps.reduce((sum, step) => sum + of(step), 0);
    };
    const { aim } = this.#steps.findLast(({ zoom }) => zoom !== 0) ?? {};
    return {
      zoom: aSecond(({ zoom }) => zoom),
      hand: [aSecond(({ hand }) => hand[0]), aSecond(({ hand }) => hand[1])],
      ...(aim && { aim }),
    };
  }
}
