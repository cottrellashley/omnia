// The plain ground: square tiles, each raised by a picture of heights of its own.

@group(0) @binding(0) var<uniform> eye: Eye;
@group(0) @binding(1) var heights: texture_2d_array<f32>;

// How many tiles lie side by side, and how many small squares along the side of one.
override TILES_ACROSS: u32;
override SQUARES: u32;
// The side of a tile and the height of the tallest hill, in metres.
override SIDE: f32;
override TALLEST: f32;

struct Seen {
  @builtin(position) place: vec4f,
  @location(0) point: vec3f,
  @location(1) @interpolate(flat) tile: u32,
}

@vertex
fn raised(@builtin(vertex_index) vertex: u32, @builtin(instance_index) tile: u32) -> Seen {
  let corner = vec2u(vertex % (SQUARES + 1), vertex / (SQUARES + 1));
  let pixels = textureDimensions(heights).x;
  // The last corner of a tile is the first of the next, and the heights of every tile join up.
  let height = textureLoad(heights, (corner * (pixels / SQUARES)) % pixels, tile, 0).r * TALLEST;
  let tiles = vec2f(vec2u(tile % TILES_ACROSS, tile / TILES_ACROSS)) + vec2f(corner) / f32(SQUARES);
  let point = vec3f((tiles - 0.5 * f32(TILES_ACROSS)) * SIDE, height);
  return Seen(in_picture(point, eye), point, tile);
}

@fragment
fn lit(seen: Seen) -> Pixel {
  let slope = cross(dpdx(seen.point), dpdy(seen.point));
  let faces = normalize(slope * sign(slope.z));
  let paint = mix(vec3f(0.31, 0.36, 0.24), vec3f(0.62, 0.55, 0.42), seen.point.z / TALLEST);
  return Pixel(vec4f(paint * light_on(faces, eye), 1), seen.tile + 1);
}
