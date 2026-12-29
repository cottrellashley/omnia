// What people build with: fired clay, and other solids with things that lie strewn about in them.
//
// These patterns are told in thousandths of a metre. The recipe says how long one of them is, in the field `wide`.

// One of many things that lie strewn about in a solid, one to each cell of a frame or none.
struct Lying {
  // The way from its middle to the place, and its radius, both in cells.
  out: vec3f,
  radius: f32,
  // How deep in it the place lies: 1 in its middle, 0 at its rim, and less than 0 outside.
  inside: f32,
  own: u32,
}

// The one that a place lies deepest in. So many of the cells have one. Many are small, and few are large.
fn lying_at(place: vec3f, often: f32, least: f32, most: f32) -> Lying {
  let base = floor(place - 0.5);
  var best = Lying(vec3f(1), 1, -1e9, 0);
  for (var nth = 0; nth < 8; nth += 1) {
    let cell = base + vec3f(vec3i(nth & 1, (nth >> 1) & 1, nth >> 2));
    let own = corner_seed(vec3i(cell));
    let some = chances(own);
    if (fract(some.x * 31.7 + some.z * 11.3) > often) { continue; }
    let size = fract(some.x * 13.7 + some.y * 7.9);
    let radius = mix(least, most, size * size);
    let out = place - cell - 0.5 - 0.62 * (some - 0.5);
    let inside = 1 - length(out) / radius;
    if (inside > best.inside) { best = Lying(out, radius, inside, own); }
  }
  return best;
}

// The same thing with flat sides, as a grain has them that has been broken. `out` leads the way that its nearest side faces.
fn with_sides(lies: Lying) -> Lying {
  let some = 2 * chances(lies.own + 3) - 1;
  let turn = normalize(vec4f(some, 0.55));
  let at = turned_back(turn, lies.out / lies.radius);
  let far = abs(at);
  let wide = 0.78 + 0.20 * some.zxy;
  let flat = far / wide;
  let corner = (far.x + far.y + far.z) * 0.80;
  let most = max(max(flat.x, flat.y), max(flat.z, corner));
  var facing = select(select(vec3f(0, 0, sign(at.z)), vec3f(0, sign(at.y), 0), flat.y > flat.z), vec3f(sign(at.x), 0, 0), flat.x > max(flat.y, flat.z));
  if (corner >= most) { facing = normalize(sign(at)); }
  return Lying(turned(turn, facing) * lies.radius, lies.radius, 1 - most, lies.own);
}

// A hole in the ground of a surface. The line of sight goes on into it, and meets its wall further down.
struct Hole {
  // How much of the place is hole, which way its wall faces there, and how much light comes to that.
  share: f32,
  faces: vec3f,
  open: f32,
}

// `soft` is how wide its rim runs out, in shares of its radius.
fn hole_at(lies: Lying, facing: vec3f, eye: vec3f, lamp: vec3f, soft: f32) -> Hole {
  let share = smoothstep(0.0, soft, lies.inside);
  if (share <= 0) { return Hole(0, facing, 1); }
  let start = lies.out / lies.radius;
  let along = dot(start, eye);
  let wall = start - eye * (along + sqrt(max(along * along - dot(start, start) + 1, 0.0)));
  let deep = max(-dot(wall - start, facing), 0.0);
  // From there the lamp is seen where the way to it goes out through the mouth, and not into the wall.
  let rise = -2 * dot(wall, lamp);
  let leaves = dot(wall + lamp * rise - start, facing);
  let lit = smoothstep(-0.12, 0.22, leaves);
  return Hole(share, -wall, mix(0.30, 1.0, lit) / (1 + 1.5 * deep));
}

