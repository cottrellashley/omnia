// A wall that stands in for the ones that other stages draw: rows of bricks with joints between them, in the light of the
// Sun and the sky. The middle of one brick lies in the middle of the picture. The three axes along which it is seen are
// told along the wall, up along it, and out of it.

struct Wall {
  right: vec4f,
  up: vec4f,
  to_eye: vec4f,
  // How wide the picture is, in metres, and how wide a pixel is, in widths.
  width: f32,
  pixel: f32,
  size: vec2f,
  // How much light falls on it, and how far it is drawn in ink and colour: flat, and without a grain.
  light: vec3f,
  inked: f32,
  // The colour of a wall that is of one piece, in white light. The last number is 1 for such a wall, and 0 for one of bricks.
  plain: vec4f,
}

@group(0) @binding(0) var<uniform> wall: Wall;

const BRICK = vec3f(0.344, 0.157, 0.108);
const JOINT = vec3f(0.42, 0.38, 0.33);
const EACH = vec2f(0.2127, 0.0677);
const HALF = vec2f(0.10135, 0.02885);

fn thrown(cell: vec2f) -> f32 {
  let bits = bitcast<vec2u>(vec2i(cell));
  var all = bits.x * 0x9e3779b9u + bits.y * 0x85ebca6bu;
  all = (all ^ (all >> 15)) * 0x2c1b3c6du;
  all = (all ^ (all >> 12)) * 0x297a2d39u;
  return f32((all ^ (all >> 15)) >> 8) / 16777216.0;
}

fn waves(at: vec2f) -> f32 {
  let base = floor(at);
  let part = at - base;
  let soft = part * part * (3 - 2 * part);
  let low = mix(thrown(base), thrown(base + vec2f(1, 0)), soft.x);
  let high = mix(thrown(base + vec2f(0, 1)), thrown(base + vec2f(1, 1)), soft.x);
  return 2 * mix(low, high, soft.y) - 1;
}

@vertex
fn everywhere(@builtin(vertex_index) corner: u32) -> @builtin(position) vec4f {
  return vec4f(f32(corner & 1) * 4 - 1, f32(corner >> 1) * 4 - 1, 0, 1);
}

@fragment
fn seen(@builtin(position) corner: vec4f) -> @location(0) vec4f {
  let point = (corner.xy - wall.size / 2) * vec2f(1, -1) * wall.pixel;
  let flat = point.x * wall.right.xyz + point.y * wall.up.xyz;
  let place = (flat - wall.to_eye.xyz * flat.z / wall.to_eye.z) * wall.width;
  let at = place.xy;
  let dot_size = wall.pixel * wall.width / wall.to_eye.z;
  let row = round(at.y / EACH.y);
  let moved = at.x + 0.5 * EACH.x * abs(row % 2);
  let nth = round(moved / EACH.x);
  let own = vec2f(moved - nth * EACH.x, at.y - row * EACH.y);
  let edge = min(HALF.x - abs(own.x), HALF.y - abs(own.y)) + 0.0009 * waves(at * 210);
  let brick = smoothstep(-0.7 * dot_size, 0.7 * dot_size, edge);
  // Every brick is a little lighter or darker, but for the one in the middle.
  let one = select(1.0 + 0.24 * (thrown(vec2f(nth, row)) - 0.45), 1.0, nth == 0 && row == 0);
  var grain = 0.0;
  for (var octave = 0; octave < 7; octave += 1) {
    let fine = 60.0 * pow(2.1, f32(octave));
    grain += 0.05 * waves(at * fine + 31 * f32(octave)) * (1 - smoothstep(0.25, 0.6, fine * dot_size));
  }
  var wash = mix(JOINT * (1 + 1.2 * grain), BRICK * one * (1 + grain), brick);
  wash *= 1 - 0.45 * (1 - smoothstep(0.0, 0.004, abs(edge))) * step(own.y, 0.0) * (1 - brick * 0.7);
  wash = mix(wash, wall.plain.rgb * (1 + grain), wall.plain.w);
  let natural = wash * wall.light;
  let lines = mix(JOINT, BRICK, brick) * (1 - 0.6 * (1 - smoothstep(0.0, max(0.0012, 1.2 * dot_size), abs(edge))));
  let inked = mix(lines, wall.plain.rgb, wall.plain.w);
  return vec4f(mix(natural, inked, wall.inked), 1);
}
