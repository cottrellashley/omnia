// A cold desert of rust: bright dust over dark rock, old craters that the dust has half filled, and white frost at the
// poles. It takes 6 readings, and looks at 8 cells for each of 4 sizes of crater.
fn red_dust(spot: Spot) -> Skin {
  let wide = hills_on_hills(1.55 * spot.at + 2.9, 1.55 * spot.pixel, 2, 0.22);
  let rough = hills_on_hills(13 * spot.at + 0.2 * wide.xyz, 13 * spot.pixel, 3, 0.3);
  var leans = 0.045 * rough.xyz;
  var bright = 0.0;
  var often = 3.1;
  for (var size = 0u; size < 4; size += 1) {
    let seen = saturate(2 - 11 * spot.pixel * often);
    if seen <= 0 { break; }
    let one = craters(often * (spot.at + 0.0016 * wide.xyz) + 0.01 * rough.xyz, often, size + 3);
    leans += 0.55 * seen * one.xyz;
    bright += 0.2 * seen * min(one.w, 0);
    often *= 2.6;
  }
  // The wind sweeps the dust off the dark rock in one place, and lays it down in another.
  let swept = smoothstep(0.02, 0.34, wide.w + 0.22 * rough.w - 0.12 * abs(spot.north));
  var colour = mix(vec3f(0.335, 0.158, 0.066), vec3f(0.128, 0.068, 0.042), 0.85 * swept);
  colour *= 1 + 0.16 * rough.w + bright;
  let frost = smoothstep(0.968, 0.99, abs(spot.north) + 0.016 * rough.w + 0.006 * wide.w);
  colour = mix(colour, vec3f(0.62, 0.6, 0.57), 0.92 * frost);
  var skin = matt(colour);
  skin.leans = leans * (1 - 0.7 * frost);
  return skin;
}
