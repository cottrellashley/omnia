// What a map of a body is too coarse to show. A map ends at some size of a pixel, and the ground does not. So what is finer
// comes from these patterns, which nobody has measured. They follow from the look of the body. A look by itself ends too,
// and goes on in the same way.
//
// Each tells how the ground leans, along the axes of the body, and then how much more light it throws back than the map
// says. That is 0 where it is as on the map. `mapped` is the size of a pixel of the map, in radii of the body. A pattern
// begins at about that size, and ends at the pixels of the picture, so it adds nothing that the map shows already.

// How a body with a look goes on where a map of it ends. It comes in softly as somebody goes nearer than the map was made for.
//
// The sizes at which a pattern may begin stand on a ladder, each half of the one before, and so do the pixels of the levels of
// a map. `rung` is one of those sizes. Between two of them there is a share of both patterns. If a single one grew finer with
// those pixels, all of it would slide over the ground whenever one level of the map goes over into the next.
fn grain_of(look: u32, spot: Spot, mapped: f32, rung: f32) -> vec4f {
  let comes = smoothstep(1.5, 5, mapped / spot.pixel);
  if comes <= 0 { return vec4f(0); }
  let place = log2(mapped / rung);
  let finer = floor(place + 0.002);
  let between = max(place - finer, 0);
  var sum = vec4f(0);
  for (var turn = 0.0; turn < 2; turn += 1) {
    let share = select(between, 1 - between, turn == 0);
    if share < 0.002 { continue; }
    sum += share * pattern_of(look, spot, rung * exp2(finer + turn));
  }
  return comes * much_of_pattern(look) * sum;
}
// How wide a face of the cube round a body is, in radii of it. The ladder of a map begins with that.
const WHOLE_FACE = 1.5707964;
// The looks by themselves end at about this size, as a map with such pixels would. It is the only one that they need.
const LOOKS_END = 0.0002;

// Ground that has been struck for as long as it is there.
fn struck_grain(spot: Spot, mapped: f32) -> vec4f {
  return pitted(spot, mapped, 0.055);
}

// Ice that slides and tears: long narrow cracks, and soft hills between them.
fn cracked_grain(spot: Spot, mapped: f32) -> vec4f {
  let often = 0.12 / mapped;
  let soft = hills_on_hills(often * spot.at, often * spot.pixel, 4, 0.15);
  let turned = TURNED * spot.at;
  let wide = mud(often * turned + 0.2 * soft.xyz, often * spot.pixel);
  let fine = mud(6 * often * turned.yzx + 0.2 * soft.xyz, 6 * often * spot.pixel);
  let cracks = smoothstep(0.05, 0.0, wide.x) + 0.6 * smoothstep(0.06, 0.0, fine.x);
  return vec4f(0.05 * soft.xyz, 0.08 * soft.w - 0.16 * cracks);
}

// Ground that is laid down anew too often to keep a crater.
fn rough_grain(spot: Spot, mapped: f32) -> vec4f {
  let often = 0.2 / mapped;
  let rough = hills_on_hills(often * spot.at, often * spot.pixel, 4, 0.16);
  return vec4f(0.03 * rough.xyz, 0.16 * rough.w);
}

