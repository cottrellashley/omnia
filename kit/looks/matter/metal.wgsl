// Metal, and what lies over it: the paint that people spray on iron, with its primer and its rust.
//
// These patterns are told in thousandths of a metre. The recipe says how long one of them is, in the field `wide`.

// How deep under the outer side the paint ends, and the primer below it.
const PAINT_ENDS = 0.115;
const PRIMER_ENDS = 0.197;
const IRON = vec3f(0.60, 0.595, 0.58);
const PRIMED = vec3f(0.25, 0.058, 0.036);

// One of many things that lie strewn about on a flat side, one to each cell of a frame or none. The way out of its middle
// and its radius are in cells.
fn dusted_at(place: vec2f, often: f32, least: f32, most: f32) -> Lying {
  let base = floor(place - 0.5);
  var best = Lying(vec3f(1), 1, -1e9, 0);
  for (var nth = 0; nth < 4; nth += 1) {
    let cell = base + vec2f(vec2i(nth & 1, nth >> 1));
    let own = corner_seed(vec3i(vec2i(cell), 77));
    let some = chances(own);
    if (some.z > often) { continue; }
    let size = fract(some.x * 13.7 + some.y * 7.9);
    let radius = mix(least, most, size * size);
    let out = place - cell - 0.5 - 0.62 * (some.xy - 0.5);
    let inside = 1 - length(out) / radius;
    if (inside > best.inside) { best = Lying(vec3f(out, 0), radius, inside, own); }
  }
  return best;
}

// Fine scratches, one to each cell of a frame or none, each in a way and a bend of its own. Tells how much of the place is
// scratch, and the way out of it to the side that the place lies on.
fn scratched(place: vec2f, each: f32, thin: f32, often: f32, pixel: f32) -> vec3f {
  let cell = floor(place / each);
  let some = strewn(vec3i(vec2i(cell), i32(each * 97)));
  if (some.z > often) { return vec3f(0); }
  let angle = TURN * some.x;
  let way = vec2f(cos(angle), sin(angle));
  let out = place / each - cell - 0.5 - 0.16 * (some.yx - 0.5);
  let along = dot(out, way) / 0.40;
  let more = fract(some * 37.3);
  let across = (out.x * way.y - out.y * way.x + 0.09 * (more.x - 0.5) * along * along) * each;
  let wide = thin * (0.25 + more.y * more.y) * smoothstep(1.0, 0.2, abs(along));
  let seen = max(wide, 0.75 * pixel);
  let share = (1 - smoothstep(0.25 * seen, seen, abs(across))) * min(wide / seen, 1.0);
  return vec3f(share, share * clamp(across / seen, -1.0, 1.0) * vec2f(way.y, -way.x));
}

struct Skin {
  wash: vec3f,
  rough: f32,
  // How far it leans away from the side that it lies on.
  lean: vec3f,
  metal: f32,
}

// Metal where a saw went through. It has left fine lines side by side. Their walls lean to both sides, so somewhere on each
// of them there is a bit that mirrors the lamp, unless the lamp stands along the lines. `halfway` is the way between it and the eye.
fn sawn(at: vec3f, out: vec3f, halfway: vec3f, colour: vec3f, pixel: f32) -> Skin {
  let far = abs(out);
  let on_x = far.x >= max(far.y, far.z);
  let on_z = far.z > max(far.x, far.y);
  let level = select(vec3f(1, 0, 0), vec3f(0, 1, 0), on_x);
  let rises = select(vec3f(0, 0, 1), vec3f(0, 1, 0), on_z);
  let along = 0.9985 * level + 0.055 * rises;
  let across = 0.9985 * rises - 0.055 * level;
  let run = dot(at, along);
  let step = dot(at, across) + 0.0025 * run * run;
  let side = dot(at, out) * 0.77;
  // Each tooth of the saw has cut a little deeper or less deep than the one before.
  let teeth = hills(vec3f(run / 71, step / 0.29, side), pixel / 0.29);
  let lines = hills(vec3f(run / 9 + 5, step / 0.036, side + 3), pixel / 0.036);
  let hairs = hills(vec3f(run / 1.1 + 9, step / 0.0085, side + 7), pixel / 0.0085);
  let slope = 0.030 * teeth.y + 0.085 * lines.y + 0.13 * hairs.y;
  let leans = clamp(dot(halfway, across) / max(dot(halfway, out), 0.25), -0.75, 0.75);
  let deep = smoothstep(0.0, 0.8, -lines.w);
  var wash = colour * (1 - 0.32 * deep + 0.16 * hairs.w + 0.14 * lines.w + 0.05 * teeth.w);
  // Along the lines it shines like a mirror. So the lamp lies on them as a band across, and each line ends it elsewhere.
  let beside = dot(halfway, along) / max(dot(halfway, out), 0.2) + 0.045 * run + 0.10 * lines.w + 0.07 * hairs.w;
  wash *= 0.60 + 0.80 / (1 + 40 * beside * beside);
  // Where the saw has rubbed it smooth, its grains show.
  if (pixel < 0.007) {
    let grain = mud(TURNED * at / 0.013, pixel / 0.013);
    let told = 1 - smoothstep(0.0025, 0.007, pixel);
    wash *= 1 + told * (0.20 * (grain.z - 0.5) - 0.16 * (1 - smoothstep(0.02, 0.09, grain.x)));
  }
  // An edge that is worn round is dull. It would mirror the lamp too well.
  let worn = smoothstep(0.995, 0.93, max(far.x, max(far.y, far.z)));
  return Skin(wash * (1 - 0.40 * worn), 0.42 + 0.10 * deep + 0.18 * worn, across * (0.32 * leans + slope) + along * 0.05 * lines.x, 0.92);
}

