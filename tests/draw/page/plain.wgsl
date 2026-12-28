// A pass of a fixed weight, made of the same sorts of work as a globe was on 28 December 2026, in about the same shares:
// storms that turn a place, readings of a brick, steps through air, and whole numbers. How long it takes says how fast a
// machine is at that moment. Nothing may be changed here, or every mark that rests on it changes too.

@group(0) @binding(0) var brick: texture_3d<f32>;
@group(0) @binding(1) var round_again: sampler;

// These could be plain constants. But then a compiler works out some of the storms beforehand, and leaves that work away.
override STORMS = 9;
override READINGS = 16;
override STEPS = 12;

struct Out {
  @location(0) one: u32,
  @location(1) four: vec4u,
}

@vertex
fn whole(@builtin(vertex_index) corner: u32) -> @builtin(position) vec4f {
  return vec4f(vec2f(vec2u(corner << 1, corner) & vec2u(2)) * 2 - 1, 0, 1);
}

@fragment
fn work(@builtin(position) pixel: vec4f) -> Out {
  var at = normalize(vec3f(pixel.xy / 200 - 0.8, 1));
  for (var storm = 0; storm < STORMS; storm += 1) { at = turned(at, storm); }

  let finer = mat3x3f(0.86, 1.39, -0.63, -1.11, 1.07, 0.83, 1.04, -0.01, 1.41);
  var grid = mat3x3f(1.3, 0, 0, 0, 1.3, 0, 0, 0, 1.3);
  var size = 0.004;
  var sum = vec4f(0);
  for (var reading = 0; reading < READINGS; reading += 1) {
    let one = textureSampleLevel(brick, round_again, (grid * at + 0.01 * sum.xyz) / 6, log2(16 * size));
    sum = 0.8 * sum + vec4f(one.xyz * grid, one.w) * smoothstep(-0.5, 0.4, one.w + 0.1 * sum.w);
    grid = finer * grid;
    size *= 1.3;
  }

  let way = normalize(vec3f(0.3 * at.xy, -1));
  var gone = vec3f(0);
  var comes = vec3f(0);
  for (var step = 0; step < STEPS; step += 1) {
    let place = at + (0.02 - 0.0016 * f32(step)) * way;
    let far = length(place);
    let here = vec3f(0.3, 0.7, 1.7) * exp(-(far - 0.99) / 0.0013) + 0.3 * exp(-(far - 0.99) / 0.0002);
    let rise = dot(place, vec3f(0.48, 0.6, 0.64)) / far;
    let lit = exp(-vec3f(0.05, 0.1, 0.25) * thick(far, rise, 0.0013) - 0.02 * thick(far, rise, 0.0002));
    comes += exp(-gone - 0.5 * here) * lit * here;
    gone += here;
  }

  let steps = vec4u(round(saturate(abs(sum) + vec4f(sqrt(saturate(comes)), 0)) * 255));
  let halves = vec2u(round(saturate(abs(at.xy)) * 65535));
  return Out(halves.x | (halves.y << 16), vec4u(steps.x | (steps.y << 8), steps.z | (steps.w << 8), halves));
}

// What a storm does to a place: it is told where the storm lies by whole numbers that are mixed, and turned if it is near.
fn turned(at: vec3f, storm: i32) -> vec3f {
  var mixed = bitcast<vec3u>(vec3i(storm, 11, 5)) * 1664525u + 1013904223u;
  for (var time = 0; time < 2; time += 1) {
    mixed.x += mixed.y * mixed.z;
    mixed.y += mixed.z * mixed.x;
    mixed.z += mixed.x * mixed.y;
    mixed ^= mixed >> vec3u(16);
  }
  let dice = vec3f(mixed >> vec3u(8)) / 16777216;
  let turn = 6.2831853 * dice.x;
  let north = 0.3 + 0.5 * dice.y;
  let middle = vec3f(sqrt(1 - north * north) * vec2f(cos(turn), sin(turn)), north);
  let near = dot(at - middle, at - middle) / 0.01;
  if near > 9 { return at; }
  let wound = 3.6 * exp(-1.6 * sqrt(near + 0.02));
  return at * cos(wound) + cross(middle, at) * sin(wound) + middle * dot(middle, at) * (1 - cos(wound));
}

// How much air lies between a place and a lamp.
fn thick(far: f32, rise: f32, high: f32) -> f32 {
  let from_middle = far / high;
  let root = sqrt(from_middle);
  let level = exp(min(1 / high - from_middle, 0));
  if rise >= 0 { return root / (root * rise + 1) * level; }
  let closest = sqrt(1 - rise * rise) * from_middle;
  return 2 * sqrt(closest) * exp(min(1 / high - closest, 60)) - root / (1 - root * rise) * level;
}
