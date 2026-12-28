// What a map draws on the ground in ink and colour: the line along a shore, and rivers and roads that are too narrow to have
// two banks.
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

// How smooth water is told, by how near the shore is: 0 for open water, and 1 right beside it. The light reads it so.
fn gloss_of_water(shallow: f32) -> f32 {
  return 0.9 - 0.35 * saturate(shallow);
}

// How near the shore is, from 0 to 1. `off`: how far it is, in widths of the pen.
fn shallow_at(off: f32) -> f32 {
  return 0.6 * exp(-max(off, 0) / 5);
}
