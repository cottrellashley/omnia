// Ice from close by: the body of one crystal, the hill of steps by which it grows, and the molecules in its outermost layers.

// How much ice bends light, told as the share that comes in.
const INTO_ICE = 0.763;

// A side of the solid that a speck lies on: the way out of it, and how far it lies from the middle.
fn side_of_ice(speck: Speck, side: u32) -> vec4f {
  return bitcast<vec4f>(rows[samples[which].rows.x + speck.sides.x + side]);
}

// The way out of the flat side that a speck lies on, without the round edge that the light has made of it. Where a knife went
// through the solid there is no such side, and the last number is 1.
fn flat_side(speck: Speck) -> vec4f {
  let start = speck.place - speck.middle;
  var front = speck.facing;
  var least = 1e9;
  var off = 1e9;
  for (var side = 0u; side < speck.sides.y; side += 1) {
    let flat = side_of_ice(speck, side);
    let away = abs(dot(start, flat.xyz) - flat.w);
    let counts = away - 0.01 * speck.radius * dot(flat.xyz, speck.facing);
    if (counts < least) { least = counts; off = away; front = flat.xyz; }
  }
  return select(vec4f(front, 0), vec4f(speck.facing, 1), off > 0.004 * speck.radius);
}

// One clear crystal of ice with flat sides. The line of sight is bent where it goes in, and runs on to the far side: the longer
// its way, the bluer it is. So the crystal is bright where it is thin, and each of its far sides shows through it in a tone of
// its own. Sides that lie nearly level with each other are one round side. Fine lines run through it across the z axis. `wide`
// is the way through which its blue comes out in full.
fn frozen(speck: Speck, plainly: Looked) -> Looked {
  let stuff = speck.stuff;
  let start = speck.place - speck.middle;
  let pixel = speck.pixel;
  let each = speck.each;
  let side_it_is = flat_side(speck);
  let front = side_it_is.xyz;
  // Which way it faces, where the flat sides are only told so that a round one can be drawn with them.
  var facing = front;
  var edge = 1e9;
  let soft = 0.16 * each;
  for (var side = 0u; side < speck.sides.y; side += 1) {
    let flat = side_of_ice(speck, side);
    let same = dot(front, flat.xyz);
    if (same > 0.9999) { continue; }
    let away = (flat.w - dot(start, flat.xyz)) / sqrt(max(1 - same * same, 1e-6));
    if (same > 0.80) {
      facing += flat.xyz * (1 - smoothstep(0.0, soft, away));
    } else {
      edge = min(edge, away);
      facing += flat.xyz * (1 - smoothstep(0.0, 0.035 * each, away)) * 0.8;
    }
  }
  facing = normalize(facing);
  let way = refract(-speck.eye, facing, INTO_ICE);
  var gone = 1e9;
  var back = -front;
  for (var side = 0u; side < speck.sides.y; side += 1) {
    let flat = side_of_ice(speck, side);
    let toward = dot(way, flat.xyz);
    if (toward < 1e-4) { continue; }
    let far = (flat.w - dot(start, flat.xyz)) / toward;
    if (far < gone) { gone = far; back = flat.xyz; }
  }
  gone = max(gone, 0.0);
  let leaves = start + gone * way;
  var far_edge = 1e9;
  for (var side = 0u; side < speck.sides.y; side += 1) {
    let flat = side_of_ice(speck, side);
    let same = dot(back, flat.xyz);
    if (same < 0.80) { far_edge = min(far_edge, (flat.w - dot(leaves, flat.xyz)) / sqrt(1 - same * same)); }
  }
  // What a knife has left of it is thin, and is as blue as before.
  let thin = exp(-1.7 * gone / each) * (1 - 0.75 * side_it_is.w);
  let pale = mix(stuff.wash, vec3f(0.72, 0.93, 1.0), 0.70);
  var wash = mix(stuff.wash * 0.42, mix(stuff.wash, pale, 0.42), thin);
  // The far side throws back what comes from above, and lets out what comes from below.
  wash *= 0.55 + 0.95 * saturate(0.5 - 0.5 * dot(back, speck.lamp));
  let line = 1 - smoothstep(0.004 * each, 0.014 * each + 1.4 * pixel, far_edge);
  wash = mix(wash, pale, 0.40 * line * (0.30 + 0.70 * thin));
  // Veils in the depth of it, and the fine lines of its layers.
  let veil = cloudy(start + 0.35 * min(gone, each) * way, 0.8 * each, 2 * pixel, 0.55);
  wash *= 1 + 0.22 * veil.x;
  let level = (speck.place.z + 0.004 * each * veil.y) / (0.105 * each);
  let own = chance(u32(i32(floor(level)) + 4096));
  let on_line = abs(fract(level) - 0.5) * 0.105 * each / max(sqrt(1 - min(facing.z * facing.z, 1.0)), 0.06);
  let lines = (1 - smoothstep(0.0, 0.0022 * each + pixel, on_line)) * smoothstep(0.35, 0.9, own) * smoothstep(1.5, 5.0, 0.105 * each / pixel);
  // Where the crystal faces along z it is level, and each layer that ends there makes a step.
  let is_level = smoothstep(0.86, 0.99, abs(facing.z)) * smoothstep(1.5, 5.0, 0.105 * each / pixel);
  wash *= 1 + 0.34 * is_level * (fract(level + 0.5) - 0.5);
  wash = mix(wash, pale, (0.26 + 0.30 * is_level) * lines);
  let sees = pixel / clamp(dot(front, speck.eye), 0.15, 1.0);
  let rim = 1 - smoothstep(0.0, max(0.018 * each, 1.5 * sees), edge);
  wash = mix(wash, vec3f(0.80, 0.96, 1.0), 0.70 * rim);
  let aside = rim_of(facing, speck.eye);
  return Looked(wash, stuff.rough, facing, stuff.glow * (0.55 + 0.6 * thin + 0.9 * rim + 0.5 * aside), 0);
}

