// How the outside of matter looks from close by. Each pattern is one that a recipe can name for a surface.
//
// A pattern belongs to its piece: it is worked out from the place in the piece, so it holds still while the piece moves
// and turns. It goes on to ever finer sizes, and leaves out those that are finer than a pixel.

const PLAIN = 0u;
// Clear crystal with a grey depth, full of fine cracks and veils: quartz, ice.
const GLASSY = 1u;
// Milky crystal that splits along flat steps, and shines all at once when they face the lamp: feldspar.
const MILKY = 2u;
// Dark sheets on sheets, like the pages of a book, that flash like metal: mica.
const FLAKY = 3u;
// Soft matter with a fine bumpy skin: a cell, a grain of starch, the coat of a virus.
const SOFT = 4u;
// A shell of glass with rows of ribs across it: a diatom.
const RIBBED = 5u;
// Light with a body: a drop that is lit from within, and where the form is clear, a ball or a strand of mist without any
// edge. For the mist `glow` says how bright its middle is beside its wash, and `rough` how torn it is, from 0 to 1. Mist
// that is torn has to be a ball in the middle of its piece.
const LUMINOUS = 6u;
// What has no hard outside: light goes in at its rim and comes out again, as in down, in fog, or in a drop of milk.
const DOWNY = 7u;

struct Looked {
  wash: vec3f,
  rough: f32,
  facing: vec3f,
  glow: f32,
}

// Smooth waves without order, from -1 to 1 along each axis. One wave is about as long as 1.
fn waves(place: vec3f) -> vec3f {
  let cell = floor(place);
  let within = place - cell;
  let blend = within * within * within * (within * (within * 6 - 15) + 10);
  let corner = vec3i(cell);
  var sum = vec3f(0);
  for (var nth = 0; nth < 8; nth += 1) {
    let step = vec3i(nth & 1, (nth >> 1) & 1, nth >> 2);
    let share = mix(1 - blend, blend, vec3f(step));
    sum += share.x * share.y * share.z * (2 * chances(corner_seed(corner + step)) - 1);
  }
  return sum;
}

fn corner_seed(corner: vec3i) -> u32 {
  let bits = vec3u(corner + 32768);
  return stirred(bits.x + (bits.y << 10) + (bits.y >> 22)) + stirred(bits.z * 7919 + 13);
}

// Waves on waves, each finer and lower than the last, down to the size of a pixel. The first is as long as `size`.
fn cloudy(place: vec3f, size: f32, pixel: f32, falls: f32) -> vec3f {
  var sum = vec3f(0);
  var long = size;
  var high = 1.0;
  for (var nth = 0; nth < 7; nth += 1) {
    let shows = smoothstep(1.5, 4.0, long / pixel);
    if (shows <= 0) { break; }
    sum += high * shows * waves(place / long + f32(nth) * 17.3);
    long /= 2.17;
    high *= falls;
  }
  return sum;
}

