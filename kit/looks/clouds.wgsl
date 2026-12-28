// Clouds, as they lie over a body with clear air when it is seen from space. No source says where they lay at an hour, so
// they are a pattern that looks like weather: a belt along the equator, dry skies on both sides of it, and long fronts
// that wind round the storms further out. `share` says how cloudy it is, from 0 to 1. It takes 5 readings.
fn clouds(spot: Spot, share: f32) -> Skin {
  var at = spot.at;
  // Nine storms, in the middle latitudes of both halves. They stand here one by one, and not in a list, because some
  // chips give every pixel a list of its own.
  at = wound(at, vec3f(0.6318, 0.3808, 0.6751), 0.0851);
  at = wound(at, vec3f(-0.9261, 0.1151, -0.3593), 0.1108);
  at = wound(at, vec3f(0.7998, -0.1297, 0.5861), 0.0821);
  at = wound(at, vec3f(-0.4104, -0.7742, -0.4819), 0.0641);
  at = wound(at, vec3f(-0.9317, 0.1117, 0.3455), 0.072);
  at = wound(at, vec3f(0.2904, -0.5971, -0.7477), 0.1144);
  at = wound(at, vec3f(-0.8496, -0.1216, 0.5132), 0.0575);
  at = wound(at, vec3f(0.2806, 0.6081, -0.7426), 0.1019);
  at = wound(at, vec3f(0.2227, 0.7227, 0.6543), 0.0945);
  // The air streams along the hills of a slow pattern and not down them, which draws the clouds out into fronts.
  let slow = hills(1.35 * at + 3.7, 1.35 * spot.pixel);
  at += 0.055 * cross(at, slow.xyz);
  let stream = hills(vec3f(4.2, 4.2, 6.0) * at + 1.9, 4.8 * spot.pixel);
  at += 0.014 * cross(at, stream.xyz);
  let lie = hills_on_hills(vec3f(5.2, 5.2, 8.4) * at, 6 * spot.pixel, 3, 0.42);

  let far = abs(spot.north);
  let belt = 0.34 * exp(-pow(spot.north / 0.11, 2)) - 0.36 * exp(-pow((far - 0.4) / 0.17, 2)) + 0.16 * smoothstep(0.55, 0.8, far);
  let thick = lie.w + 0.55 * slow.w + 0.3 * stream.w + belt + 1.5 * share - 0.93;
  // A veil comes first, and then what no light goes through.
  let hides = 0.96 * (1 - exp(-3.4 * max(thick, 0) * max(thick, 0) - 0.55 * max(thick, 0)));
  return Skin(vec3f(0.8, 0.81, 0.82), 0, 0.012 * vec3f(5.2, 5.2, 8.4) * lie.xyz * saturate(3 * thick), hides, vec3f(0));
}

// A storm turns the air round it, the other way round in the south. What lies near one is wound up into a spiral.
fn wound(at: vec3f, storm: vec3f, reach: f32) -> vec3f {
  let way = at - storm;
  let near = dot(way, way) / (reach * reach);
  if near > 9 { return at; }
  // Less so much that it comes down to nothing where the storm ends. Otherwise a ring would show there.
  let turn = sign(storm.z) * 3.6 * (exp(-1.6 * sqrt(near + 0.02)) - 0.00819);
  return at * cos(turn) + cross(storm, at) * sin(turn) + storm * dot(storm, at) * (1 - cos(turn));
}
