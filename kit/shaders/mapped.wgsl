// What a map draws on the ground in ink and colour: the line along a shore, rivers and roads that are too narrow to have
// two banks, and long strokes on open water. A shader that uses it needs the noise as well.
//
// The pen is one pixel wide in a picture whose short side has 720 of them, and as much wider as a picture has more. Every
// distance is told in pixels of the picture.

// Colours as the ground throws them back. Washed, and in the light of day on level ground, they show what they stand for.
const ROAD = vec3f(0.483, 0.439, 0.360);
// Water under a line that runs through the same pixel, where it is deep and where it is lighter.
const DEEP = vec3f(0.0274, 0.072, 0.0959);
const LIGHT = vec3f(0.0706, 0.1454, 0.1637);

// How strong the line of a shore is. It lies on the land. `off`: how far inside the land the pixel is.
fn shore_line(off: f32, pen: f32) -> f32 {
  return 0.9 * (1 - smoothstep(0.5 * pen - 0.35, 0.5 * pen + 0.55, abs(off - 0.4 * pen)));
}

// How strong a narrow river is, and how strong a road. `off`: how far the pixel is from the middle of it.
fn river_line(off: f32, pen: f32) -> f32 {
  return 0.9 * (1 - smoothstep(0.55 * pen, 1.05 * pen, off));
}

fn road_line(off: f32, pen: f32) -> f32 {
  return 0.85 * (1 - smoothstep(0.5 * pen, 0.95 * pen, off));
}

// How smooth water is told, for a wash that goes from the deepest at 0 to the lightest at 1. The light reads it so.
fn gloss_of_water(tone: f32) -> f32 {
  return 0.9 - 0.35 * saturate(tone);
}

// How light the wash of open water is, from 0 to 1: strokes that lie in the way of the wind, paler close to a shore.
// `at`: the place on a ball of radius 1. `across`: the short side of the picture in radii, and `pixel`: that of a pixel.
// `off`: how far the shore is, in widths of the pen.
fn strokes(at: vec3f, across: f32, pixel: f32, off: f32) -> f32 {
  let broad = steady(drawn_out(at, 0.5, 1.4), 0.22 * across, pixel);
  let fine = steady(drawn_out(at, 0.35, 1.9) + 5.3, 0.045 * across, 1.9 * pixel);
  let tone = 0.5 * smoothstep(-0.3, 0.45, 0.6 * broad.w + 0.4 * fine.w) + 0.16 * smoothstep(0.25, 0.4, fine.x);
  return mix(tone, 1, 0.6 * exp(-max(off, 0) / 5));
}

// How much lighter or darker than its colour a wash lies on the paper.
fn wash_lies(at: vec3f, across: f32, pixel: f32) -> f32 {
  return 1 + 0.085 * steady(at, 0.03 * across, pixel).w;
}

// The way of the wind goes along every plane that this stands square to.
const ACROSS_WIND = vec3f(-0.6177, 0.4177, 0.6663);

// A place, so that a pattern there is drawn out along the wind and pressed together across it.
fn drawn_out(at: vec3f, along: f32, over: f32) -> vec3f {
  return along * at + (over - along) * dot(at, ACROSS_WIND) * ACROSS_WIND;
}

// Hills that lie on the ground, and that have nearly the same size in every picture: a step of them is `size` radii long,
// or up to twice as long. As the view goes nearer, smaller ones come in for those that have grown too large.
fn steady(at: vec3f, size: f32, pixel: f32) -> vec4f {
  let octave = log2(size);
  let step = exp2(floor(octave));
  return mix(hills(at / step, pixel / step), hills(at / (2 * step), pixel / (2 * step)), fract(octave));
}