// How far out a place lies from the middle of a six-sided thing with soft corners, one flat side of which faces along -y, and
// the way that leads out of it there.
fn six_sided(at: vec2f) -> vec3f {
  var most = -1e9;
  var out = vec2f(0);
  var sum = 0.0;
  let sharp = 26 / max(length(at), 1e-9);
  for (var nth = 0; nth < 12; nth += 1) {
    let angle = TURN * f32(nth) / 12;
    let way = vec2f(cos(angle), sin(angle));
    // The corners point along x, and every second way leads to one.
    let far = dot(at, way) * select(1.0, 0.8930, (nth & 1) == 0);
    most = max(most, far);
    let share = exp(sharp * (far - length(at)));
    sum += share;
    out += share * way;
  }
  return vec3f(normalize(out), most);
}

// A low hill of flat steps that winds up round its middle, the z axis, as a stair does. Each step is `wide` across. The hill
// itself is told by its solids, and this only says how it looks: deep at the foot of each step, bright at its edge. Finer steps,
// too low to be seen from the side, run outward over it on the beat. They are as high as one layer of molecules. How high a step
// is, and how far the top, the foot and the rim of the hill lie from the middle of its piece, are told in shares of its width.
const STEP_IS_HIGH = 0.24;
const TOP_OF_HILL = 0.76;
const FOOT_OF_HILL = 1.36;
const HILL_IS_WIDE = 5.12;
const LAST_STEP = 4.0;
const LAYERS_TO_A_STEP = 32.0;
const FINE_STEPS = 3.0;

