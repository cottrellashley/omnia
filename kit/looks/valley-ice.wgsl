// Surface module 0.82 0.93 1
// Each filtered brick already carries three octaves. Use the broad slope to turn
// the blue seams, so neither level slides as the boundary moves.
fn valley_ice(spot: Spot) -> Skin {
  let sweep = hills(2050 * spot.at, 2050 * spot.pixel);
  let fold = hills((TURNED * spot.at) * vec3f(24000, 6400, 12500) + 0.36 * sweep.xyz, 24000 * spot.pixel);
  let band = smoothstep(-0.37, 0.18, 0.47 * sweep.w + 0.35 * fold.w - 0.02);
  let snow = mix(vec3f(0.31, 0.47, 0.60), vec3f(0.78, 0.79, 0.80), band);
  let seam = (1 - smoothstep(0.01, 0.085 + 2400 * spot.pixel, abs(fold.w)))
           * (1 - smoothstep(0.000008, 0.000032, spot.pixel)) * smoothstep(-0.2, 0.5, sweep.w);
  var skin = matt(mix(snow, vec3f(0.10, 0.29, 0.41), 0.55 * seam));
  skin.leans = 0.11 * sweep.xyz + 0.085 * fold.xyz;
  skin.gloss = 0.17;
  return skin;
}
