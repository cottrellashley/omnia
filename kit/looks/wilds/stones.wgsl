// A plain of stones, or a slope of them, as frost and heat break them off: from blocks as large as a house down to grit.

fn wild(spot: Spot) -> Ground {
  let pixel = spot.pixel;
  // Hills 1,024 m across, and of 256, 42, 6 and 0.8 m.
  let vast = vast_hills(spot, vec2f(0));
  let wide = many_hills(spot.at, WIDE, vec2f(1, 0), pixel);
  let fine = many_hills(spot.at, WIDE, vec2f(6, 1), pixel);
  let finer = many_hills(spot.at, WIDE, vec2f(40, -9), pixel);
  let finest = many_hills(spot.close, NEAR, vec2f(5, 1), pixel);
  // Once in many years water runs here. It has washed its beds pale, and left bars of stones in them.
  let bed = washed_at(spot, vast, wide, fine);
  let strand = long_ridges(spot.at + 9 * fine.wz, WIDE, vec2f(16, -16), pixel);
  let washed = bed.z;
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
