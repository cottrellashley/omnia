// Draws each member of a swarm as a point of light: a bright core, and round it a wide faint glare. That a point has these
// two, and that its size goes by the light that arrives, is taken from OpenSpace (modules/space/shaders/star_fs.glsl).
// A galaxy that comes near enough to have a size is drawn as a small leaning disc.

struct Star {
  at: vec2f,
  away: f32,
  light: u32,
  radius: f32,
  lean: u32,
  own: u32,
}

struct Lens {
  // Half the size of the picture in pixels.
  half: vec2f,
  // How far the core reaches, in pixels.
  core: f32,
  // The light of the glare in the middle of a point, as a share of that of its core.
  glare: f32,
}

@group(0) @binding(0) var<uniform> lens: Lens;
@group(0) @binding(1) var<storage, read> stars: array<Star>;

struct Drawn {
  @builtin(position) place: vec4f,
  // From the middle of the point, in reaches of its core. For a disc in its radii, along its two axes.
  @location(0) off: vec2f,
  @location(1) @interpolate(flat) light: vec3f,
  // How far out its glare is cut off.
  @location(2) @interpolate(flat) edge: f32,
  // How much of it is drawn as a disc, how round that looks, how it is wound, and how much of it lies in arms.
  @location(3) @interpolate(flat) disc: vec4f,
}

const TOGETHER = 64;
const TURN = 6.283185307179586;

@vertex
fn corner(@builtin(vertex_index) corner: u32, @builtin(instance_index) group: u32) -> Drawn {
  let star = stars[group * TOGETHER + corner / 4];
  if (star.light == 0) { return Drawn(vec4f(9, 9, 0, 1), vec2f(), vec3f(), 1, vec4f()); }
  let light = unpacked(star.light);
  let off = vec2f(f32(corner & 1), f32((corner >> 1) & 1)) * 2 - 1;
  let radius = star.radius * 2 * min(lens.half.x, lens.half.y);
  let is_disc = smoothstep(2.0, 4.0, radius / lens.core);
  if (is_disc > 0) {
    let lean = unpack2x16unorm(star.lean);
    // Even from its edge a galaxy looks as thick as an eighth of its width.
    let round = max(sqrt(lean.y * lean.y + 0.016), 1.5 * lens.core / radius);
    let turn = (lean.x - 0.5) * TURN;
    let short_way = vec2f(cos(turn), sin(turn));
    let long_way = vec2f(-short_way.y, short_way.x);
    let reaches = off * 1.25;
    let way = radius * (reaches.x * long_way + reaches.y * round * short_way);
    let wound = f32(star.own & 1023) / 1023;
    let armed = f32((star.own >> 10) & 1023) / 1023;
    // Its light is shared out over all of it.
    var shared_out = light * lens.core * lens.core * TURN / (radius * radius * round * 0.36);
    // One that lies right before the eye is no brighter than its paper would be. It keeps its shape, and burns out nowhere.
    shared_out *= min(1, 1.6 / max(shared_out.r, max(shared_out.g, shared_out.b)));
    return Drawn(vec4f(star.at + way / lens.half, 0, 1), reaches, shared_out, 1, vec4f(is_disc, round, wound, armed));
  }
  let most = max(light.r, max(light.g, light.b));
  // The core is gone at three reaches. The glare goes on for as long as it can be seen.
  let edge = max(3.2, min(GLARE * pow(lens.glare * most * 300, 1 / 3.0), 60));
  return Drawn(vec4f(star.at + edge * off * lens.core / lens.half, 0, 1), edge * off, light, edge, vec4f());
}

// The glare is half as bright as in its middle about this far out, in reaches of the core.
const GLARE = 2.6;

@fragment
fn point(star: Drawn) -> @location(0) vec4f {
  let square = dot(star.off, star.off);
  if (star.disc.x > 0) { return vec4f(1 - exp(-star.light * disc(star.off, star.disc)), 0); }
  let shine = exp(-square / 2) + lens.glare * (glare(square) - glare(star.edge * star.edge));
  return vec4f(star.light * max(shine, 0), 0);
}

// A small galaxy: old and golden in the middle, and young and blue in its arms.
fn disc(at: vec2f, disc: vec4f) -> vec3f {
  let out = length(at);
  let round = atan2(at.y, at.x);
  let armed = smoothstep(0.35, 0.6, disc.w);
  let wave = cos(2 * (round + 2.6 * log(out + 0.04)) + disc.z * TURN);
  let arms = 1 + 0.75 * armed * smoothstep(0.08, 0.3, out) * wave;
  let flat = exp(-4.2 * out) * smoothstep(1.2, 0.75, out) * arms;
  let middle = mix(1.4, 0.5, armed) * exp(-out * out / 0.012);
  return middle * vec3f(1.15, 0.98, 0.72) + flat * mix(vec3f(1.08, 0.98, 0.82), vec3f(0.86, 1, 1.22), armed * smoothstep(0.05, 0.4, out));
}

fn glare(square: f32) -> f32 {
  let out = 1 + square / (GLARE * GLARE);
  return 1 / (out * sqrt(out));
}

fn unpacked(bits: u32) -> vec3f {
  let parts = vec3f(f32(bits & 511), f32((bits >> 9) & 511), f32((bits >> 18) & 511));
  return parts * exp2(f32(i32(bits >> 27) - 15 - 9));
}
