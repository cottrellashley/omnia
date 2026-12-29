// A plain of stones, or a slope of them, as frost and heat break them off: from blocks as large as a house down to grit.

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

fn wild(spot: Spot) -> Ground {
  let pixel = spot.pixel;
  // Hills 1,024 m across, and of 256, 42, 6 and 0.8 m.
  let vast = few_hills(spot.at, WIDE, vec2f(1, 0), pixel);
  let wide = many_hills(spot.at, WIDE, vec2f(1, 0), pixel);
  let fine = many_hills(spot.at, WIDE, vec2f(6, 1), pixel);
  let finer = many_hills(spot.at, WIDE, vec2f(40, -9), pixel);
  let finest = many_hills(spot.close, NEAR, vec2f(5, 1), pixel);
  // Once in many years water runs here. It has washed its beds pale, and they part and meet again on their way down.
  let bed = few_ridges(spot.at + 70 * wide.zw + 9 * fine.zw, WIDE, vec2f(1, -1), pixel);
  let strand = long_ridges(spot.at + 9 * fine.wz, WIDE, vec2f(16, -16), pixel);
  let washed = smoothstep(0.56, 0.7, bed.z + 0.35 * vast.w - 0.12 + 0.1 * fine.z);
  let bar = washed * smoothstep(0.3, 0.5, strand.z);
  // Where nothing has moved for a long time, the sun has given the stones a dark skin.
  let old = (1 - washed) * smoothstep(-0.35, 0.3, wide.w + 0.6 * vast.w + 0.3 * fine.z);
  // Great stones lie in crowds, where a cliff has come down.
  let crowd = (1 - 0.8 * washed) * smoothstep(-0.25, 0.55, fine.w + 0.6 * wide.z + 0.25 * finer.z);

  var under: Bed;
  under.colour = mix(GRIT, WASHED, washed * (1 - 0.55 * bar)) * (1 + 0.16 * fine.z + 0.14 * finer.z + 0.1 * finest.z);
  under.colour = mix(under.colour, 1.15 * DARK_SKIN, (0.5 * old + 0.12 * crowd) * smoothstep(0.02, 1.2, pixel));
  under.leans = 15 * vast.xy + 6 * wide.xy + 1.6 * fine.xy + 0.2 * finer.xy + 0.012 * finest.xy - 3 * washed * bed.xy;
  // The stones throw shade on what lies between them, and the more of them one sees, the more shade there is.
  under.colour *= 1 + 0.12 * smoothstep(0.045, 0.02, pixel);
  let left = 1 - 0.75 * washed * (1 - bar);
  // From the smallest to the largest, each over what lies there.
  if pixel < 0.0028 {
    let grain = grain_at(spot.close, 1024);
    under.colour = mix(under.colour, stone_of(dice_of(grain.own)), 0.7 * smoothstep(0.0028, 0.001, pixel));
    under.leans -= 0.5 * smoothstep(0.0028, 0.001, pixel) * smoothstep(0.0012, 0.0, grain.edge) * grain.way;
  }
  if pixel < 0.011 { under = stones_on(under, spot.close, NEAR, vec2f(230, 60), 0.72 * left, 0.4 * old, spot); }
  if pixel < 0.05 { under = stones_on(under, spot.close, NEAR, vec2f(52, -19), 0.66 * left, 0.7 * old, spot); }
  if pixel < 0.22 { under = stones_on(under, spot.close + 0.05 * finest.zw, NEAR, vec2f(11, 5), (0.4 + 0.4 * crowd) * left, 0.8 * old, spot); }
  if pixel < 1 { under = stones_on(under, spot.at + 0.2 * finer.zw, WIDE, vec2f(160, 40), (0.16 + 0.5 * crowd) * left, 0.8 * old, spot); }
  if pixel < 4 { under = stones_on(under, spot.at + 0.7 * finer.zw, WIDE, vec2f(37, -14), 0.42 * crowd - 0.04, 0.7 * old, spot); }
  // Each stone is rough, and close by one sees what it is made of.
  if pixel < 0.02 {
    let rough = smoothstep(0.02, 0.005, pixel);
    let skin = many_hills(spot.close, NEAR, vec2f(84, 31), pixel);
    under.leans += 0.0026 * rough * skin.xy;
    under.colour *= 1 + 0.16 * rough * skin.z;
    if pixel < 0.0022 {
      let speck = grain_at(spot.close + 0.0007 * skin.zw, 2048);
      let dice = dice_of(speck.own);
      let shows = smoothstep(0.0022, 0.0008, pixel);
      under.colour *= 1 + shows * (0.5 * (dice.x - 0.5) - 0.5 * step(0.9, dice.y) + 0.45 * step(0.93, dice.z));
    }
  }
  return Ground(under.colour, 0, 1, under.leans, under.ink);
}