// Rust: a crust of dark scale, and on it loose orange powder. Closer by it is made of round knots of tiny needles.
fn rust(at: vec3f, pixel: f32) -> Skin {
  let turned_at = TURNED * at;
  let broad = hills_on_hills(turned_at / 0.62 + 5, pixel / 0.62, 2, 0.45);
  let fine = hills_on_hills(turned_at / 0.075 + 9, pixel / 0.075, 2, 0.5);
  let hue = hills(turned_at / 1.9 + 23, pixel / 1.9).w;
  var high = broad.w + 0.45 * fine.w;
  var lean = (0.34 * broad.xyz + 0.30 * fine.xyz) * TURNED;
  var open = 1.0;
  if (pixel < 0.009) {
    let told = 1 - smoothstep(0.003, 0.009, pixel);
    let knot = nearest_ball(at / 0.026 + 0.10 * fine.xyz);
    lean = mix(lean, 0.55 * lean + 1.15 * knot.xyz, told);
    open = 1 - told * 0.60 * smoothstep(0.34, 0.70, knot.w);
    high += told * 0.45 * (0.42 - knot.w);
  }
  var wash = mix(vec3f(0.030, 0.014, 0.010), vec3f(0.125, 0.030, 0.012), smoothstep(-0.75, -0.05, high));
  wash = mix(wash, vec3f(0.36, 0.088, 0.018), smoothstep(-0.05, 0.42, high + 0.35 * hue));
  wash = mix(wash, vec3f(0.66, 0.27, 0.055), 0.8 * smoothstep(0.35, 0.95, high + 0.6 * hue));
  return Skin(wash * open, 0.86, lean, 0);
}

// A place where something has hit the coats of a metal, and they have come off.
const APART = 7.0;

struct Blow {
  middle: vec2f,
  radius: f32,
  // How deep a place lies in it, in units.
  inside: f32,
  // How much rust the rain has washed down over the place from this one or another.
  washed: f32,
  // How far it is to the nearest edge along which the metal was cut.
  edge: f32,
}

fn blow_near(place: vec2f, edge: f32) -> Blow {
  let base = floor(place / APART);
  var best = Blow(vec2f(0), 1, -1e9, 0, edge);
  for (var nth = 0; nth < 4; nth += 1) {
    let cell = base + vec2f(vec2i(nth & 1, nth >> 1));
    let some = strewn(vec3i(vec2i(cell), 84203));
    // A block is cut out where something has been hit. Elsewhere on the same surface that is rare.
    if (some.z > select(0.07, 0.62, all(abs(cell + 0.5) < vec2f(2)))) { continue; }
    let middle = (cell + 0.5 * (some.xy - 0.5)) * APART + vec2f(0.45, -0.62);
    let radius = 0.62 + 0.98 * fract(some.x * 7.13 + some.y * 3.77);
    let out = place - middle;
    let inside = radius - length(out * vec2f(1.15, 0.90));
    let below = -out.y;
    best.washed += smoothstep(1.05, 0.25, abs(out.x) / radius) * smoothstep(-0.2, 0.7, below) * smoothstep(4.6, 0.5, below) * smoothstep(0.3, 1.2, radius);
    if (inside > best.inside) {
      best.middle = middle;
      best.radius = radius;
      best.inside = inside;
    }
  }
  return best;
}