// Clay with sand in it that has been through a fire: red and dull, with grains of quartz, spots of iron, holes and cracks.
fn fired(speck: Speck, plainly: Looked) -> Looked {
  let stuff = speck.stuff;
  let at = speck.place / speck.each;
  let pixel = speck.pixel / speck.each;
  // The outer face was pressed against a mould that was strewn with sand. The other sides have been sawn.
  let skin = smoothstep(0.80, 0.97, speck.facing.z);

  // The hills come again after a few steps. So they are asked for aslant, or their rows would show on a whole wall.
  let slanted = TURNED * at;
  let wide_hills = hills_on_hills(slanted / 2.9 + 3, pixel / 2.9, 2, 0.30);
  let small_hills = hills_on_hills(TURNED * at.yzx / 0.31 + 7, pixel / 0.31, 3, 0.55);
  let broad = vec4f(wide_hills.xyz * TURNED, wide_hills.w);
  let fine = vec4f((small_hills.xyz * TURNED).zxy, small_hills.w);
  let hue = hills(slanted.zxy / 6.1 + 13, pixel / 6.1).w;
  let bent = at + 0.055 * fine.xyz * 0.25 + 0.05 * broad.xyz;

  // The clay itself. Sand and holes take away from its colour, so it is a little redder and lighter than the whole. What is
  // grey has no red in it that the fire could have brought out here more than there.
  let most = max(stuff.wash.r, max(stuff.wash.g, stuff.wash.b));
  let least = min(stuff.wash.r, min(stuff.wash.g, stuff.wash.b));
  let tinted = smoothstep(0.08, 0.60, (most - least) / max(most, 1e-4));
  let clay = stuff.wash * mix(vec3f(1), vec3f(1.10, 0.98, 0.93), tinted);
  var wash = clay * (1 + 0.34 * broad.w + 0.30 * fine.w);
  wash *= mix(vec3f(1), mix(vec3f(1.07, 0.94, 0.86), vec3f(0.94, 1.05, 1.12), 0.5 + 1.1 * hue), tinted);
  var rough = stuff.rough;
  var bumps = mix(0.04, 0.075, skin) * broad.xyz + mix(0.05, 0.075, skin) * fine.xyz;
  var facing = speck.facing - (bumps - speck.facing * dot(bumps, speck.facing));

  // Spots where iron has melted, dark and a little glassy, with a stain round each.
  let spot = lying_at(bent / 2.7 + 40, 0.62, 0.05, 0.24);
  let shows_spot = smoothstep(1.0, 3.0, 0.3 / pixel);
  let stain = smoothstep(-0.9, 0.1, spot.inside + 0.35 * fine.w);
  let core = smoothstep(-0.05, 0.12, spot.inside + 0.30 * fine.w);
  wash *= 1 - 0.30 * stain * shows_spot;
  wash = mix(wash, vec3f(0.035, 0.024, 0.022) * (1 + 0.8 * fine.w), 0.92 * core * shows_spot);
  rough = mix(rough, 0.34, core * shows_spot);

  // Sand: grains of quartz of two sizes, most of them clear and pale, some brown, few dark.
  for (var layer = 0; layer < 2; layer += 1) {
    let size = select(0.62, 0.25, layer == 1);
    let shows = smoothstep(0.8, 2.6, 0.30 * size / pixel);
    if (shows <= 0) {
      wash = mix(wash, vec3f(0.42, 0.36, 0.30), 0.06);
      continue;
    }
    let ball = lying_at((at + 0.012 * fine.xyz * size) / size + 80 * f32(layer + 1), 0.86, 0.18, 0.52);
    if (ball.inside <= -0.05) { continue; }
    let grain = with_sides(ball);
    let edge = pixel / (size * grain.radius);
    let here = smoothstep(-0.5 * edge, max(1.5 * edge, 0.06), grain.inside) * shows;
    if (here <= 0) { continue; }
    let some = chances(grain.own + 5);
    let turn = 2 * chances(grain.own + 6) - 1;
    var quartz = mix(vec3f(0.40, 0.33, 0.27), vec3f(0.66, 0.60, 0.53), some.x);
    quartz = select(quartz, vec3f(0.42, 0.22, 0.13), some.y < 0.20);
    quartz = select(quartz, vec3f(0.10, 0.085, 0.08), some.y > 0.92);
    quartz = select(quartz, vec3f(0.74, 0.70, 0.62), some.z > 0.965);
    // It is clear, so the red round it shines through toward its rim, and cracks inside of it catch the light.
    let depth = saturate(grain.inside);
    let veil = hills(at / (0.5 * size) + 11 * turn, pixel / (0.5 * size));
    quartz *= 0.80 + 0.42 * smoothstep(0.0, 0.8, veil.w + 0.4);
    quartz = mix(quartz, clay * 0.95, 0.42 * (1 - depth) + 0.10);
    // The mould has pressed the clay over most of them.
    let bare = mix(1.0, smoothstep(0.25, 0.65, some.z + 0.30 * broad.w), skin);
    wash = mix(wash, quartz, here * mix(0.30, 0.94, bare));
    rough = mix(rough, 0.16 + 0.22 * some.y, here * bare);
    let round = grain.out / grain.radius;
    let lean = round - speck.facing * dot(round, speck.facing);
    let rim = 1 - smoothstep(0.0, 0.45, grain.inside);
    facing = mix(facing, speck.facing + lean * rim * mix(0.10, 0.42, skin) + 0.16 * (turn - speck.facing * dot(turn, speck.facing)) * bare + 0.05 * veil.xyz, here);
    // A fine dark line runs round it, where the clay has shrunk away.
    let line = smoothstep(0.0, 0.10 + edge, grain.inside) * (1 - smoothstep(0.10 + edge, 0.24 + 2 * edge, grain.inside));
    wash *= 1 - 0.28 * line * shows * step(0.4, some.z);
  }

  // Cracks that the clay got as it dried and shrank. They wander, begin and end.
  let way = hills(at / vec3f(7.5, 7.5, 5.2) + 21, 0.02);
  let thin = max(0.0055, 0.9 * pixel / 7.5);
  let crack = (1 - smoothstep(0.25 * thin, thin, abs(way.w + 0.010 * fine.w + 0.02 * broad.w))) * smoothstep(0.10, 0.34, hills(at / 6.3 + 51, 0.05).w) * min(1.0, 0.0055 / thin);
  wash *= 1 - 0.72 * crack;

  // Holes, where air and what burned away has been. They were pressed flat as the clay was.
  let flat = vec3f(1, 1, 1.7);
  for (var layer = 0; layer < 2; layer += 1) {
    let size = select(1.65, 0.46, layer == 1);
    let shows = smoothstep(0.8, 2.4, 0.22 * size / pixel);
    if (shows <= 0) {
      wash *= 0.96;
      continue;
    }
    let lies = lying_at(bent * flat / size + 160 * f32(layer + 1), 0.72, 0.05, 0.40);
    let hole = hole_at(lies, speck.facing, speck.eye, speck.lamp, max(0.10, 1.2 * pixel / (size * lies.radius)));
    if (hole.share <= 0) { continue; }
    let share = hole.share * shows;
    wash = mix(wash, clay * vec3f(0.92, 0.84, 0.82) * hole.open * (1 + 0.35 * fine.w), share);
    rough = mix(rough, 0.95, share);
    facing = mix(facing, hole.faces + 0.12 * fine.xyz, share);
  }
  return Looked(max(wash, vec3f(0.002)), saturate(rough), normalize(facing), 0, 0);
}
