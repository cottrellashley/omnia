// Draws the glare round the lamps in a picture, as an eye or a camera has it. It comes about in the eye and not out there,
// so it lies over everything. What hides a part of a lamp takes as much away from its glare.

struct Glare {
  // Where the lamp is, counted from the middle of the picture, and its radius.
  at: vec3f,
  radius: f32,
  light: vec3f,
  // How far its glare is drawn, in widths of the picture.
  reach: f32,
  // The colour of the glare far out.
  tint: vec3f,
  // How golden the glass is that the lamp is seen through from close by, from 0 to 1.
  golden: f32,
  // How flat the lamp is, as kit/shaders/pressed.wgsl reads it.
  pressed: vec3f,
}

@group(0) @binding(0) var<uniform> eye: Eye;
@group(0) @binding(1) var<storage, read> glares: array<Glare>;
@group(0) @binding(2) var depths: texture_depth_2d;

struct OnGlare {
  @builtin(position) position: vec4f,
  @location(0) aside: vec2f,
  @location(1) @interpolate(flat) glare: u32,
  // The radius of the lamp as the picture shows it, and how much of the lamp is to be seen.
  @location(2) @interpolate(flat) radius: f32,
  @location(3) @interpolate(flat) seen: f32,
}

@vertex
fn square(@builtin(vertex_index) corner: u32, @builtin(instance_index) which: u32) -> OnGlare {
  let glare = glares[which];
  let away = 1 - eye.perspective * glare.at.z;
  let aside = (vec2f(vec2u(corner, corner >> 1) & vec2u(1)) * 2 - 1) * glare.reach;
  // A lamp behind the eye has no glare in the picture.
  if away <= 0 { return OnGlare(vec4f(0, 0, 0, 1), aside, which, 0, 0); }
  let middle = glare.at.xy / away;
  // The eye sees less than half of a ball that is near, and the edge of what it sees stands nearer than the middle. So it
  // is drawn wider than a disc through its middle would be.
  let nearer = eye.perspective * glare.radius;
  let radius = glare.radius / sqrt(max(away * away - nearer * nearer, 1e-6));
  return OnGlare(vec4f((middle + aside) / eye.reach, 0, 1), aside, which, radius, left_of_lamp(glare, middle, radius));
}

const LOOKS = 24u;

// How much of a lamp nothing hides, by a look at 24 places of its disc.
fn left_of_lamp(glare: Glare, middle: vec2f, radius: f32) -> f32 {
  // The disc of a lamp far off is smaller than a pixel. So that its glare does not go out at once, it counts as larger.
  let wide = max(radius, 3 * pixel_at(0, eye));
  let front = depth_of(glare.at.z + glare.radius, eye) * 1.00001;
  var seen = 0.0;
  for (var look = 0u; look < LOOKS; look += 1) {
    let far = wide * sqrt((f32(look) + 0.5) / f32(LOOKS));
    // Each lies a golden angle further round than the one before, so they are spread evenly over the disc.
    let turn = 2.3999632 * f32(look);
    let place = middle + far * vec2f(cos(turn), sin(turn));
    let at = (place / eye.reach * vec2f(1, -1) * 0.5 + 0.5) * eye.pixels;
    let is_outside = any(at < vec2f(0)) || any(at >= eye.pixels);
    if is_outside || textureLoad(depths, vec2u(clamp(at, vec2f(0), eye.pixels - 1)), 0) <= front { seen += 1; }
  }
  return seen / f32(LOOKS);
}

// How far from the middle of a lamp the eye looks past it, in its radii: 1 at its very edge. `aside` is where it looks,
// counted from where the picture shows that middle. A flat lamp is round in a room that is drawn out along its poles, and
// lengths are counted there.
fn out_of_lamp(glare: Glare, aside: vec2f) -> f32 {
  let away = 1 - eye.perspective * glare.at.z;
  // Where the look passes as deep as the middle, and which way it goes on from there.
  let there = vec3f(aside * away, 0);
  let way = vec3f(-eye.perspective * (glare.at.xy / away + aside), 1);
  let along = vec2f(dot(there, glare.pressed), dot(way, glare.pressed));
  let nearer = dot(there, way) + along.x * along.y;
  let square = dot(there, there) + along.x * along.x - nearer * nearer / (dot(way, way) + along.y * along.y);
  return sqrt(max(square, 0)) / glare.radius;
}

@fragment
fn draw(at: OnGlare) -> @location(0) vec4f {
  let glare = glares[at.glare];
  let radius = at.radius;
  let far = length(at.aside);
  let out = out_of_lamp(glare, at.aside);
  // How far outside of the edge of the lamp. That lies as much nearer to its middle as this place lies further out.
  let beyond = max(far - far / max(out, 1e-6), 0);
  // From far off a lamp is a white and burning point. Up close its face can be seen, and there is less glare round it.
  let close = smoothstep(0.012, 0.16, radius);
  let fills = smoothstep(0.16, 0.6, radius);
  let near = mix(2.6, 0.42, close) * pow(1 + beyond / (0.007 + mix(0.22, 0.13, close) * radius), -3);
  let wide = mix(0.2, 0.1, close) * (1 - 0.6 * fills) / (1 + pow(beyond / (0.016 + mix(0.8, 0.42, close) * radius), 2.4));
  let ends = 1 - smoothstep(0.2 * glare.reach, glare.reach, far);
  // Its face is bright by itself.
  let face = mix(1.0, 0.1, close * smoothstep(1.004, 0.99, out));
  // The further out, the more the glare takes on its own colour. An eye that can bear to see the face wears a golden glass.
  let deep = glare.tint * mix(vec3f(1), vec3f(1, 0.82, 0.4), close * glare.golden);
  let near_colour = mix(deep, glare.light, saturate(0.6 * near) * (1 - 0.8 * close));
  return vec4f(at.seen * ends * ends * face * (near_colour * near + deep * wide), 0);
}
