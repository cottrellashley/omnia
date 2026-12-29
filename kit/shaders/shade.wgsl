// Shadows near the ground: the ground as its brightest lamp sees it, and how much of that lamp a point sees. The lamp
// stands so far off that all its light comes one way.
//
// `engine/shared/shade.ts` works out the numbers. Whatever throws shadows is drawn into the picture of the lamp with
// `in_lamps_picture`. The picture holds how near to the lamp the nearest thing lies, from 0 to 1.

struct Shade {
  // The axes of the picture of the lamp, as the eye sees them: to its right, up, and toward the lamp. Each is 1 long.
  right: vec3f,
  // Where that picture begins on each axis, in widths from the middle of the picture of the eye.
  left: f32,
  up: vec3f,
  bottom: f32,
  toward: vec3f,
  back: f32,
  // One over how wide, how high and how deep it is, in widths.
  per: vec3f,
  // How many pixels it has along a side. It is 0 while nothing throws a shadow.
  side: f32,
}

// Where a point lands in the picture of the lamp: from 0 to 1 to the right, up, and toward the lamp.
fn in_lamps_picture(point: vec3f, shade: Shade) -> vec3f {
  let begins = vec3f(shade.left, shade.bottom, shade.back);
  return (vec3f(dot(point, shade.right), dot(point, shade.up), dot(point, shade.toward)) - begins) * shade.per;
}

// The same as a place that a vertex stage gives back.
fn drawn_for_lamp(point: vec3f, shade: Shade) -> vec4f {
  let at = in_lamps_picture(point, shade);
  return vec4f(at.xy * 2 - 1, at.z, 1);
}

// How much of the lamp a point sees, from 0 to 1.
// `faces`: which way its surface faces, and `pixel`: how wide a pixel of the picture of the eye is there, in widths.
//
// The picture of the lamp says of each of its pixels whether light passes there. Four by four of them are laid over each
// other softly, so the line between light and shade runs straight through the steps of its pixels. How fast that changes
// from one pixel of the eye to the next says how far off the line is. So the line is sharp from every distance, and a
// pixel wide.
fn lamp_seen(point: vec3f, faces: vec3f, pixel: f32, shade: Shade, picture: texture_depth_2d, plain: sampler) -> f32 {
  if shade.side == 0 { return 1; }
  let at = in_lamps_picture(point, shade);
  let place = vec2f(at.x, 1 - at.y) * shade.side;
  if any(place < vec2f(2)) || any(place > vec2f(shade.side - 2)) { return 1; }
  // The surface runs aslant through the picture of the lamp. Each pixel there is held against the depth that the surface
  // has in that very pixel, so a lit wall throws no shadow on itself.
  let turned = vec3f(dot(faces, shade.right), dot(faces, shade.up), max(dot(faces, shade.toward), GRAZES));
  let runs = vec2f(-turned.x / shade.per.x, turned.y / shade.per.y) * shade.per.z / (turned.z * shade.side);
  let near = at.z + 2 * STEP_OF_DEPTH + SLACK * (abs(runs.x) + abs(runs.y));
  let first = floor(place - 0.5);
  let part = place - 0.5 - first;
  let across = soft(part.x);
  let down = soft(part.y);
  let across_grows = soft_grows(part.x);
  let down_grows = soft_grows(part.y);
  var seen = 0.0;
  var grows = vec2f(0);
  for (var y = 0u; y < 4; y += 2) {
    for (var x = 0u; x < 4; x += 2) {
      // The corner that the four pixels share.
      let corner = first + vec2f(vec2u(x, y));
      let held = textureGather(picture, plain, corner / shade.side);
      let off = corner - place;
      let own = near + dot(runs, off) + vec4f(-runs.x + runs.y, runs.x + runs.y, runs.x - runs.y, -runs.x - runs.y) / 2;
      // Land that lies lower than all that throws a shadow lies behind the picture of the lamp. Where nothing is drawn, that
      // holds 0, and light passes there however deep the land is.
      let light = select(vec4f(0), vec4f(1), held <= max(own, vec4f(0)));
      // Below on the left, below on the right, above on the right, above on the left.
      let sides = vec4f(across[x], across[x + 1], across[x + 1], across[x]);
      let heights = vec4f(down[y + 1], down[y + 1], down[y], down[y]);
      seen += dot(light, sides * heights);
      grows.x += dot(light, vec4f(across_grows[x], across_grows[x + 1], across_grows[x + 1], across_grows[x]) * heights);
      grows.y += dot(light, sides * vec4f(down_grows[y + 1], down_grows[y + 1], down_grows[y], down_grows[y]));
    }
  }
  // One pixel of the eye to the right on this surface, and one down.
  let steep = max(faces.z, GRAZES);
  let right = pixel * vec3f(1, 0, -faces.x / steep);
  let below = pixel * vec3f(0, -1, faces.y / steep);
  let steps = shade.side * vec2f(shade.per.x, -shade.per.y);
  let changes = vec2f(
    dot(grows, steps * vec2f(dot(right, shade.right), dot(right, shade.up))),
    dot(grows, steps * vec2f(dot(below, shade.right), dot(below, shade.up))),
  );
  return saturate((seen - 0.5) / max(length(changes), 0.0001) + 0.5);
}
// Light that comes more along a surface than this is no light on it.
const GRAZES = 0.04;
// The picture of the lamp holds depths in steps of this.
const STEP_OF_DEPTH = 1.0 / 65535;
// How far a surface may lie behind itself, in pixels of the lamp. The way that it faces is kept in steps.
const SLACK = 0.12;

// How much each of four pixels in a row counts for a place between the second and the third of them.
fn soft(part: f32) -> array<f32, 4> {
  let left = 1 - part;
  return array<f32, 4>(
    left * left * left / 6,
    (4 - 6 * part * part + 3 * part * part * part) / 6,
    (4 - 6 * left * left + 3 * left * left * left) / 6,
    part * part * part / 6,
  );
}

// How fast that grows as the place moves on.
fn soft_grows(part: f32) -> array<f32, 4> {
  let left = 1 - part;
  return array<f32, 4>(
    -left * left / 2,
    part * (1.5 * part - 2),
    left * (2 - 1.5 * left),
    part * part / 2,
  );
}
