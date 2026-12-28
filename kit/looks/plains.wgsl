// Wide plains without water or life: pale dust that the wind has laid down, dark sand where it has swept it away, and
// craters that are half filled with both. It takes 7 readings, and looks at 8 cells for each of 5 sizes of crater.
const PLAINS_DUST = vec3f(0.43, 0.3, 0.172);
const PLAINS_OLD_DUST = vec3f(0.36, 0.218, 0.112);
const PLAINS_SAND = vec3f(0.155, 0.108, 0.078);
const PLAINS_DARK_SAND = vec3f(0.09, 0.069, 0.056);

fn plains(spot: Spot) -> Skin {
  let wide = hills_on_hills(1.35 * spot.at + 5.3, 1.35 * spot.pixel, 2, 0.2);
  // The wind blows round the globe, and draws dust and sand out into long tongues.
  let blown = spot.at + 0.06 * cross(spot.at, wide.xyz);
  let tongues = hills(vec3f(2.6, 2.6, 15) * blown + 2.6, 12 * spot.pixel).w;
  let rough = hills_on_hills(23 * spot.at.yzx, 23 * spot.pixel, 3, 0.4);
  let old = mountains(4.3 * spot.at + 1.4, 4.3 * spot.pixel);

  var leans = 0.03 * old.xyz + 0.03 * rough.zxy;
  var fallen = 0.0;
  var often = 3.1;
  for (var size = 1u; size < 6; size += 1) {
    // A crater of less than about three pixels across would only glitter.
    let seen = saturate(2 - 11 * spot.pixel * often);
    if seen <= 0 { break; }
    let one = craters(often * (spot.at + 0.0016 * wide.xyz) + 0.009 * rough.xyz, often, size);
    // Dust lies deep in them, so their walls are low, and nothing is left of the rays round the young ones.
    leans += 0.55 * seen * one.xyz;
    fallen += seen * min(one.w, 0.0);
    often *= 2.6;
  }

  let swept = smoothstep(-0.05, 0.5, wide.w + 0.2 * tongues + 0.1 * rough.w - 0.5 * fallen);
  let dust = mix(PLAINS_OLD_DUST, PLAINS_DUST, smoothstep(-0.55, 0.35, wide.w - 0.2 * tongues));
  let sand = mix(PLAINS_SAND, PLAINS_DARK_SAND, smoothstep(0.2, 0.7, wide.w));
  var skin = matt(mix(dust, sand, 0.94 * swept) * (1 + 0.09 * rough.w + 0.12 * (old.w - 0.3)));
  skin.leans = leans;
  return skin;
}
