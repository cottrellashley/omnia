// Bare rock that nothing wears down: craters of every size, the young ones bright with rays round them, and dark plains
// where lava stood.
fn bare_rock(spot: Spot) -> Skin {
  return struck(spot, Struck(vec3f(0.27, 0.252, 0.23), vec3f(0.088, 0.083, 0.08), vec3f(0.3, 0.294, 0.285), 1));
}

// A ground that has been struck for as long as it is there.
struct Struck {
  // The colours of its high ground, of its plains, and of the dust that a strike throws out.
  high: vec3f,
  plain: vec3f,
  dust: vec3f,
  // 1 where lava stood in its lowest parts, and 0 where none ever did.
  lava: f32,
}

// It takes 6 readings of the bricks, and looks at 8 cells for each of 7 sizes of crater, so 56 in all.
fn struck(spot: Spot, ground: Struck) -> Skin {
  let wide = hills_on_hills(1.35 * spot.at + 7.7, 1.35 * spot.pixel, 2, 0.16);
  let rough = hills_on_hills(11 * spot.at, 11 * spot.pixel, 4, 0.17);
  let plains = ground.lava * smoothstep(0.06, 0.2, wide.w + 0.05 * rough.w);
  var leans = (0.085 - 0.06 * plains) * rough.xyz;
  var bright = 0.0;
  var often = 2.6;
  for (var size = 0u; size < 7; size += 1) {
    // A crater of less than about three pixels across would only glitter.
    let seen = saturate(2 - 11 * spot.pixel * often);
    if seen <= 0 { break; }
    // Lava drowned the craters that were there before it. Only what fell later shows on the plains, and that is small.
    let left = mix(1.0, 0.62 * smoothstep(1, 4, f32(size)), plains);
    if left > 0 {
      // No rim is a true circle, so the ground is bent a little before it is asked.
      let one = craters(often * (spot.at + 0.0016 * wide.xyz) + 0.009 * rough.xyz, often, size);
      leans += seen * left * one.xyz;
      bright += seen * mix(left, 1.0, 0.5) * one.w;
    }
    often *= 2.35;
  }
  let paint = mix(ground.high, ground.plain, 0.92 * plains);
  let old = 1 + 0.3 * wide.w + 0.24 * rough.w;
  var skin = matt(paint * max(old, 0.3) * (1 + 0.55 * min(bright, 0)) + ground.dust * max(bright, 0));
  skin.leans = leans;
  return skin;
}

// One size of crater, at most one in each cell of a grid. Gives how the ground leans, and how bright the dust is. The
// middles keep away from the walls of their cells, so the eight cells nearest to a place hold all that can reach it.
fn craters(at: vec3f, often: f32, size: u32) -> vec4f {
  let first = floor(at - 0.5);
  var sum = vec4f(0);
  for (var near = 0u; near < 8; near += 1) {
    let cell = first + vec3f(vec3u(near, near >> 1, near >> 2) & vec3u(1));
    let dice = strewn(vec3i(cell) + 19 * i32(size));
    let middle = cell + 0.25 + 0.5 * dice;
    // The middle of a crater is moved onto the ball. The farther it had to go the smaller it is, so that none ends all
    // at once where the ball leaves the cells near it.
    let far = length(middle);
    let left = 1 - (far - often) * (far - often) / 0.3;
    if left <= 0 { continue; }
    let more = fract(dice * 37.7);
    let radius = (0.11 + 0.18 * more.x * more.x) * sqrt(left);
    let way = at - middle * (often / far);
    let away = length(way) / radius;
    // Rays reach far, and only the large ones have them. The dust of a small one is a pale spot.
    let young = select(smoothstep(0.93, 0.99, more.y), smoothstep(0.8, 0.95, more.y), size < 3);
    let reach = select(2.5, 5.5, size < 3 && young > 0);
    if away > reach { continue; }
    // A flat floor, a steep wall, a rim at 1, and a skirt that falls off outside it. Old ones are worn down.
    let wall = smoothstep(0.35, 0.8, away) * (1 - smoothstep(0.9, 1.02, away));
    let skirt = smoothstep(0.96, 1.08, away) * exp(-3.4 * (away - 1));
    let fresh = 0.28 + 0.4 * more.y * more.y + 0.25 * young;
    let steep = fresh * (1.15 * wall - 0.8 * skirt) * smoothstep(2.5, 1.8, away);
    var dust = -0.16 * (1 - smoothstep(0.7, 0.95, away));
    if young > 0 {
      // What a young one threw out lies round it in rays, and thins out with the way.
      let thrown = young * exp(-0.8 * away) * smoothstep(reach, 0.45 * reach, away);
      dust = 0.9 * thrown;
      if size < 3 && away > 0.9 {
        let aside = normalize(cross(middle, vec3f(0.36, 0.48, 0.8)));
        let turn = atan2(dot(way, aside), dot(way, cross(middle / far, aside)));
        let rays = sin(5 * turn + 40 * more.z) + sin(11 * turn + 90 * more.x) + 0.8 * sin(23 * turn + 60 * more.z);
        dust = mix(dust, 1.5 * smoothstep(-0.6, 2.4, rays) * thrown, smoothstep(0.9, 1.6, away));
      }
    }
    sum += vec4f(way / (radius * max(away, 0.001)) * steep, dust);
  }
  return sum;
}
