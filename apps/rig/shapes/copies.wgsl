// Many copies of one plain shape: a dome of 20 sides, which has 100 triangles.

struct Copy {
  // Where it stands, in metres.
  place: vec3f,
  // Its radius, in metres.
  size: f32,
}

@group(0) @binding(0) var<uniform> eye: Eye;
@group(0) @binding(1) var<storage, read> copies: array<Copy>;

const SIDES = 20u;
const ROUND = 6.283185307179586;
// How far up each ring of the dome lies, as an angle. The last is its top.
const LIFTS = array(0.0, 0.6, 1.13, 1.5707963);

// What the ground does not use as a number for a tile.
const FIRST_COPY = 65536u;

struct Seen {
  @builtin(position) place: vec4f,
  @location(0) faces: vec3f,
  @location(1) @interpolate(flat) copy: u32,
}

@vertex
fn placed(@builtin(vertex_index) corner: u32, @builtin(instance_index) copy: u32) -> Seen {
  let turn = ROUND * f32(corner % SIDES) / f32(SIDES);
  let lift = LIFTS[corner / SIDES];
  let faces = vec3f(cos(lift) * cos(turn), cos(lift) * sin(turn), sin(lift));
  let point = copies[copy].place + copies[copy].size * faces;
  return Seen(in_picture(point, eye), faces, copy);
}

@fragment
fn lit(seen: Seen) -> Pixel {
  let shade = f32(seen.copy % 7) / 7;
  let paint = mix(vec3f(0.66, 0.42, 0.31), vec3f(0.78, 0.72, 0.6), shade);
  return Pixel(vec4f(paint * light_on(normalize(seen.faces), eye), 1), FIRST_COPY + seen.copy);
}
