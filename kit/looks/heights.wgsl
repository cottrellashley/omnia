// High land without water or life: stone in ridges and deep valleys, with dust on whatever lies flat. It takes 7
// readings.
const HEIGHTS_VALLEY = vec3f(0.2, 0.115, 0.076);
const HEIGHTS_RIDGE = vec3f(0.29, 0.172, 0.108);
const HEIGHTS_DUST = vec3f(0.36, 0.238, 0.142);

fn heights(spot: Spot) -> Skin {
  let wide = hills_on_hills(2.1 * spot.at + 8.2, 2.1 * spot.pixel, 2, 0.28);
  let bent = spot.at + 0.012 * wide.xyz;
  // Three sizes of ridges. The finer ones grow on the higher ground of the coarser ones, as wear leaves them.
  let great = mountains(6 * bent + 2.7, 6 * spot.pixel);
  let middle = mountains(29 * bent.yzx + 6.1, 29 * spot.pixel);
  let small = mountains(140 * spot.at.zxy + 0.8, 140 * spot.pixel);
  let rough = hills_on_hills(420 * spot.at, 420 * spot.pixel, 2, 0.25);
  let on_great = 0.35 + 1.1 * great.w;
  let on_middle = on_great * (0.4 + 0.9 * middle.w);
  let high = 0.55 * great.w + 0.42 * on_great * middle.w + 0.2 * on_middle * small.w;

  let stone = mix(HEIGHTS_VALLEY, HEIGHTS_RIDGE, smoothstep(0.25, 0.75, high + 0.15 * wide.w));
  let lies_flat = smoothstep(0.42, 0.06, high + 0.08 * rough.w);
  var skin = matt(mix(stone, HEIGHTS_DUST, 0.8 * lies_flat) * (1 + 0.13 * rough.w));
  skin.leans = 0.075 * great.xyz + 0.085 * on_great * middle.zxy + 0.08 * on_middle * small.yzx + 0.04 * rough.xyz;
  return skin;
}