// How far a place lies inside the hole in the paint, and inside the smaller one in the primer. Less than 0 is outside. Coats
// are brittle, so they break off in flakes, and the rim has corners.
fn gone_at(place: vec2f, blow: Blow, pixel: f32) -> vec2f {
  let inside = blow.radius - length((place - blow.middle) * vec2f(1.15, 0.90));
  let broad = hills(vec3f(place / 2.7, 8.3), pixel / 2.7).w;
  let flakes = mud(vec3f(place / 0.83, 0.31), pixel / 0.83);
  let small = mud(vec3f(place / 0.23, 4.7), pixel / 0.23);
  let rim = hills_on_hills(vec3f(place / 0.23, 1.4), pixel / 0.23, 2, 0.30).w;
  // Along the edges that were cut, the saw has torn small bits off too.
  let torn = 0.17 * (flakes.z + small.z) + 0.05 * rim - 0.16 - blow.edge;
  let upper = max(inside + 0.95 * broad + 0.95 * (flakes.z - 0.5) + 0.20 * (small.z - 0.5) + 0.045 * rim, torn);
  return vec2f(upper, upper - 0.05 - 0.55 * flakes.y - 0.16 * small.z);
}

// Which way the wall of a hole faces.
fn wall_at(place: vec2f, blow: Blow, pixel: f32, of_paint: bool) -> vec2f {
  let aside = max(0.012, 1.5 * pixel);
  let here = gone_at(place, blow, pixel);
  let right = gone_at(place + vec2f(aside, 0), blow, pixel) - here;
  let up = gone_at(place + vec2f(0, aside), blow, pixel) - here;
  let slope = select(vec2f(right.y, up.y), vec2f(right.x, up.x), of_paint);
  return slope / max(length(slope), 1e-5);
}

const ON_PAINT = 0u;
const IN_PAINT = 1u;
const ON_PRIMER = 2u;
const IN_PRIMER = 3u;
const ON_METAL = 4u;
const IN_METAL = 5u;

// How deep a place lies under the outer side of its piece, which is the one that looks along z, and how far it is from there to
// the nearest of the upright sides.
fn lying_in(speck: Speck) -> vec2f {
  if (speck.goes_on) { return vec2f(0, 9); }
  let start = speck.place - speck.middle;
  var out = vec4f(0, 0, -1, 0);
  var near = 9 * speck.each;
  for (var side = 0u; side < min(speck.sides.y, 12u); side += 1) {
    let flat = bitcast<vec4f>(rows[samples[which].rows.x + speck.sides.x + side]);
    if (flat.z > out.z) { out = flat; }
    if (abs(flat.z) < 0.2) { near = min(near, flat.w - dot(start, flat.xyz)); }
  }
  let deep = select(0.0, max(out.w - dot(start, out.xyz), 0.0), speck.sides.y > 0);
  return vec2f(deep, near) / speck.each;
}

