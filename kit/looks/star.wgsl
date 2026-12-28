// The face of a star: grains that boil, dark spots in two belts, and an edge that is dimmer and redder than the middle. It
// takes 6 readings.
fn star(spot: Spot) -> Skin {
  let wide = hills_on_hills(2.6 * spot.at + 5.5, 2.6 * spot.pixel, 2, 0.2);
  let boil = hills(34 * spot.at, 34 * spot.pixel);
  let turned = TURNED * spot.at;
  let great = mud(26 * turned + 0.12 * boil.xyz, 26 * spot.pixel);
  let grains = mud(120 * turned.yzx + 0.1 * boil.xyz, 120 * spot.pixel);
  let small = mud(640 * turned.zxy, 640 * spot.pixel);
  let grain = 0.6 * (great.x - 0.2) + 1.0 * (grains.x - 0.2) + 0.8 * (small.x - 0.2) + 0.12 * boil.w;
  // Spots stand in two belts beside its middle: a dark heart, and a paler ring round it.
  let belt = smoothstep(0.5, 0.3, abs(abs(spot.north) - 0.34) * 3.2);
  let field = (wide.w + 0.3 * boil.w) * belt;
  let ring = smoothstep(0.3, 0.35, field);
  let heart = smoothstep(0.38, 0.43, field);
  // Round the spots, and best seen toward the edge, the face is brighter.
  let torch = smoothstep(0.05, 0.3, field) * smoothstep(0.22, 0.0, great.x) * (1 - ring);
  let edge = 1 - spot.square;
  let dimmer = pow(vec3f(max(spot.square, 0.02)), vec3f(0.42, 0.75, 1.2));
  let bright = 1 + grain * (1 + 0.6 * wide.w) + (0.15 + 0.6 * edge) * torch;
  var skin = matt(vec3f(0));
  skin.gives = vec3f(0.95, 0.6, 0.21) * dimmer * bright * mix(vec3f(1), vec3f(0.55, 0.42, 0.3), ring)
    * mix(vec3f(1), vec3f(0.3, 0.2, 0.14), heart);
  return skin;
}
