// What covers the ground close by: streets, parks, piers and water. The Ground stage draws it flat into three pictures
// beforehand, as the eye sees the ground before its heights are added. Whoever draws the land asks here what lies on it.
//
// A shader that asks binds the three pictures by the names `cover_colours`, `cover_rest` and `cover_lamps`, and
// `cover_between`, a sampler that reads between the pixels.

// The pictures of the cover reach COVER_REACHES times as far as the picture itself, to every side. High land is seen
// further up in the picture than its place on the flat ground is, so some of what it shows lies past the edge. `laid.wgsl`
// says where their middle lies.

struct Covered {
  // How much of the ground is covered here, from 0 to 1. All else is true only where this is more than 0.
  much: f32,
  // How much of that is no look of the ball. On the way in the cover counts more and more over that look, and at the rim of
  // a ground less and less of it is left.
  own: f32,
  // How much of the light it throws back, for red, green and blue.
  colour: vec3f,
  // How smooth it is, as in Surface.
  gloss: f32,
  // How it leans to the right and up, as `laid.wgsl` has it.
  leans: vec2f,
  // Where it lies in the pictures of the cover, for whoever reads more of them there than this.
  at: vec2f,
}

// What covers the ground at a point. The point is counted as in eye.wgsl, and has the place that the ground has there
// before its height is added.
fn cover_at(point: vec3f, eye: Eye) -> Covered {
  let pixel = pixel_on_cover(point, eye);
  // Past the edge of those pictures nothing is known.
  if any(pixel < vec2f(0)) || any(pixel > eye.pixels * COVER_REACHES) {
    return Covered(0, 0, vec3f(0), 0, vec2f(0), vec2f(0));
  }
  let at = read_at(pixel, eye);
  let colours = textureSampleLevel(cover_colours, cover_between, at, 0);
  let others = textureSampleLevel(cover_rest, cover_between, at, 0);
  if colours.a < 0.002 { return Covered(0, 0, vec3f(0), 0, vec2f(0), at); }
  // Both are kept times how much is covered. Of the colour the root is kept, as in filled.wgsl.
  let root = colours.rgb / colours.a;
  let rest = others.xyz / colours.a;
  return Covered(colours.a, others.a, root * root, rest.x, leans_in(rest.yz), at);
}

// Which pixel of the pictures of the cover such a point lies on. They may end before that.
fn pixel_on_cover(point: vec3f, eye: Eye) -> vec2f {
  let lands = in_picture(point, eye);
  let from_middle = lands.xy / lands.w - eye.cover_from / eye.reach;
  return (from_middle * vec2f(0.5, -0.5) + 0.5) * eye.pixels + cover_begins(eye);
}

// Where to read those pictures for a pixel. There may be room for more pixels than are drawn, and none past the last that is
// drawn may be read.
fn read_at(pixel: vec2f, eye: Eye) -> vec2f {
  return clamp(pixel, vec2f(0.5), eye.pixels * COVER_REACHES - 0.5) / vec2f(textureDimensions(cover_colours));
}

// How much of the light of street lamps and cars falls on the ground at such a point by night, from 0 to 1. A wall at the
// edge of the picture may have its foot past the edge of those of the cover. It is lit as the ground is that lies nearest.
fn lamplight_at(point: vec3f, eye: Eye) -> f32 {
  return textureSampleLevel(cover_lamps, cover_between, read_at(pixel_on_cover(point, eye), eye), 0).r;
}

// What that light does to something of this colour. It is warm, and it washes the colours out.
fn in_lamplight(colour: vec3f, much: f32) -> vec3f {
  return LAMPLIGHT * sqrt(colour) * much;
}
const LAMPLIGHT = vec3f(0.95, 0.6, 0.28);

// The way that something faces, once it leans so much more. `faces` has the length 1, and so has what comes out.
fn leaning(faces: vec3f, leans: vec2f) -> vec3f {
  return normalize(faces - vec3f(leans, -dot(leans, faces.xy) / max(faces.z, 0.05)));
}

// Where the first pixel of the picture lies in the pictures of the cover. It is a whole number of pixels from their corner.
// So where the ground is flat, each pixel of the one is one of the others, and nothing is blurred.
fn cover_begins(eye: Eye) -> vec2f {
  return ceil((COVER_REACHES - 1) / 2 * eye.pixels);
}

// What a shore does to the ground on both sides of it.
struct Shore {
  // How strong its line is there, from 0 to 1. The line lies on the land.
  ink: f32,
  // How near it is to a place on the water: 0 where it is far, and up to 1.
  near: f32,
}

// Finds the shore round a place in the pictures of the cover: wherever water ends there, on land, at a pier or under a bridge.
// 5 readings on land, and 8 on water. `pen`: how wide a line is, in pixels.
fn shore_round(at: vec2f, gloss: f32, pen: f32) -> Shore {
  let pixel = 1 / vec2f(textureDimensions(cover_rest));
  if wet_in(gloss) >= 1 {
    let close = 2.5 * pen * pixel;
    let far = 4.6 * pen * pixel;
    let dry = 4 - wet_beside(at, vec2f(close.x, 0)) - wet_beside(at, vec2f(0, close.y));
    let dry_further = 4 - wet_beside(at, far) - wet_beside(at, vec2f(far.x, -far.y));
    return Shore(0, saturate((0.6 * dry + 0.4 * dry_further) / 2));
  }
  let step = pen * pixel;
  let aside = vec4f(
    wet_at(at + vec2f(step.x, 0)),
    wet_at(at - vec2f(step.x, 0)),
    wet_at(at + vec2f(0, step.y)),
    wet_at(at - vec2f(0, step.y)),
  );
  let toward = vec2f(aside.x - aside.y, aside.z - aside.w);
  let far = length(toward);
  if far <= 0 { return Shore(0, 0); }
  // The pictures are read between their pixels, so the edge of water is a little soft. With some more ink the line is as
  // dark where it lies on two pixels as where it lies on one.
  return Shore(saturate(1.3 * (1 - wet_in(gloss)) * wet_at(at + toward / far * step)), 0);
}

fn wet_beside(at: vec2f, aside: vec2f) -> f32 {
  return wet_at(at + aside) + wet_at(at - aside);
}

fn wet_at(at: vec2f) -> f32 {
  return wet_in(textureSampleLevel(cover_rest, cover_between, at, 0).x);
}
