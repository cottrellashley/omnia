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
  let much = max(0, come_out(stay, page));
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

// A tree that is so close that its leaves are drawn one by one. All its lengths are in widths.
struct CloseTree {
  middle: vec3f,
  half: f32,
  colour: vec3f,
  long: f32,
  // Which of the pictures of crowns it is, and in the ninth bit whether that is seen from behind.
  which: u32,
  // The thing that it stands on, and its number by chance.
  thing: u32,
  chance: u32,
  // How many of its leaves have come out, from 0 to 1.
  out: f32,
  // How much of the light of the lamps falls on the ground round its stem.
  lamps: f32,
}

// How much of that light reaches a leaf, which lies so high in its crown, from -1 to 1. The lamps of a street hang lower than
// most crowns reach, so those are lit from below and from the side.
fn from_below(high: f32) -> f32 {
  return mix(0.12, 0.95, smoothstep(0.55, -0.75, high));
}

// How many of the leaves of a crown are drawn by themselves, from 0 to 1, where it is so many pixels wide. The picture of a
// crown has 256 of them. So its leaves come out as it would begin to blur.
fn in_leaves(pixels: f32) -> f32 {
  return saturate((pixels - 280) / 140);
}

// The picture of a crown reaches further than the crown, to every side. `crowns.wgsl` has the same number.
const REACHES = 1.15;
// How many pictures there are of round crowns, and of those that run to a point. `leaves.wgsl` says what is in them.
const ROUND_PICTURES = 10u;
const POINTED_PICTURES = 2u;

// Which of the pictures shows a tree.
fn picture_of(tree: Tree) -> u32 {
  let chance = tree.chance >> 24;
  return select(chance % ROUND_PICTURES, ROUND_PICTURES + chance % POINTED_PICTURES, tree.sort == 1);
}

const BARK = vec3f(0.085, 0.068, 0.052);
const LEAF_GREEN = vec3f(0.072, 0.102, 0.034);
const NEEDLE_GREEN = vec3f(0.035, 0.062, 0.036);

// One tree is lighter than another, and one is a little warmer. Needles are darker than leaves.
fn colour_of(tree: Tree) -> vec3f {
  let warm = 0.22 * (share_of(tree.chance, 2) - 0.5);
  let green = select(LEAF_GREEN, NEEDLE_GREEN, tree.sort == 1);
  return green * mix(0.8, 1.25, share_of(tree.chance, 1)) * vec3f(1 + warm, 1, 1 - 0.6 * warm);
}
