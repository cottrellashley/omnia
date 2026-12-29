// Foam on the open sea and along a shore, from a white patch down to single bubbles.

const SKY_ON_SEA = vec3f(0.14, 0.29, 0.33);
const FOAM = vec3f(0.62, 0.69, 0.72);

// Foam in cells of one size, with a round hole in each. `much`: how much of the sea there is foam, from 0 to 1. `torn`: a number
// round 0, which makes its threads thicker here and tears them there. The first number is how much of the pixel it covers. The
// second is how much foam the next smaller cells have there: more within it, and less in a hole. So a rim of foam goes over
// into threads and drops, and as much of the sea is white at every width.
fn lace_in(much: f32, at: vec2f, turn: vec2f, torn: f32, pixel: f32) -> vec2f {
  let size = NEAR / (16 * length(turn));
  let seen = smoothstep(0.4, 0.16, pixel / size);
  let cell = plate_at(at, NEAR, turn);
  let middle = middle_at(at, NEAR, turn);
  let holds = saturate(much * (0.7 + 0.6 * cell.own));
  // The more foam there is, the rounder is a hole. An old one fills its cell up to the corners.
  let within = min(cell.edge, mix(1.9, 1.05, holds) * middle.w - length(middle.xy)) / size;
  let rim = 0.4 * (1 - sqrt(1 - holds)) - 0.012 + torn * smoothstep(0.0, 0.15, much);
  let net = saturate(0.5 + (rim - within) * size / pixel) * smoothstep(0.0, 0.04, much);
  let inner = saturate(0.5 + 4.5 * (rim - within));
  return vec2f(mix(much, net, seen), mix(much, inner, seen * smoothstep(0.0, 0.04, much)));
}

// Bubbles that drift on the water, each on a cell of its own. `share`: on how many cells there is one, from 0 to 1.
fn bubbles_on(under: vec3f, at: vec2f, turn: vec2f, share: f32, pixel: f32) -> vec3f {
  let one = middle_at(at, NEAR, turn);
  let dice = dice_of(one.z);
  let half = one.w * (0.4 + 0.55 * dice.y);
  let seen = step(dice.x, share) * smoothstep(0.7, 0.3, pixel / half);
  if seen <= 0 { return under; }
  let far = length(one.xy);
  // Its skin mirrors the sky at one side and the light on the ground of it at the other.
  let place = -one.xy / half;
  let skin = mix(under, SKY_ON_SEA, 0.3 + 0.25 * smoothstep(0.3, 1.0, far / half));
  let rim = line_in(abs(far - 0.93 * half), 0.05 * half, pixel);
  let glint = disc_in(half * length((place - vec2f(-0.42, 0.45)) * vec2f(1, 1.35)), 0.2 * half, pixel);
  let shine = 0.6 * smoothstep(0.35, 0.8, dot(place, vec2f(0.6, -0.75))) * smoothstep(0.98, 0.7, far / half);
  let look = mix(mix(skin, FOAM, max(0.75 * rim, shine * 0.6)), FOAM * 1.1, glint);
  return mix(under, look, seen * disc_in(far, half, pixel));
}
