// The paint that ink and colour lays on the ground: its grain, and the long strokes that water is laid in. Each is
// a pattern that lies on the things and moves with them, and that has nearly the same size in every picture. So it looks
// the same from a satellite and from a roof. A shader that uses it needs the noise as well, and binds a `Paint` by the name
// `paint`.
//
// `kit/looks/paint.ts` says how large each pattern is, and `engine/shared/paint.ts` where the middle of the picture lies on it.

// One pattern. It lies there in two sizes, one twice as large as the other. As the view goes nearer, the smaller one comes in
// for the one that has grown too large. Most of the time only one of them shows.
struct Pattern {
  // From a point of the picture to steps of the smaller size, along the three axes of the ground.
  turned: mat3x3f,
  // Where the middle of the picture lies on the smaller size and on the larger one, in steps.
  smaller: vec3f,
  // How far it has gone over to the larger one, from 0 to 1.
  gone: f32,
  larger: vec3f,
  // How large a pixel is, in steps of the smaller one.
  pixel: f32,
}

struct Paint {
  grain: Pattern,
  tooth: Pattern,
  broad: Pattern,
  fine: Pattern,
}

// What a pattern has at a point of the picture, as `hills` gives it. One reading, and two while it goes over.
fn laid_at(point: vec3f, pattern: Pattern) -> vec4f {
  let at = pattern.turned * point;
  let gone = pattern.gone;
  if gone <= 0 { return hills(pattern.smaller + at, pattern.pixel); }
  let other = hills(pattern.larger + at / 2, pattern.pixel / 2);
  if gone >= 1 { return other; }
  let one = hills(pattern.smaller + at, pattern.pixel);
  // Two patterns laid over each other are fainter than each. This makes up for it.
  return mix(one, other, gone) / sqrt(1 - 2 * gone * (1 - gone));
}

// How much lighter or darker than its colour the paint lies there. Two readings, or three.
fn grain_of(point: vec3f) -> f32 {
  let grain = laid_at(point, paint.grain);
  let tooth = laid_at(point, paint.tooth);
  return 1 + 0.036 * grain.x + 0.027 * tooth.x;
}

// How much lighter or darker the water lies there, and how much of a lighter stroke. Two readings, or three.
fn strokes_of(point: vec3f) -> vec2f {
  let broad = laid_at(point, paint.broad);
  let fine = laid_at(point, paint.fine);
  // The shadows of the broad swells have no glints. A gust catches small ripples
  // on their lit faces. So a fine stroke ends before it crosses the next swell.
  let gust = smoothstep(-0.25, 0.4, broad.w + 0.3 * broad.y);
  let swell = 0.76 * broad.w + 0.46 * broad.x;
  return vec2f(swell + (0.12 + 0.2 * gust) * fine.x, gust * fine.y);
}
