// Ground that volcanoes lay down anew all the time: yellow sulphur, white frost, rust at the poles, dark lakes of lava and
// red rings round some of them. It takes 5 readings.
fn sulphur(spot: Spot) -> Skin {
  let wide = hills_on_hills(1.9 * spot.at + 4.4, 1.9 * spot.pixel, 2, 0.3);
  let fine = hills(26 * spot.at + 0.5 * wide.xyz, 26 * spot.pixel);
  let turned = TURNED * spot.at;
  let vents = mud(5.2 * turned + 0.05 * fine.xyz, 5.2 * spot.pixel);
  let lakes = mud(12 * turned.yzx + 0.08 * fine.xyz, 12 * spot.pixel);
  var colour = mix(vec3f(0.44, 0.31, 0.12), vec3f(0.53, 0.445, 0.24), smoothstep(-0.35, 0.35, wide.w + 0.25 * fine.w));
  colour = mix(colour, vec3f(0.6, 0.58, 0.5), 0.8 * smoothstep(0.22, 0.6, wide.w + 0.3 * fine.w));
  colour = mix(colour, vec3f(0.3, 0.15, 0.06), 0.7 * smoothstep(0.55, 0.95, abs(spot.north) + 0.2 * wide.w + 0.1 * fine.w));
  // What a great vent throws out comes down in a ring round it.
  let great = smoothstep(0.86, 0.92, vents.z);
  let ring = great * smoothstep(0.13, 0.0, abs(vents.y - 0.3 - 0.04 * fine.w));
  colour = mix(colour, vec3f(0.42, 0.13, 0.04), 0.42 * ring * (0.6 + fine.w));
  let lake = max(great * smoothstep(0.09, 0.065, vents.y), smoothstep(0.66, 0.7, lakes.z) * smoothstep(0.2, 0.15, lakes.y / lakes.z));
  colour = mix(colour, vec3f(0.045, 0.032, 0.022), 0.88 * lake);
  var skin = matt(colour * (1 + 0.12 * fine.w));
  skin.leans = 0.012 * wide.xyz + 0.01 * fine.xyz;
  return skin;
}
