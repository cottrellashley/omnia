// Sand that the wind has laid down, in deserts and on a beach.

const FINE_SAND = vec3f(0.44, 0.35, 0.24);
const RED_GRAINS = vec3f(0.385, 0.265, 0.165);
const COARSE_SAND = vec3f(0.33, 0.262, 0.19);

// Something that has come this way, and left the marks of its feet in two rows with the line of its tail between them.
fn track_on(under: Bed, at: vec2f, much: f32, pixel: f32) -> Bed {
  let one = strewn_at(at, NEAR, vec2f(2, -1), 2.2);
  let along = 2.2 * one.along;
  let is_there = much * step(one.dice.x, 0.55) * step(abs(one.along), 1) * step(0.06, one.edge) * smoothstep(0.012, 0.004, pixel);
  if is_there <= 0 { return under; }
  let winds = one.across - 0.16 * sin(1.7 * along + 6 * one.dice.y) - 0.03 * sin(6.3 * along);
  let side = sign(winds);
  let beat = 0.026;
  let nth = along / beat + 0.25 * side;
  let foot = vec2f((fract(nth) - 0.5) * beat, abs(winds) - 0.021);
  let deep = max(line_in(length(foot * vec2f(1, 0.6)), 0.0042, pixel), 0.45 * line_in(abs(winds), 0.0016, pixel)) * is_there;
  var bed = under;
  bed.colour *= 1 - 0.42 * deep;
  bed.leans += 0.5 * is_there * smoothstep(0.012, 0.005, length(foot)) * foot / 0.008;
  return bed;
}

// Sand in long tongues, as the wind lays it behind whatever stops it. Between them lie the coarse grains that it cannot carry.
fn sand_on(land: Land, broad: vec2f, spot: Spot) -> Bed {
  let pixel = spot.pixel;
  let tongue = long_ridges(spot.at + 30 * land.wide.zw + 3 * land.fine.zw, WIDE, vec2f(12, 4), pixel);
  let streak = long_ridges(spot.at + 4 * land.fine.zw + 0.5 * land.finer.zw, WIDE, vec2f(60, 20), pixel);
  let lies = 0.45 * land.vast.z + 0.5 * land.wide.z + 1.1 * (tongue.z - 0.35) + 0.5 * (streak.z - 0.35) + 0.15 * land.finer.z;
  let deep = smoothstep(-0.55, 0.2, lies);
  var bed: Bed;
  bed.colour = mix(FINE_SAND, RED_GRAINS, 0.55 * smoothstep(-0.3, 0.6, land.vast.w + 0.4 * land.wide.w));
  bed.colour = mix(mix(COARSE_SAND, GRIT, 0.5), bed.colour, 0.2 + 0.8 * deep) * (1 + 0.1 * land.fine.w + 0.08 * land.finer.w);
  bed.colour = mix(bed.colour, WASHED, 0.6 * washed_at(land));
  bed.leans = broad + 1.4 * tongue.xy + 0.35 * streak.xy;
  if pixel < 0.4 {
    // Close to the ground the wind sorts it. What is fine and pale lies in thin streaks behind whatever shelters it.
    let thin = long_ridges(spot.at + 0.8 * land.finer.zw + 0.1 * land.finest.zw, WIDE, vec2f(270, 90), pixel);
    let pale = thin.z - 0.35 + 0.35 * land.finest.w;
    bed.colour *= mix(vec3f(1), vec3f(1.2, 1.24, 1.3), pale);
    bed.leans += 0.13 * thin.xy;
  }
  // It lies in low waves, 20 m apart, then in waves of a few steps, and in ripples as wide as a hand.
  var open_sand = 1.0;
  if pixel < 7 {
    let wave = many_waves(spot.at + 4 * land.fine.zw, WIDE, vec2f(4, 1), pixel);
    let one = dune_at(wave, smoothstep(0.1, 0.45, 0.45 * land.vast.z + 0.6 * land.wide.z + 0.2 * land.fine.w), 0.36, pixel);
    open_sand -= one.steep;
    bed.leans += one.leans;
    bed.ink = 0.4 * one.crest;
    bed.colour *= 1 + 0.12 * (one.high - 0.35);
  }
  if pixel < 1 {
    let wave = many_waves(spot.at + 0.35 * land.finer.zw, WIDE, vec2f(33, -5), pixel);
    let one = dune_at(wave, open_sand * smoothstep(0.45, 0.2, abs(lies + 0.2 + 0.3 * land.fine.w)), 0.36, pixel);
    bed.leans += one.leans;
    bed.colour *= 1 + 0.16 * (one.high - 0.35);
  }
  if pixel < 0.04 {
    let ripple = many_waves(spot.close + 0.05 * land.finest.zw, NEAR, vec2f(10, 2), pixel);
    let one = dune_at(ripple, open_sand * smoothstep(0.1, 0.7, deep + 0.3 * land.finest.w), 0.42, pixel);
    bed.leans += one.leans;
    bed.colour *= 1 + 0.2 * (one.high - 0.35);
  }
  if pixel < 0.012 { bed = track_on(bed, spot.close, open_sand, pixel); }
  if pixel < 0.004 {
    let shows = smoothstep(0.004, 0.0012, pixel);
    let grain = grain_at(spot.close, 2048);
    let dice = dice_of(grain.own);
    bed.colour *= 1 + shows * (0.4 * (dice.z - 0.5) - 0.3 * smoothstep(0.0005, 0.0, grain.edge));
    bed.colour = mix(bed.colour, vec3f(0.07, 0.055, 0.05), 0.6 * shows * step(0.96, dice.x));
    bed.colour = mix(bed.colour, vec3f(0.68, 0.61, 0.5), 0.5 * shows * step(dice.x, 0.08));
    bed.leans -= shows * 0.5 * grain.way * smoothstep(0.0011, 0.0, grain.edge);
  }
  // Stones stick out of it, the more the thinner it lies.
  let bare = 1 - 0.85 * deep;
  if pixel < 0.0028 {
    let grain = grain_at(spot.close, 1024);
    bed.colour = mix(bed.colour, stone_of(dice_of(grain.own)), 0.6 * bare * smoothstep(0.0028, 0.001, pixel) * step(0.35, dice_of(grain.own).x));
  }
  bed = small_stones_on(bed, vec3f(0.4, 0.3, 0.1 + 0.25 * crowd_at(land, vec2f(0), land.fine.w)) * bare, 0.4, land, spot);
  return blocks_on(bed, vec2f(0.02, -0.05), vec2f(0.38, 0.34), 0.4, land, spot);
}
