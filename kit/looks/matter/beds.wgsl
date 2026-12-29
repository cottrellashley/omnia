// Level ground that many small things make up, which lie side by side: the stones on a roof, the grains of a beach, the
// blades of a lawn. It is seen from above, and goes on without an edge.

// Whatever is on top at a place of such a ground.
struct OnTop {
  // How high its upper side lies there, and how high the ground is a little way toward the lamp.
  high: f32,
  over: f32,
  // How its upper side falls off, and the way from its middle in shares of its own size.
  falls: vec2f,
  out: vec2f,
  // How large it is, how much of it shows, and a seed of its own.
  size: f32,
  shows: f32,
  own: u32,
}

// Stones of about one size: how far apart they lie, the narrowest and the widest, how deep they lie, and how many of the
// places have one. Each layer is turned another way, so that no rows show.
struct OfStones {
  each: f32,
  least: f32,
  most: f32,
  deep: f32,
  often: f32,
  way: vec2f,
  seed: i32,
}

// Lays such stones on what is there already. The highest is seen, so they cover each other as stones in a heap do.
fn with_stones(under: OnTop, at: vec2f, toward: vec2f, pixel: f32, layer: OfStones) -> OnTop {
  var top = under;
  let shows = smoothstep(1.6, 4.5, layer.least / pixel);
  if (shows <= 0) { return top; }
  let turn = mat2x2f(layer.way.x, layer.way.y, -layer.way.y, layer.way.x);
  let place = turn * at / layer.each;
  let aside = turn * toward / layer.each;
  let base = floor(place - 0.5);
  for (var nth = 0; nth < 4; nth += 1) {
    let cell = base + vec2f(vec2i(nth & 1, nth >> 1));
    let own = corner_seed(vec3i(vec2i(cell), layer.seed));
    let some = chances(own);
    let more = chances(own + 1);
    if (more.z > layer.often) { continue; }
    let size = mix(layer.least, layer.most, some.z) / 2;
    let long = normalize(more.xy - 0.5 + vec2f(1e-4, 0));
    let wide = vec2f(-long.y, long.x);
    let narrow = mix(0.60, 0.92, fract(more.x * 7.31 + more.y * 3.7));
    let scale = vec2f(1, 1 / narrow) * layer.each / size;
    let out = place - cell - 0.5 - 0.46 * (some.xy - 0.5);
    let within = vec2f(dot(out, long), dot(out, wide)) * scale;
    let nearer = within + vec2f(dot(aside, long), dot(aside, wide)) * scale;
    let thick = size * mix(0.62, 0.95, fract(more.y * 5.3 + some.x * 2.9));
    let floor_there = size * mix(-0.35, 0.10, fract(some.y * 9.7 + some.z * 4.1)) - layer.deep;
    let beside = dot(nearer, nearer);
    if (beside < 1) { top.over = max(top.over, (floor_there + thick * (0.45 + 0.55 * sqrt(1 - beside * beside))) * shows); }
    let far = dot(within, within);
    if (far >= 1) { continue; }
    let round = sqrt(1 - far * far);
    let high = (floor_there + thick * (0.45 + 0.55 * round)) * shows;
    if (high <= top.high) { continue; }
    let steep = -0.55 * thick * 2 * far / max(round, 0.22) * within * scale / layer.each;
    top.high = high;
    top.falls = (steep.x * long + steep.y * wide) * turn * shows;
    top.out = within;
    top.size = size;
    top.shows = shows;
    top.own = own;
  }
  return top;
}

// A ground of stones of all sizes, from 1.6 to 16 wide. Half of their weight is in those that are wider than 13. A place on it
// lies in shade where the ground a little way toward the lamp stands higher than the light comes down. Tells how deep in shade.
struct OfAllSizes {
  top: OnTop,
  shade: f32,
}

fn stones_at(at: vec2f, sand: f32, lamp: vec3f, pixel: f32) -> OfAllSizes {
  let level = max(length(lamp.xy), 1e-3);
  let step_out = 3.2;
  let toward = lamp.xy / level * step_out;
  var top = OnTop(sand, 0, vec2f(0), vec2f(0), 0, 1, 0);
  top = with_stones(top, at, toward, pixel, OfStones(14.6, 11.0, 16.0, 0.0, 0.88, vec2f(0.921, 0.389), 11));
  top = with_stones(top, at, toward, pixel, OfStones(9.8, 7.5, 11.8, 0.4, 0.95, vec2f(0.454, 0.891), 23));
  top = with_stones(top, at, toward, pixel, OfStones(6.3, 4.6, 7.4, 0.6, 0.92, vec2f(-0.342, 0.940), 37));
  top = with_stones(top, at, toward, pixel, OfStones(2.9, 1.6, 3.4, 0.2, 0.80, vec2f(-0.839, 0.545), 41));
  let light_rises = step_out * min(max(lamp.z, 0.05) / level, 3.0);
  return OfAllSizes(top, smoothstep(0.0, 1.5, top.over - top.high - light_rises));
}

