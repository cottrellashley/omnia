// Tundra: moss, lichen, low shrubs and herbs, over ground that stays frozen. The frost has split it into a net, and water
// from the thaw stands wherever it cannot run off. Without its shrubs and its net it is the moss that covered the land when
// there was no other plant.

const GREEN_MOSS = vec3f(0.1, 0.112, 0.052);
const SEDGE = vec3f(0.2, 0.188, 0.095);
const OCHRE_MOSS = vec3f(0.285, 0.212, 0.122);
const RUST_MOSS = vec3f(0.225, 0.108, 0.066);
const PALE_LICHEN = vec3f(0.385, 0.38, 0.315);
const PEAT = vec3f(0.07, 0.05, 0.036);
const TARN = vec3f(0.012, 0.032, 0.052);
const SHALLOW = vec3f(0.075, 0.088, 0.07);

struct Growth {
  colour: vec3f,
  // How much of it is lichen, and how much is the red leaves of low shrubs.
  lichen: f32,
  red: f32,
}

// What grows on a spot: each sort in patches that run into each other. `one` and `other`: two patterns from about -1 to 1.
// `soft`: how far a patch runs into the next. From afar a pixel sees many patches, so there they do so further.
fn grows_on(dry: f32, one: f32, other: f32, soft: f32) -> Growth {
  let red = smoothstep(-soft, 0.14 + soft, other - 0.42 + 0.42 * dry);
  let lichen = smoothstep(-soft, 0.14 + soft, -other - 0.6 + 0.62 * dry);
  var colour = mix(GREEN_MOSS, SEDGE, smoothstep(-0.12 - soft, 0.12 + soft, one));
  colour = mix(colour, OCHRE_MOSS, smoothstep(0.1 - soft, 0.4 + soft, one + 0.4 * dry - 0.2));
  colour = mix(colour, RUST_MOSS, red);
  colour = mix(colour, PALE_LICHEN, lichen);
  return Growth(colour, lichen, red * (1 - lichen));
}