// Iron under a sprayed coat of paint in the colour of its wash. Here and there something has hit it, and rust creeps from there.
fn painted(speck: Speck, plainly: Looked) -> Looked {
  let stuff = speck.stuff;
  let at = speck.place / speck.each;
  let pixel = speck.pixel / speck.each;
  let eye = speck.eye;
  let lamp = speck.lamp;
  let lies = lying_in(speck);
  let deep = lies.x;
  let is_skin = deep < 0.003;

  // The line of sight meets the coats, or goes down through the hole in them to what lies below.
  var blow = blow_near(at.xy, lies.y);
  // What is small has come off in one piece, and nothing has hit it.
  if (speck.radius < 2.5 * speck.each) { blow = Blow(vec2f(9), 1, -9, 0, 9); }
  let halfway = normalize(eye + lamp);
  let slant = -eye.xy / max(eye.z, 0.16);
  var place = at.xy;
  var level = deep;
  var part = IN_METAL;
  var gone = vec2f(-1);
  // How far down the wall of the hole it was met, from 0 to 1.
  var down = 0.0;
  if (deep < PRIMER_ENDS) {
    if (blow.inside > -1.6 || blow.edge < 0.3) { gone = gone_at(place, blow, pixel); }
    if (deep < PAINT_ENDS && gone.x <= 0) {
      part = select(IN_PAINT, ON_PAINT, is_skin);
    } else if (deep >= PAINT_ENDS && gone.y <= 0) {
      part = IN_PRIMER;
    } else {
      part = ON_METAL;
      if (level < PAINT_ENDS) {
        let step = slant * (PAINT_ENDS - level);
        let next = gone_at(place + step, blow, pixel);
        if (next.x <= 0) {
          part = IN_PAINT;
          down = gone.x / max(gone.x - next.x, 1e-4);
          place += down * step;
          level += down * (PAINT_ENDS - level);
        } else {
          place += step;
          level = PAINT_ENDS;
          if (next.y <= 0) { part = ON_PRIMER; }
        }
        gone = next;
      }
      if (part == ON_METAL) {
        let step = slant * (PRIMER_ENDS - level);
        let next = gone_at(place + step, blow, pixel);
        if (next.y <= 0) {
          part = IN_PRIMER;
          down = gone.y / max(gone.y - next.y, 1e-4);
          place += down * step;
          level += down * (PRIMER_ENDS - level);
        } else {
          place += step;
          level = PRIMER_ENDS;
        }
        gone = next;
      }
    }
  }
  let is_wall = is_skin && (part == IN_PAINT || part == IN_PRIMER);
  let spot = vec3f(place, at.z + deep - level);

  var wash = stuff.wash;
  var rough = stuff.rough;
  var lean = vec3f(0);
  var metal = 0.0;
  if (part == ON_PAINT) {
    // The skin of a sprayed coat is a little wavy, like the peel of an orange.
    let dirt = hills(vec3f(place / 3.7, 9.2), pixel / 3.7);
    let peel = hills(vec3f(place / 1.05, 3.1), max(pixel / 1.05, 0.13));
    let fine = hills_on_hills(TURNED * vec3f(place / 0.052, 5.7), pixel / 0.052, 2, 0.8);
    lean = 0.017 * peel.xyz + 0.009 * fine.xyz * TURNED;
    wash *= 1 + 0.07 * dirt.w + 0.05 * fine.w;
    rough += 0.05 * dirt.w + 0.04 * fine.w;
    // Close to the hole it has let go of the metal, and is lifted.
    let close = smoothstep(-0.55, 0.0, gone.x);
    let outward = normalize(place - blow.middle + 1e-5);
    lean += vec3f(outward, 0) * 0.20 * close;
    // What the rain has washed out of the rust has dried on it.
    let streaks = hills(vec3f(place.x / 0.20, place.y / 3.4, 6.1), pixel / 0.20).w;
    let near = smoothstep(-1.0, 0.35, blow.inside + 0.55 * dirt.w + 0.30 * streaks + 0.30 * peel.w);
    let thick = 0.85 * blow.washed * smoothstep(-0.45, 0.60, streaks) + 0.70 * near * near;
    // It is a powder. Close by, it lies in grains.
    let film = saturate(thick * (1 + 1.5 * fine.w + 0.6 * peel.w));
    wash = mix(wash, vec3f(0.27, 0.075, 0.018), 0.66 * film);
    rough = mix(rough, 0.80, film);
    // Fine scratches from many years of wiping.
    let bent = place + 0.12 * dirt.xy;
    let long = scratched(bent, 3.3, 0.020, 0.75, pixel);
    let short = scratched(bent.yx + 9.3, 0.83, 0.011, 0.45, pixel);
    let scars = saturate(long.x + short.x);
    wash = mix(wash, stuff.wash * 1.7 + 0.04, 0.55 * scars);
    rough = mix(rough, 0.62, 0.7 * scars);
    lean += 0.5 * vec3f(long.yz + short.zy, 0);
    // Dust, and soot.
    let dust = dusted_at(place / 0.30 + 0.05 * fine.xy, 0.40, 0.010, 0.13);
    let shows = smoothstep(0.4, 1.6, 0.30 * dust.radius / pixel);
    if (shows > 0) {
      let aside = dust.out.xy / dust.radius;
      let shade = smoothstep(0.0, 0.8, 1 - length(aside + 0.8 * lamp.xy / max(lamp.z, 0.4)));
      wash *= 1 - 0.45 * shade * shows;
      let some = chances(dust.own + 9);
      let here = smoothstep(0.0, max(0.3, pixel / (0.30 * dust.radius)), dust.inside) * shows;
      let grey = mix(vec3f(0.22, 0.19, 0.155), vec3f(0.03, 0.028, 0.026), smoothstep(0.55, 0.65, some.x));
      wash = mix(wash, grey * (0.7 + 0.7 * some.y + 0.3 * fine.w), 0.8 * here);
      rough = mix(rough, 0.92, here);
      lean += (0.6 * vec3f(aside, 0) + 0.10 * fine.xyz) * here;
    }
  } else if (part == IN_PAINT) {
    // Where it broke, or was cut, its inside shows. It is dull, and full of fine grains of colour.
    let grain = hills_on_hills(TURNED * spot / 0.045, pixel / 0.045, 2, 0.7);
    wash = wash * (1.02 + 0.30 * grain.w) + 0.006;
    rough = 0.70;
    lean = 0.12 * grain.xyz * TURNED;
  } else if (part == ON_PRIMER || part == IN_PRIMER) {
    let grain = hills_on_hills(TURNED * spot / 0.034, pixel / 0.034, 2, 0.8);
    let cloud = hills(spot / 0.55 + 31, pixel / 0.55);
    wash = PRIMED * (1 + 0.30 * grain.w + 0.28 * cloud.w);
    wash = mix(wash, vec3f(0.42, 0.24, 0.19), 0.5 * smoothstep(0.62, 0.85, grain.w));
    rough = 0.84;
    lean = 0.045 * grain.xyz * TURNED + 0.05 * cloud.xyz;
    if (part == ON_PRIMER) {
      // Rust has crept over it from the metal, and out from under the paint.
      let crust = rust(spot, pixel);
      let creeps = hills(vec3f(place / 0.47, 3.9), pixel / 0.47).w + 0.30 * grain.w;
      let grows = smoothstep(0.05, 0.20, creeps + 0.55 * smoothstep(-0.28, 0.0, gone.y) + 0.35 * smoothstep(0.12, 0.0, gone.x) - 0.42);
      wash = mix(wash, crust.wash, grows);
      lean = mix(lean, 0.8 * crust.lean, grows);
    }
  } else {
    let iron = sawn(at, speck.facing, halfway, IRON, pixel);
    wash = iron.wash;
    rough = iron.rough;
    lean = iron.lean;
    metal = iron.metal;
    if (part == ON_METAL) {
      let crust = rust(spot, pixel);
      let blasted = hills_on_hills(TURNED * vec3f(place / 0.13, 7.7), pixel / 0.13, 2, 0.55);
      let grows = smoothstep(-0.10, 0.12, 0.55 * hills(vec3f(place / 0.9, 2.2), pixel / 0.9).w + 0.30 * blasted.w + 0.14);
      wash = mix(IRON * (0.92 + 0.40 * blasted.w), crust.wash, grows);
      rough = mix(0.47, crust.rough, grows);
      lean = mix(0.16 * blasted.xyz * TURNED, crust.lean, grows);
      metal = 0.92 * (1 - grows);
    }
  }
  if (is_wall) {
    let faces = wall_at(place, blow, pixel, part == IN_PAINT);
    lean += vec3f(faces, -0.55);
    wash *= 1 - 0.35 * down;
  }

  // The rim of the hole keeps the lamp from what lies right under it.
  if (is_skin && level > 0.05 && !is_wall) {
    let toward = lamp.xy / max(lamp.z, 0.2);
    let above = gone_at(place + toward * level * 0.8, blow, pixel).x;
    wash *= mix(0.30, 1.0, smoothstep(-0.06, 0.10, above)) * (1 - 0.45 * exp(-max(gone.x, 0.0) / 0.07));
  }
  // While it still lies in the wall, whatever is not paint is told softly. So the whole keeps the colour of the wall.
  let told = 1 - 0.55 * picture.kept;
  let facing = speck.facing + lean - speck.facing * dot(lean, speck.facing) * select(1.0, 0.0, is_wall);
  return Looked(max(mix(stuff.wash, wash, told), vec3f(0.002)), clamp(rough, 0.05, 1.0), toward_eye(facing, eye), 0, metal * told);
}

