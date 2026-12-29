// What each reading of a print tells of a place, in numbers.

struct Asked {
  // A place in metres, after how many metres the ground begins again, and how wide a pixel is.
  at: vec2f,
  round: f32,
  pixel: f32,
  // How the print lies on the ground.
  turn: vec2f,
}

struct Told {
  few_hills: vec4f,
  many_hills: vec4f,
  long_ridges: vec4f,
  // Where the wave stands and how strong it is, and then how much of a wave there is to a metre along both axes.
  few_waves: vec4f,
  many_waves: vec4f,
  // How far the edge is and which way, and the numbers of this plate and of the next.
  plate: vec4f,
  plate_next: vec4f,
  long_plate: vec4f,
  long_plate_next: vec4f,
  // Which way the middle of the plate lies, its number, and how much room there is round the middle.
  middle: vec4f,
  // The plate once more, with the closest of the edges that the pixels round the place hold.
  whole_plate: vec4f,
  // A small plate, of which as many prints fit into 96 m as the first number of `turn` says.
  grain: vec4f,
}

@group(0) @binding(0) var round_again: sampler;
@group(0) @binding(1) var prints: texture_2d_array<f32>;
@group(0) @binding(2) var plates: texture_2d_array<f32>;
@group(0) @binding(3) var<storage, read> asked: array<Asked>;
@group(0) @binding(4) var<storage, read_write> told: array<Told>;

@compute @workgroup_size(16)
fn tell(@builtin(global_invocation_id) id: vec3u) {
  if id.x >= arrayLength(&asked) { return; }
  let one = asked[id.x];
  let few = few_waves(one.at, one.round, one.turn, one.pixel);
  let many = many_waves(one.at, one.round, one.turn, one.pixel);
  let plate = plate_at(one.at, one.round, one.turn);
  let whole = whole_plate_at(one.at, one.round, one.turn, one.pixel);
  let long = long_plate_at(one.at, one.round, 2 * one.turn);
  let grain = grain_at(one.at, one.turn.x);
  told[id.x] = Told(
    few_hills(one.at, one.round, one.turn, one.pixel),
    many_hills(one.at, one.round, one.turn, one.pixel),
    long_ridges(one.at, one.round, 4 * one.turn, one.pixel),
    vec4f(few.phase, few.strong, few.many * few.way),
    vec4f(many.phase, many.strong, many.many * many.way),
    vec4f(plate.edge, plate.way, plate.own),
    vec4f(plate.next, 0, 0, 0),
    vec4f(long.edge, long.way, long.own),
    vec4f(long.next, 0, 0, 0),
    middle_at(one.at, one.round, one.turn),
    vec4f(whole.edge, whole.way, whole.own),
    vec4f(grain.edge, grain.way, grain.own),
  );
}
