// The outside of a hair. Flat dead cells lie over each other on it like shingles, and their free edges look toward its tip,
// which lies along y. The recipe says in the field `wide` how far each of them shows from under the next.
//
// The pattern is told in that width.

// Where the free edge of one row of cells runs round the hair, against the middle of its row.
fn edge_of(turn: f32, row: i32) -> f32 {
  let own = strewn(vec3i(row, 7, 19));
  let more = strewn(vec3i(row, 11, 23));
  let round = TURN * turn;
  return 0.34 * sin(2 * round + TURN * own.x) + 0.24 * sin(5 * round + TURN * own.y) + 0.11 * sin(11 * round + TURN * own.z) + 0.045 * sin(37 * round + TURN * more.x) * sin(3 * round + TURN * more.y);
}

fn scaly(speck: Speck, plainly: Looked) -> Looked {
  let stuff = speck.stuff;
  let pixel = speck.pixel / speck.each;
  let at = speck.place / speck.each;
  if (abs(speck.facing.y) > 0.8) {
    // Its rim where it was cut: one thin layer over the other.
    let layer = length(at.xz) / 0.085;
    let gap = min(fract(layer), 1 - fract(layer));
    let shows = smoothstep(0.8, 0.3, pixel / 0.085);
    let own = strewn(vec3i(i32(floor(layer)), i32(floor(3 * atan2(at.z, at.x))), 3)).x;
    return Looked(stuff.wash * mix(0.9, (0.75 + 0.4 * own) * mix(0.45, 1.0, smoothstep(0.05, 0.3, gap)), shows), 0.6, speck.facing, stuff.glow + 0.16, 0);
  }
  // A hair is round, whatever the flat sides are that it is built from. One that bends is round about its own middle.
  var out = normalize(vec3f(at.x, 0, at.z) + vec3f(1e-6, 0, 0));
  if (speck.sides.y == 0) { out = speck.facing; }
  let turn = atan2(out.z, out.x) / TURN;
  let along = at.y + 60 * speck.same.x;
  let row = i32(floor(along));
  var above = 9.0;
  var below = 9.0;
  var own = vec3f(0.5);
  for (var nth = -2; nth <= 2; nth += 1) {
    let line = f32(row + nth) + 0.5 + edge_of(turn, row + nth) - along;
    if (line > 0) {
      if (line < above) {
        above = line;
        own = strewn(vec3i(row + nth, i32(floor(4.5 * (turn + 0.5) + 0.7 * f32(row + nth))), 29));
      }
    } else {
      below = min(below, -line);
    }
  }
  let shows = smoothstep(0.75, 0.22, pixel);
  let wide = max(0.055, 0.8 * pixel);
  // Its free edge stands off a little and catches the light. Under it lies a line of shade.
  let rim = exp(-above * above / (wide * wide));
  let shade = exp(-below / (0.16 + 0.6 * pixel));
  let grain = hills(vec3f(turn * 90, along * 0.35, 6.2), max(pixel * 2.4, 0.03));
  let broad = hills(vec3f(out.x * 1.3, along / 7, out.z * 1.3), max(pixel / 7, 0.02));
  let tone = (0.86 + 0.24 * own.x) * (1 - 0.62 * shade * (1 - rim)) * (1 + 0.95 * rim) * (1 + 0.10 * grain.w);
  let wash = stuff.wash * mix(1.0, tone, shows) * (1 + 0.12 * broad.w);
  let lean = shows * (vec3f(0, 0.62 * rim - 0.13 * smoothstep(1.2, 0.2, above), 0) + 0.05 * vec3f(grain.x * out.z, 0, -grain.x * out.x));
  return Looked(max(wash, vec3f(0.002)), stuff.rough + 0.08 * (own.y - 0.5), normalize(out + lean), stuff.glow, 0);
}
