// What a bridge is like at a spot of it: the frame that holds it, its cables, and the road on its deck. OnRoof and Painted
// are those of a building.

// A piece of the frame. It has one coat of paint, which rust and rain have left a little uneven.
fn beam_of(on: OnRoof) -> Painted {
  var frame = on;
  frame.colour = on.walls;
  return bare_roof(frame);
}

// Something long and thin, by the place of its paint in PAINTS. `here` is how far the spot lies from the middle of it, in
// metres, and `pixel` how far that moves from one pixel to the next.
fn rod_painted(on: OnRoof, paint: u32, here: f32, pixel: f32) -> Painted {
  switch paint {
    case 1: { return Painted(0.42 * on.walls, 0, vec3f(0), 1, 1); }
    case 2: { return Painted(vec3f(0.62, 0.61, 0.57), 0, vec3f(0), 1, 1); }
    case 3: {
      // One lamp hangs in the middle of each piece of a cable, and is no smaller than a pixel.
      let lamp = max(0.4, 0.6 * pixel);
      let shines = 1 - smoothstep(lamp, lamp + pixel, abs(here));
      return Painted(0.42 * on.walls, 0, CABLE_LAMP * shines, 1, 1);
    }
    default: { return Painted(on.walls, 0, vec3f(0), 1, 1); }
  }
}

// A road over a deck. `at` says how far along its piece the spot lies, and how far to the left of its middle, and `on.at`
// where on the whole bridge it is. The piece is so long and so wide.
fn road_on_deck(on: OnRoof, at: vec2f, long: f32, wide: f32) -> Painted {
  var road = bare_roof(on);
  road.gives = DECK_LAMP * sqrt(road.colour) * lamps_on_deck(at, long, wide, on.pixel.x);
  return road;
}

// A path beside that road. It has what is left of the light.
fn path_on_deck(on: OnRoof) -> Painted {
  var path = rim_of(on);
  path.gives = 0.16 * DECK_LAMP * sqrt(path.colour);
  return path;
}

// How much of the light of its lamps falls on a spot of a deck, from 0 to 1. They stand as those in a street do: on both
// sides in turn, each over a round patch of light. A whole number of them stands on each piece.
fn lamps_on_deck(at: vec2f, long: f32, wide: f32, pixel: f32) -> f32 {
  let apart = long / max(1, round(long / DECK_LAMPS_APART));
  let along = at.x / apart - 0.5;
  let beside = wide / 2 - 0.6;
  var sum = 0.0;
  for (var next = -1.0; next <= 1; next += 1) {
    let lamp = round(along) + next;
    let side = select(-beside, beside, fract(lamp / 2) == 0);
    let far = vec2f((along - lamp) * apart, at.y - side) / DECK_LAMPS_HIGH;
    sum += pow(1 + dot(far, far), -1.5);
  }
  let even = min(3.1416 * DECK_LAMPS_HIGH * DECK_LAMPS_HIGH / (apart * max(wide, 8)), 0.8);
  return mix(min(sum, 1), even, smoothstep(0.12, 0.5, pixel / apart));
}

// The lamps on a deck are as far apart and as high as those in a street, and give the same light.
const DECK_LAMPS_APART = 24.0;
const DECK_LAMPS_HIGH = 6.0;
const DECK_LAMP = vec3f(0.95, 0.6, 0.28);
// Those on its cables give a whiter one.
const CABLE_LAMP = vec3f(1.5, 1.3, 0.95);
