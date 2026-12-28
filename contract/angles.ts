/*
 * Sines and their kin that come out the same on every machine.
 *
 * `Math.sin` and `Math.tan` only have to come close to the true answer, and two versions of one browser differ in the
 * last bit of a few in a hundred. A page is named by the hash of what it holds, so one such bit would give it another
 * name. Every machine rounds a sum, a product and a quotient alike, and nothing else is used here.
 */

const EIGHTH = 45;
const RADIANS_A_DEGREE = Math.PI / 180;

/** The sine and the cosine of an angle in degrees. At every quarter of a turn they are exactly 0, 1 or -1. */
export function sineAndCosine(degrees: number): readonly [sine: number, cosine: number] {
  const quarters = Math.round(degrees / (2 * EIGHTH));
  const [sine, cosine] = withinAnEighth((degrees - quarters * 2 * EIGHTH) * RADIANS_A_DEGREE);
  switch (((quarters % 4) + 4) % 4) {
    case 0:
      return [sine, cosine];
    case 1:
      return [cosine, 0 - sine];
    case 2:
      return [0 - sine, 0 - cosine];
    default:
      return [0 - cosine, sine];
  }
}

/** The tangent of an angle in degrees. At an eighth of a turn it is exactly 1 or -1. */
export function tangent(degrees: number): number {
  if (Math.abs(degrees) === EIGHTH) return Math.sign(degrees);
  const [sine, cosine] = sineAndCosine(degrees);
  return sine / cosine;
}

/** Both are sums that never end. For up to an eighth of a turn, ten pieces give all that a number can hold. */
function withinAnEighth(radians: number): [sine: number, cosine: number] {
  const square = radians * radians;
  let [sine, cosine] = [1, 1];
  for (let piece = 18; piece > 0; piece -= 2) {
    sine = 1 - (square / (piece * (piece + 1))) * sine;
    cosine = 1 - (square / (piece * (piece - 1))) * cosine;
  }
  return [radians * sine, cosine];
}
