// The three pictures of what covers the ground, pixel by pixel. Everything that lies there is laid flat into them, one thing
// over the other. `cover.wgsl` reads them, and says how far they reach.
//
// All of it is kept times how much of the pixel the thing covers.

struct Cover {
  // The root of its colour, as in filled.wgsl. Then how much of the pixel it covers.
  @location(0) colour: vec4f,
  // How smooth it is, and how fast it rises to the right and up. Then again how much it covers. The look of the ball that
  // lies under all else does not count there.
  @location(1) rest: vec4f,
  // How much of the light of the street lamps falls on it at night, and how strong the ink is that lies on it. The picture
  // keeps the first two of these numbers alone.
  @location(2) lamps: vec4f,
}

// Something that covers so much of a pixel. `leans` is how fast it rises to the right and up, against ground that lies
// level. `lamps`: how much of the light of the street lamps falls on it at night, and how strong the ink is that lies on it,
// each from 0 to 1.
fn covering(colour: vec3f, gloss: f32, leans: vec2f, lamps: vec2f, much: f32) -> Cover {
  return Cover(
    vec4f(sqrt(colour), 1) * much,
    vec4f(gloss, told_leans(leans), 1) * much,
    vec4f(lamps, 0, 1) * much,
  );
}

// No ground is told steeper than this.
const STEEPEST = 2.0;

// How something leans, as two shares from 0 to 1. The root is kept, so gentle hills have finer steps than steep ones.
fn told_leans(leans: vec2f) -> vec2f {
  return 0.5 + 0.5 * sign(leans) * sqrt(saturate(abs(leans) / STEEPEST));
}

fn leans_in(told: vec2f) -> vec2f {
  let roots = 2 * told - 1;
  return STEEPEST * roots * abs(roots);
}
