/** So many pictures later, what none of them needed is given back. At 60 pictures a second that is two seconds. */
const A_WHILE = 120;

/**
 * Says at each picture whether something is to be on the chip: from the first picture that needs it until a while after
 * the last. It is not given back at once, because a view that goes to and fro at the edge of a ground would then have it
 * made anew each time.
 */
export function keptWhileNeeded(): (isNeeded: boolean) => boolean {
  let without = A_WHILE;
  return (isNeeded) => {
    without = isNeeded ? 0 : without + 1;
    return without <= A_WHILE;
  };
}
