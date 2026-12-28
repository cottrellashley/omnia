// How a tree stands, for whoever draws it or its shadow. It needs `LIVES` and `CROWDS`.

struct Grown {
  // Where its stem comes out of the ground, and where the middle of its crown is, in widths from the middle of the picture.
  foot: vec3f,
  middle: vec3f,
  // Half as wide as its crown is, and half as high, in metres.
  half: f32,
  half_high: f32,
}

// A tree comes out of the ground as large things do, and grows to its size as the view goes nearer.
fn grown_of(tree: Tree, stay: Stay, page: StaysPage) -> Grown {
  let standing = placed(stay, page);
  let much = come_out(stay, page);
  let half = much * tree.wide / 2;
  let high = much * tree.high;
  // A crown takes up two thirds of a tree. One that is high and slender has a long crown, and no ball on a pole.
  let half_high = clamp(high / 3, 0.85 * half, 2 * half);
  let up = max(high - half_high, 0.72 * half);
  let foot = from_stay(standing, tree.at, page);
  return Grown(foot, foot + standing.axes[2] * (up * page.metre), half, half_high);
}

// How much longer than wide a crown is, to whoever sees it aslant. `down` is how much of the way goes down, from 0 to 1.
fn stretched(grown: Grown, down: f32) -> f32 {
  let long = grown.half_high / max(grown.half, 0.001);
  return sqrt(long * long * (1 - down * down) + down * down);
}

// The picture of a crown reaches further than the crown, to every side. `crowns.wgsl` has the same number.
const REACHES = 1.15;
// How many pictures there are of round crowns, and of those that run to a point.
const ROUND_ONES = 10u;
const POINTED_ONES = 2u;

// Which of the pictures shows a tree.
fn picture_of(tree: Tree) -> u32 {
  let chance = tree.chance >> 24;
  return select(chance % ROUND_ONES, ROUND_ONES + chance % POINTED_ONES, tree.sort == 1);
}
