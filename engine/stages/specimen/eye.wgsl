// What every pass of a specimen knows: how the picture is seen, where the samples lie in it, and what their rows hold.
//
// Lengths are widths of the view. A place is told as the eye sees it: to the right, up, and toward the eye, counted from
// the middle of the picture. A point at [right, up, toward] is drawn at [right, up] / (1 - perspective * toward).

struct Picture {
  // The picture in pixels, and how far it reaches from its middle in widths. There may be room for more pixels.
  size: vec2f,
  half: vec2f,
  perspective: f32,
  // How wide one pixel is, and how wide a pixel would be in a picture 720 high.
  pixel: f32,
  mark: f32,
  beat: f32,
  // The three ways along which it is seen. For the picture itself they are those of the eye. For the picture that the lamp
  // sees, they are those of the lamp.
  right: vec4f,
  up: vec4f,
  toward: vec4f,
  // The way to the lamp.
  lamp: vec4f,
  // Where one sample opens inside another: the middle of the opening, and its radius in widths.
  opening: vec3f,
  // How much shows of what the inner one is made of, and how much of what fills it.
  things: f32,
  fills: f32,
  // Where the first sample is cut out of a surface that was drawn before it. How far from the middle of its face that
  // surface is still lit, in widths, how much of its light is left there, and how far the sample is still in that light.
  lit: f32,
  rest: f32,
  kept: f32,
  // The middle of the face, how far from there it shows, and how strong.
  cut: vec3f,
  shows: f32,
  // The way out of that surface, and how far along it the face lies.
  face: vec4f,
  // The colour of the whole sample in white light, and how rough it is.
  wash: vec4f,
  // The surface goes on round the first sample. How far this bed has sunk under the face, in widths, and less than 0 while it
  // lies over it. How much of the light of the surface at each pixel the face still has. Where the sample is a block that was
  // cut out, the bed looks as that block does. Another sample can say itself how its bed looks. `spread` is how far from the
  // middle of the face that look has come. It is less than 0 for a bed without a look, and 0 without a bed.
  sunk: f32,
  stays: f32,
  spread: f32,
  // How far the dusk has come in at the edges of the picture.
  dusk: f32,
}

struct Sample {
  // Its three axes as the eye sees them.
  x: vec4f,
  y: vec4f,
  z: vec4f,
  // Where its pin lies, and how many widths it reaches.
  at: vec3f,
  reach: f32,
  // What fills it: the colour away from the lamp and toward it, and how many widths away something is half lost.
  dark: vec3f,
  sight: f32,
  light: vec3f,
  // How far things lie apart in it, for the size of patterns.
  each: f32,
  // Where its rows begin: flat sides, copies, grains and cells.
  rows: vec4u,
  // The first of its pieces, of its stuffs, of its sorts of grain and of its clouds of dots.
  firsts: vec4u,
  // Where its middle lies in it, counted from the pin.
  middle: vec3f,
  // Which of its stuffs the surface round it is of, counted from 1. With 0 that is told by the block that was cut out, if any.
  round: u32,
  // The block of grains: how far it reaches, and how many cells it has along each axis.
  box: vec4f,
  cells: vec3u,
  // The row at which its forms begin.
  forms: u32,
  // The colour that its material shows outside, and the one that the very surface has which it is cut from. Whatever has the
  // one shows in the other.
  told: vec4f,
  taken_on: vec4f,
}

// A picture shows two samples at most. Whatever is drawn says in one number whose it is, which of its pieces, and which
// of the many of that piece. One bit is for the bed: the surface that a block was cut from, which goes on in its look.
const PIECE_AT = 26u;
const BED = 0x2000000u;
const NTH = 0x1ffffffu;
// The sample that a pass is at work on, from its first line on.
var<private> which: u32;

const TURN = 6.283185307;

// From somewhere to the point of the picture where it is drawn.
fn drawn_at(place: vec3f, perspective: f32) -> vec2f {
  return place.xy / (1 - perspective * place.z);
}

// How near something is, as the buffer of depth holds it: 0 for what is without end far away, and 1 for the other way.
fn nearness(toward: f32) -> f32 {
  return 0.5 + 0.5 * toward / (2 + abs(toward));
}

fn toward_of(nearness: f32) -> f32 {
  let share = 2 * nearness - 1;
  return 2 * share / (1 - abs(share));
}

// A number from a seed. It looks like chance, and is the same on every chip, because it is made of whole numbers.
fn stirred(seed: u32) -> u32 {
  var bits = (seed + 1) * 0x9e3779b9u;
  bits = (bits ^ (bits >> 16)) * 0x6b43a9b5u;
  bits = (bits ^ (bits >> 15)) * 0x52a7e8d3u;
  return bits ^ (bits >> 15);
}

fn chance(seed: u32) -> f32 {
  return f32(stirred(seed) >> 8) / 16777216.0;
}

fn chances(seed: u32) -> vec3f {
  return vec3f(chance(seed * 3), chance(seed * 3 + 1), chance(seed * 3 + 2));
}

// How far a copy is from its place at this moment, as shares of how far it strays. Its path comes back to its start after one
// beat. All that hangs on one copy goes along.
fn astray(own: vec3f, more: vec3f) -> vec3f {
  return 0.72 * sin(TURN * (picture.beat + own)) + 0.28 * sin(TURN * (2 * picture.beat + more));
}

// How much of the inner sample shows at a point of the picture. What it is made of comes first, and hides what the outer one
// shows there. What fills it spreads out from its middle later.
fn opened_at(point: vec2f, is_thing: bool) -> f32 {
  if (is_thing) { return picture.things; }
  let away = distance(point, picture.opening.xy) / max(picture.opening.z, 1e-6);
  return picture.fills * (1 - smoothstep(0.25, 1.0, away));
}

// The radius over which the lens spreads a point, in widths. It is less than 0 behind the middle of the picture, and more
// before it, so what lies nearer always has the higher number. Far away it comes close to a limit, as with any lens.
const LENS = 0.011;

fn lens_at(toward: f32) -> f32 {
  return LENS * picture.perspective * toward / max(1 - picture.perspective * toward, 0.1);
}

fn turned(turn: vec4f, way: vec3f) -> vec3f {
  let aside = 2 * cross(turn.xyz, way);
  return way + turn.w * aside + cross(turn.xyz, aside);
}

fn turned_back(turn: vec4f, way: vec3f) -> vec3f {
  return turned(vec4f(-turn.xyz, turn.w), way);
}

// Two turns as one: first the inner, and then the outer.
fn both_turns(outer: vec4f, inner: vec4f) -> vec4f {
  return vec4f(
    outer.w * inner.xyz + inner.w * outer.xyz + cross(outer.xyz, inner.xyz),
    outer.w * inner.w - dot(outer.xyz, inner.xyz),
  );
}

// A turn by an angle about an axis that is 1 long.
fn turn_about(axis: vec3f, angle: f32) -> vec4f {
  return vec4f(axis * sin(angle / 2), cos(angle / 2));
}