fn stepped(speck: Speck, plainly: Looked) -> Looked {
  let stuff = speck.stuff;
  let pixel = speck.pixel;
  let each = speck.each;
  let at = speck.place;
  let six = six_sided(at.xy);
  let out = six.xy;
  let turns = fract(atan2(at.y, at.x) / TURN);
  // Each step is known by how high it lies, or one could not tell its edge from the foot of the next.
  let nth_step = min(round((TOP_OF_HILL - at.z / each) / STEP_IS_HIGH - turns), LAST_STEP);
  let share = saturate(six.z / each - turns - nth_step);
  let pale = mix(stuff.wash, vec3f(0.78, 0.96, 1.0), 0.75);
  // The hill is put together out of six parts. Where two of them meet, a side shows that is none.
  let front = flat_side(speck).xyz;
  let is_top = front.z > 0.6 || dot(front.xy, out) < 0.5;
  // One pixel sees more of a side that leans away from the eye.
  let sees = pixel / clamp(dot(front, speck.eye), 0.12, 1.0);
  let soft = max(0.05 * each, 1.5 * sees);
  var wash = stuff.wash;
  var facing = speck.facing;
  var glow = stuff.glow;
  let grain = cloudy(vec3f(at.xy, at.z) + 0.2 * each * speck.eye, 0.9 * each, 2 * pixel, 0.55);
  if (is_top) {
    let to_edge = min((1 - share) * each, max(0.0, HILL_IS_WIDE * each - six.z));
    let from_foot = share * each;
    let edge = 1 - smoothstep(0.0, soft, to_edge);
    let rise = share * share * (3 - 2 * share);
    wash = stuff.wash * mix(0.26, 0.74, rise);
    wash *= 1 + 0.16 * grain.x;
    wash *= 0.50 + 0.50 * smoothstep(0.0, 0.22 * each, from_foot);
    // The fine steps. As many come out from under one step as run into the edge of it.
    let run = share * FINE_STEPS - FINE_STEPS * picture.beat + 0.10 * grain.y;
    let near = abs(fract(run) - 0.5) / FINE_STEPS * each;
    let shows = smoothstep(0.03, 0.14, share) * smoothstep(1.0, 0.90, share) * smoothstep(4.0, 45.0, each / FINE_STEPS / sees);
    let fine = (1 - smoothstep(0.0, 0.010 * each + sees, near)) * shows;
    wash = mix(wash, pale, 0.34 * fine);
    wash *= 1 + 0.30 * shows * (fract(run + 0.5) - 0.5);
    // Light that has run on inside comes out at the edge.
    let gathers = exp(-to_edge / (0.17 * each));
    wash = mix(wash, stuff.wash * 1.15 + vec3f(0.0, 0.10, 0.10), 0.75 * gathers);
    wash = mix(wash, vec3f(0.72, 0.96, 1.0), 0.85 * edge);
    glow = stuff.glow * (0.10 + 0.9 * gathers + 1.6 * edge);
    facing = normalize(vec3f(out * (0.9 * edge * edge + 0.12 * fine), 1));
  } else {
    let layer = each * STEP_IS_HIGH / LAYERS_TO_A_STEP;
    let shows = smoothstep(2.0, 5.0, layer / pixel);
    let lines = 0.5 + 0.5 * cos(TURN * at.z / layer);
    // The side of a step is bright all over. Where the hill ends its side is deep, with the layers of the crystal in it, and
    // light comes out along both of its edges.
    let under = max(0.0, (TOP_OF_HILL - STEP_IS_HIGH * (nth_step + turns)) - at.z / each);
    let above = max(0.0, at.z / each + FOOT_OF_HILL);
    let sinks = smoothstep(0.04, 0.60, under);
    let rim = max(1 - smoothstep(0.0, soft, above * each), step(LAST_STEP, nth_step) * (1 - smoothstep(0.0, soft, under * each)));
    let level = at.z / (0.12 * each) + 0.10 * grain.y;
    let own = chance(u32(i32(floor(level)) + 4096));
    let near = abs(fract(level) - 0.5) * 0.12 * each;
    let layered = (1 - smoothstep(0.0, 0.006 * each + sees, near)) * smoothstep(0.3, 0.9, own) * smoothstep(2.0, 8.0, 0.12 * each / pixel) * sinks;
    let gathers = exp(-3.2 * above) + 0.7 * exp(-3.0 * under);
    wash = stuff.wash * mix(0.80, 0.24 + 0.42 * gathers, sinks) + vec3f(0.0, 0.05, 0.05) * mix(1.0, gathers, sinks);
    wash *= (1 + 0.20 * grain.x) * (1 - 0.30 * shows * lines);
    wash = mix(wash, pale, 0.34 * layered);
    wash = mix(wash, vec3f(0.72, 0.96, 1.0), 0.80 * rim);
    glow = stuff.glow * (mix(0.6, 0.12 + 0.5 * gathers, sinks) + 1.4 * rim);
    facing = normalize(vec3f(out, 0.12 + 0.25 * shows * sin(TURN * at.z / layer)));
  }
  return Looked(wash, stuff.rough, facing, glow, 0);
}

// The molecules of ice by rule, one ball for each. They stand in double layers of six-sided rings, one layer on the other, and
// each layer is the mirror of the one below it. All is told in the way from one ring to the next, which is as long as `wide`. z
// leads out of the layers, and rings lie side by side along x. The outermost layers end in steps, with kinks and holes.
const DOUBLE_LAYER = 0.8141;
const LAYER_IS_THICK = 0.2035;
const MOLECULE = 0.318;

// Where the edge of a layer runs. It keeps to the rows of molecules, and jumps from one row to another at a kink.
fn edge_of_layer(nth: i32, along: f32) -> f32 {
  let shift = 0.37 * f32(nth);
  let cell = i32(floor(along / 6.5 + shift));
  let jumps = floor(3.99 * chance(u32(cell + 4096 + 977 * nth)));
  return 16.0 * f32(nth) - 17.6 + 3.2 * sin(0.052 * along + 2.3 * f32(nth)) + 0.866 * (jumps - 1.5);
}

