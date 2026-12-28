/** What somebody meant who wrote a word that is not known: the one that differs in its capitals or in one letter. */
export function nearest(word: string, known: readonly string[]): string | undefined {
  const small = word.toLowerCase();
  const others = known.filter((other) => other !== word);
  // A slip in a word of two or three letters makes another word more often than not.
  const isLong = small.length > 3;
  return (
    others.find((other) => other.toLowerCase() === small) ??
    others.find((other) => isLong && other.length > 3 && isOneSlipFrom(small, other.toLowerCase()))
  );
}

/** Words that end a message where a known word lies near, and nothing where none does. */
export function perhaps(word: unknown, known: readonly string[]): string {
  const meant = typeof word === 'string' ? nearest(word, known) : undefined;
  return meant === undefined ? '' : ` Did you mean "${meant}"?`;
}

/** Whether one letter too many, too few or wrong, or two that changed places, make one word into the other. */
function isOneSlipFrom(one: string, other: string): boolean {
  if (Math.abs(one.length - other.length) > 1) return false;
  let at = 0;
  while (at < one.length && one[at] === other[at]) at += 1;
  const [left, right] = [one.slice(at), other.slice(at)];
  // Two names that differ in a digit are two of a row, such as the houses of a street.
  if (/^\d/.test(left) || /^\d/.test(right)) return false;
  if (left.slice(1) === right || left === right.slice(1) || left.slice(1) === right.slice(1)) return true;
  return left[0] === right[1] && left[1] === right[0] && left.slice(2) === right.slice(2);
}
