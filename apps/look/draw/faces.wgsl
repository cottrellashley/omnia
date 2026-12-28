// The surfaces that the washes are laid on. Each face says how far a pixel is from its own edges, so that a wash can
// stop short of a stroke and gather along it, as wet colour does.

@group(1) @binding(0) var blots: texture_2d<f32>;
@group(1) @binding(1) var smooth_out: sampler;

struct Corner {
  @location(0) place: vec3f,
  // Which way the face looks, and what it is.
  @location(1) facing: vec4f,
  // The colour of its wash, and how thickly it lies.
  @location(2) wash: vec4f,
  // How far it is to each of up to four edges, in metres.
  @location(3) edges: vec4f,
  @location(4) years: vec2f,
  @location(5) rise: vec2f,
  @location(6) thing: u32,
  // Its level, how far it lies in front of the ground, what it is made of, and its glow.
  @location(7) manner: vec4u,
}

struct Face {
  @builtin(position) place: vec4f,
  @location(0) edges: vec4f,
  @location(1) at: vec3f,
  @location(2) @interpolate(flat) facing: vec4f,
  @location(3) wash: vec4f,
  @location(4) @interpolate(flat) thing: u32,
  @location(5) @interpolate(flat) manner: vec4u,
}

@vertex
fn stood(corner: Corner) -> Face {
  let soaked = soaked_in(corner.manner.x);
  let is_cut = (corner.manner.z & 7u) == 5;
  let opened = clamp((eye.opened - corner.years.x) / 0.9, 0, 1);
  let share = min(risen(corner.years), select(1.0, soaked, is_small(corner.manner.z)));
  if (select(share < 0 || soaked <= 0, opened <= 0, is_cut)) {
    return Face(NOWHERE, vec4f(0), vec3f(0), vec4f(0), vec4f(0), 0, vec4u(0));
  }
  var at = raised(corner.place, corner.rise, share);
  // The cut face of a block grows from its middle to its joints.
  if (is_cut) {
    let along = normalize(vec3f(-corner.facing.y, corner.facing.x, 0));
    at = corner.place - (1 - opened) * (along * corner.rise.x + vec3f(0, 0, corner.rise.y));
  }
  let place = seen(at) + vec3f(0, 0, f32(corner.manner.y) * 0.05);
  let wash = vec4f(corner.wash.rgb, corner.wash.a * soaked);
  return Face(clipped(place), corner.edges, at, corner.facing, wash, corner.thing, corner.manner);
}

// Leaves and other small things rise from the ground when they are large enough to be read.
fn is_small(made: u32) -> bool {
  let stuff = made & 7u;
  return stuff == 2 || stuff == 6;
}

// How far the wash of a small thing has soaked in at the width of the picture.
fn soaked_in(level: u32) -> f32 {
  return select(grown_at(f32(level) / 16), 1.0, level == 0);
}

struct Painted {
  // The colour of the wash on white paper, and how much light comes from the thing itself.
  @location(0) wash: vec4f,
  // Which way it looks.
  @location(1) facing: vec4f,
  @location(2) thing: u32,
}

@fragment
fn painted(face: Face) -> Painted {
  // Blots of the wash, which lie on the ground and on the walls and are always about as large on the screen.
  let on_face = select(face.at.xy, vec2f(face.at.x + face.at.y, face.at.z), face.facing.z < 0.3);
  let blot = blots_at(on_face);
  let pixel = 1.0 / (eye.a_metre * eye.half_inner.y / eye.half_screen.y);
  let edge = min(min(face.edges.x, face.edges.y), min(face.edges.z, face.edges.w)) / pixel;
  // The wash stops a little short of the stroke, and gathers there.
  let size = 0.25 * exp2(f32(face.manner.z >> 3u) / 2.5) / pixel;
  let is_cut = (face.manner.z & 7u) == 5;
  let ragged = select((0.55 + 1.1 * blot.y) * clamp(size / 14 - 0.25, 0, 1), 0.0, is_cut);
  let laid = smoothstep(ragged - 0.45, ragged + 0.45, edge + 0.6 * step(ragged, 0));
  let gathered = 0.22 * (1 - smoothstep(ragged + 0.4, ragged + 3.4, edge));
  let thick = clamp(face.wash.a * (0.80 + 0.42 * blot.x + gathered) , 0, 1.35) * laid;
  let colour = pow(max(face.wash.rgb, vec3f(0.02)), vec3f(thick));
  // The ground is told apart, because its shade is hatched by a rule.
  let made = face.manner.z & 7u;
  let stuff = select(select(0.0, 1.0, made == 1), 0.34, made == 2);
  return Painted(vec4f(colour, f32(face.manner.w) / 255), vec4f(face.facing.xyz * 0.5 + 0.5, stuff), face.thing);
}

// Two sizes of blots, one twice the other, are blended as the view zooms. So a blot never slides, and never grows
// large.
fn blots_at(place: vec2f) -> vec2f {
  let level = log2(eye.a_metre) - log2(eye.pen);
  let share = fract(level);
  let size = exp2(floor(level)) / 700.0;
  let fine = textureSampleLevel(blots, smooth_out, place * size * 2, 0).rg;
  let coarse = textureSampleLevel(blots, smooth_out, place * size, 0).rg;
  return mix(coarse, fine, share);
}

// The same faces as the lamp sees them.
@vertex
fn shading(corner: Corner) -> @builtin(position) vec4f {
  let soaked = soaked_in(corner.manner.x);
  let share = min(risen(corner.years), select(1.0, soaked, is_small(corner.manner.z)));
  if (share < 0 || soaked <= 0 || corner.manner.y > 0 || (corner.manner.z & 7u) == 5) { return NOWHERE; }
  return eye.to_lamp * vec4f(raised(corner.place, corner.rise, share), 1);
}
