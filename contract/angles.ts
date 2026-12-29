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

/**
 * The angle from 0 up to 360 degrees whose sine and cosine are to each other as these two are, however large both are.
 * It is closed in on by halving a half turn, as `Math.atan2` too only has to come close to the true answer.
 */
export function angleOf(sine: number, cosine: number): number {
  let [from, to] = sine < 0 ? [180, 360] : [0, 180];
  for (let halvings = 0; halvings < 64; halvings += 1) {
    const middle = (from + to) / 2;
    const [up, along] = sineAndCosine(middle);
    if (sine * along >= cosine * up) from = middle;
    else to = middle;
  }
  return from;
}

/**
 * The angle in degrees that has a tangent, for one from -1 to 1. It is far quicker than `angleOf`, and as true as a globe
 * needs: no place on one the size of the Earth comes out more than a thousandth of a millimetre off.
 */
export function angleOfTangent(tangent: number): number {
  // Half of an angle has less than half of its tangent, and for a small one a few pieces of the sum will do.
  const half = tangent / (1 + Math.sqrt(1 + tangent * tangent));
  const quarter = half / (1 + Math.sqrt(1 + half * half));
  const square = quarter * quarter;
  let sum = 1 / 17;
  for (let piece = 15; piece > 0; piece -= 2) sum = 1 / piece - square * sum;
  return (4 * quarter * sum) / RADIANS_A_DEGREE;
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
