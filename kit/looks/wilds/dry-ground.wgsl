// Dry land where few stones lie: sand that the wind has laid down, bare earth, and earth under low bushes. They lie in patches
// beside each other and beside stones. So all of them share their hills, their dry beds and their tones, and where one ends
// nobody sees a line.

const FINE_SAND = vec3f(0.46, 0.36, 0.24);
const RED_GRAINS = vec3f(0.4, 0.27, 0.16);
const COARSE_SAND = vec3f(0.34, 0.27, 0.195);
const PALE_CRUST = vec3f(0.42, 0.335, 0.24);
const WARM_CRUST = vec3f(0.315, 0.225, 0.15);
const LIVING_CRUST = vec3f(0.175, 0.14, 0.108);
const IN_EARTH = vec3f(0.06, 0.042, 0.03);
const DRY_STALK = vec3f(0.5, 0.42, 0.28);
const GREY_LEAF = vec3f(0.2, 0.205, 0.135);
const DULL_LEAF = vec3f(0.125, 0.138, 0.066);
const DEAD_TWIG = vec3f(0.235, 0.185, 0.14);

// What every spot of it needs: the hills from a kilometre across down to a step, and how far it lies in a dry bed.
struct Land {
  vast: vec4f,
  wide: vec4f,
  fine: vec4f,
  finer: vec4f,
  finest: vec4f,
  washed: f32,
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
  bed.colour = mix(bed.colour, WASHED, 0.6 * land.washed);
  bed.leans = broad + 1.4 * tongue.xy + 0.35 * streak.xy;
  // It lies in low waves, 20 m apart, then in waves of a few steps, and in ripples as wide as a hand.
  var open_sand = 1.0;
  if pixel < 7 {
    let wave = many_waves(spot.at + 4 * land.fine.zw, WIDE, vec2f(4, 1), pixel);
    let one = dune_at(wave, smoothstep(0.25, 0.9, lies + 0.35 * land.fine.z), 0.42, pixel);
    open_sand -= one.steep;
    bed.leans += one.leans;
    bed.ink = 0.45 * one.crest;
    bed.colour *= 1 + 0.12 * (one.high - 0.35);
  }
  if pixel < 1 {
    let wave = many_waves(spot.at + 0.35 * land.finer.zw, WIDE, vec2f(33, -5), pixel);
    let one = dune_at(wave, open_sand * smoothstep(0.75, 0.1, abs(lies + 0.25 + 0.3 * land.finer.w)), 0.36, pixel);
    bed.leans += one.leans;
    bed.colour *= 1 + 0.16 * (one.high - 0.35);
  }
  // Few stones stick out of it.
  let bare = 1 - 0.85 * deep;
  if pixel < 0.0028 {
    let grain = grain_at(spot.close, 1024);
    bed.colour = mix(bed.colour, stone_of(dice_of(grain.own)), 0.6 * bare * smoothstep(0.0028, 0.001, pixel));
  }
  if pixel < 0.011 { bed = stones_on(bed, spot.close, NEAR, vec2f(230, 60), 0.6 * bare, 0.1, spot); }
  if pixel < 0.05 { bed = stones_on(bed, spot.close, NEAR, vec2f(52, -19), 0.34 * bare, 0.3, spot); }
  if pixel < 0.22 { bed = stones_on(bed, spot.close + 0.05 * land.finest.zw, NEAR, vec2f(11, 5), 0.15 * bare, 0.4, spot); }
  if pixel < 0.04 {
    let ripple = many_waves(spot.close + 0.05 * land.finest.zw, NEAR, vec2f(10, 2), pixel);
    let one = dune_at(ripple, open_sand * smoothstep(0.1, 0.7, deep + 0.3 * land.finest.w), 0.42, pixel);
    bed.leans += one.leans;
    bed.colour *= 1 + 0.2 * (one.high - 0.35);
  }
  return bed;
}

// Bare earth: a crust that has cracked as it dried, with rills that the last rain has cut and dark skins of what lives on it.
fn earth_on(land: Land, broad: vec2f, spot: Spot) -> Bed {
  let pixel = spot.pixel;
  let rill = few_ridges(spot.at + 14 * land.fine.zw + 1.6 * land.finer.zw, WIDE, vec2f(7, -3), pixel);
  let small_rill = few_ridges(spot.at + 1.7 * land.finer.zw + 0.2 * land.finest.zw, WIDE, vec2f(29, 13), pixel);
  let runs = max(land.washed, max(smoothstep(0.66, 0.82, rill.z), 0.8 * smoothstep(0.7, 0.86, small_rill.z + 0.12 * land.fine.w)));
  let lives = (1 - runs) * smoothstep(-0.05, 0.5, 0.6 * land.wide.w + 0.5 * land.fine.z + 0.4 * land.finer.z + 0.25 * land.finest.z);
  var bed: Bed;
  bed.colour = mix(WARM_CRUST, PALE_CRUST, smoothstep(-0.6, 0.7, land.vast.w + 0.6 * land.fine.w + 0.3 * land.finer.w));
  bed.colour = mix(bed.colour, LIVING_CRUST, 0.42 * lives);
  bed.colour = mix(bed.colour, WASHED, 0.75 * runs) * (1 + 0.1 * land.finer.z + 0.08 * land.finest.z);
  bed.leans = broad - 1.1 * runs * (rill.xy + 0.35 * small_rill.xy);
  return bed;
}

fn wild(spot: Spot) -> Ground {
  let pixel = spot.pixel;
  var land: Land;
  land.vast = vast_hills(spot, vec2f(0));
  land.wide = many_hills(spot.at, WIDE, vec2f(1, 0), pixel);
  land.fine = many_hills(spot.at, WIDE, vec2f(6, 1), pixel);
  land.finer = many_hills(spot.at, WIDE, vec2f(40, -9), pixel);
  land.finest = many_hills(spot.close, NEAR, vec2f(5, 1), pixel);
  let wash = washed_at(spot, land.vast, land.wide, land.fine);
  land.washed = wash.z;
  let broad = 13 * land.vast.xy + 6 * land.wide.xy + 1.3 * land.fine.xy + 0.14 * land.finer.xy + 0.01 * land.finest.xy - 3 * wash.z * wash.xy;
  var bed: Bed;
  if IS_SAND { bed = sand_on(land, broad, spot); } else { bed = earth_on(land, broad, spot); }
  return Ground(bed.colour, 0, 1, bed.leans, bed.ink);
}
