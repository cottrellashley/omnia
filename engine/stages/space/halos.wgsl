// Draws the wide faint halo of each point. Where many points lie close together their halos add up, so a crowd of stars or
// of galaxies glows. It is worked at a quarter of the size of the picture, because nothing in it is sharp.

struct Drawn {
  @builtin(position) place: vec4f,
  @location(0) off: vec2f,
  @location(1) @interpolate(flat) light: vec3f,
}

// How far out a halo ends, in reaches of the core of a point.
const REACH = 34.0;
// The share of the light of a point that goes into its halo.
const SHARE = 0.3;

@vertex
fn corner(@builtin(vertex_index) corner: u32, @builtin(instance_index) one: u32) -> Drawn {
  let point = point_of(one);
  let light = light_unpacked(point.light) * left_of(point);
  let bright = max(light.r, max(light.g, light.b));
  if (bright <= 0) { return Drawn(vec4f(9, 9, 0, 1), vec2f(), vec3f()); }
  let off = vec2f(f32(corner & 1), f32(corner >> 1)) * 2 - 1;
  // One that is very bright has a glare of its own already.
  var shared_out = light * min(1, 2 / bright) * SHARE * 2 / (REACH * REACH / 6);
  // A soft glow that is wider than a halo has none.
  let wide = radius_of(point) / REACH;
  if (point.lean == 0 && point.own == SOFT) { shared_out /= 1 + 16 * wide * wide; }
  return Drawn(vec4f(point.at + REACH * off * 2 * lens.core / eye.pixels, 0, 1), off, shared_out);
}

@fragment
fn halo(drawn: Drawn) -> @location(0) vec4f {
  let left = max(0, 1 - dot(drawn.off, drawn.off));
  return vec4f(drawn.light * left * left, 0);
}
