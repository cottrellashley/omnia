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
  let teeth = hills(vec3f(run / 47, step / 0.37, side), pixel / 0.37);
  let lines = hills(vec3f(run / 11 + 5, step / 0.036, side + 3), pixel / 0.036);
  let hairs = hills(vec3f(run / 1.3 + 9, step / 0.0085, side + 7), pixel / 0.0085);
  let slope = 0.035 * teeth.y + 0.085 * lines.y + 0.13 * hairs.y;
  let leans = clamp(dot(halfway, across) / max(dot(halfway, out), 0.25), -0.75, 0.75);
  let deep = smoothstep(0.0, 0.8, -lines.w) + 0.4 * smoothstep(0.0, 0.8, -teeth.w);
  var wash = colour * (1 - 0.34 * deep + 0.14 * hairs.w + 0.12 * lines.w);
  // Where the saw has rubbed it smooth, its grains show.
  if (pixel < 0.007) {
    let grain = mud(TURNED * at / 0.013, pixel / 0.013);
    let told = 1 - smoothstep(0.0025, 0.007, pixel);
    wash *= 1 + told * (0.20 * (grain.z - 0.5) - 0.16 * (1 - smoothstep(0.02, 0.09, grain.x)));
  }
  return Skin(wash, 0.45 + 0.12 * deep, across * (0.27 * leans + slope) + along * 0.05 * lines.x, 0.90);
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
    if (some.z > 0.62) { continue; }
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