fn wild(spot: Spot) -> Ground {
  let pixel = spot.pixel;
  let vast = few_hills(spot.at, WIDE, vec2f(1, 0), pixel);
  let wide = many_hills(spot.at, WIDE, vec2f(1, 0), pixel);
  let fine = many_hills(spot.at, WIDE, vec2f(6, 1), pixel);
  let finer = many_hills(spot.at, WIDE, vec2f(40, -9), pixel);
  let finest = many_hills(spot.close, NEAR, vec2f(5, 1), pixel);
  // How dry it is: the hills are, and the hollows are not.
  let lie = 0.7 * vast.z + 0.6 * wide.z;
  let dry = smoothstep(-0.35, 0.55, lie + 0.25 * fine.z);
  var bed: Bed;
  bed.leans = 12 * vast.xy + 7 * wide.xy + 0.9 * fine.xy + 0.16 * finer.xy + 0.02 * finest.xy;

  // Cushions of three sizes, from a tussock as high as a boot down to a fist.
  var high = 0.55;
  var by_chance = vec3f(0.5);
  if pixel < 0.5 {
    // Nothing that grows ends in a straight line.
    var ragged = 0.06 * finest.zw;
    if pixel < 0.02 { ragged += smoothstep(0.02, 0.01, pixel) * 0.05 * many_hills(spot.close, NEAR, vec2f(43, 12), pixel).zw; }
    let one = cushion_at(spot.close + 1.6 * ragged, vec2f(5, -2), 0.5, pixel);
    bed.leans += one.leans;
    high = one.high;
    by_chance = one.dice;
    if pixel < 0.12 {
      let two = cushion_at(spot.close + ragged, vec2f(19, 7), 0.5, pixel);
      bed.leans += two.leans;
      high = 0.5 * high + 0.5 * two.high;
      by_chance = mix(by_chance, two.dice, 0.5);
    }
    if pixel < 0.035 {
      let three = cushion_at(spot.close + 0.5 * ragged, vec2f(62, -25), 0.5, pixel);
      bed.leans += three.leans;
      high = 0.6 * high + 0.4 * three.high;
      by_chance = mix(by_chance, three.dice, 0.4);
    }
  }
  let here = 0.45 * fine.w + 0.5 * finer.z + 0.5 * finest.z + 0.32 * (by_chance.x - 0.5);
  let there = 0.45 * wide.w + 0.4 * fine.z + 0.5 * finer.w + 0.45 * finest.w + 0.32 * (by_chance.y - 0.5);
  let growth = grows_on(dry, here, there, 0.02 + 0.28 * smoothstep(0.05, 3, pixel));
  bed.colour = growth.colour * (0.62 + 0.62 * high) * (0.88 + 0.24 * by_chance.z);

  // The frost has split the ground, and each winter it opens the same cracks again. So a net of ditches lies over it, each
  // with a wall along both sides.
  var ditch = 0.0;
  if HAS_SHRUBS && pixel < 7 {
    let seen = smoothstep(7, 2.6, pixel);
    let one = plate_at(spot.at + 3.4 * fine.zw + 0.9 * finer.zw + 0.12 * finest.zw, WIDE, vec2f(18, 5));
    let half = 0.4 + 1.3 * smoothstep(0.35, -0.35, lie) + 0.35 * finer.z;
    let soft = max(pixel, 0.5);
    ditch = seen * line_in(one.edge, half, soft);
    let on_wall = seen * band(one.edge, half, half + 2.6, soft);
    let up = saturate((one.edge - half) / 2.6);
    bed.leans += on_wall * (0.5 - up) * -one.way - 0.5 * ditch * one.way;
    bed.colour = mix(bed.colour, 1.2 * bed.colour + 0.02, 0.6 * on_wall);
    bed.colour = mix(bed.colour, mix(PEAT, SEDGE, 0.4 + 0.5 * finer.w + 0.3 * (high - 0.5)), 0.8 * ditch);
  }

  // Close by each sort shows how it is built.
  if pixel < 0.012 {
    let shows = smoothstep(0.012, 0.004, pixel) * (1 - 0.7 * ditch);
    // Lichen branches like coral, so it is all small knobs with dark gaps between them.
    let knob = cushion_at(spot.close + 0.003 * finest.zw, vec2f(420, 130), 1.1, pixel);
    let twig = cushion_at(spot.close, vec2f(1300, -420), 1.2, pixel);
    let coral = (0.35 + 0.95 * knob.high) * (0.6 + 0.75 * twig.high);
    // Moss is a carpet of small green stars.
    let star = middle_at(spot.close, NEAR, vec2f(700, 210));
    let far = length(star.xy) / 0.0043;
    let ray = 0.5 + 0.5 * cos(6 * atan2(star.y, star.x) + 40 * star.z);
    let carpet = 0.62 + 0.85 * (1 - smoothstep(0.1, 1, far + 0.45 * ray)) + 0.3 * (star.z - 0.5);
    bed.colour *= mix(1, mix(carpet, coral, growth.lichen), shows);
    bed.leans += shows * (growth.lichen * (knob.leans + twig.leans) + (1 - growth.lichen) * 0.3 * star.xy / 0.0043);
  }
  if HAS_SHRUBS && pixel < 0.02 {
    // Low shrubs creep over it, with small round leaves that turn red.
    let shows = smoothstep(0.02, 0.006, pixel) * (1 - ditch);
    let much = shows * saturate(growth.red + 0.35 * smoothstep(0.1, 0.5, finest.w));
    bed = small_leaves(bed, spot.close, vec2f(230, 90), 0.011, much, growth.red, pixel);
    bed = small_leaves(bed, spot.close, vec2f(-170, 150), 0.012, much, growth.red, pixel);
    // Flowers stand on some of the cushions, white, yellow and rose.
    let bloom = middle_at(spot.close, NEAR, vec2f(52, -21));
    let dice = dice_of(bloom.z);
    let out = length(bloom.xy);
    let petal = 0.0105 * (0.62 + 0.38 * abs(cos(2.5 * atan2(bloom.y, bloom.x) + 6 * dice.x)));
    let is_flower = step(0.9 - 0.2 * smoothstep(0.1, 0.5, finest.z), dice.y) * (1 - ditch);
    var bright = mix(vec3f(0.7, 0.68, 0.6), vec3f(0.55, 0.2, 0.32), step(0.5, dice.z));
    bright = mix(bright, vec3f(0.66, 0.47, 0.08), step(0.8, dice.z)) * (0.8 + 20 * out);
    bright = mix(bright, vec3f(0.5, 0.33, 0.05), disc_in(out, 0.0028, pixel));
    bed = laid_on(bed, bright, 24 * bloom.xy, is_flower * disc_in(out, petal, pixel), is_flower * smoothstep(0.016, 0.009, out), 0);
  }

  // Ponds in the hollows, each round where the ice in the ground has thawed.
  let pond = -lie - 0.42 + 0.05 * fine.z + 0.02 * finer.z + 0.004 * finest.z;
  let from_shore = pond / max(length(0.7 * vast.xy + 0.6 * wide.xy), 0.0008);
  // In the wettest places water stands in the ditches too.
  let in_ditch = saturate(2 * ditch - 0.6) * smoothstep(-0.12, -0.34, lie) * smoothstep(0.05, 0.25, finer.w + 0.35 - 0.4 * high);
  let water = max(saturate(0.5 + from_shore / pixel), in_ditch);
  let rim = band(from_shore, -9, 0, pixel) * (1 - water);
  bed.colour = mix(bed.colour, SEDGE * (0.7 + 0.8 * high), 0.7 * rim);
  bed.colour = mix(bed.colour, mix(SHALLOW, TARN, smoothstep(0, 5, from_shore + 3 * in_ditch)), water);
  let ink = 0.6 * band(from_shore, -1.3 * pixel, 0, pixel) * smoothstep(12, 3, pixel);
  return Ground(bed.colour, 0.8 * water, 1, bed.leans * (1 - water), max(bed.ink * (1 - water), ink));
}

// Lays small round leaves over what is there, on so many of the plates. `red`: how many of them have turned.
fn small_leaves(under: Bed, at: vec2f, turn: vec2f, half: f32, share: f32, red: f32, pixel: f32) -> Bed {
  let one = strewn_at(at, NEAR, turn, half);
  let wide = 0.52 * half * sqrt(saturate(1 - one.along * one.along));
  let from_rim = min(wide - abs(one.across), one.edge);
  let is_there = step(one.dice.x, share);
  let much = is_there * saturate(0.5 + from_rim / pixel);
  let turned = mix(vec3f(0.28, 0.085, 0.058), vec3f(0.37, 0.195, 0.095), step(0.6, one.dice.z));
  var colour = mix(vec3f(0.118, 0.145, 0.06), turned, step(one.dice.y, 0.12 + 0.8 * red)) * (0.75 + 0.5 * one.dice.z);
  colour = mix(colour, 1.5 * colour, line_in(abs(one.across), 0.0005, pixel));
  let leans = 0.8 * one.aside * one.across / max(wide, 0.001) + 0.6 * (one.dice.xy - 0.5);
  return laid_on(under, colour, leans, much, is_there * smoothstep(-0.35 * half, 0, from_rim), 0);
}
