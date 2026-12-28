// What is alive, or was, and what it is wrapped in: skins, shells, coats and threads.

// Soft matter with a fine bumpy skin: a cell, a grain of starch, the coat of a virus.
fn soft(speck: Speck, plainly: Looked) -> Looked {
  let stuff = speck.stuff;
  let place = speck.place;
  let facing = speck.facing;
  let pixel = speck.pixel;
  let each = speck.each;
  var out = plainly;
  let bumps = cloudy(place, each * 0.35, pixel, 0.7);
  out.wash = stuff.wash * (1 + 0.16 * bumps.x);
  out.facing = normalize(facing + 0.30 * bumps);
  return out;
}

// The shell of a diatom: a boat of glass with rows of fine ribs, and close up each rib is a row of holes.
fn ribbed(speck: Speck, plainly: Looked) -> Looked {
  let stuff = speck.stuff;
  let place = speck.place;
  let facing = speck.facing;
  let eye = speck.eye;
  let pixel = speck.pixel;
  let each = speck.each;
  var out = plainly;
  // The boat lies along x, and z leads out of its two broad faces. Fine ribs run from its keel to its sides, and fan
  // out from the middle. Where nothing lies behind it, the ribs and the rim are what catches the light.
  let rib = each * 0.004;
  let near_middle = 1 - smoothstep(0.0, each * 0.10, abs(place.x));
  let leant = abs(place.x) + abs(place.y) * mix(-0.10, 0.75, near_middle);
  let on_face = smoothstep(0.30, 0.55, abs(normalize(facing * vec3f(0.2, 1, 1)).z));
  let keel = 1 - smoothstep(each * 0.0012, each * 0.0030 + pixel, abs(place.y));
  let gap = 1 - smoothstep(each * 0.006, each * 0.011, abs(place.x));
  let shows = smoothstep(2.0, 5.0, rib / pixel) * on_face * (1 - keel) * (1 - gap);
  let ribs = 0.5 + 0.5 * cos(TURN * leant / rib);
  // Close up each rib is a row of fine holes.
  let holes = smoothstep(4.0, 9.0, rib * 0.45 / pixel) * (0.5 + 0.5 * cos(TURN * place.y / (rib * 0.45)));
  let bright = shows * ribs * (1 - 0.6 * holes);
  let line = on_face * smoothstep(1.0, 3.0, each * 0.0024 / pixel) * (1 - gap) * (1 - smoothstep(each * 0.0003, each * 0.0009 + pixel, abs(place.y)));
  out.wash = stuff.wash * (1 + 0.35 * bright);
  out.glow += 0.62 * rim_of(facing, eye) + 0.62 * bright + 0.9 * line + 0.20 * on_face * keel;
  out.facing = normalize(facing + vec3f(0.30 * shows * sin(TURN * leant / rib) * sign(place.x), 0, 0));
  return out;
}

// A skin of small lumps, and closer up of ever so many small balls side by side.
fn beaded(speck: Speck, plainly: Looked) -> Looked {
  let stuff = speck.stuff;
  let place = speck.place;
  let facing = speck.facing;
  let pixel = speck.pixel;
  let each = speck.each;
  let same = speck.same;
  var out = plainly;
  // Lumps as wide as a hundredth of the reach, and on them balls a quarter as wide.
  let lump = nearest_ball(place / (each * 0.0125));
  let ball = nearest_ball(place / (each * 0.0026));
  let lumps = smoothstep(2.0, 6.0, each * 0.0125 / pixel);
  let balls = smoothstep(2.5, 8.0, each * 0.0026 / pixel);
  out.wash = stuff.wash * (1 + 0.06 * same.x) * (1 - 0.34 * lumps * smoothstep(0.30, 0.72, lump.w)) * (1 - 0.42 * balls * smoothstep(0.34, 0.74, ball.w));
  out.facing = normalize(facing + 0.62 * lumps * lump.xyz + 1.15 * balls * ball.xyz);
  return out;
}

// A thread wound round and round the z axis, layer on layer. Cut open, it shows the ends.
fn wound(speck: Speck, plainly: Looked) -> Looked {
  let stuff = speck.stuff;
  let place = speck.place;
  let facing = speck.facing;
  let pixel = speck.pixel;
  let each = speck.each;
  var out = plainly;
  let step = each * 0.0192;
  let swayed = place + 0.45 * step * waves(place / (step * 7));
  let out_from = length(swayed.xy);
  let layer = round(out_from / (step * 0.866));
  let shift = 0.5 * abs(layer % 2);
  let turn_at = round(swayed.z / step + shift) - shift;
  let aside = vec2f(out_from / step - 0.866 * layer, swayed.z / step - turn_at) * 2;
  let shows = smoothstep(2.0, 6.0, step / pixel);
  let deep = length(aside);
  out.wash = stuff.wash * (1 + 0.10 * waves(vec3f(layer * 3.1, turn_at * 1.7, 5.5)).x) * mix(0.62, 1.12 - 0.80 * smoothstep(0.55, 1.06, deep), shows);
  let away = vec3f(swayed.xy / max(out_from, 1e-6) * aside.x, aside.y);
  out.facing = normalize(facing + 0.85 * shows * away);
  return out;
}

