#version 300 es
precision highp float;

// Bottom 284 units of the 1080 × 630 artwork. Coordinates run down from the top.
in vec2 point;
out vec4 color;
uniform sampler2D day, night, ferryDay, ferryNight, noiseMap;
uniform float time, dusk, lights, lod, crossing;
uniform vec3 boat; // left, heave, pitch
uniform sampler2D launch;
uniform float launchX;
uniform vec4 drops[3]; // Contact point, start time and amplitude.

vec3 noiseAt(vec2 p) {
  return texture(noiseMap, p / 128.0).rgb * 2.0 - 1.0;
}

void main() {
  // Above the water only the ferry can contribute pixels.
  float x = mod(point.x - boat.x + 160.0, crossing) - 160.0;
  float y = point.y - boat.y - (x - 420.0) * boat.z;
  color = vec4(0.0);
  vec2 far = point - vec2(launchX, 36.0 + sin(1.9 * time));
  if (point.y <= 75.0 && (x < 0.0 || x > 720.0) && (far.x < 0.0 || far.x > 240.0)) return;
  float waterY = point.y - 75.0;
  float depth = max(0.0, waterY / 209.0);
  float bank = smoothstep(0.0, 6.0, waterY);
  // The same wave covers fewer pixels near the far embankment.
  vec2 surface = vec2((point.x - 540.0) / (1.0 + depth), 95.0 * log(1.0 + 2.8 * depth));
  vec3 swell = noiseAt(surface / vec2(65.0, 10.0) + time * vec2(0.24, -0.47));
  vec3 chop = noiseAt(surface / vec2(20.0, 3.8) + time * vec2(-0.53, -0.89) + swell.xy * 0.5);
  vec3 ripple = noiseAt(surface / vec2(6.0, 1.5) + time * vec2(0.72, -1.35) + chop.xy * 0.45);
  vec2 slope = swell.xy + 0.64 * chop.xy + 0.25 * ripple.xy;
  vec2 shift = slope * mix(vec2(2.4, 0.8), vec2(9.0, 3.4), depth) * bank;

  if (waterY > 0.0) {
    // A ring seen at a grazing angle. Fade its trailing waves before recycling the slot.
    float crestLight = 0.0;
    for (int i = 0; i < 3; i++) {
      float age = time - drops[i].z;
      if (age > 1.12 || drops[i].w == 0.0) continue;
      vec2 delta = (point - drops[i].xy) * vec2(1.0, 3.1);
      float radius = length(delta);
      float front = radius - 130.0 * age;
      float amplitude = drops[i].w * (1.0 - smoothstep(.05, 1.12, age)) * bank;
      float ring = amplitude * cos(front * .34) * exp(-.0025 * front * front);
      shift += vec2(12.0, 6.0) * ring * delta / max(1.0, radius);
      crestLight += ring;
    }
    vec2 uv = (point + vec2(0.0, 346.0) + shift) / vec2(1080.0, 630.0);
    vec3 river = mix(textureLod(day, uv, lod), textureLod(night, uv, lod), dusk).rgb;
    // Break the reflected quay lights into small glints while keeping the wall fixed.
    float facet = 0.48 * chop.z + 0.32 * ripple.z + 0.2 * swell.z;
    float glint = smoothstep(0.38, 0.76, facet);
    // Long, broken bands of light broaden toward the viewer.
    float axis = (point.x - 432.0 + shift.x * 4.0) / (46.0 + 135.0 * depth);
    vec3 specular = mix(vec3(1.0, 0.83, 0.46), vec3(0.55, 0.79, 1.0), dusk);
    river += specular * max(crestLight, 0.0) * .5 + river * min(crestLight, 0.0) * .3;
    river += bank * (river * facet * 0.18 + glint * (river * 0.38 + specular * (0.07 + 0.4 * exp(-axis * axis))));
    color = vec4(river, 1.0) * smoothstep(0.0, 2.0, waterY);
  }

  // A smaller launch travels upstream, with its own compressed, broken reflection.
  if (far.x > -10.0 && far.x < 440.0 && far.y > 0.0 && far.y < 156.0) {
    float below = far.y - 82.0;
    vec2 sampleAt = far;
    if (below > 0.0) {
      sampleAt.y = 82.0 - 1.45 * below;
      sampleAt += 3.4 * shift + vec2(4.0, 2.1) * ripple.xy;
    }
    vec4 tug = textureLod(launch, sampleAt / vec2(240.0, 96.0), lod + .4);
    tug.rgb *= mix(vec3(1.0), vec3(.43,.54,.72), dusk);
    float windows = smoothstep(.84, 1.0, tug.r / max(.43, 1.0 - .57 * dusk));
    tug.rgb += windows * vec3(.76,.42,.03) * lights;
    if (below > 0.0) tug *= (.42 + .26 * chop.z) * (1.0 - smoothstep(0.0, 53.0, below));
    color = tug + color * (1.0 - tug.a);
    float dist = below - max(0.0, far.x - 188.0) * .052 + 3.0 * chop.y;
    float wake = exp(-.07 * dist * dist) * (1.0 - smoothstep(212.0, 428.0, far.x));
    color.rgb = mix(color.rgb, vec3(.85,.94,1.0), wake * (.36 + .32 * ripple.x) * smoothstep(5.0,28.0,far.x));
  }

  // Wrap in the gap between crossings, including the foam trailing the stern.
  if (x < -150.0 || x > 710.0) return;

  vec2 local = vec2(x, y);
  // The pennant flutters at its free end; the mast and cabins remain rigid.
  if (x > 193.0 && x < 236.0 && y > 72.0 && y < 105.0) {
    local.y += 2.0 * sin(0.23 * x + 5.5 * time) * (236.0 - x) / 43.0;
  }
  float reflection = smoothstep(185.0, 227.0, y);
  float wash = (1.0 - smoothstep(190.0, 245.0, x)) * smoothstep(143.0, 178.0, y);
  float bow = smoothstep(558.0, 607.0, x) * smoothstep(164.0, 182.0, y);
  local += shift * (reflection * 1.38 + wash + bow * 0.56);
  vec2 uv = local / vec2(720.0, 284.0);
  float shipLod = max(0.0, lod - 0.54);
  vec4 ship = mix(textureLod(ferryDay, uv, shipLod), textureLod(ferryNight, uv, shipLod), lights);
  // The artwork is uploaded with premultiplied alpha.
  color = ship + color * (1.0 - ship.a);

  if (y < 149.0 || y > 252.0) return;
  // Prop wash expands and dissolves in world space behind the moving hull.
  vec3 foam = noiseAt(point / vec2(9.0, 3.1) + vec2(0.63, -0.48) * time + chop.xy);
  float aft = clamp((254.0 - x) / 394.0, 0.0, 1.0);
  float curl = 5.0 * sin(13.0 * aft - 1.4 * time) * aft;
  float trail = (y - 180.0 - 23.0 * aft + shift.y + 3.5 * foam.x + curl) / (7.0 + 23.0 * aft);
  float wake = exp(-trail * trail) * (1.0 - smoothstep(0.0, 1.0, aft)) * (1.0 - smoothstep(225.0, 265.0, x));
  // A short curling bow wave, with a thinner ribbon peeling back along the hull.
  float edge = y - 179.0 - 0.135 * (594.0 - x) + foam.y * 3.5 + ripple.z * 2.0;
  vec2 crest = vec2((x - 586.0) / 38.0, edge / 5.5);
  float spray = exp(-dot(crest, crest)) * 1.5;
  float bubbles = smoothstep(-0.36, 0.78, foam.z + 0.56 * ripple.z);
  vec3 white = mix(vec3(1.0, 1.0, 0.95), vec3(0.67, 0.87, 1.0), dusk);
  float rim = abs(trail) - 1.0;
  float fringe = exp(-5.0 * rim * rim) * aft * (1.0 - aft);
  color.rgb = mix(color.rgb, white, clamp((wake * 0.56 + fringe + spray) * bubbles, 0.0, 0.95));
}