// The number of the outermost layer at a place.
fn layers_there(at: vec2f) -> f32 {
  var top = -1.0;
  for (var nth = 0; nth < 3; nth += 1) { top += step(edge_of_layer(nth, at.x), at.y); }
  let cell = floor((at + vec2f(5.0, 3.0)) / 17.0);
  let some = chances(corner_seed(vec3i(vec2i(cell), 7)));
  let middle = (cell + 0.25 + 0.5 * some.xy) * 17.0 - vec2f(5.0, 3.0);
  return top - step(distance(at, middle), 3.4 * some.z - 0.9);
}

// The nearest place of a frame of places that stand in threes, 1 apart, in rows along x.
fn nearest_of_threes(at: vec2f) -> vec2f {
  let cell = vec2f(1.0, 1.7320508);
  let one = round(at / cell) * cell;
  let other = (floor(at / cell) + 0.5) * cell;
  return select(other, one, dot(at - one, at - one) < dot(at - other, at - other));
}

// One of the four ways in which a molecule holds on to others. `up` is whether it stands in the upper half of its layer, and
// `turned_over` whether its three ways aside lead to -y first.
fn hold_of(nth: u32, up: bool, turned_over: bool) -> vec3f {
  if (nth == 3) { return vec3f(0, 0, select(-1.0, 1.0, up)); }
  let angle = TURN * (0.25 + f32(nth) / 3);
  let aside = 0.9428 * select(1.0, -1.0, turned_over);
  return vec3f(aside * cos(angle), aside * sin(angle), select(0.3333, -0.3333, up));
}

fn combed(speck: Speck, plainly: Looked) -> Looked {
  let stuff = speck.stuff;
  let each = speck.each;
  let start = speck.place / each;
  let way = -speck.eye;
  let pixel = speck.pixel / each;
  let side_it_is = flat_side(speck);
  let is_cut = side_it_is.w > 0.5;
  var front = side_it_is.xyz;
  let pale = mix(stuff.wash, vec3f(0.80, 0.96, 1.0), 0.75);

  // From afar each layer is a level sheet, bright along its edge. A side that stands before the edge of its layer is empty, and
  // what lies below it shows.
  let top = layers_there(start.xy);
  let is_open = !is_cut && start.z > top * DOUBLE_LAYER + LAYER_IS_THICK + MOLECULE + 0.02;
  if (is_open) { front = vec3f(0, 0, 1); }
  let is_top = front.z > 0.7 && !is_cut;
  var broad = stuff.wash * 0.50;
  if (is_top) {
    var away = 1e9;
    for (var nth = 0; nth < 3; nth += 1) {
      let past = start.y - edge_of_layer(nth, start.x);
      if (abs(past) < abs(away)) { away = past; }
    }
    broad = stuff.wash * (0.44 + 0.09 * top);
    broad = mix(broad, pale, 0.75 * (1 - smoothstep(0.0, max(0.55, 1.1 * pixel), abs(away - 0.3))));
    broad *= 1 - 0.35 * smoothstep(-3.0, 0.0, away) * step(away, 0.0);
  } else {
    let shows = smoothstep(2.0, 5.0, DOUBLE_LAYER / pixel);
    broad = stuff.wash * (0.60 + 0.22 * shows * cos(TURN * (start.z - 0.1) / DOUBLE_LAYER));
  }
  var out = Looked(broad, stuff.rough, front, stuff.glow, 0);
  let shows = smoothstep(2.4, 5.5, 1 / pixel);
  if (shows <= 0) { return out; }

  // From close by, the first ball that the line of sight comes to.
  var near = 1e9;
  var middle = vec3f(0);
  var up = false;
  var turned_over = false;
  var far_on = 0.05;
  for (var nth = 0; nth < 14; nth += 1) {
    let at = start + far_on * way;
    let layer = floor((at.z + 0.305) / DOUBLE_LAYER);
    let is_odd = (i32(layer) & 1) != 0;
    for (var part_of = 0; part_of < 2; part_of += 1) {
      let is_up = part_of == 1;
      let over = is_up != is_odd;
      let shift = select(vec2f(0), vec2f(0, 0.5773503), over);
      let ball = vec3f(nearest_of_threes(at.xy - shift) + shift, layer * DOUBLE_LAYER + select(0.0, LAYER_IS_THICK, is_up));
      let between = ball - start;
      if (!is_open && !is_cut && dot(between, front) > 0.01 - MOLECULE) { continue; }
      let along = dot(between, way);
      let inside = MOLECULE * MOLECULE - dot(between, between) + along * along;
      if (inside <= 0) { continue; }
      let far = along - sqrt(inside);
      if (far < 0 || far >= near || layer > layers_there(ball.xy)) { continue; }
      near = far;
      middle = ball;
      up = is_up;
      turned_over = over;
    }
    if (near < far_on) { break; }
    far_on += 0.38;
  }
  var fine = stuff.wash * 0.10;
  var facing = front;
  var glow = 0.3 * stuff.glow;
  if (near < 1e8) {
    let hit = start + near * way;
    facing = (hit - middle) / MOLECULE;
    let some = chances(corner_seed(vec3i(round(middle * vec3f(4, 4, 9)))));
    // Its two hydrogens are pale, and lie along two of the four ways in which it holds on to others.
    let first = u32(3.99 * some.x);
    let second = (first + 1 + u32(2.99 * some.y)) % 4;
    let caps = max(dot(facing, hold_of(first, up, turned_over)), dot(facing, hold_of(second, up, turned_over)));
    let sunk = select(max(0.0, -dot(middle - start, front) - MOLECULE), layers_there(middle.xy) * DOUBLE_LAYER + LAYER_IS_THICK - middle.z, is_top);
    let open = exp(-0.75 * sunk) * mix(0.42, 1.0, saturate(0.45 + 0.75 * dot(facing, front)));
    fine = mix(stuff.wash * (0.86 + 0.24 * some.z), vec3f(0.86, 0.97, 1.0), 0.72 * smoothstep(0.64, 0.74, caps) * smoothstep(7.0, 18.0, 1 / pixel));
    fine *= open * select(1.0, 0.86 + 0.10 * layers_there(middle.xy), is_top);
    // Where its layer ends just before it, light gathers in it.
    let ends = is_top && sunk < 0.3 && layers_there(middle.xy - vec2f(0, 1.25)) < layers_there(middle.xy);
    fine = mix(fine, pale * (0.45 + 0.55 * open), select(0.0, 0.55, ends));
    // A side that lies away from the lamp is not black, because light has come through the ice.
    glow = stuff.glow * open * select(2.6, 1.0, is_top);
  }
  out.wash = mix(broad, fine, shows);
  out.facing = normalize(mix(front, facing, shows));
  out.glow = mix(stuff.glow, glow, shows);
  return out;
}

