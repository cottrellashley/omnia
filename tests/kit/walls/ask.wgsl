// Asks what the kit makes of a wall, or of a single thing on it, for each pixel of a picture. The answers are numbers.

struct Asked {
  // The spot of the wall that the first pixel shows, along the wall and up it, and how large a pixel is there, in metres.
  begins: vec2f,
  pixel: vec2f,
  // What lies one metre behind the wall is seen so far along it, and so far up.
  behind: vec2f,
  // Where the wall begins and ends, in metres over the ground.
  walls: vec2f,
  // The way to the lamp: along the wall, up it, and out of it.
  lamp: vec3f,
  // How long the edge of the wall is, in metres.
  edge: f32,
  colour: vec3f,
  // How high a floor is, in metres, and how many bays there are.
  floor_high: f32,
  // A thing on the wall: its middle, half of its size, and how far it stands out or lies back, in metres.
  thing: vec4f,
  deep: f32,
  bays: f32,
  // How wide a line of the pen is, in metres, and how much of the picture is ink and colour.
  pen: f32,
  inked: f32,
  // So many pixels lie in a row.
  across: u32,
  seed: i32,
  sort: u32,
  // How deep a level roof lies inside its rim, in metres, or 0.
  rim: f32,
}

@group(0) @binding(0) var<uniform> asked: Asked;
@group(0) @binding(1) var<storage, read_write> answers: array<Painted>;
@group(0) @binding(2) var round_again: sampler;
@group(0) @binding(3) var brick: texture_3d<f32>;
@group(0) @binding(4) var ranges: texture_3d<f32>;
@group(0) @binding(5) var cells: texture_3d<f32>;

override CLOSE: bool;

fn there(pixel: vec2u) -> OnWall {
  var on: OnWall;
  on.at = asked.begins + vec2f(pixel) * asked.pixel;
  on.pixel = asked.pixel;
  on.behind = asked.behind;
  on.walls = asked.walls;
  on.edge = asked.edge;
  on.area = 10 * asked.edge;
  on.colour = asked.colour;
  on.seed = asked.seed;
  on.own = strewn(vec3i(on.seed, 1, 1));
  on.lamp = asked.lamp;
  on.pen = asked.pen;
  on.inked = asked.inked;
  return on;
}

fn write(nth: vec3u, painted: Painted) {
  let place = nth.y * asked.across + nth.x;
  if nth.x >= asked.across || place >= arrayLength(&answers) { return; }
  answers[place] = painted;
}

// A whole wall, with all that its sort has on it.
@compute @workgroup_size(8, 8)
fn wall(@builtin(global_invocation_id) at: vec3u) {
  write(at, wall_with_floors(there(at.xy), asked.sort, asked.floor_high, asked.bays));
}

// A level roof, with all that stands on it. Its axes are those of the wall, and `sort` is one of its own.
@compute @workgroup_size(8, 8)
fn roof(@builtin(global_invocation_id) at: vec3u) {
  let on = on_roof(at.xy);
  write(at, with_rim(roof_of(asked.sort, on), on));
}

// The rim round a level roof that is all of glass. So a pixel has as much glass as it shows of what lies inside the rim.
@compute @workgroup_size(8, 8)
fn rim(@builtin(global_invocation_id) at: vec3u) {
  write(at, with_rim(Painted(vec3f(0), 1, vec3f(0), 1, 1), on_roof(at.xy)));
}

fn on_roof(pixel: vec2u) -> OnRoof {
  let wall = there(pixel);
  var on: OnRoof;
  on.at = wall.at;
  on.pixel = wall.pixel;
  on.colour = wall.colour;
  on.walls = wall.colour;
  on.seed = wall.seed;
  on.own = wall.own;
  on.is_level = true;
  on.behind = wall.behind;
  on.lamp = wall.lamp;
  on.pen = wall.pen;
  on.inked = wall.inked;
  // The roof is as long as the edge of the wall, and as wide as the wall is high.
  on.rim = asked.rim;
  on.sides = transpose(mat4x3f(vec3f(1, 0, 0), vec3f(0, 1, 0), vec3f(-1, 0, -asked.edge), vec3f(0, -1, -asked.walls.y)));
  return on;
}

// A white block on a black wall, with the shade that it throws there.
@compute @workgroup_size(8, 8)
fn block(@builtin(global_invocation_id) at: vec3u) {
  let on = there(at.xy);
  let block = Block(asked.thing.xy, asked.thing.zw, asked.deep);
  let wall = shaded_by(Painted(vec3f(0), 0, vec3f(0), 1, 1), on.at, block, 1, on);
  write(at, with_block(wall, on.at, block, vec3f(1), 1, on));
}

// An opening in a wall: how much of a pixel shows what closes it, its floor, and a side of it.
@compute @workgroup_size(8, 8)
fn opening(@builtin(global_invocation_id) at: vec3u) {
  let on = there(at.xy);
  let seen = niche(on.at - asked.thing.xy, asked.thing.zw, asked.deep, on);
  write(at, Painted(vec3f(seen.through, seen.floor, seen.side), 0, vec3f(0), 1, 1));
}

// What the eye meets of the blinds before the shops of a front: how much of a pixel lies on the slope of one, how much on
// its flap, and how far out that is. Then the share by chance that says whether that shop has a blind.
@compute @workgroup_size(8, 8)
fn blind(@builtin(global_invocation_id) at: vec3u) {
  var on = there(at.xy);
  on.floors = vec2f(ends_of(asked.sort, on.walls.x, on.walls.y).shops, on.walls.y);
  on.cell = vec2f(on.edge / asked.bays, asked.floor_high);
  let met = met_cloth(on.behind, on.pixel, on);
  write(at, Painted(vec3f(met.slope, met.flap, met.far), met.shop.chance.y, vec3f(0), 1, 1));
}

// The brick that lies there, and how much of the pixel is on it.
@compute @workgroup_size(8, 8)
fn bricks(@builtin(global_invocation_id) at: vec3u) {
  let on = there(at.xy);
  let one = laid(on.at, on.seed, 0);
  write(at, Painted(vec3f(vec2f(one.brick), on_brick(one, on.pixel)), 0, vec3f(0), 1, 1));
}

// How much of the sky and of the lamp a thing on the ground is told to see, after the shared picture has held both.
@compute @workgroup_size(8, 8)
fn told(@builtin(global_invocation_id) at: vec3u) {
  let shares = vec2f(at.xy) / 255;
  let told = vec2f(sky_and_lamp(shares.x, shares.y), 0);
  let given = packed(Surface(1 | ON_GROUND, told, vec3f(0, 0, 1), vec3f(0), 0, vec3f(0), 1));
  let read = unpacked(given.thing, given.rest);
  write(at, Painted(vec3f(sky_seen(read), lamp_left(read), 0), 0, vec3f(0), 1, 1));
}
