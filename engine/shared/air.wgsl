// Air round a body: what it scatters toward the eye, and what it takes from the light that goes through it. All lengths
// are in radii of the body, counted from its middle.

struct Air {
  // How much of red, green and blue light the air scatters on a way straight up.
  scatters: vec3f,
  // The height over which it gets thinner by 2.718 times.
  high: f32,
  // The haze in it scatters every colour alike, and most of it straight on. It lies lower.
  haze: f32,
  haze_high: f32,
  // How much light the smoke in that haze swallows on a way straight up.
  soot: f32,
}

// Light on a way through air: what comes in along it, and how much is left of what lies behind.
struct Way {
  comes: vec3f,
  left: vec3f,
}

// Above so many heights there is no air worth drawing.
const HEIGHTS = 9.0;
// Light that is scattered more than once. It comes from every side.
const AGAIN = vec3f(0.34, 0.4, 0.5);

fn top_of(air: Air) -> f32 {
  return 1 + HEIGHTS * max(air.high, air.haze_high);
}

// How much air lies on the way from a place to a lamp, against a way straight up from the ground: the clear air and the haze.
// `rise` is the cosine of the angle between that way and straight up, `thin` how many times the air gets thinner by 2.718
// in one radius, and `dense` how much of it there is at the place. This is the function of Chapman, by the approximation
// that Christian Schüler gives in "An Approximation to the Chapman Grazing-Incidence Function for Atmospheric Scattering"
// (2012).
fn air_to_lamp(far: f32, rise: f32, thin: vec2f, dense: vec2f) -> vec2f {
  let from_middle = far * thin;
  let root = sqrt(from_middle);
  if rise >= 0 { return root / (root * rise + 1) * dense; }
  // The way first comes closer to the ground, and is thickest where it is closest.
  let closest = sqrt(1 - rise * rise);
  return root * (2 * sqrt(closest) * exp(min(thin - closest * from_middle, vec2f(60))) - dense / (1 - root * rise));
}

// How much of red, green and blue light the haze and the smoke in it take on a way straight up. Smoke swallows blue the
// most, so all that is seen through it is brown.
const BROWN = vec3f(0.68, 1, 1.45);
fn haze_takes(air: Air) -> vec3f {
  return air.haze + air.soot * BROWN;
}

// How many times each of the two gets thinner by 2.718 in one radius.
fn thins(air: Air) -> vec2f {
  return 1 / vec2f(air.high, air.haze_high);
}

// What is left of the light of a lamp after its way through the air to a place. On a long way some air also swallows
// light, and green the most, as ozone does. Without that the edge of night would be green, and nobody has seen it so.
const SWALLOWS = vec3f(0.2, 0.85, 0.03);
fn left_of_lamp(air: Air, far: f32, rise: f32) -> vec3f {
  let thin = thins(air);
  let lies = air_to_lamp(far, rise, thin, exp(min((1 - far) * thin, vec2f(0))));
  return exp(-(air.scatters + air.scatters.g * SWALLOWS) * lies.x - haze_takes(air) * lies.y);
}

// Goes along a straight way through the air, from one length to another, and gathers what a lamp gives it. It takes
// `many` steps. They stand closer together toward the end of the way, the more so the larger `bent` is. With 1 they are
// even.
fn through_air(air: Air, start: vec3f, way: vec3f, first: f32, last: f32, lamp: vec3f, many: u32, bent: f32) -> Way {
  let along = dot(way, lamp);
  let evenly = 3.0 / 16 * (1 + along * along);
  // Haze throws most light on in the way that it was going. The share follows from one number, here 0.76. The rest goes
  // every way, after many turns. It is what makes the edge of night warm, where the light that is left is red.
  let onward = 0.2 + 0.25 * (1 - 0.5776) / pow(max(1.5776 - 1.52 * along, 0.0001), 1.5);
  let thin = thins(air);
  let clear_there = air.scatters * thin.x;
  let haze_there = air.haze * thin.y;
  let clear_on = clear_there * (evenly + 0.25 * AGAIN);
  let stops = air.scatters + air.scatters.g * SWALLOWS;
  let dims = haze_takes(air);
  var taken = vec3f(0);
  var comes = vec3f(0);
  for (var at = 0u; at < many; at += 1) {
    let ahead = 1 - (f32(at) + 0.5) / f32(many);
    let closer = pow(ahead, bent - 1);
    let place = start + (last - (last - first) * ahead * closer) * way;
    let step = (last - first) * bent * closer / f32(many);
    let far = max(length(place), 1);
    let dense = exp((1 - far) * thin);
    let here = step * dense;
    // What the air takes between the lamp and this place, and then between here and the eye.
    let lies = air_to_lamp(far, dot(place, lamp) / far, thin, dense);
    let half = 0.5 * (clear_there * here.x + dims * thin.y * here.y);
    taken += half;
    comes += exp(-taken - stops * lies.x - dims * lies.y) * (clear_on * here.x + haze_there * onward * here.y);
    taken += half;
    if at + 1 == many { break; }
  }
  return Way(comes, exp(-taken));
}
