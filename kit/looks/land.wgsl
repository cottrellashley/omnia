// Land with a climate: forest where it is wet, sand where it is dry, mountains in long chains, and snow where it is high
// or cold. How wet and how warm a place is follows from the maps of the climate. Where there are none, it goes by how far
// the place lies from the middle of the globe. It takes 11 readings of the bricks.
fn land(spot: Spot) -> Skin {
  return land_with(spot, PLANTS);
}

// The colours of what covers the ground: where some rain falls, where more does, and where the most does, near the middle
// of the globe and toward its poles. The last is that of the stone on wet ridges.
struct Covering {
  some: vec3f,
  more: vec3f,
  most: vec3f,
  most_far_up: vec3f,
  stone: vec3f,
}

const PLANTS = Covering(
  vec3f(0.235, 0.18, 0.075),
  vec3f(0.105, 0.112, 0.03),
  vec3f(0.035, 0.055, 0.0105),
  vec3f(0.032, 0.046, 0.0165),
  vec3f(0.135, 0.112, 0.055),
);

fn land_with(spot: Spot, covering: Covering) -> Skin {
  return land_under(spot, covering, 1.9);
}

// The same where it is so much colder at the poles than at the middle of the globe.
fn land_under(spot: Spot, covering: Covering, polar_cold: f32) -> Skin {
  let wide = hills_on_hills(1.9 * spot.at + 3.1, 1.9 * spot.pixel, 2, 0.3);
  // Mountains stand in chains, along the lines where slow hills go over into slow hollows.
  let folds = hills(1.25 * spot.at + 0.05 * wide.xyz + 11.7, 1.25 * spot.pixel);
  let chain = smoothstep(0.26, 0.03, abs(folds.w + 0.1 * wide.w)) * smoothstep(-0.32, 0.1, wide.w);
  let foot = 0.14 + 0.86 * chain;
  // Four sizes of mountains. The finer ones grow on the higher ground of the coarser ones, as wear leaves them.
  // The ground is bent before it is asked, so that no ridge runs in a smooth ring. Small ridges are bent less than large
  // ones, or they would be drawn out into threads.
  let first = hills(23 * spot.at, 23 * spot.pixel);
  let bent = spot.at + 0.003 * wide.xyz;
  let great = mountains(9 * (bent + 0.006 * first.yzx), 9 * spot.pixel);
  let middle = mountains(41 * (bent + 0.0022 * first.yzx).yzx + 3.3, 41 * spot.pixel);
  let small = mountains(190 * (spot.at + 0.0004 * first.yzx).zxy + 5.9, 190 * spot.pixel);
  let fine = mountains(1100 * spot.at.yxz + 1.7, 1100 * spot.pixel);
  let on_great = 0.35 + 1.1 * great.w;
  let on_middle = on_great * (0.4 + 0.9 * middle.w);
  let high = foot * (0.6 * great.w + 0.42 * on_great * middle.w + 0.2 * on_middle * small.w);
  // The slopes are told steeper than they are, as every relief map does. From far above true ones would not show.
  let steep = foot * (0.05 * great.xyz + 0.07 * on_great * middle.zxy)
    + (0.2 + 0.8 * chain) * (0.075 * on_middle * small.yzx + 0.07 * on_middle * fine.yxz);
  let rough = first + hills_on_hills(161 * spot.at.zxy + 4.7, 161 * spot.pixel, 3, 0.24).yzxw * vec4f(1.68, 1.68, 1.68, 0.24);

  // Rain falls near the middle of the globe and again half of the way to its poles. Between them lie the deserts. Water
  // gathers in the valleys, so there the ground is greener than on the ridges.
  let belt = abs(spot.north + 0.05 * wide.w);
  let rain = 1 - smoothstep(0.04, 0.38, belt) + smoothstep(0.46, 0.8, belt);
  let valleys = 0.25 * (0.3 - middle.w) + 0.4 * (0.3 - small.w) + 0.45 * (0.3 - fine.w);
  var wet = rain + 0.85 * wide.w + 0.42 * rough.w + 0.6 * valleys - 0.03;
  // The nearer to a pole, the lower the ground on which snow lies all year. This says how far a spot lies over that.
  var cold = high - 2 + polar_cold * pow(abs(spot.north), 4) + 0.11 * wide.w + 0.03 * rough.w;
  var far_up = smoothstep(0.4, 0.8, belt);
  var stony = 0.0;
  let told = spot.climate.told;
  if told > 0 {
    // The cells of the maps are wide. So the place is bent by the hills, and nobody sees where one cell ends.
    let year = climate_at(normalize(spot.at + 0.03 * wide.xyz + 0.012 * first.yzx), spot.climate);
    wet = mix(wet, wet_by(year) + 0.22 * wide.w + 0.3 * rough.w + 0.5 * valleys, told);
    // The higher the ground, the colder it is: 18 degrees at the foot of the highest peaks. Where the warmest month stays
    // below freezing, snow lies all year.
    cold = mix(cold, high - year.warmest / 18 + 0.04 * wide.w + 0.03 * rough.w, told);
    far_up = mix(far_up, smoothstep(12.0, -4.0, year.coldest), told);
    stony = told * (1.1 * smoothstep(40.0, 200.0, year.rain) - 0.6);
  }
  wet = saturate(wet);

  // Dry ground goes from pale dunes to red stone.
  let red = smoothstep(-0.3, 0.35, folds.w + 0.55 * rough.w - 0.6 * wide.w + 0.3 * (middle.w - 0.3) + stony);
  let sand = mix(vec3f(0.49, 0.345, 0.19), vec3f(0.33, 0.165, 0.075), red);
  let forest = mix(covering.most, covering.most_far_up, far_up);
  var colour = mix(sand, covering.some, smoothstep(0.08, 0.3, wet));
  colour = mix(colour, covering.more, smoothstep(0.26, 0.5, wet));
  colour = mix(colour, forest, smoothstep(0.44, 0.72, wet));
  // Bare stone shows on the ridges. Where it rains, trees climb up to a line, and only the peaks above it are bare.
  let stone = mix(vec3f(0.25, 0.165, 0.095), covering.stone, smoothstep(0.2, 0.7, wet));
  colour = mix(colour, stone, 0.85 * smoothstep(0.2, 0.5, high + 0.25 * (small.w - 0.3) + 0.2 * (fine.w - 0.3) - 0.36 * smoothstep(0.35, 0.8, wet)));
  // No tree grows where the warmest month stays below 10 degrees.
  let treeless = smoothstep(mix(-0.4, -0.62, told), mix(-0.12, -0.3, told), cold);
  colour = mix(colour, vec3f(0.17, 0.135, 0.08), treeless);
  colour *= max(1 + 0.3 * rough.w - 0.35 * foot * valleys, 0.4);
  let snow = smoothstep(0.0, 0.05, cold + 0.07 * (middle.w - 0.4) + 0.13 * (small.w - 0.4) + 0.1 * (fine.w - 0.4));
  colour = mix(colour, vec3f(0.8, 0.82, 0.85), snow);

  var skin = matt(colour);
  skin.leans = steep + 0.055 * (0.35 + 0.65 * foot) * rough.xyz;
  skin.gloss = 0.2 * snow;
  return skin;
}

// How much of the ground the plants of a climate would cover, from 0 to 1. The warmer it is, the more rain dries up again.
// So this goes by the rain against that at which land is called dry (Köppen's rule: 20 mm for each degree, and 140 more).
fn wet_by(year: Climate) -> f32 {
  let dry_below = max(10 * (year.coldest + year.warmest) + 140, 40);
  let falls = year.rain / dry_below;
  return falls * falls / (falls * falls + 1.6);
}
