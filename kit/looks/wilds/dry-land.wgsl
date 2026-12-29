// What dry land shares, whatever lies on it: its stones, and the beds that water has left in it. The same stones lie at the
// same places on every sort of it. So a stone on the line between two sorts is whole.

const GRIT = vec3f(0.33, 0.27, 0.2);
const WASHED = vec3f(0.48, 0.405, 0.31);
const DARK_SKIN = vec3f(0.17, 0.125, 0.093);
const QUARTZ = vec3f(0.6, 0.57, 0.52);

// The colour of a stone: grey, tan or rust, some nearly black, and a few of white quartz.
fn stone_of(dice: vec3f) -> vec3f {
  var colour = mix(vec3f(0.3, 0.285, 0.265), vec3f(0.4, 0.315, 0.225), step(0.4, dice.y));
  colour = mix(colour, vec3f(0.3, 0.185, 0.122), step(0.7, dice.y));
  colour = mix(colour, vec3f(0.12, 0.11, 0.105), step(0.84, dice.y));
  colour = mix(colour, QUARTZ, step(0.965, dice.y));
  return colour * (0.78 + 0.44 * dice.z);
}

// Lays the stone of one plate over what is there, `size` metres wide at most. `at`: the place that the plate was asked for. `share`:
// on how many of the plates one lies. `skin`: how far the sun has darkened them.
fn stone_on(under: Bed, plate: Plate, at: vec2f, size: f32, share: f32, skin: f32, pixel: f32) -> Bed {
  let one = lump_on(plate, size, share, 0.95, 0.26, pixel);
  if one.much + one.hides <= 0 { return under; }
  let near = smoothstep(0.42, 0.16, pixel / size);
  let dice = dice_of(fract(plate.own * 5.7));
  var colour = mix(stone_of(one.dice), DARK_SKIN * (0.75 + 0.5 * one.dice.z), skin * step(one.dice.y, 0.93));
  // Some are laid in thin beds, and some have a vein of quartz.
  let grain = normalize(dice.yz - 0.4987) / size;
  let across = dot(at, grain);
  let fine = pixel / size;
  let is_bedded = dice.x > 0.62;
  let bends = sin(8 * select(dot(at, vec2f(-grain.y, grain.x)), across, is_bedded));
  if is_bedded {
    colour *= 1 + 0.2 * (1 - lost(5 * fine)) * sin(23 * across + 3 * bends);
  } else if dice.x < 0.2 {
    let vein = abs(fract(1.3 * across + 0.06 * bends) - 0.5) / 1.3;
    colour = mix(colour, QUARTZ, 0.8 * line_in(vein, 0.016 + 0.03 * dice.y, fine));
  }
  colour *= 0.86 + 0.2 * one.high;
  // Each has a top of its own that leans a little.
  return laid_on(under, colour, one.leans + 0.34 * near * (dice.xy - 0.5), one.much, one.hides, 0.6 * one.line);
}

// How dry land lies about a spot: its hills, from a kilometre across down to a step, and its beds.
struct Land {
  vast: vec4f,
  wide: vec4f,
  fine: vec4f,
  finer: vec4f,
  finest: vec4f,
  // Water runs here once in many years. How steep the banks of its beds are, and how close the spot lies to the middle of one.
  bed: vec3f,
}

fn land_at(spot: Spot) -> Land {
  var land: Land;
  land.vast = vast_hills(spot, vec2f(0));
  land.wide = many_hills(spot.at, WIDE, vec2f(1, 0), spot.pixel);
  land.fine = many_hills(spot.at, WIDE, vec2f(6, 1), spot.pixel);
  land.finer = many_hills(spot.at, WIDE, vec2f(40, -9), spot.pixel);
  land.finest = many_hills(spot.close, NEAR, vec2f(5, 1), spot.pixel);
  let bed = vast_ridges(spot, 70 * land.wide.zw + 9 * land.fine.zw);
  land.bed = vec3f(bed.xy, bed.z + 0.35 * land.vast.w - 0.12 + 0.1 * land.fine.z);
  return land;
}

// How far a spot lies in a bed that water has left, from 0 to 1. Beds part and meet again on their way down, and run on from one sort
// of dry ground into the next.
fn washed_at(land: Land) -> f32 {
  return smoothstep(0.56, 0.7, land.bed.z);
}

// Great stones lie in crowds, where a cliff has come down, and hardly any lies in a bed. This is how dense the crowd is at a place
// so many metres `aside` of the spot, from 0 to 1. `lies`: the second pattern of the fine hills at that place.
fn crowd_at(land: Land, aside: vec2f, lies: f32) -> f32 {
  let washed = smoothstep(0.56, 0.7, land.bed.z + dot(land.bed.xy, aside));
  return (1 - 0.8 * washed) * smoothstep(-0.25, 0.55, lies + 0.6 * (land.wide.z + dot(land.wide.xy, aside)));
}

// Stones of 3 cm, of 10 cm and of half a metre, each over what lies there. `shares`: on how many of its places there is one of each
// size.
fn small_stones_on(under: Bed, shares: vec3f, skin: f32, land: Land, spot: Spot) -> Bed {
  var bed = under;
  if spot.pixel < 0.011 { bed = stones_on(bed, spot.close, NEAR, vec2f(230, 60), shares.x, 0.4 * skin, spot.pixel); }
  if spot.pixel < 0.05 { bed = stones_on(bed, spot.close, NEAR, vec2f(52, -19), shares.y, 0.7 * skin, spot.pixel); }
  if spot.pixel < 0.22 { bed = stones_on(bed, spot.close + 0.05 * land.finest.zw, NEAR, vec2f(11, 5), shares.z, 0.8 * skin, spot.pixel); }
  return bed;
}

fn stones_on(under: Bed, at: vec2f, round: f32, turn: vec2f, share: f32, skin: f32, pixel: f32) -> Bed {
  return stone_on(under, whole_plate_at(at, round, turn, pixel), at, round / (16 * length(turn)), share, skin, pixel);
}

// The same for blocks of 2 m and of 10 m. `few`: the shares of the two outside of any crowd, and `many`: how much more there are in the
// midst of one. A crowd may end within one block, so each asks how dense it is at its own middle.
fn blocks_on(under: Bed, few: vec2f, many: vec2f, skin: f32, land: Land, spot: Spot) -> Bed {
  var bed = under;
  if spot.pixel < 1 { bed = blocks_of_size_on(bed, spot.at + 0.2 * land.finer.zw, vec2f(160, 40), few.x, many.x, 0.8 * skin, land, spot); }
  if spot.pixel < 4 { bed = blocks_of_size_on(bed, spot.at + 0.7 * land.finer.zw, vec2f(37, -14), few.y, many.y, 0.7 * skin, land, spot); }
  return bed;
}

fn blocks_of_size_on(under: Bed, at: vec2f, turn: vec2f, few: f32, many: f32, skin: f32, land: Land, spot: Spot) -> Bed {
  let plate = whole_plate_at(at, WIDE, turn, spot.pixel);
  // Every spot of the block finds the same middle.
  let middle = at + plate.middle;
  let lies = many_hills(middle, WIDE, vec2f(6, 1), spot.pixel).w;
  return stone_on(under, plate, at, WIDE / (16 * length(turn)), few + many * crowd_at(land, middle - spot.at, lies), skin, spot.pixel);
}
