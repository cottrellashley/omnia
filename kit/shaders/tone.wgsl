// The tone of a piece of ground: how much lighter or darker its colours are to be, and which hue they are to have, so that all
// of it together gives the light that something else gives there.
//
// A hue is told as the colour that has it and is as light as white. Then one of its three numbers follows from the others, so
// two are kept.
struct Tone {
  // Up to 1 it is the share of its light that is left to a colour. What it has over 1 is how far a colour goes on the way to
  // white. If all colours were made lighter by the same number of times, pale sand between dark stones would come out brighter
  // than white.
  light: f32,
  // The hue that the ground is to have as a whole, less that share of its own hue which `OWN_HUE` leaves to each colour.
  red: f32,
  blue: f32,
  // How far all of this counts, from 0 to 1.
  counts: f32,
}

// How much light a colour gives, as the eye has it.
const LIGHT_OF = vec3f(0.2126, 0.7152, 0.0722);
// So much is left of how the hue of a colour differs from that of the ground round it. With all of it, dark woods under a
// brown globe would come out purple, and yellow sand between grey stones as yellow as paint.
const OWN_HUE = 0.35;
// Nothing gets darker than such a share of its light, and nothing goes further than so far of the way to white.
const LEAST_LIGHT = 0.15;
const MOST_WHITE = 0.5;
// What is darker than this counts as if it were as light.
const DARKEST = 0.0001;

// The tone that gives a ground with this mean colour the light and the hue of another one.
fn tone_between(has: vec3f, gets: vec3f) -> Tone {
  let before = max(dot(LIGHT_OF, has), DARKEST);
  let after = max(dot(LIGHT_OF, gets), DARKEST);
  var light = max(after / before, LEAST_LIGHT);
  if after > before { light = 1 + min(1 - (1 - after) / (1 - before), MOST_WHITE); }
  let hue = gets / after - OWN_HUE * has / before;
  return Tone(light, hue.r, hue.b, 1);
}

// A colour in that tone.
fn in_tone(colour: vec3f, tone: Tone) -> vec3f {
  let before = max(dot(LIGHT_OF, colour), DARKEST);
  var after = before * tone.light;
  if tone.light > 1 { after = before + (1 - before) * (tone.light - 1); }
  let green = (1 - OWN_HUE - LIGHT_OF.r * tone.red - LIGHT_OF.b * tone.blue) / LIGHT_OF.g;
  let hue = max(vec3f(tone.red, green, tone.blue) + OWN_HUE * colour / before, vec3f(0));
  // The lighter a colour is, the less room it has for a hue before one of its three numbers goes over that of white.
  let fullest = max(hue.r, max(hue.g, hue.b)) - 1;
  let full = min(1, (1 - after) / max(fullest * after, DARKEST));
  return mix(colour, after * (1 + full * (hue - 1)), tone.counts);
}