// The tops of clouds. The wind draws the large ones out from west to east and curls them. From lower down they are heaps upon
// heaps, with light on one side and shade in the gaps, and they go on so for as long as a place has digits. It takes at most
// 9 readings.
fn cloudy_grain(spot: Spot, mapped: f32) -> vec4f {
  let often = 0.14 / mapped;
  let slow = hills(often * vec3f(0.5, 0.5, 1) * spot.at + 2.3, often * spot.pixel);
  let at = spot.at + 0.35 / often * cross(spot.at, slow.xyz / 4);
  let threads = hills_on_hills(often * vec3f(1, 1, 2.6) * at, 2 * often * spot.pixel, 4, 0.36);
  var sum = vec4f(0, 0, 0, 0.17 * threads.w + 0.05 * slow.w);
  // The sizes of the heaps stand on a ladder that begins at the body itself, so none of them slides as somebody goes nearer.
  let finest = log(0.2 / spot.pixel) / log(HEAPS);
  let coarsest = log(0.07 / mapped) / log(HEAPS);
  var moved = slow.xyz;
  for (var rung = max(ceil(coarsest), ceil(finest) - 4); rung <= finest; rung += 1) {
    let each = pow(HEAPS, rung);
    let seen = saturate(finest - rung) * saturate(rung - coarsest) * saturate(4 - finest + rung) * saturate(2 - each / MOST_OFTEN)
      * pow(0.55, 3 - finest + rung);
    if seen <= 0 { continue; }
    // The large ones are still drawn out by the wind.
    let long = mix(vec3f(0.55, 0.55, 1.5), vec3f(1), smoothstep(1000, 8000, each));
    let heap = hills(each * long * spot.at + 0.55 * moved + 1.7 * rung, 1.8 * each * spot.pixel);
    // A fold in soft hills makes round heaps with narrow gaps between them.
    let over = smoothstep(-0.12, 0.12, heap.w) * 2 - 1;
    sum += seen * vec4f(-0.06 * over * heap.xyz, 0.95 * (0.24 - abs(heap.w)));
    moved = heap.xyz;
  }
  return sum;
}
// How many times as often the heaps of one size lie as those of the next larger one.
const HEAPS = 2.6;

// Craters that lie this often along the radius of a body can still be told apart by the digits of a place on it.
const MOST_OFTEN = 1.5e5;
// How many times as often craters of one size lie there as those of the next larger one.
const LADDER = 2.35;
// Those of one size show in full where they lie so many pixels apart, and not at all at half of that.
const FROM_PIXELS = 22.0;

// Craters of every size that lies between a pixel of the map and one of the picture, on rough ground. No more than seven
// sizes are asked at once, so it looks at 56 cells at most.
fn pitted(spot: Spot, mapped: f32, steep: f32) -> vec4f {
  let hilly = 0.16 / mapped;
  let rough = hills_on_hills(hilly * spot.at, hilly * spot.pixel, 4, 0.17);
  var sum = vec4f(steep * rough.xyz, 0.1 * rough.w);
  // The sizes stand on a ladder that begins at the body itself. So a finer map takes some of them away, and moves none.
  let finest = log(2 / FROM_PIXELS / spot.pixel) / log(LADDER);
  let coarsest = log(0.1 / mapped) / log(LADDER);
  for (var rung = floor(finest); rung > max(coarsest, finest - 7); rung -= 1) {
    let often = pow(LADDER, rung);
    // Each size comes in once its craters are some five pixels wide, because a smaller one would only glitter. It goes out
    // where the map shows them, or where they are far larger than the picture. A place on a body has no digits for the very
    // finest.
    let seen = saturate(2 - FROM_PIXELS * spot.pixel * often) * saturate(1.6 * (rung - coarsest)) * saturate(7 - finest + rung);
    if seen <= 0 { continue; }
    let one = craters(often * spot.at + 0.012 * rough.xyz, often, u32(rung) + 3);
    sum += seen * saturate(2 - often / MOST_OFTEN) * vec4f(one.xyz, 0.5 * min(one.w, 0) + 0.7 * max(one.w, 0));
  }
  return sum;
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

// How far a cape of a ragged coast reaches out at a spot, from 0 to 1, and how fast that grows. `own`: the way to the spot
// from the middle of a body of radius 1, and `pixel`: how large a pixel is there.
fn capes_at(own: vec3f, pixel: f32) -> vec4f {
  let hill = hills_on_hills(CAPES * own, CAPES * pixel, 3, 0.5);
  return vec4f(0.8 * CAPES * hill.xyz, saturate(0.45 + 0.8 * hill.w));
}
// How many hills there are to a radius: one in some 600 km on a body like the Earth.
const CAPES = 11.0;
