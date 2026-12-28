// The face of a star: grains that boil, a net of brighter threads round them, dark spots in two belts, and an edge that is
// dimmer and redder than the middle. It takes 7 readings.
fn star(spot: Spot) -> Skin {
  let turned = TURNED * spot.at;
  let wide = hills(3.1 * spot.at + 5.5, 3.1 * spot.pixel);
  let boil = hills(27 * turned.zxy, 27 * spot.pixel);
  // A net with meshes of a thirtieth of the star, finer cells in it, and in those the grains, each as large as a country.
  let net = mud(30 * turned.yzx + 0.4 * boil.xyz, 30 * spot.pixel);
  let cells = mud(110 * turned.zxy + 0.6 * boil.yzx, 110 * spot.pixel);
  let grains = mud(640 * turned + 0.12 * boil.zxy, 640 * spot.pixel);
  // Where the star is stirred up, in two belts beside its middle. Spots come out there in groups.
  let belt = smoothstep(0.66, 0.45, abs(spot.north)) * smoothstep(0.02, 0.16, abs(spot.north));
  let stirred = smoothstep(-0.12, 0.42, wide.w) * belt;
  let great = spot_in(mud(11 * spot.at + 0.05 * boil.xyz, 11 * spot.pixel), 0.36 * stirred, 0.62);
  let small = spot_in(mud(40 * turned.zxy + 0.1 * boil.xyz, 40 * spot.pixel), 0.4 * stirred * stirred, 0.5);
  let ring = max(great.x, 0.9 * small.x);
  let heart = max(great.y, small.y);
  // Round the spots the net is bright. It is seen best toward the edge, because it stands higher.
  let edge = 1 - spot.square;
  let threads = smoothstep(0.24, 0.0, net.x) - 0.3;
  let torch = threads * (0.16 + (0.4 + 1.3 * edge) * stirred);
  let boils = 0.24 * boil.w + 0.16 * wide.w + 0.9 * (cells.x - 0.21) + 0.9 * (grains.x - 0.21);
  let dimmer = pow(vec3f(max(spot.square, 0.03)), vec3f(0.42, 0.78, 1.3));
  var skin = matt(vec3f(0));
  skin.gives = STAR_FACE * dimmer * max(1 + boils + torch, 0.3) * mix(vec3f(1), vec3f(0.42, 0.27, 0.16), ring)
    * mix(vec3f(1), vec3f(0.1, 0.05, 0.03), heart);
  return skin;
}
const STAR_FACE = vec3f(0.76, 0.375, 0.07);

// The spot in one cell of a net, as large as this share of the cell: how much of its pale ring lies here, and how much of
// its dark heart. Only so many of the cells have one.
fn spot_in(cell: vec4f, large: f32, often: f32) -> vec2f {
  let own = large * smoothstep(1 - often, 1.0, cell.z);
  if own < 0.02 { return vec2f(0); }
  let away = cell.y / own;
  return vec2f(smoothstep(1.1, 0.92, away), smoothstep(0.6, 0.42, away));
}