// No bump that the eye can see faces away from it.
fn toward_eye(facing: vec3f, eye: vec3f) -> vec3f {
  let faces = normalize(facing);
  return normalize(faces + eye * max(0.25 - dot(faces, eye), 0.0));
}

// Scales and crumbs of rust, that have come loose.
fn rusted(speck: Speck, plainly: Looked) -> Looked {
  let skin = rust(speck.place / speck.each + 11 * speck.same, speck.pixel / speck.each);
  let lean = 0.7 * skin.lean;
  let facing = speck.facing + lean - speck.facing * dot(lean, speck.facing);
  // The mean of the pattern is taken for the colour that the recipe gives.
  let wash = skin.wash * speck.stuff.wash / vec3f(0.20, 0.052, 0.014) * (1 + 0.35 * speck.same.x);
  return Looked(clamp(wash, vec3f(0.002), vec3f(0.8)), skin.rough, toward_eye(facing, speck.eye), 0, 0);
}

// Metal without a coat, in the colour of its wash.
fn bare(speck: Speck, plainly: Looked) -> Looked {
  let at = speck.place / speck.each;
  let skin = sawn(at, speck.facing, normalize(speck.eye + speck.lamp), speck.stuff.wash, speck.pixel / speck.each);
  let facing = speck.facing + skin.lean - speck.facing * dot(skin.lean, speck.facing);
  return Looked(skin.wash, skin.rough, toward_eye(facing, speck.eye), 0, skin.metal);
}

