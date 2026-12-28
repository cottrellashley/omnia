// Draws the wide faint halo of each point. Where many points lie close together their halos add up, so a crowd of stars or
// of galaxies glows. It is worked at a quarter of the size of the picture, because nothing in it is sharp.

struct Drawn {
  @builtin(position) place: vec4f,
  @location(0) off: vec2f,
  @location(1) @interpolate(flat) light: vec3f,
  @location(2) @interpolate(flat) soft: u32,
}

// How far out a halo ends, in reaches of the core of a point.
const REACH = 34.0;
// The share of the light of a point that goes into its halo.
const SHARE = 0.3;
// In pixels of the picture, of which four make one of these.
const NARROWEST = 3.0;

@vertex
fn corner(@builtin(vertex_index) corner: u32, @builtin(instance_index) one: u32) -> Drawn {
  let point = point_of(one);
  let light = light_unpacked(point.light) * left_of(point);
  let bright = max(light.r, max(light.g, light.b));
  if (bright <= 0) { return Drawn(vec4f(9, 9, 0, 1), vec2f(), vec3f(), 0); }
  let off = vec2f(f32(corner & 1), f32(corner >> 1)) * 2 - 1;
  if (point.own == SOFT) {
    // One that is wide enough is drawn here and not among the points: it takes a sixteenth of the pixels. None is drawn
    // narrower than such a pixel, or it would come and go as it moves.
    let share = in_small(radius_of(point));
    if (share == 0) { return Drawn(vec4f(9, 9, 0, 1), vec2f(), vec3f(), 0); }
    let lies = softly(point, NARROWEST / lens.core);
    let way = SOFT_REACH * (off.x * lies.long_way + off.y * lies.short_way);
    return Drawn(vec4f(point.at + way * 2 * lens.core / eye.pixels, 0, 1), off, light * share * lies.middle, 1);
  }
  // One that is very bright has a glare of its own already.
  let shared_out = light * min(1, 2 / bright) * SHARE * 2 / (REACH * REACH / 6);
  return Drawn(vec4f(point.at + REACH * off * 2 * lens.core / eye.pixels, 0, 1), off, shared_out, 0);
}

@fragment
fn halo(drawn: Drawn) -> @location(0) vec4f {
  let square = dot(drawn.off, drawn.off);
  let left = max(0, 1 - square);
  let falls = select(left * left, exp(-square * SOFT_REACH * SOFT_REACH / 2), drawn.soft == 1);
  return vec4f(drawn.light * falls, 0);
}