// What a surface looks like at a place of its piece. `edge` tells how far away the next grain begins, `each` how wide a
// grain or the whole piece is, `pixel` how wide one pixel is there, and `sight` leads to the eye.
fn looked(stuff: Stuff, place: vec3f, own: u32, edge: f32, each: f32, pixel: f32, facing: vec3f, sight: vec3f, is_cut: bool) -> Looked {
  let same = 2 * chances(own) - 1;
  var out = Looked(stuff.wash * (1 + 0.05 * same.x), stuff.rough, facing, stuff.glow);
  let eye = normalize(sight);
  switch stuff.look {
    case GLASSY: {
      // The line of sight goes on inside. What it meets there is seen through the surface, and moves behind it.
      let inward = -eye;
      var veils = 0.0;
      var bright = 0.0;
      for (var nth = 1; nth <= 3; nth += 1) {
        let deep = place + inward * each * 0.11 * f32(nth);
        let cloud = cloudy(deep, each * 0.9, pixel * 2, 0.55);
        veils += smoothstep(0.1, 0.75, cloud.x + 0.35 * cloud.y) / f32(nth);
        bright += pow(saturate(1 - abs(cloud.z * 1.6)), 14.0) / f32(nth);
      }
      let fine = cloudy(place, each * 0.4, pixel, 0.62);
      out.wash = stuff.wash * (0.62 + 0.16 * same.y + 0.42 * veils) + vec3f(0.10, 0.11, 0.12) * bright;
      out.rough = saturate(stuff.rough + 0.10 * fine.x);
      out.facing = normalize(facing + 0.10 * fine + 0.05 * same);
    }
    case MILKY: {
      let steps = normalize(same + 0.001);
      let level = dot(place, steps) / each;
      let fine = cloudy(place, each * 0.8, pixel, 0.6);
      // Thin streaks of another feldspar run through it, all one way.
      let streaks = smoothstep(0.55, 0.9, sin(34 * level + 4 * fine.x) * 0.5 + 0.5 + 0.25 * fine.y);
      out.wash = stuff.wash * (0.90 + 0.13 * fine.x + 0.10 * same.y) + 0.07 * streaks;
      out.rough = saturate(stuff.rough + 0.12 * fine.z);
      // It breaks along flat steps, so all of a grain shines at one moment.
      let flat = select(-steps, steps, dot(steps, facing) > 0);
      out.facing = normalize(mix(facing, flat, 0.22) + 0.07 * fine);
    }
    case FLAKY: {
      let sheets = normalize(same + 0.001);
      let level = dot(place, sheets) / each;
      let fine = cloudy(place, each * 0.7, pixel, 0.6);
      let lines = waves(vec3f(level * 60, 3.0, 7.0)).x * smoothstep(1.0, 3.0, each / 60 / pixel);
      let flat = select(-sheets, sheets, dot(sheets, facing) > 0);
      let on_edge = 1 - abs(dot(sheets, facing));
      out.wash = stuff.wash * (0.85 + 0.35 * lines * on_edge + 0.2 * fine.x);
      out.rough = mix(stuff.rough * 0.7, 0.6, on_edge * 0.6);
      out.facing = normalize(mix(facing, flat, 0.55 * (1 - 0.5 * on_edge)) + 0.05 * fine);
    }
    case SOFT: {
      let bumps = cloudy(place, each * 0.35, pixel, 0.7);
      out.wash = stuff.wash * (1 + 0.16 * bumps.x);
      out.facing = normalize(facing + 0.30 * bumps);
    }
    case RIBBED: {
      let ribs = sin(TURN * place.x / (each * 0.05));
      let shows = smoothstep(2.0, 6.0, each * 0.05 / pixel);
      out.wash = stuff.wash * (1 + 0.22 * ribs * shows);
      out.facing = normalize(facing + vec3f(0.35 * cos(TURN * place.x / (each * 0.05)) * shows, 0, 0));
    }
    case DOWNY: {
      let straight = saturate(dot(facing, eye));
      let rim = 1 - straight;
      let slow = waves(place / max(length(place), 1e-9) * 1.9 + 9 * same);
      out.wash = stuff.wash * (0.55 + 0.25 * slow.x + 1.1 * rim * rim);
      out.glow = stuff.glow * (0.12 + 1.5 * rim * rim * rim);
      out.facing = normalize(facing + 0.10 * slow);
    }
    case LUMINOUS: {
      let straight = saturate(dot(facing, eye));
      let radius = max(length(place), 1e-9);
      if (stuff.clear > 0) {
        // The longer the way of the eye through it, the more light there is: most in the middle, and none at the rim.
        var thick = straight * straight * straight;
        if (stuff.rough > 0) {
          // It is torn where the way of the eye comes nearest to its middle. So it turns as a body does.
          let inside = (place - eye * radius * straight) / radius;
          let broad = waves(inside * 1.7 + 9 * same);
          let fine = waves(inside * 4.3 + 1.6 * broad + 5 * same);
          thick *= max(0.0, 1 + stuff.rough * (1.5 * broad.x + 1.1 * fine.y));
        }
        // What is left for the lamp to light and for the rim to throw back is next to nothing.
        out.glow = 10;
        out.wash = stuff.wash * stuff.glow * thick / (30.8 * (1 - pow(stuff.clear, 1.6)));
        out.rough = 0;
        out.facing = eye;
      } else {
        let slow = waves(place / radius * 2.1 + 9 * same);
        let fine = waves(place / radius * 5.3 + 1.5 * slow);
        out.glow = stuff.glow * (0.16 + 0.84 * straight * straight) * (1 + 0.5 * slow.x + 0.35 * fine.y);
        out.wash = stuff.wash * (1 + 0.25 * fine.x);
        out.facing = normalize(facing + 0.12 * fine);
      }
    }
    default: {}
  }
  // Two grains never quite touch. A thin dark line stands between them, and never gets thinner than a pixel.
  let thin = max(0.012, 1.2 * pixel / each);
  let seam = 1 - smoothstep(0.0, thin, edge);
  out.wash *= 1 - 0.55 * seam * min(1.0, 0.012 / thin + 0.25);
  if (is_cut) { out.rough = mix(out.rough, 0.35, 0.5); }
  return out;
}
