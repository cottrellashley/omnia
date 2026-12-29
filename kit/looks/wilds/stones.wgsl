// A plain of stones, or a slope of them, as frost and heat break them off: from blocks as large as a house down to grit.

fn wild(spot: Spot) -> Ground {
  let pixel = spot.pixel;
  let land = land_at(spot);
  // Water has washed its beds pale, and left bars of stones in them.
  let washed = washed_at(land);
  let strand = long_ridges(spot.at + 9 * land.fine.wz, WIDE, vec2f(16, -16), pixel);
  let bar = washed * smoothstep(0.3, 0.5, strand.z);
  // Where nothing has moved for a long time, the sun has given the stones a dark skin.
  let old = (1 - washed) * smoothstep(-0.35, 0.3, land.wide.w + 0.6 * land.vast.w + 0.3 * land.fine.z);
  let crowd = crowd_at(land, vec2f(0), land.fine.w);

  var under: Bed;
  under.colour = mix(GRIT, WASHED, washed * (1 - 0.55 * bar)) * (1 + 0.16 * land.fine.z + 0.14 * land.finer.z + 0.1 * land.finest.z);
  under.colour = mix(under.colour, 1.15 * DARK_SKIN, (0.5 * old + 0.12 * crowd) * smoothstep(0.02, 1.2, pixel));
  under.leans = 15 * land.vast.xy + 6 * land.wide.xy + 1.6 * land.fine.xy + 0.2 * land.finer.xy + 0.012 * land.finest.xy - 3 * washed * land.bed.xy;
  // The stones throw shade on what lies between them, and the more of them one sees, the more shade there is.
  under.colour *= 1 + 0.12 * smoothstep(0.045, 0.02, pixel);
  let left = 1 - 0.75 * washed * (1 - bar);
  if pixel < 0.0028 {
    let grain = grain_at(spot.close, 1024);
    under.colour = mix(under.colour, stone_of(dice_of(grain.own)), 0.7 * smoothstep(0.0028, 0.001, pixel));
    under.leans -= 0.5 * smoothstep(0.0028, 0.001, pixel) * smoothstep(0.0012, 0.0, grain.edge) * grain.way;
  }
  under = small_stones_on(under, vec3f(0.72, 0.66, 0.4 + 0.4 * crowd) * left, old, land, spot);
  under = blocks_on(under, vec2f(0.12, -0.04), vec2f(0.54, 0.42), old, land, spot);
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
