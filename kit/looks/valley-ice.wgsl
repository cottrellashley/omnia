// Surface module 0.82 0.93 1
// Soft bands of drifted snow, slivers of blue ice across the stream and silt in the folds.
// All detail sticks to the ground as the terminus moves. The bands are illustrative.
fn valley_ice(spot: Spot) -> Skin {
  let p = spot.at;
  let width = spot.pixel;
  let basin = hills(670 * p, 670 * width);
  let sweep = hills_on_hills(2050 * p + 0.17 * basin.yzx, 2050 * width, 2, 0.19);
  let grain = hills_on_hills(12000 * p + 0.36 * sweep.xyz, 12000 * width, 2, 0.22);
  let fold = hills(turned_valley(p) + 0.7 * sweep.xyz + 0.2 * grain.xyz, 36000 * width);
  let powdered = 0.43 * sweep.w + 0.37 * grain.w + 0.12 * fold.w;
  let snow = mix(vec3f(0.31, 0.47, 0.60), vec3f(0.78, 0.79, 0.80),
                 smoothstep(-0.37, 0.18, powdered - 0.02));
  let seam = (1 - smoothstep(0.01, 0.09 + 2400 * width, abs(grain.w + 0.33 * fold.w)))
           * (1 - smoothstep(0.000008, 0.000032, width)) * smoothstep(-0.2, 0.5, sweep.w);
  let dust = smoothstep(0.16, 0.52, basin.w - 0.3 * grain.w);
  let surface = mix(snow, vec3f(0.35, 0.34, 0.305), 0.37 * dust);
  var skin = matt(mix(surface, vec3f(0.10, 0.29, 0.41), 0.55 * seam));
  skin.leans = 0.11 * sweep.xyz + 0.085 * grain.xyz + 0.035 * fold.xyz;
  skin.gloss = 0.17;
  return skin;
}

fn turned_valley(p: vec3f) -> vec3f {
  return (TURNED * p) * vec3f(38000, 6500, 19000);
}
