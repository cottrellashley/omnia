// Asks for the places of many points at once, and writes down what the shader says of each.

// A pixel, and the ball that it looks at. The eye sees flat.
struct Asked {
  // The axes that the tiles are cut along, as the eye sees them.
  axes: mat3x3f,
  middle: MiddleOn,
  // The middle of the ball in widths, and its radius.
  at: vec3f,
  radius: f32,
  pixel: vec2f,
  // The square of the way to the middle of the ball, less the square of the radius.
  beyond: f32,
  level: u32,
  // For each face, the middle of the picture on its tiles.
  on: array<MiddleOnTiles, 6>,
  // For each face, the first tile that is shown.
  first: array<vec2u, 6>,
  // The place is asked for on the tile that lies so many levels over this one as well.
  levels: u32,
  // Four pixels of a grid, as they would lie round the place.
  four: vec4f,
}

struct Told {
  cube_share: vec2f,
  steps: vec3f,
  face: u32,
  place: OnTile,
  over: OnTile,
  four: Four,
}

@group(0) @binding(0) var<storage, read> asked: array<Asked>;
@group(0) @binding(1) var<storage, read_write> told: array<Told>;

@compute @workgroup_size(64) fn ask(@builtin(global_invocation_id) id: vec3u) {
  if id.x >= arrayLength(&asked) { return; }
  let one = asked[id.x];
  let b = one.at.z;
  let c = dot(one.pixel, one.pixel - 2 * one.at.xy) + one.beyond;
  let deep = meets_at(1, b, c, sqrt(max(b * b - c, 0)));
  let moved = vec3f(one.pixel, -deep) / one.radius * one.axes;

  let near = near_on_cube(one.middle, moved);
  let face = near.cube.face;
  let place = on_tile(one.on[face], near.grown, one.first[face], one.level);
  let four = four_round(place, 256);
  told[id.x] = Told(
    near.cube.share,
    steps_in(one.four / 255, four.share),
    face,
    place,
    over_tile(place, one.first[face], one.levels),
    four,
  );
}
