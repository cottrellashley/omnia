// Drops of water that lie on something.

// A ball of water. What it lies on is seen through it, larger than it is and ribbed along x, in the colour of its `wash`. In the
// axes of its piece that is the plane through the middle, and z leads out of it.
fn dewy(speck: Speck, plainly: Looked) -> Looked {
  let stuff = speck.stuff;
  // All is told in shares of its radius, and counted from its middle.
  let start = speck.facing;
  let ground = start.z - speck.place.z / speck.radius;
  // The line of sight is bent where it goes in. It comes to the ground inside of the drop, or goes out on its far side.
  let within = refract(-speck.eye, start, 0.75);
  let far_side = start - 2 * dot(start, within) * within;
  var way = within;
  var leaves = start;
  if (far_side.z > ground) {
    leaves = far_side;
    way = refract(within, -far_side, 1.33);
  }
  let lamp = speck.lamp;
  var wash = light_round(way, 0.4) * vec3f(0.55, 0.62, 0.50);
  var glow = 0.45;
  if (way.z < -0.04) {
    let there = leaves + way * (ground - leaves.z) / way.z;
    // The drop gathers the light of the lamp on the side that lies away from it, and there is little of it round that.
    let spot = lamp.xy * ground / max(lamp.z, 0.25);
    let away = distance(there.xy, spot);
    let falls = smoothstep(0.80, 0.10, away) * 1.7 + 1.3 * smoothstep(0.42, 0.66, away) * smoothstep(0.86, 0.68, away);
    let gathers = mix(0.32 + falls, 1.0, smoothstep(1.0, 1.8, away));
    let rib = 2 * fract(abs(there.y) * speck.radius / speck.each) - 1;
    let shows = smoothstep(1.5, 4.0, speck.each / speck.pixel);
    wash = stuff.wash * gathers * (1 + shows * (0.22 - 0.62 * abs(rib) * sqrt(abs(rib))));
    glow = 0.05 * falls;
  }
  // What it mirrors: the sky toward its rim, and the lamp as a small bright spot.
  let mirrored = reflect(-speck.eye, start);
  let straight = saturate(dot(start, speck.eye));
  let rim = 0.02 + 0.98 * pow(1 - straight, 4.0);
  wash = mix(wash, 0.6 * light_round(mirrored, 0.2), 0.8 * rim);
  glow = mix(glow, 0.5, rim);
  let bright = smoothstep(0.984, 0.996, dot(mirrored, lamp));
  return Looked(clamp(mix(wash, vec3f(1), bright), vec3f(0.002), vec3f(1)), 0.5, vec3f(0, 0, 1), mix(glow, 0.7, bright), 0);
}
