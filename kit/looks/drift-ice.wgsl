// Ice that drifts on the sea: white floes of every size under snow, and dark water where they part. It takes 7 readings.
fn drift_ice(spot: Spot) -> Skin {
  let slow = hills_on_hills(5.3 * spot.at + 2.7, 5.3 * spot.pixel, 2, 0.3);
  // Wind and streams bend the rows of floes, and open them in some places more than in others.
  let bent = spot.at + 0.03 * cross(spot.at, slow.xyz);
  let loose = saturate(0.5 + 0.9 * slow.w);
  // Fields of floes, the floes in them, and the cakes that those break into.
  let plates = mud(17 * bent, 17 * spot.pixel);
  let fields = mud(75 * (TURNED * bent), 75 * spot.pixel);
  let floes = mud(520 * bent.zxy, 520 * spot.pixel);
  let cakes = mud(3700 * (TURNED * bent.yzx), 3700 * spot.pixel);
  let open = max(
    max(parted(plates.x, 0.015 + 0.07 * loose, 17 * spot.pixel), parted(fields.x, 0.015 + 0.14 * loose, 75 * spot.pixel)),
    max(parted(floes.x, 0.02 + 0.13 * loose, 520 * spot.pixel), parted(cakes.x, 0.01 + 0.09 * loose, 3700 * spot.pixel)),
  );
  // Where a floe has only just frozen it is thin, and the dark sea shines through it.
  let thin = max(smoothstep(0.7, 1.0, fields.z), 0.8 * smoothstep(0.75, 1.0, floes.z)) * loose;
  let snow = mix(vec3f(0.63, 0.7, 0.77), vec3f(0.2, 0.31, 0.39), 0.8 * thin) * (0.8 + 0.16 * plates.z + 0.1 * cakes.z);
  var skin = matt(mix(snow, vec3f(0.006, 0.024, 0.052), 0.93 * open));
  skin.leans = 0.02 * slow.xyz;
  skin.gloss = mix(0.25, 0.86, open);
  return skin;
}

// How much of a pixel lies in the water between two floes, by how far it is to their edge. The edge of a floe is sharp.
fn parted(far: f32, wide: f32, pixel: f32) -> f32 {
  return smoothstep(wide, wide - min(wide, 0.15 * wide + 1.5 * pixel), far);
}
