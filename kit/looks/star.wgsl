// The face of a star: gas that boils in cells of every size, brighter threads and folds between them, dark ribbons, and
// dark spots in two belts with bright gas round them. The edge is dimmer and redder than the middle.
fn star(spot: Spot) -> Skin {
  return face_of_star(spot, 0, spot.warmth);
}

// `restless`: from 0, a star at rest, to 1, a young one. It spins fast and is stirred up nearly everywhere, and it is
// cooler. `warmth`: how hot it is, as a spot has it. It takes 8 readings.
fn face_of_star(spot: Spot, restless: f32, warmth: f32) -> Skin {
  // The gas of a star that is much hotter does not boil. So it has no spots, and its face is nearly even.
  let boils = smoothstep(1.4, 1.1, warmth);
  let lively = mix(0.5, 1.0, boils);
  let turned = TURNED * spot.at;
  let wide = hills(2.6 * spot.at + 5.5, 2.6 * spot.pixel);
  let boil = hills(15 * turned.zxy + 0.5 * wide.xyz, 15 * spot.pixel);
  // Folds of gas as large as a planet, and threads on them. Both are what one sees of it from far off.
  let folds = mountains(5.2 * turned + 0.3 * wide.yzx, 5.2 * spot.pixel).w;
  let threads = mountains(23 * turned.yzx + 0.25 * boil.xyz, 23 * spot.pixel).w;
  // Cells, finer cells in them, and in those the grains, each as large as a country.
  let net = mud(42 * turned.zxy + 0.25 * boil.xyz, 42 * spot.pixel);
  let cells = mud(150 * turned + 0.5 * boil.yzx, 150 * spot.pixel);
  let grains = mud(700 * turned.zxy + 0.12 * boil.zxy, 700 * spot.pixel);
  // Where the star is stirred up, in two belts beside its middle. Spots come out there in groups.
  let belts = smoothstep(0.62, 0.4, abs(spot.north)) * smoothstep(0.03, 0.17, abs(spot.north));
  let stirred = boils * smoothstep(-0.05 - 0.17 * restless, 0.36, wide.w) * max(belts, 0.8 * restless);
  let great = spot_in(mud(11 * spot.at + 0.05 * boil.xyz, 11 * spot.pixel), 0.56 * stirred, 0.8);
  let small = spot_in(net, 0.5 * stirred * stirred, 0.4);
  let ring = max(great.x, 0.9 * small.x);
  let heart = max(great.y, small.y);
  // Ribbons of cooler gas hang along the folds, away from where it is stirred up.
  let ribbon = boils * smoothstep(0.6, 0.95, folds) * smoothstep(0.12, -0.3, wide.w);
  let edge = 1 - spot.square;
  let at_edge = mix(0.56, 0.36, boils);
  var warm = (1.1 - 0.22 * restless) * mix(at_edge, 1.0, pow(max(spot.square, 0), 0.66));
  warm *= 1 + lively * ((0.2 + 0.3 * restless) * (folds - 0.4) + 0.3 * (threads - 0.4) + 0.14 * boil.w + (0.08 + 0.2 * restless) * wide.w);
  warm *= 1 + lively * 0.75 * (net.x - 0.21 + cells.x - 0.21 + grains.x - 0.21);
  // Round the spots the threads are bright. They are seen best toward the edge, because they stand higher.
  warm += stirred * (0.16 + 0.3 * edge) * smoothstep(0.3, 0.75, threads);
  warm *= (1 - 0.34 * ribbon) * mix(1.0, 0.6, ring) * mix(1.0, 0.4, heart);
  var skin = matt(vec3f(0));
  skin.gives = glow_of(max(warm, 0.12), warmth);
  return skin;
}

// The light of glowing gas: deep orange where it is cooler, then golden, and nearly white where it is hottest. 1 is the
// middle of a star. One that is about as hot as white light, or a little cooler, is golden all over. A cool one is red, and
// a hot one is white with some blue in it. The cooler it is, the more a dark place stands out.
fn glow_of(warm: f32, warmth: f32) -> vec3f {
  let cool = smoothstep(0.92, 0.5, warmth);
  let hot = smoothstep(1.05, 1.7, warmth);
  let colour = mix(mix(vec3f(0.78, 0.48, 0.06), vec3f(0.62, 0.13, 0.012), cool), vec3f(0.42, 0.6, 0.98), hot);
  let rises = mix(mix(vec3f(1.0, 2.0, 3.6), vec3f(1.0, 2.4, 4.2), cool), vec3f(2.0, 1.6, 1.2), hot);
  return colour * pow(vec3f(warm), rises);
}

// The spot in one cell of a net, as large as this share of the cell: how much of its pale ring lies here, and how much of
// its dark heart. Only so many of the cells have one.
fn spot_in(cell: vec4f, large: f32, often: f32) -> vec2f {
  let own = large * smoothstep(1 - often, 1.0, cell.z);
  if own < 0.02 { return vec2f(0); }
  let away = cell.y / own;
  return vec2f(smoothstep(1.1, 0.92, away), smoothstep(0.6, 0.42, away));
}