// Clear skin or glass that is lit from the side, as in a microscope with a dark ground: its rim catches the light.
fn rimmed(speck: Speck, plainly: Looked) -> Looked {
  let stuff = speck.stuff;
  let facing = speck.facing;
  let eye = speck.eye;
  var out = plainly;
  let rim = rim_of(facing, eye);
  out.glow += 0.55 * rim;
  if (stuff.clear <= 0) {
    // It is drawn as solid and seems clear: its middle takes on the colour of what fills the samples[which].
    let through = mix(samples[which].dark, samples[which].light, 0.5) + stuff.wash * 0.20;
    let aside = 1 - abs(dot(facing, eye));
    out.wash = mix(through, stuff.wash, saturate(0.12 + 1.2 * aside * aside));
  }
  return out;
}

// The same, with a fine net all over it.
fn netted(speck: Speck, plainly: Looked) -> Looked {
  let stuff = speck.stuff;
  let place = speck.place;
  let facing = speck.facing;
  let eye = speck.eye;
  let pixel = speck.pixel;
  let each = speck.each;
  var out = plainly;
  let size = each * 0.0034;
  let shows = smoothstep(3.0, 9.0, size / pixel);
  let near = nearest_ball(place / size);
  let line = shows * smoothstep(0.42, 0.72, near.w);
  out.wash = stuff.wash * (1 + 0.5 * line);
  out.glow += 0.55 * rim_of(facing, eye) + 0.10 * line;
  out.facing = normalize(facing + 0.10 * shows * near.xyz);
  return out;
}

// A clear ball with very many small cells of its colour set in its skin. Its middle is the middle of its piece.
fn celled(speck: Speck, plainly: Looked) -> Looked {
  let stuff = speck.stuff;
  let place = speck.place;
  let facing = speck.facing;
  let eye = speck.eye;
  let pixel = speck.pixel;
  var out = plainly;
  let radius = length(place);
  let on = place / radius;
  // The far side shows through a clear ball.
  let far_side = on - 2 * dot(on, eye) * eye;
  let seen = pixel / radius;
  let shows = smoothstep(0.050, 0.018, seen);
  let cells = mix(0.23, cell_at(on, seen), shows);
  let beyond = mix(0.23, cell_at(far_side, seen), shows) * step(0.001, stuff.clear);
  let green = max(cells, 0.45 * beyond);
  let is_clear = stuff.clear > 0;
  let between = select(stuff.wash * 0.42, mix(stuff.wash, vec3f(0.62, 0.72, 0.58), 0.6), is_clear);
  out.wash = mix(between, stuff.wash, green);
  out.glow += select(0.10 * cells, 2.6 * cells + 1.0 * beyond + 0.5 * rim_of(facing, eye), is_clear);
  if (!is_clear) { out.facing = normalize(facing + 0.4 * (cells - 0.3) * on); }
  return out;
}

// How many rows of cells each of six sides of a ball has. Six times its square is their number.
const ROWS_OF_CELLS = 18.0;

// How near a way out of the middle of a ball leads to one of the cells in its skin: 1 for its middle, and 0 outside it.
fn cell_at(out: vec3f, pixel: f32) -> f32 {
  let far = abs(out);
  var turned_out = out;
  var side = 0.0;
  if (far.y >= far.x && far.y >= far.z) { turned_out = out.yzx; side = 2; } else if (far.z >= far.x) { turned_out = out.zxy; side = 4; }
  let ahead = turned_out.x;
  if (ahead < 0) { side += 1; }
  // Equal steps of the angle, so that the cells in the corners of a side are no smaller.
  let place = (atan(turned_out.yz / ahead) * (4 / 3.141592654) + 1) / 2 * ROWS_OF_CELLS;
  let cell = clamp(floor(place), vec2f(0), vec2f(ROWS_OF_CELLS - 1));
  let bits = corner_seed(vec3i(vec2i(cell), i32(side)));
  let own = vec2f(vec2u(bits, bits >> 10) & vec2u(1023)) / 1023;
  let middle = tan(((cell + 0.28 + 0.44 * own) / ROWS_OF_CELLS * 2 - 1) * (3.141592654 / 4));
  let toward = normalize(vec3f(1, middle) * sign(ahead));
  let radius = 0.0215 * (0.85 + 0.3 * f32((bits >> 20) & 1023) / 1023);
  let soft = max(pixel, 0.004);
  return 1 - smoothstep(radius - soft, radius + soft, distance(turned_out, toward));
}
