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

// The pictures of the cover hold the ground as if all of it were level, and as high as the middle of the picture. High ground
// is seen further up than its place there. So those pictures lie over what is shown, which may be further down than the
// picture itself, and by a whole number of its pixels. On steep ground a pixel of theirs may be taller than one of the picture.

// Where a place of level ground lies in the pictures of the cover. In both, a place is told in shares of the way from the
// middle of the picture itself to its edges.
fn in_cover(seen: vec2f, eye: Eye) -> vec2f {
  return vec2f(seen.x, (seen.y - eye.cover_up / eye.reach.y) * eye.cover_fine);
}

// Where to draw such a place in them.
fn onto_cover(lands: vec4f, eye: Eye) -> vec4f {
  return vec4f(in_cover(lands.xy / lands.w, eye) / COVER_REACHES, 0.5, 1);
}

// The way back: which place of level ground they hold there, in widths from the middle of the picture.
fn held_by_cover(at: vec2f, eye: Eye) -> vec2f {
  return at * COVER_REACHES * eye.reach / vec2f(1, eye.cover_fine) + vec2f(0, eye.cover_up);
}

// Where the first pixel of the picture lies in the pictures of the cover, as long as both have the same middle. It is a whole
// number of pixels from their corner. So where the ground is flat, each pixel of the one is one of the others, and nothing is
// blurred.
fn cover_begins(eye: Eye) -> vec2f {
  return ceil((COVER_REACHES - 1) / 2 * eye.pixels);
}

// The place that one of their pixels holds, counted from the upper left.
fn held_at(pixel: vec2f, eye: Eye) -> vec2f {
  let seen = ((pixel - cover_begins(eye)) / eye.pixels * 2 - 1) * vec2f(1, -1);
  return held_by_cover(seen / COVER_REACHES, eye);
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

// How full a colour is, from 0 for a grey to 1 for the purest red, green or blue.
fn fullness(colour: vec3f) -> f32 {
  return 1 - min(colour.r, min(colour.g, colour.b)) / max(max(colour.r, max(colour.g, colour.b)), 0.0001);
}

// How much of its light a street with lamps gives, from 0 to 1, while this share of all lamps that there will ever be is
// lit. The first of them stand in the towns, so those have their light long before the land has.
fn lamps_give(lit: f32) -> f32 {
  return smoothstep(0, 0.06, lit);
}

// What the light of street lamps and cars does to something of this colour. It is warm, and it washes the colours out.
// `much`: how much of that light falls there, from 0 to 1.
fn in_lamplight(colour: vec3f, much: f32) -> vec3f {
  return LAMPLIGHT * sqrt(colour) * much;
}
const LAMPLIGHT = vec3f(0.95, 0.6, 0.28);

// How much of that light it takes for ground of this colour to give as much light as it does.
fn as_street_lamps(gives: vec3f, colour: vec3f) -> f32 {
  let most = in_lamplight(colour, 1);
  return saturate(dot(gives, vec3f(1)) / max(dot(most, vec3f(1)), 0.01));
}

// Where a piece of ground ends. It is round, and what covers it goes over there into the look of its ball.
struct Rim {
  // The middle of that ground, counted from the middle of the picture, and as high as that.
  middle: vec3f,
  // How far from there the ground begins to go over, and how far off nothing of it is left.
  begins: f32,
  ends: f32,
}

// How much there is of a piece of ground at a place on level ground: 1 inside its rim, and 0 beyond it.
fn left_at(place: vec3f, rim: Rim) -> f32 {
  return 1 - smoothstep(rim.begins, rim.ends, distance(place, rim.middle));
}

// How much of the light of a lamp in a street falls on the ground, from 0 to 1. The spot lies so far from the one right under
// the lamp: across the street, and along it. Both are told in metres, as is how high the lamp hangs. It throws its light
// further along the street than across.
fn pool_under(high: f32, from_lamp: vec2f) -> f32 {
  let far = from_lamp / (high * vec2f(1, LONG_POOL));
  return UNDER_A_LAMP * max(pow(1 + dot(far, far), -1.5) - LAST_OF_POOL, 0) / (1 - LAST_OF_POOL);
}
// How bright the ground is right under the lamp.
const UNDER_A_LAMP = 0.85;
const LONG_POOL = 1.25;
// It ends so many heights of the lamp from there. What little light flat ground would have further off is left out.
const POOL_REACHES = 3.0;
const LAST_OF_POOL = pow(1 + POOL_REACHES * POOL_REACHES, -1.5);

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