// The rock of a stone, beside the mean of all of them: near black, pale, white, rose, honey or brown.
fn tone_of_stone(own: vec3f) -> vec3f {
  var tone = mix(vec3f(0.17, 0.22, 0.27), vec3f(0.34, 0.43, 0.50), own.y);
  tone = select(tone, vec3f(1.40, 1.62, 1.80) * mix(0.72, 1.08, own.y), own.x > 0.30);
  tone = select(tone, vec3f(1.45, 1.22, 1.20) * mix(0.75, 1.1, own.y), own.x > 0.48);
  tone = select(tone, vec3f(2.05, 2.25, 2.45) * mix(0.78, 1.05, own.y), own.x > 0.55);
  tone = select(tone, vec3f(1.85, 1.45, 0.85) * mix(0.75, 1.05, own.y), own.x > 0.67);
  tone = select(tone, vec3f(0.78, 0.46, 0.40) * mix(0.75, 1.25, own.y), own.x > 0.73);
  tone = select(tone, vec3f(0.86, 0.98, 1.05) * mix(0.75, 1.3, own.y), own.x > 0.87);
  return mix(vec3f(dot(tone, vec3f(0.3, 0.6, 0.1))), tone, 0.66);
}

// Gravel: broken stones of many rocks and sizes that lie side by side, with grit and dust between them. It is told in
// thousandths of a metre, and `wash` is the mean of all of it.
fn gravelly(speck: Speck, plainly: Looked) -> Looked {
  let stuff = speck.stuff;
  let pixel = speck.pixel / speck.each;
  let there = speck.place.xy / speck.each;
  // Nothing here is quite round, so the ground is bent a little before the stones are laid.
  let bends = hills(TURNED * vec3f(there / 5.3, 0.7), pixel / 5.3);
  let at = there + 0.42 * bends.xy;
  let all = stones_at(at, 0.35 * bends.w, speck.lamp, pixel);
  let top = all.top;
  let is_stone = top.size > 0;
  let own = chances(top.own + 5);
  let place = TURNED * vec3f(at, 0) + 40 * own;
  let fine = hills_on_hills(place / 0.85, pixel / 0.85, 2, 0.55);
  let grain = mud(place / 1.15, pixel / 1.15);
  let shows_grain = smoothstep(1.0, 4.0, 1.0 / pixel);

  // Dust and sand lie between the stones.
  var tone = vec3f(0.62, 0.56, 0.48) * (1 + 0.5 * fine.w + 0.7 * shows_grain * (grain.z - 0.5));
  var rough = 0.95;
  var lean = 0.10 * fine.xyz;
  if (is_stone) {
    // Broken stones have flat sides. Each piece of one leans its own way.
    let sides = mud(TURNED * vec3f(top.out * top.size, 9 * own.x) / 4.4, pixel / 4.4);
    let slant = 2 * chances(u32(sides.z * 4096) + 7) - 1;
    let stone = tone_of_stone(own);
    let pale = smoothstep(0.5, 1.4, stone.g);
    let share = fract(grain.z * 7.31);
    var specks = mix(0.86, 1.16, grain.z);
    specks = select(specks, mix(1.0, 0.36, pale), share < 0.15);
    specks = select(specks, 1.35, share > 0.84);
    tone = stone * mix(1.0, specks, shows_grain * mix(0.5, 1.0, own.z)) * (1 + 0.28 * fine.w);
    // Dust sticks to what is hollow.
    tone = mix(tone, vec3f(0.80, 0.72, 0.60), 0.40 * smoothstep(0.0, 0.5, fine.w + 0.3 * own.z));
    rough = mix(0.86, 0.52, pale * own.z);
    lean = vec3f(-top.falls + 0.34 * top.shows * slant.xy, 0) + 0.10 * fine.xyz;
  }
  tone = mix(vec3f(1), tone, top.shows);
  // The lower a place lies, the less of the sky it sees.
  let open = mix(0.34, 1.0, smoothstep(-0.6, 4.2, top.high));
  let wash = stuff.wash * tone * open * (1 - 0.72 * all.shade);
  return Looked(max(wash, vec3f(0.002)), rough, normalize(speck.facing + lean), 0, 0);
}

