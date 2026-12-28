// Works out a cube of billows once. It holds four patterns: two of threads, for dust, and two of clouds, for light. It can
// be laid beside itself in every direction without a seam.

@group(0) @binding(0) var billows: texture_storage_3d<rgba8unorm, write>;

// How much the billows of each size count. Each size is half of the one before.
const WEIGHTS = vec4f(0.34, 0.28, 0.22, 0.16);

@compute @workgroup_size(4, 4, 4)
fn fill(@builtin(global_invocation_id) at: vec3u) {
  let place = (vec3f(at) + 0.5) / vec3f(textureDimensions(billows));
  // Bent a little, so that the threads curl.
  let bent = fract(place + 0.05 * vec3f(billow(place, 4, 1), billow(place, 4, 2), billow(place, 4, 3)));
  textureStore(billows, at, vec4f(threads(bent, 10), threads(bent, 20), clouds(bent, 30), clouds(bent, 40)));
}

fn threads(place: vec3f, seed: u32) -> f32 {
  let ridges = 1 - abs(four(place, seed));
  return dot(WEIGHTS, ridges * ridges);
}

// These stray as far from their mean as the threads do.
fn clouds(place: vec3f, seed: u32) -> f32 {
  return 0.5 + 0.8 * dot(WEIGHTS, four(place, seed));
}

fn four(place: vec3f, seed: u32) -> vec4f {
  return vec4f(billow(place, 4, seed), billow(place, 8, seed + 1), billow(place, 16, seed + 2), billow(place, 32, seed + 3));
}

// Soft hills and hollows, from -1 to 1. At each corner of a grid a slope is thrown.
fn billow(place: vec3f, cells: u32, seed: u32) -> f32 {
  let scaled = place * f32(cells);
  let corner = vec3u(floor(scaled));
  let within = fract(scaled);
  let smoothed = within * within * within * (within * (within * 6 - 15) + 10);
  var sum = 0.0;
  for (var one = 0u; one < 8; one += 1) {
    let step = vec3u(one & 1, (one >> 1) & 1, one >> 2);
    let weights = mix(1 - smoothed, smoothed, vec3f(step));
    sum += weights.x * weights.y * weights.z * dot(slope((corner + step) % cells, seed), within - vec3f(step));
  }
  return clamp(1.5 * sum, -1, 1);
}

fn slope(corner: vec3u, seed: u32) -> vec3f {
  var bits = corner.x + corner.y * 64 + corner.z * 4096 + seed * 262144;
  bits = (bits ^ (bits >> 16)) * 0x21f0aaadu;
  bits = (bits ^ (bits >> 15)) * 0x735a2d97u;
  bits = bits ^ (bits >> 15);
  return vec3f(vec3u(bits, bits >> 10, bits >> 20) & vec3u(1023)) / 511.5 - 1;
}