// What the rain of many years has made of a metal: a thin brown skin, and on it a crust of green crystals.
const CRUST_ENDS = 0.0425;
const SKIN_ENDS = 0.0467;
const REDDISH = vec3f(0.70, 0.285, 0.170);

// Where something hard has slid over a metal: a few grooves side by side, one such place to each cell of a frame.
struct Scrape {
  way: vec2f,
  run: f32,
  // How far it is to the middle of the nearest groove, and to which side. `wide` is how far that one reaches, or less than 0.
  off: f32,
  wide: f32,
}

const SCRAPES = 11.0;

fn scrape_near(place: vec2f) -> Scrape {
  let cell = floor(place / SCRAPES + 0.5);
  let some = strewn(vec3i(vec2i(cell), 40961));
  let angle = mix(2.62, 2.86, some.x);
  let way = vec2f(cos(angle), sin(angle));
  let out = place - cell * SCRAPES - 0.5 * (some.yz - 0.5);
  let run = dot(out, way);
  let off = out.x * way.y - out.y * way.x + 0.022 * run * run;
  // It hit hard, and slid on until it no longer touched.
  let one = 0.105 * smoothstep(2.65, 2.35, run) * pow(saturate((run + 3.1) / 5.4), 0.7);
  let two = 0.045 * smoothstep(1.55, 1.30, run) * pow(saturate((run + 1.7) / 3.2), 0.7);
  let three = 0.026 * smoothstep(2.0, 1.8, run) * pow(saturate((run + 2.4) / 4.1), 0.6);
  var best = Scrape(way, run, off, one);
  let far = vec3f(abs(off) - one, abs(off - 0.24 - 0.04 * run) - two, abs(off + 0.20 - 0.03 * run) - three);
  if (two > 0 && far.y < far.x) { best = Scrape(way, run, off - 0.24 - 0.04 * run, two); }
  if (three > 0 && far.z < min(far.x, far.y)) { best = Scrape(way, run, off + 0.20 - 0.03 * run, three); }
  // It has pressed now more and now less.
  let press = hills(vec3f(run / 0.8, 3.1, 9.7), 0.05).w;
  best.wide *= 0.78 + 0.55 * press;
  if (best.wide < 0.004) { best.wide = -1; }
  return best;
}

struct Worn {
  // How deep it lies under the highest bits of the crust. At CRUST_ENDS the brown skin begins.
  low: f32,
  // How much of the crust is there, from 0 for none to 1.
  thick: f32,
  metal: f32,
}