// The mineral of a grain of sand, beside the mean of all of them: white, clear, honey, amber, rose, black or red.
fn tone_of_grain(own: vec3f) -> vec3f {
  var tone = vec3f(1.22, 1.24, 1.30) * mix(0.84, 1.08, own.y);
  tone = select(tone, vec3f(0.92, 0.98, 1.06) * mix(0.72, 1.08, own.y), own.x > 0.40);
  tone = select(tone, vec3f(1.08, 0.92, 0.64) * mix(0.80, 1.10, own.y), own.x > 0.62);
  tone = select(tone, vec3f(0.78, 0.50, 0.22) * mix(0.75, 1.20, own.y), own.x > 0.84);
  tone = select(tone, vec3f(1.05, 0.80, 0.74), own.x > 0.90);
  tone = select(tone, vec3f(0.05, 0.05, 0.06), own.x > 0.955);
  return select(tone, vec3f(0.42, 0.07, 0.10), own.x > 0.985);
}

// Sand from a beach: grains of quartz that water has worn round and dull, and a few that are black or red. Light goes a little
// way into them, so their shades are soft. It is told in twentieths of a thousandth of a metre, and `wash` is the mean of it.
fn sandy(speck: Speck, plainly: Looked) -> Looked {
  let stuff = speck.stuff;
  let pixel = speck.pixel / speck.each;
  let there = speck.place.xy / speck.each;
  let bends = hills(TURNED * vec3f(there / 5.3, 0.7), pixel / 5.3);
  let at = there + 0.42 * bends.xy;
  // Wind has left it in low waves.
  let wave = hills(TURNED * vec3f(there / 170, 0.3), pixel / 170);
  let all = stones_at(at, 0.35 * bends.w, speck.lamp, pixel);
  let top = all.top;
  let own = chances(top.own + 5);
  let place = TURNED * vec3f(at, 0) + 40 * own;
  let fine = hills_on_hills(place / 1.6, pixel / 1.6, 2, 0.60);
  var tone = vec3f(0.80, 0.74, 0.64);
  var rough = 0.9;
  var lean = 0.10 * fine.xyz;
  if (top.size > 0) {
    let grain = tone_of_grain(own);
    // It is lighter toward its rim on the side away from the lamp, where the light comes out of it again.
    let through = saturate(-dot(top.out, speck.lamp.xy)) * dot(top.out, top.out);
    tone = grain * (1 + 0.20 * fine.w + 0.45 * through * step(0.3, grain.g));
    rough = mix(0.72, 0.42, own.z);
    lean = vec3f(-0.8 * top.falls, 0) + 0.12 * fine.xyz;
  }
  tone = mix(vec3f(1), tone, top.shows) * (1 + 0.05 * wave.w);
  let open = mix(0.50, 1.0, smoothstep(-0.6, 3.8, top.high));
  let wash = stuff.wash * tone * open * (1 - 0.50 * all.shade);
  return Looked(max(wash, vec3f(0.002)), rough, normalize(speck.facing + lean - vec3f(0.05 * wave.xy, 0)), 0, 0);
}

// One of the ways that the blades of a lawn lie: along it, and how far down in the lawn they stand.
struct OfBlades {
  way: vec2f,
  deep: f32,
  seed: i32,
}

// How long the room is that one blade has, and how wide.
const A_BLADE = vec2f(22.0, 2.5);

