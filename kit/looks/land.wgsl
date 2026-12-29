// Land with a climate: forest where it is wet, sand where it is dry, mountains in long chains, and snow where it is high
// or cold. It takes 11 readings of the bricks.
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
  let wet = saturate(rain + 0.85 * wide.w + 0.42 * rough.w + 0.6 * valleys - 0.03);
  // The nearer to a pole, the lower the ground on which snow lies all year. This says how far a spot lies over that.
  let cold = high - 2 + polar_cold * pow(abs(spot.north), 4) + 0.11 * wide.w + 0.03 * rough.w;

  // Dry ground goes from pale dunes to red stone.
  let red = smoothstep(-0.3, 0.35, folds.w + 0.55 * rough.w - 0.6 * wide.w + 0.3 * (middle.w - 0.3));
  let sand = mix(vec3f(0.49, 0.345, 0.19), vec3f(0.33, 0.165, 0.075), red);
  let forest = mix(covering.most, covering.most_far_up, smoothstep(0.4, 0.8, belt));
  var colour = mix(sand, covering.some, smoothstep(0.08, 0.3, wet));
  colour = mix(colour, covering.more, smoothstep(0.26, 0.5, wet));
  colour = mix(colour, forest, smoothstep(0.44, 0.72, wet));
  // Bare stone shows on the ridges. Where it rains, trees climb up to a line, and only the peaks above it are bare.
  let stone = mix(vec3f(0.25, 0.165, 0.095), covering.stone, smoothstep(0.2, 0.7, wet));
  colour = mix(colour, stone, 0.85 * smoothstep(0.2, 0.5, high + 0.25 * (small.w - 0.3) + 0.2 * (fine.w - 0.3) - 0.36 * smoothstep(0.35, 0.8, wet)));
  colour = mix(colour, vec3f(0.17, 0.135, 0.08), smoothstep(-0.4, -0.12, cold));
  colour *= max(1 + 0.3 * rough.w - 0.35 * foot * valleys, 0.4);
  let snow = smoothstep(0.0, 0.05, cold + 0.07 * (middle.w - 0.4) + 0.13 * (small.w - 0.4) + 0.1 * (fine.w - 0.4));
  colour = mix(colour, vec3f(0.8, 0.82, 0.85), snow);

  var skin = matt(colour);
  skin.leans = steep + 0.055 * (0.35 + 0.65 * foot) * rough.xyz;
  skin.gloss = 0.2 * snow;
  return skin;
}
