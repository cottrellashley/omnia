// What dry land shares, whatever lies on it: its stones, and the beds that water has left in it.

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

// Lays stones of one size over what is there. `skin`: how far the sun has darkened them. `at`, `round` and `turn` say how
// their print lies.
fn stones_on(under: Bed, at: vec2f, round: f32, turn: vec2f, share: f32, skin: f32, spot: Spot) -> Bed {
  let size = round / (16 * length(turn));
  let pixel = spot.pixel;
  let plate = whole_plate_at(at, round, turn, pixel);
  let one = lump_on(plate, size, share, 0.95, 0.26, pixel);
  if one.much + one.hides <= 0 { return under; }
  let near = smoothstep(0.42, 0.16, pixel / size);
  let dice = dice_of(fract(plate.own * 5.7));
  var colour = mix(stone_of(one.dice), DARK_SKIN * (0.75 + 0.5 * one.dice.z), skin * step(one.dice.y, 0.93));
  // Some are laid in thin beds, and some have a vein of quartz.
  let grain = vec2f(cos(6.2832 * dice.z), sin(6.2832 * dice.z));
  let across = dot(at, grain) / size;
  let fine = pixel / size;
  if dice.x > 0.62 {
    colour *= 1 + 0.2 * (1 - lost(5 * fine)) * sin(23 * across + 3 * sin(9 * across));
  } else if dice.x < 0.2 {
    let vein = abs(fract(1.3 * across + 0.06 * sin(8 * dot(at, vec2f(-grain.y, grain.x)) / size)) - 0.5) / 1.3;
    colour = mix(colour, QUARTZ, 0.8 * line_in(vein, 0.016 + 0.03 * dice.y, fine));
  }
  colour *= 0.86 + 0.2 * one.high;
  // Each has a top of its own that leans a little.
  return laid_on(under, colour, one.leans + 0.34 * near * (dice.xy - 0.5), one.much, one.hides, 0.6 * one.line);
}

// Where water runs once in many years: how steep the land is there, and how far the spot lies in the bed, from 0 to 1. Beds part and
// meet again on their way down, and run on from one sort of dry ground into the next.
fn washed_at(spot: Spot, vast: vec4f, wide: vec4f, fine: vec4f) -> vec3f {
  let bed = vast_ridges(spot, 70 * wide.zw + 9 * fine.zw);
  return vec3f(bed.xy, smoothstep(0.56, 0.7, bed.z + 0.35 * vast.w - 0.12 + 0.1 * fine.z));
}