// Lays such blades on what is there already. Each rises from its root to its tip, and the highest is seen.
fn with_blades(under: OnTop, at: vec2f, toward: vec2f, layer: OfBlades) -> OnTop {
  var top = under;
  let beside = vec2f(-layer.way.y, layer.way.x);
  let place = vec2f(dot(at, layer.way), dot(at, beside)) / A_BLADE;
  let aside = vec2f(dot(toward, layer.way), dot(toward, beside)) / A_BLADE;
  let base = floor(place - 0.5);
  for (var nth = 0; nth < 4; nth += 1) {
    let cell = base + vec2f(vec2i(nth & 1, nth >> 1));
    let own = corner_seed(vec3i(vec2i(cell), layer.seed));
    let some = chances(own);
    let out = place - cell - 0.5 - vec2f(0.46, 0.40) * (some.xy - 0.5);
    let long = mix(0.40, 0.74, some.z);
    let wide = mix(0.20, 0.44, fract(some.x * 7.3 + some.y * 3.1));
    let tall = mix(2.5, 7.0, fract(some.y * 5.7 + some.z * 2.3));
    let nearer = (out + aside) / vec2f(long, wide);
    if (abs(nearer.x) < 1 && abs(nearer.y) < 1 - 0.5 * nearer.x * nearer.x) { top.over = max(top.over, tall * (0.5 + 0.5 * nearer.x) - layer.deep); }
    let within = out / vec2f(long, wide);
    if (abs(within.x) >= 1) { continue; }
    // It is widest in its middle, and runs out in a tip.
    let half = 1 - select(0.35, 1.0, within.x > 0) * within.x * within.x;
    if (abs(within.y) >= half) { continue; }
    let high = tall * (0.5 + 0.5 * within.x) - layer.deep;
    if (high <= top.high) { continue; }
    top.high = high;
    // It is folded along its middle, so its two halves face two ways.
    top.falls = 0.55 * sign(within.y) * smoothstep(0.0, 0.25, abs(within.y)) * beside - 0.22 * layer.way;
    top.out = vec2f(within.x, within.y / half);
    top.size = 1;
    top.own = own;
  }
  return top;
}

// A lawn that has been mown, from above: blades that lie all ways over each other, bright at their tips and lost in the dark at
// their roots. It is told in thousandths of a metre, and `wash` is the mean of all of it.
fn grassy(speck: Speck, plainly: Looked) -> Looked {
  let stuff = speck.stuff;
  let pixel = speck.pixel / speck.each;
  let there = speck.place.xy / speck.each;
  let patch_of = hills(TURNED * vec3f(there / 95, 0.3), pixel / 95);
  let bends = hills(TURNED * vec3f(there / 27, 0.7), pixel / 27);
  let shows = smoothstep(0.45, 1.5, 1.7 / pixel);
  let level = max(length(speck.lamp.xy), 1e-3);
  let toward = speck.lamp.xy / level * 2.4;
  // Each layer is bent its own way, so no blade is straight and no two layers cross alike.
  var top = OnTop(-9, -9, vec2f(0), vec2f(0), 0, 1, 0);
  top = with_blades(top, there + 3.4 * bends.xy, toward, OfBlades(vec2f(0.985, 0.174), 0.0, 3));
  top = with_blades(top, there + 3.4 * bends.yz, toward, OfBlades(vec2f(-0.616, 0.788), 0.4, 5));
  top = with_blades(top, there + 3.4 * bends.zx, toward, OfBlades(vec2f(-0.259, -0.966), 0.8, 7));
  top = with_blades(top, there - 3.4 * bends.xz, toward, OfBlades(vec2f(0.891, -0.454), 1.3, 11));
  top = with_blades(top, there - 3.4 * bends.zy, toward, OfBlades(vec2f(0.407, 0.914), 1.8, 13));
  top = with_blades(top, there - 3.4 * bends.yx, toward, OfBlades(vec2f(-0.978, -0.208), 2.4, 17));
  top = with_blades(top, there + 3.4 * bends.xy, toward, OfBlades(vec2f(0.670, -0.743), 3.0, 19));

  let own = chances(top.own + 5);
  var tone = vec3f(0.30, 0.24, 0.30);
  var lean = vec2f(0);
  var rough = 0.9;
  if (top.size > 0) {
    tone = mix(vec3f(0.74, 0.94, 0.80), vec3f(1.55, 1.42, 1.05), own.x * own.x);
    tone = select(tone, vec3f(2.60, 1.70, 2.20) * mix(0.7, 1.1, own.y), own.z > 0.93);
    // Its veins run along it as fine lines.
    let veins = cos(TURN * 3.5 * top.out.y);
    tone *= 1 + 0.10 * veins * smoothstep(1.0, 4.0, 0.35 / pixel) + 0.16 * smoothstep(0.16, 0.05, abs(top.out.y));
    tone *= mix(0.86, 1.14, own.y);
    lean = -top.falls;
    rough = 0.46;
  }
  let open = mix(0.16, 1.0, smoothstep(-3.0, 4.6, top.high));
  let shade = smoothstep(0.2, 1.6, top.over - top.high - 1.4);
  tone *= open * (1 - 0.55 * shade);
  tone = mix(vec3f(0.62), tone, shows) * (1 + 0.14 * patch_of.w) * mix(vec3f(1.05, 1.0, 0.92), vec3f(0.95, 1.0, 1.08), 0.5 + 0.5 * bends.w);
  return Looked(max(stuff.wash * tone, vec3f(0.002)), rough, normalize(speck.facing + vec3f(shows * lean, 0)), 0, 0);
}