// A small soft body that light goes through, such as a bacterium: a pale skin round it, and in it a knot of threads and many fine
// grains. Its axis is the z axis of its piece, and `wide` is how far it reaches along that.
fn jellied(speck: Speck, plainly: Looked) -> Looked {
  let stuff = speck.stuff;
  let radius = speck.radius;
  let straight = saturate(dot(speck.facing, speck.eye));
  let way = refract(-speck.eye, speck.facing, 0.92);
  let fine = 0.17 * radius;
  let shows = smoothstep(2.0, 6.0, fine / speck.pixel);
  var knot = 0.0;
  var grains = 0.0;
  for (var nth = 0; nth < 4; nth += 1) {
    let deep = speck.place + way * radius * (0.12 + 0.36 * f32(nth));
    let within = smoothstep(0.66, 0.40, length(deep.xy) / radius) * smoothstep(0.80, 0.55, abs(deep.z) / speck.each);
    let curl = waves(deep / (0.34 * radius) + 5 * speck.same);
    knot = max(knot, within * smoothstep(0.34, 0.04, abs(curl.x + 0.5 * curl.y)) * (1 - 0.15 * f32(nth)));
    if (shows > 0) { grains = max(grains, smoothstep(0.42, 0.22, nearest_ball(deep / fine).w) * (1 - 0.24 * f32(nth))); }
  }
  let aside = 1 - straight;
  let skin = smoothstep(0.46, 0.66, aside);
  let gap = smoothstep(0.26, 0.42, aside) * (1 - skin);
  var wash = stuff.wash * (0.80 + 0.20 * straight);
  wash = mix(wash, stuff.wash * 0.62, 0.55 * grains * shows);
  wash = mix(wash, stuff.wash * 1.1 + vec3f(0.22, 0.20, 0.12), 0.62 * knot);
  wash *= 1 - 0.36 * gap;
  wash = mix(wash, mix(stuff.wash, vec3f(1.0, 0.93, 0.82), 0.78), 0.92 * skin);
  let bumps = cloudy(speck.place, 0.6 * radius, speck.pixel, 0.5);
  return Looked(wash, stuff.rough, normalize(speck.facing + 0.10 * bumps), stuff.glow * (0.7 + 1.1 * skin), 0);
}
