// The plain ground: square tiles, each raised by heights of its own, and shaded from the same heights.

@group(0) @binding(0) var<uniform> eye: Eye;
// Heights are whole steps, and no chip blends those. So the shader does it.
@group(0) @binding(1) var heights: texture_2d_array<i32>;
@group(0) @binding(2) var by_itself: sampler;
// Each pixel names one history of its tile, and a list says what every history shows on the date of the picture.
@group(0) @binding(3) var histories: texture_2d_array<u32>;
@group(0) @binding(4) var<storage, read> shown: array<vec4f>;
// How much of the sky the hills further off leave open, at half the size.
@group(0) @binding(5) var sky: texture_2d_array<f32>;
@group(0) @binding(6) var between_pixels: sampler;

// How many tiles lie side by side, and how many small squares along the side of one.
override TILES_ACROSS: u32;
override SQUARES: u32;
// The side of a tile and the height of the tallest hill, in metres, and how many steps of height make a metre.
override SIDE: f32;
override TALLEST: f32;
override STEPS_A_METRE: f32;
// How many histories a tile has.
override HISTORIES: u32;

struct Seen {
  @builtin(position) place: vec4f,
  @location(0) point: vec3f,
  // Where in the tile the point lies, as shares of its side.
  @location(1) within: vec2f,
  @location(2) @interpolate(flat) tile: u32,
}

@vertex
fn raised(@builtin(vertex_index) vertex: u32, @builtin(instance_index) tile: u32) -> Seen {
  let corner = vec2u(vertex % (SQUARES + 1), vertex / (SQUARES + 1));
  let pixels = textureDimensions(heights).x;
  // The last corner of a tile is the first of the next, and the heights of every tile join up.
  let steps = textureLoad(heights, (corner * (pixels / SQUARES)) % pixels, tile, 0).r;
  let within = vec2f(corner) / f32(SQUARES);
  let tiles = vec2f(vec2u(tile % TILES_ACROSS, tile / TILES_ACROSS)) + within;
  let point = vec3f((tiles - 0.5 * f32(TILES_ACROSS)) * SIDE, f32(steps) / STEPS_A_METRE);
  return Seen(in_picture(point, eye), point, within, tile);
}

// A smooth curve goes near four values in a row. These say how much each of them counts at a share of the way between
// the middle two: for the curve itself, for how it leans, and for how it bends.
fn counts(at: f32) -> vec4f {
  let left = 1 - at;
  return vec4f(left * left * left, 4 - 3 * at * at * (2 - at), 4 - 3 * left * left * (2 - left), at * at * at) / 6;
}
fn leans(at: f32) -> vec4f {
  let left = 1 - at;
  return vec4f(-left * left, at * (3 * at - 4), left * (4 - 3 * left), at * at) / 2;
}
fn bends(at: f32) -> vec4f {
  return vec4f(1 - at, 3 * at - 2, 1 - 3 * at, at);
}

// The sixteen heights round a place, one row after another. `first` is the last pixel before it, both ways. Four are
// read at once, round the corner where they meet.
fn heights_round(first: vec2f, pixels: f32, tile: u32) -> mat4x4f {
  let a = vec4f(textureGather(0, heights, by_itself, first / pixels, tile));
  let b = vec4f(textureGather(0, heights, by_itself, (first + vec2f(2, 0)) / pixels, tile));
  let c = vec4f(textureGather(0, heights, by_itself, (first + vec2f(0, 2)) / pixels, tile));
  let d = vec4f(textureGather(0, heights, by_itself, (first + 2) / pixels, tile));
  return mat4x4f(vec4f(a.wz, b.wz), vec4f(a.xy, b.xy), vec4f(c.wz, d.wz), vec4f(c.xy, d.xy));
}

@fragment
fn lit(seen: Seen) -> Pixel {
  let pixels = f32(textureDimensions(heights).x);
  let first = floor(seen.within * pixels);
  let share = seen.within * pixels - first;

  let round = heights_round(first, pixels, seen.tile);
  let curve = counts(share.x) * round;
  // From steps for each pixel to metres for each metre.
  let steep = pixels / (SIDE * STEPS_A_METRE);
  let lean = steep * vec2f(dot(leans(share.x) * round, counts(share.y)), dot(curve, leans(share.y)));
  let bend = steep * (dot(bends(share.x) * round, counts(share.y)) + dot(curve, bends(share.y)));
  let faces = normalize(vec3f(-lean, 1));
  // A hollow sees less of the sky than a ridge does.
  let open = clamp(1 - 4 * bend, 0.5, 1.2) * textureSampleLevel(sky, between_pixels, seen.within, seen.tile, 0).r;

  let names = seen.tile * HISTORIES + textureGather(0, histories, by_itself, (first + 1) / pixels, seen.tile);
  let near = mix(shown[names.w], shown[names.z], share.x);
  let far = mix(shown[names.x], shown[names.y], share.x);
  let paint = mix(near, far, share.y).rgb;
  return Pixel(vec4f(paint * (0.25 * open + 0.75 * max(dot(faces, eye.lamp), 0)), 1), seen.tile + 1);
}

// The same ground with the least that a pixel can do. It tells what the rest costs.
@fragment
fn plain(seen: Seen) -> Pixel {
  let slope = cross(dpdx(seen.point), dpdy(seen.point));
  let faces = normalize(slope * sign(slope.z));
  let paint = mix(vec3f(0.31, 0.36, 0.24), vec3f(0.62, 0.55, 0.42), seen.point.z / TALLEST);
  return Pixel(vec4f(paint * light_on(faces, eye), 1), seen.tile + 1);
}