fn worn_at(place: vec2f, scrape: Scrape, pixel: f32) -> Worn {
  let broad = hills(vec3f(place / 2.6, 3.3), pixel / 2.6).w;
  let middling = hills(TURNED * vec3f(place / 0.62, 5.9), pixel / 0.62).w;
  let lumps = hills_on_hills(TURNED * vec3f(place / 0.17, 8.1), pixel / 0.17, 2, 0.60).w;
  let plates = mud(TURNED * vec3f(place / 0.44, 2.9), pixel / 0.44);
  var thick = 0.62 + 0.55 * broad + 0.55 * middling + 0.60 * lumps;
  // Here and there it has fallen off in plates.
  thick = saturate(thick - 0.9 * smoothstep(0.93, 0.98, plates.z - 0.45 * broad - 0.40 * middling + 0.12 * lumps));
  var worn = Worn(0.0445 - 0.0245 * smoothstep(0.0, 0.40, thick) - 0.0020 * lumps, thick, 0);
  // Beside a groove the crust has burst, and the metal is pushed up.
  let across = abs(scrape.off) + 0.010 * lumps + 0.006 * middling;
  let burst = 1.12 * scrape.wide + (0.03 + 0.9 * scrape.wide) * plates.z * plates.z + 0.02 * lumps;
  if (scrape.wide > 0 && across < burst + 0.02) {
    let gone = smoothstep(0.02, 0.0, across - burst);
    worn.low = mix(worn.low, 0.0445, gone);
    worn.thick *= 1 - gone;
    let share = across / scrape.wide;
    // It has jumped as it slid, and has left a wave at each jump.
    let jumps = 0.020 * sin(TURN * (scrape.run / 0.075 + 2.6 * middling + 0.35 * share)) + 0.10 * lumps;
    let cut = SKIN_ENDS + scrape.wide * (0.50 + jumps) * (1 - share * share);
    let burr = SKIN_ENDS - 0.13 * scrape.wide * exp(-pow((share - 1.10) / 0.12, 2.0));
    worn.metal = smoothstep(1.26, 1.12, share + 0.10 * lumps);
    worn.low = mix(worn.low, select(burr, cut, share < 1), worn.metal);
  }
  return worn;
}

