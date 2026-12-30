// Every point belongs to a volume in the world. The phase moves its knot and
// carries the seed. Neither the eye nor the order of the list chooses a point.
struct Knot {
  at: vec3f,
  spread: f32,
  heat: f32,
  strength: f32,
  seed: f32,
  contact: f32,
  x: vec3f,
  y: vec3f,
}

@group(0) @binding(0) var<uniform> eye: Eye;
@group(0) @binding(1) var<storage, read> knots: array<Knot>;
@group(0) @binding(2) var depths: texture_depth_2d;
override TRACERS: u32;

struct Ember {
  @builtin(position) position: vec4f,
  @location(0) aside: vec2f,
  @location(1) @interpolate(flat) light: vec3f,
  @location(2) @interpolate(flat) depth: f32,
}

fn scatter(base: u32) -> vec3f {
  var x = base * vec3u(3644798167u, 1597334677u, 3812015801u);
  x = (x ^ (x >> vec3u(16))) * 2246822519u;
  x = (x ^ (x >> vec3u(13))) * 3266489917u;
  return vec3f(x ^ (x >> vec3u(16))) * (1.0 / 4294967296.0);
}

@vertex
fn ember(@builtin(vertex_index) corner: u32, @builtin(instance_index) index: u32) -> Ember {
  let knot = knots[index / TRACERS];
  let seed = u32(knot.seed) * TRACERS + index % TRACERS;
  let r = scatter(seed + 1);
  let size = scatter(seed + 348713u);
  let drift = (r + scatter(seed + 81799u) - 1.0);
  let local = mat3x3f(knot.x, knot.y, cross(knot.x, knot.y));
  let in_eye = local * drift;
  let at = knot.at + in_eye * knot.spread;
  let away = 1.0 - eye.perspective * at.z;
  let aside = vec2f(vec2u(corner, corner >> 1) & vec2u(1)) * 2.0 - 1.0;
  if away <= 0.0 { return Ember(vec4f(0,0,0,1),aside,vec3f(0),0); }
  let pixel = 1.0 / min(eye.pixels.x,eye.pixels.y);
  // Most tracers are small and sharp. Fainter, wider ones supply the glow.
  let diffuse = size.x > 0.69;
  let fleck = 0.026 + 0.075 * size.y * size.y;
  let radius = knot.spread * select(fleck, mix(0.77, 0.38 + 0.32 * size.y, knot.contact), diffuse);
  let scale = radius / away;
  let wide = clamp(scale,1.35 * pixel,0.12);
  let energy = min(1.0,scale * scale / (wide * wide));
  let heat = clamp(knot.heat + 0.48 * (size.z - 0.5) - 0.32 * length(drift),0.0,1.0);
  let hue = vec3f(1.0,0.034 + 0.68 * heat * heat,0.002 + 0.22 * heat * heat * heat * heat);
  let radiance = (0.25 + 1.8 * heat) * (0.3 + 0.7 * size.y);
  let core = select(radiance, 0.015 * radiance, diffuse);
  let contact = select(3.5, 0.18, diffuse);
  let light = hue * mix(core, contact, knot.contact) * knot.strength * energy;
  let centre = at.xy / away;
  var shape = aside;
  if knot.contact > 0.0 {
    // Stretch along the projected direction of the spray. Narrow by as
    // much across it so the footprint never covers more area. The shape
    // returns smoothly to round when seen end-on.
    let direction = in_eye.xy + eye.perspective * centre * in_eye.z;
    let along = dot(aside,direction) * direction;
    let d2 = dot(direction,direction);
    let streak = 0.12 + 0.65 * size.z;
    shape += streak * (2.0 * along - aside * d2) / (d2 + 0.11);
  }
  return Ember(vec4f((centre + shape * wide) / eye.reach,0,1),aside,light,depth_of(at.z,eye));
}

@fragment
fn shine(at: Ember) -> @location(0) vec4f {
  let d = dot(at.aside,at.aside);
  if d >= 1.0 || textureLoad(depths,vec2u(at.position.xy),0) > at.depth { discard; }
  let density = (1.0 - d) * (1.0 - d);
  // Hot gas adds light to the same exposure. It cannot illuminate through
  // an opaque surface and it leaves the ink channel untouched.
  return vec4f(at.light * density * density,0);
}
