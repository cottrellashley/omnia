// A bog: pools in long rows with ridges of moss between them, tufts along the banks, and leaves that float. Before there
// were plants with flowers it had no lilies and no wool.

const GREEN_BOG = vec3f(0.135, 0.152, 0.068);
const RED_BOG = vec3f(0.225, 0.1, 0.066);
const GOLD_BOG = vec3f(0.285, 0.222, 0.122);
const SEDGE_BLADE = vec3f(0.25, 0.235, 0.125);
const BLACK_POOL = vec3f(0.014, 0.022, 0.026);
const BROWN_WATER = vec3f(0.07, 0.048, 0.028);
const PAD = vec3f(0.098, 0.14, 0.058);

fn wild(spot: Spot) -> Ground {
  let pixel = spot.pixel;
  let vast = vast_hills(spot, vec2f(0));
  let wide = many_hills(spot.at, WIDE, vec2f(1, 0), pixel);
  let fine = many_hills(spot.at, WIDE, vec2f(6, 1), pixel);
  let finer = many_hills(spot.at, WIDE, vec2f(40, -9), pixel);
  let finest = many_hills(spot.close, NEAR, vec2f(5, 1), pixel);
  // The rows lie across the way that the water seeps. In some parts of a bog there is a pool in each row, and in others none.
  let row = long_ridges(spot.at + 14 * wide.zw + 4 * fine.zw, WIDE, vec2f(12, 8), pixel);
  let lie = 0.9 * (row.z - 0.42) + 0.35 * vast.z + 0.3 * wide.z + 0.12 * fine.w + 0.05 * finer.z + 0.014 * finest.z;
  let steep = max(length(0.9 * row.xy + 0.3 * wide.xy), 0.004);
  let from_bank = (-lie - 0.12) / steep;
  let water = saturate(0.5 + from_bank / pixel);
  let high = smoothstep(-0.05, 0.6, lie);

  var leans = 5 * vast.xy + 2 * wide.xy + 1.1 * row.xy + 0.6 * fine.xy + 0.14 * finer.xy;
  var ink = 0.0;
  // Hummocks of moss, of three sizes.
  var hump = 0.55;
  var by_chance = vec3f(0.5);
  if pixel < 0.5 {
    let one = cushion_at(spot.close + 0.1 * finest.zw, vec2f(6, -2), 0.55, pixel);
    leans += one.leans;
    hump = one.high;
    by_chance = one.dice;
    if pixel < 0.12 {
      let two = cushion_at(spot.close, vec2f(23, 9), 0.5, pixel);
      leans += two.leans;
      hump = 0.55 * hump + 0.45 * two.high;
      by_chance = mix(by_chance, two.dice, 0.5);
    }
    if pixel < 0.03 {
      let three = cushion_at(spot.close, vec2f(90, -34), 0.45, pixel);
      leans += three.leans;
      hump = 0.65 * hump + 0.35 * three.high;
    }
  }
  // Red moss grows on the tops, gold and green ones lower down, and sedge along the banks.
  let soft = 0.25 * smoothstep(0.3, 6, pixel);
  let one_way = 0.6 * fine.z + 0.5 * finer.w + 0.5 * finest.z + 0.5 * (by_chance.y - 0.5);
  let red = high + 0.5 * finer.z + 0.4 * finest.w + 0.5 * (by_chance.x - 0.5) - 0.62;
  var colour = mix(GREEN_BOG, GOLD_BOG, smoothstep(-0.05 - soft, 0.2 + soft, one_way));
  colour = mix(colour, RED_BOG, 0.9 * smoothstep(-soft, 0.14 + soft, red));
  colour = mix(SEDGE_BLADE, colour, smoothstep(0, 5, -from_bank + 1.5 * finer.w));
  colour *= (0.6 + 0.65 * hump) * (0.88 + 0.24 * by_chance.z);
  if pixel < 0.008 {
    // Each plant of the moss is a small star.
    let shows = smoothstep(0.008, 0.002, pixel);
    let star = middle_at(spot.close, NEAR, vec2f(430, 110));
    let far = length(star.xy) / 0.0068;
    let ray = 0.5 + 0.5 * cos(5 * atan2(star.y, star.x) + 40 * star.z);
    colour *= 1 + shows * (1.2 * (1 - smoothstep(0.1, 1, far + 0.55 * ray)) - 0.42 + 0.3 * (star.z - 0.5));
    leans += shows * 0.4 * star.xy / 0.0068 * (1 - 0.5 * ray);
  }
  // Sedge stands in tufts, thickest along the banks. Some of it carries white tufts of wool.
  if pixel < 0.14 {
    let bank = smoothstep(4.5, 0.5, abs(from_bank + 0.7));
    let one = tuft_at(spot.close + 0.1 * finest.zw, vec2f(11, 4), 0.42, 36, 0.12 + 0.75 * bank, pixel);
    let near = smoothstep(0.14, 0.05, pixel);
    let blade = mix(GREEN_BOG * 1.2, SEDGE_BLADE * 1.3, one.blade) * (0.5 + 0.8 * one.out);
    colour = mix(colour * (1 - 0.45 * near * one.hides), blade, near * one.much);
    leans = mix(leans, one.leans, near * one.much);
    let wool = middle_at(spot.close + 0.05 * finest.wz, NEAR, vec2f(17, -9));
    let is_wool = f32(HAS_FLOWERS) * step(0.8 - 0.2 * finer.w, dice_of(wool.z).x) * (1 - bank);
    let much = is_wool * disc_in(length(wool.xy), 0.022 + 0.004 * cos(9 * atan2(wool.y, wool.x)), pixel) * near;
    colour = mix(colour, vec3f(0.74, 0.73, 0.68), much);
    leans = mix(leans, 26 * wool.xy, much);
  }

  // The pools are black and still. Along their banks one sees the brown floor.
  var pool = mix(BROWN_WATER, BLACK_POOL, smoothstep(0, 2.4, from_bank + 0.5 * finer.z));
  // It keeps its own colours. What is smoother than this the ink paints as the sea.
  var gloss = 0.29;
  // The wind makes its skin tremble.
  if pixel < 0.06 {
    let skin = many_hills(spot.close, NEAR, vec2f(9, 4), pixel);
    pool *= 1 + smoothstep(0.06, 0.02, pixel) * (0.25 * skin.z + 1.4 * smoothstep(0.07, 0.0, abs(skin.w)) * smoothstep(0.15, 0.5, skin.z));
  }
  if pixel < 0.012 {
    // The smallest of all plants float in patches, each as small as a lentil.
    let seed = middle_at(spot.close, NEAR, vec2f(880, 310));
    let dice = dice_of(seed.z);
    let patch_of = smoothstep(0.05, 0.3, finest.z + 0.4 * finer.z);
    let much = smoothstep(0.012, 0.004, pixel) * step(dice.x, 0.8 * patch_of) * disc_in(length(seed.xy), 0.0016 + 0.0009 * dice.y, pixel);
    pool = mix(pool, PAD * (1.1 + 0.6 * dice.z), much);
    gloss *= 1 - 0.7 * much;
  }
  if HAS_FLOWERS && pixel < 0.12 {
    let near = smoothstep(0.12, 0.04, pixel);
    let one = middle_at(spot.close + 0.06 * finest.zw, NEAR, vec2f(22, 9));
    let dice = dice_of(one.z);
    let wide_pad = min(0.05 + 0.06 * dice.x, one.w);
    let around = atan2(one.y, one.x) + 6.2832 * dice.y;
    let notch = abs(fract(around * 0.15915494) - 0.5) * 6.2832;
    let is_pad = step(0.62 - 0.5 * smoothstep(-0.1, 0.4, fine.z + 0.6 * finer.w), dice.z) * smoothstep(0.12, 0.3, notch);
    let far = length(one.xy);
    let much = near * is_pad * saturate(0.5 + (wide_pad - far) / pixel);
    let rib = line_in(abs(fract(around * 0.15915494 * 9) - 0.5) * far * 0.7, 0.0011, pixel);
    let pad = mix(PAD, RED_BOG * 1.3, 0.55 * smoothstep(0.7, 1, far / wide_pad) + 0.3 * step(0.8, dice.x)) * (0.85 + 0.4 * dice.x);
    pool = mix(pool, pad * (1 + 0.4 * rib), much);
    gloss *= 1 - 0.7 * much;
    ink = mix(ink, 0.5 * near * is_pad * band(far, wide_pad - pixel, wide_pad + 0.3 * pixel, pixel), water);
  }
  colour = mix(colour, pool, water);
  leans *= 1 - water;
  ink = max(ink, 0.6 * band(from_bank, -1.3 * pixel, 0, pixel) * smoothstep(3, 0.8, pixel));
  return Ground(colour, gloss * water, 1, leans, ink);
}