// A metal that has stood in the rain for long. The green crust has the colour of its wash.
fn weathered(speck: Speck, plainly: Looked) -> Looked {
  let stuff = speck.stuff;
  let at = speck.place / speck.each;
  let pixel = speck.pixel / speck.each;
  let eye = speck.eye;
  let lamp = speck.lamp;
  let small = speck.radius < 2.5 * speck.each;
  // What is small is a bit of the crust, with the brown skin on its lower side.
  let deep = min(lying_in(speck).x, select(1e9, 0.0466, small));
  let is_skin = deep < 0.003;
  let halfway = normalize(eye + lamp);

  // The line of sight goes down until it meets the crust, or what is left where that is gone.
  var place = at.xy;
  var level = deep;
  var scrape = scrape_near(place);
  var worn = Worn(0, 0.8, 0);
  let whole = select(0.55, 0.85, small);
  var is_cut = true;
  if (deep < 0.13 && !small) {
    worn = worn_at(place, scrape, pixel);
    if (worn.low > level) {
      is_cut = false;
      let slant = -eye.xy / max(eye.z, 0.18);
      var last = worn.low - level;
      let step = 0.024;
      for (var nth = 0; nth < 5; nth += 1) {
        let there = place + slant * step;
        let beside = scrape_near(there);
        let next = worn_at(there, beside, pixel);
        let over = next.low - level - step;
        if (over <= 0) {
          let share = last / max(last - over, 1e-5);
          place += slant * step * share;
          level += step * share;
          scrape = scrape_near(place);
          worn = Worn(mix(worn.low, next.low, share), mix(worn.thick, next.thick, share), mix(worn.metal, next.metal, share));
          break;
        }
        place = there;
        level += step;
        scrape = beside;
        worn = next;
        last = over;
      }
    }
  }
  let spot = vec3f(place, at.z + deep - level);

  let broad = hills(spot / 3.1 + 13, pixel / 3.1);
  let cloud = hills(spot / 0.62 + 7, pixel / 0.62);
  let fine = hills_on_hills(TURNED * spot / 0.055, pixel / 0.055, 2, 0.7);
  var lean = vec3f(0);
  var wash = stuff.wash;
  var rough = 0.85;
  var shine = 0.0;
  // From close by it is made of tiny crystals.
  var glint = vec4f(1, 0, 0.5, 1);
  let near = 1 - smoothstep(0.0025, 0.007, pixel);
  if (near > 0) { glint = mud(TURNED * spot / 0.012, pixel / 0.012); }
  let turned = TURN * 5.0 * glint.z;
  let brown = mix(vec3f(0.020, 0.012, 0.010), vec3f(0.120, 0.042, 0.022), saturate(0.45 + 0.55 * cloud.w + 0.45 * fine.w));

  if (is_cut && deep >= SKIN_ENDS) {
    let skin = sawn(at, speck.facing, halfway, REDDISH, pixel);
    wash = skin.wash;
    rough = skin.rough;
    lean = skin.lean;
    shine = skin.metal;
  } else if ((is_cut && deep >= CRUST_ENDS) || (!is_cut && worn.metal < 0.5 && worn.thick < 0.06)) {
    // The brown skin.
    wash = brown;
    rough = 0.55;
    lean = 0.12 * fine.xyz * TURNED;
    if (near > 0) {
      wash = mix(wash, wash * (0.5 + 2.2 * glint.z * glint.z) + vec3f(0.05, 0.004, 0.002) * smoothstep(0.7, 1.0, glint.z), near);
      lean += near * 0.5 * vec3f(cos(turned), sin(turned), 0);
      rough = mix(rough, 0.36, near);
    }
  } else if (worn.metal < 0.5) {
    // The crust. Where it is thin the brown shines through, and where it is thick it is a pale powder.
    let thick = select(worn.thick, whole, is_cut) + 0.12 * fine.w;
    let hue = 0.5 + 0.7 * broad.w + 0.3 * cloud.w;
    let green = mix(stuff.wash * vec3f(0.95, 1.0, 0.72), stuff.wash * vec3f(0.80, 1.0, 1.10), saturate(hue)) * (1 + 0.28 * fine.w);
    wash = mix(brown, green * vec3f(0.42, 0.50, 0.44) + vec3f(0.012, 0.004, 0), smoothstep(0.02, 0.30, thick));
    wash = mix(wash, green, smoothstep(0.22, 0.62, thick));
    wash = mix(wash, green * 1.15 + vec3f(0.19, 0.22, 0.19), smoothstep(0.62, 1.08, thick));
    // The rain has run down over it, and has left pale lime and dark soot.
    let runs = hills(vec3f(place.x / 0.30, place.y / 6.0, 2.7), pixel / 0.30).w;
    wash = mix(wash, vec3f(0.50, 0.60, 0.55), 0.50 * smoothstep(0.10, 0.70, runs + 0.15 * fine.w));
    wash *= 1 - 0.50 * smoothstep(0.10, 0.70, -runs + 0.4 * cloud.w);
    lean = 0.09 * fine.xyz * TURNED;
    if (near > 0) {
      wash *= 1 + near * (0.75 * (glint.z - 0.45) - 0.35 * smoothstep(0.10, 0.0, glint.x));
      lean += near * 0.42 * vec3f(cos(turned), sin(turned), 0);
      rough = mix(rough, 0.55, near);
    }
  } else {
    // Bare metal at the bottom of a groove, with fine lines along it.
    let lines = hills(vec3f(scrape.run / 1.9, scrape.off / 0.020, 1.1), pixel / 0.020);
    let hairs = hills(vec3f(scrape.run / 0.6, scrape.off / 0.0052, 6.1), pixel / 0.0052);
    let across = vec3f(scrape.way.y, -scrape.way.x, 0);
    let leans = clamp(dot(halfway, across) / max(halfway.z, 0.25), -0.8, 0.8);
    wash = REDDISH * (1.15 + 0.36 * lines.w + 0.20 * hairs.w);
    lean = across * (0.30 * leans + 0.16 * lines.y + 0.14 * hairs.y);
    rough = 0.44;
    shine = 0.94;
  }

  if (is_skin && !small) {
    let aside = max(0.004, 1.2 * pixel);
    let right = worn_at(place + vec2f(aside, 0), scrape_near(place + vec2f(aside, 0)), pixel).low;
    let up = worn_at(place + vec2f(0, aside), scrape_near(place + vec2f(0, aside)), pixel).low;
    lean += clamp(vec3f(right - worn.low, up - worn.low, 0) / aside, vec3f(-3), vec3f(3));
    // What stands higher keeps the lamp from what lies behind it.
    let toward = lamp.xy / max(lamp.z, 0.14);
    var open = 1.0;
    for (var nth = 1; nth < 4; nth += 1) {
      let rises = 0.011 * f32(nth * nth);
      if (rises > level) { break; }
      let there = place + toward * rises;
      let over = worn_at(there, scrape_near(there), pixel).low - (level - rises);
      open = min(open, smoothstep(-0.012, 0.004, over));
    }
    wash *= mix(1.0, mix(0.35, 1.0, open), select(1.0, 0.5, shine > 0));
  } else if (small) {
    let lumps = hills_on_hills(spot / 0.11 + 3, pixel / 0.11, 2, 0.45);
    lean += 0.30 * lumps.xyz;
  }

  let told = 1 - 0.6 * picture.kept;
  let facing = speck.facing + lean - speck.facing * dot(lean, speck.facing);
  return Looked(clamp(mix(stuff.wash, wash, told), vec3f(0.002), vec3f(0.98)), clamp(rough, 0.05, 1.0), toward_eye(facing, eye), 0, shine * told);
}
