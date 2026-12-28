// Loose grains of a clear mineral. Water and wind have worn them, until their skin is dull like ground glass.
//
// The pattern is told in thousandths of a metre.

// One grain. `rough` is how dull its skin is. The duller it is, the more light the skin throws back, and that is white whatever
// the grain is made of. The rest goes in, takes on the colour of the grain, and is thrown to and fro by cracks and by the sides on
// the far side. `glow` is how much light comes to it from all round.
fn frosted(speck: Speck, plainly: Looked) -> Looked {
  let stuff = speck.stuff;
  let pixel = speck.pixel / speck.each;
  // Each grain shows another place of the pattern. All forms that a grain is built from show the same one.
  let turn = bitcast<vec4u>(turn_of_piece);
  let seed = stirred(turn.x ^ (turn.y << 9) ^ (turn.z >> 7) ^ turn.w);
  let some = chances(seed);
  let moved = 40 * (2 * chances(seed + 5) - 1);
  let at = TURNED * (speck.place / speck.each) + moved;
  var dull = saturate(stuff.rough + 0.44 * (some.x - 0.5));
  // What is still clear has kept its edges, and what is dull has been worn nearly round.
  let shape = worn_facing(speck, mix(0.045, 0.19, dull) * speck.radius);
  let broad = crumbling(at / 0.33 + 3, pixel / 0.33, 1);
  let fine = crumbling(at / 0.024 + 7, pixel / 0.024, 2);
  var lean = 0.15 * broad.xyz;
  // What lies high is rubbed, and what lies in a hollow has stayed clear.
  dull *= 1 - 0.80 * smoothstep(0.02, -0.34, broad.w + 0.20 * fine.w);

  // Where a piece has broken off, it is hollow, with ripples round the point of the blow.
  let scar = lying_at(at / 0.44 + 11 + 0.045 * broad.zxy, 0.30, 0.16, 0.56);
  let broken = smoothstep(0.0, 0.05, scar.inside + 0.04 * fine.w) * smoothstep(1.5, 5.0, 0.10 / pixel);
  let from_blow = length(scar.out) * 0.44;
  let ripple = sin(TURN * from_blow / (0.012 + 0.10 * from_blow) + 3 * broad.w) * smoothstep(1.5, 4.0, 0.012 / pixel);
  lean += broken * (0.80 + 0.14 * ripple) * scar.out / scar.radius;
  dull *= 1 - 0.40 * broken;

  // Blows have left pits with flat sides, large and small.
  var struck = 0.0;
  var size = 0.062;
  var pits = vec3f(0);
  for (var layer = 0; layer < 3; layer += 1) {
    let shows = smoothstep(1.2, 4.0, 0.30 * size / pixel);
    if (shows <= 0) { break; }
    let pit = with_sides(lying_at(at / size + 60 * f32(layer + 1) + 0.012 * fine.zxy, 0.62, 0.12, 0.62));
    let here = shows * smoothstep(0.0, 0.25, pit.inside) * smoothstep(0.05, 0.45, dull);
    pits = mix(pits, 0.62 * pit.out / pit.radius, here);
    struck = max(struck, here);
    size *= 0.30;
  }
  // The skin between them is a mosaic of small faces, and now and then one of them flashes.
  let faces = mud(at / 0.0075 + 0.2 * fine.xyz, pixel / 0.0075);
  let shows_faces = dull * smoothstep(1.0, 4.0, 0.0075 / pixel);
  let small = 0.26 * shows_faces * sin(TURN * faces.z * vec3f(3, 4, 5) + vec3f(0, 1, 2));
  let smoothly = normalize(shape - level_with(lean * TURNED, shape));
  let facing = normalize(shape - level_with((lean + pits + 0.07 * dull * fine.xyz + small) * TURNED, shape));

  // The eye looks in through the skin. The way is bent there, and leads past cracks to the far side. What is dull blurs it.
  let blurred = pixel + 0.075 * dull;
  let start = (speck.place - speck.middle) / speck.radius;
  let within = refract(-speck.eye, normalize(smoothly - 0.4 * level_with(pits * TURNED, shape)), 0.65);
  let long = max(-2 * dot(start, within), 0.15);
  let far_side = TURNED * (start + long * within) * speck.radius / speck.each + moved;
  // The far side has flat places too. Each sends the way on to another part of the light.
  let coarse = 0.26;
  let flats = mud(far_side / coarse + 0.10 * broad.xyz, blurred / coarse);
  let tilt = 0.5 * sin(TURN * flats.z * vec3f(2, 3, 1) + 6 * some) * smoothstep(0.02, 0.16, flats.x);
  let on = normalize(through_round(-speck.eye, smoothly, 0.65) + mix(1.4, 0.5, dull) * tilt);
  let spread = mix(0.34, 0.80, dull);
  var comes = mix(0.05, 1.0, smoothstep(0.25 - spread, 0.55 + spread, dot(on, speck.lamp)));

  var milk = 0.0;
  for (var nth = 0u; nth < 2; nth += 1) {
    // A crack is a bent sheet. It throws the light back, most where it mirrors the lamp.
    let own = chances(seed + 57 + nth);
    let lies = normalize(2 * own - 1);
    let ahead = (0.7 * (own.y - 0.5) - dot(start, lies)) / dot(within, lies);
    if (ahead < 0.05 || ahead > long) { continue; }
    let there = TURNED * (start + ahead * within) * speck.radius / speck.each + moved;
    let torn = crumbling(there / 0.21 + 9 * f32(nth), (pixel + blurred) / 0.21, 2);
    let share = smoothstep(0.0, 0.20 + dull, 0.30 * (own.z - 0.4) + 0.45 * torn.w - 0.25 * (ahead - 0.7) * (ahead - 0.7));
    let bends = normalize(lies + 0.22 * torn.xyz * TURNED);
    let flash = pow(abs(dot(reflect(within, bends), speck.lamp)), 4.0);
    // Where it has healed, small bubbles are left in rows.
    let bubble = lying_at(there / 0.017 + 21, 0.55, 0.10, 0.44);
    let dots = smoothstep(0.0, 0.3, bubble.inside) * smoothstep(1.5, 5.0, 0.008 / pixel) * smoothstep(-0.25, 0.05, torn.w) * (1 - dull);
    comes = mix(comes, 0.28 + 0.75 * flash, 0.60 * share * (1 - 0.6 * dull)) + 0.35 * dots * (1 - share);
    milk += share * (0.12 + 0.35 * flash);
  }

  // Some are pale, and others deep in colour. Rust and clay have stayed in what is hollow.
  let wash = pow(stuff.wash, vec3f(mix(0.45, 1.20, some.z))) * (1 + 0.16 * (some.y - 0.5));
  let stain = smoothstep(0.05, 0.75, 0.55 * some.y - 0.55 * broad.w - 0.35 * fine.w + 0.35 * struck) * dull;
  let rust = mix(vec3f(1), vec3f(0.80, 0.50, 0.25), 0.60 * stain);
  let through = pow(wash, vec3f(0.55 + 0.75 * long)) * rust;
  let inside = min(through * (1.25 * comes + 0.10) + milk * 0.25 * wash, vec3f(1));

  // What lets no light in has no white skin either.
  let clear = smoothstep(0.02, 0.22, max(wash.r, max(wash.g, wash.b)));
  let lit = smoothstep(-0.25, 0.80, dot(facing, speck.lamp));
  let edge = pow(1 - saturate(dot(facing, speck.eye)), 3.0);
  let skin = mix(wash, vec3f(0.78, 0.75, 0.69), 0.45 * clear) * rust * (1 + 0.20 * fine.w + 0.30 * struck);
  let holds = saturate(mix(0.06, 0.78, dull) * mix(0.42, 1.0, lit) + 0.22 * edge * clear);
  let rough = mix(0.12, 0.66, smoothstep(0.0, 0.65, dull)) - 0.22 * shows_faces * faces.z;
  return Looked(clamp(mix(inside, skin, holds), vec3f(0.002), vec3f(1)), rough, facing, stuff.glow * (1 - holds), 0);
}

// What of a way leads along a surface.
fn level_with(way: vec3f, facing: vec3f) -> vec3f {
  return way - facing * dot(way, facing);
}
