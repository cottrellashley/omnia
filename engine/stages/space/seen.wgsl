// Where whoever draws the points of a picture finds them. First come the members of swarms, and after them the bodies.

@group(0) @binding(0) var<uniform> eye: Eye;
@group(0) @binding(1) var<uniform> lens: Lens;
@group(0) @binding(2) var<storage, read> points: array<Point>;
// How many members come before those of each eighth of a cell.
@group(0) @binding(3) var<storage, read> before: array<u32>;
@group(0) @binding(4) var depths: texture_depth_2d;

override FIRST_BODY: u32;
const TOGETHER = 64;

fn point_of(one: u32) -> Point {
  if (one >= FIRST_BODY) { return points[one]; }
  // The last eighth that does not begin after it holds it.
  var low = 0u;
  var high = lens.eighths;
  while (high - low > 1) {
    let middle = (low + high) / 2;
    if (before[middle] <= one) { low = middle; } else { high = middle; }
  }
  return points[low * TOGETHER + one - before[low]];
}

// How far the core of a point reaches is one step here, and this is how many of them its radius takes.
fn radius_of(point: Point) -> f32 {
  return point.radius * min(eye.pixels.x, eye.pixels.y) / lens.core;
}

// A soft glow ends so many times further out than half of its light lies within.
const SOFT_REACH = 3.5;

// Which share of a soft glow is drawn in the small picture, by its radius in reaches of the core. Nothing in a wide one is
// sharp, and it covers a sixteenth of the pixels there.
fn in_small(radius: f32) -> f32 {
  return smoothstep(2.5, 5.0, radius);
}

// How a soft glow lies in the picture, in reaches of the core.
struct Softly {
  // From its middle along its longer side and along its shorter one, to where e has gone into its light half a time.
  long_way: vec2f,
  short_way: vec2f,
  // The share of its light that arrives in its very middle.
  middle: f32,
}

// None of its sides is drawn narrower than `least`.
fn softly(point: Point, least: f32) -> Softly {
  let lean = unpack2x16unorm(point.lean);
  let radius = radius_of(point);
  let turn = (lean.x - 0.5) * 6.283185307179586;
  let longer = lean.y * LONGER;
  let far = sqrt(least * least + radius * radius * longer * longer / 4);
  let near = sqrt(least * least + radius * radius / (4 * longer * longer));
  let way = vec2f(cos(turn), sin(turn));
  return Softly(far * way, near * vec2f(-way.y, way.x), 1 / (far * near));
}

// Which share of a point can be seen past all that has a surface.
fn left_of(point: Point) -> f32 {
  let middle = (point.at * vec2f(0.5, -0.5) + 0.5) * eye.pixels;
  let wide = radius_of(point) * lens.core;
  if (wide < 1 || (point.own != SOFT && point.lean > 0)) { return is_clear(middle, point.depth); }
  var sum = 0.0;
  for (var one = 0; one < 16; one += 1) {
    // They lie on a spiral, so that each stands for as much of the disc.
    let out = sqrt((f32(one) + 0.5) / 16) * wide;
    let turn = f32(one) * 2.399963;
    sum += is_clear(middle + out * vec2f(cos(turn), sin(turn)), point.depth);
  }
  return sum / 16;
}

fn is_clear(at: vec2f, depth: f32) -> f32 {
  // What lies beside the picture is not known to be hidden.
  if (any(at < vec2f(0)) || any(at >= eye.pixels)) { return 1; }
  return select(1.0, 0.0, textureLoad(depths, vec2u(at), 0) > depth);
}
