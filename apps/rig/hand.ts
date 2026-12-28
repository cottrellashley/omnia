import { toShared } from './clock.ts';

/*
 * Makes up inputs, as a person's hand would send them. It has a thread of its own, because a person does not wait for
 * the page either. The inputs come unevenly, so that they fall anywhere in a picture.
 */

let sent = 0;
input();

function input(): void {
  postMessage(toShared(performance.now()));
  sent += 1;
  setTimeout(input, 60 + ((37 * sent) % 83));
}
